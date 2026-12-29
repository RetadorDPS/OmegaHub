/* =============================================================
   G2 · Sector 3 · trazado para la vista (adaptador de Claude 1).

   Traduce la capa lógica (`w.g2s03`) al vocabulario de piezas que
   acepta la vista de Claude 2 (`src/g2/s03/view/`, KINDS). Lo que se pisa,
   choca o tapa sale de aquí con las MISMAS medidas que la colisión:
     · suelo de planta baja, adarves y tableros de soportal (`floor`),
     · caras expuestas de la masa (`wall` sin remate, 4 m),
     · muros altos en tramos fusionados (`wall`) y la plaza en arcos (`curve`),
     · pilares (`column`), dinteles (`wall` bajo), pretiles (`balustrade`),
     · escaleras (`stairs`), puentes con sus arcos (`bridge`), escalas
       (`buttress` + `vine`), agua (`water`), rejas (`gate`, `portcullis`),
     · accesorios de las anclas (torno, estatuas, braseros, cadenas…).

   Grupos de corte: cada masa (terraza, tablero de soportal, techo del
   refugio) tiene UNA pieza alta que la vista recorta; el resto de sus piezas
   cuelga de ella por `surfaceId`, de modo que al recortarla desaparece entera
   y queda el zócalo con su tapa. `groups` da la caja de cada grupo para el
   cálculo de `cutIds` (integrate.js).

   Zonas del contrato: avenue · garden · galleries · shelter · crossing · arena.
   Pura: sin three.js ni DOM.
   ============================================================= */
import { C, H1 } from './plan.js';

export const ZONE_OF = { avenida: 'avenue', jardin: 'garden', galerias: 'galleries', refugio: 'shelter', cruce: 'crossing', plaza: 'arena' };
export const CONTRACT_ZONES = ['avenue', 'garden', 'galleries', 'shelter', 'crossing', 'arena'];
const UNDER = H1 - 0.55;

export function buildViewLayout(w) {
  const L = w.g2s03; if (!L) return null;
  const W = w.W, g = w.grid[0], WH = w.wallH[0];
  const { x0: bx0, y0: by0, w: bw, h: bh, CODE, SOLID, ARC, STAIR, WATER, OWN } = L;
  const bi = (x, y) => (y - by0) * bw + (x - bx0);
  const inB = (x, y) => x >= bx0 && y >= by0 && x < bx0 + bw && y < by0 + bh;

  // ---------------------------------------------------------------- zona del contrato por celda (la más cercana)
  const ZC = new Uint8Array(bw * bh);            // índice en CONTRACT_ZONES + 1
  {
    const q = [];
    for (let k = 0; k < bw * bh; k++) { const z = ZONE_OF[L.zoneAt(bx0 + (k % bw), by0 + ((k / bw) | 0))]; if (z) { ZC[k] = CONTRACT_ZONES.indexOf(z) + 1; q.push(k); } }
    for (let h = 0; h < q.length; h++) {
      const k = q[h], x = k % bw, y = (k / bw) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue; const nk = ny * bw + nx; if (!ZC[nk]) { ZC[nk] = ZC[k]; q.push(nk); } }
    }
  }
  const zc = (x, y) => (inB(Math.floor(x), Math.floor(y)) ? CONTRACT_ZONES[ZC[bi(Math.floor(x), Math.floor(y))] - 1] : 'avenue') || 'avenue';

  const pieces = [], groups = new Map();      // grupo: { id, x0, y0, x1, y1, top, members }
  const P = (p) => { pieces.push(p); return p; };
  const group = (id, x0, y0, x1, y1, top) => { let G = groups.get(id); if (!G) groups.set(id, G = { id, x0, y0, x1, y1, top, members: [] }); else { G.x0 = Math.min(G.x0, x0); G.y0 = Math.min(G.y0, y0); G.x1 = Math.max(G.x1, x1); G.y1 = Math.max(G.y1, y1); G.top = Math.max(G.top, top); } return G; };
  const rects = (test, maxW = 12, maxH = 12) => {
    const used = new Uint8Array(bw * bh), out = [];
    for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
      const k = bi(x, y); if (used[k] || !test(x, y)) continue;
      let x1 = x + 1; while (x1 < bx0 + bw && x1 - x < maxW && !used[bi(x1, y)] && test(x1, y)) x1++;
      let y1 = y + 1;
      grow: while (y1 < by0 + bh && y1 - y < maxH) { for (let xx = x; xx < x1; xx++) if (used[bi(xx, y1)] || !test(xx, y1)) break grow; y1++; }
      for (let yy = y; yy < y1; yy++) for (let xx = x; xx < x1; xx++) used[bi(xx, yy)] = 1;
      out.push({ x0: x, y0: y, x1, y1 });
    }
    return out;
  };
  const floorSurf = (z) => (z === 'crossing' ? 'cobble' : z === 'garden' ? 'grass' : 'stone');

  // ---------------------------------------------------------------- planta baja (también bajo los soportales)
  const groundCell = (x, y) => { const k = bi(x, y); return L.cells.has(y * W + x) && g[y * W + x] === 0 && !SOLID[k] && STAIR[k] !== 1 && !WATER[k]; };
  for (const r of rects(groundCell)) {
    const z = zc((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
    P({ id: `suelo.${r.x0}.${r.y0}`, zone: z, kind: 'floor', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, h: 0, width: r.x1 - r.x0, depth: r.y1 - r.y0, height: 0, yaw: 0, surfaceId: floorSurf(z) });
  }

  // ---------------------------------------------------------------- masa maciza: tapa a 4 m y caras expuestas
  const exposedFrom = (x, y) => { if (!inB(x, y)) return false; const k = bi(x, y), c = CODE[k]; if (SOLID[k] && !ARC[k]) return false; if (c === C.TW || c === C.GATE || c === C.SEC || c === C.KEEP) return false; return true; };
  const faceRuns = (r, isMine) => {
    const out = [];
    const scan = (n, cell, nb, mk) => { let s = -1; for (let i = 0; i <= n; i++) { const ok = i < n && isMine(...cell(i)) && exposedFrom(...nb(i)); if (ok && s < 0) s = i; if (!ok && s >= 0) { out.push(mk(s, i)); s = -1; } } };
    const wdt = r.x1 - r.x0, dpt = r.y1 - r.y0;
    scan(wdt, (i) => [r.x0 + i, r.y0], (i) => [r.x0 + i, r.y0 - 1], (a, b) => ({ side: 'n', x0: r.x0 + a, x1: r.x0 + b, y0: r.y0, y1: r.y0 + 0.8 }));
    scan(wdt, (i) => [r.x0 + i, r.y1 - 1], (i) => [r.x0 + i, r.y1], (a, b) => ({ side: 's', x0: r.x0 + a, x1: r.x0 + b, y0: r.y1 - 0.8, y1: r.y1 }));
    scan(dpt, (i) => [r.x0, r.y0 + i], (i) => [r.x0 - 1, r.y0 + i], (a, b) => ({ side: 'w', x0: r.x0, x1: r.x0 + 0.8, y0: r.y0 + a, y1: r.y0 + b }));
    scan(dpt, (i) => [r.x1 - 1, r.y0 + i], (i) => [r.x1, r.y0 + i], (a, b) => ({ side: 'e', x0: r.x1 - 0.8, x1: r.x1, y0: r.y0 + a, y1: r.y0 + b }));
    return out;
  };
  const wallPiece = (id, z, q, h, height, extra = {}) => {
    const alongX = q.x1 - q.x0 >= q.y1 - q.y0;
    return P({ id, zone: z, kind: 'wall', x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, h, width: alongX ? q.x1 - q.x0 : q.y1 - q.y0, depth: alongX ? q.y1 - q.y0 : q.x1 - q.x0, height, yaw: alongX ? 0 : Math.PI / 2, ...extra });
  };
  const anchorOf = new Map();       // celda → id del grupo (para pretiles)
  const solidCell = (x, y) => inB(x, y) && SOLID[bi(x, y)] && !ARC[bi(x, y)];
  for (const t of L.terraces) {
    if (!solidCell(t.x0, t.y0)) continue;   // pilar de soportal (1×1, va como columna)
    const z = zc((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2), faces = faceRuns(t, solidCell);
    let anchor = null;
    faces.sort((a, b) => (b.x1 - b.x0 + b.y1 - b.y0) - (a.x1 - a.x0 + a.y1 - a.y0));
    for (const f of faces) {
      const id = `masa.${t.feat}.${f.side}.${f.x0 | 0}.${f.y0 | 0}`;
      wallPiece(id, z, f, 0, H1, { cap: false, surfaceId: anchor || undefined, tone: undefined });
      if (!anchor) anchor = id;
    }
    P({ id: `adarve.${t.feat}`, zone: z, kind: 'floor', x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, h: H1, width: t.x1 - t.x0, depth: t.y1 - t.y0, height: 0, yaw: 0, surfaceId: anchor || 'stone' });
    if (anchor) { const G = group(anchor, t.x0, t.y0, t.x1, t.y1, H1); G.members.push(`adarve.${t.feat}`); for (let y = t.y0; y < t.y1; y++) for (let x = t.x0; x < t.x1; x++) anchorOf.set(bi(x, y), anchor); }
  }

  // ---------------------------------------------------------------- soportales: tablero, dinteles y pilares
  const piers = [];
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) if (ARC[bi(x, y)] === 2) {
    const id = `pilar.${x}.${y}`, z = zc(x, y);
    P({ id, zone: z, kind: 'column', x: x + 0.5, y: y + 0.5, h: 0, width: 0.9, depth: 0.9, height: H1 - 0.06, yaw: 0 });
    piers.push({ id, x: x + 0.5, y: y + 0.5 });
    group(id, x, y, x + 1, y + 1, H1);
  }
  const arcCell = (x, y) => inB(x, y) && ARC[bi(x, y)] > 0;
  for (const t of L.arcades) {
    const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2, z = zc(cx, cy);
    let best = null, bd = 1e9; for (const p of piers) { const d = Math.hypot(p.x - cx, p.y - cy); if (d < bd) { bd = d; best = p; } }
    // ancla del recorte: el pilar cercano; si no hay (pasos cubiertos bajo la masa), la masa contigua; si no, el pilar más cercano
    let anchor = best && bd < 7 ? best.id : null;
    if (!anchor) {
      const cnt = new Map();
      for (let x = t.x0 - 1; x <= t.x1; x++) for (const y of [t.y0 - 1, t.y1]) { const a = inB(x, y) && anchorOf.get(bi(x, y)); if (a) cnt.set(a, (cnt.get(a) || 0) + 1); }
      for (let y = t.y0; y < t.y1; y++) for (const x of [t.x0 - 1, t.x1]) { const a = inB(x, y) && anchorOf.get(bi(x, y)); if (a) cnt.set(a, (cnt.get(a) || 0) + 1); }
      let m = 0; for (const [a, n] of cnt) if (n > m) { m = n; anchor = a; }
    }
    if (!anchor && best) anchor = best.id;
    const deck = `tablero.${t.feat}`;
    P({ id: deck, zone: z, kind: 'floor', x: cx, y: cy, h: H1, width: t.x1 - t.x0, depth: t.y1 - t.y0, height: 0, yaw: 0, surfaceId: anchor || 'stone' });
    const isMine = (x, y) => x >= t.x0 && x < t.x1 && y >= t.y0 && y < t.y1;
    for (const f of faceRuns(t, isMine)) {
      if (!exposedFrom(f.side === 'n' ? f.x0 : f.side === 's' ? f.x0 : f.side === 'w' ? f.x0 - 1 : f.x1, f.side === 'n' ? f.y0 - 1 : f.side === 's' ? f.y1 : f.y0) || arcCell(f.side === 'w' ? f.x0 - 1 : f.side === 'e' ? f.x1 : f.x0, f.side === 'n' ? f.y0 - 1 : f.side === 's' ? f.y1 : f.y0)) continue;
      wallPiece(`dintel.${t.feat}.${f.side}`, z, f, UNDER, H1 - UNDER, { cap: false, dress: false, surfaceId: anchor || undefined });
    }
    if (anchor) { const G = group(anchor, t.x0, t.y0, t.x1, t.y1, H1); G.members.push(deck); for (let y = t.y0; y < t.y1; y++) for (let x = t.x0; x < t.x1; x++) anchorOf.set(bi(x, y), anchor); }
  }

  // ---------------------------------------------------------------- muros altos (sin la plaza), rejas y grietas
  const isTall = (x, y) => { if (!inB(x, y)) return false; const k = bi(x, y); return OWN[k] === 1 && CODE[k] === C.TW && !plazaRing(x, y); };
  const pl = L.plan.notes.plaza, toW = (u, v) => ({ x: L.ix0 + u, y: L.flip ? L.iy0 + L.Ih - 1 - v : L.iy0 + v });
  const pc = toW(pl.u, pl.v); pc.y += L.flip ? 1 : 0;   // centro exacto (la celda de plantilla v cae en y = iy0+Ih-1-v; su centro +0,5)
  const plazaCx = L.ix0 + pl.u, plazaCy = L.flip ? L.iy0 + L.Ih - pl.v : L.iy0 + pl.v;
  function plazaRing(x, y) { const d = Math.hypot(x + 0.5 - plazaCx, y + 0.5 - plazaCy); return d > pl.r - 0.6 && d <= pl.r + 2.8; }
  // por alturas: un tramo nunca mezcla dos alturas de muro
  const byH = new Map();
  for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) if (isTall(x, y)) { const h = WH[y * W + x]; if (!byH.has(h)) byH.set(h, 1); }
  for (const hh of byH.keys()) for (const r of rects((x, y) => isTall(x, y) && WH[y * W + x] === hh, 40, 40)) {
    const z = zc((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
    wallPiece(`muro.${r.x0}.${r.y0}`, z, r, 0, hh / 16, { surfaceId: z === 'shelter' ? 'muro-refugio' : 'muralla' });
  }
  // plaza: arcos de muro entre las rejas
  {
    const gaps = [];
    for (const q of L.gates) if (q.kind === 'grate') {
      let a0 = Infinity, a1 = -Infinity; const ref = Math.atan2(q.y0 + (q.y1 - q.y0) / 2 - plazaCy, q.x0 + (q.x1 - q.x0) / 2 - plazaCx);
      for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) { let a = Math.atan2(y + 0.5 - plazaCy, x + 0.5 - plazaCx) - ref; a = Math.atan2(Math.sin(a), Math.cos(a)); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      const pad = 0.6 / pl.r; gaps.push({ q, a: ref + a0 - pad, b: ref + a1 + pad, c: ref });
    }
    gaps.sort((a, b) => a.a - b.a);
    const TAU = Math.PI * 2;
    const arcs = [];
    if (!gaps.length) arcs.push([0, TAU]);
    for (let i = 0; i < gaps.length; i++) { const A = gaps[i].b, B0 = gaps[(i + 1) % gaps.length].a; const B = i + 1 < gaps.length ? B0 : B0 + TAU; if (B - A > 0.05) arcs.push([A, B]); }
    arcs.forEach(([a, b], i) => {
      const phi = (a + b) / 2;
      P({ id: `plaza.muro.${i}`, zone: 'arena', kind: 'curve', x: plazaCx, y: plazaCy, h: 0, width: pl.r * 2, depth: 2.2, height: 7.0, arc: b - a, yaw: phi - Math.PI / 2, surfaceId: 'muralla' });
    });
    for (const gp of gaps) {
      const q = gp.q, R = pl.r + 1.1, x = plazaCx + Math.cos(gp.c) * R, y = plazaCy + Math.sin(gp.c) * R;
      // la reja va de lado a lado del vano; su frente mira hacia fuera de la plaza
      P({ id: `reja.${q.id}`, zone: 'arena', kind: 'gate', x, y, h: 0, width: (gp.b - gp.a) * pl.r, depth: 2.2, height: 7.0, yaw: gp.c - Math.PI / 2 + Math.PI, state: q.open ? 'open' : 'closed', open: q.open ? 1 : 0 });
    }
  }
  for (const q of L.gates) if (q.kind === 'portcullis') {
    const alongX = q.x1 - q.x0 >= q.y1 - q.y0;
    P({ id: `reja.${q.id}`, zone: zc((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2), kind: 'portcullis', x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, h: 0, width: alongX ? q.x1 - q.x0 : q.y1 - q.y0, depth: 1.2, height: 6.4, yaw: alongX ? 0 : Math.PI / 2, state: q.open ? 'open' : 'closed', open: q.open ? 1 : 0 });
  }
  for (const s of L.secrets) {
    const r = { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 };
    wallPiece(`secreto.${s.id}`, 'shelter', r, 0, 6.5, { surfaceId: 'muro-refugio', dress: false });
  }
  // techo del refugio (oculta la sala hasta que se entra; cuelga de su muro más largo)
  {
    const R = L.plan.notes.refuge, a = toW(R.u0 - 2, R.v0 - 2), b = toW(R.u1 + 2, R.v1 + 2);
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x) + (L.flip ? 1 : 0), y0 = Math.min(a.y, b.y) + (L.flip ? 1 : 0), y1 = Math.max(a.y, b.y) + (L.flip ? 1 : 0);
    const anchor = pieces.filter((p) => p.kind === 'wall' && p.zone === 'shelter' && p.id.startsWith('muro.')).sort((p, q) => q.width - p.width)[0];
    if (anchor) {
      P({ id: 'refugio.techo', zone: 'shelter', kind: 'floor', x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: 6.5, width: x1 - x0, depth: y1 - y0, height: 0, yaw: 0, surfaceId: anchor.id });
      const G = group(anchor.id, x0, y0, x1, y1, 6.5); G.members.push('refugio.techo'); G.refuge = true;
    }
  }

  // ---------------------------------------------------------------- pretiles, escaleras, escalas, puentes
  for (const id of L.feats.pretil) {
    const f = w.pk.feats[id], alongX = f.x1 - f.x0 >= f.y1 - f.y0, cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
    const anc = anchorOf.get(bi(Math.floor(cx), Math.floor(cy)));
    P({ id: `pretil.${id}`, zone: zc(cx, cy), kind: 'balustrade', x: cx, y: cy, h: H1, width: alongX ? f.x1 - f.x0 : f.y1 - f.y0, depth: 0.45, height: 1.0, yaw: alongX ? 0 : Math.PI / 2, surfaceId: anc });
  }
  const YAW_DOWN = { n: 0, s: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };   // el frente (+Z local) es el arranque de abajo
  for (const s of L.stairs) {
    const ns = s.dir === 'n' || s.dir === 's';
    P({ id: `escalera.${s.id}`, zone: zc((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2), kind: 'stairs', x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, h: 0, width: ns ? s.x1 - s.x0 : s.y1 - s.y0, depth: ns ? s.y1 - s.y0 : s.x1 - s.x0, height: s.top, yaw: YAW_DOWN[s.dir] });
  }
  for (const q of L.ladders) {
    const yaw = { n: Math.PI, s: 0, e: -Math.PI / 2, w: Math.PI / 2 }[q.dir];   // mira al suelo desde el que se trepa
    const z = zc(q.x, q.y), id = `escala.${q.feat}`;
    const f = w.pk.feats[q.feat];
    P({ id, zone: z, kind: 'buttress', x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, h: 0, width: 1.4, depth: 0.6, height: H1, yaw });
    P({ id: id + '.hiedra', zone: z, kind: 'vine', x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, h: 0, width: 1.6, height: H1, length: H1, yaw, surfaceId: id });
  }
  for (const b of L.bridges) {
    const ex = b.x1 - b.x0, ey = b.y1 - b.y0, alongX = ex >= ey, pier = b.piers.some((pid) => !w.pk.feats[pid].jamba);
    P({ id: `puente.${b.id}`, zone: zc((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), kind: 'bridge', x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, h: H1, width: alongX ? ex : ey, depth: alongX ? ey : ex, height: H1 - b.under, yaw: alongX ? 0 : Math.PI / 2, arches: pier ? 2 : 1, rails: true });
    group(`puente.${b.id}`, b.x0, b.y0, b.x1, b.y1, H1 + 1);
  }

  // ---------------------------------------------------------------- agua
  for (const deep of [2, 1]) for (const r of rects((x, y) => inB(x, y) && WATER[bi(x, y)] === deep, 30, 30)) {
    P({ id: `agua.${deep}.${r.x0}.${r.y0}`, zone: zc((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), kind: 'water', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, h: deep === 2 ? -0.22 : -0.05, width: r.x1 - r.x0, depth: r.y1 - r.y0, height: deep === 2 ? 0.75 : 0.1, yaw: 0, surfaceId: deep === 2 ? 'agua' : 'vado' });
  }

  // ---------------------------------------------------------------- accesorios de las anclas
  const PROP = {
    winch: { kind: 'winch', width: 3.5, height: 2.1 }, statue: { kind: 'statue', width: 2.7, depth: 2.7, height: 6.9 }, brazier: { kind: 'brazier', width: 0.9, height: 1.4 },
    chain: { kind: 'chain', width: 0.6, height: 6.5 }, sealedgate: { kind: 'portcullis', width: 8, depth: 1.6, height: 6.8, state: 'closed' }, lantern: { kind: 'lantern', standing: true, height: 2.8 },
    listener: { kind: 'relief', width: 2.0, height: 3.4 }, fire: { kind: 'campfire', width: 1.5, secret: true }, bed: { kind: 'bed', width: 1.15, depth: 2.3, secret: true },
    maptable: { kind: 'table', width: 2.3, depth: 1.15, height: 0.82, secret: true }, cache: { kind: 'bag', width: 0.7, secret: true }, note: { kind: 'table', width: 1.4, depth: 0.8, height: 0.8 },
    supplies: { kind: 'bag', width: 0.7 }, rings: { kind: 'ring', width: 13.6 }, court: { kind: 'ring', width: 9.4 }, boss: { kind: 'ring', width: 27 }, mechanism: { kind: 'drum', width: 2.6, height: 3.2 },
    waterfall: { kind: 'waterfall', width: 2.4, height: H1, depth: 1.0, h: -0.22 },
  };
  for (const a of L.anchors) {
    const d = PROP[a.kind]; if (!d) continue;
    P({ id: `prop.${a.id}`, zone: ZONE_OF[a.zone] || zc(a.x, a.y), x: a.x, y: a.y, h: d.h ?? 0, yaw: a.yaw || 0, depth: d.depth ?? d.width ?? 1, ...d });
  }

  const layout = { seed: L.seed, version: L.version, zones: CONTRACT_ZONES.slice(), pieces, anchors: L.anchors.map((a) => ({ ...a, zone: ZONE_OF[a.zone] || zc(a.x, a.y) })) };
  return { layout, groups: [...groups.values()], zoneAt: zc };
}
