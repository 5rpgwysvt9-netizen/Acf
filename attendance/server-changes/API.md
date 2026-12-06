# How the Attendance app talks to Muedu

The app uses the gate API your Muedu server already has. **No server deployment is needed to start.**
Everything is HTTPS with a bearer token. No API keys, Messenger tokens or SMS passwords are in the APK.

| What | Call | Notes |
|---|---|---|
| Sign in once | `POST /api/login` `{email, password, device_name}` | Password is used once and not stored. The returned token is sealed with the Android Keystore. Accounts with two-factor are refused. |
| Student list + cards | `POST /api/admin_gate_students` | Gives `student_id`, `name`, `code`, `section_name`, `rfid_uid`. Cards are assigned on the Muedu web (Gate Students). |
| Record a scan | `POST /api/admin_gate_attendance_scan` | `code, direction (in/out), date, time, rfid_uid, rfid_verified, face_confirmed, face_score, device_event_id` |
| Failed face check | `POST /api/admin_gate_rejected_scan` | Reason and score only. No photo is ever sent. |

`device_event_id` is the scan's UUID, so a resend after a lost reply answers "Already recorded" and never counts twice.
The device keeps its queue offline and sends oldest first (WorkManager, every 15 minutes and right after a scan).

## Parent messages (already done by Muedu)

When Muedu stores a scan it runs `notifyParentOfGateScan`:
1. In-app notification, plus a Messenger message from your Page if the parent messaged the Page in the last 24 hours (Meta's rule).
2. An SMS through your SMS Gate phone (Settings, SMS gateway, "Android gateway").

Edit the wording in Muedu (Admin, Parent SMS). Both sign-in and sign-out send.

## Recommended server settings (no code)

* `QUEUE_CONNECTION=database`, run `php artisan queue:table && php artisan queue:failed-table && php artisan migrate`,
  and a cron every minute: `php artisan queue:work --stop-when-empty --max-time=55`. With `sync` a slow SMS delays the scan reply.
* Use a dedicated gate account (an admin or the role the gate API allows) per school, not a person's own login.

## Optional patch

`SendSmsNotification-retry.patch` lets an SMS retry 3 times with a pause when the gateway phone is briefly offline.
