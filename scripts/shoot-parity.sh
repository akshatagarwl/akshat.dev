#!/usr/bin/env bash
# Screenshot the same routes on two servers for visual parity checks: shoot-parity.sh <base-url> <prefix> [width height]
set -euo pipefail
base=$1 prefix=$2 width=${3:-1440} height=${4:-1000}
out="$(pwd)/.shots"
mkdir -p "$out"
agent-browser set viewport "$width" "$height" >/dev/null
for route in ${ROUTES:-/ /tv /qin /travels /travels/taiwan /travels/bali /does-not-exist}; do
  name=$(printf '%s' "$route" | tr '/' '_'); [ "$name" = "_" ] && name=_home
  agent-browser open "$base$route" >/dev/null
  agent-browser wait 3000 >/dev/null
  agent-browser screenshot --full "$out/${prefix}${name}-${width}.png" >/dev/null
done
