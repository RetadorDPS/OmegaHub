/* =============================================================
   Maze Runner Mobile — Generación y consultas del mundo (v2)

   El laberinto se genera dos veces:
   1) "Lógico": el backtracking recursivo + trenzado de siempre,
      sobre una rejilla compacta (una celda = una decisión).
   2) "Dilatado": cada celda lógica se expande a un bloque de
      DIL×DIL celdas físicas. El resultado son pasillos anchos
      (como la avenida de la Gladero en la película) separados
      por muros gruesos y colosales — y un mundo bastante más
      grande — sin complicar el algoritmo de generación en sí.

   El resto del juego (jugador, Grievers, render, minimapa) sólo
   ve la rejilla FÍSICA (this.W, this.H, this.grid, ...).
   ============================================================= */

import { carveGuardianChamber, gateBlocks, inChamber } from './legacyworld.js';
import { makeRng } from './rng.js';
import { expandWorld, finishR3Links, GATE_BASE } from './worldx.js';
import { buildCourts, excavate } from './recintos.js';
import { buildBiomeLayer } from './biomeworld.js';
import { buildExploreLayer } from './exploreworld.js';
import { carveHollows } from './hollows.js';
import { placeRefugios } from './refugios.js';
import { placeVestido } from './vestido.js';
import { buildEcoPrep } from './ecoprep.js';
import { buildPopulation } from './population.js';
import { buildParkourLayer } from './parkour.js';
import { placeVertical } from './vertical.js';
import { sectorName, isLegacy } from './sectors.js';
import { buildS03 } from './g2/s03/world/layer.js';

export const T = { FLOOR: 0, WALL: 1, DOOR: 2, HATCH_DOWN: 3, HATCH_UP: 4, EXIT: 5, PROP: 6, VOID: 7 };

/** V19: el Acantilado. Filas lógicas que el sector de salida cede al vacío
    (cornisa + 3 de abismo) y profundidad visual del precipicio. Par: así los
    pasillos del laberinto recortado siguen alineados con sus puertas. */
export const CLIFF_ROWS = 4;
export const CLIFF_DEPTH = 70;
export const FL = { SURFACE: 0, UNDER: 1 };
// M3: 5 = ruinas verdes (suelo de pradera y muro de ruinas; ver src/data/regions.js BIOMES)
export const BIOME = { GLADE: 0, A: 1, B: 2, C: 3, CRUEL: 4, GREEN: 5 };
export const BIOME_NAME = ['El Área', 'Clásico', 'Industrial', 'Ruinas', 'CRUEL', 'Ruinas verdes', 'Pantano', 'Cavernas', 'Fortaleza', 'Bosque', 'Bosque Hundido'];

/** Celdas físicas por celda lógica — pasillos de 6 unidades de ancho:
    con muros de 9–16 unidades de alto, 3 de ancho se sentía un cañón
    estrecho; en la película los pasillos son anchos y el espacio inmenso. */
export const DIL = 6;

/** Grosor de las hojas de las puertas deslizantes y apertura mínima por la
    que aún cabe un corredor (fracción de apertura). */
export const DOOR_THICK = 1.4;
export const DOOR_PASS = 0.14;

/** Altura de muro/techo por bioma, en 1/16 de celda. Muros colosales (x3). */
export const HEIGHTS = [400, 162, 201, 144, 54, 160]; // ×1/16 = unidades; el Área tiene los muros colosales de la película

const SECTOR_DEF = [
  { n: 1, r: 0, c: 1, biome: BIOME.A },
  { n: 2, r: 0, c: 2, biome: BIOME.B },
  { n: 3, r: 1, c: 2, biome: BIOME.A },
  { n: 4, r: 2, c: 2, biome: BIOME.C },
  { n: 5, r: 2, c: 1, biome: BIOME.A },
  { n: 6, r: 2, c: 0, biome: BIOME.B },
  { n: 7, r: 1, c: 0, biome: BIOME.A },
  { n: 8, r: 0, c: 0, biome: BIOME.C },
];
const GLADE = 4; // índice de bloque r=1,c=1

/** G2·S03: nombre de cada ambiente de la Ciudadela en el letrero de la zona */
const G2S03_ZONE = { avenida: 'Avenida del Torno', jardin: 'Jardín inundado', galerias: 'Galerías partidas', refugio: 'Refugio oculto', cruce: 'Cruce de la Escucha', plaza: 'Plaza del Guardián', brecha: 'Salón de la Brecha', paso: 'Paso del Oyente' };

export class World {
  constructor(seed, art053 = true, layout = 0, opts = null) {
    this.courtVersion = art053 && layout === 1 ? 1 : 0;
    // G2 · Sector 3 (Ciudadela de los Olvidados): sólo si la partida lo pide (versión del trazado)
    this.g2opt = opts && opts.g2s03 ? opts.g2s03 | 0 : 0;
    this.art053 = art053;
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.build();
  }

  build() {
    this.buildLogical();
    this.dilate();
    this.buildCliffPhysical();
    this.decorateGlade();
    // M3: la Región 1 ya está completa (y su RNG, consumido como siempre).
    // La expansión usa sus propios flujos y deja la R1 en el origen.
    if (!World.legacyOnly) expandWorld(this, { T, FL, DIL, HEIGHTS });
    else { this.r1 = { x0: 0, y0: 0, x1: this.W, y1: this.H, W: this.W, H: this.H, lw: this.lw, lh: this.lh }; this.gates = []; this.sectors = []; this.pois = []; this.xspawns = {}; this.sectorByN = new Map(); this.sectorById = new Map(); }
    this.buildCellLists();
    // M4B: salas secretas de la exploración (azar propio, ADR-015). Van
    // DESPUÉS de las listas de celdas (la Región 1 y la M3 no las ven) y
    // ANTES de los biomas (que las tratan como muro: la M4A no cambia).
    this.ex = World.legacyOnly || World.noExplore ? null : buildExploreLayer(this, { T, FL, DIL });
    // M4A: capa de biomas (terreno, accesorios, obstáculos; azar propio, ADR-014)
    this.bio = World.legacyOnly || World.noBiomes ? null : buildBiomeLayer(this, { T, FL });
    // M4B: recursos, restos, peligros y guardianes (evitan los obstáculos de los biomas)
    this.ex?.populate();
    // M5B: volumen para el parkour (obstáculos, plataformas, pasos bajos,
    // refugios y escondites). Azar propio; no toca la rejilla (ADR-017).
    this.pkCtx = null;
    this.pk = World.legacyOnly || World.noParkour ? null : buildParkourLayer(this, { T, FL });
    // M6B-1: población de especies (encuentros, manadas, guaridas, callejones).
    // La última y con azar propio: no mueve nada de lo anterior.
    this.pop = World.legacyOnly || World.noPop ? null : buildPopulation(this, { T, FL, DIL });
    // M6B-2: la Cámara del Custodio, tallada en roca maciza del subsuelo
    // (fuera de la Región 1, sin azar, después de todo lo anterior)
    this.chamber = World.legacyOnly || World.noChamber ? null : carveGuardianChamber(this, { T, FL });
    this.courts = this.courtVersion && this.pk ? buildCourts(this,T,DIL) : [];
    // EXP-01: espacios interiores en la masa sólida de la expansión (salas,
    // pasadizos, refugios, cámaras…). Lo último, con azar propio: los portones
    // van al final de w.gates y nada de lo anterior se mueve.
    this.hollows = World.legacyOnly || World.noHollows ? null : carveHollows(this, { T, FL, DIL });
    // EXP-01B: los pasos de la R2 a la R3 se abren al final (la R2 no cambia)
    if (!World.legacyOnly) finishR3Links(this, { T, FL, DIL });
    // EXP-01B §7–§8: refugios y relatos de la R3 (azar propio, lo último de todo)
    this.refugios = World.legacyOnly || World.noRefugios ? null : placeRefugios(this, { T });
    // EXP-01B §5: el vestido de la R3 (caídos, campamentos, trampas del paso A–B, anclas del Distrito)
    this.vestido = World.legacyOnly || World.noVestido ? null : placeVestido(this, { T });
    // EXP-01B §5/§6: escaleras, plantas altas y balcones de la R3 (rasgos de la capa
    // de parkour, azar propio, después de todo: nada de lo anterior se mueve)
    this.vertical = World.legacyOnly || World.noVertical || !this.pk ? null : placeVertical(this, { T });
    // EXP-01B: ninguna aparición de criatura queda en suelo bloqueado por lo tallado después
    if (this.pop) this.pop.settle();
    // G2 · Sector 3: la ciudadela, lo último de todo y con azar propio (src/g2/s03/world/layer.js)
    this.g2s03 = this.g2opt && !World.legacyOnly && !World.noG2 ? buildS03(this, { T, FL, DIL }) : null;
  }

  /** Puerta por índice de la rejilla: las de la R1 (0..) o los portones de la expansión (GATE_BASE..). */
  /** EXP-01B §10: rutas, territorios, caza, agua, huidas… para la EXP-02 (a petición; datos de la generación, no se guardan). */
  ecoPrep() { if (this._ecoprep === undefined) this._ecoprep = World.legacyOnly ? null : buildEcoPrep(this, { T, DIL }); return this._ecoprep; }

  doorAt(di) { return di >= GATE_BASE ? this.gates[di - GATE_BASE] : this.doors[di]; }

  /* ============================================================
     FASE 1 — generación lógica (idéntica en espíritu a la v1,
     pero todo vive en this.l* hasta que dilate() la expande)
     ============================================================ */

  buildLogical() {
    const rng = this.rng;
    // el bloque central (El Área) es mucho más grande que los sectores: en la
    // película es una pradera enorme con bosque, chozas y huerto.
    // v19: sectores más grandes (17–21 celdas lógicas, antes 13–17): el
    // laberinto crece ~40 % en superficie; El Área conserva su tamaño
    const colW = [17 + 2 * rng.int(3), 23 + 2 * rng.int(3), 17 + 2 * rng.int(3)];
    const rowH = [17 + 2 * rng.int(3), 23 + 2 * rng.int(3), 17 + 2 * rng.int(3)];
    const lw = colW[0] + colW[1] + colW[2], lh = rowH[0] + rowH[1] + rowH[2];
    this.lw = lw; this.lh = lh;
    const xs = [0, colW[0], colW[0] + colW[1]];
    const ys = [0, rowH[0], rowH[0] + rowH[1]];

    this.blocks = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const def = SECTOR_DEF.find((d) => d.r === r && d.c === c);
        this.blocks[r * 3 + c] = {
          i: r * 3 + c, r, c, x0: xs[c], y0: ys[r], w: colW[c], h: rowH[r],
          sector: def ? def.n : 0, biome: def ? def.biome : BIOME.GLADE, isGlade: !def,
        };
      }
    }

    const N = lw * lh;
    this.lgrid = [new Uint8Array(N).fill(T.WALL), new Uint8Array(N).fill(T.WALL)];
    this.lregion = [new Uint8Array(N), new Uint8Array(N)];
    this.lbiome = [new Uint8Array(N), new Uint8Array(N)];
    this.lsky = [new Uint8Array(N), new Uint8Array(N)];
    this.ldoorIdx = [new Int16Array(N).fill(-1), new Int16Array(N).fill(-1)];
    this.doors = [];

    for (const b of this.blocks) {
      for (let y = b.y0; y < b.y0 + b.h; y++) {
        for (let x = b.x0; x < b.x0 + b.w; x++) {
          const i = y * lw + x;
          this.lregion[FL.SURFACE][i] = b.sector;
          this.lbiome[FL.SURFACE][i] = b.biome;
          this.lregion[FL.UNDER][i] = b.sector;
          this.lbiome[FL.UNDER][i] = BIOME.CRUEL;
        }
      }
    }

    // V19: el sector de salida (una esquina) se decide antes de tallar: su
    // borde exterior es el Acantilado y su laberinto ocupa el resto
    const corners = this.blocks.filter((b) => !b.isGlade && (b.r === 0 || b.r === 2) && (b.c === 0 || b.c === 2));
    const eb = rng.pick(corners);
    eb.cliff = { side: eb.r === 0 ? 'top' : 'bottom', S: CLIFF_ROWS };
    this.exitBlock = eb;

    for (const b of this.blocks) {
      if (b.isGlade) this.carveGlade(b);
      else this.carveMaze(FL.SURFACE, this.mazeRect(b), b.biome === BIOME.B ? 0.12 : 0.07);
    }
    this.carveCliff(eb);
    this.carveUnderground();

    // zonas sin techo (ruinas a cielo abierto) en el bioma C
    for (const b of this.blocks) {
      if (b.biome !== BIOME.C) continue;
      const n = 1 + rng.int(2);
      for (let k = 0; k < n; k++) {
        const px = b.x0 + 3 + rng.int(Math.max(1, b.w - 5));
        const py = b.y0 + 3 + rng.int(Math.max(1, b.h - 5));
        for (let y = py; y < Math.min(b.y0 + b.h - 1, py + 2); y++) {
          for (let x = px; x < Math.min(b.x0 + b.w - 1, px + 2); x++) {
            const i = y * lw + x;
            if (this.lgrid[FL.SURFACE][i] === T.WALL) this.lgrid[FL.SURFACE][i] = T.FLOOR;
            this.lsky[FL.SURFACE][i] = 1;
          }
        }
      }
    }

    this.placeDoors();
    this.placeHatches();
    this.placeExit();
  }

  /** Rectángulo lógico donde se talla el laberinto de un bloque (el del
      Acantilado cede sus filas exteriores al vacío). */
  mazeRect(b) {
    if (!b.cliff) return b;
    const S = b.cliff.S;
    return b.cliff.side === 'top' ? { x0: b.x0, y0: b.y0 + S, w: b.w, h: b.h - S } : { x0: b.x0, y0: b.y0, w: b.w, h: b.h - S };
  }

  /** ¿La celda lógica está en la franja del Acantilado? */
  inCliffL(lx, ly) {
    const b = this.exitBlock;
    if (!b || !b.cliff || lx < b.x0 || lx >= b.x0 + b.w) return false;
    const S = b.cliff.S;
    return b.cliff.side === 'top' ? ly >= b.y0 && ly < b.y0 + S : ly >= b.y0 + b.h - S && ly < b.y0 + b.h;
  }

  /** Franja exterior del sector de salida: una cornisa de piedra y, más allá,
      el vacío (el borde del mundo queda abierto al cielo). Dos aberturas
      unen el laberinto con la cornisa. Las losas sobre el vacío y la
      plataforma del Agujero se tallan a escala física (buildCliffPhysical). */
  carveCliff(b) {
    const g = this.lgrid[FL.SURFACE], W = this.lw, S = b.cliff.S, top = b.cliff.side === 'top';
    const ledge = top ? b.y0 + S - 1 : b.y0 + b.h - S;
    const wall = top ? b.y0 + S : b.y0 + b.h - S - 1;          // borde del laberinto recortado
    const inner = top ? b.y0 + S + 1 : b.y0 + b.h - S - 2;     // primera fila de pasillos
    const xa = b.c === 0 ? b.x0 : b.x0 + 1, xb = b.c === 2 ? b.x0 + b.w - 1 : b.x0 + b.w - 2;
    for (let k = 0; k < S; k++) {
      const y = top ? b.y0 + k : b.y0 + b.h - 1 - k;
      for (let x = b.x0; x < b.x0 + b.w; x++) {
        const i = y * W + x;
        this.lsky[FL.SURFACE][i] = 1;
        if (y === ledge) g[i] = x > b.x0 && x < b.x0 + b.w - 1 ? T.FLOOR : T.WALL;
        else g[i] = x >= xa && x <= xb ? T.VOID : T.WALL;
      }
    }
    // dos aberturas del laberinto a la cornisa (donde hay pasillo detrás)
    const opts = [];
    for (let x = b.x0 + 1; x < b.x0 + b.w - 1; x += 2) if (g[inner * W + x] === T.FLOOR) opts.push(x);
    this.rng.shuffle(opts);
    for (const x of opts.slice(0, 2)) g[wall * W + x] = T.FLOOR;
    if (!opts.length) g[wall * W + b.x0 + 1] = T.FLOOR;
  }

  carveMaze(floor, block, braid = 0.08) {
    const g = this.lgrid[floor], W = this.lw, rng = this.rng;
    const { x0, y0, w, h } = block;
    const startX = x0 + 1, startY = y0 + 1;
    g[startY * W + startX] = T.FLOOR;
    const stack = [[startX, startY]];
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const dirs = rng.shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]);
      let moved = false;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > x0 && nx < x0 + w - 1 && ny > y0 && ny < y0 + h - 1 && g[ny * W + nx] === T.WALL) {
          g[(cy + dy / 2) * W + (cx + dx / 2)] = T.FLOOR;
          g[ny * W + nx] = T.FLOOR;
          stack.push([nx, ny]);
          moved = true;
          break;
        }
      }
      if (!moved) stack.pop();
    }
    // trenzado: abre bucles para que huir sea posible
    for (let y = y0 + 1; y < y0 + h - 1; y++) {
      for (let x = x0 + 1; x < x0 + w - 1; x++) {
        if (g[y * W + x] !== T.WALL || !rng.chance(braid)) continue;
        const horiz = g[y * W + (x - 1)] === T.FLOOR && g[y * W + (x + 1)] === T.FLOOR;
        const vert = g[(y - 1) * W + x] === T.FLOOR && g[(y + 1) * W + x] === T.FLOOR;
        if (horiz || vert) g[y * W + x] = T.FLOOR;
      }
    }
  }

  carveGlade(block) {
    const g = this.lgrid[FL.SURFACE], W = this.lw;
    const { x0, y0, w, h } = block;
    // pradera abierta: sin pilares de muro (eran monolitos de 16u de alto
    // en mitad del Área); la decoración real (chozas, árboles…) se pone
    // después, a escala física, en decorateGlade().
    for (let y = y0 + 1; y < y0 + h - 1; y++) {
      for (let x = x0 + 1; x < x0 + w - 1; x++) {
        g[y * W + x] = T.FLOOR;
        this.lsky[FL.SURFACE][y * W + x] = 1;
      }
    }
  }

  carveUnderground() {
    const g = this.lgrid[FL.UNDER], W = this.lw, H = this.lh, rng = this.rng;
    g[1 * W + 1] = T.FLOOR;
    const stack = [[1, 1]];
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const dirs = rng.shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]);
      let moved = false;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > 0 && nx < W - 1 && ny > 0 && ny < H - 1 && g[ny * W + nx] === T.WALL) {
          g[(cy + dy / 2) * W + (cx + dx / 2)] = T.FLOOR;
          g[ny * W + nx] = T.FLOOR;
          stack.push([nx, ny]);
          moved = true;
          break;
        }
      }
      if (!moved) stack.pop();
    }
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (g[y * W + x] !== T.WALL || !rng.chance(0.045)) continue;
        const horiz = g[y * W + (x - 1)] === T.FLOOR && g[y * W + (x + 1)] === T.FLOOR;
        const vert = g[(y - 1) * W + x] === T.FLOOR && g[(y + 1) * W + x] === T.FLOOR;
        if (horiz || vert) g[y * W + x] = T.FLOOR;
      }
    }
    // cámaras CRUEL
    for (let k = 0; k < 6; k++) {
      const cx = 3 + rng.int(Math.max(1, W - 7)), cy = 3 + rng.int(Math.max(1, H - 7));
      for (let y = cy; y < Math.min(H - 1, cy + 4); y++) {
        for (let x = cx; x < Math.min(W - 1, cx + 4); x++) g[y * W + x] = T.FLOOR;
      }
    }
  }

  carveDoorAxis(x, y, axis) {
    const g = this.lgrid[FL.SURFACE], W = this.lw;
    const set = (xx, yy) => { if (g[yy * W + xx] === T.WALL) g[yy * W + xx] = T.FLOOR; };
    if (axis === 'v') { set(x, y - 1); set(x, y - 2); set(x, y + 1); set(x, y + 2); }
    else { set(x - 1, y); set(x - 2, y); set(x + 1, y); set(x + 2, y); }
  }

  makeDoor(ia, ib) {
    const A = this.blocks[ia], B = this.blocks[ib];
    const rng = this.rng;
    let x, y, axis;
    if (A.c === B.c) {
      axis = 'v';
      const top = A.r < B.r ? A : B;
      const xr0 = Math.max(A.x0, B.x0) + 1, xr1 = Math.min(A.x0 + A.w, B.x0 + B.w) - 2;
      x = xr0 + 2 * rng.int(Math.max(1, Math.floor((xr1 - xr0) / 2)));
      y = top.y0 + top.h - 1;
    } else {
      axis = 'h';
      const left = A.c < B.c ? A : B;
      let yr0 = Math.max(A.y0, B.y0) + 1, yr1 = Math.min(A.y0 + A.h, B.y0 + B.h) - 2;
      for (const K of [A, B]) {
        if (!K.cliff) continue;
        if (K.cliff.side === 'top') yr0 = Math.max(yr0, K.y0 + K.cliff.S + 1);
        else yr1 = Math.min(yr1, K.y0 + K.h - K.cliff.S - 2);
      }
      y = yr0 + 2 * rng.int(Math.max(1, Math.floor((yr1 - yr0) / 2)));
      x = left.x0 + left.w - 1;
    }
    this.carveDoorAxis(x, y, axis);

    const i = y * this.lw + x;
    const d = { x, y, axis, open: 1, target: 1, id: this.doors.length };
    this.doors.push(d);
    this.lgrid[FL.SURFACE][i] = T.DOOR;
    this.ldoorIdx[FL.SURFACE][i] = d.id;
  }

  placeDoors() {
    for (const o of [1, 5, 7, 3]) { this.makeDoor(GLADE, o); this.doors[this.doors.length - 1].glade = true; }
    const ring = [[0, 1], [1, 2], [2, 5], [5, 8], [8, 7], [7, 6], [6, 3], [3, 0]];
    for (const [a, b] of ring) this.makeDoor(a, b);
  }

  randomFloorInBlock(floor, block, avoidCenter = 0) {
    const g = this.lgrid[floor], W = this.lw, rng = this.rng;
    const cx = block.x0 + (block.w >> 1), cy = block.y0 + (block.h >> 1);
    for (let tries = 0; tries < 400; tries++) {
      const x = block.x0 + 2 + rng.int(Math.max(1, block.w - 4));
      const y = block.y0 + 2 + rng.int(Math.max(1, block.h - 4));
      if (avoidCenter && Math.abs(x - cx) <= avoidCenter && Math.abs(y - cy) <= avoidCenter) continue;
      if (floor === FL.SURFACE && this.inCliffL(x, y)) continue;
      if (g[y * W + x] === T.FLOOR) return { x, y };
    }
    for (let y = block.y0 + 1; y < block.y0 + block.h - 1; y++) {
      for (let x = block.x0 + 1; x < block.x0 + block.w - 1; x++) if (g[y * W + x] === T.FLOOR) return { x, y };
    }
    return { x: cx, y: cy };
  }

  placeHatches() {
    this.hatches = [];
    const W = this.lw;
    const addHatch = (block) => {
      // la escotilla del Área nunca en el centro: ahí está la Caja
      const { x, y } = this.randomFloorInBlock(FL.SURFACE, block, block.isGlade ? 4 : 0);
      this.lgrid[FL.SURFACE][y * W + x] = T.HATCH_DOWN;
      this.lgrid[FL.UNDER][y * W + x] = T.HATCH_UP;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = (y + dy) * W + (x + dx);
        if (this.lgrid[FL.SURFACE][ni] === T.WALL) this.lgrid[FL.SURFACE][ni] = T.FLOOR;
        if (this.lgrid[FL.UNDER][ni] === T.WALL) this.lgrid[FL.UNDER][ni] = T.FLOOR;
      }
      this.hatches.push({ x, y });
    };
    addHatch(this.blocks[GLADE]);
    const candidates = this.blocks.filter((b) => !b.isGlade);
    this.rng.shuffle(candidates);
    addHatch(candidates[0]);
    addHatch(candidates[1]);
  }

  placeExit() {
    // V19: la salida es el Agujero de los Griever, sobre el vacío del
    // Acantilado; su posición física se fija en buildCliffPhysical()
    const b = this.exitBlock;
    this.exit = { x: b.x0 + (b.w >> 1), y: b.y0, region: b.sector };
  }

  /* ============================================================
     FASE 2 — dilatación: cada celda lógica -> bloque DIL×DIL físico
     ============================================================ */

  dilate() {
    const lw = this.lw, lh = this.lh;
    const W = lw * DIL, H = lh * DIL;
    this.W = W; this.H = H;
    const N = W * H;
    this.grid = [new Uint8Array(N), new Uint8Array(N)];
    this.region = [new Uint8Array(N), new Uint8Array(N)];
    this.biome = [new Uint8Array(N), new Uint8Array(N)];
    this.sky = [new Uint8Array(N), new Uint8Array(N)];
    this.wallH = [new Uint16Array(N), new Uint16Array(N)];
    this.ceilH = [new Uint16Array(N), new Uint16Array(N)];
    this.doorIdx = [new Int16Array(N).fill(-1), new Int16Array(N).fill(-1)];

    for (let f = 0; f < 2; f++) {
      const lgrid = this.lgrid[f], lregion = this.lregion[f], lbiome = this.lbiome[f], lsky = this.lsky[f], ldoorIdx = this.ldoorIdx[f];
      const grid = this.grid[f], region = this.region[f], biome = this.biome[f], sky = this.sky[f], wallH = this.wallH[f], ceilH = this.ceilH[f], doorIdx = this.doorIdx[f];
      for (let ly = 0; ly < lh; ly++) {
        for (let lx = 0; lx < lw; lx++) {
          const li = ly * lw + lx;
          const t = lgrid[li], bio = lbiome[li], reg = lregion[li], skyv = lsky[li], did = ldoorIdx[li];
          const h = HEIGHTS[bio];
          const py0 = ly * DIL, px0 = lx * DIL;
          for (let dy = 0; dy < DIL; dy++) {
            const rowBase = (py0 + dy) * W + px0;
            for (let dx = 0; dx < DIL; dx++) {
              const pi = rowBase + dx;
              grid[pi] = t; region[pi] = reg; biome[pi] = bio; sky[pi] = skyv;
              wallH[pi] = h; ceilH[pi] = h;
              if (did >= 0) doorIdx[pi] = did;
            }
          }
        }
      }
    }

    // remapea a coordenadas físicas todo lo que se calculó en fase lógica
    this.hatches = this.hatches.map((h) => ({ x: h.x * DIL, y: h.y * DIL }));
    this.exit = { x: this.exit.x * DIL, y: this.exit.y * DIL, region: this.exit.region };
    for (const d of this.doors) { d.x *= DIL; d.y *= DIL; }
    for (const b of this.blocks) { b.x0 *= DIL; b.y0 *= DIL; b.w *= DIL; b.h *= DIL; }

    const gb = this.blocks[GLADE];
    this.spawn = { x: gb.x0 + gb.w / 2, y: gb.y0 + gb.h / 2, dir: -Math.PI / 2, floor: FL.SURFACE };

    // campo de flujo (BFS compartido): estructuras reutilizables, a tamaño físico
    this.flowDist = new Int32Array(N);
    this.flowStamp = new Int32Array(N).fill(-1);
    this.flowQueue = new Int32Array(N);
    this.flowStampId = 0;
    this.flowValidFloor = -1;
  }

  /* ============================================================
     V19 — El Acantilado a escala física: losas sobre el vacío (un
     sendero de 2 u en zigzag) hasta la plataforma del Agujero de los
     Griever, donde está el panel de la secuencia (T.EXIT).
     ============================================================ */
  buildCliffPhysical() {
    const b = this.exitBlock;
    if (!b || !b.cliff) return;
    const W = this.W, g = this.grid[FL.SURFACE], top = b.cliff.side === 'top';
    const S = b.cliff.S * DIL, V = (b.cliff.S - 1) * DIL;      // franja completa y vacío
    const edge = top ? b.y0 + V : b.y0 + b.h - V - 1;          // fila de la cornisa pegada al vacío
    const yOf = (u) => (top ? edge - u : edge + u);            // u = metros hacia el vacío (0 = cornisa)
    this.cliffRect = top ? { x0: b.x0, y0: b.y0, x1: b.x0 + b.w, y1: b.y0 + S } : { x0: b.x0, y0: b.y0 + b.h - S, x1: b.x0 + b.w, y1: b.y0 + b.h };
    const rng = makeRng((this.seed ^ 0xC11FF) >>> 0);
    const lx0 = b.x0 + DIL + 2, lx1 = b.x0 + b.w - DIL - 3;    // la cornisa (entre los muros de los lados)
    const left = rng.next() < 0.5;
    const pcx = Math.round(left ? lx0 + (lx1 - lx0) * 0.22 : lx0 + (lx1 - lx0) * 0.78);
    const xs = Math.round(left ? lx0 + (lx1 - lx0) * 0.78 : lx0 + (lx1 - lx0) * 0.22);
    const set = (x, u, t = T.FLOOR) => {
      const y = yOf(u);
      if (x < 0 || y < 0 || x >= W || y >= this.H) return;
      const i = y * W + x;
      if (g[i] === T.VOID || g[i] === T.FLOOR) g[i] = t;
    };
    // sendero: tramos rectos de 2 u de ancho, en zigzag hacia afuera y de lado
    const x1 = Math.round(xs + (pcx - xs) * 0.36), x2 = Math.round(xs + (pcx - xs) * 0.7);
    const pts = [[xs, 0], [xs, 3], [x1, 3], [x1, 9], [x2, 9], [x2, 4], [pcx, 4], [pcx, 7]];
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, au] = pts[k], [bx, bu] = pts[k + 1];
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx) + 1; x++) {
        for (let u = Math.min(au, bu); u <= Math.max(au, bu) + 1; u++) set(x, u);
      }
    }
    // plataforma del Agujero (10 × 8) y el Agujero con el panel (4 × 4)
    for (let x = pcx - 4; x <= pcx + 5; x++) for (let u = 7; u <= 14; u++) set(x, u);
    for (let x = pcx - 1; x <= pcx + 2; x++) for (let u = 9; u <= 12; u++) set(x, u, T.EXIT);
    const hx = pcx + 1, hy = (yOf(9) + yOf(12)) / 2 + 0.5;
    this.exit = { x: hx - DIL / 2, y: hy - DIL / 2, region: b.sector };
    this.cliff = {
      side: b.cliff.side, rect: this.cliffRect, hole: { x: hx, y: hy },
      // el panel, junto a la boca del Agujero; la pantalla mira a la cornisa
      // (se maneja de pie entre la cornisa y el panel, en la fila u = 8)
      panel: { x: hx + 3.5, y: yOf(9) + 0.5, face: top ? 1 : -1 },
      path: pts.map(([x, u]) => ({ x: x + 1, y: yOf(u) + 0.5 })),
      ledgeY: edge + 0.5, edge, top,
    };
  }

  /** ¿Celda física de losa o plataforma (suelo colgado sobre el vacío)? */
  isSlab(x, y) {
    const c = this.cliff;
    if (!c || !this.inCliff(x, y)) return false;
    return c.top ? y < c.edge : y > c.edge;
  }

  /** ¿Punto físico en la franja del Acantilado (cornisa, losas o vacío)? */
  inCliff(x, y) {
    const r = this.cliffRect;
    return !!r && x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
  }

  /* ============================================================
     FASE 3 — El Área como en la película: la Caja (ascensor) en el
     centro, chozas, un bosque en una esquina, huerto y fogata. Todo a
     escala física; árboles y paredes de choza son T.PROP (bloquean el
     paso pero no son muros del laberinto). Se dejan libres los
     carriles entre cada puerta del Área y el centro.
     ============================================================ */

  decorateGlade() {
    const gb = this.blocks[GLADE];
    const W = this.W, H = this.H, g = this.grid[FL.SURFACE], rng = this.rng;
    const ix0 = gb.x0 + DIL + 3, iy0 = gb.y0 + DIL + 3;
    const ix1 = gb.x0 + gb.w - DIL - 3, iy1 = gb.y0 + gb.h - DIL - 3;
    const cx = Math.floor(this.spawn.x), cy = Math.floor(this.spawn.y);
    const reserved = new Uint8Array(W * H);
    const inside = (x, y) => x >= ix0 && y >= iy0 && x < ix1 && y < iy1;
    const reserveRect = (x0, y0, x1, y1) => {
      for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
        for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) reserved[y * W + x] = 1;
      }
    };
    const lanes = new Uint8Array(W * H); // carriles de paso (puertas, chozas)
    const reserveSegment = (ax, ay, bx, by, rad, also = null) => {
      const minX = Math.floor(Math.min(ax, bx) - rad), maxX = Math.ceil(Math.max(ax, bx) + rad);
      const minY = Math.floor(Math.min(ay, by) - rad), maxY = Math.ceil(Math.max(ay, by) + rad);
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
      for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
        for (let x = Math.max(0, minX); x <= Math.min(W - 1, maxX); x++) {
          const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * vx + (y + 0.5 - ay) * vy) / l2));
          const dx = x + 0.5 - (ax + vx * t), dy = y + 0.5 - (ay + vy * t);
          if (dx * dx + dy * dy <= rad * rad) { reserved[y * W + x] = 1; if (also && dx * dx + dy * dy <= 3.4 * 3.4) also[y * W + x] = 1; }
        }
      }
    };
    const rectFree = (x0, y0, x1, y1) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          if (!inside(x, y) || reserved[y * W + x] || g[y * W + x] !== T.FLOOR) return false;
        }
      }
      return true;
    };

    const decor = { box: { x0: cx - 2, y0: cy - 2, size: 4 }, huts: [], trees: [], garden: null, campfire: null };

    // plaza central con la Caja, carriles a las 4 puertas y escotilla
    reserveRect(cx - 11, cy - 11, cx + 11, cy + 11);
    for (const d of this.doors) {
      const dcx = d.x + DIL / 2, dcy = d.y + DIL / 2;
      const nearGlade = dcx >= gb.x0 - DIL && dcx <= gb.x0 + gb.w + DIL && dcy >= gb.y0 - DIL && dcy <= gb.y0 + gb.h + DIL;
      if (nearGlade) reserveSegment(dcx, dcy, cx + 0.5, cy + 0.5, 6, lanes);
    }
    for (const h of this.hatches) reserveRect(h.x - 4, h.y - 4, h.x + DIL + 4, h.y + DIL + 4);

    // chozas: una casa grande (la "Hacienda") y cuatro chozas
    const hutSizes = [[13, 10, 'main'], [8, 8, 'hut'], [8, 8, 'hut'], [9, 7, 'hut'], [7, 8, 'hut']];
    for (const [hw, hh, kind] of hutSizes) {
      for (let tries = 0; tries < 300; tries++) {
        const x0 = ix0 + rng.int(Math.max(1, ix1 - ix0 - hw));
        const y0 = iy0 + rng.int(Math.max(1, iy1 - iy0 - hh));
        if (!rectFree(x0 - 2, y0 - 2, x0 + hw + 2, y0 + hh + 2)) continue;
        // la puerta mira hacia el centro del Área
        const hcx = x0 + hw / 2, hcy = y0 + hh / 2;
        const ddx = cx - hcx, ddy = cy - hcy;
        const door = Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 'e' : 'w') : (ddy > 0 ? 's' : 'n');
        const hut = { x0, y0, w: hw, h: hh, door, kind, interior: [] };
        const gapA = door === 'n' || door === 's' ? x0 + (hw >> 1) - 1 : y0 + (hh >> 1) - 1;
        for (let y = y0; y < y0 + hh; y++) {
          for (let x = x0; x < x0 + hw; x++) {
            const ring = x === x0 || y === y0 || x === x0 + hw - 1 || y === y0 + hh - 1;
            if (!ring) { hut.interior.push({ x: x + 0.5, y: y + 0.5 }); continue; }
            const inGap = (door === 'n' && y === y0 && x >= gapA && x <= gapA + 1)
              || (door === 's' && y === y0 + hh - 1 && x >= gapA && x <= gapA + 1)
              || (door === 'w' && x === x0 && y >= gapA && y <= gapA + 1)
              || (door === 'e' && x === x0 + hw - 1 && y >= gapA && y <= gapA + 1);
            if (!inGap) g[y * W + x] = T.PROP;
          }
        }
        reserveRect(x0 - 3, y0 - 3, x0 + hw + 3, y0 + hh + 3);
        // camino libre desde la puerta de la choza hacia el centro
        reserveSegment(hcx, hcy, cx + 0.5, cy + 0.5, 2.2, lanes);
        decor.huts.push(hut);
        break;
      }
    }

    // huerto (decorativo, se puede pisar)
    for (let tries = 0; tries < 200; tries++) {
      const gw = 12, gh = 7;
      const x0 = ix0 + rng.int(Math.max(1, ix1 - ix0 - gw)), y0 = iy0 + rng.int(Math.max(1, iy1 - iy0 - gh));
      if (!rectFree(x0, y0, x0 + gw, y0 + gh)) continue;
      decor.garden = { x0, y0, w: gw, h: gh };
      reserveRect(x0 - 2, y0 - 2, x0 + gw + 2, y0 + gh + 2);
      break;
    }

    // fogata junto a la plaza (2x2 celdas de piedras: no se atraviesa)
    const fx = cx + 6, fy = cy + 5;
    for (let y = fy; y < fy + 2; y++) for (let x = fx; x < fx + 2; x++) g[y * W + x] = T.PROP;
    decor.campfire = { x: fx + 1, y: fy + 1 };

    // árboles: un bosque denso en una esquina (los "Muertos" de la película)
    // y algunos sueltos por la pradera. Cada tronco ocupa 1 celda.
    const placeTree = (x, y, minD) => {
      if (!inside(x, y) || reserved[y * W + x] || g[y * W + x] !== T.FLOOR) return false;
      for (const t of decor.trees) {
        const dx = t.x - (x + 0.5), dy = t.y - (y + 0.5);
        if (dx * dx + dy * dy < minD * minD) return false;
      }
      g[y * W + x] = T.PROP;
      decor.trees.push({ x: x + 0.5, y: y + 0.5, s: 0.8 + rng.range(0, 0.6), kind: rng.chance(0.45) ? 1 : 0 });
      return true;
    };
    const qx = rng.chance(0.5), qy = rng.chance(0.5);
    const fw = Math.floor((ix1 - ix0) * 0.42), fh = Math.floor((iy1 - iy0) * 0.42);
    const fx0 = qx ? ix1 - fw : ix0, fy0 = qy ? iy1 - fh : iy0;
    for (let k = 0, placed = 0; k < 900 && placed < 46; k++) {
      if (placeTree(fx0 + rng.int(fw), fy0 + rng.int(fh), 3.2)) placed++;
    }
    for (let k = 0, placed = 0; k < 700 && placed < 22; k++) {
      if (placeTree(ix0 + rng.int(ix1 - ix0), iy0 + rng.int(iy1 - iy0), 6)) placed++;
    }
    decor.forest = { x0: fx0, y0: fy0, w: fw, h: fh };
    decor.stalls = this._placeStalls(decor, lanes, ix0, iy0, ix1, iy1);
    this.decor = decor;
  }

  /** v13: puestos de los Primeros (mesa de 2×1 con toldo) en corro
      alrededor de la fogata, sin tapar carriles, chozas ni la Caja. El
      vendedor se queda detrás de la mesa, mirando al fuego. Usa su propio
      generador para no alterar el resto del mundo de cada semilla. */
  _placeStalls(decor, lanes, ix0, iy0, ix1, iy1) {
    const W = this.W, g = this.grid[FL.SURFACE];
    const cf = decor.campfire, box = decor.box;
    const bcx = box.x0 + box.size / 2, bcy = box.y0 + box.size / 2;
    const rng = makeRng((this.seed ^ 0x57a11) >>> 0);
    const ids = ['silas', 'mara', 'brann', 'teo'];
    const base = [0.55, 1.85, 3.4, 5.0];
    const taken = [];
    const free = (x, y) => x >= ix0 && y >= iy0 && x < ix1 && y < iy1 && g[y * W + x] === T.FLOOR && !lanes[y * W + x]
      && !taken.some((t) => Math.abs(t.x - x) < 1 && Math.abs(t.y - y) < 1);
    const out = [];
    ids.forEach((id, k) => {
      for (let tries = 0; tries < 160; tries++) {
        const a = base[k] + (tries ? (rng.next() - 0.5) * Math.min(6.2, 0.3 + tries * 0.08) : 0);
        const R = 5.2 + (tries > 8 ? rng.next() * Math.min(6, tries * 0.08) : 0);
        const tx = Math.floor(cf.x + Math.cos(a) * R), ty = Math.floor(cf.y + Math.sin(a) * R);
        const alongY = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
        const cells = alongY ? [[tx, ty], [tx, ty + 1]] : [[tx, ty], [tx + 1, ty]];
        const ccx = alongY ? tx + 0.5 : tx + 1, ccy = alongY ? ty + 1 : ty + 0.5;
        // el vendedor, detrás de la mesa (lejos del fuego)
        const rx = ccx - cf.x, ry = ccy - cf.y, rl = Math.hypot(rx, ry) || 1;
        const nx = ccx + (alongY ? Math.sign(rx) * 1.25 : 0), ny = ccy + (alongY ? 0 : Math.sign(ry) * 1.25);
        if (Math.hypot(ccx - bcx, ccy - bcy) < 5.5 || Math.hypot(ccx - cf.x, ccy - cf.y) < 3.6) continue;
        let ok = true;
        for (const [x, y] of cells) for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) if (!free(x + dx, y + dy)) ok = false;
        if (!ok || !free(Math.floor(nx), Math.floor(ny))) continue;
        for (const [x, y] of cells) { g[y * W + x] = T.PROP; taken.push({ x, y }); }
        taken.push({ x: Math.floor(nx), y: Math.floor(ny) });
        out.push({ id, x: ccx, y: ccy, alongY, face: alongY ? (rx > 0 ? Math.PI : 0) : (ry > 0 ? -Math.PI / 2 : Math.PI / 2), nx, ny });
        void rl;
        return;
      }
      // sin sitio para una mesa: una manta en el suelo con sus cajas (no bloquea)
      for (let tries = 0; tries < 300; tries++) {
        const a = rng.next() * Math.PI * 2, R = 4 + rng.next() * 9;
        const x = Math.floor(cf.x + Math.cos(a) * R), y = Math.floor(cf.y + Math.sin(a) * R);
        if (Math.hypot(x + 0.5 - bcx, y + 0.5 - bcy) < 5 || !free(x, y) || !free(x + 1, y) || !free(x, y + 1)) continue;
        taken.push({ x, y });
        const rx = x + 0.5 - cf.x, ry = y + 0.5 - cf.y, rl = Math.hypot(rx, ry) || 1;
        out.push({ id, x: x + 0.5 - (rx / rl) * 0.9, y: y + 0.5 - (ry / rl) * 0.9, mat: true, alongY: Math.abs(rx) > Math.abs(ry), face: Math.atan2(-ry / rl, -rx / rl), nx: x + 0.5, ny: y + 0.5 });
        return;
      }
    });
    return out;
  }

  /* ============================================================
     v13 — El Laberinto se mueve de noche: re-excava un sector entero
     (mismas puertas, escotillas y salida, pasillos nuevos). Devuelve
     el rectángulo físico afectado para reconstruir malla y mapa.
     ============================================================ */

  reshuffleSector(sector, seed) {
    const b = this.blocks.find((x) => x.sector === sector);
    if (!b || b === this.exitBlock) return null;   // V19: el Acantilado no se mueve
    if (sector === 3 && this.g2s03) return this.g2s03.reshuffle ? this.g2s03.reshuffle(seed) : null;   // G2: sólo ramales seguros
    const lb = { x0: b.x0 / DIL, y0: b.y0 / DIL, w: b.w / DIL, h: b.h / DIL };
    const g = this.lgrid[FL.SURFACE], LW = this.lw;
    // celdas especiales del interior (escotilla, salida) que hay que conservar
    const keep = [];
    for (let y = lb.y0 + 1; y < lb.y0 + lb.h - 1; y++) {
      for (let x = lb.x0 + 1; x < lb.x0 + lb.w - 1; x++) {
        const t = g[y * LW + x];
        if (t === T.HATCH_DOWN || t === T.EXIT) keep.push({ x, y, t });
        g[y * LW + x] = T.WALL;
      }
    }
    const saved = this.rng;
    this.rng = makeRng(seed >>> 0);
    this.carveMaze(FL.SURFACE, lb, lb.w > 0 && this.blocks.find((x) => x.sector === sector).biome === BIOME.B ? 0.12 : 0.07);
    this.rng = saved;
    const inside = (x, y) => x > lb.x0 && y > lb.y0 && x < lb.x0 + lb.w - 1 && y < lb.y0 + lb.h - 1;
    for (const k of keep) {
      g[k.y * LW + k.x] = k.t;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (inside(k.x + dx, k.y + dy) && g[(k.y + dy) * LW + k.x + dx] === T.WALL) g[(k.y + dy) * LW + k.x + dx] = T.FLOOR;
      }
    }
    // los pasillos de las puertas del sector
    for (const d of this.doors) {
      const lx = d.x / DIL, ly = d.y / DIL;
      if (lx >= lb.x0 - 1 && ly >= lb.y0 - 1 && lx <= lb.x0 + lb.w && ly <= lb.y0 + lb.h) {
        const set = (xx, yy) => { if (inside(xx, yy) && g[yy * LW + xx] === T.WALL) g[yy * LW + xx] = T.FLOOR; };
        if (d.axis === 'v') { set(lx, ly - 1); set(lx, ly - 2); set(lx, ly + 1); set(lx, ly + 2); }
        else { set(lx - 1, ly); set(lx - 2, ly); set(lx + 1, ly); set(lx + 2, ly); }
      }
    }
    // vuelca el bloque a la rejilla física
    const grid = this.grid[FL.SURFACE], W = this.W;
    for (let ly = lb.y0 + 1; ly < lb.y0 + lb.h - 1; ly++) {
      for (let lx = lb.x0 + 1; lx < lb.x0 + lb.w - 1; lx++) {
        const t = g[ly * LW + lx];
        for (let dy = 0; dy < DIL; dy++) {
          const row = (ly * DIL + dy) * W + lx * DIL;
          for (let dx = 0; dx < DIL; dx++) grid[row + dx] = t;
        }
      }
    }
    if (this.courtVersion) this.courtRevision = (this.courtRevision || 0) + 1;
    for (const room of this.courts) if (room.sid === sector) excavate(this,room,T,DIL);
    this.buildCellLists();
    this.flowValidFloor = -1;
    this.version = (this.version || 0) + 1;
    return { x0: b.x0, y0: b.y0, w: b.w, h: b.h, sector };
  }

  /** Celda libre más cercana (búsqueda en espiral), para recolocar lo que
      quedó dentro de un muro nuevo. */
  nearestFloor(floor, x, y, maxR = 40) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (!this.isBlocked(floor, cx, cy)) return { x, y };
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = cx + dx, ny = cy + dy;
          if (this.inBounds(nx, ny) && this.grid[floor][ny * this.W + nx] === T.FLOOR && !this.isBlocked(floor, nx, ny)) return { x: nx + 0.5, y: ny + 0.5 };
        }
      }
    }
    return { x, y };
  }

  buildCellLists() {
    this.cellsByRegion = [{}, {}];
    for (let f = 0; f < 2; f++) {
      const grid = this.grid[f], region = this.region[f];
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== T.FLOOR) continue;
        if (f === FL.SURFACE && this.cliffRect && this.inCliff(i % this.W, (i / this.W) | 0)) continue; // nada aparece en la cornisa ni en las losas
        // M3: los huecos abiertos en el muro exterior de la Región 1 no cuentan
        // (así el azar de la Región 1 reparte exactamente igual que antes)
        if (this.r1Gate && this.r1Gate.cells.has(f * 1e7 + i)) continue;
        const r = region[i];
        (this.cellsByRegion[f][r] = this.cellsByRegion[f][r] || []).push(i);
      }
    }
  }

  /* ---------------------------------------------------------- consultas */

  idx(x, y) { return y * this.W + x; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }

  typeAt(floor, x, y) {
    if (!this.inBounds(x, y)) return T.WALL;
    return this.grid[floor][y * this.W + x];
  }

  isBlocked(floor, x, y, voidFree = false) {
    const t = this.typeAt(floor, x, y);
    if (t === T.WALL || t === T.PROP) return true;
    if (this.g2s03 && floor === 0 && this.g2s03.solidTop(x, y)) return true;
    if (t === T.VOID) return !voidFree;
    if (t === T.DOOR) {
      const di = this.doorIdx[floor][this.idx(x, y)];
      return di >= 0 && this.doorAt(di).open < DOOR_PASS;
    }
    return false;
  }

  /** Colisión precisa con las dos hojas de una puerta deslizante: sólo la
      franja central (grosor DOOR_THICK) bloquea, y dentro de ella sólo lo
      que aún no ha dejado libre la abertura. Permite colarse en el último
      segundo antes de que se cierre, como en la película. */
  doorBlocksCircle(floor, cx, cy, x, y, r) {
    const di = this.doorIdx[floor][cy * this.W + cx];
    if (di < 0) return false;
    const d = this.doorAt(di);
    if (d.open >= 0.999) return false;
    if (d.flush && d.open < 0.05) return true;   // EXP-01: portón enrasado cerrado = muro
    const ccx = d.x + DIL / 2, ccy = d.y + DIL / 2;
    const u = d.axis === 'v' ? x - ccx : y - ccy; // a lo largo del muro
    const n = d.axis === 'v' ? y - ccy : x - ccx; // a lo largo del paso
    if (Math.abs(n) > DOOR_THICK / 2 + r) return false;
    return Math.abs(u) > d.open * DIL / 2 - r;
  }

  /** voidFree: el vacío no frena (sólo el jugador: puede caerse). */
  circleBlocked(floor, x, y, r, voidFree = false) {
    const dock = this.supplyDock;
    if (dock && floor === FL.SURFACE && Math.abs(x - dock.x) < dock.halfX + r && Math.abs(y - dock.y) < dock.halfY + r) return true;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r);
    const y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (this.inBounds(cx, cy) && this.grid[floor][cy * this.W + cx] === T.DOOR) {
          if (this.doorBlocksCircle(floor, cx, cy, x, y, r)) return true;
          continue;
        }
        if (!this.isBlocked(floor, cx, cy, voidFree)) continue;
        // G2: sobre una terraza maciza de la ciudadela se anda por arriba (la capa de parkour decide el canto)
        if (this.g2s03 && floor === FL.SURFACE && this.g2s03.solidTop(cx, cy) && (this.pkCtx?.z || 0) >= this.g2s03.solidTop(cx, cy) - 0.45 && this.grid[floor][cy * this.W + cx] === T.FLOOR) continue;
        const nx = Math.max(cx, Math.min(x, cx + 1));
        const ny = Math.max(cy, Math.min(y, cy + 1));
        const ddx = x - nx, ddy = y - ny;
        if (ddx * ddx + ddy * ddy < r * r) return true;
      }
    }
    // M4A: árboles, columnas, estatuas… de la capa de biomas (nunca en la Región 1)
    if (this.bio && this.bio.blocked(floor, x, y, r)) return true;
    // G2-S03: estatuas, torno, islas y mobiliario que compone la vista de la Ciudadela (src/g2/s03/world/obstacles.js)
    if (this.g2s03?.obsHit && floor === FL.SURFACE && this.g2s03.obsHit(x, y, r, this.pkCtx?.z || 0)) return true;
    // M5B: la capa de parkour depende de quién se mueve (this.pkCtx)
    if (this.pk && this.pk.blocked(floor, x, y, r, this.pkCtx)) return true;
    // M6B-2: la reja de la Cámara del Custodio
    if (this.chamber?.gateShut && gateBlocks(this.chamber, floor, x, y, r)) return true;
    return false;
  }

  hasLineOfSight(floor, x0, y0, x1, y1, maxDist = 60) {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) return false;
    const steps = Math.max(1, Math.ceil(dist * 4));
    const sx = dx / steps, sy = dy / steps;
    let x = x0, y = y0;
    for (let i = 0; i < steps; i++) {
      x += sx; y += sy;
      if (this.isBlocked(floor, Math.floor(x), Math.floor(y)) && !(this.g2s03 && floor === 0 && this.g2s03.waterAt(x, y) === 2)) return false;
    }
    return true;
  }

  regionAt(floor, x, y) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (!this.inBounds(cx, cy)) return 0;
    return this.region[floor][cy * this.W + cx];
  }

  biomeAt(floor, x, y) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (!this.inBounds(cx, cy)) return BIOME.A;
    return this.biome[floor][cy * this.W + cx];
  }

  regionLabel(floor, x, y) {
    const cx = Math.floor;
    const r = this.regionAt(floor, x, y);
    if (this.chamber && inChamber(this.chamber, floor, x, y)) return 'Cámara del Custodio · bajo los túneles de CRUEL';
    if (floor === FL.UNDER) return !isLegacy(r) ? `${sectorName(r)} · Subsuelo` : r === 0 ? 'Subsuelo · bajo El Área' : `Subsuelo · bajo el Sector ${r}`;
    if (r === 0) return 'El Área · Zona segura';
    // G2·S03: la Ciudadela tiene sus propios ambientes (el refugio sólo se pisa una vez descubierto)
    if (floor === 0 && this.g2s03?.inBlock(x, y)) return 'Ciudadela de los Olvidados · ' + (G2S03_ZONE[this.g2s03.zoneAt(cx(x), cx(y))] || 'Ruinas');
    if (!isLegacy(r)) return r === 255 ? 'Fuera del Laberinto' : `${sectorName(r)} · Ruinas Exteriores`;
    if (floor === 0 && this.inCliff(x, y)) return `Sector ${r} · El Acantilado`;
    return `Sector ${r} · ${BIOME_NAME[this.biomeAt(floor, x, y)]}`;
  }

  /** Celda de suelo al azar dentro de una región (0 = El Área, 1..8 = sectores). */
  randCell(region, floor = FL.SURFACE) {
    const list = this.cellsByRegion[floor][region];
    if (!list || !list.length) return null;
    const i = list[this.rng.int(list.length)];
    return { x: (i % this.W) + 0.5, y: Math.floor(i / this.W) + 0.5 };
  }

  /* ---------------------------------------------------------- IA: campo de flujo */

  computeFlow(floor, tx, ty, radius = 130) {
    const W = this.W, H = this.H;
    let cx = Math.max(0, Math.min(W - 1, Math.floor(tx)));
    let cy = Math.max(0, Math.min(H - 1, Math.floor(ty)));
    if (this.isBlocked(floor, cx, cy)) {
      const found = this._findFree(floor, cx, cy);
      if (!found) return;
      cx = found.x; cy = found.y;
    }
    const s = ++this.flowStampId;
    const dist = this.flowDist, stamp = this.flowStamp, q = this.flowQueue;
    let head = 0, tail = 0;
    const start = cy * W + cx;
    dist[start] = 0; stamp[start] = s; q[tail++] = start;
    const minX = Math.max(0, cx - radius), maxX = Math.min(W - 1, cx + radius);
    const minY = Math.max(0, cy - radius), maxY = Math.min(H - 1, cy + radius);
    const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      const cur = q[head++];
      const px = cur % W, py = (cur / W) | 0;
      const d = dist[cur];
      if (d >= radius) continue;
      for (const [dx, dy] of N4) {
        const nx = px + dx, ny = py + dy;
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
        const ni = ny * W + nx;
        if (stamp[ni] === s || this.isBlocked(floor, nx, ny)) continue;
        stamp[ni] = s; dist[ni] = d + 1; q[tail++] = ni;
      }
    }
    this.flowValidFloor = floor;
  }

  _findFree(floor, cx, cy) {
    for (let r = 1; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (!this.isBlocked(floor, cx + dx, cy + dy)) return { x: cx + dx, y: cy + dy };
        }
      }
    }
    return null;
  }

  flowAt(x, y) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return Infinity;
    const i = y * this.W + x;
    return this.flowStamp[i] === this.flowStampId ? this.flowDist[i] : Infinity;
  }

  /** Centro de la celda vecina con menor distancia del campo de flujo (o null). */
  nextFlowStep(floor, x, y) {
    if (floor !== this.flowValidFloor) return null;
    const cx = Math.floor(x), cy = Math.floor(y);
    const cur = this.flowAt(cx, cy);
    if (!Number.isFinite(cur)) return null;
    let best = cur, bx = null, by = null;
    const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dy] of N8) {
      const nx = cx + dx, ny = cy + dy;
      if (this.isBlocked(floor, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (this.isBlocked(floor, cx + dx, cy) || this.isBlocked(floor, cx, cy + dy))) continue;
      const d = this.flowAt(nx, ny);
      if (d < best) { best = d; bx = nx; by = ny; }
    }
    if (bx === null) return null;
    return { x: bx + 0.5, y: by + 0.5 };
  }
}
