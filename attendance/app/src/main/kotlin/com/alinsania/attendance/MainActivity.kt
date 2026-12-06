package com.alinsania.attendance

import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.delay
import com.alinsania.attendance.core.FaceMode
import com.alinsania.attendance.ui.AppViewModel
import com.alinsania.attendance.ui.AttendanceTheme
import com.alinsania.attendance.ui.HistoryScreen
import com.alinsania.attendance.ui.Palette
import com.alinsania.attendance.ui.ScanScreen
import com.alinsania.attendance.ui.SettingsScreen

class MainActivity : ComponentActivity() {
    private val container get() = (application as AttendanceApp).container

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // A gate device stays awake.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : androidx.lifecycle.ViewModel> create(modelClass: Class<T>): T = AppViewModel(container) as T
        }
        setContent {
            AttendanceTheme {
                val vm: AppViewModel = viewModel(factory = factory)
                // Debug builds only: lets the CI emulator open a screen in a known state for screenshots.
                val scene = (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
                var tab by rememberSaveable { mutableIntStateOf(if (scene) intent.getIntExtra("tab", 0) else 0) }
                LaunchedEffect(Unit) { if (scene) runScene(vm) }
                val labels = listOf(R.string.tab_scan, R.string.tab_history, R.string.tab_settings)
                val glyphs = listOf("▭", "☰", "⚙")
                Scaffold(
                    containerColor = Palette.Background,
                    bottomBar = {
                        NavigationBar(containerColor = androidx.compose.ui.graphics.Color.White) {
                            labels.forEachIndexed { i, label ->
                                NavigationBarItem(
                                    selected = tab == i,
                                    onClick = { if (tab == 2 && i != 2) vm.lock(); tab = i },
                                    icon = { Text(glyphs[i]) },
                                    label = { Text(stringResource(label)) },
                                )
                            }
                        }
                    },
                ) { padding ->
                    Box(Modifier.fillMaxSize().padding(bottom = padding.calculateBottomPadding())) {
                        when (tab) {
                            0 -> ScanScreen(vm)
                            1 -> HistoryScreen(vm)
                            else -> SettingsScreen(vm)
                        }
                    }
                }
            }
        }
    }

    // A keyboard-style USB reader types the card number: take it before the screen does.
    private suspend fun runScene(vm: AppViewModel) {
        intent.getStringExtra("pin")?.let { if (vm.hasPin) vm.unlock(it) else vm.createPin(it) }
        intent.getStringExtra("facemode")?.let { vm.setFaceMode(FaceMode.valueOf(it)) }
        if (intent.getBooleanExtra("demo", false)) { vm.loadDemo(); delay(800) }
        intent.getStringExtra("taps")?.split(",")?.forEach { vm.demoTap(it); delay(900) }
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean =
        container.hidReader.onKeyEvent(event) || super.dispatchKeyEvent(event)
}
