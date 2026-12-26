# Luma Photos Local for Android and iOS

[Project home](../README.md) · [简体中文](README.zh-CN.md)

Version 1.1.0. On Android, Luma reads photos and videos through MediaStore. On iOS it uses PhotoKit. The two native apps share the interface in `Shared/`.

## Open your library

1. Grant access when prompted. Select specific items if your system offers limited access. You can change this selection later in system settings.
2. Open **Photos** (照片) for the timeline or **Albums** (相册) for folders and albums visible to the system. Return to Luma or tap refresh to pick up changes.
3. Swipe to change photos, pinch or double-tap to zoom, and swipe down at normal zoom to close the viewer.

The app decodes previews on demand and plays videos through the system player. It does not maintain a second library of media or thumbnails. The operating system may manage temporary caches. Android shows items indexed by MediaStore. The iOS client makes no network request for iCloud originals, so cloud-only assets may be unavailable.

**Hide** affects only Luma. You can restore items from **Hidden** (已隐藏). Favorites, tags, custom album membership, manual corrections, and optional analysis results stay in app storage. Clearing app data removes those records. Reimporting an original into the system library can give it a new identifier and break its link to existing annotations.

> **Upgrading from the earlier mobile app?** The local edition uses the separate identifier `studio.luma.photos.direct`. It does not migrate the old app’s private files. Keep the old app until you have verified the originals in the system library and exported anything stored only inside the old app.

## Dates and places

Luma checks the nearest dated directory or available album name first, followed by the system capture date, the filename, and file timestamps. System capture dates before January 1, 1960 are ignored. It skips dates after today. Automatic loading extends the timeline as you scroll. Smart Organize can keep working while you browse in the app. Leaving the app may interrupt processing.

On Android, choose **Settings → Read capture locations** (读取照片和视频中的拍摄位置). This allows access to location metadata in authorized media, not your live position. On iOS, the Photos library provides available coordinates. The offline index matches Chinese prefectures and nearby towns elsewhere. Approximate matches are marked 附近.

## Android 9 and later

The 1.1.0 APK uses a test signature. The manifest requests media read access and declares no internet or media write permission. The previous test key is unavailable. A build signed with your own key cannot update an existing installation signed with a different key.

For a local build, use JDK 21, Android SDK Platform 35, Build Tools 36, Bash, and zip. Create or select a private PKCS12 keystore with a single key and matching key and store passwords. Keep the keystore outside the repository. From the `mobile` directory, run the following in Bash.

```bash
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export BUILD_TOOLS="$ANDROID_HOME/build-tools/36.0.0"
export KEYSTORE="$HOME/luma.p12"
read -rsp 'Keystore password ' LUMA_PASS
export LUMA_PASS
bash android/build.sh
unset LUMA_PASS
```

The script verifies its output at `android/LumaPhotos-1.1.0-Android.apk`.

## iOS 16.4 and later

The arm64 IPA is unsigned. To run on an iPhone or iPad, build and sign the app on a Mac.

1. Keep `Shared` and `ios` side by side. Open `ios/LumaPhotos.xcodeproj` in Xcode.
2. In **Signing & Capabilities**, enable automatic signing, select your team, and choose a unique bundle identifier.
3. Connect and select the device, complete its trust and developer prompts, then choose **Product → Run**.

For the simulator, boot a compatible simulator and drag the extracted `LumaPhotos.app` into it. Alternatively, run `bash Install.command` from the extracted simulator package. The simulator has its own photo library.

## Verification

The Android build passed signature and archive checks. The prebuilt iOS binaries were cross-compiled using minimal interface declarations and checked for architecture and bundle contents. They have not been launched in Xcode or Simulator. Neither mobile build has been tested on physical hardware.

With Python Playwright, Chromium, and WebKit installed, run `python3 tests/mobile.py` from this directory. The tests simulate 369 library entries and exercise permissions, paging, dates, favorites, hiding, and storage. They do not exercise native playback or system permission dialogs.

[Package checksums](SHA256SUMS.txt) · [Credits](Shared/CREDITS.txt)
