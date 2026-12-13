package com.insania.attendance.data.repo

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.google.gson.JsonObject
import com.insania.attendance.data.remote.Api
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.MeDto
import com.insania.attendance.data.remote.MonthDto
import com.insania.attendance.data.remote.TimeRequestDto
import com.insania.attendance.data.remote.apiCall
import com.insania.attendance.data.remote.parse
import com.insania.attendance.data.remote.parseAt
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.ByteArrayOutputStream
import java.io.IOException
import javax.inject.Inject
import javax.inject.Singleton

/** Face photo shrunk to about 640 px on the long side, as the contract asks. */
fun Bitmap.toUploadJpeg(): ByteArray {
    val longSide = maxOf(width, height)
    val scaled = if (longSide > 640) Bitmap.createScaledBitmap(this, width * 640 / longSide, height * 640 / longSide, true) else this
    val out = ByteArrayOutputStream()
    scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
    return out.toByteArray()
}

@Singleton
class PhoneRepo @Inject constructor(private val api: Api) {
    private fun photoPart(jpeg: ByteArray) =
        MultipartBody.Part.createFormData("photo", "photo.jpg", jpeg.toRequestBody("image/jpeg".toMediaType()))

    suspend fun me(): ApiResult<MeDto> = apiCall({ api.attendanceMe() }) { it.parse<MeDto>() }

    /** One month for any month; the answer is the same shape as `attendance/me` (the month object may sit at the top). */
    suspend fun month(month: String): ApiResult<MonthDto> = apiCall({ api.records(month) }) { root: JsonObject ->
        root.parseAt<MonthDto>("month")?.takeIf { it.days != null } ?: root.parse<MonthDto>()
    }

    suspend fun registerFace(jpeg: ByteArray, key: String): ApiResult<Unit> =
        apiCall({ api.registerFace(photoPart(jpeg), key) }) { }

    suspend fun clock(action: String, jpeg: ByteArray?, key: String): ApiResult<MeDto> =
        apiCall({
            api.clock(action.toRequestBody("text/plain".toMediaType()), jpeg?.let { photoPart(it) }, key)
        }) { it.parse<MeDto>() }

    suspend fun addRequest(date: String, clockIn: String, clockOut: String?, note: String?, key: String): ApiResult<TimeRequestDto> {
        val body = HashMap<String, String>()
        body["date"] = date
        body["clock_in"] = clockIn
        if (!clockOut.isNullOrBlank()) body["clock_out"] = clockOut
        if (!note.isNullOrBlank()) body["note"] = note
        return apiCall({ api.addRequest(body, key) }) { it.parse<TimeRequestDto>() }
    }

    suspend fun requests(month: String): ApiResult<List<TimeRequestDto>> = apiCall({ api.requests(month) }) { root: JsonObject ->
        val arr = root.getAsJsonArray("requests") ?: root.getAsJsonArray("data") ?: root.getAsJsonArray("items")
        arr?.map { com.insania.attendance.data.remote.gson.fromJson(it, TimeRequestDto::class.java) }.orEmpty()
    }

    /** The photo of a day (`which` = in | out), loaded with the bearer token and kept in memory only. */
    suspend fun dayPhoto(recordId: Long, which: String): Bitmap? = try {
        val r = api.dayPhoto(recordId, which)
        r.body()?.takeIf { r.isSuccessful }?.bytes()?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
    } catch (e: IOException) { null }
}
