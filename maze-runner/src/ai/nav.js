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

   M3 (Fase 3): con la expansión, la rejilla de rutas cubre TODO el mundo.
   · Región 1: exactamente como antes (w.lgrid/ldoorIdx, centros de celda,
     vecinos por celdas pasables), así que sus rutas no cambian.
   · Expansión (y las celdas del borde de la Región 1 que se abrieron para
     enlazarla): el tipo de cada celda, su punto de paso («ancla») y si se
     puede ir a la vecina se sacan de la rejilla FÍSICA, que es la verdad
     (derrumbes, pasillos estrechos, escombros). Los portones de la
     expansión (doorIdx ≥ 1000) bloquean igual que las puertas.
   ============================================================= */

import { T, DIL, DOOR_PASS } from '../world.js';

const ANC0 = (3 << 3) | 3;   // ancla por defecto: el centro de la celda lógica (DIL/2 = 3)

/**
 * Rejilla de rutas del mundo ampliado (ver cabecera). type: 0 muro, 1 suelo,
 * 2 puerta/portón (door = índice para world.doorAt); anc: punto de paso
 * dentro de la celda (x<<3 | y, en celdas físicas); edge: bit 1 = se puede
 * ir a la celda del este, bit 2 = a la del sur.
 */
function buildExt(w) {
  const R = w.r1, LW = Math.ceil(w.W / DIL), LH = Math.ceil(w.H / DIL), N = LW * LH;
  const E = { lw: LW, lh: LH, type: [], door: [], anc: [], edge: [], phys: [] };
  const blockT = (t) => t === T.WALL || t === T.PROP || t === T.VOID;
  const gateCells = w.r1Gate?.cells;
  const g2 = w.g2s03 || null;
  const hollowCells = w.r1Hollow?.cells;   // EXP-01B.1: espacios interiores de la R1 (se deciden por lo físico)
  // orden de preferencia del ancla: el centro y alrededor
  const OFF = [[3, 3], [2, 3], [3, 2], [2, 2], [4, 3], [3, 4], [4, 4], [2, 4], [4, 2], [1, 3], [3, 1], [5, 3], [3, 5], [1, 1], [5, 5], [1, 5], [5, 1]];
  for (let f = 0; f < 2; f++) {
    const g = w.grid[f], di = w.doorIdx[f];
    const type = new Uint8Array(N), door = new Int32Array(N).fill(-1), anc = new Uint8Array(N).fill(ANC0), edge = new Uint8Array(N);
    const phys = new Uint8Array(N);   // 1 = celda decidida por la rejilla física
    const lg = w.lgrid[f], ld = w.ldoorIdx[f];
    for (let ly = 0; ly < LH; ly++) for (let lx = 0; lx < LW; lx++) {
      const i = ly * LW + lx;
      let legacy = lx < R.lw && ly < R.lh;
      if (legacy && gateCells) {
        // borde de la Región 1 abierto para un enlace: se decide por lo físico
        for (let yy = 0; yy < DIL && legacy; yy++) for (let xx = 0; xx < DIL; xx++) if (gateCells.has(f * 1e7 + (ly * DIL + yy) * w.W + lx * DIL + xx)) { legacy = false; break; }
      }
      if (legacy && hollowCells?.size && hollowCells.has(f * 1e7 + (ly * DIL + 3) * w.W + lx * DIL + 3)) legacy = false;
      // G2 · S03: la Ciudadela se decide por lo físico (terrazas, soportales, agua)
      if (legacy && !f && g2 && g2.inBlock(lx * DIL + 3, ly * DIL + 3)) legacy = false;
      if (legacy) {
        const t = lg[ly * R.lw + lx];
        type[i] = t === T.WALL || t === T.VOID ? 0 : t === T.DOOR ? 2 : 1;
        if (t === T.DOOR) door[i] = ld[ly * R.lw + lx];
        continue;
      }
      phys[i] = 1;
      for (const [ox, oy] of OFF) {
        const x = lx * DIL + ox, y = ly * DIL + oy;
        if (x >= w.W || y >= w.H) continue;
        const p = y * w.W + x, t = g[p];
        if (blockT(t) || (!f && g2 && g2.solidIdx(p))) continue;
        anc[i] = (ox << 3) | oy;
        if (t === T.DOOR) { type[i] = 2; door[i] = di[p]; } else type[i] = 1;
        break;
      }
    }
    // tramo físico libre entre las anclas de dos celdas vecinas (en L: primero en x, luego en y)
    const bl = !f && g2 ? (p) => blockT(g[p]) || g2.solidIdx(p) || g2.stairIdx(p) || !!g2.obsCell?.(p) : (p) => blockT(g[p]);
    const clear = (ax, ay, bx, by) => {
      const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      let x = ax, y = ay;
      for (;;) { if (bl(y * w.W + x)) return false; if (x === bx) break; x += sx; }
      for (;;) { if (bl(y * w.W + x)) return false; if (y === by) break; y += sy; }
      return true;
    };
    const ax = (i) => (i % LW) * DIL + (anc[i] >> 3), ay = (i) => ((i / LW) | 0) * DIL + (anc[i] & 7);
    // bit abierto si alguna de las dos celdas está bloqueada (passable() ya
    // impide entrar en ella; así se puede SALIR de una celda bloqueada, como
    // antes) o si las dos son de la Región 1; si no, tramo físico libre en L.
    const open = (i, j) => !type[i] || !type[j] || (!phys[i] && !phys[j]) ||
      clear(ax(i), ay(i), ax(j), ay(j)) || clear(ax(i), ay(i), ax(i), ay(j)) && clear(ax(i), ay(j), ax(j), ay(j));
    for (let ly = 0; ly < LH; ly++) for (let lx = 0; lx < LW; lx++) {
      const i = ly * LW + lx;
      if (lx + 1 < LW && open(i, i + 1)) edge[i] |= 1;
      if (ly + 1 < LH && open(i, i + LW)) edge[i] |= 2;
    }
    // Los animales no suben las escaleras. El eje central discurre bajo el
    // tablero y permite rodear los dos accesos sin atravesar los peldaños.
    if (!f) for (const q of w.courts || []) {
      if(q.sid===4){
        // El archivo lateral sólo conecta por el dintel del oeste.
        const cell=Math.floor(q.z/DIL)*LW+Math.floor(q.x/DIL)+2;
        edge[cell]=0;
        edge[cell-LW]&=~2;
      }
      if (q.sid > 2) continue;
      const i = Math.floor(q.z / DIL) * LW + Math.floor(q.x / DIL);
      for (const sign of [-1, 1]) {
        if (q.sid === 1) edge[i - LW + sign] &= ~2;
        else edge[i - 1 + sign * LW] &= ~1;
      }
    }
    E.type.push(type); E.door.push(door); E.anc.push(anc); E.edge.push(edge); E.phys.push(phys);
  }
  return E;
}

const NAV_BUDGET = 6;          // búsquedas A* por fotograma (todas las criaturas)

export class Navigation {
  constructor(world, opts = {}) {
    this.w = world;
    this.version = 0;
    this.courtRevision = world.courtRevision;
    this.budget = NAV_BUDGET;
    this.stats = { searches: 0, expanded: 0, failed: 0, deferred: 0 };
    this.ext = world.r1 && world.xl && !opts.legacy ? buildExt(world) : null;   // legacy: solo la Región 1 (como antes de M3; lo usa test-nav)
    this.LW = this.ext ? this.ext.lw : world.lw;
    this.LH = this.ext ? this.ext.lh : world.lh;
    const N = this.LW * this.LH;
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
    // Una reorganización puede ocurrir también durante restoreRun().
    if (this.ext && this.courtRevision !== w.courtRevision) {
      this.ext = buildExt(w);
      this.courtRevision = w.courtRevision;
    }
    let sig = (w.version || 0) * 8192;
    for (let i = 0; i < w.doors.length; i++) if (w.doors[i].open < DOOR_PASS) sig += 1 << (i % 13);
    if (this.ext) { const gs = w.gates || []; for (let i = 0; i < gs.length; i++) if (gs[i].open < DOOR_PASS) sig += 3 << ((i * 2 + 1) % 13); }
    if (sig !== this.sig) { this.sig = sig; this.version++; }
  }

  /** El mundo cambió (puertas, sector reorganizado): todas las rutas caducan. */
  invalidate() { this.version++; }

  lcell(x, y) { return [Math.floor(x / DIL), Math.floor(y / DIL)]; }

  /** ¿Se puede pasar por esta celda lógica? */
  passable(floor, lx, ly) {
    const w = this.w, E = this.ext;
    if (E) {
      if (lx < 0 || ly < 0 || lx >= E.lw || ly >= E.lh) return false;
      const i = ly * E.lw + lx, t = E.type[floor][i];
      if (t === 0) return false;
      if (t === 2) { const d = w.doorAt(E.door[floor][i]); return !(d && d.open < DOOR_PASS); }
      return true;
    }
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
   * fotograma (o.deferred = true en ese caso). o.raw: no fundir los tramos
   * rectos (un punto por celda; lo usa la escuadra para «tirar de la cuerda»
   * con el radio de su cuerpo).
   */
  find(floor, x0, y0, x1, y1, o = {}) {
    const LW = this.LW, E = this.ext, edge = E ? E.edge[floor] : null;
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
        // expansión: ¿se pasa de verdad de una celda a la otra? (bit 1 = este, 2 = sur)
        if (edge && !(k === 0 ? edge[cur] & 1 : k === 1 ? edge[ni] & 1 : k === 2 ? edge[cur] & 2 : edge[ni] & 2)) continue;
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
      if (!o.raw && b - a === c - b && !(E && E.anc[floor][b] !== ANC0)) continue;
      pts.push(this.point(floor, b));
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  /** Punto de paso de una celda lógica: su centro (Región 1) o su ancla física. */
  point(floor, i) {
    const LW = this.LW, x = (i % LW) * DIL, y = ((i / LW) | 0) * DIL;
    if (!this.ext) return { x: x + DIL / 2, y: y + DIL / 2 };
    const a = this.ext.anc[floor][i];
    // el centro de siempre sólo en las celdas lógicas (Región 1). En una celda
    // física el ancla (3,3) también se codifica ANC0, pero es una BALDOSA: su
    // centro es +0.5. Antes se devolvía la esquina y el punto de paso quedaba
    // en la junta con la fila de al lado, pegado a un muro (la escuadra se
    // atascaba al reagruparse; fallo de M5B visto en test-squad)
    if (a === ANC0 && !this.ext.phys[floor][i]) return { x: x + DIL / 2, y: y + DIL / 2 };
    return { x: x + (a >> 3) + 0.5, y: y + (a & 7) + 0.5 };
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
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

export class PathFollower {
  constructor() { this.path = null; this.i = 0; this.tx = NaN; this.ty = NaN; this.ver = -1; this.floor = -1; this.retryT = 0; }

  clear() { this.path = null; this.i = 0; this.tx = NaN; this.from = null; }

  /** Dirección unitaria {x,y} hacia (tx,ty) por el laberinto, o null. */
  steer(nav, ent, tx, ty, dt) {
    const moved = Math.hypot(tx - this.tx, ty - this.ty) > DIL * 0.8;
    this.retryT -= dt;
    // M3: si algo (el campo de flujo cuando te ve, empujones, un deslizamiento)
    // la sacó de la ruta, recalcula en vez de volver atrás a un punto viejo
    let off = false;
    if (this.path && this.retryT <= 0) {
      const q = this.path[this.i], a = this.i > 0 ? this.path[this.i - 1] : this.from;
      if (a && segDist(ent.x, ent.y, a.x, a.y, q.x, q.y) > DIL * 0.9) { off = true; this.retryT = 0.5; }
    }
    if (!this.path || moved || off || this.ver !== nav.version || this.floor !== ent.floor) {
      if (this.retryT > 0 && this.path === null && !moved) return null;
      const o = {};
      const p = nav.find(ent.floor, ent.x, ent.y, tx, ty, o);
      if (!p) {
        if (off && o.deferred) { this.retryT = 0; }
        else { this.path = null; this.retryT = o.deferred ? 0 : 1.5; if (!o.deferred) { this.tx = tx; this.ty = ty; } return null; }
      } else { this.path = p; this.i = 0; this.from = { x: ent.x, y: ent.y }; }
      this.tx = tx; this.ty = ty; this.ver = nav.version; this.floor = ent.floor;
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
