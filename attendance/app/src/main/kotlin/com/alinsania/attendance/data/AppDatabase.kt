package com.alinsania.attendance.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import net.zetetic.database.sqlcipher.SupportOpenHelperFactory

@Database(
    entities = [StudentEntity::class, CardEntity::class, ScanEntity::class, FaceTemplateEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun dao(): AttendanceDao

    companion object {
        /** Opens the encrypted database. The passphrase comes from [KeystoreVault]. */
        fun open(context: Context, passphrase: ByteArray): AppDatabase {
            System.loadLibrary("sqlcipher")
            return Room.databaseBuilder(context.applicationContext, AppDatabase::class.java, "attendance.db")
                .openHelperFactory(SupportOpenHelperFactory(passphrase))
                // Before the pilot there is no data worth migrating; real migrations start with the first release.
                .fallbackToDestructiveMigration()
                .build()
        }
    }
}
