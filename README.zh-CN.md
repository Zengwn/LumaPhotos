<p align="center">
  <img src="assets/icon.png" alt="" width="76">
</p>

<h1 align="center">光屿相册</h1>

**光屿相册是一款离线照片管理工具。直接浏览本地文件夹或手机相册，在设备上识别人脸、搜索照片、查看拍摄地图。无需账号、服务器或 Docker。**

[官网](https://zengwn.github.io/LumaPhotos/zh.html) · [讨论区](https://github.com/Zengwn/LumaPhotos/discussions) · 简体中文 · [English](README.md) · [使用指南](docs/desktop.zh-CN.md) · [常见问题](FAQ.md) · [同类对比](Comparison.md) · [开发计划](ROADMAP.md)

### 下载 1.0.1

[Windows x64](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Windows-x64-Setup.exe) · macOS [Apple silicon](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-macOS-AppleSilicon.pkg) / [Intel](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-macOS-Intel.pkg) · Linux x64 [DEB](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Linux-x64.deb) / [RPM](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Linux-x64.rpm)

[Android 测试签名 APK](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-Android-Local.apk) · [iOS 未签名 IPA](https://github.com/Zengwn/LumaPhotos/releases/download/v1.0.1/LumaPhotos-1.0.1-iOS-Local-Unsigned.ipa) · [全部版本与校验文件](https://github.com/Zengwn/LumaPhotos/releases)

桌面版尚无受信任的发行签名，macOS 未公证。iOS 真机需要自行签名。[移动版说明](mobile/README.zh-CN.md)

![光屿相册桌面时间线，顶部为阿尔卑斯山全景，下方按日期排列旅行照片](docs/screenshots/timeline.jpg)

[查看 15 秒功能演示](docs/tour.gif) · [反馈建议](https://github.com/Zengwn/LumaPhotos/issues)

## 第一次打开图库

| 平台 | 操作 | 光屿保存的内容 |
| --- | --- | --- |
| 电脑 | 点击「导入 → 关联目录」，选择电脑或移动硬盘上的照片目录。新增照片后点刷新。 | 本地索引、按需生成的缩略图和整理记录 |
| 手机 | 授权后直接浏览照片。系统支持时可只授权部分项目。点「相册」查看系统相册。 | 设置和整理记录。预览按需加载，不另建缩略图库 |

> **希望避免重复占用空间？** 桌面端请选择「关联目录」。直接导入照片、导入整个文件夹或拖入文件会另存副本。打开关联目录中的大图时，请保持原硬盘连接。

## 按记忆中的线索找照片

在桌面示例图库中输入 `东京 2026`，可以找到五张照片。把同样的搜索词填入新相册的收录条件，之后符合条件的照片也会自动显示。

- **按画面找。** 点击「智能整理」，在本机识别场景和物体。你可以修正标签，补充人名或描述。
- **按人物找。** 手动启用人脸分组，在同一轮分析中归类相似面孔。处理结束后保留组别，特征向量只在本轮内存中用于比对。
- **按地点找。** 「足迹地图」默认放大到当前视图中 25 公里范围内照片最多的区域，关联目录按当前页统计。点击图钉重新聚焦，点击全图按钮查看世界。点击聚合点，逐步放大到拍摄地，浏览附近的照片。地图可离线使用，缺少坐标时也可以手动补录。

<p align="center">
  <a href="docs/screenshots/tags.jpg"><img src="docs/screenshots/tags.jpg" width="49%" alt="按湖泊、山峰、花卉和日落等标签浏览"></a>
  <a href="docs/screenshots/map.jpg"><img src="docs/screenshots/map.jpg" width="49%" alt="离线世界地图上的照片聚合点与拍摄地封面"></a>
</p>

## 连续浏览与整理

- 在桌面关联目录中滚动到底部，自动进入下一页。向上滚到顶部，自动回到上一页末尾。选取文件时暂停自动翻页。
- 右键单张或已选照片，点击「复制」后可在文件管理器粘贴，也可以点击「复制到…」选择目标目录。同名文件自动添加序号。
- 切换到其他应用或最小化桌面窗口后，智能整理自动继续。Windows 任务栏显示进度。勾选「整理时允许浏览和搜索」或在分析时点击「后台运行」，即可同时浏览相册。完成后当前视图自动刷新。
- 照片有 GPS 时会在本机匹配地名。国内覆盖区域显示省市，其他区域用「附近」标注估算地点。Android 可在设置里启用读取拍摄位置。

## 备份与恢复个人数据

1. 在桌面版或单文件 HTML 版打开「设置 → 备份与恢复 → 导出备份」。先保存设置，连接所有原盘并刷新目录。程序会读取全部照片及视频以计算内容指纹，大图库可能需要较长时间。
2. 将下载的 JSON 文件交给可信用户。接收方先关联或导入相同的原件，再选择「恢复备份」。改名、换盘或换目录后仍可按内容匹配。同一内容出现多次时会进一步核对文件名。无法唯一匹配、离线或已变更的项目可能跳过。
3. 核对匹配数量和可复用的智能整理结果后再确认。默认合并收藏、手动标签、人物、自动标签、人物分组和相册，保留本地已有的备注、地点、调整参数及手动时间。可选覆盖匹配照片的标注，也可取消恢复外观与设置。建议覆盖前先导出自己的备份。

备份包含手动相册、条件相册、识别结果、手动校正和显示偏好。文件没有加密，可能含文件名、姓名、位置和备注。请勿公开发布。备份不包含媒体原件、缓存、示例、目录授权或删除状态。恢复不会改写原件。这是一次性迁移，两端后续修改需重新导出和导入。

## 在回收站核对并删除文件

移入「回收站」时，原件仍在原处，点击「恢复」即可找回。打开大图可删除单项，点击「选择」可批量删除。「清空回收站」覆盖当前图库的所有页面，包括被搜索和筛选隐藏的项目。

- **关联目录**。确认框会显示目录、原始文件总数和配对的 MOV 数量。点击「永久删除原件」会直接从磁盘删除文件，**不经过系统回收站，无法撤销**。点击「取消」可保留原件。
- **副本图库和单文件 HTML 版**。「仅删除副本」会保留磁盘原件。如需同时删除原件，请在支持目录写入的浏览器中点击「选择原件目录」，授权后核对匹配的文件路径，再确认「永久删除原件和副本」。未匹配或已变化的文件会跳过。未获得目录权限时只能删除副本。

## 从目录和文件名找回拍摄时间

光屿优先采用最近的有效日期目录，即使相机记录了其他日期。找不到日期目录时，依次检查媒体元数据或系统图库拍摄时间、文件名、文件存储时间。

**1960 年 1 月 1 日是拍摄元数据的有效下限。** 照片 EXIF、视频创建时间或系统图库拍摄时间为 1959 年 12 月 31 日及以前时，光屿会跳过该值，继续检查下一个来源。1960 年 1 月 1 日当天有效。目录名、文件名、文件存储时间和手动校正的日期不受这个下限影响。晚于今天的日期会被跳过。更新后请刷新一次关联目录。打开大图的「信息」面板，可以核对时间来源或手动校正日期，原件保持不变。

| 文件与拍摄信息 | 时间线显示 |
| --- | --- |
| `2020-08-15/IMG_20240229_123456.jpg`（EXIF 为 2018 年） | 2020 年 8 月 15 日，来源为目录 |
| `IMG_20240229_123456.jpg` | 2024 年 2 月 29 日 12:34:56 |
| `旅行_2017年5月4日.jpg` | 2017 年 5 月 4 日，只记录日期 |
| `DSC_0301.jpg` | 文件最后修改时间（如可用） |

## 在电脑上看原图、调色

光屿自动识别 JPEG 照片的 8 种 EXIF 方向，支持旋转和镜像。缩略图、大图和导出的 PNG 保持方向一致。在「信息」面板中可以查看应用的方向校正。下载原件会保留原始像素和元数据。

桌面版可预览 HEIC 和部分相机的 RAW 照片。同目录、同名的静态照片与 MOV 可配对播放实况片段。调整亮度、对比度和饱和度后，可单独导出 PNG。

「设置 → 照片渲染」提供节能优先和性能优先等选项，支持集显和独显的 WebGL 2 渲染。具体使用哪块显卡由系统和驱动决定。WebGL 2 不可用时会回退到 Canvas 2D。

<p align="center">
  <a href="docs/screenshots/capture-time.jpg"><img src="docs/screenshots/capture-time.jpg" width="46%" alt="信息面板显示从文件名识别出的日期、时刻和来源"></a>
  <a href="docs/screenshots/editor.jpg"><img src="docs/screenshots/editor.jpg" width="52%" alt="在京都街景照片上调整亮度、对比度和饱和度"></a>
</p>

## 在手机上直接打开系统相册

左右滑动翻页，双指缩放查看细节。在光屿中隐藏照片不会删除系统原件。每台设备独立保存自建相册和标注，不自动同步或备份原件。仅存于 iCloud 的照片和视频可能需要先在系统「照片」中下载。

<p align="center">
  <img src="docs/screenshots/mobile-timeline.jpg" width="30%" alt="按日期排列的手机照片时间线">
  <img src="docs/screenshots/mobile-albums.jpg" width="30%" alt="手机系统相册和各个旅行地点的封面">
  <img src="docs/screenshots/mobile-viewer.jpg" width="30%" alt="手机全屏查看圣托里尼照片与底部缩略图">
</p>

<sub>桌面截图取自运行中的 Electron 应用。移动截图取自接入模拟图库数据的移动版界面。两端均使用<a href="CREDITS.txt">示例照片</a>，拍摄日期和地点仅供演示。</sub>

## 安装与运行

| 系统 | 1.0.1 版本 |
| --- | --- |
| Windows x64 | 默认安装在 `C:\Program Files\Luma Photos`，需管理员授权，所有用户可用 |
| macOS 13 及以上 | Apple 芯片和 Intel 各有独立的 PKG |
| Linux x64 | DEB 或 RPM |
| Android 9 及以上 | 测试签名 APK |
| iOS 16.4 及以上 | 需通过 Xcode 构建和签名，未签名 IPA 无法直接安装到真机 |

桌面安装包尚无可信发行签名，macOS 安装包未经 Apple 公证。安装、升级与备份请看[桌面版指南](docs/desktop.zh-CN.md)。移动端签名方式与验证范围请看[移动版指南](mobile/README.zh-CN.md)。

从源码启动桌面版，建议使用 Node.js 24 和 npm。在仓库根目录执行以下命令。首次安装依赖需要联网，首次启动会打开示例图库。

```sh
npm ci
npm start
```

[桌面安装包校验值](SHA256SUMS.txt) · [移动安装包校验值](mobile/SHA256SUMS.txt) · [照片来源与第三方组件](CREDITS.txt)

[贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/Zengwn/LumaPhotos/issues/new/choose) · [Star 历史](https://www.star-history.com/#Zengwn/LumaPhotos&Date)
