// G2-S03 · suelo explorable antes (R1 de siempre) y después (ciudadela), 4 semillas + aleatorias.
import fs from 'node:fs';
import { World } from '../../src/world.js';
import { reach } from './alcance.mjs';
const seeds = process.argv.slice(2).map(Number); const S = seeds.length ? seeds : [1234, 44, 227, 778];
const rows = [];
for (const seed of S) {
  const A = new World(seed); const ra = reach(A);
  const t0 = performance.now(); const B = new World(seed, true, 0, { g2s03: 1 }); const ms = performance.now() - t0; const rb = reach(B);
  const L = B.g2s03, b = B.blocks.find((q) => q.sector === 3);
  rows.push({ seed, bloque: `${b.w}×${b.h}`, flip: L.flip, antes: ra.total, despues: rb.total, planta: rb.ground, alto: rb.upper, escaleras: rb.stairs, factor: +(rb.total / ra.total).toFixed(2), sinAlcanzar: (rb.groundAll - rb.ground) + (rb.upperAll - rb.upper), conexiones: L.conn.filter((c) => c.ok).length + '/' + L.conn.length, genMs: Math.round(ms) });
}
console.table(rows);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
