#!/usr/bin/env bash
# Installe l'APK sur l'émulateur, lance l'app et échoue si elle plante, en affichant l'erreur.
set -u
APK="$1"
PKG=ci.pharmagarde.abidjan
adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 30
echo "===== LOGCAT (erreurs) ====="
adb logcat -d -v brief | grep -E "AndroidRuntime|FATAL|ReactNativeJS|ReactNative|Exception|Error|expo" | head -300
if adb shell pidof "$PKG" >/dev/null; then
  echo "OK : l'app tourne toujours après 30 s"
  adb exec-out screencap -p > lancement.png || true
  exit 0
fi
echo "ECHEC : l'app s'est arrêtée"
exit 1
