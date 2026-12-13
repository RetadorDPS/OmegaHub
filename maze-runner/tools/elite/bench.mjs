// Cada pasada usa los mismos puntos y el mismo sol, con lectura GPU sincronizada.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 400 }, hasTouch: true });
const url = process.env.URL03 || 'http://127.0.0.1:8010/elite.html';
const out = 'docs/codex/elite-visual-03/medidas.json',
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200));
});
await page.addInitScript(() => (window.hold = true));
const results = [];
try {
  for (let [q, old, duel] of [
    [0, true, false],
    [0, false, false],
    [1, false, false],
    [2, false, false],
    [0, false, true],
  ]) {
    await page.goto(url + '?q=' + q + '&day&view=' + (duel ? 0 : 10) + (old ? '&old' : ''));
    await page.waitForFunction(() => window.lab03?.ready, null, { timeout: 90000 });
    const first = await page.evaluate(() => {
      const a = lab03,
        r = a.renderer,
        gl = r.getContext();
      a.draw(0.04);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      let pieces = 0,
        tri = 0;
      a.hero.obj.traverseVisible((o) => {
        if (o.isMesh) {
          pieces++;
          tri += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
        }
      });
      const raw = performance.getEntriesByType('resource');
      return {
        firstMs: Math.round(performance.now()),
        actor: { pieces, tri },
        renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        browser: navigator.userAgent,
        models: raw.filter((x) => x.name.endsWith('glb')).reduce((n, x) => n + x.decodedBodySize, 0),
        maps: raw.filter((x) => x.name.endsWith('jpg')).reduce((n, x) => n + x.decodedBodySize, 0),
        heap0: performance.memory.usedJSHeapSize,
      };
    });
    if (duel) {
      await page.keyboard.down('KeyW');
      await page.keyboard.down('ShiftLeft');
    }
    const data = await page.evaluate(async (duel) => {
      const a = lab03,
        r = a.renderer,
        gl = r.getContext(),
        buffer = new Uint8Array(4);
      const laps = [];
      a.metrics.reset();
      a.metrics.frame(performance.now());
      for (let k = 0; k < 3; k++) {
        const samples = [];
        if (duel) a.duel.reset();
        for (let i = 0; i < (duel ? 19 : 12); i++) {
          const now = performance.now();
          if (duel) {
            for (let j = 0; j < 20; j++) {
              if ((i * 20 + j) % 6 === 0) a.duel.strike();
              a.step(0.05);
            }
          } else {
            a.hero.obj.position.z = 8 - 15 * (1 - Math.cos((i * Math.PI) / 6)) * 0.5;
            a.hero.obj.position.x = 1.1 * Math.sin((i * Math.PI) / 6);
          }
          a.draw(duel ? 0 : 0.05);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
          a.metrics.frame(performance.now());
          samples.push([Math.round(performance.now() - now), r.info.render.calls, r.info.render.triangles]);
        }
        laps.push({
          samples,
          final: duel ? a.duel.final : undefined,
          heap: performance.memory.usedJSHeapSize,
          ...r.info.memory,
        });
      }
      return { laps, summary: a.metrics.report() };
    }, duel);
    console.log(
      q,
      old,
      duel,
      JSON.stringify(data.summary),
      data.laps.map((l) => l.final),
    );
    results.push({ q, old, duel, ...first, ...data });
    fs.writeFileSync(out, JSON.stringify(results, null, 2) + '\n');
    assert.deepEqual(errors, []);
    if (duel) assert(data.laps.every((l) => l.final === 'La esclusa queda libre'));
  }
} finally {
  await browser.close();
}
