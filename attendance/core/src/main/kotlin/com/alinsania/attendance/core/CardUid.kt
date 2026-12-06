package com.alinsania.attendance.core

/**
 * One canonical text for a card number, whatever the reader prints.
 *
 * The same card shows as different numbers on different readers: hex or
 * decimal, and the bytes in forward or reverse order. Everything stored or
 * sent uses the canonical form: upper-case hex, no separators, forward order.
 */
object CardUid {

    /** How the reader prints the number. */
    enum class Format { HEX, DECIMAL }

    /**
     * @param reversed true when the reader prints the bytes last-first
     * @param byteLength for DECIMAL only: bytes of the card number (4 or 7);
     *   needed to keep leading zero bytes. Null keeps the shortest form.
     * @return canonical hex, or null when [raw] is not a usable number
     */
    fun normalize(raw: String, format: Format, reversed: Boolean = false, byteLength: Int? = null): String? {
        val text = raw.trim().replace(" ", "").replace(":", "").replace("-", "")
        if (text.isEmpty() || text.length > 40) return null
        var hex = when (format) {
            Format.HEX -> {
                if (!text.all { it.isDigit() || it.lowercaseChar() in 'a'..'f' }) return null
                text.uppercase()
            }
            Format.DECIMAL -> {
                if (!text.all { it.isDigit() }) return null
                java.math.BigInteger(text).toString(16).uppercase()
            }
        }
        if (byteLength != null) hex = hex.padStart(byteLength * 2, '0')
        if (hex.length % 2 != 0) hex = "0$hex"
        if (byteLength != null && hex.length > byteLength * 2) return null
        if (reversed) hex = hex.chunked(2).reversed().joinToString("")
        return hex
    }
}
