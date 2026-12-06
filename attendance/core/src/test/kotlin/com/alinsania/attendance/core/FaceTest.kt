package com.alinsania.attendance.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class FaceTest {
    private fun v(vararg x: Float) = FaceVector.of(floatArrayOf(*x))!!

    @Test fun identicalFacesScoreOne() = assertEquals(1f, v(1f, 2f, 3f).similarity(v(2f, 4f, 6f)), 1e-5f)
    @Test fun orthogonalFacesScoreZero() = assertEquals(0f, v(1f, 0f).similarity(v(0f, 1f)), 1e-6f)
    @Test fun differentSizesNeverMatch() = assertEquals(-1f, v(1f, 0f).similarity(v(1f, 0f, 0f)))
    @Test fun badInputIsRejected() {
        assertNull(FaceVector.of(floatArrayOf()))
        assertNull(FaceVector.of(floatArrayOf(0f, 0f)))
        assertNull(FaceVector.of(floatArrayOf(Float.NaN, 1f)))
    }

    @Test fun bytesRoundTrip() {
        val a = v(0.1f, -0.4f, 0.9f)
        val b = assertNotNull(FaceVector.fromBytes(FaceVector.toBytes(a)))
        assertEquals(1f, a.similarity(b), 1e-5f)
        assertNull(FaceVector.fromBytes(byteArrayOf(1, 2, 3)))
    }

    @Test fun matcherAcceptsBestTemplateAboveThreshold() {
        val m = FaceMatcher(0.8f)
        val enrolled = listOf(v(1f, 0f, 0f), v(0f, 1f, 0f))
        assertTrue(m.match(v(0.1f, 1f, 0f), enrolled).accepted)
        assertFalse(m.match(v(0f, 0f, 1f), enrolled).accepted)
    }

    @Test fun noEnrolledTemplatesNeverAccepts() = assertFalse(FaceMatcher().match(v(1f, 0f), emptyList()).accepted)

    private fun obs(l: Float?, r: Float?, t: Long) = FaceObservation(l, r, 0f, t)

    @Test fun blinkPasses() {
        val c = BlinkChallenge()
        assertEquals(LivenessStatus.PENDING, c.feed(obs(0.9f, 0.9f, 0)))
        assertEquals(LivenessStatus.PENDING, c.feed(obs(0.1f, 0.1f, 200)))
        assertEquals(LivenessStatus.PASSED, c.feed(obs(0.9f, 0.9f, 400)))
    }

    @Test fun photoThatNeverBlinksTimesOut() {
        val c = BlinkChallenge(timeoutMs = 1000)
        c.feed(obs(0.9f, 0.9f, 0))
        assertEquals(LivenessStatus.PENDING, c.feed(obs(0.9f, 0.9f, 500)))
        assertEquals(LivenessStatus.TIMED_OUT, c.feed(obs(0.9f, 0.9f, 1500)))
    }

    @Test fun missingEyeDataKeepsWaiting() = assertEquals(LivenessStatus.PENDING, BlinkChallenge().feed(obs(null, null, 0)))
}
