// Coste de render reproducible. Una lectura de un píxel fuerza terminar el trabajo de WebGL.
// Simulación pausada para comparar idénticas posiciones. No expresa los FPS de una partida.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const before = process.argv.includes('--antes');
const outputDir = process.env.OUT07 || 'docs/codex/arte-05/lote4/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 384 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(480000);
  await page.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto('http://127.0.0.1:' + ((before && process.env.PORT07) || (before ? 8454 : 8010)) + '/index.html?diagnostico05=1');
  await page.waitForFunction(() => window.__maze?.diagnostico05);
  await page.evaluate(async () => {
    const g = __maze.game;
    await g.startRun({
      name: 'Atalaya',
      seedMode: 'manual',
      seed: 4242,
      quality: 1,
      difficulty: 'normal',
      sound: false,
      cls: 'guerrero',
    });
    g.skipIntro(true);
    g.pause();
    g.isNight = false;
    g.cycleT = 250;
    g.player.flashOn = false;
    const r = g.renderer,
      render = r.render.bind(r);
    r.render = () => {};
    const gl = r.renderer.getContext(),
      buffer = new Uint8Array(4);
    window.measure054 = (x, y, dir, pitch, reset) => {
      Object.assign(g.player, { x, y, dir, pitch, z: 0, floor: 0, body: dir });
      if (reset) {
        r._camZ = 0;
        r._camPos = null;
        r._armDir = null;
        r._camD = undefined;
      }
      const begin = performance.now();
      r._dt = 1 / 30;
      render(g);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
      return {
        ms: performance.now() - begin,
        ...r.frameInfo,
        ...r.renderer.info.memory,
        lost: gl.isContextLost(),
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
      };
    };
  }, null);
  await page.waitForFunction(() =>
    ['brann', 'silas', 'mara', 'teo'].every((id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05),
  );
  if (process.env.OUT07 && !before) await page.waitForFunction(()=>__maze.game.renderer.charGroup.userData.art07);
  const rows = {};
  for (const [name, x, y, dir, pitch] of [
    ['fogata', 187, 199, 0.35, 0.09],
    ['puente', 201, 93, -Math.PI / 2, 0.27],
  ]) {
    const row = await page.evaluate(
      ([x, y, a, p]) => {
        const frames = [];
        for (let i = -4; i < 24; i++) {
          const t = Math.sin((i * Math.PI) / 6);
          const v = measure054(x, y, a + t * 0.48, p, i === -4);
          if (i >= 0) frames.push(v);
        }
        return frames;
      },
      [x, y, dir, pitch],
    );
    assert.ok(!row.some((x) => x.lost));
    const median = (k) => row.map((v) => v[k]).sort((a, b) => a - b)[11];
    rows[name] = {
      ms: median('ms'),
      calls: median('calls'),
      tris: median('tris'),
      p95: row.map((f) => f.ms).sort((a, b) => a - b)[22],
      row,
    };
    fs.writeFileSync(outputDir + (before ? 'antes-' : '') + 'tiempos.json', JSON.stringify(rows, null, 2));
    console.log(name, rows[name].ms, rows[name].calls, rows[name].tris);
  }
} finally {
  await browser.close();
}
