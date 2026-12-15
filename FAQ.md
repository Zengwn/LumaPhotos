# Frequently asked questions · 常见问题

### Does importing create a second copy? / 导入会复制照片吗？

On desktop use **导入 → 关联目录** to keep originals in place. Dragging files into the app or choosing copy import creates another copy. Mobile builds read the system gallery directly.

选择「关联目录」可保留原文件位置。桌面端拖入文件或选择复制导入会创建副本。移动端直接读取系统相册。

### Can I use it offline? / 断网可以用吗？

Models and place data ship with the app. A network drive must still be accessible. Download cloud-only images in the system gallery before analysis if local previews are unavailable.

识别模型与地名数据随软件提供。网络盘需保持可访问。如果本地没有预览，请先下载仅存于云端的照片。

### Why is People empty? / 为什么人物页是空的？

On mobile, grant access to photos, then open **更多 → 人物 → 智能整理 · 识别人物 → 开始分析**. Try a few clear portraits first. Faces are grouped per run. Review results for missed or incorrect matches.

请先授予照片权限，再按上述路径开始分析。建议先选几张清晰正脸试用。同一轮分析会将相似人脸归组，结果可能有误。

### Does backup include originals? / 备份包含原件吗？

No. Keep an independent backup of media files. Organization backups may contain sensitive labels and locations. Desktop and mobile backup formats differ.

请另行备份照片和视频。整理备份可能包含人物和位置等隐私信息。桌面和移动备份格式不互通。

### How do I install it? / 如何安装？

[Releases](https://github.com/Zengwn/LumaPhotos/releases/latest) · [Desktop](docs/desktop.md) · [Mobile](mobile/README.md)

Desktop installers lack trusted publisher signatures. The macOS apps are not notarized. Android uses a test signature. The unsigned iOS IPA requires signing. The simulator ZIP cannot run on a phone.

桌面安装包没有可信发行签名，macOS 版本未公证。Android 使用测试签名。iOS 真机包需自行签名，模拟器包不能在手机上运行。
