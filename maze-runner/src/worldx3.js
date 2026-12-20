/* =============================================================
   EXP-01B — El Laberinto Antiguo (Región 3) y el Bosque Hundido (piso 2).

   Arquetipos LÓGICOS (celdas de 6 u) de los seis sectores nuevos y de la
   primera zona del piso 2, más su detalle FÍSICO (celdas de 1 u). Los llama
   src/worldx.js con el mismo contrato que los arquetipos de la Región 2
   (`ctx` = { s, rng, f, G, X, li, T, ix0, iy0, ix1, iy1, free, set, is, H,
   rects }) y su propio flujo de azar por sector: nada de esto consume el azar
   de la Región 1 ni de la Región 2.

   Lo que se pide (EXP-01B §3 y §5) y cómo se traduce a la rejilla:
   · Nada de «salas rectangulares unidas por pasillos repetitivos»: las
     galerías y las cavernas se tallan con gusanos orgánicos (anchura que
     cambia, deriva, giros) y cámaras de contorno irregular; la avenida y la
     encrucijada son formas monumentales (eje, anillo, radios); las murallas
     son bandas de muro macizo con grietas y cámaras dentro; el distrito son
     calles, manzanas y casas con su puerta.
   · Escala (1 u = 1 m): grietas 3 u (modo estrecho), pasillos de 6 u,
     galerías de 6–18 u, avenidas de 18 u, encrucijada de ~72 u, plazas de
     60–90 u, cavernas de 70–150 u.
   · Vertical: abismos de verdad (casillas de vacío: caer mata, como en el
     Acantilado) cruzados por puentes, la gran bajada al piso 2 y los colosos
     y arcos de 30–60 u (hitos que se ven por encima de los muros:
     src/landmarks3d.js).
   · Todo queda clasificado (suelo, muro, vacío, puerta, escotilla) y
     conectado: worldx.js repara la conectividad lógica y física después.
   ============================================================= */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------ utilidades */
function carve(ctx, x, y, tag = 0) {
  if (!ctx.free(x, y)) return false;
  const i = ctx.li(x, y);
  if (ctx.G[i] === ctx.T.VOID) return false;
  ctx.G[i] = ctx.T.FLOOR;
  if (tag) ctx.X.tag[i] = tag;
  return true;
}
/** Vacío reservado (abismo): nadie lo vuelve a tallar. */
function voidCell(ctx, x, y) {
  if (!ctx.free(x, y)) return false;
  const i = ctx.li(x, y);
  ctx.G[i] = ctx.T.VOID;
  ctx.X.lock[i] = 1;
  return true;
}
/** Contorno irregular (elipse deformada por tres armónicos). */
function blob(ctx, cx, cy, rx, ry, tag = 2, rough = 0.22) {
  const { rng } = ctx;
  const ph = [rng.next() * TAU, rng.next() * TAU, rng.next() * TAU];
  const am = [rough * 0.6, rough * 0.35, rough * 0.2];
  const out = [];
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, a = Math.atan2(dy, dx);
      const k = 1 + am[0] * Math.sin(2 * a + ph[0]) + am[1] * Math.sin(3 * a + ph[1]) + am[2] * Math.sin(5 * a + ph[2]);
      if (Math.hypot(dx, dy) <= k && carve(ctx, x, y, tag)) out.push([x, y]);
    }
  }
  return out;
}
/** Galería orgánica de (ax,ay) a (bx,by): deriva, cambia de anchura y nunca
    deja dos casillas unidas sólo por la esquina. */
function worm(ctx, ax, ay, bx, by, o = {}) {
  const { rng, X, li } = ctx;
  const w0 = o.w0 ?? 1, w1 = o.w1 ?? 2, wander = o.wander ?? 0.4, tag = o.tag || 0;
  let x = ax, y = ay, ang = Math.atan2(by - ay, bx - ax), wid = w0;
  let px = Math.round(x), py = Math.round(y);
  const cells = [];
  const put = (cx, cy) => {
    for (let dy = 0; dy < wid; dy++) for (let dx = 0; dx < wid; dx++) {
      const qx = cx + dx - (wid >> 1), qy = cy + dy - (wid >> 1);
      if (carve(ctx, qx, qy, tag)) {
        cells.push([qx, qy]);
        if (o.narrow && wid === 1) X.mode[li(qx, qy)] = 1;
      }
    }
  };
  put(px, py);
  for (let k = 0; k < 600; k++) {
    const tgt = Math.atan2(by - y, bx - x);
    let d = tgt - ang; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    ang += d * 0.35 + (rng.next() - 0.5) * wander;
    x += Math.cos(ang); y += Math.sin(ang);
    x = Math.max(ctx.ix0, Math.min(ctx.ix1, x)); y = Math.max(ctx.iy0, Math.min(ctx.iy1, y));
    if (rng.chance(0.12)) wid = w0 + rng.int(w1 - w0 + 1);
    const nx = Math.round(x), ny = Math.round(y);
    if (nx !== px && ny !== py) put(nx, py);          // sin uniones en diagonal
    if (nx !== px || ny !== py) put(nx, ny);
    px = nx; py = ny;
    if (Math.hypot(bx - x, by - y) < 1.2) break;
  }
  // último tramo recto hasta el destino (por si la deriva no llegó)
  while (px !== bx) { px += Math.sign(bx - px); put(px, py); }
  while (py !== by) { py += Math.sign(by - py); put(px, py); }
  return cells;
}
/** Puntos repartidos (Poisson por rechazo) en el interior. */
function scatter(ctx, n, minD, margin = 2, tries = 400) {
  const { rng } = ctx, out = [];
  for (let t = 0; t < tries && out.length < n; t++) {
    const x = ctx.ix0 + margin + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - 2 * margin + 1));
    const y = ctx.iy0 + margin + rng.int(Math.max(1, ctx.iy1 - ctx.iy0 - 2 * margin + 1));
    if (out.some((p) => Math.hypot(p.x - x, p.y - y) < minD)) continue;
    if (!ctx.free(x, y)) continue;
    out.push({ x, y });
  }
  return out;
}
/** Árbol de expansión mínima (Prim) + `loops` aristas extra entre vecinos cercanos. */
function graph(ctx, pts, loops = 2) {
  const n = pts.length, inT = new Uint8Array(n), edges = [];
  if (!n) return edges;
  inT[0] = 1;
  for (let k = 1; k < n; k++) {
    let best = null, bd = Infinity;
    for (let i = 0; i < n; i++) if (inT[i]) for (let j = 0; j < n; j++) if (!inT[j]) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d < bd) { bd = d; best = [i, j]; }
    }
    inT[best[1]] = 1; edges.push(best);
  }
  const has = (i, j) => edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i));
  const extra = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!has(i, j)) extra.push([i, j, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)]);
  extra.sort((a, b) => a[2] - b[2]);
  for (const [i, j] of extra.slice(0, Math.max(0, loops * 2))) if (ctx.rng.chance(0.5) && edges.length < n - 1 + loops) edges.push([i, j]);
  return edges;
}
/** Tramo del muro común con otro sector: { side, lo, hi, at } (en coordenadas
    lógicas, `at` = casilla interior propia más cercana al centro del tramo). */
function borderTo(ctx, other) {
  const a = ctx.s.lr, b = other;
  if (!b) return null;
  let side = null, lo, hi;
  if (a.x0 + a.w === b.x0) side = 'E'; else if (b.x0 + b.w === a.x0) side = 'W';
  else if (a.y0 + a.h === b.y0) side = 'S'; else if (b.y0 + b.h === a.y0) side = 'N';
  if (!side) return null;
  if (side === 'E' || side === 'W') { lo = Math.max(a.y0, b.y0) + 1; hi = Math.min(a.y0 + a.h, b.y0 + b.h) - 2; }
  else { lo = Math.max(a.x0, b.x0) + 1; hi = Math.min(a.x0 + a.w, b.x0 + b.w) - 2; }
  if (hi < lo) return null;
  const mid = Math.round((lo + hi) / 2);
  const at = side === 'E' ? [ctx.ix1, mid] : side === 'W' ? [ctx.ix0, mid] : side === 'S' ? [mid, ctx.iy1] : [mid, ctx.iy0];
  return { side, lo, hi, mid, at };
}
/** Bocas hacia los sectores enlazados (los de la superficie que lindan). */
function mouths(ctx) {
  const out = [];
  for (const L of ctx.links || []) {
    const other = L.a === ctx.s.id ? L.b : L.a;
    const r = ctx.rects?.get(other);
    if (!r || r.floor !== ctx.f) continue;
    const b = borderTo(ctx, r.lr);
    if (b) out.push({ ...b, link: L, other });
  }
  return out;
}
/** Avenida recta de anchura `wd` de (ax,ay) a (bx,by) (en ejes). */
function avenue(ctx, ax, ay, bx, by, wd, tag = 3) {
  const out = [];
  const h = (wd - 1) >> 1;
  if (ay === by || Math.abs(bx - ax) >= Math.abs(by - ay)) {
    const y0 = ay;
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) for (let k = -h; k < wd - h; k++) if (carve(ctx, x, y0 + k, tag)) out.push([x, y0 + k]);
    if (by !== ay) for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let k = -h; k < wd - h; k++) if (carve(ctx, bx + k, y, tag)) out.push([bx + k, y]);
  } else {
    const x0 = ax;
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let k = -h; k < wd - h; k++) if (carve(ctx, x0 + k, y, tag)) out.push([x0 + k, y]);
    if (bx !== ax) for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) for (let k = -h; k < wd - h; k++) if (carve(ctx, x, by + k, tag)) out.push([x, by + k]);
  }
  return out;
}
const hgtSet = (ctx, x, y, u) => { if (x >= ctx.ix0 - 1 && y >= ctx.iy0 - 1 && x <= ctx.ix1 + 1 && y <= ctx.iy1 + 1) ctx.X.hgt[ctx.f][ctx.li(x, y)] = Math.round(u * 16); };
const isFloor = (ctx, x, y) => ctx.is(x, y, ctx.T.FLOOR);

/* ==================================================================
   Arquetipos
   ================================================================== */
export const ARCH3 = {
  /** A · Las Galerías de los Exploradores: red de galerías orgánicas entre
      cámaras donde acamparon (campamento, refugio, emboscada, almacén…),
      grietas estrechas y galerías ciegas que acaban en escondites. */
  galerias(ctx, s) {
    const { rng } = ctx;
    const pts = scatter(ctx, 10, 6.5, 2);
    for (const m of mouths(ctx)) pts.push({ x: m.at[0], y: m.at[1], mouth: true });
    const ROLES = ['campamento', 'refugio', 'emboscada', 'almacen', 'huida', 'mapas', 'camara', 'camara', 'camara', 'camara'];
    const camps = [];
    pts.forEach((p, k) => {
      if (p.mouth) return;
      const role = ROLES[k] || 'camara';
      const big = role === 'campamento' ? 1.5 : role === 'camara' ? 0.8 : 1;
      const rx = (1.3 + rng.next() * 1.4) * big, ry = (1.1 + rng.next() * 1.1) * big;
      const cells = blob(ctx, p.x, p.y, rx, ry, 2, 0.3);
      camps.push({ x: p.x, y: p.y, rx, ry, role, n: cells.length });
    });
    for (const [i, j] of graph(ctx, pts, 3)) {
      const a = pts[i], b = pts[j];
      const narrow = !a.mouth && !b.mouth && rng.chance(0.28);
      worm(ctx, a.x, a.y, b.x, b.y, narrow ? { w0: 1, w1: 1, narrow: true, wander: 0.55 } : { w0: 1, w1: 3, wander: 0.45 });
    }
    // galerías ciegas: acaban en un escondite (donde alguien se ocultó)
    const hides = [];
    for (let k = 0; k < 24 && hides.length < 3; k++) {
      const from = camps[rng.int(camps.length)]; if (!from) break;
      const a = rng.next() * TAU, d = 4 + rng.next() * 4;
      const tx = Math.round(from.x + Math.cos(a) * d), ty = Math.round(from.y + Math.sin(a) * d);
      if (!ctx.free(tx, ty) || isFloor(ctx, tx, ty)) continue;
      worm(ctx, from.x, from.y, tx, ty, { w0: 1, w1: 1, wander: 0.5 });
      blob(ctx, tx, ty, 0.9, 0.9, 2, 0.1);
      hides.push({ x: tx, y: ty });
    }
    // techo de piedra desigual: la masa sube y baja
    for (let y = ctx.iy0 - 1; y <= ctx.iy1 + 1; y++) for (let x = ctx.ix0 - 1; x <= ctx.ix1 + 1; x++) hgtSet(ctx, x, y, s.def.wallH - rng.next() * 4);
    s.feat.camps = camps;
    s.feat.hides = hides;
  },

  /** B · La Avenida de los Colosos: eje monumental de 18 u desde la
      escalinata (sur) hasta la Plaza de los Colosos (norte), con nichos de
      estatuas gigantes; un abismo de lado a lado cruzado por el puente de la
      avenida y una pasarela; plaza de combate y calles secundarias. */
  colosos(ctx, s) {
    const { rng } = ctx;
    const cx = Math.round((ctx.ix0 + ctx.ix1) / 2) + (rng.int(5) - 2);
    const H = ctx.iy1 - ctx.iy0 + 1, Wd = ctx.ix1 - ctx.ix0 + 1;
    // 1. el abismo (antes que nada: lo demás lo respeta)
    const yc = ctx.iy0 + Math.round(H * (0.5 + rng.next() * 0.1));
    const bridge2 = ctx.ix0 + 3 + rng.int(Math.max(1, Math.round(Wd * 0.25)));
    const chasm = { y0: yc, y1: yc + 1, bridges: [] };
    for (let y = yc; y <= yc + 1; y++) for (let x = ctx.ix0; x <= ctx.ix1; x++) {
      if (Math.abs(x - cx) <= 1) continue;                   // puente de la avenida (18 u)
      if (x === bridge2) continue;                           // pasarela estrecha (6 u)
      voidCell(ctx, x, y);
    }
    chasm.bridges.push({ x0: cx - 1, x1: cx + 1, name: 'Puente de los Colosos' }, { x0: bridge2, x1: bridge2, name: 'La Pasarela' });
    for (let y = yc; y <= yc + 1; y++) { carve(ctx, bridge2, y, 7); for (let x = cx - 1; x <= cx + 1; x++) carve(ctx, x, y, 7); }
    // 2. Plaza de los Colosos (norte) y la avenida
    const pr = { x: Math.max(ctx.ix0 + 1, cx - 6), y: ctx.iy0 + 1, w: 13, h: Math.max(6, Math.min(9, yc - ctx.iy0 - 4)) };
    pr.w = Math.min(pr.w, ctx.ix1 - pr.x);
    for (let y = pr.y; y < pr.y + pr.h; y++) for (let x = pr.x; x < pr.x + pr.w; x++) carve(ctx, x, y, 3);
    s.feat.plaza = { x: pr.x, y: pr.y, w: pr.w, h: pr.h };
    avenue(ctx, cx, pr.y + pr.h - 1, cx, ctx.iy1, 3, 3);
    // 3. nichos de los colosos a los dos lados de la avenida (cada 5 casillas)
    const colossi = [];
    for (let y = pr.y + pr.h + 2; y < ctx.iy1 - 1; y += 5) {
      if (y >= yc - 1 && y <= yc + 2) continue;
      for (const sx of [-1, 1]) {
        const nx = cx + sx * 2;
        if (carve(ctx, nx, y, 3)) colossi.push({ x: nx, y, face: -sx, h: 30 + rng.int(4) * 5 });
      }
    }
    // 4. plaza de combate al otro lado del abismo, a un costado
    const side = rng.chance(0.5) ? -1 : 1;
    const bx = cx + side * Math.round(Wd * 0.3), by = Math.min(ctx.iy1 - 4, yc + 5 + rng.int(3));
    const arena = blob(ctx, bx, by, 3.2, 2.6, 3, 0.15);
    worm(ctx, bx, by, cx, by, { w0: 2, w1: 2, wander: 0.2 });
    // 5. calles secundarias, derrumbes y rutas de cruce
    ctx.H.maze(ctx, 2, 0.2, 1);
    for (let c = 0; c < 3; c++) {
      const x = ctx.ix0 + 2 + rng.int(Math.max(1, Wd - 4)), y = ctx.iy0 + 2 + rng.int(Math.max(1, H - 4));
      if (Math.abs(y - yc) < 3) continue;
      s.feat.collapse.push({ lx: x, ly: y, r: 1.6 + rng.next() * 1.4 });
      for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++) if (Math.hypot(xx - x, yy - y) <= 2 && rng.chance(0.7)) carve(ctx, xx, yy, 1);
    }
    // muros de la avenida, los más altos; los de las calles, más bajos
    for (let y = ctx.iy0 - 1; y <= ctx.iy1 + 1; y++) for (let x = ctx.ix0 - 1; x <= ctx.ix1 + 1; x++) hgtSet(ctx, x, y, Math.abs(x - cx) <= 3 ? s.def.wallH : s.def.wallH - 6 - rng.next() * 4);
    s.feat.axis = { x: cx, y0: pr.y, y1: ctx.iy1 };
    s.feat.colossi = colossi;
    s.feat.chasm = chasm;
    s.feat.arena = { x: bx, y: by, n: arena.length };
  },

  /** C · El Paso del Verdugo: encrucijada monumental circular (≈ 72 u) con
      un anillo de columnas para esconderse, un deambulatorio detrás con
      esquinas ciegas, una avenida hacia cada sector peligroso y la ronda
      del Verdugo marcada en el suelo. */
  verdugo(ctx, s) {
    const { rng } = ctx;
    const cx = Math.round((ctx.ix0 + ctx.ix1) / 2), cy = Math.round((ctx.iy0 + ctx.iy1) / 2);
    const R = Math.max(4, Math.min(6, Math.floor(Math.min(ctx.ix1 - ctx.ix0, ctx.iy1 - ctx.iy0) / 2) - 5));
    blob(ctx, cx, cy, R, R, 3, 0.06);
    // deambulatorio: anillo a R+3 (casillas a distancia entre R+2,5 y R+3,5)
    const ring = [];
    for (let y = cy - R - 4; y <= cy + R + 4; y++) for (let x = cx - R - 4; x <= cx + R + 4; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= R + 2.5 && d < R + 3.5 && carve(ctx, x, y, 2)) ring.push([x, y]);
    }
    // pasos entre la plaza y el anillo: estrechos (retirada) en 6 direcciones
    const gaps = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + rng.next() * 0.4;
      const pts = [];
      for (let d = R - 0.5; d <= R + 3; d += 0.5) {
        const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
        if (!pts.some(([px, py]) => px === x && py === y)) pts.push([x, y]);
      }
      let px = null, py = null;
      for (const [x, y] of pts) {
        if (px !== null && x !== px && y !== py) { carve(ctx, x, py); ctx.X.mode[ctx.li(x, py)] = 1; }
        if (carve(ctx, x, y)) ctx.X.mode[ctx.li(x, y)] = 1;
        px = x; py = y;
      }
      gaps.push({ a });
    }
    // una avenida hacia cada boca (tres casillas de ancho junto al muro)
    const ms = mouths(ctx);
    for (const m of ms) {
      const [tx, ty] = m.at;
      const wd = m.link.wide || 2;
      if (m.side === 'N' || m.side === 'S') avenue(ctx, tx, ty, tx, cy, wd, 3);
      else avenue(ctx, tx, ty, cx, ty, wd, 3);
      // el tramo final ensanchado junto al muro (la boca se elige ahí)
      for (let k = -1; k <= 1; k++) {
        if (m.side === 'N' || m.side === 'S') { carve(ctx, tx + k, ty, 3); carve(ctx, tx + k, ty + (m.side === 'N' ? 1 : -1), 3); }
        else { carve(ctx, tx, ty + k, 3); carve(ctx, tx + (m.side === 'W' ? 1 : -1), ty + k, 3); }
      }
    }
    // el resto: callejones de servicio y celdas (6 u), con pocas vueltas
    ctx.H.maze(ctx, 2, 0.08, 1);
    // la ronda del Verdugo: vuelta a la plaza por dentro del anillo de columnas
    const patrol = [];
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; patrol.push([cx + Math.cos(a) * (R - 1.6), cy + Math.sin(a) * (R - 1.6)]); }
    for (let y = ctx.iy0 - 1; y <= ctx.iy1 + 1; y++) for (let x = ctx.ix0 - 1; x <= ctx.ix1 + 1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      hgtSet(ctx, x, y, d < R + 5 ? s.def.wallH : s.def.wallH - 5 - rng.next() * 3);
    }
    s.feat.cross = { x: cx, y: cy, R, ring: ring.length, gaps: gaps.length, mouths: ms.map((m) => m.other) };
    s.feat.patrol = patrol;
  },

  /** D · Las Murallas Huecas: bandas de muralla maciza de 18 u entre
      adarves de 12 u. Dentro de cada muralla corre una grieta transitable,
      hay cámaras, poternas y tabiques preparados para derribarse. */
  murallas(ctx, s) {
    const { rng, X, li } = ctx;
    const bands = [];
    let y = ctx.iy0;
    let corr = true;
    while (y <= ctx.iy1) {
      const h = corr ? 2 : 3;
      bands.push({ y0: y, y1: Math.min(ctx.iy1, y + h - 1), corr });
      y += h; corr = !corr;
    }
    const chambers = [], breakables = [], posterns = [];
    for (const b of bands) {
      if (b.corr) {
        // adarve: corrido, con algún tramo cegado por derrumbes (callejones)
        for (let yy = b.y0; yy <= b.y1; yy++) for (let x = ctx.ix0; x <= ctx.ix1; x++) carve(ctx, x, yy, 0);
        const cuts = rng.int(2);
        for (let c = 0; c < cuts; c++) { const x = ctx.ix0 + 4 + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - 8)); for (let yy = b.y0; yy <= b.y1; yy++) { ctx.G[li(x, yy)] = ctx.T.WALL; X.tag[li(x, yy)] = 4; } }
        continue;
      }
      if (b.y1 - b.y0 < 2) continue;
      const mid = b.y0 + 1;
      // grieta interior (3 u) a tramos
      let x = ctx.ix0 + 1 + rng.int(3);
      while (x < ctx.ix1 - 2) {
        const len = 4 + rng.int(7);
        const kind = rng.next();
        if (kind < 0.45) {
          // grieta: pasillo estrecho dentro del muro, con salida arriba y abajo
          for (let k = 0; k < len && x + k <= ctx.ix1 - 1; k++) { if (carve(ctx, x + k, mid)) X.mode[li(x + k, mid)] = 1; }
          const e1 = x + rng.int(Math.max(1, len)), e2 = x + rng.int(Math.max(1, len));
          if (carve(ctx, e1, b.y0)) X.mode[li(e1, b.y0)] = 1;
          if (carve(ctx, e2, b.y1)) X.mode[li(e2, b.y1)] = 1;
        } else if (kind < 0.8) {
          // cámara dentro del muro con una sola puerta (al adarve de arriba o de abajo)
          const cl = Math.min(len, 2 + rng.int(3));
          for (let k = 0; k < cl && x + k <= ctx.ix1 - 1; k++) carve(ctx, x + k, mid, 2);
          const up = rng.chance(0.5), dx = x + rng.int(cl);
          carve(ctx, dx, up ? b.y0 : b.y1, 2);
          chambers.push({ x, y: mid, w: cl, h: 1, door: [dx, up ? b.y0 : b.y1] });
          // el otro lado: tabique de 6 u que algún día podrá derribarse
          const wy = up ? b.y1 : b.y0, wx = x + rng.int(cl);
          if (ctx.free(wx, wy)) breakables.push({ x: wx, y: wy, from: [wx, mid], to: [wx, up ? wy + 1 : wy - 1] });
        } else {
          // poterna: paso de un adarve al otro a través de la muralla
          const px = x + rng.int(Math.max(1, len - 1));
          for (let yy = b.y0; yy <= b.y1; yy++) carve(ctx, px, yy, 0);
          posterns.push({ x: px, y0: b.y0, y1: b.y1 });
        }
        x += len + 1 + rng.int(3);
      }
      // cada muralla guarda al menos una cámara (con su tabique derribable)
      if (!chambers.some((c) => c.y === mid)) {
        const wall = (xx, yy) => ctx.free(xx, yy) && !isFloor(ctx, xx, yy);
        for (let x0 = ctx.ix0 + 1; x0 < ctx.ix1 - 3; x0++) {
          if (![0, 1, 2].every((k) => wall(x0 + k, mid) && wall(x0 + k, b.y0) && wall(x0 + k, b.y1))) continue;
          if (isFloor(ctx, x0 - 1, mid) || isFloor(ctx, x0 + 3, mid)) continue;
          for (let k = 0; k < 3; k++) carve(ctx, x0 + k, mid, 2);
          const up = rng.chance(0.5), dx = x0 + 1;
          carve(ctx, dx, up ? b.y0 : b.y1, 2);
          chambers.push({ x: x0, y: mid, w: 3, h: 1, door: [dx, up ? b.y0 : b.y1] });
          breakables.push({ x: dx, y: up ? b.y1 : b.y0, from: [dx, mid], to: [dx, up ? b.y1 + 1 : b.y0 - 1] });
          break;
        }
      }
      // cada muralla tiene al menos dos poternas (nada queda aislado)
      for (let k = posterns.filter((p) => p.y0 === b.y0).length; k < 2; k++) {
        const px = ctx.ix0 + 2 + rng.int(Math.max(1, ctx.ix1 - ctx.ix0 - 4));
        for (let yy = b.y0; yy <= b.y1; yy++) carve(ctx, px, yy, 0);
        posterns.push({ x: px, y0: b.y0, y1: b.y1 });
      }
    }
    // alturas: las murallas, altísimas; los tabiques de las cámaras, igual (no se ve el truco)
    for (let yy = ctx.iy0 - 1; yy <= ctx.iy1 + 1; yy++) for (let xx = ctx.ix0 - 1; xx <= ctx.ix1 + 1; xx++) hgtSet(ctx, xx, yy, s.def.wallH - rng.next() * 2);
    s.feat.bands = bands.length;
    s.feat.chambers = chambers;
    s.feat.breakables = breakables;
    s.feat.posterns = posterns;
  },

  /** E · El Distrito Sepultado: calle mayor sinuosa, calles transversales y
      callejones; manzanas con casas, talleres, almacenes y patios con pozo,
      cada edificio con su puerta; algunos hundidos (escombro). */
  distrito(ctx, s) {
    const { rng, X, li, T, G } = ctx;
    const buildings = [];
    // 1. calle mayor (N–S, sinuosa, 12 u) y transversales cada 7–10 filas
    let mx = Math.round((ctx.ix0 + ctx.ix1) / 2) + rng.int(5) - 2;
    for (let y = ctx.iy0; y <= ctx.iy1; y++) {
      if (rng.chance(0.12)) mx = Math.max(ctx.ix0 + 4, Math.min(ctx.ix1 - 5, mx + (rng.chance(0.5) ? 1 : -1)));
      carve(ctx, mx, y, 3); carve(ctx, mx + 1, y, 3);
    }
    const cross = [];
    for (let y = ctx.iy0 + 3 + rng.int(3); y < ctx.iy1 - 3; y += 7 + rng.int(4)) {
      const wide = rng.chance(0.35) ? 2 : 1;
      for (let k = 0; k < wide; k++) for (let x = ctx.ix0; x <= ctx.ix1; x++) carve(ctx, x, y + k, 3);
      cross.push({ y, wide });
    }
    // calles de ronda junto al muro del sector (se pasa alrededor)
    for (let y = ctx.iy0; y <= ctx.iy1; y++) { carve(ctx, ctx.ix0, y, 3); carve(ctx, ctx.ix1, y, 3); }
    // 2. manzanas: lo que queda entre calles; casas con muros de 6 u y puerta
    const ROLES = ['casa', 'casa', 'casa', 'taller', 'almacen', 'patio', 'casa', 'herreria', 'posada', 'enfermeria', 'derrumbe', 'casa'];
    const rowsY = [ctx.iy0 - 1, ...cross.flatMap((c) => [c.y, c.y + c.wide - 1]), ctx.iy1 + 1];
    const ys = [ctx.iy0, ...cross.map((c) => c.y + c.wide), ctx.iy1 + 1];
    const ye = [...cross.map((c) => c.y - 1), ctx.iy1];
    void rowsY;
    for (let bi = 0; bi < ys.length; bi++) {
      const by0 = ys[bi], by1 = ye[bi];
      if (by1 - by0 < 2) continue;
      for (const [bx0, bx1] of [[ctx.ix0 + 1, mx - 1], [mx + 2, ctx.ix1 - 1]]) {
        if (bx1 - bx0 < 2) continue;
        // lotes a lo largo de la manzana
        let x = bx0;
        while (x <= bx1 - 2) {
          const lw = Math.min(bx1 - x + 1, 3 + rng.int(4));
          if (lw < 3) break;
          const role = ROLES[rng.int(ROLES.length)];
          const b = { x, y: by0, w: lw, h: by1 - by0 + 1, role };
          // interior: todo menos un anillo de muro de 1 casilla (si cabe)
          const ix0 = x + 1, ix1 = x + lw - 2, iy0 = by0 + 1, iy1 = by1 - 1;
          if (role === 'patio') {
            for (let yy = by0; yy <= by1; yy++) for (let xx = x; xx < x + lw; xx++) carve(ctx, xx, yy, 2);
            b.well = [x + (lw >> 1), by0 + ((by1 - by0) >> 1)];
          } else if (ix1 >= ix0 && iy1 >= iy0) {
            for (let yy = iy0; yy <= iy1; yy++) for (let xx = ix0; xx <= ix1; xx++) carve(ctx, xx, yy, role === 'derrumbe' ? 1 : 2);
            // puerta a la calle más cercana (arriba, abajo o la mayor)
            const doors = [];
            if (iy0 - 1 === by0 && isFloor(ctx, ix0, by0 - 1)) doors.push([ix0 + rng.int(ix1 - ix0 + 1), by0]);
            if (iy1 + 1 === by1 && isFloor(ctx, ix0, by1 + 1)) doors.push([ix0 + rng.int(ix1 - ix0 + 1), by1]);
            if (x + lw === mx && isFloor(ctx, mx, iy0)) doors.push([x + lw - 1, iy0 + rng.int(iy1 - iy0 + 1)]);
            if (x === mx + 2 && isFloor(ctx, mx + 1, iy0)) doors.push([x, iy0 + rng.int(iy1 - iy0 + 1)]);
            if (x === ctx.ix0 + 1) doors.push([x, iy0 + rng.int(iy1 - iy0 + 1)]);
            if (x + lw - 1 === ctx.ix1 - 1) doors.push([x + lw - 1, iy0 + rng.int(iy1 - iy0 + 1)]);
            const d = doors.length ? doors[rng.int(doors.length)] : null;
            if (d) { carve(ctx, d[0], d[1], 2); b.door = d; }
            // casas de varias plantas: muros más altos (la escalera la pone la capa de parkour)
            b.storeys = role === 'posada' || role === 'almacen' || (role === 'casa' && rng.chance(0.25)) ? 2 : 1;
            if (role === 'derrumbe') { b.storeys = 0; s.feat.collapse.push({ lx: (ix0 + ix1) / 2, ly: (iy0 + iy1) / 2, r: 1.2 }); }
          }
          // alturas de sus muros
          const hh = b.storeys === 2 ? 12 : b.storeys === 0 ? 3 : 6 + rng.next() * 2;
          for (let yy = by0; yy <= by1; yy++) for (let xx = x; xx < x + lw; xx++) if (G[li(xx, yy)] === T.WALL) hgtSet(ctx, xx, yy, hh);
          buildings.push(b);
          x += lw;
        }
      }
    }
    void X;
    // el Pozo del Distrito: un patio (el más al sur) baja al piso 2
    const pat = buildings.filter((b) => b.role === 'patio' && b.well).sort((a, b) => b.y - a.y)[0];
    if (pat) { pat.descent = true; s.feat.descent = { x: pat.well[0], y: pat.well[1] }; }
    else s.feat.descent = { x: mx, y: ctx.iy1 - 2 };
    s.feat.buildings = buildings;
    s.feat.streets = { main: mx, cross: cross.length };
  },

  /** F · El Umbral de las Raíces: cavernas que las raíces abrieron en la
      roca, simas (vacío), galerías húmedas y la Gran Bajada al piso 2. */
  raices(ctx, s) {
    const { rng } = ctx;
    const Wd = ctx.ix1 - ctx.ix0 + 1, H = ctx.iy1 - ctx.iy0 + 1;
    const big = scatter(ctx, 4, Math.min(Wd, H) * 0.42, 5);
    const small = scatter(ctx, 6, 5, 2);
    const pts = [...big.map((p) => ({ ...p, big: true })), ...small];
    for (const m of mouths(ctx)) pts.push({ x: m.at[0], y: m.at[1], mouth: true });
    const caves = [];
    for (const p of pts) {
      if (p.mouth) continue;
      const rx = p.big ? 3.6 + rng.next() * 2.4 : 1.2 + rng.next() * 1.2, ry = p.big ? 3.2 + rng.next() * 2.2 : 1.1 + rng.next();
      const n = blob(ctx, p.x, p.y, rx, ry, p.big ? 3 : 2, 0.35).length;
      caves.push({ x: p.x, y: p.y, rx, ry, big: !!p.big, n });
    }
    for (const [i, j] of graph(ctx, pts, 3)) {
      const a = pts[i], b = pts[j];
      worm(ctx, a.x, a.y, b.x, b.y, { w0: 1, w1: 3, wander: 0.55 });
    }
    // la Gran Bajada: en la caverna grande más al sur
    const bigs = caves.filter((c) => c.big).sort((a, b) => b.y - a.y);
    const d0 = bigs[0] || caves[0];
    s.feat.descent = d0 ? { x: Math.round(d0.x), y: Math.round(d0.y) } : null;
    // simas: vacío en el borde de otras cavernas grandes (rodeables)
    const sinks = [];
    for (const c of bigs.slice(1)) {
      const a = rng.next() * TAU, r = Math.min(c.rx, c.ry) * 0.45;
      const sx = Math.round(c.x + Math.cos(a) * r), sy = Math.round(c.y + Math.sin(a) * r);
      const rr = 1 + rng.next() * 0.6;
      let n = 0;
      for (let y = sy - 2; y <= sy + 2; y++) for (let x = sx - 2; x <= sx + 2; x++) if (Math.hypot(x - sx, y - sy) <= rr && isFloor(ctx, x, y) && voidCell(ctx, x, y)) n++;
      if (n) sinks.push({ x: sx, y: sy, n });
    }
    for (let y = ctx.iy0 - 1; y <= ctx.iy1 + 1; y++) for (let x = ctx.ix0 - 1; x <= ctx.ix1 + 1; x++) hgtSet(ctx, x, y, s.def.wallH - rng.next() * 5);
    s.feat.caves = caves;
    s.feat.sinks = sinks;
  },

  /** Piso 2 · El Bosque Hundido: una caverna inmensa (techo a ~19 u) con
      claros, sendas entre raíces y los troncos de árboles que crecen hacia
      la piedra. Bajo el Umbral y el Distrito. */
  bosquehundido(ctx, s) {
    const { rng } = ctx;
    const cx = (ctx.ix0 + ctx.ix1) / 2, cy = (ctx.iy0 + ctx.iy1) / 2;
    const Wd = ctx.ix1 - ctx.ix0 + 1, H = ctx.iy1 - ctx.iy0 + 1;
    const glades = [];
    // la gran sala del bosque y sus claros
    glades.push({ x: Math.round(cx), y: Math.round(cy), rx: Wd * 0.2, ry: H * 0.22, main: true });
    for (const p of scatter(ctx, 7, Math.min(Wd, H) * 0.24, 4)) glades.push({ x: p.x, y: p.y, rx: 2.2 + rng.next() * 2.8, ry: 2 + rng.next() * 2.4 });
    for (const g of glades) g.n = blob(ctx, g.x, g.y, g.rx, g.ry, 3, 0.3).length;
    for (const [i, j] of graph(ctx, glades, 4)) worm(ctx, glades[i].x, glades[i].y, glades[j].x, glades[j].y, { w0: 2, w1: 3, wander: 0.5 });
    // las bajadas desde arriba caen en un claro: se asegura suelo alrededor
    for (const d of ctx.descents || []) {
      blob(ctx, d.x, d.y, 2.2, 2.2, 3, 0.2);
      const near = glades.slice().sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))[0];
      if (near) worm(ctx, d.x, d.y, near.x, near.y, { w0: 2, w1: 3, wander: 0.4 });
    }
    s.feat.glades = glades;
    s.feat.tree = { x: Math.round(cx), y: Math.round(cy) };
  },
};

/* ==================================================================
   Detalle físico (celdas de 1 u). `put` deja muro de altura hh.
   ================================================================== */
export function detail3(P, X, s, rng, f) {
  const { W, T, DIL } = P, grid = P.grid[f], wallH = P.wallH[f];
  const isF = (x, y) => grid[y * W + x] === T.FLOOR;
  const clear = (x, y, w, h, m) => { for (let yy = y - m; yy < y + h + m; yy++) for (let xx = x - m; xx < x + w + m; xx++) if (!isF(xx, yy)) return false; return true; };
  const put = (x, y, w, h, hh, kind, extra = {}) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { grid[yy * W + xx] = T.WALL; wallH[yy * W + xx] = Math.round(hh * 16); }
    const d = { x, y, w, h, hh, kind, ...extra };
    s.details.push(d);
    return d;
  };
  const C = (lx) => lx * DIL;   // esquina física de una casilla lógica
  const isW = (x, y) => x >= 0 && y >= 0 && x < W && grid[y * W + x] === T.WALL;
  const allW = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!isW(xx, yy)) return false; return true; };
  // apoyo de un hito (pilar, torre): o roca maciza (sólo se ve) o suelo libre
  // con margen (se levanta como muro de verdad); nunca medio y medio
  const anchor = (cx, cy, sz, hh, kind) => {
    for (const r of [0, 3, 6, 9]) for (const [dx, dy] of r ? [[r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) {
      const x = Math.round(cx + dx - sz / 2), y = Math.round(cy + dy - sz / 2);
      if (allW(x, y, sz, sz)) return { x: x + sz / 2, y: y + sz / 2, solid: false };
      if (clear(x, y, sz, sz, 1)) { put(x, y, sz, sz, hh, kind); return { x: x + sz / 2, y: y + sz / 2, solid: true }; }
    }
    return null;
  };
  const arch = (cx, y, span, h) => {
    const a = anchor(cx - span / 2, y, 3, h * 0.7, 'pilar'), b = a && anchor(cx + span / 2, y, 3, h * 0.7, 'pilar');
    if (a && b) lm.push({ kind: 'arco', a: [a.x, a.y], b: [b.x, b.y], x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, h });
  };
  const tower = (x, y, h) => { const a = anchor(x, y, 5, h, 'torre'); if (a) lm.push({ kind: 'torre', x: a.x, y: a.y, h, solid: a.solid }); };
  const feat = s.feat;
  const lm = (s.landmarks = []);
  switch (s.def.arch) {
    case 'colosos': {
      // colosos en sus nichos: pedestal macizo de 4×4 u y la estatua encima (hito)
      for (const c of feat.colossi || []) {
        const x = C(c.x) + 1, y = C(c.y) + 1;
        put(x, y, 4, 4, 5, 'pedestal');
        lm.push({ kind: 'coloso', x: x + 2, y: y + 2, base: 5, h: c.h, face: c.face, axis: 'x' });
      }
      // columnas gigantes en la plaza norte (3×3 u, 24 u)
      const p = feat.plaza;
      if (p) {
        for (let x = C(p.x) + 4; x < C(p.x + p.w) - 5; x += 9) for (const y of [C(p.y) + 3, C(p.y + p.h) - 6]) if (clear(x, y, 3, 3, 1)) put(x, y, 3, 3, 24, 'column');
        const cx = C(p.x + p.w / 2), cy = C(p.y) + 1;
        arch(cx, C(p.y + p.h) + 0.5, 18, 42);
        void cy;
      }
      // pilares del puente y del abismo
      const ch = feat.chasm;
      if (ch) lm.push({ kind: 'abismo', y0: C(ch.y0), y1: C(ch.y1 + 1), x0: C(s.lr.x0), x1: C(s.lr.x0 + s.lr.w) });
      break;
    }
    case 'verdugo': {
      const c = feat.cross;
      if (!c) break;
      const cx = C(c.x) + 3, cy = C(c.y) + 3;
      // anillo de columnas para esconderse (2×2 u, 18 u)
      const rr = (c.R - 0.4) * DIL;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const x = Math.round(cx + Math.cos(a) * rr) - 1, y = Math.round(cy + Math.sin(a) * rr) - 1;
        if (clear(x, y, 2, 2, 1)) put(x, y, 2, 2, rng.chance(0.2) ? 5 : 18, rng.chance(0.2) ? 'column-broken' : 'column');
      }
      // en el centro: el yunque del Verdugo (bloque bajo de 3×3 u) y el arco
      if (clear(cx - 1, cy - 1, 3, 3, 1)) put(cx - 1, cy - 1, 3, 3, 1.4, 'yunque');
      arch(cx, cy - (c.R + 1) * DIL, 20, 36);
      tower(cx + (c.R + 3) * DIL, cy + (c.R + 3) * DIL, 48);
      // ronda del Verdugo en coordenadas físicas
      s.patrol = (feat.patrol || []).map(([x, y]) => [x * DIL + 3, y * DIL + 3]).filter(([x, y]) => isF(Math.floor(x), Math.floor(y)));
      break;
    }
    case 'galerias': {
      // puntales de madera y escombro bajo en las galerías (sin cortar el paso: physRepair lo comprueba)
      for (const cp of feat.camps || []) {
        if (cp.role !== 'campamento') continue;
        lm.push({ kind: 'campamento', x: cp.x * DIL + 3, y: cp.y * DIL + 3, h: 0 });
      }
      break;
    }
    case 'murallas': {
      // las torres de la muralla asoman por encima
      for (let k = 0; k < 3; k++) {
        const x = C(s.lr.x0 + 2 + rng.int(Math.max(1, s.lr.w - 4))), y = C(s.lr.y0 + 1 + rng.int(Math.max(1, s.lr.h - 2)));
        tower(x + 3, y + 3, 30 + rng.int(3) * 4);
      }
      break;
    }
    case 'distrito': {
      for (const b of feat.buildings || []) {
        if (b.well && !b.descent) { const x = C(b.well[0]) + 2, y = C(b.well[1]) + 2; if (clear(x, y, 2, 2, 1)) put(x, y, 2, 2, 0.9, 'pozo'); }
      }
      break;
    }
    case 'raices': {
      // raíces gruesas que bajan del techo hasta el suelo (columnas orgánicas)
      for (const c of feat.caves || []) {
        if (!c.big) continue;
        for (let k = 0; k < 4; k++) {
          const a = rng.next() * Math.PI * 2, d = (0.3 + rng.next() * 0.5) * Math.min(c.rx, c.ry) * DIL;
          const x = Math.round(c.x * DIL + 3 + Math.cos(a) * d), y = Math.round(c.y * DIL + 3 + Math.sin(a) * d);
          if (clear(x, y, 2, 2, 2)) put(x, y, 2, 2, s.def.wallH * (0.7 + rng.next() * 0.3), 'raiz');
        }
      }
      if (feat.descent) {
        const x0 = feat.descent.x * DIL + 3, y0 = feat.descent.y * DIL + 3, feet = [];
        // EXP-01B: 8 rumbos y hasta 60 u (con 5 y 40 u, en cavernas grandes no
        // siempre llegaba a 3 pies y la Raíz Madre no aparecía: semilla 20261105)
        for (let k = 0; k < 8 && feet.length < 5; k++) {
          const a = (k / 8) * Math.PI * 2 + rng.next() * 0.4;
          for (let d = 6; d < 60; d++) { const x = Math.round(x0 + Math.cos(a) * d), y = Math.round(y0 + Math.sin(a) * d); if (allW(x - 1, y - 1, 3, 3)) { feet.push([x, y]); break; } }
        }
        if (feet.length >= 3) lm.push({ kind: 'raizmadre', x: x0, y: y0, h: 40, feet });
      }
      break;
    }
    case 'bosquehundido': {
      // troncos que suben hasta la piedra (2×2 u) y el gran árbol (4×4 u)
      const ceil = s.def.ceil || 19;
      for (const g of feat.glades || []) {
        const n = g.main ? 10 : 3;
        for (let k = 0; k < n; k++) {
          const a = rng.next() * Math.PI * 2, d = (0.25 + rng.next() * 0.6) * Math.min(g.rx, g.ry) * DIL;
          const x = Math.round(g.x * DIL + 3 + Math.cos(a) * d), y = Math.round(g.y * DIL + 3 + Math.sin(a) * d);
          if (clear(x, y, 2, 2, 2)) put(x, y, 2, 2, ceil, 'tronco');
        }
      }
      const t = feat.tree;
      if (t) {
        const x = t.x * DIL + 1, y = t.y * DIL + 1;
        if (clear(x, y, 4, 4, 2)) { put(x, y, 4, 4, ceil, 'arbol'); lm.push({ kind: 'arbol', x: x + 2, y: y + 2, h: ceil, floor: f }); }
      }
      break;
    }
  }
}
