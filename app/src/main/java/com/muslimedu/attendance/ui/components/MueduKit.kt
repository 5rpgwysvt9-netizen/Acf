package com.muslimedu.attendance.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.muslimedu.attendance.ui.theme.BrandGradientEnd
import com.muslimedu.attendance.ui.theme.BrandGradientStart
import com.muslimedu.attendance.ui.theme.BrandTeal
import com.muslimedu.attendance.ui.theme.HeroBottom
import com.muslimedu.attendance.ui.theme.HeroTop

/** Muedu's dark hero: ink fading to black. */
val HeroBrush: Brush = Brush.linearGradient(listOf(HeroTop, HeroBottom))

/** Muedu's green button/tile gradient. */
val GreenBrush: Brush = Brush.linearGradient(listOf(BrandGradientStart, BrandGradientEnd))

/**
 * The loading / offline / syncing screen: a ring of dots with a fading
 * trail that turns, and ONE word underneath. No logo, no paragraph.
 */
@Composable
fun OrbitLoader(
    label: String,
    modifier: Modifier = Modifier,
    color: Color = BrandTeal,
    dim: Boolean = false,
    onDark: Boolean = false,
) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        DotRing(size = 150.dp, color = if (dim) Color(0xFFD9A441) else color, durationMillis = if (dim) 3200 else 1600)
        Text(
            label,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = if (onDark) Color.White else if (dim) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onBackground,
            modifier = Modifier.padding(top = 34.dp),
        )
    }
}

/** 36 dots in a circle, fading from full to faint, turning once per [durationMillis]. */
@Composable
fun DotRing(size: androidx.compose.ui.unit.Dp, color: Color, durationMillis: Int = 1600, modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "ring")
    val angle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(durationMillis, easing = LinearEasing), RepeatMode.Restart),
        label = "angle",
    )
    Canvas(modifier = modifier.size(size)) {
        val n = 36
        val c = Offset(this.size.width / 2f, this.size.height / 2f)
        val dotR = this.size.width * 0.023f
        val r = this.size.width / 2f - dotR
        for (k in 0 until n) {
            val a = Math.toRadians((k * 360.0 / n) + angle - 90.0)
            val p = Offset(c.x + (r * Math.cos(a)).toFloat(), c.y + (r * Math.sin(a)).toFloat())
            drawCircle(color.copy(alpha = 1f - 0.85f * k / n), radius = dotR, center = p)
        }
    }
}

/**
 * Floating dark pill that heads every screen: [leading] (logo or back
 * button), a title with one small line under it, and [trailing] round
 * buttons. The same bar at the gate and inside the admin area.
 */
@Composable
fun HeroPill(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    subtitleDot: Color? = null,
    onBack: (() -> Unit)? = null,
    trailing: @Composable () -> Unit = {},
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(percent = 50))
            .background(HeroBrush)
            .padding(horizontal = 8.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            RoundGlassButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Back", tint = Color.White, modifier = Modifier.size(20.dp))
            }
        } else {
            BrandLogo(size = 38.dp, modifier = Modifier.border(1.5.dp, Color.White.copy(alpha = 0.4f), RoundedCornerShape(10.dp)))
        }
        Column(modifier = Modifier.weight(1f).padding(horizontal = 10.dp)) {
            Text(
                title,
                color = Color.White,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitle != null) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (subtitleDot != null) {
                        Box(modifier = Modifier.padding(end = 5.dp).size(7.dp).background(subtitleDot, CircleShape))
                    }
                    Text(
                        subtitle,
                        color = BrandGradientStart,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
        trailing()
    }
}

/** A round translucent button for use on the dark pill. */
@Composable
fun RoundGlassButton(onClick: () -> Unit, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = Color.White.copy(alpha = 0.14f),
        modifier = modifier.size(38.dp),
    ) {
        Box(contentAlignment = Alignment.Center) { content() }
    }
}

/** Small filled status chip (Muedu style): soft tint, bold label. */
@Composable
fun SoftChip(label: String, color: Color, modifier: Modifier = Modifier) {
    Surface(modifier = modifier, color = color.copy(alpha = 0.13f), shape = RoundedCornerShape(percent = 50)) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = color,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

/** Padding helper for full-width content under the pill. */
@Composable
fun PillColumn(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(modifier = modifier.fillMaxWidth().padding(horizontal = 14.dp)) { content() }
}
