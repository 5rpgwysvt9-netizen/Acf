# Insania Attendance: Kotlin app guide and API (office door tablet and staff phone)

**For:** the Kotlin (Android) developer.
**Status:** matches the server as of build `20261212064010` (UPDATE-158). Field names, error codes and limits below come from the server code and a test server, not from memory.
**Replaces for the door tablet:** `dist/KIOSK-API-CONTRACT.md` (this guide contains everything in it, plus the phone clock-in, the retry rules and the Kotlin structure). The kiosk contract is still valid; where they differ, this guide wins.

---

## 1. What the app does

There are two apps, or two modes of one app. They use the same server and the same sign-in.

| Mode | Who uses it | Main job |
|---|---|---|
| **Office door tablet (kiosk)** | A tablet fixed at the office door, signed in with a staff account that holds `attendance.kiosk` | A person taps a card; the tablet checks their face on the device; the server records Coming In or Going Out |
| **Staff phone** | Every employee, signed in with their own account (permission `attendance.clock`) | Clock in and out with a face photo, see today and the month, ask HR to add time |

HR's management screens (board, employees, leaves, holidays, payroll) stay on the website. Section 9 lists those endpoints in case the app needs them later.

### How attendance is decided (both modes)
- **One day record per person.** A door scan, a phone clock-in and an HR correction all write the same record. A Coming In from the phone blocks a Coming In at the door, and the other way round.
- **One Coming In and one Going Out per day.** A Going Out needs a Coming In first.
- **The server works out late, early, overtime and worked minutes.** The app never calculates them.
- **The server's clock is the clock.** Times are in the office time zone (`Asia/Manila` by default, `timezone` is in the answers). A phone clock-in uses the server's time, never the phone's.
- **Faces:** a door tablet matches faces **on the tablet**. The face itself never leaves it. A phone clock-in sends a photo that HR can review.

---

## 2. Connection basics

- **Base URL:** `https://<site>/server/api/`
- **Format:** JSON for everything except photo uploads (multipart). Always send `Accept: application/json`.
- **Time:** ISO 8601 with offset, for example `2026-12-13T20:59:53+08:00`. Short times are `HH:mm`. Dates are `YYYY-MM-DD`.
- **Success:** `{ "success": true, "data": { ... } }`. Lists may also carry `meta`.
- **Error:** `{ "success": false, "code": "SOME_CODE", "message": "Readable sentence.", "errors": { "field": ["..."] } }`. Use `code` in the app logic; show `message` to people.

### Sign-in

`POST login`

```json
{ "login": "hr@insania.test", "password": "…", "device_name": "door-tablet-1", "remember": true }
```

`login` is an email or a username. Answer `200`:

```json
{ "success": true, "data": {
    "token": "…", "remember": true, "expires_at": "…", "device": { … },
    "user": { "id": 9, "name": "HR Staff", "email": "hr@insania.test", "username": "hrus", "role": "staff", "department": "hr",
              "active": true, "must_change_password": false, "foundation_id": 1,
              "permissions": ["chat.use", "attendance.clock", "attendance.manage", "attendance.salary", "attendance.kiosk", "work.view"],
              "preferences": { … } } } }
```

- Send `Authorization: Bearer <token>` on every call after that.
- **Store the token in encrypted storage** (`EncryptedSharedPreferences` or the Android Keystore), never in plain preferences or logs.
- `must_change_password: true` means the person must set a new password first. Until then the server answers every call except `GET me`, `POST me/password` and `POST logout` with **`403 PASSWORD_CHANGE_REQUIRED`**. Show a change-password screen (`POST me/password`) and do not retry the blocked call.
- `POST logout` ends the token on the server. Call it on sign-out, and clear the stored token.
- `GET me` returns the signed-in user again (permissions can change).
- A `401` anywhere means the token ended: go to sign-in, do not retry.
- Sign-in attempts are limited; after repeated wrong passwords the account is locked for a while (`429` or a lock message). Do not retry automatically.

### Permissions the app looks at

| Permission | Meaning |
|---|---|
| `attendance.kiosk` | May run a door tablet (roster, scan, heartbeat) |
| `attendance.clock` | May clock in and out and see their own records |
| `attendance.manage` | HR: employees, records, leaves, holidays, requests, door settings |
| `attendance.salary` | May see payroll |

Hide screens the person has no permission for, but never rely on that: the server refuses the call anyway (`403`).

---

## 3. Limits and what to do when the server says no

| Status or code | Meaning | What the app does |
|---|---|---|
| `401` | Not signed in or the token ended | Go to sign-in. No retry |
| `403` | No permission, or the address is blocked | Show the message. No retry. If it is an HTML page that mentions a firewall, show "The website's protection blocked this request. Tell the System Admin." |
| `404` | Not found | Show it. No retry |
| `409` | A rule refused it (already in, already out, and so on) | Show the message. No retry |
| `422` | Not valid | Show the message and the field errors. No retry |
| `429` `THROTTLED` | Too many requests | Wait the number of seconds in the **`Retry-After`** header, then try once more |
| `500`, `502`, `503`, `504`, `520`, `522`, `524` | The server is busy or failing | Retry with waiting (section 4). `503` with `PUSH_NOT_READY` is a phone-notification setting: ignore it |
| Network failure or timeout | No connection | Keep the item in the queue and retry later (section 4) |

**Per-endpoint limits (per person):** `attendance/clock` 30 per minute, `attendance/me/face` 10 per minute, `attendance/requests` (POST) 20 per minute, `kiosk/scan` and `kiosk/rejected` 240 per minute, `kiosk/heartbeat` 60 per minute. A normal app never gets near them.

---

## 4. Retry, queue and offline rules (required)

A flood of repeated calls from a phone app overloaded the server before (see `dist/MOBILE-APP-FIX-PUSH-TOKEN-AND-RETRIES.md`). The same rules apply to this app.

1. **Retry only** network failures and `408`, `425`, `429`, `500`, `502`, `503`, `504`, `520`, `522`, `524`.
2. **Never retry** other 4xx.
3. **Wait before each retry:** the `Retry-After` seconds if present; otherwise 30 s, doubling each time, up to 15 minutes, with ±20% random spread.
4. **Cap:** 5 attempts for an interactive call; for a queued item, 8 tries, then mark it **failed** and show it to a person.
5. **One request at a time** for the same item. Stop sending the rest of the queue when the server is failing, and resume when the wait is over.
6. **Polling** (roster every few minutes, heartbeat every minute): skip the next ticks while waiting; do not catch up afterwards.
7. **Stop on 401.**

### Idempotency (no double records)
- Every write request (POST, PUT, PATCH, DELETE) may carry the header **`Idempotency-Key`** (8 to 100 letters, digits, `-` or `_`; a UUID is fine). If the connection drops after the server did the work, send the **same request with the same key** and the server returns the stored answer (header `Idempotent-Replayed: true`) instead of doing it twice.
- Make a new key for each new action, reuse it only for retries of that action.
- `409 REQUEST_IN_PROGRESS`: the same change is still being processed; wait a moment and send it again.
- `422 IDEMPOTENCY_KEY_REUSED`: the key was used for a different request; make a new key.
- Server errors and `429` are not remembered, so retrying them is safe.
- **Door scans also carry their own `device_event_id`**, which does the same job for scans (section 6).

### What can work offline
| Works offline (queued and sent later) | Needs the connection |
|---|---|
| Door tablet: confirmed scans and refused attempts (with their original time) | Phone clock-in and clock-out (the **server's time** is used, so it cannot be queued) |
| Door tablet: card and face flag updates | Face registration from the phone |
| Viewing the last downloaded roster | Sign-in, password change, roster download |
| "Add time" requests (they carry their own date and times; send with an `Idempotency-Key`) | Heartbeat (skip it while offline; send the next one on time) |

---

## 5. Door tablet (kiosk) API

The card says who it is; the tablet's face check confirms it; only then is attendance recorded.

### 5.1 Sign-in
Normal `POST login` with an account that holds `attendance.kiosk` (President Admin and HR have it). Keep the token on the tablet.

### 5.2 Roster (download at sign-in and every few minutes)

`GET attendance/kiosk/roster`

```json
{ "data": {
  "employees": [ { "id": 4, "employee_no": "S-004", "name_en": "Aisha Hadji Ali", "name_ar": "…", "department": "Office", "position": "Social Worker",
                    "card": "04A1B2C14", "face": true, "shift_start": "08:00", "shift_end": "17:00",
                    "grace_minutes": 0, "work_days": [1,2,3,4,5], "reference_photo": null } ],
  "server_time": "2026-12-13T20:59:53+08:00", "timezone": "Asia/Manila",
  "settings": { "cutoff_time": "08:30", "notify_hr": true, "closed_today": false },
  "today": { "date": "2026-12-13", "holiday": null, "holiday_ar": null,
             "clocked": [ { "employee_id": 7, "clock_in": "07:52", "clock_out": null } ] } } }
```

- `card`: the person's one active card number (capitals and digits). Look the card up on the tablet; a card not in the roster is an unknown card.
- `face`: only a flag. Faces are enrolled and matched on the tablet.
- `work_days`: ISO weekdays (1 = Monday to 7 = Sunday).
- `today.clocked`: everyone who already has a Coming In or Going Out today **from any source** (this tablet, another tablet, a phone clock-in, an HR correction). Merge it with the tablet's own scans so the tablet never offers a second Coming In.
- `today.holiday`: today's holiday, also "Office closed" when HR closed the day. Nobody is late on a holiday.
- `reference_photo`: changes when HR saves a new reference photo (null = none).
- Keep the roster on the tablet (Room database). If a download fails, keep using the last good one.

### 5.3 A confirmed scan (card read AND face matched)

`POST attendance/kiosk/scan`

| Field | Notes |
|---|---|
| `employee_id` | From the roster |
| `direction` | `in` or `out` |
| `device_uid` | The tablet's own id (stable; for example a generated UUID saved once) |
| `device_event_id` | A new unique id per scan (UUID). A retry with the same id never records twice |
| `scanned_at` | When it really happened (ISO 8601). Optional online; **always send it for queued scans** |
| `rfid_uid` | The card number read (checked against the registered card) |
| `face_confirmed` | Must be `true` |
| `face_score` | 0 to 1, optional |

Answers:
- `201` recorded: `{ "direction", "time_in", "time_out", "late_minutes", "duplicate": false, "scanned_at" }`. `late_minutes` is for Coming In only (from the person's own shift and grace time).
- `200` with `"duplicate": true`: this event id was already stored. Treat as success.
- `409` refused (kept for the history, not attendance): `SAME_AS_LAST` (same direction as the last recorded scan today), `LIMIT_REACHED` (one Coming In and one Going Out a day), `NOT_IN` (Going Out with no Coming In; HR can add the time).
- `422`: `FACE_NOT_CONFIRMED` (send failed checks to `rejected`), `CARD_MISMATCH` (card is not this person's), `BAD_TIME` (in the future or older than 7 days: check the tablet clock).
- `404` `NO_SUCH_EMPLOYEE`.

The tablet can check the same rules before the face step: one In and one Out a day, an Out needs an In.

### 5.4 A refused attempt (face did not match, no face enrolled, unknown card)

`POST attendance/kiosk/rejected` with `employee_id` (optional if the card is unknown), `direction`, `device_uid`, `device_event_id`, `scanned_at`, `rfid_uid`, `reason` (short text), `face_score` (optional). Answer `201`. This is never attendance; HR sees it in the history and the person is not counted absent.

### 5.5 Heartbeat (every minute while the app is on screen, and after an upload)

`POST attendance/kiosk/heartbeat`

`device_uid`, `name` (first time), `model`, `build`, `battery` (0 to 100), `charging`, `reader_ok`, `camera_ok`, `uploads_waiting`, `uploads_refused`, `device_time` (the tablet's clock, ISO 8601).

Answer: `{ "server_time", "settings" }`.

The server uses it for the tablets page (battery, reader, clock off by 5+ minutes, uploads waiting) and for the **not-arrived alert**: HR is told once, after the cut-off, only when every tablet seen today has reported since the cut-off with `uploads_waiting = 0`. **Always send the real waiting count.** If the heartbeat gets `429` or a server error, skip it and send the next one on time.

### 5.6 Face flag, reference photo, cards
- `PUT attendance/kiosk/employees/{id}/face` with `{ "enrolled": true|false }` whenever a face is saved on, or removed from, the tablet. HR sees it as "face on the tablet".
- `GET attendance/kiosk/employees/{id}/reference-photo`: the JPEG HR saved for the phone clock-in (`404 NO_REFERENCE_PHOTO` when none). The tablet can build the person's face from it instead of taking one with the camera.
- `PUT attendance/kiosk/employees/{id}/card` with `{ "uid": "04A1B2C3" }`: `422 CARD_TAKEN` if another employee has it. A new card replaces the old one (the old one stays as history).

### 5.7 The tablet's flow (summary)
1. Start: sign in (or use the stored token), download the roster, start the heartbeat timer.
2. A card is read: find the person in the roster; unknown card → send `rejected` and show "Card not registered".
3. Check the day rules locally (one In and one Out, an Out needs an In). If it breaks them, show the reason and stop.
4. Face check on the tablet. If it fails: send `rejected`, show "Face not recognised".
5. If it passes: save the scan in the local queue with a new `device_event_id` and `scanned_at`; show "Welcome, <name>" at once (do not wait for the network).
6. The upload worker sends queued scans in order (section 4). `201` or `200 duplicate`: remove it. `409`: remove it and show it in the tablet's history as "not recorded". Server errors: wait and retry.
7. Send the heartbeat with the real `uploads_waiting`.

---

## 6. Staff phone API

For an employee whose account is linked to an employee record (HR does the linking).

### 6.1 My day and month

`GET attendance/me`

Not linked yet: `{ "employee": null, "manage": false, "now": "…", "require_photo": true }`. Show "Your account is not linked to an employee yet. Ask HR."

Linked:

```json
{ "data": {
  "employee": { "id": 12, "employee_no": "S-012", "name_en": "…", "name_ar": "…", "position": "…", "department": "…", "status": "active",
                "has_face": true, "linked": true, "shift_start": "08:00", "shift_end": "17:00", "grace_minutes": 0, "break_minutes": 60 },
  "today": { "date": "2026-12-13", "weekday": 7, "workday": false, "status": "rest", "holiday": null, "leave": null,
             "clock_in": null, "clock_out": null, "clock_in_at": null, "clock_out_at": null,
             "late": 0, "early": 0, "overtime": 0, "worked": 0, "record_id": null,
             "in_photo": false, "out_photo": false, "in_method": null, "out_method": null, "note": null, "no_clock_out": false },
  "month": { "month": "2026-12", "days": [ /* one 'today'-shaped row per day */ ], "totals": { "present": 0, "late_days": 0, "late_minutes": 0, "early_minutes": 0,
              "overtime_minutes": 0, "absent": 0, "leave_paid": 0, "leave_unpaid": 0, "excused": 0, "worked_minutes": 0, "no_clock_out": 0 }, "working_days": 21 },
  "now": "2026-12-13T20:59:53+08:00", "timezone": "Asia/Manila", "require_photo": true, "manage": false } }
```

- Day `status` values: `present`, `late`, `absent`, `excused`, `holiday`, `rest`, `leave`, `leave_unpaid`, `upcoming`, `before` (before the hire date).
- Minutes are whole minutes (`late`, `early`, `overtime`, `worked`).
- `no_clock_out: true` on a past day means a Coming In without a Going Out; the person can ask HR to add time (6.5).
- `month.pay` (money) is only included for people who may see it; a normal employee gets no `pay`. Do not show money unless the key is present.
- `GET attendance/records?month=YYYY-MM` returns the same shape for any month (`employee` plus the month object).

### 6.2 Register my face (once)

`POST attendance/me/face` as `multipart/form-data` with one file field **`photo`** (jpg, jpeg, png or webp, at most 4096 KB; the server resizes it to 640 px).
- `201 { "has_face": true }`.
- `409 ALREADY_REGISTERED` (HR must replace it), `422 BAD_PHOTO`, `422 NOT_AN_EMPLOYEE`.

### 6.3 Clock in or out

`POST attendance/clock` as `multipart/form-data`:

| Field | Notes |
|---|---|
| `action` | `in` or `out` |
| `photo` | The face photo (required while `require_photo` is true; jpg, jpeg, png or webp, at most 4096 KB) |

Answer `201`: `{ "today": { … }, "now": "…" }`. Show the recorded time from `today.clock_in` or `today.clock_out`.

Refused:
- `422 NOT_AN_EMPLOYEE`, `422 FACE_NOT_REGISTERED` (register first), `422 NOT_AT_OFFICE` (the office may require its Wi-Fi: show "Clock in and out from the office Wi-Fi."), `422 BAD_PHOTO`.
- `409 ALREADY_IN`, `409 ALREADY_OUT`, `409 NOT_IN` (clock in first).

Notes:
- **Needs the connection.** Do not queue it: the time is the server's time. If there is no network, show "No connection. Try again when you are online."
- Send an `Idempotency-Key` header so a retry after a dropped connection never records twice.
- Take the photo with the front camera in the app (CameraX). Do not allow picking from the gallery. Compress to about 640 px on the long side before upload to save data.
- Keep the camera permission request clear: explain that the photo is used for attendance and shown to HR.

### 6.4 Photos of a day

`GET attendance/records/{record_id}/photo/{which}` where `which` is `in` or `out`. Returns the image to the owner and to HR (`403` for anyone else). Use `record_id` and `in_photo` / `out_photo` from the day row. Load it with the bearer token and do not cache it on shared storage.

### 6.5 Ask HR to add time ("Add time")

`POST attendance/requests`

```json
{ "date": "2026-12-12", "clock_in": "08:05", "clock_out": "17:10", "note": "Forgot to clock in" }
```

- `clock_out` and `note` are optional (`note` up to 200 characters). Times are `HH:mm`.
- `201` returns the request row: `{ "id", "employee_id", "employee", "date", "clock_in", "clock_out", "note", "status": "pending", "created_at", "decided_at" }`.
- Errors: `422 FUTURE_DATE`, `422 BEFORE_HIRING`, `422 INVALID_TIMES` (end must be after start), `422 NOT_AN_EMPLOYEE`. Limit: 20 per minute.
- A new request for the same date replaces an older pending one.
- `GET attendance/requests?month=YYYY-MM` lists my requests (`status`: `pending`, `approved`, `rejected`).

---

## 7. Kotlin structure (suggested)

**Stack:** Kotlin, Jetpack Compose, Retrofit + OkHttp, kotlinx.serialization (or Moshi), Room, WorkManager, CameraX, ML Kit or another on-device face library (for the door tablet), EncryptedSharedPreferences.

```
app/
  data/
    api/        ApiService.kt (Retrofit), AuthInterceptor.kt, RetryInterceptor.kt, ApiError.kt
    db/         RosterDao, ScanQueueDao, RejectedQueueDao, AppDatabase
    repo/       AuthRepo, RosterRepo, ScanRepo, ClockRepo, RequestsRepo
  domain/       DayRules.kt (one In / one Out), FaceMatcher interface
  work/         UploadScansWorker, HeartbeatWorker, RosterSyncWorker
  ui/           kiosk/ (Idle, Welcome, Refused, Settings), phone/ (Today, Month, Clock, Camera, Requests)
```

### 7.1 Interceptors
- **AuthInterceptor:** adds `Authorization`, `Accept`, and for writes an `Idempotency-Key` (taken from the queued item, or a new UUID for an interactive action).
- **RetryInterceptor (or a repository-level helper):** applies section 4. Read `Retry-After` with `response.header("Retry-After")?.toLongOrNull()`.
- **Error mapper:** parse `{ success:false, code, message, errors }` into a sealed class (`ApiError(code, message, errors, status)`). Use `code` in the logic.

```kotlin
fun waitMs(attempt: Int, retryAfterSec: Long = 0): Long {
    if (retryAfterSec > 0) return minOf(retryAfterSec, 3600) * 1000
    val base = minOf(30_000L * (1L shl maxOf(0, attempt - 1)), 900_000L)   // 30 s, 1 m, 2 m ... max 15 m
    return (base * (0.8 + Math.random() * 0.4)).toLong()                      // ±20%
}

val RETRY_STATUS = setOf(408, 425, 429, 500, 502, 503, 504, 520, 522, 524)
```

### 7.2 Scan queue (door tablet)

```kotlin
@Entity data class QueuedScan(
    @PrimaryKey val deviceEventId: String,   // UUID, also the Idempotency-Key
    val employeeId: Long, val direction: String, val scannedAt: String,
    val rfidUid: String, val faceScore: Double?, val tries: Int = 0, val nextAt: Long = 0, val status: String = "waiting")
```

`UploadScansWorker` (unique periodic work plus a one-time run after a scan):
1. Take the oldest `waiting` item whose `nextAt <= now`.
2. `POST attendance/kiosk/scan`. On `201` or `200 duplicate`: delete it. On `409`: move it to history as "not recorded". On `422 BAD_TIME`: mark failed and show it on the tablet (the tablet clock is wrong).
3. On `429` or a server error: `tries += 1`, `nextAt = now + waitMs(tries, retryAfter)`, stop for this run; after 8 tries mark failed.
4. Send the heartbeat with the count of `waiting` items.

### 7.3 Time on the tablet
- Use the tablet's clock only for `scanned_at` on queued scans, and keep it right: set **automatic date and time** on the tablet. Compare with `server_time` at every roster download and show a warning when the difference is more than 2 minutes.
- Never accept a time from the user for a scan.

### 7.4 Security
- Token in encrypted storage; clear on sign-out and on `401`.
- The tablet runs in **kiosk mode** (lock task / pinned screen), with the settings screen behind a PIN.
- Do not log tokens, card numbers or photos. Use `https` only. Turn off `android:allowBackup` for the token store.
- Face data and the reference photo stay on the tablet, in app-private storage; delete them when the person leaves the roster.
- Handle HR ending someone's employment: they disappear from the roster, so remove their face data on the next roster sync.

---

## 8. Screens

**Door tablet:** idle (clock and "Tap your card"), welcome (name, photo, "Coming In 07:52", late minutes if any), refused (reason in plain words, English and Arabic), unknown card, offline banner and "N waiting to send", settings (server address, sign-out, tablet name, PIN-protected), status (battery, reader, camera, last sync).

**Staff phone:** today (big Clock In / Clock Out button, status, times), camera (front camera, guide frame, retake, send), month (calendar with a coloured dot per status and totals), day detail (times, late/early/overtime, photos if any), add time (date, in, out, note) and my requests, register face (first time), profile and sign-out.

Both: English and Arabic (right to left), large buttons, high contrast, and no dark mode.

---

## 9. HR endpoints (for reference; these stay on the website for now)

All need `attendance.manage` unless noted.

| Endpoint | Use |
|---|---|
| `GET attendance/board` | The office today |
| `GET attendance/employees`, `POST attendance/employees`, `PATCH attendance/employees/{id}` | Employees |
| `POST attendance/employees/{id}/face`, `GET attendance/employees/{id}/face` | Enrol or view a face |
| `PUT attendance/records` | Correct a day (`employee_id`, `date`, `status` = present/absent/excused/clear, `clock_in`, `clock_out`, `note` required) |
| `GET/POST attendance/leaves`, `DELETE attendance/leaves/{id}` | Leaves |
| `GET/POST attendance/holidays`, `DELETE attendance/holidays/{id}` | Holidays |
| `POST attendance/requests/{id}/approve` or `/reject` | Decide an "Add time" request |
| `GET attendance/payroll` | Payroll (`attendance.salary`) |
| `GET attendance/door/overview`, `/employees`, `/devices`, `/settings`, `/report`, `/report/export`; `PUT attendance/door/settings`; `POST attendance/door/closed`; `DELETE attendance/door/closed/{date}` | HR's door-tablet management |

---

## 10. Testing checklist

**Door tablet**
- [ ] Sign in with an `attendance.kiosk` account; roster downloads and is stored.
- [ ] A known card plus a matching face records Coming In; the welcome shows at once, even with the network off.
- [ ] The same card again records Going Out; a third scan is refused with the "already recorded" message.
- [ ] A Going Out with no Coming In is refused.
- [ ] A phone clock-in earlier in the day appears in `today.clocked` and stops a second Coming In at the door.
- [ ] Unknown card and failed face both send `rejected` and show a clear message.
- [ ] Offline: 10 scans queue; the network returns; all upload once each, in order; no duplicates (retry the same `device_event_id` and see `200 duplicate`).
- [ ] The server answers `429` with `Retry-After: 120`: no upload for 120 s.
- [ ] The server answers `503`: waits and retries; after 8 tries the item is marked failed and shown.
- [ ] The tablet clock is 10 minutes wrong: the warning shows; `BAD_TIME` is handled.
- [ ] Heartbeat shows the true `uploads_waiting`; HR's page shows the tablet.
- [ ] HR ends an employee: after the next sync they are not in the roster.
- [ ] Token expired (`401`): sign-in screen; queued scans are kept and sent after sign-in.

**Staff phone**
- [ ] Not linked: the "ask HR" message.
- [ ] Register face once; a second try shows `ALREADY_REGISTERED` as "Ask HR to replace it".
- [ ] Clock in with a photo: today shows the time; a second clock-in shows `ALREADY_IN`.
- [ ] Clock out before clock in shows `NOT_IN`.
- [ ] No network: clear message, nothing queued.
- [ ] Dropped connection after sending: the retry with the same `Idempotency-Key` does not record twice.
- [ ] Month view totals match the website for the same person and month.
- [ ] Add time: valid request appears as pending; future date and a bad time range show the field errors.
- [ ] `429` and `5xx`: calm message, waits, no retry loop.

**Release check:** run both apps for a day against the staging server with the network inspector open; confirm there is no burst of repeated calls and the heartbeat is exactly once a minute.

---

## 11. Notes for the developer

- The sample values above come from a test server with demo data. Real `id`s, card numbers and names will differ.
- Do not assume field order. Ignore unknown fields so the server can add new ones.
- Ask the System Admin for a **kiosk account** (HR or President Admin) for each tablet, and for an **employee-linked account** for each phone user.
- For problems, send the `code`, the time, the tablet or phone name and what was on screen. The System Admin can see the tablet on the Attendance → Door page.
