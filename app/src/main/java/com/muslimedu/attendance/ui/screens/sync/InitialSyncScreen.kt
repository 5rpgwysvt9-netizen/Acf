package com.muslimedu.attendance.ui.screens.sync

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.ui.draw.clip
import com.muslimedu.attendance.ui.components.GreenBrush
import com.muslimedu.attendance.ui.components.HeroBrush
import com.muslimedu.attendance.ui.theme.BrandGradientStart
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PriorityHigh
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.muslimedu.attendance.data.remote.dto.UserDto
import com.muslimedu.attendance.ui.components.BrandBackdrop
import com.muslimedu.attendance.ui.components.BrandLogo
import com.muslimedu.attendance.ui.components.OrbitLoader
import com.muslimedu.attendance.ui.theme.AccentGold
import com.muslimedu.attendance.ui.theme.AccentRed
import com.muslimedu.attendance.ui.theme.BrandPrimary
import com.muslimedu.attendance.viewmodel.InitialSyncViewModel
import com.muslimedu.attendance.viewmodel.SyncStepState
import com.muslimedu.attendance.viewmodel.SyncStepStatus

/**
 * Sign in -> **sync** -> gate. Runs automatically; the admin only acts if a
 * step fails (retry, or continue and sync later from Admin > Sync).
 */
@Composable
fun InitialSyncScreen(
    user: UserDto,
    viewModel: InitialSyncViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsState()

    LaunchedEffect(Unit) { viewModel.start() }

    Column(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).verticalScroll(rememberScrollState())) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(bottomStart = 44.dp, bottomEnd = 44.dp))
                .background(HeroBrush)
                .statusBarsPadding()
                .padding(start = 24.dp, end = 24.dp, top = 26.dp, bottom = 30.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            BrandLogo(size = 64.dp)
            Text(
                "Signed in as ${user.name}",
                color = BrandGradientStart,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(top = 14.dp),
            )
            Text(
                if (state.isRunning) "Almost ready" else if (state.allDone) "Ready" else "Not finished",
                color = Color.White,
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
        Column(
            modifier = Modifier.fillMaxWidth().widthIn(max = 520.dp).align(Alignment.CenterHorizontally).padding(horizontal = 16.dp, vertical = 28.dp),
        ) {
            Surface(shape = RoundedCornerShape(28.dp), color = MaterialTheme.colorScheme.surface, shadowElevation = 3.dp, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp)) {
                    StepRow("Admin verified", SyncStepState(SyncStepStatus.Done, user.email), false)
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    StepRow(if (state.upload.status == SyncStepStatus.Done) "Scans on this phone sent" else "Sending scans", state.upload, false)
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    StepRow(if (state.download.status == SyncStepStatus.Done) "Students downloaded" else "Downloading students", state.download, true)
                }
            }
            Spacer(Modifier.height(14.dp))
            when {
                state.isRunning -> SoftPillButton("Continue without waiting", onClick = viewModel::finish)
                state.allDone -> GradientPillButton("Open the gate", onClick = viewModel::finish)
                else -> {
                    GradientPillButton("Try again", onClick = viewModel::start)
                    Spacer(Modifier.height(10.dp))
                    SoftPillButton("Skip", onClick = viewModel::finish)
                }
            }
        }
    }
}

@Composable
private fun GradientPillButton(text: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier.fillMaxWidth().height(54.dp).clip(RoundedCornerShape(50)).background(GreenBrush).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Text(text, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
}

@Composable
private fun SoftPillButton(text: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier.fillMaxWidth().height(54.dp).clip(RoundedCornerShape(50)).background(MaterialTheme.colorScheme.surfaceVariant).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Text(text, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold) }
}

@Composable
private fun StepRow(title: String, step: SyncStepState, showBar: Boolean) {
    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
        StepIndicatorDot(step.status)
        Column(modifier = Modifier.padding(start = 14.dp).weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            val detail = step.detail ?: when (step.status) {
                SyncStepStatus.Waiting -> "Waiting"
                else -> null
            }
            detail?.let {
                Text(
                    it,
                    style = MaterialTheme.typography.bodySmall,
                    color = when (step.status) {
                        SyncStepStatus.Failed -> AccentRed
                        SyncStepStatus.Skipped -> AccentGold
                        else -> MaterialTheme.colorScheme.onSurfaceVariant
                    },
                )
            }
            if (showBar && step.status == SyncStepStatus.Running) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth().padding(top = 8.dp).height(5.dp).clip(RoundedCornerShape(3.dp)),
                    color = BrandPrimary,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun StepIndicatorDot(status: SyncStepStatus) {
    val (fill, content) = when (status) {
        SyncStepStatus.Done -> MaterialTheme.colorScheme.primaryContainer to BrandPrimary
        SyncStepStatus.Failed -> AccentRed.copy(alpha = 0.14f) to AccentRed
        SyncStepStatus.Skipped, SyncStepStatus.Running -> AccentGold.copy(alpha = 0.18f) to AccentGold
        else -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Box(modifier = Modifier.size(42.dp).background(fill, CircleShape), contentAlignment = Alignment.Center) {
        when (status) {
            SyncStepStatus.Done -> Icon(Icons.Filled.Check, contentDescription = "Done", tint = content, modifier = Modifier.size(20.dp))
            SyncStepStatus.Failed -> Icon(Icons.Filled.PriorityHigh, contentDescription = "Failed", tint = content, modifier = Modifier.size(20.dp))
            SyncStepStatus.Skipped -> Icon(Icons.Filled.Info, contentDescription = "Not available yet", tint = content, modifier = Modifier.size(20.dp))
            SyncStepStatus.Running -> Icon(Icons.Filled.Sync, contentDescription = "Working", tint = content, modifier = Modifier.size(20.dp))
            SyncStepStatus.Waiting -> Box(modifier = Modifier.size(8.dp).background(content.copy(alpha = 0.5f), CircleShape))
        }
    }
}
