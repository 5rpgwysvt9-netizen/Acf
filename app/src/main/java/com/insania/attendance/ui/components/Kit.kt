package com.insania.attendance.ui.components

import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.toArgb
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.insania.attendance.ui.theme.AccentGold
import com.insania.attendance.ui.theme.AccentRed
import com.insania.attendance.ui.theme.AccentRedContainer
import com.insania.attendance.ui.theme.HeroBottom
import com.insania.attendance.ui.theme.AccentSuccess
import com.insania.attendance.ui.theme.BrandPrimary

/*
 * The Insania design kit. Every screen is built from these and nothing else
 * (no raw Material Card / Button / OutlinedTextField), so spacing, radii,
 * type and colour can't drift from the prototype.
 */

/** Colours a badge or chip can take. */
enum class Tone { Green, Amber, Red, Blue, Grey }

@Composable
private fun Tone.fg(): Color = when (this) {
    Tone.Green -> BrandPrimary
    Tone.Amber -> AccentGold
    Tone.Red -> AccentRed
    Tone.Blue -> Color(0xFF2F63C8)
    Tone.Grey -> MaterialTheme.colorScheme.onSurfaceVariant
}

/** White rounded card; the base of every list and panel. */
@Composable
fun KitCard(modifier: Modifier = Modifier, padding: Int = 16, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        shape = RoundedCornerShape(24.dp),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 1.dp,
        modifier = modifier.fillMaxWidth(),
    ) { Column(modifier = Modifier.padding(padding.dp), content = content) }
}

/** One white card holding rows separated by hairlines. */
@Composable
fun <T> KitList(items: List<T>, modifier: Modifier = Modifier, row: @Composable (T) -> Unit) {
    Surface(
        shape = RoundedCornerShape(24.dp),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 1.dp,
        modifier = modifier.fillMaxWidth(),
    ) {
        Column {
            items.forEachIndexed { i, item ->
                if (i > 0) KitDivider()
                row(item)
            }
        }
    }
}

@Composable
fun KitDivider() = HorizontalDivider(
    modifier = Modifier.padding(horizontal = 16.dp),
    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f),
)

/** Round icon tile (soft green by default). */
@Composable
fun KitIcon(icon: ImageVector, modifier: Modifier = Modifier, tone: Tone = Tone.Green, size: Int = 40, description: String? = null) {
    val c = tone.fg()
    Box(
        modifier = modifier.size(size.dp).clip(CircleShape).background(c.copy(alpha = 0.14f)),
        contentAlignment = Alignment.Center,
    ) { Icon(icon, contentDescription = description, tint = c, modifier = Modifier.size((size * 0.5f).dp)) }
}

/** A list row: leading, title + optional one line, trailing. */
@Composable
fun KitRow(
    title: String,
    modifier: Modifier = Modifier,
    sub: String? = null,
    onClick: (() -> Unit)? = null,
    leading: @Composable (() -> Unit)? = null,
    trailing: @Composable RowScope.() -> Unit = {},
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .let { if (onClick != null) it.clickable(onClick = onClick) else it }
            .padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) {
            leading()
            Box(Modifier.size(12.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (sub != null) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
        trailing()
    }
}

/** Small pill: text, an icon, or both. */
@Composable
fun KitBadge(modifier: Modifier = Modifier, text: String? = null, icon: ImageVector? = null, tone: Tone = Tone.Green, onClick: (() -> Unit)? = null) {
    val c = tone.fg()
    Surface(
        shape = RoundedCornerShape(50),
        color = c.copy(alpha = 0.14f),
        modifier = modifier.let { if (onClick != null) it.clip(RoundedCornerShape(50)).clickable(onClick = onClick) else it },
    ) {
        Row(modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
            if (icon != null) Icon(icon, contentDescription = null, tint = c, modifier = Modifier.size(14.dp))
            if (icon != null && text != null) Box(Modifier.size(4.dp))
            if (text != null) Text(text, color = c, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        }
    }
}

/** Filter pill; the selected one is solid ink. */
@Composable
fun KitFilter(selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier, text: String? = null, icon: ImageVector? = null) {
    val fg = if (selected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
    Surface(
        shape = RoundedCornerShape(50),
        color = if (selected) HeroBottom else MaterialTheme.colorScheme.surfaceVariant,
        modifier = modifier.clip(RoundedCornerShape(50)).clickable(onClick = onClick),
    ) {
        Row(modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (icon != null) Icon(icon, contentDescription = text, tint = fg, modifier = Modifier.size(16.dp))
            if (text != null) Text(text, color = fg, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        }
    }
}

/** Segmented choice (Morning / Whole day, In / Out / Late ...). */
@Composable
fun KitSegments(count: Int, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, label: @Composable (Int, Color) -> Unit) {
    Row(
        modifier = modifier.fillMaxWidth().clip(RoundedCornerShape(50)).background(MaterialTheme.colorScheme.surfaceVariant).padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for (i in 0 until count) {
            val on = i == selected
            val fg = if (on) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(50))
                    .background(if (on) MaterialTheme.colorScheme.surface else Color.Transparent)
                    .clickable { onSelect(i) }
                    .padding(vertical = 10.dp),
                contentAlignment = Alignment.Center,
            ) { label(i, fg) }
        }
    }
}

/** Green gradient pill button. [content] is usually a Text or an Icon. */
@Composable
fun KitButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, loading: Boolean = false, content: @Composable () -> Unit) {
    val grey = Brush.linearGradient(listOf(Color(0xFFCFD8D4), Color(0xFFCFD8D4)))
    Box(
        modifier = modifier
            .height(54.dp)
            .clip(RoundedCornerShape(50))
            .background(if (enabled) GreenBrush else grey)
            .clickable(enabled = enabled && !loading, onClick = onClick)
            .padding(horizontal = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        if (loading) DotRing(size = 30.dp, color = Color.White, durationMillis = 1200)
        else androidx.compose.foundation.layout.Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) { content() }
    }
}

@Composable
fun KitButtonText(text: String) = Text(text, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

/** Quiet grey (or red) pill button. */
@Composable
fun KitSoftButton(onClick: () -> Unit, modifier: Modifier = Modifier, danger: Boolean = false, enabled: Boolean = true, content: @Composable () -> Unit) {
    Box(
        modifier = modifier
            .height(50.dp)
            .clip(RoundedCornerShape(50))
            .background(if (danger) AccentRedContainer else MaterialTheme.colorScheme.surfaceVariant)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center,
    ) {
        androidx.compose.foundation.layout.Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) { content() }
    }
}

@Composable
fun KitSoftText(text: String, danger: Boolean = false) =
    Text(text, color = if (danger) AccentRed else MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)

/** Rounded text field with an icon, no floating label. */
@Composable
fun KitField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    singleLine: Boolean = true,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    trailing: @Composable (() -> Unit)? = null,
    keyboardOptions: androidx.compose.foundation.text.KeyboardOptions = androidx.compose.foundation.text.KeyboardOptions.Default,
    keyboardActions: androidx.compose.foundation.text.KeyboardActions = androidx.compose.foundation.text.KeyboardActions.Default,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        placeholder = { Text(placeholder) },
        leadingIcon = icon?.let { { Icon(it, contentDescription = null) } },
        trailingIcon = trailing,
        singleLine = singleLine,
        shape = RoundedCornerShape(18.dp),
        visualTransformation = visualTransformation,
        keyboardOptions = keyboardOptions,
        keyboardActions = keyboardActions,
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f),
            focusedBorderColor = MaterialTheme.colorScheme.primary,
        ),
        modifier = modifier.fillMaxWidth(),
    )
}

/** On/off switch in Insania green. */
@Composable
fun KitSwitch(checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Switch(
        checked = checked,
        onCheckedChange = onCheckedChange,
        colors = SwitchDefaults.colors(checkedTrackColor = AccentSuccess, checkedThumbColor = Color.White),
    )
}

/** Soft rectangular chip for a time or value (6:00 AM). */
@Composable
fun KitValue(text: String, modifier: Modifier = Modifier, onClick: (() -> Unit)? = null) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceVariant,
        modifier = modifier.let { if (onClick != null) it.clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick) else it },
    ) { Text(text, style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) }
}

/** The admin-home tile: icon, chevron, bold title. */
@Composable
fun KitTile(icon: ImageVector, title: String, modifier: Modifier = Modifier, warn: Boolean = false, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(24.dp),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 1.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f)),
        modifier = modifier.clip(RoundedCornerShape(24.dp)).clickable(onClick = onClick),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                KitIcon(icon, tone = if (warn) Tone.Amber else Tone.Green, size = 42, modifier = Modifier.weight(1f, fill = false))
                Box(Modifier.weight(1f))
            }
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, modifier = Modifier.padding(top = 18.dp))
        }
    }
}

/** Animated tick that draws itself once (Lottie). [color] recolours the stroke. */
@androidx.compose.runtime.Composable
fun KitCheck(
    color: androidx.compose.ui.graphics.Color,
    size: androidx.compose.ui.unit.Dp,
    modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier,
) {
    val composition by com.airbnb.lottie.compose.rememberLottieComposition(
        com.airbnb.lottie.compose.LottieCompositionSpec.RawRes(com.insania.attendance.R.raw.check_draw),
    )
    val progress by com.airbnb.lottie.compose.animateLottieCompositionAsState(composition, iterations = 1)
    val props = com.airbnb.lottie.compose.rememberLottieDynamicProperties(
        com.airbnb.lottie.compose.rememberLottieDynamicProperty(
            property = com.airbnb.lottie.LottieProperty.STROKE_COLOR,
            value = color.toArgb(),
            keyPath = arrayOf("**"),
        ),
    )
    com.airbnb.lottie.compose.LottieAnimation(
        composition = composition,
        progress = { progress },
        dynamicProperties = props,
        modifier = modifier.size(size),
    )
}
