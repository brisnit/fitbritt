#!/bin/sh
# Regenerates the app icons and splash art. Needs Google Chrome on macOS, and npm install for the font.
cd "$(dirname "$0")" || exit 1
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# name, size, scale, background, tone, art
draw() { "$CHROME" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=2000 --default-background-color=00000000 --window-size="$2,$2" --screenshot="$PWD/../assets/images/$1.png" "file://$PWD/icons.html?size=$2&scale=$3&bg=$4&tone=$5&art=$6" >/dev/null 2>&1; }
draw icon 1024 0.56 101210 color symbol
draw ios-dark 1024 0.56 "" color symbol
draw ios-tinted 1024 0.56 000000 gray symbol
draw adaptive-foreground 1024 0.4 "" color symbol
draw adaptive-monochrome 1024 0.4 "" white symbol
draw splash 1200 0.8 "" color lockup
draw splash-android 1152 0.4 "" color symbol
draw notification 96 0.8 "" white symbol
draw favicon 64 0.7 101210 color symbol
