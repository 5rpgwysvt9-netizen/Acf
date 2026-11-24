# Manual device checklist

Use the demo server and fictional data only. Tick each line on **iPhone** and **mid-range Android**, once in **English** and once in **Arabic (right-to-left)**.

## Start and sign in
- [ ] First launch shows the sign-in screen; a wrong password is refused; the right one opens the dashboard.
- [ ] A new device asks to be trusted; the choice is remembered.
- [ ] Language button switches English/Arabic; Arabic is right-to-left everywhere (back arrows, lists, sheets, chat bubbles).
- [ ] Sign out, sign in as a different person: nothing of the first person is visible (lists, saved files, chat).

## Offline (airplane mode)
- [ ] Open orphans, payments, projects: saved copy shows with the "saved copy" note.
- [ ] Add an orphan with a photo offline; the sync chip shows it waiting; turn the network on: it is sent once (no duplicate).
- [ ] Send a chat text and a photo offline; they send when back online, in order.
- [ ] Online-only things say so and do not queue: clock in/out, admin pages, website editor, password changes.
- [ ] Sign in again after the session expires: queued changes are kept and sent.

## Features by role (President, Aytam, Finance, Education, HR, Family, Admin Maintenance, Security Admin, System Admin)
- [ ] Each role sees only its menu; System Admin is not listed to the office.
- [ ] Orphan report: write, save, approve, get the PDF made by the server (opens in the phone's viewer).
- [ ] Voice note: record, see the level, send, play; works with the phone locked after pressing play.
- [ ] Attendance: face photo clock-in; second clock-in says "already in".
- [ ] Accounts: add, edit, reset password (shown once), end sessions. Website: edit, save draft, publish, restore.
- [ ] Files: save a file, open it offline, ZIP of a folder, backup with your own password.

## Notifications
- [ ] Bell shows the count; the list groups Today / Earlier; tapping opens the right screen; "Mark all as read" works.
- [ ] (After the server push routes exist) permission is asked once; a push arrives with the app closed; tapping opens its screen.

## Accessibility
- [ ] VoiceOver / TalkBack reads every button and field with a sensible name; swipe order follows the screen.
- [ ] System text size at the largest setting: nothing is cut off or overlapping; buttons stay tappable.
- [ ] Bold text / high contrast: text stays readable. Colours are never the only sign (status also has words).
- [ ] Touch targets at least 44 x 44 points for main actions.

## Performance (mid-range Android)
- [ ] Orphans list with 500+ rows scrolls smoothly; search types without lag.
- [ ] Cold start under 4 seconds to the dashboard; no crash after 10 minutes of use.
- [ ] Battery: no background activity when the app is closed (polling runs only while open).

## Safety
- [ ] No private photo or paper appears in the phone gallery or the Photos app.
- [ ] Screenshots of private screens: acceptable to the client (decision pending); the app does not upload them.
- [ ] Saved files list (Settings) is emptied at sign-out.
