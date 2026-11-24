#!/usr/bin/env bash
# One-step Android test build on EAS. Run from the repo in a Codespace:  bash mobile/scripts/build-android.sh
# Asks for your Expo login and a few yes/no questions. Needs no secrets in the repo.
set -e
cd "$(dirname "$0")/.."
API="${API_BASE:-https://alinsania.com/server/api/}"

echo "== 1/5 Installing"
npm ci
npm install -g eas-cli

echo "== 2/5 Expo login"
eas whoami >/dev/null 2>&1 || eas login

echo "== 3/5 Linking the project (answer yes if asked to create it)"
grep -q '"projectId"' app.json 2>/dev/null || eas project:info >/dev/null 2>&1 || eas init

echo "== 4/5 Settings in EAS"
eas env:create --name EXPO_PUBLIC_API_BASE --value "$API" --environment preview --environment production --visibility plaintext --force --non-interactive || echo "(server address already set)"
if [ -f google-services.json ]; then
  eas secret:create --scope project --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --force || true
  rm -f google-services.json
  echo "Firebase file stored in EAS and removed from this folder."
else
  echo "No google-services.json here: building without Android push (add it later and build again)."
fi

echo "== 5/5 Building the Android app (10-20 minutes). Answer yes to the keystore question."
eas build --profile preview --platform android
