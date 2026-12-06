package com.alinsania.attendance.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "students")
data class StudentEntity(
    @PrimaryKey val id: Long,
    val name: String,
    val className: String,
    /** The student's school code. The server identifies students by this when scans are uploaded. */
    val code: String = "",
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
    /** RECORDED (attendance) or REJECTED (card read but the face check failed; kept as a reason only, no image). */
    val outcome: String = "RECORDED",
    val reason: String? = null,
    val faceScore: Float? = null,
    val faceConfirmed: Boolean? = null,
)

/** One face template, sealed (encrypted) with a Keystore key. Never leaves the device except to other attendance devices. */
@Entity(tableName = "face_templates", indices = [Index("studentId")])
class FaceTemplateEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val studentId: Long,
    val sealed: ByteArray,
    val createdAtMs: Long,
)

/** A scan joined with the student, for the history list. */
data class ScanRow(
    val uuid: String,
    val studentId: Long,
    val direction: String,
    val scannedAtMs: Long,
    val withoutSignIn: Boolean,
    val synced: Boolean,
    val outcome: String,
    val reason: String?,
    val studentName: String,
    val className: String,
)
