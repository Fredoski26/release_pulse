# Manual release checklist (the old way)

This is what the team did by hand before the pipeline existed. It is kept so you can see
exactly which steps the pipeline now replaces.

1. Pull `main` and check that nobody is mid-merge.
2. Run `flutter test` on your laptop and hope it matches CI.
3. Edit `version:` in `pubspec.yaml` by hand. Guess the next build number.
4. Open Xcode, check the signing team and profile, archive, and upload from the Organizer.
5. Open Android Studio, build a signed bundle with the keystore saved on your machine.
6. Upload the bundle in the Play Console and wait for processing.
7. Message the testers.
8. Tag the commit if you remember.

Things that went wrong: wrong build number, certificate expired on one laptop only,
keystore password in a chat message, a release built from a branch that was not merged.
