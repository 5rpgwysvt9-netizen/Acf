package com.insania.attendance.data.repo

import com.google.gson.JsonObject
import com.insania.attendance.data.remote.Api
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.LoginData
import com.insania.attendance.data.remote.UserDto
import com.insania.attendance.data.remote.apiCall
import com.insania.attendance.data.remote.parse
import com.insania.attendance.data.remote.parseAt
import com.insania.attendance.data.session.Session
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthRepo @Inject constructor(
    private val api: Api,
    private val session: Session,
    private val prefs: KioskPrefs,
) {
    suspend fun login(login: String, password: String, remember: Boolean): ApiResult<UserDto> {
        val body = mapOf<String, Any>(
            "login" to login.trim(),
            "password" to password,
            "device_name" to prefs.tabletName,
            "remember" to remember,
        )
        val result = apiCall({ api.login(body) }) { it.parse<LoginData>() }
        return when (result) {
            is ApiResult.Ok -> {
                val token = result.data.token
                val user = result.data.user
                if (token.isNullOrBlank() || user == null) {
                    ApiResult.Err(result.status, "BAD_ANSWER", "The server's answer was not understood.")
                } else {
                    session.signIn(token, user)
                    ApiResult.Ok(user, result.status)
                }
            }
            is ApiResult.Err -> result
        }
    }

    /** Fetches the user again (permissions can change). A network failure keeps the cached user. */
    suspend fun refresh(): ApiResult<UserDto> {
        val result = apiCall({ api.me() }) { root: JsonObject -> root.parseAt<UserDto>("user") ?: root.parse<UserDto>() }
        if (result is ApiResult.Ok) session.update(result.data)
        return result
    }

    suspend fun changePassword(current: String, new: String): ApiResult<Unit> {
        val result = apiCall({
            api.changePassword(
                mapOf("current_password" to current, "password" to new, "password_confirmation" to new),
            )
        }) { }
        if (result is ApiResult.Ok) refresh()
        return result
    }

    /** Ends the token on the server (best effort) and clears it here. Queued scans stay. */
    suspend fun logout() {
        runCatching { api.logout() }
        session.expire()
    }
}
