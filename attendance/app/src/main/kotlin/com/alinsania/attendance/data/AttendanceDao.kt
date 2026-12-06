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

    @Query("SELECT * FROM scans WHERE studentId = :studentId AND scannedAtMs >= :fromMs AND outcome = 'RECORDED' ORDER BY scannedAtMs DESC LIMIT 1")
    suspend fun lastScanSince(studentId: Long, fromMs: Long): ScanEntity?

    @Insert
    suspend fun insertScan(scan: ScanEntity)

    @Query(
        "SELECT sc.uuid AS uuid, sc.studentId AS studentId, sc.direction AS direction, " +
            "sc.scannedAtMs AS scannedAtMs, sc.withoutSignIn AS withoutSignIn, sc.synced AS synced, " +
            "sc.outcome AS outcome, sc.reason AS reason, " +
            "st.name AS studentName, st.className AS className " +
            "FROM scans sc INNER JOIN students st ON st.id = sc.studentId " +
            "ORDER BY sc.scannedAtMs DESC LIMIT :limit",
    )
    fun recent(limit: Int): Flow<List<ScanRow>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertStudents(students: List<StudentEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCards(cards: List<CardEntity>)

    @Query("SELECT * FROM students WHERE id = :id")
    suspend fun student(id: Long): StudentEntity?

    @Query("SELECT uid FROM cards WHERE studentId = :studentId LIMIT 1")
    suspend fun cardOf(studentId: Long): String?

    @Query("SELECT * FROM students ORDER BY name")
    fun students(): Flow<List<StudentEntity>>

    @Query("SELECT COUNT(*) FROM students")
    suspend fun studentCount(): Int

    // Face templates
    @Insert
    suspend fun insertTemplate(t: FaceTemplateEntity)

    @Query("SELECT * FROM face_templates WHERE studentId = :studentId")
    suspend fun templatesFor(studentId: Long): List<FaceTemplateEntity>

    @Query("DELETE FROM face_templates WHERE studentId = :studentId")
    suspend fun deleteTemplates(studentId: Long)

    @Query("SELECT DISTINCT studentId FROM face_templates")
    fun enrolledStudentIds(): Flow<List<Long>>

    @Query("SELECT * FROM face_templates")
    suspend fun allTemplates(): List<FaceTemplateEntity>

    // Sync
    @Query("SELECT * FROM scans WHERE synced = 0 ORDER BY scannedAtMs LIMIT :limit")
    suspend fun unsynced(limit: Int): List<ScanEntity>

    @Query("UPDATE scans SET synced = 1 WHERE uuid IN (:uuids)")
    suspend fun markSynced(uuids: List<String>)

    @Query("SELECT COUNT(*) FROM scans WHERE synced = 0")
    fun unsyncedCount(): Flow<Int>

    @Query("DELETE FROM cards")
    suspend fun clearCards()

    @Query("DELETE FROM students")
    suspend fun clearStudents()
}
