package com.alinsania.attendance.core

/**
 * Builds a card number from the characters a keyboard-style (HID) reader types.
 * The reader types the digits and then presses Enter. Characters that arrive
 * after a pause belong to something else (a person typing), so a stale buffer
 * is dropped.
 */
class KeyboardLineAssembler(private val maxGapMs: Long = 500L, private val maxLength: Int = 40) {
    private val buffer = StringBuilder()
    private var lastAtMs = 0L

    /** Feed one typed character; returns the finished line when [ch] is Enter, else null. */
    fun feed(ch: Char, nowMs: Long): String? {
        if (buffer.isNotEmpty() && nowMs - lastAtMs > maxGapMs) buffer.clear()
        lastAtMs = nowMs
        if (ch == '\n' || ch == '\r') {
            val line = buffer.toString()
            buffer.clear()
            return line.ifEmpty { null }
        }
        if (buffer.length < maxLength) buffer.append(ch)
        return null
    }
}
