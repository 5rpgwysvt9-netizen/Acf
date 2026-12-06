package com.alinsania.attendance.core

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class AdminPinTest {
    @Test fun correctPinMatchesAfterStorage() {
        val stored = AdminPin.create("4821")!!.encode()
        val pin = assertNotNull(AdminPin.decode(stored))
        assertTrue(pin.matches("4821"))
        assertFalse(pin.matches("4822"))
    }
    @Test fun badPinsAreRefused() {
        assertNull(AdminPin.create("12"))
        assertNull(AdminPin.create("12ab"))
    }
    @Test fun twoPinsHaveDifferentSalts() =
        assertFalse(AdminPin.create("4821")!!.encode() == AdminPin.create("4821")!!.encode())
    @Test fun garbageStoredValueIsNull() {
        assertNull(AdminPin.decode("zz"))
        assertNull(AdminPin.decode(null))
    }
}
