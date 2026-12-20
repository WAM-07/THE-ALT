#!/usr/bin/env bash
# Records an Android phone's screen over USB for the project film (docs/video/film-brief.md, section 7).
# Needs the phone connected with USB debugging on (Settings → Developer options → USB debugging) and adb
# (Android Studio's platform-tools). Run in Git Bash from the repository root:
#
#   bash docs/video/record-phone.sh check            is a phone connected and allowed?
#   bash docs/video/record-phone.sh clean            clean status bar: 9:30, full battery and signal, no notification icons
#   bash docs/video/record-phone.sh start R1-create  start recording (up to 3 minutes, the phone's own limit)
#   bash docs/video/record-phone.sh stop             stop, and copy the video to the computer
#   bash docs/video/record-phone.sh restore          the normal status bar again
#
# Videos go to "$HOME/Videos/ALT film recordings" (set OUT to change it). Android records the screen only, with no
# sound, in the screen's own shape; that suits the film, which is designed to work muted.
set -euo pipefail

ADB="${ADB:-}"
if [ -z "$ADB" ]; then
  for c in "$(command -v adb 2>/dev/null || true)" "$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe" "$HOME/Library/Android/sdk/platform-tools/adb" "$HOME/Android/Sdk/platform-tools/adb"; do
    if [ -n "$c" ] && [ -x "$c" ]; then ADB="$c"; break; fi
  done
fi
[ -n "$ADB" ] || { echo "adb not found: install Android Studio's platform-tools or set ADB to its path." >&2; exit 1; }

OUT="${OUT:-$HOME/Videos/ALT film recordings}"
STATE="$OUT/.recording"
demo() { "$ADB" shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }

case "${1:-}" in
  check)
    "$ADB" devices -l
    n=$("$ADB" devices | grep -c "device$" || true)
    if [ "$n" = 0 ]; then
      echo "No phone ready. Connect it with USB, turn on USB debugging, and tap Allow on the phone." >&2
      exit 1
    fi
    echo "Ready: $("$ADB" shell getprop ro.product.model | tr -d '\r'), screen $("$ADB" shell wm size | tr -d '\r' | sed 's/.*: //')"
    ;;
  clean)
    "$ADB" shell settings put global sysui_demo_allowed 1
    demo enter
    demo clock -e hhmm 0930
    demo battery -e level 100 -e plugged false
    demo network -e wifi show -e level 4
    demo network -e mobile show -e datatype none -e level 4
    demo notifications -e visible false
    echo "Status bar cleaned (some phones, such as Xiaomi's, ignore this; then turn on Do Not Disturb instead)."
    ;;
  restore)
    demo exit
    "$ADB" shell settings put global sysui_demo_allowed 0
    echo "Status bar back to normal."
    ;;
  start)
    name="${2:?give the recording a name, for example R1-create}"
    mkdir -p "$OUT"
    [ ! -f "$STATE" ] || { echo "A recording is already running ($(cat "$STATE")); run stop first." >&2; exit 1; }
    remote="/sdcard/alt-$name.mp4"
    "$ADB" shell rm -f "$remote"
    # The screen's own shape, at most 1920 tall: many phones' encoders refuse taller (a 1080 x 2400 screen records
    # at 864 x 1920), and Android's default then falls back to 720 x 1280, the wrong shape. SIZE=WxH overrides it.
    size="${SIZE:-}"
    if [ -z "$size" ]; then
      read -r W H < <("$ADB" shell wm size | tr -d '\r' | sed 's/.*: //; s/x/ /')
      if [ "$H" -gt 1920 ]; then W=$(( (W * 1920 / H + 8) / 16 * 16 )); H=1920; fi
      size="${W}x${H}"
    fi
    # 20 Mbps keeps small text sharp; 180 s is Android's limit for one recording.
    "$ADB" shell "nohup screenrecord --size $size --bit-rate 20000000 --time-limit 180 $remote >/dev/null 2>&1 &"
    echo "$name" > "$STATE"
    echo "Recording $name at $size. Do the steps slowly, with a pause before and after. Then: bash docs/video/record-phone.sh stop"
    ;;
  stop)
    [ -f "$STATE" ] || { echo "No recording is running." >&2; exit 1; }
    name="$(cat "$STATE")"
    remote="/sdcard/alt-$name.mp4"
    # An interrupt lets screenrecord finish the file properly.
    "$ADB" shell pkill -INT screenrecord || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      "$ADB" shell pidof screenrecord >/dev/null 2>&1 || break
      sleep 0.5
    done
    sleep 1
    stamp="$(date +%Y%m%d-%H%M%S)"
    local_file="$OUT/$name-$stamp.mp4"
    # Git Bash: give a Windows adb a Windows path, and keep the phone's path from being rewritten.
    if command -v cygpath >/dev/null 2>&1; then local_file="$(cygpath -w "$local_file")"; fi
    MSYS_NO_PATHCONV=1 "$ADB" pull "$remote" "$local_file" >/dev/null
    "$ADB" shell rm -f "$remote"
    rm -f "$STATE"
    echo "Saved: $local_file"
    ;;
  *)
    sed -n '2,13p' "$0"
    exit 1
    ;;
esac
