package com.alinsania.attendance

import android.app.Application

class AttendanceApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        com.alinsania.attendance.sync.SyncWorker.schedule(this)
    }
}
