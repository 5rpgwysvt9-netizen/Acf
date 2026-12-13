package com.insania.attendance.ui.kiosk

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import com.insania.attendance.R
import com.insania.attendance.security.AdminPinManager
import com.insania.attendance.security.PinCheckResult
import com.insania.attendance.ui.components.HeroBrush
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class PinViewModel @Inject constructor(val manager: AdminPinManager) : ViewModel()

private const val NEW_PIN_LENGTH = 4

/** The tablet's PIN: created the first time, then asked before settings and before leaving door mode. */
@Composable
fun PinGate(onUnlocked: () -> Unit, onCancel: () -> Unit, vm: PinViewModel = hiltViewModel()) {
    val manager = vm.manager
    val scope = rememberCoroutineScope()
    val isSet = remember { manager.isPinSet() }
    var first by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var attempt by remember { mutableStateOf(0) }
    val length = if (isSet) (manager.pinLength() ?: NEW_PIN_LENGTH) else NEW_PIN_LENGTH
    val wrongFmt = stringResource(R.string.pin_wrong)
    val lockedMsg = stringResource(R.string.pin_locked)
    val mismatchMsg = stringResource(R.string.pin_mismatch)

    val title = when {
        isSet -> stringResource(R.string.enter_pin)
        first == null -> stringResource(R.string.create_pin)
        else -> stringResource(R.string.confirm_pin)
    }
    PinPad(
        title = title, error = error, length = length, resetKey = attempt, onCancel = onCancel,
        onComplete = { pin ->
            scope.launch {
                when {
                    isSet -> when (val r = manager.verify(pin)) {
                        PinCheckResult.Correct -> onUnlocked()
                        is PinCheckResult.Wrong -> { error = wrongFmt.format(r.attemptsLeft); attempt++ }
                        is PinCheckResult.LockedOut -> { error = lockedMsg; attempt++ }
                    }
                    first == null -> { first = pin; error = null; attempt++ }
                    first == pin -> { manager.setPin(pin); onUnlocked() }
                    else -> { first = null; error = mismatchMsg; attempt++ }
                }
            }
        },
    )
}

@Composable
fun PinPad(title: String, error: String?, length: Int, resetKey: Int, onComplete: (String) -> Unit, onCancel: () -> Unit) {
    var entered by remember(resetKey) { mutableStateOf("") }
    Box(Modifier.fillMaxSize().background(HeroBrush)) {
        Icon(
            Icons.Filled.Close, contentDescription = stringResource(R.string.cancel), tint = Color.White,
            modifier = Modifier.padding(20.dp).size(36.dp).clip(CircleShape).clickable { onCancel() },
        )
        Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            Text(title, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(20.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                repeat(length) { i ->
                    Box(Modifier.size(16.dp).clip(CircleShape).background(if (i < entered.length) Color.White else Color.White.copy(alpha = 0.25f)))
                }
            }
            Text(
                error ?: " ", color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 14.dp).height(24.dp),
            )
            Spacer(Modifier.height(12.dp))
            val rows = listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf("", "0", "<"))
            rows.forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(18.dp), modifier = Modifier.padding(vertical = 7.dp)) {
                    row.forEach { key ->
                        Box(
                            Modifier.size(72.dp).clip(CircleShape)
                                .background(if (key.isEmpty()) Color.Transparent else Color.White.copy(alpha = 0.12f))
                                .clickable(enabled = key.isNotEmpty()) {
                                    if (key == "<") entered = entered.dropLast(1)
                                    else if (entered.length < length) {
                                        entered += key
                                        if (entered.length == length) onComplete(entered)
                                    }
                                },
                            contentAlignment = Alignment.Center,
                        ) {
                            if (key == "<") Icon(Icons.AutoMirrored.Filled.Backspace, contentDescription = null, tint = Color.White)
                            else Text(key, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}
