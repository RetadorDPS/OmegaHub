/* =============================================================
   EXP-01B §5 — Vestido de la Región 3: los que llegaron antes.

   Capa del mundo (placeVestido, sin three.js, azar propio y al final
   de World.build, después de los refugios: no mueve nada de lo
   anterior; la R1 y la R2 no se tocan):
     · Galerías de los Exploradores (A): cada cámara se viste según
       su papel (campamento, refugio, emboscada, almacén, huida, mapas,
       cámaras sueltas) con caídos en poses y contextos distintos,
       mochilas que se registran, mapas incompletos, mensajes, puertas
       tapiadas, cuerdas, marcas y escondites con su último ocupante;
     · Paso del Verdugo (C): duelos partidos en dos alrededor del
       anillo de columnas (fuera de la ronda), restos de combate,
       marcas de arrastre sobre la ronda, huidos en los callejones y
       flechas de tiza hacia las bocas (rutas de retirada);
     · El Paso de los Que Huyeron (A–B, secreto): trampas de verdad
       (losas, saeteras, techo inestable) en el túnel, y quien no
       pasó avisa de ellas;
     · Distrito Sepultado (E): edificios preparados para futuros
       habitantes (herrero, curandero, comerciantes, explorador):
       anclas en w.vestido.habitantes y su puesto vacío.

   Todo va a w.ex.pois (y las trampas a w.ex.hazards): lo dibuja
   src/vestido3d.js por bloques y lo usa src/discovery.js. Tipos:
     caido (se examina), mochila (se registra una vez), mapa (se copia
     una vez en el tuyo), mensaje y tapiada (se leen), decor (sólo se ve).
   ============================================================= */

import { makeRng, hashString } from './rng.js';
import { ESCENAS, MENSAJES, TAPIADA_TEXT, MOCHILA, MAPA, RESTOS_TEXT } from './data/vestido.js';
import { HAZARDS } from './data/exploration.js';
import { LINKS } from './data/regions.js';

const R3ID = /^r03\./;
const DIL = 6;
const TRAP_LINKS = new Set(LINKS.filter((l) => l.traps).map((l) => l.id));
const CARD = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Quién se instala en cada tipo de edificio del Distrito (el primero que haya). */
const HAB = [
  ['herrero', ['herreria', 'taller']],
  ['curandero', ['enfermeria', 'casa']],
  ['comerciante', ['posada', 'almacen']],
  ['comerciante', ['almacen', 'taller', 'casa']],
  ['explorador', ['casa']],
];

export function placeVestido(w, { T }) {
  if (!w.sectors?.length || !w.ex) return null;
  const R3 = w.sectors.filter((s) => R3ID.test(s.id));
  if (!R3.length) return null;
  const rng = makeRng(hashString(`vestido:${w.seed}`));
  const W = w.W;
  const out = { pois: [], hazards: [], habitantes: [], stats: {} };

  const busy = [];
  for (const q of [...(w.pois || []), ...(w.ex.pois || [])]) busy.push([q.floor || 0, q.x, q.y, 1]);
  for (const h of w.ex.hazards || []) busy.push([h.floor || 0, h.x, h.y, (h.r || 2) + 0.5]);
  const freeOf = (f, x, y, r) => busy.every(([bf, bx, by, br]) => bf !== f || Math.hypot(bx - x, by - y) > r + br - 1);
  const sectorOf = (f, x, y) => w.sectorByN?.get(w.region[f][Math.floor(y) * W + Math.floor(x)]) || null;
  const isF = (f, x, y) => w.typeAt(f, Math.floor(x), Math.floor(y)) === T.FLOOR;
  const terrainOk = (f, x, y) => !w.bio?.terrain?.[f] || w.bio.terrain[f][Math.floor(y) * W + Math.floor(x)] !== 1;
  const patrolOf = (s) => (s.patrol || []);
  const offPatrol = (s, x, y, d) => patrolOf(s).every(([px, py]) => Math.hypot(px - x, py - y) > d);
  const spotOk = (s, x, y, clr = 0.8) => {
    const f = s.floor || 0;
    return isF(f, x, y) && sectorOf(f, x, y) === s && terrainOk(f, x, y) && !w.hollows?.at?.(f, x, y)
      && !w.circleBlocked(f, x, y, clr) && !w.pk?.solidAt?.(f, x, y, clr);
  };
  // muro pegado en una dirección cardinal (a menos de 2 u): [dx, dy] hacia el muro y la distancia
  const wallNear = (f, x, y, maxD = 2.2) => {
    let best = null;
    for (const [dx, dy] of CARD) {
      for (let k = 0.6; k <= maxD; k += 0.4) {
        if (w.typeAt(f, Math.floor(x + dx * k), Math.floor(y + dy * k)) === T.WALL) { if (!best || k < best.d) best = { face: [dx, dy], d: k }; break; }
      }
    }
    return best;
  };
  // ajusta un punto para que quede a `gap` u del muro (sobre su cara)
  const toWall = (f, x, y, face, gap) => {
    const [dx, dy] = face;
    let X = x, Y = y;
    for (let k = 0; k < 30; k++) { const nx = X + dx * 0.1, ny = Y + dy * 0.1; if (w.typeAt(f, Math.floor(nx + dx * gap), Math.floor(ny + dy * gap)) === T.WALL) break; X = nx; Y = ny; }
    return [X, Y];
  };
  const faceRot = (v) => Math.atan2(v[0], v[1]);
  // el rumbo más despejado desde un punto (hacia dónde se abre la galería)
  const openDir = (f, x, y, R = 12) => {
    let best = [1, 0], bk = -1;
    for (let a = 0; a < 16; a++) {
      const dx = Math.cos(a / 16 * Math.PI * 2), dy = Math.sin(a / 16 * Math.PI * 2);
      let k = 0.5; for (; k <= R; k += 0.5) if (w.isBlocked(f, Math.floor(x + dx * k), Math.floor(y + dy * k))) break;
      if (k > bk) { bk = k; best = [dx, dy]; }
    }
    return best;
  };

  /** Busca sitio alrededor de (cx, cy). o: { r0, r1, clr, gap, wall (pegado a un muro), patrol (distancia mínima a la ronda) } */
  const find = (s, cx, cy, o = {}) => {
    const f = s.floor || 0, r0 = o.r0 ?? 0, r1 = o.r1 ?? 6, clr = o.clr ?? 0.7, gap = o.gap ?? 1.6;
    for (let k = 0; k < (o.tries || 90); k++) {
      const a = rng.next() * Math.PI * 2, rr = r0 + Math.sqrt(rng.next()) * (r1 - r0);
      let x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (!spotOk(s, x, y, clr) || !freeOf(f, x, y, gap)) continue;
      if (o.patrol && !offPatrol(s, x, y, o.patrol)) continue;
      let face = null;
      if (o.wall) {
        const wn = wallNear(f, x, y); if (!wn) continue;
        face = wn.face;
        [x, y] = toWall(f, x, y, face, o.wall);
        if (!isF(f, x, y) || sectorOf(f, x, y) !== s || w.pk?.solidAt?.(f, x, y, 0.3)) continue;
      }
      return { x, y, face };
    }
    return null;
  };

  // con margen: si no hay sitio, se busca más lejos y, si la pieza no tiene que ir en el muro, también lejos de él
  const findAny = (s, cx, cy, o = {}) => find(s, cx, cy, o) || find(s, cx, cy, { ...o, r1: (o.r1 ?? 6) * 1.8 })
    || (o.wall && !o.mustWall ? find(s, cx, cy, { ...o, wall: null, r1: (o.r1 ?? 6) * 1.8 }) : null);

  const seq = {};
  const put = (s, kind, at, extra = {}) => {
    const f = s.floor || 0;
    seq[s.id] = (seq[s.id] || 0) + 1;
    const q = { id: `${s.id}.vs${seq[s.id]}`, kind, sid: s.id, biome: s.def?.biome, floor: f, x: at.x, y: at.y, danger: 0, ...extra };
    w.ex.pois.push(q); out.pois.push(q); busy.push([f, q.x, q.y, extra.big ? 2 : 1]);
    return q;
  };
  const decor = (s, dk, at, extra = {}) => put(s, 'decor', at, { dk, rot: extra.rot ?? rng.next() * Math.PI * 2, ...extra });
  // sobre un muro: la pieza queda a 0,15 u de la piedra, mirando hacia fuera
  const onWall = (s, kind, at, extra = {}) => put(s, kind, at, { face: at.face, rot: faceRot([-at.face[0], -at.face[1]]), ...extra });

  // textos: cada escena rota por sus variantes desde un punto al azar (no se repite seguido)
  const tIdx = {};
  const textOf = (bank, key) => { if (tIdx[key] == null) tIdx[key] = rng.int(bank.length); return bank[tIdx[key]++ % bank.length]; };
  const msgs = rng.shuffle(MENSAJES.slice());
  let mi = 0;
  const nextMsg = () => msgs[mi++ % msgs.length];

  /** Un caído: escena, pose y lo que tenía. Con back = de espaldas a un muro (o mirando hacia dir). */
  const caido = (s, esc, at, o = {}) => {
    const E = ESCENAS[esc];
    const rot = o.rot ?? (at.face ? faceRot([-at.face[0], -at.face[1]]) : rng.next() * Math.PI * 2);
    const q = put(s, 'caido', at, { esc, pose: E.pose, ajuar: E.ajuar.slice(), text: textOf(E.text, esc), rot, v: rng.int(1000), ...(o.extra || {}) });
    // la mochila, aparte (se registra): detrás en la huida, al lado en las demás
    if (o.mochila ?? rng.chance(E.mochila)) {
      const back = esc === 'huida' ? [-Math.sin(rot), -Math.cos(rot)] : null;
      const m = back ? (() => { const x = at.x + back[0] * 1.8, y = at.y + back[1] * 1.8; return spotOk(s, x, y, 0.4) && freeOf(s.floor || 0, x, y, 1.0) ? { x, y } : null; })() : null;
      const mp = m || find(s, at.x, at.y, { r0: 1.2, r1: 2.6, clr: 0.4, gap: 1.0, tries: 40 });
      if (mp) put(s, 'mochila', mp, { rot: rng.next() * Math.PI * 2, text: textOf(MOCHILA.text, 'mochila'), spilled: esc === 'sorpresa' || esc === 'huida' });
    }
    return q;
  };
  const mensaje = (s, cx, cy, r1 = 8, text) => { const at = find(s, cx, cy, { r1, wall: 0.15, gap: 1.4, clr: 0.4 }) || find(s, cx, cy, { r1: r1 * 2, wall: 0.15, gap: 1.4, clr: 0.4 }); return at ? onWall(s, 'mensaje', at, { text: text || nextMsg() }) : null; };

  /* ---------------------------------------------------------- A · Galerías */
  const galerias = R3.filter((s) => s.arch === 'galerias');
  const mapaTargets = [];
  for (const s of galerias) {
    const f = s.floor || 0, camps = s.r3?.camps || [], hides = s.r3?.hides || [];
    const P = (c) => [c.x * DIL + 3, c.y * DIL + 3];
    const R = (c) => Math.max(2.5, Math.min(c.rx, c.ry) * DIL * 0.7);
    let trapped = false, extraMap = false;
    const camaraPool = rng.shuffle(['atrapado', 'marcas', 'cuerda', 'mensaje', 'mochila', 'sacos', 'marcas']);
    let cp = 0;
    for (const c of camps) {
      const [cx, cy] = P(c), r = R(c);
      switch (c.role) {
        case 'campamento': {
          const fire = find(s, cx, cy, { r1: r * 0.4, clr: 1.4, gap: 2.2 }) || findAny(s, cx, cy, { r1: r, clr: 1.0, gap: 2 });
          if (!fire) break;
          decor(s, 'hoguera', fire, { big: true });
          const tent = findAny(s, cx, cy, { r1: r * 1.2, wall: 0.9, clr: 0.9, gap: 2.4 });
          if (tent) decor(s, 'lona', tent, { rot: tent.face ? faceRot([-tent.face[0], -tent.face[1]]) : rng.next() * 6.28, big: true });
          for (const dk of ['sacos', 'cajas', 'herramientas', 'cuerda']) { const at = findAny(s, cx, cy, { r0: 1.5, r1: r, wall: 0.5, gap: 1.4, clr: 0.5 }); if (at) decor(s, dk, at, { rot: at.face ? faceRot([-at.face[0], -at.face[1]]) : rng.next() * 6.28 }); }
          const body = findAny(s, fire.x, fire.y, { r0: 1.3, r1: 2.4, clr: 0.6, gap: 1.0 });
          if (body) caido(s, 'sorpresa', body, { rot: faceRot([fire.x - body.x, fire.y - body.y]) + Math.PI });
          if (rng.chance(0.6)) mensaje(s, cx, cy, r);
          break;
        }
        case 'refugio': {
          const at = findAny(s, cx, cy, { r1: r, wall: 0.45, clr: 0.6, gap: 1.6 });
          if (at) caido(s, 'refugio', at);
          mensaje(s, cx, cy, r);
          if (rng.chance(0.5)) { const m = find(s, cx, cy, { r1: r, wall: 0.15, gap: 1.2, clr: 0.4 }); if (m) onWall(s, 'decor', m, { dk: 'marcas', mk: 'rayas' }); }
          if (!extraMap && rng.chance(0.5)) { const mp = find(s, cx, cy, { r1: r, clr: 0.4, gap: 1.2 }); if (mp) { mapaTargets.push(put(s, 'mapa', mp, { rot: rng.next() * 6.28, loose: true })); extraMap = true; } }
          break;
        }
        case 'emboscada': {
          const a = findAny(s, cx, cy, { r1: r, clr: 0.6, gap: 1.6 });
          if (a) caido(s, 'sorpresa', a);
          const b = findAny(s, cx, cy, { r1: r * 1.3, clr: 0.6, gap: 1.6 });
          if (b) caido(s, 'huida', b, { rot: faceRot(openDir(f, b.x, b.y)) });
          const rc = findAny(s, cx, cy, { r1: r, clr: 0.6, gap: 1.4 });
          if (rc) decor(s, 'restos_combate', rc, { text: textOf(RESTOS_TEXT, 'restos') });
          const m = find(s, cx, cy, { r1: r, wall: 0.15, gap: 1.2, clr: 0.4 }); if (m) onWall(s, 'decor', m, { dk: 'marcas', mk: 'garras' });
          break;
        }
        case 'almacen': {
          for (const dk of ['cajas', 'barriles', 'sacos', 'cajas', 'cuerda']) { const at = findAny(s, cx, cy, { r1: r, wall: 0.55, gap: 1.3, clr: 0.5 }); if (at) decor(s, dk, at, { rot: at.face ? faceRot([-at.face[0], -at.face[1]]) : rng.next() * 6.28 }); }
          const g = findAny(s, cx, cy, { r1: r, wall: 0.5, clr: 0.6, gap: 1.6 });
          if (g) caido(s, 'guardia', g);
          const tp = find(s, cx, cy, { r1: r * 1.4, wall: 0.15, gap: 2.4, clr: 0.4 }) || find(s, cx, cy, { r1: r * 2.5, wall: 0.15, gap: 2.4, clr: 0.4 });
          if (tp) onWall(s, 'tapiada', tp, { text: textOf(TAPIADA_TEXT, 'tapiada') });
          break;
        }
        case 'huida': {
          const at = findAny(s, cx, cy, { r1: r * 1.3, clr: 0.6, gap: 1.6 });
          if (at) caido(s, 'huida', at, { rot: faceRot(openDir(f, at.x, at.y)), mochila: true });
          break;
        }
        case 'mapas': {
          const at = find(s, cx, cy, { r1: r, wall: 1.3, clr: 1.0, gap: 2.2 }) || findAny(s, cx, cy, { r1: r, wall: 1.3, clr: 0.8, gap: 2.0 });
          if (at) {
            const cq = caido(s, 'cartografo', at, { mochila: false });
            // el mapa, sobre la mesa (la mesa va con el cartógrafo, delante de él)
            const fw = [Math.sin(cq.rot), Math.cos(cq.rot)];
            mapaTargets.push(put(s, 'mapa', { x: at.x + fw[0] * 1.0, y: at.y + fw[1] * 1.0 }, { rot: cq.rot, onTable: true, by: cq.id }));   // el punto, al borde de la mesa (el papel se dibuja encima, 0,45 m más atrás)
          }
          break;
        }
        default: {   // cámaras sueltas
          const what = camaraPool[cp++ % camaraPool.length];
          if (what === 'atrapado' && !trapped) {
            const at = findAny(s, cx, cy, { r1: r, wall: 0.9, clr: 0.7, gap: 1.8 });
            if (at) { caido(s, 'atrapado', at); trapped = true; }
          } else if (what === 'marcas') { const m = find(s, cx, cy, { r1: r, wall: 0.15, gap: 1.2, clr: 0.4 }); if (m) onWall(s, 'decor', m, { dk: 'marcas', mk: rng.pick(['rayas', 'flecha', 'cruz', 'nombres']) }); }
          else if (what === 'cuerda') { const m = find(s, cx, cy, { r1: r, wall: 0.2, gap: 1.4, clr: 0.4 }); if (m) onWall(s, 'decor', m, { dk: 'cuerda_muro' }); }
          else if (what === 'mensaje') mensaje(s, cx, cy, r);
          else if (what === 'mochila') { const at = find(s, cx, cy, { r1: r, clr: 0.4, gap: 1.2 }); if (at) put(s, 'mochila', at, { rot: rng.next() * 6.28, text: textOf(MOCHILA.text, 'mochila') }); }
          else { const at = find(s, cx, cy, { r1: r, wall: 0.55, gap: 1.3, clr: 0.5 }); if (at) decor(s, 'sacos', at, { rot: faceRot([-at.face[0], -at.face[1]]) }); }
        }
      }
    }
    // si ninguna cámara suelta tocó el derrumbe, lo pone la primera que tenga sitio
    if (!trapped) for (const c of camps) { const [cx, cy] = P(c); const at = findAny(s, cx, cy, { r1: R(c), wall: 0.9, clr: 0.7, gap: 1.8 }); if (at) { caido(s, 'atrapado', at); break; } }
    // escondites al final de las galerías ciegas: su último ocupante
    for (const h of hides) {
      const [hx, hy] = P(h);
      const at = find(s, hx, hy, { r1: 3.5, wall: 0.45, clr: 0.5, gap: 1.2 }) || find(s, hx, hy, { r1: 4, clr: 0.4, gap: 1.0 });
      if (at) caido(s, 'acurrucado', at);
    }
    // marcas y cuerdas a lo largo de las galerías
    const r = s.rect;
    let nm = 0, nc = 0;
    for (let k = 0; k < 400 && (nm < 6 || nc < 3); k++) {
      const x = r.x0 + rng.next() * r.w, y = r.y0 + rng.next() * r.h;
      if (!spotOk(s, x, y, 0.4)) continue;
      const rope = nc < 3 && (nm >= 6 || rng.chance(0.35));
      const at = find(s, x, y, { r1: 1.5, wall: rope ? 0.2 : 0.15, gap: 6, clr: 0.4, tries: 10 });
      if (!at) continue;
      if (rope) { onWall(s, 'decor', at, { dk: 'cuerda_muro' }); nc++; }
      else { onWall(s, 'decor', at, { dk: 'marcas', mk: rng.pick(['rayas', 'flecha', 'cruz', 'nombres', 'flecha']) }); nm++; }
    }
  }

  /* ---------------------------------------------------------- C · Paso del Verdugo */
  for (const s of R3.filter((o) => o.arch === 'verdugo')) {
    const c = s.r3?.cross; if (!c) continue;
    const cx = c.x * DIL + 3, cy = c.y * DIL + 3, ringR = (c.R - 0.4) * DIL, patR = (c.R - 1.6) * DIL;
    // duelos: alrededor del anillo de columnas, lejos de la ronda
    for (let k = 0; k < 5; k++) {
      const at = find(s, cx, cy, { r0: patR + 4, r1: ringR + 10, clr: 0.6, gap: 4, patrol: 4.5 });
      if (at) caido(s, 'duelo', at, { mochila: false });
    }
    // restos de combate: dentro de la plaza (allí se pelea) y entre las columnas
    for (let k = 0; k < 4; k++) {
      const at = find(s, cx, cy, k < 2 ? { r0: 3, r1: patR - 3.5, clr: 0.6, gap: 3, patrol: 3 } : { r0: patR + 3, r1: ringR + 6, clr: 0.6, gap: 3, patrol: 3.5 });
      if (at) decor(s, 'restos_combate', at, { text: textOf(RESTOS_TEXT, 'restos') });
    }
    // marcas de arrastre sobre la ronda (la espada va rozando el suelo)
    const pat = patrolOf(s);
    for (let k = 0; k < pat.length; k += 3) {
      const [px, py] = pat[k], [nx, ny] = pat[(k + 1) % pat.length];
      if (!isF(s.floor || 0, px, py)) continue;
      decor(s, 'arrastre', { x: px, y: py }, { rot: faceRot([nx - px, ny - py]), flat: true });
    }
    // los que huyeron por los callejones (mirando hacia fuera de la plaza)
    for (let k = 0; k < 3; k++) {
      const at = find(s, cx, cy, { r0: ringR + 10, r1: ringR + 34, clr: 0.6, gap: 6, patrol: 6 });
      if (at) caido(s, k === 2 ? 'sorpresa' : 'huida', at, { rot: faceRot([at.x - cx, at.y - cy]) });
    }
    // rutas de retirada: flechas de tiza en el suelo hacia cada boca del sector
    for (const l of w.links || []) {
      if ((l.a !== s.id && l.b !== s.id) || !l.ok || !l.cells?.length || l.type === 'secret') continue;
      const [lx, ly] = l.cells[0], gx = lx * DIL + 3, gy = ly * DIL + 3, g = { link: l.id };
      let made = 0;
      for (const t of [0.35, 0.55, 0.78]) {
        if (made >= 2) break;
        const tx = cx + (gx - cx) * t, ty = cy + (gy - cy) * t;
        const at = find(s, tx, ty, { r1: 6, clr: 0.5, gap: 3, patrol: 2.5, tries: 40 });
        if (at) { decor(s, 'flecha', at, { rot: faceRot([gx - at.x, gy - at.y]), flat: true, to: g.link }); made++; }
      }
    }
    mensaje(s, cx, cy, ringR + 14, MENSAJES[0]);
  }

  /* ---------------------------------------------------------- A–B · El Paso de los Que Huyeron */
  const traps = [];
  for (const g of w.gates) {
    if (!TRAP_LINKS.has(g.link)) continue;
    const A = w.sectorById?.get(g.a) || R3.find((s) => s.id === g.a);
    const B = w.sectorById?.get(g.b) || R3.find((s) => s.id === g.b);
    if (!A || !B || !g.inner?.a || !g.inner?.b) continue;
    const f = A.floor || 0;
    const ca = [g.inner.a[0] * DIL + 3, g.inner.a[1] * DIL + 3], cb = [g.inner.b[0] * DIL + 3, g.inner.b[1] * DIL + 3];
    const dir = [Math.sign(cb[0] - ca[0]), Math.sign(cb[1] - ca[1])];
    const axis = dir[0] ? 'h' : 'v';
    const door = [g.x + 3, g.y + 3];
    const hz = (s, kind, x, y, r, extra = {}) => {
      if (!isF(f, x, y)) return null;
      const H = HAZARDS[kind];
      const h = { id: `${s.id}.trampaAB.${kind}${traps.length + 1}`, kind, sid: s.id, biome: s.def?.biome, floor: f, x, y, r, visible: H.visible, trapAB: g.link, ...extra };
      w.ex.hazards.push(h); out.hazards.push(h); traps.push(h); busy.push([f, x, y, r + 0.5]);
      return h;
    };
    // del lado de las Galerías: techo inestable, losas y, junto al portón, las saeteras
    const back = [ca[0] - dir[0] * DIL, ca[1] - dir[1] * DIL];
    const der = sectorOf(f, back[0], back[1]) === A ? hz(A, 'derrumbe', back[0], back[1], 2.4) : null;
    const losA = hz(A, 'losas', ca[0], ca[1], 2.2);
    const sae = hz(A, 'saeteras', door[0] - dir[0] * DIL, door[1] - dir[1] * DIL, 2.4, { axis });
    // del lado de los Colosos: otras losas
    const losB = hz(B, 'losas', cb[0], cb[1], 2.2);
    // quien no pasó: entre las losas y las saeteras, huyendo hacia los Colosos
    const side = [dir[1], dir[0]];
    const mid = [(ca[0] + door[0] - dir[0] * DIL) / 2 + side[0] * 1.6, (ca[1] + door[1] - dir[1] * DIL) / 2 + side[1] * 1.6];
    if (isF(f, mid[0], mid[1])) caido(A, 'huida', { x: mid[0], y: mid[1] }, { rot: faceRot(dir), mochila: true, extra: { about: sae?.id || losA?.id, darts: !!sae } });
    // el aviso escrito en el túnel, antes de las trampas
    const wallAt = find(A, back[0], back[1], { r1: 4, wall: 0.15, gap: 1.0, clr: 0.3 });
    if (wallAt) onWall(A, 'mensaje', wallAt, { text: MENSAJES[1], about: (der || losA)?.id });
    void losB;
  }

  /* ---------------------------------------------------------- E · Distrito (futuros habitantes) */
  for (const s of R3.filter((o) => o.arch === 'distrito')) {
    const blds = (s.r3?.buildings || []).filter((b) => b.door && b.storeys > 0);
    const used = new Set();
    for (const [role, kinds] of HAB) {
      let b = null;
      for (const k of kinds) { b = blds.find((o) => o.role === k && !used.has(o)); if (b) break; }
      if (!b) continue;
      const ix0 = (b.x + 1) * DIL, ix1 = (b.x + b.w - 1) * DIL, iy0 = (b.y + 1) * DIL, iy1 = (b.y + b.h - 1) * DIL;
      const at = find(s, (ix0 + ix1) / 2, (iy0 + iy1) / 2, { r1: Math.min(ix1 - ix0, iy1 - iy0) / 2 - 0.8, wall: 1.0, clr: 0.6, gap: 1.6 });
      if (!at) continue;
      used.add(b);
      const id = `${s.id}.hab.${role}${out.habitantes.filter((h) => h.role === role).length + 1}`;
      const door = [b.door[0] * DIL + 3, b.door[1] * DIL + 3];
      const rot = faceRot([-at.face[0], -at.face[1]]);
      out.habitantes.push({ id, role, sid: s.id, floor: s.floor || 0, x: at.x, y: at.y, rot, door, building: { x: b.x, y: b.y, w: b.w, h: b.h, role: b.role, storeys: b.storeys } });
      decor(s, 'puesto', at, { role, rot, anchor: id });
    }
  }

  // sin matorrales, rocas ni troncos de bioma encima
  for (const q of out.pois) w.bio?.reserve?.(q.floor, q.x, q.y, q.big ? 2.5 : 1.5);
  for (const h of out.hazards) w.bio?.reserve?.(h.floor, h.x, h.y, h.r + 1);

  // los mapas: cada uno dibuja otro sector de la región (el del cartógrafo, el del Verdugo)
  const others = R3.filter((s) => (s.floor || 0) === 0);
  const verd = others.find((s) => s.arch === 'verdugo');
  mapaTargets.sort((a, b) => (b.onTable ? 1 : 0) - (a.onTable ? 1 : 0));
  for (const m of mapaTargets) {
    const pool = others.filter((s) => s.id !== m.sid && !mapaTargets.some((o) => o !== m && o.target === s.id));
    if (!m.onTable && verd) { const k = pool.indexOf(verd); if (k >= 0 && mapaTargets.some((o) => o.target === verd.id)) pool.splice(k, 1); }
    const t = m.onTable && verd && verd.id !== m.sid ? verd : pool[rng.int(pool.length)] || verd;
    if (!t) continue;
    m.target = t.id; m.targetName = t.def?.name || t.id; m.holes = MAPA.holes;
    m.text = MAPA.text(m.targetName);
  }

  // estadística (tools/test-vestido.mjs y el informe)
  const by = {}; for (const q of out.pois) { const k = q.kind === 'decor' ? `decor.${q.dk}` : q.kind === 'caido' ? `caido.${q.esc}` : q.kind; by[k] = (by[k] || 0) + 1; }
  out.stats = { total: out.pois.length, by, traps: traps.map((h) => h.kind), habitantes: out.habitantes.map((h) => h.role) };
  return out;
}

/* =============================================================
   Juego: lo que pasa al examinar (lo llama src/discovery.js).
   ============================================================= */
export const VESTIDO_KINDS = ['caido', 'mochila', 'mapa', 'mensaje', 'tapiada', 'decor'];

export function vestidoUsable(disc, q) {
  switch (q.kind) {
    case 'decor': return q.dk === 'restos_combate';
    case 'mochila': case 'mapa': return !disc.st.done[q.id];
    default: return true;
  }
}

export function vestidoHint(q) {
  switch (q.kind) {
    case 'caido': return 'Pulsa ⚡ para examinar los restos';
    case 'mochila': return 'Pulsa ⚡ para registrar la mochila';
    case 'mapa': return 'Pulsa ⚡ para mirar el mapa';
    case 'mensaje': return 'Pulsa ⚡ para leer lo escrito en el muro';
    case 'tapiada': return 'Pulsa ⚡ para examinar la puerta tapiada';
    case 'decor': return q.dk === 'restos_combate' ? 'Pulsa ⚡ para examinar los restos de la pelea' : '';
    default: return '';
  }
}

/** Examina q. Devuelve true si hizo algo. Estado en disc.st (done/found), como todo lo de la M4B.
    coinGain llega de discovery (rules.js importa world.js: aquí no se importa para no hacer un ciclo). */
export function vestidoInteract(disc, q, coinGain = (g, n) => n) {
  const g = disc.game, st = disc.st, p = g.player;
  const first = !st.done[q.id];
  switch (q.kind) {
    case 'caido': {
      if (first) {
        st.done[q.id] = 1;
        g.progress?.gainXp?.(5, 'restos');
        g.progress?.addDiary?.(`✝ ${ESCENAS[q.esc]?.name || 'Restos'}: ${q.text}`);
        disc._knowAbout?.(q);
        g.progress?.discover?.('vestido_caidos', '✝ Los que llegaron antes. No todos murieron igual, y casi ninguno donde quería.', 12, false);
      }
      g.toast?.(`✝ ${q.text}`, 6.5);
      return true;
    }
    case 'mensaje': case 'tapiada': {
      if (first) { st.done[q.id] = 1; g.progress?.gainXp?.(3, 'mensaje'); g.progress?.addDiary?.(`✎ ${q.text}`); disc._knowAbout?.(q); }
      g.toast?.(`${q.kind === 'tapiada' ? '▦' : '✎'} ${q.text}`, 6);
      return true;
    }
    case 'decor': {
      if (q.dk !== 'restos_combate') return false;
      if (first) { st.done[q.id] = 1; g.progress?.gainXp?.(3, 'restos'); }
      g.toast?.(`⚔ ${q.text}`, 5);
      return true;
    }
    case 'mochila': {
      if (!first) return false;
      st.done[q.id] = 1;
      const rng = makeRng(hashString(`${q.id}:mochila:${g.world?.seed}`)), got = [];
      for (const [k, a, b] of MOCHILA.loot) { const n = a + rng.int(b - a + 1); if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${k} ${n}`); } }
      const coins = coinGain(g, MOCHILA.coins[0] + rng.int(MOCHILA.coins[1] - MOCHILA.coins[0] + 1));
      if (coins) { p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`); }
      g.audio?.resource?.();
      g.toast?.(`🎒 ${q.text} ${got.join(' · ')}`, 5);
      g.progress?.gainXp?.(6, 'mochila');
      return true;
    }
    case 'mapa': {
      if (!first) return false;
      st.done[q.id] = 1;
      const n = revealMapa(g, q);
      g.toast?.(`🗺 ${q.text}${n ? '' : ' (Ya lo tenías.)'}`, 6.5);
      g.progress?.addDiary?.(`🗺 Mapa incompleto: ${q.targetName}.`);
      g.progress?.gainXp?.(10, 'mapa');
      return true;
    }
    default: return false;
  }
}

/** Copia en el mapa del jugador un sector con huecos (trozos de 8×8 u que faltan). Devuelve las casillas nuevas. */
export function revealMapa(g, q) {
  const w = g.world, mm = g.minimap, s = w?.sectorById?.get(q.target);
  if (!s || !mm?.seen) return 0;
  const f = s.floor || 0, seen = mm.seen[f], W = w.W, r = s.rect, holes = q.holes ?? MAPA.holes;
  if (!seen) return 0;
  let n = 0;
  for (let y = r.y0; y < r.y0 + r.h; y++) {
    for (let x = r.x0; x < r.x0 + r.w; x++) {
      const i = y * W + x;
      if (seen[i] || w.region[f][i] !== s.n || w.grid[f][i] === 1) continue;
      if ((hashString(`${q.id}:${x >> 3}:${y >> 3}`) % 1000) / 1000 < holes) continue;
      seen[i] = 1; n++;
    }
  }
  const b = mm.bounds[f] || (mm.bounds[f] = { x0: r.x0, y0: r.y0, x1: r.x0 + r.w, y1: r.y0 + r.h });
  b.x0 = Math.min(b.x0, r.x0); b.y0 = Math.min(b.y0, r.y0); b.x1 = Math.max(b.x1, r.x0 + r.w); b.y1 = Math.max(b.y1, r.y0 + r.h);
  mm._pctT = 0;
  return n;
}
