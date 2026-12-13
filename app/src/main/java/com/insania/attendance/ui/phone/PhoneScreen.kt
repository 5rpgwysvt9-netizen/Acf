package com.insania.attendance.ui.phone

import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.MoreTime
import androidx.compose.material.icons.filled.Photo
import androidx.compose.material.icons.filled.Today
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.insania.attendance.R
import com.insania.attendance.data.remote.DayDto
import com.insania.attendance.data.remote.TotalsDto
import com.insania.attendance.data.remote.label
import com.insania.attendance.ui.components.DotRing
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
import com.insania.attendance.ui.theme.BrandTeal
import java.time.LocalDate

private enum class Tab(val icon: androidx.compose.ui.graphics.vector.ImageVector, val label: Int) {
    TODAY(Icons.Filled.Today, R.string.tab_today),
    MONTH(Icons.Filled.CalendarMonth, R.string.tab_month),
    REQUESTS(Icons.Filled.MoreTime, R.string.tab_requests),
    PROFILE(Icons.Filled.AccountCircle, R.string.tab_profile),
}

private enum class Cam { CLOCK_IN, CLOCK_OUT, FACE }

@Composable
fun PhoneScreen(onBack: (() -> Unit)?, onChangePassword: () -> Unit, onSignedOut: () -> Unit, vm: PhoneViewModel = hiltViewModel()) {
    var tab by rememberSaveable { mutableStateOf(Tab.TODAY) }
    var cam by remember { mutableStateOf<Cam?>(null) }
    val busy by vm.busy.collectAsState()
    val photo by vm.photo.collectAsState()

    cam?.let { c ->
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            LiveFaceCaptureView(
                onCaptured = { bmp ->
                    cam = null
                    when (c) { Cam.CLOCK_IN -> vm.clock("in", bmp); Cam.CLOCK_OUT -> vm.clock("out", bmp); Cam.FACE -> vm.registerFace(bmp) }
                },
                modifier = Modifier.fillMaxSize(), fullScreen = true, message = stringResource(R.string.take_photo),
            )
            Icon(
                Icons.Filled.Close, contentDescription = stringResource(R.string.cancel), tint = Color.White,
                modifier = Modifier.padding(16.dp).size(44.dp).align(Alignment.TopEnd).clip(CircleShape).background(Color.Black.copy(alpha = 0.5f)).clickable { cam = null }.padding(10.dp),
            )
        }
        return
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        HeroPill(title = stringResource(Tab.entries[tab.ordinal].label), onBack = onBack, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 8.dp))
        Box(Modifier.weight(1f)) {
            when (tab) {
                Tab.TODAY -> TodayTab(vm, onCamera = { cam = it })
                Tab.MONTH -> MonthTab(vm)
                Tab.REQUESTS -> RequestsTab(vm)
                Tab.PROFILE -> ProfileTab(vm, onChangePassword, onSignedOut)
            }
            if (busy) Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.25f)), contentAlignment = Alignment.Center) { DotRing(110.dp, BrandTeal) }
        }
        NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
            Tab.entries.forEach { t ->
                NavigationBarItem(selected = t == tab, onClick = { tab = t }, icon = { Icon(t.icon, contentDescription = stringResource(t.label)) }, label = { Text(stringResource(t.label)) })
            }
        }
    }
    photo?.let { bmp ->
        AlertDialog(
            onDismissRequest = vm::hidePhoto,
            confirmButton = { TextButton(onClick = vm::hidePhoto) { Text(stringResource(R.string.close)) } },
            text = { Image(bmp.asImageBitmap(), contentDescription = null, modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp)) },
        )
    }
}

@Composable
private fun statusLabel(status: String?): String = stringResource(
    when (status) {
        "present" -> R.string.st_present; "late" -> R.string.st_late; "absent" -> R.string.st_absent; "excused" -> R.string.st_excused
        "holiday" -> R.string.st_holiday; "rest" -> R.string.st_rest; "leave" -> R.string.st_leave; "leave_unpaid" -> R.string.st_leave_unpaid
        "upcoming" -> R.string.st_upcoming; "before" -> R.string.st_before; else -> R.string.st_none
    },
)

private fun statusTone(status: String?) = when (status) {
    "present" -> Tone.Green
    "late", "excused", "leave", "leave_unpaid" -> Tone.Amber
    "absent" -> Tone.Red
    "holiday" -> Tone.Blue
    else -> Tone.Grey
}

@Composable
private fun minutesText(m: Int?): String {
    val v = m ?: 0
    return if (v < 60) stringResource(R.string.minutes_short, v) else stringResource(R.string.hours_minutes, v / 60, v % 60)
}

@Composable
private fun NoteCard(vm: PhoneViewModel) {
    val note by vm.note.collectAsState()
    val n = note ?: return
    val text = when {
        n.code == "NOT_AT_OFFICE" -> stringResource(R.string.office_wifi)
        n.code == "ALREADY_REGISTERED" -> stringResource(R.string.already_registered)
        n.code == "FACE_OK" -> stringResource(R.string.face_registered)
        n.code == "REQUEST_OK" -> stringResource(R.string.req_sent)
        n.code == "CLOCKED" -> stringResource(R.string.ok)
        n.code == null && n.text == "No connection." -> stringResource(R.string.no_connection)
        else -> n.text ?: ""
    }
    KitCard {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            KitIcon(if (n.good) Icons.Filled.Face else Icons.Filled.Close, tone = if (n.good) Tone.Green else Tone.Red)
            Text(text, modifier = Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
            Icon(Icons.Filled.Close, contentDescription = stringResource(R.string.close), modifier = Modifier.clickable { vm.clearNote() })
        }
    }
}

@Composable
private fun TodayTab(vm: PhoneViewModel, onCamera: (Cam) -> Unit) {
    val me by vm.me.collectAsState()
    val loading by vm.loading.collectAsState()
    val data = me
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { NoteCard(vm) }
        if (data == null) {
            item { if (loading) Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { DotRing(110.dp, BrandTeal) } }
            return@LazyColumn
        }
        val emp = data.employee
        if (emp == null) {
            item { KitCard { Text(stringResource(R.string.not_linked), fontWeight = FontWeight.SemiBold) } }
            return@LazyColumn
        }
        val today = data.today
        item {
            KitCard {
                Text(emp.name_en ?: emp.name_ar ?: "", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Text(listOfNotNull(emp.position, emp.department).joinToString(" · "), color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    KitBadge(text = statusLabel(today?.status), tone = statusTone(today?.status))
                    today?.holiday.label()?.let { KitBadge(text = it, tone = Tone.Blue) }
                    if ((today?.late ?: 0) > 0) KitBadge(text = stringResource(R.string.late_min, today?.late ?: 0), tone = Tone.Amber)
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
                    TimeBlock(Icons.Filled.Login, today?.clock_in)
                    TimeBlock(Icons.Filled.Logout, today?.clock_out)
                }
            }
        }
        item {
            when {
                emp.has_face != true -> {
                    KitCard {
                        Text(stringResource(R.string.register_face_hint), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(12.dp))
                        KitButton(onClick = { onCamera(Cam.FACE) }) { Icon(Icons.Filled.Face, contentDescription = null, tint = Color.White); Spacer(Modifier.size(8.dp)); KitButtonText(stringResource(R.string.register_face)) }
                    }
                }
                today?.clock_in == null -> KitButton(onClick = { onCamera(Cam.CLOCK_IN) }, modifier = Modifier.fillMaxWidth().height(64.dp)) {
                    Icon(Icons.Filled.Login, contentDescription = null, tint = Color.White); Spacer(Modifier.size(8.dp)); KitButtonText(stringResource(R.string.clock_in))
                }
                today?.clock_out == null -> KitButton(onClick = { onCamera(Cam.CLOCK_OUT) }, modifier = Modifier.fillMaxWidth().height(64.dp)) {
                    Icon(Icons.Filled.Logout, contentDescription = null, tint = Color.White); Spacer(Modifier.size(8.dp)); KitButtonText(stringResource(R.string.clock_out))
                }
                else -> Unit
            }
        }
        item { Text(stringResource(R.string.photo_use), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

@Composable
private fun TimeBlock(icon: androidx.compose.ui.graphics.vector.ImageVector, time: String?) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        KitIcon(icon, tone = if (time != null) Tone.Green else Tone.Grey, size = 36)
        Text(time ?: "--:--", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun MonthTab(vm: PhoneViewModel) {
    val month by vm.month.collectAsState()
    val data by vm.monthData.collectAsState()
    val loading by vm.loading.collectAsState()
    androidx.compose.runtime.LaunchedEffect(Unit) { if (data == null) vm.loadMonth(month) }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { NoteCard(vm) }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                KitSoftButton(onClick = { vm.loadMonth(month.minusMonths(1)) }) { Icon(Icons.Filled.ArrowBack, contentDescription = null) }
                Text(month.toString(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                KitSoftButton(onClick = { vm.loadMonth(month.plusMonths(1)) }) { Icon(Icons.Filled.ArrowForward, contentDescription = null) }
            }
        }
        if (loading && data == null) item { Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { DotRing(110.dp, BrandTeal) } }
        data?.totals?.let { t -> item { Totals(t) } }
        val days = data?.days.orEmpty().filter { it.status != "before" }
        items(days, key = { it.date ?: it.hashCode().toString() }) { day -> DayRow(day, vm) }
    }
}

@Composable
private fun Totals(t: TotalsDto) {
    KitCard {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            Stat(stringResource(R.string.present_days), (t.present ?: 0).toString(), Tone.Green)
            Stat(stringResource(R.string.late_days), (t.late_days ?: 0).toString(), Tone.Amber)
            Stat(stringResource(R.string.absent_days), (t.absent ?: 0).toString(), Tone.Red)
        }
        KitDivider()
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
            Stat(stringResource(R.string.worked), minutesText(t.worked_minutes), Tone.Green)
            Stat(stringResource(R.string.late_label), minutesText(t.late_minutes), Tone.Amber)
            Stat(stringResource(R.string.overtime_label), minutesText(t.overtime_minutes), Tone.Blue)
        }
    }
}

@Composable
private fun Stat(label: String, value: String, tone: Tone) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
        KitBadge(text = label, tone = tone)
    }
}

@Composable
private fun DayRow(day: DayDto, vm: PhoneViewModel) {
    val date = day.date?.let { runCatching { LocalDate.parse(it) }.getOrNull() }
    KitCard(padding = 12) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.width(44.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(date?.dayOfMonth?.toString() ?: "", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Text(date?.dayOfWeek?.getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.getDefault()) ?: "", style = MaterialTheme.typography.labelSmall)
            }
            Column(Modifier.weight(1f)) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    KitBadge(text = statusLabel(day.status), tone = statusTone(day.status))
                    (day.holiday.label() ?: day.leave.label())?.let { KitBadge(text = it, tone = Tone.Blue) }
                }
                if (day.clock_in != null || day.clock_out != null) {
                    Text("${day.clock_in ?: "--:--"}  →  ${day.clock_out ?: "--:--"}", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 4.dp))
                }
                val extras = buildList {
                    if ((day.late ?: 0) > 0) add(stringResource(R.string.late_label) + " " + minutesText(day.late))
                    if ((day.early ?: 0) > 0) add(stringResource(R.string.early_label) + " " + minutesText(day.early))
                    if ((day.overtime ?: 0) > 0) add(stringResource(R.string.overtime_label) + " " + minutesText(day.overtime))
                    if (day.no_clock_out == true) add(stringResource(R.string.no_clock_out))
                }
                if (extras.isNotEmpty()) Text(extras.joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            val id = day.record_id
            if (id != null && day.in_photo == true) Icon(Icons.Filled.Photo, contentDescription = null, modifier = Modifier.size(28.dp).clickable { vm.showPhoto(id, "in") })
            if (id != null && day.out_photo == true) Icon(Icons.Filled.Photo, contentDescription = null, modifier = Modifier.size(28.dp).clickable { vm.showPhoto(id, "out") })
        }
    }
}

@Composable
private fun RequestsTab(vm: PhoneViewModel) {
    val requests by vm.requests.collectAsState()
    val month by vm.month.collectAsState()
    var date by rememberSaveable { mutableStateOf(LocalDate.now().minusDays(1).toString()) }
    var from by rememberSaveable { mutableStateOf("08:00") }
    var to by rememberSaveable { mutableStateOf("17:00") }
    var note by rememberSaveable { mutableStateOf("") }
    androidx.compose.runtime.LaunchedEffect(Unit) { vm.loadMonth(month) }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { NoteCard(vm) }
        item {
            KitCard {
                KitField(date, { date = it }, stringResource(R.string.req_date), icon = Icons.Filled.CalendarMonth)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.weight(1f)) { KitField(from, { from = it }, stringResource(R.string.req_in), icon = Icons.Filled.Login, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)) }
                    Box(Modifier.weight(1f)) { KitField(to, { to = it }, stringResource(R.string.req_out), icon = Icons.Filled.Logout, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)) }
                }
                Spacer(Modifier.height(8.dp))
                KitField(note, { if (it.length <= 200) note = it }, stringResource(R.string.req_note))
                Spacer(Modifier.height(12.dp))
                KitButton(onClick = { vm.sendRequest(date.trim(), from.trim(), to.trim(), note.trim()) }) { KitButtonText(stringResource(R.string.req_send)) }
            }
        }
        item { Text(stringResource(R.string.my_requests), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
        if (requests.isEmpty()) item { Text(stringResource(R.string.no_requests), color = MaterialTheme.colorScheme.onSurfaceVariant) }
        items(requests, key = { it.id }) { r ->
            KitCard(padding = 12) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(r.date ?: "", fontWeight = FontWeight.Bold)
                        Text("${r.clock_in ?: "--:--"}  →  ${r.clock_out ?: "--:--"}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        r.note?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                    }
                    KitBadge(
                        text = stringResource(when (r.status) { "approved" -> R.string.req_approved; "rejected" -> R.string.req_rejected; else -> R.string.req_pending }),
                        tone = when (r.status) { "approved" -> Tone.Green; "rejected" -> Tone.Red; else -> Tone.Amber },
                    )
                }
            }
        }
    }
}

@Composable
private fun ProfileTab(vm: PhoneViewModel, onChangePassword: () -> Unit, onSignedOut: () -> Unit) {
    val user by vm.session.user.collectAsState()
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            KitCard {
                Text(user?.name ?: "", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Text(user?.email ?: user?.username ?: "", color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    user?.role?.let { KitBadge(text = it, tone = Tone.Blue) }
                    user?.department?.let { KitBadge(text = it, tone = Tone.Grey) }
                }
            }
        }
        item { KitSoftButton(onClick = onChangePassword, modifier = Modifier.fillMaxWidth()) { KitSoftText(stringResource(R.string.change_password_title)) } }
        item { KitSoftButton(onClick = { vm.signOut(onSignedOut) }, danger = true, modifier = Modifier.fillMaxWidth()) { KitSoftText(stringResource(R.string.sign_out), danger = true) } }
    }
}
