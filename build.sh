#!/bin/bash
# Builds Perchance-Pocket.apk with plain Android command-line tools (no Gradle).
# Ubuntu/Debian: apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
OUT=build
rm -rf $OUT && mkdir -p $OUT/gen $OUT/stubs $OUT/classes
aapt package -f -m -J $OUT/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath $JAR -d $OUT/stubs $(find stubs -name '*.java')
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath $JAR -cp $OUT/stubs -d $OUT/classes $(find src $OUT/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=$OUT/classes.dex $OUT/classes
# Android 11+ needs resources.arsc stored uncompressed.
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A assets -I $JAR -F $OUT/raw.apk
(cd $OUT && aapt add raw.apk classes.dex >/dev/null)
python3 service-type.py $OUT/raw.apk
if [ ! -f signing.keystore ]; then
  # The real key is private. This makes a throwaway one, so you can test your own build.
  # Uninstall the released app first, because Android won't mix the two keys.
  openssl rand -hex 16 > signing-password.txt
  keytool -genkeypair -keystore signing.keystore -alias sparkdeck -keyalg RSA -keysize 2048 -validity 12000 \
    -storepass:file signing-password.txt -dname "CN=Test build"
fi
zipalign -f 4 $OUT/raw.apk $OUT/aligned.apk
apksigner sign --ks signing.keystore --ks-key-alias sparkdeck --ks-pass file:signing-password.txt \
  --min-sdk-version 29 --v2-signing-enabled true --v3-signing-enabled true --out Perchance-Pocket.apk $OUT/aligned.apk
rm -f Perchance-Pocket.apk.idsig
apksigner verify --verbose --min-sdk-version 29 Perchance-Pocket.apk | grep -E '^Verifies|v[23] scheme'
zipalign -c 4 Perchance-Pocket.apk && echo aligned
