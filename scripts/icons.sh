#!/bin/sh
# Regenerates the app icons and splash art. Needs Google Chrome on macOS, and npm install for the font.
cd "$(dirname "$0")" || exit 1
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# name, size, scale, background, tone, art
draw() { "$CHROME" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=2000 --default-background-color=00000000 --window-size="$2,$2" --screenshot="$PWD/../$1.png" "file://$PWD/icons.html?size=$2&scale=$3&bg=$4&tone=$5&art=$6" >/dev/null 2>&1; }
draw assets/images/icon 1024 0.56 101210 color symbol
draw assets/images/ios-dark 1024 0.56 "" color symbol
draw assets/images/ios-tinted 1024 0.56 000000 gray symbol
draw assets/images/adaptive-foreground 1024 0.4 "" color symbol
draw assets/images/adaptive-monochrome 1024 0.4 "" white symbol
draw assets/images/splash 1200 0.8 "" color lockup
draw assets/images/splash-android 1152 0.4 "" color symbol
draw assets/images/notification 96 0.8 "" white symbol
draw assets/images/favicon 64 0.7 101210 color symbol

# The web app: home screen icons, the one Android may crop, and reminders.
draw public/icons/icon-192 192 0.56 101210 color symbol
draw public/icons/icon-512 512 0.56 101210 color symbol
draw public/icons/maskable-512 512 0.46 101210 color symbol
draw public/icons/apple-touch-icon 180 0.56 101210 color symbol
draw public/icons/badge-96 96 0.8 "" white symbol
# iPhone launch pictures: width and height in points, then pixels per point. Keep the list in step with public/index.html.
for phone in "440 956 3" "430 932 3" "428 926 3" "420 912 3" "414 896 3" "414 896 2" "414 736 3" "402 874 3" "393 852 3" "390 844 3" "375 812 3" "375 667 2"; do
  set -- $phone
  w=$(($1 * $3)); h=$(($2 * $3))
  "$CHROME" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=2000 --window-size="$w,$h" --screenshot="$PWD/../public/icons/startup-$1x$2@$3.png" "file://$PWD/icons.html?size=$w&tall=$h&dpr=$3&bg=101210&art=startup" >/dev/null 2>&1
done
