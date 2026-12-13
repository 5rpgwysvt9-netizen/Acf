package com.insania.attendance.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.insania.attendance.ui.theme.BrandTeal

/** The app mark: a green rounded tile with a check ring. [tint] recolours the glyph. */
@Composable
fun BrandLogo(size: Dp, modifier: Modifier = Modifier, tint: Color? = null) {
    Box(
        modifier = modifier.size(size).clip(RoundedCornerShape(size * 0.26f)).background(GreenBrush),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            Icons.Filled.CheckCircle,
            contentDescription = null,
            tint = tint ?: Color.White,
            modifier = Modifier.size(size * 0.58f),
        )
    }
}

/**
 * Full-screen backdrop for the entry screens (splash, sign-in, sync):
 * the logo's own look - a soft teal glow from the top-right corner fading
 * into the mint background.
 */
@Composable
fun BrandBackdrop(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    val background = MaterialTheme.colorScheme.background
    Surface(modifier = modifier.fillMaxSize(), color = background) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                // Cached per size: the gradient isn't rebuilt on every frame
                // while the keyboard slides in and the screen redraws.
                .drawWithCache {
                    val glow = Brush.radialGradient(
                        colors = listOf(BrandTeal.copy(alpha = 0.18f), Color.Transparent),
                        center = Offset(size.width, 0f),
                        radius = size.maxDimension * 0.75f,
                    )
                    onDrawBehind { drawRect(glow) }
                },
            content = content,
        )
    }
}

/** Circular initials badge - used where a student/admin photo isn't available. */
@Composable
fun InitialsAvatar(name: String?, color: Color, modifier: Modifier = Modifier, size: Dp = 40.dp) {
    val initials = name.orEmpty()
        .split(' ')
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercase() }
        .ifEmpty { "?" }
    Box(
        modifier = modifier.size(size).background(color.copy(alpha = 0.14f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            initials,
            color = color,
            fontWeight = FontWeight.Bold,
            style = if (size >= 56.dp) MaterialTheme.typography.titleLarge else MaterialTheme.typography.labelLarge,
        )
    }
}
