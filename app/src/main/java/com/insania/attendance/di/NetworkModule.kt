package com.insania.attendance.di

import android.content.Context
import androidx.room.Room
import com.google.gson.GsonBuilder
import com.insania.attendance.data.db.AppDatabase
import com.insania.attendance.data.remote.Api
import com.insania.attendance.data.remote.AuthInterceptor
import com.insania.attendance.data.remote.BaseUrlInterceptor
import com.insania.attendance.data.remote.PLACEHOLDER_BASE
import com.insania.attendance.data.remote.ServerConfig
import com.insania.attendance.data.session.Session
import com.insania.attendance.face.FaceRecognizer
import com.insania.attendance.face.MobileFaceNetRecognizer
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {
    @Provides @Singleton
    fun okHttp(config: ServerConfig, session: Session): OkHttpClient = OkHttpClient.Builder()
        .addInterceptor(BaseUrlInterceptor(config))
        .addInterceptor(AuthInterceptor(session))
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .build()

    @Provides @Singleton
    fun api(client: OkHttpClient): Api = Retrofit.Builder()
        .baseUrl(PLACEHOLDER_BASE)
        .client(client)
        .addConverterFactory(GsonConverterFactory.create(GsonBuilder().create()))
        .build()
        .create(Api::class.java)

    @Provides @Singleton
    fun database(@ApplicationContext context: Context): AppDatabase =
        Room.databaseBuilder(context, AppDatabase::class.java, "insania_attendance.db").build()

    @Provides @Singleton
    fun faceRecognizer(impl: MobileFaceNetRecognizer): FaceRecognizer = impl

    @Provides fun employeeDao(db: AppDatabase) = db.employees()
    @Provides fun faceDao(db: AppDatabase) = db.faces()
    @Provides fun outboxDao(db: AppDatabase) = db.outbox()
}
