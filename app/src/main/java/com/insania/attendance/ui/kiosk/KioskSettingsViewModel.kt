package com.insania.attendance.ui.kiosk

import android.graphics.Bitmap
import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.insania.attendance.R
import com.insania.attendance.data.db.EmployeeEntity
import com.insania.attendance.data.remote.ServerConfig
import com.insania.attendance.data.repo.AuthRepo
import com.insania.attendance.data.repo.FaceSaveResult
import com.insania.attendance.data.repo.KioskPrefs
import com.insania.attendance.data.repo.KioskRepo
import com.insania.attendance.data.repo.KioskSync
import com.insania.attendance.face.FaceRecognizer
import com.insania.attendance.rfid.RfidEvent
import com.insania.attendance.rfid.RfidManager
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SettingsMsg(@StringRes val res: Int, val arg: String? = null, val good: Boolean = false)

@HiltViewModel
class KioskSettingsViewModel @Inject constructor(
    private val repo: KioskRepo,
    private val sync: KioskSync,
    private val prefs: KioskPrefs,
    private val config: ServerConfig,
    private val auth: AuthRepo,
    private val recognizer: FaceRecognizer,
    rfid: RfidManager,
) : ViewModel() {
    val employees = repo.observeRoster()
    val faceIds = repo.observeFaceIds()
    val waiting = repo.observeWaiting()
    val failed = repo.observeFailed()
    val reader = rfid.status
    val skew = repo.skewSeconds
    val rosterError = sync.rosterError
    val uploadNote = sync.uploadNote

    private val _cardFor = MutableStateFlow<EmployeeEntity?>(null)
    /** The person whose card the next tap will be saved for. */
    val cardFor: StateFlow<EmployeeEntity?> = _cardFor.asStateFlow()
    private val _captureFor = MutableStateFlow<EmployeeEntity?>(null)
    val captureFor: StateFlow<EmployeeEntity?> = _captureFor.asStateFlow()
    private val _message = MutableStateFlow<SettingsMsg?>(null)
    val message: StateFlow<SettingsMsg?> = _message.asStateFlow()
    private val _busy = MutableStateFlow(false)
    val busy: StateFlow<Boolean> = _busy.asStateFlow()

    var tabletName: String
        get() = prefs.tabletName
        set(v) { prefs.tabletName = v }
    val server: String get() = config.baseUrl()
    val lastRosterAt: Long get() = prefs.lastRosterAt
    val lastUploadAt: Long get() = prefs.lastUploadAt
    val batteryTablet: String get() = prefs.deviceUid.take(8)

    init {
        viewModelScope.launch {
            rfid.events.collect { event ->
                val target = _cardFor.value
                if (target != null && event is RfidEvent.CardDetected) {
                    _cardFor.value = null
                    val takenBy = repo.assignCard(target.id, event.uid)
                    _message.value = if (takenBy == null) SettingsMsg(R.string.card_saved, good = true) else SettingsMsg(R.string.card_taken, takenBy)
                    sync.uploadPending()
                }
            }
        }
    }

    fun saveServer(text: String) = config.save(text)
    fun listenForCard(e: EmployeeEntity) { _message.value = null; _cardFor.value = e }
    fun stopListening() { _cardFor.value = null }
    fun startCapture(e: EmployeeEntity) { _message.value = null; _captureFor.value = e }
    fun stopCapture() { _captureFor.value = null }
    fun clearMessage() { _message.value = null }

    fun refresh() = viewModelScope.launch { _busy.value = true; sync.refreshRoster(); sync.uploadPending(); _busy.value = false }
    fun retryFailed() = viewModelScope.launch { repo.retryFailed(); sync.uploadPending() }

    fun onCaptured(bitmap: Bitmap) {
        val target = _captureFor.value ?: return
        _captureFor.value = null
        viewModelScope.launch {
            _busy.value = true
            val template = recognizer.enrollFace(bitmap)
            _message.value = if (template == null) SettingsMsg(R.string.face_not_found) else resultMessage(repo.saveFace(target.id, template))
            _busy.value = false
            sync.uploadPending()
        }
    }

    fun faceFromPhoto(e: EmployeeEntity) = viewModelScope.launch {
        _busy.value = true
        val r = repo.faceFromReferencePhoto(e.id)
        _message.value = if (r == null) SettingsMsg(R.string.no_ref_photo) else resultMessage(r)
        _busy.value = false
        sync.uploadPending()
    }

    fun removeFace(e: EmployeeEntity) = viewModelScope.launch { repo.removeFace(e.id); sync.uploadPending() }

    private fun resultMessage(r: FaceSaveResult) = when (r) {
        FaceSaveResult.Saved -> SettingsMsg(R.string.face_saved, good = true)
        FaceSaveResult.NoFace -> SettingsMsg(R.string.face_not_found)
        is FaceSaveResult.Duplicate -> SettingsMsg(R.string.face_duplicate, r.other.displayName)
    }

    fun leaveDoorMode() { prefs.kioskMode = false }
    fun signOut(done: () -> Unit) = viewModelScope.launch { prefs.kioskMode = false; auth.logout(); done() }
}
