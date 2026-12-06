package com.alinsania.attendance.reader

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow

/** The demo reader: a tap on screen behaves like a card on the reader. Also used by tests. */
class MockRfidReader : RfidReader {
    private val taps = MutableSharedFlow<String>(extraBufferCapacity = 16)
    override val cards: Flow<String> = taps

    fun tap(uid: String) {
        taps.tryEmit(uid)
    }
}
