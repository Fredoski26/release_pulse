#!/usr/bin/env bash
# One-time setup: generate the android/ and ios/ folders, patch Android release
# signing, and fetch packages. Run once, then commit everything it creates.
#
#   APP_ORG=com.yourcompany ./scripts/bootstrap.sh
#
# The app id becomes "$APP_ORG.release_pulse". Use the same value for the
# APP_IDENTIFIER repository variable.
set -euo pipefail
cd "$(dirname "$0")/.."

ORG="${APP_ORG:-com.example}"

command -v flutter >/dev/null 2>&1 || { echo "flutter not found on PATH" >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "node not found on PATH" >&2; exit 1; }

if [ -d android ] && [ -d ios ]; then
  echo "android/ and ios/ already exist, skipping flutter create."
else
  flutter create --org "$ORG" --project-name release_pulse --platforms=android,ios .
fi

node scripts/patch_android_signing.js

# flutter create must not have added its sample test, which needs a MyApp class.
if grep -rq "MyApp" lib test; then
  echo "Found a reference to MyApp. Delete the sample test that flutter create added." >&2
  exit 1
fi

flutter pub get

echo
echo "Done. App id: ${ORG}.release_pulse"
echo "Next: commit android/, ios/ and pubspec.lock, then follow RUNBOOK.md (one-time setup)."
