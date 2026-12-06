package com.alinsania.attendance.ui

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.background
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.alinsania.attendance.R
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.core.FaceMode
import com.alinsania.attendance.face.FaceCameraView
import com.alinsania.attendance.face.FaceProgress

@Composable
fun SettingsScreen(vm: AppViewModel) {
    val unlocked by vm.unlocked.collectAsStateWithLifecycle()
    val enroll by vm.enroll.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        Hero(title = stringResource(R.string.tab_settings))
        when {
            !unlocked -> PinGate(vm)
            enroll != null -> EnrollScreen(vm, enroll!!)
            else -> SettingsContent(vm)
        }
    }
}

@Composable
private fun PinGate(vm: AppViewModel) {
    val creating = !vm.hasPin
    var pin by remember { mutableStateOf("") }
    var wrong by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        SoftCard {
            Text(stringResource(if (creating) R.string.pin_create else R.string.pin_enter), fontWeight = FontWeight.Bold, fontSize = 18.sp)
            if (creating) {
                Text(stringResource(R.string.pin_create_help), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
            }
            OutlinedTextField(
                value = pin,
                onValueChange = { pin = it.filter(Char::isDigit).take(12); wrong = false },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                isError = wrong,
                modifier = Modifier.fillMaxWidth().padding(top = 14.dp),
            )
            if (wrong) Text(stringResource(R.string.pin_wrong), color = Palette.Red, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
            Spacer(Modifier.height(14.dp))
            GradientButton(stringResource(R.string.pin_continue), onClick = {
                val ok = if (creating) vm.createPin(pin) else vm.unlock(pin)
                if (!ok) wrong = true
            })
        }
    }
}

@Composable
private fun SettingsContent(vm: AppViewModel) {
    val settings by vm.settings.collectAsStateWithLifecycle()
    val lastRaw by vm.lastRaw.collectAsStateWithLifecycle()
    val demoLoaded by vm.demoLoaded.collectAsStateWithLifecycle()
    val students by vm.students.collectAsStateWithLifecycle()
    val enrolled by vm.enrolledIds.collectAsStateWithLifecycle()

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        SoftCard {
            Text(stringResource(R.string.device_role), fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DeviceRole.entries.forEach { role -> Choice(roleLabel(role), settings.role == role) { vm.setRole(role) } }
            }
        }

        SoftCard {
            Text(stringResource(R.string.face_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(
                stringResource(if (vm.modelAvailable) R.string.face_model_ok else R.string.face_model_missing_help),
                color = if (vm.modelAvailable) Palette.EmeraldDeep else Palette.Amber,
                fontSize = 14.sp,
                modifier = Modifier.padding(top = 6.dp),
            )
            Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Choice(stringResource(R.string.face_off), settings.faceMode == FaceMode.OFF) { vm.setFaceMode(FaceMode.OFF) }
                Choice(stringResource(R.string.face_optional), settings.faceMode == FaceMode.OPTIONAL) { vm.setFaceMode(FaceMode.OPTIONAL) }
                Choice(stringResource(R.string.face_required), settings.faceMode == FaceMode.REQUIRED) { vm.setFaceMode(FaceMode.REQUIRED) }
            }
            Text(stringResource(R.string.face_strictness), color = Palette.Subtle, fontSize = 12.sp, modifier = Modifier.padding(top = 16.dp, bottom = 8.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Choice(stringResource(R.string.face_strict), settings.faceThreshold == 0.7f) { vm.setThreshold(0.7f) }
                Choice(stringResource(R.string.face_normal), settings.faceThreshold == 0.6f) { vm.setThreshold(0.6f) }
                Choice(stringResource(R.string.face_relaxed), settings.faceThreshold == 0.5f) { vm.setThreshold(0.5f) }
            }
        }

        SoftCard {
            Text(stringResource(R.string.enroll_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(stringResource(R.string.enroll_help), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp, bottom = 10.dp))
            if (students.isEmpty()) {
                Text(stringResource(R.string.enroll_no_students), color = Palette.Subtle, fontSize = 14.sp)
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                students.forEach { s ->
                    val has = s.id in enrolled
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(s.name, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                            Text(s.className, color = Palette.Subtle, fontSize = 12.sp)
                        }
                        Pill(stringResource(if (has) R.string.enrolled else R.string.not_enrolled), if (has) Palette.EmeraldSoft else Palette.AmberSoft, if (has) Palette.EmeraldDeep else Palette.Amber)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.weight(1f)) { Choice(stringResource(if (has) R.string.re_enroll else R.string.enroll), false) { vm.startEnroll(s) } }
                        if (has) Box(Modifier.weight(1f)) { Choice(stringResource(R.string.remove_face), false) { vm.removeFace(s) } }
                    }
                }
            }
        }

        ServerCard(vm)

        SoftCard {
            Text(stringResource(R.string.reader_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(stringResource(R.string.reader_help), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
            Text(stringResource(R.string.reader_last), color = Palette.Subtle, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp))
            Text(lastRaw ?: stringResource(R.string.reader_none), fontFamily = FontFamily.Monospace, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
            Text(stringResource(R.string.reader_format), color = Palette.Subtle, fontSize = 12.sp, modifier = Modifier.padding(top = 16.dp, bottom = 8.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Choice(stringResource(R.string.format_hex), settings.format == CardUid.Format.HEX) { vm.setFormat(CardUid.Format.HEX) }
                Choice(stringResource(R.string.format_decimal), settings.format == CardUid.Format.DECIMAL) { vm.setFormat(CardUid.Format.DECIMAL) }
            }
            Row(Modifier.fillMaxWidth().padding(top = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.reader_reversed), modifier = Modifier.weight(1f), fontSize = 15.sp)
                Switch(checked = settings.reversed, onCheckedChange = vm::setReversed)
            }
            if (settings.format == CardUid.Format.DECIMAL) {
                Text(stringResource(R.string.reader_bytes), color = Palette.Subtle, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp, bottom = 8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Choice(stringResource(R.string.reader_bytes_auto), settings.byteLength == null) { vm.setByteLength(null) }
                    Choice("4", settings.byteLength == 4) { vm.setByteLength(4) }
                    Choice("7", settings.byteLength == 7) { vm.setByteLength(7) }
                }
            }
        }

        SoftCard {
            Text(stringResource(R.string.demo_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(stringResource(R.string.demo_help), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp, bottom = 12.dp))
            GradientButton(stringResource(R.string.demo_load), onClick = vm::loadDemo)
            demoLoaded?.let {
                Text(stringResource(R.string.demo_loaded, it), color = Palette.EmeraldDeep, fontSize = 14.sp, modifier = Modifier.padding(top = 10.dp))
                Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    vm.demoCards.forEach { (name, uid) -> Choice("${stringResource(R.string.demo_tap)}: $name", selected = false) { vm.demoTap(uid) } }
                }
            }
        }
    }
}

@Composable
private fun EnrollScreen(vm: AppViewModel, enroll: EnrollUi) {
    val progress by enroll.check.progress.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        SoftCard {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(enroll.student.name, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text(enroll.student.className, color = Palette.Subtle, fontSize = 14.sp)
                Spacer(Modifier.height(12.dp))
                Box(Modifier.size(300.dp).clip(RoundedCornerShape(24.dp)).background(Palette.HeroTop)) { FaceCameraView(enroll.check) }
                Spacer(Modifier.height(12.dp))
                val message = when {
                    enroll.saved -> R.string.enroll_done
                    progress is FaceProgress.Rejected -> R.string.enroll_failed
                    progress == FaceProgress.Searching -> R.string.face_look
                    else -> R.string.enroll_hold
                }
                Text(stringResource(message), fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = if (progress is FaceProgress.Rejected) Palette.Red else Palette.EmeraldDeep)
            }
        }
        GradientButton(stringResource(R.string.enroll_close), onClick = vm::cancelEnroll)
    }
}

@Composable
private fun ServerCard(vm: AppViewModel) {
    val config by vm.syncConfig.collectAsStateWithLifecycle()
    val status by vm.syncStatus.collectAsStateWithLifecycle()
    val busy by vm.syncBusy.collectAsStateWithLifecycle()
    val waiting by vm.waiting.collectAsStateWithLifecycle()
    var url by remember { mutableStateOf("https://") }
    var login by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    SoftCard {
        Text(stringResource(R.string.server_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
        Text(stringResource(R.string.server_waiting, waiting), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
        val s = status
        if (s != null) {
            val ok = s.startsWith("ok:")
            Text(
                if (ok) stringResource(R.string.server_ok, s.removePrefix("ok:")) else s.removePrefix("error:"),
                color = if (ok) Palette.EmeraldDeep else Palette.Red,
                fontSize = 14.sp,
                modifier = Modifier.padding(top = 6.dp),
            )
        }
        if (config == null) {
            Text(stringResource(R.string.server_help), color = Palette.Subtle, fontSize = 14.sp, modifier = Modifier.padding(top = 10.dp))
            OutlinedTextField(url, { url = it.trim() }, label = { Text(stringResource(R.string.server_url)) }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri), modifier = Modifier.fillMaxWidth().padding(top = 10.dp))
            OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.server_device_name)) }, singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            OutlinedTextField(login, { login = it.trim() }, label = { Text(stringResource(R.string.server_login)) }, singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            OutlinedTextField(password, { password = it }, label = { Text(stringResource(R.string.server_password)) }, singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            Spacer(Modifier.height(12.dp))
            GradientButton(stringResource(if (busy) R.string.server_pairing else R.string.server_pair), onClick = {
                if (!busy && url.length > 8 && login.isNotBlank() && password.isNotBlank() && name.isNotBlank()) { vm.pair(url, login, password, name); password = "" }
            })
        } else {
            Text(config!!.baseUrl, fontFamily = FontFamily.Monospace, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
            Text(config!!.deviceName, color = Palette.Subtle, fontSize = 13.sp)
            Spacer(Modifier.height(12.dp))
            GradientButton(stringResource(if (busy) R.string.server_syncing else R.string.server_sync_now), onClick = { if (!busy) vm.syncNow() })
            Spacer(Modifier.height(8.dp))
            Choice(stringResource(R.string.server_unpair), false) { vm.unpair() }
        }
    }
}
