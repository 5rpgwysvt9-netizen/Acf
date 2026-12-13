package com.insania.attendance.data

import com.insania.attendance.data.remote.ApiResult
import com.insania.attendance.data.remote.ServerConfig
import com.insania.attendance.data.remote.errorOf
import com.insania.attendance.data.remote.waitMs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ApiRulesTest {
    @Test fun retryAfterWins() {
        assertEquals(120_000L, waitMs(1, 120))
        assertEquals(3_600_000L, waitMs(1, 99_999))
    }

    @Test fun backoffDoublesWithSpreadAndCaps() {
        repeat(50) {
            assertTrue(waitMs(1) in 24_000L..36_000L)
            assertTrue(waitMs(2) in 48_000L..72_000L)
            assertTrue(waitMs(30) <= 900_000L * 12 / 10)
        }
    }

    @Test fun errorEnvelopeIsParsed() {
        val e = errorOf(409, """{"success":false,"code":"ALREADY_IN","message":"Already in.","errors":{"x":["bad"]}}""", null)
        assertEquals("ALREADY_IN", e.code)
        assertEquals("Already in.", e.message)
        assertEquals(listOf("bad"), e.fields["x"])
        assertFalse(e.retryable)
    }

    @Test fun serverErrorsAndThrottlingRetry() {
        assertTrue(errorOf(503, "<html>", null).retryable)
        assertTrue(errorOf(429, """{"code":"THROTTLED"}""", 30).retryable)
        assertEquals(30L, errorOf(429, "{}", 30).retryAfterSec)
        assertFalse(errorOf(422, """{"code":"BAD_TIME"}""", null).retryable)
        assertTrue(ApiResult.Err(0, null, "x", network = true).retryable)
        assertTrue(errorOf(401, "{}", null).unauthorized)
    }

    @Test fun htmlFirewallPageGetsAPlainMessage() {
        assertTrue(errorOf(403, "<html>blocked</html>", null).message.contains("protection"))
    }

    @Test fun serverAddressIsNormalised() {
        assertEquals("https://office.example/server/api/", ServerConfig.normalize("office.example"))
        assertEquals("https://office.example/server/api/", ServerConfig.normalize(" https://office.example/server/api/ "))
        assertEquals("https://office.example/x/server/api/", ServerConfig.normalize("office.example/x"))
    }
}
