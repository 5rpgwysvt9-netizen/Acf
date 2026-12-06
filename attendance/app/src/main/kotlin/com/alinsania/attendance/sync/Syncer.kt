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

/** One sync pass: send waiting scans oldest first, then refresh the roster. */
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
                var skipped = 0
                while (true) {
                    val batch = repo.unsynced(50)
                    if (batch.isEmpty()) break
                    val done = ArrayList<String>()
                    for (scan in batch) {
                        val student = repo.studentOf(scan.studentId)
                        val code = student?.code.orEmpty()
                        if (code.isBlank() || code.startsWith("DEMO-")) {
                            // Demo or unknown student: the server could never accept it, so do not block the queue.
                            done += scan.uuid; skipped++
                            continue
                        }
                        try {
                            client.send(config, scan, code, repo.cardOf(scan.studentId))
                            done += scan.uuid; sent++
                        } catch (e: SyncException) {
                            // 404/422: the server refuses this one scan for good. Anything else stops the pass.
                            if (e.code == 404 || e.code == 422) { done += scan.uuid; skipped++ } else throw e
                        }
                    }
                    repo.markSynced(done)
                    if (done.size < batch.size) break
                }
                repo.applyRoster(client.roster(config))
                store.setStatus("ok:$sent" + if (skipped > 0) " ($skipped not accepted)" else "")
                SyncOutcome.Done(sent)
            } catch (e: SyncException) {
                if (e.code == 401) store.clear()
                store.setStatus("error:" + if (e.code == 401) "Signed out by the server. Sign in again." else e.message)
                if (e.retryable) SyncOutcome.Retry else SyncOutcome.Failed(e.message ?: "")
            }
        }
    }
}
