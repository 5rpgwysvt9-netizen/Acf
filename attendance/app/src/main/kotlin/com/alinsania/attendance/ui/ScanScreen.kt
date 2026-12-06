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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.alinsania.attendance.R
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.core.Direction
import com.alinsania.attendance.core.IgnoreReason
import com.alinsania.attendance.data.FaceReject
import com.alinsania.attendance.data.ScanResult
import com.alinsania.attendance.face.FaceCameraView
import com.alinsania.attendance.face.FaceCheck
import com.alinsania.attendance.face.FaceProgress
import androidx.compose.foundation.shape.RoundedCornerShape

@Composable
fun roleLabel(role: DeviceRole): String = stringResource(
    when (role) {
        DeviceRole.IN -> R.string.role_in
        DeviceRole.OUT -> R.string.role_out
        DeviceRole.BOTH -> R.string.role_both
    },
)

@Composable
fun ScanScreen(vm: AppViewModel) {
    val ui by vm.scan.collectAsStateWithLifecycle()
    val settings by vm.settings.collectAsStateWithLifecycle()
    val (time, date) = rememberClock()

    Column(Modifier.fillMaxSize()) {
        Hero(title = time, subtitle = date) {
            Spacer(Modifier.height(10.dp))
            Pill(roleLabel(settings.role))
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            when (val shown = ui) {
                ScanUi.Idle -> IdleCard()
                is ScanUi.Shown -> ResultCard(shown.result)
                is ScanUi.Checking -> CheckingCard(shown.student.name, shown.check)
            }
        }
    }
}

@Composable
private fun IdleCard() {
    SoftCard(Modifier.widthIn(max = 520.dp)) {
        Column(Modifier.fillMaxWidth().padding(vertical = 28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(84.dp).clip(CircleShape).background(Palette.EmeraldGradient), contentAlignment = Alignment.Center) {
                Text("▭", color = Color.White, fontSize = 38.sp)
            }
            Spacer(Modifier.height(18.dp))
            Text(stringResource(R.string.tap_card), fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Palette.Ink)
            Spacer(Modifier.height(6.dp))
            Text(
                stringResource(R.string.tap_card_sub),
                fontSize = 15.sp,
                color = Palette.Subtle,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun ResultCard(result: ScanResult) {
    val look = resultLook(result)
    SoftCard(Modifier.widthIn(max = 520.dp), tint = look.tint) {
        Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(84.dp).clip(CircleShape).background(look.accent), contentAlignment = Alignment.Center) {
                Text(look.glyph, color = Color.White, fontSize = 40.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(16.dp))
            Text(look.title, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = look.accent, textAlign = TextAlign.Center)
            look.name?.let {
                Spacer(Modifier.height(8.dp))
                Text(it, fontSize = 22.sp, fontWeight = FontWeight.SemiBold, color = Palette.Ink, textAlign = TextAlign.Center)
            }
            look.detail?.let {
                Spacer(Modifier.height(4.dp))
                Text(it, fontSize = 15.sp, color = Palette.Subtle, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
fun CheckingCard(name: String, check: FaceCheck) {
    val progress by check.progress.collectAsStateWithLifecycle()
    SoftCard(Modifier.widthIn(max = 520.dp)) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(name, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Palette.Ink, textAlign = TextAlign.Center)
            Spacer(Modifier.height(12.dp))
            Box(Modifier.size(300.dp).clip(RoundedCornerShape(24.dp)).background(Palette.HeroTop)) {
                FaceCameraView(check)
            }
            Spacer(Modifier.height(14.dp))
            Text(
                stringResource(if (progress == FaceProgress.Searching) R.string.face_look else R.string.face_blink),
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = Palette.EmeraldDeep,
                textAlign = TextAlign.Center,
            )
        }
    }
}

private data class Look(
    val title: String,
    val name: String?,
    val detail: String?,
    val glyph: String,
    val accent: Color,
    val tint: Color,
)

@Composable
private fun resultLook(result: ScanResult): Look = when (result) {
    is ScanResult.Recorded -> {
        val signedIn = result.direction == Direction.IN
        Look(
            title = stringResource(
                when {
                    signedIn -> R.string.signed_in
                    result.withoutSignIn -> R.string.signed_out_no_in
                    else -> R.string.signed_out
                },
            ),
            name = result.student.name,
            detail = "${result.student.className} · ${formatTime(result.atMs)}",
            glyph = if (signedIn) "✓" else "↗",
            accent = if (result.withoutSignIn) Palette.Amber else Palette.EmeraldDeep,
            tint = if (result.withoutSignIn) Palette.AmberSoft else Palette.EmeraldSoft,
        )
    }

    is ScanResult.Ignored -> Look(
        title = stringResource(
            when (result.reason) {
                IgnoreReason.TOO_SOON -> R.string.too_soon
                IgnoreReason.ALREADY_IN -> R.string.already_in
                IgnoreReason.ALREADY_OUT -> R.string.already_out
            },
        ),
        name = result.student.name,
        detail = result.student.className,
        glyph = "!",
        accent = Palette.Amber,
        tint = Palette.AmberSoft,
    )

    is ScanResult.FaceRejected -> Look(
        title = stringResource(R.string.face_not_confirmed),
        name = result.student.name,
        detail = stringResource(
            when (result.reason) {
                FaceReject.NO_TEMPLATE -> R.string.face_no_template
                FaceReject.MISMATCH -> R.string.face_mismatch
                FaceReject.LIVENESS -> R.string.face_no_blink
                FaceReject.NO_FACE -> R.string.face_none_seen
                FaceReject.MODEL_MISSING -> R.string.face_model_missing
            },
        ),
        glyph = "✕",
        accent = Palette.Red,
        tint = Palette.RedSoft,
    )

    is ScanResult.UnknownCard -> Look(
        title = stringResource(R.string.unknown_card),
        name = null,
        detail = stringResource(R.string.unknown_card_sub),
        glyph = "?",
        accent = Palette.Red,
        tint = Palette.RedSoft,
    )
}
