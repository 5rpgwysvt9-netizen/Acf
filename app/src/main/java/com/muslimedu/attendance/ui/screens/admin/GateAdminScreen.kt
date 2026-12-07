package com.muslimedu.attendance.ui.screens.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudSync
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.HowToReg
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Sms
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Card
import androidx.compose.material3.Icon
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.muslimedu.attendance.data.remote.dto.UserDto
import com.muslimedu.attendance.ui.components.InitialsAvatar
import com.muslimedu.attendance.ui.components.QuickActionCard
import com.muslimedu.attendance.ui.components.SectionHeader
import com.muslimedu.attendance.ui.theme.AccentBlue
import com.muslimedu.attendance.ui.theme.AccentGold
import com.muslimedu.attendance.ui.theme.AccentRed
import com.muslimedu.attendance.ui.theme.AccentSlate
import com.muslimedu.attendance.ui.theme.BrandPrimary

private data class AdminAction(val icon: ImageVector, val label: String, val hint: String, val warn: Boolean, val onClick: () -> Unit)

/** Admin home for the gate app - only reachable through the device PIN (see AdminPinScreen). One quiet tile per tool. */
@Composable
fun GateAdminScreen(
    user: UserDto,
    onStudents: () -> Unit,
    onRegister: () -> Unit,
    onParentSms: () -> Unit,
    onGateSchedule: () -> Unit,
    onSync: () -> Unit,
    onSettings: () -> Unit,
    onAuditLog: () -> Unit,
    onChangePin: () -> Unit,
) {
    val actions = listOf(
        AdminAction(Icons.Filled.HowToReg, "Register", "Card · face · no.", false, onRegister),
        AdminAction(Icons.Filled.People, "Students", "List", false, onStudents),
        AdminAction(Icons.Filled.Schedule, "Schedule", "Times", false, onGateSchedule),
        AdminAction(Icons.Filled.Sms, "Messages", "Parent SMS", false, onParentSms),
        AdminAction(Icons.Filled.Tune, "Faces", "Match", false, onSettings),
        AdminAction(Icons.Filled.CloudSync, "Sync", "Device", false, onSync),
        AdminAction(Icons.Filled.History, "Audit", "Log", false, onAuditLog),
        AdminAction(Icons.Filled.Lock, "PIN", "Change", false, onChangePin),
    )
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 14.dp, vertical = 4.dp),
    ) {
        Text(
            user.name,
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(start = 6.dp, bottom = 10.dp),
        )
        actions.chunked(2).forEach { pair ->
            Row(modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEach { FolderTile(it, Modifier.weight(1f)) }
                if (pair.size == 1) Spacer(modifier = Modifier.weight(1f))
            }
        }
    }
}

/** Icon and chevron on top, a bold title and one small line below - the same tile Insania's folders use, in Muedu colours. */
@Composable
private fun FolderTile(action: AdminAction, modifier: Modifier = Modifier) {
    Card(
        onClick = action.onClick,
        modifier = modifier,
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(40.dp).background(BrandPrimary.copy(alpha = 0.12f), RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(action.icon, contentDescription = null, tint = BrandPrimary, modifier = Modifier.size(22.dp))
                }
                Spacer(modifier = Modifier.weight(1f))
                Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
            }
            Column {
                Text(action.label, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold)
                Text(action.hint, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
