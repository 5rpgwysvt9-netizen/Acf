package com.alinsania.attendance.sync

import com.alinsania.attendance.data.CardEntity
import com.alinsania.attendance.data.ScanEntity
import com.alinsania.attendance.data.StudentEntity
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

class SyncException(message: String, val retryable: Boolean, val code: Int = 0) : Exception(message)

data class Roster(val students: List<StudentEntity>, val cards: List<CardEntity>)

/**
 * Talks to the existing Muedu gate API over HTTPS (see server-changes/API.md):
 * /api/login, /api/admin_gate_students, /api/admin_gate_attendance_scan and
 * /api/admin_gate_rejected_scan. Muedu itself texts and messages the parent when a scan is stored.
 */
class SyncClient(private val zone: ZoneId = ZoneId.systemDefault()) {
    /** Signs in once; only the returned token is kept, never the password. */
    fun signIn(baseUrl: String, login: String, password: String, deviceName: String): SyncConfig {
        val body = JSONObject().put("email", login).put("password", password).put("device_name", "Attendance: $deviceName")
        val json = request(baseUrl, "api/login", "POST", null, body)
        if (json.optBoolean("requires_two_factor")) throw SyncException("This account uses two-factor sign-in. Use a gate account without it.", false)
        return SyncConfig(normalise(baseUrl), json.getString("token"), deviceName)
    }

    fun roster(config: SyncConfig): Roster {
        val json = request(config.baseUrl, "api/admin_gate_students", "POST", config.token, JSONObject())
        val students = ArrayList<StudentEntity>()
        val cards = ArrayList<CardEntity>()
        val arr = json.getJSONArray("students")
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val id = o.getLong("student_id")
            students += StudentEntity(id, o.getString("name"), o.optString("section_name", "").takeIf { it != "null" }.orEmpty(), o.optString("code", ""))
            val uid = o.optString("rfid_uid", "")
            if (uid.isNotBlank() && uid != "null") cards += CardEntity(uid.trim().uppercase(), id)
        }
        return Roster(students, cards)
    }

    /** Sends one scan. Safe to repeat: the server recognises the scan's uuid and answers "already recorded". */
    fun send(config: SyncConfig, scan: ScanEntity, code: String, cardUid: String?) {
        val at = Instant.ofEpochMilli(scan.scannedAtMs).atZone(zone)
        val body = JSONObject()
            .put("code", code)
            .put("direction", scan.direction.lowercase())
            .put("date", at.format(DateTimeFormatter.ISO_LOCAL_DATE))
            .put("time", at.format(DateTimeFormatter.ofPattern("HH:mm")))
            .put("device_event_id", scan.uuid)
        if (cardUid != null) body.put("rfid_uid", cardUid)
        scan.faceScore?.let { body.put("face_score", it.toDouble()) }
        val path = if (scan.outcome == "REJECTED") {
            body.put("reason", scan.reason ?: "Face not confirmed")
            "api/admin_gate_rejected_scan"
        } else {
            body.put("rfid_verified", true)
            scan.faceConfirmed?.let { body.put("face_confirmed", it) }
            "api/admin_gate_attendance_scan"
        }
        request(config.baseUrl, path, "POST", config.token, body)
    }

    private fun normalise(baseUrl: String): String = baseUrl.trim().trimEnd('/')

    private fun request(baseUrl: String, path: String, method: String, token: String?, body: JSONObject?): JSONObject {
        val base = normalise(baseUrl)
        if (!base.startsWith("https://")) throw SyncException("The server address must start with https://", false)
        val conn = (URL("$base/$path").openConnection() as HttpURLConnection)
        try {
            conn.requestMethod = method
            conn.connectTimeout = 10_000
            conn.readTimeout = 20_000
            conn.setRequestProperty("Accept", "application/json")
            if (token != null) conn.setRequestProperty("Authorization", "Bearer $token")
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(body.toString().toByteArray()) }
            }
            val code = conn.responseCode
            val text = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code in 200..299) return if (text.isBlank()) JSONObject() else JSONObject(text)
            val msg = runCatching { JSONObject(text).optString("message") }.getOrNull().orEmpty().ifBlank { "Server said $code" }
            throw SyncException(msg, retryable = code >= 500 || code == 408 || code == 429, code = code)
        } catch (e: SyncException) {
            throw e
        } catch (e: java.io.IOException) {
            throw SyncException("No connection to the server", true)
        } catch (e: org.json.JSONException) {
            throw SyncException("The server answer was not understood", false)
        } finally {
            conn.disconnect()
        }
    }
}
