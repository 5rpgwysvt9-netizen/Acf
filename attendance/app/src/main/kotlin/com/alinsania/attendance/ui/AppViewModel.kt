package com.alinsania.attendance.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.alinsania.attendance.AppContainer
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.Decision
import com.alinsania.attendance.core.DeviceRole
import com.alinsania.attendance.core.FaceMatcher
import com.alinsania.attendance.core.FaceMode
import com.alinsania.attendance.data.DemoRoster
import com.alinsania.attendance.data.FaceInfo
import com.alinsania.attendance.data.FaceReject
import com.alinsania.attendance.data.ScanResult
import com.alinsania.attendance.data.ScanRow
import com.alinsania.attendance.data.StudentEntity
import com.alinsania.attendance.face.FaceCheck
import com.alinsania.attendance.face.FaceProgress
import com.alinsania.attendance.reader.ReaderSettings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** What the scan tab shows. */
sealed interface ScanUi {
    data object Idle : ScanUi
    data class Shown(val result: ScanResult) : ScanUi

    /** The card was read; the camera is checking the face. */
    data class Checking(val student: StudentEntity, val check: FaceCheck) : ScanUi
}

/** A face enrolment in progress (started by an admin in Settings). */
data class EnrollUi(val student: StudentEntity, val check: FaceCheck, val saved: Boolean = false)

class AppViewModel(private val container: AppContainer) : ViewModel() {
    val settings: StateFlow<ReaderSettings> = container.settings.state
    val lastRaw: StateFlow<String?> = container.hidReader.lastRaw
    val modelAvailable: Boolean get() = container.embedder.available

    private val _scan = MutableStateFlow<ScanUi>(ScanUi.Idle)
    val scan: StateFlow<ScanUi> = _scan.asStateFlow()

    private val _demoMessage = MutableStateFlow<Int?>(null)
    val demoLoaded: StateFlow<Int?> = _demoMessage.asStateFlow()

    val history: StateFlow<List<ScanRow>> = container.repository.recent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
    val students: StateFlow<List<StudentEntity>> = container.repository.students()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
    val enrolledIds: StateFlow<Set<Long>> = container.faceStore.enrolledIds
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val _enroll = MutableStateFlow<EnrollUi?>(null)
    val enroll: StateFlow<EnrollUi?> = _enroll.asStateFlow()

    private val _unlocked = MutableStateFlow(false)
    val unlocked: StateFlow<Boolean> = _unlocked.asStateFlow()
    val hasPin: Boolean get() = container.settings.hasPin()

    private var resetJob: Job? = null

    init {
        viewModelScope.launch { container.cards.collect { uid -> handleCard(uid) } }
    }

    private suspend fun handleCard(uid: String) {
        if (_scan.value is ScanUi.Checking || _enroll.value != null) return
        val repo = container.repository
        val student = repo.lookup(uid) ?: return show(ScanResult.UnknownCard(uid))
        val s = settings.value
        val decision = repo.evaluate(student, s.role)
        if (decision is Decision.Ignore) return show(ScanResult.Ignored(student, decision.reason))
        val direction = (decision as Decision.Record).direction

        if (s.faceMode == FaceMode.OFF) return show(repo.commit(student, s.role, null))
        if (!container.embedder.available) {
            return show(if (s.faceMode == FaceMode.OPTIONAL) repo.commit(student, s.role, null) else repo.reject(student, direction, FaceReject.MODEL_MISSING, null))
        }
        val templates = container.faceStore.load(student.id)
        if (templates.isEmpty()) {
            return show(if (s.faceMode == FaceMode.OPTIONAL) repo.commit(student, s.role, null) else repo.reject(student, direction, FaceReject.NO_TEMPLATE, null))
        }
        val check = FaceCheck(container.embedder, FaceMatcher(s.faceThreshold), enrolled = templates)
        resetJob?.cancel()
        _scan.value = ScanUi.Checking(student, check)
        viewModelScope.launch {
            val timeout = launch { delay(15_000); check.timeout() }
            val done = check.progress.first { it is FaceProgress.Verified || it is FaceProgress.Rejected }
            timeout.cancel()
            when (done) {
                is FaceProgress.Verified -> show(repo.commit(student, s.role, FaceInfo(done.score, true)))
                is FaceProgress.Rejected -> show(repo.reject(student, direction, done.reason, done.score))
                else -> Unit
            }
        }
    }

    private fun show(result: ScanResult) {
        _scan.value = ScanUi.Shown(result)
        if (result is ScanResult.Recorded || result is ScanResult.FaceRejected) com.alinsania.attendance.sync.SyncWorker.kick(appContext)
        resetJob?.cancel()
        resetJob = viewModelScope.launch {
            // Debug builds keep the result up so a screenshot can catch it.
            val debuggable = (appContext.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
            delay(if (debuggable) 60_000 else 4_000)
            _scan.value = ScanUi.Idle
        }
    }

    // Settings
    fun setRole(role: DeviceRole) = container.settings.update { it.copy(role = role) }
    fun setFormat(format: CardUid.Format) = container.settings.update { it.copy(format = format) }
    fun setReversed(reversed: Boolean) = container.settings.update { it.copy(reversed = reversed) }
    fun setByteLength(bytes: Int?) = container.settings.update { it.copy(byteLength = bytes) }
    fun setFaceMode(mode: FaceMode) = container.settings.update { it.copy(faceMode = mode) }
    fun setThreshold(value: Float) = container.settings.update { it.copy(faceThreshold = value) }

    // Admin PIN
    fun unlock(pin: String): Boolean = container.settings.checkPin(pin).also { if (it) _unlocked.value = true }
    fun createPin(pin: String): Boolean = container.settings.setPin(pin).also { if (it) _unlocked.value = true }
    fun lock() {
        _unlocked.value = false
        cancelEnroll()
    }

    // Face enrolment
    fun startEnroll(student: StudentEntity) {
        val check = FaceCheck(container.embedder, FaceMatcher(settings.value.faceThreshold), enrollCount = 3)
        _enroll.value = EnrollUi(student, check)
        viewModelScope.launch {
            val timeout = launch { delay(20_000); check.timeout() }
            val done = check.progress.first { it is FaceProgress.Enrolled || it is FaceProgress.Rejected }
            timeout.cancel()
            if (done is FaceProgress.Enrolled) {
                container.faceStore.replace(student.id, done.vectors)
                _enroll.value = _enroll.value?.copy(saved = true)
            }
        }
    }

    fun cancelEnroll() {
        _enroll.value = null
    }

    fun removeFace(student: StudentEntity) {
        viewModelScope.launch { container.faceStore.remove(student.id) }
    }

    val syncConfig = container.syncStore.config
    val syncStatus = container.syncStore.status
    val waiting: StateFlow<Int> = container.repository.unsyncedCount()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)
    private val _syncBusy = MutableStateFlow(false)
    val syncBusy: StateFlow<Boolean> = _syncBusy.asStateFlow()
    private val appContext = container.appContext

    fun pair(url: String, login: String, password: String, name: String) {
        viewModelScope.launch {
            _syncBusy.value = true
            container.syncStore.setStatus(null)
            try {
                val cfg = withContext(Dispatchers.IO) {
                    com.alinsania.attendance.sync.SyncClient().signIn(url, login.trim(), password, name.trim())
                }
                container.syncStore.save(cfg)
                container.syncer.syncNow()
            } catch (e: com.alinsania.attendance.sync.SyncException) {
                container.syncStore.setStatus("error:${e.message}")
            } finally { _syncBusy.value = false }
        }
    }

    fun syncNow() {
        viewModelScope.launch {
            _syncBusy.value = true
            try { container.syncer.syncNow() } finally { _syncBusy.value = false }
        }
    }

    fun unpair() = container.syncStore.clear()

    fun loadDemo() {
        viewModelScope.launch { _demoMessage.value = container.repository.loadDemoRoster().size }
    }

    fun demoTap(uid: String) = container.demoReader.tap(uid)

    val demoCards: List<Pair<String, String>> get() = DemoRoster.students.map { it.name to it.cardUid }

}
