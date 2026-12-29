// G2-S03 · prueba de la capa de la Ciudadela (Node): la R1 no cambia fuera del bloque, las 4 bocas se alcanzan,
// el suelo explorable llega a 2,5× (semillas del contrato) y nada queda dentro de la piedra.
// Uso: node --no-warnings tools/g2-s03/test-mundo.mjs [n_semillas_aleatorias=12]
import { World, T } from '../../src/world.js';
import { reach } from './alcance.mjs';
let fails = 0, oks = 0;
const ok = (c, m) => { if (c) oks++; else { fails++; console.log('FALLO', m); } };
const SEEDS = [1234, 44, 227, 778];
const extra = +(process.argv[2] ?? 12);
for (let i = 0; i < extra; i++) SEEDS.push((Math.imul(i + 1, 2654435761) >>> 0) % 1e6);
const rows = [];
for (const seed of SEEDS) {
  const A = new World(seed), B = new World(seed, true, 0, { g2s03: 1 });
  const L = B.g2s03, W = A.W;
  ok(!!L, `${seed}: sin capa`);
  if (!L) continue;
  // 1 · fuera del bloque, idéntico (rejilla, región, puertas, alturas) en todos los pisos
  let diff = 0, inside = 0;
  for (let f = 0; f < A.grid.length; f++) for (let i = 0; i < A.grid[f].length; i++) {
    const same = A.grid[f][i] === B.grid[f][i] && A.region[f][i] === B.region[f][i] && A.wallH[f][i] === B.wallH[f][i];
    if (same) continue;
    if (f === 0 && L.cells.has(i)) inside++; else diff++;
  }
  ok(diff === 0, `${seed}: ${diff} celdas cambian fuera de la ciudadela`);
  // 2 · listas de celdas por región: misma longitud
  let lenDiff = 0;
  for (let f = 0; f < A.cellsByRegion.length; f++) for (let r = 0; r < (A.cellsByRegion[f] || []).length; r++) if ((A.cellsByRegion[f][r] || []).length !== (B.cellsByRegion[f]?.[r] || []).length) lenDiff++;
  ok(lenDiff === 0, `${seed}: cambia la longitud de ${lenDiff} listas de celdas`);
  ok(A.rng.next() === B.rng.next(), `${seed}: el azar del mundo queda distinto`);
  ok(A.doors.length === B.doors.length && A.gates.length === B.gates.length, `${seed}: puertas o portones distintos`);
  for (const i of A.r1Gate?.cells || []) if (A.grid[0][i] !== B.grid[0][i]) { ok(false, `${seed}: celda de portón R1 cambiada`); break; }
  // 3 · celdas de la R1 en el sector: suelo libre, no en el refugio
  const c3 = B.cellsByRegion[0][3];
  let bad = 0; for (const i of c3) { const x = i % W, y = (i / W) | 0; if (B.grid[0][i] !== T.FLOOR || B.isBlocked(0, x, y) || L.zoneAt(x, y) === 'refugio') bad++; }
  ok(bad === 0, `${seed}: ${bad} celdas de aparición de la R1 en piedra o en el refugio`);
  // 4 · todas las bocas conectadas y alcanzadas desde la puerta oeste
  ok(L.conn.every((c) => c.ok), `${seed}: boca sin paso ${JSON.stringify(L.conn)}`);
  const R = reach(B), Ra = reach(A);
  for (const c of L.comps) {
    if (c.kind === 'ajeno') continue;
    const cx = Math.round(c.cx), cy = Math.round(c.cy);
    let hit = false; for (let dy = -8; dy <= 8 && !hit; dy++) for (let dx = -8; dx <= 8 && !hit; dx++) { const x = cx + dx, y = cy + dy; if (x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h && R.seen[0][R.k(x, y)]) hit = true; }
    ok(hit, `${seed}: la boca ${c.kind}/${c.side} no se alcanza desde el oeste`);
  }
  // 5 · nada vivo ni objetos dentro de la piedra
  const prev = B.pkCtx; B.pkCtx = null;
  let inStone = 0;
  for (const sp of B.pop?.allSpawns() || []) if (L.inBlock(sp.x, sp.y) && !(sp.floor) && B.circleBlocked(0, sp.x, sp.y, 0.35)) inStone++;
  for (const p of B.pois || []) if (L.inBlock(p.x, p.y) && !p.floor && L.solidTop(p.x, p.y)) inStone++;
  B.pkCtx = prev;
  ok(inStone === 0, `${seed}: ${inStone} apariciones/puntos dentro de la piedra`);
  // 6 · el plano usa sus propios elementos
  ok(L.stairs.length >= 6 && L.bridges.length >= 2 && L.gates.length >= 2 && L.secrets.length >= 2 && L.hides.length >= 3, `${seed}: faltan piezas del plano`);
  const factor = R.total / Ra.total;
  if (SEEDS.indexOf(seed) < 4) ok(factor >= 2.5, `${seed}: factor ${factor.toFixed(2)} < 2,5`);
  rows.push({ seed, antes: Ra.total, despues: R.total, factor: +factor.toFixed(2), sinAlcanzar: (R.groundAll - R.ground) + (R.upperAll - R.upper), cambiadas: inside, movidos: L.moved, escalas: L.ladders.length });
}
console.table(rows);
const fs = rows.map((r) => r.factor).sort((a, b) => a - b);
console.log(`factor mín ${fs[0]} · mediana ${fs[fs.length >> 1]} · máx ${fs[fs.length - 1]}`);
console.log(fails ? `FALLAN ${fails} (bien ${oks})` : `OK ${oks} comprobaciones`);
process.exit(fails ? 1 : 0);
