package com.alinsania.attendance.data

import com.alinsania.attendance.core.Decision
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.core.Direction
import com.alinsania.attendance.core.IgnoreReason
import com.alinsania.attendance.core.LastScan
import com.alinsania.attendance.core.ScanEngine
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.Instant
import java.time.ZoneId
import java.util.UUID

/** Why a face check did not pass. */
enum class FaceReject { NO_TEMPLATE, MISMATCH, LIVENESS, NO_FACE, MODEL_MISSING }

/** What the face check found, when one was done. */
data class FaceInfo(val score: Float?, val confirmed: Boolean)

/** What a card tap led to. */
sealed interface ScanResult {
    data class Recorded(
        val student: StudentEntity,
        val direction: Direction,
        val atMs: Long,
        val withoutSignIn: Boolean,
        val faceConfirmed: Boolean?,
    ) : ScanResult

    data class Ignored(val student: StudentEntity, val reason: IgnoreReason) : ScanResult

    data class UnknownCard(val uid: String) : ScanResult

    /** The card was read but the person was not confirmed. Nothing is recorded as attendance. */
    data class FaceRejected(val student: StudentEntity, val reason: FaceReject, val score: Float?) : ScanResult
}

class AttendanceRepository(
    private val dao: AttendanceDao,
    private val engine: ScanEngine = ScanEngine(),
    private val clock: () -> Long = System::currentTimeMillis,
    private val zone: ZoneId = ZoneId.systemDefault(),
    private val inTransaction: suspend (suspend () -> Unit) -> Unit = { it() },
) {
    // Two reads of the same card a moment apart must not both pass the checks.
    private val lock = Mutex()

    fun recent(limit: Int = 100): Flow<List<ScanRow>> = dao.recent(limit)
    fun students(): Flow<List<StudentEntity>> = dao.students()

    suspend fun unsynced(limit: Int) = dao.unsynced(limit)
    suspend fun studentOf(id: Long) = dao.student(id)
    suspend fun cardOf(studentId: Long) = dao.cardOf(studentId)
    suspend fun markSynced(uuids: List<String>) { if (uuids.isNotEmpty()) dao.markSynced(uuids) }
    fun unsyncedCount(): Flow<Int> = dao.unsyncedCount()

    /** Replaces the card list with the server's and updates students; one transaction so a crash never leaves no cards. */
    suspend fun applyRoster(roster: com.alinsania.attendance.sync.Roster) = inTransaction {
        dao.clearCards()
        dao.upsertStudents(roster.students)
        dao.upsertCards(roster.cards)
    }

    suspend fun lookup(uid: String): StudentEntity? = dao.studentForCard(uid)

    /** What would happen if this student scanned now. Records nothing. */
    suspend fun evaluate(student: StudentEntity, role: DeviceRole): Decision =
        engine.decide(role, lastToday(student.id, clock()), clock())

    /** Records the scan if the rules still allow it (checked again here, under the lock). */
    suspend fun commit(student: StudentEntity, role: DeviceRole, face: FaceInfo?): ScanResult = lock.withLock {
        val now = clock()
        when (val decision = engine.decide(role, lastToday(student.id, now), now)) {
            is Decision.Ignore -> ScanResult.Ignored(student, decision.reason)
            is Decision.Record -> {
                dao.insertScan(
                    ScanEntity(
                        uuid = UUID.randomUUID().toString(),
                        studentId = student.id,
                        direction = decision.direction.name,
                        scannedAtMs = now,
                        withoutSignIn = decision.withoutSignIn,
                        faceScore = face?.score,
                        faceConfirmed = face?.confirmed,
                    ),
                )
                ScanResult.Recorded(student, decision.direction, now, decision.withoutSignIn, face?.confirmed)
            }
        }
    }

    /** Keeps a failed check as a reason and a score only. No image is ever stored. */
    suspend fun reject(student: StudentEntity, direction: Direction, reason: FaceReject, score: Float?): ScanResult =
        lock.withLock {
            dao.insertScan(
                ScanEntity(
                    uuid = UUID.randomUUID().toString(),
                    studentId = student.id,
                    direction = direction.name,
                    scannedAtMs = clock(),
                    withoutSignIn = false,
                    outcome = "REJECTED",
                    reason = reason.name,
                    faceScore = score,
                    faceConfirmed = false,
                ),
            )
            ScanResult.FaceRejected(student, reason, score)
        }

    /** Card-only attendance (face check off). */
    suspend fun onCard(uid: String, role: DeviceRole): ScanResult {
        val student = lookup(uid) ?: return ScanResult.UnknownCard(uid)
        return commit(student, role, null)
    }

    private suspend fun lastToday(studentId: Long, now: Long): LastScan? {
        val startOfDay = Instant.ofEpochMilli(now).atZone(zone).toLocalDate().atStartOfDay(zone).toInstant().toEpochMilli()
        return dao.lastScanSince(studentId, startOfDay)?.let { LastScan(Direction.valueOf(it.direction), it.scannedAtMs) }
    }

    /** Fictional students and cards, for trying the app without a reader or a server. */
    suspend fun loadDemoRoster(): List<DemoStudent> {
        val demo = DemoRoster.students
        dao.upsertStudents(demo.map { StudentEntity(it.id, it.name, it.className, "DEMO-" + it.id) })
        dao.upsertCards(demo.map { CardEntity(it.cardUid, it.id) })
        return demo
    }
}

data class DemoStudent(val id: Long, val name: String, val className: String, val cardUid: String)

object DemoRoster {
    val students = listOf(
        DemoStudent(9001, "Demo Student A", "Grade 1", "D0000001"),
        DemoStudent(9002, "Demo Student B", "Grade 1", "D0000002"),
        DemoStudent(9003, "Demo Student C", "Grade 2", "D0000003"),
        DemoStudent(9004, "Demo Student D", "Grade 3", "D0000004"),
    )
}
