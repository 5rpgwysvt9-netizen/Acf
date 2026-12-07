package com.muslimedu.attendance.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.muslimedu.attendance.R

/** DM Sans, the font of the Muedu design (OFL; see assets/licenses/dmsans-NOTICE.txt). */
val DmSans = FontFamily(
    Font(R.font.dm_sans_regular, FontWeight.Normal),
    Font(R.font.dm_sans_medium, FontWeight.Medium),
    Font(R.font.dm_sans_semibold, FontWeight.SemiBold),
    Font(R.font.dm_sans_bold, FontWeight.Bold),
    Font(R.font.dm_sans_extrabold, FontWeight.ExtraBold),
)

private fun s(weight: FontWeight, size: Int, line: Int, spacing: Double = 0.0) =
    TextStyle(fontFamily = DmSans, fontWeight = weight, fontSize = size.sp, lineHeight = line.sp, letterSpacing = spacing.sp)

/** The full Material 3 scale, set in DM Sans with the prototype's tight tracking. */
val Typography = Typography(
    displayLarge = s(FontWeight.ExtraBold, 57, 62, -1.5),
    displayMedium = s(FontWeight.ExtraBold, 46, 50, -1.8),
    displaySmall = s(FontWeight.ExtraBold, 36, 40, -1.2),
    headlineLarge = s(FontWeight.ExtraBold, 32, 38, -0.8),
    headlineMedium = s(FontWeight.ExtraBold, 28, 34, -0.7),
    headlineSmall = s(FontWeight.Bold, 24, 30, -0.5),
    titleLarge = s(FontWeight.ExtraBold, 21, 27, -0.4),
    titleMedium = s(FontWeight.Bold, 16, 22, -0.2),
    titleSmall = s(FontWeight.Bold, 14, 20, -0.1),
    bodyLarge = s(FontWeight.Medium, 16, 24),
    bodyMedium = s(FontWeight.Medium, 14, 20),
    bodySmall = s(FontWeight.Medium, 12, 16),
    labelLarge = s(FontWeight.Bold, 14, 20),
    labelMedium = s(FontWeight.SemiBold, 12, 16),
    labelSmall = s(FontWeight.SemiBold, 11, 14),
)
