package com.alinsania.attendance.core

/**
 * The rules for a card tap. Pure logic: no clock, no database, so it is tested
 * on any computer. The caller supplies the time and the child's last scan today.
 */
class ScanEngine(private val cooldownMs: Long = 5 * 60_000L) {

    fun decide(role: DeviceRole, last: LastScan?, nowMs: Long): Decision {
        if (last != null && nowMs - last.atMs in 0 until cooldownMs) {
            return Decision.Ignore(IgnoreReason.TOO_SOON)
        }
        return when (role) {
            DeviceRole.IN ->
                if (last?.direction == Direction.IN) Decision.Ignore(IgnoreReason.ALREADY_IN)
                else Decision.Record(Direction.IN)

            DeviceRole.OUT ->
                if (last?.direction == Direction.OUT) Decision.Ignore(IgnoreReason.ALREADY_OUT)
                else Decision.Record(Direction.OUT, withoutSignIn = last == null)

            DeviceRole.BOTH ->
                if (last?.direction == Direction.IN) Decision.Record(Direction.OUT)
                else Decision.Record(Direction.IN)
        }
    }
}
