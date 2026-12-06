package com.alinsania.attendance.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** The dark rounded header, like the Muedu dashboards. */
@Composable
fun Hero(title: String, subtitle: String? = null, content: @Composable ColumnScope.() -> Unit = {}) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(bottomStart = 36.dp, bottomEnd = 36.dp))
            .background(Palette.HeroGradient)
            .statusBarsPadding()
            .padding(horizontal = 24.dp, vertical = 20.dp),
    ) {
        if (subtitle != null) {
            Text(subtitle, color = Palette.PaleGreen, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        }
        Text(title, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        content()
    }
}

/** White rounded card with the soft Muedu border. */
@Composable
fun SoftCard(modifier: Modifier = Modifier, tint: Color = Color.White, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = tint,
        border = BorderStroke(1.dp, Palette.CardBorder),
        shadowElevation = 1.dp,
    ) {
        Column(Modifier.padding(PaddingValues(18.dp)), content = content)
    }
}

/** Small rounded label, e.g. the device role. */
@Composable
fun Pill(text: String, background: Color = Palette.EmeraldSoft, color: Color = Palette.EmeraldDeep) {
    Box(Modifier.clip(RoundedCornerShape(100.dp)).background(background).padding(horizontal = 12.dp, vertical = 5.dp)) {
        Text(text, color = color, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

/** Big emerald-gradient button. */
@Composable
fun GradientButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Surface(onClick = onClick, modifier = modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = Color.Transparent) {
        Box(
            Modifier.background(Palette.EmeraldGradient).padding(vertical = 15.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(text, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        }
    }
}

/** One option of a choice list: highlighted when selected. */
@Composable
fun Choice(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = if (selected) Palette.EmeraldSoft else Color.White,
        border = BorderStroke(1.dp, if (selected) Palette.Emerald else Palette.CardBorder),
    ) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                label,
                color = if (selected) Palette.EmeraldDeep else Palette.Ink,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                fontSize = 15.sp,
            )
        }
    }
}

/** A clock that ticks every second, formatted for the device's language. */
@Composable
fun rememberClock(): Pair<String, String> {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = System.currentTimeMillis()
            delay(1_000)
        }
    }
    val zone = ZoneId.systemDefault()
    val time = DateTimeFormatter.ofPattern("HH:mm").format(Instant.ofEpochMilli(now).atZone(zone))
    val date = DateTimeFormatter.ofPattern("EEEE, d MMMM", Locale.getDefault()).format(Instant.ofEpochMilli(now).atZone(zone))
    return time to date
}

fun formatTime(ms: Long): String =
    DateTimeFormatter.ofPattern("HH:mm").format(Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault()))
