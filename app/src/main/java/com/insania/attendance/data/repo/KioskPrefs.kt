package com.insania.attendance.data.repo

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

/** Door-tablet settings that live on the device (not secrets). */
@Singleton
class KioskPrefs @Inject constructor(@ApplicationContext context: Context) {
    private val p = context.getSharedPreferences("kiosk", Context.MODE_PRIVATE)

    /** Stable id of this tablet, made once. */
    val deviceUid: String
        get() = p.getString("uid", null) ?: UUID.randomUUID().toString().also { p.edit().putString("uid", it).apply() }

    var tabletName: String
        get() = p.getString("name", null) ?: android.os.Build.MODEL
        set(v) = p.edit().putString("name", v.trim()).apply()

    /** The tablet is running as the door tablet (heartbeat, roster, upload loops are on). */
    var kioskMode: Boolean
        get() = p.getBoolean("mode", false)
        set(v) = p.edit().putBoolean("mode", v).apply()

    var matchThreshold: Float
        get() = p.getFloat("threshold", 0.75f)
        set(v) = p.edit().putFloat("threshold", v).apply()

    var timezone: String?
        get() = p.getString("tz", null)
        set(v) = p.edit().putString("tz", v).apply()

    var cutoffTime: String?
        get() = p.getString("cutoff", null)
        set(v) = p.edit().putString("cutoff", v).apply()

    var closedToday: Boolean
        get() = p.getBoolean("closed", false)
        set(v) = p.edit().putBoolean("closed", v).apply()

    var holiday: String?
        get() = p.getString("holiday", null)
        set(v) = p.edit().putString("holiday", v).apply()

    var lastRosterAt: Long
        get() = p.getLong("roster_at", 0)
        set(v) = p.edit().putLong("roster_at", v).apply()

    var lastUploadAt: Long
        get() = p.getLong("upload_at", 0)
        set(v) = p.edit().putLong("upload_at", v).apply()

    var lastHeartbeatAt: Long
        get() = p.getLong("heartbeat_at", 0)
        set(v) = p.edit().putLong("heartbeat_at", v).apply()
}
