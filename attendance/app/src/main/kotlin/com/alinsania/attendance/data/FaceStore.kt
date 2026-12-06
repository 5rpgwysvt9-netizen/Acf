package com.alinsania.attendance.data

import com.alinsania.attendance.core.FaceVector
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

/** Face templates, stored encrypted with a Keystore key. Templates are numbers, not photos. */
class FaceStore(private val dao: AttendanceDao, private val vault: KeystoreVault, private val clock: () -> Long = System::currentTimeMillis) {
    val enrolledIds: Flow<Set<Long>> = dao.enrolledStudentIds().map { it.toSet() }

    suspend fun load(studentId: Long): List<FaceVector> =
        dao.templatesFor(studentId).mapNotNull { runCatching { FaceVector.fromBytes(vault.unseal(it.sealed)) }.getOrNull() }

    /** A new enrolment replaces the old one. */
    suspend fun replace(studentId: Long, vectors: List<FaceVector>) {
        dao.deleteTemplates(studentId)
        vectors.forEach { dao.insertTemplate(FaceTemplateEntity(studentId = studentId, sealed = vault.seal(FaceVector.toBytes(it)), createdAtMs = clock())) }
    }

    suspend fun remove(studentId: Long) = dao.deleteTemplates(studentId)
}
