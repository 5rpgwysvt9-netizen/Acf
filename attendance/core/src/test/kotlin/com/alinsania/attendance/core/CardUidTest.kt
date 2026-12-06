package com.alinsania.attendance.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class CardUidTest {
    @Test fun hexIsUppercased() = assertEquals("04A1B2C3", CardUid.normalize("04a1b2c3", CardUid.Format.HEX))
    @Test fun separatorsAreRemoved() = assertEquals("04A1B2C3", CardUid.normalize("04:a1:b2:c3", CardUid.Format.HEX))
    @Test fun reversedBytes() = assertEquals("C3B2A104", CardUid.normalize("04A1B2C3", CardUid.Format.HEX, reversed = true))
    @Test fun decimalToHexKeepsLeadingZeros() =
        assertEquals("0000FFFF", CardUid.normalize("65535", CardUid.Format.DECIMAL, byteLength = 4))
    @Test fun decimalReversed() =
        assertEquals("FFFF0000", CardUid.normalize("65535", CardUid.Format.DECIMAL, reversed = true, byteLength = 4))
    @Test fun tooLongForByteLengthIsRejected() =
        assertNull(CardUid.normalize("4294967296", CardUid.Format.DECIMAL, byteLength = 4))
    @Test fun garbageIsRejected() {
        assertNull(CardUid.normalize("12G4", CardUid.Format.HEX))
        assertNull(CardUid.normalize("", CardUid.Format.HEX))
        assertNull(CardUid.normalize("12x", CardUid.Format.DECIMAL))
    }
}
