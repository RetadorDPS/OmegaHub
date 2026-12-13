import { World } from '../../src/world.js';
import { survey } from '../../src/galerias3d.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const result = [];
for (const seed of [4242, 71, 120, 1234, 666, 93817, 31337, 123456789]) {
  const w = new World(seed);
  const sites = w.pk.sites.filter((x) => ['dovela_caida', 'tuberia_rota'].includes(x.kind));
  const verify = () => {
    const modules = survey(w).samples;
    for (const a of modules) {
      assert.equal(w.regionAt(0, a.x, a.z), a.sector);
      assert.equal(w.grid[0][a.z * w.W + a.x], 0);
    }
    for (const site of sites) {
      const parts = w.pk.feats.filter((x) => x.site === site.id);
      assert.equal(parts.length, 3);
      for (const f of parts) {
        for (let x = Math.floor(f.x0); x < f.x1; x++)
          for (let y = Math.floor(f.y0); y < f.y1; y++) assert.equal(w.grid[0][y * w.W + x], 0);
        const x = (f.x0 + f.x1) * 0.5,
          y = (f.y0 + f.y1) * 0.5;
        assert.equal(w.pk.groundAt(0, x, y, f.h), f.h);
        assert.equal(w.pk.blocked(0, x, y, 0.21, { who: 'player', z: f.h }), false);
      }
      const f = parts[0],
        x = (f.x0 + f.x1) * 0.5,
        y = (f.y0 + f.y1) * 0.5;
      const dx = f.x1 - f.x0 < 1 ? 1 : 0,
        dy = 1 - dx;
      const action = w.pk.probe(
        0,
        x - 1.17 * dx,
        y - 1.17 * dy,
        dx,
        dy,
        0,
        (x, y) => !w.circleBlocked(0, x, y, 0.28),
      );
      assert.equal(action?.act, 'vault');
      assert.equal(action.ft.id, f.id);
      assert.equal(w.pk.blocked(0, x, y, 0.21, { who: 'player', z: 0 }), true);
    }
    return [1, 2].map((n) => modules.filter((a) => a.sector === n).length);
  };
  assert.ok(sites.length > 1);
  const day = verify();
  for (const n of [1, 2]) w.reshuffleSector(n, seed + 17);
  const night = verify();
  result.push({ seed, sites: sites.length, day, night });
}
fs.writeFileSync('docs/codex/arte-05/lote2/sectores.json', JSON.stringify(result, null, 2));
console.table(result);
