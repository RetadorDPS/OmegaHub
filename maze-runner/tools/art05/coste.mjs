import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const out = 'docs/codex/arte-05/' + (process.env.LOTE === '2' ? 'lote2/' : '') + 'coste.json';
try {
  const tab = await b.newPage({ viewport: { width: 432, height: 264 }, serviceWorkers: 'block' });
  const errors = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  await tab.addInitScript(() => (window.freeze04 = true));
  await tab.goto('http://127.0.0.1:8010/arte.html?id=a04.salvaje.01&q=0');
  await tab.waitForFunction(() => window.art04?.ready, null, { timeout: 120000 });
  const proof = await tab.evaluate(async () => {
    const r = art04.renderer,
      gl = r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const { connectVisual, prototypes } = await import('./art05/contratos.js');
    const anchors = {};
    for (const id in prototypes) {
      const model = await connectVisual(art04.registry.get(id));
      model.update({ time: 0.3, pose: 'ataque', x: 0, y: 0, z: 0, heading: 0 });
      const anchor = model.socket.getWorldPosition(art04.camera.position.clone()).toArray();
      if (!anchor.every(Number.isFinite)) throw Error(id);
      anchors[id] = anchor;
      model.release();
    }
    return {
      browser: navigator.userAgent,
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      anchors,
      rows: [],
    };
  });
  for (const [id, q, n] of [
    ['salvaje.01', 0, 48],
    ['bioma.01', 0, 72],
    ['bioma.07', 0, 48],
    ['guardian.02', 1, 48],
  ]) {
    const row = await tab.evaluate(
      async ([id, q, n]) => {
        const r = art04.renderer,
          gl = r.getContext(),
          pixel = new Uint8Array(4);
        let lost = 0;
        const loss = () => lost++;
        r.domElement.addEventListener('webglcontextlost', loss);
        const t0 = performance.now();
        await art04.show('a04.' + id, { q, pose: 1 });
        function render() {
          art04.draw(1 / 30);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        }
        render();
        const first = performance.now() - t0;
        await new Promise((resolve) => setTimeout(resolve, 300));
        for (let i = 0; i < 5; i++) render();
        const ms = [];
        let tri = 0,
          calls = 0;
        for (let i = 0; i < n; i++) {
          art04.input.z = i % 24 < 12 ? -1 : 1;
          const a = performance.now();
          render();
          ms.push(performance.now() - a);
          tri = Math.max(tri, r.info.render.triangles);
          calls = Math.max(calls, r.info.render.calls);
          if (i % 12 === 11) await new Promise((resolve) => setTimeout(resolve, 0));
        }
        r.domElement.removeEventListener('webglcontextlost', loss);
        ms.sort((a, b) => a - b);
        const p = (u) => ms[Math.ceil(n * u) - 1];
        return {
          id,
          q,
          n,
          first,
          px: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          tri,
          calls,
          memory: { ...r.info.memory },
          heap: performance.memory?.usedJSHeapSize ?? null,
          losses: lost,
          ms: [p(0.5), p(0.95), p(0.99)],
          seconds: ms.reduce((a, b) => a + b) / 1000,
          raw: ms,
        };
      },
      [id, q, n],
    );
    proof.rows.push(row);
    console.log(id, row.ms, row.tri, row.calls);
    fs.writeFileSync(out, JSON.stringify(proof));
    assert.equal(row.losses, 0);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
