# 安装包构建记录

应用和安装包的上游版本都为 1.0.1。日常开发可在源码根目录执行 `npm ci`、`npm start` 和 `npm run dist`。标准 electron-builder 构建使用当前系统并且输出向导、语言和卸载选项可能与本次定制包不同。

Windows x64 的 NSIS 脚本使用 `$PROGRAMFILES64\Luma Photos` 作为默认目录，标准系统对应 `C:\Program Files\Luma Photos`。安装和卸载均请求管理员权限，使用 64 位 HKLM 注册表及公共快捷方式。升级安装不会执行旧版个人安装目录中的卸载程序。用户首次启动应用时，以当前用户的身份打开原有图库。通过 electron-builder 构建时同样启用全用户安装和目录选择。

本次定制打包使用上一版 Electron 45.7.0 便携包的运行时与图标。在安装过 npm 依赖的源码根目录准备下面的目录。为控制体积，运行时和签名证书不随源码包提供。

- Windows 便携包中的 Luma-Windows 目录放到 dist/Luma-Windows。
- Linux 便携包中的 Luma-Linux 目录放到 dist/Luma-Linux。
- 解压两种 macOS 包，保留符号链接。把 Intel 的 Luma.app 放在 dist/mac 下，把 Apple Silicon 的 Luma.app 放在 dist/mac-arm64 下。

构建机使用 Linux x64、Node 24、Python 3.11 以上、Pillow、NSIS 3.11、nFPM 2.41.3、rcodesign 0.29.0、bomutils 的 mkbom、GNU cpio 和 gzip。需要在 PATH 中配置这些工具，独立解包 NSIS 时将 NSISDIR 指向 share/nsis。下述打包不修改原来的 dist 目录，每次用新的临时工作目录。

```sh
set -eu
stage="$(mktemp -d)"
out="$PWD/installers"
mkdir -p "$out"
node packaging/stage.cjs "$stage"
python3 packaging/windows-assets.py "$stage"
makensis -INPUTCHARSET UTF8 -DSTAGE="$stage" -DOUT="$out/LumaPhotos-1.0.1-Windows-x64-Setup.exe" packaging/windows.nsi
python3 packaging/linux.py "$stage" "$out"
python3 packaging/mac-prepare.py "$stage"
for arch in mac mac-arm64
do
  rcodesign sign --timestamp-url none "$stage/$arch/Luma Photos.app"
done
python3 packaging/macos.py "$stage" "$out"
(cd "$out" && sha256sum *.exe *.pkg *.deb *.rpm) > SHA256SUMS.txt
```

stage.cjs 将源码中的程序文件与离线资源写入 app.asar，再更新 Windows 完整性资源。mac-prepare.py 写入本地化名称和完整性摘要。macos.py 创建仅写入应用程序目录的组件，不包含额外安装脚本。macOS 本地临时签名不代表经 Apple 认证的开发者身份。生产发布还需使用开发者身份签署应用和安装包并公证。

## 检查

1. 用 7-Zip 提取 Windows 安装文件，对照原应用目录和卸载列表。确认只列出随程序安装的内容。
2. 使用 dpkg-deb -f 和 dpkg-deb -x 核对 DEB。用 bsdtar 提取 RPM，比较应用文件、桌面入口和图标。
3. 用 bsdtar 提取 PKG，继续提取内部的 LumaPhotos.pkg/Payload。检查 Distribution、PackageInfo、Bom、程序架构、符号链接及 Info.plist 中的版本与资源摘要。
4. 在启用中文或英文的测试桌面打开应用，进入设置切换应用名称。检查重启后的名称和旧版图库，分别进行安装和卸载验证。正式发行前应在对应目标系统补做真机验收。
