import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 450 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  const url = process.env.LAB_URL || 'http://127.0.0.1:8010/visual-lab.html';
  await page.goto(url);
  await page.waitForFunction(() => window.initialized, null, { timeout: 60000 });
  console.log(
    await page.evaluate(() => {
      window.hold = true;
      return {
        version: navigator.userAgent,
        init: Math.round(performance.now()),
        jsHeap: performance.memory?.usedJSHeapSize,
      };
    }),
  );
  for (const state of [
    { old: true },
    {},
    { cat: 3, index: 0 },
    { cat: 4, index: 0 },
    ...[0, 1, 2].map((quality) => ({ cat: 5, index: 2, quality })),
  ]) {
    const row = await page.evaluate(async (state) => {
      const r = lab.renderer,
        gl = r.getContext(),
        buffer = new Uint8Array(4);
      const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
      const start = performance.now();
      await lab.build(state);
      lab.draw(0.016);
      flush();
      const cold = performance.now() - start;
      const frame = performance.now();
      const n = 6;
      for (let j = 0; j < n; j++) {
        lab.draw(1 / 30);
        flush();
      }
      const time = (performance.now() - frame) / n;
      const { triangles, calls } = r.info.render;
      return {
        cold: Math.round(cold),
        ms: Math.round(time),
        fps: +(1000 / time).toFixed(2),
        triangles,
        calls,
        ...r.info.memory,
        heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
      };
    }, state);
    console.log(JSON.stringify({ state, ...row }));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
