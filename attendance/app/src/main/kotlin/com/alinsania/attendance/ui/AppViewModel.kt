package com.alinsania.attendance.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.alinsania.attendance.AppContainer
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.data.DemoRoster
import com.alinsania.attendance.data.ScanResult
import com.alinsania.attendance.data.ScanRow
import com.alinsania.attendance.reader.ReaderSettings
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** What the scan tab shows. */
sealed interface ScanUi {
    data object Idle : ScanUi
    data class Shown(val result: ScanResult) : ScanUi
}

class AppViewModel(private val container: AppContainer) : ViewModel() {
    val settings: StateFlow<ReaderSettings> = container.settings.state
    val lastRaw: StateFlow<String?> = container.hidReader.lastRaw

    private val _scan = MutableStateFlow<ScanUi>(ScanUi.Idle)
    val scan: StateFlow<ScanUi> = _scan.asStateFlow()

    private val _demoMessage = MutableStateFlow<Int?>(null)
    val demoLoaded: StateFlow<Int?> = _demoMessage.asStateFlow()

    val history: StateFlow<List<ScanRow>> = container.repository.recent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private var resetJob: Job? = null

    init {
        viewModelScope.launch {
            container.cards.collect { uid -> show(container.repository.onCard(uid, settings.value.role)) }
        }
    }

    private fun show(result: ScanResult) {
        _scan.value = ScanUi.Shown(result)
        resetJob?.cancel()
        resetJob = viewModelScope.launch {
            delay(4_000)
            _scan.value = ScanUi.Idle
        }
    }

    fun setRole(role: DeviceRole) = container.settings.update { it.copy(role = role) }
    fun setFormat(format: CardUid.Format) = container.settings.update { it.copy(format = format) }
    fun setReversed(reversed: Boolean) = container.settings.update { it.copy(reversed = reversed) }
    fun setByteLength(bytes: Int?) = container.settings.update { it.copy(byteLength = bytes) }

    fun loadDemo() {
        viewModelScope.launch { _demoMessage.value = container.repository.loadDemoRoster().size }
    }

    fun demoTap(uid: String) = container.demoReader.tap(uid)

    val demoCards: List<Pair<String, String>> get() = DemoRoster.students.map { it.name to it.cardUid }
}
