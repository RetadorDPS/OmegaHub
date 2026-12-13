import * as T from '../../vendor/three.module.js';
import { arsenal, registry } from '../../art04/registro.js';
import { forge } from '../../art04/forja.js';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Sólo geometría en Node. Las texturas se comprueban en el navegador.
T.TextureLoader.prototype.load = () => new T.Texture();
const out = {},
  hashes = new Set();
for (const d of arsenal) {
  const lod = [];
  for (const q of [0, 1, 2]) {
    const m = forge(d, q);
    let count = 0;
    const h = createHash('sha256');
    m.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      assert(p.array.every(Number.isFinite), d.id);
      h.update(p.array);
      count += p.count / 3;
    });
    const key = h.digest('hex');
    if (q === 0) {
      assert(!hashes.has(key), d.id);
      hashes.add(key);
    }
    if (m.userData.tension) {
      const [body, line] = m.children;
      const p = body.geometry.attributes.position;
      const before = p.array.slice();
      for (let draw of [0, 0.5, 1, 0]) {
        const hand = new T.Vector3(0.016, 0.14, 0.57);
        m.userData.tension(draw, hand);
        const pos = line.geometry.attributes.position;
        for (let end of [0, 2]) {
          const v = new T.Vector3().fromBufferAttribute(pos, end);
          let best = Infinity;
          for (let j = 0; j < p.count; j++)
            best = Math.min(best, v.distanceTo(new T.Vector3().fromBufferAttribute(p, j)));
          assert(best < 0.019, d.id + ' ' + best);
        }
        if (draw) assert(hand.distanceTo(new T.Vector3().fromBufferAttribute(pos, 1)) < 0.00001);
      }
      assert.deepEqual(p.array, before);
    }
    lod.push(count);
  }
  out[d.id] = lod;
}
console.log('Geometrías distintas', hashes.size);
fs.writeFileSync('docs/codex/arte-04/geometria.json', JSON.stringify(out, null, 2));
