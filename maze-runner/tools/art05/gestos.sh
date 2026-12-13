#!/bin/sh
# Aislar el reloj de punteros de una GPU emulada lenta. Sin alterar el juego publicado.
set -eu
dir=$(mktemp -d)
testfile=$(mktemp tools/mapa05.XXXXXX.mjs)
trap 'unlink "$testfile"' EXIT
sed -E "
 s|/usr/bin/google-chrome|${CHROME:-/usr/bin/chromium}|g
 s|docs/fase5/m5b|$dir|g
 s|localhost|127.0.0.1|
 /await page.goto/i page.setDefaultNavigationTimeout(180000);page.setDefaultTimeout(180000);
 /await page.waitForNavigation/d
 s/timeout: [0-9]+/timeout: 200000/g
 /const anim = await page.evaluate/i await page.waitForFunction(()=>window.__maze.game.renderer.charGroup?.userData.actor,{timeout:180000});
 /const cdp = await page.target/i await page.evaluate(()=>{const r=window.__maze.game.renderer;window.draw05=r.render;r.render=()=>{}});
 /const dead = await page.evaluate/i await page.evaluate(()=>{window.__maze.game.renderer.render=window.draw05});
" tools/test-parkour.mjs > "$testfile"
node "$testfile"
