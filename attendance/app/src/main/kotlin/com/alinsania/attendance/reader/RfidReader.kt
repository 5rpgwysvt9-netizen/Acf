package com.alinsania.attendance.reader

import kotlinx.coroutines.flow.Flow

/**
 * A source of card numbers. Every reader type (keyboard-style USB, smart-card
 * USB, the demo reader) gives the app the same thing: canonical card numbers
 * (see CardUid), one per tap.
 */
interface RfidReader {
    val cards: Flow<String>
}
