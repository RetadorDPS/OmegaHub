#!/bin/sh
# Asentar la cámara y el streaming con 90 actualizaciones. Los tres fotogramas
# comparados conservan el WebGL original del ensayo.
set -eu
testfile=$(mktemp tools/occ053.XXXXXX.mjs)
trap 'unlink "$testfile"' EXIT
sed -E "
 s|/usr/bin/google-chrome|${CHROME:-/usr/bin/chromium}|g
 s|localhost|127.0.0.1|g
 /await page.goto/i page.setDefaultNavigationTimeout(180000);page.setDefaultTimeout(180000);
 s/timeout: (30000|15000)/timeout: 180000/g
 /for .*i < 90;/i const raster=R.renderer.render;R.renderer.render=()=>{};
 /for .*i < 90;/a R.renderer.render=raster;
" tools/test-occlusion.mjs > "$testfile"
node "$testfile" "${1:-8}"
