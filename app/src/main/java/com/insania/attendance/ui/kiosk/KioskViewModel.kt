package com.insania.attendance.ui.kiosk

import android.content.Context
import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.insania.attendance.R
import com.insania.attendance.data.db.EmployeeEntity
import com.insania.attendance.data.repo.KioskPrefs
import com.insania.attendance.data.repo.KioskRepo
import com.insania.attendance.data.repo.KioskSync
import com.insania.attendance.face.FaceRecognizer
import com.insania.attendance.rfid.RfidEvent
import com.insania.attendance.rfid.RfidManager
import com.insania.attendance.work.UploadWorker
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import android.graphics.Bitmap
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class ResultKind { IN, OUT, REFUSED }

sealed interface KioskUi {
    data object Idle : KioskUi
    data class Face(
        val employee: EmployeeEntity,
        val direction: String,
        val rfid: String,
        val captureKey: Int = 0,
        @StringRes val message: Int? = null,
        val busy: Boolean = false,
    ) : KioskUi
    data class Result(
        val kind: ResultKind,
        val employee: EmployeeEntity?,
        @StringRes val titleRes: Int,
        val time: String? = null,
        val lateMinutes: Int = 0,
    ) : KioskUi
}

@HiltViewModel
class KioskViewModel @Inject constructor(
    @ApplicationContext private val context: Context,
    private val repo: KioskRepo,
    private val sync: KioskSync,
    private val prefs: KioskPrefs,
    private val recognizer: FaceRecognizer,
    rfid: RfidManager,
) : ViewModel() {

    private val _ui = MutableStateFlow<KioskUi>(KioskUi.Idle)
    val ui: StateFlow<KioskUi> = _ui.asStateFlow()

    val waiting = repo.observeWaiting()
    val failed = repo.observeFailed()
    val skew: StateFlow<Long?> = repo.skewSeconds
    val employeeCount = repo.observeRoster()
    val readerStatus = rfid.status

    private var open = false
    private var attempts = 0
    private var timeout: Job? = null

    init {
        viewModelScope.launch {
            rfid.events.collect { event ->
                if (open && event is RfidEvent.CardDetected && _ui.value is KioskUi.Idle) onCard(event.uid)
            }
        }
    }

    /** The screen is on: cards count only while it is. */
    fun enter() {
        open = true
        prefs.kioskMode = true
        viewModelScope.launch { sync.refreshRoster() }
        UploadWorker.kick(context)
    }

    fun leave() {
        open = false
        timeout?.cancel()
        _ui.value = KioskUi.Idle
    }

    private suspend fun onCard(uid: String) {
        val person = repo.byCard(uid)
        if (person == null) {
            repo.queueRejected(null, null, uid, "Unknown card")
            result(ResultKind.REFUSED, null, R.string.card_unknown)
            return
        }
        val day = repo.dayState(person.id)
        if (day.hasIn && day.hasOut) {
            result(ResultKind.REFUSED, person, R.string.done_today)
            return
        }
        val direction = if (!day.hasIn) "in" else "out"
        if (repo.templatesFor(person.id).isEmpty()) {
            repo.queueRejected(person.id, direction, uid, "No face enrolled")
            result(ResultKind.REFUSED, person, R.string.no_face_enrolled)
            return
        }
        attempts = 0
        _ui.value = KioskUi.Face(person, direction, uid)
        timeout?.cancel()
        timeout = viewModelScope.launch {
            delay(FACE_TIMEOUT_MILLIS)
            val s = _ui.value
            if (s is KioskUi.Face) failFace(s, null)
        }
    }

    /** A frame the camera captured: compare it with the faces on this tablet. */
    fun onCaptured(bitmap: Bitmap) {
        val s = _ui.value as? KioskUi.Face ?: return
        if (s.busy) return
        _ui.value = s.copy(busy = true)
        viewModelScope.launch {
            val score = recognizer.verifyFace(bitmap, repo.templatesFor(s.employee.id))
            val now = _ui.value as? KioskUi.Face ?: return@launch
            if (score != null && score >= prefs.matchThreshold) {
                timeout?.cancel()
                repo.queueScan(s.employee.id, s.direction, s.rfid, score)
                val late = if (s.direction == "in") repo.lateMinutes(s.employee) else 0
                result(
                    if (s.direction == "in") ResultKind.IN else ResultKind.OUT, s.employee,
                    if (s.direction == "in") R.string.coming_in else R.string.going_out,
                    time = repo.now().toLocalTime().withSecond(0).withNano(0).toString(), late = late,
                )
                UploadWorker.kick(context)
                launch { sync.uploadPending() }
            } else {
                attempts++
                if (attempts >= MAX_ATTEMPTS) failFace(now, score)
                else _ui.value = now.copy(captureKey = now.captureKey + 1, message = R.string.face_retry, busy = false)
            }
        }
    }

    private fun failFace(s: KioskUi.Face, score: Float?) {
        timeout?.cancel()
        viewModelScope.launch {
            repo.queueRejected(s.employee.id, s.direction, s.rfid, "Face not recognised", score)
            result(ResultKind.REFUSED, s.employee, R.string.face_failed)
            UploadWorker.kick(context)
        }
    }

    fun cancel() {
        timeout?.cancel()
        _ui.value = KioskUi.Idle
    }

    fun dismiss() {
        if (_ui.value is KioskUi.Result) _ui.value = KioskUi.Idle
    }

    private fun result(kind: ResultKind, e: EmployeeEntity?, @StringRes title: Int, time: String? = null, late: Int = 0) {
        val r = KioskUi.Result(kind, e, title, time, late)
        _ui.value = r
        viewModelScope.launch {
            delay(AUTO_CLOSE_MILLIS)
            if (_ui.value === r) _ui.value = KioskUi.Idle
        }
    }

    private companion object {
        const val MAX_ATTEMPTS = 3
        const val FACE_TIMEOUT_MILLIS = 30_000L
        const val AUTO_CLOSE_MILLIS = 4_000L
    }
}
