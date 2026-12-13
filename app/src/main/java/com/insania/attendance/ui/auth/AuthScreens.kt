package com.insania.attendance.ui.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.insania.attendance.R
import com.insania.attendance.ui.components.BrandLogo
import com.insania.attendance.ui.components.HeroBrush
import com.insania.attendance.ui.components.KitButton
import com.insania.attendance.ui.components.KitButtonText
import com.insania.attendance.ui.components.KitCard
import com.insania.attendance.ui.components.KitField
import com.insania.attendance.ui.components.KitSwitch

@Composable
private fun AuthFrame(title: String, subtitle: String?, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).imePadding().verticalScroll(rememberScrollState())) {
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(bottomStart = 36.dp, bottomEnd = 36.dp)).background(HeroBrush).padding(top = 64.dp, bottom = 72.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            BrandLogo(size = 84.dp)
            Spacer(Modifier.height(16.dp))
            Text(title, color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
            subtitle?.let { Text(it, color = Color.White.copy(alpha = 0.7f), style = MaterialTheme.typography.bodyLarge) }
        }
        Column(Modifier.padding(horizontal = 20.dp).padding(top = 0.dp)) {
            Spacer(Modifier.height(0.dp))
            content()
        }
    }
}

@Composable
fun SignInScreen(vm: AuthViewModel = hiltViewModel()) {
    val ui by vm.ui.collectAsState()
    var server by rememberSaveable { mutableStateOf(vm.server) }
    var login by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var remember by rememberSaveable { mutableStateOf(true) }
    AuthFrame(stringResource(R.string.app_name), stringResource(R.string.signin_sub)) {
        KitCard {
            KitField(server, { server = it }, stringResource(R.string.server_address), icon = Icons.Filled.Cloud, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri))
            Spacer(Modifier.height(10.dp))
            KitField(login, { login = it }, stringResource(R.string.login_hint), icon = Icons.Filled.Person, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
            Spacer(Modifier.height(10.dp))
            KitField(password, { password = it }, stringResource(R.string.password), icon = Icons.Filled.Lock, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password))
            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Text(stringResource(R.string.remember_me), fontWeight = FontWeight.SemiBold)
                KitSwitch(remember) { remember = it }
            }
            ErrorLine(ui)
            KitButton(onClick = { vm.signIn(server, login, password, remember) }, enabled = login.isNotBlank() && password.isNotBlank(), loading = ui.busy, modifier = Modifier.fillMaxWidth()) {
                KitButtonText(stringResource(R.string.sign_in))
            }
        }
    }
}

@Composable
private fun ErrorLine(ui: AuthUi) {
    ui.error?.let {
        Text(
            if (ui.offline) stringResource(R.string.no_connection) else it,
            color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(bottom = 10.dp),
        )
    }
}

/** Shown when the server says the password must change first (every other call is refused until then). */
@Composable
fun ChangePasswordScreen(forced: Boolean, onDone: () -> Unit, onBack: () -> Unit, vm: AuthViewModel = hiltViewModel()) {
    val ui by vm.ui.collectAsState()
    var current by rememberSaveable { mutableStateOf("") }
    var new by rememberSaveable { mutableStateOf("") }
    DisposableEffect(Unit) { onDispose { vm.reset() } }
    androidx.compose.runtime.LaunchedEffect(ui.done) { if (ui.done) onDone() }
    AuthFrame(stringResource(R.string.change_password_title), null) {
        KitCard {
            KitField(current, { current = it }, stringResource(R.string.current_password), icon = Icons.Filled.Lock, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password))
            Spacer(Modifier.height(10.dp))
            KitField(new, { new = it }, stringResource(R.string.new_password), icon = Icons.Filled.Lock, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password))
            Spacer(Modifier.height(14.dp))
            ErrorLine(ui)
            KitButton(onClick = { vm.changePassword(current, new) }, enabled = current.isNotBlank() && new.length >= 6, loading = ui.busy, modifier = Modifier.fillMaxWidth()) {
                KitButtonText(stringResource(R.string.save))
            }
            if (!forced) {
                Spacer(Modifier.height(8.dp))
                com.insania.attendance.ui.components.KitSoftButton(onClick = onBack, modifier = Modifier.fillMaxWidth()) {
                    com.insania.attendance.ui.components.KitSoftText(stringResource(R.string.back))
                }
            }
        }
    }
}
