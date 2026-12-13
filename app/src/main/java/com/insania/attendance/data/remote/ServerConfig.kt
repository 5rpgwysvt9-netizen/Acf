package com.insania.attendance.data.remote

import android.content.Context
import com.insania.attendance.BuildConfig
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

/** The server address the person typed (or the built-in default), always ending in /server/api/. */
@Singleton
class ServerConfig @Inject constructor(@ApplicationContext context: Context) {
    private val prefs = context.getSharedPreferences("server", Context.MODE_PRIVATE)

    fun baseUrl(): String = prefs.getString("url", null) ?: BuildConfig.DEFAULT_SERVER

    fun save(input: String) {
        prefs.edit().putString("url", normalize(input)).apply()
    }

    companion object {
        fun normalize(input: String): String {
            var s = input.trim().trimEnd('/')
            if (s.isEmpty()) return BuildConfig.DEFAULT_SERVER
            if (!s.startsWith("http://") && !s.startsWith("https://")) s = "https://$s"
            if (!s.contains("/server/api")) s += "/server/api"
            return "$s/"
        }
    }
}
