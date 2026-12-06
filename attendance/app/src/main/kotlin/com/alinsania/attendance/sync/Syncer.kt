package com.alinsania.attendance.sync

import com.alinsania.attendance.data.AttendanceRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

sealed interface SyncOutcome {
    data object NotPaired : SyncOutcome
    data class Done(val sent: Int) : SyncOutcome
    data object Retry : SyncOutcome
    data class Failed(val message: String) : SyncOutcome
}

/** One sync pass: upload waiting scans (oldest first, in batches), then pull the roster. */
class Syncer(
    private val store: SyncStore,
    private val repo: AttendanceRepository,
    private val client: SyncClient = SyncClient(),
) {
    private val lock = Mutex()

    suspend fun syncNow(): SyncOutcome = lock.withLock {
        val config = store.config.value ?: return SyncOutcome.NotPaired
        withContext(Dispatchers.IO) {
            try {
                var sent = 0
                while (true) {
                    val batch = repo.unsynced(100)
                    if (batch.isEmpty()) break
                    val stored = client.upload(config, batch)
                    // Only mark what the server confirmed, so nothing is lost if the answer is partial.
                    repo.markSynced(stored)
                    sent += stored.size
                    if (stored.isEmpty()) break
                }
                repo.applyRoster(client.roster(config))
                store.setStatus("ok:$sent")
                SyncOutcome.Done(sent)
            } catch (e: SyncException) {
                store.setStatus("error:${e.message}")
                if (e.retryable) SyncOutcome.Retry else SyncOutcome.Failed(e.message ?: "")
            }
        }
    }
}
