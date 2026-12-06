package com.alinsania.attendance.core

import kotlin.test.Test
import kotlin.test.assertEquals

class ScanEngineTest {
    private val engine = ScanEngine(cooldownMs = 300_000)
    private val t0 = 1_000_000L

    @Test fun inDeviceFirstTapRecordsIn() =
        assertEquals(Decision.Record(Direction.IN), engine.decide(DeviceRole.IN, null, t0))

    @Test fun inDeviceSecondTapLaterIsAlreadyIn() =
        assertEquals(
            Decision.Ignore(IgnoreReason.ALREADY_IN),
            engine.decide(DeviceRole.IN, LastScan(Direction.IN, t0), t0 + 400_000),
        )

    @Test fun tapWithinCooldownIsTooSoon() =
        assertEquals(
            Decision.Ignore(IgnoreReason.TOO_SOON),
            engine.decide(DeviceRole.BOTH, LastScan(Direction.IN, t0), t0 + 60_000),
        )

    @Test fun outDeviceWithoutSignInIsFlagged() =
        assertEquals(Decision.Record(Direction.OUT, withoutSignIn = true), engine.decide(DeviceRole.OUT, null, t0))

    @Test fun outDeviceAfterSignInRecordsOut() =
        assertEquals(
            Decision.Record(Direction.OUT),
            engine.decide(DeviceRole.OUT, LastScan(Direction.IN, t0), t0 + 4 * 3_600_000),
        )

    @Test fun outDeviceTwiceIsAlreadyOut() =
        assertEquals(
            Decision.Ignore(IgnoreReason.ALREADY_OUT),
            engine.decide(DeviceRole.OUT, LastScan(Direction.OUT, t0), t0 + 400_000),
        )

    @Test fun bothAlternates() {
        assertEquals(Decision.Record(Direction.IN), engine.decide(DeviceRole.BOTH, null, t0))
        assertEquals(Decision.Record(Direction.OUT), engine.decide(DeviceRole.BOTH, LastScan(Direction.IN, t0), t0 + 400_000))
        assertEquals(Decision.Record(Direction.IN), engine.decide(DeviceRole.BOTH, LastScan(Direction.OUT, t0), t0 + 400_000))
    }

    @Test fun clockGoingBackwardsDoesNotBlockForever() =
        assertEquals(
            Decision.Record(Direction.OUT),
            engine.decide(DeviceRole.BOTH, LastScan(Direction.IN, t0 + 10_000_000), t0),
        )
}
