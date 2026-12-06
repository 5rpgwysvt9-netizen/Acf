package com.alinsania.attendance.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.alinsania.attendance.R
import com.alinsania.attendance.core.Direction

@Composable
fun HistoryScreen(vm: AppViewModel) {
    val rows by vm.history.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        Hero(title = stringResource(R.string.history_title))
        if (rows.isEmpty()) {
            Text(
                stringResource(R.string.history_empty),
                color = Palette.Subtle,
                modifier = Modifier.padding(24.dp),
                fontSize = 16.sp,
            )
        } else {
            LazyColumn(
                contentPadding = PaddingValues(20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(rows, key = { it.uuid }) { row ->
                    val isIn = row.direction == Direction.IN.name
                    val rejected = row.outcome == "REJECTED"
                    SoftCard {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(row.studentName, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = Palette.Ink)
                                Text(row.className, fontSize = 13.sp, color = Palette.Subtle)
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Pill(
                                    text = stringResource(if (rejected) R.string.face_not_confirmed else if (isIn) R.string.signed_in else R.string.signed_out),
                                    background = if (rejected) Palette.RedSoft else if (isIn) Palette.EmeraldSoft else Palette.AmberSoft,
                                    color = if (rejected) Palette.Red else if (isIn) Palette.EmeraldDeep else Palette.Amber,
                                )
                                Text(formatTime(row.scannedAtMs), fontSize = 13.sp, color = Palette.Subtle, modifier = Modifier.padding(top = 4.dp))
                                Text(
                                    stringResource(if (row.synced) R.string.sent else R.string.not_sent),
                                    fontSize = 11.sp,
                                    color = Palette.Subtle,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
