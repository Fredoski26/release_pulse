# Release pipeline requirements

These are the rules the pipeline must follow. The workflows in `.github/workflows/`
and the lanes in `fastlane/Fastfile` are checked against this list.

| # | Rule |
|---|------|
| R1 | A release is only built from a tag like `vX.Y.Z` on a commit that is on `main`. |
| R2 | The tag must match the version name in `pubspec.yaml`. A mismatch stops the release. |
| R3 | Every test in the release gate must pass before any build is signed or uploaded. |
| R4 | Build numbers only increase. They are never reused, including for rollbacks. |
| R5 | No secret may appear in the repository, in build logs, or in uploaded artifacts. |
| R6 | A release build must never be signed with the debug key. The pipeline checks this. |
| R7 | Android builds go to the Play **internal testing** track. iOS builds go to **TestFlight**. |
| R8 | The whole pipeline (gate, both platform jobs) finishes within **45 minutes**. |
| R9 | Releases need a manual approval (GitHub environment `store-release`) before signing starts. |
| R10 | A bad release can be stopped quickly (backend block list) and replaced (re-publish a good tag). |
| R11 | Flaky tests are quarantined with a tag and tracked. They never block a release, and they are never silently deleted. |
| R12 | Every decision above is written down in `RUNBOOK.md`. |

## Time budget (R8)

| Job | Time limit |
|-----|-----------|
| prepare | 5 min |
| test (gate) | 15 min |
| android | 30 min |
| ios | 45 min |

`android` and `ios` run in parallel after the gate, so the expected total is about
the gate time plus the slower platform job. Typical runs are well under the limit.
