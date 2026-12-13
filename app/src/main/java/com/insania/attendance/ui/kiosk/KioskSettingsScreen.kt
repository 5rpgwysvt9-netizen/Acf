package com.insania.attendance.ui.kiosk

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddAPhoto
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.Contactless
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Usb
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.ExitToApp
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.insania.attendance.R
import com.insania.attendance.ui.components.HeroPill
import com.insania.attendance.ui.components.KitBadge
import com.insania.attendance.ui.components.KitButton
import com.insania.attendance.ui.components.KitButtonText
import com.insania.attendance.ui.components.KitCard
import com.insania.attendance.ui.components.KitDivider
import com.insania.attendance.ui.components.KitField
import com.insania.attendance.ui.components.KitIcon
import com.insania.attendance.ui.components.KitSoftButton
import com.insania.attendance.ui.components.KitSoftText
import com.insania.attendance.ui.components.LiveFaceCaptureView
import com.insania.attendance.ui.components.Tone
import java.text.DateFormat
import java.util.Date

@Composable
fun KioskSettingsScreen(onBack: () -> Unit, onExitDoorMode: () -> Unit, onSignedOut: () -> Unit, vm: KioskSettingsViewModel = hiltViewModel()) {
    val employees by vm.employees.collectAsState(emptyList())
    val faceIds by vm.faceIds.collectAsState(emptyList())
    val waiting by vm.waiting.collectAsState(0)
    val failed by vm.failed.collectAsState(0)
    val reader by vm.reader.collectAsState()
    val cardFor by vm.cardFor.collectAsState()
    val captureFor by vm.captureFor.collectAsState()
    val message by vm.message.collectAsState()
    val busy by vm.busy.collectAsState()
    val rosterError by vm.rosterError.collectAsState()
    var name by remember { mutableStateOf(vm.tabletName) }
    var server by remember { mutableStateOf(vm.server) }

    if (captureFor != null) {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            LiveFaceCaptureView(onCaptured = vm::onCaptured, modifier = Modifier.fillMaxSize(), fullScreen = true, message = stringResource(R.string.face_look))
            Text(
                captureFor!!.displayName, color = Color.White, fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(16.dp).align(Alignment.TopStart),
            )
            Icon(
                Icons.Filled.Logout, contentDescription = stringResource(R.string.cancel), tint = Color.White,
                modifier = Modifier.padding(16.dp).size(44.dp).align(Alignment.TopEnd).clickable { vm.stopCapture() },
            )
        }
        return
    }

    val dateFmt = remember { DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT) }
    fun stamp(t: Long) = if (t == 0L) null else dateFmt.format(Date(t))

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(horizontal = 16.dp)) {
        HeroPill(title = stringResource(R.string.kiosk_settings), onBack = onBack, modifier = Modifier.padding(top = 12.dp, bottom = 8.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(bottom = 32.dp)) {
            item {
                KitCard {
                    KitField(name, { name = it; vm.tabletName = it }, stringResource(R.string.tablet_name), icon = Icons.Filled.Badge)
                    Spacer(Modifier.size(8.dp))
                    KitField(server, { server = it }, stringResource(R.string.server_address), icon = Icons.Filled.Sync)
                    Spacer(Modifier.size(10.dp))
                    KitSoftButton(onClick = { vm.saveServer(server); vm.refresh() }) { KitSoftText(stringResource(R.string.save)) }
                }
            }
            item {
                KitCard {
                    StatusLine(Icons.Filled.Usb, stringResource(R.string.reader), if (reader.connected) stringResource(R.string.connected) else stringResource(R.string.not_connected), reader.connected)
                    KitDivider()
                    StatusLine(Icons.Filled.Videocam, stringResource(R.string.last_roster), stamp(vm.lastRosterAt) ?: stringResource(R.string.never), rosterError == null)
                    KitDivider()
                    StatusLine(Icons.Filled.Sync, stringResource(R.string.last_upload), stamp(vm.lastUploadAt) ?: stringResource(R.string.never), waiting == 0)
                    if (waiting > 0 || failed > 0) {
                        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (waiting > 0) KitBadge(text = stringResource(R.string.waiting_n, waiting), tone = Tone.Amber)
                            if (failed > 0) KitBadge(text = stringResource(R.string.failed_n, failed), tone = Tone.Red, onClick = vm::retryFailed)
                        }
                    }
                    rosterError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 8.dp)) }
                    Spacer(Modifier.size(10.dp))
                    KitButton(onClick = vm::refresh, loading = busy) { Icon(Icons.Filled.Refresh, contentDescription = stringResource(R.string.refresh), tint = Color.White) }
                }
            }
            message?.let { m ->
                item {
                    KitCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            KitIcon(if (m.good) Icons.Filled.Face else Icons.Filled.Badge, tone = if (m.good) Tone.Green else Tone.Red)
                            Text(if (m.arg != null) stringResource(m.res, m.arg) else stringResource(m.res), modifier = Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                            Icon(Icons.Filled.Logout, contentDescription = stringResource(R.string.close), modifier = Modifier.clickable { vm.clearMessage() })
                        }
                    }
                }
            }
            cardFor?.let { target ->
                item {
                    KitCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            KitIcon(Icons.Filled.Contactless)
                            Text(stringResource(R.string.tap_card_for, target.displayName), modifier = Modifier.weight(1f), fontWeight = FontWeight.Bold)
                            KitSoftButton(onClick = vm::stopListening) { KitSoftText(stringResource(R.string.cancel)) }
                        }
                    }
                }
            }
            item { Text(stringResource(R.string.employees), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp)) }
            if (employees.isEmpty()) item { Text(stringResource(R.string.roster_empty), color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(employees, key = { it.id }) { e ->
                val hasFace = e.id in faceIds
                KitCard(padding = 12) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(e.displayName, fontWeight = FontWeight.Bold)
                            Text(listOfNotNull(e.employeeNo, e.position).joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        KitBadge(icon = Icons.Filled.Contactless, tone = if (e.card != null) Tone.Green else Tone.Red, onClick = { vm.listenForCard(e) })
                        KitBadge(icon = Icons.Filled.Face, tone = if (hasFace) Tone.Green else Tone.Amber)
                    }
                    Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        KitSoftButton(onClick = { vm.startCapture(e) }) { Icon(Icons.Filled.AddAPhoto, contentDescription = stringResource(R.string.face_from_camera)) }
                        if (e.referencePhoto != null) KitSoftButton(onClick = { vm.faceFromPhoto(e) }) { Icon(Icons.Filled.PhotoCamera, contentDescription = stringResource(R.string.face_from_photo)) }
                        if (hasFace) KitSoftButton(onClick = { vm.removeFace(e) }, danger = true) { Icon(Icons.Filled.DeleteOutline, contentDescription = stringResource(R.string.face_remove)) }
                    }
                }
            }
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    KitSoftButton(onClick = { vm.leaveDoorMode(); onExitDoorMode() }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Filled.ExitToApp, contentDescription = null); KitSoftText(stringResource(R.string.exit_kiosk))
                    }
                    KitSoftButton(onClick = { vm.signOut(onSignedOut) }, danger = true, modifier = Modifier.weight(1f)) { KitSoftText(stringResource(R.string.sign_out), danger = true) }
                }
            }
        }
    }
}

@Composable
private fun StatusLine(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, value: String, ok: Boolean) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        KitIcon(icon, tone = if (ok) Tone.Green else Tone.Amber, size = 36)
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value, fontWeight = FontWeight.SemiBold)
        }
    }
}
