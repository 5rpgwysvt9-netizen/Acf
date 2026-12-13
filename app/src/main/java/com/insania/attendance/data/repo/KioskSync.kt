package com.insania.attendance.data.repo

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.BatteryManager
import androidx.core.content.ContextCompat
import com.insania.attendance.BuildConfig
import com.insania.attendance.data.db.OutboxDao
import com.insania.attendance.data.db.OutboxEntity
import com.insania.attendance.data.remote.Api
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.apiCall
import com.insania.attendance.data.remote.waitMs
import com.insania.attendance.data.session.Session
import com.insania.attendance.rfid.RfidManager
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.OffsetDateTime
import java.time.temporal.ChronoUnit
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Everything the door tablet does in the background (section 4 and 5 of the contract):
 * roster every 5 minutes, heartbeat every minute while on screen, and the upload queue
 * (oldest first, one request at a time, waiting after failures). Polling that is told to
 * wait skips its ticks and never catches up.
 */
@Singleton
class KioskSync @Inject constructor(
    @ApplicationContext private val context: Context,
    private val api: Api,
    private val repo: KioskRepo,
    private val outbox: OutboxDao,
    private val prefs: KioskPrefs,
    private val session: Session,
    private val rfid: RfidManager,
) {
    private val uploadLock = Mutex()
    private var started = false
    @Volatile var appOnScreen: Boolean = false
    @Volatile private var pollBlockedUntil = 0L

    private val _rosterError = MutableStateFlow<String?>(null)
    val rosterError: StateFlow<String?> = _rosterError.asStateFlow()
    private val _uploadNote = MutableStateFlow<String?>(null)
    /** Why uploads are paused ("waiting", a refusal...), for the status screen. */
    val uploadNote: StateFlow<String?> = _uploadNote.asStateFlow()

    private fun active(): Boolean {
        val u = session.user.value
        return u != null && u.can("attendance.kiosk") && prefs.kioskMode
    }

    fun start(scope: CoroutineScope) {
        if (started) return
        started = true
        scope.launch {
            var lastRoster = 0L
            var lastBeat = 0L
            while (true) {
                delay(10_000)
                if (!active()) continue
                val now = System.currentTimeMillis()
                runCatching { uploadPending() }
                if (!appOnScreen || now < pollBlockedUntil) continue
                if (now - lastRoster >= 5 * 60_000L) { lastRoster = now; refreshRoster() }
                if (now - lastBeat >= 60_000L) { lastBeat = now; heartbeat() }
            }
        }
    }

    suspend fun refreshRoster(): ApiResult<Int> {
        val r = repo.downloadRoster()
        if (r is ApiResult.Err) {
            _rosterError.value = r.message
            if (r.retryable) pollBlockedUntil = System.currentTimeMillis() + waitMs(1, r.retryAfterSec)
        } else {
            _rosterError.value = null
        }
        return r
    }

    suspend fun heartbeat() {
        val battery = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = battery?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = battery?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val status = battery?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val body = mapOf<String, Any?>(
            "device_uid" to prefs.deviceUid,
            "name" to prefs.tabletName,
            "model" to android.os.Build.MODEL,
            "build" to BuildConfig.VERSION_NAME,
            "battery" to if (level >= 0) level * 100 / scale else null,
            "charging" to (status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL),
            "reader_ok" to rfid.currentStatus().connected,
            "camera_ok" to (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED),
            "uploads_waiting" to outbox.waiting(),
            "uploads_refused" to outbox.failed(),
            "device_time" to OffsetDateTime.now().truncatedTo(ChronoUnit.SECONDS).toString(),
        )
        val r = apiCall({ api.heartbeat(body) }) { }
        if (r is ApiResult.Ok) prefs.lastHeartbeatAt = System.currentTimeMillis()
        else if (r is ApiResult.Err && r.retryable) pollBlockedUntil = System.currentTimeMillis() + waitMs(1, r.retryAfterSec)
    }

    /** Sends the waiting items in order. Stops at the first temporary failure. */
    suspend fun uploadPending() {
        if (!uploadLock.tryLock()) return
        try {
            while (session.token() != null) {
                val item = outbox.oldestWaitingItem() ?: break
                if (item.nextAt > System.currentTimeMillis()) break
                if (!sendOne(item)) break
            }
            if (outbox.waiting() == 0) _uploadNote.value = null
        } finally {
            uploadLock.unlock()
        }
    }

    /** True when the queue may go on with the next item. */
    private suspend fun sendOne(item: OutboxEntity): Boolean {
        val key = item.deviceEventId
        val result: ApiResult<Unit> = when (item.kind) {
            "scan" -> apiCall({
                api.scan(
                    mapOf(
                        "employee_id" to item.employeeId, "direction" to item.direction, "device_uid" to prefs.deviceUid,
                        "device_event_id" to key, "scanned_at" to item.scannedAt, "rfid_uid" to item.rfidUid,
                        "face_confirmed" to true, "face_score" to item.faceScore,
                    ),
                    key,
                )
            }) { }
            "rejected" -> apiCall({
                api.rejected(
                    mapOf(
                        "employee_id" to item.employeeId, "direction" to item.direction, "device_uid" to prefs.deviceUid,
                        "device_event_id" to key, "scanned_at" to item.scannedAt, "rfid_uid" to item.rfidUid,
                        "reason" to item.reason, "face_score" to item.faceScore,
                    ),
                    key,
                )
            }) { }
            "face" -> apiCall({ api.faceFlag(item.employeeId ?: 0, mapOf("enrolled" to (item.direction == "true")), key) }) { }
            "card" -> apiCall({ api.setCard(item.employeeId ?: 0, mapOf("uid" to (item.rfidUid ?: "")), key) }) { }
            else -> ApiResult.Ok(Unit, 200)
        }
        when (result) {
            is ApiResult.Ok -> {
                outbox.put(item.copy(status = "done", message = null))
                prefs.lastUploadAt = System.currentTimeMillis()
                _uploadNote.value = null
                return true
            }
            is ApiResult.Err -> {
                if (result.unauthorized) { _uploadNote.value = result.message; return false }
                if (result.retryable) {
                    val tries = item.tries + 1
                    _uploadNote.value = result.message
                    if (tries >= 8) {
                        outbox.put(item.copy(tries = tries, status = "failed", message = result.message))
                        return true
                    }
                    outbox.put(item.copy(tries = tries, nextAt = System.currentTimeMillis() + waitMs(tries, result.retryAfterSec), message = result.message))
                    return false
                }
                // 409: the server's rules refused it (kept for the history, not attendance).
                val status = if (result.status == 409 && item.kind == "scan") "refused" else "failed"
                outbox.put(item.copy(status = status, message = result.message))
                return true
            }
        }
    }
}
