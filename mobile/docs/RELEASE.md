# Release guide (Phase 7)

What the **client** must provide (nothing secret goes in the repo; put keys in EAS secrets):
1. **Expo account** (owner of the project) and `eas init` once, which writes the project id.
2. **Apple Developer** membership (bundle id `com.alinsania.app`), App Store Connect app record, and an APNs key (for push).
3. **Google Play Console** app record (package `com.alinsania.app`) and a service-account key for `eas submit`.
4. **Firebase** project for Android push (FCM); download `google-services.json` and add it as an EAS file secret (never commit it).
5. The **server address** for each build: set `EXPO_PUBLIC_API_BASE` in `eas.json` env or as an EAS variable (e.g. `https://<domain>/server/api/`).

Builds (from `mobile/`):
```
npm ci && npm test && npx tsc --noEmit && npx eslint .
eas build --profile preview --platform all        # internal testing (APK + iOS ad hoc)
eas build --profile production --platform all     # store builds
eas submit --profile production --platform ios    # TestFlight
eas submit --profile production --platform android # Play internal track
```
Over-the-air JS fixes: run `eas update` once `eas init` has added the updates URL (not set in the repo on purpose).

## Push notifications (needs a small server addition, Phase 8)
The app already asks for permission, reads the phone's own push token and sends it to the server; a tapped push opens its link. The server needs:
- `POST   devices/push-token` body `{ token, platform: 'ios' | 'android' }` (store per user and device; replace an old token of the same device)
- `DELETE devices/push-token` body `{ token }` (called at sign-out)
- a sender that, whenever a `Notice` is created (`App\Support\Notify`), pushes `{ title, body, data: { url } }` to that user's tokens through FCM (Android) and APNs (iPhone). `url` is the notice's own link (`room.html?c=5`, …); the app maps it to a screen and ignores unknown ones.
- Keep push text short and free of names, numbers or documents of the people we care for (as `Notify` already does).
Until this exists the app works as before (the bell updates while the app is open); the two calls are simply refused.

## Before every release
- `docs/DEVICE-CHECKLIST.md` passed on one iPhone and one mid-range Android, in English and Arabic.
- `maestro test e2e/` green on an Android emulator and an iOS simulator.
- Store texts in `docs/STORE-LISTING.md` reviewed by the client (the Arabic was written by the developer and needs a native check).
