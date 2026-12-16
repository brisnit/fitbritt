#!/bin/sh
# Regenerates the app icons. Needs Google Chrome on macOS.
cd "$(dirname "$0")" || exit 1
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
draw() { "$CHROME" --headless=new --hide-scrollbars --default-background-color=00000000 --window-size="$2,$2" --screenshot="$PWD/../assets/images/$1.png" "file://$PWD/icons.html?size=$2&scale=$3&bg=$4&mono=$5" >/dev/null 2>&1; }
draw icon 1024 0.56 101210 ""
draw adaptive-foreground 1024 0.4 "" ""
draw adaptive-monochrome 1024 0.4 "" 1
draw splash 512 0.9 "" ""
draw notification 96 0.8 "" 1
draw favicon 64 0.7 101210 ""
