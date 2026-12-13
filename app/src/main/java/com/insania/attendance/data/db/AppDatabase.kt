package com.insania.attendance.data.db

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

/** A person on the door tablet's roster. [card] is the one active card number. */
@Entity(tableName = "employees")
data class EmployeeEntity(
    @PrimaryKey val id: Long,
    val employeeNo: String?,
    val nameEn: String?,
    val nameAr: String?,
    val department: String?,
    val position: String?,
    val card: String?,
    /** HR's flag: a face is on a tablet. The face itself is in [FaceEntity]. */
    val serverFace: Boolean,
    val shiftStart: String?,
    val shiftEnd: String?,
    val graceMinutes: Int,
    val workDays: String,
    val referencePhoto: String?,
) {
    val displayName: String get() = nameEn?.takeIf { it.isNotBlank() } ?: nameAr ?: "#$id"
}

/** Who already has a Coming In or Going Out today, from any source (rewritten at each roster download). */
@Entity(tableName = "clocked")
data class ClockedEntity(@PrimaryKey val employeeId: Long, val clockIn: String?, val clockOut: String?)

/** A face enrolled on this tablet: encrypted embedding, never the photo. */
@Entity(tableName = "faces")
data class FaceEntity(
    @PrimaryKey val employeeId: Long,
    val encrypted: ByteArray,
    val liveness: Float,
    val enrolledAt: Long,
)

/**
 * One thing to tell the server, kept until it is sent: a confirmed scan, a refused attempt,
 * or a card / face flag change. [deviceEventId] doubles as the Idempotency-Key.
 */
@Entity(tableName = "outbox")
data class OutboxEntity(
    @PrimaryKey val deviceEventId: String,
    /** scan | rejected | face | card */
    val kind: String,
    val employeeId: Long?,
    /** in | out for scans; "true" / "false" for a face flag */
    val direction: String?,
    val scannedAt: String,
    val rfidUid: String?,
    val faceScore: Double?,
    val reason: String?,
    val createdAt: Long,
    val tries: Int = 0,
    val nextAt: Long = 0,
    /** waiting | done | failed | refused */
    val status: String = "waiting",
    val message: String? = null,
)

@Dao
interface EmployeeDao {
    @Query("SELECT * FROM employees ORDER BY nameEn")
    fun observeAll(): Flow<List<EmployeeEntity>>
    @Query("SELECT * FROM employees") suspend fun all(): List<EmployeeEntity>
    @Query("SELECT * FROM employees WHERE id = :id") suspend fun find(id: Long): EmployeeEntity?
    @Query("SELECT COUNT(*) FROM employees") fun count(): Flow<Int>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun upsert(list: List<EmployeeEntity>)
    @Query("DELETE FROM employees WHERE id NOT IN (:keep)") suspend fun deleteNotIn(keep: List<Long>)
    @Query("DELETE FROM employees") suspend fun deleteAll()
    @Query("UPDATE employees SET card = :card WHERE id = :id") suspend fun setCard(id: Long, card: String?)
    @Query("UPDATE employees SET serverFace = :flag WHERE id = :id") suspend fun setFaceFlag(id: Long, flag: Boolean)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun putClocked(list: List<ClockedEntity>)
    @Query("DELETE FROM clocked") suspend fun clearClocked()
    @Query("SELECT * FROM clocked") suspend fun clocked(): List<ClockedEntity>
}

@Dao
interface FaceDao {
    @Query("SELECT * FROM faces WHERE employeeId = :id") suspend fun find(id: Long): FaceEntity?
    @Query("SELECT * FROM faces") suspend fun all(): List<FaceEntity>
    @Query("SELECT employeeId FROM faces") fun observeIds(): Flow<List<Long>>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun put(face: FaceEntity)
    @Query("DELETE FROM faces WHERE employeeId = :id") suspend fun delete(id: Long)
    @Query("DELETE FROM faces WHERE employeeId NOT IN (:keep)") suspend fun deleteNotIn(keep: List<Long>)
    @Query("DELETE FROM faces") suspend fun deleteAll()
}

@Dao
interface OutboxDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun put(item: OutboxEntity)
    @Query("SELECT * FROM outbox WHERE status = 'waiting' ORDER BY createdAt LIMIT 1")
    suspend fun oldestWaitingItem(): OutboxEntity?
    @Query("SELECT COUNT(*) FROM outbox WHERE status = 'waiting'") suspend fun waiting(): Int
    @Query("SELECT COUNT(*) FROM outbox WHERE status = 'waiting'") fun observeWaiting(): Flow<Int>
    @Query("SELECT COUNT(*) FROM outbox WHERE status = 'failed'") suspend fun failed(): Int
    @Query("SELECT COUNT(*) FROM outbox WHERE status = 'failed'") fun observeFailed(): Flow<Int>
    @Query("SELECT * FROM outbox WHERE kind IN ('scan','rejected') ORDER BY createdAt DESC LIMIT 40")
    fun observeRecent(): Flow<List<OutboxEntity>>
    @Query("SELECT * FROM outbox WHERE kind = 'scan' AND employeeId = :id AND status IN ('waiting','done') AND scannedAt LIKE :prefix")
    suspend fun scansOnDay(id: Long, prefix: String): List<OutboxEntity>
    @Query("SELECT COUNT(*) FROM outbox WHERE kind = 'card' AND employeeId = :id AND status = 'waiting'")
    suspend fun waitingCard(id: Long): Int
    @Query("SELECT COUNT(*) FROM outbox WHERE kind = 'face' AND employeeId = :id AND status = 'waiting'")
    suspend fun waitingFace(id: Long): Int
    @Query("SELECT MIN(createdAt) FROM outbox WHERE status = 'waiting'") suspend fun oldestWaiting(): Long?
    @Query("UPDATE outbox SET status = 'waiting', tries = 0, nextAt = 0 WHERE status = 'failed'") suspend fun retryFailed()
    @Query("DELETE FROM outbox WHERE status IN ('done','refused') AND createdAt < :before") suspend fun prune(before: Long)
    @Query("DELETE FROM outbox WHERE status = 'failed'") suspend fun clearFailed()
}

@Database(
    entities = [EmployeeEntity::class, ClockedEntity::class, FaceEntity::class, OutboxEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun employees(): EmployeeDao
    abstract fun faces(): FaceDao
    abstract fun outbox(): OutboxDao
}
