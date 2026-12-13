/* =========================================================
   Maze Runner — v20: oclusión 2.5D por bloques.

   Los muros del Laberinto son colosales y tapan casi todo: desde un
   pasillo sólo se ve ese pasillo y los cruces. Este módulo lanza rayos
   horizontales sobre la rejilla lógica (celdas de DIL×DIL unidades)
   desde la cámara y guarda la pendiente del "horizonte" que ya tapan los
   muros cruzados (algoritmo de horizonte de los motores 2.5D: una celda
   sólo puede verse si asoma por encima de lo que hay delante). Así sabe
   qué bloques de CHUNK×CHUNK unidades pueden verse y el renderer dibuja
   sólo esos. Es conservador: en caso de duda, el bloque se dibuja.

   - Las puertas cuentan como transparentes (se abren y se cierran).
   - En el subsuelo el techo cierra los túneles: el primer muro corta.
   - No toca la lógica del juego, ni la IA, ni las colisiones: sólo
     decide qué mallas se mandan a la GPU.
   ========================================================= */
import { T, FL, DIL } from './world.js';

export const VIS_CHUNK = 48;          // = CHUNK de render3d (unidades)
const RAYS = 720;                     // 0,5°: a 300 u, un rayo cada 2,6 u (< celda de 6 u)
const MAX_H = 26;                     // muro más alto del mundo (Área: 25 u)

export class Visibility {
  constructor(world) {
    this.world = world;
    this.lw = Math.ceil(world.W / DIL); this.lh = Math.ceil(world.H / DIL);
    this.ncx = Math.ceil(world.W / VIS_CHUNK); this.ncy = Math.ceil(world.H / VIS_CHUNK);
    this.chunks = new Uint8Array(this.ncx * this.ncy);   // 1 = puede verse
    this.cells = new Uint8Array(this.lw * this.lh);      // celdas lógicas vistas (con margen)
    this.stamp = 0;
    this.stats = { rays: RAYS, steps: 0, visibleChunks: 0, ms: 0 };
    this._cos = new Float32Array(RAYS); this._sin = new Float32Array(RAYS);
    for (let k = 0; k < RAYS; k++) { const a = (k / RAYS) * Math.PI * 2; this._cos[k] = Math.cos(a); this._sin[k] = Math.sin(a); }
  }

  /** ¿Puede verse el bloque (cx, cy)? */
  chunkVisible(cx, cy) {
    return cx >= 0 && cy >= 0 && cx < this.ncx && cy < this.ncy && this.chunks[cy * this.ncx + cx] === 1;
  }

  /** ¿Puede verse algo del rectángulo físico [x0,x1)×[y0,y1)? */
  rectVisible(x0, y0, x1, y1) {
    const lx0 = Math.max(0, Math.floor(x0 / DIL)), ly0 = Math.max(0, Math.floor(y0 / DIL));
    const lx1 = Math.min(this.lw - 1, Math.floor((x1 - 0.001) / DIL)), ly1 = Math.min(this.lh - 1, Math.floor((y1 - 0.001) / DIL));
    for (let y = ly0; y <= ly1; y++) for (let x = lx0; x <= lx1; x++) if (this.cells[y * this.lw + x]) return true;
    return false;
  }

  /** ¿Puede verse el punto físico (x, y) (en una celda vista o junto a ella)? */
  pointVisible(x, y) {
    const lx = Math.floor(x / DIL), ly = Math.floor(y / DIL);
    if (lx < 0 || ly < 0 || lx >= this.lw || ly >= this.lh) return false;
    return this.cells[ly * this.lw + lx] === 1;
  }

  _mark(lx, ly) {
    // la celda y sus 8 vecinas: margen para los rayos que pasan rozando esquinas
    const lw = this.lw, lh = this.lh, cpc = VIS_CHUNK / DIL;
    for (let dy = -1; dy <= 1; dy++) {
      const y = ly + dy; if (y < 0 || y >= lh) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const x = lx + dx; if (x < 0 || x >= lw) continue;
        const i = y * lw + x;
        if (this.cells[i]) continue;
        this.cells[i] = 1;
        this.chunks[((y / cpc) | 0) * this.ncx + ((x / cpc) | 0)] = 1;
      }
    }
  }

  /**
   * Recalcula lo visible desde la cámara (ox, oy, oz en unidades del mundo:
   * x, altura, z) hasta `far` unidades.
   */
  compute(floor, ox, oy, oz, far, extra = null) {
    const t0 = performance.now();
    this.chunks.fill(0); this.cells.fill(0);
    let steps = this._cast(floor, ox, oy, oz, far, 1);
    // M4.3b: además, desde puntos alrededor de la cámara y desde donde estará
    // en un instante: lo que asomará al doblar la esquina ya está marcado
    // antes de llegar (sin "pantallazo" de niebla donde debería haber muro)
    if (extra) {
      const w = this.world;
      for (const q of extra) {
        const px = Math.floor(q.x), pz = Math.floor(q.z);
        if (px < 0 || pz < 0 || px >= w.W || pz >= w.H || w.grid[floor][pz * w.W + px] === T.WALL) continue;
        steps += this._cast(floor, q.x, oy, q.z, far, 2);
      }
    }
    let n = 0; for (let i = 0; i < this.chunks.length; i++) n += this.chunks[i];
    this.stamp++;
    this.stats.steps = steps; this.stats.visibleChunks = n; this.stats.totalChunks = this.chunks.length;
    this.stats.ms = performance.now() - t0;
    return this;
  }

  /** Altura que tapa cada celda lógica (la más baja de su bloque físico; 0 si
      cualquier celda física del bloque es transitable). Se calcula una vez por
      planta: la rejilla no cambia después de construir el mundo. */
  _hlog(floor) {
    if (!this._hl) this._hl = [];
    if (this._hl[floor]) return this._hl[floor];
    const w = this.world, W = w.W, H = w.H, grid = w.grid[floor], wallH = w.wallH[floor];
    const under = floor === FL.UNDER, lw = this.lw, lh = this.lh;
    const out = new Float32Array(lw * lh);
    for (let ly = 0; ly < lh; ly++) for (let lx = 0; lx < lw; lx++) {
      let h = Infinity;
      for (let py = ly * DIL; py < Math.min(H, ly * DIL + DIL) && h > 0; py++) {
        for (let px = lx * DIL; px < Math.min(W, lx * DIL + DIL); px++) {
          const pi = py * W + px;
          if (grid[pi] !== T.WALL) { h = 0; break; }
          if (!under) h = Math.min(h, (wallH[pi] || 54) / 16);
        }
      }
      out[ly * lw + lx] = h;
    }
    return (this._hl[floor] = out);
  }

  /** Lanza los rayos desde un punto y marca lo que se ve (sin borrar lo anterior).
      `stride` 2 = la mitad de rayos (para los puntos de apoyo). */
  _cast(floor, ox, oy, oz, far, stride = 1) {
    const lw = this.lw, lh = this.lh;
    const sx = Math.floor(ox / DIL), sy = Math.floor(oz / DIL);
    // altura del muro de una celda lógica (0 = se ve a través; Infinity = cierra).
    // M7C: se mira el bloque DIL×DIL entero, no sólo su centro: una rendija de
    // una celda física en el borde del bloque dejaba ver un muro lejano que la
    // oclusión había descartado (test-occlusion, caso de pasillo con hueco)
    const hl = this._hlog(floor);
    const hOf = (lx, ly) => hl[ly * lw + lx];
    this._mark(sx, sy);
    let steps = 0;
    for (let k = 0; k < RAYS; k += stride) {
      const dx = this._cos[k], dz = this._sin[k];
      let lx = sx, ly = sy;
      const stepX = dx > 0 ? 1 : -1, stepY = dz > 0 ? 1 : -1;
      const tdx = Math.abs(dx) > 1e-6 ? DIL / Math.abs(dx) : Infinity;
      const tdy = Math.abs(dz) > 1e-6 ? DIL / Math.abs(dz) : Infinity;
      let tmx = Math.abs(dx) > 1e-6 ? ((dx > 0 ? (lx + 1) * DIL - ox : ox - lx * DIL) / Math.abs(dx)) : Infinity;
      let tmy = Math.abs(dz) > 1e-6 ? ((dz > 0 ? (ly + 1) * DIL - oz : oz - ly * DIL) / Math.abs(dz)) : Infinity;
      let horizon = -Infinity, tn = 0;
      // la celda de la cámara: si es muro (cámara rozándolo), no tapa
      let tf = Math.min(tmx, tmy);
      while (tn < far) {
        // avanza a la celda siguiente
        if (tmx < tmy) { lx += stepX; tn = tmx; tmx += tdx; } else { ly += stepY; tn = tmy; tmy += tdy; }
        if (lx < 0 || ly < 0 || lx >= lw || ly >= lh) break;
        tf = Math.min(tmx, tmy);
        steps++;
        const h = hOf(lx, ly);
        const tnn = Math.max(tn, 0.05);
        if (h === Infinity) { this._mark(lx, ly); break; }
        // pendiente máxima de lo que hay en la celda: la cara/coronación del muro
        // o, si es suelo, el borde lejano del suelo
        const s = h > 0 ? Math.max((h - oy) / tnn, (h - oy) / tf) : -oy / tf;
        if (s > horizon) {
          this._mark(lx, ly);
          if (h > 0) horizon = s;
        }
        // nada más allá puede asomar por encima de lo ya tapado
        if (horizon >= (MAX_H - oy) / tf) break;
      }
    }
    return steps;
  }
}
