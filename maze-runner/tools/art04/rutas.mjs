import { chromium } from 'playwright-core';
import fs from 'node:fs';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const out = 'docs/codex/arte-04/';
try {
  const p = await b.newPage({ viewport: { width: 520, height: 340 }, hasTouch: true });
  p.on('pageerror', console.error);
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 320));
  });
  await p.addInitScript(() => (window.freeze04 = true));
  await p.goto('http://127.0.0.1:8010/arte.html?id=a04.bioma.01&q=0');
  await p.waitForFunction(() => window.art04?.ready, null, { timeout: 90000 });
  const modules = await p.evaluate(async () => {
    const { land } = await import('./art04/mundos.js');
    const { dispose } = await import('./art04/taller.js');
    const { zones, camps, halls } = await import('./art04/registro.js');
    const result = {};
    for (const d of [...zones, ...camps, ...halls]) {
      const a = await land(d, 0, true),
        c = art04.camera;
      let t = 0;
      const step = (x, z, jump = false, duck = false) => {
        a.drive(1 / 60, (t += 1 / 60), c, { x, z, jump, duck, hit: false }, 0, 0.09, 1);
        if (!c.position.toArray().every(Number.isFinite)) throw Error(d.id + ' cámara');
      };
      if (d.category === 'bioma') {
        for (let i = 0; i < 140; i++) step(0, -1);
        if (a.p.z < 4.6 || a.p.z > 4.8) throw Error(d.id + ' choque ' + a.p.z);
        step(0, -1, true);
        for (let i = 0; i < 91; i++) step(0, -1);
        if (a.p.z > 3.32 || a.p.y > 0.24) throw Error(d.id + ' salto ' + JSON.stringify(a.p));
        Object.assign(a.p, { x: 5.4, z: 2.1, y: 0 });
        for (let i = 0; i < 45; i++) step(0, -1);
        if (a.p.z < 1.23) throw Error(d.id + ' techo');
        for (let i = 0; i < 137; i++) step(0, -1, false, true);
        if (a.p.z > -0.9) throw Error(d.id + ' agacharse');
        Object.assign(a.p, { x: -4.8, z: 4.4, y: 0 });
        for (let i = 0; i < 120; i++) step(0, -1);
        if (a.p.y < 1.54) throw Error(d.id + ' gradas ' + a.p.y);
      } else if (d.category === 'camara') {
        for (let i = 0; i < 6; i++) {
          a.gate(i);
          for (let j = 0; j < 100; j++) step(0, 0);
          if (a.free(0, -12, 0) !== i >= 3) throw Error(d.id + ' puerta ' + i);
        }
      } else for (let j = 0; j < 160; j++) step(0, -1);
      let tri = 0,
        meshes = 0;
      a.obj.traverseVisible((o) => {
        if (o.isMesh) {
          meshes++;
          tri += ((o.geometry.index || o.geometry.attributes.position).count / 3) * (o.count || 1);
        }
      });
      result[d.id] = { tri, meshes, modules: a.modules };
      dispose(a.obj);
    }
    return result;
  });
  console.log('rutas', Object.keys(modules).length);
  fs.writeFileSync(out + 'modulos.json', JSON.stringify(modules, null, 1));
  await p.locator('#run').tap();
  if (!(await p.evaluate(() => art04.input.run))) throw Error('control táctil');
  if (process.argv.includes('--solo-rutas')) {
    await b.close();
    process.exit(0);
  }
  const report = [];
  for (const q of process.argv.includes('--movil') ? [0] : [0, 1, 2]) {
    const row = await p.evaluate(async (q) => {
      let a = art04,
        r = a.renderer,
        start = performance.now();
      await a.show('a04.bioma.02', { q });
      let load = performance.now() - start;
      const stamps = [],
        tris = [],
        calls = [];
      const gc = r.getContext();
      for (let n = 0; n < 64; n++) {
        const f = n % 32;
        a.input.run = false;
        a.input.z = f < 16 ? -1 : 1;
        a.input.hit = f === 2;
        let u = performance.now();
        a.draw(0.04);
        gc.readPixels(0, 0, 1, 1, gc.RGBA, gc.UNSIGNED_BYTE, new Uint8Array(4));
        if (n >= 4) stamps.push(performance.now() - u);
        tris.push(r.info.render.triangles);
        calls.push(r.info.render.calls);
        await new Promise(requestAnimationFrame);
      }
      stamps.sort((a, b) => a - b);
      const ext = gc.getExtension('WEBGL_debug_renderer_info');
      return {
        q,
        renderer: ext && gc.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        load,
        frames: stamps.length,
        medianMs: stamps[30],
        p95Ms: stamps[56],
        medianFPS: 1000 / stamps[30],
        tris: Math.max(...tris),
        calls: Math.max(...calls),
        gpu: r.info.memory,
        heap: performance.memory?.usedJSHeapSize,
        width: r.domElement.width,
        height: r.domElement.height,
        elapsed: performance.now() - start,
        lost: gc.isContextLost(),
        transfer: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0),
      };
    }, q);
    console.log(row);
    report.push(row);
    fs.writeFileSync(
      out + (process.argv.includes('--movil') ? 'movil.json' : 'rendimiento.json'),
      JSON.stringify(report, null, 2),
    );
  }
} finally {
  await b.close();
}
