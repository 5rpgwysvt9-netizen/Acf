# Maestro flows

Run against a **development or preview build** pointed at the demo server (fictional data, password `DemoPass#2026`):

```
maestro test e2e/                      # all flows on the connected phone/emulator
maestro test e2e/02-language-rtl.yaml  # one flow
```

Flows use the app's `testID`s, so they work in English and Arabic. Run each on an Android emulator and an iOS simulator. The order matters little; each starts with `clearState`.
