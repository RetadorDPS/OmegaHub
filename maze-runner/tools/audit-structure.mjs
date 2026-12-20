/* EXP-01 · Auditoría estructural de la rejilla (sin navegador).
   Mide, por piso y por zona (Región 1 / expansión):
     · casillas transitables, muro expuesto (con alguna cara visible) y masa
       interior (muro rodeado de muro: espacio residual que no se ve);
     · bolsas de masa interior (componentes conexas) y cuántas caben como
       habitación (rectángulo libre de ≥ 3×3 con 1 casilla de muro alrededor);
     · caras de muro que se construyen (una por cara expuesta, antes de fusionar);
     · defectos que dejan ver el vacío:
         - subsuelo: muro más bajo que el techo vecino (rendija por encima del muro);
         - transitable en el borde del mundo (sin muro de cierre);
         - transitable junto a VACÍO fuera del Acantilado.
   Uso: node tools/audit-structure.mjs [semilla] [--json]  */
import { World, T, FL } from '../src/world.js';

const seed = +(process.argv.find((a) => /^\d+$/.test(a)) || 20261105);
const JSON_OUT = process.argv.includes('--json');
const w = new World(seed);
const W = w.W, H = w.H;
const r1 = w.r1 || { x0: 0, y0: 0, x1: W, y1: H };
const inR1 = (x, y) => x >= r1.x0 && y >= r1.y0 && x < r1.x1 && y < r1.y1;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const out = { seed, W, H, r1, floors: {} };

for (const f of [FL.SURFACE, FL.UNDER]) {
  const g = w.grid[f];
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : g[y * W + x]);
  const z = { R1: null, EXP: null };
  for (const k of Object.keys(z)) z[k] = { floor: 0, wallExposed: 0, wallInner: 0, faces: 0, void: 0, prop: 0, door: 0, edgeOpen: 0, voidLeak: 0, ceilGap: 0, ceilGapCells: [] };
  const inner = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, t = g[i], Z = inR1(x, y) ? z.R1 : z.EXP;
    if (t === T.WALL) {
      let faces = 0;
      for (const [dx, dy] of D4) { const n = at(x + dx, y + dy); if (n !== -1 && n !== T.WALL) faces++; }
      // diagonales: una esquina también deja la casilla "a la vista"
      let diag = 0; for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = at(x + dx, y + dy); if (n !== -1 && n !== T.WALL) diag++; }
      if (faces) { Z.wallExposed++; Z.faces += faces; } else if (diag) Z.wallExposed++; else { Z.wallInner++; inner[i] = 1; }
      // subsuelo: rendija entre lo alto del muro y el techo de la casilla vecina
      if (f === FL.UNDER) for (const [dx, dy] of D4) {
        const n = at(x + dx, y + dy); if (n === -1 || n === T.WALL || n === T.VOID) continue;
        const wh = (w.wallH[f][i] || 54) / 16, ch = (w.ceilH[f][(y + dy) * W + x + dx] || 54) / 16;
        if (wh < ch - 0.01) { Z.ceilGap++; if (Z.ceilGapCells.length < 8) Z.ceilGapCells.push([x, y, +wh.toFixed(2), +ch.toFixed(2)]); }
      }
      continue;
    }
    if (t === T.VOID) { Z.void++; continue; }
    if (t === T.PROP) Z.prop++;
    if (t === T.DOOR) Z.door++;
    Z.floor++;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) Z.edgeOpen++;
    for (const [dx, dy] of D4) if (at(x + dx, y + dy) === T.VOID && !(w.inCliff?.(x + dx, y + dy))) Z.voidLeak++;
  }
  // bolsas de masa interior y habitaciones que caben (3×3 libre + 1 de muro alrededor = 5×5 de masa)
  const seen = new Uint8Array(W * H); const pockets = { R1: [], EXP: [] };
  for (let i = 0; i < W * H; i++) {
    if (!inner[i] || seen[i]) continue;
    const q = [i]; seen[i] = 1; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    while (q.length) {
      const c = q.pop(); n++; const cx = c % W, cy = (c / W) | 0;
      x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
      for (const [dx, dy] of D4) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (inner[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
    }
    (inR1(x0, y0) ? pockets.R1 : pockets.EXP).push({ n, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  // rectángulos 5×5 de masa interior (sitios donde cabría una sala de 3×3 sin tocar pasillos)
  const room = { R1: 0, EXP: 0 };
  const taken = new Uint8Array(W * H);
  for (let y = 0; y + 5 <= H; y++) for (let x = 0; x + 5 <= W; x++) {
    let ok = true;
    for (let yy = y; yy < y + 5 && ok; yy++) for (let xx = x; xx < x + 5 && ok; xx++) { const j = yy * W + xx; if (g[j] !== T.WALL || taken[j]) ok = false; }
    if (!ok) continue;
    for (let yy = y; yy < y + 5; yy++) for (let xx = x; xx < x + 5; xx++) taken[yy * W + xx] = 1;
    room[inR1(x, y) ? 'R1' : 'EXP']++;
  }
  const summ = (P) => ({ bolsas: P.length, casillas: P.reduce((a, b) => a + b.n, 0), mayor: P.reduce((a, b) => (b.n > a ? b.n : a), 0), deMasDe25: P.filter((p) => p.n >= 25).length });
  out.floors[f] = { R1: { ...z.R1, bolsas: summ(pockets.R1), salasPosibles: room.R1 }, EXP: { ...z.EXP, bolsas: summ(pockets.EXP), salasPosibles: room.EXP } };
}

if (JSON_OUT) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
console.log(`Semilla ${seed} · mundo ${W}×${H} · Región 1 [${r1.x0},${r1.y0}]–[${r1.x1},${r1.y1})`);
for (const f of [0, 1]) {
  console.log(`\n== Piso ${f === 0 ? 'superficie' : 'subsuelo'} ==`);
  for (const k of ['R1', 'EXP']) {
    const Z = out.floors[f][k];
    const tot = Z.floor + Z.wallExposed + Z.wallInner + Z.void;
    if (!tot) continue;
    console.log(`${k === 'R1' ? 'Región 1' : 'Expansión'}: transitable ${Z.floor} · muro expuesto ${Z.wallExposed} · masa interior ${Z.wallInner} (${(100 * Z.wallInner / tot).toFixed(1)} %) · vacío ${Z.void}`);
    console.log(`   caras de muro (sin fusionar) ${Z.faces} · bolsas de masa ${Z.bolsas.bolsas} (mayor ${Z.bolsas.mayor} casillas, ${Z.bolsas.deMasDe25} de ≥ 25) · salas 3×3 que caben ${Z.salasPosibles}`);
    console.log(`   defectos: borde abierto ${Z.edgeOpen} · vacío fuera del Acantilado ${Z.voidLeak} · rendija muro-techo ${Z.ceilGap}${Z.ceilGapCells.length ? ' ej. ' + JSON.stringify(Z.ceilGapCells.slice(0, 4)) : ''}`);
  }
}
