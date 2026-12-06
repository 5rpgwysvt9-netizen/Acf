package com.alinsania.attendance.core

import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/** A stored PIN: salted and slow to guess. The PIN itself is never kept. */
class AdminPin private constructor(val salt: ByteArray, val hash: ByteArray) {
    fun matches(pin: String): Boolean = derive(pin, salt).contentEquals(hash)

    /** "salt:hash" in hex, for storage. */
    fun encode(): String = hex(salt) + ":" + hex(hash)

    companion object {
        private const val ITERATIONS = 120_000

        fun create(pin: String, random: SecureRandom = SecureRandom()): AdminPin? {
            if (!valid(pin)) return null
            val salt = ByteArray(16).also { random.nextBytes(it) }
            return AdminPin(salt, derive(pin, salt))
        }

        fun decode(stored: String?): AdminPin? {
            val parts = stored?.split(":") ?: return null
            if (parts.size != 2) return null
            val salt = unhex(parts[0]) ?: return null
            val hash = unhex(parts[1]) ?: return null
            return AdminPin(salt, hash)
        }

        fun valid(pin: String) = pin.length in 4..12 && pin.all { it.isDigit() }

        private fun derive(pin: String, salt: ByteArray): ByteArray =
            SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(PBEKeySpec(pin.toCharArray(), salt, ITERATIONS, 256)).encoded

        private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
        private fun unhex(s: String): ByteArray? =
            if (s.isEmpty() || s.length % 2 != 0 || !s.all { it.isDigit() || it in 'a'..'f' }) null
            else ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
    }
}
