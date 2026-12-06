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

launch;                                                      shot 01-scan-ready 4
launch --ez demo true --es taps D0000001;                    shot 02-signed-in 2
launch --es taps D0000001,D0000002;                          shot 03-signed-in-second 1
launch --es taps ZZZZ9999;                                   shot 04-unknown-card 2
launch --es facemode REQUIRED --es taps D0000004;            shot 05-face-not-confirmed 2
launch --es facemode OFF --ei tab 1;                         shot 06-history 3
launch --ei tab 2 --es pin 1234;                             shot 07-settings 3
adb shell input swipe 540 1800 540 600 300;                  shot 08-settings-more 1
adb shell input swipe 540 1800 540 600 300;                  shot 09-settings-reader-server 1
adb shell input swipe 540 1800 540 600 300;                  shot 10-settings-demo 1
ls -la "$OUT"
