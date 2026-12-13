import { World, T } from '../../src/world.js';
import { Navigation } from '../../src/ai/nav.js';
import { layout054 } from '../../src/recintos.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const stats = [];
for (const [resume, solo, expected] of [
  [null, true, 1],
  [null, false, 0],
  [{}, true, 0],
  [{ wx: { art053: true } }, true, 0],
  [{ wx: { art053: true, courts: 1 } }, true, 1],
  [{ wx: { art053: true, courts: 1 } }, false, 0],
]) {
  assert.equal(layout054(resume, solo), expected);
}
for (const seed of [4242, 71, 120, 1234, 666, 93817, 31337, 123456789]) {
  const w = new World(seed, true, 1),
    base = new World(seed, true),
    nav = new Navigation(w);
  assert.equal(w.courts.length, 8, 'Semilla ' + seed);
  assert.deepEqual(w.doors, base.doors);
  assert.deepEqual(w.gates, base.gates);
  assert.deepEqual(w.pop.allSpawns(), base.pop.allSpawns());
  assert.deepEqual(w.grid[1], base.grid[1]);
  assert.equal(w.pk.caches.length, base.pk.caches.length);
  const geometry = () => {
    let delta = 0;
    for (let i = 0; i < w.grid[0].length; i++)
      if (w.grid[0][i] !== base.grid[0][i]) {
        assert.equal(base.grid[0][i], T.WALL);
        assert.equal(w.grid[0][i], T.FLOOR);
        assert.equal(w.region[0][i], base.region[0][i]);
        delta++;
      }
    nav.frame();
    for (const a of w.courts) {
      for (const { k, l } of a.cells) {
        const x = (k % w.W) + 3,
          z = Math.floor(k / w.W) + 3;
        assert.equal(w.lgrid[0][l], 0);
        assert.ok(!w.circleBlocked(0, x, z, 0.27), 'ocupada ' + [seed, a.sid, x, z]);
        const path = nav.find(0, a.x, a.z, x, z, { force: true, raw: true });
        assert.ok(path, 'sin ruta ' + [seed, a.sid, x, z]);
        let u = a.x,
          v = a.z;
        for (const to of path) {
          const n = Math.ceil(Math.hypot(u - to.x, v - to.y) * 4);
          for (let j = 1; j <= n; j++) {
            const px = u + ((to.x - u) * j) / n,
              py = v + ((to.y - v) * j) / n;
            assert.ok(
              !w.pk.blocked(0, px, py, 0.27, { who: 'griever', v: 'comun' }),
              'A* atraviesa apoyo ' + [seed, a.sid, px, py],
            );
          }
          u = to.x;
          v = to.y;
        }
      }
    }
    return delta;
  };
  for (const a of w.courts.slice().filter((r) => r.sid <= 2)) {
    const x = a.x - (a.sid === 2 ? 3 : 0),
      y = a.z - (a.sid === 1 ? 3 : 0);
    assert.equal(w.pk.ceilAt(0, x, y, 0.3, 0), 2.77);
    assert.equal(w.pk.groundAt(0, x, y, 0), 0);
    assert.equal(w.pk.ceilAt(0, x, y, 0.3, 3.24), Infinity);
    assert.equal(w.pk.groundAt(0, x, y, 3.24), 3.24);
  }
  const area = geometry();
  for (let sid = 1; sid <= 8; sid++) {
    w.reshuffleSector(sid, seed + 57);
    base.reshuffleSector(sid, seed + 57);
  }
  const night = geometry();
  stats.push({ seed, area, night, rooms: w.courts.map((a) => [a.id, a.x, a.z, a.gain]) });
  console.log(seed, area, night);
}
fs.writeFileSync('docs/codex/arte-05/lote4/topologia.json', JSON.stringify(stats, null, 2));
