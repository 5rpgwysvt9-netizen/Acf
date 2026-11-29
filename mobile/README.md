# ACF Staff app (Expo / React Native)

Phases 0 to 5 of `handoff/docs/09-build-plan.md`. Lives in `mobile/` of this repo for now; it is self-contained
(its own `package.json`, CI in `.github/workflows/mobile.yml`) so it can be moved to its own repo with `git subtree split -P mobile`.
The `handoff/` reference package (docs, PWA source, screenshots) is **not** committed here; `CLAUDE.md` refers to it.

## Run
```
cd mobile && npm ci
cp .env.example .env        # point EXPO_PUBLIC_API_BASE at a STAGING server with demo data
npx expo start              # needs a dev build (expo-sqlite/secure-store) or Expo Go for a first look
```
Checks: `npm run typecheck && npm run lint && npm test`.
Live check against a STAGING API with demo data (never production): `ACF_STAGING_API=http://127.0.0.1:8000/api/ ACF_TEST_IMG=/path/upright-3x4.jpg ACF_TEST_IMG_WIDE=/path/wide.jpg npm run test:live`

## What exists
- `src/data` offline engine: SQLite cache + outbox + meta, ordered sync with idempotency keys, 401/409/5xx/429 rules, 8-try failure, per-user wipe.
- `src/api/client.ts` headers (Bearer, X-Device-Token, X-Partner, Idempotency-Key), 9 s timeout, non-JSON (WAF) safe.
- `src/data/connectivity.ts` NetInfo + reachability probe. `src/data/session.ts` token in SecureStore, Remember me.
- Screens: Login, first-login password (Welcome), new-device sheet, Settings (language EN/AR, outbox with Try again/Discard, password, devices, sessions, sign out with unsent warning).
- Partner bar ("Working in …", chooser sheet, paused note), bell count (polled every 20 s) and chat badge (every 45 s), Settings > "Download for offline" with progress.
- Shell: top bar, sync chip, offline/expired banners, role-filtered floating tab bar + More sheet (from permissions, never roles).
- Design tokens + UI kit (`src/ui`), 44 PWA icons, English/Arabic strings copied from the handoff.

## Phase 2 (Aytam)
- Home: cards + age/city/status charts, needs attention, latest orphans (family accounts see their own card).
- Departments → partner → Orphans: full list saved on the phone, search (Arabic/English, any word order) and filters work offline; profile (all groups of the Dar Al Ber form, bank card with the verify switch, photos, documents, record dates).
- Add orphan wizard (6 steps, queued offline) with an optional photo; edit all / edit one section (needs a connection, as the PWA).
- Photos are cut to upright 3:4 on the phone (top kept), checked in a preview, kept in private storage and queued as a multipart upload that waits for the new orphan's id (`path: children/{id}/photos`, `after`).
- Applications queue, review, approve into an orphan, reject (needs a connection). Family screen.

## Phase 3 (programmes and money)
- **Money:** Payments (months, scope, mark cash received offline with an instant change), Reports (summary, CSV shared from the phone), Projects (list, add offline), Activity log.
- **Attendance:** my day with the server clock and a front-camera face photo, the office board, records with HR corrections (photos shown), people (shift, days, pay, linked account, face enrolment), payroll (CSV), leaves, holidays, sample data.
- **Partners** (pause/resume with your password, report form PDF upload), **Work tracker**.
- **Education** (online): teachers with contract state, add/renew contracts, salaries (generate, mark paid), progress ticks, institutions, curricula with units.
- Clocking in/out is **online only on purpose**: the server takes the time from its own clock, so a queued clock-in would get the wrong time. Education, Attendance, Partners, Work and the Activity log are online only, as in the PWA.

## Phase 4 (chat)
- Conversations (General, groups, one-to-one), new chat, new group (staff, and orphans/families as guests who see only that group), group settings (name, theme, cover, members, leave).
- Room: text, photos (up to 1600 px), voice notes, record cards (orphan, application, project, payment, account, report, landing page; the receiver opens them with their own access). New messages every 4 s while open, the list every 15 s, unread badge every 45 s. Soft send/receive sounds.
- **Offline:** what you send waits on the phone as "Sending…", in order, with a private copy of any photo or voice file; a refused one shows why with Try again / Discard. The saved history shows offline.
- Voice notes: mono AAC (.m4a), live level while recording, listen before sending, at most 2 minutes, 32-sign `peaks` string; played from the app's private cache folder, never the gallery.

## Phase 5 (documents and reports)
- **Orphan report (Dar Al Ber):** year, person responsible, form choices, the three texts the server writes ("Write another"; typing by hand forgets that text's code), letter counters, save, approve, and the PDF made by the server from the partner's own form. **Batch:** ZIP parts of up to 20 reports.
- **Files (President):** folders, search, save a file, ZIP of a folder (parts), and the **backup** (your own password, every part saved on the phone).
- **Orphan papers:** view a picture paper, or open a PDF in the system's "Open in" sheet; the temporary copy is deleted afterwards. **Orphan accounts:** all at once (in batches) or one, passwords shown once and shared as CSV, never saved.
- Everything downloaded on purpose is streamed to the app's private folder (never the gallery) and listed under Settings > "Saved on this phone"; it opens without a connection and is removed on sign-out or when another person signs in.

## Phase 6 (administration, all online-only)
- **Accounts (President):** staff, orphan and family folders with search and paging; add (who, role, access, sign-in), edit, reset password (generated, shown once), end all sessions, switch off. The President Admin and System Admin rows are locked. Your own password confirms every change.
- **Getting started:** the setup checklist (and the dashboard card that links to it), plus making the first Security Admin / President Admin.
- **System (System Admin):** health and security check, organisation settings, safe limits (range-checked before sending), Cloudflare (connect, rules, level, disconnect), partner keys (shown once, copy, revoke), President Admin. Admin Maintenance sees health only.
- **Security (System Admin):** traffic by range, countries, paths, busiest addresses, events, manual blocks (with the "this address is in use, block anyway" question), Cloudflare figures, alert settings. Refreshes every 30 s.
- **Updates:** version, key fingerprint, history with undo; pick the signed zip and its signature (or the one-file update) from the phone's files, check, then apply. **The signing key never goes on the phone**; only the server checks signatures.
- **Website (President):** all texts in English and Arabic, numbers, contact, projects (category, photo), team (link to a staff account), news, "Post an update", draft vs published, versions with restore. Photos are shrunk to 1600 px before upload. A saved draft stays private until you press Publish; Publish saves unsaved edits first.
- Tested: unit/screen tests, plus `live/live-admin.test.ts` against the demo API (accounts, system, security, website, and the refusals for each role).

## Review fixes (after the first test in Expo Go)
- **Voice messages:** records in a setting every phone handles (AAC 44.1 kHz mono, 64 kbps); a downloaded message gets the file ending of its real type. Messages recorded in a computer or Android **browser** are WebM: Android plays them, an **iPhone cannot**, and the app now says so instead of doing nothing. The lasting fix is on the server/web side (record or convert to M4A).
- **Keyboard on iPhone:** pop-up forms move up with the keyboard and scroll; long forms keep the active field above the keyboard; the chat box stays above the home bar.
- **Phone basics:** pull down to refresh on every main screen; swipe from the screen edge to go back (right edge in Arabic); the phone's own date and time pickers instead of typing YYYY-MM-DD / HH:MM.
- **Camera, microphone, files:** when access is switched off the app says so and offers the phone's Settings (was silent, or said "allow it in the browser"); picker errors show a message; a second tap while a picker is open is ignored.
- Chat cards for an account or the website now open those screens. If the app cannot restart itself after switching language, it asks you to reopen it.
- **New check:** `npm run test:liveui` signs in as every demo role and opens every section and screen with real server data, and (with `UI_PRESS=1`) presses every button, failing on crashes, React errors, server errors or text like "undefined"/"NaN".

## Lists and sheets (after Apple's Human Interface Guidelines)
Applied from Apple's guidance on lists/tables and sheets (the guidelines have no separate "cards" page). Written in our own words and code; nothing copied from Apple.
- **List row:** picture or icon at the start, short one-line title, up to two lines below, at least 52 pt tall, highlights while pressed. A row that opens something shows a chevron; a row for choosing shows a checkmark (and is a checkbox to a screen reader).
- **Grouped list:** rows in one rounded container with thin lines between them, optional header above and footnote below. Used for the new-group people, chats, group members, add-members, accounts and the new-chat list.
- **Sheet:** Cancel button at the start, centred title, a grabber; closes with Cancel, a tap outside, by pulling the top down, or the phone's Back; one sheet at a time.
- Not changed on purpose: colours, logo, fonts and the website-style layout; the Done button (our sheets end with their own main button).

## Chat redesign (from CHAT-REDESIGN-PROMPT.md, mobile side, with today's server)
- **Chat list:** large "Chats" title, round green "+" (New chat / New group), grey search bar, filter chips All / Unread (count) / Groups, rows with the picture, bold name, time (time today, "Yesterday", weekday, then date), the last message with a tick for yours and a camera or microphone icon, and a green unread count. Search covers chat titles, people and message text (the list does not carry member names).
- **Chat screen:** header with picture, name and the members (or role) under it; video and call shown greyed ("coming soon"); day dividers; the sender's name above each run in a group; the time inside the last bubble of a run; system notes as small centred pills and WhatsApp names for people without an account (these two show as soon as the server sends `is_system` / `external_name`); composer with "+", a rounded box with a camera, and a microphone that becomes a green send button; a read-only line when the server says `read_only`; long press on a text message offers Copy.
- **Group info:** large photo, name, "Group · N members", greyed Search / Call / Status, and three tabs: Members (Add people first, owner tagged Admin), Media (counts and a photo grid) and Settings (name, Export chat greyed, cover, theme, Leave).
- **Photo viewer:** full screen, sender and date on top, swipe sideways, pinch to zoom (iPhone), a strip of thumbnails with the current one outlined.
- **Waiting for the server (not built yet):** reactions, replies, starring, favourite chats, deleting a message, forwarding, imported WhatsApp chats and their Delete chat, clear chat, and the viewer's Share / Forward / Star / Delete buttons. Reactions are planned for every chat.

## Offline (checked end to end)
- **Settings > Download for offline** (and a quiet automatic run when the last one is over 12 hours old, shortly after opening, when the connection returns or the app comes to the front, and after a sign-in) saves what this person may see: the dashboard, notices, partners, projects, the Getting started list, **every page of the orphans list plus the first 120 profiles**, applications and their details, education lists and details, chats with their latest messages and info, payments for the last four months. It goes gently (80 ms between requests, 300 requests a minute is the server's limit) and stops at once if the server says "too many".
- Reads show the saved copy with "Offline. Showing the copy saved on this phone."; changes made offline wait in the outbox and are sent in order (orphans, cash received, projects, chat texts, photos, voice notes).
- **By design they need a connection** (the same decisions as the website): clock in/out (server clock), work tracker, audit log, accounts, website editor, system, security, updates, creating a group, exporting files, the first sign-in. These say "This needs an internet connection." instead of "nothing saved".
- **Updates and offline:** an update is downloaded to the phone and used from the phone (the app also contains the version it was built with), so the app opens offline after any update. The proof is `DOWNLOAD_ONLY=1 npx jest -c jest.liveui.config.js offline`: it downloads once as each demo role, cuts the connection and opens every screen.

## Design changes (from the web's DESIGN-CHANGES.md)
- Tokens as the web's style.css: white page, ink #111111, text #3b3b3b, muted #737373, thin lines, radii 28 / 20 / 14. Grouped lists keep a thin border on white.
- Branding (System Admin, on the web): the phone reads `GET public/branding` (no sign-in) like the web's boot.js, keeps the last copy and applies it before the first screen. The accent is used exactly as chosen; text and icons on it follow the ink rule (Automatic: white below luminance 0.179, else #121212; or Black / White), regular weight. The foundation name, logo, currency, date format and the languages that are on follow it too (one language on: no language switch). A changed brand redraws the app at once.
- File choosers are the dashed box (icon tile, "Choose a file", what is allowed, the chosen file under it): Updates and the partner's report form.
- Buttons never wrap (a long label shrinks a little). Every sheet scrolls as one block (no inner scroll areas).
- Load errors and "no connection" show the centred status screen: a ring of dots and one line, no title and no button; it tries again by itself every 8 s and when the connection returns.
- Home: the bento hero card (title, big figure, Add New pill, three grey tiles) and small cards. Updates and the Work activity show as a timeline.
- The add-orphan form and the orphan report: the foundation's logo and name on top, big questions and answer boxes.
- Sheets keep Apple's layout (Cancel at the start, title in the middle), as chosen earlier, instead of a close button top-right.
- Waiting for the server (UPDATE-131 not live yet): one-time codes wording, undo with your own password. Not built yet: the teacher monthly report page (with the locked organisation field), the face-scan screen (with its new hint: the phone uses its own camera for now), attendance day layout, applications three-dots menu, files tree, website editor vertical tabs, breadcrumbs.

## Not done yet (by phase)
Biometric unlock, tablet rail, sounds.
Phase 2/3 gaps: viewing an uploaded document (images/PDF viewer comes with the Files work in Phase 5), orphan sign-in accounts and the report card (Phase 5), the application-link card (needs the website address), Education tile on the partner page (Phase 3), 
Phase 3 gaps: sharing a payment/project/report as a chat card (Phase 4), the application link card and the partners' apply links (need the website address), the Dubai Charity logo (SVG, shown as initials), no PDF button on Reports (the PWA only says it is coming).
Phase 5 gaps: PDFs open in the system's viewer (no viewer inside the app), the web-only import/sheet-merge tools are left out on purpose, OCR is skipped (decision 7).

Phase 6 gaps: the Website editor has no "Preview" / "Open public page" (needs the website address), no warning when you leave with unsaved edits, applying an update was tested only as far as the server's refusals, since the demo has no signed patch.

## Phase 7 (release)
- **Notification list:** the bell opens it; Today / Earlier, mark one or all as read; a row opens the screen it is about (chat room, application, teacher contract, security, family …). Links the app does not know do nothing.
- **Push (phone side):** asks permission once, sends the phone's push token to the server, opens the link of a tapped push, removes the token at sign-out. **The server part does not exist yet** (token routes and a sender, see `docs/RELEASE.md`): until then pushes cannot arrive and the app keeps working as before.
- **Accessibility:** darker secondary text (contrast 4.9:1 on the page colour, was 3.0:1), labelled pictures and buttons, and a test that fails if a new button, text box or picture has no accessible name. Text follows the phone's size setting.
- **Release material:** `eas.json` profiles (development, preview APK, production bundle), Maestro flows in `e2e/`, `docs/DEVICE-CHECKLIST.md`, `docs/STORE-LISTING.md` (EN/AR drafts, privacy and data-safety drafts, review notes), `docs/RELEASE.md` (what the client must provide).
- **Not done (needs accounts or devices):** EAS builds, TestFlight, Play internal testing, store screenshots, the manual device pass, a performance pass on a real mid-range Android, running the Maestro flows.
