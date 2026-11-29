# Release runbook

How the Release Pulse pipeline works, how to set it up once, how to ship, how to roll back,
and why it is built this way.

## 1. How a release flows

```
git tag vX.Y.Z  ->  prepare  ->  test (gate)  ->  [manual approval]  ->  android  ->  Play internal testing
                                                                     \->  ios      ->  TestFlight
                                                                                    publish -> GitHub release
```

* **prepare** checks the tag format, checks it matches `pubspec.yaml`, checks the commit is on
  `main`, and computes the build number.
* **test** is the release gate: analyze, Flutter tests (quarantined tests excluded), backend tests,
  script tests. Nothing is signed if it fails.
* **android** and **ios** wait for approval of the `store-release` environment, then sign, build
  and upload. They run in parallel.
* **publish** creates the GitHub release (not for rollbacks) and writes a summary.

## 2. One-time setup

### 2.1 Generate the native projects

```bash
APP_ORG=com.yourcompany ./scripts/bootstrap.sh
```

The app id is `<APP_ORG>.release_pulse`. Commit `android/`, `ios/` and `pubspec.lock`.

For TestFlight to skip the export compliance question, add this to `ios/Runner/Info.plist`
if the app only uses standard HTTPS: key `ITSAppUsesNonExemptEncryption`, value `false`.

### 2.2 GitHub environment and protection

1. Repository, Settings, Environments, create **`store-release`**.
2. Add **required reviewers** (this is the manual approval, rule R9).
3. Restrict deployment to protected tags or the `main` branch if your plan supports it.
4. Add the secrets below to this environment, not to the whole repository.

### 2.3 Secrets (environment `store-release`)

| Secret | What it is |
|--------|-----------|
| `ANDROID_KEYSTORE_BASE64` | Upload keystore, base64 encoded |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias (for example `upload`) |
| `ANDROID_KEY_PASSWORD` | Key password |
| `PLAY_SERVICE_ACCOUNT_JSON` | Google Cloud service account JSON with Play Console release access |
| `MATCH_GIT_URL` | HTTPS URL of the private repo that stores iOS certificates (fastlane match) |
| `MATCH_PASSWORD` | Encryption password for that repo |
| `MATCH_GIT_BASIC_AUTHORIZATION` | base64 of `username:personal-access-token` for that repo |
| `ASC_KEY_ID` | App Store Connect API key id |
| `ASC_ISSUER_ID` | App Store Connect issuer id |
| `ASC_KEY_P8` | The `.p8` key file, base64 encoded |

### 2.4 Variables (repository or environment, not secret)

| Variable | Example | Purpose |
|----------|---------|---------|
| `APP_IDENTIFIER` | `com.yourcompany.release_pulse` | Bundle id and package name |
| `TEAM_ID` | `ABCDE12345` | Apple developer team id |
| `API_BASE_URL` | `https://api.yourcompany.com` | Backend the app checks (leave empty to disable) |
| `BUILD_NUMBER_OFFSET` | `100` | Added to the run number. Raise it above your highest existing build number before the first run |
| `FLUTTER_VERSION` | `3.35.x` | Optional Flutter pin. Empty means latest stable |

### 2.5 Android signing key

```bash
keytool -genkey -v -keystore upload-keystore.jks -storetype JKS \
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
base64 -w0 upload-keystore.jks     # macOS: base64 -i upload-keystore.jks
```

Keep the `.jks` file in a password manager or vault, never in the repo. Use Play App Signing so
Google holds the real app signing key and this is only the upload key (replaceable if lost).

The Play API cannot create the app. Upload the **first** build by hand in the Play Console and
complete the store listing basics, then the pipeline can take over.

### 2.6 iOS signing (fastlane match)

1. Create an empty **private** git repo for certificates and set `MATCH_GIT_URL`.
2. Create an App Store Connect API key (Users and Access, Integrations) and set the `ASC_*` secrets.
3. Run once, locally:

   ```bash
   export APP_IDENTIFIER=com.yourcompany.release_pulse TEAM_ID=ABCDE12345
   export MATCH_GIT_URL=... MATCH_PASSWORD=... ASC_KEY_ID=... ASC_ISSUER_ID=...
   export ASC_KEY_P8="$(base64 -i AuthKey_XXXX.p8)"
   bundle exec fastlane ios bootstrap_signing
   ```

CI only reads from the match repo (`readonly: true`). It can never create or revoke certificates.

### 2.7 Android signing, manual fallback

If `scripts/patch_android_signing.js` reports an unrecognised template, edit
`android/app/build.gradle(.kts)` yourself: read `rootProject.file("key.properties")`, define a
`release` signing config from it, and use that config in `buildTypes.release` when the file exists
(debug key otherwise). CI fails the release if the bundle is still debug-signed.

## 3. Shipping a release

```bash
git checkout main && git pull
node scripts/version.js bump patch      # or minor / major
git commit -am "Release 1.0.1"
git tag v1.0.1
git push origin main v1.0.1
```

Then open Actions, approve the `store-release` environment when asked, and watch the run.
Testers get the build in Play internal testing and TestFlight once processing finishes.

## 4. Rollback

Pick the fastest tool that fixes the problem.

1. **Stop it spreading (minutes, no store review).** Add the bad build number to
   `blockedBuilds` in `backend/config/release-config.json` and deploy the backend. Apps that can
   reach the backend show "This build was withdrawn". Raise `minBuild` to force older builds to update.
2. **Replace it (about 30 minutes).** Actions, Release, Run workflow, enter the last good tag
   (for example `v1.0.0`). The pipeline rebuilds that exact code with a **new, higher build number**
   and publishes it. Stores always prefer the highest build number, so testers get the good build.
3. **Fix forward.** Fix the bug, bump the version, tag, and release normally.

Never try to re-upload an old build number. The stores reject it.

## 5. Flaky tests

A test that sometimes fails and sometimes passes without code changes is flaky.

1. Do not re-run the pipeline until it goes green. Open an issue with the failing log.
2. Quarantine it by adding `@Tags(['quarantine'])` and `library;` at the top of the test file.
   The release gate skips these tests. CI still runs them in an informational step.
3. Fix it within two weeks or delete it and say why in the pull request.

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `prepare` fails with "does not match pubspec.yaml" | Tag and `version:` disagree | Bump with `scripts/version.js`, commit, then tag the new commit |
| `prepare` fails with "not on main" | Tag was created on a branch | Merge to `main`, tag the merge commit |
| Play rejects upload: version code already used | Build number reused | Raise `BUILD_NUMBER_OFFSET` above the highest used number |
| "The bundle is signed with the debug key" | `key.properties` missing or patch not applied | Check the signing step ran and `patch_android_signing.js` was applied and committed |
| Keystore was tampered with or password incorrect | Wrong secret value | Re-encode the keystore and update all four `ANDROID_*` secrets |
| match fails to decrypt | Wrong `MATCH_PASSWORD` | Fix the secret, or re-run `bootstrap_signing` locally |
| No provisioning profile found | Certs not created for this app id | Run `bootstrap_signing` for the current `APP_IDENTIFIER` |
| Certificate expired | Distribution certificates last one year | Locally run `fastlane match nuke distribution` (this revokes the old certificate), then `bundle exec fastlane ios bootstrap_signing` |
| iOS build number rejected | Same as Android | Raise `BUILD_NUMBER_OFFSET` |
| Jobs wait forever | Waiting for environment approval | Approve in the run page |
| One store accepted the build and the other job failed | Normal partial failure | Use "Re-run failed jobs" so only the failed platform runs again with the same build number |

Re-running **failed jobs** reuses the same build number, which is correct. Starting a **new run**
gets a new number.

## 7. Decisions and why

| Decision | Choice | Reason |
|----------|--------|--------|
| What triggers a release | Version tag only, on a commit on `main` | Merging to `main` should not publish to testers. A tag is a deliberate act and is easy to audit |
| Build number | `GITHUB_RUN_NUMBER + BUILD_NUMBER_OFFSET` | Always increases, needs no commit back to the repo, and works for rollbacks. The offset covers builds that existed before the pipeline |
| Version name | From the tag, validated against `pubspec.yaml` | One source of truth, and a mismatch is caught before any build |
| Android signing material | Base64 keystore in an approval-protected environment, written to a temp file, deleted at the end | Simple, and the secret is only reachable after a human approves. Play App Signing limits the damage if it leaks |
| iOS signing material | fastlane match, read-only on CI | Certificates live encrypted in one place, and CI cannot revoke or create them |
| Flaky tests | Quarantine tag, excluded from the gate, run informationally | The release is not held hostage by one flaky test, but the test stays visible with a deadline |
| Bad release response | Backend block list first, re-publish a good tag second | The block list works in minutes with no store review. Re-publishing replaces the bad build for new installs |
| Pipeline time limit | 45 minutes, enforced with per-job timeouts | A hung signing or upload step cannot burn runner minutes silently |
| Debug-key safety check | Fail the release if the bundle owner is "Android Debug" | A misconfigured signing patch must not ship an unsigned release |

## 8. Known limits

* The first Play upload and the first TestFlight setup are manual, by store design.
* `macos-latest` runner images change Xcode versions over time. Pin an Xcode version with
  `maxim-lobanov/setup-xcode` if a runner update breaks the iOS build.
* Commit `pubspec.lock` and `Gemfile.lock` after the first successful run so builds are repeatable.
* Add `dart format --set-exit-if-changed .` to CI after running `dart format .` once.
