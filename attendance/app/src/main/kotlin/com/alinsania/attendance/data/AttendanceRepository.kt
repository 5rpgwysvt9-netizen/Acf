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
import java.time.ZoneId
import java.util.UUID

/** What a card tap led to. */
sealed interface ScanResult {
    data class Recorded(
        val student: StudentEntity,
        val direction: Direction,
        val atMs: Long,
        val withoutSignIn: Boolean,
    ) : ScanResult

    data class Ignored(val student: StudentEntity, val reason: IgnoreReason) : ScanResult

    data class UnknownCard(val uid: String) : ScanResult
}

class AttendanceRepository(
    private val dao: AttendanceDao,
    private val engine: ScanEngine = ScanEngine(),
    private val clock: () -> Long = System::currentTimeMillis,
    private val zone: ZoneId = ZoneId.systemDefault(),
) {
    // Two reads of the same card a moment apart must not both pass the checks.
    private val lock = Mutex()

    fun recent(limit: Int = 100): Flow<List<ScanRow>> = dao.recent(limit)

    suspend fun onCard(uid: String, role: DeviceRole): ScanResult = lock.withLock {
        val student = dao.studentForCard(uid)
        if (student == null) {
            ScanResult.UnknownCard(uid)
        } else {
        val now = clock()
        val startOfDay = java.time.Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
            .atStartOfDay(zone).toInstant().toEpochMilli()
        val last = dao.lastScanSince(student.id, startOfDay)?.let {
            LastScan(Direction.valueOf(it.direction), it.scannedAtMs)
        }
        when (val decision = engine.decide(role, last, now)) {
            is Decision.Ignore -> ScanResult.Ignored(student, decision.reason)
            is Decision.Record -> {
                dao.insertScan(
                    ScanEntity(
                        uuid = UUID.randomUUID().toString(),
                        studentId = student.id,
                        direction = decision.direction.name,
                        scannedAtMs = now,
                        withoutSignIn = decision.withoutSignIn,
                    ),
                )
                ScanResult.Recorded(student, decision.direction, now, decision.withoutSignIn)
            }
        }
        }
    }

    /** Fictional students and cards, for trying the app without a reader or a server. */
    suspend fun loadDemoRoster(): List<DemoStudent> {
        val demo = DemoRoster.students
        dao.upsertStudents(demo.map { StudentEntity(it.id, it.name, it.className) })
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
