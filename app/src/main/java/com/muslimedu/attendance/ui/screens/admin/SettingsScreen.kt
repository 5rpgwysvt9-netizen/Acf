package com.muslimedu.attendance.ui.screens.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.muslimedu.attendance.ui.components.KitBadge
import com.muslimedu.attendance.ui.components.KitCard
import com.muslimedu.attendance.ui.components.KitSoftButton
import com.muslimedu.attendance.ui.components.KitSwitch
import com.muslimedu.attendance.ui.theme.AccentSuccess
import com.muslimedu.attendance.viewmodel.SettingsViewModel

/** Face settings: how strict the match is, the liveness check, and sharing faces between gate phones. */
@Composable
fun SettingsScreen(viewModel: SettingsViewModel = hiltViewModel()) {
    val minMatchScore by viewModel.minMatchScore.collectAsState()
    val livenessThreshold by viewModel.livenessThreshold.collectAsState()
    val shareFaces by viewModel.shareFaces.collectAsState()
    val sliderColors = SliderDefaults.colors(thumbColor = AccentSuccess, activeTrackColor = AccentSuccess)

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        KitCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Face, contentDescription = "Match", tint = AccentSuccess)
                Box(Modifier.weight(1f))
                KitBadge(text = "%.0f%%".format(minMatchScore * 100))
            }
            Slider(
                value = minMatchScore,
                onValueChange = viewModel::setMinMatchScore,
                valueRange = 0.5f..1.0f,
                colors = sliderColors,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            )
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 12.dp)) {
                Icon(Icons.Filled.Visibility, contentDescription = "Liveness", tint = AccentSuccess)
                Box(Modifier.weight(1f))
                KitBadge(text = "%.2f".format(livenessThreshold))
            }
            Slider(
                value = livenessThreshold,
                onValueChange = viewModel::setLivenessThreshold,
                valueRange = 0.0f..1.0f,
                colors = sliderColors,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            )
        }

        KitCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Cloud, contentDescription = "Share faces", tint = AccentSuccess)
                Box(Modifier.weight(1f))
                KitSwitch(shareFaces, viewModel::setShareFaces)
            }
        }

        KitSoftButton(onClick = viewModel::resetToDefaults, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Filled.RestartAlt, contentDescription = "Reset to defaults")
        }
    }
}
