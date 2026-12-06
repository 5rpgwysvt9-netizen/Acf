package com.alinsania.attendance.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.alinsania.attendance.R
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.DeviceRole

@Composable
fun SettingsScreen(vm: AppViewModel) {
    val settings by vm.settings.collectAsStateWithLifecycle()
    val lastRaw by vm.lastRaw.collectAsStateWithLifecycle()
    val demoLoaded by vm.demoLoaded.collectAsStateWithLifecycle()

    Column(Modifier.fillMaxSize()) {
        Hero(title = stringResource(R.string.tab_settings))
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            SoftCard {
                Text(stringResource(R.string.device_role), fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DeviceRole.entries.forEach { role ->
                        Choice(roleLabel(role), settings.role == role) { vm.setRole(role) }
                    }
                }
            }

            SoftCard {
                Text(stringResource(R.string.reader_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text(
                    stringResource(R.string.reader_help),
                    color = Palette.Subtle,
                    fontSize = 14.sp,
                    modifier = Modifier.padding(top = 6.dp),
                )
                Text(
                    stringResource(R.string.reader_last),
                    color = Palette.Subtle,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(top = 14.dp),
                )
                Text(
                    lastRaw ?: stringResource(R.string.reader_none),
                    fontFamily = FontFamily.Monospace,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = Palette.Ink,
                )
                Text(
                    stringResource(R.string.reader_format),
                    color = Palette.Subtle,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(top = 16.dp, bottom = 8.dp),
                )
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Choice(stringResource(R.string.format_hex), settings.format == CardUid.Format.HEX) { vm.setFormat(CardUid.Format.HEX) }
                    Choice(stringResource(R.string.format_decimal), settings.format == CardUid.Format.DECIMAL) { vm.setFormat(CardUid.Format.DECIMAL) }
                }
                Row(
                    Modifier.fillMaxWidth().padding(top = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(stringResource(R.string.reader_reversed), modifier = Modifier.weight(1f), fontSize = 15.sp)
                    Switch(checked = settings.reversed, onCheckedChange = vm::setReversed)
                }
                if (settings.format == CardUid.Format.DECIMAL) {
                    Text(
                        stringResource(R.string.reader_bytes),
                        color = Palette.Subtle,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(top = 14.dp, bottom = 8.dp),
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Choice(stringResource(R.string.reader_bytes_auto), settings.byteLength == null) { vm.setByteLength(null) }
                        Choice("4", settings.byteLength == 4) { vm.setByteLength(4) }
                        Choice("7", settings.byteLength == 7) { vm.setByteLength(7) }
                    }
                }
            }

            SoftCard {
                Text(stringResource(R.string.demo_title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text(
                    stringResource(R.string.demo_help),
                    color = Palette.Subtle,
                    fontSize = 14.sp,
                    modifier = Modifier.padding(top = 6.dp, bottom = 12.dp),
                )
                GradientButton(stringResource(R.string.demo_load), onClick = vm::loadDemo)
                demoLoaded?.let {
                    Text(
                        stringResource(R.string.demo_loaded, it),
                        color = Palette.EmeraldDeep,
                        fontSize = 14.sp,
                        modifier = Modifier.padding(top = 10.dp),
                    )
                    Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        vm.demoCards.forEach { (name, uid) ->
                            Choice("${stringResource(R.string.demo_tap)}: $name", selected = false) { vm.demoTap(uid) }
                        }
                    }
                }
            }
        }
    }
}
