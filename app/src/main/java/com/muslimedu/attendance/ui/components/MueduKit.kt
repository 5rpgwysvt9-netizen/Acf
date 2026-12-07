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
 * The loading / offline / syncing screen: the logo with two small dots
 * circling it and ONE word underneath. Nothing else - no paragraph.
 */
@Composable
fun OrbitLoader(
    label: String,
    modifier: Modifier = Modifier,
    color: Color = BrandTeal,
    dim: Boolean = false,
    onDark: Boolean = false,
) {
    val transition = rememberInfiniteTransition(label = "orbit")
    val outer by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(2600, easing = LinearEasing), RepeatMode.Restart),
        label = "outer",
    )
    val inner by transition.animateFloat(
        initialValue = 360f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(tween(4000, easing = LinearEasing), RepeatMode.Restart),
        label = "inner",
    )
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(modifier = Modifier.size(136.dp), contentAlignment = Alignment.Center) {
            Canvas(modifier = Modifier.size(136.dp)) {
                val c = Offset(size.width / 2f, size.height / 2f)
                val rOuter = size.width / 2f - 6.dp.toPx()
                val rInner = rOuter - 16.dp.toPx()
                drawCircle(color.copy(alpha = 0.28f), radius = rOuter, center = c, style = Stroke(width = 1.5.dp.toPx()))
                drawCircle(color.copy(alpha = 0.18f), radius = rInner, center = c, style = Stroke(width = 1.dp.toPx()))
                fun dot(angle: Float, r: Float, radius: Float, col: Color) {
                    val rad = Math.toRadians(angle.toDouble() - 90.0)
                    val p = Offset(c.x + (r * Math.cos(rad)).toFloat(), c.y + (r * Math.sin(rad)).toFloat())
                    drawCircle(col.copy(alpha = 0.25f), radius = radius * 2.2f, center = p)
                    drawCircle(col, radius = radius, center = p)
                }
                dot(outer, rOuter, 6.dp.toPx(), color)
                dot(inner, rInner, 4.dp.toPx(), BrandGradientStart)
            }
            BrandLogo(size = 64.dp)
        }
        Text(
            label,
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = if (onDark) Color.White else if (dim) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onBackground,
            modifier = Modifier.padding(top = 28.dp),
        )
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
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.5.dp, Color.White.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                    .background(Color.White.copy(alpha = 0.08f)),
                contentAlignment = Alignment.Center,
            ) { BrandLogo(size = 26.dp) }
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
