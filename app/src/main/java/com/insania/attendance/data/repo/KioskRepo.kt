package com.insania.attendance.data.repo

import android.graphics.BitmapFactory
import com.insania.attendance.data.db.ClockedEntity
import com.insania.attendance.data.db.EmployeeDao
import com.insania.attendance.data.db.EmployeeEntity
import com.insania.attendance.data.db.FaceDao
import com.insania.attendance.data.db.FaceEntity
import com.insania.attendance.data.db.OutboxDao
import com.insania.attendance.data.db.OutboxEntity
import com.insania.attendance.data.remote.Api
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.RosterDto
import com.insania.attendance.data.remote.apiCall
import com.insania.attendance.data.remote.parse
import com.insania.attendance.face.FaceCodec
import com.insania.attendance.face.FaceRecognizer
import com.insania.attendance.face.FaceTemplate
import com.insania.attendance.rfid.normalizeRfidUid
import com.insania.attendance.security.EncryptionHelper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

/** What a person has already done today (one Coming In, one Going Out). */
data class DayState(val clockIn: String?, val clockOut: String?) {
    val hasIn: Boolean get() = clockIn != null
    val hasOut: Boolean get() = clockOut != null
}

sealed class FaceSaveResult {
    data object Saved : FaceSaveResult()
    data object NoFace : FaceSaveResult()
    data class Duplicate(val other: EmployeeEntity) : FaceSaveResult()
}

@Singleton
class KioskRepo @Inject constructor(
    private val api: Api,
    private val employees: EmployeeDao,
    private val faces: FaceDao,
    private val outbox: OutboxDao,
    private val prefs: KioskPrefs,
    private val crypto: EncryptionHelper,
    private val recognizer: FaceRecognizer,
) {
    private val _skewSeconds = MutableStateFlow<Long?>(null)
    /** Server clock minus this tablet's clock at the last roster download. */
    val skewSeconds: StateFlow<Long?> = _skewSeconds.asStateFlow()

    fun zone(): ZoneId = runCatching { ZoneId.of(prefs.timezone ?: "") }.getOrDefault(ZoneId.systemDefault())
    fun now(): ZonedDateTime = ZonedDateTime.now(zone())
    fun today(): String = now().toLocalDate().toString()

    /** ISO 8601 with offset, whole seconds. */
    fun nowIso(): String = now().truncatedTo(ChronoUnit.SECONDS).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)

    // ---------------------------------------------------------------- roster

    suspend fun downloadRoster(): ApiResult<Int> {
        val result = apiCall({ api.roster() }) { it.parse<RosterDto>() }
        if (result !is ApiResult.Ok) return result as ApiResult.Err
        val dto = result.data
        val list = dto.employees.orEmpty()
        prefs.timezone = dto.timezone ?: prefs.timezone
        prefs.cutoffTime = dto.settings?.cutoff_time
        prefs.closedToday = dto.settings?.closed_today == true
        prefs.holiday = dto.today?.holiday?.takeIf { it.isNotBlank() }
        dto.server_time?.let { st ->
            runCatching { OffsetDateTime.parse(st).toEpochSecond() - System.currentTimeMillis() / 1000 }
                .onSuccess { _skewSeconds.value = it }
        }
        val entities = list.map { e ->
            // A card or face change not sent yet wins over what the server still says.
            val localCard = if (outbox.waitingCard(e.id) > 0) employees.find(e.id)?.card else e.card
            val localFace = if (outbox.waitingFace(e.id) > 0) employees.find(e.id)?.serverFace ?: false else e.face == true
            EmployeeEntity(
                id = e.id, employeeNo = e.employee_no, nameEn = e.name_en, nameAr = e.name_ar,
                department = e.department, position = e.position,
                card = localCard?.let { normalizeRfidUid(it) }?.ifBlank { null },
                serverFace = localFace,
                shiftStart = e.shift_start, shiftEnd = e.shift_end, graceMinutes = e.grace_minutes ?: 0,
                workDays = e.work_days.orEmpty().joinToString(","), referencePhoto = e.reference_photo,
            )
        }
        val ids = entities.map { it.id }
        if (ids.isEmpty()) {
            employees.deleteAll(); faces.deleteAll()
        } else {
            employees.upsert(entities)
            employees.deleteNotIn(ids)
            // Someone HR ended disappears from the roster: their face data goes too.
            faces.deleteNotIn(ids)
        }
        employees.clearClocked()
        employees.putClocked(dto.today?.clocked.orEmpty().map { ClockedEntity(it.employee_id, it.clock_in, it.clock_out) })
        outbox.prune(System.currentTimeMillis() - 7L * 24 * 3600 * 1000)
        prefs.lastRosterAt = System.currentTimeMillis()
        return ApiResult.Ok(entities.size, result.status)
    }

    suspend fun roster(): List<EmployeeEntity> = employees.all()
    fun observeRoster() = employees.observeAll()
    fun observeFaceIds() = faces.observeIds()

    suspend fun byCard(uid: String): EmployeeEntity? {
        val key = normalizeRfidUid(uid)
        return employees.all().firstOrNull { it.card != null && normalizeRfidUid(it.card) == key }
    }

    /** Server record of today merged with scans of this tablet that are still waiting. */
    suspend fun dayState(employeeId: Long): DayState {
        val server = employees.clocked().firstOrNull { it.employeeId == employeeId }
        var cin = server?.clockIn
        var cout = server?.clockOut
        for (s in outbox.scansOnDay(employeeId, today() + "%").sortedBy { it.scannedAt }) {
            val time = s.scannedAt.substringAfter('T').take(5)
            if (s.direction == "in" && cin == null) cin = time
            if (s.direction == "out" && cout == null) cout = time
        }
        return DayState(cin, cout)
    }

    /** Minutes late for a Coming In now, from the person's own shift and grace (display only; the server decides). */
    fun lateMinutes(e: EmployeeEntity): Int {
        if (prefs.holiday != null || prefs.closedToday) return 0
        val start = e.shiftStart?.let { runCatching { java.time.LocalTime.parse(it) }.getOrNull() } ?: return 0
        val days = e.workDays.split(',').mapNotNull { it.toIntOrNull() }
        val n = now()
        if (days.isNotEmpty() && n.dayOfWeek.value !in days) return 0
        val limit = start.plusMinutes(e.graceMinutes.toLong())
        val minutes = ChronoUnit.MINUTES.between(limit, n.toLocalTime())
        return if (minutes > 0) minutes.toInt() else 0
    }

    // ---------------------------------------------------------------- outbox

    private suspend fun add(
        kind: String, employeeId: Long?, direction: String?, rfid: String?, score: Double?, reason: String?,
        scannedAt: String = nowIso(),
    ): OutboxEntity {
        val item = OutboxEntity(
            deviceEventId = UUID.randomUUID().toString(), kind = kind, employeeId = employeeId, direction = direction,
            scannedAt = scannedAt, rfidUid = rfid, faceScore = score, reason = reason, createdAt = System.currentTimeMillis(),
        )
        outbox.put(item)
        return item
    }

    suspend fun queueScan(employeeId: Long, direction: String, rfid: String, score: Float?) =
        add("scan", employeeId, direction, rfid, score?.toDouble(), null)

    suspend fun queueRejected(employeeId: Long?, direction: String?, rfid: String?, reason: String, score: Float? = null) =
        add("rejected", employeeId, direction, rfid, score?.toDouble(), reason)

    fun observeRecent() = outbox.observeRecent()
    fun observeWaiting() = outbox.observeWaiting()
    fun observeFailed() = outbox.observeFailed()
    suspend fun retryFailed() = outbox.retryFailed()
    suspend fun clearFailed() = outbox.clearFailed()

    // ---------------------------------------------------------------- cards

    /** Saves a card read on the tablet for [employeeId] and queues it for the server. */
    suspend fun assignCard(employeeId: Long, uid: String): String? {
        val key = normalizeRfidUid(uid)
        val other = employees.all().firstOrNull { it.id != employeeId && it.card != null && normalizeRfidUid(it.card) == key }
        if (other != null) return other.displayName
        employees.setCard(employeeId, key)
        add("card", employeeId, null, key, null, null)
        return null
    }

    // ---------------------------------------------------------------- faces

    suspend fun hasFace(employeeId: Long): Boolean = faces.find(employeeId) != null

    suspend fun templatesFor(employeeId: Long): List<FaceTemplate> =
        faces.find(employeeId)?.let { listOfNotNull(decode(it)) }.orEmpty()

    private fun decode(e: FaceEntity): FaceTemplate? = runCatching {
        FaceTemplate(FaceCodec.fromBytes(crypto.decrypt(e.encrypted)), e.liveness)
    }.getOrNull()

    /** Stores [template] for [employeeId] unless it is another person's face; queues the "face on tablet" flag. */
    suspend fun saveFace(employeeId: Long, template: FaceTemplate): FaceSaveResult {
        if (recognizer.canTellPeopleApart) {
            val byId = employees.all().associateBy { it.id }
            for (f in faces.all()) {
                if (f.employeeId == employeeId) continue
                val other = decode(f) ?: continue
                if (recognizer.similarity(template, other) >= prefs.matchThreshold) {
                    byId[f.employeeId]?.let { return FaceSaveResult.Duplicate(it) }
                }
            }
        }
        faces.put(FaceEntity(employeeId, crypto.encrypt(FaceCodec.toBytes(template.embedding)), template.livenessScore, System.currentTimeMillis()))
        employees.setFaceFlag(employeeId, true)
        add("face", employeeId, "true", null, null, null)
        return FaceSaveResult.Saved
    }

    suspend fun removeFace(employeeId: Long) {
        faces.delete(employeeId)
        employees.setFaceFlag(employeeId, false)
        add("face", employeeId, "false", null, null, null)
    }

    /** Builds the person's face from the photo HR saved for the phone clock-in. */
    suspend fun faceFromReferencePhoto(employeeId: Long): FaceSaveResult? {
        val response = try { api.referencePhoto(employeeId) } catch (e: java.io.IOException) { return null }
        if (!response.isSuccessful) return null
        val bytes = response.body()?.bytes() ?: return null
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return FaceSaveResult.NoFace
        val template = recognizer.enrollFace(bitmap) ?: return FaceSaveResult.NoFace
        return saveFace(employeeId, template)
    }
}
