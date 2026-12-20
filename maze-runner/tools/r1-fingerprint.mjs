/* Huella exacta de la Región 1 (el laberinto original): rejilla, regiones,
   biomas, alturas, puertas, trampillas, salida, Área y el estado del RNG del
   mundo después de generarlo. Si algún cambio altera la Región 1 o el consumo
   de su RNG, la huella cambia. Uso: node tools/r1-fingerprint.mjs [--json] */
import { World } from '../src/world.js';

function fnv(h, v) { h ^= v & 0xff; h = Math.imul(h, 16777619); h ^= (v >>> 8) & 0xff; h = Math.imul(h, 16777619); return h >>> 0; }

export function r1Fingerprint(seed) {
  const w = new World(seed);
  const R = w.r1 || { x0: 0, y0: 0, x1: w.W, y1: w.H };
  let h = 2166136261;
  for (let f = 0; f < 2; f++) {
    for (let y = R.y0; y < R.y1; y++) for (let x = R.x0; x < R.x1; x++) {
      const i = y * w.W + x;
      if (w.r1Gate && w.r1Gate.cells?.has?.(f * 1e7 + i)) continue; // la(s) celda(s) de la brecha hacia la expansión
      if (w.r1Hollow && w.r1Hollow.cells?.has?.(f * 1e7 + i)) continue; // EXP-01B.1: la capa de espacios interiores de la R1
      h = fnv(h, w.grid[f][i]); h = fnv(h, w.region[f][i]); h = fnv(h, w.biome[f][i]);
      h = fnv(h, w.wallH[f][i]); h = fnv(h, w.doorIdx[f][i] + 1);
    }
  }
  for (const d of w.doors.slice(0, w.r1DoorCount ?? w.doors.length)) { h = fnv(h, d.x); h = fnv(h, d.y); h = fnv(h, d.axis === 'v' ? 1 : 2); }
  for (const t of w.hatches.slice(0, w.r1HatchCount ?? w.hatches.length)) { h = fnv(h, t.x); h = fnv(h, t.y); }
  h = fnv(h, w.exit.x); h = fnv(h, w.exit.y); h = fnv(h, w.exitBlock.i);
  h = fnv(h, Math.round(w.spawn.x * 10)); h = fnv(h, Math.round(w.spawn.y * 10));
  for (const t of w.decor?.trees || []) { h = fnv(h, Math.round(t.x * 10)); h = fnv(h, Math.round(t.y * 10)); }
  const rngNext = Math.floor(w.rng.next() * 1e9);
  return { seed, W1: R.x1 - R.x0, H1: R.y1 - R.y0, hash: h.toString(16), rngNext };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seeds = [1, 7, 42, 1234, 99991, 0xC0FFEE, 2026, 31337];
  const out = seeds.map(r1Fingerprint);
  console.log(JSON.stringify(out, null, process.argv.includes('--json') ? 0 : 1));
}
