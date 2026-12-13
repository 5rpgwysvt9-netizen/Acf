package com.insania.attendance.data.session

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.gson.Gson
import com.insania.attendance.data.remote.UserDto
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import javax.inject.Inject
import javax.inject.Singleton

/** The signed-in person. Token and profile live in encrypted storage; `user` is what the UI watches. */
@Singleton
class Session @Inject constructor(@ApplicationContext context: Context) {
    private val gson = Gson()
    private val prefs = EncryptedSharedPreferences.create(
        context,
        "insania_session",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    private val _user = MutableStateFlow(load())
    val user: StateFlow<UserDto?> = _user.asStateFlow()

    private fun load(): UserDto? {
        if (prefs.getString(KEY_TOKEN, null) == null) return null
        return prefs.getString(KEY_USER, null)?.let { runCatching { gson.fromJson(it, UserDto::class.java) }.getOrNull() }
    }

    fun token(): String? = prefs.getString(KEY_TOKEN, null)

    fun signIn(token: String, user: UserDto) {
        prefs.edit().putString(KEY_TOKEN, token).putString(KEY_USER, gson.toJson(user)).apply()
        _user.value = user
    }

    fun update(user: UserDto) {
        prefs.edit().putString(KEY_USER, gson.toJson(user)).apply()
        _user.value = user
    }

    /** Sign out or a 401: the token goes, queued scans stay on the device. */
    fun expire() {
        prefs.edit().remove(KEY_TOKEN).remove(KEY_USER).apply()
        _user.value = null
    }

    companion object {
        private const val KEY_TOKEN = "token"
        private const val KEY_USER = "user"
    }
}
