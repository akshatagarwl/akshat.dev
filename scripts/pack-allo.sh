#!/usr/bin/env bash
# Rebuilds the site's Allo subset with Allo's own packer (https://allo.joshpuckett.me/configure).
# The page offers one roundness or all of them; its /api/pack endpoint also takes a range,
# so this keeps only what the site uses:
#   ROND 45 (text) to 70 (headings), weights 400–900 (Regular to Black), optical size 9–32 (font-optical-sizing: auto),
#   Basic Latin, Latin-1, typographic punctuation and arrows, calt and tnum (kern is always kept),
#   and a 400 oblique. Characters outside the subset fall back to the bundled Fontsource faces.
# Usage: scripts/pack-allo.sh   (then run bun run render:og, check, build and test)
set -euo pipefail
cd "$(dirname "$0")/.."

unicodes='U+0000-007F, U+00A0-00FF, U+02BC, U+02C4-02C5, U+02DD, U+02EE, U+2000-206F, U+2190-21FF'
request=$(jq -cn --arg unicodes "$unicodes" '{
  fonts: [{ stem: "AlloVariable", axes: { wght: [400, 900], ROND: [45, 70], opsz: [9, 32] }, weight: null }],
  obliques: ["Regular"], unicodes: $unicodes, features: ["calt", "tnum"], defaults: [], formats: ["woff2"], css: ""
}')

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl -fsS -X POST https://allo.joshpuckett.me/api/pack -H 'content-type: application/json' -d "$request" -o "$work/allo.zip"
unzip -q "$work/allo.zip" -d "$work"

mkdir -p src/fonts/allo
cp "$work/Allo/fonts/AlloVariable.woff2" src/fonts/allo/AlloVariable.woff2
cp "$work/Allo/fonts/Allo-RegularOblique.woff2" src/fonts/allo/Allo-Oblique.woff2
cp "$work/Allo/OFL.txt" public/licenses/allo.txt
chmod 644 src/fonts/allo/*.woff2 public/licenses/allo.txt
ls -l src/fonts/allo
