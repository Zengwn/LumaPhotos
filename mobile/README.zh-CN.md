# 光屿相册本地版 · Luma Photos Local

[English](README.md) · [中文首页](../README.zh-CN.md)

版本 1.1.0。移动版直接浏览系统媒体库，无需导入。桌面版不受影响。

## 从旧版切换

本地版使用独立应用标识 studio.luma.photos.direct，可以与原版并存。原 Android 测试签名不可用，无法用新签名覆盖安装原版。本地版不会读取、迁移或清理旧版私有数据。请先在系统相册中核实原件，并将仅存于旧版的项目导出到安全位置。如果尚未确认，请保留旧版，勿清除其数据或将其卸载。旧版的收藏、标签、自建相册不会自动转入本地版。

## 使用方式

1. 首次启动时授予照片和视频访问权限。支持部分授权的系统可以只选部分项目。想浏览全部本地照片时，请允许完整访问。权限被拒绝后可在系统设置中重新授权。
2. 打开时间线或系统相册浏览。切回应用时会重新扫描，也可以手动刷新。Android 以系统媒体库里的目录分组，iOS 按照片图库可见的用户相册分组。部分访问时，系统可能限制相册分组信息。
3. 应用按需在内存中解码预览，视频调用系统播放器。应用不导入原件，不建立持久化缩略图库。操作系统、播放器和 WebView 可能自行管理临时缓存。
4. 收藏、标签、自建相册、隐藏状态、手动时间、调整参数以及可选的识别结果等保存在应用内。隐藏可在「已隐藏」中恢复，不删除或改写系统原件。清除本地版数据会丢失这些整理记录。
5. 时间线优先检查最近的日期目录或系统提供的相册名称，再读取系统媒体库提供的拍摄或创建时间（早于 1960 年则跳过），然后解析文件名，例如 IMG_20240229_174528.jpg，最后参考存储时间。系统给出的时间可能与原始 EXIF 不同。系统中删除或重新导入原件后，旧条目可能消失或无法关联原有标记。

日期晚于今天时跳过。滚到照片墙底部自动加载更多，向上滚动可直接回看。智能整理可在应用内后台运行，离开应用可能中断。Android 请在设置里选择「读取照片和视频中的拍摄位置」，允许访问已授权媒体中的位置元数据，不请求实时定位。iOS 使用照片图库提供的坐标。地名由本机数据匹配，附近城镇为估算结果。

## Android 9 及以上

打开 LumaPhotos-1.1.0-Android.apk 完成安装。这是带测试签名的独立 APK。申请媒体读取权限及可选的媒体位置信息权限，无联网和写入媒体权限。未被 MediaStore 收录的文件不会显示。

如需自行构建，请使用 JDK 21、Android SDK Platform 35、Build Tools 36、Bash 和 zip。请自行保管签名密钥，源码不含签名密钥。以下示例使用已有的单密钥 PKCS12 文件，密钥密码与库密码相同。在仓库的 mobile 目录执行。

```bash
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export BUILD_TOOLS="$ANDROID_HOME/build-tools/36.0.0"
export KEYSTORE="$HOME/luma.p12"
read -rsp 'Keystore password ' LUMA_PASS
export LUMA_PASS
bash android/build.sh
unset LUMA_PASS
```

输出位于 android 目录。自行签名的包无法直接覆盖不同签名的本地版。

## iPhone 和 iPad · iOS 16.4 及以上

未签名的 arm64 IPA 不能直接安装到真机。建议使用源码在 Mac 上完成签名。

1. 完整解压源码，保持 Shared 和 ios 两个目录相邻。用 Xcode 打开 ios/LumaPhotos.xcodeproj。
2. 在 Xcode 中登录自己的 Apple 账户。选择应用目标，在 Signing & Capabilities 中启用自动签名，选择自己的 Team，并换成该团队可用的唯一 Bundle Identifier。
3. 连接设备并选择信任，按系统提示启用开发者模式。选中设备，执行 Product → Run。无需向他人提供账号密码或证书私钥。
4. 首次打开时授权。PhotoKit 使用可读取图库的权限级别，代码不调用写入接口。网络下载已关闭，仅存在 iCloud 中且本机没有可用资源的项目可能无法预览或播放。

模拟器包内含 arm64 和 x86_64 两种架构。在 Mac 上启动一台 iOS 16.4 或更新版本的模拟器，解压对应 ZIP，将 LumaPhotos.app 拖入模拟器，或在解压目录运行 `bash Install.command`。模拟器使用其自身的图库。

## 验证范围

Android 已编译并检查签名、权限和压缩包。iOS 预构建二进制使用精简接口声明交叉编译，已检查 Mach-O 架构、包结构及资源一致性，未在 Xcode 或实际模拟器中运行。真机签名建议使用随附工程及 Apple SDK 重新编译。两个平台均未做真机验证。

在装有 Python Playwright 和对应 Chromium、WebKit 的环境执行 `python3 tests/mobile.py`。用例模拟 369 个系统媒体项目和两端的原生接口，验证授权变化、预览分页、排序、收藏、隐藏恢复及本地存储结构。测试无法验证设备厂商授权弹窗、真实照片解码或视频播放。

将 SHA256SUMS.txt 与三个预构建包放在同一目录，可用 `sha256sum -c SHA256SUMS.txt` 检查下载完整性。第三方组件信息见 Shared/CREDITS.txt。
