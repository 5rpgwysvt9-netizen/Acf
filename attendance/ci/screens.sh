#!/usr/bin/env bash
# Runs inside the CI emulator: opens the debug app in known states and saves screenshots.
set -u
PKG=com.alinsania.attendance
OUT=${1:-screens}
mkdir -p "$OUT"
shot() { sleep "${2:-3}"; adb exec-out screencap -p > "$OUT/$1.png"; }
launch() { adb shell am force-stop $PKG; adb shell am start -n $PKG/.MainActivity "$@" >/dev/null; }
adb shell pm grant $PKG android.permission.CAMERA || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0

launch >/dev/null; sleep 6;                                                     shot 01-scan-ready 10
launch --ez demo true --es taps D0000001;                    shot 02-signed-in 10
launch --es taps D0000001,D0000002;                          shot 03-signed-in-second 9
launch --es taps ZZZZ9999;                                   shot 04-unknown-card 10
launch --es facemode REQUIRED --es taps D0000004;            shot 05-face-not-confirmed 10
launch --es facemode OFF --ei tab 1;                         shot 06-history 11
launch --ei tab 2 --es pin 1234;                             shot 07-settings 11
adb shell input swipe 540 1800 540 600 300;                  shot 08-settings-more 9
adb shell input swipe 540 1800 540 600 300;                  shot 09-settings-reader-server 9
adb shell input swipe 540 1800 540 600 300;                  shot 10-settings-demo 9
ls -la "$OUT"
