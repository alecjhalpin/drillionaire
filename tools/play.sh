#!/bin/bash
# Plays the compiled app on GitHub's simulated iPhone. Started by .github/workflows/ios.yml: tools/play.sh play|ads
#   play: a new player (first dig, privacy questions, upgrade, shop, restart), then the ads part.
#   ads:  a returning player who has already answered the privacy questions: banner, refuel video, a tap on the banner.
set -euo pipefail
OUT="$RUNNER_TEMP/play"; mkdir -p "$OUT"; bad=0
PHONE=$(cat "$RUNNER_TEMP/phone"); APP="$RUNNER_TEMP/dd/Build/Products/Release-iphonesimulator/App.app"; ID="$(node -p 'require("./capacitor.config.json").appId')"
export TEST_RUNNER_PLAY_OUT="$OUT" TEST_RUNNER_GAME_ID="$ID"
cp ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved "$OUT/" || true

limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
restart() { xcrun simctl shutdown "$PHONE" || true; xcrun simctl boot "$PHONE" || true; limit 600 xcrun simctl bootstatus "$PHONE" -b > /dev/null || true; sleep 120; }
run() { limit 1020 xcodebuild test-without-building -project ios/PlayTest/PlayTest.xcodeproj -scheme PlayTest -only-testing:"PlayTest/PlayTest/$1" -destination "id=$PHONE" -derivedDataPath "$RUNNER_TEMP/pt" -collect-test-diagnostics never 2>&1 | tee "$RUNNER_TEMP/$1.log"; }
# A second go only when the test never began, which means the phone was not ready. A real failure is not retried.
play() {
  run "$1" && return
  if grep -q "Test Case.*started" "$RUNNER_TEMP/$1.log"; then bad=1; return; fi
  echo "PLAYTEST $1 never started, restarting the phone and trying once more"; restart; run "$1" || bad=1
}

if [ "$1" = play ]; then
  play testPlay
  xcrun simctl uninstall "$PHONE" "$ID"; xcrun simctl install "$PHONE" "$APP"
fi

# A saved game with three digs behind it, so the banner is due.
python3 - "$(xcrun simctl get_app_container "$PHONE" "$ID" data)/Library/Preferences/$ID.plist" <<'PY'
import json, os, plistlib, sys, time
save = dict(v=1, coins=900, gems=40, planet=0, up=dict(fuel=0, power=1, value=1, magnet=1, crew=0, luck=0), best=80, bestHaul=400, runs=3, layersSeen=2, playSec=0, relics={}, drills=["rusty"], drill="rusty", lastSeen=int(time.time() * 1000))
os.makedirs(os.path.dirname(sys.argv[1]), exist_ok=True); plistlib.dump({"CapacitorStorage.drillionaire.save.v1": json.dumps(save)}, open(sys.argv[1], "wb"))
PY
# Apple's tracking question already answered with Allow, on this throwaway phone only. The new-player test covers the question itself.
TCC="$HOME/Library/Developer/CoreSimulator/Devices/$PHONE/data/Library/TCC/TCC.db"
sqlite3 "$TCC" "INSERT OR REPLACE INTO access(service,client,client_type,auth_value,auth_reason,auth_version,flags) VALUES('kTCCServiceUserTracking','$ID',0,2,2,1,0);" && echo "PLAYTEST tracking question answered in advance" || echo "PLAYTEST could not answer the tracking question in advance"

# First just open the game and watch, with nothing else running. Whatever Google's code prints goes into the log.
SIMCTL_CHILD_OS_ACTIVITY_DT_MODE=1 limit 400 xcrun simctl launch --console-pty "$PHONE" "$ID" > "$RUNNER_TEMP/app.log" 2>&1 & APP_PID=$!
for t in 30 60 90 150 210; do sleep $((t - ${last:-0})); last=$t; limit 60 xcrun simctl io "$PHONE" screenshot "$OUT/0-opened-$t.png" > /dev/null 2>&1 || echo "PLAYTEST no screenshot at $t"; done
limit 60 xcrun simctl terminate "$PHONE" "$ID" || true; kill "$APP_PID" 2> /dev/null || true; wait "$APP_PID" 2> /dev/null || true
echo "PHONE lines printed: $(wc -l < "$RUNNER_TEMP/app.log")"
{ grep -aiE 'google|admob|banner|reward|interstitial|terminat|fail|error|JS' "$RUNNER_TEMP/app.log" || true; } | cut -c1-330 | head -150 | sed 's/^/PHONE /'

play testVideo
play testBanner
exit $bad
