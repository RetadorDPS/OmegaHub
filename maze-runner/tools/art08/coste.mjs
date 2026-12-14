import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 544, height: 326 }, serviceWorkers: 'block' });
  page.on('pageerror', console.error);
  page.setDefaultTimeout(180000);
  await page.goto('http://127.0.0.1:8108/umbria.html?qa08=1');
  await page.waitForFunction(() => window.lab?.v.obj.userData.art07);
  const series = await page.evaluate(async () => {
    const { at, r, p, s, advance, g, load } = lab,
      gl = r.getContext(),
      buffer = new Uint8Array(4);
    const T = await import('./vendor/three.module.js');
    const measure = () =>
      performance
        .getEntriesByType('resource')
        .map((e) => [e.name.replace(location.origin, ''), e.encodedBodySize]);
    const initial = measure();
    const results = {};
    await Promise.all(g.enemies.map(load));
    const actors = [];
    const { wild05 } = await import('./src/faunaOrganica.js');
    const flash = new T.Color();
    for (const [name, x, z] of [
      ['galería', 0, 0],
      ['refugio', 0, 8],
      ['jardín', 15, -11.6],
      ['basílica', 0, -37],
      ['manada', 0, 8],
      ['asalto', 0, -14.9],
    ]) {
      p.gate = name === 'basílica';
      if (name === 'manada') {
        for (const [i, spec] of ['lobo', 'jabali', 'zorro', 'lince', 'oso'].entries()) {
          const a = await wild05(spec);
          a.obj.position.set(-1.75 + i * 0.83, 0, 6.6 - i * 0.91);
          s.add(a.obj);
          actors.push(a);
        }
      }
      if (name === 'asalto') {
        // Ensayo sintético. Reunir tres IA sin modificar las posiciones del sector jugable.
        for (const a of actors.splice(0)) s.remove(a.obj);
        for (const [type, u, v] of [
          ['lobo', -1.6, -16.2],
          ['jabali', 0.15, -18.3],
          ['forajido', 1.8, -16.1],
        ]) {
          const e = g.enemies.find((a) => a.type === type);
          Object.assign(e, { x: u, z: v, cool: 0, warn: null });
        }
        lab.equipClass(p, 'Guerrero');
        g.input.attack = true;
      }
      await at(x, z);
      const row = [];
      for (let i = -4; i < 24; i++) {
        const t = Math.sin((i * Math.PI) / 6);
        const start = performance.now();
        g.input.yaw = t * 0.48;
        for (const a of actors)
          a.update({}, (i + 4) / 30, 0.04, 0, 0, 0, flash, a.obj.position.distanceTo(lab.c.position));
        advance(1 / 30);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
        const ms = performance.now() - start;
        if (i < 0) continue;
        const mats = new Set(),
          geom = new Set(),
          tex = new Set(),
          frustum = new T.Frustum().setFromProjectionMatrix(
            new T.Matrix4().multiplyMatrices(lab.c.projectionMatrix, lab.c.matrixWorldInverse),
          );
        s.traverseVisible((o) => {
          if (!o.isMesh || (o.frustumCulled && !frustum.intersectsObject(o))) return;
          geom.add(o.geometry);
          for (const m of [o.material].flat()) {
            mats.add(m);
            for (const a of Object.values(m)) if (a?.isTexture) tex.add(a);
            for (const a of Object.values(m.uniforms || {})) if (a.value?.isTexture) tex.add(a.value);
          }
        });
        let bytes = 0;
        for (const g of geom)
          for (const a of [...Object.values(g.attributes), g.index])
            if (a) bytes += a.array?.byteLength || a.data?.array.byteLength || 0;
        const imageBytes = [...tex].reduce(
          (n, t) =>
            n +
            (t.image?.width || 0) *
              (t.image?.height || 0) *
              (t.format === T.RedFormat ? 1 : 4) *
              (t.generateMipmaps ? 4 / 3 : 1),
          0,
        );
        row.push({
          ms,
          calls: r.info.render.calls,
          tris: r.info.render.triangles,
          mats: mats.size,
          images: tex.size,
          bytes,
          imageBytes,
          ...r.info.memory,
          lost: gl.isContextLost(),
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
        });
      }
      const stat = (k, i = 11) => row.map((r) => r[k]).sort((a, b) => a - b)[i];
      results[name] = {
        ...Object.fromEntries(
          ['ms', 'calls', 'tris', 'mats', 'images', 'bytes', 'imageBytes', 'textures'].map((k) => [
            k,
            stat(k),
          ]),
        ),
        p95: stat('ms', 22),
        max: stat('ms', 23),
        row,
      };
    }
    return {
      ready: performance.getEntriesByName('umbria-lista')[0].startTime,
      initial,
      full: measure(),
      results,
    };
  });
  for (const [k, { row, ...v }] of Object.entries(series.results)) {
    assert(row.length === 24 && !row.some((v) => v.lost || v.width !== 544 || v.height !== 326));
    console.log(k, v.ms, v.p95, v.tris, v.calls);
  }
  fs.writeFileSync('docs/codex/arte-08/coste.json', JSON.stringify(series, null, 2));
} finally {
  await browser.close();
}
