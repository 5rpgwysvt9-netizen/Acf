package com.alinsania.attendance.core

import kotlin.math.sqrt

/** Face numbers (an "embedding") of one face image. Always stored length-1 (normalised). */
class FaceVector private constructor(val values: FloatArray) {
    companion object {
        fun of(raw: FloatArray): FaceVector? {
            if (raw.isEmpty()) return null
            var sum = 0.0
            for (v in raw) {
                if (v.isNaN() || v.isInfinite()) return null
                sum += v * v
            }
            if (sum <= 1e-12) return null
            val n = sqrt(sum).toFloat()
            return FaceVector(FloatArray(raw.size) { raw[it] / n })
        }

        /** Bytes to float numbers and back, for storage (before encryption). */
        fun toBytes(v: FaceVector): ByteArray {
            val buf = java.nio.ByteBuffer.allocate(v.values.size * 4)
            v.values.forEach { buf.putFloat(it) }
            return buf.array()
        }

        fun fromBytes(bytes: ByteArray): FaceVector? {
            if (bytes.isEmpty() || bytes.size % 4 != 0) return null
            val buf = java.nio.ByteBuffer.wrap(bytes)
            return of(FloatArray(bytes.size / 4) { buf.getFloat() })
        }
    }

    /** Cosine similarity: 1 = same direction, 0 = unrelated. */
    fun similarity(other: FaceVector): Float {
        if (other.values.size != values.size) return -1f
        var dot = 0f
        for (i in values.indices) dot += values[i] * other.values[i]
        return dot
    }
}

data class FaceMatch(val score: Float, val accepted: Boolean)

/** Compares a live face to the enrolled templates of the student whose card was read. */
class FaceMatcher(private val threshold: Float = DEFAULT_THRESHOLD) {
    fun match(live: FaceVector, enrolled: List<FaceVector>): FaceMatch {
        if (enrolled.isEmpty()) return FaceMatch(-1f, false)
        val best = enrolled.maxOf { it.similarity(live) }
        return FaceMatch(best, best >= threshold)
    }

    companion object {
        /** A starting value for MobileFaceNet-type models; the pilot sets the real one. */
        const val DEFAULT_THRESHOLD = 0.6f
    }
}
