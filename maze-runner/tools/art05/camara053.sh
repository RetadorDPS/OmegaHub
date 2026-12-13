#!/bin/sh
# Ensayo cinemático. Se ejecuta el renderer del juego incluida la oclusión.
# En los bucles de simulación sólo se omite la rasterización. Cada foto sí se dibuja.
set -eu
dest=$(mktemp -d)
testfile=$(mktemp tools/cam053.XXXXXX.mjs)
trap 'unlink "$testfile"' EXIT
sed -E "
 s|/usr/bin/google-chrome|${CHROME:-/usr/bin/chromium}|g
 s|docs/fase6|$dest|g
 s|localhost|127.0.0.1|g
 /await page.goto\(URL, /i page.setDefaultNavigationTimeout(180000);page.setDefaultTimeout(180000);
 s/timeout: (30000|15000|20000)/timeout: 180000/g
 /window.__fdt = 1 \\/ 30;/a window.raster05=R.renderer.render.bind(R.renderer);R.renderer.render=()=>{};
 /await page.screenshot/i\\  await page.evaluate(()=>{ const r=__maze.game.renderer;window.raster05(r.scene,r.camera) });
" tools/test-camara.mjs > "$testfile"
node "$testfile"
