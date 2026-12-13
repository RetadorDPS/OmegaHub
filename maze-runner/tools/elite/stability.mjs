// Sesión sin bloqueo del reloj ni lecturas síncronas de GPU. Recoge los datos del panel del juego.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 400 }, hasTouch: true });
const url = process.env.URL03 || 'http://127.0.0.1:3003/';
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200));
});
try {
  await page.goto(url + '?q=0&day');
  await page.waitForFunction(() => window.lab03?.ready, null, { timeout: 60000 });
  await page.waitForLoadState('networkidle');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  const data = await page.evaluate(async () => {
    const a = lab03,
      samples = [];
    a.metrics.reset();
    let began = performance.now(),
      mark = began + 20000,
      swing = 0;
    await new Promise((resolve) => {
      function act(now) {
        if (a.t > swing) {
          a.duel.strike();
          swing = a.t + 0.28;
        }
        if (now >= mark) {
          samples.push({
            ...a.metrics.report(),
            horaSimulada: a.t,
            fase: a.duel.index,
            vida: a.duel.target.health,
            final: a.duel.final,
          });
          mark += 20000;
        }
        if (now - began >= 120000) resolve();
        else requestAnimationFrame(act);
      }
      requestAnimationFrame(act);
    });
    const raw = performance.getEntriesByType('resource');
    return {
      samples,
      files: raw
        .filter((x) => /\.(glb|jpg)$/.test(x.name))
        .map((x) => [new URL(x.name).pathname, x.decodedBodySize]),
    };
  });
  console.log(data.samples.at(-1), errors);
  assert.deepEqual(errors, []);
  assert.equal(data.samples.at(-1).pérdidas_WebGL, 0);
  fs.writeFileSync('docs/codex/elite-visual-03/continuo.json', JSON.stringify(data, null, 2) + '\n');
} finally {
  await browser.close();
}
