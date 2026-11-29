# Release Pulse

A small Flutter app with an **automated release pipeline**: GitHub Actions and Fastlane test,
version, sign and ship it to TestFlight and Google Play internal testing.

The app shows its own version and build number, checks a tiny backend to see whether this
build is still allowed to run, and includes a release checklist screen. The app is simple on
purpose. The pipeline is the point.

## What is in here

| Path | What it is |
|------|-----------|
| `lib/`, `test/` | Flutter app and its unit and widget tests |
| `backend/` | Zero-dependency Node.js service that serves `/health` and `/api/min-version` |
| `scripts/version.js` | Reads and bumps the version, checks that a tag matches `pubspec.yaml` |
| `scripts/patch_android_signing.js` | Makes release builds use `android/key.properties` |
| `scripts/bootstrap.sh` | One-time setup that generates `android/` and `ios/` |
| `fastlane/Fastfile` | Lanes for Play internal testing and TestFlight |
| `.github/workflows/ci.yml` | Runs on every pull request and push to `main` |
| `.github/workflows/release.yml` | Runs on a version tag or manually (rollback) |
| `docs/requirements.md` | The rules the pipeline follows |
| `RUNBOOK.md` | Setup, releasing, rollback, troubleshooting, decisions |

## Quick start

1. Generate the native projects (needs Flutter and Node installed):

   ```bash
   APP_ORG=com.yourcompany ./scripts/bootstrap.sh
   ```

   Commit `android/`, `ios/`, `pubspec.lock` and (after `bundle install`) `Gemfile.lock`.
2. Add the secrets and variables listed in `RUNBOOK.md`.
3. Run the checks locally:

   ```bash
   flutter test
   node --test backend/test/server.test.js scripts/version.test.js scripts/patch_android_signing.test.js
   ```
4. Release:

   ```bash
   node scripts/version.js bump patch
   git commit -am "Release 1.0.1"
   git tag v1.0.1 && git push origin main v1.0.1
   ```

Run the backend locally with `node backend/server.js`. On the Android emulator the app
reaches it at `http://10.0.2.2:3000`:

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

## Honest status

The Node tests, the YAML and the workflow syntax were checked automatically (actionlint).
The Dart code and the store uploads were **not** run when this repo was written, because there
was no Flutter SDK or Apple/Google account available. Run the first release on a test app
before trusting it with a real one.
