package com.alinsania.attendance.reader

import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.DeviceRole

/** How this device reads cards and what it records. */
data class ReaderSettings(
    val role: DeviceRole = DeviceRole.BOTH,
    val format: CardUid.Format = CardUid.Format.HEX,
    val reversed: Boolean = false,
    /** Card number length in bytes (4 or 7); null = automatic. Only used for decimal numbers. */
    val byteLength: Int? = null,
)
