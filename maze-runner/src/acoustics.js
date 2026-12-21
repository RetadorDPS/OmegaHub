/* EXP-01 · §7 · Información estructural para el sonido espacial (EXP-03).

   No toca el audio actual (la oclusión binaria de engine.js sigue igual):
   deja preparada la lectura de la estructura que EXP-03 usará para que una
   criatura detrás de una pared gruesa no suene igual que detrás de una
   puerta abierta.

   Datos por muro, deducidos de la rejilla (sin memoria extra por casilla):
     · material      según el tile de bioma de la casilla (WALL_MAT);
     · grosor        casillas sólidas que atraviesa la línea (en u);
     · altura        wallH / 16 (un muro bajo deja pasar sonido por encima);
     · apertura      puertas y portones: 0 cerrada … 1 abierta;
     · conexiones    misma planta / otro piso (escotillas), región y sector;
     · amortiguación dB por metro de material + pérdida fija por superficie.

   pathBetween(w, f, ax, ay, bx, by) recorre la rejilla con DDA (exacto, una
   casilla cada vez) y devuelve el resumen del camino directo. */
import { T, FL } from './world.js';

/** Material de muro por tile de bioma (índice de BIOME_NAME en world.js). */
export const WALL_MAT = [
  { id: 'roca', name: 'roca colosal', dbPerU: 9, surfDb: 6 },          // 0 El Área
  { id: 'mamposteria', name: 'mampostería', dbPerU: 7, surfDb: 5 },    // 1 Clásico
  { id: 'hormigon', name: 'hormigón y metal', dbPerU: 10, surfDb: 7 }, // 2 Industrial
  { id: 'piedra_seca', name: 'piedra seca', dbPerU: 6, surfDb: 4 },    // 3 Ruinas
  { id: 'metal', name: 'metal (CRUEL)', dbPerU: 11, surfDb: 8 },       // 4 CRUEL
  { id: 'piedra_musgo', name: 'piedra con musgo', dbPerU: 6.5, surfDb: 4.5 }, // 5 Ruinas verdes
  { id: 'barro', name: 'barro y raíces', dbPerU: 5, surfDb: 3.5 },     // 6 Pantano
  { id: 'roca_viva', name: 'roca viva', dbPerU: 12, surfDb: 7 },       // 7 Cavernas
  { id: 'sillar', name: 'sillares', dbPerU: 9, surfDb: 6 },            // 8 Fortaleza
  { id: 'tierra', name: 'tierra y raíces', dbPerU: 5.5, surfDb: 4 },   // 9 Bosque
  { id: 'roca_raiz', name: 'roca viva con raíces', dbPerU: 10, surfDb: 6 }, // 10 Bosque Hundido (EXP-01B)
];
const DOOR_DB = 14;          // hoja de puerta cerrada (≈ 1,4 u de piedra delgada)
const OVER_WALL_DB = 3;      // muro más bajo que la fuente y el oyente: el sonido pasa por encima
const MAX_DB = 60;

export function wallInfo(w, f, x, y) {
  const i = y * w.W + x, t = w.grid[f][i];
  if (t !== T.WALL) return null;
  const mat = WALL_MAT[w.biome[f][i]] || WALL_MAT[1];
  // grosor local: casillas de muro seguidas en las 4 direcciones (la menor)
  let thick = 99;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    let n = 1;
    for (const s of [-1, 1]) for (let k = 1; k < 24; k++) { const xx = x + dx * k * s, yy = y + dy * k * s; if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H || w.grid[f][yy * w.W + xx] !== T.WALL) break; n++; }
    thick = Math.min(thick, n);
  }
  return { mat: mat.id, material: mat.name, height: (w.wallH[f][i] || 54) / 16, thickness: thick, dbPerU: mat.dbPerU };
}

/**
 * Camino directo del sonido entre (ax, ay) y (bx, by) en el piso f.
 * Devuelve { solidU, surfaces, doors:[{open}], materials:{id:u}, lowWalls,
 *            dampingDb, open (0..1: 1 = campo libre), los }.
 */
export function pathBetween(w, f, ax, ay, bx, by, opts = {}) {
  const srcH = opts.srcH ?? 1.2, lisH = opts.lisH ?? 1.6;
  let x = Math.floor(ax), y = Math.floor(ay);
  const X = Math.floor(bx), Y = Math.floor(by);
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-6;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const tdx = Math.abs(1 / (dx || 1e-9)) * 1, tdy = Math.abs(1 / (dy || 1e-9)) * 1;
  let tx = dx > 0 ? (x + 1 - ax) / dx : dx < 0 ? (ax - x) / -dx : Infinity;
  let ty = dy > 0 ? (y + 1 - ay) / dy : dy < 0 ? (ay - y) / -dy : Infinity;
  const out = { solidU: 0, surfaces: 0, doors: [], materials: {}, lowWalls: 0, dampingDb: 0, open: 1, los: true };
  let inSolid = false, t0 = 0, doorSeen = null;
  const step = () => { if (tx < ty) { const t = tx; tx += tdx; x += sx; return t; } const t = ty; ty += tdy; y += sy; return t; };
  for (let guard = 0; guard < 4096; guard++) {
    const tEnter = t0;
    const tNext = Math.min(tx, ty, 1);
    const segU = (tNext - tEnter) * L;
    if (x >= 0 && y >= 0 && x < w.W && y < w.H) {
      const i = y * w.W + x, t = w.grid[f][i];
      if (t === T.WALL) {
        const h = (w.wallH[f][i] || 54) / 16;
        if (h < Math.min(srcH, lisH) + 0.3 && f === FL.SURFACE) { out.lowWalls++; if (!inSolid) out.dampingDb += OVER_WALL_DB; }
        else {
          const m = WALL_MAT[w.biome[f][i]] || WALL_MAT[1];
          if (!inSolid) { out.surfaces++; out.dampingDb += m.surfDb; inSolid = true; }
          out.solidU += segU; out.materials[m.id] = (out.materials[m.id] || 0) + segU;
          out.dampingDb += m.dbPerU * segU;
          out.los = false;
        }
      } else {
        if (inSolid) { out.surfaces++; inSolid = false; }   // cara de salida
        if (t === T.DOOR) {
          const di = w.doorIdx[f][i];
          const d = di >= 0 ? w.doorAt(di) : null;
          if (d && d !== doorSeen) {
            doorSeen = d; const open = Math.max(0, Math.min(1, d.open || 0)); out.doors.push({ open, hidden: !!d.flush });
            // un portón enrasado cerrado suena como el muro que aparenta
            out.dampingDb += d.flush && open < 0.05 ? (WALL_MAT[w.biome[f][i]] || WALL_MAT[1]).dbPerU * 6 + 5 : DOOR_DB * (1 - open);
            if (open < 0.5) out.los = false;
          }
        }
      }
    }
    if (tNext >= 1 || (x === X && y === Y)) break;
    t0 = step();
  }
  out.dampingDb = Math.min(MAX_DB, out.dampingDb);
  out.open = Math.pow(10, -out.dampingDb / 20);
  return out;
}

/* =============================================================
   EXP-01B §11 · Preparación del sistema acústico (para la EXP-03).

   Amplía lo anterior sin tocar el audio que suena hoy (nada del juego llama
   todavía a estas funciones). Prepara lo necesario para que el jugador
   localice criaturas por el oído:

     MATERIALS     piedra, metal, madera, tierra, agua, vegetación, hielo y
                   roca de caverna: absorción (para la reverberación),
                   pérdida al atravesarlo, carácter de los pasos
     SPACES        habitación cerrada, pasillo largo, gran espacio abierto,
                   caverna y corredor del laberinto, con su reverberación
     spaceAt()     mide el espacio de un punto con rayos sobre la rejilla
                   (ancho, largo, alto, cerramiento) y calcula su
                   reverberación (Sabine) con los materiales de verdad
     soundRoute()  propagación por corredores: el camino más corto del sonido
                   rodeando muros (rejilla fina, puertas con su apertura) y
                   tensado en tramos visibles; cada esquina es una difracción.
                   Da la distancia acústica y la DIRECCIÓN desde la que llega
     hear()        lo que oye un oyente de un evento (pasos, arrastre de arma,
                   respiración, combate lejano…): suma el camino directo a
                   través de las paredes (pathBetween: grosor, material,
                   puertas) y el rodeo por los corredores; nivel, si se oye,
                   por dónde llega, cuánto se apaga (filtro) y la reverberación
     roomGraph()   conexiones entre habitaciones de un sector (zonas de la
                   red de la EXP-01B §10 con su espacio y sus pasos)
   ============================================================= */

/**
 * Materiales acústicos. alpha: absorción media (0 refleja todo, 1 lo absorbe);
 * dbPerU: pérdida al atravesar 1 u; step: dB que añade a los pasos sobre él;
 * hf: cuánto se come los agudos (0..1).
 */
export const MATERIALS = {
  piedra:     { name: 'piedra',          alpha: 0.03, dbPerU: 8,   step: 0,  hf: 0.1 },
  metal:      { name: 'metal',           alpha: 0.02, dbPerU: 11,  step: 5,  hf: 0.05 },
  madera:     { name: 'madera',          alpha: 0.1,  dbPerU: 4,   step: 3,  hf: 0.25 },
  tierra:     { name: 'tierra',          alpha: 0.3,  dbPerU: 5.5, step: -4, hf: 0.4 },
  agua:       { name: 'agua',            alpha: 0.02, dbPerU: 3,   step: 6,  hf: 0.1 },
  vegetacion: { name: 'vegetación',      alpha: 0.55, dbPerU: 0.12, step: -3, hf: 0.6 },
  hielo:      { name: 'hielo',           alpha: 0.02, dbPerU: 9,   step: 2,  hf: 0.03 },   // piso 4 (sólo arquitectura todavía)
  roca:       { name: 'roca de caverna', alpha: 0.04, dbPerU: 12,  step: 0,  hf: 0.08 },
};
/** Material de cada muro de WALL_MAT. */
export const WALL_CLASS = { roca: 'piedra', mamposteria: 'piedra', hormigon: 'metal', piedra_seca: 'piedra', metal: 'metal', piedra_musgo: 'piedra', barro: 'tierra', roca_viva: 'roca', sillar: 'piedra', tierra: 'tierra', roca_raiz: 'roca' };
/** Superficie de los pasos (src/audio.js · surfaceAt) → material. */
export const SURFACE_CLASS = { stone: 'piedra', gravel: 'piedra', metal: 'metal', wood: 'madera', dirt: 'tierra', grass: 'vegetacion', water: 'agua', ice: 'hielo', snow: 'hielo' };
/** Casillas de bioma con follaje que se come el sonido (bosque, pantano, hundido…). */
const FOLIAGE_TILES = new Set([5, 6, 9, 10]);

/**
 * Espacios. rt: reverberación típica (s) y wet (proporción de cola) por si no
 * se puede medir; corrDecay: si guía el sonido (pasillos).
 */
export const SPACES = {
  habitacion_cerrada: { name: 'habitación cerrada', rt: 0.8, wet: 0.35, guide: false },
  pasillo_largo:      { name: 'pasillo largo',      rt: 1.6, wet: 0.45, guide: true },
  corredor:           { name: 'corredor del laberinto', rt: 1.0, wet: 0.3, guide: true },
  espacio_abierto:    { name: 'gran espacio abierto', rt: 0.3, wet: 0.08, guide: false },
  caverna:            { name: 'caverna',            rt: 3.2, wet: 0.6, guide: false },
};

/**
 * Eventos de sonido de criaturas para la EXP-03. db: nivel a 1 u;
 * band: grave/medio/agudo (lo agudo se apaga antes tras muros y esquinas);
 * surface: si depende del suelo (pasos).
 */
export const SOUND_EVENTS = {
  pasos_ligeros:  { name: 'pasos ligeros',          db: 54, band: 'medio', surface: true },
  pasos:          { name: 'pasos',                  db: 62, band: 'medio', surface: true },
  pasos_pesados:  { name: 'pasos pesados (minotauro, Verdugo)', db: 72, band: 'grave', surface: true },
  arrastre_arma:  { name: 'arma arrastrándose',     db: 66, band: 'agudo' },
  respiracion:    { name: 'respiración',            db: 40, band: 'medio' },
  jadeo:          { name: 'jadeo, gruñido bajo',    db: 50, band: 'grave' },
  combate:        { name: 'enfrentamiento',         db: 88, band: 'medio' },
  rugido:         { name: 'rugido',                 db: 96, band: 'grave' },
};
const BAND_HZ = { grave: 900, medio: 4000, agudo: 12000 };
/** Ruido de fondo (dB) por bioma: por debajo de esto +3 dB no se distingue. */
export const AMBIENT_DB = { default: 28, bosque: 30, pantano: 33, ruinas: 27, fortaleza: 26, cavernas: 22, hundido: 26, cruel: 34 };

// (las salas secretas sin descubrir son aire: lo que las cierra es su portón)
const isWallG = (w, f, i) => w.grid[f][i] === T.WALL;
/** Muro para el sonido: muro o puerta cerrada (menos de media abierta). */
const solidG = (w, f, i) => {
  if (isWallG(w, f, i)) return true;
  if (w.grid[f][i] !== T.DOOR) return false;
  const di = w.doorIdx[f][i], d = di >= 0 ? w.doorAt(di) : null;
  return !!d && (d.open || 0) < 0.5;
};
/** ¿Se ve de (ax,ay) a (bx,by)? Recorrido exacto casilla a casilla (DDA); sólo muros y puertas cerradas. */
function clearLine(w, f, ax, ay, bx, by) {
  let x = Math.floor(ax), y = Math.floor(ay);
  const X = Math.floor(bx), Y = Math.floor(by), dx = bx - ax, dy = by - ay;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx > 0 ? (x + 1 - ax) / dx : dx < 0 ? (ax - x) / -dx : Infinity;
  let ty = dy > 0 ? (y + 1 - ay) / dy : dy < 0 ? (ay - y) / -dy : Infinity;
  for (let g = 0; g < 4096; g++) {
    if (x < 0 || y < 0 || x >= w.W || y >= w.H) return false;
    if (g > 0 && solidG(w, f, y * w.W + x)) return false;
    if (x === X && y === Y) return true;
    if (tx < ty) { tx += tdx; x += sx; } else { ty += tdy; y += sy; }
    if (Math.min(tx, ty) > 1 + 1e-9 && x === X && y === Y) return !solidG(w, f, y * w.W + x);
  }
  return true;
}

/** Material del suelo (para los pasos) en un punto. */
export function floorMaterial(w, f, x, y) {
  const s = w.bio?.surfaceAt?.(f, x, y);
  if (s && SURFACE_CLASS[s]) return SURFACE_CLASS[s];
  const t = w.grid[f][Math.floor(y) * w.W + Math.floor(x)];
  if (t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP) return 'metal';
  const tile = w.biome[f][Math.floor(y) * w.W + Math.floor(x)];
  if (tile === 4 || tile === 2) return 'metal';
  if (tile === 9 || tile === 10) return 'tierra';
  return 'piedra';
}

/**
 * Espacio acústico de un punto: rayos en 16 direcciones sobre la rejilla
 * (hasta 64 u). Devuelve { kind, width, length, height, enclosure, volume,
 * rt60 (Sabine con los materiales del muro, del suelo y del techo), wet,
 * critical (distancia crítica: más allá domina la cola) }.
 */
export function spaceAt(w, f, x, y) {
  const R = 64, rays = [];
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    let d = 0, hit = false;
    for (; d < R; d += 0.5) { const px = Math.floor(x + cx * d), py = Math.floor(y + cy * d); if (px < 0 || py < 0 || px >= w.W || py >= w.H || solidG(w, f, py * w.W + px)) { hit = true; break; } }
    rays.push({ d: Math.max(0.5, d), hit });
  }
  const pair = (k) => rays[k].d + rays[(k + 8) % 16].d;
  let width = Infinity, length = 0;
  for (let k = 0; k < 8; k++) { width = Math.min(width, pair(k)); length = Math.max(length, pair(k)); }
  const enclosure = rays.filter((r) => r.hit && r.d < 32).length / 16;
  const i = Math.floor(y) * w.W + Math.floor(x);
  const sky = f === FL.SURFACE && !!w.sky?.[f]?.[i];
  const wallTop = (w.wallH?.[f]?.[i] || 54) / 16;
  const height = sky ? Math.max(4, wallTop) : Math.max(2, (w.ceilH?.[f]?.[i] || 54) / 16);
  const tile = w.biome[f][i];
  let kind;
  if (f === FL.UNDER && (tile === 7 || tile === 10) && width >= 6) kind = 'caverna';
  else if (width >= 24 || (sky && enclosure < 0.45)) kind = 'espacio_abierto';
  else if (length >= 28 && width <= 9 && length / width >= 4) kind = 'pasillo_largo';
  // cerrada por todos lados: con techo, o tan honda que el cielo apenas cuenta (muros más altos que su ancho)
  else if (enclosure >= 0.9 && length <= 30 && (!sky || height >= width)) kind = 'habitacion_cerrada';
  else kind = 'corredor';
  // Reverberación: la del tipo de espacio, escalada por el tamaño medido y por
  // lo que absorben sus materiales. (Sabine/Eyring no sirven con el cielo
  // abierto ni con pasillos de muros paralelos: dan colas largas en patios
  // abiertos y cortas en pasillos, al revés de lo que se oye.)
  const L = Math.min(length, 60), Wd = Math.min(width, 60);
  const wallMat = MATERIALS[WALL_CLASS[(WALL_MAT[tile] || WALL_MAT[1]).id] || 'piedra'];
  const floorMat = MATERIALS[floorMaterial(w, f, x, y)];
  const volume = L * Wd * height;
  const VREF = { habitacion_cerrada: 300, pasillo_largo: 1500, corredor: 900, espacio_abierto: 20000, caverna: 15000 }[kind];
  const alpha = (wallMat.alpha * 2 + floorMat.alpha + (sky ? 1 : wallMat.alpha)) / 4 + (FOLIAGE_TILES.has(tile) ? 0.08 : 0);
  const rt60 = Math.max(0.1, Math.min(6, SPACES[kind].rt * Math.min(1.6, Math.max(0.6, Math.cbrt(volume / VREF))) * Math.min(1.5, Math.max(0.5, Math.pow(0.06 / alpha, 0.3)))));
  const critical = 0.057 * Math.sqrt(volume / rt60);
  return { kind, name: SPACES[kind].name, width: +width.toFixed(1), length: +length.toFixed(1), height: +height.toFixed(1), enclosure: +enclosure.toFixed(2), sky, volume: Math.round(volume), rt60: +rt60.toFixed(2), wet: +Math.min(0.85, SPACES[kind].wet * Math.min(2, rt60 / SPACES[kind].rt)).toFixed(2), critical: +critical.toFixed(1), wallMat: WALL_CLASS[(WALL_MAT[tile] || WALL_MAT[1]).id] || 'piedra', floorMat: floorMaterial(w, f, x, y) };
}

/* cola de prioridad mínima para el rodeo */
class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, top = V[0], last = K.length - 1, lk = K[last], lv = V[last]; K.pop(); V.pop(); if (last > 0) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= last) break; if (c + 1 < last && K[c + 1] < K[c]) c++; if (K[c] >= lk) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = lk; V[i] = lv; } return top; }
}
const ROUTE_R = 96;            // ventana del rodeo (u alrededor del oyente)
const CLOSED_DOOR_U = 40;      // una puerta cerrada «cuesta» como 40 u de pasillo
const CORNER_DB = 4;           // pérdida por cada esquina (difracción)

/**
 * Propagación por corredores: el camino más corto del sonido del oyente
 * (lx,ly) a la fuente (sx,sy) por la rejilla fina, rodeando muros (8
 * vecinos; las puertas cuentan según su apertura), tensado en tramos rectos
 * visibles. Devuelve null si no hay camino dentro de la ventana, o
 * { length (distancia acústica, u), corners, anchors:[[x,y]…] (del oyente a
 *   la fuente), dir (radianes: hacia dónde suena desde el oyente), doors:
 *   [{open}], doorDb, foliageU, guidedU (u dentro de pasillos) }.
 */
export function soundRoute(w, f, lx, ly, sx, sy) {
  const W = w.W, x0 = Math.max(1, Math.floor(lx) - ROUTE_R), y0 = Math.max(1, Math.floor(ly) - ROUTE_R);
  const x1 = Math.min(W - 2, Math.floor(lx) + ROUTE_R), y1 = Math.min(w.H - 2, Math.floor(ly) + ROUTE_R);
  const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
  const tx = Math.floor(sx), ty = Math.floor(sy);
  if (tx < x0 || ty < y0 || tx > x1 || ty > y1) return null;
  const g = (x, y) => (y - y0) * gw + (x - x0);
  const dist = new Float32Array(gw * gh).fill(Infinity), prev = new Int32Array(gw * gh).fill(-1), H = new MinHeap();
  const start = g(Math.floor(lx), Math.floor(ly)), goal = g(tx, ty);
  dist[start] = 0; H.push(0, start);
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const doorCost = (i) => { const di = w.doorIdx[f][i]; const d = di >= 0 ? w.doorAt(di) : null; if (!d) return 0; const op = Math.max(0, Math.min(1, d.open || 0)); return d.flush && op < 0.05 ? Infinity : CLOSED_DOOR_U * (1 - op); };
  while (H.size) {
    const k = H.pop(), d = dist[k];
    if (k === goal) break;
    const x = x0 + (k % gw), y = y0 + Math.floor(k / gw);
    for (const [dx, dy, c] of DIRS) {
      const nx = x + dx, ny = y + dy; if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
      const i = ny * W + nx;
      if (isWallG(w, f, i)) continue;
      if (dx && dy && (isWallG(w, f, y * W + nx) || isWallG(w, f, ny * W + x))) continue;   // sin cortar esquinas
      let nd = d + c;
      if (w.grid[f][i] === T.DOOR) { const dc = doorCost(i); if (!isFinite(dc)) continue; nd += dc; }
      const j = g(nx, ny);
      if (nd < dist[j]) { dist[j] = nd; prev[j] = k; H.push(nd, j); }
    }
  }
  if (!isFinite(dist[goal])) return null;
  const cells = []; for (let q = goal; q >= 0; q = prev[q]) cells.push([x0 + (q % gw) + 0.5, y0 + Math.floor(q / gw) + 0.5]);
  cells.reverse();
  cells[0] = [lx, ly]; cells[cells.length - 1] = [sx, sy];
  // tensar: desde cada ancla, el punto más lejano del camino que se ve
  const anchors = [cells[0]];
  let a = 0;
  while (a < cells.length - 1) {
    let b = a + 1;
    for (let q = cells.length - 1; q > a + 1; q--) if (clearLine(w, f, cells[a][0], cells[a][1], cells[q][0], cells[q][1])) { b = q; break; }
    anchors.push(cells[b]); a = b;
  }
  let length = 0; for (let q = 1; q < anchors.length; q++) length += Math.hypot(anchors[q][0] - anchors[q - 1][0], anchors[q][1] - anchors[q - 1][1]);
  // puertas atravesadas, follaje y tramos guiados (pasillos)
  const doors = [], seen = new Set(); let doorDb = 0, foliageU = 0, guidedU = 0;
  for (let q = 0; q < cells.length; q++) {
    const i = Math.floor(cells[q][1]) * W + Math.floor(cells[q][0]);
    if (w.grid[f][i] === T.DOOR) { const di = w.doorIdx[f][i]; if (di >= 0 && !seen.has(di)) { seen.add(di); const op = Math.max(0, Math.min(1, w.doorAt(di).open || 0)); doors.push({ open: op }); doorDb += DOOR_DB * (1 - op); } }
    if (FOLIAGE_TILES.has(w.biome[f][i])) foliageU += 1;
  }
  for (let q = 1; q < anchors.length; q++) {
    const [ax, ay] = anchors[q - 1], [bx, by] = anchors[q], seg = Math.hypot(bx - ax, by - ay);
    if (seg < 8) continue;
    const m = spaceAt(w, f, (ax + bx) / 2, (ay + by) / 2);
    if (SPACES[m.kind].guide) guidedU += seg;
  }
  const [fx, fy] = anchors[1] || [sx, sy];
  return { length, corners: Math.max(0, anchors.length - 2), anchors, dir: Math.atan2(fy - ly, fx - lx), doors, doorDb: Math.min(MAX_DB, doorDb), foliageU: Math.min(foliageU, length), guidedU };
}

/**
 * Pérdida por distancia: esférica (20·log d) en campo abierto; en pasillos
 * el sonido va guiado entre los muros y, pasados 8 u, cae más despacio
 * (15·log, entre esférica y cilíndrica).
 */
function distLoss(d, guidedU = 0) {
  d = Math.max(1, d);
  const g = Math.min(guidedU, d);
  if (g < 8) return 20 * Math.log10(d);
  const d0 = Math.max(8, d - g);
  return 20 * Math.log10(d0) + 15 * Math.log10(d / d0);
}

/**
 * Lo que oye un oyente de un evento.
 *   listener {x, y, floor}; src {x, y, floor, event (clave de SOUND_EVENTS)
 *   o db/band propios, size: 'ligero'|'medio'|'pesado' opcional}
 * Devuelve { audible, levelDb, ambientDb, via: 'directo'|'pared'|'corredor'|
 *   'puerta', dir (radianes, desde el oyente), straightDir, dist, acousticDist,
 *   corners, doors, wall {solidU, materials, surfaces}, lowpassHz, space
 *   (del oyente), srcSpace, reverb {rt60, wet}, surface (de los pasos),
 *   paths {direct, around} (nivel de cada camino) }.
 * Otro piso: sólo se oye por la trampilla más cercana (no se calcula aquí:
 * audible=false, via='otro_piso').
 */
export function hear(w, listener, src, opts = {}) {
  const f = listener.floor ?? 0;
  const ev = SOUND_EVENTS[src.event] || { db: src.db ?? 55, band: src.band || 'medio', surface: false };
  const ambientDb = opts.ambientDb ?? AMBIENT_DB.default;
  const straight = Math.hypot(src.x - listener.x, src.y - listener.y);
  const straightDir = Math.atan2(src.y - listener.y, src.x - listener.x);
  if ((src.floor ?? f) !== f) return { audible: false, via: 'otro_piso', levelDb: -Infinity, ambientDb, dist: straight, straightDir, dir: straightDir };
  let srcDb = ev.db;
  let surface = null;
  if (ev.surface) { surface = floorMaterial(w, f, src.x, src.y); srcDb += MATERIALS[surface].step; }
  const bandHz = BAND_HZ[ev.band] || 4000;
  // 1) camino directo, a través de lo que haya (muros, puertas)
  const pb = pathBetween(w, f, listener.x, listener.y, src.x, src.y);
  // en línea de vista dentro de un pasillo, el pasillo guía el sonido
  let guided = 0;
  if (pb.los && straight >= 8) { const m = spaceAt(w, f, (listener.x + src.x) / 2, (listener.y + src.y) / 2); if (SPACES[m.kind].guide) guided = straight; }
  const direct = srcDb - distLoss(straight, guided) - pb.dampingDb;
  // 2) rodeo por los corredores (si el directo está tapado)
  const rt = pb.los ? null : soundRoute(w, f, listener.x, listener.y, src.x, src.y);
  let around = -Infinity;
  if (rt) around = srcDb - distLoss(rt.length, rt.guidedU) - rt.corners * CORNER_DB - rt.doorDb - MATERIALS.vegetacion.dbPerU * rt.foliageU;
  // obstáculos pequeños en la línea (troncos, columnas, escombro): dispersan un poco
  let obstacles = 0;
  if (pb.los) for (let d = 1; d < straight; d += 1) { const x = listener.x + (src.x - listener.x) * d / straight, y = listener.y + (src.y - listener.y) * d / straight; if (w.isBlocked(f, Math.floor(x), Math.floor(y))) obstacles++; }
  const obstacleDb = Math.min(6, obstacles * 0.8);
  // follaje en la línea directa
  let leaf = 0; if (pb.los) for (let d = 0; d < straight; d += 2) { const x = Math.floor(listener.x + (src.x - listener.x) * d / Math.max(1, straight)), y = Math.floor(listener.y + (src.y - listener.y) * d / Math.max(1, straight)); if (FOLIAGE_TILES.has(w.biome[f][y * w.W + x])) leaf += 2; }
  const directDb = direct - obstacleDb - (pb.los ? MATERIALS.vegetacion.dbPerU * leaf : 0);
  const levelDb = 10 * Math.log10(Math.pow(10, directDb / 10) + (isFinite(around) ? Math.pow(10, around / 10) : 0));
  const viaAround = isFinite(around) && around > directDb;
  const via = pb.los && !pb.doors.length ? 'directo' : viaAround ? (rt.doors.length ? 'puerta' : 'corredor') : pb.doors.length && pb.solidU === 0 ? 'puerta' : 'pared';
  // agudos: se pierden con el muro, las esquinas y la distancia
  let lowpass = Math.min(bandHz * 2, 16000) / (1 + (viaAround ? rt.length : straight) / 150);
  if (viaAround) lowpass /= Math.pow(1.6, rt.corners);
  else if (!pb.los) lowpass = Math.min(lowpass, 16000 * Math.pow(10, -pb.solidU * 0.35) / (1 + pb.doors.length));
  lowpass = Math.max(200, Math.round(lowpass));
  const space = spaceAt(w, f, listener.x, listener.y), srcSpace = spaceAt(w, f, src.x, src.y);
  const acousticDist = viaAround ? rt.length : straight;
  const wet = Math.min(0.9, Math.max(space.wet, srcSpace.wet) * (acousticDist / (acousticDist + srcSpace.critical + 1)) + (viaAround ? 0.15 : 0));
  return {
    audible: levelDb > ambientDb + 3, levelDb: +levelDb.toFixed(1), ambientDb, via,
    dir: viaAround ? rt.dir : straightDir, straightDir, dist: +straight.toFixed(1), acousticDist: +acousticDist.toFixed(1),
    corners: viaAround ? rt.corners : 0, doors: (viaAround ? rt.doors : pb.doors).map((d) => d.open),
    wall: { solidU: +pb.solidU.toFixed(2), materials: pb.materials, surfaces: pb.surfaces },
    obstacles, lowpassHz: lowpass, surface,
    space: space.kind, srcSpace: srcSpace.kind, reverb: { rt60: Math.max(space.rt60, srcSpace.rt60), wet: +wet.toFixed(2) },
    paths: { direct: +directDb.toFixed(1), around: isFinite(around) ? +around.toFixed(1) : null },
  };
}

/**
 * Conexiones entre habitaciones de un sector: las zonas de la red de la
 * EXP-01B §10 (plazas, salas, cruces, callejones, entradas) con su espacio
 * acústico, y los tramos que las unen (largo, holgura, si hay puerta).
 */
export function roomGraph(w, sid) {
  const E = w.ecoPrep?.(); const S = E?.sectors?.[sid];
  if (!S) return null;
  const f = S.floor, c = (lx, ly) => [lx * 6 + 3, ly * 6 + 3];
  const rooms = S.graph.nodes.map((n) => { const [x, y] = c(n.lx, n.ly); const sp = spaceAt(w, f, x, y); return { id: n.id, kind: n.kind, x, y, space: sp.kind, rt60: sp.rt60, size: n.size || 1 }; });
  const links = S.graph.edges.filter((e) => e.a !== e.b).map((e) => ({ a: e.a, b: e.b, len: e.len * 6, door: e.cells.some(([lx, ly]) => w.xl.grid[f][ly * w.xl.lw + lx] === T.DOOR), minClear: e.minClear }));
  return { sid, floor: f, rooms, links };
}
