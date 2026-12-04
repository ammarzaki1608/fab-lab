#!/usr/bin/env sh
# Rebuild vendor/three/fab-three.min.js from npm three.js. Run from the repo root.
# Bump THREE_VERSION, run this, and commit the new bundle and LICENSE.
set -e
THREE_VERSION=0.187.0
TMP=$(mktemp -d)
cp tools/three-entry.js "$TMP/entry.js"
( cd "$TMP" && npm init -y >/dev/null && npm i --silent three@$THREE_VERSION esbuild@0.24 )
"$TMP/node_modules/.bin/esbuild" "$TMP/entry.js" --bundle --minify --format=iife \
  --global-name=FabTHREE --target=es2019 --legal-comments=none \
  --banner:js="/* three.js ${THREE_VERSION} (MIT, see LICENSE) — bundled subset for Fab Lab */" \
  --outfile=vendor/three/fab-three.min.js
cp "$TMP/node_modules/three/LICENSE" vendor/three/LICENSE
rm -rf "$TMP"
echo "built vendor/three/fab-three.min.js"
