/* =============================================================
   EXP-01B §5/§6 · Verticalidad transitable de la Región 3.

   La R3 ya tenía muros de 14–29 u, abismos, puentes y estructuras de
   parkour genéricas. Aquí se añade lo que el encargo pedía y faltaba:
     · Distrito Sepultado: las casas de DOS PLANTAS (posadas, almacenes y
       una de cada cuatro casas) tienen por fin su escalera interior y su
       planta alta de madera (`b.storeys === 2` lo dejaba anotado en
       worldx3.js: «la escalera la pone la capa de parkour»).
     · Avenida de los Colosos, Murallas Huecas y Galerías: escalinatas
       monumentales (peldaños de 0,4 u que se suben andando) que llevan a
       un balcón o adarve pegado al muro, con mirador.

   Todo son rasgos de la capa de parkour (src/parkour.js): los peldaños son
   LOW (se suben andando: 0,4 ≤ MOVE.step) y la planta alta / el balcón son
   PLAT (las criaturas no suben; el Escupidor sí dispara). Se dibujan con
   parkour3d como cualquier otro sitio.

   Garantías:
     · Se coloca lo ÚLTIMO de World.build, con azar propio
       (`vertical:<semilla>`): nada de lo anterior se mueve (rejilla, vestido,
       refugios, población, espacios interiores, ids de sitios y cofres de
       la capa de parkour). Las partidas guardadas lo encuentran igual.
     · Nunca tapa una puerta, un portón, un refugio, un objeto del vestido,
       una ronda del Verdugo ni un espacio interior; ni deja una calle sin paso.
     · Plataforma máxima 3,6 u (límite de la capa: 4,6 u).
   ============================================================= */
import { PK, SIDE, MOVE } from './parkour.js';
import { makeRng, hashString } from './rng.js';

const R3ID = /^r03\./;
const DIL = 6;
export const VERT = {
  rise: 0.4,          // contrahuella: se sube andando (MOVE.step 0,42)
  tread: 0.7,         // huella
  storey: 3.2,        // altura de la planta alta de las casas
  balcony: 3.6,       // altura de balcones y adarves
};

export function placeVertical(w, { T }) {
  const L = w.pk;
  if (!L || !w.sectors?.length) return null;
  const R3 = w.sectors.filter((s) => R3ID.test(s.id) && (s.floor || 0) === 0);
  if (!R3.length) return null;
  const rng = makeRng(hashString(`vertical:${w.seed}`));
  const W = w.W, H = w.H;
  const out = { houses: [], stairs: [], balconies: [], stats: {} };

  // lo que no se puede pisar ni tapar
  const busy = [];
  for (const q of [...(w.pois || []), ...(w.ex?.pois || [])]) busy.push([q.floor || 0, q.x, q.y, q.big ? 2 : 1.2]);
  for (const h of w.ex?.hazards || []) busy.push([h.floor || 0, h.x, h.y, (h.r || 2) + 0.5]);
  for (const q of w.refugios?.list || []) busy.push([q.floor || 0, q.x, q.y, (q.r || 3) + 0.5]);
  for (const q of w.vestido?.habitantes || []) busy.push([q.floor || 0, q.x, q.y, 1.6]);
  // vestido (caídos, mochilas, mapas, decorado) y sus trampas: nada debajo de una escalera ni de una plancha
  for (const q of w.vestido?.pois || []) busy.push([q.floor || 0, q.x, q.y, q.big ? 2 : 1.2]);
  for (const h of w.vestido?.hazards || []) busy.push([h.floor || 0, h.x, h.y, (h.r || 2) + 0.5]);
  // criaturas: guaridas y alijos son objetos fijos (nada encima); las apariciones sólo
  // no pueden quedar bajo la plancha (los peldaños LOW no frenan a las criaturas, la PLAT sí)
  const spawnPts = [];
  if (w.pop) {
    for (const q of [...w.pop.lairs, ...w.pop.stashes]) busy.push([q.floor || 0, q.x, q.y, 0.9]);
    for (const s of w.pop.allSpawns()) spawnPts.push([s.floor || 0, s.x, s.y, 0.9]);
  }
  // las criaturas de la expansión (M3, w.xspawns) aparecen con radio 0,7: ni peldaños ni plancha encima
  for (const list of Object.values(w.xspawns || {})) for (const sp of list) busy.push([sp.floor || 0, sp.x, sp.y, 1.2]);
  const spawnUnder = (f, b) => spawnPts.some(([bf, x, y, r]) => bf === f && x > b.x0 - r && x < b.x1 + r && y > b.y0 - r && y < b.y1 + r);
  for (const c of L.caches) busy.push([c.f, c.x, c.y, 1.5]);
  for (const q of L.refuges) busy.push([q.f, q.x, q.y, q.r + 0.5]);
  for (const g of w.gates || []) if (g && g.lx != null) busy.push([g.floor || 0, g.lx * DIL + 3, g.ly * DIL + 3, 4]);
  const busyIn = (f, b, m) => busy.some(([bf, x, y, r]) => bf === f && x > b.x0 - m - r && x < b.x1 + m + r && y > b.y0 - m - r && y < b.y1 + m + r);

  const cellOk = (f, x, y, sid) => {
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
    const i = y * W + x;
    if (w.grid[f][i] !== T.FLOOR) return false;
    if (sid != null && w.region[f][i] !== sid) return false;
    if (w.ex?.mask?.[f]?.[i]) return false;
    if (w.bio?.terrain?.[f] && w.bio.terrain[f][i] === 1) return false;
    if (w.hollows?.at?.(f, x + 0.5, y + 0.5)) return false;
    return true;
  };
  /** Caja libre: celdas de suelo del sector, sin otros rasgos, obstáculos de bioma ni objetos. */
  const boxOk = (f, b, sid, margin = 0.6) => {
    for (let y = Math.floor(b.y0); y < Math.ceil(b.y1); y++) for (let x = Math.floor(b.x0); x < Math.ceil(b.x1); x++) if (!cellOk(f, x, y, sid)) return false;
    if (L.near(f, b.x0 - margin, b.y0 - margin, b.x1 + margin, b.y1 + margin).length) return false;
    if (busyIn(f, b, margin)) return false;
    return true;
  };
  /** Matorrales, rocas y troncos del bioma bajo la estructura: se apartan (como hace el vestido). */
  /** Cantos cortos de una plataforma pegada al muro `side`: ¿quedan al aire (sin muro
      contiguo)? [extremo bajo, extremo alto]; ahí se dibuja barandilla o pretil. */
  const openEnds = (f, b, side) => {
    const horiz = side === 'n' || side === 's';
    const probe = (lo) => {
      let wall = 0, tot = 0;
      if (horiz) { const xx = lo ? Math.floor(b.x0 - 0.2) : Math.floor(b.x1 + 0.2); for (let yy = Math.floor(b.y0); yy < Math.ceil(b.y1); yy++) { tot++; wall += isWall(f, xx, yy) ? 1 : 0; } }
      else { const yy = lo ? Math.floor(b.y0 - 0.2) : Math.floor(b.y1 + 0.2); for (let xx = Math.floor(b.x0); xx < Math.ceil(b.x1); xx++) { tot++; wall += isWall(f, xx, yy) ? 1 : 0; } }
      return wall < tot;
    };
    return [probe(true), probe(false)];
  };
  const clearBio = (f, b) => { if (!w.bio?.reserve) return; for (let y = b.y0; y <= b.y1 + 0.01; y += 1.5) for (let x = b.x0; x <= b.x1 + 0.01; x += 1.5) w.bio.reserve(f, x, y, 2); };
  const isWall = (f, x, y) => x < 0 || y < 0 || x >= W || y >= H || w.grid[f][y * W + x] === T.WALL;
  const onPatrol = (s, b, d) => (s.patrol || []).some(([px, py]) => px > b.x0 - d && px < b.x1 + d && py > b.y0 - d && py < b.y1 + d);

  /* Escalera recta de n peldaños: de `from` (pie) hacia `to` (arriba) a lo
     largo del eje; cada peldaño es una caja LOW de altura rise·k. */
  const stairBoxes = (axis, dir, a0, c0, c1, n, top) => {
    // a0: coordenada del borde superior (donde empieza la plataforma); los
    // peldaños bajan alejándose en `dir` (+1/−1) a lo largo de `axis`
    const out2 = [];
    /* M14 §4: peldaños de verdad. Cada caja (0,4 × 0,7) sigue siendo UN rasgo de la capa (mismos ids, mismo
       recorrido), pero su superficie se reparte en medios peldaños: 2n+1 huellas iguales y 2n+2 contrahuellas de
       0,2 entre la planta y el suelo (`sub`). groundAt, el dibujo y los pies usan esa superficie. */
    const nsub = 2 * n + 1, lsub = (n * VERT.tread) / nsub, rsub = top / (nsub + 1);
    for (let k = 0; k < n; k++) {
      const h = +(top - VERT.rise * (k + 1)).toFixed(2);
      const p0 = a0 + dir * k * VERT.tread, p1 = a0 + dir * (k + 1) * VERT.tread;
      const lo = Math.min(p0, p1), hi = Math.max(p0, p1);
      const sub = { ax: axis, a0, dir, top, l: lsub, r: rsub, n: nsub, s0: k * VERT.tread, s1: (k + 1) * VERT.tread, c0, c1 };
      out2.push(axis === 'x' ? { x0: lo, x1: hi, y0: c0, y1: c1, h, sub } : { y0: lo, y1: hi, x0: c0, x1: c1, h, sub });
    }
    // recorrido de comprobación: del pie de la escalera (0,8 u fuera) a 1 u dentro de la plataforma
    const cm = (c0 + c1) / 2, foot = a0 + dir * (n * VERT.tread + 0.8), head = a0 - dir * 1.0;
    out2.path = axis === 'x' ? [[foot, cm], [head, cm]] : [[cm, foot], [cm, head]];
    return out2;
  };
  const bbox = (list) => ({ x0: Math.min(...list.map((b) => b.x0)), y0: Math.min(...list.map((b) => b.y0)), x1: Math.max(...list.map((b) => b.x1)), y1: Math.max(...list.map((b) => b.y1)) });

  /* ---------------------------------------------------------- 1. Distrito: casas de dos plantas */
  for (const s of R3.filter((o) => o.arch === 'distrito')) {
    const f = s.floor || 0, sid = s.n;
    const blds = (s.r3?.buildings || []).filter((b) => b.storeys === 2 && b.door);
    for (const b of blds) {
      const ix0 = (b.x + 1) * DIL, ix1 = (b.x + b.w - 1) * DIL, iy0 = (b.y + 1) * DIL, iy1 = (b.y + b.h - 1) * DIL;
      const iw = ix1 - ix0, ih = iy1 - iy0;
      if (Math.min(iw, ih) < 6 || Math.max(iw, ih) < 10) { out.houses.push({ id: `${s.id}.casa${out.houses.length + 1}`, role: b.role, ok: false, why: 'pequeña' }); continue; }
      const door = [b.door[0] * DIL + 3, b.door[1] * DIL + 3];
      const top = VERT.storey, n = Math.round(top / VERT.rise) - 1;    // 7 peldaños (0,4 … 2,8) y la planta a 3,2
      const deep = Math.min(4.2, Math.max(3, Math.min(iw, ih) * 0.3));
      // 4 paredes para la planta alta × 2 lados para la escalera; se prefiere lejos de la puerta
      const cands = [];
      const PART = 10;   // en un muro largo la planta puede ocupar sólo un tramo (10 u) junto a una esquina
      for (const side of ['n', 's', 'w', 'e']) {
        const horiz = side === 'n' || side === 's';
        const m = 0.15;   // separación del muro
        const wallLen = horiz ? iw : ih;
        const spans = wallLen > PART + 4 ? ['full', 'lo', 'hi'] : ['full'];
        for (const span of spans) for (const end of [0, 1]) {
        let floorB;
        if (side === 'n') floorB = { x0: ix0 + m, x1: ix1 - m, y0: iy0 + m, y1: iy0 + m + deep };
        if (side === 's') floorB = { x0: ix0 + m, x1: ix1 - m, y0: iy1 - m - deep, y1: iy1 - m };
        if (side === 'w') floorB = { y0: iy0 + m, y1: iy1 - m, x0: ix0 + m, x1: ix0 + m + deep };
        if (side === 'e') floorB = { y0: iy0 + m, y1: iy1 - m, x0: ix1 - m - deep, x1: ix1 - m };
        const k0 = horiz ? 'x0' : 'y0', k1 = horiz ? 'x1' : 'y1';
        if (span === 'lo') floorB[k1] = floorB[k0] + PART;
        if (span === 'hi') floorB[k0] = floorB[k1] - PART;
        // escalera pegada a un extremo de la planta, bajando desde su borde hacia dentro
        const sw = 1.5;
        let steps;
        if (horiz) {
          const a0 = side === 'n' ? floorB.y1 : floorB.y0, dir = side === 'n' ? 1 : -1;
          const c0 = end ? floorB.x1 - sw : floorB.x0, c1 = c0 + sw;
          steps = stairBoxes('y', dir, a0, c0, c1, n, top);
        } else {
          const a0 = side === 'w' ? floorB.x1 : floorB.x0, dir = side === 'w' ? 1 : -1;
          const c0 = end ? floorB.y1 - sw : floorB.y0, c1 = c0 + sw;
          steps = stairBoxes('x', dir, a0, c0, c1, n, top);
        }
        // la planta alta se apoya en un muro de verdad en todo su largo (si
        // detrás hay paso, taparía una calle)
        let backed = true;
        if (horiz) { const yy = side === 'n' ? Math.floor(floorB.y0) - 1 : Math.ceil(floorB.y1); for (let xx = Math.floor(floorB.x0); xx < Math.ceil(floorB.x1) && backed; xx++) backed = isWall(f, xx, yy); }
        else { const xx = side === 'w' ? Math.floor(floorB.x0) - 1 : Math.ceil(floorB.x1); for (let yy = Math.floor(floorB.y0); yy < Math.ceil(floorB.y1) && backed; yy++) backed = isWall(f, xx, yy); }
        if (!backed) continue;
        const all = bbox([floorB, ...steps]);
        // la escalera cabe en la casa y deja libre el centro y la puerta
        if (all.x0 < ix0 || all.x1 > ix1 || all.y0 < iy0 || all.y1 > iy1) continue;
        const doorD = Math.hypot(door[0] - Math.max(all.x0, Math.min(all.x1, door[0])), door[1] - Math.max(all.y0, Math.min(all.y1, door[1])));
        if (doorD < 3.2) continue;
        cands.push({ side, end, span, floorB, steps, all, doorD });
        }
      }
      // primero la planta entera (apoyada en los dos muros laterales); si no cabe, un tramo
      cands.sort((a, c) => (a.span === 'full' ? 0 : 1) - (c.span === 'full' ? 0 : 1) || c.doorD - a.doorD);
      let done = null;
      for (const c of cands) {
        if (!boxOk(f, c.all, sid, 0.4) || spawnUnder(f, c.floorB)) continue;
        // el resto de la casa sigue transitable: la planta deja ≥ 4 u libres
        const freeW = c.side === 'n' || c.side === 's' ? ih - deep : iw - deep;
        if (freeW < 4) continue;
        done = c; break;
      }
      const id = `${s.id}.casa${out.houses.length + 1}`;
      if (!done) { out.houses.push({ id, role: b.role, ok: false, why: 'ocupada' }); continue; }
      const site = L._site('planta_alta', f, (done.floorB.x0 + done.floorB.x1) / 2, (done.floorB.y0 + done.floorB.y1) / 2, sid, s.def?.biome);
      const fid = [];
      for (const st of done.steps) fid.push(L._add({ k: PK.LOW, f, ...st, climb: 0, style: 'steps', b: s.def?.biome, site: site.id, vert: 'escalera' }).id);
      const face = { n: SIDE.S, s: SIDE.N, w: SIDE.E, e: SIDE.W }[done.side];
      const sg = done.steps[0], gapH = done.side === 'n' || done.side === 's';
      const gap = gapH ? [sg.x0 - 0.1, sg.x1 + 0.1] : [sg.y0 - 0.1, sg.y1 + 0.1];
      fid.push(L._add({ k: PK.PLAT, f, ...done.floorB, h: top, climb: 0, style: 'loft', b: s.def?.biome, site: site.id, vert: 'planta', face, gap, ends: openEnds(f, done.floorB, done.side) }).id);
      // lo que se guardaba arriba (una vez por partida, como los demás cofres en alto)
      const cx = (done.floorB.x0 + done.floorB.x1) / 2 + (done.side === 'n' || done.side === 's' ? (done.end ? -1 : 1) * Math.min(3, (done.floorB.x1 - done.floorB.x0) / 4) : 0);
      const cy = (done.floorB.y0 + done.floorB.y1) / 2 + (done.side === 'w' || done.side === 'e' ? (done.end ? -1 : 1) * Math.min(3, (done.floorB.y1 - done.floorB.y0) / 4) : 0);
      L.caches.push({ id: `pk_v_${site.id}`, f, x: cx, y: cy, z: top, tier: 1 + Math.min(3, (s.def?.danger || 1) >> 1), kind: rng.chance(0.5) ? 'cofre' : 'restos', site: site.id });
      out.houses.push({ id, role: b.role, ok: true, site: site.id, f, floor: done.floorB, top, steps: done.steps.length, feats: fid, door });
      out.stairs.push({ id: `${id}.escalera`, sid: s.id, f, kind: 'casa', from: 0, to: top, steps: done.steps.length, box: done.all, path: done.steps.path });
      clearBio(f, done.all);
    }
  }

  /* ---------------------------------------------------------- 2. escalinatas y balcones */
  const BAL = {
    colosos: { want: 2, style: 'rampart', len: [12, 18], width: 4, name: 'Balcón de los Colosos', look: 70 },
    murallas: { want: 2, style: 'rampart', len: [10, 14], width: 2.6, name: 'Adarve', look: 55 },
    galerias: { want: 1, style: 'stone', len: [9, 12], width: 2.4, name: 'Balconada', look: 45 },
  };
  const rej = { muro: 0, largo: 0, caja: 0, ronda: 0, paso: 0 };
  for (const s of R3) {
    const cfg = BAL[s.arch]; if (!cfg) continue;
    const f = s.floor || 0, sid = s.n, R = s.rect;
    const top = VERT.balcony, n = Math.round(top / VERT.rise) - 1;   // 8 peldaños hasta 3,2 y el balcón a 3,6
    const depth = 3;
    let placed = 0;
    // candidatos: casillas de suelo con muro justo detrás (en las 4 orientaciones), barajadas
    const cand = [];
    for (let y = R.y0 + 2; y < R.y0 + R.h - 2; y++) for (let x = R.x0 + 2; x < R.x0 + R.w - 2; x++) {
      if (isWall(f, x, y)) continue;
      const sides = [];
      if (isWall(f, x, y - 1) && x % 3 === 0) sides.push('n');
      if (isWall(f, x, y + 1) && x % 3 === 0) sides.push('s');
      if (isWall(f, x - 1, y) && y % 3 === 0) sides.push('w');
      if (isWall(f, x + 1, y) && y % 3 === 0) sides.push('e');
      if (!sides.length || !cellOk(f, x, y, sid)) continue;
      for (const sd of sides) cand.push([x, y, sd]);
    }
    rng.shuffle(cand);
    for (let ci = 0; ci < cand.length && placed < cfg.want; ci++) {
      const [x, y, side] = cand[ci];
      const len = cfg.len[0] + rng.int(cfg.len[1] - cfg.len[0] + 1);
      const horiz = side === 'n' || side === 's';
      const back = side === 'n' || side === 'w' ? -1 : 1;
      const wx = x, wy = y;
      const a0 = horiz ? wx - (len >> 1) : wy - (len >> 1);
      let ok = true;
      for (let k = 0; k < len && ok; k++) ok = horiz ? isWall(f, a0 + k, wy + back) && !isWall(f, a0 + k, wy) : isWall(f, wx + back, a0 + k) && !isWall(f, wx, a0 + k);
      if (!ok) { rej.largo++; continue; }
      // balcón pegado al muro
      let bal;
      if (side === 'n') bal = { x0: a0, x1: a0 + len, y0: wy + 0.1, y1: wy + 0.1 + depth };
      if (side === 's') bal = { x0: a0, x1: a0 + len, y0: wy + 0.9 - depth, y1: wy + 0.9 };
      if (side === 'w') bal = { y0: a0, y1: a0 + len, x0: wx + 0.1, x1: wx + 0.1 + depth };
      if (side === 'e') bal = { y0: a0, y1: a0 + len, x0: wx + 0.9 - depth, x1: wx + 0.9 };
      // escalinata perpendicular al muro, delante de un extremo o del centro
      const at = rng.int(3);            // 0 = un extremo, 1 = centro, 2 = otro extremo
      const sw = cfg.width;
      const cA = horiz ? bal.x0 : bal.y0, cB = horiz ? bal.x1 : bal.y1;
      const c0 = at === 0 ? cA + 0.4 : at === 2 ? cB - 0.4 - sw : (cA + cB - sw) / 2, c1 = c0 + sw;
      const out0 = side === 'n' ? bal.y1 : side === 's' ? bal.y0 : side === 'w' ? bal.x1 : bal.x0;
      const dir = side === 'n' || side === 'w' ? 1 : -1;
      const steps = stairBoxes(horiz ? 'y' : 'x', dir, out0, c0, c1, n, top);
      const all = bbox([bal, ...steps]);
      if (!boxOk(f, all, sid, 0.6) || spawnUnder(f, bal)) { rej.caja++; continue; }
      if (onPatrol(s, all, 4)) { rej.ronda++; continue; }
      // no cierra el paso: delante de todo queda una franja de 5 u de suelo libre
      let clear = true;
      for (let k = Math.floor(horiz ? bal.x0 : bal.y0) - 1; k <= Math.ceil(horiz ? bal.x1 : bal.y1) && clear; k++) {
        for (let d = 1; d <= 5 && clear; d++) {
          const q = (side === 'n' || side === 'w' ? out0 + n * VERT.tread : out0 - n * VERT.tread) + (side === 'n' || side === 'w' ? d : -d);
          const cx = horiz ? k : Math.floor(q), cy = horiz ? Math.floor(q) : k;
          if (!cellOk(f, cx, cy, null)) clear = false;
        }
      }
      if (!clear) { rej.paso++; continue; }
      // lejos de otros balcones del sector
      if (out.balconies.some((o) => o.sid === s.id && Math.hypot(o.x - (bal.x0 + bal.x1) / 2, o.y - (bal.y0 + bal.y1) / 2) < 40)) continue;
      const site = L._site('balcon', f, (bal.x0 + bal.x1) / 2, (bal.y0 + bal.y1) / 2, sid, s.def?.biome);
      const fid = [];
      for (const st of steps) fid.push(L._add({ k: PK.LOW, f, ...st, climb: 0, style: 'steps', b: s.def?.biome, site: site.id, vert: 'escalinata' }).id);
      const face = { n: SIDE.S, s: SIDE.N, w: SIDE.E, e: SIDE.W }[side];
      const sg = steps[0], gap = horiz ? [sg.x0 - 0.1, sg.x1 + 0.1] : [sg.y0 - 0.1, sg.y1 + 0.1];
      fid.push(L._add({ k: PK.PLAT, f, ...bal, h: top, climb: 0, style: 'balcon', b: s.def?.biome, site: site.id, vert: 'balcon', face, gap, look: cfg.style, ends: openEnds(f, bal, side) }).id);
      const lk = { id: `lk_v_${site.id}`, f, x: (bal.x0 + bal.x1) / 2, y: (bal.y0 + bal.y1) / 2, z: top, r: cfg.look, site: site.id };
      L.lookouts.push(lk);
      const id = `${s.id}.balcon${placed + 1}`;
      out.balconies.push({ id, sid: s.id, name: cfg.name, f, x: lk.x, y: lk.y, top, box: bal, side, steps: steps.length, feats: fid, site: site.id });
      out.stairs.push({ id: `${id}.escalinata`, sid: s.id, f, kind: 'escalinata', from: 0, to: top, steps: steps.length, width: sw, box: all, path: steps.path });
      clearBio(f, all);
      placed++;
    }
  }

  out.stats = {
    houses2: out.houses.length, housesOk: out.houses.filter((h) => h.ok).length,
    balconies: out.balconies.length, stairs: out.stairs.length,
    steps: out.stairs.reduce((a, s) => a + s.steps, 0),
    balconyRejects: rej,
  };
  return out;
}

/** Comprobación (pruebas): se sube andando del pie a lo alto sin ningún
    escalón mayor que MOVE.step, y se llega a la altura de la plataforma. */
export function walkStair(L, f, stair) {
  const [[x0, y0], [x1, y1]] = stair.path;
  let z = 0, maxUp = 0;
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    const g = L.groundAt(f, x, y, z + 0.02);
    if (g > z) maxUp = Math.max(maxUp, g - z);
    z = g;
  }
  return { ok: maxUp <= MOVE.step + 1e-6 && Math.abs(z - stair.to) < 0.01, maxUp, top: z };
}
