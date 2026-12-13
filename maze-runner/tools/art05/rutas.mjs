import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { sample05 } from '../../src/diagnostico05.js';
const meter = sample05();
for (let i = 0; i < 18003; i++) {
  if (i === 210) {
    meter.pause();
    meter.lost();
  }
  meter.frame((1000 * i) / 30, 'simulada', { calls: 21, tris: 87 });
}
const report = meter.report();
assert.ok(report.complete && report.contextLosses === 1 && Math.abs(report.fpsMedian - 30) < 0.01);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const tab = await browser.newPage();
  tab.on('pageerror', console.error);
  await tab.goto('http://127.0.0.1:8010/styles.css');
  const results = await tab.evaluate(async () => {
    const { land } = await import('./art04/mundos.js');
    const { zones } = await import('./art04/registro.js');
    const { routes } = await import('./art05/suelos.js');
    const { dispose } = await import('./art04/taller.js');
    const T = await import('./vendor/three.module.js');
    const camera = new T.PerspectiveCamera(52, 0.58, 0.012, 156);
    let results = [];
    for (const zone of zones) {
      const a = await land(zone, 0),
        [x, z] = routes[zone.i][2];
      const start = { x: 0, z: 8, y: 0, prev: null },
        queue = [start],
        seen = new Set(['0,8']);
      let path = [];
      for (let i = 0; i < queue.length; i++) {
        const cur = queue[i];
        if (Math.hypot(cur.x - x, cur.z - z) < 1.9) {
          for (let u = cur; u.prev; u = u.prev) path.unshift(u);
          break;
        }
        for (const [dx, dz] of [
          [0, -0.5],
          [-0.5, 0],
          [0.5, 0],
          [0, 0.5],
        ]) {
          const X = cur.x + dx,
            Z = cur.z + dz,
            key = X + ',' + Z;
          if (seen.has(key) || Math.abs(X) > 9 || Z < -18 || Z > 13) continue;
          if (!a.free(X, Z, cur.y) || !a.free(X - dx / 2, Z - dz / 2, cur.y)) continue;
          const Y = a.pk.groundAt(0, X, Z, cur.y);
          if (cur.y - Y > 0.42) continue;
          seen.add(key);
          queue.push({ x: X, z: Z, y: Y, prev: cur });
        }
      }
      let t = 0,
        steps = 0,
        maxY = 0;
      for (const p of path) {
        for (let j = 0; j < 20; j++) {
          const dx = p.x - a.p.x,
            dz = p.z - a.p.z;
          if (Math.hypot(dx, dz) < 0.001) break;
          const dt = 1 / 60;
          a.drive(dt, (t += dt), camera, { x: dx / (2.86 * dt), z: dz / (2.86 * dt) }, 0, 0.15, 1);
          steps++;
          maxY = Math.max(maxY, a.p.y);
          if (!camera.position.toArray().every(Number.isFinite)) throw Error('Cámara ' + zone.id);
        }
        if (Math.hypot(p.x - a.p.x, p.z - a.p.z) > 0.02) break;
      }
      let tri = 0,
        meshes = 0;
      a.obj.traverse((o) => {
        if (o.isMesh) {
          meshes++;
          tri +=
            ((o.geometry.index?.count || o.geometry.attributes.position.count) / 3) *
            (o.isInstancedMesh ? o.count : 1);
        }
      });
      const r = {
        id: zone.id,
        modules: a.modules.length,
        tri,
        meshes,
        steps,
        maxY,
        end: [a.p.x, a.p.z],
        arrived: Math.hypot(a.p.x - x, a.p.z - z) < 1.91,
        path: path.map((p) => [p.x, p.z, p.y]),
      };
      results.push(r);
      a.dispose?.();
      dispose(a.obj);
    }
    return results;
  });
  fs.writeFileSync('docs/codex/arte-05/rutas.json', JSON.stringify(results));
  for (const { path, ...r } of results) console.log(JSON.stringify(r));
  assert.ok(results.length === 8 && results.every((r) => r.arrived));
} finally {
  await browser.close();
}
