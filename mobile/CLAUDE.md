# CLAUDE.md — ACF mobile app (React Native, iOS + Android, one codebase, offline-first)

## Mission
Build the **Al Insania Charity Foundation (ACF) staff app** as a React Native app (Expo, TypeScript) for **iOS and Android from one codebase**,
with **all features and the same design** as the existing web app (PWA), working **offline first** and syncing when online.
The backend is an existing Laravel 10 API (`/server/api/`). Do not rewrite the backend; extend it only where the plan says so, and only in the backend repo (not here).

## Where the truth lives (read before coding a screen)
1. `handoff/docs/04-api.md` and `handoff/reference/backend/` — the API contract (routes, validation, permissions).
2. `handoff/reference/pwa/assets/pages/<screen>.js` and `handoff/reference/pwa/<screen>.html` — what each screen shows and does. `app.js` = shared UI + role menus; `api.js` = offline engine.
3. `handoff/docs/08-business-rules.md` — decisions made with the client. Do not change them.
4. `handoff/docs/07-design-system.md` + `handoff/screenshots/` — the look. Match it.
5. `handoff/i18n/en.json` and `ar.json` — all UI text. Reuse the keys; do not invent wording. Arabic is first-class (RTL).

## Stack and conventions
- **Expo (managed) + TypeScript (strict)**, React Navigation, `expo-sqlite` (local database), `expo-secure-store` (tokens), `@react-native-community/netinfo`,
  `expo-image-picker`/`expo-camera`/`expo-image-manipulator`, `expo-av` or `expo-audio` (voice notes), `expo-document-picker`, `expo-file-system`, `expo-sharing`,
  `expo-local-authentication` (optional unlock), `expo-notifications` (later), `expo-localization` + i18n with RTL via `I18nManager`.
- Build/release with **EAS Build** (iOS needs the client's Apple Developer account; Android needs Google Play account). Over-the-air JS updates with EAS Update.
- Folder layout is in `handoff/docs/09-build-plan.md`. Feature folders (`src/features/<area>`), shared UI kit (`src/ui`), data layer (`src/data`), API client (`src/api`).
- **Permissions drive the UI**: read `user.permissions` from `GET /me`; never hard-code roles. The server returns 403 anyway.
- Money format: `AED 1,234` (amounts can be hidden by user preference: `••••`). Dates: `en-GB` / Arabic locale. Names: show `name_ar` when language is Arabic, else `name_en`.
- Every write goes through the **outbox** (offline queue) unless the screen is marked online-only; every queued write carries an `Idempotency-Key`.
- Never lose queued changes on an auth error (401): keep the outbox, ask the user to sign in again, then send.
- Tests: unit tests (Jest) for the data layer (cache, outbox, sync, permissions), end-to-end with Maestro on both platforms, and a manual device checklist per phase.

## Safety rules (non-negotiable)
- **No real personal data** (children, guardians, staff, bank, documents, photos) in the repo, tests, fixtures, screenshots or commits. Use fictional demo data only.
- **No secrets** in the repo: no API keys, tokens, signing keys, `.env`, Apple/Google/Expo/Firebase credentials. Use EAS secrets / local env.
- Private photos and files are fetched with the token and are **never written to shared/gallery storage**. Wipe cache + outbox when a different person signs in.
- The patch **signing key never goes on a phone** (the Signer tool stays desktop/web only).
- The System Admin is invisible to the office (see rules). Do not show System Admin accounts in lists seen by President/staff.
- The report PDF is made **only by filling the partner's own PDF form on the server**. The app never builds its own report PDF and never uses outside AI for text (a phrase generator on the server is used).
- Do not call third-party analytics/ads/crash services without asking the client first.

## Working style
- Plan first when asked ("Plan first" means: write the plan, do not build). Otherwise deliver phase by phase.
- One phase = one branch/PR-sized deliverable that builds and runs on both iOS Simulator and Android emulator.
- After each phase: run tests, run the app on both platforms, review screenshots against `handoff/screenshots/`, commit with a clear message, push.
- Be honest in reports: say what was tested, what was not, and what failed.
- Keep answers short and in plain language; the client is not a developer.

## Quick facts
- API base: `https://<domain>/server/api/` (client's domain; configurable per build via `EXPO_PUBLIC_API_BASE`). Auth: Bearer token (Sanctum) from `POST login`.
- Headers the app sends: `Authorization`, `Accept: application/json`, `X-Device-Token` (trusted-device secret), `X-Partner` (partner code), `Idempotency-Key` on writes.
- Partners: `dar_al_ber` (default), `sharjah_charity`, `dubai_charity`. Orphans, applications, education are scoped to the partner in `X-Partner`.
- Languages: English (LTR) and Arabic (RTL). Currency AED. Foundation timezone: use server timestamps (UTC) and format locally.
