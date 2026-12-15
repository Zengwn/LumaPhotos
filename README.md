<p align="center">
  <img src="assets/icon.png" alt="" width="76">
</p>

<h1 align="center">Luma Photos</h1>

**An offline photo manager and gallery for desktop and mobile. Search by place, group similar faces and browse local folders without a server, account or Docker.**

[Website](https://zengwn.github.io/LumaPhotos/) · [Discussions](https://github.com/Zengwn/LumaPhotos/discussions) · English · [简体中文](README.zh-CN.md) · [Desktop](docs/desktop.md) · [Mobile](mobile/README.md) · [FAQ](FAQ.md) · [Compare](Comparison.md) · [Roadmap](ROADMAP.md)

### Download 1.0.1

[Windows x64](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Windows-x64-Setup.exe) · macOS [Apple silicon](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-macOS-AppleSilicon.pkg) / [Intel](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-macOS-Intel.pkg) · Linux x64 [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Linux-x64.deb) / [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Linux-x64.rpm)

[Android test APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Android-Local.apk) · [iOS unsigned IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-iOS-Local-Unsigned.ipa) · [All releases and checksums](https://github.com/Zengwn/LumaPhotos/releases)

Desktop installers lack trusted signatures. macOS builds are not notarized. Sign the IPA before installing on an iPhone or iPad. The app interface is in Simplified Chinese.

![Luma Photos desktop timeline with an Alpine panorama and two rows of travel photos grouped by day](docs/screenshots/timeline.jpg)

[Watch the 15-second tour](docs/tour.gif) · [Give feedback](https://github.com/Zengwn/LumaPhotos/issues)

## Try it with your own photos

| Platform | Where to start | What Luma stores |
| --- | --- | --- |
| **Desktop** | Choose **Import → Link folder** (导入 → 关联目录). Pick a folder on your computer or an external drive. | A local index, thumbnails, and your annotations. Refresh to pick up changes. |
| **Android & iOS** | Grant access to all photos or a selection where available. Open **Albums** (相册) to browse system albums. | Settings and organization data. Previews load on demand without a separate thumbnail library. |

> **Want to avoid duplicate files?** On desktop, use **Link folder**. The other import options and drag-and-drop copy media into a separate library. Keep your original drive connected to open full-size photos.

## Find a trip by what you remember

Try `东京 2026` (Tokyo, 2026) in the desktop demo. The search returns five photos. Save the same query as an album rule and new matches appear automatically.

- **Search by subject.** Run **Smart Organize** (智能整理) to generate scene and object tags locally. You can correct the results and add names or notes.
- **Group similar faces.** Opt in for a single analysis run. Luma keeps the group labels and discards the face vectors after processing.
- **Browse by location.** The map zooms to the area with the most photos within 25 km in the current view (current page for linked folders). Use the pin button to refocus or the expand button for the world. Select a cluster on the offline map to see photos taken nearby. Add coordinates manually when a camera left them out.

<p align="center">
  <a href="docs/screenshots/tags.jpg"><img src="docs/screenshots/tags.jpg" width="49%" alt="Desktop tag groups for lakes, mountains, flowers, and sunsets"></a>
  <a href="docs/screenshots/map.jpg"><img src="docs/screenshots/map.jpg" width="49%" alt="Offline world map with photo clusters and location covers"></a>
</p>

## Browse while Luma organizes

- Scroll to the bottom of a linked folder page to continue. Scroll to the top to return to the end of the previous page. Automatic page changes pause while selecting files.
- Right-click a photo or selection to **Copy** the original files to the system clipboard or **Copy to…** a folder. The desktop app keeps existing files by adding a number to duplicate names.
- Smart Organize keeps working when you switch apps or minimize the desktop window. Track progress on the Windows taskbar. To browse and search during analysis, choose **Run in background** (后台运行). The current view refreshes when the task finishes.
- Luma looks up photo coordinates offline. It shows Chinese prefecture names where covered and labels nearby settlements as estimates elsewhere. On Android, enable the media location option under Settings to read embedded GPS.

## Back up and restore personal data

1. In the desktop or standalone HTML app, save your settings, reconnect drives and refresh linked folders. Open **Settings → Export backup** (设置 → 导出备份). Reading every original to compute content fingerprints can take time.
2. Share the JSON file privately. The recipient links or imports the same media and chooses **Restore backup** (恢复备份). Content matching tolerates moved and renamed files. Names help distinguish duplicates. Review the number of matches, albums and reusable analysis results before confirming. Offline, ambiguous and changed files may be skipped.
3. By default, Luma merges favorites, tags, people, automatic labels, face groups and albums. It keeps existing local notes, locations, adjustments and manual dates. Optionally overwrite matching annotations or keep your current preferences. Export your own backup before overwriting.

The unencrypted file includes manual and rule-based albums, recognition results and preferences. It can contain filenames, names, locations and notes. Share it only with trusted people. Media, cached previews, samples, folder permissions and deletion states stay out of the backup. Repeat the transfer to share later changes.

## Review Trash before deleting files

Moving a photo to **Trash** (回收站) leaves the original in place. Select **Restore** (恢复) to bring it back. Delete one item from the viewer or select several in Trash. **Empty Trash** (清空回收站) includes all pages of the current library, even items hidden by search or filters.

- **Linked folder** — Check the folder, file count and paired MOV clips in the confirmation dialog. **Permanently delete originals** (永久删除原件) removes files directly from disk, bypassing the system recycle bin. Cancel to keep them.
- **Copy library and standalone HTML** — **Delete copies only** (仅删除副本) keeps the original files. In browsers with writable directory access, select **Choose original folder** (选择原件目录), grant access and review the matching paths. Confirm again to permanently delete the listed originals and copies. Luma skips unmatched or changed files. Without directory access, only the copies can be removed.

## Recover dates from folders and filenames

Luma checks the nearest dated folder first, even when the camera recorded a different date. It then checks media metadata or the system photo library, the filename, and finally file timestamps.

**The January 1, 1960 cutoff applies only to capture metadata.** Luma skips earlier EXIF dates, video creation dates and system photo library capture dates. A date of December 31, 1959 falls back to the next source. January 1, 1960 is accepted. Dated folders, filenames, file timestamps and manual corrections can still refer to earlier years. Dates later than today are ignored. Refresh linked folders once after updating. Open **Info** (信息) to see which source it used or to correct the date without rewriting the original.

| File and available metadata | Timeline entry |
| --- | --- |
| `2020-08-15/IMG_20240229_123456.jpg` (EXIF 2018) | August 15, 2020, from the folder |
| `IMG_20240229_123456.jpg` | February 29, 2024 at 12:34:56 |
| `旅行_2017年5月4日.jpg` | May 4, 2017, date only |
| `DSC_0301.jpg` | The file’s modification time, when available |

## View and adjust originals on desktop

Luma reads all eight EXIF orientation values in JPEG photos, including mirrored shots. Thumbnails, the viewer and exported PNGs show the same orientation. The Info panel identifies the correction. Downloading the original preserves its pixels and metadata.

Preview HEIC images and supported RAW files. Play the motion clip of a Live Photo when the still and MOV share a name and folder. Adjust brightness, contrast, and saturation, then export a separate PNG.

The viewer offers power-saving and high-performance WebGL 2 preferences for integrated and discrete GPUs. The system selects the adapter. Canvas 2D provides a fallback.

<p align="center">
  <a href="docs/screenshots/capture-time.jpg"><img src="docs/screenshots/capture-time.jpg" width="46%" alt="Info panel showing the date and time recovered from IMG_20240229_123456.jpg"></a>
  <a href="docs/screenshots/editor.jpg"><img src="docs/screenshots/editor.jpg" width="52%" alt="A Kyoto street at dusk with brightness, contrast, and saturation controls"></a>
</p>

## Browse on your phone

Swipe through photos, pinch to zoom, or hide an item in Luma without deleting it from the system library. Each device keeps its own albums and annotations. Luma does not sync or back up originals. On iOS, items available only in iCloud may need to be downloaded in Photos first.

<p align="center">
  <img src="docs/screenshots/mobile-timeline.jpg" width="30%" alt="Mobile timeline grouped by day">
  <img src="docs/screenshots/mobile-albums.jpg" width="30%" alt="System albums shown as a grid of travel destinations">
  <img src="docs/screenshots/mobile-viewer.jpg" width="30%" alt="Full-screen mobile viewer with a Santorini photo and filmstrip">
</p>

<sub>Desktop screenshots come from the running Electron app. Mobile screenshots show the shared app interface with a simulated photo library. Both use <a href="CREDITS.txt">sample photographs</a> with illustrative dates and places.</sub>

## Install or build

| Platform | Version 1.0.1 |
| --- | --- |
| Windows x64 | All-users EXE installer. Defaults to `C:\Program Files\Luma Photos` and requires administrator approval. |
| macOS 13+ | Separate PKGs for Apple silicon and Intel |
| Linux x64 | DEB or RPM |
| Android 9+ | Test-signed APK |
| iOS 16.4+ | Build and sign in Xcode. The unsigned IPA cannot be installed directly. |

Desktop installers lack trusted distribution signatures. The macOS packages are not notarized. See the [desktop guide](docs/desktop.md) for installation and backup instructions and the [mobile guide](mobile/README.md) for signing and test coverage.

To run the desktop app from the repository root, use Node.js 24 and npm. The first install downloads dependencies. The demo library opens on first launch.

```sh
npm ci
npm start
```

[Desktop checksums](SHA256SUMS.txt) · [Mobile checksums](mobile/SHA256SUMS.txt) · [Photo credits and third-party components](CREDITS.txt)

[Contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/Zengwn/LumaPhotos/issues/new/choose) · [Star history](https://www.star-history.com/#Zengwn/LumaPhotos&Date)
