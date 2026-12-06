#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
: "${sdk:?Configura ANDROID_HOME o ANDROID_SDK_ROOT}"
platform="$sdk/platforms/android-35/android.jar"
tools="$sdk/build-tools/35.0.0"
test -f "$platform"
test -x "$tools/aapt2"
out="$PWD/build"
rm -rf "$out"
mkdir -p "$out/res/drawable-xhdpi" "$out/classes" "$out/dex"
java -Djava.awt.headless=true tools/Banner.java "$out/res/drawable-xhdpi"
"$tools/aapt2" compile --dir "$out/res" -o "$out/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$out/unsigned.apk" "$out/resources.zip"
javac --release 8 -encoding UTF-8 -cp "$platform" -d "$out/classes" $(find src -name '*.java')
jar cf "$out/classes.jar" -C "$out/classes" .
"$tools/d8" --min-api 23 --lib "$platform" --output "$out/dex" "$out/classes.jar"
zip -q -j "$out/unsigned.apk" "$out/dex/classes.dex"
"$tools/zipalign" -f -p 4 "$out/unsigned.apk" "$out/aligned.apk"
if [[ -z "${TV_KEYSTORE:-}" ]]; then
  key="$out/debug.jks"
  keytool -genkeypair -keystore "$key" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" -noprompt
  export TV_KEYSTORE="$key" TV_KEY_ALIAS=androiddebugkey TV_KEY_PASSWORD=android TV_STORE_PASSWORD=android
fi
"$tools/apksigner" sign --ks "$TV_KEYSTORE" --ks-key-alias "$TV_KEY_ALIAS" \
  --ks-pass env:TV_STORE_PASSWORD --key-pass env:TV_KEY_PASSWORD \
  --out "$out/quever-tv.apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose "$out/quever-tv.apk"
"$tools/aapt2" dump badging "$out/quever-tv.apk"
echo "APK: $out/quever-tv.apk"
