/* EXP-01 · Volumen de la cámara.
   La cámara es una ESFERA que envuelve su plano cercano (las cuatro esquinas
   y el centro). Se comprueba contra la representación lógica del laberinto,
   que es exacta y barata (no contra miles de triángulos):

     · muros de la rejilla: columnas sólidas [x,x+1]×[base,altura]×[y,y+1];
     · el suelo (y < 0) en toda casilla que no sea vacío del Acantilado;
     · el techo del subsuelo, casilla a casilla (no solo el de la casilla del
       jugador: antes la cámara podía asomar por encima del techo vecino);
     · las hojas de las puertas y portones cerrados (cajas que se abren);
     · la capa de parkour (plataformas, losas de los pasos bajos y pilares);
     · los obstáculos de la capa de biomas (troncos, columnas, rocas);
     · fuera del mundo.

   Lo que no está en la rejilla (accesorios del Área, el Acantilado, recintos)
   lo sigue cubriendo el raycast de render3d contra sus mallas.

   barrido(): avanza la esfera desde el punto de seguimiento en pasos de medio
   radio y afina con bisección. Devuelve la distancia libre: la cámara nunca
   termina con su volumen dentro de un sólido. */
import { T, DIL, DOOR_THICK, FL } from './world.js';

const BASE = -0.3;
const BIO_H = 4.5;          // alto de los obstáculos de bioma para la cámara

/** Distancia del centro de la cámara a la esquina más lejana de su plano cercano. */
export function nearCornerDist(camera) {
  const n = camera.near, h = n * Math.tan((camera.fov * Math.PI) / 360), wd = h * camera.aspect;
  return Math.sqrt(n * n + h * h + wd * wd);
}

// distancia² de un punto a una caja
function d2Box(x, y, z, x0, y0, z0, x1, y1, z1) {
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
  const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
  const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
  return dx * dx + dy * dy + dz * dz;
}

/** Cajas (en coordenadas del mundo) de las hojas cerradas de una puerta. */
function doorBoxes(d, h, out) {
  const open = Math.max(0, Math.min(1, d.open || 0));
  if (open >= 0.999) return out;
  if (d.flush && open < 0.05) { out.push([d.x, BASE, d.y, d.x + DIL, h, d.y + DIL]); return out; }   // portón enrasado cerrado
  const cx = d.x + DIL / 2, cz = d.y + DIL / 2, half = DIL / 2, t = DOOR_THICK / 2, gap = open * half;
  // 'v': la hoja va a lo largo de x (u = x), el paso es en y
  for (const s of [-1, 1]) {
    const u0 = s < 0 ? -half : gap, u1 = s < 0 ? -gap : half;
    if (d.axis === 'v') out.push([cx + u0, BASE, cz - t, cx + u1, h, cz + t]);
    else out.push([cx - t, BASE, cz + u0, cx + t, h, cz + u1]);
  }
  return out;
}

/** ¿Solapa la esfera (x, y, z, r) algún sólido del piso f? Devuelve el tipo o ''. */
export function sphereSolid(w, f, x, y, z, r) {
  const r2 = r * r, W = w.W, H = w.H, grid = w.grid[f], wallH = w.wallH[f];
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r);
  let doors = null;
  for (let cz = z0; cz <= z1; cz++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx < 0 || cz < 0 || cx >= W || cz >= H) {
        if (d2Box(x, y, z, cx, -1e3, cz, cx + 1, 1e3, cz + 1) < r2) return 'fuera';
        continue;
      }
      const i = cz * W + cx, t = grid[i];
      if (t === T.WALL) {
        if (d2Box(x, y, z, cx, BASE, cz, cx + 1, (wallH[i] || 54) / 16, cz + 1) < r2) return 'muro';
        continue;
      }
      if (t === T.VOID) continue;
      // suelo: losa de 1 u bajo y = 0
      if (y - r < 0 && d2Box(x, y, z, cx, -1, cz, cx + 1, 0, cz + 1) < r2) return 'suelo';
      // techo del subsuelo
      if (f === FL.UNDER) {
        const ch = (w.ceilH[f][i] || 54) / 16;
        if (y + r > ch && d2Box(x, y, z, cx, ch, cz, cx + 1, ch + 1, cz + 1) < r2) return 'techo';
      }
      if (t === T.DOOR) {
        const di = w.doorIdx[f][i];
        if (di >= 0) { const d = w.doorAt(di); (doors || (doors = new Set())).add(d); }
      }
    }
  }
  if (doors) {
    for (const d of doors) {
      const i = w.idx(d.x, d.y);
      const h = (w.wallH[f][i] || 54) / 16;
      for (const b of doorBoxes(d, h, [])) if (d2Box(x, y, z, b[0], b[1], b[2], b[3], b[4], b[5]) < r2) return 'puerta';
    }
  }
  if (w.pk) {
    for (const ft of w.pk.near(f, x - r, z - r, x + r, z + r)) {
      if (ft.k === 'crawl') {
        if (d2Box(x, y, z, ft.x0, ft.h, ft.y0, ft.x1, ft.top || ft.h + 0.4, ft.y1) < r2) return 'parkour';
        for (const q of ft.piers || []) if (d2Box(x, y, z, q.x0, 0, q.y0, q.x1, ft.top || 2, q.y1) < r2) return 'parkour';
        continue;
      }
      if (d2Box(x, y, z, ft.x0, ft.under || 0, ft.y0, ft.x1, ft.h, ft.y1) < r2) return 'parkour';
    }
  }
  if (w.bio && y - r < BIO_H && w.bio.blocked(f, x, z, r)) return 'bioma';
  return '';
}

/** Distancia libre al avanzar la esfera desde o en la dirección unitaria d hasta L. */
export function sweep(w, f, ox, oy, oz, dx, dy, dz, L, r) {
  if (sphereSolid(w, f, ox, oy, oz, r)) return 0;
  const step = Math.max(0.03, r * 0.5);
  let free = 0;
  for (let s = step; ; s += step) {
    const u = Math.min(s, L);
    if (sphereSolid(w, f, ox + dx * u, oy + dy * u, oz + dz * u, r)) {
      // bisección entre lo último libre y el primer choque
      let a = free, b = u;
      for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (sphereSolid(w, f, ox + dx * m, oy + dy * m, oz + dz * m, r)) b = m; else a = m; }
      return a;
    }
    free = u;
    if (u >= L) return L;
  }
}

/** Mayor radio libre alrededor de un punto (para encoger el plano cercano si hace falta). */
export function clearance(w, f, x, y, z, rMax) {
  if (!sphereSolid(w, f, x, y, z, rMax)) return rMax;
  let a = 0, b = rMax;
  for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (sphereSolid(w, f, x, y, z, m)) b = m; else a = m; }
  return a;
}
