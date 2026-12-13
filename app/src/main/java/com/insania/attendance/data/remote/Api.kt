package com.insania.attendance.data.remote

import com.google.gson.JsonObject
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming

/** Every answer comes back as a raw JSON object; [ApiCall] unwraps `data` and maps errors. */
interface Api {
    @POST("login") suspend fun login(@Body body: Map<String, @JvmSuppressWildcards Any>): Response<JsonObject>
    @GET("me") suspend fun me(): Response<JsonObject>
    @POST("logout") suspend fun logout(): Response<JsonObject>
    @POST("me/password") suspend fun changePassword(@Body body: Map<String, String>): Response<JsonObject>

    @GET("attendance/me") suspend fun attendanceMe(): Response<JsonObject>
    @GET("attendance/records") suspend fun records(@Query("month") month: String): Response<JsonObject>

    @Multipart @POST("attendance/me/face")
    suspend fun registerFace(@Part photo: MultipartBody.Part, @Header("Idempotency-Key") key: String): Response<JsonObject>

    @Multipart @POST("attendance/clock")
    suspend fun clock(
        @Part("action") action: RequestBody,
        @Part photo: MultipartBody.Part?,
        @Header("Idempotency-Key") key: String,
    ): Response<JsonObject>

    @Streaming @GET("attendance/records/{id}/photo/{which}")
    suspend fun dayPhoto(@Path("id") id: Long, @Path("which") which: String): Response<ResponseBody>

    @POST("attendance/requests")
    suspend fun addRequest(@Body body: Map<String, String>, @Header("Idempotency-Key") key: String): Response<JsonObject>
    @GET("attendance/requests") suspend fun requests(@Query("month") month: String): Response<JsonObject>

    @GET("attendance/kiosk/roster") suspend fun roster(): Response<JsonObject>
    @POST("attendance/kiosk/scan")
    suspend fun scan(@Body body: Map<String, @JvmSuppressWildcards Any?>, @Header("Idempotency-Key") key: String): Response<JsonObject>
    @POST("attendance/kiosk/rejected")
    suspend fun rejected(@Body body: Map<String, @JvmSuppressWildcards Any?>, @Header("Idempotency-Key") key: String): Response<JsonObject>
    @POST("attendance/kiosk/heartbeat") suspend fun heartbeat(@Body body: Map<String, @JvmSuppressWildcards Any?>): Response<JsonObject>
    @PUT("attendance/kiosk/employees/{id}/face")
    suspend fun faceFlag(@Path("id") id: Long, @Body body: Map<String, Boolean>, @Header("Idempotency-Key") key: String): Response<JsonObject>
    @PUT("attendance/kiosk/employees/{id}/card")
    suspend fun setCard(@Path("id") id: Long, @Body body: Map<String, String>, @Header("Idempotency-Key") key: String): Response<JsonObject>
    @Streaming @GET("attendance/kiosk/employees/{id}/reference-photo")
    suspend fun referencePhoto(@Path("id") id: Long): Response<ResponseBody>
}
