package com.insania.attendance.data.remote

import com.insania.attendance.data.session.Session
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor
import okhttp3.Response

const val PLACEHOLDER_BASE = "https://insania.invalid/server/api/"
private const val PLACEHOLDER_PATH = "/server/api/"

/** Retrofit is built once against a placeholder; this points every call at the address the person chose. */
class BaseUrlInterceptor(private val config: ServerConfig) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val base = config.baseUrl().toHttpUrlOrNull() ?: return chain.proceed(request)
        val relative = request.url.encodedPath.removePrefix(PLACEHOLDER_PATH)
        val url = base.newBuilder()
            .addEncodedPathSegments(relative)
            .encodedQuery(request.url.encodedQuery)
            .build()
        return chain.proceed(request.newBuilder().url(url).build())
    }
}

/** Bearer token + JSON; a 401 anywhere (but sign-in) ends the session. */
class AuthInterceptor(private val session: Session) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val builder = chain.request().newBuilder().header("Accept", "application/json")
        session.token()?.let { builder.header("Authorization", "Bearer $it") }
        val request = builder.build()
        val response = chain.proceed(request)
        if (response.code == 401 && !request.url.encodedPath.endsWith("/login")) session.expire()
        return response
    }
}
