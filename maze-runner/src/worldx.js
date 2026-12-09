/* =============================================================
   Misión 3 — Expansión del mundo por sectores (Las Ruinas Exteriores).

   Se ejecuta al final de World.build(), cuando la Región 1 ya está hecha:
   1. La rejilla física crece hacia el este y el sur. La Región 1 se queda
      en el origen con las MISMAS coordenadas (las partidas guardadas guardan
      posiciones del mundo) y el mismo contenido. Sólo se abren las celdas de
      su muro exterior donde hay una conexión (puertas que empiezan cerradas).
   2. Cada sector nuevo se genera en su rectángulo con su propio flujo de
      números aleatorios (`sector:r02.s05`): jamás se toca world.rng, así la
      Región 1 se regenera igual que siempre al cargar (ADR-004).
   3. Los enlaces de src/data/regions.js se tallan en los muros comunes; se
      garantiza que cada entrada lleva a suelo por los dos lados.
   4. Detalle físico: pilares, columnatas, obeliscos, escombros bajos y
      pasillos estrechos, sin romper la conectividad (se repara con BFS).
   5. Puntos de interés (cofres, restos, vetas, palancas, refugios…) y
      puntos de aparición de criaturas, con ids estables.

   No importa world.js (lo recibe todo por parámetro): sin dependencias
   circulares y válido para el archivo único.
   ============================================================= */
import { makeRng, hashString } from './rng.js';
import { BIOMES, REGIONS, SECTORS, LINKS } from './data/regions.js';
import { NO_SECTOR } from './sectors.js';

/** doorIdx >= GATE_BASE ⇒ world.gates[doorIdx - GATE_BASE] (portones de los enlaces). */
export const GATE_BASE = 1000;
export const XGEN_VERSION = 1;
const ABYSS = 5;          // celdas lógicas de vacío que continúan el Acantilado en la expansión

const streamRng = (seed, key) => makeRng((hashString(`${seed >>> 0}:${key}`) ^ 0x9e3779b9) >>> 0);

/**
 * Amplía `w` (World recién generado) con las regiones por sectores.
 * K = { T, FL, DIL, HEIGHTS } del motor.
 */
export function expandWorld(w, K) {
  const { T, FL, DIL } = K;
  const reg = REGIONS.r02;
  const LW1 = w.lw, LH1 = w.lh, W1 = w.W, H1 = w.H;
  w.r1 = { x0: 0, y0: 0, x1: W1, y1: H1, W: W1, H: H1, lw: LW1, lh: LH1 };
  w.r1DoorCount = w.doors.length;
  w.r1HatchCount = w.hatches.length;
  w.xgenVersion = XGEN_VERSION;
  const LW = LW1 + reg.size.east, LH = LH1 + reg.size.south;
  const N = LW * LH;
  const X = {
    lw: LW, lh: LH,
    grid: [new Uint8Array(N).fill(T.WALL), new Uint8Array(N).fill(T.WALL)],
    region: [new Uint8Array(N).fill(NO_SECTOR), new Uint8Array(N).fill(NO_SECTOR)],
    biome: [new Uint8Array(N).fill(3), new Uint8Array(N).fill(4)],
    hgt: [new Uint16Array(N), new Uint16Array(N)],
    gate: [new Int16Array(N).fill(-1), new Int16Array(N).fill(-1)],
    mode: new Uint8Array(N),        // 1 = pasillo estrecho al dilatar
    lock: new Uint8Array(N),        // 1 = reservado (vacío del Acantilado o su muro)
    tag: new Uint8Array(N),         // 1 = zona derrumbada, 2 = sala, 3 = plaza (para el detalle)
  };
  const li = (x, y) => y * LW + x;
  const inR1 = (x, y) => x < LW1 && y < LH1;

  /* ---------------------------------------------- 1. rectángulos de sectores */
  const rrng = streamRng(w.seed, 'region:r02');
  const colB = [0, w.blocks[1].x0 / DIL, w.blocks[2].x0 / DIL, LW1];
  const rowB = [0, w.blocks[3].y0 / DIL, w.blocks[6].y0 / DIL, LH1];
  const EW = reg.size.east;
  const ew0 = Math.round(EW / 3) + 2 * (rrng.int(3) - 1), ew1 = Math.round(EW / 3) + 2 * (rrng.int(3) - 1);
  const eCol = [LW1, LW1 + ew0, LW1 + ew0 + ew1, LW];
  const eRow = [0, rowB[1], rowB[2], LH];
  const sCol = colB, sRow = [LH1, LH];
  const sectors = [];
  for (const [id, d] of Object.entries(SECTORS)) {
    if (d.region !== 'r02' || d.floor === 'under') continue;
    const sl = d.slot, cw = sl.cw || 1, rh = sl.rh || 1;
    const C = sl.band === 'east' ? eCol : sCol, R = sl.band === 'east' ? eRow : sRow;
    const x0 = C[sl.c], x1 = C[sl.c + cw], y0 = R[sl.r], y1 = R[sl.r + rh];
    sectors.push({ id, n: d.n, def: d, floor: FL.SURFACE, lr: { x0, y0, w: x1 - x0, h: y1 - y0 } });
  }
  for (const [id, d] of Object.entries(SECTORS)) {
    if (d.region !== 'r02' || d.floor !== 'under') continue;
    const rs = d.under.map((u) => sectors.find((s) => s.id === u)).filter(Boolean);
    const x0 = Math.min(...rs.map((s) => s.lr.x0)), y0 = Math.min(...rs.map((s) => s.lr.y0));
    const x1 = Math.max(...rs.map((s) => s.lr.x0 + s.lr.w)), y1 = Math.max(...rs.map((s) => s.lr.y0 + s.lr.h));
    sectors.push({ id, n: d.n, def: d, floor: FL.UNDER, lr: { x0, y0, w: x1 - x0, h: y1 - y0 } });
  }
  const byId = new Map(sectors.map((s) => [s.id, s]));
  for (const s of sectors) {
    const { x0, y0, w: sw, h: sh } = s.lr, f = s.floor, bio = BIOMES[s.def.biome]?.tile ?? 3;
    const hh = Math.round((s.def.wallH || 12) * 16);
    for (let y = y0; y < y0 + sh; y++) for (let x = x0; x < x0 + sw; x++) {
      const i = li(x, y);
      X.region[f][i] = s.n; X.biome[f][i] = bio; X.hgt[f][i] = hh;
    }
  }

  /* ---------------------------------------------- 2. el Acantilado continúa */
  const voids = [];
  const lg0 = w.lgrid[FL.SURFACE];
  for (let y = 0; y < LH1; y++) for (let x = 0; x < LW1; x++) if (lg0[y * LW1 + x] === T.VOID) voids.push([x, y]);
  if (voids.length) {
    let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
    for (const [x, y] of voids) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
    for (let y = Math.max(0, by0 - ABYSS - 1); y <= Math.min(LH - 1, by1 + ABYSS + 1); y++) {
      for (let x = Math.max(0, bx0 - ABYSS - 1); x <= Math.min(LW - 1, bx1 + ABYSS + 1); x++) {
        if (inR1(x, y)) continue;
        let d = 1e9;
        for (const [vx, vy] of voids) d = Math.min(d, Math.max(Math.abs(vx - x), Math.abs(vy - y)));
        if (d <= ABYSS) { X.grid[FL.SURFACE][li(x, y)] = T.VOID; X.lock[li(x, y)] = 1; }
        else if (d === ABYSS + 1) X.lock[li(x, y)] = 1; // muro que bordea el abismo
      }
    }
  }

  /* ---------------------------------------------- 3. arquetipos */
  for (const s of sectors) {
    const rng = streamRng(w.seed, 'sector:' + s.id);
    const G = X.grid[s.floor];
    const { x0, y0, w: sw, h: sh } = s.lr;
    const ctx = {
      s, rng, f: s.floor, G, X, li, T,
      ix0: x0 + 1, iy0: y0 + 1, ix1: x0 + sw - 2, iy1: y0 + sh - 2,   // interior (inclusivo)
      free: (x, y) => x >= x0 + 1 && y >= y0 + 1 && x <= x0 + sw - 2 && y <= y0 + sh - 2 && !(s.floor === FL.SURFACE && X.lock[li(x, y)]),
      set: (x, y, t = T.FLOOR) => { if (ctx.free(x, y)) G[li(x, y)] = t; },
      is: (x, y, t = T.FLOOR) => x >= 0 && y >= 0 && x < LW && y < LH && G[li(x, y)] === t,
    };
    s.ctx = ctx;
    s.feat = { rooms: [], plaza: null, tower: null, collapse: [], chambers: [] };
    (ARCH[s.def.arch] || ARCH.derrumbe)(ctx, s);
  }

  /* ---------------------------------------------- 4. enlaces */
  const gates = [];
  w.gates = gates;
  w.r1Gate = { cells: new Set(), list: [] };
  const sectorAt = (id) => byId.get(id);
  const r1Rect = (id) => {
    const n = SECTORS[id].n, b = w.blocks.find((bb) => bb.sector === n);
    return { x0: b.x0 / DIL, y0: b.y0 / DIL, w: b.w / DIL, h: b.h / DIL, block: b };
  };
  const physOpens = [];   // celdas lógicas de la R1 que se abren (sólo en la rejilla física)
  const linkRes = [];
  for (const L of LINKS) {
    let a = L.a, b = L.b;
    if (L.pick) {
      const exitN = w.exitBlock?.sector;
      a = L.pick.find((p) => SECTORS[p].n !== exitN) || L.pick[0];
      b = L.pickB[a];
    }
    const lrng = streamRng(w.seed, 'link:' + L.id);
    const res = { id: L.id, type: L.type, a, b, def: L, ok: false };
    linkRes.push(res);
    if (L.type === 'vertical') { carveVertical(res, sectorAt(a), sectorAt(b), lrng); continue; }
    if (L.type === 'sealed') { carveSealed(res, sectorAt(a), L.side, lrng); continue; }
    const A = SECTORS[a].region === 'r01' ? { r1: true, id: a, lr: r1Rect(a), n: SECTORS[a].n } : sectorAt(a);
    const B = sectorAt(b);
    carveBetween(res, A, B, lrng);
  }
  w.links = linkRes;

  function makeGate(res, kind, lx, ly, axis, extra = {}) {
    const g = { id: res.id, kind, lx, ly, axis, open: 0, target: 0, link: res.id, a: res.a, b: res.b, name: res.def.name || '', ...extra };
    g.gi = gates.length;
    gates.push(g);
    return g;
  }

  /** Abre el paso entre dos rectángulos vecinos (cada uno con su muro). */
  function carveBetween(res, A, B, lrng) {
    const ra = A.lr, rb = B.lr;
    let horiz = null; // true: A a la izquierda/derecha de B (paso a lo largo de x)
    let border = null;
    if (ra.x0 + ra.w === rb.x0 || rb.x0 + rb.w === ra.x0) {
      horiz = true;
      const left = ra.x0 + ra.w === rb.x0 ? ra : rb;
      const lo = Math.max(ra.y0, rb.y0) + 1, hi = Math.min(ra.y0 + ra.h, rb.y0 + rb.h) - 2;
      border = { lo, hi, xa: left.x0 + left.w - 1, xb: left.x0 + left.w };
    } else if (ra.y0 + ra.h === rb.y0 || rb.y0 + rb.h === ra.y0) {
      horiz = false;
      const top = ra.y0 + ra.h === rb.y0 ? ra : rb;
      const lo = Math.max(ra.x0, rb.x0) + 1, hi = Math.min(ra.x0 + ra.w, rb.x0 + rb.w) - 2;
      border = { lo, hi, ya: top.y0 + top.h - 1, yb: top.y0 + top.h };
    }
    if (!border || border.hi < border.lo) { res.error = 'no son vecinos'; return; }
    const aFirst = horiz ? (ra.x0 < rb.x0) : (ra.y0 < rb.y0);  // ¿A es el de la izquierda/arriba?
    // la R1: sólo filas/columnas de celda de laberinto (impares respecto al bloque) y fuera del Acantilado
    const cands = [];
    for (let k = border.lo; k <= border.hi; k++) {
      if (A.r1) {
        const b0 = horiz ? ra.y0 : ra.x0;
        if ((k - b0) % 2 !== 1) continue;
        const blk = ra.block;
        if (blk.cliff && horiz) {
          const by0 = blk.y0 / DIL, bh = blk.h / DIL, S = blk.cliff.S;
          if (blk.cliff.side === 'top' ? k < by0 + S + 1 : k > by0 + bh - S - 2) continue;
        }
      }
      // celdas del lado de la expansión: ni vacío ni reservadas
      const exp = horiz ? [[border.xa, k], [border.xb, k]] : [[k, border.ya], [k, border.yb]];
      if (exp.some(([x, y]) => !inR1(x, y) && X.lock[li(x, y)])) continue;
      const innerA = horiz ? [aFirst ? border.xa - 1 : border.xb + 1, k] : [k, aFirst ? border.ya - 1 : border.yb + 1];
      const innerB = horiz ? [aFirst ? border.xb + 1 : border.xa - 1, k] : [k, aFirst ? border.yb + 1 : border.ya - 1];
      if (!A.r1 && X.lock[li(...innerA)]) continue;
      if (X.lock[li(...innerB)]) continue;
      // preferencia: suelo ya presente detrás por los dos lados
      const fa = A.r1 ? 2 : (X.grid[A.floor][li(...innerA)] === T.FLOOR ? 2 : 0);
      const fb = X.grid[B.floor][li(...innerB)] === T.FLOOR ? 2 : 0;
      cands.push({ k, sc: fa + fb + lrng.next(), innerA, innerB });
    }
    if (!cands.length) { res.error = 'sin hueco válido en el muro común'; return; }
    cands.sort((p, q) => q.sc - p.sc);
    const c = cands[Math.min(cands.length - 1, lrng.int(Math.min(3, cands.length)))];
    const k = c.k;
    const cellA = horiz ? [aFirst ? border.xa : border.xb, k] : [k, aFirst ? border.ya : border.yb];
    const cellB = horiz ? [aFirst ? border.xb : border.xa, k] : [k, aFirst ? border.yb : border.ya];
    const axis = horiz ? 'h' : 'v';
    // pasillo de entrada hasta el primer suelo (lado de la expansión)
    if (!A.r1) tunnel(A, c.innerA, horiz ? (aFirst ? -1 : 1) : 0, horiz ? 0 : (aFirst ? -1 : 1));
    tunnel(B, c.innerB, horiz ? (aFirst ? 1 : -1) : 0, horiz ? 0 : (aFirst ? 1 : -1));
    const t = res.type;
    res.cells = [cellA, cellB];
    res.inner = { a: c.innerA, b: c.innerB };
    res.axis = axis;
    if (t === 'open') {
      if (A.r1) physOpens.push({ x: cellA[0], y: cellA[1], t: T.FLOOR });
      else X.grid[FL.SURFACE][li(...cellA)] = T.FLOOR;
      X.grid[FL.SURFACE][li(...cellB)] = T.FLOOR;
      res.ok = true;
      return;
    }
    if (t === 'collapsed') {
      // derrumbe: se ve el arco caído, no se pasa (muro bajo de escombro)
      for (const cc of [cellA, cellB]) if (!(A.r1 && cc === cellA)) { X.hgt[FL.SURFACE][li(...cc)] = 40; X.tag[li(...cc)] = 4; }
      res.ok = true;
      return;
    }
    // portón: la hoja está en la celda del lado b (o de la R1, para que la R1 no se toque más que en su muro)
    const gCell = A.r1 ? cellA : cellB, oCell = A.r1 ? cellB : cellA;
    X.grid[FL.SURFACE][li(...oCell)] = T.FLOOR;
    const sideOf = (which) => (which === 'a' ? A : B);
    const extra = {};
    if (t === 'door') extra.leverSide = res.def.lever;
    if (t === 'shortcut') extra.leverSide = res.def.openFrom;
    if (t === 'oneway') extra.fromSide = res.def.from;
    if (t === 'locked') extra.req = res.def.req;
    if (t === 'secret') extra.hidden = true;
    const g = makeGate(res, t, gCell[0], gCell[1], axis, extra);
    // lado de cada sector respecto a la puerta (para saber desde dónde se acerca alguien)
    g.aDir = horiz ? (aFirst ? -1 : 1) : (aFirst ? -1 : 1);
    g.horiz = horiz;
    g.inner = res.inner;
    if (A.r1) { physOpens.push({ x: gCell[0], y: gCell[1], t: T.DOOR, gi: g.gi }); }
    else { X.grid[FL.SURFACE][li(...gCell)] = T.DOOR; X.gate[FL.SURFACE][li(...gCell)] = g.gi; }
    void sideOf;
    res.ok = true;
  }

  /** Talla desde (x,y) en dirección (dx,dy) hasta tocar suelo del sector. */
  function tunnel(S, [x, y], dx, dy) {
    const G = X.grid[S.floor], ctx = S.ctx;
    for (let k = 0; k < 40; k++) {
      const cx = x + dx * k, cy = y + dy * k;
      if (!ctx.free(cx, cy)) return;
      const was = G[li(cx, cy)];
      if (k > 0 && was !== T.WALL) return;
      G[li(cx, cy)] = T.FLOOR;
      // al llegar a una celda con suelo a los lados, basta
      if (k > 0 && (G[li(cx + dy, cy + dx)] === T.FLOOR || G[li(cx - dy, cy - dx)] === T.FLOOR)) return;
    }
  }

  function carveVertical(res, S, U, lrng) {
    if (!S || !U) { res.error = 'sector inexistente'; return; }
    const G = X.grid[FL.SURFACE], GU = X.grid[FL.UNDER];
    // celda de suelo del sector de arriba, lejos de los bordes, dentro de la cripta
    const opts = [];
    for (let y = S.ctx.iy0 + 2; y <= S.ctx.iy1 - 2; y++) for (let x = S.ctx.ix0 + 2; x <= S.ctx.ix1 - 2; x++) {
      if (G[li(x, y)] !== T.FLOOR || X.lock[li(x, y)]) continue;
      if (!U.ctx.free(x, y)) continue;
      let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G[li(x + dx, y + dy)] === T.FLOOR) n++;
      if (n >= 2) opts.push({ x, y, sc: lrng.next() + (GU[li(x, y)] === T.FLOOR ? 0.5 : 0) });
    }
    if (!opts.length) { res.error = 'sin celda para la escalera'; return; }
    opts.sort((p, q) => q.sc - p.sc);
    const c = opts[0];
    G[li(c.x, c.y)] = T.HATCH_DOWN;
    GU[li(c.x, c.y)] = T.HATCH_UP;
    // sala de llegada abajo y unión con el resto de la cripta
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && U.ctx.free(c.x + dx, c.y + dy)) GU[li(c.x + dx, c.y + dy)] = T.FLOOR;
    joinToFloor(U, c.x, c.y);
    res.hatch = { x: c.x, y: c.y };
    res.ok = true;
  }

  function carveSealed(res, S, side, lrng) {
    if (!S) { res.error = 'sector inexistente'; return; }
    const r = S.lr, opts = [], G0 = X.grid[FL.SURFACE];
    // fila/columna pegada al muro exterior con suelo a 1–3 celdas hacia dentro
    const depth = (cx, cy, dx, dy) => { for (let k = 0; k < 4; k++) { const x = cx + dx * k, y = cy + dy * k; if (X.lock[li(x, y)]) return -1; if (G0[li(x, y)] === T.FLOOR) return k; } return -1; };
    if (side === 'east') { for (let y = r.y0 + 2; y < r.y0 + r.h - 2; y++) { const d = depth(r.x0 + r.w - 2, y, -1, 0); if (d >= 0) opts.push([r.x0 + r.w - 1, y, 'h', [r.x0 + r.w - 2, y], d, -1, 0]); } }
    else { for (let x = r.x0 + 2; x < r.x0 + r.w - 2; x++) { const d = depth(x, r.y0 + r.h - 2, 0, -1); if (d >= 0) opts.push([x, r.y0 + r.h - 1, 'v', [x, r.y0 + r.h - 2], d, 0, -1]); } }
    if (!opts.length) { res.error = 'sin muro exterior con pasillo detrás'; return; }
    opts.sort((p, q) => p[4] - q[4]);
    const best = opts.filter((o) => o[4] === opts[0][4]);
    const [x, y, axis, inner, d, ddx, ddy] = best[lrng.int(best.length)];
    for (let k = 0; k < d; k++) G0[li(inner[0] + ddx * k, inner[1] + ddy * k)] = T.FLOOR;
    const g = makeGate(res, 'sealed', x, y, axis, { to: res.b });
    X.grid[FL.SURFACE][li(x, y)] = T.DOOR; X.gate[FL.SURFACE][li(x, y)] = g.gi;
    g.inner = { a: inner, b: inner };
    res.cells = [[x, y]];
    res.ok = true;
  }

  /** Une (x,y) con el suelo más cercano del sector tallando en línea recta (BFS por muros). */
  function joinToFloor(S, x, y) {
    const G = X.grid[S.floor], ctx = S.ctx;
    const seen = new Map(); const q = [[x, y]]; seen.set(li(x, y), null);
    let found = null;
    // primero, conjunto de suelo ya conectado a (x,y) sin tallar
    const reach = new Set([li(x, y)]); const qq = [[x, y]];
    while (qq.length) { const [cx, cy] = qq.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy, k = li(nx, ny); if (reach.has(k) || !ctx.free(nx, ny) || G[k] === T.WALL) continue; reach.add(k); qq.push([nx, ny]); } }
    let head = 0;
    while (head < q.length) {
      const [cx, cy] = q[head++];
      if (!reach.has(li(cx, cy)) && G[li(cx, cy)] !== T.WALL) { found = [cx, cy]; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, k = li(nx, ny);
        if (seen.has(k) || !ctx.free(nx, ny)) continue;
        seen.set(k, li(cx, cy)); q.push([nx, ny]);
      }
    }
    if (!found) return;
    let k = li(...found);
    while (k != null) { if (G[k] === T.WALL) G[k] = T.FLOOR; k = seen.get(k); }
  }

  /* ---------------------------------------------- 5. conectividad lógica por sector */
  for (const s of sectors) {
    const G = X.grid[s.floor], ctx = s.ctx;
    // semillas: las entradas del sector (pasillos de enlace, escaleras)
    const seeds = [];
    for (const r of linkRes) {
      if (!r.ok) continue;
      if (r.inner) { if (r.a === s.id && r.inner.a) seeds.push(r.inner.a); if (r.b === s.id && r.inner.b) seeds.push(r.inner.b); }
      if (r.hatch && (r.a === s.id || r.b === s.id)) seeds.push([r.hatch.x, r.hatch.y]);
    }
    if (!seeds.length) for (let y = ctx.iy0; y <= ctx.iy1 && !seeds.length; y++) for (let x = ctx.ix0; x <= ctx.ix1; x++) if (G[li(x, y)] === T.FLOOR) { seeds.push([x, y]); break; }
    const pass = (t) => t !== T.WALL && t !== T.VOID;
    const flood = () => {
      const seen = new Uint8Array(N); const q = [];
      for (const [x, y] of seeds) if (pass(G[li(x, y)])) { seen[li(x, y)] = 1; q.push(li(x, y)); }
      while (q.length) {
        const c = q.pop(), cx = c % LW, cy = (c / LW) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < s.lr.x0 || ny < s.lr.y0 || nx >= s.lr.x0 + s.lr.w || ny >= s.lr.y0 + s.lr.h) continue;
          const k = li(nx, ny);
          if (seen[k] || !pass(G[k])) continue;
          seen[k] = 1; q.push(k);
        }
      }
      return seen;
    };
    // las entradas unidas entre sí (si un generador dejó islas, se tallan pasillos)
    for (let it = 0; it < 6; it++) {
      const seen = flood();
      const lost = seeds.find(([x, y]) => !seen[li(x, y)]);
      if (!lost) break;
      joinToFloor(s, lost[0], lost[1]);
    }
    const seen = flood();
    for (let y = s.lr.y0; y < s.lr.y0 + s.lr.h; y++) for (let x = s.lr.x0; x < s.lr.x0 + s.lr.w; x++) {
      const k = li(x, y);
      if (G[k] === T.FLOOR && !seen[k]) G[k] = T.WALL;     // bolsas sin salida: se rellenan
    }
  }

  /* ---------------------------------------------- 6. rejilla física nueva */
  const W = LW * DIL, H = LH * DIL, NP = W * H;
  const old = { grid: w.grid, region: w.region, biome: w.biome, sky: w.sky, wallH: w.wallH, ceilH: w.ceilH, doorIdx: w.doorIdx };
  const mk = (Ctor, fill = 0) => [new Ctor(NP).fill(fill), new Ctor(NP).fill(fill)];
  const grid = mk(Uint8Array, T.WALL), region = mk(Uint8Array, NO_SECTOR), biome = mk(Uint8Array, 3), sky = mk(Uint8Array), wallH = mk(Uint16Array), ceilH = mk(Uint16Array), doorIdx = mk(Int16Array, -1);
  for (let f = 0; f < 2; f++) {
    for (let y = 0; y < H1; y++) {
      const o = y * W1, n = y * W;
      grid[f].set(old.grid[f].subarray(o, o + W1), n);
      region[f].set(old.region[f].subarray(o, o + W1), n);
      biome[f].set(old.biome[f].subarray(o, o + W1), n);
      sky[f].set(old.sky[f].subarray(o, o + W1), n);
      wallH[f].set(old.wallH[f].subarray(o, o + W1), n);
      ceilH[f].set(old.ceilH[f].subarray(o, o + W1), n);
      doorIdx[f].set(old.doorIdx[f].subarray(o, o + W1), n);
    }
  }
  const underH = K.HEIGHTS[4];
  for (let f = 0; f < 2; f++) {
    for (let ly = 0; ly < LH; ly++) for (let lx = 0; lx < LW; lx++) {
      if (inR1(lx, ly)) continue;
      const i = li(lx, ly);
      const t = X.grid[f][i], reg2 = X.region[f][i], bio = X.biome[f][i];
      const hh = f === FL.UNDER ? underH : (X.hgt[f][i] || K.HEIGHTS[bio] || 160);
      const did = X.gate[f][i] >= 0 ? GATE_BASE + X.gate[f][i] : -1;
      const narrow = f === FL.SURFACE && X.mode[i] === 1 && t === T.FLOOR;
      for (let dy = 0; dy < DIL; dy++) {
        const row = (ly * DIL + dy) * W + lx * DIL;
        for (let dx = 0; dx < DIL; dx++) {
          const p = row + dx;
          let tt = t;
          if (narrow) {
            const inX = dx >= 2 && dx <= 4, inY = dy >= 2 && dy <= 4;
            const open = (ddx, ddy) => { const nt = X.grid[f][li(lx + ddx, ly + ddy)]; return nt !== T.WALL && nt !== T.VOID; };
            const ok = (inX && inY) || (inY && ((dx < 2 && open(-1, 0)) || (dx > 4 && open(1, 0)))) || (inX && ((dy < 2 && open(0, -1)) || (dy > 4 && open(0, 1))));
            tt = ok ? T.FLOOR : T.WALL;
          }
          grid[f][p] = tt; region[f][p] = reg2; biome[f][p] = bio; sky[f][p] = f === FL.SURFACE ? 1 : 0;
          wallH[f][p] = hh; ceilH[f][p] = f === FL.UNDER ? underH : hh;
          if (did >= 0) doorIdx[f][p] = did;
        }
      }
    }
  }
  // celdas del muro exterior de la R1 que se abren (portones/atajos/pasaje)
  for (const o of physOpens) {
    for (let dy = 0; dy < DIL; dy++) for (let dx = 0; dx < DIL; dx++) {
      const p = (o.y * DIL + dy) * W + o.x * DIL + dx;
      grid[FL.SURFACE][p] = o.t;
      if (o.gi != null) doorIdx[FL.SURFACE][p] = GATE_BASE + o.gi;
      w.r1Gate.cells.add(FL.SURFACE * 1e7 + p);
    }
    w.r1Gate.list.push({ x: o.x, y: o.y });
  }
  Object.assign(w, { W, H, grid, region, biome, sky, wallH, ceilH, doorIdx });
  w.flowDist = new Int32Array(NP); w.flowStamp = new Int32Array(NP).fill(-1); w.flowQueue = new Int32Array(NP);
  w.flowStampId = 0; w.flowValidFloor = -1;
  for (const g of gates) { g.x = g.lx * DIL; g.y = g.ly * DIL; }

  /* ---------------------------------------------- 7. detalle físico */
  const P = { W, H, grid, wallH, biome, region, T, DIL };
  for (const s of sectors) {
    const rng = streamRng(w.seed, 'detail:' + s.id);
    s.rect = { x0: s.lr.x0 * DIL, y0: s.lr.y0 * DIL, w: s.lr.w * DIL, h: s.lr.h * DIL };
    s.details = [];
    if (s.floor === FL.SURFACE) detailSector(P, X, s, rng, li);
  }
  // escaleras de la expansión: también son escotillas del motor
  for (const r of linkRes) if (r.hatch) { const h = { x: r.hatch.x * DIL, y: r.hatch.y * DIL, x2: true, link: r.id }; w.hatches.push(h); r.hatchPhys = h; }

  /* ---------------------------------------------- 8. conectividad física + puntos de interés */
  for (const s of sectors) physRepair(P, s, gates, linkRes, w.hatches, s.floor);
  w.pois = [];
  w.xspawns = {};
  for (const s of sectors) placePois(w, P, X, s, linkRes, gates, streamRng(w.seed, 'poi:' + s.id), li, s.floor);
  // lado de la R1 de los enlaces (palanca del Portón de la Brecha, grieta del pasaje)
  for (const g of gates) {
    if (SECTORS[g.a]?.region !== 'r01' || !g.inner?.a) continue;
    const ix = g.inner.a[0] * DIL + 3, iy = g.inner.a[1] * DIL + 3;
    const off = g.horiz ? [0, 2.1] : [2.1, 0];
    const fr = (x, y) => grid[0][Math.floor(y) * W + Math.floor(x)] === T.FLOOR;
    const at = fr(ix + off[0], iy + off[1]) ? [ix + off[0], iy + off[1]] : [ix - off[0], iy - off[1]];
    const base = { sid: g.a, n: SECTORS[g.a].n, floor: FL.SURFACE, x: at[0], y: at[1], gate: g.gi, link: g.link };
    if ((g.kind === 'door' || g.kind === 'shortcut') && g.leverSide === 'a') w.pois.push({ id: `${g.a}.lever-${g.link}`, kind: 'lever', ...base });
    if (g.kind === 'secret') w.pois.push({ id: `${g.a}.crack-${g.link}`, kind: 'crack', ...base });
  }

  /* ---------------------------------------------- 9. registro en el mundo */
  w.xl = X;
  w.sectors = sectors.map((s) => ({
    id: s.id, n: s.n, def: s.def, floor: s.floor, lrect: s.lr, rect: s.rect,
    center: { x: s.rect.x0 + s.rect.w / 2, y: s.rect.y0 + s.rect.h / 2 },
    links: linkRes.filter((r) => r.a === s.id || r.b === s.id).map((r) => r.id),
    feat: { plaza: s.feat.plaza, tower: s.feat.tower, rooms: s.feat.rooms.length },
  }));
  w.sectorByN = new Map(w.sectors.map((s) => [s.n, s]));
  w.sectorById = new Map(w.sectors.map((s) => [s.id, s]));
}

/* ==================================================================
   Arquetipos (lógicos). Todos tallan sólo dentro del interior libre.
   ================================================================== */

/** Laberinto clásico de paso `step` (celdas de 1 y muros de 1; con step 3,
    avenidas de 2 celdas = 12 u) con trenzado `braid`. */
function maze(ctx, step, braid, bw = step - 1) {
  const { rng, G, li, T } = ctx;
  const cell = (cx, cy) => [ctx.ix0 + cx * step, ctx.iy0 + cy * step];
  const ncx = Math.floor((ctx.ix1 - ctx.ix0 - bw + 1) / step) + 1, ncy = Math.floor((ctx.iy1 - ctx.iy0 - bw + 1) / step) + 1;
  if (ncx < 1 || ncy < 1) return;
  const okCell = (cx, cy) => { const [x, y] = cell(cx, cy); for (let dy = 0; dy < bw; dy++) for (let dx = 0; dx < bw; dx++) if (!ctx.free(x + dx, y + dy)) return false; return true; };
  const fillCell = (cx, cy) => { const [x, y] = cell(cx, cy); for (let dy = 0; dy < bw; dy++) for (let dx = 0; dx < bw; dx++) ctx.set(x + dx, y + dy); };
  const vis = new Uint8Array(ncx * ncy);
  // celdas ya abiertas por el generador (salas, plaza) cuentan como visitadas si están del todo abiertas
  const open = (cx, cy) => { const [x, y] = cell(cx, cy); for (let dy = 0; dy < bw; dy++) for (let dx = 0; dx < bw; dx++) if (G[li(x + dx, y + dy)] !== T.FLOOR) return false; return true; };
  let sx = -1, sy = -1;
  for (let k = 0; k < 200 && sx < 0; k++) { const cx = rng.int(ncx), cy = rng.int(ncy); if (okCell(cx, cy)) { sx = cx; sy = cy; } }
  if (sx < 0) for (let cy = 0; cy < ncy && sx < 0; cy++) for (let cx = 0; cx < ncx; cx++) if (okCell(cx, cy)) { sx = cx; sy = cy; break; }
  if (sx < 0) return;
  const stack = [[sx, sy]]; vis[sy * ncx + sx] = 1; fillCell(sx, sy);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const dirs = rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    let moved = false;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= ncx || ny >= ncy || vis[ny * ncx + nx] || !okCell(nx, ny)) continue;
      vis[ny * ncx + nx] = 1;
      // las celdas ya abiertas (salas, plaza) se atraviesan: el laberinto sigue al otro lado
      carveLink(ctx, cell(cx, cy), cell(nx, ny), dx, dy, bw);
      fillCell(nx, ny);
      stack.push([nx, ny]); moved = true; break;
    }
    if (!moved) stack.pop();
  }
  // trenzado: abre muros entre dos celdas ya abiertas
  for (let cy = 0; cy < ncy; cy++) for (let cx = 0; cx < ncx; cx++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= ncx || ny >= ncy || !rng.chance(braid)) continue;
      if (!open(cx, cy) || !open(nx, ny)) continue;
      carveLink(ctx, cell(cx, cy), cell(nx, ny), dx, dy, bw);
    }
  }
}
function carveLink(ctx, [ax, ay], [bx, by], dx, dy, bw) {
  if (dx) { const x0 = Math.min(ax, bx) + bw, x1 = Math.max(ax, bx) - 1; for (let x = x0; x <= x1; x++) for (let k = 0; k < bw; k++) ctx.set(x, ay + k); }
  else { const y0 = Math.min(ay, by) + bw, y1 = Math.max(ay, by) - 1; for (let y = y0; y <= y1; y++) for (let k = 0; k < bw; k++) ctx.set(ax + k, y); }
}

/** Rectángulo de suelo (sala/patio). */
function room(ctx, x, y, w, h, tag) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { ctx.set(xx, yy); if (ctx.free(xx, yy)) ctx.X.tag[ctx.li(xx, yy)] = tag; }
}
/** Abre huecos entre una sala y el laberinto que la rodea. */
function openRoom(ctx, r, n) {
  const { G, li, T, rng } = ctx;
  const opts = [];
  for (let x = r.x; x < r.x + r.w; x++) { opts.push([x, r.y - 1, 0, -1]); opts.push([x, r.y + r.h, 0, 1]); }
  for (let y = r.y; y < r.y + r.h; y++) { opts.push([r.x - 1, y, -1, 0]); opts.push([r.x + r.w, y, 1, 0]); }
  rng.shuffle(opts);
  let k = 0;
  for (const [x, y, dx, dy] of opts) {
    if (k >= n) break;
    if (!ctx.free(x, y) || G[li(x, y)] !== T.WALL) continue;
    if (G[li(x + dx, y + dy)] !== T.FLOOR) continue;
    G[li(x, y)] = T.FLOOR; k++;
  }
  return k;
}
function fitRooms(ctx, count, wmin, wmax, hmin, hmax, tag) {
  const { rng } = ctx, out = [];
  for (let t = 0; t < 120 && out.length < count; t++) {
    const w = wmin + rng.int(wmax - wmin + 1), h = hmin + rng.int(hmax - hmin + 1);
    const x = ctx.ix0 + 1 + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - w - 1)), y = ctx.iy0 + 1 + rng.int(Math.max(1, ctx.iy1 - ctx.iy0 - h - 1));
    if (x + w > ctx.ix1 || y + h > ctx.iy1) continue;
    if (out.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    let ok = true; for (let yy = y - 1; yy <= y + h && ok; yy++) for (let xx = x - 1; xx <= x + w; xx++) if (!ctx.free(xx, yy)) { ok = false; break; }
    if (!ok) continue;
    out.push({ x, y, w, h });
  }
  for (const r of out) room(ctx, r.x, r.y, r.w, r.h, tag);
  return out;
}

const ARCH = {
  /** Corredores monumentales: avenidas de 12 u entre muros altísimos, con
      callejones laterales de 6 u. */
  avenidas(ctx, s) {
    maze(ctx, 3, 0.22, 2);
    // callejones: algunos muros de 1 celda entre avenidas se perforan a 6 u
    const { G, li, T, rng } = ctx;
    for (let y = ctx.iy0 + 1; y < ctx.iy1; y++) for (let x = ctx.ix0 + 1; x < ctx.ix1; x++) {
      if (G[li(x, y)] !== T.WALL || !ctx.free(x, y) || !rng.chance(0.05)) continue;
      const h = G[li(x - 1, y)] === T.FLOOR && G[li(x + 1, y)] === T.FLOOR, v = G[li(x, y - 1)] === T.FLOOR && G[li(x, y + 1)] === T.FLOOR;
      if (h !== v) G[li(x, y)] = T.FLOOR;
    }
    // altura variable: los muros de las avenidas son los más altos del mundo
    for (let y = s.lr.y0; y < s.lr.y0 + s.lr.h; y++) for (let x = s.lr.x0; x < s.lr.x0 + s.lr.w; x++) ctx.X.hgt[ctx.f][li(x, y)] = Math.round((s.def.wallH - (rng.next() < 0.15 ? 4 : 0)) * 16);
  },

  /** Patios: varios patios grandes unidos por un laberinto de 6 u. */
  patios(ctx, s) {
    const n = 3 + ctx.rng.int(2);
    const rooms = fitRooms(ctx, n, 5, 9, 4, 8, 2);
    maze(ctx, 2, 0.1, 1);
    for (const r of rooms) openRoom(ctx, r, 1 + ctx.rng.int(2));
    s.feat.rooms = rooms;
  },

  /** Derrumbe: laberinto con claros de escombros y muros partidos. */
  derrumbe(ctx, s) {
    const { G, li, T, rng, X } = ctx;
    if (s.def.tower) {
      // la torre: bloque macizo de 3×3 celdas en el centro, rodeada de un claro
      const cx = Math.floor((ctx.ix0 + ctx.ix1) / 2), cy = Math.floor((ctx.iy0 + ctx.iy1) / 2);
      room(ctx, cx - 3, cy - 3, 7, 7, 1);
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) { G[li(x, y)] = T.WALL; X.hgt[ctx.f][li(x, y)] = 25 * 16; X.tag[li(x, y)] = 5; }
      s.feat.tower = { lx: cx, ly: cy };
    }
    maze(ctx, 2, 0.12, 1);
    const k = 3 + rng.int(3);
    for (let c = 0; c < k; c++) {
      const cx = ctx.ix0 + 2 + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - 4)), cy = ctx.iy0 + 2 + rng.int(Math.max(1, ctx.iy1 - ctx.iy0 - 4));
      const r = 1.6 + rng.next() * 2.2;
      s.feat.collapse.push({ lx: cx, ly: cy, r });
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (!ctx.free(x, y) || Math.hypot(x - cx, y - cy) > r) continue;
        const i = li(x, y);
        if (X.tag[i] === 5) continue;
        if (G[i] === T.WALL && rng.chance(0.7)) { G[i] = T.FLOOR; X.tag[i] = 1; }
        else if (G[i] === T.WALL) X.hgt[ctx.f][i] = Math.round(X.hgt[ctx.f][i] * (0.45 + rng.next() * 0.3)); // muro partido
      }
    }
  },

  /** Las Grietas: laberinto cerrado de pasillos de 3 u entre muros de 4 u. */
  grietas(ctx, s) {
    maze(ctx, 2, 0.05, 1);
    const { X, li, rng, G, T } = ctx;
    for (let y = ctx.iy0; y <= ctx.iy1; y++) for (let x = ctx.ix0; x <= ctx.ix1; x++) X.mode[li(x, y)] = 1;
    // algunas cámaras para respirar (anchura normal)
    for (let c = 0; c < 3; c++) {
      const x = ctx.ix0 + 2 + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - 5)), y = ctx.iy0 + 2 + rng.int(Math.max(1, ctx.iy1 - ctx.iy0 - 5));
      let ok = true; for (let yy = y; yy < y + 3 && ok; yy++) for (let xx = x; xx < x + 3; xx++) if (!ctx.free(xx, yy)) { ok = false; break; }
      if (!ok) continue;
      for (let yy = y; yy < y + 3; yy++) for (let xx = x; xx < x + 3; xx++) { G[li(xx, yy)] = T.FLOOR; X.mode[li(xx, yy)] = 0; }
      s.feat.chambers.push({ x, y, w: 3, h: 3 });
    }
  },

  /** La Gran Plaza: un espacio abierto enorme rodeado de soportales. */
  plaza(ctx, s) {
    const m = 4;
    const x = ctx.ix0 + m, y = ctx.iy0 + m, w = ctx.ix1 - ctx.ix0 + 1 - 2 * m, h = ctx.iy1 - ctx.iy0 + 1 - 2 * m;
    room(ctx, x, y, w, h, 3);
    s.feat.plaza = { x, y, w, h };
    maze(ctx, 2, 0.15, 1);
    // restos de edificios dentro de la plaza: muros en L y en U, más bajos
    // (se ve por encima de unos y no de otros), lejos del centro
    const { rng, G, li, T, X } = ctx;
    const cx = x + w / 2, cy = y + h / 2;
    for (let k = 0, placed = 0; k < 60 && placed < 7; k++) {
      const bw = 3 + rng.int(3), bh = 3 + rng.int(3);
      const bx = x + 2 + rng.int(Math.max(1, w - bw - 4)), by = y + 2 + rng.int(Math.max(1, h - bh - 4));
      if (Math.abs(bx + bw / 2 - cx) < 6 && Math.abs(by + bh / 2 - cy) < 6) continue;
      let ok = true;
      for (let yy = by - 2; yy < by + bh + 2 && ok; yy++) for (let xx = bx - 2; xx < bx + bw + 2; xx++) if (G[li(xx, yy)] !== T.FLOOR || X.tag[li(xx, yy)] !== 3) { ok = false; break; }
      if (!ok) continue;
      const shape = rng.int(3), hh = Math.round((5 + rng.next() * 7) * 16);
      for (let yy = by; yy < by + bh; yy++) for (let xx = bx; xx < bx + bw; xx++) {
        const edge = xx === bx || yy === by || xx === bx + bw - 1 || yy === by + bh - 1;
        const keep = shape === 0 ? (xx === bx || yy === by) : shape === 1 ? (edge && yy !== by + bh - 1) : edge && !(xx === bx + (bw >> 1) && yy === by + bh - 1);
        if (!keep || !ctx.free(xx, yy)) continue;
        G[li(xx, yy)] = T.WALL; X.hgt[ctx.f][li(xx, yy)] = hh; X.tag[li(xx, yy)] = 6;
      }
      placed++;
    }
    const n = openRoom(ctx, { x, y, w, h }, 10);
    void n;
  },

  /** Salas: el interior se parte recursivamente (BSP) en salas de tamaños
      muy distintos (vestíbulos, galerías largas, cámaras pequeñas), unidas
      por vanos de 1–2 celdas: un árbol que lo conecta todo y algún bucle. */
  salas(ctx, s) {
    const { rng, G, li, T } = ctx;
    const leaves = [];
    const split = (x, y, w, h, d) => {
      const canV = w >= 9, canH = h >= 9;
      if ((!canV && !canH) || (d > 1 && w * h < 60 && rng.chance(0.5)) || d > 6) { leaves.push({ x, y, w, h }); return; }
      const vert = canV && (!canH || (w > h ? rng.chance(0.75) : rng.chance(0.25)));
      if (vert) { const k = 4 + rng.int(w - 8); split(x, y, k, h, d + 1); split(x + k + 1, y, w - k - 1, h, d + 1); }
      else { const k = 4 + rng.int(h - 8); split(x, y, w, k, d + 1); split(x, y + k + 1, w, h - k - 1, d + 1); }
    };
    split(ctx.ix0, ctx.iy0, ctx.ix1 - ctx.ix0 + 1, ctx.iy1 - ctx.iy0 + 1, 0);
    leaves.forEach((r, k) => { r.k = k; room(ctx, r.x, r.y, r.w, r.h, 2); });
    // vecinas: comparten un muro de 1 celda
    const edges = [];
    for (const a of leaves) for (const b of leaves) {
      if (a.k >= b.k) continue;
      if (a.x + a.w + 1 === b.x || b.x + b.w + 1 === a.x) {
        const lo = Math.max(a.y, b.y), hi = Math.min(a.y + a.h, b.y + b.h) - 1;
        if (hi - lo >= 1) edges.push([a, b, 'x', lo, hi, a.x + a.w + 1 === b.x ? a.x + a.w : b.x + b.w]);
      } else if (a.y + a.h + 1 === b.y || b.y + b.h + 1 === a.y) {
        const lo = Math.max(a.x, b.x), hi = Math.min(a.x + a.w, b.x + b.w) - 1;
        if (hi - lo >= 1) edges.push([a, b, 'y', lo, hi, a.y + a.h + 1 === b.y ? a.y + a.h : b.y + b.h]);
      }
    }
    const par = leaves.map((_, k) => k);
    const find = (k) => (par[k] === k ? k : (par[k] = find(par[k])));
    rng.shuffle(edges);
    for (const [a, b, ax, lo, hi, wall] of edges) {
      const tree = find(a.k) !== find(b.k);
      if (!tree && !rng.chance(0.18)) continue;
      par[find(a.k)] = find(b.k);
      const at = lo + rng.int(hi - lo), wide = rng.chance(0.3) ? 2 : 1;
      for (let k = 0; k < wide && at + k <= hi; k++) {
        const x = ax === 'x' ? wall : at + k, y = ax === 'x' ? at + k : wall;
        if (ctx.free(x, y)) G[li(x, y)] = T.FLOOR;
      }
    }
    s.feat.rooms = leaves;
  },

  /** Cripta (subsuelo): galerías estrechas y cámaras funerarias. */
  cripta(ctx, s) {
    const rooms = fitRooms(ctx, 5, 3, 5, 3, 4, 2);
    maze(ctx, 2, 0.08, 1);
    for (const r of rooms) openRoom(ctx, r, 2);
    s.feat.rooms = rooms;
  },
};

/* ==================================================================
   Detalle físico (unidades = celdas físicas de 1 u)
   ================================================================== */
function detailSector(P, X, s, rng, li) {
  const { W, T, DIL } = P, grid = P.grid[0], wallH = P.wallH[0];
  const isF = (x, y) => grid[y * W + x] === T.FLOOR;
  const clear = (x, y, w, h, m) => { for (let yy = y - m; yy < y + h + m; yy++) for (let xx = x - m; xx < x + w + m; xx++) if (!isF(xx, yy)) return false; return true; };
  const put = (x, y, w, h, hh, kind) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { grid[yy * W + xx] = T.WALL; wallH[yy * W + xx] = Math.round(hh * 16); }
    s.details.push({ x, y, w, h, hh, kind });
  };
  const L = s.lr;
  // salas y patios: columnas
  for (const r of s.feat.rooms || []) {
    if (r.w < 4 || r.h < 4) continue;
    const x0 = r.x * DIL, y0 = r.y * DIL, x1 = (r.x + r.w) * DIL, y1 = (r.y + r.h) * DIL;
    const hh = Math.min(s.def.wallH * 0.62, 11);
    for (let y = y0 + 4; y < y1 - 4; y += 7) for (let x = x0 + 4; x < x1 - 4; x += 7) {
      if (rng.chance(0.35)) continue;
      if (clear(x, y, 2, 2, 2)) put(x, y, 2, 2, rng.chance(0.2) ? hh * 0.35 : hh, rng.chance(0.2) ? 'column-broken' : 'column');
    }
  }
  // plaza: obelisco central y columnata perimetral
  if (s.feat.plaza) {
    const p = s.feat.plaza, x0 = p.x * DIL, y0 = p.y * DIL, x1 = (p.x + p.w) * DIL, y1 = (p.y + p.h) * DIL;
    const cx = Math.floor((x0 + x1) / 2), cy = Math.floor((y0 + y1) / 2);
    put(cx - 1, cy - 1, 3, 3, 25, 'obelisk');
    s.feat.plaza.obelisk = { x: cx + 0.5, y: cy + 0.5 };
    for (let x = x0 + 3; x < x1 - 3; x += 6) for (const y of [y0 + 3, y1 - 5]) if (clear(x, y, 2, 2, 1)) put(x, y, 2, 2, 8, 'column');
    for (let y = y0 + 9; y < y1 - 9; y += 6) for (const x of [x0 + 3, x1 - 5]) if (clear(x, y, 2, 2, 1)) put(x, y, 2, 2, 8, 'column');
    // estatuas rotas alrededor del obelisco
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3, r = 14 + rng.next() * 6;
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (clear(x, y, 2, 2, 2)) put(x, y, 2, 2, 2.2 + rng.next() * 2.5, 'statue');
    }
  }
  // derrumbes: piedras caídas bajas (se ven por encima)
  for (const c of s.feat.collapse || []) {
    const cx = c.lx * DIL + 3, cy = c.ly * DIL + 3, R = c.r * DIL;
    const n = Math.round(R * 0.9);
    for (let k = 0; k < n; k++) {
      const a = rng.next() * Math.PI * 2, d = rng.next() * R;
      const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
      const w = 1 + rng.int(2), h = 1 + rng.int(2);
      if (clear(x, y, w, h, 2)) put(x, y, w, h, 0.9 + rng.next() * 1.8, 'rubble');
    }
  }
  // arcos derrumbados de los enlaces 'collapsed' (escombro alto bajo el arco)
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) {
    if (X.tag[li(x, y)] !== 4) continue;
    // la celda ya es muro de 2,5 u: se deja como montaña de escombro
    s.details.push({ x: x * DIL, y: y * DIL, w: DIL, h: DIL, hh: 2.5, kind: 'collapsed' });
  }
}

/** BFS físico por sector: si un detalle cortó el paso, se quita; lo que
    siga aislado se rellena (nada aparece donde no se puede llegar). */
function physRepair(P, s, gates, links, hatches, f) {
  const { W, T } = P, grid = P.grid[f];
  const R = s.rect;
  const inR = (x, y) => x >= R.x0 && y >= R.y0 && x < R.x0 + R.w && y < R.y0 + R.h;
  const pass = (t) => t === T.FLOOR || t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP;
  const seeds = [];
  for (const r of links) {
    if (!r.ok || !(r.a === s.id || r.b === s.id)) continue;
    const inner = r.a === s.id ? r.inner?.a : r.inner?.b;
    if (inner) seeds.push([inner[0] * P.DIL + 3, inner[1] * P.DIL + 3]);
    if (r.hatch) seeds.push([r.hatch.x * P.DIL + 3, r.hatch.y * P.DIL + 3]);
  }
  if (!seeds.length) return;
  const RW = R.w, RH = R.h, q = new Int32Array(RW * RH);
  const flood = () => {
    const seen = new Uint8Array(RW * RH);
    let n = 0;
    for (const [x, y] of seeds) if (inR(x, y) && pass(grid[y * W + x])) { const k = (y - R.y0) * RW + x - R.x0; seen[k] = 1; q[n++] = k; }
    while (n) {
      const k = q[--n], lx = k % RW, ly = (k / RW) | 0, gi = (ly + R.y0) * W + lx + R.x0;
      if (lx > 0 && !seen[k - 1] && pass(grid[gi - 1])) { seen[k - 1] = 1; q[n++] = k - 1; }
      if (lx < RW - 1 && !seen[k + 1] && pass(grid[gi + 1])) { seen[k + 1] = 1; q[n++] = k + 1; }
      if (ly > 0 && !seen[k - RW] && pass(grid[gi - W])) { seen[k - RW] = 1; q[n++] = k - RW; }
      if (ly < RH - 1 && !seen[k + RW] && pass(grid[gi + W])) { seen[k + RW] = 1; q[n++] = k + RW; }
    }
    return seen;
  };
  for (let it = 0; it < 3; it++) {
    const seen = flood();
    let lost = 0;
    const lostCells = [];
    for (let y = R.y0; y < R.y0 + R.h; y++) for (let x = R.x0; x < R.x0 + R.w; x++) if (grid[y * W + x] === T.FLOOR && !seen[(y - R.y0) * R.w + x - R.x0]) { lost++; if (lostCells.length < 4000) lostCells.push([x, y]); }
    if (!lost) return;
    // quita los detalles pegados a lo aislado
    const near = (d) => lostCells.some(([x, y]) => x >= d.x - 2 && x < d.x + d.w + 2 && y >= d.y - 2 && y < d.y + d.h + 2);
    const rm = s.details.filter((d) => d.kind !== 'obelisk' && d.kind !== 'collapsed' && near(d));
    if (!rm.length || it === 2) {
      for (const [x, y] of lostCells) grid[y * W + x] = T.WALL;
      if (lost > lostCells.length) { for (let y = R.y0; y < R.y0 + R.h; y++) for (let x = R.x0; x < R.x0 + R.w; x++) if (grid[y * W + x] === T.FLOOR && !seen[(y - R.y0) * R.w + x - R.x0]) grid[y * W + x] = T.WALL; }
      return;
    }
    for (const d of rm) {
      for (let yy = d.y; yy < d.y + d.h; yy++) for (let xx = d.x; xx < d.x + d.w; xx++) grid[yy * W + xx] = T.FLOOR;
      s.details.splice(s.details.indexOf(d), 1);
    }
  }
}

/* ==================================================================
   Puntos de interés y apariciones (ids estables por sector)
   ================================================================== */
function placePois(w, P, X, s, links, gates, rng, li, f) {
  const { W, T, DIL } = P, grid = P.grid[f];
  const G = X.grid[f];
  const L = s.lr;
  const def = s.def;
  const add = (kind, x, y, extra = {}) => { const p = { id: `${s.id}.${kind}${(s._k = (s._k || 0) + 1)}`, kind, sid: s.id, n: s.n, floor: f, x, y, ...extra }; w.pois.push(p); return p; };
  const isLF = (x, y) => x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h && G[li(x, y)] === T.FLOOR;
  const physFree = (x, y, r = 0.9) => {
    for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) if (grid[yy * W + xx] !== T.FLOOR) return false;
    return true;
  };
  // celdas lógicas candidatas (suelo de verdad en el centro de la celda)
  const cells = [], dead = [];
  for (let y = L.y0 + 1; y < L.y0 + L.h - 1; y++) for (let x = L.x0 + 1; x < L.x0 + L.w - 1; x++) {
    if (!isLF(x, y) || !physFree(x * DIL + 3, y * DIL + 3, 1)) continue;
    cells.push([x, y]);
    let walls = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G[li(x + dx, y + dy)] === T.WALL) walls++;
    if (walls === 3) dead.push([x, y]);
  }
  const used = [];
  const farFromUsed = (x, y, d) => used.every(([ux, uy]) => Math.hypot(ux - x, uy - y) >= d);
  // entradas del sector (para alejar de ellas las criaturas)
  const entries = [];
  for (const r of links) {
    if (!r.ok || !(r.a === s.id || r.b === s.id)) continue;
    const inner = r.a === s.id ? r.inner?.a : r.inner?.b;
    if (inner) entries.push([inner[0] * DIL + 3, inner[1] * DIL + 3]);
    if (r.hatch) entries.push([r.hatch.x * DIL + 3, r.hatch.y * DIL + 3]);
  }
  const pick = (pool, minD) => {
    for (let k = 0; k < 60; k++) {
      const c = pool[rng.int(pool.length)];
      if (!c) return null;
      const x = c[0] * DIL + 3, y = c[1] * DIL + 3;
      if (!farFromUsed(x, y, minD)) continue;
      if (entries.some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 8)) continue;
      used.push([x, y]);
      return { x, y, lx: c[0], ly: c[1] };
    }
    return null;
  };
  const lo = def.loot || {};
  // cofres: preferentemente al fondo de un callejón o en una sala
  for (let k = 0; k < (lo.chests || 0); k++) { const c = pick(dead.length && rng.chance(0.7) ? dead : cells, 18); if (c) add('chest', c.x, c.y, { tier: Math.min(3, Math.ceil(def.danger / 2)) }); }
  for (let k = 0; k < (lo.remains || 0); k++) { const c = pick(dead.length && rng.chance(0.6) ? dead : cells, 14); if (c) { const rx = c.x + (rng.next() - 0.5) * 2, ry = c.y + (rng.next() - 0.5) * 2; const ok = physFree(rx, ry, 0.3); add('remains', ok ? rx : c.x, ok ? ry : c.y, { rot: rng.next() * 6.28 }); } }
  // M4A: las vetas siguen saliendo del bioma que el sector tenía en la M3
  const bio = BIOMES[def.legacyBiome || def.biome] || {};
  const mats = (bio.resources || ['hierro']).filter((m) => ['hierro', 'cuero', 'circuito', 'aguijon'].includes(m));
  for (let k = 0; k < (lo.mats || 0); k++) { const c = pick(cells, 12); if (c) add('mat', c.x, c.y, { mat: mats.length ? mats[rng.int(mats.length)] : 'hierro', amount: 1 + rng.int(2) }); }
  if (def.refuge) {
    // refugio: una sala/callejón tranquilo lejos de las entradas
    const c = pick(dead.length ? dead : cells, 20);
    if (c) add('refuge', c.x, c.y, { r: 5 });
  }
  if (s.feat.plaza?.obelisk) add('landmark', s.feat.plaza.obelisk.x, s.feat.plaza.obelisk.y, { name: def.landmark || 'Monumento' });
  else if (s.feat.tower) add('landmark', s.feat.tower.lx * DIL + 3, s.feat.tower.ly * DIL + 3, { name: def.landmark || 'Torre' });
  else if (def.landmark && f === 0) { const c = pick(cells, 10); if (c) add('landmark', c.x, c.y, { name: def.landmark }); }
  // palancas, grietas y puertas selladas de los enlaces que tocan este sector
  for (const g of gates) {
    if (g.a !== s.id && g.b !== s.id) continue;
    const mySide = g.a === s.id ? 'a' : 'b';
    const inner = g.inner?.[mySide];
    if (!inner) continue;
    const ix = inner[0] * DIL + 3, iy = inner[1] * DIL + 3;
    // junto al muro del pasillo de entrada, a un lado
    const off = g.horiz ? [0, 2.1] : [2.1, 0];
    // a un lado si cabe; si no, al otro; si tampoco, el punto libre más cercano al pasillo
    let at = [[ix + off[0], iy + off[1]], [ix - off[0], iy - off[1]]].find(([x, y]) => physFree(x, y, 0.3));
    for (let r = 1; !at && r <= 4; r++) for (let dy = -r; !at && dy <= r; dy++) for (let dx = -r; !at && dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && physFree(ix + dx, iy + dy, 0.3)) at = [ix + dx, iy + dy];
    at = at || [ix, iy];
    if ((g.kind === 'door' && g.leverSide === mySide) || (g.kind === 'shortcut' && g.leverSide === mySide)) add('lever', at[0], at[1], { gate: g.gi, link: g.link });
    if (g.kind === 'secret') add('crack', at[0], at[1], { gate: g.gi, link: g.link });
    if (g.kind === 'sealed') add('sealed', ix, iy, { gate: g.gi, link: g.link, to: g.to });
    if (g.kind === 'locked' || g.kind === 'oneway') add('gatesign', at[0], at[1], { gate: g.gi, link: g.link });
  }
  // criaturas: puntos repartidos, lejos de entradas y refugios
  const fa = def.fauna || [2, 3, 0.2];
  const nC = fa[0] + rng.int(fa[1] - fa[0] + 1);
  const sp = [];
  for (let k = 0; k < nC; k++) { const c = pick(cells, 16); if (c) sp.push({ id: `${s.id}.c${k + 1}`, x: c.x, y: c.y, floor: f, day: rng.next() < fa[2], variant: null }); }
  if (def.guardian) {
    const p = s.feat.plaza;
    const gx = p ? (p.x + p.w / 2) * DIL + 7 : (L.x0 + L.w / 2) * DIL, gy = p ? (p.y + p.h / 2) * DIL + 7 : (L.y0 + L.h / 2) * DIL;
    sp.push({ id: `${s.id}.guardian`, x: gx, y: gy, floor: f, day: true, guardian: true, variant: def.guardian.variant, name: def.guardian.name });
  }
  w.xspawns[s.id] = sp;
  void T;
}
