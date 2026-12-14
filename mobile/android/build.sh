#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to platforms/android-35/android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to the Android build-tools directory}"
: "${KEYSTORE:?Set KEYSTORE to your own PKCS12 file}"
: "${LUMA_PASS:?Set the signing password}"
export PATH="$BUILD_TOOLS:$PATH"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/dex"
aapt2 compile --dir res -o "$tmp/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest AndroidManifest.xml -A ../Shared -o "$tmp/main.apk" "$tmp/res.zip"
javac --release 11 -classpath "$ANDROID_JAR" -encoding UTF-8 -d "$tmp/bin" src/studio/luma/photos/*.java
d8 --lib "$ANDROID_JAR" --min-api 28 --output "$tmp/dex" "$tmp/bin"/studio/luma/photos/*.class
(cd "$tmp/dex";zip -q "$tmp/main.apk" classes.dex)
zipalign -f 4 "$tmp/main.apk" "$tmp/aligned.apk"
target="${OUT:-$PWD}/LumaPhotos-1.0.1-Android-Local.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:LUMA_PASS --v4-signing-enabled false --out "$target" "$tmp/aligned.apk"
apksigner verify --verbose --print-certs "$target"
aapt dump badging "$target" |head -14 || true
