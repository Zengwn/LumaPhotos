# Luma Photos for desktop

[简体中文](desktop.zh-CN.md) · [Installation and checksums](Install.md) · [Project home](../README.md)

**December 26, 2026 rebuild**　The version remains 1.1.0. Download the desktop or offline HTML files again from [Releases](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0) and check them against the updated SHA-256 list.

The installation table uses Standard filenames. Pro files start with `LumaPhotos-Pro-1.1.0` and the Linux package name is `luma-photos-pro`. For the portable Windows edition, extract the entire ZIP to a new folder and run `Luma.exe`.

## Install 1.1.0

| System | Installer | Remove |
| --- | --- | --- |
| Windows x64 | Run `LumaPhotos-1.1.0-Windows-x64-Setup.exe`. Approve the administrator prompt. Setup defaults to `C:\Program Files\Luma Photos` and lets you choose another directory. | Settings → Apps → Installed apps |
| macOS 13+ | Choose the AppleSilicon or Intel PKG for your Mac. The app installs under Applications. | Quit the app and move it to the Trash. |
| Debian or Ubuntu x64 | `sudo apt install ./LumaPhotos-1.1.0-Linux-x64.deb` | `sudo apt remove luma-photos` |
| RPM-based Linux x64 with DNF | `sudo dnf install ./LumaPhotos-1.1.0-Linux-x64.rpm` | `sudo dnf remove luma-photos` |

The Windows x64 installer uses the system’s 64-bit Program Files directory. It registers Luma Photos for all users and adds shared desktop and Start menu shortcuts. Each account keeps its own library under `%APPDATA%\Luma`.

If you used the previous per-user installer, close it first. Install the new build and open `Luma Photos.exe` directly from the new installation directory using your usual account. After verifying the library, you can remove the earlier copy by running `%LOCALAPPDATA%\Programs\Luma Photos\Uninstall.exe`. The new entry in Installed apps has an **(x64)** suffix.

Use [SHA256SUMS.txt](../SHA256SUMS.txt) to check the release files. These installers do not carry trusted distribution signatures. The macOS app has an ad hoc signature and the package has not been notarized. Device policies may prevent installation.

## Keep your originals and your work

**Link folder** (导入 → 关联目录) creates a SQLite index and on-demand thumbnails. Each linked root has its own view. Refresh scans subfolders, skips hidden entries and symbolic links, and avoids rereading unchanged metadata. A missing file is marked offline after a complete scan. Restore it at the original path and refresh to bring it back. Moving or renaming it may create a new entry.

Linked folders display 100 items per page. Search and rule-based albums query the index. Batch selection, map pins, and slideshows are scoped to the current page. Hiding an item leaves the file on disk. **Unlinking a folder removes its local index, associated album data, and thumbnails.**

**Copy import** stores a separate copy inside Luma. This includes drag-and-drop and ordinary folder import. The app checks files up to 64 MiB for identical content using SHA-256. You can remove these copies while keeping the originals.

Before upgrading, quit Luma and back up both your original files and the entire application data directory. Default locations vary by account.

| System | Default profile |
| --- | --- |
| Windows | `%APPDATA%\Luma` |
| macOS | `~/Library/Application Support/Luma` |
| Linux | `~/.config/Luma` |

The portable and installed desktop apps share a profile. Run only one at a time. The 0.9 database is upgraded on first use. Keep the old backup if you plan to roll back. When upgrading from 1.0, refresh linked folders to fill in missing date sources. For copied items, review the proposed corrections under **Settings → Correct dates in legacy copies** (设置 → 校正旧版副本时间).

## Back up and restore personal data

1. In the desktop or standalone HTML app, save your settings, reconnect drives and refresh linked folders. Open **Settings → Export backup** (设置 → 导出备份). Reading every original to compute content fingerprints can take time.
2. Share the JSON file privately. The recipient links or imports the same media and chooses **Restore backup** (恢复备份). Content matching tolerates moved and renamed files. Names help distinguish duplicates. Review the number of matches, albums and reusable analysis results before confirming. Offline, ambiguous and changed files may be skipped.
3. By default, Luma merges favorites, tags, people, automatic labels, face groups and albums. It keeps existing local notes, locations, adjustments and manual dates. Optionally overwrite matching annotations or keep your current preferences. Export your own backup before overwriting.

The unencrypted file includes manual and rule-based albums, recognition results and preferences. It can contain filenames, names, locations and notes. Share it only with trusted people. Media, cached previews, samples, folder permissions and deletion states stay out of the backup. Repeat the transfer to share later changes.

## Review Trash before deleting files

Moving a photo to **Trash** (回收站) leaves the original in place. Select **Restore** (恢复) to bring it back. Delete one item from the viewer or select several in Trash. **Empty Trash** (清空回收站) includes all pages of the current library, even items hidden by search or filters.

- **Linked folder** — Check the folder, file count and paired MOV clips in the confirmation dialog. **Permanently delete originals** (永久删除原件) removes files directly from disk, bypassing the system recycle bin. Cancel to keep them.
- **Desktop copy library** — **Delete copies only** (仅删除副本) keeps the original files. In browsers with writable directory access, select **Choose original folder** (选择原件目录), grant access and review the matching paths. Confirm again to permanently delete the listed originals and copies. Luma skips unmatched or changed files. Without directory access, only the copies can be removed.

- **Offline HTML from Releases** opens in temporary mode. Select files again after reloading, or open the copy library from the import dialog. Removing library records leaves originals on disk.

For folder imports, select the original top-level folder. For single files, select the folder containing the files. Luma checks names, relative paths and file contents. A Live Photo includes a still and a movie. If one fails to delete, check both files in the original directory.

## Refresh and copy files

Refresh each linked folder once after updating. This rebuilds time and location information even for unchanged files and preserves valid manual date edits. Date-only folders supply no clock time. Year and year-month folders keep their original precision. Luma skips dates after today according to the local clock. If no date is available it shows an unknown date.

Scrolling across a boundary turns pages unless you are selecting items or using the map. Select multiple photos with Ctrl/⌘ or Shift. Right-click a selected thumbnail and choose **Copy** or **Copy to…**. The clipboard also supports Ctrl/⌘ + C. Paste before quitting Luma, as the clipboard may refer to temporary files for copied-library or demo items. Paired MOV clips travel with their stills. The destination picker preserves existing files by assigning numbered names to collisions.

Smart Organize continues automatically when you minimize the window or switch apps. Progress appears on the Windows taskbar. Keep the window open. Closing it interrupts the task, and the system cannot process photos during sleep. To browse or search inside the app, check **整理时允许浏览和搜索** before starting or select **后台运行** during analysis. The view refreshes when processing finishes. For a whole-folder scan, switching to another view does not change the analysis scope.

## Look up a photo

Use **Ctrl/⌘ + K** to focus search. Try `东京 2026` for Tokyo in 2026 or `有一只小狗的照片` for photos tagged with a dog. Search parses common Chinese expressions for dates, media types, and favorites, then matches metadata and tags. Run **Smart Organize** (智能整理) before searching for automatically detected objects. To build a rule-based album, click **+** next to **My Albums** (我的相册) and enter a search condition.

Local classification and face grouping can make mistakes. Review generated labels in **Info** (信息). Face groups are specific to a run. To compare a whole linked folder, choose whole-library analysis and enable face grouping in the same run. Press **Esc** to stop after the current photo.

For a missing location, enter latitude and longitude in **Info**, for example `31.23, 121.47`. The map uses bundled Natural Earth coastlines. In supported areas of China, Luma groups photos by district without overwriting their coordinates. Elsewhere it can suggest a nearby settlement within 25 km. This is not street-level geocoding. Coordinates remain available under the expandable details control.

### Chinese semantic search in Pro

Build the semantic index in **Smart Organize**. Try `雪山下的湖` (a lake below snowy mountains). Pro runs Chinese-CLIP locally for text and image matching, YOLOX-Tiny for object detection and HNSW for similarity search. Start with a small selection.

![Pro](screenshots/search.jpg)

## Review and export

Use the arrow keys to move between images, **F** to toggle favorite, and **Esc** to close. Luma first checks the nearest dated folder, including folders named for just a year or month. Next it tries EXIF DateTimeOriginal and CreateDate or the movie creation time, skipping metadata before January 1, 1960. It then tries the filename, modification time and available creation time. Refresh each linked directory once after updating. Copying a file can change the fallback date. Manual corrections stay in the catalog.

Matching JPG, JPEG, HEIC, or HEIF photos and MOV files can play as a pair. Pairing uses the filename stem and directory. Video playback depends on installed codecs. HEIC previews use the first frame. RAW support depends on camera and compression. The viewer may use an embedded JPEG when LibRaw decoding fails.

Choose a rendering preference under **Settings → Photo rendering** (设置 → 照片渲染). The adjustment panel displays the active path. A power preference is a request to the system. Software renderers such as SwiftShader may also report WebGL 2. PNG export renders the adjusted preview and may omit the original metadata. Use the download control for an unmodified file.

## Development

With Node.js 24 and npm, run these commands from the repository root.

```sh
npm ci
npm start
```

Use `npm run unpacked` to build an unpacked desktop app or `npm run dist` for the host platform’s installer. See the [custom packaging notes in Chinese](../packaging/README.md) for the 1.1.0 builds.

For the temporary browsing mode or the Pro build with embedded models, download the HTML file from Releases. For a development preview, run `python3 standalone.py` and open `Luma.html`. This mode lacks desktop folder linking and native RAW decoding. It uses separate browser storage, which can be lost when you clear browser data or change the profile or path.

Run the catalog and date checks with Node.js. The browser tests require Python Playwright and Chromium.

```sh
python3 tests/test_standalone.py
node tests/districts.cjs
node tests/catalog-test.cjs
node tests/capture-time.cjs
node tests/local-catalog.cjs
python3 -m pip install playwright
python3 -m playwright install chromium
python3 smoke.py
python3 tests/ai_test.py
```

Desktop checks used Linux x64 and Chromium. Windows and macOS launches and physical GPU selection have not been verified.
