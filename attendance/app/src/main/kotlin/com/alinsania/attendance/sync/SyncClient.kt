package com.alinsania.attendance.sync

import com.alinsania.attendance.data.CardEntity
import com.alinsania.attendance.data.ScanEntity
import com.alinsania.attendance.data.StudentEntity
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant

class SyncException(message: String, val retryable: Boolean) : Exception(message)

data class Roster(val students: List<StudentEntity>, val cards: List<CardEntity>)

/** Talks to the Muedu server over HTTPS. See server-changes/API.md for the contract. */
class SyncClient {
    fun pair(baseUrl: String, code: String, deviceName: String, role: String): SyncConfig {
        val body = JSONObject().put("code", code).put("device_name", deviceName).put("role", role)
        val json = request(baseUrl, "api/attendance/pair", "POST", null, body)
        return SyncConfig(normalise(baseUrl), json.getString("token"), deviceName)
    }

    fun roster(config: SyncConfig): Roster {
        val json = request(config.baseUrl, "api/attendance/roster", "GET", config.token, null)
        val students = ArrayList<StudentEntity>()
        val cards = ArrayList<CardEntity>()
        val arr = json.getJSONArray("students")
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val id = o.getLong("id")
            students += StudentEntity(id, o.getString("name"), o.optString("class", ""))
            val uids = o.optJSONArray("cards") ?: JSONArray()
            for (j in 0 until uids.length()) cards += CardEntity(uids.getString(j).uppercase(), id)
        }
        return Roster(students, cards)
    }

    /** Sends scans; returns the uuids the server now has (new or already known), safe to mark as sent. */
    fun upload(config: SyncConfig, scans: List<ScanEntity>): List<String> {
        val events = JSONArray()
        for (s in scans) {
            events.put(
                JSONObject()
                    .put("device_event_id", s.uuid)
                    .put("student_id", s.studentId)
                    .put("direction", s.direction)
                    .put("scanned_at", Instant.ofEpochMilli(s.scannedAtMs).toString())
                    .put("outcome", s.outcome)
                    .put("reason", s.reason ?: JSONObject.NULL)
                    .put("face_score", s.faceScore?.toDouble() ?: JSONObject.NULL)
                    .put("face_confirmed", s.faceConfirmed ?: JSONObject.NULL)
                    .put("without_sign_in", s.withoutSignIn),
            )
        }
        val json = request(config.baseUrl, "api/attendance/events", "POST", config.token, JSONObject().put("events", events))
        val done = json.getJSONArray("stored_ids")
        return List(done.length()) { done.getString(it) }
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
            if (code in 200..299) return JSONObject(text)
            val msg = runCatching { JSONObject(text).optString("message") }.getOrNull().orEmpty().ifBlank { "Server said $code" }
            // 4xx other than timeouts/rate limits will not fix themselves; 401 means the device was revoked.
            throw SyncException(msg, retryable = code >= 500 || code == 408 || code == 429)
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
