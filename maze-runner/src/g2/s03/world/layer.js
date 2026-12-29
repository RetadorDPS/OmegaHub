/* =============================================================
   G2 · Sector 3 · capa del mundo (lógica pura, también corre en Node).

   Se aplica LO ÚLTIMO de World.build, sólo si la partida la pide
   (`new World(seed, art053, layout, { g2s03: 1 })`), con azar propio
   `g2s03:<semilla>`. Por eso:
     · la rejilla lógica (`lgrid`), el consumo de azar de la R1 y todo lo que
       generan los demás sectores no cambian;
     · el anillo del bloque conserva sus puertas, el portón de la Brecha, su
       palanca y los espacios interiores (también los de otros sectores que
       caen en la frontera doble); alrededor de lo ajeno se deja muro;
     · los rasgos de parkour que había dentro se APAGAN (`off`), no se
       borran: sus índices no se desplazan;
     · `cellsByRegion[0][3]` conserva su LONGITUD y se reparte sobre el
       suelo nuevo: los objetos y Grievers de la R1 consumen el mismo azar y
       ninguno aparece dentro de la piedra.

   Lo tallado queda en `w.g2s03` (máscaras sobre el bloque, plano, trazado
   del contrato para la vista y consultas para colisión, vista y mapa).
   ============================================================= */
import { makeRng, hashString } from '../../../rng.js';
import { attachViewLayout } from './obstacles.js';
import { PK, MOVE, SIDE } from '../../../parkour.js';
import { makePlan, C, H1, RISE, TREAD, WALL_H, ZONES } from './plan.js';

export const G2S03_VERSION = 1;
const GATE_BASE = 1000;
const UNDER = H1 - 0.55;          // luz libre bajo adarves, soportales y puentes

export function buildS03(w, K) {
  const { T, FL } = K;
  const b = w.blocks?.find((q) => q.sector === 3);
  if (!b || !w.pk) return null;
  const W = w.W, g = w.grid[FL.SURFACE], DI = w.doorIdx[FL.SURFACE], WH = w.wallH[FL.SURFACE];
  const bx0 = b.x0, by0 = b.y0, bw = b.w, bh = b.h;
  const ix0 = bx0 + 6, iy0 = by0 + 6, Iw = bw - 12, Ih = bh - 12;
  const inB = (x, y) => x >= bx0 && y >= by0 && x < bx0 + bw && y < by0 + bh;
  const inI = (x, y) => x >= ix0 && y >= iy0 && x < ix0 + Iw && y < iy0 + Ih;
  const rnd = makeRng(hashString(`g2s03:${w.seed >>> 0}`)).next;
  const bi = (x, y) => (y - by0) * bw + (x - bx0);

  // ------------------------------------------------------------ lo que se conserva
  const hollowCells = w.r1Hollow?.cells;
  const own = new Set((w.r1Hollow?.list || []).filter((h) => h.sid === 'r01.s03').flatMap((h) => h.cells.map(([lx, ly]) => `${lx},${ly}`)));
  const comp = new Int32Array(bw * bh).fill(-1);
  const comps = [];
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
    if (inI(x, y) || g[y * W + x] === T.WALL || comp[bi(x, y)] >= 0) continue;
    const id = comps.length, cells = [], q = [[x, y]];
    comp[bi(x, y)] = id;
    while (q.length) {
      const [cx, cy] = q.pop(); cells.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!inB(nx, ny) || inI(nx, ny) || comp[bi(nx, ny)] >= 0 || g[ny * W + nx] === T.WALL) continue;
        comp[bi(nx, ny)] = id; q.push([nx, ny]);
      }
    }
    let kind = 'paso', sx = 0, sy = 0, gate = null;
    for (const [cx, cy] of cells) {
      sx += cx; sy += cy;
      const i = cy * W + cx;
      if (hollowCells?.has(i)) kind = own.has(`${Math.floor(cx / 6)},${Math.floor(cy / 6)}`) ? 'propio' : 'ajeno';
      if (g[i] === T.DOOR && DI[i] >= GATE_BASE) { gate = w.gates[DI[i] - GATE_BASE]; if (gate?.id === 'r01-r02.brecha') kind = 'brecha'; }
      else if (g[i] === T.DOOR && kind === 'paso') kind = 'puerta';
    }
    const side = (() => { const cx = sx / cells.length, cy = sy / cells.length; const d = [cx - bx0, bx0 + bw - cx, cy - by0, by0 + bh - cy]; return ['o', 'e', 'n', 's'][d.indexOf(Math.min(...d))]; })();
    comps.push({ id, kind, cells, side, cx: sx / cells.length, cy: sy / cells.length, gate });
  }
  // escotillas del interior (bajadas al subsuelo): se conservan con su marco
  const keepI = [];
  for (const h of w.hatches || []) if (inI(h.x, h.y)) keepI.push({ x0: h.x - 2, y0: h.y - 2, x1: h.x + 8, y1: h.y + 8, hatch: h });

  // ------------------------------------------------------------ orientación
  const west = comps.filter((c) => c.side === 'o' && (c.kind === 'puerta' || c.kind === 'paso'));
  const doorY = west.length ? west.reduce((a, c) => a + c.cy, 0) / west.length : iy0 + Ih * 0.75;
  const flip = doorY < iy0 + Ih / 2;
  const tv = (y) => (flip ? Ih - 1 - (y - iy0) : y - iy0);
  const brecha = comps.find((c) => c.kind === 'brecha');
  const plan = makePlan({ Iw, Ih, flip, doorV: tv(Math.round(doorY)), gateV: brecha ? tv(Math.round(brecha.cy)) : null, rnd });
  const toW = (u, v) => ({ x: ix0 + u, y: flip ? iy0 + Ih - 1 - v : iy0 + v });
  // rectángulo de plantilla [u0,u1)×[v0,v1) → mundo [x0,x1)×[y0,y1)
  const rW = (u0, v0, u1, v1) => flip ? { x0: ix0 + u0, x1: ix0 + u1, y0: iy0 + Ih - v1, y1: iy0 + Ih - v0 } : { x0: ix0 + u0, x1: ix0 + u1, y0: iy0 + v0, y1: iy0 + v1 };
  const dirW = (d) => (flip && d === 'n' ? 's' : flip && d === 's' ? 'n' : d);

  // ------------------------------------------------------------ rejilla del bloque (código por celda)
  const CODE = new Uint8Array(bw * bh).fill(C.KEEP);
  const ZONE = new Uint8Array(bw * bh);
  const WALLK = new Uint8Array(bw * bh);       // 1 anillo · 2 plaza · 3 refugio
  for (let v = 0; v < Ih; v++) for (let u = 0; u < Iw; u++) {
    const p = toW(u, v), c = plan.P[v * Iw + u];
    CODE[bi(p.x, p.y)] = c; ZONE[bi(p.x, p.y)] = plan.Z[v * Iw + u];
  }
  // muros altos: de qué son (plaza o refugio), para su altura
  const pl = plan.notes.plaza, rf = plan.notes.refuge;
  for (let v = 0; v < Ih; v++) for (let u = 0; u < Iw; u++) {
    if (plan.P[v * Iw + u] !== C.TW) continue;
    const p = toW(u, v);
    WALLK[bi(p.x, p.y)] = Math.hypot(u + 0.5 - pl.u, v + 0.5 - pl.v) < pl.r + 3 ? 2 : 3;
  }
  // anillo: el muro original se adelgaza a 2 m (muro alto) y lo demás pasa a adarve, salvo junto a lo que se conserva
  const nearComp = new Uint8Array(bw * bh);
  for (const c of comps) for (const [cx, cy] of c.cells) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, y = cy + dy; if (inB(x, y)) nearComp[bi(x, y)] = Math.max(nearComp[bi(x, y)], c.kind === 'ajeno' ? 2 : 1); }
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
    if (inI(x, y)) continue;
    const i = y * W + x, k = bi(x, y);
    if (g[i] !== T.WALL || comp[k] >= 0 || nearComp[k]) continue;
    const edge = Math.min(x - bx0, bx0 + bw - 1 - x, y - by0, by0 + bh - 1 - y);
    CODE[k] = edge < 1 ? C.TW : C.TR; if (edge < 1) WALLK[k] = 1;
  }
  // lo ajeno (espacios interiores de otros sectores): muro alrededor, también dentro
  for (let y = iy0; y < iy0 + Ih; y++) for (let x = ix0; x < ix0 + Iw; x++) if (nearComp[bi(x, y)] === 2) { CODE[bi(x, y)] = C.TW; WALLK[bi(x, y)] = 1; ZONE[bi(x, y)] = 0; }
  // escotillas: se conservan tal cual con un marco de suelo
  for (const r of keepI) for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) if (inI(x, y)) { const t = g[y * W + x]; CODE[bi(x, y)] = t === T.HATCH_DOWN || t === T.HATCH_UP ? C.KEEP : C.G; }

  // ------------------------------------------------------------ pasos desde cada boca del anillo
  const ZN = (n) => ZONES.indexOf(n) + 1;
  const okZone = new Set(['avenida', 'brecha', 'paso', 'jardin', 'galerias', 'cruce'].map(ZN));
  const carveFrom = (c, width) => {
    // celdas interiores pegadas a la boca
    const starts = [];
    for (const [cx, cy] of c.cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + dx, y = cy + dy; if (inI(x, y)) starts.push([x, y]); }
    if (!starts.length) return false;
    // Dijkstra en el bloque: terraza 3, suelo 1; prohibido plaza, refugio, agua, rejas, secretos, lo ajeno
    const N = bw * bh, dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const heap = [];
    const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, bb = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (bb < heap.length && heap[bb][0] < heap[m][0]) m = bb; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    for (const [x, y] of starts) { const k = bi(x, y); dist[k] = 0; push(k, 0); }
    let goal = -1;
    while (heap.length) {
      const [d, k] = pop(); if (done[k]) continue; done[k] = 1;
      const x = bx0 + (k % bw), y = by0 + ((k / bw) | 0);
      if (CODE[k] === C.G && okZone.has(ZONE[k]) && inI(x, y)) { goal = k; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inI(nx, ny)) continue;
        const nk = bi(nx, ny), cc = CODE[nk], z = ZONE[nk];
        if (cc === C.WD || cc === C.GATE || cc === C.SEC || cc === C.KEEP || nearComp[nk] === 2) continue;
        if (z === ZN('plaza') || z === ZN('refugio') || (cc === C.TW && WALLK[nk] >= 2)) continue;
        const cost = cc === C.G || cc === C.WS ? 1 : 3;
        if (d + cost < dist[nk]) { dist[nk] = d + cost; prev[nk] = k; push(nk, d + cost); }
      }
    }
    if (goal < 0) return false;
    const r0 = Math.floor((width - 1) / 2), r1 = width - 1 - r0;
    for (let k = goal; k >= 0; k = prev[k]) {
      const x = bx0 + (k % bw), y = by0 + ((k / bw) | 0);
      for (let dy = -r0; dy <= r1; dy++) for (let dx = -r0; dx <= r1; dx++) {
        const xx = x + dx, yy = y + dy; if (!inI(xx, yy)) continue;
        const kk = bi(xx, yy), cc = CODE[kk], z = ZONE[kk];
        if (cc === C.WD || cc === C.GATE || cc === C.SEC || cc === C.KEEP || nearComp[kk] === 2 || z === ZN('plaza') || z === ZN('refugio') || (cc === C.TW && WALLK[kk] >= 2)) continue;
        if (cc !== C.G && cc !== C.WS) { CODE[kk] = C.G; if (!ZONE[kk]) ZONE[kk] = ZN('paso'); }
      }
    }
    return true;
  };
  const conn = [];
  for (const c of comps) {
    if (c.kind === 'ajeno') continue;
    const width = c.kind === 'propio' ? 2 : 6;
    conn.push({ id: c.id, kind: c.kind, side: c.side, ok: carveFrom(c, width) });
  }
  for (const r of keepI) conn.push({ kind: 'escotilla', ok: carveFrom({ cells: [[r.x0 + 1, r.y0 + 1]] }, 4) });

  // ------------------------------------------------------------ volcado a la rejilla física
  const SOLID = new Uint8Array(bw * bh);       // altura de la terraza en dm (0 = no)
  const WATER = new Uint8Array(bw * bh);       // 1 somera · 2 honda
  const OWN = new Uint8Array(bw * bh);         // 1 = lo dibuja la vista del S03
  const cells = new Set();
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
    const k = bi(x, y), c = CODE[k];
    if (c === C.KEEP) continue;
    const i = y * W + x;
    cells.add(i);
    DI[i] = -1;
    if (c === C.G) g[i] = T.FLOOR;
    else if (c === C.WS) { g[i] = T.FLOOR; WATER[k] = 1; }
    else if (c === C.WD) { g[i] = T.PROP; WATER[k] = 2; OWN[k] = 0; }
    else if (c === C.TR) { g[i] = T.FLOOR; SOLID[k] = Math.round(H1 * 10); OWN[k] = 1; }
    else if (c === C.TW) { g[i] = T.WALL; WH[i] = Math.round((WALLK[k] === 2 ? WALL_H.plaza : WALLK[k] === 3 ? WALL_H.refugio : WALL_H.ring) * 16); OWN[k] = 1; }
    else if (c === C.GATE || c === C.SEC) { g[i] = T.WALL; WH[i] = Math.round((c === C.SEC ? WALL_H.refugio : WALL_H.plaza) * 16); OWN[k] = 1; }
  }

  // ------------------------------------------------------------ soportales: la masa junto a las calles principales es hueca
  // (se anda por abajo entre pilares y por arriba sobre el adarve: dos superficies, una encima de otra)
  const ARC = new Uint8Array(bw * bh);
  let rondaMouths = 0;
  const ARC_W = 10, PIER = 6;
  const arcZones = new Set(['avenida', 'cruce', 'galerias', 'brecha', 'paso', 'jardin'].map(ZN));
  const ARCZ = new Uint8Array(bw * bh);     // calle a la que da cada soportal
  {
    // un soportal es la fachada de UNA calle: no une por debajo lo que separan las rejas (el rastrillo, la plaza, el refugio)
    // cada celda de masa va a la calle más cercana; donde dos calles que deben quedar separadas están casi a
    // la misma distancia (|dA − dB| ≤ 1) se deja un tabique macizo, así sus soportales nunca se tocan
    const best = new Uint8Array(bw * bh).fill(255), bestZ = new Uint8Array(bw * bh), second = new Uint8Array(bw * bh).fill(255), secondZ = new Uint8Array(bw * bh);
    // sólo se separan las calles que una reja tiene que separar: la avenida del cruce y del paso del rastrillo
    const AV = ZN('avenida'), apart = (a, b) => (a === AV && (b === ZN('cruce') || b === ZN('paso'))) || (b === AV && (a === ZN('cruce') || a === ZN('paso')));
    for (const z of arcZones) {
      const d = new Uint8Array(bw * bh).fill(255), q = [];
      for (let y = iy0; y < iy0 + Ih; y++) for (let x = ix0; x < ix0 + Iw; x++) { const k = bi(x, y); if (CODE[k] === C.G && ZONE[k] === z) { d[k] = 0; q.push(k); } }
      for (let h = 0; h < q.length; h++) {
        const k = q[h], x = bx0 + (k % bw), y = by0 + ((k / bw) | 0);
        if (d[k] >= ARC_W + 2) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (!inI(nx, ny)) continue;
          const nk = bi(nx, ny); if (CODE[nk] !== C.TR || d[nk] !== 255 || nearComp[nk]) continue;
          d[nk] = d[k] + 1; q.push(nk);
          if (d[nk] < best[nk]) { if (bestZ[nk] && apart(bestZ[nk], z) && best[nk] < second[nk]) { second[nk] = best[nk]; secondZ[nk] = bestZ[nk]; } best[nk] = d[nk]; bestZ[nk] = z; }
          else if (apart(bestZ[nk], z) && d[nk] < second[nk]) { second[nk] = d[nk]; secondZ[nk] = z; }
        }
      }
    }
    for (let k = 0; k < bw * bh; k++) if (best[k] <= ARC_W && second[k] - best[k] > 1) { ARC[k] = 1; ARCZ[k] = bestZ[k]; }
    for (let k = 0; k < bw * bh; k++) if (ARC[k]) {
      const x = k % bw, y = (k / bw) | 0;
      if (x % PIER === 3 && y % PIER === 3) { ARC[k] = 2; continue; }      // pilar: macizo del suelo al adarve
      SOLID[k] = 0; OWN[k] = 0;
    }
    // subgalerías: bajo la masa que queda, un laberinto de pasos cubiertos de 3 m (nodos cada 7 m, árbol + algún bucle)
    const P = 7, CW = 3, nx = Math.floor(Iw / P), ny = Math.floor(Ih / P);
    const solidBox = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = bi(x, y); if (!inI(x, y) || CODE[k] !== C.TR || ARC[k] || nearComp[k]) return false; } return true; };
    const nodeAt = (i, j) => ({ x: ix0 + i * P + 2, y: iy0 + j * P + 2 });
    const ok = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = nodeAt(i, j); ok[j * nx + i] = solidBox(p.x, p.y, p.x + CW, p.y + CW) ? 1 : 0; }
    // a qué calle se abre una celda (0 = a ninguna): suelo con zona o soportal de una zona
    const opensTo = (x, y) => { let z = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (!inB(X, Y)) continue; const k = bi(X, Y); const zz = ARC[k] === 1 ? ARCZ[k] : (CODE[k] === C.G || CODE[k] === C.WS || CODE[k] === C.GATE || CODE[k] === C.SEC) ? (ZONE[k] || 0) : 0; if (zz && z && zz !== z) return -1; if (zz) z = zz; } return z; };
    let rootZ = 0;
    const fits = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (ARC[bi(x, y)] === 3) continue; const z = opensTo(x, y); if (z < 0 || (z && rootZ && z !== rootZ)) return false; if (z && !rootZ) rootZ = z; } return true; };
    const carve = (x0, y0, x1, y1) => { if (!fits(x0, y0, x1, y1)) return false; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = bi(x, y); ARC[k] = 3; SOLID[k] = 0; OWN[k] = 0; } return true; };
    // entradas: un nodo junto a un soportal o a la calle
    const touches = (p) => { for (let y = p.y - 1; y <= p.y + CW; y++) for (let x = p.x - 1; x <= p.x + CW; x++) { if (!inI(x, y)) continue; const k = bi(x, y); if ((ARC[k] === 1) || (CODE[k] === C.G && arcZones.has(ZONE[k]))) return true; } return false; };
    const seen = new Uint8Array(nx * ny), order = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (ok[j * nx + i]) order.push([i, j]);
    for (let a = order.length - 1; a > 0; a--) { const b2 = Math.floor(rnd() * (a + 1)); [order[a], order[b2]] = [order[b2], order[a]]; }
    let sub = 0;
    for (const [si, sj] of order) {
      if (seen[sj * nx + si] || !touches(nodeAt(si, sj))) continue;
      // árbol desde una entrada (DFS aleatorio)
      rootZ = 0; const p0 = nodeAt(si, sj); if (!carve(p0.x, p0.y, p0.x + CW, p0.y + CW)) continue; const st = [[si, sj]]; seen[sj * nx + si] = 1;
      // abre la entrada hacia el soportal
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let t = 1; t <= P; t++) { const x = p0.x + 1 + dx * (1 + t), y = p0.y + 1 + dy * (1 + t); if (!inI(x, y)) break; const k = bi(x, y); if (ARC[k] === 1 || CODE[k] !== C.TR) { if (ARC[k] === 1 || (CODE[k] === C.G && arcZones.has(ZONE[k]))) { const ax = Math.min(p0.x + 1 + dx * 2, x), ay = Math.min(p0.y + 1 + dy * 2, y); carve(dx ? Math.min(p0.x + (dx > 0 ? CW : 0), x) : p0.x, dy ? Math.min(p0.y + (dy > 0 ? CW : 0), y) : p0.y, dx ? Math.max(p0.x + (dx > 0 ? CW : 0), x) : p0.x + CW, dy ? Math.max(p0.y + (dy > 0 ? CW : 0), y) : p0.y + CW); void ax; void ay; } break; } } }
      sub++;
      while (st.length) {
        const [i, j] = st[st.length - 1];
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [i + dx, j + dy, dx, dy]).filter(([a, b3]) => a >= 0 && b3 >= 0 && a < nx && b3 < ny && ok[b3 * nx + a] && !seen[b3 * nx + a]);
        if (!nb.length) { st.pop(); continue; }
        const [a, b3, dx, dy] = nb[Math.floor(rnd() * nb.length)];
        const p = nodeAt(i, j), q2 = nodeAt(a, b3);
        // tramo entre nodos: debe ser macizo
        const x0 = Math.min(p.x, q2.x), y0 = Math.min(p.y, q2.y), x1 = Math.max(p.x, q2.x) + CW, y1 = Math.max(p.y, q2.y) + CW;
        if (!solidBox(dx ? x0 + CW : x0, dy ? y0 + CW : y0, dx ? x1 - CW : x1, dy ? y1 - CW : y1) && !(dx ? x1 - x0 - 2 * CW <= 0 : y1 - y0 - 2 * CW <= 0)) { seen[b3 * nx + a] = 0; ok[b3 * nx + a] = ok[b3 * nx + a]; st.pop(); continue; }
        if (!carve(x0, y0, x1, y1)) { st.pop(); continue; } seen[b3 * nx + a] = 1; st.push([a, b3]);
      }
    }
    void sub;
    // ronda cubierta: bajo el adarve del anillo corre un pasillo de 3 m (casamatas), con bocas al interior cada 24 m
    const edgeOf = (x, y) => Math.min(x - bx0, bx0 + bw - 1 - x, y - by0, by0 + bh - 1 - y);
    for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
      const k = bi(x, y), e = edgeOf(x, y);
      if (inI(x, y) || CODE[k] !== C.TR || nearComp[k] || e < 1 || e > 3) continue;
      ARC[k] = 4; SOLID[k] = 0; OWN[k] = 0; if (!ZONE[k]) ZONE[k] = ZN('paso');
    }
    const walk = (x, y) => inI(x, y) && (ARC[bi(x, y)] === 1 || (CODE[bi(x, y)] === C.G && ZONE[bi(x, y)] !== ZN('refugio') && ZONE[bi(x, y)] !== ZN('plaza')));
    const mouths = [];
    const side = (len, at) => { for (let t = 12; t < len - 12; t += 24) for (let o = -6; o <= 6; o++) { const c = at(t + o); if (c) { mouths.push(c); break; } } };
    const tryMouth = (cells, inward) => { for (const [x, y] of cells) { const k = bi(x, y); if (CODE[k] !== C.TR || nearComp[k] || ARC[k]) return null; } return walk(...inward) ? cells : null; };
    side(bw, (t) => tryMouth([0, 1, 2].flatMap((d) => [[bx0 + t + d, by0 + 4], [bx0 + t + d, by0 + 5]]), [bx0 + t + 1, by0 + 6]));
    side(bw, (t) => tryMouth([0, 1, 2].flatMap((d) => [[bx0 + t + d, by0 + bh - 5], [bx0 + t + d, by0 + bh - 6]]), [bx0 + t + 1, by0 + bh - 7]));
    side(bh, (t) => tryMouth([0, 1, 2].flatMap((d) => [[bx0 + 4, by0 + t + d], [bx0 + 5, by0 + t + d]]), [bx0 + 6, by0 + t + 1]));
    side(bh, (t) => tryMouth([0, 1, 2].flatMap((d) => [[bx0 + bw - 5, by0 + t + d], [bx0 + bw - 6, by0 + t + d]]), [bx0 + bw - 7, by0 + t + 1]));
    for (const c of mouths) for (const [x, y] of c) { const k = bi(x, y); ARC[k] = 4; SOLID[k] = 0; OWN[k] = 0; if (!ZONE[k]) ZONE[k] = ZN('paso'); }
    rondaMouths = mouths.length;
  }

  // ------------------------------------------------------------ parkour: se apagan los rasgos del interior y se añaden los nuevos
  const L = w.pk, f0 = FL.SURFACE;
  let offN = 0;
  for (const ft of L.feats) {
    if (ft.f !== f0 || ft.off) continue;
    const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
    if (!inB(cx, cy) || !cells.has(Math.floor(cy) * W + Math.floor(cx))) continue;
    ft.off = true; offN++;
    const M = L.idx[f0];
    for (const [key, arr] of M) { const j = arr.indexOf(ft); if (j >= 0) { arr.splice(j, 1); if (!arr.length) M.delete(key); } }
  }
  for (const h of L.hides) if (h.f === f0 && inI((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2)) h.off = true;
  L.hides = L.hides.filter((h) => !h.off);
  for (const r of L.refuges) if (r.f === f0 && inI(r.x, r.y)) r.off = true;
  L.refuges = L.refuges.filter((r) => !r.off);
  const site = L._site('g2s03', f0, ix0 + Iw / 2, iy0 + Ih / 2, 3, 'ciudadela');
  const add = (ft) => L._add({ f: f0, climb: 0, b: 'ciudadela', site: site.id, g2: true, ...ft });
  const feats = { terraza: [], soportal: [], escalera: [], puente: [], pila: [], pretil: [] };

  // escaleras y puentes (se reservan sus celdas para no cubrirlas con terraza ni pretil)
  const STAIR = new Uint8Array(bw * bh), BRIDGE = new Uint8Array(bw * bh);
  const stairs = [];
  for (const s of plan.stairs) {
    const n = s.n, Lr = n * TREAD, d = s.dir;
    // rectángulo y peldaños en plantilla; sube hacia d
    let r, steps = [];
    if (d === 'n' || d === 's') {
      const vTop = d === 'n' ? s.v0 : s.v0 + Lr;     // borde alto
      r = d === 'n' ? [s.u0, s.v0, s.u0 + s.w, s.v0 + Lr] : [s.u0, s.v0, s.u0 + s.w, s.v0 + Lr];
      for (let i = 0; i < n; i++) {
        const a = d === 'n' ? s.v0 + Lr - (i + 1) * TREAD : s.v0 + i * TREAD;
        steps.push([s.u0, a, s.u0 + s.w, a + TREAD, RISE * (i + 1)]);
      }
      void vTop;
    } else {
      r = [s.u0, s.v0, s.u0 + Lr, s.v0 + s.w];
      for (let i = 0; i < n; i++) {
        const a = d === 'e' ? s.u0 + i * TREAD : s.u0 + Lr - (i + 1) * TREAD;
        steps.push([a, s.v0, a + TREAD, s.v0 + s.w, RISE * (i + 1)]);
      }
    }
    const R = rW(...r);
    const ids = [];
    for (const [u0, v0, u1, v1, h] of steps) {
      const q = rW(u0, v0, u1, v1);
      ids.push(add({ k: PK.LOW, x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, h: +h.toFixed(2), style: 'steps', vert: 'escalera', g2k: 'escalera', noCreature: true }).id);
    }
    for (let y = Math.floor(R.y0); y < Math.ceil(R.y1); y++) for (let x = Math.floor(R.x0); x < Math.ceil(R.x1); x++) if (inB(x, y)) {
      const k = bi(x, y); STAIR[k] = 1;
      if (CODE[k] === C.TR) { SOLID[k] = 0; OWN[k] = 0; CODE[k] = C.G; ARC[k] = 0; }
    }
    stairs.push({ id: s.id, zone: s.zone, dir: dirW(d), ...R, n, rise: RISE, tread: TREAD, top: H1, feats: ids });
  }
  const bridges = [];
  for (const s of plan.bridges) {
    const R = rW(s.u0, s.v0, s.u1, s.v1);
    const ft = add({ k: PK.PLAT, x0: R.x0, y0: R.y0, x1: R.x1, y1: R.y1, h: H1, under: s.under, style: 'balcon', vert: 'puente', g2k: 'puente' });
    const piers = [];
    for (const p of s.piers) { const q = rW(p.u0, p.v0, p.u1, p.v1); piers.push(add({ k: PK.PLAT, ...q, h: H1, style: 'balcon', g2k: 'pila' }).id); }
    // jambas de los extremos (1 m, todo el fondo del tablero): lo que se ve macizo también choca
    {
      const along = R.x1 - R.x0 >= R.y1 - R.y0 ? 'x' : 'y';
      const ends = along === 'x' ? [{ x0: R.x0, x1: R.x0 + 1, y0: R.y0, y1: R.y1 }, { x0: R.x1 - 1, x1: R.x1, y0: R.y0, y1: R.y1 }]
        : [{ x0: R.x0, x1: R.x1, y0: R.y0, y1: R.y0 + 1 }, { x0: R.x0, x1: R.x1, y0: R.y1 - 1, y1: R.y1 }];
      for (const q of ends) piers.push(add({ k: PK.PLAT, ...q, h: H1, style: 'balcon', g2k: 'pila', jamba: true }).id);
    }
    for (let y = Math.floor(R.y0); y < Math.ceil(R.y1); y++) for (let x = Math.floor(R.x0); x < Math.ceil(R.x1); x++) if (inB(x, y)) BRIDGE[bi(x, y)] = 1;
    bridges.push({ id: s.id, zone: s.zone, axis: flip && s.axis === 'v' ? 'v' : s.axis, ...R, h: H1, under: s.under, feat: ft.id, piers });
  }
  // terrazas: rectángulos de hasta 8 × 8 m (la vista los recorta uno a uno)
  const used = new Uint8Array(bw * bh);
  const terr = [];
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
    const k = bi(x, y); if (!SOLID[k] || used[k]) continue;
    let x1 = x + 1; while (x1 < bx0 + bw && x1 - x < 8 && SOLID[bi(x1, y)] && !used[bi(x1, y)]) x1++;
    let y1 = y + 1;
    grow: while (y1 < by0 + bh && y1 - y < 8) { for (let xx = x; xx < x1; xx++) if (!SOLID[bi(xx, y1)] || used[bi(xx, y1)]) break grow; y1++; }
    for (let yy = y; yy < y1; yy++) for (let xx = x; xx < x1; xx++) used[bi(xx, yy)] = 1;
    const ft = add({ k: PK.PLAT, x0: x, y0: y, x1, y1, h: H1, style: 'adarve', vert: 'terraza', g2k: 'terraza' });
    terr.push({ x0: x, y0: y, x1, y1, feat: ft.id });
  }
  // cubiertas de los soportales (rectángulos de hasta 8 × 8 m, con paso por debajo)
  const usedA = new Uint8Array(bw * bh);
  const arcs = [];
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
    const k = bi(x, y); if (!ARC[k] || usedA[k]) continue;
    let x1 = x + 1; while (x1 < bx0 + bw && x1 - x < 8 && ARC[bi(x1, y)] && !usedA[bi(x1, y)]) x1++;
    let y1 = y + 1;
    grow: while (y1 < by0 + bh && y1 - y < 8) { for (let xx = x; xx < x1; xx++) if (!ARC[bi(xx, y1)] || usedA[bi(xx, y1)]) break grow; y1++; }
    for (let yy = y; yy < y1; yy++) for (let xx = x; xx < x1; xx++) usedA[bi(xx, yy)] = 1;
    const ft = add({ k: PK.PLAT, x0: x, y0: y, x1, y1, h: H1, under: UNDER, style: 'adarve', vert: 'soportal', g2k: 'soportal' });
    arcs.push({ x0: x, y0: y, x1, y1, feat: ft.id }); feats.soportal.push(ft.id);
  }
  // ------------------------------------------------------------ cada adarve, alcanzable: escalas donde no llega ninguna escalera
  const ladders = [];
  {
    const up = (x, y) => inB(x, y) && (SOLID[bi(x, y)] || ARC[bi(x, y)] || BRIDGE[bi(x, y)]);
    const comp = new Int32Array(bw * bh).fill(-1), sizes = [], linked = [];
    for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
      if (!up(x, y) || comp[bi(x, y)] >= 0) continue;
      const id = sizes.length, q = [[x, y]]; comp[bi(x, y)] = id; let n = 0;
      while (q.length) { const [cx, cy] = q.pop(); n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (up(nx, ny) && comp[bi(nx, ny)] < 0) { comp[bi(nx, ny)] = id; q.push([nx, ny]); } } }
      sizes.push(n); linked.push(false);
    }
    for (const st of stairs) {
      const xs = [], d = st.dir;
      if (d === 'n') for (let x = Math.floor(st.x0); x < Math.ceil(st.x1); x++) xs.push([x, Math.floor(st.y0) - 1]);
      if (d === 's') for (let x = Math.floor(st.x0); x < Math.ceil(st.x1); x++) xs.push([x, Math.ceil(st.y1)]);
      if (d === 'w') for (let y = Math.floor(st.y0); y < Math.ceil(st.y1); y++) xs.push([Math.floor(st.x0) - 1, y]);
      if (d === 'e') for (let y = Math.floor(st.y0); y < Math.ceil(st.y1); y++) xs.push([Math.ceil(st.x1), y]);
      for (const [x, y] of xs) if (up(x, y)) linked[comp[bi(x, y)]] = true;
    }
    const dirs = [[0, -1, SIDE.S, 'n'], [0, 1, SIDE.N, 's'], [1, 0, SIDE.W, 'e'], [-1, 0, SIDE.E, 'w']];
    const flat = (x, y) => inB(x, y) && (CODE[bi(x, y)] === C.G || CODE[bi(x, y)] === C.WS) && !ARC[bi(x, y)] && !STAIR[bi(x, y)] && !BRIDGE[bi(x, y)] && !nearComp[bi(x, y)] && !SOLID[bi(x, y)];
    for (let id = 0; id < sizes.length; id++) {
      if (linked[id] || sizes[id] < 12) continue;
      let best = null, bs = -1;
      for (let y = by0 + 1; y < by0 + bh - 1; y++) for (let x = bx0 + 1; x < bx0 + bw - 1; x++) {
        if (comp[bi(x, y)] !== id || BRIDGE[bi(x, y)] || (ARC[bi(x, y)] === 2)) continue;
        for (const [dx, dy, face, nm] of dirs) {
          const gx = x + dx, gy = y + dy; if (!flat(gx, gy)) continue;
          // canto recto (las celdas de al lado también son canto) y suelo libre delante
          const lx = dy ? 1 : 0, ly = dx ? 1 : 0;
          if (!(comp[bi(x - lx, y - ly)] === id && comp[bi(x + lx, y + ly)] === id && flat(gx - lx, gy - ly) && flat(gx + lx, gy + ly))) continue;
          let depth = 0; while (depth < 6 && flat(gx + dx * depth, gy + dy * depth)) depth++;
          const z = ZONES[ZONE[bi(gx, gy)] - 1];
          const sc = depth * 10 + (z === 'refugio' || z === 'plaza' ? -40 : 0) + ((x * 7 + y * 13) % 5);
          if (sc > bs) { bs = sc; best = { x, y, gx, gy, dx, dy, face, nm, z }; }
        }
      }
      if (!best || bs < 20) continue;
      const { gx, gy, dx, dy, face } = best;
      const D = 0.6, Wd = 0.7;
      const box = dx === 0
        ? { x0: gx + 0.5 - Wd, x1: gx + 0.5 + Wd, y0: dy > 0 ? gy : gy + 1 - D, y1: dy > 0 ? gy + D : gy + 1 }
        : { y0: gy + 0.5 - Wd, y1: gy + 0.5 + Wd, x0: dx > 0 ? gx : gx + 1 - D, x1: dx > 0 ? gx + D : gx + 1 };
      const ft = add({ k: PK.PLAT, ...box, h: H1, climb: face, style: 'escala', vert: 'escala', g2k: 'escala', noCreature: true });
      for (let o = -1; o <= 1; o++) { const xx = gx + (dy ? o : 0), yy = gy + (dx ? o : 0); if (inB(xx, yy)) STAIR[bi(xx, yy)] = 2; }
      ladders.push({ id: `escala.${ladders.length}`, zone: best.z || 'paso', x: gx + 0.5, y: gy + 0.5, ux: best.x + 0.5, uy: best.y + 0.5, dir: best.nm, feat: ft.id, comp: sizes[id] });
      linked[id] = true;
    }
  }

  // pretiles (1 m sobre el adarve) en los cantos que dan al suelo; huecos cada 16 m para saltar abajo
  const isGround = (x, y) => inB(x, y) && !SOLID[bi(x, y)] && !ARC[bi(x, y)] && (CODE[bi(x, y)] === C.G || CODE[bi(x, y)] === C.WS || CODE[bi(x, y)] === C.WD) && !STAIR[bi(x, y)];
  const nearStair = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (inB(xx, yy) && (STAIR[bi(xx, yy)] || BRIDGE[bi(xx, yy)])) return true; } return false; };
  const PT = 0.45;
  const runs = (axis, side) => {
    // axis 'x': cantos norte/sur de las celdas de terraza (side -1 = norte); 'y': oeste/este
    const A0 = axis === 'x' ? by0 : bx0, A1 = axis === 'x' ? by0 + bh : bx0 + bw;
    const B0 = axis === 'x' ? bx0 : by0, B1 = axis === 'x' ? bx0 + bw : by0 + bh;
    for (let a = A0; a < A1; a++) {
      const ok = [];
      for (let c = B0; c < B1; c++) {
        const x = axis === 'x' ? c : a, y = axis === 'x' ? a : c;
        const nx = axis === 'x' ? x : x + side, ny = axis === 'x' ? y + side : y;
        ok.push(!!((SOLID[bi(x, y)] || ARC[bi(x, y)]) && isGround(nx, ny) && !nearStair(x, y)));
      }
      for (let c = 0; c < ok.length;) {
        if (!ok[c]) { c++; continue; }
        let e = c; while (e < ok.length && ok[e]) e++;
        // tramos de 14 m con un hueco de 2 m (para saltar abajo)
        for (let s0 = c; s0 < e; s0 += 16) {
          const s1 = Math.min(e, s0 + 14); if (s1 - s0 < 2) continue;
          const st = B0 + s0, en = B0 + s1;
          const ft = axis === 'x'
            ? add({ k: PK.LOW, x0: st, x1: en, y0: side < 0 ? a : a + 1 - PT, y1: side < 0 ? a + PT : a + 1, h: H1 + 1.0, under: UNDER, style: 'pretil', g2k: 'pretil' })
            : add({ k: PK.LOW, y0: st, y1: en, x0: side < 0 ? a : a + 1 - PT, x1: side < 0 ? a + PT : a + 1, h: H1 + 1.0, under: UNDER, style: 'pretil', g2k: 'pretil' });
          feats.pretil.push(ft.id);
        }
        c = e;
      }
    }
  };
  runs('x', -1); runs('x', 1); runs('y', -1); runs('y', 1);
  for (const t of terr) feats.terraza.push(t.feat);

  // escondites
  const hides = [];
  for (const h of plan.hides) {
    const R = rW(h.u0, h.v0, h.u1, h.v1);
    const hd = { id: `g2s03.${h.id}`, f: f0, ...R, kind: 'escondite', g2: h.kind, site: site.id };
    L.hides.push(hd); hides.push(hd);
  }

  // ------------------------------------------------------------ rejas y secretos (cerrados = muro)
  const gates = plan.gates.map((q) => ({ ...q, ...rW(q.u0, q.v0, q.u1, q.v1), cells: null }));
  const secrets = plan.secrets.map((q) => ({ ...q, ...rW(q.u0, q.v0, q.u1, q.v1) }));
  plan.gates.forEach((pg, n) => {
    const q = gates[n];
    q.cells = [];
    if (pg.cells) for (const [u, v] of pg.cells) { const p = toW(u, v); q.cells.push(p.y * W + p.x); }
    else for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) if (inB(x, y)) q.cells.push(y * W + x);
  });
  for (const q of secrets) { q.cells = []; for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) if (inB(x, y)) q.cells.push(y * W + x); }
  // rejas, rastrillo y grietas: cerrado = muro (choca, tapa la vista y el sonido); abierto = suelo
  const setPass = (q, open, hh) => {
    q.open = open ? 1 : 0;
    for (const i of q.cells) { g[i] = open ? T.FLOOR : T.WALL; if (!open) WH[i] = Math.round(hh * 16); }
    w.flowStampId = (w.flowStampId || 0) + 1;    // los campos de flujo cacheados ya no valen
  };
  for (const q of gates) setPass(q, q.open, q.kind === 'portcullis' ? 6.4 : WALL_H.plaza);
  for (const q of secrets) setPass(q, q.open, WALL_H.refugio);

  // ------------------------------------------------------------ trazado del contrato (zonas, piezas, anclas)
  const anchors = plan.anchors.map((a) => { const p = toW(a.u, a.v); return { id: a.id, zone: a.zone, kind: a.kind, x: p.x + (a.u % 1), y: p.y + (flip ? -(a.v % 1) : a.v % 1), h: 0, yaw: flip && a.yaw != null ? Math.PI - a.yaw : a.yaw ?? 0, surfaceId: 'suelo' }; });
  // la palanca de la Brecha es la de siempre (w.pois): su ancla se pone donde está
  const lever = (w.pois || []).find((p) => p.kind === 'lever' && /r01-r02\.brecha/.test(p.id || ''));
  const la = anchors.find((a) => a.id === 'brecha.palanca'); if (lever && la) { la.x = lever.x; la.y = lever.y; }

  const zoneOf = (x, y) => (inB(x, y) ? ZONES[ZONE[bi(x, y)] - 1] || null : null);
  const layer = {
    version: G2S03_VERSION, seed: w.seed >>> 0, flip,
    x0: bx0, y0: by0, w: bw, h: bh, ix0, iy0, Iw, Ih,
    CODE, ZONE, SOLID, WATER, OWN, STAIR, BRIDGE, ARC, cells, arcades: arcs,
    water: WATER, plan, comps: comps.map((c) => ({ id: c.id, kind: c.kind, side: c.side, cx: c.cx, cy: c.cy, n: c.cells.length })), conn,
    stairs, bridges, ladders, terraces: terr, rondaMouths, hides, gates, secrets, anchors, feats, offFeats: offN, site: site.id,
    inBlock: inB,
    zoneAt: zoneOf,
    /** altura de la terraza maciza en (x, y) o 0 */
    solidTop(x, y) { x = Math.floor(x); y = Math.floor(y); return inB(x, y) ? SOLID[bi(x, y)] / 10 : 0; },
    solidIdx(i) { const x = i % W, y = (i / W) | 0; return inB(x, y) && SOLID[bi(x, y)] > 0; },
    /** 0 seco · 1 agua somera · 2 agua honda */
    waterAt(x, y) { x = Math.floor(x); y = Math.floor(y); return inB(x, y) ? WATER[bi(x, y)] : 0; },
    stairIdx(i) { const x = i % W, y = (i / W) | 0; return inB(x, y) && STAIR[bi(x, y)] > 0; },
    ownedIdx(i) { const x = i % W, y = (i / W) | 0; return inB(x, y) && OWN[bi(x, y)] === 1; },
    has(i) { return cells.has(i); },
    /** abre o cierra una reja, el rastrillo o una grieta; devuelve true si cambió */
    setGate(id, open) {
      const q = gates.find((t) => t.id === id) || secrets.find((t) => t.id === id); if (!q || !!q.open === !!open) return false;
      setPass(q, open, q.kind === 'portcullis' ? 6.4 : q.kind === 'grate' ? WALL_H.plaza : WALL_H.refugio); return true;
    },
  };

  // piezas del contrato: terrazas, muros altos, pretiles, escaleras, puentes, agua y accesorios (anclas)
  const pieces = [];
  for (const t of terr) pieces.push({ id: `terraza.${t.feat}`, zone: zoneOf((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2) || 'paso', kind: 'terrace', x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, h: 0, width: t.x1 - t.x0, depth: t.y1 - t.y0, height: H1, yaw: 0, surfaceId: 'adarve' });
  for (const t of arcs) pieces.push({ id: `soportal.${t.feat}`, zone: zoneOf((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2) || 'paso', kind: 'arcade', x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, h: UNDER, width: t.x1 - t.x0, depth: t.y1 - t.y0, height: H1 - UNDER, yaw: 0, surfaceId: 'adarve' });
  // muros altos: tiras fusionadas por filas
  for (let y = by0; y < by0 + bh; y++) {
    let x = bx0;
    while (x < bx0 + bw) {
      const k = bi(x, y), c = CODE[k];
      if (!(OWN[k] && (c === C.TW || c === C.GATE || c === C.SEC))) { x++; continue; }
      const kind = c === C.GATE ? 'gate' : c === C.SEC ? 'crack' : 'wall', hh = WH[y * W + x] / 16;
      let x1 = x + 1;
      while (x1 < bx0 + bw && OWN[bi(x1, y)] && CODE[bi(x1, y)] === c && WH[y * W + x1] === WH[y * W + x]) x1++;
      pieces.push({ id: `${kind}.${x}.${y}`, zone: zoneOf(x, y) || 'paso', kind, x: (x + x1) / 2, y: y + 0.5, h: 0, width: x1 - x, depth: 1, height: hh, yaw: 0, surfaceId: kind === 'wall' && WALLK[k] === 1 ? 'muralla' : 'sillar' });
      x = x1;
    }
  }
  for (const id of feats.pretil) { const f = L.feats[id]; pieces.push({ id: `pretil.${id}`, zone: zoneOf((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2) || 'paso', kind: 'parapet', x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, h: H1, width: f.x1 - f.x0, depth: f.y1 - f.y0, height: 1.0, yaw: 0, surfaceId: 'adarve' }); }
  for (const s of stairs) pieces.push({ id: `escalera.${s.id}`, zone: s.zone, kind: 'stair', x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, h: 0, width: s.x1 - s.x0, depth: s.y1 - s.y0, height: H1, yaw: { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 }[s.dir], surfaceId: 'peldano', dir: s.dir, steps: s.n });
  for (const q of ladders) pieces.push({ id: q.id, zone: q.zone, kind: 'ladder', x: q.x, y: q.y, h: 0, width: 1.4, depth: 0.6, height: H1, yaw: { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 }[q.dir], surfaceId: 'madera' });
  for (const q of bridges) {
    pieces.push({ id: `puente.${q.id}`, zone: q.zone, kind: 'bridge', x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, h: q.under, width: q.x1 - q.x0, depth: q.y1 - q.y0, height: H1 - q.under, yaw: 0, surfaceId: 'puente', axis: q.axis });
    for (const pid of q.piers) { const f = L.feats[pid]; pieces.push({ id: `pila.${pid}`, zone: q.zone, kind: 'pier', x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, h: 0, width: f.x1 - f.x0, depth: f.y1 - f.y0, height: q.under, yaw: 0, surfaceId: 'sillar' }); }
  }
  // agua: tiras por filas
  for (let y = by0; y < by0 + bh; y++) {
    let x = bx0;
    while (x < bx0 + bw) {
      const k = bi(x, y), wv = WATER[k]; if (!wv) { x++; continue; }
      let x1 = x + 1; while (x1 < bx0 + bw && WATER[bi(x1, y)] === wv) x1++;
      pieces.push({ id: `agua.${x}.${y}`, zone: zoneOf(x, y) || 'jardin', kind: wv === 2 ? 'water' : 'shallow', x: (x + x1) / 2, y: y + 0.5, h: wv === 2 ? -0.6 : -0.08, width: x1 - x, depth: 1, height: 0, yaw: 0, surfaceId: wv === 2 ? 'agua' : 'vado' });
      x = x1;
    }
  }
  for (const a of anchors) pieces.push({ id: `prop.${a.id}`, zone: a.zone, kind: a.kind, x: a.x, y: a.y, h: a.h, width: 1, depth: 1, height: 1, yaw: a.yaw, surfaceId: 'suelo' });
  layer.layout = { seed: w.seed >>> 0, version: G2S03_VERSION, zones: ZONES.slice(), pieces, anchors };

  // ------------------------------------------------------------ composición de la vista y sus estorbos (chocan de verdad)
  attachViewLayout(w, layer);
  const covered = (i) => !!layer.obsCell?.(i);
  // ------------------------------------------------------------ R1: reparto de celdas con la misma longitud
  const old = w.cellsByRegion?.[f0]?.[3];
  if (old && old.length) {
    const valid = [];
    for (let y = iy0; y < iy0 + Ih; y++) for (let x = ix0; x < ix0 + Iw; x++) {
      const k = bi(x, y), i = y * W + x;
      if (g[i] !== T.FLOOR || SOLID[k] || STAIR[k] || WATER[k] || BRIDGE[k] || w.region[f0][i] !== 3 || covered(i)) continue;
      const z = ZONE[k]; if (z === ZN('refugio')) continue;          // nada aparece en el refugio oculto
      valid.push(i);
    }
    if (valid.length) {
      const n = old.length;
      for (let j = 0; j < n; j++) old[j] = valid[Math.floor(j * valid.length / n)];
    }
    layer.cellRemap = { n: old.length, valid: valid.length };
    layer.valid = valid;
  }
  /** suelo seguro más cercano (planta baja, fuera del refugio y del agua), mejor si es de la misma zona */
  layer.safeSpot = (x, y, zone = zoneOf(Math.floor(x), Math.floor(y))) => {
    const V = layer.valid || [];
    let best = -1, bd = 1e18;
    for (const i of V) {
      const cx = (i % W) + 0.5, cy = ((i / W) | 0) + 0.5;
      const d = (cx - x) ** 2 + (cy - y) ** 2 + (zone && ZONES[ZONE[bi(cx | 0, cy | 0)] - 1] !== zone ? 400 : 0);
      if (d < bd && !w.circleBlocked(f0, cx, cy, 0.55)) { bd = d; best = i; }
    }
    return best < 0 ? null : { x: (best % W) + 0.5, y: ((best / W) | 0) + 0.5 };
  };
  // apariciones de la población y puntos de interés del bloque que hayan quedado en la piedra, en el agua o en el refugio
  // secreto: al suelo libre más cercano (mismo id, sin azar)
  const okAt = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), k = bi(xi, yi), i = yi * W + xi; return g[i] === T.FLOOR && !SOLID[k] && !STAIR[k] && !WATER[k] && ZONE[k] !== ZN('refugio') && !covered(i) && !layer.obsHit?.(x, y, 0.5, 0) && !w.circleBlocked(f0, x, y, 0.5); };
  const prevCtx = w.pkCtx; w.pkCtx = null;
  layer.moved = 0;
  try {
    const fix = (o) => {
      if (!inB(o.x, o.y) || (o.floor || 0) !== f0 || okAt(o.x, o.y)) return;
      let best = null, bd = 1e9;
      for (let r = 1; r <= 40 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = Math.floor(o.x) + dx + 0.5, y = Math.floor(o.y) + dy + 0.5;
        if (!inB(x, y) || !okAt(x, y)) continue;
        const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { x, y }; }
      }
      if (best) { o.x = best.x; o.y = best.y; layer.moved++; }
    };
    if (w.pop) for (const sp of w.pop.allSpawns()) fix(sp);
    for (const p of w.pois || []) if (!/r01-r02\.brecha/.test(p.id || '') && !(hollowCells && hollowCells.has(Math.floor(p.y) * W + Math.floor(p.x)))) fix(p);
  } finally { w.pkCtx = prevCtx; }
  return layer;
}
