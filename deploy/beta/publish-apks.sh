#!/usr/bin/env bash
# Publishes the APKs built by build-apks.ps1 to the beta server for the in-app updater: ALTER and ALTERA offer them
# at the top of the app to everyone signed in on an older build, download them and open Android's installer.
# Run from the repository root in Git Bash, after build-apks.ps1:
#   bash deploy/beta/publish-apks.sh ["What changed, in one line"]      (default: the last commit's summary)
#   bash deploy/beta/publish-apks.sh "notes" alter                      (only one app)
# Files on the server: /var/lib/alt/app-updates/<app>/<app>.apk and release.json (APP_UPDATES_DIR, read by ALT Core).
# Android installs an update only if it is signed with the same key as the installed app, so publish only APKs
# built on this PC (ALTER: the debug key in ~/.android; ALTERA: apps/altera/android/key.properties).
set -euo pipefail
cd "$(dirname "$0")/../.."
IP="$(grep -E '^BETA_SERVER_IP=' .env.beta | cut -d= -f2- | tr -d '\r')"
[ -n "$IP" ] || { echo "BETA_SERVER_IP is empty in .env.beta"; exit 1; }
USR="$(grep -E '^BETA_SSH_USER=' .env.beta | cut -d= -f2- | tr -d '\r')"; USR="${USR:-ubuntu}"
KEY="$HOME/.ssh/alt_beta"
SSH="ssh -i $KEY -o StrictHostKeyChecking=accept-new $USR@$IP"

OUT=deploy/beta/apk
[ -f "$OUT/build.json" ] || { echo "no $OUT/build.json: run build-apks.ps1 first"; exit 1; }
NOTES="${1:-$(git log -1 --format=%s)}"
APPS="${2:-alter altera}"

for APP in $APPS; do
  APK="$OUT/${APP^^}-beta.apk"
  [ -f "$APK" ] || { echo "no $APK"; exit 1; }
  [ "$APK" -nt "$OUT/build.json" ] && { echo "$APK is newer than build.json: rebuild with build-apks.ps1"; exit 1; }
  # release.json, written with node so the notes are escaped properly.
  node -e '
    const fs = require("fs"), crypto = require("crypto");
    const [apk, buildFile, notes, out] = process.argv.slice(1);
    const b = JSON.parse(fs.readFileSync(buildFile, "utf8").replace(/^\uFEFF/, ""));
    const sha256 = crypto.createHash("sha256").update(fs.readFileSync(apk)).digest("hex");
    fs.writeFileSync(out, JSON.stringify({ build: b.build, version: b.version, notes, sha256, publishedAt: new Date().toISOString() }, null, 2));
    console.log(`  ${apk}: build ${b.build}, ${(fs.statSync(apk).size / 1048576).toFixed(0)} MB`);
  ' "$APK" "$OUT/build.json" "$NOTES" "$OUT/release-$APP.json"
  echo "uploading $APP…"
  scp -i "$KEY" -q "$APK" "$USR@$IP:/tmp/alt-$APP.apk"
  scp -i "$KEY" -q "$OUT/release-$APP.json" "$USR@$IP:/tmp/alt-$APP-release.json"
  # The APK first, release.json last (both renamed into place), so the app is never offered a half-copied file.
  $SSH sudo bash -s -- "$APP" <<'REMOTE'
set -euo pipefail
APP="$1"; D="/var/lib/alt/app-updates/$APP"
mkdir -p "$D" && chown alt:alt /var/lib/alt/app-updates "$D"
install -o alt -g alt -m 644 "/tmp/alt-$APP.apk" "$D/$APP.apk.new" && mv -f "$D/$APP.apk.new" "$D/$APP.apk"
install -o alt -g alt -m 644 "/tmp/alt-$APP-release.json" "$D/release.json.new" && mv -f "$D/release.json.new" "$D/release.json"
rm -f "/tmp/alt-$APP.apk" "/tmp/alt-$APP-release.json"
REMOTE
  echo "  $APP published"
done
