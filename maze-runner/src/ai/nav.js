/* =============================================================
   NavigationSystem (Misión 2)

   Rutas para las criaturas sobre la rejilla LÓGICA del laberinto (cada
   celda lógica = un bloque de DIL×DIL unidades: un tramo de pasillo o un
   cruce). Son ~4.000 celdas por piso, así que un A* completo cuesta
   décimas de milisegundo; aun así se reparte: como mucho NAV_BUDGET
   búsquedas por fotograma, y cada ruta se reutiliza hasta que cambia el
   mundo (puertas, muros que se mueven de noche) o la criatura se atasca.

   Las puertas cerradas bloquean (se lee su apertura real), los muros que
   se reorganizan invalidan todas las rutas (version++), y el campo de
   flujo de world.js se sigue usando sólo para la persecución directa del
   jugador, que es lo que ya hacía bien.

   Sin dependencias: se evaluaron yuka (MIT), recast-navigation (MIT) y
   rapier (Apache-2.0); ver docs/gameplay/AUDITORIA.md.
   ============================================================= */

import { T, DIL, DOOR_PASS } from '../world.js';

const NAV_BUDGET = 6;          // búsquedas A* por fotograma (todas las criaturas)

export class Navigation {
  constructor(world) {
    this.w = world;
    this.version = 0;
    this.budget = NAV_BUDGET;
    this.stats = { searches: 0, expanded: 0, failed: 0, deferred: 0 };
    const N = world.lw * world.lh;
    this.g = new Float32Array(N);
    this.came = new Int32Array(N);
    this.seen = new Int32Array(N);
    this.closed = new Int32Array(N);
    this.stamp = 0;
    this.heap = [];
  }

  /** Llamar una vez por fotograma: repone el presupuesto y detecta cambios
      del mundo (muros reorganizados, puertas que se abren o cierran). */
  frame() {
    this.budget = NAV_BUDGET;
    const w = this.w;
    let sig = (w.version || 0) * 8192;
    for (let i = 0; i < w.doors.length; i++) if (w.doors[i].open < DOOR_PASS) sig += 1 << (i % 13);
    if (sig !== this.sig) { this.sig = sig; this.version++; }
  }

  /** El mundo cambió (puertas, sector reorganizado): todas las rutas caducan. */
  invalidate() { this.version++; }

  lcell(x, y) { return [Math.floor(x / DIL), Math.floor(y / DIL)]; }

  /** ¿Se puede pasar por esta celda lógica? */
  passable(floor, lx, ly) {
    const w = this.w;
    if (lx < 0 || ly < 0 || lx >= w.lw || ly >= w.lh) return false;
    const i = ly * w.lw + lx, t = w.lgrid[floor][i];
    if (t === T.WALL || t === T.VOID) return false;   // V19: las criaturas no pisan el vacío
    if (t === T.DOOR) {
      const di = w.ldoorIdx[floor][i];
      return !(di >= 0 && w.doors[di].open < DOOR_PASS);
    }
    return true;
  }

  /**
   * Ruta de (x0,y0) a (x1,y1). Devuelve una lista de puntos (centros de
   * celdas lógicas, el último es el destino exacto), [] si ya está en la
   * misma celda, o null si no hay camino / no queda presupuesto este
   * fotograma (o.deferred = true en ese caso).
   */
  find(floor, x0, y0, x1, y1, o = {}) {
    const w = this.w, LW = w.lw;
    const [sx, sy] = this.lcell(x0, y0), [tx, ty] = this.lcell(x1, y1);
    if (sx === tx && sy === ty) return [{ x: x1, y: y1 }];
    if (!this.passable(floor, tx, ty)) return null;
    if (this.budget <= 0 && !o.force) { this.stats.deferred++; o.deferred = true; return null; }
    this.budget--;
    this.stats.searches++;
    const s = ++this.stamp, maxN = o.maxNodes || 2500;
    const g = this.g, came = this.came, seen = this.seen, closed = this.closed;
    const start = sy * LW + sx, goal = ty * LW + tx;
    const h = (i) => Math.abs((i % LW) - tx) + Math.abs(((i / LW) | 0) - ty);
    const heap = this.heap; heap.length = 0;
    const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
    g[start] = 0; seen[start] = s; came[start] = -1; push(start, h(start));
    let n = 0, found = false;
    while (heap.length) {
      const cur = pop();
      if (closed[cur] === s) continue;
      closed[cur] = s;
      if (cur === goal) { found = true; break; }
      if (++n > maxN) break;
      const cx = cur % LW, cy = (cur / LW) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (!this.passable(floor, nx, ny)) continue;
        const ni = ny * LW + nx;
        if (closed[ni] === s) continue;
        const ng = g[cur] + 1;
        if (seen[ni] !== s || ng < g[ni]) { seen[ni] = s; g[ni] = ng; came[ni] = cur; push(ni, ng + h(ni)); }
      }
    }
    this.stats.expanded += n;
    if (!found) { this.stats.failed++; return null; }
    const cells = [];
    for (let i = goal; i !== -1 && i !== start; i = came[i]) cells.push(i);
    cells.reverse();
    // quita los puntos intermedios de los tramos rectos (ruta más natural)
    const pts = [];
    for (let k = 0; k < cells.length - 1; k++) {
      const a = k ? cells[k - 1] : start, b = cells[k], c = cells[k + 1];
      if (b - a === c - b) continue;
      pts.push({ x: (b % LW) * DIL + DIL / 2, y: ((b / LW) | 0) * DIL + DIL / 2 });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  /** Distancia de camino (en celdas lógicas) o Infinity; para el oído. */
  pathLen(floor, x0, y0, x1, y1, maxNodes = 400) {
    const p = this.find(floor, x0, y0, x1, y1, { maxNodes, force: true });
    if (!p) return Infinity;
    let L = 0, px = x0, py = y0;
    for (const q of p) { L += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; }
    return L;
  }
}

/**
 * Seguidor de ruta de una criatura: guarda la ruta, la pide de nuevo si
 * cambia el destino, el mundo o se atasca, y devuelve la dirección a seguir.
 */
export class PathFollower {
  constructor() { this.path = null; this.i = 0; this.tx = NaN; this.ty = NaN; this.ver = -1; this.floor = -1; this.retryT = 0; }

  clear() { this.path = null; this.i = 0; this.tx = NaN; }

  /** Dirección unitaria {x,y} hacia (tx,ty) por el laberinto, o null. */
  steer(nav, ent, tx, ty, dt) {
    const moved = Math.hypot(tx - this.tx, ty - this.ty) > DIL * 0.8;
    this.retryT -= dt;
    if (!this.path || moved || this.ver !== nav.version || this.floor !== ent.floor) {
      if (this.retryT > 0 && this.path === null && !moved) return null;
      const o = {};
      const p = nav.find(ent.floor, ent.x, ent.y, tx, ty, o);
      if (!p) { this.path = null; this.retryT = o.deferred ? 0 : 1.5; if (!o.deferred) { this.tx = tx; this.ty = ty; } return null; }
      this.path = p; this.i = 0; this.tx = tx; this.ty = ty; this.ver = nav.version; this.floor = ent.floor;
    }
    while (this.i < this.path.length - 1) {
      const q = this.path[this.i];
      if (Math.hypot(q.x - ent.x, q.y - ent.y) < DIL * 0.42) this.i++;
      else break;
    }
    const q = this.path[this.i];
    const dx = q.x - ent.x, dy = q.y - ent.y, d = Math.hypot(dx, dy);
    if (d < 0.05) return null;
    return { x: dx / d, y: dy / d, d, last: this.i === this.path.length - 1 };
  }
}
