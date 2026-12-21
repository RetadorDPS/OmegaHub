/* =============================================================
   EXP-01B §7–§8 — Refugios y relatos de la Región 3 y el piso 2.

   Capa del mundo (placeRefugios, sin three.js, azar propio y al final
   de World.build: no mueve nada de lo anterior; la R1 y la R2 no se
   tocan):
     · da tipo a los refugios que ya tenía la R3 (def.refuge) y a las
       salas «refugio» de los espacios interiores (→ entre paredes);
     · añade refugios hasta que ningún punto de la R3 quede a más de
       COVER u (≈ m) andando del más cercano (muestreo del punto más
       lejano sobre la distancia real por el suelo): en el futuro, con
       una pierna rota, siempre habrá uno a mano antes de anochecer;
     · la Vigilia (§8): documentos en los refugios, el Sello pintado en
       los muros (más hondo cuanto más cerca de la bajada), carteles en
       los cruces —los verdaderos apuntan por el camino más corto, los
       falsos en sentido contrario— y rastros junto a la bajada.

   Juego (clase Refugios): examinar un refugio, repararlo con materiales
   de la mochila y el estado guardado (dentro de game.wx.state.ref).
   La protección la siguen dando expansion.refugeAt (las criaturas no
   entran, vida despacio) y pkgame (descansar).
   ============================================================= */

import { makeRng, hashString } from './rng.js';
import { REFUGE_TYPES, DOCUMENTS, SELLO, CARTELES, RASTROS, servicesOf } from './data/refugios.js';

export const R3ID = /^r0[34]\./;
export const COVER = 180;         // distancia máxima andando (por el suelo, sin diagonales) hasta un refugio (u ≈ m)
const MAX_NEW = 40;                // tope de refugios añadidos por cobertura

/** Tipos que se añaden por cobertura, según el arquetipo del sector (en este orden). */
const BY_ARCH = {
  galerias: ['escondite', 'campamento', 'derruido'],
  colosos: ['campamento', 'derruido', 'escondite'],
  verdugo: ['escondite', 'derruido'],
  murallas: ['protegida', 'derruido', 'escondite'],
  distrito: ['cabana', 'derruido', 'escondite'],
  raices: ['campamento', 'escondite', 'cabana'],
  bosquehundido: ['cabana', 'campamento', 'escondite'],
};
/** Los refugios que la R3 ya traía (def.refuge): eran seguros y lo siguen siendo. */
const BASE_TYPE = { murallas: 'protegida', distrito: 'cabana', bosquehundido: 'seguro' };

const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });

export function placeRefugios(w, { T }) {
  if (!w.sectors?.length || !w.ex) return null;
  const R3 = w.sectors.filter((s) => R3ID.test(s.id));
  if (!R3.length) return null;
  const rng = makeRng(hashString(`refugios:${w.seed}`));
  const W = w.W, H = w.H;
  const regionSet = new Set(R3.map((s) => s.n));
  const out = { list: [], signs: [], marks: [], stats: {} };
  const floors = [...new Set(R3.map((s) => s.floor || 0))];

  // --- suelo transitable de la R3 por piso
  const pass = {};
  for (const f of floors) {
    const g = w.grid[f], reg = w.region[f], P = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (!regionSet.has(reg[i])) continue;
      const t = g[i];
      if (t === T.WALL || t === T.PROP || t === T.VOID) continue;
      P[i] = 1;
    }
    pass[f] = P;
  }
  const bfs = (f, seeds, maxD = 1e9) => {
    const P = pass[f], D = new Int32Array(W * H).fill(-1), q = new Int32Array(W * H);
    let h = 0, t = 0;
    for (const [x, y] of seeds) { const i = Math.floor(y) * W + Math.floor(x); if (i >= 0 && i < W * H && P[i] && D[i] < 0) { D[i] = 0; q[t++] = i; } }
    while (h < t) {
      const i = q[h++], d = D[i]; if (d >= maxD) continue;
      const x = i % W;
      if (x > 0 && P[i - 1] && D[i - 1] < 0) { D[i - 1] = d + 1; q[t++] = i - 1; }
      if (x < W - 1 && P[i + 1] && D[i + 1] < 0) { D[i + 1] = d + 1; q[t++] = i + 1; }
      if (i >= W && P[i - W] && D[i - W] < 0) { D[i - W] = d + 1; q[t++] = i - W; }
      if (i < W * (H - 1) && P[i + W] && D[i + W] < 0) { D[i + W] = d + 1; q[t++] = i + W; }
    }
    return D;
  };
  const sectorOf = (f, x, y) => w.sectorByN?.get(w.region[f][Math.floor(y) * W + Math.floor(x)]) || null;
  const terrainOk = (f, x, y) => !w.bio?.terrain?.[f] || w.bio.terrain[f][Math.floor(y) * W + Math.floor(x)] !== 1;   // no en el agua
  const busy = [];   // puntos ocupados (otros objetos), por piso
  for (const q of [...(w.pois || []), ...(w.ex.pois || [])]) busy.push([q.floor || 0, q.x, q.y]);
  for (const h of w.hatches || []) for (const f of floors) busy.push([f, h.x, h.y]);
  const freeOf = (f, x, y, r) => busy.every(([bf, bx, by]) => bf !== f || Math.hypot(bx - x, by - y) > r);
  const patrol = R3.flatMap((s) => (s.patrol || []).map(([x, y]) => [s.floor || 0, x, y]));
  const inHollow = (f, x, y) => !!w.hollows?.at?.(f, x, y);
  const spotOk = (f, x, y, clr = 2.0) => pass[f]?.[Math.floor(y) * W + Math.floor(x)] && terrainOk(f, x, y) && !inHollow(f, x, y)
    && !w.circleBlocked(f, x, y, clr) && patrol.every(([pf, px, py]) => pf !== f || Math.hypot(px - x, py - y) > 9);
  // hacia dónde está el hueco libre (la espalda del refugio, contra el muro)
  const openDir = (f, x, y, R = 5) => {
    let ax = 0, ay = 0;
    for (const [dx, dy] of DIRS8) { let k = 1; for (; k <= R; k++) if (w.isBlocked(f, Math.floor(x + dx * k), Math.floor(y + dy * k))) break; ax += dx * k; ay += dy * k; }
    return Math.atan2(ay, ax);
  };
  const shelterScore = (f, x, y) => { let n = 0; for (const [dx, dy] of DIRS8) for (let k = 2; k <= 4; k++) if (w.isBlocked(f, Math.floor(x + dx * k), Math.floor(y + dy * k))) { n++; break; } return n; };

  const add = (type, f, x, y, sid, extra = {}) => {
    const T0 = REFUGE_TYPES[type];
    const id = extra.id || `${sid}.ref${out.list.length + 1}`;
    const state = T0.state;
    const q = {
      id, kind: state === 'reparar' ? 'shelter' : 'refuge', rtype: type, state, sid, floor: f, x, y, r: T0.r,
      exposed: state === 'expuesto', fire: T0.fire, rot: Math.PI / 2 - openDir(f, x, y), name: T0.name, ...extra,
    };
    out.list.push(q);
    busy.push([f, x, y]);
    return q;
  };

  // 1. los que ya había en la R3 (def.refuge): mismo id y sitio, ahora con tipo
  for (const q of w.pois || []) {
    if (q.kind !== 'refuge' || !R3ID.test(q.sid || '')) continue;
    const s = w.sectorById?.get(q.sid) || R3.find((r) => r.id === q.sid);
    const type = BASE_TYPE[s?.arch] || 'seguro';
    Object.assign(q, { rtype: type, state: 'seguro', exposed: false, fire: REFUGE_TYPES[type].fire, r: Math.max(q.r || 0, REFUGE_TYPES[type].r), name: REFUGE_TYPES[type].name, rot: Math.PI / 2 - openDir(q.floor, q.x, q.y) });
    out.list.push(q);
  }
  // 2. salas «refugio» de los espacios interiores → refugio entre paredes
  for (const h of w.hollows?.list || []) {
    if (h.cls !== 'refugio' || !R3ID.test(h.sid)) continue;
    const sec = w.ex.secrets.find((s) => s.hollowId === h.id);
    const [x, y] = h.inner;
    add('entremuros', h.floor, x - 1.2, y - 0.6, h.sid, { id: `${h.id}.ref`, hollow: h.id, secret: sec?.id || null, rot: 0 });
  }
  // si la semilla no dejó ninguna sala «refugio» en la R3, la primera sala secreta hace de refugio entre paredes
  if (!out.list.some((q) => q.rtype === 'entremuros')) {
    const h = (w.hollows?.list || []).find((o) => o.cls === 'sala' && R3ID.test(o.sid));
    if (h) {
      const sec = w.ex.secrets.find((s) => s.hollowId === h.id);
      add('entremuros', h.floor, h.inner[0] - 1.2, h.inner[1] + 1.4, h.sid, { id: `${h.id}.ref`, hollow: h.id, secret: sec?.id || null, rot: 0 });
    }
  }
  const before = out.list.length;

  // 3. cobertura: el punto más lejano de cualquier refugio recibe uno nuevo
  const typeCount = {};
  const cover = {}, skipped = {};
  const farthest = (f, D) => {
    let far = -1, fi = -1; const P = pass[f];
    for (let i = 0; i < W * H; i++) if (P[i] && D[i] > far) { far = D[i]; fi = i; }
    return [far, fi];
  };
  for (const f of floors) {
    let added = 0;
    const virt = [];   // puntos sin sitio posible (no cuentan como cubiertos en la estadística)
    skipped[f] = 0;
    for (;;) {
      const seeds = out.list.filter((q) => q.floor === f).map((q) => [q.x, q.y]);
      // un piso sin ningún refugio: se empieza midiendo desde el centro de su primer sector
      // (ese punto sólo sirve para el primero; después cuentan los refugios de verdad)
      const start = [];
      if (!seeds.length) { const s0 = R3.find((s) => (s.floor || 0) === f), c = s0?.center || { x: s0.rect.x0 + s0.rect.w / 2, y: s0.rect.y0 + s0.rect.h / 2 }; start.push([c.x, c.y]); }
      const D = bfs(f, [...seeds, ...virt, ...start]);
      const [far, fi] = farthest(f, D);
      if (far <= COVER || fi < 0 || added >= MAX_NEW) break;
      // alrededor del punto más lejano, el sitio más resguardado y libre
      const cx = fi % W, cy = Math.floor(fi / W);
      let best = null, bs = -1e9;
      for (let k = 0; k < 160; k++) {
        const a = rng.next() * Math.PI * 2, rr = Math.sqrt(rng.next()) * (k < 100 ? 22 : 40);
        const x = Math.floor(cx + Math.cos(a) * rr) + 0.5, y = Math.floor(cy + Math.sin(a) * rr) + 0.5;
        if (!spotOk(f, x, y) || !freeOf(f, x, y, 7)) continue;
        const sc = shelterScore(f, x, y) * 3 - Math.hypot(x - cx, y - cy) * 0.15;
        if (sc > bs) { bs = sc; best = [x, y]; }
      }
      if (!best && spotOk(f, cx + 0.5, cy + 0.5, 1.2)) best = [cx + 0.5, cy + 0.5];
      if (!best) {
        // sin sitio junto al punto más lejano (agua, raíces…): el mejor sitio de vuelta,
        // entre las casillas que siguen lejos de todo refugio y a menos de 80 u de él
        const P = pass[f], lim = Math.max(COVER * 0.55, far - 90);
        for (let y = Math.max(0, cy - 80); y <= Math.min(H - 1, cy + 80); y += 2) {
          for (let x = Math.max(0, cx - 80); x <= Math.min(W - 1, cx + 80); x += 2) {
            const i = y * W + x;
            if (!P[i] || D[i] < lim) continue;
            const px = x + 0.5, py = y + 0.5;
            if (!spotOk(f, px, py) || !freeOf(f, px, py, 7)) continue;
            const sc = D[i] * 0.05 + shelterScore(f, px, py);
            if (sc > bs) { bs = sc; best = [px, py]; }
          }
        }
      }
      if (!best) { virt.push([cx + 0.5, cy + 0.5]); skipped[f]++; if (skipped[f] > 30) break; continue; }
      const s = sectorOf(f, best[0], best[1]) || R3[0];
      const list = BY_ARCH[s.arch] || ['escondite', 'derruido'];
      const n = (typeCount[s.id] = (typeCount[s.id] || 0) + 1) - 1;
      add(list[n % list.length], f, best[0], best[1], s.id);
      added++;
    }
    // cobertura real (sólo refugios de verdad)
    const seeds = out.list.filter((q) => q.floor === f).map((q) => [q.x, q.y]);
    cover[f] = seeds.length ? farthest(f, bfs(f, seeds))[0] : -1;
  }
  // las siete clases en cada partida: la que falte sustituye a una de las añadidas más repetidas
  for (const type of Object.keys(REFUGE_TYPES)) {
    if (type === 'entremuros' || out.list.some((q) => q.rtype === type)) continue;
    const cnt = {}; for (const q of out.list.slice(before)) cnt[q.rtype] = (cnt[q.rtype] || 0) + 1;
    const q = out.list.slice(before).filter((o) => cnt[o.rtype] >= 3).sort((a, b) => shelterScore(b.floor, b.x, b.y) - shelterScore(a.floor, a.x, a.y))[0];
    if (!q) continue;
    const T0 = REFUGE_TYPES[type];
    Object.assign(q, { rtype: type, state: T0.state, kind: T0.state === 'reparar' ? 'shelter' : 'refuge', exposed: T0.state === 'expuesto', fire: T0.fire, r: T0.r, name: T0.name });
  }

  // --- la Vigilia: distancia a la bajada (y al pozo) por el suelo
  const descents = (w.hatches || []).filter((h) => /^r03-r04\./.test(h.link || ''));
  const DB = {};
  for (const f of floors) DB[f] = bfs(f, descents.map((h) => [h.x, h.y]));
  const dB = (f, x, y) => { const v = DB[f]?.[Math.floor(y) * W + Math.floor(x)]; return v == null || v < 0 ? 1e9 : v; };

  // 4. documentos: del refugio más lejano de la bajada al más cercano (la historia avanza al bajar)
  const docRefs = out.list.filter((q) => q.state !== 'reparar' || rng.chance(0.5)).sort((a, b) => dB(b.floor, b.x, b.y) - dB(a.floor, a.x, a.y));
  let di = 0;
  for (const q of docRefs) {
    if (di >= DOCUMENTS.length) break;
    const a = Math.PI / 2 - q.rot;   // hacia el hueco libre
    let x = q.x + Math.cos(a) * 1.1, y = q.y + Math.sin(a) * 1.1;
    if (w.isBlocked(q.floor, Math.floor(x), Math.floor(y))) { x = q.x; y = q.y; }
    w.ex.pois.push({ id: `${q.id}.doc`, kind: 'documento', sid: q.sid, floor: q.floor, x, y, danger: 0, text: DOCUMENTS[di], doc: di, refuge: q.id, secret: q.secret || undefined, hollow: q.hollow });
    q.doc = di++;
  }

  // 5. el Sello en los muros
  const wallSpots = [];
  for (const s of R3) {
    const f = s.floor || 0, r = s.rect;
    for (let k = 0; k < 260; k++) {
      const x = Math.floor(r.x0 + rng.next() * r.w) + 0.5, y = Math.floor(r.y0 + rng.next() * r.h) + 0.5;
      if (!pass[f][Math.floor(y) * W + Math.floor(x)] || sectorOf(f, x, y) !== s || inHollow(f, x, y)) continue;
      // un muro pegado (a 1 casilla) en una dirección cardinal y libre enfrente
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (w.typeAt(f, Math.floor(x + dx), Math.floor(y + dy)) !== T.WALL) continue;
        if (w.isBlocked(f, Math.floor(x - dx), Math.floor(y - dy)) || w.isBlocked(f, Math.floor(x - dx * 2), Math.floor(y - dy * 2))) continue;
        wallSpots.push({ s, f, x, y, face: [dx, dy], d: dB(f, x, y) });
        break;
      }
    }
  }
  wallSpots.sort((a, b) => a.d - b.d);
  const sellos = [];
  const tierOf = (d) => (d < 70 ? 'cerca' : d < 230 ? 'medio' : 'lejos');
  for (const c of wallSpots) {
    if (sellos.length >= 26) break;
    const tier = tierOf(c.d);
    const gap = tier === 'cerca' ? 14 : tier === 'medio' ? 30 : 60;
    if (sellos.some((o) => o.f === c.f && Math.hypot(o.x - c.x, o.y - c.y) < gap)) continue;
    if (!freeOf(c.f, c.x, c.y, 2.5)) continue;
    const bank = SELLO[tier];
    const n = sellos.filter((o) => o.tier === tier).length;
    const q = { id: `${c.s.id}.sello${sellos.length + 1}`, kind: 'sello', sid: c.s.id, floor: c.f, x: c.x + c.face[0] * 0.35, y: c.y + c.face[1] * 0.35, danger: 0, face: c.face, tier, text: bank[n % bank.length], deep: tier === 'cerca' };
    w.ex.pois.push(q); sellos.push({ ...c, tier }); busy.push([c.f, c.x, c.y]);
  }

  // 6. carteles en los cruces: verdaderos y falsos
  const safeSeeds = {}; const DR = {};
  for (const f of floors) { safeSeeds[f] = out.list.filter((q) => q.floor === f && q.state === 'seguro').map((q) => [q.x, q.y]); DR[f] = safeSeeds[f].length ? bfs(f, safeSeeds[f]) : null; }
  const dirAlong = (D, f, x, y, sign) => {
    // la dirección (de 8) en la que la distancia baja (sign=-1) o sube (+1) más, mirando a 5 u
    const here = D[Math.floor(y) * W + Math.floor(x)];
    let best = null, bv = 0;
    for (const [dx, dy] of DIRS8) {
      let ok = true; for (let k = 1; k <= 5; k++) if (!pass[f][Math.floor(y + dy * k) * W + Math.floor(x + dx * k)]) { ok = false; break; }
      if (!ok) continue;
      const v = D[Math.floor(y + dy * 5) * W + Math.floor(x + dx * 5)];
      if (v < 0) continue;
      const gain = (v - here) * sign;
      if (gain > bv) { bv = gain; best = [dx, dy]; }
    }
    return best;
  };
  const junction = (f, x, y) => { let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let ok = true; for (let k = 1; k <= 6; k++) if (!pass[f][Math.floor(y + dy * k) * W + Math.floor(x + dx * k)]) { ok = false; break; } if (ok) n++; } return n >= 3; };
  for (const s of R3) {
    const f = s.floor || 0, r = s.rect, near = s.arch === 'raices' || s.arch === 'verdugo';
    const want = near ? 3 : 2;
    let made = 0;
    for (let k = 0; k < 400 && made < want; k++) {
      const x = Math.floor(r.x0 + rng.next() * r.w) + 0.5, y = Math.floor(r.y0 + rng.next() * r.h) + 0.5;
      if (!pass[f][Math.floor(y) * W + Math.floor(x)] || sectorOf(f, x, y) !== s || !junction(f, x, y) || !spotOk(f, x, y, 0.8) || !freeOf(f, x, y, 10)) continue;
      // cerca de la bajada, los carteles hablan de la salida; lejos, de los refugios
      const aboutB = near && f === 0 && dB(f, x, y) < 400;
      const D = aboutB ? DB[f] : DR[f];
      if (!D || D[Math.floor(y) * W + Math.floor(x)] < 8) continue;
      // la Vigilia miente casi siempre sobre la bajada, y a veces sobre los refugios
      const truth = aboutB ? made === want - 1 && rng.chance(0.5) : rng.chance(0.6);
      const dir = dirAlong(D, f, x, y, truth ? -1 : 1);
      if (!dir) continue;
      const C = CARTELES[aboutB ? 'bajada' : 'refugio'];
      const q = { id: `${s.id}.cartel${made + 1}`, kind: 'cartel', sid: s.id, floor: f, x, y, danger: 0, about: aboutB ? 'bajada' : 'refugio', truth, dir, label: C.label, text: truth ? C.true : C.false, chalk: aboutB && truth };
      w.ex.pois.push(q); out.signs.push(q); busy.push([f, x, y]);
      made++;
    }
  }

  // 7. rastros: huellas que bajan (y unas que suben) junto a la bajada, tajos y huesos
  const near = (f, x0, y0, r0, r1, kind, extra = {}) => {
    for (let k = 0; k < 200; k++) {
      const a = rng.next() * Math.PI * 2, rr = r0 + rng.next() * (r1 - r0);
      const x = Math.floor(x0 + Math.cos(a) * rr) + 0.5, y = Math.floor(y0 + Math.sin(a) * rr) + 0.5;
      if (!pass[f]?.[Math.floor(y) * W + Math.floor(x)] || !spotOk(f, x, y, 0.8) || !freeOf(f, x, y, 4)) continue;
      const s = sectorOf(f, x, y); if (!s) continue;
      const D = DB[f], dir = D ? dirAlong(D, f, x, y, kind === 'suben' ? 1 : -1) : null;
      const q = { id: `${s.id}.rastro.${kind}`, kind: 'rastro', sid: s.id, floor: f, x, y, danger: 0, rk: kind, text: RASTROS[kind], dir: dir || [1, 0], ...extra };
      w.ex.pois.push(q); out.marks.push(q); busy.push([f, x, y]);
      return q;
    }
    return null;
  };
  const bajada = descents.find((h) => /bajada/.test(h.link)) || descents[0];
  if (bajada) {
    near(0, bajada.x, bajada.y, 5, 14, 'bajan');
    near(0, bajada.x, bajada.y, 4, 12, 'suben');
  }
  const pozo = descents.find((h) => /pozo/.test(h.link));
  if (pozo) near(0, pozo.x, pozo.y, 5, 16, 'huesos');
  const verd = R3.find((s) => s.arch === 'verdugo');
  if (verd?.patrol?.length) { const [px, py] = verd.patrol[0]; near(verd.floor || 0, px, py, 10, 30, 'tajos'); }

  // estadística (la usa tools/test-refugios.mjs y el informe)
  const byType = {}; for (const q of out.list) byType[q.rtype] = (byType[q.rtype] || 0) + 1;
  const byState = {}; for (const q of out.list) byState[q.state] = (byState[q.state] || 0) + 1;
  out.stats = { total: out.list.length, inherited: before, added: out.list.length - before, byType, byState, cover, skipped, docs: di, sellos: sellos.length, signs: out.signs.length, falseSigns: out.signs.filter((q) => !q.truth).length, marks: out.marks.length };
  // los nuevos se suman a los puntos de interés del mundo (los heredados ya estaban)
  for (const q of out.list) if (!w.pois.includes(q)) w.pois.push(q);
  // sin matorrales, rocas ni troncos de bioma encima (la capa de biomas se hizo antes que los refugios)
  for (const q of out.list) w.bio?.reserve?.(q.floor, q.x, q.y, 6);
  for (const q of [...out.signs, ...out.marks]) w.bio?.reserve?.(q.floor, q.x, q.y, 3);
  return out;
}

/* =============================================================
   Juego: examinar, reparar y estado guardado.
   ============================================================= */
const USE_R = 2.2;

export class Refugios {
  constructor(game) { this.game = game; this.applyState(); }
  get layer() { return this.game.world?.refugios || null; }
  get st() {
    const wx = this.game.wx; if (!wx) return { seen: {}, fixed: {} };
    let s = wx.state.ref;
    if (!s || typeof s !== 'object') s = wx.state.ref = { seen: {}, fixed: {} };
    for (const k of ['seen', 'fixed']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
    return s;
  }

  /** Tras cargar: los refugios reparados vuelven a proteger. */
  applyState() {
    const L = this.layer; if (!L) return;
    const st = this.st;
    for (const q of L.list) {
      if (q.state === 'reparar' && st.fixed[q.id]) { q.state = 'seguro'; q.kind = 'refuge'; q.repaired = true; }
      // otra partida cargada sobre el mismo mundo: lo que ella no reparó vuelve a estar roto
      else if (q.repaired && !st.fixed[q.id]) { q.state = 'reparar'; q.kind = 'shelter'; q.repaired = false; }
    }
  }

  /** Ganchos para la supervivencia futura (§7): qué ofrece un refugio. */
  services(id) {
    const q = this.layer?.list.find((r) => r.id === id);
    return q ? servicesOf(q.rtype) : [];
  }

  _near(r = USE_R) {
    const L = this.layer, p = this.game.player; if (!L || !p || p.resting) return null;
    let best = null, bd = r;
    for (const q of L.list) {
      if (q.floor !== p.floor) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd && (q.state === 'reparar' || !this.st.seen[q.id])) { bd = d; best = q; }
    }
    // si lo que tienes delante es un objeto más cercano (el documento, un cofre…), manda ese
    if (best) { const o = this.game.disc?._near?.(bd); if (o) return null; }
    return best;
  }

  _lack(q) {
    const need = REFUGE_TYPES[q.rtype]?.repair || {}, mats = this.game.player?.mats || {};
    return Object.entries(need).filter(([k, n]) => (mats[k] || 0) < n).map(([k, n]) => `${n - (mats[k] || 0)} ${k}`);
  }

  hint() {
    const q = this._near(); if (!q) return '';
    if (q.state === 'reparar') {
      const need = Object.entries(REFUGE_TYPES[q.rtype].repair).map(([k, n]) => `${n} ${k}`).join(', ');
      return this.st.seen[q.id] ? `Pulsa ⚡ para reparar el refugio (${need})` : `Pulsa ⚡ para examinar: ${q.name.toLowerCase()}`;
    }
    return `Pulsa ⚡ para examinar: ${q.name.toLowerCase()}`;
  }

  interact() {
    const q = this._near(); if (!q) return false;
    const g = this.game, st = this.st, T0 = REFUGE_TYPES[q.rtype];
    if (!st.seen[q.id]) {
      st.seen[q.id] = (g.dayCount || 0) + 1;
      const how = q.state === 'reparar' ? ' No protege hasta que lo repares.' : q.exposed ? ' Sólo te cubre si te agachas dentro.' : ' Aquí no entran.';
      g.toast?.(`⌂ ${q.name}. ${T0.text}${how}`, 6);
      g.progress?.addDiary?.(`⌂ ${q.name}: ${T0.text}`);
      g.progress?.gainXp?.(6, 'refugio');
      g.progress?.discover?.('ref_' + q.rtype, `⌂ ${q.name}`, 10, false);
      return true;
    }
    if (q.state === 'reparar') {
      const lack = this._lack(q);
      if (lack.length) { g.toast?.(`⌂ Para repararlo faltan: ${lack.join(', ')}.`, 3.4); return true; }
      const mats = g.player.mats;
      for (const [k, n] of Object.entries(T0.repair)) mats[k] -= n;
      st.fixed[q.id] = 1;
      q.state = 'seguro'; q.kind = 'refuge'; q.repaired = true;
      g.audio?.click?.();
      g.toast?.(`⌂ Has levantado la barricada. ${q.name}: ahora es seguro.`, 3.6);
      g.progress?.gainXp?.(12, 'reparar refugio');
      g.events?.emit?.('refuge.repaired', { id: q.id, type: q.rtype });
      return true;
    }
    return false;
  }
}
