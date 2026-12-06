package com.alinsania.attendance.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class KeyboardLineAssemblerTest {
    private fun type(a: KeyboardLineAssembler, text: String, startMs: Long, stepMs: Long = 5): String? {
        var out: String? = null
        text.forEachIndexed { i, c -> a.feed(c, startMs + i * stepMs)?.let { out = it } }
        return out
    }

    @Test fun readerLineIsReturnedAtEnter() = assertEquals("0012345678", type(KeyboardLineAssembler(), "0012345678\n", 1000))
    @Test fun staleCharactersAreDropped() {
        val a = KeyboardLineAssembler(maxGapMs = 500)
        a.feed('9', 1000)
        assertEquals("123", type(a, "123\n", 5000))
    }
    @Test fun emptyEnterGivesNothing() = assertNull(KeyboardLineAssembler().feed('\n', 10))
    @Test fun twoCardsInARow() {
        val a = KeyboardLineAssembler()
        assertEquals("111", type(a, "111\n", 1000))
        assertEquals("222", type(a, "222\n", 3000))
    }
}
