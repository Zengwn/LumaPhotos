# 光屿相册 · Luma Photos 1.1.0

**让硬盘里的老照片，按记忆中的时间排好。** 在 Windows、macOS 和 Linux 上直接关联照片文件夹，按时间、人物、地点翻看。照片不用上传，原件留在原处。

[下载与版本记录](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0) · [项目主页](https://zengwn.github.io/LumaPhotos/zh.html) · [English](README.md) · [交流与反馈](https://github.com/Zengwn/LumaPhotos/discussions)

![光屿相册 Pro 电脑版](docs/screenshots/timeline.jpg)

## 1998 年的秋游，怎么跑到 2024 年去了？

扫描仪记住了扫描那天，你给文件夹起的名字却可能留下了拍照那天。把扫描件放在 **1998-10-01 秋游** 目录里，即使文件里写着 2024 年，光屿也会把它排回 **1998 年 10 月 1 日**。

只知道年份？用 **1998** 作目录名即可。只知道年月，可以用 **1998-10**。光屿保留已有的时间精度，不会擅自补上某一天。

![信息面板中可以核对时间来源](docs/screenshots/date.jpg)

| 识别顺序 | 电脑版如何确定日期 |
| --- | --- |
| 1 | 先看所在文件夹，再向上查找，采用最近一层有效日期目录 |
| 2 | 检查 EXIF 拍摄时间、创建时间或视频创建时间 |
| 3 | 从文件名提取，例如 IMG_20240229_123456.jpg |
| 4 | 最后参考文件修改时间，再尝试文件创建时间 |

自动识别会跳过未来日期，也会忽略早于 1960 年的设备拍摄元数据。目录和文件名仍可记录更早的老照片日期。点开「信息」查看依据，推算不准时可以手动改，相册不会把这项修改写回原图。一个目录混放了多天的照片时，请避免用单日日期给整个目录命名。

## 电脑版 1.1.0 更新

「信息」面板会说明采用了哪个日期目录，并提醒你文件时间可能受到复制、编辑影响。导入时，直接浏览原件和另存副本有了更明确的标注。

![选择关联目录，直接浏览本地照片](docs/screenshots/folders.jpg)

## 先拿一个文件夹试试

1. **导入 → 关联目录**。只建立本地索引并按需缓存缩略图。直接导入文件或整个文件夹会另存副本。
2. **智能整理**。选择场景识别，需要时再勾选人物分组。可以最小化窗口，整理期间请保持程序运行。
3. **智能搜索**。Pro 版建立语义索引后，可以试试“雪山下的湖”，也可以拿一张照片找相似画面。

![Pro 版智能搜索](docs/screenshots/search.jpg)

## 普通版和 Pro 怎么选？

| 1.1.0  | 光屿相册 | 光屿相册 Pro |
| --- | --- | --- |
| 适合谁 | 想整理家庭照片、翻看旧硬盘 | 常常记得画面，却想不起文件名 |
| 时间线、日期溯源、足迹地图、人物分组 | 支持 | 支持 |
| 搜索 | 标签、场景和相似照片 | 增加中文语义搜索、多物体检测及 HNSW 检索 |
| 本地模型 | MobileNet、Tiny Face | Chinese-CLIP ViT-B/16、YOLOX-Tiny、SSD MobileNet 等 |

模型在本机运行，本版 Pro 的 ONNX 推理使用 CPU。选配的 SCRFD、ArcFace 权重未随包分发。人物分组和搜索结果可能有误，请按需核对。

## 去过哪里，地图上看

![用测试坐标演示上海浦东新区、黄浦区等地的足迹](docs/screenshots/map.png)

有坐标的照片可以按区县聚合。去两次浦东，点一次“浦东新区”就能一起看。地图随包提供，无需再导入。区县标记代表区域，保留原始坐标和手工地点。部分历史边界可能与现状不同，未覆盖区域和海外按城市或附近城镇显示。

## 下载与安装

在[发布列表](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0)核对版本号。文件名中带 **-Pro-** 的是专业版。两个版本都有 Windows 安装包和免安装版、Mac 双架构安装包、Linux DEB 与 RPM。另提供 Android 测试包、iOS 未签名真机包及 Mac 上的 iOS 模拟器包。

升级前先备份，退出旧版再打开新版。两版共用桌面图库数据，请勿同时运行。安装包没有受信任的发布者签名，macOS 包未公证。[查看安装说明](docs/Install.md) · [演示照片来源](docs/Photo-credits.txt)

示例图库中的日期、地点及人物仅作功能演示。


### 想先试用，不安装怎么办？

在电脑上下载单文件 HTML，用浏览器打开，选择整个文件夹就能保留日期目录线索。默认临时浏览，刷新或关闭会结束本次会话，整理结果请提前导出。也可以主动打开“副本图库”保存在浏览器中，清理网站数据可能移除副本。

## 获取 1.1.0

| 系统 | 光屿相册 | 光屿相册 Pro |
|---|---|---|
| Windows x64 | [EXE](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Windows-x64-Setup.exe) | [EXE](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Windows-x64-Setup.exe) |
| Windows 免安装版 | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Windows-x64.zip) | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Windows-x64.zip) |
| macOS · Apple Silicon | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-macOS-AppleSilicon.pkg) | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-macOS-AppleSilicon.pkg) |
| macOS · Intel | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-macOS-Intel.pkg) | [PKG](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-macOS-Intel.pkg) |
| Debian / Ubuntu | [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Linux-x64.deb) | [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Linux-x64.deb) |
| Fedora / RPM | [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Linux-x64.rpm) | [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Linux-x64.rpm) |
| Android | [APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Android.apk) | [APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-Android.apk) |
| iOS | [IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-iOS-Unsigned.ipa) | [IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-iOS-Unsigned.ipa) |
| Xcode · iOS Simulator | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-iOS-Simulator.zip) | [ZIP](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0-iOS-Simulator.zip) |
| HTML | [HTML](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0.html) | [HTML](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-Pro-1.1.0.html) |

[两版完整源码](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/LumaPhotos-1.1.0-Source.zip) · [SHA-256](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/SHA256SUMS.txt) · [更新说明](RELEASE.md)

源码包含两个版本及本地模型。解压后使用 Python 3.11 或更高版本执行 `python restore.py`。进入 Base 或 Pro 目录，执行 `npm ci` 和 `npm start`。

本仓库的 `main` 分支提供普通版源码。Pro 版源码和离线模型请下载上方的「两版完整源码」。
