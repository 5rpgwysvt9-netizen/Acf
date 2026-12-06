package com.alinsania.attendance

import android.content.Context
import com.alinsania.attendance.data.AppDatabase
import com.alinsania.attendance.data.AttendanceRepository
import com.alinsania.attendance.data.FaceStore
import com.alinsania.attendance.face.FaceEmbedder
import com.alinsania.attendance.face.TfliteFaceEmbedder
import com.alinsania.attendance.data.KeystoreVault
import com.alinsania.attendance.data.SettingsStore
import com.alinsania.attendance.reader.HidKeyboardReader
import com.alinsania.attendance.reader.MockRfidReader
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.merge

/** Creates the app's parts once and hands them to the screens. */
class AppContainer(context: Context) {
    val settings = SettingsStore(context)
    private val vault = KeystoreVault(context)
    private val db: AppDatabase by lazy { AppDatabase.open(context, vault.databasePassphrase()) }

    val repository: AttendanceRepository by lazy { AttendanceRepository(db.dao()) }
    val faceStore: FaceStore by lazy { FaceStore(db.dao(), vault) }
    val embedder: FaceEmbedder by lazy { TfliteFaceEmbedder(context) }
    val hidReader = HidKeyboardReader { settings.state.value }
    val demoReader = MockRfidReader()

    /** Every card tap, from the real reader or the demo one. */
    val cards: Flow<String> = merge(hidReader.cards, demoReader.cards)
}
