package com.muslimedu.attendance.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import com.muslimedu.attendance.ui.components.HeroBrush
import com.muslimedu.attendance.ui.components.OrbitLoader

/** Shown only while the stored session is being restored - the logo, an orbit and one word. */
@Composable
fun SplashScreen() {
    Box(modifier = Modifier.fillMaxSize().background(HeroBrush), contentAlignment = Alignment.Center) {
        OrbitLoader(label = "Loading", onDark = true)
    }
}
