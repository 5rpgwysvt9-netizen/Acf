# ACF Staff app (Expo / React Native)

Phases 0 and 1 of `handoff/docs/09-build-plan.md`. Lives in `mobile/` of this repo for now; it is self-contained
(its own `package.json`, CI in `.github/workflows/mobile.yml`) so it can be moved to its own repo with `git subtree split -P mobile`.
The `handoff/` reference package (docs, PWA source, screenshots) is **not** committed here; `CLAUDE.md` refers to it.

## Run
```
cd mobile && npm ci
cp .env.example .env        # point EXPO_PUBLIC_API_BASE at a STAGING server with demo data
npx expo start              # needs a dev build (expo-sqlite/secure-store) or Expo Go for a first look
```
Checks: `npm run typecheck && npm run lint && npm test`.

## What exists
- `src/data` offline engine: SQLite cache + outbox + meta, ordered sync with idempotency keys, 401/409/5xx/429 rules, 8-try failure, per-user wipe.
- `src/api/client.ts` headers (Bearer, X-Device-Token, X-Partner, Idempotency-Key), 9 s timeout, non-JSON (WAF) safe.
- `src/data/connectivity.ts` NetInfo + reachability probe. `src/data/session.ts` token in SecureStore, Remember me.
- Screens: Login, first-login password (Welcome), new-device sheet, Settings (language EN/AR, outbox with Try again/Discard, password, devices, sessions, sign out with unsent warning).
- Partner bar ("Working in …", chooser sheet, paused note), bell count (polled every 20 s) and chat badge (every 45 s), Settings > "Download for offline" with progress.
- Shell: top bar, sync chip, offline/expired banners, role-filtered floating tab bar + More sheet (from permissions, never roles).
- Design tokens + UI kit (`src/ui`), 44 PWA icons, English/Arabic strings copied from the handoff.

## Not done yet (by phase)
Biometric unlock, tablet rail, notification list screen (the bell shows the count; tapping it does nothing yet), sounds, all feature screens (Phase 2+).
