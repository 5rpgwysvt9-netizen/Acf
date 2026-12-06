package com.alinsania.attendance.sync

import android.content.Context
import android.util.Base64
import com.alinsania.attendance.data.KeystoreVault
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Where this device sends its attendance. The device token is sealed with the Keystore; no secret ships in the APK. */
data class SyncConfig(val baseUrl: String, val token: String, val deviceName: String)

class SyncStore(context: Context, private val vault: KeystoreVault) {
    private val prefs = context.applicationContext.getSharedPreferences("sync", Context.MODE_PRIVATE)
    private val flow = MutableStateFlow(read())
    val config: StateFlow<SyncConfig?> = flow

    private val _status = MutableStateFlow<String?>(null)
    /** Last sync outcome shown in Settings. */
    val status: StateFlow<String?> = _status
    fun setStatus(text: String?) { _status.value = text }

    fun save(config: SyncConfig) {
        val sealed = Base64.encodeToString(vault.seal(config.token.toByteArray()), Base64.NO_WRAP)
        prefs.edit().putString("url", config.baseUrl).putString("token", sealed).putString("name", config.deviceName).apply()
        flow.value = config
    }

    fun clear() {
        prefs.edit().clear().apply()
        flow.value = null
    }

    private fun read(): SyncConfig? {
        val url = prefs.getString("url", null) ?: return null
        val sealed = prefs.getString("token", null) ?: return null
        return runCatching {
            SyncConfig(url, String(vault.unseal(Base64.decode(sealed, Base64.NO_WRAP))), prefs.getString("name", "") ?: "")
        }.getOrNull()
    }
}
