// G2-S03 · A1: medidas base del Sector 3 (r01.s03) por semilla. Sin navegador.
import { World, T, DIL } from '../../src/world.js';
const seeds = process.argv.slice(2).map(Number); const SEEDS = seeds.length ? seeds : [1234, 44, 227, 778];
const out = [];
for (const seed of SEEDS) {
  const t0 = performance.now(); const w = new World(seed); const ms = performance.now() - t0;
  const b = w.blocks.find((q) => q.sector === 3);
  const X0 = b.x0, Y0 = b.y0, X1 = b.x0 + b.w, Y1 = b.y0 + b.h, W = w.W;
  const inS = (x, y) => x >= X0 && x < X1 && y >= Y0 && y < Y1;
  const free = (x, y) => !w.isBlocked(0, x, y);
  // entradas: aberturas del perímetro hacia fuera
  const ent = [];
  for (let x = X0; x < X1; x++) { if (free(x, Y0) && free(x, Y0 - 1)) ent.push(['N', x, Y0]); if (free(x, Y1 - 1) && free(x, Y1)) ent.push(['S', x, Y1 - 1]); }
  for (let y = Y0; y < Y1; y++) { if (free(X0, y) && free(X0 - 1, y)) ent.push(['W', X0, y]); if (free(X1 - 1, y) && free(X1, y)) ent.push(['E', X1 - 1, y]); }
  // puertas de la R1 en el borde (cerradas al principio pero cuentan como paso)
  const doorCells = []; for (let y = Y0 - 1; y <= Y1; y++) for (let x = X0 - 1; x <= X1; x++) if (w.typeAt(0, x, y) === T.DOOR) doorCells.push([x, y]);
  const brecha = w.gates.find((g) => g.id === 'r01-r02.brecha');
  const bin = brecha.inner.a; const bx = bin[0] * DIL + 3, by = bin[1] * DIL + 3;
  // BFS física dentro de S03 desde la entrada oeste (El Área), puertas abiertas
  const pass = (x, y) => inS(x, y) && (free(x, y) || w.typeAt(0, x, y) === T.DOOR);
  const dist = new Int32Array(w.W * w.H).fill(-1); const q = [];
  const wEnt = ent.filter((e) => e[0] === 'W'); const st = wEnt[Math.floor(wEnt.length / 2)] || ent[0];
  dist[st[2] * W + st[1]] = 0; q.push(st[2] * W + st[1]);
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (dist[j] < 0 && pass(nx, ny)) { dist[j] = dist[i] + 1; q.push(j); } } }
  let reach = 0, all = 0; for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (free(x, y)) all++; if (dist[y * W + x] >= 0) reach++; }
  // bifurcaciones (rejilla lógica de la R1): celdas de suelo con ≥3 vecinas de suelo
  const LW = w.lw, lg = w.lgrid[0]; let forks = 0, dead = 0, lcells = 0;
  for (let ly = b.y0 / DIL; ly < (b.y0 + b.h) / DIL; ly++) for (let lx = b.x0 / DIL; lx < (b.x0 + b.w) / DIL; lx++) {
    const t = lg[ly * LW + lx]; if (t === T.WALL) continue; lcells++;
    let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t2 = lg[(ly + dy) * LW + lx + dx]; if (t2 !== undefined && t2 !== T.WALL) n++; }
    if (n >= 3) forks++; if (n === 1) dead++;
  }
  const near = (x, y) => { let best = -1; for (let r = 0; r < 8 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = dist[(y + dy) * W + x + dx]; if (d >= 0 && (best < 0 || d < best)) best = d; } return best; };
  const dB = near(bx, by);
  const nE = ent.filter((e) => e[0] === 'N'), sE = ent.filter((e) => e[0] === 'S');
  const dN = nE.length ? near(nE[0][1], nE[0][2]) : -1, dS = sE.length ? near(sE[0][1], sE[0][2]) : -1;
  // capas: huecos R1, parkour, población, recursos en S03
  const hol = (w.r1Hollow?.list || []).filter((h) => h.sid === 'r01.s03' || (h.cells || []).some((c) => inS(c[0] * DIL + 3, c[1] * DIL + 3)));
  const pkN = w.pk ? w.pk.feats.filter((f) => f.f === 0 && inS((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2)).length : 0;
  const exPois = (w.ex?.pois || []).filter((p) => (p.floor ?? 0) === 0 && inS(p.x, p.y)).length;
  const exSec = (w.ex?.secrets || []).filter((p) => (p.floor ?? 0) === 0 && inS(p.x, p.y)).length;
  const popN = w.pop ? Object.values(w.pop).filter(Array.isArray).reduce((a, L) => a + L.filter((o) => o && (o.floor ?? 0) === 0 && o.x != null && inS(o.x, o.y)).length, 0) : 0;
  const reg3 = (w.cellsByRegion[0][3] || []).length;
  const r = { seed, genMs: Math.round(ms), rect: [X0, Y0, b.w, b.h], area: b.w * b.h, walkable: all, reach, lcells, forks, deadEnds: dead,
    entries: Object.entries(ent.reduce((a, e) => ((a[e[0]] = (a[e[0]] || 0) + 1), a), {})).map(([k, v]) => k + ':' + v).join(' '),
    doors: doorCells.length, brechaAt: [bx, by], dBrecha: dB, dNorth: dN, dSouth: dS, tRunBrecha_s: +(dB / 4.2).toFixed(1), hollowsS03: hol.length, pkFeats: pkN, exPois, exSecrets: exSec, popObjs: popN, cellsByRegion3: reg3 };
  out.push(r); console.log(JSON.stringify(r));
}
if (process.env.OUT) (await import('node:fs')).writeFileSync(process.env.OUT, JSON.stringify(out, null, 1));
