package com.insania.attendance.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * Brand palette taken from the app logo: a single mid teal ([BrandTeal],
 * the logo's exact #369A8E) on a pale mint ground.
 *
 * The logo teal only reaches ~3.4:1 against white, too low for button
 * labels and body text, so interactive/text color is [BrandPrimary] - the
 * same hue darkened to 5.1:1. [BrandTeal] is for the logo itself, gradients,
 * large icons and decoration. Status accents are chosen to stay readable as
 * text on white (>= 4.5:1) and to be told apart from the teal: amber for
 * "out"/warnings, coral red for errors, slate for neutral info. "In"/success
 * uses the brand teal itself.
 */
val BrandTeal = Color(0xFF1FAE64)
val BrandPrimary = Color(0xFF0F7A3D)
val BrandPrimaryDark = Color(0xFF0A5A2D)
val BrandPrimaryLight = Color(0xFF7FD9A8)
val BrandPrimaryContainer = Color(0xFFE5F8F5)

val AccentSuccess = BrandPrimary
val AccentSuccessContainer = BrandPrimaryContainer

val AccentGold = Color(0xFFA16207)
val AccentGoldContainer = Color(0xFFFEF3C7)

val AccentRed = Color(0xFFB91C1C)
val AccentRedContainer = Color(0xFFFEE2E2)

val AccentSlate = Color(0xFF3D6680)
val AccentSlateContainer = Color(0xFFDCE8F0)

/** "Going out" - a clear blue, told apart from the teal "coming in" at a glance (5.3:1 on white). */
val AccentBlue = Color(0xFF2F63C8)
val AccentBlueContainer = Color(0xFFE2EBFB)

/** The face-capture frame's border - brighter than [BrandPrimary] so it stands out over a live camera feed. */
val ScanFrameGreen = Color(0xFF7FD9A8)

val SurfaceLight = Color(0xFFFFFFFF)
val BackgroundLight = Color(0xFFF6F8F7)
val SurfaceVariantLight = Color(0xFFF1F3F2)
val TextPrimary = Color(0xFF1C1C1E)
val TextSecondary = Color(0xFF6B6F73)
val OutlineLight = Color(0xFFE3E7E5)

// Dark scheme: the same teal lifted for contrast on a deep teal-black ground.
val BrandPrimaryOnDark = Color(0xFF7FD9A8)
val BrandPrimaryContainerDark = Color(0xFF10302A)
val BackgroundDark = Color(0xFF0B0F0E)
val SurfaceDark = Color(0xFF151B1A)
val SurfaceVariantDark = Color(0xFF1E2625)
val TextPrimaryDark = Color(0xFFF2F4F3)
val TextSecondaryDark = Color(0xFF98A3A0)
val OutlineDark = Color(0xFF2F3A38)

val Success = AccentSuccess
val Error = AccentRed
val Warning = AccentGold

/** Insania's dark hero (logo blue to deep navy) used for pill bars and the Going Out tile. */
val HeroTop = Color(0xFF0B3C91)
val HeroBottom = Color(0xFF061B45)
val BrandGradientStart = Color(0xFF7FD9A8)
val BrandGradientEnd = Color(0xFF0F7A3D)

