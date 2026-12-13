import { World } from '../../src/world.js';
import { fronts } from '../../src/hitos.js';
import { remains } from '../../src/galerias.js';
import fs from 'node:fs';
const f = 'docs/codex/arte-05/lote3/ruta.json',
  route = JSON.parse(fs.readFileSync(f));
const w = new World(4242);
for (let n = 1; n <= 8; n++) {
  const a = fronts(
    w,
    w.blocks.find((b) => b.sector === n),
  );
  console.log(n, a.length, w.pk.sites.filter((s) => s.kind === remains[n][0]).length);
  const { x, z, dx, dz } = a.find(({ x, z, dx, dz }) =>
    Array.from({ length: 11 }, (_, i) => i).every(
      (i) => !w.circleBlocked(0, x - i * dx, z - i * dz, 0.32) && !w.pk.solidAt(0, x - i * dx, z - i * dz, 0.3),
    ),
  );
  route['s' + n] = [x - 2.5 * dx + 1.26 * dz, z - 2.5 * dz - 1.26 * dx, Math.atan2(dz, dx) + 0.051, 0.706];
}
fs.writeFileSync(f, JSON.stringify(route, null, 2));
