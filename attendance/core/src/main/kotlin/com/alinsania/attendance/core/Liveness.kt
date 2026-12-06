package com.alinsania.attendance.core

/** What the camera saw in one frame (from the face detector). Eye values are 0..1, yaw in degrees. */
data class FaceObservation(val leftEyeOpen: Float?, val rightEyeOpen: Float?, val yawDeg: Float, val atMs: Long)

enum class LivenessStatus { PENDING, PASSED, TIMED_OUT }

/**
 * A "please blink" check: a live person closes and re-opens their eyes; a photo does not.
 * This is a basic check. It does not stop a video of the person.
 */
class BlinkChallenge(private val timeoutMs: Long = 6_000L, private val openAt: Float = 0.7f, private val closedAt: Float = 0.3f) {
    private enum class Phase { WAIT_OPEN, WAIT_CLOSED, WAIT_REOPEN, DONE }

    private var phase = Phase.WAIT_OPEN
    private var startedAt = -1L

    fun feed(o: FaceObservation): LivenessStatus {
        if (phase == Phase.DONE) return LivenessStatus.PASSED
        if (startedAt < 0) startedAt = o.atMs
        if (o.atMs - startedAt > timeoutMs) return LivenessStatus.TIMED_OUT
        val l = o.leftEyeOpen
        val r = o.rightEyeOpen
        if (l == null || r == null) return LivenessStatus.PENDING
        val both = minOf(l, r)
        val either = maxOf(l, r)
        phase = when (phase) {
            Phase.WAIT_OPEN -> if (both >= openAt) Phase.WAIT_CLOSED else phase
            Phase.WAIT_CLOSED -> if (either <= closedAt) Phase.WAIT_REOPEN else phase
            Phase.WAIT_REOPEN -> if (both >= openAt) Phase.DONE else phase
            Phase.DONE -> phase
        }
        return if (phase == Phase.DONE) LivenessStatus.PASSED else LivenessStatus.PENDING
    }
}
