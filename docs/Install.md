# 光屿相册 1.1.0 · Installation

[下载 / Downloads](https://github.com/Zengwn/LumaPhotos/releases/tag/v1.1.0) · [中文手册](desktop.zh-CN.md) · [English guide](desktop.md) · [SHA256SUMS.txt](https://github.com/Zengwn/LumaPhotos/releases/download/v1.1.0/SHA256SUMS.txt)

**2026 年 12 月 26 日重新打包**　版本号与文件名不变。桌面构建依赖和离线网页脚本加载方式已更新。请重新下载桌面版、离线网页或源码，同时更新校验清单。移动端安装包和模拟器文件未变。

**December 26, 2026 rebuild**　Desktop build dependencies and offline script handling have changed. The version and filenames stay the same. Download fresh desktop, HTML or source files and the updated checksum list. Mobile and simulator files are unchanged.

## 选择版本 / Choose an edition

普通版文件名以 `LumaPhotos-1.1.0` 开头，支持时间线、离线地图和人物分组。需要中文语义搜索和多物体检测时，选择 `LumaPhotos-Pro-1.1.0`。升级前导出图库设置，单独备份照片原件，完全退出旧版。

Standard includes the timeline, offline map and face grouping. Choose files with `-Pro-` for Chinese semantic search and multi-object detection. Export your settings, back up originals separately and quit the previous version before upgrading.

| 平台 / Platform | 文件 / File | 安装 / How to start |
| --- | --- | --- |
| Windows x64 | Setup.exe | 需要管理员权限，按向导安装。Run setup as administrator. |
| Windows x64 | Windows-x64.zip | 完整解压到新目录，运行 `Luma.exe`。Extract the entire ZIP before launching. |
| macOS 13+ | macOS-AppleSilicon.pkg / macOS-Intel.pkg | M 系列选 Apple Silicon，英特尔选 Intel。Choose the package for your processor. |
| Debian / Ubuntu x64 | Linux-x64.deb | 使用 APT 安装本地文件。Use APT with a local file path. |
| Fedora / RPM x64 | Linux-x64.rpm | 使用 DNF 安装本地文件。Use DNF with a local file path. |
| 桌面浏览器 / Browser | HTML | 本地打开，默认临时浏览。Open locally. Reloading ends the temporary session. |
| Android | APK | 测试签名，更新前备份。Test certificate. Back up before updating. |
| iPhone / iPad | iOS-Unsigned.ipa | 真机需要自行签名并配置描述文件。Sign and provision before installing. |
| Mac + Xcode | iOS-Simulator.zip | 启动 iOS 16.4+ 模拟器，按包内 README.txt 操作。Follow README.txt in the extracted folder. |

## 校验下载 / Verify downloads

将安装包和新版 `SHA256SUMS.txt` 放在同一个目录。以下示例使用普通版文件名，请按实际下载的文件修改。哈希不一致时请停止安装，重新下载并核对。

Place the file and the new checksum list in the same folder. Substitute your actual filename below. If the hashes differ, stop and download both files again.

### Windows PowerShell

```powershell
$file = "LumaPhotos-1.1.0-Windows-x64-Setup.exe"
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
if ((Get-Content -LiteralPath .\SHA256SUMS.txt) -notcontains "$hash  $file") {
    throw "SHA-256 verification failed"
}
Write-Output "SHA-256 OK"
```

### macOS

```bash
file=LumaPhotos-1.1.0-macOS-AppleSilicon.pkg
grep -F "  $file" SHA256SUMS.txt | shasum -a 256 -c -
```

### Linux

```bash
file=LumaPhotos-1.1.0-Linux-x64.deb
grep -F "  $file" SHA256SUMS.txt | sha256sum -c -
```

校验值用于检查文件一致性。桌面包没有受信任的发布者签名，macOS 安装包未经公证。请遵守设备安全策略。

Checksums verify file consistency. Desktop installers lack trusted publisher signatures and macOS packages are not notarized. Follow your device security policy.
