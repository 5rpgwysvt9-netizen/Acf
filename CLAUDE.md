# CLAUDE.md - Insania Attendance (Android, Kotlin)

Native Android app for **Insania office attendance**: a **door tablet (kiosk)** that records Coming In / Going Out from a card tap + on-device face check, and a **staff phone** mode for clock in/out with a face photo, the month view and "Add time" requests.

- Contract (read first): `docs/INSANIA-ATTENDANCE-KOTLIN-APP.md` - every endpoint, field, error code and retry rule. Where the app and the contract differ, the contract wins.
- Package `com.insania.attendance`, label "Insania Attendance", minSdk 26, Compose + Material3, Hilt, Room, Retrofit/OkHttp (Gson), WorkManager, CameraX, ML Kit + TFLite MobileFaceNet.
- History: this repo used to hold the Muedu school **gate** attendance app (RFID + face, admin sign-in, offline). That app was removed from the tree on purpose - it moves to its own repository. It is still in git history before the "Replace Muedu gate app with Insania office attendance" commit.

## Server
Default `https://alinsania.com/server/api/` (`BuildConfig.DEFAULT_SERVER`). The sign-in screen has only login + password (no server field); the address is changeable only in door-tablet settings (`ServerConfig`; a `BaseUrlInterceptor` rewrites every call to the chosen address). Never tested against the real server yet - the field names come from the contract, not from live answers.

Guesses to verify first: `POST me/password` body (`current_password`, `password`, `password_confirmation`), the list key of `GET attendance/requests` (`requests` / `data` / `items`), and the exact shape of `GET attendance/records` (month object may be nested under `month` or at the top).

## Layout
```
data/remote   Api.kt (Retrofit, raw JsonObject answers), ApiCall.kt (ApiResult, error mapping, waitMs), Dto.kt,
              ServerConfig, Interceptors (base url, bearer token, 401 -> sign out)
data/session  Session (token + user in EncryptedSharedPreferences)
data/db       Room: employees, clocked (today, from any source), faces (encrypted embeddings), outbox (queue)
data/repo     AuthRepo, KioskRepo (roster, day rules, outbox, faces, cards), KioskSync (roster/heartbeat/upload loops),
              PhoneRepo, KioskPrefs
work          UploadWorker (queue upload while the app is closed)
face, rfid    Recognizer (MobileFaceNet), card readers (USB keyboard-emulation + raw USB HID) - from the old gate app
ui/kiosk      KioskScreen (idle / face / result), KioskViewModel, PinGate, KioskSettings (employees: card, face)
ui/phone      PhoneScreen: Today, Month, Add time, Profile; clock camera
ui/auth, nav  Sign-in, change password, AppRoot (permission-based routing)
ui/components Design kit (Kit.kt, MueduKit.kt, Brand.kt) + LiveFaceCaptureView / FaceScanOverlay
```

## Rules that matter (from the contract)
- **Server clock is the clock.** The phone clock-in never sends a time and needs the network. Door scans carry `scanned_at` (tablet time, office zone from the roster `timezone`) and a `device_event_id` UUID, which is also the `Idempotency-Key`.
- **Outbox** (`outbox` table): scans, refused attempts, card and face flags. Oldest first, one at a time. Retry only network errors and 408/425/429/500/502/503/504/520/522/524; wait = `Retry-After` or 30 s doubling to 15 min +-20 %; 8 tries then `failed`. 409 on a scan = `refused` (history, not attendance). 401 stops the run and keeps the queue.
- **One Coming In and one Going Out a day.** The tablet derives the direction from `clocked` (server, any source) + its own waiting scans.
- **Faces stay on the tablet** (encrypted embedding, never a photo). HR is told only via `PUT .../face {enrolled}`. A person who leaves the roster loses their face data at the next roster sync.
- **Heartbeat** every minute while on screen with the real `uploads_waiting`; polling skips ticks while told to wait.
- Door mode pins the screen (`startLockTask`) and keeps it on; settings and leaving door mode sit behind a PIN (`AdminPinManager`, PBKDF2).
- English + Arabic strings (`values/`, `values-ar/`, generated from one list - keep both in step), RTL supported.

## Build / CI
No Android SDK in the agent sandbox: compile through GitHub Actions (`.github/workflows/build.yml`, runs on every push; artifacts `apk-release-*`, `apk-debug-*`). APKs are signed with the repo's key only when the secrets `GATE_KEYSTORE_BASE64` + `GATE_KEYSTORE_PASSWORD` exist; otherwise the artifact is named `...NOT-FOR-GATE-PHONES` (debug key). Unit tests: `./gradlew test`.

## Not done / not verified
Nothing here has run on a device or against the real server. Face threshold (0.75) is untested on real tablets. Liveness is only an eye-open heuristic. No HR screens (board, leaves, payroll) - they stay on the website (contract section 9).
