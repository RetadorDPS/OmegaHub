import { buildWallMask } from '../../src/wallshade.js';
import { T } from '../../src/world.js';
import assert from 'node:assert/strict';
const W = 750,
  H = 618;
let seed = 4242;
const g = Uint8Array.from({ length: W * H }, () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % 6 < 2 ? T.WALL : T.FLOOR,
);
const world = { W, H, grid: [g] };
function bench(fn) {
  const samples = [];
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    const t = fn(world, 0);
    if (i >= 3) samples.push(performance.now() - start);
    t.dispose();
  }
  return samples.sort((a, b) => a - b)[8];
}
if (process.env.BASE) {
  const baseline = await import(process.env.BASE + '/src/wallshade.js');
  const before = baseline.buildWallMask(world, 0),
    after = buildWallMask(world, 0);
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const i = y * W + x;
      assert.equal(before.image.data[i], after.image.data[i]);
    }
  console.log(
    'Paredes interiores idénticas. Mediana de 17 tras 3 calentamientos',
    bench(baseline.buildWallMask),
    bench(buildWallMask),
  );
}
g.fill(T.PROP);
assert.ok(buildWallMask(world, 0).image.data.every((x) => x === 170));
g.fill(T.WALL);
assert.ok(buildWallMask(world, 0).image.data.every((x) => x === 255));
g.fill(T.FLOOR);
g[4 * W + 5] = T.PROP;
const data = buildWallMask(world, 0).image.data;
assert.equal(data[4 * W + 5], 19);
assert.equal(data[2 * W + 3], 2);
assert.equal(data[4 * W + 8], 0);
console.log('OK · huella 5×5, bordes y oclusión de sólidos');
