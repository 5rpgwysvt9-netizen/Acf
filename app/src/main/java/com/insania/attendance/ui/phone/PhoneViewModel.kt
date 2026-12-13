package com.insania.attendance.ui.phone

import android.graphics.Bitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.MeDto
import com.insania.attendance.data.remote.MonthDto
import com.insania.attendance.data.remote.TimeRequestDto
import com.insania.attendance.data.repo.AuthRepo
import com.insania.attendance.data.repo.PhoneRepo
import com.insania.attendance.data.repo.toUploadJpeg
import com.insania.attendance.data.session.Session
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.time.YearMonth
import java.util.UUID
import javax.inject.Inject

/** A short note under an action: server text, or a fixed message for a known code. */
data class PhoneNote(val text: String?, val code: String? = null, val good: Boolean = false)

@HiltViewModel
class PhoneViewModel @Inject constructor(
    private val repo: PhoneRepo,
    private val auth: AuthRepo,
    val session: Session,
) : ViewModel() {
    private val _me = MutableStateFlow<MeDto?>(null)
    val me: StateFlow<MeDto?> = _me.asStateFlow()
    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading.asStateFlow()
    private val _busy = MutableStateFlow(false)
    val busy: StateFlow<Boolean> = _busy.asStateFlow()
    private val _note = MutableStateFlow<PhoneNote?>(null)
    val note: StateFlow<PhoneNote?> = _note.asStateFlow()

    private val _month = MutableStateFlow(YearMonth.now())
    val month: StateFlow<YearMonth> = _month.asStateFlow()
    private val _monthData = MutableStateFlow<MonthDto?>(null)
    val monthData: StateFlow<MonthDto?> = _monthData.asStateFlow()
    private val _requests = MutableStateFlow<List<TimeRequestDto>>(emptyList())
    val requests: StateFlow<List<TimeRequestDto>> = _requests.asStateFlow()
    private val _photo = MutableStateFlow<Bitmap?>(null)
    val photo: StateFlow<Bitmap?> = _photo.asStateFlow()

    // One key per action, reused only for retries of that same action.
    private var clockKey: String? = null
    private var faceKey: String? = null
    private var requestKey: String? = null

    init { refresh() }

    fun refresh() {
        viewModelScope.launch {
            _loading.value = true
            when (val r = repo.me()) {
                is ApiResult.Ok -> { _me.value = r.data; _monthData.value = r.data.month.takeIf { _month.value == YearMonth.now() } }
                is ApiResult.Err -> _note.value = PhoneNote(r.message, r.code)
            }
            _loading.value = false
        }
    }

    fun loadMonth(m: YearMonth) {
        _month.value = m
        viewModelScope.launch {
            _loading.value = true
            when (val r = repo.month(m.toString())) {
                is ApiResult.Ok -> _monthData.value = r.data
                is ApiResult.Err -> _note.value = PhoneNote(r.message, r.code)
            }
            when (val r = repo.requests(m.toString())) {
                is ApiResult.Ok -> _requests.value = r.data
                is ApiResult.Err -> Unit
            }
            _loading.value = false
        }
    }

    fun clock(action: String, bitmap: Bitmap?) {
        val key = clockKey ?: UUID.randomUUID().toString().also { clockKey = it }
        viewModelScope.launch {
            _busy.value = true
            when (val r = repo.clock(action, bitmap?.toUploadJpeg(), key)) {
                is ApiResult.Ok -> { clockKey = null; _me.value = _me.value?.copy(today = r.data.today ?: _me.value?.today); _note.value = PhoneNote(null, "CLOCKED", true); refresh() }
                is ApiResult.Err -> { if (!r.retryable) clockKey = null; _note.value = PhoneNote(r.message, r.code) }
            }
            _busy.value = false
        }
    }

    fun registerFace(bitmap: Bitmap) {
        val key = faceKey ?: UUID.randomUUID().toString().also { faceKey = it }
        viewModelScope.launch {
            _busy.value = true
            when (val r = repo.registerFace(bitmap.toUploadJpeg(), key)) {
                is ApiResult.Ok -> { faceKey = null; _note.value = PhoneNote(null, "FACE_OK", true); refresh() }
                is ApiResult.Err -> { if (!r.retryable) faceKey = null; _note.value = PhoneNote(r.message, r.code) }
            }
            _busy.value = false
        }
    }

    fun sendRequest(date: String, from: String, to: String, note: String) {
        val key = requestKey ?: UUID.randomUUID().toString().also { requestKey = it }
        viewModelScope.launch {
            _busy.value = true
            when (val r = repo.addRequest(date, from, to, note, key)) {
                is ApiResult.Ok -> { requestKey = null; _note.value = PhoneNote(null, "REQUEST_OK", true); loadMonth(_month.value) }
                is ApiResult.Err -> {
                    if (!r.retryable) requestKey = null
                    _note.value = PhoneNote(listOf(r.message) .plus(r.fields.values.flatten()).distinct().joinToString("\n"), r.code)
                }
            }
            _busy.value = false
        }
    }

    fun showPhoto(recordId: Long, which: String) {
        viewModelScope.launch { _photo.value = repo.dayPhoto(recordId, which) }
    }
    fun hidePhoto() { _photo.value = null }
    fun clearNote() { _note.value = null }
    fun signOut(done: () -> Unit) = viewModelScope.launch { auth.logout(); done() }
}
