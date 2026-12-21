/* =============================================================
   Misión 4A — Capa lógica de los biomas (ADR-014).

   Sin three.js ni DOM: la usan el juego (colisiones, velocidad, pasos),
   el render (qué dibujar en cada bloque) y el audio (mezcla por bioma).

   · TERRENO. En los sectores con agua (pantano, cavernas) cada celda es
     seca, agua somera, barro o «camino seco». Los caminos secos unen SIEMPRE
     todas las entradas y los puntos de interés del sector (BFS), así que el
     pantano no es una penalización constante: hay rutas por las pasarelas.
   · ACCESORIOS. Cada bloque de 32×32 celdas se calcula al pedirlo (perezoso)
     con un azar propio por bloque: el resultado no depende del orden en que
     se pidan los bloques (cooperativo: todos los clientes ven lo mismo).
   · OBSTÁCULOS. Los accesorios grandes (árboles, columnas, estatuas…) llevan
     un círculo de colisión. Nunca en la Región 1, nunca cerca de una
     entrada, palanca, cofre, escotilla o punto de aparición, y siempre
     pegados a los muros o en salas abiertas: no cierran ningún paso.
   · INFLUENCIA. Peso de cada bioma alrededor de un punto (radio 24 u) para
     mezclar niebla, luz, sonido y para las transiciones del vestido.

   El azar del mundo (world.js / worldx.js) NO se toca: todo sale de hashes
   de la semilla (ADR-004).
   ============================================================= */
import { BIOME_CATALOG, TILES, DRESS_KINDS } from './data/biomes.js';

const CH = 32;              // celdas por bloque
const COARSE = 4;           // celda de la rejilla de influencia (u)
const INF_R = 24;           // radio de influencia (u)
export const TERRAIN = { DRY: 0, WATER: 1, MUD: 2, PATH: 3 };
const CAT_IDS = Object.keys(BIOME_CATALOG);
const CAT_IDX = new Map(CAT_IDS.map((id, i) => [id, i]));
const TILE_CAT = TILES.map((t) => CAT_IDX.get(t.biome) ?? 255);
// cuánto apaga cada bioma vecino la vegetación del propio (transiciones)
const DAMP = { fortaleza: 0.8, cavernas: 0.5, ruinas: 0.25, pantano: 0.15, bosque: 0.1 };
// EXP-01B: biomas que se visten con las reglas de otro (+ sus piezas propias al final, con azar aparte)
const DRESS_AS = Object.fromEntries(Object.values(BIOME_CATALOG).filter((b) => b.dressAs).map((b) => [b.id, b.dressAs]));
const EXTRA_RULES = new Map(Object.values(BIOME_CATALOG).filter((b) => b.dressExtra).map((b) => [b.id, [...(b.dressAs ? BIOME_CATALOG[b.dressAs] : b).dress, ...b.dressExtra.map((r) => ({ ...r, extra: true }))]]));
// separación respecto al muro de cada accesorio pegado a él (u)
const OFF = { roots: 0.08, fern: 0.3, rubble: 0.35, fallenColumn: 0.75, altar: 0.65, stalagmite: 0.5, crystal: 0.22, weaponRack: 0.28, armorPile: 0.55, bush: 0.55 };
// escala [min, max] por tipo
const SCALE = { tree: [0.85, 1.35], deadTree: [0.8, 1.3], bush: [0.7, 1.2], fern: [0.8, 1.4], roots: [0.7, 1.3], leaves: [0.7, 1.4], reeds: [0.7, 1.3],
  column: [0.9, 1.15], fallenColumn: [0.8, 1.1], statue: [0.95, 1.15], stalagmite: [0.5, 1.4], stalactite: [0.5, 1.5], crystal: [0.6, 1.4], ceilRock: [0.8, 1.6],
  brazier: [0.95, 1.1], rubble: [0.6, 1.3], sunkenStone: [0.7, 1.3] };

/* ---------------------------------------------------------- azar propio */
function hash32(a, b, c) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Ruido de valor suave (0..1) con rejilla de `cell` u. */
function vnoise(seed, x, y, cell) {
  const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
  const h = (i, j) => hash32(seed, x0 + i, y0 + j) / 4294967296;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sy) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sy;
}

/* ---------------------------------------------------------- la capa */
export class BiomeLayer {
  constructor(w, K) {
    this.w = w; this.T = K.T; this.FL = K.FL;
    this.seed = hash32(w.seed >>> 0, 0x4d34, 0xb10e);
    const W = w.W, H = w.H, N = W * H;
    // M4B: la capa de biomas ve el mundo SIN las salas secretas de la
    // exploración (ADR-015): sus celdas y bocas cuentan como muro, así el
    // terreno, el vestido y los obstáculos son exactamente los de la M4A.
    this.grid = [w.grid[0], w.grid[1]];
    const ex = w.ex;
    if (ex?.mask) for (let f = 0; f < 2; f++) {
      const m = ex.mask[f];
      if (!m.some((v) => v)) continue;
      const g = w.grid[f].slice();
      for (let i = 0; i < N; i++) if (m[i]) g[i] = K.T.WALL;
      this.grid[f] = g;
    }
    this.nx = Math.ceil(W / CH); this.ny = Math.ceil(H / CH);
    this.r1 = w.r1 || { x0: 0, y0: 0, x1: W, y1: H };
    this.terrain = [new Uint8Array(N), new Uint8Array(N)];
    this.clear = [new Uint8Array(N), new Uint8Array(N)];   // 1 = no poner obstáculos aquí
    this.chunks = new Map();
    this.cw = Math.ceil(W / COARSE); this.chh = Math.ceil(H / COARSE);
    this.coarse = [new Uint8Array(this.cw * this.chh), new Uint8Array(this.cw * this.chh)];
    this.infCache = [new Map(), new Map()];
    this.stats = { chunks: 0, props: 0, blockers: 0, ms: 0 };
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    this._buildCoarse();
    this._buildClear();
    this._buildTerrain();
    this.buildMs = (typeof performance !== 'undefined' ? performance : Date).now() - t0;
  }

  /* ---------------- consultas */
  catAt(f, x, y) {
    const w = this.w, cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= w.W || cy >= w.H) return null;
    return BIOME_CATALOG[TILES[w.biome[f][cy * w.W + cx]]?.biome] || null;
  }
  terrainAt(f, x, y) {
    const w = this.w, cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= w.W || cy >= w.H) return 0;
    return this.terrain[f][cy * w.W + cx];
  }
  /** Multiplicador de velocidad del suelo (agua y barro frenan; caminos no). */
  slowAt(f, x, y) {
    const t = this.terrainAt(f, x, y);
    if (t === TERRAIN.WATER || t === TERRAIN.MUD) {
      const b = this.catAt(f, x, y), wa = b?.water || {};
      return t === TERRAIN.WATER ? (wa.slowWater ?? 0.85) : (wa.slowMud ?? 0.9);
    }
    return 1;
  }
  /** Superficie para los pasos (o null = la de siempre). */
  surfaceAt(f, x, y) {
    const t = this.terrainAt(f, x, y);
    if (t === TERRAIN.WATER) return 'water';
    if (t === TERRAIN.MUD) return 'dirt';
    if (t === TERRAIN.PATH) return this._nearWater(f, Math.floor(x), Math.floor(y)) ? 'wood' : null;
    const tile = TILES[this.w.biome[f][Math.floor(y) * this.w.W + Math.floor(x)]];
    return tile?.surface && tile.id >= 6 ? tile.surface : null;
  }

  /** Pesos de los biomas alrededor de (x, y): [{ id, w }], el propio primero (w = 1). */
  influence(f, x, y) {
    const ci = Math.floor(x / COARSE), cj = Math.floor(y / COARSE);
    if (ci < 0 || cj < 0 || ci >= this.cw || cj >= this.chh) return [];
    const key = cj * this.cw + ci, cache = this.infCache[f];
    let r = cache.get(key);
    if (r) return r;
    const C = this.coarse[f], own = C[key];
    const best = new Map();
    const R = Math.ceil(INF_R / COARSE);
    // EXP-01B: la R3 no influye en la R1+R2 (ni al revés): cada lado del viejo borde, lo suyo
    const b2 = this.w.r2b ? this.w.r2b.W : Infinity, inOld = ci * COARSE < b2;
    for (let dj = -R; dj <= R; dj++) {
      const j = cj + dj; if (j < 0 || j >= this.chh) continue;
      for (let di = -R; di <= R; di++) {
        const i = ci + di; if (i < 0 || i >= this.cw) continue;
        if ((i * COARSE < b2) !== inOld) continue;
        const b = C[j * this.cw + i];
        if (b === own || b === 255) continue;
        const d = Math.hypot(di, dj) * COARSE;
        if (d >= INF_R) continue;
        const v = 0.5 * (1 - d / INF_R);
        if (v > (best.get(b) || 0)) best.set(b, v);
      }
    }
    r = own === 255 ? [] : [{ id: CAT_IDS[own], w: 1 }];
    for (const [b, v] of [...best].sort((a, b2) => b2[1] - a[1])) r.push({ id: CAT_IDS[b], w: v });
    if (cache.size > 6000) cache.clear();
    cache.set(key, r);
    return r;
  }

  /** EXP-01: reserva un círculo sin obstáculos (delante de la boca de un
      espacio interior, tallado después de esta capa). Los bloques ya
      colocados que lo tocan se rehacen (deterministas) respetándolo. */
  reserve(f, x, y, r) {
    const W = this.w.W, C = this.clear[f];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = Math.floor(x) + dx, yy = Math.floor(y) + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < this.w.H && dx * dx + dy * dy <= r * r) C[yy * W + xx] = 1;
    }
    const ix0 = Math.floor((x - r - 2) / CH), ix1 = Math.floor((x + r + 2) / CH), iy0 = Math.floor((y - r - 2) / CH), iy1 = Math.floor((y + r + 2) / CH);
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) this.chunks.delete((f * this.ny + iy) * this.nx + ix);
  }

  /** ¿Choca un círculo con algún obstáculo de la capa? (nunca en la Región 1) */
  blocked(f, x, y, r) {
    const R1 = this.r1;
    if (x + r < R1.x1 && y + r < R1.y1 && x - r >= R1.x0 && y - r >= R1.y0) return false;
    const ix0 = Math.floor((x - r - 1) / CH), ix1 = Math.floor((x + r + 1) / CH), iy0 = Math.floor((y - r - 1) / CH), iy1 = Math.floor((y + r + 1) / CH);
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      if (ix < 0 || iy < 0 || ix >= this.nx || iy >= this.ny) continue;
      const c = this.chunk(f, ix, iy);
      for (const b of c.blockers) { const dx = x - b.x, dy = y - b.y, rr = r + b.r; if (dx * dx + dy * dy < rr * rr) return true; }
    }
    return false;
  }

  /** Obstáculo más cercano delante de un círculo que avanza en (dx, dy) (para rodearlo). */
  blockerAhead(f, x, y, dx, dy, r, look) {
    const R1 = this.r1;
    if (x - look > R1.x0 && y - look > R1.y0 && x + look < R1.x1 && y + look < R1.y1) return null;
    const ix0 = Math.floor((x - look - 2) / CH), ix1 = Math.floor((x + look + 2) / CH), iy0 = Math.floor((y - look - 2) / CH), iy1 = Math.floor((y + look + 2) / CH);
    let best = null, bd = Infinity;
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      if (ix < 0 || iy < 0 || ix >= this.nx || iy >= this.ny) continue;
      for (const b of this.chunk(f, ix, iy).blockers) {
        const bx = b.x - x, by = b.y - y, along = bx * dx + by * dy;
        if (along <= 0 || along > look + b.r) continue;          // detrás o lejos
        const lat = Math.abs(bx * -dy + by * dx);
        if (lat >= r + b.r + 0.15) continue;                      // no está en el camino
        if (along < bd) { bd = along; best = b; }
      }
    }
    return best;
  }

  /** Accesorios de un bloque (se calcula una vez; los de la R1 se rehacen si sus muros se mueven). */
  chunk(f, ix, iy) {
    const key = (f * this.ny + iy) * this.nx + ix;
    let c = this.chunks.get(key);
    const touchesR1 = ix * CH < this.r1.x1 && iy * CH < this.r1.y1;
    const ver = touchesR1 ? (this.w.version || 0) : 0;
    if (c && c.ver === ver) return c;
    c = this._place(f, ix, iy);
    c.ver = ver; c.key = key;
    this.chunks.set(key, c);
    return c;
  }

  /* ---------------- construcción */
  _buildCoarse() {
    const w = this.w;
    for (let f = 0; f < 2; f++) {
      const B = w.biome[f], C = this.coarse[f];
      for (let j = 0; j < this.chh; j++) for (let i = 0; i < this.cw; i++) {
        // EXP-01B: lo que empieza dentro de la R1+R2 se mide como antes de la R3 (su borde)
        const xMax = w.r2b && i * COARSE < w.r2b.W ? w.r2b.W : w.W;
        const x = Math.min(xMax - 1, i * COARSE + 2), y = Math.min(w.H - 1, j * COARSE + 2);
        // El Área (región 0 en superficie) no emite influencia: no es un bioma del laberinto
        const reg = w.region[f][y * w.W + x];
        C[j * this.cw + i] = f === 0 && reg === 0 && x < this.r1.x1 && y < this.r1.y1 ? 255 : TILE_CAT[B[y * w.W + x]] ?? 255;
      }
    }
  }

  _buildClear() {
    const w = this.w, T = this.T, W = w.W;
    const mark = (f, x, y, r) => {
      const C = this.clear[f];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = Math.floor(x) + dx, yy = Math.floor(y) + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < w.H && dx * dx + dy * dy <= r * r) C[yy * W + xx] = 1;
      }
    };
    for (const p of w.pois || []) mark(p.floor || 0, p.x, p.y, p.kind === 'refuge' ? 6 : 3);
    for (const g of w.gates || []) { if (!g.ex) mark(0, g.x + 3, g.y + 3, 6); }
    for (const sp of Object.values(w.xspawns || {})) for (const s of sp) mark(s.floor || 0, s.x, s.y, 3);
    // escotillas, salidas y puertas (en toda la expansión)
    for (let f = 0; f < 2; f++) {
      const g = this.grid[f];
      for (let i = 0; i < g.length; i++) {
        const t = g[i];
        if (t === T.HATCH_DOWN || t === T.HATCH_UP || t === T.EXIT || t === T.DOOR) mark(f, i % W, Math.floor(i / W), 4);
      }
    }
  }

  _walk(f, i) { const t = this.grid[f][i], T = this.T; return t === T.FLOOR || t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP || t === T.EXIT; }
  _nearWater(f, x, y) {
    const W = this.w.W, Tr = this.terrain[f];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const t = Tr[(y + dy) * W + x + dx]; if (t === TERRAIN.WATER || t === TERRAIN.MUD) return true; }
    return false;
  }

  /** Agua y barro de los sectores que los piden, con caminos secos garantizados. */
  _buildTerrain() {
    const w = this.w, W = w.W, T = this.T;
    for (const s of w.sectors || []) {
      const B = BIOME_CATALOG[s.def.biome], wa = B?.water;
      if (!wa || !(wa.pools > 0)) continue;
      const f = s.floor, R = s.rect, reg = w.region[f], grid = this.grid[f], Tr = this.terrain[f];
      const x0 = Math.max(0, R.x0 - 1), y0 = Math.max(0, R.y0 - 1), x1 = Math.min(W, R.x0 + R.w + 1), y1 = Math.min(w.H, R.y0 + R.h + 1);
      const inS = (i) => reg[i] === s.n;
      // 1. entradas: celdas del sector que tocan otra región transitable, escotillas y puntos de interés
      const targets = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x;
        if (!inS(i) || !this._walk(f, i)) continue;
        const t = grid[i];
        if (t === T.HATCH_DOWN || t === T.HATCH_UP || t === T.DOOR) { targets.push(i); continue; }
        for (const d of [1, -1, W, -W]) { const j = i + d; if (j >= 0 && j < grid.length && !inS(j) && this._walk(f, j)) { targets.push(i); break; } }
      }
      for (const p of w.pois || []) if ((p.floor || 0) === f && inS(Math.floor(p.y) * W + Math.floor(p.x))) targets.push(Math.floor(p.y) * W + Math.floor(p.x));
      for (const sp of w.xspawns?.[s.id] || []) targets.push(Math.floor(sp.y) * W + Math.floor(sp.x));
      if (!targets.length) continue;
      // 2. BFS desde la primera entrada por el interior del sector
      const prev = new Map(); prev.set(targets[0], -1);
      const q = [targets[0]];
      for (let h = 0; h < q.length; h++) {
        const i = q[h];
        for (const d of [1, -1, W, -W]) { const j = i + d; if (j < 0 || j >= grid.length || prev.has(j) || !inS(j) || !this._walk(f, j)) continue; prev.set(j, i); q.push(j); }
      }
      const path = new Set();
      for (const t of targets) { let i = t; let n = 0; while (i !== undefined && i !== -1 && n++ < 100000) { path.add(i); i = prev.get(i); } }
      // ensanchado: el camino seco mide ~3 celdas
      const wide = new Set(path);
      for (const i of path) for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) wide.add(i + d);
      // 3. agua y barro por ruido (manchas en el pantano; cauces en las cavernas)
      const sd = hash32(this.seed, s.n, 0x77a7);
      for (const i of q) {
        if (grid[i] !== T.FLOOR) continue;
        const x = i % W, y = (i - x) / W;
        let n;
        if (wa.streams) {
          const warp = vnoise(sd ^ 0x55, x, y, 14) * 10;
          n = 1 - Math.min(1, Math.abs(vnoise(sd, x + warp, y - warp, 22) - 0.5) * 7);   // cauces finos
        } else n = vnoise(sd, x, y, 9) * 0.65 + vnoise(sd ^ 0x9e37, x, y, 3.5) * 0.35;
        const water = n > 1 - wa.pools, mud = !water && n > 1 - wa.pools - (wa.mud || 0);
        if (wide.has(i)) { if (water || mud) Tr[i] = TERRAIN.PATH; continue; }
        if (this.clear[f][i] && water) { Tr[i] = TERRAIN.MUD; continue; }
        Tr[i] = water ? TERRAIN.WATER : mud ? TERRAIN.MUD : TERRAIN.DRY;
      }
    }
  }

  /** Coloca los accesorios de un bloque. */
  _place(f, ix, iy) {
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const w = this.w, T = this.T, W = w.W, H = w.H, grid = this.grid[f], reg = w.region[f];
    const props = [], blockers = [];
    const R1 = this.r1;
    const inR1 = (x, y) => x >= R1.x0 && y >= R1.y0 && x < R1.x1 && y < R1.y1;
    // dos secuencias: la Región 1 y la expansión (independientes entre sí)
    const rndX = mulberry(hash32(this.seed, ix + f * 977, iy));
    const rndR = mulberry(hash32(this.seed ^ 0x13579, ix + f * 977, iy));
    // EXP-01B: tercera secuencia para la R3 (el bloque del viejo borde no cambia para la R2)
    const rndZ = mulberry(hash32(this.seed ^ 0x2468a, ix + f * 977, iy));
    // EXP-01B: cuarta secuencia, sólo para las piezas propias (`dressExtra`)
    const rndE = mulberry(hash32(this.seed ^ 0x7e57b, ix + f * 977, iy));
    const b2W = w.r2b ? w.r2b.W : Infinity;
    const wallAt = (x, y) => x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === T.WALL;
    const isFloor = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === T.FLOOR;
    const Tr = this.terrain[f], CL = this.clear[f];
    const xs = ix * CH, ys = iy * CH, xe = Math.min(W, xs + CH), ye = Math.min(H, ys + CH);
    for (let y = ys; y < ye; y++) for (let x = xs; x < xe; x++) {
      const i = y * W + x;
      if (grid[i] !== T.FLOOR) continue;
      const r1 = inR1(x, y);
      if (r1 && f === 0 && reg[i] === 0) continue;          // El Área tiene su propia vegetación
      const rndM = r1 ? rndR : x >= b2W ? rndZ : rndX;
      const infl = this.influence(f, x + 0.5, y + 0.5);
      if (!infl.length) continue;
      // muros vecinos
      const wE = wallAt(x + 1, y), wW = wallAt(x - 1, y), wS = wallAt(x, y + 1), wN = wallAt(x, y - 1);
      const nWalls = wE + wW + wS + wN;
      const terr = Tr[i];
      // la vegetación propia se apaga cerca de biomas que la ahogan
      let damp = 1;
      for (let k = 1; k < infl.length; k++) damp *= 1 - infl[k].w * (DAMP[DRESS_AS[infl[k].id] || infl[k].id] ?? 0.2);
      for (let k = 0; k < infl.length; k++) {
        const { id, w: wt } = infl[k];
        // EXP-01B: un bioma puede vestirse «como» otro (`dressAs`: mismas reglas
        // y la misma secuencia de azar, así sus obstáculos no cambian) y añadir
        // piezas propias (`dressExtra`, sólo en su terreno, con azar aparte y sin chocar)
        const B0 = BIOME_CATALOG[id], B = B0?.dressAs ? BIOME_CATALOG[B0.dressAs] : B0;
        if (!B?.dress) continue;
        const own = k === 0;
        const rules = own && B0.dressExtra ? EXTRA_RULES.get(id) : B.dress;
        for (const rule of rules) {
          const rnd = rule.extra ? rndE : rndM;
          if (rule.extra && DRESS_KINDS[rule.kind]?.block) continue;   // las piezas propias nunca chocan
          if (r1 && !rule.r1) continue;
          const KD = DRESS_KINDS[rule.kind];
          if (!own && !rule.edge && !EDGE.has(rule.kind)) continue;
          let p = rule.p * (own ? (PLANT.has(rule.kind) ? damp : 1) : wt * 0.6);
          if (p <= 0) continue;
          const where = KD.where;
          // candidatos según dónde va
          if (where === 'wallBase' || where === 'wallFace' || where === 'wallTop') { if (!nWalls) continue; }
          else if (where === 'corner') { if (!((wE || wW) && (wN || wS))) continue; }
          else if (where === 'water') { if (terr !== TERRAIN.WATER) continue; }
          else if (where === 'path') { if (terr !== TERRAIN.PATH || !this._nearWater(f, x, y)) continue; }
          else if (where === 'ceiling') { if (f !== 1) continue; }
          else if (where === 'open' || where === 'span') { if (nWalls && where === 'open') continue; }
          if (where === 'wallTop' && (f !== 0 || !w.sky[f][i])) continue;
          // reglas deterministas (sin azar): agua, pasarelas, almenas
          if (rule.kind === 'waterPlane') { if (own) props.push({ k: 'waterPlane', x, y, b: id }); continue; }
          if (rule.kind === 'walkway') { if (own) props.push({ k: 'walkway', x, y, b: id, ry: ((x * 7 + y * 13) % 5) * 0.03 }); continue; }
          if (rule.kind === 'merlon') {
            if (!own && wt < 0.3) continue;
            for (const [dx, dy, on] of [[1, 0, wE], [-1, 0, wW], [0, 1, wS], [0, -1, wN]]) {
              if (!on) continue;
              const along = dx ? y : x;
              if (along % 3 !== 0) continue;                 // una almena cada 3 u, hueco de 1
              const wi = (y + dy) * W + (x + dx);
              props.push({ k: 'merlon', x: x + 0.5 + dx * 0.5, y: y + 0.5 + dy * 0.5, dx, dy, h: (w.wallH[f][wi] || 160) / 16, b: id });
            }
            continue;
          }
          if (rnd() >= (KD.block ? p * BLOCK_COMP : p)) continue;
          if (where === 'open') { if (!this._open(grid, W, H, x, y, T, KD.block ? 3 : 2)) continue; }
          if (where === 'span') { const sp = this._span(x, y, wallAt, isFloor, f); if (!sp) continue; props.push({ k: rule.kind, ...sp, b: id }); continue; }
          if (KD.block && (r1 || CL[i] || terr === TERRAIN.PATH || terr === TERRAIN.WATER)) continue;
          const sc = SCALE[rule.kind] || [0.85, 1.15];
          const s = sc[0] + (sc[1] - sc[0]) * rnd();
          const pr = { k: rule.kind, x: x + 0.5, y: y + 0.5, ry: rnd() * Math.PI * 2, s, b: id, v: (rnd() * 1000) | 0 };
          if (where === 'wallBase' || where === 'wallFace' || where === 'wallTop' || where === 'corner') {
            const dirs = [];
            if (wE) dirs.push([1, 0]); if (wW) dirs.push([-1, 0]); if (wS) dirs.push([0, 1]); if (wN) dirs.push([0, -1]);
            const [dx, dy] = dirs[(rnd() * dirs.length) | 0];
            pr.dx = dx; pr.dy = dy;
            const along = rnd() - 0.5;
            if (where === 'corner') {
              const cx = wE ? 1 : -1, cy = wS ? 1 : -1, o = rule.kind === 'column' ? 0.62 : 0.72;   // separación de los dos muros
              pr.x = cx > 0 ? x + 1 - o : x + o; pr.y = cy > 0 ? y + 1 - o : y + o;
              pr.ry = Math.atan2(-cy, -cx);
            } else {
              const off = where === 'wallBase' ? (OFF[rule.kind] ?? 0.3) : 0;
              pr.x = x + 0.5 + dx * (0.5 - off) + (dx ? 0 : along * 0.8);
              pr.y = y + 0.5 + dy * (0.5 - off) + (dy ? 0 : along * 0.8);
              pr.ry = Math.atan2(-dy, -dx);              // de cara al pasillo
              const wi = (y + dy) * W + (x + dx);
              pr.wh = (w.wallH[f][wi] || 160) / 16;
              if (where === 'wallFace') pr.z = Math.min(pr.wh - 0.8, 1.4 + rnd() * Math.max(0.5, Math.min(5, pr.wh - 3)));
            }
          }
          if (where === 'ceiling') pr.z = (w.ceilH[f][i] || 54) / 16;
          if (KD.block) {
            const br = KD.block * (pr.s || 1);
            // nunca dejar un paso de menos de 2,6 u: mira a los lados
            if (!this._roomFor(grid, W, H, T, pr.x, pr.y, br)) continue;
            // ni pegado a un punto de interés, escotilla o puerta (mira la posición final, no la celda)
            if (this._clearNear(f, pr.x, pr.y, br + 1.3)) continue;
            // no se cruza con obstáculos de bloques vecinos (lejos del borde) ni cierra rincones
            const lx = Math.floor(pr.x) - xs, ly = Math.floor(pr.y) - ys;
            if (lx < EDGE_M || ly < EDGE_M || lx >= CH - EDGE_M || ly >= CH - EDGE_M) continue;
            const nb = { x: pr.x, y: pr.y, r: br, k: rule.kind };
            if (!this._keepsFlow(f, nb, blockers)) continue;
            blockers.push(nb);
          }
          props.push(pr);
        }
      }
    }
    const ms = (typeof performance !== 'undefined' ? performance : Date).now() - t0;
    this.stats.chunks++; this.stats.props += props.length; this.stats.blockers += blockers.length; this.stats.ms += ms;
    return { f, ix, iy, props, blockers, ms };
  }

  /** ¿No hay muro en un cuadrado de radio r? (sala abierta) */
  _open(grid, W, H, x, y, T, r) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || grid[yy * W + xx] === T.WALL) return false;
    }
    return true;
  }
  /** ¿Hay una celda reservada (punto de interés, escotilla, puerta) a menos de rad de (px, py)? */
  _clearNear(f, px, py, rad) {
    const W = this.w.W, H = this.w.H, CL = this.clear[f], R = Math.ceil(rad);
    for (let yy = Math.floor(py) - R; yy <= Math.floor(py) + R; yy++) for (let xx = Math.floor(px) - R; xx <= Math.floor(px) + R; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || !CL[yy * W + xx]) continue;
      const dx = Math.max(xx - px, 0, px - xx - 1), dy = Math.max(yy - py, 0, py - yy - 1);   // distancia a la celda
      if (dx * dx + dy * dy < rad * rad) return true;
    }
    return false;
  }
  /** Conectividad local: con el obstáculo nuevo, las celdas libres de alrededor (para un
      jugador de radio PR) siguen formando un solo grupo por cada grupo que había antes.
      Evita rincones sin salida tapados por una columna o un árbol. */
  _keepsFlow(f, nb, list) {
    const w = this.w, W = w.W, H = w.H, grid = this.grid[f], T = this.T, R = FLOW_R;
    const cx = Math.floor(nb.x), cy = Math.floor(nb.y), S = 2 * R + 1;
    const near = list.filter((b) => Math.abs(b.x - nb.x) < R + 3 && Math.abs(b.y - nb.y) < R + 3);
    const freeIn = (x, y, extra) => {
      if (x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === T.WALL) return false;
      const px = x + 0.5, py = y + 0.5;
      for (const b of near) { const rr = b.r + PR; if ((px - b.x) ** 2 + (py - b.y) ** 2 < rr * rr) return false; }
      if (extra) { const rr = extra.r + PR; if ((px - extra.x) ** 2 + (py - extra.y) ** 2 < rr * rr) return false; }
      return true;
    };
    const label = (extra) => {
      const L = new Int16Array(S * S).fill(-1);
      let n = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        if (L[j * S + i] !== -1 || !freeIn(cx - R + i, cy - R + j, extra)) continue;
        const q = [j * S + i]; L[q[0]] = n;
        for (let h = 0; h < q.length; h++) {
          const k = q[h], a = k % S, b = (k - a) / S;
          for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a2 = a + da, b2 = b + db; if (a2 < 0 || b2 < 0 || a2 >= S || b2 >= S) continue;
            const k2 = b2 * S + a2; if (L[k2] !== -1 || !freeIn(cx - R + a2, cy - R + b2, extra)) continue;
            L[k2] = n; q.push(k2);
          }
        }
        n++;
      }
      return L;
    };
    const A = label(null), B = label(nb);
    const map = new Map();
    for (let k = 0; k < S * S; k++) {
      if (A[k] < 0) continue;
      if (B[k] < 0) { continue; }
      const m = map.get(A[k]);
      if (m === undefined) map.set(A[k], B[k]); else if (m !== B[k]) return false;   // un grupo se parte en dos
    }
    // un grupo de antes que desaparece entero (rincón tapado del todo) también cuenta
    const before = new Set(); for (const v of A) if (v >= 0) before.add(v);
    return map.size === before.size;
  }
  /** Un obstáculo de radio br en (px, py) deja al menos 2,6 u libres en cada eje. */
  _roomFor(grid, W, H, T, px, py, br) {
    const free = (sx, sy) => {
      let n = 0;
      for (let k = 1; k <= 8; k++) { const xx = Math.floor(px + sx * (br + k - 0.5)), yy = Math.floor(py + sy * (br + k - 0.5)); if (xx < 0 || yy < 0 || xx >= W || yy >= H || grid[yy * W + xx] === T.WALL) break; n++; }
      return n;
    };
    return Math.max(free(1, 0), free(-1, 0)) >= 2.6 && Math.max(free(0, 1), free(0, -1)) >= 2.6;
  }
  /** Arco: pasillo de 4..8 u de ancho con muro a ambos lados y muros altos. */
  _span(x, y, wallAt, isFloor, f) {
    const w = this.w, W = w.W;
    for (const [ax, ay] of [[1, 0], [0, 1]]) {
      // el arco cruza el eje (ax, ay); empieza en un muro
      if (!wallAt(x - ax, y - ay)) continue;
      let n = 0;
      while (n < 10 && isFloor(x + ax * n, y + ay * n)) n++;
      if (n < 4 || n > 8 || !wallAt(x + ax * n, y + ay * n)) continue;
      // tramo recto: las celdas de al lado (a lo largo del pasillo) también son suelo
      let ok = true;
      for (let k = 0; k < n && ok; k++) for (const s of [-1, 1]) if (!isFloor(x + ax * k + ay * s * 2, y + ay * k + ax * s * 2)) ok = false;
      if (!ok) continue;
      const wh = (w.wallH[f][(y - ay) * W + (x - ax)] || 160) / 16;
      if (wh < 8) continue;
      if (this.clear[f][y * W + x]) continue;
      return { x: x + 0.5 * (1 - ax) , y: y + 0.5 * (1 - ay), ax, ay, len: n, h: Math.min(wh * 0.62, 9) };
    }
    return null;
  }
}

// obstáculos: margen respecto al borde del bloque (no se combinan con los del vecino),
// radio de la comprobación de conectividad local y radio del jugador
const EDGE_M = 3, FLOW_R = 4, PR = 0.36;
// compensa los que se descartan por el margen (≈ 1/0,66) para conservar la densidad
const BLOCK_COMP = 1.45;
// tipos que pasan al bioma vecino en las transiciones (vestido de borde)
const EDGE = new Set(['leaves', 'roots', 'rubble', 'vines', 'mossDrape', 'reeds', 'fern']);
// tipos vegetales (se apagan cerca de fortalezas y cavernas)
const PLANT = new Set(['tree', 'bush', 'fern', 'leaves', 'vines', 'mossDrape', 'roots', 'reeds']);

/** Crea la capa de biomas del mundo (la llama World al terminar de generarse). */
export function buildBiomeLayer(w, K) {
  try { w.bio = new BiomeLayer(w, K); }
  catch (e) { console.warn('capa de biomas no disponible:', e?.message || e); w.bio = null; }
  return w.bio;
}

export { CH as BIO_CHUNK, CAT_IDS };
