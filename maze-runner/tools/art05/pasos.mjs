import { World } from '../../src/world.js';
import { survey } from '../../src/galerias3d.js';
import { remains } from '../../src/galerias.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rows = [];
for (const seed of [4242, 71, 120, 1234, 666, 93817, 31337, 123456789]) {
  const w = new World(seed),
    old = new World(seed, false);
  assert.deepEqual(w.grid, old.grid);
  const stable = ({ _st, ...data }) => data;
  assert.deepEqual(w.pk.feats.slice(0, old.pk.feats.length).map(stable), old.pk.feats.map(stable));
  assert.deepEqual(w.pop.allSpawns().slice(0, -3), old.pop.allSpawns());
  assert.deepEqual(
    w.pop.visitors.map((a) => a.spec),
    ['zorro', 'lince', 'oso'],
  );
  const day = survey(w).samples;
  for (let sid = 1; sid <= 8; sid++) w.reshuffleSector(sid, seed + 17);
  const night = survey(w).samples;
  for (let sid = 1; sid <= 8; sid++) {
    const count = (arr) => arr.filter((a) => a.dx != null && a.sector === sid).length;
    const sites = w.pk.sites.filter((a) => a.kind === remains[sid][0]);
    assert.ok(count(day) && count(night) && sites.length);
    let climb = 0,
      crawl = 0;
    for (const s of sites) {
      const parts = w.pk.feats.filter((f) => f.site === s.id);
      for (const f of parts) {
        for (let x = Math.floor(f.x0); x < f.x1; x++)
          for (let y = Math.floor(f.y0); y < f.y1; y++) assert.equal(w.grid[0][y * w.W + x], 0);
        const x = (f.x0 + f.x1) * 0.5,
          y = (f.y0 + f.y1) * 0.5;
        assert.ok(w.pk.blocked(0, x, y, 0.23, { who: 'player', z: 0 }));
        if (f.k === 'crawl') {
          assert.equal(w.pk.ceilAt(0, x, y, 0.28), f.h);
          assert.ok(!w.pk.blocked(0, x, y, 0.23, { who: 'player', z: 0, crouch: true }));
          assert.equal(f.piers.length, 2);
          for (const a of f.piers) {
            const u = (a.x1 + a.x0) * 0.5,
              v = (a.y1 + a.y0) * 0.5;
            const crawlCtx = { who: 'player', z: 0, crouch: true };
            assert.ok(w.pk.blocked(0, u, v, 0.28, { ...crawlCtx, px: x, py: y }));
            assert.ok(!w.pk.blocked(0, x, y, 0.28, { ...crawlCtx, px: u, py: v }));
            assert.ok(!w.pk.blocked(0, u, v, 0.28, { ...crawlCtx, z: f.top }));
            for (const who of ['npc', 'griever']) {
              assert.ok(w.pk.blocked(0, u, v, 0.23, { who }));
              assert.ok(!w.pk.blocked(0, x, y, 0.23, { who }));
            }
          }
          crawl++;
        }
        if (f.climb) climb++;
      }
      for (const sign of [-1, 1])
        for (let u = -2.51; u < 2.6; u += 0.18) {
          assert.ok(!w.pk.blocked(0, s.x + u, s.y + 2.56 * sign, 0.28, { who: 'player', z: 0 }));
          assert.ok(!w.pk.blocked(0, s.x + 2.56 * sign, s.y + u, 0.28, { who: 'player', z: 0 }));
        }
    }
    rows.push({ seed, sid, day: count(day), night: count(night), sites: sites.length, climb, crawl });
  }
  console.log(seed, 'ok');
}
fs.writeFileSync('docs/codex/arte-05/lote3/pasos.json', JSON.stringify(rows, null, 2));
