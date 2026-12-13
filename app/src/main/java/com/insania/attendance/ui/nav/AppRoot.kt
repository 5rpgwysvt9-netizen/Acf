package com.insania.attendance.ui.nav

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Contactless
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import com.insania.attendance.R
import com.insania.attendance.data.remote.UserDto
import com.insania.attendance.data.repo.AuthRepo
import com.insania.attendance.data.repo.KioskPrefs
import com.insania.attendance.data.session.Session
import com.insania.attendance.ui.auth.ChangePasswordScreen
import com.insania.attendance.ui.auth.SignInScreen
import com.insania.attendance.ui.components.HeroPill
import com.insania.attendance.ui.components.KitTile
import com.insania.attendance.ui.components.RoundGlassButton
import com.insania.attendance.ui.kiosk.KioskScreen
import com.insania.attendance.ui.kiosk.KioskSettingsScreen
import com.insania.attendance.ui.kiosk.PinGate
import com.insania.attendance.ui.phone.PhoneScreen
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class RootViewModel @Inject constructor(val session: Session, val prefs: KioskPrefs, val auth: AuthRepo) : ViewModel()

private enum class Screen { HOME, KIOSK, KIOSK_PIN, KIOSK_SETTINGS, PHONE, PASSWORD }

/**
 * Signed out -> sign-in. Password must change -> that screen. Otherwise the person's
 * permissions decide: a kiosk account runs the door tablet, an employee account the phone screens.
 * [onKioskLock] pins the screen while the door tablet runs.
 */
@Composable
fun AppRoot(onKioskLock: (Boolean) -> Unit, vm: RootViewModel = hiltViewModel()) {
    val user by vm.session.user.collectAsState()
    val scope = rememberCoroutineScope()
    val u = user
    when {
        u == null -> { SignInScreen(); return }
        u.must_change_password == true -> { ChangePasswordScreen(forced = true, onDone = {}, onBack = {}); return }
    }
    val canKiosk = u!!.can("attendance.kiosk")
    val canClock = u.can("attendance.clock")
    var screen by rememberSaveable {
        mutableStateOf(
            when {
                canKiosk && vm.prefs.kioskMode -> Screen.KIOSK
                !canKiosk && canClock -> Screen.PHONE
                else -> Screen.HOME
            },
        )
    }
    LaunchedEffect(screen) { onKioskLock(screen == Screen.KIOSK) }

    when (screen) {
        Screen.HOME -> Home(u, canKiosk, canClock, onKiosk = { screen = Screen.KIOSK }, onPhone = { screen = Screen.PHONE }, onSignOut = { scope.launch { vm.auth.logout() } })
        Screen.KIOSK -> {
            BackHandler { }
            KioskScreen(onSettings = { screen = Screen.KIOSK_PIN })
        }
        Screen.KIOSK_PIN -> {
            BackHandler { screen = Screen.KIOSK }
            PinGate(onUnlocked = { screen = Screen.KIOSK_SETTINGS }, onCancel = { screen = Screen.KIOSK })
        }
        Screen.KIOSK_SETTINGS -> {
            BackHandler { screen = Screen.KIOSK }
            KioskSettingsScreen(
                onBack = { screen = Screen.KIOSK },
                onExitDoorMode = { screen = Screen.HOME },
                onSignedOut = { },
            )
        }
        Screen.PHONE -> {
            val back = if (canKiosk) ({ screen = Screen.HOME }) else null
            BackHandler(enabled = back != null) { back?.invoke() }
            PhoneScreen(onBack = back, onChangePassword = { screen = Screen.PASSWORD }, onSignedOut = { })
        }
        Screen.PASSWORD -> {
            BackHandler { screen = Screen.PHONE }
            ChangePasswordScreen(forced = false, onDone = { screen = Screen.PHONE }, onBack = { screen = Screen.PHONE })
        }
    }
}

@Composable
private fun Home(user: UserDto, canKiosk: Boolean, canClock: Boolean, onKiosk: () -> Unit, onPhone: () -> Unit, onSignOut: () -> Unit) {
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        HeroPill(
            title = stringResource(R.string.app_name),
            subtitle = stringResource(R.string.hello_user, user.name ?: ""),
            trailing = {
                RoundGlassButton(onClick = onSignOut) {
                    Icon(Icons.Filled.Logout, contentDescription = stringResource(R.string.sign_out), tint = androidx.compose.ui.graphics.Color.White)
                }
            },
        )
        if (canKiosk) KitTile(Icons.Filled.Contactless, stringResource(R.string.home_door), onClick = onKiosk)
        if (canClock) KitTile(Icons.Filled.AccountCircle, stringResource(R.string.home_me), onClick = onPhone)
        if (!canKiosk && !canClock) Text(stringResource(R.string.no_access), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
