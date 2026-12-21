/* EXP-01 · §2–§3 · Espacios interiores del laberinto (masa sólida y huecos).

   La rejilla ya clasifica cada casilla: transitable o muro. El muro que no da
   a ningún pasillo es MASA (roca, tierra o sillar según el bioma): no tiene
   geometría (solo se dibujan las caras expuestas), ni luz, ni objetos, ni
   proceso por casilla; la cámara (camvol), las criaturas, los proyectiles y
   la navegación la tratan como sólida porque es WALL en la rejilla.

   Este módulo aprovecha una parte de esa masa. En cada sector de la
   expansión elige casillas lógicas de masa (las 8 vecinas también son muro)
   repartidas por el sector. Son los «espacios residuales aprovechables».
   Cada una recibe un destino según el reparto del encargo:

       70 % masa sólida · 8 % sala oculta · 6 % pasadizo secreto (atajo entre
       dos pasillos) · 5 % refugio · 5 % cámara abandonada · 3 % trampa ·
       3 % sala especial

   Los huecos se tallan con el MISMO motor que las salas secretas de la M4B:
   portón oculto (`w.gates`, kind 'hidden', ex:true), registro en
   `w.ex.secrets` (descubrimiento, guardado en `wx.state.ex.done`,
   cooperativo, minimapa que no ve a través) y puntos de interés en `w.ex.pois`.
   No hay un segundo motor de puertas ni de secretos.

   Partidas guardadas: va al FINAL de la generación del mundo, con azar propio
   (no mueve nada de lo anterior). Los portones nuevos van al final de
   `w.gates` (los índices guardados no cambian). Los identificadores llevan
   el prefijo `<sector>.esp<n>`. Solo talla muro macizo: ningún pasillo,
   punto de interés ni posición de una partida cambia.

   EXP-01B.1 · Región 1 (aprobado por el propietario): una CAPA independiente,
   tallada después de todo lo demás (también de la expansión) con su propio
   azar (`hollow:r01.sNN`). La generación original no cambia: ni su rejilla
   lógica (`w.lgrid`, la que leen la navegación de siempre y el reparto de
   objetos y Grievers), ni las listas de celdas, ni el consumo de su RNG.
   Solo se abren casillas FÍSICAS de masa maciza; quedan registradas en
   `w.r1Hollow.cells` (como las de los enlaces en `w.r1Gate`) para que la
   prueba de la huella las distinga y la navegación las decida por lo físico.

   Sin three.js ni DOM. */
import { makeRng, hashString } from './rng.js';
import { GATE_BASE } from './worldx.js';
import { BIOME_EXPLORE, SECRET_KINDS, HAZARDS } from './data/exploration.js';

export const HOLLOW_VERSION = 1;
/** Reparto orientativo del encargo (ajustable). */
export const HOLLOW_MIX = [['solido', 70], ['sala', 8], ['pasadizo', 6], ['refugio', 5], ['camara', 5], ['trampa', 3], ['especial', 3]];
/** EXP-01B.1: en la Región 1 la masa aprovechable es escasa (muros de una
    casilla; solo las fronteras dobles entre bloques), así que casi toda se usa:
    el resto del muro ya es macizo. Mismas proporciones entre los destinos. */
export const HOLLOW_MIX_R1 = [['solido', 20], ['sala', 8 * 2.6], ['pasadizo', 6 * 2.6], ['refugio', 5 * 2.6], ['camara', 5 * 2.6], ['trampa', 3 * 2.6], ['especial', 3 * 2.6]];
export const HOLLOW_INFO = {
  sala: { name: 'Sala oculta', icon: '🕳' },
  pasadizo: { name: 'Pasadizo secreto', icon: '↔' },
  refugio: { name: 'Refugio abandonado', icon: '⌂' },
  camara: { name: 'Cámara abandonada', icon: '⚱' },
  trampa: { name: 'Sala con mecanismo', icon: '⚙' },
  especial: { name: 'Sala especial', icon: '✦' },
};
const PER_SECTOR = 14;      // espacios residuales aprovechables por sector (antes del reparto)
const MIN_H = 8;            // altura mínima del muro que aloja un hueco (u)
const MIN_SEP = 4;          // separación mínima entre huecos (casillas lógicas)
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const R3ID = /^r0[34]\./;
const streamRng = (seed, key) => makeRng((hashString(`${seed >>> 0}:exp01:${key}`) ^ 0x2545f491) >>> 0);

export function carveHollows(w, K) {
  try {
    if (!w.sectors?.length || !w.xl || !w.ex) return (w.hollows = null);
    w.hollows = new HollowLayer(w, K);
  } catch (e) {
    console.warn('espacios interiores no disponibles:', e?.message || e);
    w.hollows = null;
  }
  return w.hollows;
}

class HollowLayer {
  constructor(w, K) {
    this.version = HOLLOW_VERSION;
    this.w = w; this.T = K.T; this.DIL = K.DIL;
    this.list = [];                 // { id, cls, sid, floor, cells, doors, outer, inner, gates }
    this.stats = { candidates: 0, picked: 0, byClass: {} };
    this.count = {};                // huecos por sector (identificadores)
    this.used = [];                 // casillas lógicas elegidas (los sectores comparten frontera)
    const X = w.xl;
    this.li = (x, y) => y * X.lw + x;
    for (const s of w.sectors) if (s.rect) this._sector(s);
    // EXP-01B.1: la capa de la Región 1, al final (no cambia nada de lo anterior)
    w.r1Hollow = { cells: new Set(), list: [] };
    if (w.r1 && w.lgrid && !HollowLayer.noR1) { this._r1s = r1Sectors(w); for (const s of this._r1s) this._sector(s); }
  }

  _sector(s) {
    const w = this.w, X = w.xl, T = this.T, DIL = this.DIL, f = s.floor ?? 0, li = this.li;
    const r1 = !!s.r1;
    // la R1 se lee en su rejilla lógica de siempre (la de la expansión allí es todo muro)
    const G = r1 ? w.lgrid[f] : X.grid[f], LWg = r1 ? w.r1.lw : X.lw, LHg = r1 ? w.r1.lh : X.lh;
    // EXP-01B: la R2 sigue viendo el borde del mundo donde estaba antes de la R3
    // (su borde este era el final del mundo): mismos candidatos, mismos espacios
    const LWb = !r1 && w.r2b && !R3ID.test(s.id) ? w.r2b.lw : LWg;
    const r = s.rect, lx0 = Math.ceil(r.x0 / DIL), ly0 = Math.ceil(r.y0 / DIL), lx1 = Math.floor((r.x0 + r.w) / DIL), ly1 = Math.floor((r.y0 + r.h) / DIL);
    const at = (x, y) => (x < 0 || y < 0 || x >= LWb || y >= LHg ? -1 : G[y * LWg + x]);
    // EXP-01B: los de la R3 y el piso 2 no tocan nada de la R1+R2 (ni su masa ni sus pasillos)
    const isNew = !r1 && R3ID.test(s.id) && w.r2b;
    const inR1 = r1 ? () => false : isNew ? (x, y) => x < w.r2b.lw : (x, y) => x < w.r1.lw && y < w.r1.lh;
    // R1: la boca puede dar al pasillo del bloque vecino (la masa maciza está en
    // las fronteras dobles entre bloques), pero nunca al de El Área
    const own = r1 ? (x, y) => (w.lregion[f][y * LWg + x] || 0) > 0 : () => true;
    // R1: de noche el laberinto se mueve (world.reshuffleSector re-excava el
    // INTERIOR de un sector y lo vuelca a la rejilla física). La sala y su boca
    // solo pueden ocupar casillas del anillo de los bloques, que nunca se tocan.
    const r1Inner = (x, y) => (w.blocks || []).some((b) => { const bx = b.x0 / DIL, by = b.y0 / DIL, bw = b.w / DIL, bh = b.h / DIL; return x > bx && y > by && x < bx + bw - 1 && y < by + bh - 1; });
    const r1Busy = (x, y) => r1 && ((w.r1Hollow.taken?.has(y * LWg + x) || false) || r1Inner(x, y));
    const rng = streamRng(w.seed, 'hollow:' + s.id);
    // celdas físicas ocupadas por algo (masks de la 4B, cámara del Custodio, parkour)
    const physBusy = (lx, ly) => {
      for (let yy = 0; yy < DIL; yy++) for (let xx = 0; xx < DIL; xx++) {
        const i = (ly * DIL + yy) * w.W + lx * DIL + xx;
        if (w.ex.mask[f][i]) return true;
        if (w.grid[f][i] !== T.WALL) return true;
      }
      const cx = lx * DIL + 3, cy = ly * DIL + 3;
      // solo muro alto (≥ 8 u, sin tapa en todo el juego): un muro bajo se ve
      // desde arriba y delataría la boca o la sala
      if ((w.wallH[f][cy * w.W + cx] || 0) / 16 < MIN_H) return true;
      if (w.chamber && f === (w.chamber.floor ?? 1) && cx > w.chamber.x0 - 8 && cx < w.chamber.x1 + 8 && cy > w.chamber.y0 - 8 && cy < w.chamber.y1 + 8) return true;
      if (w.pk?.near(f, cx - 6, cy - 6, cx + 6, cy + 6).length) return true;
      return false;
    };
    const mass = (x, y) => {
      if (inR1(x, y) || at(x, y) !== T.WALL || (!r1 && X.lock?.[li(x, y)]) || r1Busy(x, y)) return false;
      // los muros lógicos del laberinto tienen una casilla de grueso: el hueco es
      // una casilla de muro con sus 4 vecinas también muro; se talla con 1 u de
      // margen (las esquinas en diagonal con un pasillo conservan ≥ 1 u de roca)
      for (const [dx, dy] of N4) if (at(x + dx, y + dy) !== T.WALL) return false;
      return !physBusy(x, y);
    };
    // pasillo llano junto a la masa (sin puertas, escotillas ni cosas cerca)
    const pois = [...(w.pois || []), ...(w.ex.pois || []), ...(w.ex.hazards || [])].filter((p) => (p.floor ?? 0) === f);
    const corridorOk = (x, y) => {
      if (at(x, y) !== T.FLOOR || inR1(x, y) || !own(x, y)) return false;
      const cx = x * DIL + 3, cy = y * DIL + 3;
      for (let yy = 0; yy < DIL; yy++) for (let xx = 0; xx < DIL; xx++) { const i = (y * DIL + yy) * w.W + x * DIL + xx; if (w.grid[f][i] !== T.FLOOR || w.ex.mask[f][i]) return false; }
      if (pois.some((p) => Math.hypot(p.x - cx, p.y - cy) < 7)) return false;
      for (const [dx, dy] of N4) { const t = at(x + dx, y + dy); if (t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP) return false; }
      return true;
    };
    // entradas posibles de una celda de masa R: R+d es muro (la boca) y R+2d, pasillo
    // la boca E = R+d también ha de estar flanqueada por muro (cara continua al pasillo)
    const mouths = (x, y) => N4.filter(([dx, dy]) => at(x + dx, y + dy) === T.WALL && !physBusy(x + dx, y + dy) && !r1Busy(x + dx, y + dy)
      && at(x + dx + dy, y + dy + dx) === T.WALL && at(x + dx - dy, y + dy - dx) === T.WALL && corridorOk(x + 2 * dx, y + 2 * dy));

    // candidatos: masa con al menos una boca posible; repartidos con separación
    const cand = [];
    for (let y = Math.max(1, ly0); y < Math.min(LHg - 1, ly1); y++) for (let x = Math.max(1, lx0); x < Math.min(LWb - 1, lx1); x++) if (mass(x, y) && mouths(x, y).length) cand.push([x, y]);
    this.stats.candidates += cand.length;
    rng.shuffle(cand);
    const used = this.used;
    const far = (x, y, d) => used.every(([ux, uy]) => Math.abs(ux - x) + Math.abs(uy - y) >= d);
    const MIX = r1 ? HOLLOW_MIX_R1 : HOLLOW_MIX;
    const total = MIX.reduce((a, b) => a + b[1], 0);
    let picked = 0;
    for (const [x, y] of cand) {
      if (picked >= PER_SECTOR) break;
      if (!far(x, y, MIN_SEP) || !mass(x, y)) continue;
      const M = mouths(x, y);
      if (!M.length) continue;
      picked++; used.push([x, y]);
      // destino según el reparto
      let u = rng.next() * total, cls = 'solido';
      for (const [k, wt] of MIX) { if ((u -= wt) < 0) { cls = k; break; } }
      this.stats.byClass[cls] = (this.stats.byClass[cls] || 0) + 1;
      if (cls === 'solido') continue;              // se queda como masa: ni geometría ni proceso
      // pasadizo: dos bocas opuestas que unen pasillos lejanos (un atajo)
      let doors = [M[0]];
      if (cls === 'pasadizo') {
        const opp = M.find(([dx, dy]) => M.some(([ex, ey]) => ex === -dx && ey === -dy));
        if (opp && this._detour(f, x + 2 * opp[0], y + 2 * opp[1], x - 2 * opp[0], y - 2 * opp[1], r1) >= 8) doors = [opp, [-opp[0], -opp[1]]];
        else cls = 'sala';
      }
      if (r1) { const t = (w.r1Hollow.taken ||= new Set()); t.add(y * LWg + x); for (const [dx, dy] of doors) t.add((y + dy) * LWg + x + dx); }
      this._carve(s, f, cls, x, y, doors, rng);
    }
    this.stats.picked += picked;
  }

  /** Distancia por pasillos (casillas lógicas) entre dos celdas, hasta 40. */
  _detour(f, ax, ay, bx, by, r1 = false) {
    const w = this.w, X = r1 ? { grid: w.lgrid, lw: w.r1.lw, lh: w.r1.lh } : w.xl, G = X.grid[f], T = this.T, li = (x, y) => y * X.lw + x;
    const seen = new Set([li(ax, ay)]); let q = [[ax, ay]], d = 0;
    while (q.length && d < 40) {
      const nq = [];
      for (const [x, y] of q) {
        if (x === bx && y === by) return d;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = li(nx, ny); if (nx < 0 || ny < 0 || nx >= X.lw || ny >= X.lh || seen.has(k)) continue; const t = G[k]; if (t === T.WALL) continue; seen.add(k); nq.push([nx, ny]); }
      }
      q = nq; d++;
    }
    return 99;
  }

  _carve(s0, f, cls, rx, ry, doors, rng) {
    const w = this.w, T = this.T, DIL = this.DIL;
    const r1 = !!s0.r1;
    // R1: nada se escribe en la rejilla lógica de la expansión (allí todo es muro);
    // la casilla física y el registro bastan (la de siempre, w.lgrid, no se toca)
    const X = r1 ? { grid: [new Uint8Array(1), new Uint8Array(1)], region: [new Uint8Array(1), new Uint8Array(1)], gate: [new Int16Array(1), new Int16Array(1)] } : w.xl;
    const li = r1 ? () => 0 : this.li;
    // el hueco pertenece al sector del pasillo por el que se entra (región,
    // bioma, peligro e identificador), aunque la masa caiga en la frontera
    const cl = li(rx + 2 * doors[0][0], ry + 2 * doors[0][1]);
    const s = r1 ? (this._r1s?.find((q) => q.n === w.lregion[f][(ry + 2 * doors[0][1]) * w.r1.lw + rx + 2 * doors[0][0]]) || s0) : (w.sectors.find((q) => q.floor === f && q.n === X.region[f][cl]) || s0);
    const n = (this.count[s.id] = (this.count[s.id] || 0) + 1);
    const id = `${s.id}.esp${n}`;
    const E = BIOME_EXPLORE[s.def?.biome] || BIOME_EXPLORE.ruinas;
    const touch = (E.secrets || []).filter((k) => SECRET_KINDS[k]?.open === 'touch');
    const how = touch.length ? touch[rng.int(touch.length)] : 'grieta';
    const ref = [rx + 2 * doors[0][0], ry + 2 * doors[0][1]];         // pasillo de la primera boca
    const refI = (ref[1] * DIL + 3) * w.W + ref[0] * DIL + 3;
    const physSet = (lx, ly, type, gi = -1, keep = null) => {
      for (let yy = 0; yy < DIL; yy++) for (let xx = 0; xx < DIL; xx++) {
        if (keep?.(xx, yy)) continue;
        const i = (ly * DIL + yy) * w.W + lx * DIL + xx;
        w.grid[f][i] = type;
        w.doorIdx[f][i] = gi >= 0 ? GATE_BASE + gi : -1;
        if (w.ceilH?.[f]) w.ceilH[f][i] = w.ceilH[f][refI];
        if (w.sky?.[f]) w.sky[f][i] = w.sky[f][refI];
        w.region[f][i] = w.region[f][refI];
        w.ex.mask[f][i] = 1;                    // la capa de biomas lo sigue tratando como muro
        if (r1) w.r1Hollow.cells.add(f * 1e7 + i);
      }
    };
    // la capa de biomas sigue viendo muro aquí (ADR-015: su vestido es el de la M4A)
    if (w.bio?.grid && w.bio.grid[f] === w.grid[f]) w.bio.grid[f] = w.grid[f].slice();
    // la sala (6 × 6 u)
    X.grid[f][li(rx, ry)] = T.FLOOR; X.region[f][li(rx, ry)] = X.region[f][cl];
    const open = (xx, yy) => doors.some(([dx, dy]) => (dx > 0 && xx === DIL - 1) || (dx < 0 && xx === 0) || (dy > 0 && yy === DIL - 1) || (dy < 0 && yy === 0));
    const edge = (v) => v === 0 || v === DIL - 1;
    // margen de 1 u, salvo en el lado de cada boca (y sin abrir las esquinas)
    physSet(rx, ry, T.FLOOR, -1, (xx, yy) => (edge(xx) || edge(yy)) && !(open(xx, yy) && !(edge(xx) && edge(yy))));
    const gates = [], outers = [];
    for (const [dx, dy] of doors) {
      const ex = rx + dx, ey = ry + dy;
      const horiz = dy === 0;
      const gid = doors.length > 1 ? `${id}${dx + dy > 0 ? 'b' : 'a'}` : id;
      // flush: mientras está cerrado, toda la casilla es muro (colisión, cámara y
      // sonido) y una cara de muro enrasada tapa la boca: desde el pasillo no
      // se ve ningún entrante. Al abrirse, la cara desaparece y las hojas corren.
      const g = { id: gid, kind: 'hidden', lx: ex, ly: ey, axis: horiz ? 'h' : 'v', open: 0, target: 0, link: gid, a: s.id, b: s.id, name: SECRET_KINDS[how]?.name || 'Muro hueco', hidden: true, secret: how, floor: f, ex: true, hollow: cls, flush: true, face: [dx, dy] };
      g.gi = w.gates.length; g.x = ex * DIL; g.y = ey * DIL; g.horiz = horiz;
      w.gates.push(g);
      X.grid[f][li(ex, ey)] = T.DOOR; X.gate[f][li(ex, ey)] = g.gi; X.region[f][li(ex, ey)] = X.region[f][cl];
      physSet(ex, ey, T.DOOR, g.gi);
      gates.push(g.gi);
      outers.push([ex, ey, dx, dy, gid, g.gi]);
    }
    const inner = [rx * DIL + 3, ry * DIL + 3];
    const outerOf = ([ex, ey, dx, dy]) => [(ex + dx) * DIL + 3, (ey + dy) * DIL + 3];
    const rec = { id, cls, sid: s.id, floor: f, cells: [[rx, ry]], doors: doors.map(([dx, dy]) => [rx + dx, ry + dy]), outer: outerOf(outers[0]), inner, gates };
    if (r1) { rec.r1 = true; w.r1Hollow.list.push(rec); }
    this.list.push(rec);
    // en el motor de secretos de la 4B: una entrada por portón (el pasadizo tiene dos)
    // el número del id es cuántos objetos de exploración había antes (así se
    // guarda en las partidas). EXP-01B: los de la R3 y el piso 2 no cuentan,
    // así los de la R1 y la R2 conservan su id de siempre.
    const nOld = () => { let n = 0; for (const q of w.ex.pois) if (!R3ID.test(q.sid || '')) n++; return n; };
    // EXP-01B.5: en la R3 nOld no cambia dentro de un mismo espacio y dos piezas con la misma
    // inicial (las dos bocas de un pasadizo) salían con el mismo id: la segunda lleva sufijo
    // (la primera conserva el suyo, así las partidas guardadas no pierden nada)
    const uid = (base) => { let u = base, k = 1; while (w.ex.pois.some((q) => q.id === u)) u = `${base}.${++k}`; return u; };
    const P = (kind, x, y, extra) => { const p = { id: uid(`${id}${kind[0]}${nOld()}`), kind, sid: s.id, biome: s.def?.biome, floor: f, x, y, danger: s.def?.danger || 1, hollow: id, ...extra }; w.ex.pois.push(p); return p; };
    for (const o of outers) {
      const [ex, ey, dx, dy, gid, gi] = o;
      const sec = { id: gid, gate: gi, kind: how, sid: s.id, floor: f, door: [ex, ey], first: [rx, ry], cells: [[rx, ry]], outer: outerOf(o), inner, size: 1, horiz: dy === 0, hollow: cls, hollowId: id };
      w.ex.secrets.push(sec);
      // donde se examina el muro: en el pasillo, a 0,4 u de la cara (como la 4B)
      const gc = [ex * DIL + 3, ey * DIL + 3];
      P('secret', gc[0] + dx * 3.4, gc[1] + dy * 3.4, { secret: gid, how, gate: gi, face: [-dx, -dy] });
      // ningún obstáculo de bioma delante de la boca (se llega a examinarla)
      w.bio?.reserve?.(f, gc[0] + dx * 4.5, gc[1] + dy * 4.5, 3);
    }
    // contenido (dentro de la sala; nada de esto se ve desde fuera)
    const tier = Math.min(3, 1 + Math.ceil((s.def?.danger || 1) / 2));
    const sec0 = outers[0][4];
    if (cls === 'sala') P('cache', inner[0], inner[1], { secret: sec0, tier });
    else if (cls === 'camara') P('cache', inner[0] + 1.2, inner[1], { secret: sec0, tier: Math.min(3, tier + 1) });
    else if (cls === 'refugio') { P('cache', inner[0], inner[1] + 1.2, { secret: sec0, tier: 1 }); rec.refuge = true; }
    else if (cls === 'trampa') {
      // la sala con mecanismo: un peligro del propio bioma (o losas que ceden)
      // entre la boca y el alijo, que queda al fondo
      const [ddx, ddy] = doors[0];
      const kinds = (E.hazards || []).map((q) => q[0]).filter((k) => ['losas', 'derrumbe', 'gas', 'zarzas'].includes(k));
      const hk = kinds.length ? kinds[rng.int(kinds.length)] : 'losas', HZ = HAZARDS[hk];
      w.ex.hazards.push({ id: `${id}.h${hk}`, kind: hk, sid: s.id, biome: s.def?.biome, floor: f, x: inner[0] + ddx * 0.4, y: inner[1] + ddy * 0.4, r: Math.min(HZ.r, 1.6), visible: HZ.visible, hollow: id });
      P('cache', inner[0] - ddx * 1.4, inner[1] - ddy * 1.4, { secret: sec0, tier: Math.min(3, tier + 1) });
    }
    else if (cls === 'especial') P('vault', inner[0], inner[1], { secret: sec0, tier: 3 });
  }

  /** Hueco (o su boca) en la casilla física (x, y), o null. */
  at(f, x, y) {
    const lx = Math.floor(x / this.DIL), ly = Math.floor(y / this.DIL);
    for (const h of this.list) {
      if (h.floor !== f) continue;
      if (h.cells.some((c) => c[0] === lx && c[1] === ly) || h.doors.some((c) => c[0] === lx && c[1] === ly)) return h;
    }
    return null;
  }
}

/* ---------------------------------------------------------------- Región 1 */
// biomas de la R1 (world.js BIOME) → claves del catálogo de exploración
const R1_BIOME = { 1: 'ruinas', 2: 'fortaleza', 3: 'ruinas' };
const R1_DANGER = { 1: 1, 2: 2, 3: 1, 4: 3, 5: 1, 6: 2, 7: 1, 8: 3 };
/** Sectores de la R1 como «sectores» de la capa: bloques 1..8 (El Área no). */
function r1Sectors(w) {
  const out = [];
  for (const b of w.blocks || []) {
    if (b.isGlade || !b.sector) continue;
    const id = `r01.s0${b.sector}`;
    out.push({ id, n: b.sector, floor: 0, r1: true, rect: { x0: b.x0, y0: b.y0, w: b.w, h: b.h }, def: { biome: R1_BIOME[b.biome] || 'ruinas', danger: R1_DANGER[b.sector] || 1, legacy: true } });
  }
  return out;
}
