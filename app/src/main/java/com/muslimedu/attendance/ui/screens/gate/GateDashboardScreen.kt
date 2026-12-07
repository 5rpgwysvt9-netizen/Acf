package com.muslimedu.attendance.ui.screens.gate

import android.content.Intent
import android.provider.Settings
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Nfc
import com.muslimedu.attendance.ui.components.GreenBrush
import com.muslimedu.attendance.ui.components.HeroBrush
import com.muslimedu.attendance.ui.components.HeroPill
import com.muslimedu.attendance.ui.components.RoundGlassButton
import com.muslimedu.attendance.ui.components.SoftChip
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AlarmOn
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.muslimedu.attendance.rfid.ReaderStatus
import com.muslimedu.attendance.ui.components.BrandLogo
import com.muslimedu.attendance.ui.theme.AccentBlue
import com.muslimedu.attendance.ui.theme.AccentGold
import com.muslimedu.attendance.ui.theme.AccentRed
import com.muslimedu.attendance.ui.theme.AccentSlate
import com.muslimedu.attendance.ui.theme.BrandPrimary
import com.muslimedu.attendance.ui.theme.BrandTeal
import com.muslimedu.attendance.viewmodel.GateDashboardViewModel
import com.muslimedu.attendance.viewmodel.GateDirection
import com.muslimedu.attendance.viewmodel.GateTodayStats
import java.text.DateFormat
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Date

private val CardShape = RoundedCornerShape(24.dp)

/**
 * The gate's home. Muedu look, little text: a dark pill with the gate's
 * state, one big number card, Coming In / Going Out tiles, one sync line and
 * the latest scans. A floating bar at the bottom reaches History and Admin.
 */
@Composable
fun GateDashboardScreen(
    adminName: String,
    onAdmin: () -> Unit,
    onOpen: (GateDirection) -> Unit,
    onHistory: () -> Unit,
    onSetUpSchedule: () -> Unit,
    viewModel: GateDashboardViewModel = hiltViewModel(),
) {
    val today by viewModel.today.collectAsState()
    val recent by viewModel.recent.collectAsState()
    val unsynced by viewModel.unsyncedCount.collectAsState()
    val failedUploads by viewModel.failedUploadCount.collectAsState()
    val lastSyncedAt by viewModel.lastSyncedAt.collectAsState()
    val isSyncing by viewModel.isSyncing.collectAsState()
    val isOnline by viewModel.isOnline.collectAsState()
    val readerStatus by viewModel.readerStatus.collectAsState()
    val schedule by viewModel.schedule.collectAsState()
    val now by viewModel.now.collectAsState()
    val clockWarning by viewModel.clockWarning.collectAsState()

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 10.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                val (sub, dot) = when {
                    !isOnline -> "Offline" to Color(0xFF8E8E93)
                    unsynced > 0 -> "$unsynced waiting" to AccentGold
                    else -> "Online" to BrandTeal
                }
                HeroPill(
                    title = adminName.ifBlank { "Gate" },
                    subtitle = sub,
                    subtitleDot = dot,
                    trailing = {
                        RoundGlassButton(onClick = onAdmin) {
                            Icon(Icons.Filled.Lock, contentDescription = "Admin", tint = Color.White, modifier = Modifier.size(19.dp))
                        }
                    },
                )
            }

            item { SummaryCard(today) }

            clockWarning?.let { warning -> item { AlertRow(warning, AccentRed, Icons.Filled.Schedule, openClock = true) } }
            if (!readerStatus.connected) item { AlertRow("No reader", AccentRed, Icons.Filled.Nfc) }
            if (failedUploads > 0) item { AlertRow("$failedUploads refused", AccentRed, Icons.Filled.CloudOff) }
            if (schedule == null) item { AlertRow("Set the schedule", AccentGold, Icons.Filled.Schedule, onClick = onSetUpSchedule) }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GateDirection.entries.forEach { direction ->
                        // Locked until the schedule's first opening for that direction;
                        // it unlocks by itself at that time (the view model's clock ticks).
                        val opensAt = schedule?.firstOpening(direction.apiValue)?.takeIf { now < it }
                        val sub = schedule?.let { "${it.perDay} a day" } ?: "Set up first"
                        if (opensAt != null) {
                            DirectionTile(direction, "Opens ${displayTime(opensAt.toString())}", locked = true, modifier = Modifier.weight(1f)) {}
                        } else {
                            DirectionTile(direction, sub, locked = schedule == null, modifier = Modifier.weight(1f)) {
                                if (schedule == null) onSetUpSchedule() else onOpen(direction)
                            }
                        }
                    }
                }
            }

            item {
                SyncLine(
                    unsynced = unsynced,
                    lastSyncedAt = lastSyncedAt,
                    isSyncing = isSyncing,
                    isOnline = isOnline,
                    onSyncNow = viewModel::syncNow,
                )
            }

            item {
                Row(modifier = Modifier.fillMaxWidth().padding(start = 4.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        "RECENT",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.ExtraBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        "View all",
                        style = MaterialTheme.typography.labelLarge,
                        color = BrandPrimary,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable(onClick = onHistory).padding(horizontal = 8.dp, vertical = 4.dp),
                    )
                }
                if (recent.isEmpty()) EmptyHistory()
            }

            items(recent.take(6), key = { it.id }) { scan -> GateRecordRow(scan, isSyncing, showDate = false) }
        }

        FloatingBar(
            onHistory = onHistory,
            onAdmin = onAdmin,
            modifier = Modifier.align(Alignment.BottomCenter).padding(start = 16.dp, end = 16.dp, bottom = 12.dp),
        )
    }
}

/** Floating pill: Gate (here) / History / Admin. */
@Composable
private fun FloatingBar(onHistory: () -> Unit, onAdmin: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.fillMaxWidth().shadow(14.dp, RoundedCornerShape(percent = 50)),
        shape = RoundedCornerShape(percent = 50),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(modifier = Modifier.padding(6.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            BarItem("Gate", Icons.Filled.Nfc, selected = true, onClick = {}, modifier = Modifier.weight(1f))
            BarItem("History", Icons.Filled.History, selected = false, onClick = onHistory, modifier = Modifier.weight(1f))
            BarItem("Admin", Icons.Filled.Lock, selected = false, onClick = onAdmin, modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun BarItem(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, selected: Boolean, onClick: () -> Unit, modifier: Modifier) {
    val bg = if (selected) BrandPrimary.copy(alpha = 0.12f) else Color.Transparent
    val fg = if (selected) BrandPrimary else MaterialTheme.colorScheme.onSurfaceVariant
    Column(
        modifier = modifier.clip(RoundedCornerShape(percent = 50)).background(bg).clickable(onClick = onClick).padding(vertical = 7.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(22.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = fg)
    }
}

/** The brand accent laid over the current surface - a soft tint in light mode, a deep one in dark. */
@Composable
private fun tint(color: Color, alpha: Float): Color = color.copy(alpha = alpha).compositeOver(MaterialTheme.colorScheme.surface)

/** One card: the big on-campus number, with Out and Late beside it. */
@Composable
private fun SummaryCard(today: GateTodayStats) {
    Card(
        shape = CardShape,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 16.dp), verticalAlignment = Alignment.Bottom) {
            Column(modifier = Modifier.weight(1f)) {
                Text("${today.onCampus}", style = MaterialTheme.typography.displayMedium, fontWeight = FontWeight.ExtraBold)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(modifier = Modifier.size(7.dp).background(BrandTeal, CircleShape))
                    Text(
                        "On campus",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(start = 6.dp),
                    )
                }
            }
            SmallStat(today.left, "Out")
            Spacer(Modifier.width(22.dp))
            SmallStat(today.late, "Late")
        }
    }
}

@Composable
private fun SmallStat(value: Int, label: String) {
    Column(horizontalAlignment = Alignment.End) {
        Text("$value", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Coming In is Muedu's green gradient, Going Out its dark hero. A locked one is a quiet dashed tile. */
@Composable
private fun DirectionTile(direction: GateDirection, sub: String, locked: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    val isIn = direction == GateDirection.IN
    val shape = RoundedCornerShape(24.dp)
    val fg = if (locked) MaterialTheme.colorScheme.onSurfaceVariant else Color.White
    val base = modifier.heightIn(min = 132.dp).clip(shape)
    val styled = when {
        locked -> base.background(MaterialTheme.colorScheme.surfaceVariant).border(1.dp, MaterialTheme.colorScheme.outline, shape)
        isIn -> base.background(GreenBrush)
        else -> base.background(HeroBrush)
    }
    Column(
        modifier = styled.clickable(enabled = !locked, onClick = onClick).padding(14.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .background(if (locked) MaterialTheme.colorScheme.surface else Color.White.copy(alpha = 0.2f), RoundedCornerShape(14.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                if (locked) Icons.Filled.Schedule else directionIcon(direction.apiValue),
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(22.dp),
            )
        }
        Column(modifier = Modifier.padding(top = 26.dp)) {
            Text(direction.label, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = fg)
            Text(sub, style = MaterialTheme.typography.labelLarge, color = fg.copy(alpha = 0.82f))
        }
    }
}

@Composable
internal fun ReaderLine(status: ReaderStatus, modifier: Modifier = Modifier, onDark: Boolean = false) {
    val (color, label) = if (status.connected) {
        BrandPrimary to (status.deviceName?.let { "Reader ready - $it" } ?: "Reader ready")
    } else {
        AccentRed to "No reader"
    }
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Box(modifier = Modifier.size(8.dp).background(if (onDark && status.connected) Color.White else color, CircleShape))
        Text(
            label,
            style = MaterialTheme.typography.bodySmall,
            color = if (onDark) Color.White.copy(alpha = 0.9f) else MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(start = 8.dp),
        )
    }
}

/** One line of trouble: an icon and a few words. Tapping opens what fixes it. */
@Composable
private fun AlertRow(text: String, color: Color, icon: androidx.compose.ui.graphics.vector.ImageVector, openClock: Boolean = false, onClick: (() -> Unit)? = null) {
    val context = LocalContext.current
    val action: (() -> Unit)? = when {
        openClock -> ({ runCatching { context.startActivity(Intent(Settings.ACTION_DATE_SETTINGS)) }; Unit })
        else -> onClick
    }
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(tint(color, 0.12f))
            .let { if (action != null) it.clickable(onClick = action) else it }
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(20.dp))
        Text(
            text,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            color = color,
            modifier = Modifier.weight(1f).padding(horizontal = 10.dp),
        )
        if (action != null) Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = color, modifier = Modifier.size(18.dp))
    }
}

/** "Synced - 2:14 PM", or "3 waiting" with a Sync button. */
@Composable
private fun SyncLine(
    unsynced: Int,
    lastSyncedAt: Long?,
    isSyncing: Boolean,
    isOnline: Boolean,
    onSyncNow: () -> Unit,
) {
    val allSynced = unsynced == 0 && !isSyncing
    val color = when {
        isSyncing -> AccentSlate
        allSynced -> BrandPrimary
        else -> AccentGold
    }
    val title = when {
        isSyncing -> "Syncing"
        allSynced -> "Synced"
        !isOnline -> "Saved here"
        else -> "$unsynced waiting"
    }
    Card(
        shape = CardShape,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            if (isSyncing) {
                CircularProgressIndicator(color = color, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
            } else {
                Icon(if (isOnline) Icons.Outlined.Cloud else Icons.Filled.CloudOff, contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
            }
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(start = 12.dp))
            if (allSynced) {
                lastSyncedAt?.let {
                    Text(
                        DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(it)),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            } else if (isOnline && !isSyncing) {
                Surface(onClick = onSyncNow, shape = RoundedCornerShape(percent = 50), color = Color.Transparent) {
                    Box(modifier = Modifier.background(GreenBrush, RoundedCornerShape(percent = 50)).padding(horizontal = 16.dp, vertical = 8.dp)) {
                        Text("Sync", color = Color.White, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.ExtraBold)
                    }
                }
            } else if (!isOnline) {
                SoftChip("$unsynced to send", AccentGold)
            }
        }
    }
}

@Composable
private fun EmptyHistory() {
    Column(
        modifier = Modifier.fillMaxWidth().padding(top = 20.dp, bottom = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier.size(72.dp).background(MaterialTheme.colorScheme.surfaceVariant, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                Icons.Outlined.Description,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                modifier = Modifier.size(32.dp),
            )
        }
        Text("No scans yet", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 12.dp))
    }
}
