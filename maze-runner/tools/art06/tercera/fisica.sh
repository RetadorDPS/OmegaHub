#!/usr/bin/env bash
# Aislar física, mapa y entrada cuando la máquina sólo tenga WebGL por CPU.
# Conserva las aserciones originales. No usar para medir FPS ni hacer fotos.
set -euo pipefail
export CHROME="${CHROME:-/usr/bin/chromium}"
export SCREEN_DIR="$(mktemp -d)"
node --input-type=module <<'JS'
import fs from 'node:fs'
const code=fs.readFileSync('tools/test-parkour.mjs','utf8')
  .replace("'/usr/bin/google-chrome'",'process.env.CHROME')
  .replaceAll("docs/fase5/m5b",process.env.SCREEN_DIR)
  .replace('const page = await browser.newPage();', 'const page = await browser.newPage(); page.setDefaultTimeout(240000);')
  .replace('timeout: 20000','timeout: 200000')
  .replace('timeout: 8000','timeout: 180000')
  .replace('await wait(400);',`
    await page.evaluate(() => { window.__maze.game.renderer.renderer.render = () => {}; });
    await page.waitForFunction(() => {
      const group = window.__maze.game.renderer.charGroup;
      let ready=false;
      group?.traverse(o=>{if(o.userData?.actor && o.userData.actions)ready=true});
      return ready;
    });
  `)
fs.writeFileSync(process.env.SCREEN_DIR+'/fisica.mjs',code)
JS
node --input-type=module < "$SCREEN_DIR/fisica.mjs"
