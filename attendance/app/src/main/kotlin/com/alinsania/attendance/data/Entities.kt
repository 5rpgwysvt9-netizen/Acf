package com.alinsania.attendance.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "students")
data class StudentEntity(
    @PrimaryKey val id: Long,
    val name: String,
    val className: String,
)

/** One card number (canonical hex, see CardUid) assigned to one student. */
@Entity(tableName = "cards", indices = [Index("studentId")])
data class CardEntity(
    @PrimaryKey val uid: String,
    val studentId: Long,
)

/** A recorded scan. [uuid] is the one-per-scan id the server uses to avoid counting it twice. */
@Entity(tableName = "scans", indices = [Index(value = ["studentId", "scannedAtMs"])])
data class ScanEntity(
    @PrimaryKey val uuid: String,
    val studentId: Long,
    val direction: String,
    val scannedAtMs: Long,
    val withoutSignIn: Boolean,
    val synced: Boolean = false,
)

/** A scan joined with the student, for the history list. */
data class ScanRow(
    val uuid: String,
    val studentId: Long,
    val direction: String,
    val scannedAtMs: Long,
    val withoutSignIn: Boolean,
    val synced: Boolean,
    val studentName: String,
    val className: String,
)
