package com.insania.attendance.data.remote

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import retrofit2.Response
import java.io.IOException
import kotlin.math.min

/** A server answer or a failure, with the fields the app's rules look at. */
sealed class ApiResult<out T> {
    data class Ok<T>(val data: T, val status: Int, val replayed: Boolean = false) : ApiResult<T>()
    data class Err(
        val status: Int,
        val code: String?,
        val message: String,
        val fields: Map<String, List<String>> = emptyMap(),
        val retryAfterSec: Long? = null,
        val network: Boolean = false,
    ) : ApiResult<Nothing>() {
        /** Worth trying again later (section 4 of the contract). */
        val retryable: Boolean get() = network || status in RETRY_STATUS
        val unauthorized: Boolean get() = status == 401
    }

    fun okOrNull(): T? = (this as? Ok)?.data
}

val RETRY_STATUS = setOf(408, 425, 429, 500, 502, 503, 504, 520, 522, 524)

/** 30 s, doubling to 15 min, +-20 %; the server's Retry-After wins when present. */
fun waitMs(attempt: Int, retryAfterSec: Long? = null): Long {
    if (retryAfterSec != null && retryAfterSec > 0) return min(retryAfterSec, 3600L) * 1000
    val base = min(30_000L * (1L shl maxOf(0, min(attempt, 12) - 1)), 900_000L)
    return (base * (0.8 + Math.random() * 0.4)).toLong()
}

@PublishedApi internal val gson = Gson()

/** Runs one request and maps the answer. [parse] gets the `data` object (or the whole body when there is none). */
suspend fun <T> apiCall(request: suspend () -> Response<JsonObject>, parse: (JsonObject) -> T): ApiResult<T> {
    val response = try {
        request()
    } catch (e: IOException) {
        return ApiResult.Err(0, null, "No connection.", network = true)
    } catch (e: RuntimeException) {
        return ApiResult.Err(0, null, e.message ?: "Unexpected answer.", network = true)
    }
    if (response.isSuccessful) {
        val root = response.body() ?: JsonObject()
        val data = root.get("data")?.takeIf { it.isJsonObject }?.asJsonObject ?: root
        return try {
            ApiResult.Ok(parse(data), response.code(), response.headers()["Idempotent-Replayed"] == "true")
        } catch (e: RuntimeException) {
            ApiResult.Err(response.code(), "BAD_ANSWER", "The server's answer was not understood.")
        }
    }
    return errorOf(response.code(), response.errorBody()?.string(), response.headers()["Retry-After"]?.toLongOrNull())
}

fun errorOf(status: Int, body: String?, retryAfter: Long?): ApiResult.Err {
    val text = body.orEmpty()
    if (text.trimStart().startsWith("<")) {
        val msg = if (status == 403) "The website's protection blocked this request. Tell the System Admin." else "The server is busy. Try again later."
        return ApiResult.Err(status, null, msg, retryAfterSec = retryAfter)
    }
    val json = try { JsonParser.parseString(text).takeIf { it.isJsonObject }?.asJsonObject } catch (e: RuntimeException) { null }
    val fields = HashMap<String, List<String>>()
    json?.get("errors")?.takeIf { it.isJsonObject }?.asJsonObject?.entrySet()?.forEach { (k, v) ->
        fields[k] = if (v.isJsonArray) v.asJsonArray.map { it.asString } else listOf(v.asString)
    }
    return ApiResult.Err(
        status = status,
        code = json?.get("code")?.takeIf { it.isJsonPrimitive }?.asString,
        message = json?.get("message")?.takeIf { it.isJsonPrimitive }?.asString ?: "Request failed ($status).",
        fields = fields,
        retryAfterSec = retryAfter,
    )
}

inline fun <reified T> JsonObject.parse(): T = gson.fromJson(this, T::class.java)
inline fun <reified T> JsonObject.parseAt(key: String): T? = get(key)?.takeIf { !it.isJsonNull }?.let { gson.fromJson(it, T::class.java) }
