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
