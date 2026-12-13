package com.insania.attendance.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.ServerConfig
import com.insania.attendance.data.repo.AuthRepo
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AuthUi(val busy: Boolean = false, val error: String? = null, val offline: Boolean = false, val done: Boolean = false)

@HiltViewModel
class AuthViewModel @Inject constructor(private val auth: AuthRepo, private val config: ServerConfig) : ViewModel() {
    private val _ui = MutableStateFlow(AuthUi())
    val ui: StateFlow<AuthUi> = _ui.asStateFlow()
    val server: String get() = config.baseUrl()

    fun signIn(serverText: String, login: String, password: String, remember: Boolean) {
        if (_ui.value.busy) return
        config.save(serverText)
        viewModelScope.launch {
            _ui.value = AuthUi(busy = true)
            _ui.value = when (val r = auth.login(login, password, remember)) {
                is ApiResult.Ok -> AuthUi(done = true)
                is ApiResult.Err -> AuthUi(error = r.message, offline = r.network)
            }
        }
    }

    fun changePassword(current: String, new: String) {
        if (_ui.value.busy) return
        viewModelScope.launch {
            _ui.value = AuthUi(busy = true)
            _ui.value = when (val r = auth.changePassword(current, new)) {
                is ApiResult.Ok -> AuthUi(done = true)
                is ApiResult.Err -> AuthUi(
                    error = (listOf(r.message) + r.fields.values.flatten()).distinct().joinToString("\n"),
                    offline = r.network,
                )
            }
        }
    }

    fun reset() { _ui.value = AuthUi() }
}
