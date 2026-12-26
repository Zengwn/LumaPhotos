# Luma Photos · 光屿相册 1.1.0

**An offline desktop photo manager that understands dates in folder names.** Browse a hard drive by year, person or place, even when old scans have no usable EXIF dates.

[Releases](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0) · [简体中文](README.zh-CN.md) · [Discussions](https://github.com/Zengwn/LumaPhotos/discussions) · [Website](https://zengwn.github.io/LumaPhotos/)

![Luma Photos timeline with photos on the original drive](docs/screenshots/timeline.jpg)

## Scanned in 2024. Filed under 1998.

A scanner can tell you when a print was digitized. Your folder name may tell you when the photo was taken. Put a scan in **1998-10-01 秋游** and Luma Photos places it on **October 1, 1998**, even if the file has a 2024 scan date. If all you know is the year, use **1998**. Luma keeps the year without inventing a day.

![The Info panel shows the folder name as the date source](docs/screenshots/date.jpg)

For linked desktop folders, the first valid source wins.

| Priority | Source | Example |
| --- | --- | --- |
| 1 | Nearest enclosing folder with a recognized date | 1998-10-01 秋游, 1998-10 or 1998 |
| 2 | Camera metadata or video creation time | EXIF DateTimeOriginal, CreateDate or movie header |
| 3 | Date and optional time in the filename | IMG_20240229_123456.jpg |
| 4 | Filesystem timestamps | Last modified, then created |

Future dates and device metadata before 1960 are ignored. A date in a folder or filename may still describe a much older photo. Open **Info (信息)** to check the source or correct the catalog entry. The original file stays unchanged. Avoid naming a mixed collection after a single day because that folder can override valid camera dates. A copied file's timestamp is only a fallback.

## New in 1.1.0

The Info panel identifies the dated folder used for a photo and explains how the date was chosen. For file timestamps, it flags why the estimate might be wrong. The import dialog now labels which actions save copies.

![Desktop import choices and date-folder guidance](docs/screenshots/folders.jpg)

## Try one folder

1. Pick **Import → Link folder (导入 → 关联目录)** on your computer. Luma indexes files in place and caches thumbnails locally. Other import modes can create copies.
2. Open **Smart Organize (智能整理)**. Choose scene analysis and opt into face grouping if needed. You can minimize the app while it runs. Keep it open until indexing finishes.
3. In Pro, enable the semantic index and try a Chinese description such as **雪山下的湖** (a lake beneath snowy peaks). You can also start with a similar photo.

![Chinese semantic search and image search in Pro](docs/screenshots/search.jpg)

## Choose an edition · 1.1.0

| | Luma Photos | Luma Photos Pro |
| --- | --- | --- |
| Best for | Browsing and organizing a family archive | Searching by what you remember seeing |
| Timeline, date sources, offline map, optional face grouping | Yes | Yes |
| Image search | Tags, scene labels and visual similarity | Adds Chinese-CLIP ViT-B/16 and HNSW retrieval |
| Object and face analysis | Lightweight MobileNet and Tiny Face | YOLOX-Tiny, SSD MobileNet and density-based face grouping |

Models run locally. Pro uses CPU WebAssembly for ONNX inference in this version. Optional SCRFD and ArcFace weights are not included. Results can be wrong, especially for small faces. Check suggested groups before naming them.

## See your trips by district

![Shanghai example with Pudong and Huangpu grouped separately](docs/screenshots/map.png)

The offline map groups geotagged photos by district where boundaries are available in China. For example, two visits to Pudong share one marker. No separate map pack is required. Markers represent areas. Original GPS coordinates and manually entered locations are retained. Coverage varies near boundaries. Overseas locations are often estimates based on nearby towns.

## Downloads

Open [GitHub Releases](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0). Choose the filename with **-Pro-** for the larger model bundle. The desktop UI is in Chinese, with Chinese and English app names.

| Platform | Package |
| --- | --- |
| Windows x64 | Setup EXE or portable ZIP |
| macOS 13+ | Apple Silicon or Intel PKG |
| Linux x86-64 | DEB or RPM |
| Desktop browser | Single offline HTML file, no server required |
| Android | Test-signed APK |
| iPhone / iPad | Unsigned IPA for devices or a separate Simulator ZIP for Xcode on Mac |

Back up personal settings and close the other edition first. Desktop editions share a library profile. Installers lack trusted publisher signatures and macOS notarization. The simulator uses its own photo library. See [installation notes](docs/Install.md) and [demo photo credits](docs/Photo-credits.txt). Screenshots use sample dates, subjects and locations.


### Want to try it before installing?

Download the HTML file and open it locally in a desktop browser. Choose a folder to keep the path available for date recognition. The default temporary session ends on reload or close. Export your changes first. To keep local copies, explicitly open the browser copy library. Clearing site data can remove those copies.

## Get 1.1.0

| Platform | Luma Photos | Luma Photos Pro |
|---|---|---|
| Windows x64 | [EXE](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Windows-x64-Setup.exe) | [EXE](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Windows-x64-Setup.exe) |
| Windows portable | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Windows-x64.zip) | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Windows-x64.zip) |
| macOS · Apple Silicon | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-macOS-AppleSilicon.pkg) | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-macOS-AppleSilicon.pkg) |
| macOS · Intel | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-macOS-Intel.pkg) | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-macOS-Intel.pkg) |
| Debian / Ubuntu | [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Linux-x64.deb) | [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Linux-x64.deb) |
| Fedora / RPM | [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Linux-x64.rpm) | [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Linux-x64.rpm) |
| Android | [APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Android.apk) | [APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Android.apk) |
| iOS | [IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-iOS-Unsigned.ipa) | [IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-iOS-Unsigned.ipa) |
| Xcode · iOS Simulator | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-iOS-Simulator.zip) | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-iOS-Simulator.zip) |
| HTML | [HTML](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0.html) | [HTML](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0.html) |

[Source for both editions](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Source.zip) · [SHA-256](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/SHA256SUMS.txt) · [Release notes](RELEASE.md)

The source archive contains both editions and their offline models. Extract it, run `python restore.py` with Python 3.11+, then run `npm ci` and `npm start` in Base or Pro using Node.js 24.

The `main` branch contains the standard edition. For Pro and its offline models, use the source archive linked above.
