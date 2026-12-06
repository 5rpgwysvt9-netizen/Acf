package com.alinsania.attendance.data

import android.content.Context
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.AdminPin
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.core.FaceMode
import com.alinsania.attendance.reader.ReaderSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Device settings kept on the device. Nothing secret is stored here. */
class SettingsStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val flow = MutableStateFlow(read())
    val state: StateFlow<ReaderSettings> = flow

    fun update(change: (ReaderSettings) -> ReaderSettings) {
        val next = change(flow.value)
        prefs.edit()
            .putString("role", next.role.name)
            .putString("format", next.format.name)
            .putBoolean("reversed", next.reversed)
            .putInt("byteLength", next.byteLength ?: 0)
            .putString("faceMode", next.faceMode.name)
            .putFloat("faceThreshold", next.faceThreshold)
            .apply()
        flow.value = next
    }

    private fun read() = ReaderSettings(
        role = enumOr(prefs.getString("role", null), DeviceRole.BOTH),
        format = enumOr(prefs.getString("format", null), CardUid.Format.HEX),
        reversed = prefs.getBoolean("reversed", false),
        byteLength = prefs.getInt("byteLength", 0).takeIf { it > 0 },
        faceMode = enumOr(prefs.getString("faceMode", null), FaceMode.OFF),
        faceThreshold = prefs.getFloat("faceThreshold", ReaderSettings().faceThreshold),
    )

    // The admin PIN protects Settings and face enrolment. Only a salted hash is kept.
    fun hasPin(): Boolean = AdminPin.decode(prefs.getString("pin", null)) != null
    fun setPin(pin: String): Boolean {
        val created = AdminPin.create(pin) ?: return false
        prefs.edit().putString("pin", created.encode()).apply()
        return true
    }
    fun checkPin(pin: String): Boolean = AdminPin.decode(prefs.getString("pin", null))?.matches(pin) == true

    private inline fun <reified E : Enum<E>> enumOr(name: String?, fallback: E): E =
        enumValues<E>().firstOrNull { it.name == name } ?: fallback
}
