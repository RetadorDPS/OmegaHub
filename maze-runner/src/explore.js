/* =============================================================
   Maze Runner Mobile — Exploración (v17)

   Lo que el Laberinto esconde entre muro y muro:
   · Los Caídos: restos de corredores que no volvieron. Al registrarlos
     encuentras materiales y sus últimas palabras; su nombre queda
     tachado en el Muro de los Nombres del Área (como en la película).
   · Materiales (hierro, cuero, aguijón, circuito) para la forja de Brann.
   · Escarabajos de CRUEL: cuchillas-espía con un ojo rojo que trepan por
     los muros. Si te ven, avisan a los Grievers (o te marcan para la
     noche). Se pueden aplastar: llevan un circuito dentro.
   · Tiza: marca los muros con una flecha que apunta al Área.
   · El corredor anterior: Edda, el hermano de Brann, dejó un rastro de
     tiza azul que lleva hasta donde cayó.
   · Trampas: losas que disparan dardos, fosos tapados con ramas y
     cuchillas que barren el pasillo. Corriendo no las ves; agachado
     pisas con cuidado y no las disparas. También hieren a los Grievers.

   Sin three.js: sólo datos y lógica (también va en el archivo único).
   ============================================================= */

import { rollLoot, rollLootAt, lootTier } from './loot.js';
import { T, FL, DIL } from './world.js';
import { makeRng } from './rng.js';
import { coinGain } from './rules.js';

export const MATS = {
  hierro: { name: 'Hierro', icon: '🔩', desc: 'Chapa y tornillos de CRUEL' },
  cuero: { name: 'Cuero', icon: '🟫', desc: 'De mochilas y correas viejas' },
  aguijon: { name: 'Aguijón', icon: '🦂', desc: 'Se arranca a los Grievers abatidos' },
  circuito: { name: 'Circuito', icon: '🔌', desc: 'Del vientre de los escarabajos' },
};
export const MAT_ORDER = ['hierro', 'cuero', 'aguijon', 'circuito'];
// E2: reliquias por dificultad (no se mezclan entre partidas: src/variants.js)
MATS.esquirla = { name: 'Esquirla de CRUEL', icon: '◆', desc: 'Cajas de CRUEL del subsuelo. Brann templa con ella un arma o una armadura (+12 %).', relic: true };
MATS.corazon = { name: 'Corazón de Pesadilla', icon: '🩸', desc: 'Sólo en Pesadilla: el corazón del Acorazado. Brann forja con él una pieza exclusiva.', relic: true };
// M6B-2: vestigios de los exploradores (élites, guaridas y cámaras fuera de la etapa temprana).
// Clave propia: «fragmento» ya es el recurso común de las ruinas (data/exploration.js).
// Cuentan en el diario del explorador; la herrería de la entrega 2 los usa para mejorar piezas.
MATS.vestigio = { name: 'Vestigio de los exploradores', icon: '✧', desc: 'Un fragmento de algo que hicieron los exploradores de antes (no confundir con los fragmentos antiguos de las ruinas). Sirve para mejorar piezas en la herrería.', relic: true };
export const RELIC_ORDER = ['esquirla', 'corazon', 'sello', 'vestigio']; // M4B: sello = reliquia de Pesadilla de las cámaras
export function matsText(m) {
  return [...MAT_ORDER, ...RELIC_ORDER].filter((k) => m[k]).map((k) => `${MATS[k].icon}${m[k]}`).join(' ');
}

/** Los Caídos: corredores que no volvieron (últimas palabras). */
export const FALLEN = [
  { name: 'Nico', words: 'Garabateado en la manga: «Los muros se mueven de noche, pero los pasillos largos casi nunca. Fíate de los largos».' },
  { name: 'Ania', words: 'En un trozo de corteza: «Si oyes un clic bajo el pie, no corras: rueda hacia atrás».' },
  { name: 'Tomás', words: 'Grabado en la hebilla: «Le di mi linterna a Iker. Sin luz, aquí abajo, sólo te queda contar pasos».' },
  { name: 'Iker', words: 'En el bolsillo, una linterna sin pilas y una nota: «Tomás, te la devuelvo mañana».' },
  { name: 'Lía', words: 'Una piedra con muescas: veintitrés. Veintitrés días corriendo. Ninguno más.' },
  { name: 'Bruno', words: 'Su lanza sigue clavada en el muro. Debajo, a cuchillo: «AQUÍ LE DI A UNO».' },
  { name: 'Sami', words: 'Lleva una flor seca de la Caja en la mochila. Y un mapa del Sector 2 que ya no existe.' },
  { name: 'Dara', words: 'Escrito con sangre seca: «El escarabajo me miró. Esa noche vinieron directos».' },
  { name: 'Gael', words: '«No me sigáis por la izquierda». Nadie sabe ya a qué izquierda se refería.' },
  { name: 'Yago', words: 'Tiene el tobillo roto y una rama atada como férula. Llegó a arrastrarse treinta metros.' },
  { name: 'Noa', words: 'En su diario, una sola frase repetida: «Hay una ciudad. Hay una ciudad. Hay una ciudad».' },
  { name: 'Pol', words: 'Aún aprieta un silbato. Nadie lo oyó, o todos lo oyeron demasiado tarde.' },
  { name: 'Irene', words: '«Mara: si encuentras esto, la flor blanca crece donde gotea el muro. Úsala».' },
];

/** Los 40 del Muro de los Nombres (además de los Caídos, Edda y los Primeros). */
const WALL_EXTRA = ['Kell', 'Rui', 'Oto', 'Vera', 'Abel', 'Luz', 'Teresa', 'Marco', 'Héctor', 'Ona', 'Bea', 'Saúl', 'Gus', 'Inés', 'Leo', 'Rocío', 'Mateo', 'Ari', 'Cris', 'Fede', 'Paz'];
const FIRST_FOUR = ['Silas', 'Mara', 'Brann', 'Teo'];

const EDDA_NOTES = [
  '«Día 212. Marco con tiza azul: una E y una flecha. Si alguien me sigue: las losas lisas escupen dardos. Agáchate y pisa despacio.»',
  '«Los escarabajos me han visto. Ojo rojo, CRUEL escrito en el lomo. Esa noche vinieron tres a por mí. Rómpelos antes de que te vean.»',
  '«Me he roto el tobillo en un foso tapado con ramas. Si llegas aquí, dile a Brann que el martillo que me dio sigue en mi mochila. Dile que…»',
];

/** Distancia de un punto a un segmento a lo largo de un eje. */
const xclamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Explore {
  constructor(game) {
    this.game = game;
    this.remains = [];   // {id, name, words, x, y, floor, looted, edda}
    this.traps = [];     // {kind:'darts'|'pit'|'blade', x, y, floor, ax:'x'|'y', state…}
    this.beetles = [];   // {x, y, floor, nx, ny, h, dir, alive, …}
    this.marks = [];     // tiza: {x, y, floor, nx, ny, h, side, day, edda}
    this.notes = [];     // notas de Edda {x, y, floor, text, read}
    this.darts = [];     // dardos en vuelo (sólo efecto visual)
    this.wall = null;    // Muro de los Nombres {x, y, nx, ny, len}
    this.watchedT = 0;   // un escarabajo te vio de día: esta noche te buscan mejor
    this.flags = {};
    this.version = 1;    // sube al cambiar algo que el render deba rehacer
  }

  /* ------------------------------------------------------------ generación */

  generate() {
    const g = this.game, w = g.world;
    this.rng = makeRng((g.seed ^ 0x51a7e) >>> 0);
    this._placeWall();
    this._placeRemains();
    this._placeTraps();
    this._placeBeetles();
    this._placeEdda();
    this.version++;
  }

  _lg(f, lx, ly) {
    const w = this.game.world;
    if (lx < 0 || ly < 0 || lx >= w.lw || ly >= w.lh) return T.WALL;
    return w.lgrid[f][ly * w.lw + lx];
  }

  _lregion(f, lx, ly) { return this.game.world.lregion[f][ly * this.game.world.lw + lx]; }

  /** Celdas lógicas de suelo de una región. */
  _logicalCells(f, region) {
    const w = this.game.world, out = [];
    for (let ly = 1; ly < w.lh - 1; ly++) for (let lx = 1; lx < w.lw - 1; lx++) {
      if (this._lg(f, lx, ly) !== T.FLOOR) continue;
      if (region != null && this._lregion(f, lx, ly) !== region) continue;
      out.push({ lx, ly });
    }
    return out;
  }

  /** Pasillo recto: devuelve el eje de avance ('x' o 'y') o null. */
  _straight(f, lx, ly) {
    const fl = (x, y) => { const t = this._lg(f, x, y); return t === T.FLOOR; };
    const wl = (x, y) => this._lg(f, x, y) === T.WALL;
    if (wl(lx - 1, ly) && wl(lx + 1, ly) && fl(lx, ly - 1) && fl(lx, ly + 1)) return 'y';
    if (wl(lx, ly - 1) && wl(lx, ly + 1) && fl(lx - 1, ly) && fl(lx + 1, ly)) return 'x';
    return null;
  }

  _deadEnd(f, lx, ly) {
    let n = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this._lg(f, lx + dx, ly + dy) === T.WALL) n++;
    return n === 3;
  }

  _placeWall() {
    const w = this.game.world, G = w.grid[FL.SURFACE], W = w.W;
    const gb = w.blocks.find((b) => b.isGlade) || w.blocks[0];
    const fire = w.decor?.campfire || w.spawn;
    const len = 12;
    let best = null, bd = 1e9;
    const free = (x, y) => G[y * W + x] === T.FLOOR;
    const wall = (x, y) => G[y * W + x] === T.WALL;
    const faces = [
      { x: gb.x0 + DIL, nx: 1, ny: 0, vert: true },
      { x: gb.x0 + gb.w - DIL, nx: -1, ny: 0, vert: true },
      { y: gb.y0 + DIL, nx: 0, ny: 1, vert: false },
      { y: gb.y0 + gb.h - DIL, nx: 0, ny: -1, vert: false },
    ];
    for (const F of faces) {
      const a0 = (F.vert ? gb.y0 : gb.x0) + DIL + 2, a1 = (F.vert ? gb.y0 + gb.h : gb.x0 + gb.w) - DIL - len - 2;
      for (let a = a0; a < a1; a++) {
        let ok = true;
        for (let k = 0; k < len && ok; k++) {
          for (let dpt = 0; dpt < 4 && ok; dpt++) {
            const cx = F.vert ? (F.nx > 0 ? F.x + dpt : F.x - 1 - dpt) : a + k;
            const cy = F.vert ? a + k : (F.ny > 0 ? F.y + dpt : F.y - 1 - dpt);
            if (!free(cx, cy)) ok = false;
          }
          const wx = F.vert ? (F.nx > 0 ? F.x - 1 : F.x) : a + k, wy = F.vert ? a + k : (F.ny > 0 ? F.y - 1 : F.y);
          if (!wall(wx, wy)) ok = false;
        }
        if (!ok) continue;
        const cx = F.vert ? F.x : a + len / 2, cy = F.vert ? a + len / 2 : F.y;
        const d = Math.hypot(cx - fire.x, cy - fire.y);
        if (d < bd) { bd = d; best = { x: cx, y: cy, nx: F.nx, ny: F.ny, len }; }
      }
    }
    this.wall = best;
  }

  _placeRemains() {
    const w = this.game.world, r = this.rng;
    const names = FALLEN.slice();
    r.shuffle?.(names);
    let i = 0;
    const put = (f, region) => {
      if (i >= names.length) return;
      const cells = this._logicalCells(f, region);
      if (!cells.length) return;
      const dead = cells.filter((c) => this._deadEnd(f, c.lx, c.ly));
      const pool = dead.length && r.next() < 0.75 ? dead : cells;
      const c = pool[r.int(pool.length)];
      const pos = this._nearWall(f, c.lx, c.ly);
      const n = names[i++];
      this.remains.push({ id: 'f' + i, name: n.name, words: n.words, x: pos.x, y: pos.y, floor: f, rot: r.next() * Math.PI * 2, looted: false });
    };
    for (let s = 2; s <= 8; s++) put(FL.SURFACE, s);
    for (let s = 2; s <= 8; s += 2) put(FL.SURFACE, s);
    for (let k = 0; k < 3; k++) put(FL.UNDER, r.int(9));
    // mapa del total para el muro
    this.fallenTotal = this.remains.length;
    void w;
  }

  /** Punto junto a un muro de la celda lógica (los restos caen contra la pared). */
  _nearWall(f, lx, ly) {
    const r = this.rng;
    const opts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this._lg(f, lx + dx, ly + dy) === T.WALL) opts.push([dx, dy]);
    const cx = lx * DIL + DIL / 2, cy = ly * DIL + DIL / 2;
    if (!opts.length) return { x: cx + (r.next() - 0.5) * 2, y: cy + (r.next() - 0.5) * 2 };
    const [dx, dy] = opts[r.int(opts.length)];
    const along = (r.next() - 0.5) * 3;
    return { x: cx + dx * 1.9 + (dy ? along : 0), y: cy + dy * 1.9 + (dx ? along : 0) };
  }

  _placeTraps() {
    const r = this.rng, w = this.game.world;
    const used = new Set();
    const near = (f, lx, ly) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (used.has(`${f}:${lx + dx}:${ly + dy}`)) return true;
      return false;
    };
    const special = (f, lx, ly) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const t = this._lg(f, lx + dx, ly + dy);
        if (t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP || t === T.EXIT) return true;
      }
      return false;
    };
    const put = (f, region, kind) => {
      const cells = this._logicalCells(f, region).filter((c) => this._straight(f, c.lx, c.ly) && !special(f, c.lx, c.ly) && !near(f, c.lx, c.ly));
      if (!cells.length) return;
      const c = cells[r.int(cells.length)];
      used.add(`${f}:${c.lx}:${c.ly}`);
      const ax = this._straight(f, c.lx, c.ly);
      this.traps.push({
        kind, floor: f, x: c.lx * DIL + DIL / 2, y: c.ly * DIL + DIL / 2, ax, lx: c.lx, ly: c.ly,
        region, armed: true, open: false, spotted: kind === 'blade', disarmed: false,
        t: 0, fire: -1, phase: r.next() * 6.28, period: 2.2 + r.next() * 0.9, hitCd: 0,
      });
    };
    for (let s = 1; s <= 8; s++) {
      put(FL.SURFACE, s, 'darts');
      if (s >= 2) { put(FL.SURFACE, s, 'pit'); put(FL.SURFACE, s, r.next() < 0.6 ? 'blade' : 'darts'); }
    }
    for (let k = 0; k < 3; k++) put(FL.UNDER, r.int(9), 'darts');
    for (let k = 0; k < 2; k++) put(FL.UNDER, r.int(9), 'pit');
    for (let k = 0; k < 3; k++) put(FL.UNDER, r.int(9), 'blade');
    void w;
  }

  _placeBeetles() {
    const r = this.rng;
    const put = (f, region) => {
      const cells = this._logicalCells(f, region).filter((c) => this._straight(f, c.lx, c.ly));
      if (!cells.length) return;
      const c = cells[r.int(cells.length)];
      const ax = this._straight(f, c.lx, c.ly);
      const side = r.next() < 0.5 ? -1 : 1;
      // cara del muro lateral del pasillo
      const cx = c.lx * DIL + DIL / 2, cy = c.ly * DIL + DIL / 2;
      const b = ax === 'y'
        ? { x: cx + side * (DIL / 2 - 0.04), y: cy + (r.next() - 0.5) * 4, nx: -side, ny: 0, tx: 0, ty: 1 }
        : { x: cx + (r.next() - 0.5) * 4, y: cy + side * (DIL / 2 - 0.04), nx: 0, ny: -side, tx: 1, ty: 0 };
      this.beetles.push({ ...b, floor: f, h: 0.9 + r.next() * 1.8, vh: 0, dir: r.next() < 0.5 ? -1 : 1, alive: true, cd: 0, fleeT: 0, scanT: r.next() * 6, deadT: 0, region });
    };
    for (let s = 1; s <= 8; s++) { put(FL.SURFACE, s); put(FL.SURFACE, s); if (s > 3) put(FL.SURFACE, s); }
    for (let k = 0; k < 5; k++) put(FL.UNDER, this.rng.int(9));
  }

  /** El rastro de Edda: en el sector más lejano, de la entrada a sus restos. */
  _placeEdda() {
    const g = this.game, w = g.world, f = FL.SURFACE;
    const gb = w.blocks.find((b) => b.isGlade) || w.blocks[0];
    const gcx = (gb.x0 + gb.w / 2) / DIL, gcy = (gb.y0 + gb.h / 2) / DIL;
    let sector = 8, bd = -1;
    for (const b of w.blocks) {
      if (!b.sector) continue;
      const d = Math.hypot((b.x0 + b.w / 2) / DIL - gcx, (b.y0 + b.h / 2) / DIL - gcy);
      if (d > bd && b.sector !== (w.exit?.region)) { bd = d; sector = b.sector; }
    }
    this.edda = { sector, found: false };
    const cells = this._logicalCells(f, sector);
    if (!cells.length) return;
    // la entrada: la celda del sector más cercana al Área; el final: la más lejana a ella
    cells.sort((a, b) => Math.hypot(a.lx - gcx, a.ly - gcy) - Math.hypot(b.lx - gcx, b.ly - gcy));
    const start = cells[0];
    const path = this._bfsPath(f, start, sector);
    if (!path || path.length < 6) return;
    const end = path[path.length - 1];
    const pos = this._nearWall(f, end.lx, end.ly);
    this.remains.push({ id: 'edda', name: 'Edda', words: 'Junto a él, un martillo pequeño de herrero y una chapa con su nombre grabado a punzón: «EDDA · CORREDOR».', x: pos.x, y: pos.y, floor: f, rot: 1.2, looted: false, edda: true });
    this._eddaMarks(path);
  }

  _eddaMarks(path) {
    const f = FL.SURFACE;
    this.marks = this.marks.filter((m) => !m.edda);
    this.notes = this.notes.filter((n) => !n.edda);
    const N = path.length;
    for (let k = 0; k < 6; k++) {
      const i = Math.min(N - 2, Math.floor((k / 6) * (N - 1)));
      const c = path[i], nx = path[i + 1];
      const m = this._faceMark(f, c.lx, c.ly, nx.lx - c.lx, nx.ly - c.ly);
      if (m) this.marks.push({ ...m, edda: true, day: 0 });
    }
    EDDA_NOTES.forEach((text, j) => {
      const i = Math.min(N - 1, Math.floor(((j + 1) / 4) * (N - 1)) + 1);
      const c = path[i];
      this.notes.push({ x: c.lx * DIL + DIL / 2 + (this.rng.next() - 0.5) * 2, y: c.ly * DIL + DIL / 2 + (this.rng.next() - 0.5) * 2, floor: f, text, read: false, edda: true, n: j + 1 });
    });
  }

  /** Marca en un muro lateral de la celda, con la flecha hacia (dx,dy). */
  _faceMark(f, lx, ly, dx, dy) {
    const cx = lx * DIL + DIL / 2, cy = ly * DIL + DIL / 2;
    for (const [wx, wy] of [[dy, -dx], [-dy, dx], [-dx, -dy]]) {
      if (this._lg(f, lx + wx, ly + wy) !== T.WALL) continue;
      const nx = -wx, ny = -wy; // normal hacia el pasillo
      const tx = -ny, ty = nx;
      const side = Math.sign(dx * tx + dy * ty) || 1;
      return { x: cx + wx * (DIL / 2), y: cy + wy * (DIL / 2), floor: f, nx, ny, h: 1.55, side };
    }
    return null;
  }

  _bfsPath(f, start, region) {
    const w = this.game.world, LW = w.lw, LH = w.lh;
    const prev = new Int32Array(LW * LH).fill(-2);
    const dist = new Int32Array(LW * LH).fill(-1);
    const q = [start.ly * LW + start.lx];
    dist[q[0]] = 0; prev[q[0]] = -1;
    let far = q[0];
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % LW, y = (i / LW) | 0;
      if (dist[i] > dist[far]) far = i;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= LW || ny >= LH) continue;
        const j = ny * LW + nx;
        if (dist[j] >= 0 || w.lgrid[f][j] !== T.FLOOR || w.lregion[f][j] !== region) continue;
        dist[j] = dist[i] + 1; prev[j] = i; q.push(j);
      }
    }
    const out = [];
    for (let i = far; i >= 0; i = prev[i]) out.push({ lx: i % LW, ly: (i / LW) | 0 });
    return out.reverse();
  }

  /* ------------------------------------------------------------ guardar */

  save() {
    const strip = (a) => a.map((o) => ({ ...o }));
    return {
      remains: strip(this.remains), traps: strip(this.traps), beetles: strip(this.beetles),
      marks: strip(this.marks), notes: strip(this.notes), wall: this.wall, edda: this.edda,
      watchedT: this.watchedT, flags: { ...this.flags },
    };
  }

  load(d) {
    if (!d) return;
    for (const k of ['remains', 'traps', 'beetles', 'marks', 'notes']) if (Array.isArray(d[k])) this[k] = d[k];
    if (d.wall) this.wall = d.wall;
    if (d.edda) this.edda = d.edda;
    this.watchedT = d.watchedT || 0;
    this.flags = d.flags || {};
    for (const t of this.traps) { t.fire = -1; t.hitCd = 0; }
    this.version++;
  }

  /* ------------------------------------------------------------ cambios del Laberinto */

  /** Un sector cambió de forma: la tiza se pierde con los muros; lo que
      quedó dentro de un muro se recoloca y las trampas se rehacen. */
  onReshuffle(sector, rect) {
    const g = this.game, w = g.world, f = FL.SURFACE;
    const inR = (x, y) => x >= rect.x0 && y >= rect.y0 && x < rect.x0 + rect.w && y < rect.y0 + rect.h;
    const lostMarks = this.marks.filter((m) => m.floor === f && !m.edda && inR(m.x, m.y)).length;
    this.marks = this.marks.filter((m) => !(m.floor === f && !m.edda && inR(m.x, m.y)));
    for (const r of this.remains) {
      if (r.floor !== f || !inR(r.x, r.y)) continue;
      if (w.isBlocked(f, Math.floor(r.x), Math.floor(r.y))) { const c = w.nearestFloor(f, r.x, r.y); r.x = c.x; r.y = c.y; }
    }
    // trampas: las del sector se vuelven a colocar sobre el nuevo trazado
    const old = this.traps.filter((t) => t.floor === f && t.region === sector);
    this.traps = this.traps.filter((t) => !old.includes(t));
    const saved = this.rng; this.rng = makeRng((g.seed ^ (sector * 7919) ^ (g.dayCount * 104729)) >>> 0);
    const kinds = old.map((t) => t.kind);
    const used = new Set(this.traps.map((t) => `${t.floor}:${t.lx}:${t.ly}`));
    for (const kind of kinds) {
      const cells = this._logicalCells(f, sector).filter((c) => this._straight(f, c.lx, c.ly) && !used.has(`${f}:${c.lx}:${c.ly}`));
      if (!cells.length) continue;
      const c = cells[this.rng.int(cells.length)];
      used.add(`${f}:${c.lx}:${c.ly}`);
      this.traps.push({ kind, floor: f, x: c.lx * DIL + DIL / 2, y: c.ly * DIL + DIL / 2, ax: this._straight(f, c.lx, c.ly), lx: c.lx, ly: c.ly, region: sector, armed: true, open: false, spotted: kind === 'blade', disarmed: false, t: 0, fire: -1, phase: this.rng.next() * 6.28, period: 2.4, hitCd: 0 });
    }
    // escarabajos: vuelven a un muro del sector
    for (const b of this.beetles) {
      if (b.floor !== f || b.region !== sector || !b.alive) continue;
      const cells = this._logicalCells(f, sector).filter((c) => this._straight(f, c.lx, c.ly));
      if (!cells.length) continue;
      const c = cells[this.rng.int(cells.length)], ax = this._straight(f, c.lx, c.ly), cx = c.lx * DIL + 3, cy = c.ly * DIL + 3;
      Object.assign(b, ax === 'y' ? { x: cx + 2.96, y: cy, nx: -1, ny: 0, tx: 0, ty: 1 } : { x: cx, y: cy + 2.96, nx: 0, ny: -1, tx: 1, ty: 0 });
    }
    // el rastro de Edda se rehace si su sector cambió
    if (this.edda && this.edda.sector === sector && !this.edda.found) {
      const er = this.remains.find((x) => x.edda);
      const cells = this._logicalCells(f, sector);
      if (er && cells.length) {
        const gb = w.blocks.find((b) => b.isGlade) || w.blocks[0];
        const gcx = (gb.x0 + gb.w / 2) / DIL, gcy = (gb.y0 + gb.h / 2) / DIL;
        cells.sort((a, b) => Math.hypot(a.lx - gcx, a.ly - gcy) - Math.hypot(b.lx - gcx, b.ly - gcy));
        const path = this._bfsPath(f, cells[0], sector);
        if (path && path.length > 5) {
          const e = path[path.length - 1];
          const pos = this._nearWall(f, e.lx, e.ly);
          er.x = pos.x; er.y = pos.y;
          this._eddaMarks(path);
        }
      }
    }
    this.rng = saved;
    this.version++;
    if (lostMarks) g.toast?.(`✏ Tus ${lostMarks} marcas de tiza del Sector ${sector} han desaparecido con los muros`, 3);
  }

  /* ------------------------------------------------------------ tiza */

  /** Marca el muro que tienes delante con una flecha que apunta al Área. */
  chalk() {
    const g = this.game, p = g.player, w = g.world;
    if ((p.chalk || 0) <= 0) { g.toast('✏ No te queda tiza — Teo la vende en su puesto', 2); return false; }
    const dx = Math.cos(p.dir), dy = Math.sin(p.dir);
    let px = p.x, py = p.y, hit = null;
    for (let s = 0.1; s <= 3.6; s += 0.05) {
      const x = p.x + dx * s, y = p.y + dy * s;
      if (w.isBlocked(p.floor, Math.floor(x), Math.floor(y)) && w.typeAt(p.floor, Math.floor(x), Math.floor(y)) === T.WALL) {
        const cx = Math.floor(x), cy = Math.floor(y), pcx = Math.floor(px), pcy = Math.floor(py);
        if (cx !== pcx) hit = { x: cx > pcx ? cx : cx + 1, y, nx: cx > pcx ? -1 : 1, ny: 0 };
        else hit = { x, y: cy > pcy ? cy : cy + 1, nx: 0, ny: cy > pcy ? -1 : 1 };
        break;
      }
      px = x; py = y;
    }
    if (!hit) { g.toast('✏ Acércate a un muro y míralo para marcarlo', 1.6); return false; }
    // flecha hacia el Área (a lo largo del muro)
    const home = g.camp?.fire || w.spawn;
    const tx = -hit.ny, ty = hit.nx;
    let side = Math.sign((home.x - hit.x) * tx + (home.y - hit.y) * ty) || 1;
    if (p.floor === FL.UNDER) {
      // abajo apunta a la escotilla más cercana
      let best = null, bd = 1e9;
      for (const h of w.hatches || []) { const d = Math.hypot(h.x + 3 - hit.x, h.y + 3 - hit.y); if (d < bd) { bd = d; best = h; } }
      if (best) side = Math.sign((best.x + 3 - hit.x) * tx + (best.y + 3 - hit.y) * ty) || 1;
    }
    // no apilar marcas en el mismo sitio
    if (this.marks.some((m) => m.floor === p.floor && Math.hypot(m.x - hit.x, m.y - hit.y) < 0.9)) { g.toast('✏ Ya hay una marca ahí', 1.2); return false; }
    this.marks.push({ x: hit.x, y: hit.y, floor: p.floor, nx: hit.nx, ny: hit.ny, h: 1.35 + Math.min(0.5, Math.max(-0.4, p.pitch * 0.8)), side, day: g.dayCount || 0, region: w.regionAt(p.floor, p.x, p.y) });
    if (this.marks.length > 90) this.marks.splice(this.marks.findIndex((m) => !m.edda), 1);
    p.chalk--;
    g.audio?.chalk?.();
    this.version++;
    if (!this.flags.chalk1) { this.flags.chalk1 = true; g.progress?.discover('chalk1', '✏ Primera marca de tiza: la flecha apunta siempre hacia el Área. Si el sector se mueve de noche, se pierde.', 10); }
    else g.toast(`✏ Marca hecha · te quedan ${p.chalk}`, 1.2);
    return true;
  }

  /* ------------------------------------------------------------ actualización */

  update(dt) {
    const g = this.game, p = g.player;
    if (this.watchedT > 0) this.watchedT -= dt;
    this._updateBeetles(dt);
    this._updateTraps(dt);
    for (const d of this.darts) d.t += dt;
    this.darts = this.darts.filter((d) => d.t < d.life);
    // notas y marcas de Edda
    for (const n of this.notes) {
      if (n.read || n.floor !== p.floor) continue;
      if (Math.hypot(n.x - p.x, n.y - p.y) < 1.7) {
        n.read = true;
        g.audio?.paper?.() ?? g.audio?.pickup?.();
        g.toast(`📜 Nota de Edda (${n.n}/3): ${n.text}`, 7);
        g.progress?.addDiary(`📜 Edda (${n.n}/3): ${n.text}`);
        g.progress?.gainXp(15, 'nota de Edda');
        this.version++;
      }
    }
    if (!this.flags.eddaMark && p.floor === FL.SURFACE) {
      for (const m of this.marks) {
        if (!m.edda) continue;
        if (Math.hypot(m.x - p.x, m.y - p.y) < 7 && g.world.hasLineOfSight(p.floor, p.x, p.y, m.x + m.nx * 0.5, m.y + m.ny * 0.5, 8)) {
          this.flags.eddaMark = true;
          g.progress?.discover('eddaMark', '🔵 Una E y una flecha en tiza azul, ya medio borradas. Alguien marcó este camino hace mucho. ¿Edda, el hermano de Brann? Síguelas.', 20);
          break;
        }
      }
    }
    // trampas: se ven si vas con cuidado (andando o agachado) o con la linterna encima
    for (const t of this.traps) {
      if (t.spotted || t.floor !== p.floor || t.disarmed) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      const careful = p.crouch || !p.running;
      const beam = p.flashOn && p.battery > 0 && d < 7 && ((t.x - p.x) * Math.cos(p.dir) + (t.y - p.y) * Math.sin(p.dir)) / (d || 1) > 0.85;
      if ((careful && d < 3.4) || beam) {
        t.spotted = true; this.version++;
        if (!this.flags['spot_' + t.kind]) {
          this.flags['spot_' + t.kind] = true;
          const tx = { darts: '⚠ Esa losa es más lisa que las demás… una trampa de dardos. Agáchate para cruzar, o agachado pulsa ⚡ para desmontarla (da hierro).', pit: '⚠ El suelo suena hueco: ramas tapando un foso. Agachado pasas por el borde; corriendo, te caes. Atrae a un Griever y caerá él.' };
          if (tx[t.kind]) g.toast(tx[t.kind], 5.5);
        } else g.toast(t.kind === 'pit' ? '⚠ Foso tapado' : '⚠ Losa trampa', 1.4);
      }
    }
  }

  _hurtGriever(gr, dmg, fx, fy, stun) {
    const g = this.game;
    const killed = gr.takeHit(dmg, fx, fy, g.world, stun, 0.5);
    g.combat?.splatter(gr.x, gr.y, 1.2, fx, fy, killed ? 20 : 8);
    g.audio?.hit?.();
    if (killed) {
      g.kills++; g.audio?.gdie?.();
      g.toast('☠ ¡Una trampa del Laberinto ha acabado con un Griever!', 2.4);
      g.onKill?.(gr);
      g.progress?.discover('trapkill', '🪤 Has usado una trampa del Laberinto contra un Griever. CRUEL no lo había previsto.', 40);
    }
    return killed;
  }

  _updateTraps(dt) {
    const g = this.game, p = g.player, now = g.time || 0;
    for (const t of this.traps) {
      if (t.hitCd > 0) t.hitCd -= dt;
      const dist = Math.hypot(t.x - p.x, t.y - p.y);
      if (dist > 70 && t.fire < 0) continue;
      const along = (o) => (t.ax === 'x' ? o.x - t.x : o.y - t.y);
      const cross = (o) => (t.ax === 'x' ? o.y - t.y : o.x - t.x);
      if (t.kind === 'darts') {
        if (t.disarmed) continue;
        if (t.fire >= 0) {
          t.fire += dt;
          if (t.fire >= 0.38 && !t.shot) {
            t.shot = true;
            g.audio?.darts?.();
            // dardos de ambos muros, a la altura de la cintura
            for (let k = 0; k < 6; k++) this.darts.push({ floor: t.floor, t: 0, life: 0.32, ax: t.ax, x: t.x, y: t.y, a: (k - 2.5) * 0.45, side: k % 2 ? 1 : -1, h: 0.8 + (k % 3) * 0.3 });
            if (p.floor === t.floor && Math.abs(along(p)) < 1.5 && Math.abs(cross(p)) < 3) {
              if (g.combat?.invulnerable) g.onDodged?.(null);
              else { g.damagePlayer(16, t.ax === 'x' ? 0 : 1, t.ax === 'x' ? 1 : 0, 0.5, { x: t.x, y: t.y }); g.toast('🎯 ¡Dardos! Pisaste una losa trampa', 1.8); }
            }
            for (const gr of g.grievers) {
              if (!gr.active || gr.floor !== t.floor) continue;
              if (Math.abs(along(gr)) < 1.7 && Math.abs(cross(gr)) < 3.2) this._hurtGriever(gr, 32, t.x, t.y, 0.6);
            }
          }
          if (t.fire > 5) { t.fire = -1; t.shot = false; }
          continue;
        }
        const onPlate = (o) => Math.abs(o.x - t.x) < 1.15 && Math.abs(o.y - t.y) < 1.15;
        let trig = false;
        if (p.floor === t.floor && p.health > 0 && onPlate(p) && !p.crouch) trig = true;
        for (const gr of g.grievers) if (gr.active && gr.floor === t.floor && onPlate(gr)) { trig = true; break; }
        if (trig) { t.fire = 0; t.spotted = true; g.audio?.trapClick?.(); this.version++; }
      } else if (t.kind === 'pit') {
        const inPit = (o, r) => Math.hypot(o.x - t.x, o.y - t.y) < r;
        if (p.floor === t.floor && p.health > 0 && !(p.stuckT > 0) && inPit(p, 1.0) && (t.open || !p.crouch)) {
          const first = !t.open;
          t.open = true; t.spotted = true; this.version++;
          if (g.combat?.invulnerable && !first) continue;
          p.stuckT = first ? 1.3 : 0.8;
          g.damagePlayer(first ? 22 : 9, 0, 0, 0, { x: t.x, y: t.y + 0.1 });
          g.audio?.pitFall?.();
          g.toast(first ? '🕳 ¡El suelo cede! Caes en un foso con pinchos' : '🕳 Vuelves a caer en el foso', 2);
          // sales por el borde más cercano
          const a = Math.atan2(p.y - t.y, p.x - t.x) || 0;
          const c = g.world.nearestFloor(p.floor, t.x + Math.cos(a) * 1.4, t.y + Math.sin(a) * 1.4);
          p.x = c.x; p.y = c.y;
        }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== t.floor || gr.pitT > 0) continue;
          if (inPit(gr, 1.1)) {
            gr.pitT = 4; t.open = true; t.spotted = true; this.version++;
            gr.stun = Math.max(gr.stun, 2.2);
            g.audio?.pitFall?.();
            if (Math.hypot(gr.x - p.x, gr.y - p.y) < 30) g.toast('🕳 ¡Un Griever ha caído en el foso!', 1.8);
            this._hurtGriever(gr, 45, t.x, t.y + 0.1, 0.2);
          }
        }
        for (const gr of g.grievers) if (gr.pitT > 0) gr.pitT -= dt;
      } else if (t.kind === 'blade') {
        // la cuchilla barre de muro a muro (perpendicular al pasillo)
        // pivote en lo alto (abajo, el techo de los túneles es más bajo)
        const H = t.floor === FL.UNDER ? 3.25 : 4.6, L = H - 1.15, A = t.floor === FL.UNDER ? 1.32 : 1.15;
        const ang = Math.sin(now * (6.283 / t.period) + t.phase) * A;
        t.ang = ang; t.H = H; t.L = L;
        const pos = Math.sin(ang) * L, low = H - Math.cos(ang) * L; // altura del filo
        if (dist < 16 && Math.abs(ang) < 0.12 && !(t.swishT > 0)) { t.swishT = 0.5; g.audio?.swish?.(Math.max(0.2, 1 - dist / 16)); }
        if (t.swishT > 0) t.swishT -= dt;
        if (low > 1.9) continue;
        if (p.floor === t.floor && p.health > 0 && t.hitCd <= 0 && Math.abs(along(p)) < 0.55 && Math.abs(cross(p) - pos) < 0.75) {
          t.hitCd = 0.9;
          if (g.combat?.invulnerable) g.onDodged?.(null);
          else {
            const sx = Math.cos(ang) * Math.sign(Math.cos(now * (6.283 / t.period) + t.phase));
            g.damagePlayer(24, t.ax === 'x' ? 0 : sx, t.ax === 'x' ? sx : 0, 1.6, { x: t.x, y: t.y });
            g.toast('🪓 ¡La cuchilla! Cruza justo cuando pase de largo', 1.8);
          }
        }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== t.floor || gr.bladeCd > (g.time || 0)) continue;
          if (Math.abs(along(gr)) < 0.9 && Math.abs(cross(gr) - pos) < 1.1) { gr.bladeCd = (g.time || 0) + 1; this._hurtGriever(gr, 40, t.x, t.y, 0.5); }
        }
      }
    }
  }

  _updateBeetles(dt) {
    const g = this.game, p = g.player, w = g.world;
    for (const b of this.beetles) {
      if (!b.alive) { b.deadT += dt; continue; }
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d > 80) continue;
      if (b.cd > 0) b.cd -= dt;
      b.scanT += dt;
      // avanza por el muro; da la vuelta al acabarse el muro
      const sp = (b.fleeT > 0 ? 4.2 : 1.1) * dt;
      if (b.fleeT > 0) b.fleeT -= dt;
      else if (Math.random() < dt * 0.25) b.dir = -b.dir;
      const nx = b.x + b.tx * b.dir * sp, ny = b.y + b.ty * b.dir * sp;
      const fx = nx + b.nx * 0.5, fy = ny + b.ny * 0.5, wx = nx - b.nx * 0.5, wy = ny - b.ny * 0.5;
      if (!w.isBlocked(b.floor, Math.floor(fx), Math.floor(fy)) && w.isBlocked(b.floor, Math.floor(wx), Math.floor(wy))) { b.x = nx; b.y = ny; }
      else b.dir = -b.dir;
      b.vh += (Math.random() - 0.5) * dt * 2;
      b.vh *= 0.97;
      b.h = xclamp(b.h + b.vh * dt, 0.5, 3.2);
      if (b.h <= 0.5 || b.h >= 3.2) b.vh = -b.vh;
      // ¿te ve?
      if (b.floor !== p.floor || p.health <= 0 || b.cd > 0) continue;
      const dark = g.isNight || p.floor === FL.UNDER;
      let R = dark ? (p.flashOn && p.battery > 0 ? 12 : 6) : 10;
      if (p.crouch && !p.moving) R *= 0.35; else if (p.crouch) R *= 0.6;
      if (d < R && w.hasLineOfSight(b.floor, b.x + b.nx * 0.6, b.y + b.ny * 0.6, p.x, p.y, R + 1)) {
        b.cd = 30; b.fleeT = 3;
        b.dir = Math.sign((b.x - p.x) * b.tx + (b.y - p.y) * b.ty) || 1;
        g.audio?.beep?.();
        let n = 0;
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== b.floor || gr.state === 1) continue;
          if (Math.hypot(gr.x - p.x, gr.y - p.y) < 55) { gr.state = 2; gr.lastX = p.x; gr.lastY = p.y; gr.alertTimer = 0; n++; }
        }
        if (n) g.toast(`🪲 ¡Un escarabajo de CRUEL te ha visto! ${n > 1 ? n + ' Grievers vienen' : 'Un Griever viene'} hacia aquí`, 3);
        else { this.watchedT = 240; g.toast('🪲 Un escarabajo de CRUEL te ha visto… esta noche sabrán dónde buscarte', 3.2); }
        if (!this.flags.beetle1) { this.flags.beetle1 = true; g.progress?.discover('beetle1', '🪲 Los escarabajos-cuchilla de CRUEL vigilan el Laberinto. Ojo rojo, CRUEL en el lomo. Rómpelos (dan circuitos) o pasa agachado.', 20); }
      }
    }
  }

  /** Golpe cuerpo a cuerpo: ¿aplasta un escarabajo? */
  meleeHit(reach, arc) {
    const g = this.game, p = g.player;
    const ad = p.atk && p.atkDir != null ? p.atkDir : (p.body ?? p.dir);   // M4.1: el golpe en curso, si no el cuerpo
    const fx = Math.cos(ad), fy = Math.sin(ad);
    let hit = false;
    for (const b of this.beetles) {
      if (!b.alive || b.floor !== p.floor || b.h > 2.6) continue;
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
      if (d > reach + 0.6) continue;
      if (d > 1 && Math.acos(xclamp((dx * fx + dy * fy) / d, -1, 1)) > arc + 0.2) continue;
      this.killBeetle(b); hit = true;
    }
    return hit;
  }

  /** Flecha en vuelo: ¿atraviesa un escarabajo? */
  arrowHit(a) {
    for (const b of this.beetles) {
      if (!b.alive || b.floor !== a.floor) continue;
      if (Math.hypot(b.x + b.nx * 0.1 - a.x, b.y + b.ny * 0.1 - a.y) < 0.55 && Math.abs(b.h - a.h) < 0.5) { this.killBeetle(b); return true; }
    }
    return false;
  }

  killBeetle(b) {
    const g = this.game, p = g.player;
    b.alive = false; b.deadT = 0;
    p.mats.circuito = (p.mats.circuito || 0) + 1;
    g.audio?.crunch?.();
    g.combat?.sparkBurst(b.x + b.nx * 0.2, b.y + b.ny * 0.2, b.h, b.floor, 10, 0xff4030);
    g.toast(`🪲 Escarabajo destrozado · +1 ${MATS.circuito.icon} circuito`, 1.8);
    g.progress?.gainXp(8, '');
    this.version++;
  }

  /* ------------------------------------------------------------ interacción */

  _nearRemains(p, r = 2.1) {
    let best = null, bd = r;
    for (const x of this.remains) {
      if (x.looted || x.floor !== p.floor) continue;
      const d = Math.hypot(x.x - p.x, x.y - p.y);
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }

  _nearPlate(p) {
    return this.traps.find((t) => t.kind === 'darts' && !t.disarmed && t.spotted && t.floor === p.floor && t.fire < 0 && Math.hypot(t.x - p.x, t.y - p.y) < 2.4);
  }

  _nearWallOfNames(p) {
    const W = this.wall;
    return W && p.floor === FL.SURFACE && Math.hypot(W.x + W.nx * 2 - p.x, W.y + W.ny * 2 - p.y) < 5.5 ? W : null;
  }

  hint(p) {
    const r = this._nearRemains(p);
    if (r) return `Pulsa ⚡ para registrar los restos${r.edda ? ' de Edda' : ` de ${r.name}`}`;
    const t = this._nearPlate(p);
    if (t) return p.crouch ? 'Pulsa ⚡ para desmontar la losa trampa' : 'Losa trampa · agáchate y pulsa ⚡ para desmontarla';
    if (this._nearWallOfNames(p)) return 'Pulsa ⚡ para leer el Muro de los Nombres';
    return '';
  }

  /** Devuelve true si ha hecho algo. */
  interact() {
    const g = this.game, p = g.player;
    const r = this._nearRemains(p);
    if (r) { this.loot(r); return true; }
    const t = this._nearPlate(p);
    if (t) {
      if (!p.crouch) {
        t.fire = 0; g.audio?.trapClick?.();
        g.toast('⚠ ¡Clic! Tenías que agacharte antes de tocarla…', 2);
        return true;
      }
      t.disarmed = true; t.armed = false; this.version++;
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      p.mats.hierro = (p.mats.hierro || 0) + n;
      g.audio?.clank?.();
      g.toast(`🔧 Trampa desmontada · +${n} ${MATS.hierro.icon} hierro`, 2);
      g.progress?.gainXp(12, 'trampa desmontada');
      g.progress?.discover('disarm1', '🔧 Has desmontado tu primera trampa. El hierro de CRUEL vale mucho en la forja de Brann.', 15);
      return true;
    }
    if (this._nearWallOfNames(p)) { this.readWall(); return true; }
    return false;
  }

  loot(r) {
    const g = this.game, p = g.player;
    r.looted = true; this.version++;
    const got = [];
    const add = (k, n) => { if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${MATS[k].icon}${n}`); } };
    if (r.edda) {
      p.eddaTag = true; this.edda && (this.edda.found = true);
      add('hierro', 3); add('cuero', 2);
      g.audio?.code?.();
      g.toast(`🔵 Edda. ${r.words} Llévale la chapa a Brann.`, 7);
      g.progress?.addDiary('🔵 Has encontrado a Edda, el hermano de Brann. Llevas su chapa y su martillo.');
      g.progress?.discover('edda', '🔵 Encontraste a Edda, el corredor anterior. Brann tiene que saberlo.', 60);
      return;
    }
    add('cuero', 1 + (Math.random() < 0.6 ? 1 : 0));
    add('hierro', Math.random() < 0.55 ? 1 + (Math.random() < 0.3 ? 1 : 0) : 0);
    const coins = coinGain(g, 4 + ((Math.random() * 7) | 0)); // E2: según la dificultad
    p.coins += coins; got.push(`⚙${coins}`);
    if (p.weapons.includes('bow') && Math.random() < 0.5) { const n = 2 + ((Math.random() * 3) | 0); p.arrows = Math.min(60, p.arrows + n); got.push(`➶${n}`); }
    if (Math.random() < 0.25 && g.addToBag('medkit')) got.push('✚');
    if ((p.chalk || 0) < 3 && Math.random() < 0.4) { p.chalk = (p.chalk || 0) + 2; got.push('✏2'); }
    // M6A: a veces, su arma o una pieza de su equipo (src/loot.js)
    const gt = rollLootAt(g, 'remains', r.floor, r.x, r.y, { biome: g.world?.biomeAt?.(r.floor, r.x, r.y)?.id || g.world?.biomeAt?.(r.floor, r.x, r.y) });
    if (gt) got.push(`🗡 ${gt}`);
    g.audio?.pickup?.();
    const found = this.remains.filter((x) => x.looted && !x.edda).length;
    g.toast(`✝ ${r.name}, corredor. ${r.words}  (${got.join(' ')})`, 6.5);
    g.progress?.addDiary(`✝ Restos de ${r.name}: ${r.words}`);
    g.progress?.gainXp(20, `restos de ${r.name}`);
    if (found === 1) g.progress?.discover('fallen1', '✝ Los Caídos: corredores que no volvieron. Su nombre está en el Muro del Área, a la espera de que alguien lo tache.', 20);
    if (found === this.remains.filter((x) => !x.edda).length) g.progress?.discover('fallenAll', '✝ Has encontrado a todos los Caídos. Sus nombres ya pueden descansar.', 120);
  }

  /** Nombres del muro: [{name, state: 'alive'|'dead'|'missing'|'you'}]. */
  wallNames() {
    const g = this.game, out = [];
    for (const n of FIRST_FOUR) out.push({ name: n, state: 'alive' });
    if (g.companion) out.push({ name: 'Ilan', state: g.companion.dead ? 'dead' : 'alive' }); // V19
    out.push({ name: 'Edda', state: this.edda?.found ? 'dead' : 'missing' });
    for (const r of this.remains) if (!r.edda) out.push({ name: r.name, state: r.looted ? 'dead' : 'missing' });
    for (const n of WALL_EXTRA) out.push({ name: n, state: 'dead' });
    while (out.length < 39) out.push({ name: '—', state: 'dead' });
    out.push({ name: g.runName || 'Tú', state: 'you' });
    return out;
  }

  readWall() {
    const g = this.game, names = this.wallNames();
    const missing = names.filter((n) => n.state === 'missing').map((n) => n.name);
    const dead = names.filter((n) => n.state === 'dead').length;
    g.audio?.click?.();
    g.toast(`🪨 EL MURO DE LOS NOMBRES — ${names.length} nombres grabados a cuchillo. ${dead} tachados. Sin tachar, porque nadie los encontró: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? '…' : ''}. Abajo del todo, recién grabado: «${g.runName || 'tú'}».`, 8);
    if (!this.flags.wall) { this.flags.wall = true; g.progress?.addDiary('🪨 El Muro de los Nombres: cada corredor graba su nombre al llegar. Se tachan cuando no vuelven. Encuentra a los Caídos para que descansen.'); }
  }

  /* ------------------------------------------------------------ mapa */

  drawMap(ctx, game, toX, toY, cell, seen, f, full, WW) {
    const p = game.player, rec = !!p.upgrades?.receiver;
    const sz = Math.max(full ? 13 : 8, cell * 1.9);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const glyph = (gl, col, x, y, s = sz) => {
      ctx.font = `700 ${s}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255,245,220,0.7)'; ctx.fillText(gl, toX(x) + 0.6, toY(y) + 0.6);
      ctx.fillStyle = col; ctx.fillText(gl, toX(x), toY(y));
    };
    const known = (x, y) => seen[Math.floor(y) * WW + Math.floor(x)];
    for (const m of this.marks) {
      if (m.floor !== f || !known(m.x + m.nx * 0.5, m.y + m.ny * 0.5)) continue;
      glyph(m.edda ? 'E' : '✓', m.edda ? '#1f4f9a' : '#5a5148', m.x + m.nx * 0.9, m.y + m.ny * 0.9, sz * (m.edda ? 1 : 0.85));
    }
    for (const r of this.remains) {
      if (r.floor !== f || !(r.looted || known(r.x, r.y))) continue;
      glyph(r.looted ? '✝' : '☩', r.edda ? '#1f4f9a' : (r.looted ? '#6a6058' : '#3a2a1a'), r.x, r.y);
    }
    for (const t of this.traps) {
      if (t.floor !== f) continue;
      if (!(t.spotted || rec) || (!known(t.x, t.y) && !rec)) continue;
      glyph(t.disarmed ? '·' : t.kind === 'pit' ? (t.open ? '◍' : '⚠') : t.kind === 'blade' ? '⚔' : '⚠', t.disarmed ? '#7a7066' : '#a3200f', t.x, t.y);
    }
    if (rec) for (const b of this.beetles) {
      if (!b.alive || b.floor !== f || Math.hypot(b.x - p.x, b.y - p.y) > 60) continue;
      glyph('✱', '#b0180c', b.x, b.y, sz * 0.9);
    }
    for (const n of this.notes) if (n.floor === f && n.read) glyph('✉', '#1f4f9a', n.x, n.y, sz * 0.8);
    if (f === 0 && this.wall && full) glyph('▦', '#3a2a1a', this.wall.x + this.wall.nx, this.wall.y + this.wall.ny);
    ctx.textBaseline = 'alphabetic';
  }
}
