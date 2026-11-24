# ACF Staff app (Expo / React Native)

Phases 0, 1 and 2 of `handoff/docs/09-build-plan.md`. Lives in `mobile/` of this repo for now; it is self-contained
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

## Not done yet (by phase)
Biometric unlock, tablet rail, notification list screen (the bell shows the count; tapping it does nothing yet), sounds.
Phase 2 gaps: viewing an uploaded document (images/PDF viewer comes with the Files work in Phase 5), orphan sign-in accounts and the report card (Phase 5), the application-link card (needs the website address), Education tile on the partner page (Phase 3), date fields are typed as YYYY-MM-DD (no calendar picker yet).
Other sections (Attendance, Work, Payments, Projects, Chat, …) still show a placeholder until their phase.
