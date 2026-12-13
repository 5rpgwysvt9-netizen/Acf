package com.insania.attendance

import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.insania.attendance.data.repo.KioskSync
import com.insania.attendance.rfid.RfidManager
import com.insania.attendance.ui.nav.AppRoot
import com.insania.attendance.ui.theme.InsaniaAttendanceTheme
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    @Inject lateinit var rfid: RfidManager
    @Inject lateinit var kioskSync: KioskSync

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            InsaniaAttendanceTheme {
                AppRoot(onKioskLock = ::lockKiosk)
            }
        }
    }

    /** Door mode: screen stays on and the app is pinned (Android asks once to confirm pinning). */
    private fun lockKiosk(on: Boolean) {
        if (on) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            runCatching { startLockTask() }
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            runCatching { stopLockTask() }
        }
    }

    override fun onStart() { super.onStart(); kioskSync.appOnScreen = true }
    override fun onStop() { kioskSync.appOnScreen = false; super.onStop() }

    // A keyboard-emulation card reader "types" the card number; offer it the keys unless a text field is being typed in.
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (currentFocus?.onCheckIsTextEditor() != true && rfid.dispatchKeyEvent(event)) return true
        return super.dispatchKeyEvent(event)
    }
}
