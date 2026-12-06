package com.alinsania.attendance.face

import android.graphics.Bitmap
import com.alinsania.attendance.core.BlinkChallenge
import com.alinsania.attendance.core.FaceMatcher
import com.alinsania.attendance.core.FaceObservation
import com.alinsania.attendance.core.FaceVector
import com.alinsania.attendance.core.LivenessStatus
import com.alinsania.attendance.data.FaceReject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** One camera frame after face detection. [crop] is only filled when [FaceCheck.wantsCrop] was true. */
class FaceFrame(val observation: FaceObservation, val crop: Bitmap?)

sealed interface FaceProgress {
    /** No face in view yet. */
    data object Searching : FaceProgress

    /** A face is in view: asking the person to blink. */
    data object Blink : FaceProgress

    data class Verified(val score: Float) : FaceProgress
    data class Rejected(val reason: FaceReject, val score: Float? = null) : FaceProgress
    data class Enrolled(val vectors: List<FaceVector>) : FaceProgress
}

/**
 * One face check: find a face, ask for a blink (so a still photo is not enough), then either
 * compare with the enrolled templates ([enrolled] not empty) or collect new ones ([enrollCount] > 0).
 * Frames arrive on the camera thread; the result is read from [progress].
 */
class FaceCheck(
    private val embedder: FaceEmbedder,
    private val matcher: FaceMatcher,
    private val enrolled: List<FaceVector> = emptyList(),
    private val enrollCount: Int = 0,
    private val spacingMs: Long = 400,
) {
    private val state = MutableStateFlow<FaceProgress>(FaceProgress.Searching)
    val progress: StateFlow<FaceProgress> = state

    private val blink = BlinkChallenge()
    private val collected = mutableListOf<FaceVector>()
    private var lastCollectMs = 0L

    @Volatile
    var wantsCrop = false
        private set

    private val finished get() = state.value.let { it is FaceProgress.Verified || it is FaceProgress.Rejected || it is FaceProgress.Enrolled }

    @Synchronized
    fun onFrame(frame: FaceFrame?) {
        if (finished) return
        if (frame == null) {
            if (!wantsCrop) state.value = FaceProgress.Searching
            return
        }
        if (!wantsCrop) {
            if (state.value == FaceProgress.Searching) state.value = FaceProgress.Blink
            when (blink.feed(frame.observation)) {
                LivenessStatus.PENDING -> return
                LivenessStatus.TIMED_OUT -> { state.value = FaceProgress.Rejected(FaceReject.LIVENESS); return }
                LivenessStatus.PASSED -> wantsCrop = true
            }
        }
        val crop = frame.crop ?: return
        val vector = embedder.embed(crop) ?: return
        if (enrollCount > 0) {
            if (frame.observation.atMs - lastCollectMs < spacingMs) return
            lastCollectMs = frame.observation.atMs
            collected += vector
            if (collected.size >= enrollCount) state.value = FaceProgress.Enrolled(collected.toList())
        } else {
            val m = matcher.match(vector, enrolled)
            state.value = if (m.accepted) FaceProgress.Verified(m.score) else FaceProgress.Rejected(FaceReject.MISMATCH, m.score)
        }
    }

    /** Called when the person never showed a usable face in time. */
    @Synchronized
    fun timeout() {
        if (!finished) state.value = FaceProgress.Rejected(if (state.value == FaceProgress.Searching) FaceReject.NO_FACE else FaceReject.LIVENESS)
    }
}
