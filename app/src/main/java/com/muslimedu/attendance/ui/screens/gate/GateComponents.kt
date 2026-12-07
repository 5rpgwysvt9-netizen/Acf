package com.muslimedu.attendance.ui.screens.gate

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.muslimedu.attendance.data.db.entities.GateScanEntity
import com.muslimedu.attendance.ui.components.InitialsAvatar
import com.muslimedu.attendance.ui.theme.AccentBlue
import com.muslimedu.attendance.ui.theme.AccentGold
import com.muslimedu.attendance.ui.theme.AccentRed
import com.muslimedu.attendance.ui.theme.AccentSlate
import com.muslimedu.attendance.ui.theme.BrandPrimary
import com.muslimedu.attendance.viewmodel.GateDirection
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/** "07:42" -> "7:42 AM". */
internal fun displayTime(hhmm: String): String =
    runCatching { LocalTime.parse(hhmm).format(DateTimeFormatter.ofPattern("h:mm a")) }.getOrDefault(hhmm)

/** "2026-09-25" -> "Fri, 25 Sep 2026". */
internal fun displayDate(isoDate: String): String =
    runCatching { LocalDate.parse(isoDate).format(DateTimeFormatter.ofPattern("EEE, d MMM yyyy")) }.getOrDefault(isoDate)

/** Teal for coming in, blue for going out - used everywhere a direction is shown. */
internal fun directionColor(direction: String): Color =
    if (direction == GateScanEntity.DIRECTION_IN) BrandPrimary else AccentBlue

internal fun GateDirection.color(): Color = directionColor(apiValue)

internal fun directionIcon(direction: String): ImageVector =
    if (direction == GateScanEntity.DIRECTION_IN) Icons.Filled.Login else Icons.Filled.Logout

internal fun directionLabel(direction: String): String =
    if (direction == GateScanEntity.DIRECTION_IN) GateDirection.IN.label else GateDirection.OUT.label

/** Pending Sync -> Synchronizing -> Synced, as the gate attendant sees it. */
internal fun syncLabel(scan: GateScanEntity, isSyncing: Boolean): Pair<String, Color> = when {
    scan.syncStatus == GateScanEntity.SYNC_SYNCED -> "Synced" to BrandPrimary
    scan.syncStatus == GateScanEntity.SYNC_FAILED -> "Sync failed" to AccentRed
    isSyncing -> "Synchronizing" to AccentSlate
    else -> "Pending Sync" to AccentGold
}

/** "Late 22 min" - or null when the scan wasn't late. */
internal fun lateLabel(scan: GateScanEntity): String? =
    if (scan.late) "Late" + (scan.minutesLate?.let { " $it min" } ?: "") else null

/** A small "RFID ✓" / "Face ✗" mark. */
@Composable
internal fun CheckMark(label: String, ok: Boolean, modifier: Modifier = Modifier) {
    val color = if (ok) BrandPrimary else AccentRed
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Icon(
            if (ok) Icons.Filled.CheckCircle else Icons.Filled.Cancel,
            contentDescription = if (ok) "$label verified" else "$label not verified",
            tint = color,
            modifier = Modifier.size(14.dp),
        )
        Text(label, style = MaterialTheme.typography.labelMedium, color = color, modifier = Modifier.padding(start = 3.dp))
    }
}

@Composable
internal fun SmallChip(label: String, color: Color, modifier: Modifier = Modifier) {
    Surface(modifier = modifier, color = color.copy(alpha = 0.12f), shape = RoundedCornerShape(percent = 50)) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            color = color,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

/**
 * One gate record: "Juan Dela Cruz | BSIT-1A | Coming In | 7:42 AM | RFID ✓ |
 * Face ✓ | Synced". A failed face check shows why, and "Not recorded" in
 * place of a sync status - it was never attendance.
 */
@Composable
internal fun GateRecordRow(scan: GateScanEntity, isSyncing: Boolean, showDate: Boolean = false) {
    val recorded = scan.outcome == GateScanEntity.OUTCOME_RECORDED
    val dirColor = directionColor(scan.direction)
    val isOut = scan.direction == GateDirection.OUT.apiValue
    val late = recorded && scan.late
    val chipColor = when {
        !recorded -> AccentRed
        late -> AccentGold
        isOut -> AccentBlue
        else -> BrandPrimary
    }
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            InitialsAvatar(scan.studentName ?: scan.studentCode, if (recorded) dirColor else AccentRed)
            Column(modifier = Modifier.weight(1f).padding(start = 12.dp)) {
                Text(
                    scan.studentName ?: scan.studentCode,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                )
                if (showDate) {
                    Text(displayDate(scan.scanDate), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Surface(shape = RoundedCornerShape(50), color = chipColor.copy(alpha = 0.14f)) {
                Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    when {
                        !recorded -> Icon(Icons.Filled.Cancel, contentDescription = "Not recorded", tint = chipColor, modifier = Modifier.size(15.dp))
                        late -> {
                            Icon(Icons.Filled.Schedule, contentDescription = "Late", tint = chipColor, modifier = Modifier.size(14.dp))
                            Text(" ${scan.minutesLate ?: ""}", color = chipColor, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                        }
                        else -> {
                            if (isOut) Icon(Icons.Filled.Logout, contentDescription = "Out", tint = chipColor, modifier = Modifier.size(14.dp).padding(end = 0.dp))
                            Text(
                                (if (isOut) " " else "") + displayTime(scan.scanTime),
                                color = chipColor,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                    }
                }
            }
        }
    }
}
