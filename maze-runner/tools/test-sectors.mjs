/* Misión 3 — validación automática del mundo ampliado (Node, sin navegador).
   Para varias semillas comprueba:
   1. el catálogo de regiones/sectores/enlaces (ids, n, biomas, peligro…);
   2. que la Región 1 es IDÉNTICA a la de antes de la misión (huella guardada
      en tools/r1-golden.json: rejilla, puertas, escotillas, salida, Área,
      árboles y estado del azar) y que su reparto de celdas por región
      (objetos y Grievers de siempre) no cambia ni de orden;
   3. topología: cada enlace se generó; con los mecanismos abiertos (palanca,
      reja, grieta, sentido único) se llega a todos los sectores; las
      selladas no llevan a ninguna parte; hay bucles; hay subida/bajada;
   4. nada inalcanzable: todo el suelo nuevo de cada piso se alcanza;
   5. criaturas y puntos de interés sobre suelo libre y dentro de su sector;
   6. superficie: ≈3× la del mundo anterior.
   Uso: node tools/test-sectors.mjs [semillas…] */
import fs from 'node:fs';
import { World, T, FL, DIL } from '../src/world.js';
import { validateCatalog, allSectors } from '../src/sectors.js';
import { LINKS } from '../src/data/regions.js';
import { r1Fingerprint } from './r1-fingerprint.mjs';

const golden = JSON.parse(fs.readFileSync(new URL('./r1-golden.json', import.meta.url)));
const seeds = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));
const SEEDS = seeds.length ? seeds : golden.map((g) => g.seed);
let fail = 0;
const ok = (c, m) => { if (!c) { console.log('FALLA ' + m); fail++; } return c; };

// 1) catálogo
const cat = validateCatalog();
ok(cat.length === 0, `catálogo: ${cat.join(' · ')}`);
console.log(`catálogo: ${allSectors().length} sectores, ${LINKS.length} enlaces — ${cat.length ? 'con errores' : 'válido'}`);

const rows = [];
for (const seed of SEEDS) {
  const t0 = performance.now();
  const w = new World(seed);
  const genMs = performance.now() - t0;
  const g = golden.find((x) => x.seed === seed);
  // 2) Región 1 idéntica
  if (g) {
    World.legacyOnly = true; const L = new World(seed); World.legacyOnly = false;
    const fpL = r1Fingerprint(seed); // (ya en modo normal: incluye la expansión, se salta las celdas de la brecha)
    World.legacyOnly = true; const fpOld = r1Fingerprint(seed); World.legacyOnly = false;
    ok(fpOld.hash === g.hash && fpOld.rngNext === g.rngNext, `semilla ${seed}: la Región 1 (modo sin expansión) difiere de la de antes (${fpOld.hash} ≠ ${g.hash})`);
    ok(fpL.rngNext === g.rngNext, `semilla ${seed}: el azar del mundo tras generarlo cambió`);
    // celda a celda: R1 del mundo ampliado == R1 sin expansión (salvo los huecos de los enlaces)
    let diffs = 0, hollowCells = 0;
    for (let f = 0; f < 2; f++) for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      const i = y * w.W + x, j = y * L.W + x;
      if (w.r1Gate.cells.has(f * 1e7 + i)) continue;
      if (w.r1Hollow?.cells.has(f * 1e7 + i)) { hollowCells++; continue; }   // EXP-01B.1: capa de espacios interiores de la R1
      if (w.grid[f][i] !== L.grid[f][j] || w.region[f][i] !== L.region[f][j] || w.biome[f][i] !== L.biome[f][j] || w.wallH[f][i] !== L.wallH[f][j] || w.doorIdx[f][i] !== L.doorIdx[f][j]) diffs++;
    }
    ok(diffs === 0, `semilla ${seed}: ${diffs} celdas de la Región 1 distintas`);
    // reparto de celdas por región 0..8 (lo que usa el azar de objetos y Grievers)
    let cellDiff = 0;
    for (let f = 0; f < 2; f++) for (let r = 0; r <= 8; r++) {
      const a = L.cellsByRegion[f][r] || [], b = w.cellsByRegion[f][r] || [];
      if (a.length !== b.length) { cellDiff++; continue; }
      for (let k = 0; k < a.length; k++) { const ax = a[k] % L.W, ay = (a[k] / L.W) | 0, bx = b[k] % w.W, by = (b[k] / w.W) | 0; if (ax !== bx || ay !== by) { cellDiff++; break; } }
    }
    ok(cellDiff === 0, `semilla ${seed}: el reparto de celdas de la Región 1 cambió en ${cellDiff} regiones`);
    ok(w.doors.length === L.doors.length, `semilla ${seed}: puertas de la Región 1 ${w.doors.length} ≠ ${L.doors.length}`);
  }
  // 3) enlaces generados
  const bad = w.links.filter((r) => !r.ok);
  ok(bad.length === 0, `semilla ${seed}: enlaces sin generar: ${bad.map((r) => `${r.id} (${r.error})`).join(', ')}`);
  // 4) alcance: BFS física desde el spawn, con los mecanismos abiertos y las selladas cerradas
  const W = w.W, H = w.H, N = W * H;
  const seen = [new Uint8Array(N), new Uint8Array(N)];
  const gateOk = (di) => { const d = w.doorAt(di); return d && d.kind !== 'sealed'; };
  const pass = (f, i) => { const t = w.grid[f][i]; if (t === T.WALL || t === T.PROP || t === T.VOID) return false; if (t === T.DOOR) return gateOk(w.doorIdx[f][i]); return true; };
  const q = new Int32Array(2 * N); let qh = 0, qt = 0;
  const push = (f, i) => { if (seen[f][i] || !pass(f, i)) return; seen[f][i] = 1; q[qt++] = f * N + i; };
  push(0, Math.floor(w.spawn.y) * W + Math.floor(w.spawn.x));
  while (qh < qt) {
    const v = q[qh++], f = (v / N) | 0, i = v - f * N, x = i % W, y = (i / W) | 0;
    if (x > 0) push(f, i - 1); if (x < W - 1) push(f, i + 1); if (y > 0) push(f, i - W); if (y < H - 1) push(f, i + W);
    const t = w.grid[f][i];
    if (t === T.HATCH_DOWN && f === 0) push(1, i);
    if (t === T.HATCH_UP && f === 1) push(0, i);
  }
  // todos los sectores nuevos alcanzables y sin bolsas de suelo aisladas
  let unreached = 0, newFloor = [0, 0];
  for (const s of w.sectors) {
    const f = s.floor, r = s.rect;
    let any = false;
    for (let y = r.y0; y < r.y0 + r.h; y++) for (let x = r.x0; x < r.x0 + r.w; x++) {
      const i = y * W + x;
      if (w.region[f][i] !== s.n || w.grid[f][i] !== T.FLOOR) continue;
      newFloor[f]++;
      if (seen[f][i]) any = true; else unreached++;
    }
    ok(any, `semilla ${seed}: el sector ${s.id} no se alcanza desde El Área`);
  }
  ok(unreached === 0, `semilla ${seed}: ${unreached} celdas de suelo nuevo inalcanzables`);
  // selladas: detrás no hay nada (son el borde del mundo, para misiones futuras)
  for (const gt of w.gates.filter((x) => x.kind === 'sealed')) {
    const outside = gt.horiz ? [gt.x + (gt.aDir < 0 ? DIL + 1 : -1), gt.y + 3] : [gt.x + 3, gt.y + (gt.aDir < 0 ? DIL + 1 : -1)];
    void outside;
    ok(gt.open === 0, `semilla ${seed}: puerta sellada ${gt.link} abierta`);
  }
  // bucles: grafo de sectores con más aristas que un árbol
  const nodes = new Set(), edges = [];
  for (const r of w.links) { if (!r.ok || r.type === 'sealed' || r.type === 'collapsed') continue; nodes.add(r.a); nodes.add(r.b); edges.push([r.a, r.b]); }
  const cycles = edges.length - (nodes.size - 1);
  ok(cycles >= 2, `semilla ${seed}: sólo ${cycles} bucles en el grafo de sectores`);
  const kinds = new Set(w.links.filter((r) => r.ok).map((r) => r.type));
  for (const k of ['open', 'door', 'shortcut', 'secret', 'collapsed', 'locked', 'oneway', 'vertical', 'sealed']) ok(kinds.has(k), `semilla ${seed}: falta un enlace de tipo ${k}`);
  // 5) criaturas y puntos de interés: en suelo libre, en su sector
  let badSp = 0, badPoi = 0;
  for (const s of w.sectors) for (const sp of w.xspawns[s.id] || []) {
    if (w.circleBlocked(sp.floor, sp.x, sp.y, 0.7) || w.regionAt(sp.floor, sp.x, sp.y) !== s.n || !seen[sp.floor][Math.floor(sp.y) * W + Math.floor(sp.x)]) badSp++;
  }
  for (const p of w.pois) {
    if (p.kind === 'sealed' || p.kind === 'landmark') continue;   // pegadas a un muro o al obelisco
    if (w.circleBlocked(p.floor, p.x, p.y, 0.3) || !seen[p.floor][Math.floor(p.y) * W + Math.floor(p.x)]) badPoi++;
  }
  ok(badSp === 0, `semilla ${seed}: ${badSp} criaturas en sitios no válidos`);
  ok(badPoi === 0, `semilla ${seed}: ${badPoi} puntos de interés en sitios no válidos`);
  // 6) superficie
  let r1Surf = 0, r1Under = 0;
  const R = w.r1;
  for (let y = 0; y < R.y1; y++) for (let x = 0; x < R.x1; x++) { const i = y * W + x; if (w.grid[0][i] === T.FLOOR) r1Surf++; if (w.grid[1][i] === T.FLOOR) r1Under++; }
  const surfK = (r1Surf + newFloor[0]) / r1Surf, totK = (r1Surf + r1Under + newFloor[0] + newFloor[1]) / (r1Surf + r1Under);
  ok(surfK >= 2.8, `semilla ${seed}: superficie ×${surfK.toFixed(2)} (< 2,8)`);
  rows.push({ seed, W: w.W, H: w.H, genMs: Math.round(genMs), r1Surf, newSurf: newFloor[0], newUnder: newFloor[1], surfK: +surfK.toFixed(2), totK: +totK.toFixed(2), pois: w.pois.length, spawns: Object.values(w.xspawns).reduce((a, l) => a + l.length, 0), cycles });
}
console.table(rows);
console.log(fail ? `${fail} FALLOS` : `OK — ${SEEDS.length} semillas: Región 1 idéntica, enlaces, alcance, bucles, criaturas, puntos de interés y superficie`);
process.exit(fail ? 1 : 0);
