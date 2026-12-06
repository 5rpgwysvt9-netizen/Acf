package com.alinsania.attendance.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface AttendanceDao {
    @Query("SELECT s.* FROM students s INNER JOIN cards c ON c.studentId = s.id WHERE c.uid = :uid LIMIT 1")
    suspend fun studentForCard(uid: String): StudentEntity?

    @Query("SELECT * FROM scans WHERE studentId = :studentId AND scannedAtMs >= :fromMs ORDER BY scannedAtMs DESC LIMIT 1")
    suspend fun lastScanSince(studentId: Long, fromMs: Long): ScanEntity?

    @Insert
    suspend fun insertScan(scan: ScanEntity)

    @Query(
        "SELECT sc.uuid AS uuid, sc.studentId AS studentId, sc.direction AS direction, " +
            "sc.scannedAtMs AS scannedAtMs, sc.withoutSignIn AS withoutSignIn, sc.synced AS synced, " +
            "st.name AS studentName, st.className AS className " +
            "FROM scans sc INNER JOIN students st ON st.id = sc.studentId " +
            "ORDER BY sc.scannedAtMs DESC LIMIT :limit",
    )
    fun recent(limit: Int): Flow<List<ScanRow>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertStudents(students: List<StudentEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCards(cards: List<CardEntity>)

    @Query("SELECT COUNT(*) FROM students")
    suspend fun studentCount(): Int
}
