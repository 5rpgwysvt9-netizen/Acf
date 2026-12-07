package com.muslimedu.attendance.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

/** Logo teal on white cards over a pale mint background - see Color.kt for why buttons use the darker [BrandPrimary]. */
private val LightColorScheme = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = Color.White,
    primaryContainer = BrandPrimaryContainer,
    onPrimaryContainer = BrandPrimaryDark,
    secondary = AccentSlate,
    onSecondary = Color.White,
    secondaryContainer = AccentSlateContainer,
    onSecondaryContainer = AccentSlate,
    tertiary = AccentGold,
    onTertiary = Color.White,
    tertiaryContainer = AccentGoldContainer,
    onTertiaryContainer = AccentGold,
    error = AccentRed,
    onError = Color.White,
    errorContainer = AccentRedContainer,
    onErrorContainer = AccentRed,
    background = BackgroundLight,
    onBackground = TextPrimary,
    surface = SurfaceLight,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceVariantLight,
    onSurfaceVariant = TextSecondary,
    outline = OutlineLight,
    outlineVariant = OutlineLight,
    // Cards, dialogs and menus draw from these since Material3 1.2 - left
    // unset they fall back to the baseline lavender-grey, off-brand here.
    surfaceTint = BrandPrimary,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFF8FAF9),
    surfaceContainer = Color(0xFFF3F6F5),
    surfaceContainerHigh = Color(0xFFEEF2F0),
    surfaceContainerHighest = Color(0xFFE8EDEB),
)

/** A deliberate dark palette from the same teal - previously the stock Compose template purple. */
private val DarkColorScheme = darkColorScheme(
    primary = BrandPrimaryOnDark,
    onPrimary = BrandPrimaryDark,
    primaryContainer = BrandPrimaryContainerDark,
    onPrimaryContainer = BrandPrimaryContainer,
    secondary = AccentSlateContainer,
    onSecondary = AccentSlate,
    tertiary = AccentGoldContainer,
    onTertiary = AccentGold,
    error = AccentRedContainer,
    onError = AccentRed,
    background = BackgroundDark,
    onBackground = TextPrimaryDark,
    surface = SurfaceDark,
    onSurface = TextPrimaryDark,
    surfaceVariant = SurfaceVariantDark,
    onSurfaceVariant = TextSecondaryDark,
    outline = OutlineDark,
    outlineVariant = OutlineDark,
    surfaceTint = BrandPrimaryOnDark,
    surfaceContainerLowest = Color(0xFF080C0B),
    surfaceContainerLow = Color(0xFF111716),
    surfaceContainer = Color(0xFF151B1A),
    surfaceContainerHigh = Color(0xFF1B2221),
    surfaceContainerHighest = Color(0xFF212928),
)

/**
 * No dynamic (wallpaper) color: on Android 12+ it would replace the brand
 * teal with whatever the device wallpaper suggests.
 */
@Composable
fun MuslimEduAttendanceTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            // Status bar blends into the mint/dark background rather than a
            // solid teal band, with icons dark-on-light / light-on-dark.
            window.statusBarColor = colorScheme.background.toArgb()
            window.navigationBarColor = colorScheme.background.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !darkTheme
                isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        shapes = AppShapes,
        content = content,
    )
}
