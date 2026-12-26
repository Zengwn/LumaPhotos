# Luma Photos 1.1.0 · Installation

Back up your originals separately and export your catalog settings before upgrading. Quit other editions. Compare the downloaded file with the publisher's SHA-256 list. A checksum confirms file consistency, not publisher identity. The software lacks trusted publisher signatures and notarization.

| Target | Choose | How to start |
| --- | --- | --- |
| Windows x64 | Setup.exe | Install for all users under Program Files. Start from the Start menu. |
| Windows x64 without setup | Windows-x64.zip | Extract the entire ZIP into a new directory and open Luma.exe. |
| Mac with an M-series chip | macOS-AppleSilicon.pkg | Open the installer on macOS 13 or later. |
| Intel Mac | macOS-Intel.pkg | Open the Intel installer on macOS 13 or later. |
| Debian / Ubuntu x86-64 | Linux-x64.deb | Use the distribution package manager to install the local file. |
| Fedora / compatible RPM x86-64 | Linux-x64.rpm | Use the distribution package manager to install the local file. |
| Desktop browser | HTML | Open locally. Temporary browsing is the default. |
| Mac with Xcode | iOS-Simulator.zip | Start an iOS 16.4+ simulator. Follow README.txt in the extracted folder. |

The simulator package runs the mobile app in the simulator, using its Photos library. It does not install the Mac desktop app or run on a physical iPhone. The APK uses a test certificate. A physical iOS device requires a signed and provisioned IPA. Never disable system security protections to run the app.

## 中文安装提示

桌面两版共用用户数据，切换前请导出备份并完全退出旧版。应用备份不能代替原照片备份。Windows 默认安装至 C:\Program Files 下，免安装包须完整解压。Mac 的 M 系列选 AppleSilicon，英特尔选 Intel。系统可能拦截未签名或未公证的包，请勿关闭系统安全保护。Linux 按发行版选择 DEB 或 RPM。HTML 版双击本地文件即可，默认临时浏览。模拟器包请在 Mac 上用 Xcode 打开模拟器，按压缩包中的说明安装并加入测试照片。
