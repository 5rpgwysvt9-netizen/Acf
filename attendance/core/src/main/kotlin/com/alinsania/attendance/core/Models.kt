package com.alinsania.attendance.core

/** What one scan means. */
enum class Direction { IN, OUT }

/** How strictly the face is checked after the card is read. */
enum class FaceMode { OFF, OPTIONAL, REQUIRED }

/** What a device is set up for. BOTH alternates IN and OUT per child. */
enum class DeviceRole { IN, OUT, BOTH }

/** The last recorded scan of a child today (null = none yet). */
data class LastScan(val direction: Direction, val atMs: Long)

/** The engine's answer for one card tap. */
sealed interface Decision {
    /** Record this scan. [withoutSignIn] is true for a sign-out with no sign-in earlier today. */
    data class Record(val direction: Direction, val withoutSignIn: Boolean = false) : Decision

    /** Do not record; show [reason] to the person at the gate. */
    data class Ignore(val reason: IgnoreReason) : Decision
}

enum class IgnoreReason {
    /** The same child tapped again within the cooldown. */
    TOO_SOON,

    /** An IN device and the child is already signed in. */
    ALREADY_IN,

    /** An OUT device and the child is already signed out. */
    ALREADY_OUT,
}
