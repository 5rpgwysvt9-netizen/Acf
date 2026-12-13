package com.insania.attendance.ui.kiosk

import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Contactless
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.insania.attendance.R
import com.insania.attendance.ui.components.HeroBrush
import com.insania.attendance.ui.components.KitCheck
import com.insania.attendance.ui.components.LiveFaceCaptureView
import com.insania.attendance.ui.theme.AccentBlue
import com.insania.attendance.ui.theme.AccentRed
import com.insania.attendance.ui.theme.BrandGradientStart
import com.insania.attendance.ui.theme.BrandPrimary
import kotlinx.coroutines.delay
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import kotlin.math.abs

/** The door tablet's one screen: idle clock, face check, result. Settings sit behind the PIN. */
@Composable
fun KioskScreen(onSettings: () -> Unit, vm: KioskViewModel = hiltViewModel()) {
    DisposableEffect(Unit) {
        vm.enter()
        onDispose { vm.leave() }
    }
    val ui by vm.ui.collectAsState()
    Crossfade(targetState = ui, label = "kiosk") { state ->
        when (state) {
            is KioskUi.Idle -> IdleView(vm, onSettings)
            is KioskUi.Face -> FaceView(vm, state)
            is KioskUi.Result -> ResultView(state, onTap = vm::dismiss)
        }
    }
}

@Composable
private fun IdleView(vm: KioskViewModel, onSettings: () -> Unit) {
    var now by remember { mutableStateOf(LocalDateTime.now()) }
    LaunchedEffect(Unit) { while (true) { now = LocalDateTime.now(); delay(1000) } }
    val waiting by vm.waiting.collectAsState(0)
    val skew by vm.skew.collectAsState()
    val reader by vm.readerStatus.collectAsState()
    val offByMin = skew?.let { abs(it) / 60 }?.toInt() ?: 0

    Box(Modifier.fillMaxSize().background(HeroBrush)) {
        com.insania.attendance.ui.components.BrandLogo(size = 64.dp, modifier = Modifier.padding(20.dp).align(Alignment.TopStart))
        Row(Modifier.padding(20.dp).align(Alignment.TopEnd), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(12.dp).clip(CircleShape).background(if (reader.connected) BrandGradientStart else AccentRed))
            Icon(
                Icons.Filled.Settings, contentDescription = stringResource(R.string.kiosk_settings), tint = Color.White,
                modifier = Modifier.size(40.dp).clip(CircleShape).clickable { onSettings() }.padding(6.dp),
            )
        }
        Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            Text(now.format(DateTimeFormatter.ofPattern("HH:mm")), color = Color.White, fontSize = 96.sp, fontWeight = FontWeight.ExtraBold)
            Text(now.format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy")), color = Color.White.copy(alpha = 0.7f), style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(48.dp))
            Icon(Icons.Filled.Contactless, contentDescription = null, tint = BrandGradientStart, modifier = Modifier.size(120.dp))
            Spacer(Modifier.height(12.dp))
            Text(stringResource(R.string.tap_card), color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        }
        Column(Modifier.align(Alignment.BottomCenter).padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (offByMin >= 2) Note(Icons.Filled.Warning, stringResource(R.string.clock_off, offByMin), Color(0xFFFFD58A))
            if (waiting > 0) Note(Icons.Filled.Sync, stringResource(R.string.waiting_n, waiting), Color.White)
        }
    }
}

@Composable
private fun Note(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String, color: Color) {
    Row(
        Modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.12f)).padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(20.dp))
        Text(text, color = color, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun FaceView(vm: KioskViewModel, state: KioskUi.Face) {
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        LiveFaceCaptureView(
            onCaptured = vm::onCaptured,
            modifier = Modifier.fillMaxSize(),
            fullScreen = true,
            captureKey = state.captureKey,
            message = state.message?.let { stringResource(it) } ?: if (state.busy) stringResource(R.string.face_checking) else stringResource(R.string.face_look),
            busy = state.busy,
        )
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                state.employee.displayName, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(Color.Black.copy(alpha = 0.5f)).padding(horizontal = 16.dp, vertical = 8.dp),
            )
            Spacer(Modifier.weight(1f))
            Icon(
                Icons.Filled.Close, contentDescription = stringResource(R.string.cancel), tint = Color.White,
                modifier = Modifier.size(44.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.5f)).clickable { vm.cancel() }.padding(10.dp),
            )
        }
    }
}

@Composable
private fun ResultView(state: KioskUi.Result, onTap: () -> Unit) {
    val ok = state.kind != ResultKind.REFUSED
    val bg = when (state.kind) {
        ResultKind.IN -> Brush.linearGradient(listOf(BrandGradientStart, BrandPrimary))
        ResultKind.OUT -> Brush.linearGradient(listOf(Color(0xFF6D9BEA), AccentBlue))
        ResultKind.REFUSED -> Brush.linearGradient(listOf(Color(0xFFE57373), AccentRed))
    }
    Column(
        Modifier.fillMaxSize().background(bg).clickable { onTap() }.padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        if (ok) KitCheck(Color.White, 140.dp) else Icon(Icons.Filled.Block, contentDescription = null, tint = Color.White, modifier = Modifier.size(120.dp))
        Spacer(Modifier.height(16.dp))
        state.employee?.let { e ->
            val first = e.displayName
            Text(
                if (ok) stringResource(if (state.kind == ResultKind.IN) R.string.welcome_name else R.string.goodbye_name, first) else first,
                color = Color.White, style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center,
            )
            e.nameAr?.takeIf { it.isNotBlank() && it != first }?.let {
                Text(it, color = Color.White.copy(alpha = 0.85f), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
            }
        }
        Spacer(Modifier.height(10.dp))
        Text(
            buildString {
                append(stringResource(state.titleRes))
                state.time?.let { append("  ").append(it) }
            },
            color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center,
        )
        if (state.lateMinutes > 0) {
            Spacer(Modifier.height(12.dp))
            Row(
                Modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.22f)).padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(Icons.Filled.Schedule, contentDescription = null, tint = Color.White)
                Text(stringResource(R.string.late_min, state.lateMinutes), color = Color.White, fontWeight = FontWeight.Bold)
            }
        }
    }
}
