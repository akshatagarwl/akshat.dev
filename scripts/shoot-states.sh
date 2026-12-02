#!/usr/bin/env bash
# Screenshot interactive map states (popup, dialog, in-map video) on a server: shoot-states.sh <base-url> <prefix>
set -euo pipefail
base=$1 prefix=$2 out="$(pwd)/.shots"
mkdir -p "$out"
agent-browser set viewport 1440 1000 >/dev/null
ready() { agent-browser open "$1" >/dev/null; agent-browser wait --fn "document.querySelector('.trip-map')?.dataset.renderer === 'maplibre'" >/dev/null; agent-browser wait 1500 >/dev/null; }
ready "$base/travels/bali"
agent-browser click '.map-exact-pin' >/dev/null; agent-browser wait 1200 >/dev/null
agent-browser screenshot "$out/${prefix}state-popup.png" >/dev/null
agent-browser focus '.map-strip-card[data-media-id="bali-mountain"]' >/dev/null
agent-browser press Enter >/dev/null; agent-browser wait 900 >/dev/null
agent-browser screenshot "$out/${prefix}state-selected.png" >/dev/null
agent-browser press Enter >/dev/null; agent-browser wait 1200 >/dev/null
agent-browser screenshot "$out/${prefix}state-dialog.png" >/dev/null
ready "$base/travels/taiwan"
video=$(agent-browser eval "document.querySelector('.map-strip-card[data-kind=video]')?.dataset.mediaId" | tr -d '"')
agent-browser focus ".map-strip-card[data-media-id=\"$video\"]" >/dev/null
agent-browser press Enter >/dev/null; agent-browser wait 900 >/dev/null
agent-browser press Enter >/dev/null; agent-browser wait 1500 >/dev/null
agent-browser screenshot "$out/${prefix}state-video.png" >/dev/null
