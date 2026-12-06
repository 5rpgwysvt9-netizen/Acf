# Attendance (Kotlin, Android)

Offline-first attendance device for school gates: a 13.56 MHz USB card reader
identifies the student, then (Phase 2) a face check on the device confirms the
person. Scans are saved locally and sent to the Muedu server when the internet is
available; parents are notified by SMS and Messenger from the server.

Pure Kotlin, native Android (Jetpack Compose, Room + SQLCipher, Android Keystore).
The look follows the Muedu web app (emerald, dark rounded header, white cards).

## Layout

- `core/`: plain Kotlin, no Android. Scan rules, card-number formats, keyboard-reader parsing. Tested anywhere.
- `app/`: the Android app.

## Build and test

- Android SDK machine / CI: `./gradlew test assembleDebug` (APK in `app/build/outputs/apk/debug/`).
- No Android SDK: `./gradlew -PcoreOnly :core:test`.
- GitHub Actions builds every push touching `attendance/` and uploads the debug APK.

## Decisions

- Face data is stored only on the attendance devices (encrypted with a Keystore key). It is never sent to the server.
- Several devices will share faces over the school's local Wi-Fi (Phase 4), not through the server.
- Each device is set to sign-in only, sign-out only, or both, in Settings.
- SMS (SMS Gate phone) and Messenger (the school's Facebook page) are sent by the Muedu server. No SMS or Messenger secrets are ever in the app.
- No real personal data, photos, keys or `.env` files in this repo. Demo students are fictional.

## Phases

1. App core (this): screens, demo reader, keyboard-style USB reader, scan rules, encrypted local database. **Done.**
2. Face verification (camera, on-device match, liveness).
3. Sync to Muedu (queue, retries, no duplicates), device pairing.
4. Face sharing between devices over local Wi-Fi.
5. Parent notices (server side) and admin page.
6. Pilot at one gate.

## Finding out how your reader works

Open Settings, tap a card on the reader, and read "Last typed by the reader".
- Letters and digits like `04A1B2C3`: choose Hex.
- Digits only like `0012345678`: choose Decimal, then compare with the number printed on the card; switch "reverse order" if they differ.
- Nothing appears: the reader is probably not keyboard-style (smart-card/CCID). Tell the developers the reader model.

## Face model (Phase 2)

Face matching needs a MobileFaceNet-style TFLite model (112x112 RGB input, 128 or 192 float output).
It is not bundled. Put it at `app/src/main/assets/mobilefacenet.tflite` and rebuild.
Until it is installed, Settings shows "Face model not installed" and face mode must stay Off or Optional.
