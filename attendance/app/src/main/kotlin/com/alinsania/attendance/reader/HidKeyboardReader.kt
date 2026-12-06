package com.alinsania.attendance.reader

import android.view.InputDevice
import android.view.KeyEvent
import com.alinsania.attendance.core.CardUid
import com.alinsania.attendance.core.KeyboardLineAssembler
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * A USB reader that behaves like a keyboard: it "types" the card number and
 * presses Enter. The activity passes every key event here; events from the
 * reader are consumed so they never reach the screen.
 *
 * [lastRaw] keeps the last line exactly as typed. The settings screen shows it
 * so the format (hex or decimal, byte order) can be chosen for the reader in use.
 */
class HidKeyboardReader(private val settings: () -> ReaderSettings) : RfidReader {
    private val assembler = KeyboardLineAssembler()
    private val out = MutableSharedFlow<String>(extraBufferCapacity = 16)
    private val raw = MutableStateFlow<String?>(null)

    override val cards: Flow<String> = out
    val lastRaw: StateFlow<String?> = raw

    /** @return true when the event came from a reader and was used. */
    fun onKeyEvent(event: KeyEvent): Boolean {
        if (event.source and InputDevice.SOURCE_KEYBOARD != InputDevice.SOURCE_KEYBOARD) return false
        if (event.device?.isVirtual == true) return false
        val isEnter = event.keyCode == KeyEvent.KEYCODE_ENTER || event.keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER
        val ch = if (isEnter) '\n' else event.unicodeChar.takeIf { it > 0 }?.toChar() ?: return false
        if (event.action != KeyEvent.ACTION_DOWN) return true // swallow the key-up as well
        val line = assembler.feed(ch, event.eventTime) ?: return true
        raw.value = line
        val s = settings()
        CardUid.normalize(line, s.format, s.reversed, s.byteLength)?.let { out.tryEmit(it) }
        return true
    }
}
