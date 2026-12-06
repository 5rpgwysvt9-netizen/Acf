package com.alinsania.attendance.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

/** Muedu's palette (public_html/dashboard.css), so the app looks like the web app. */
object Palette {
    val Emerald = Color(0xFF1FAE64)
    val EmeraldDeep = Color(0xFF0F7A3D)
    val EmeraldSoft = Color(0xFFE5F8F5)
    val PaleGreen = Color(0xFF7FD9A8)
    val Ink = Color(0xFF1C1C1E)
    val Subtle = Color(0xFF8E8E93)
    val Background = Color(0xFFF4F6F5)
    val HeroTop = Color(0xFF1C1C1E)
    val HeroBottom = Color(0xFF000000)
    val Amber = Color(0xFFA16207)
    val Red = Color(0xFFC0392B)
    val RedSoft = Color(0xFFFDECEA)
    val AmberSoft = Color(0xFFFEF3C7)
    val CardBorder = Color(0x0F111827)

    /** linear-gradient(135deg, pale-green, emerald-deep) */
    val EmeraldGradient = Brush.linearGradient(listOf(PaleGreen, EmeraldDeep))
    val HeroGradient = Brush.verticalGradient(listOf(HeroTop, HeroBottom))
}

private val Scheme = lightColorScheme(
    primary = Palette.Emerald,
    onPrimary = Color.White,
    background = Palette.Background,
    surface = Color.White,
    onSurface = Palette.Ink,
    onBackground = Palette.Ink,
    secondaryContainer = Palette.EmeraldSoft,
    onSecondaryContainer = Palette.EmeraldDeep,
)

@Composable
fun AttendanceTheme(content: @Composable () -> Unit) {
    // Light only, like the web app. (isSystemInDarkTheme kept referenced for a later dark mode.)
    @Suppress("UNUSED_VARIABLE") val dark = isSystemInDarkTheme()
    MaterialTheme(colorScheme = Scheme, content = content)
}
