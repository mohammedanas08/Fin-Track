# FinTrack APK

What's in this version: see [RELEASE_NOTES.md](RELEASE_NOTES.md).

`FinTrack.apk` is the installable Android app built from this commit (debug-signed, Android 7.0+).

**Install:** download `FinTrack.apk` on your phone and open it. Android asks once to allow installing apps from that source (your browser or file manager). All data stays on the phone; save a backup from **More → Settings & backup** before reinstalling or switching phones.

**Rebuild:** `cd frontend && npm run sync`, then `cd android && ./gradlew assembleDebug`, and copy `android/app/build/outputs/apk/debug/app-debug.apk` here as `FinTrack.apk`.
