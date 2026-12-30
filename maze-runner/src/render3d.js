import { ExpeditionModel } from './expedition3d.js';
import {Courts054} from './obra3d.js';
import {Arcade} from './galerias3d.js';
import {footpaths,joinMarket} from './memoriaDelArea.js';
/* =============================================================
   Maze Runner Mobile — Motor de render (WebGL / three.js)

   v10:
   - Arregla los "errores gráficos entre muros": donde un muro alto
     (El Área) toca uno más bajo (un sector) faltaba la franja de cara
     intermedia y se veía el cielo a través; ahora se cierra. Las
     bases de muro bajan un poco del suelo (sin grietas de píxeles) y
     las lianas ya no parpadean (polygonOffset).
   - Sin techo en la superficie (el laberinto es a cielo abierto, como
     en la película); el subsuelo sí tiene techo a su altura real.
   - Cúpula de cielo con degradado y un sol que recorre el día, con
     sombras proyectadas por los muros colosales.
   - Resolución: hasta 2x la densidad de píxeles y ajuste dinámico si
     los fps caen, en vez de renderizar siempre a media resolución.
   - Puertas de piedra que se deslizan desde ambos lados, El Área con
     árboles/chozas/huerto/fogata, la Caja con su pozo para la intro,
     y tres cámaras: brazos (1ª con arma), tercera persona y 1ª limpia.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { T, FL, DIL, DOOR_THICK, CLIFF_DEPTH } from './world.js';
import { buildTextures, buildSprites, biomeTexture } from './textures.js';
import { bakePickups } from './torno06.js';
import { ITEM_DEFS, SAFE_R } from './entities.js';
import { LootBags } from './lootdrop3d.js';
import { ChamberView, chamberLamps } from './boss3d.js';
import { buildGladeProps, SHAFT_DEPTH } from './props3d.js';
import { loadNature, buildNature } from './nature3d.js';
import { onWeaponsLoaded, decorateStall } from './weapons3d.js';
import { animarConElite, calidadArsenal } from './arsenal11.js';
import { onExterno } from './externos.js';
import { camaraExamen } from './examinar.js';
import { sweep as camSweep, sphereSolid as camSolid, nearCornerDist, clearance as camClear } from './camvol.js';
import { GrieverModel } from './griever3d.js';
import { BeastModel } from './beast3d.js';
import { initEnv, setEnvLevel } from './matlib.js';
import { Fauna3D } from './fauna3d.js';
import { Signs3D } from './signs3d.js';
import { PalidoModel, loadPalido } from './palido3d.js';
import { ExploreView } from './explore3d.js';
import { buildCliff } from './cliff3d.js';
import { buildLandmarks } from './landmarks3d.js';
import { buildEscape } from './escape3d.js';
import { atkPhase } from './combat.js';
import { buildCharacter, animateCharacter, weaponTrailPoints, setCharacterBow, setCharacterBlade, setCharacterShield } from './character3d.js';
import { loadActors, onActorsLoaded, buildActor, animateActor } from './actor3d.js';
import { setLifeContext } from './actorlife.js';
import { makeWeapon, makeArrow, makeDesignArrow, bowDraw, wearBucket } from './weaponmodels.js';
import { LightRig } from './lightrig.js';                                       // M6A (complemento)
import { attachLantern, setLanternGlow, swingLantern } from './designs/lantern.js';
import { lampDef, lampRangeMul, isDark } from './lightsources.js';
import { LIGHT_DEFS, LIGHT_PRIORITY } from './data/lights.js';
import { SnareView } from './snares.js';
import { anvils as forgeAnvils } from './crafting.js';
import { buildWallDecor, wallDecorMaterials } from './walldecor.js';
import { Visibility, VIS_CHUNK } from './visibility.js';
import { PROFILES, PROFILE_ORDER, profileFromQuality } from './profiles.js';
import { enhanceWall, enhanceFloor, buildWallMask, floorUniforms, setSurfaceDetail, noiseTexture } from './wallshade.js';
import { loadWallFlora, WallFlora, windUniform } from './wallflora3d.js';
import { loadAnimals, Herd } from './animals3d.js';
import { VENDORS } from './camp.js';
import { COMPANION } from './companion.js';
import { CHARS } from './coop.js';
import { buildStall, buildSeats } from './gear3d.js';
import { buildShots, shotAt } from './cinematic.js';
import { SectorStream } from './stream3d.js';
import { TILES, TILE, BIOME_CATALOG } from './data/biomes.js';
const TILE_CAVE = TILE.CAVERNA;
/** ¿Casilla de un piso inferior con atmósfera propia (no la de CRUEL)? */
const underOwn = (t) => t === TILE_CAVE || !!TILES[t]?.under;
import { BiomeDress, BiomeParticles } from './biome3d.js';
import { BIO_CHUNK } from './biomeworld.js';

/** f7c4: luces puntuales físicas para todo lo local (ver Renderer._allocLights). */
export const LOCAL_LIGHT_SLOTS = 3;
import { Parkour3D } from './parkour3d.js';
import { SurfaceLib, surfaceGrid, TILE_SURF, ARCH_SURF, WET } from './surfaces.js';   // EXP-01C §7, §12
import { CombatFx3D } from './combatfx3d.js';
import { SkillFx3D } from './skillfx3d.js';
import { S03Bridge } from './g2/s03/world/integrate.js';   // G2-S03: vista de la Ciudadela, cámara diagonal

const EYE_H = 1.65;
const _UP = new THREE.Vector3(0, 1, 0);
function normAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
const UVS = 0.5; // 1 baldosa de textura cada 2 unidades: piedras más grandes, menos repetición

// atmósfera por bioma (colores en sRGB perceptual; se convierten al usarlos)
// M4A: la atmósfera de cada tipo de suelo sale del catálogo (src/data/biomes.js)
const ATM = TILES.map((t) => t.atm);
const NIGHT_HORIZON = [0.05, 0.065, 0.11];
const NIGHT_TOP = [0.012, 0.02, 0.055];
const DUSK = [0.95, 0.58, 0.32];

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function texToCanvas(tex) {
  const c = document.createElement('canvas');
  c.width = tex.w; c.height = tex.h;
  const ctx = c.getContext('2d');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(tex.data), tex.w, tex.h), 0, 0);
  return c;
}

function makeTexture(tex, renderer) {
  const t = new THREE.CanvasTexture(texToCanvas(tex));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
  t.needsUpdate = true;
  return t;
}

function makeSpriteTexture(tex) {
  const t = new THREE.CanvasTexture(texToCanvas(tex));
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  t.userData.ar = tex.w / tex.h;
  return t;
}

/** Acumulador de cuadriláteros (2 triángulos) -> una sola BufferGeometry. */
class QuadBuilder {
  constructor() {
    this.pos = []; this.nrm = []; this.uv = []; this.col = [];
  }
  // a,b: esquinas inferiores (a->b = dirección del tramo); h: altura; normal deseada
  addWallQuad(ax, ay, az, bx, by, bz, h, nx, ny, nz, uBase, r = 1, g = 1, b = 1) {
    // autocorrección de sentido: fuerza que la normal del triángulo calculado
    // coincida con la normal deseada, para no depender de deducir el winding a mano.
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const cx = uy * 0 - uz * h, cy = uz * 0 - ux * 0, cz = ux * h - uy * 0;
    const dot = cx * nx + cy * ny + cz * nz;
    let p0x = ax, p0y = ay, p0z = az, p1x = bx, p1y = by, p1z = bz;
    if (dot < 0) { p0x = bx; p0y = by; p0z = bz; p1x = ax; p1y = ay; p1z = az; }
    const len = Math.hypot(p1x - p0x, p1y - p0y, p1z - p0z);
    const u0 = uBase * UVS, u1 = (uBase + len) * UVS;
    const v0 = ay * UVS, v1 = (ay + h) * UVS;
    this._quad(
      p0x, p0y, p0z, p1x, p1y, p1z, p1x, p1y + h, p1z, p0x, p0y + h, p0z,
      nx, ny, nz, u0, v0, u1, v0, u1, v1, u0, v1, r, g, b,
    );
  }
  addFlatQuad(x0, y, z0, x1, z1, ny, r = 1, g = 1, b = 1) {
    // suelo (ny=1) o techo (ny=-1): orden de vértices elegido para que el
    // sentido (winding) real coincida con la normal (si no, se recorta).
    const s = UVS;
    if (ny > 0) {
      this._quad(
        x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0,
        0, 1, 0, x0 * s, z0 * s, x0 * s, z1 * s, x1 * s, z1 * s, x1 * s, z0 * s, r, g, b,
      );
    } else {
      this._quad(
        x0, y, z1, x0, y, z0, x1, y, z0, x1, y, z1,
        0, -1, 0, x0 * s, z1 * s, x0 * s, z0 * s, x1 * s, z0 * s, x1 * s, z1 * s, r, g, b,
      );
    }
  }
  /** Suelo (ny=1) de una casilla con un color por esquina: a=(x0,z0) b=(x0,z1) c=(x1,z1) d=(x1,z0). */
  addFlatQuadC(x0, y, z0, x1, z1, ca, cb, cc, cd) {
    const s = UVS;
    this.pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
    for (let i = 0; i < 6; i++) this.nrm.push(0, 1, 0);
    this.uv.push(x0 * s, z0 * s, x0 * s, z1 * s, x1 * s, z1 * s, x0 * s, z0 * s, x1 * s, z1 * s, x1 * s, z0 * s);
    for (const c of [ca, cb, cc, ca, cc, cd]) this.col.push(c[0], c[1], c[2]);
  }
  _quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, ua, va, ub, vb, uc, vc, ud, vd, r, g, b) {
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
    for (let i = 0; i < 6; i++) this.nrm.push(nx, ny, nz);
    this.uv.push(ua, va, ub, vb, uc, vc, ua, va, uc, vc, ud, vd);
    for (let i = 0; i < 6; i++) this.col.push(r, g, b);
  }
  /** Calcomanía con UV propia 0..1 (lianas pegadas a una cara de muro). */
  addDecalQuad(ax, ay, az, bx, by, bz, h, nx, ny, nz, r = 1, g = 1, b = 1) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const cx = -uz * h, cz = ux * h;
    const dot = cx * nx + cz * nz + 0 * uy * ny;
    let p0x = ax, p0y = ay, p0z = az, p1x = bx, p1y = by, p1z = bz;
    if (dot < 0) { p0x = bx; p0y = by; p0z = bz; p1x = ax; p1y = ay; p1z = az; }
    this._quad(
      p0x, p0y, p0z, p1x, p1y, p1z, p1x, p1y + h, p1z, p0x, p0y + h, p0z,
      nx, ny, nz, 0, 1, 1, 1, 1, 0, 0, 0, r, g, b,
    );
  }
  toGeometry() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const HATCH_TINT = [0.55, 0.92, 1.0];
const CHUNK = VIS_CHUNK; // v20: compartido con la oclusión (visibility.js)

/** Suelo (y=0) o, sólo en el subsuelo, techo a su altura real. La
    superficie es a cielo abierto, como el laberinto de la película. */
function buildFloorGeoms(world, floor, ceiling, rect = null) {
  const W = world.W, H = world.H;
  // M3: sólo un rectángulo [x0,x1)×[y0,y1) (la Región 1 al empezar; los bloques de la expansión al cargarlos)
  const RX0 = rect ? rect.x0 : 0, RY0 = rect ? rect.y0 : 0, RX1 = rect ? rect.x1 : W, RY1 = rect ? rect.y1 : H;
  // EXP-01C: superficie de dibujo (bioma, salvo los sectores con piedra propia)
  const grid = world.grid[floor], biome = world._surf?.[floor] || world.biome[floor], ceilH = world.ceilH[floor];
  const box = floor === FL.SURFACE && !ceiling ? world.decor?.box : null;
  const inBox = (x, y) => box && x >= box.x0 && x < box.x0 + box.size && y >= box.y0 && y < box.y0 + box.size;
  // G2-S03: la Ciudadela la dibuja su vista (src/g2/s03/view); aquí se salta entera
  const g2 = floor === FL.SURFACE ? world.g2s03 : null;
  const builders = new Map();
  // v19: por bloques de CHUNK celdas, para que la cámara (y la sombra) sólo
  // dibujen lo que ven; antes era una malla por bioma para todo el mundo
  const get = (bio, x, y) => {
    const k = bio + ':' + ((x / CHUNK) | 0) + ':' + ((y / CHUNK) | 0);
    let qb = builders.get(k);
    if (!qb) { qb = new QuadBuilder(); qb.bio = bio; qb.cx = (x / CHUNK) | 0; qb.cy = (y / CHUNK) | 0; builders.set(k, qb); }
    return qb;
  };
  const sameChunk = (a, b) => ((a / CHUNK) | 0) === ((b / CHUNK) | 0);
  // tinte de trampilla en un vértice (vx, vy): 0 en el borde de la trampilla (6×6 casillas)
  // y entero a dos casillas hacia dentro
  const isH = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= W || yy >= H) return false; const t = grid[yy * W + xx]; return t === T.HATCH_DOWN || t === T.HATCH_UP; };
  const HT = HATCH_TINT, tint = (e) => [1 + (HT[0] - 1) * e, 1 + (HT[1] - 1) * e, 1 + (HT[2] - 1) * e];
  const hatchTint = (vx, vy) => {
    let n = 0;
    for (let yy = vy - 2; yy < vy + 2; yy++) for (let xx = vx - 2; xx < vx + 2; xx++) if (isH(xx, yy)) n++;
    const k = Math.max(0, Math.min(1, (n / 16 - 0.5) / 0.5));
    return tint(k * k * (3 - 2 * k));
  };

  for (let y = RY0; y < RY1; y++) {
    let x = RX0;
    while (x < RX1) {
      const i = y * W + x;
      const t = grid[i];
      if (t === T.WALL || t === T.VOID || inBox(x, y) || (g2 && g2.has(i))) { x++; continue; }
      const bio = biome[i];
      const isHatch = t === T.HATCH_DOWN || t === T.HATCH_UP;
      let x1 = x + 1;
      while (x1 < RX1) {
        const j = y * W + x1;
        const tj = grid[j];
        if (tj === T.WALL || tj === T.VOID || inBox(x1, y) || (g2 && g2.has(j)) || biome[j] !== bio || !sameChunk(x, x1)) break;
        if (ceiling && ceilH[j] !== ceilH[i]) break;
        const hatchJ = tj === T.HATCH_DOWN || tj === T.HATCH_UP;
        if (hatchJ !== isHatch) break;
        x1++;
      }
      const qb = get(bio, x, y);
      const yy = ceiling ? (ceilH[i] || 54) / 16 : 0;
      if (isHatch && !ceiling) {
        // EXP-01C: la trampilla sigue marcada, pero el tinte se funde en ~2 casillas con el suelo
        // de alrededor (antes, un rectángulo de color uniforme con el borde recto: en las bajadas
        // grandes de la R3 se leía como una placa pegada al suelo)
        for (let cx = x; cx < x1; cx++) qb.addFlatQuadC(cx, 0, y, cx + 1, y + 1, hatchTint(cx, y), hatchTint(cx, y + 1), hatchTint(cx + 1, y + 1), hatchTint(cx + 1, y));
      } else qb.addFlatQuad(x, yy, y, x1, y + 1, ceiling ? -1 : 1, 1, 1, 1);
      x = x1;
    }
  }
  return builders;
}

const DIRS = [
  { dx: 1, dy: 0, nx: 1, nz: 0 },   // este
  { dx: -1, dy: 0, nx: -1, nz: 0 }, // oeste
  { dx: 0, dy: 1, nx: 0, nz: 1 },   // sur
  { dx: 0, dy: -1, nx: 0, nz: -1 }, // norte
];
const _FUNGUS = new THREE.Vector3(4, 1.6, 4);   // EXP-01B: sombrerete de hongo luminoso (escala de la bombilla)
const BASE = -0.3; // la base del muro baja del suelo: sin grietas de píxeles en la junta

function buildWallGeoms(world, floor, rect = null, caps = false) {
  const W = world.W, H = world.H;
  const RX0 = rect ? rect.x0 : 0, RY0 = rect ? rect.y0 : 0, RX1 = rect ? rect.x1 : W, RY1 = rect ? rect.y1 : H;
  const r1 = world.r1;
  const inR1 = (x, y) => !r1 || (x < r1.x1 && y < r1.y1);
  const grid = world.grid[floor], biome = world._surf?.[floor] || world.biome[floor], wallH = world.wallH[floor];
  const builders = new Map();
  // v19: por bloques de CHUNK celdas, para que la cámara (y la sombra) sólo
  // dibujen lo que ven; antes era una malla por bioma para todo el mundo
  const get = (bio, x, y) => {
    const k = bio + ':' + ((x / CHUNK) | 0) + ':' + ((y / CHUNK) | 0);
    let qb = builders.get(k);
    if (!qb) { qb = new QuadBuilder(); qb.bio = bio; qb.cx = (x / CHUNK) | 0; qb.cy = (y / CHUNK) | 0; builders.set(k, qb); }
    return qb;
  };
  const sameChunk = (a, b) => ((a / CHUNK) | 0) === ((b / CHUNK) | 0);
  const g2 = floor === FL.SURFACE ? world.g2s03 : null;
  const isWall = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === T.WALL && !(g2 && g2.has(y * W + x));
  // 0 = tapada; 1 = da a un pasillo; 2 = da al vacío del Acantilado (V19:
  // la cara baja hasta el fondo del abismo)
  const exposed = (x, y, dx, dy) => {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return 0;
    const t = grid[ny * W + nx];
    // G2-S03 (A5): junto a la Ciudadela la cara sí se dibuja. Su vista pone ahí a veces un muro más bajo que el
    // colosal de la R1 (adarve, pretil) y, sin esta cara, la cámara diagonal veía el vacío entre los dos. Donde la
    // vista levanta masa igual de alta, la cara queda dentro y no se ve.
    if (t === T.WALL && g2 && g2.has(ny * W + nx) && !g2.has(y * W + x)) return 1;
    return t === T.WALL ? 0 : t === T.VOID ? 2 : 1;
  };
  const hOf = (i) => (wallH[i] || 54) / 16;

  // norte/sur: fusiona a lo largo de X dentro de cada fila
  for (const d of [DIRS[3], DIRS[2]]) {
    for (let y = RY0; y < RY1; y++) {
      let x = RX0;
      while (x < RX1) {
        const i = y * W + x;
        const ex = isWall(x, y) ? exposed(x, y, d.dx, d.dy) : 0;
        if (!ex) { x++; continue; }
        const bio = biome[i], h = hOf(i), b0 = ex === 2 ? -CLIFF_DEPTH : BASE;
        let x1 = x + 1;
        while (x1 < RX1) {
          const j = y * W + x1;
          if (!isWall(x1, y) || exposed(x1, y, d.dx, d.dy) !== ex || biome[j] !== bio || hOf(j) !== h || !sameChunk(x, x1)) break;
          x1++;
        }
        const z = d.dy < 0 ? y : y + 1;
        get(bio, x, y).addWallQuad(x, b0, z, x1, b0, z, h - b0, d.nx, 0, d.nz, x);
        x = x1;
      }
    }
  }
  // este/oeste: fusiona a lo largo de Y dentro de cada columna
  for (const d of [DIRS[1], DIRS[0]]) {
    for (let x = RX0; x < RX1; x++) {
      let y = RY0;
      while (y < RY1) {
        const i = y * W + x;
        const ex = isWall(x, y) ? exposed(x, y, d.dx, d.dy) : 0;
        if (!ex) { y++; continue; }
        const bio = biome[i], h = hOf(i), b0 = ex === 2 ? -CLIFF_DEPTH : BASE;
        let y1 = y + 1;
        while (y1 < RY1) {
          const j = y1 * W + x;
          if (!isWall(x, y1) || exposed(x, y1, d.dx, d.dy) !== ex || biome[j] !== bio || hOf(j) !== h || !sameChunk(y, y1)) break;
          y1++;
        }
        const px = d.dx < 0 ? x : x + 1;
        get(bio, x, y).addWallQuad(px, b0, y, px, b0, y1, h - b0, d.nx, 0, d.nz, y);
        y = y1;
      }
    }
  }
  // franjas entre muros de distinta altura (El Área 16.5u junto a un
  // sector de 9–12u): sin ellas se veía el cielo a través del muro alto.
  for (const d of DIRS) {
    for (let y = RY0; y < RY1; y++) {
      for (let x = RX0; x < RX1; x++) {
        if (!isWall(x, y)) continue;
        const nx = x + d.dx, ny = y + d.dy;
        if (!isWall(nx, ny)) continue;
        const i = y * W + x, h = hOf(i), hn = hOf(ny * W + nx);
        if (hn >= h - 0.01) continue;
        const qb = get(biome[i], x, y);
        if (d.dy !== 0) {
          const z = d.dy < 0 ? y : y + 1;
          qb.addWallQuad(x, hn, z, x + 1, hn, z, h - hn, d.nx, 0, d.nz, x);
        } else {
          const px = d.dx < 0 ? x : x + 1;
          qb.addWallQuad(px, hn, y, px, hn, y + 1, h - hn, d.nx, 0, d.nz, y);
        }
      }
    }
  }
  // V19 — El Acantilado: el borde de la cornisa es una pared de roca hasta el
  // fondo del abismo; las losas y la plataforma del Agujero cuelgan con un
  // canto de SLAB u (piedra del bioma, como los muros)
  // EXP-01B: lo mismo en los abismos de la Región 3 (world.voids, con 1 u de margen)
  const voidRects = floor !== FL.SURFACE ? [] : [
    ...(world.cliff ? [{ ...world.cliff.rect, cliff: true }] : []),
    ...(world.voids || []).map((v) => ({ x0: v.x0 - 1, y0: v.y0 - 1, x1: v.x1 + 1, y1: v.y1 + 1 })),
  ];
  for (const r of voidRects) {
    const SLAB = 1.6;
    const isVoid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === T.VOID;
    for (let y = Math.max(r.y0, RY0); y < Math.min(r.y1, RY1); y++) {
      for (let x = Math.max(r.x0, RX0); x < Math.min(r.x1, RX1); x++) {
        const t = grid[y * W + x];
        if (t === T.WALL || t === T.VOID) continue;
        const depth = r.cliff && world.isSlab(x, y) ? SLAB : CLIFF_DEPTH;
        const qb = get(biome[y * W + x], x, y);
        for (const d of DIRS) {
          if (!isVoid(x + d.dx, y + d.dy)) continue;
          if (d.dy !== 0) {
            const z = d.dy < 0 ? y : y + 1;
            qb.addWallQuad(x, -depth, z, x + 1, -depth, z, depth, d.nx, 0, d.nz, x);
          } else {
            const px = d.dx < 0 ? x : x + 1;
            qb.addWallQuad(px, -depth, y, px, -depth, y + 1, depth, d.nx, 0, d.nz, y);
          }
        }
      }
    }
  }
  // M3: los muros bajos de las Ruinas Exteriores (escombro, columnas
  // truncadas, derrumbes) se ven desde arriba: llevan tapa. Los de la Región 1
  // son colosales y no la llevan (geometría idéntica a la de antes).
  if (floor === FL.SURFACE) {
    // G2-S03: la cámara diagonal de la Ciudadela mira desde 14 m y ve por encima de los colosales que rodean
    // el bloque; sin tapa se veía el vacío (hasta un 25 % de la pantalla en el paso de ronda). Llevan tapa los
    // muros a 48 casillas o menos del bloque (lo más lejos que alcanza el encuadre). Sólo dibujo: la R1 no cambia.
    const gb = g2 && world.blocks?.find((q) => q.sector === 3), M = 48;
    const nearG2 = gb ? (x, y) => x >= gb.x0 - M && x < gb.x0 + gb.w + M && y >= gb.y0 - M && y < gb.y0 + gb.h + M : () => false;
    const capped = (x, y, i) => caps || nearG2(x, y) || !(inR1(x, y) || hOf(i) >= 8);
    for (let y = RY0; y < RY1; y++) {
      let x = RX0;
      while (x < RX1) {
        const i = y * W + x;
        // EXTRA: en el mundo del título (vista aérea) también los colosales llevan tapa
        if (!isWall(x, y) || !capped(x, y, i)) { x++; continue; }
        const bio = biome[i], h = hOf(i);
        let x1 = x + 1;
        while (x1 < RX1 && isWall(x1, y) && capped(x1, y, y * W + x1) && hOf(y * W + x1) === h && biome[y * W + x1] === bio && sameChunk(x, x1)) x1++;
        const k = h >= 8 ? 0.62 : 0.8;
        get(bio, x, y).addFlatQuad(x, h, y, x1, y + 1, 1, k, k * 0.97, k * 0.92);
        x = x1;
      }
    }
  }
  return builders;
}

/** Hoja de puerta de piedra (geometría local: u a lo largo del muro, z
    de grosor). side -1 = hoja izquierda, +1 = derecha. */
function buildDoorHalf(side, h) {
  const half = DIL / 2, t = DOOR_THICK;
  const u0 = side < 0 ? -half : 0, u1 = side < 0 ? 0 : half;
  const qb = new QuadBuilder();
  qb.addWallQuad(u0, BASE, t / 2, u1, BASE, t / 2, h - BASE, 0, 0, 1, u0);
  qb.addWallQuad(u0, BASE, -t / 2, u1, BASE, -t / 2, h - BASE, 0, 0, -1, u0);
  const ue = side < 0 ? u1 : u0;
  qb.addWallQuad(ue, BASE, -t / 2, ue, BASE, t / 2, h - BASE, side < 0 ? 1 : -1, 0, 0, 0, 0.82, 0.8, 0.78);
  return qb.toGeometry();
}

/** EXP-01: cara de muro enrasada que tapa la boca de un portón oculto de los
    espacios interiores (misma proyección de textura que buildWallGeoms: no
    se distingue del muro). g.face = dirección de la sala hacia el pasillo. */
function buildFlushPatch(g, h) {
  const qb = new QuadBuilder(), [dx, dy] = g.face, x0 = g.x, y0 = g.y, x1 = g.x + DIL, y1 = g.y + DIL;
  if (dy !== 0) { const z = dy > 0 ? y1 : y0; qb.addWallQuad(x0, BASE, z, x1, BASE, z, h - BASE, 0, 0, dy, x0); }
  else { const px = dx > 0 ? x1 : x0; qb.addWallQuad(px, BASE, y0, px, BASE, y1, h - BASE, dx, 0, 0, y0); }
  return qb.toGeometry();
}

function makeSkyDome() {
  // EXP-01C §11: degradado, sol con halo, resplandor del amanecer/atardecer hacia el
  // sol, nubes que se mueven con el viento (más y más oscuras con lluvia), luna con
  // cráteres y halo, y estrellas que titilan. Las nubes usan la textura de ruido de
  // los muros (una lectura por octava, sin cálculo de ruido por píxel).
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Color(1, 0.94, 0.82) },
      sunAmt: { value: 1 },
      moonAmt: { value: 0 },
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uCloud: { value: new THREE.Vector4(0.5, 0, 1, 1) },   // cobertura, lluvia, detalle (0/1), atardecer
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; uniform float moonAmt;
      uniform sampler2D uNoise; uniform float uTime; uniform vec4 uCloud; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float fbm(vec2 p){ return texture2D(uNoise, p).r; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 sd = normalize(sunDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(h, 0.5));
        // resplandor hacia el sol cuando está bajo (amanecer y atardecer)
        float az = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(sd.x, 0.0, sd.z) + 1e-4)), 0.0);
        float low = uCloud.w * sunAmt;
        col += vec3(1.0, 0.45, 0.18) * pow(az, 3.0) * pow(1.0 - h, 3.0) * 0.55 * low;
        col = mix(col, col * vec3(1.0, 0.82, 0.78), (1.0 - h) * 0.35 * low);
        float s = max(dot(d, sd), 0.0);
        col += sunCol * (pow(s, 1200.0) * 8.0 + pow(s, 14.0) * 0.28 + pow(s, 4.0) * 0.06) * sunAmt;
        // noche: luna con mares (ruido) y halo; estrellas que titilan
        vec3 md = normalize(vec3(-0.35, 0.82, 0.45));
        float m = max(dot(d, md), 0.0);
        float disk = smoothstep(0.99925, 0.99955, m);
        vec2 mq = (d - md * m).xz * 900.0;
        float mare = texture2D(uNoise, mq * 0.02 + 0.3).b;
        col += vec3(0.78, 0.84, 1.0) * (disk * (1.25 + 0.6 * (mare - 0.5)) + pow(m, 60.0) * 0.18 + pow(m, 8.0) * 0.03) * moonAmt;
        vec3 sc = floor(d * 260.0);
        float st = step(0.9962, hash(sc)) * smoothstep(0.05, 0.4, d.y);
        float tw = 0.65 + 0.35 * sin(uTime * (1.5 + 3.0 * hash(sc + 7.0)) + hash(sc + 3.0) * 6.28);
        col += vec3(0.95, 0.97, 1.0) * st * tw * 0.95 * moonAmt;
        // nubes: capa a cierta altura proyectada sobre la cúpula
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 0.055 + vec2(uTime * 0.0021, uTime * 0.0009);
          float n = fbm(uv) * 0.62 + fbm(uv * 2.7 + 3.1) * 0.38 * uCloud.z + (1.0 - uCloud.z) * 0.19;
          float cov = uCloud.x;
          float c = smoothstep(1.0 - cov, 1.0 - cov + 0.3, n) * smoothstep(0.0, 0.22, d.y);
          float thick = smoothstep(1.0 - cov + 0.1, 1.0 - cov + 0.55, n);
          vec3 lit = mix(horizon * 1.05, sunCol, 0.35 + 0.45 * pow(s, 3.0)) * (0.55 + 0.5 * sunAmt);
          vec3 cc = mix(lit, lit * vec3(0.55, 0.58, 0.64), thick);
          cc = mix(cc, vec3(0.32, 0.34, 0.37) * (0.3 + 0.7 * sunAmt), uCloud.y * 0.75);
          cc += vec3(1.0, 0.5, 0.22) * pow(az, 2.0) * (1.0 - thick) * 0.35 * low;
          cc = mix(cc, vec3(0.07, 0.08, 0.11) + vec3(0.12, 0.14, 0.2) * pow(m, 6.0), moonAmt * (1.0 - sunAmt));
          col = mix(col, cc, c * 0.92);
        }
        // EXP-01C §5/§6: horizonte lejano. Dos sierras recortadas contra el cielo
        // (la lejana más clara por la perspectiva aérea), muestreadas en un círculo
        // del ruido: no se repiten ni tienen costura. Debajo del horizonte no queda
        // vacío: sólo bruma del color del horizonte.
        {
          vec2 ring = normalize(d.xz + 1e-5);
          float r1 = 0.03 + 0.055 * texture2D(uNoise, ring * 0.21 + 0.37).r + 0.012 * texture2D(uNoise, ring * 0.93 + 0.11).g;
          float r2 = 0.008 + 0.032 * texture2D(uNoise, ring * 0.34 + 0.71).b + 0.008 * texture2D(uNoise, ring * 1.6 + 0.5).g;
          float aw = fwidth(d.y) + 0.0015;
          vec3 far1 = mix(horizon, horizon * vec3(0.8, 0.84, 0.92), 0.55);
          vec3 near2 = horizon * vec3(0.64, 0.68, 0.75);
          col = mix(col, far1, 1.0 - smoothstep(r1 - aw, r1 + aw, d.y));
          col = mix(col, near2, 1.0 - smoothstep(r2 - aw, r2 + aw, d.y));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

/* f7c4: memoria de la resolución dinámica por perfil (sólo este dispositivo) */
const ADAPT_KEY = 'maze_adapt_v1';
function adaptMemory() { try { return JSON.parse(localStorage.getItem(ADAPT_KEY)) || {}; } catch (e) { return {}; } }
function rememberAdapt(profile, s) { try { const m = adaptMemory(); m[profile] = typeof s === 'number' ? +s.toFixed(2) : s; localStorage.setItem(ADAPT_KEY, JSON.stringify(m)); } catch (e) { /* sin almacenamiento */ } }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    // M11: cuando termina de cargar el modelo de un arma o escudo externo, se vuelve a montar en la mano
    onExterno(() => { this._charBladeId = Symbol('rehacer'); this._charShieldId = Symbol('rehacer'); this._charBowId = Symbol('rehacer'); this._charSpearId = Symbol('rehacer'); });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    initEnv(this.renderer);   // M7C (§18): entorno compartido para los metales
    // EXP-01C §15: pérdida del contexto gráfico (el sistema reclama la memoria de vídeo).
    // three rehace texturas, mallas y programas al recuperarlo; aquí se avisa y, si se
    // pierde dos veces en 3 minutos, se baja un perfil (texturas y sombras más pequeñas).
    this.ctxLosses = [];
    canvas.addEventListener('webglcontextlost', () => { this.contextLost = true; this.ctxLosses.push(performance.now()); this.onContextEvent?.('lost'); }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      const t = performance.now(), recent = this.ctxLosses.filter((x) => t - x < 180000).length;
      let down = null;
      if (recent >= 2 && this.profileName !== 'bajo') {
        const i = PROFILE_ORDER.indexOf(this.profile?.baseName || this.profileName);
        if (i > 0) { down = PROFILE_ORDER[i - 1]; this.setProfile(down, { auto: this.profileAuto }); this.onProfileChange?.(down); }
      }
      this.onContextEvent?.('restored', down);
    }, false);

    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 420);
    this.camera.rotation.order = 'YXZ';
    this.targetHFov = 100 * Math.PI / 180;

    this.scene = new THREE.Scene();
    this.fogObj = new THREE.FogExp2(0x9fb0b8, 0.01);
    this.scene.fog = this.fogObj;
    this.scene.background = new THREE.Color(0x05070a);
    this.sky = makeSkyDome();
    this.scene.add(this.sky);
    this._fogCol = [0.74, 0.81, 0.83];
    this._fogDen = 0.01;

    this.tex = buildTextures();
    this.spriteSrc = buildSprites();
    this.spriteTex = {};
    for (const k of Object.keys(this.spriteSrc)) {
      const v = this.spriteSrc[k];
      this.spriteTex[k] = Array.isArray(v) ? v.map((t) => makeSpriteTexture(t)) : makeSpriteTexture(v);
    }
    bakePickups(this.spriteTex);

    this._buildMaterials();
    this._buildLights();
    // M6A (complemento): luces locales de compañeros y objetos luminosos
    this.lightRig = new LightRig(this.scene, { virtual: true });
    if (this.profileName) this.lightRig.setProfile(this.profileName);
    this._lampK = 0;

    // M6A (complemento): la cámara jugable es SOLO la tercera persona. La 1ª
    // persona (brazos) se retiró por decisión del propietario; quedan las
    // cámaras especiales (subida en la Caja, cinemática, título).
    this.mode = 'third';
    this.charGroup = this._buildCharacter();
    this.charGroup.visible = false;
    this.scene.add(this.charGroup);
    // M14 §8: el protagonista procedural (anterior a Mateo e Iria) no se enseña mientras llega el actor con
    // esqueleto; sólo se queda como último recurso si los personajes con esqueleto no pueden cargarse
    this._esperaActor = true;
    // M6A: las armas son procedurales (src/designs/arsenal.js): ya no se
    // espera a models/weapons.glb, cuya licencia está sin confirmar
    // v13: Los Primeros (cuatro supervivientes con ropa, cara y oficio propios)
    this.vendorModels = new Map();
    for (const def of VENDORS) {
      const g = buildCharacter(makeWeapon, { ...def.look, npc: true, id: def.id });
      g.visible = false;
      this.scene.add(g);
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
      bubble.renderOrder = 6; bubble.visible = false;
      this.scene.add(bubble);
      this.vendorModels.set(def.id, { g, bubble, text: null, def });
    }
    // V19: Ilan, el compañero
    {
      const g = buildCharacter(makeWeapon, { ...COMPANION.look, npc: true, id: COMPANION.id });
      g.visible = false;
      this.scene.add(g);
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
      bubble.renderOrder = 6; bubble.visible = false;
      this.scene.add(bubble);
      this.compModel = { g, bubble, text: null };
    }
    // v18: personajes con esqueleto y animaciones reales (si no cargan,
    // se quedan los procedurales)
    loadActors().then(() => {}, (e) => { this._esperaActor = false; console.warn('personajes con esqueleto no disponibles:', e?.message || e); });
    onActorsLoaded(() => this._useActors());
    loadWallFlora().catch((e) => console.warn('vegetación de los muros no disponible:', e?.message || e));
    loadAnimals().catch((e) => console.warn('ganado no disponible:', e?.message || e));
    loadPalido();
    this.npcMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._markTex(), transparent: true, depthTest: false, fog: false }));
    this.npcMark.scale.set(0.42, 0.42, 1);
    this.npcMark.renderOrder = 5;
    this.scene.add(this.npcMark);
    this.rain = this._buildRain();
    this.scene.add(this.rain);

    this._builtWorld = null;
    this.floorGroups = [null, null];
    this.camColliders = [[], []];
    this.doorAnims = [];
    this.props = null;
    this._lidOpen = 0;

    this.entitySprites = new Map();
    this.beaconSprite = null;
    this.flarePool = [];
    // f7c4: bengalas, fogata, lámparas del subsuelo y luces de compañeros son
    // luces LÓGICAS (no entran en la escena); cada fotograma _allocLights copia
    // las más influyentes en LOCAL_LIGHT_SLOTS luces físicas fijas. Antes eran
    // 10 luces puntuales en la escena y three.js calcula TODAS en cada píxel
    // aunque estén apagadas: la mayor parte del coste de iluminación en la GPU.
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffac55, 0, 14, 1.6);
      this.flarePool.push(pl);
    }
    // una sola luz para la fogata y para la luz roja del pozo en la intro
    this.fireLight = new THREE.PointLight(0xff9a4a, 0, 24, 1.5);
    this.lightSlots = [];
    for (let i = 0; i < LOCAL_LIGHT_SLOTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.5); l.name = 'ranura de luz ' + i; this.scene.add(l); this.lightSlots.push(l); }

    // v12: flechas en vuelo/clavadas y gotas de sangre (instanciadas)
    this.arrowPool = [];
    const bloodGeo = new THREE.IcosahedronGeometry(1, 1);
    this.bloodMesh = new THREE.InstancedMesh(bloodGeo, new THREE.MeshStandardMaterial({ color: 0x5a0804, roughness: 0.25, metalness: 0.05, emissive: 0x1a0000 }), 260);
    this.bloodMesh.count = 0;
    this.bloodMesh.frustumCulled = false;
    this.scene.add(this.bloodMesh);
    this._bm = new THREE.Matrix4(); this._bq = new THREE.Quaternion(); this._bs = new THREE.Vector3(); this._bp = new THREE.Vector3();
    this._initBowFx();
    this._initAcidFx();
    this.orbit = 0;        // 0 detrás · 1 lado derecho · 2 de frente · 3 lado izquierdo
    this._orbitA = 0;      // ángulo suavizado
    this._camPos = null;   // posición suavizada de la cámara en 3ª persona
    this._roll = 0; this._fovKick = 0; this._lastDir = null;

    this._raycaster = new THREE.Raycaster();
    // v20: la oclusión manda los bloques tapados a la capa 1; la colisión de la
    // cámara y las sombras los siguen viendo
    this._raycaster.layers.enableAll();
    this.occlusion = true;
    this.farMul = 1;
    this._camFwd = new THREE.Vector3();
    this._camOrigin = new THREE.Vector3();
    this._tmpCol = new THREE.Color();

    this.quality = 1;
    this.dynScale = 1;
    this.shadowsAuto = true;
    // v20: perfil gráfico (profiles.js). auto = Automático: puede bajar de perfil
    this.profileName = 'alto'; this.profile = PROFILES.alto;
    this.profileAuto = false;     // el jugador eligió Automático
    this.adaptive = true;         // adaptación dinámica de resolución
    this.fxAmb = 1;               // ajuste "Efectos ambientales" (lluvia, viñeta, relámpagos)
    this._fpsAcc = 0; this._fpsN = 0; this._lastT = 0; this._dt = 0.016;
    this._cssW = 0; this._cssH = 0;

    this.resize(canvas.clientWidth || 360, canvas.clientHeight || 200, 1);
  }

  /* ---------------------------------------------------------- materiales/luces */

  _buildMaterials() {
    // Lambert (difuso) en paredes/suelo/techo: cubren casi toda la pantalla
    // y con la rugosidad que llevan el especular PBR apenas se notaba.
    const mat = (tex) => new THREE.MeshLambertMaterial({ map: makeTexture(tex, this.renderer), vertexColors: true });
    this.wallMat = this.tex.walls.slice(0, 5).map((t) => mat(t));
    this.floorMat = this.tex.floors.map((t) => mat(t));
    this.ceilMat = this.tex.ceils.map((t) => mat(t));
    // v18: muros con manchas, chorreones, musgo y grietas; suelo con
    // oclusión al pie de los muros (musgo según el sector)
    const MOSS = [0.9, 1, 0.25, 0.5, 0];
    this.wallMat.forEach((m, i) => enhanceWall(m, MOSS[i] ?? 0.5));
    this.floorMat.forEach((m, i) => enhanceFloor(m, [0.35, 1, 0.2, 0.45, 0][i] ?? 0.3, i));
    // M3: «Ruinas verdes» (bioma 5) usa el suelo de pradera y la piedra de las ruinas
    this.floorMat[5] = this.floorMat[5] || this.floorMat[0];
    this.wallMat[5] = this.wallMat[5] || this.wallMat[3];
    this.ceilMat[5] = this.ceilMat[5] || this.ceilMat[3];
    // M4A: pantano (6), caverna (7), fortaleza (8) y bosque profundo (9),
    // descritos en src/data/biomes.js (TILES). La procedural queda de reserva.
    for (const t of TILES) {
      if (t.id < 6 || !t.wall) continue;
      const tw = biomeTexture(t.wall.proc), tf = biomeTexture(t.floor.proc), tc = biomeTexture(null, t.ceil);
      this.wallMat[t.id] = tw ? mat(tw) : this.wallMat[3];
      this.floorMat[t.id] = tf ? mat(tf) : this.floorMat[3];
      this.ceilMat[t.id] = tc ? mat(tc) : this.ceilMat[3];
      if (tw) enhanceWall(this.wallMat[t.id], t.wall.moss ?? 0.5);
      if (tf) enhanceFloor(this.floorMat[t.id], t.floor.moss ?? 0.3, t.id);
    }
    // EXP-01C §7: superficies PBR (fotos CC0 a escala real) donde están definidas
    this._baseMats = { wall: { ...this.wallMat }, floor: { ...this.floorMat }, ceil: { ...this.ceilMat } };
    this._buildSurfaces();
    this._loadRealTextures();
  }

  /** EXP-01C §7: crea (o rehace al cambiar de perfil) los materiales de superficie y los
      cambia en las mallas ya construidas. Los de siempre quedan de reserva. */
  _buildSurfaces() {
    const B = this._baseMats, prof = this.profileName || 'alto';
    const lib = new SurfaceLib(this.renderer, prof);
    if (this.surf) { lib.tex = this.surf.tex; lib._texRes = this.surf._texRes; lib.setLevel(prof); }
    const on = this.surfacesOn !== false;
    const MOSSW = [0.9, 1, 0.25, 0.5, 0, 0.5], MOSSF = [0.35, 1, 0.2, 0.45, 0, 0.35];
    const tileOf = (id) => TILES.find((t) => t.id === id);
    const wMoss = (id) => (id < 6 ? MOSSW[id] : tileOf(id)?.wall?.moss ?? 0.5);
    const fMoss = (id) => (id < 6 ? MOSSF[id] : tileOf(id)?.floor?.moss ?? 0.3);
    const swap = new Map();
    const put = (arr, id, mat) => { const prev = arr[id]; if (prev && prev !== mat) swap.set(prev, mat); arr[id] = mat; };
    for (const [k, sp] of Object.entries(TILE_SURF)) {
      const id = +k;
      put(this.wallMat, id, on ? lib.make(sp.wall, 'wall', B.wall[id] || B.wall[3], { moss: wMoss(id) }) : B.wall[id]);
      put(this.floorMat, id, on ? lib.make(sp.floor, 'floor', B.floor[id] || B.floor[3], { moss: fMoss(id), tile: id }) : B.floor[id]);
      if (sp.ceil) put(this.ceilMat, id, on ? lib.make(sp.ceil, 'ceil', B.ceil[id] || B.ceil[3]) : B.ceil[id]);
    }
    for (const a of Object.values(ARCH_SURF)) {
      const bw = B.wall[a.tile] || B.wall[3], bf = B.floor[a.tile] || B.floor[3], bc = B.ceil[a.tile] || B.ceil[3];
      put(this.wallMat, a.id, on ? lib.make(a.wall, 'wall', bw, { moss: a.moss ?? wMoss(a.tile) }) : this.wallMat[a.tile] || bw);
      put(this.floorMat, a.id, on ? lib.make(a.floor, 'floor', bf, { moss: fMoss(a.tile), tile: a.tile }) : this.floorMat[a.tile] || bf);
      put(this.ceilMat, a.id, on && a.ceil ? lib.make(a.ceil, 'ceil', bc) : this.ceilMat[a.tile] || bc);
    }
    if (swap.size) {
      this.scene?.traverse((o) => { if (o.isMesh && swap.has(o.material)) o.material = swap.get(o.material); });
      const keep = new Set([...Object.values(this.wallMat), ...Object.values(this.floorMat), ...Object.values(this.ceilMat)]);
      for (const m of swap.keys()) if (m.userData?.surf && !keep.has(m)) m.dispose();
    }
    this.surf = lib;
    this._surfKey = `${on}:${lib.level.std}:${lib.level.noTile}:${lib.level.arm}:${lib.level.ntGrad}`;
  }

  /** EXP-01C §13: piedra de los hitos monumentales (colosos, arcos, torres). Antes tomaba el
      mapa de wallMat[8], que con las superficies nuevas es la foto de la fortaleza a la escala
      del muro: la estatua salía gris azulada y sin relación con la arenisca del sector. Ahora
      es la arenisca de los Colosos (CC0, 7,2 m por foto; las UV de landmarks3d van a 4 m). */
  _landmarkStone() {
    const base = (this._baseMats?.wall[8] || this.wallMat[8] || this.wallMat[3]).map;
    const m = new THREE.MeshLambertMaterial({ map: base, vertexColors: true, color: 0xf0e4d0 });
    if (this.surfacesOn === false) return m;
    const res = (typeof window !== 'undefined' && window.__mrSingleFile) ? '512' : (this.surf?.level?.res || '1k'), L = new THREE.TextureLoader();
    const load = (k, srgb) => L.load(`textures/pbr/${res}/arenisca_${k}.webp`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4 / 7.2, 4 / 7.2);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      if (srgb) m.map = t; else { m.normalMap = t; m.normalScale.set(0.8, 0.8); }
      m.needsUpdate = true;
    });
    load('d', true);
    if (this.surf?.level?.std) load('n', false);   // relieve sólo con material físico (Alto/Ultra): en Lambert se paga por píxel
    return m;
  }

  /** EXP-01C §15: ajustes «Materiales» (false = los de antes) y «Texturas» ('512'|'1k'|'2k'|null). */
  setSurfaceOptions({ on = this.surfacesOn !== false, res = this.surf?._texRes ?? null } = {}) {
    this.surfacesOn = on;
    if (this.surf) this.surf.setTextureRes(res);
    this._buildSurfaces();
  }

  /** V17.1: texturas de piedra reales (fotos PBR, ver tools/make-textures.py).
      El juego arranca con las procedurales y las cambia en cuanto cargan;
      si una falla (sin red, archivo ausente) se queda la procedural. */
  _loadRealTextures() {
    if (typeof document === 'undefined') return;
    const loader = new THREE.TextureLoader();
    const cache = new Map();
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const load = (name, srgb) => {
      if (cache.has(name)) return cache.get(name);
      const pr = new Promise((res, rej) => loader.load(`textures/${name}.${name.startsWith("humus") ? "webp" : "jpg"}`, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = aniso;
        res(t);
      }, undefined, rej));
      cache.set(name, pr);
      return pr;
    };
    const apply = async (mat, diff, nor, repeat, normalK, tint) => {
      if (!mat || mat.userData?.surf) return;   // EXP-01C: ya tiene su superficie PBR
      try {
        // M4A: sin `diff` se queda la procedural y sólo se añade el relieve
        const [d, n] = await Promise.all([diff ? load(diff, true) : null, load(nor, false)]);
        // repeat por textura (no por material): se clona sólo si cambia
        const rep = (t) => { const c = t.repeat.x === repeat ? t : t.clone(); c.repeat.set(repeat, repeat); return c; };
        const old = d ? mat.map : null;
        if (d) mat.map = rep(d);
        mat.normalMap = rep(n);
        mat.normalScale.set(normalK, normalK);
        if (tint) mat.color.setHex(tint);
        mat.needsUpdate = true;
        old?.dispose();
      } catch (e) { console.warn('textura real no disponible:', diff, e?.message || e); }
    };
    // UV = unidades × 0.5 → repeat r = una foto cada 2/r unidades
    apply(this.wallMat[0], 'rock_moss_diff', 'rock_nor', 0.25, 1.0, 0xe8ece6);     // El Área: roca colosal con musgo
    apply(this.wallMat[1], 'wall_stone_moss_diff', 'wall_stone_nor', 0.5, 1.0);     // Clásico: mampostería con musgo
    apply(this.wallMat[3], 'wall_stone_diff', 'wall_stone_nor', 0.5, 1.0, 0xe4dccf);        // Ruinas: mampostería seca
    // Industrial. Las dos imágenes ya residen en la caché. Se conserva el programa básico sin otro muestreo.
    for (const [m, tex, tint] of [[this.wallMat[2], 'wall_stone_diff', 0x998e86], [this.floorMat[2], 'floor_stone_diff', 0x817364]]) {
      load(tex, true).then((map) => {
        const old = m.map;
        m.map = map;
        m.color.setHex(tint); old?.dispose();
      }).catch(() => {});
    }
    apply(this.floorMat[0], 'humus', 'humus_nor', 0.41, 0.63, 0xd3c4af);
    apply(this.floorMat[1], 'floor_stone_diff', 'floor_stone_nor', 0.6, 0.9, 0x9c958c);     // Clásico: losas
    apply(this.floorMat[3], 'rock_diff', 'rock_nor', 0.5, 0.8, 0xa49a8c);             // Ruinas: roca polvorienta
    // M4A: biomas nuevos según el catálogo (tex = foto; sin tex, procedural + relieve)
    for (const t of TILES) {
      if (t.id < 6 || !t.wall) continue;
      for (const [m, sp] of [[this.wallMat[t.id], t.wall], [this.floorMat[t.id], t.floor]]) {
        if (sp?.nor && m) apply(m, sp.tex || null, sp.nor, sp.repeat ?? 0.5, sp.normalK ?? 1, sp.tex ? sp.tint : null);
      }
    }
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfdcea, 0x4a4230, 1.5);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2da, 5);
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget);
    this.sun.target = this.sunTarget;
    const sc = this.sun.shadow.camera;
    sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 320;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.mapSize.set(2048, 2048);
    // v20: los bloques tapados por la oclusión van a la capa 1. En three r169 la
    // pasada de sombras filtra por las capas de la CÁMARA PRINCIPAL (no por las
    // de la cámara de sombra), así que sin esto un muro tapado dejaba de
    // proyectar su sombra (con sol o luna bajos se notaba). Durante la pasada
    // de sombras la cámara ve también la capa 1; luego se restaura.
    const sm = this.renderer.shadowMap, smRender = sm.render;
    sm.render = function (lights, scene, camera) {
      const mask = camera.layers.mask;
      camera.layers.enable(1);
      try { smRender.call(this, lights, scene, camera); } finally { camera.layers.mask = mask; }
    };
    this.scene.add(this.sun);

    // v15: la linterna ya no va pegada a la cámara (en 3ª persona la cámara mira
    // al suelo y la luz también): va en el pecho del corredor y apunta hacia
    // donde mira, con un haz que llega lejos y un relleno suave alrededor.
    this.flashTarget = new THREE.Object3D();
    this.scene.add(this.flashTarget);
    this.flash = new THREE.SpotLight(0xfff0cf, 0, 34, 0.44, 0.72, 1.0);
    this.flash.target = this.flashTarget;
    this.scene.add(this.flash);
    this.flashFill = new THREE.PointLight(0xffe8c4, 0, 7, 1.6);
    this.scene.add(this.flashFill);
    this.scene.add(this.camera);
  }

  /* --- personaje en tercera persona (sin modelo importado: piezas con
     ropa pintada en canvas; el arma va en la mano derecha) --- */

  _buildCharacter() {
    return buildCharacter(makeWeapon);
  }

  /** M14 §8: ¿ya está el actor con esqueleto (o se sabe que no llegará)? */
  actorListo() { return !!this.charGroup?.userData.actor || !this._esperaActor; }
  /** M14 §8: espera al actor con esqueleto y al cuerpo del personaje (como mucho ms). */
  esperarProtagonista(cuerpo, ms = 9000) {
    const actor = new Promise((res) => { const mira = () => (this.actorListo() ? res() : setTimeout(mira, 60)); mira(); });
    return Promise.race([Promise.all([actor, Promise.resolve(cuerpo).catch(() => {})]), new Promise((r) => setTimeout(r, ms))]);
  }

  /** v18: cambia el jugador y los Primeros por los personajes con esqueleto.
      Antes de enseñarlos se compilan sus sombreadores y se suben sus texturas
      repartidas en varios fotogramas (sin tirón al aparecer). */
  async _useActors() {
    try {
      const g = buildActor('player', { makeWeapon, main07: true });
      if (!g) { this._esperaActor = false; return; }
      g.userData.isMain = true;   // C0: su mirada sigue a la cámara (src/actorlife.js)
      const npcs = [];
      for (const [id, vm] of this.vendorModels) { const a = buildActor(id, { look: vm.def.look }); if (a) npcs.push([vm, a]); }
      if (this.compModel) { const a = buildActor(COMPANION.id, { runner: true }); if (a) npcs.push([this.compModel, a]); }
      const tmp = new THREE.Group();
      tmp.add(g, ...npcs.map((n) => n[1]));
      // compila y espera a los sombreadores sin compileAsync de three: si un
      // material se libera mientras tanto (reinicio rápido de partida) su
      // programa desaparece y compileAsync lanzaba un error sin capturar
      try {
        const pend = this.renderer.compile(tmp, this.camera, this.scene), props = this.renderer.properties;
        for (let k = 0; k < 300 && pend.size; k++) {
          for (const m of pend) { const prog = props.get(m).currentProgram; if (!prog || !prog.isReady || prog.isReady()) pend.delete(m); }
          if (pend.size) await new Promise((r) => setTimeout(r, 10));
        }
      } catch (e) { /* sin precompilar: se compila al dibujar */ }
      const texs = new Set();
      tmp.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]) texs.add(m[k]); });
      for (const t of texs) { this.renderer.initTexture(t); await new Promise((r) => requestAnimationFrame(r)); }
      const old = this.charGroup;
      g.visible = old.visible;
      g.position.copy(old.position); g.rotation.copy(old.rotation);
      this.scene.remove(old);
      this.scene.add(g);
      this.charGroup = g;
      this._charBowId = Symbol('rehacer'); this._charBladeId = Symbol('rehacer'); this._charShieldId = Symbol('rehacer'); this._charSpearId = Symbol('rehacer');
      for (const [vm, a] of npcs) {
        a.visible = vm.g.visible;
        this.scene.remove(vm.g);
        this.scene.add(a);
        vm.g = a; vm.shadow = undefined;
      }
      this._portraits = {};
    } catch (e) { this._esperaActor = false; console.warn('no se pudieron montar los personajes con esqueleto:', e); }
  }

  /** Anima el cuerpo que toque (con esqueleto o procedural). */
  _animBody(g, p, t) {
    // M11: el protagonista puede llevar piezas del arsenal de alta gama (src/arsenal11.js)
    if (g.userData.actor) { if (g.userData.isMain) animarConElite(g, p, t); else animateActor(g, p, t); } else animateCharacter(g, p, t);
  }

  _animateCharacter(p) {
    // M6A: la clave lleva el tramo de desgaste (gastada/rota se ve más oscura)
    const on = p.gear?.on || {};
    const bowK = p.bowId ? p.bowId + '|' + wearBucket(on.bow) : null;
    if (bowK !== (this._charBowId ?? null)) {
      this._charBowId = bowK;
      setCharacterBow(this.charGroup, makeWeapon, p.bowId || null, wearBucket(on.bow));
    }
    const bladeK = p.bladeId ? p.bladeId + '|' + wearBucket(on.blade) : null;
    if (bladeK !== (this._charBladeId ?? null)) {
      this._charBladeId = bladeK;
      setCharacterBlade(this.charGroup, makeWeapon, p.bladeId || null, wearBucket(on.blade));
    }
    const shK = p.shieldId ? p.shieldId + '|' + wearBucket(on.shield) : null;
    if (shK !== (this._charShieldId ?? null)) {
      this._charShieldId = shK;
      setCharacterShield(this.charGroup, makeWeapon, p.shieldId || null, wearBucket(on.shield));
    }
    const spK = (p.spearId || '') + '|' + wearBucket(on.spear);
    if (spK !== (this._charSpearId ?? '|0')) {
      this._charSpearId = spK;
      const outer = this.charGroup?.userData.weapons?.spear;
      if (outer) { for (const c of [...outer.children]) outer.remove(c); outer.add(makeWeapon('spear', { spearId: p.spearId, wear: wearBucket(on.spear) })); }
    }
    // M14: el protagonista se anima al ritmo del juego mientras éste avanza (antes, al reloj: con menos de 20 FPS
    // —el juego limita su paso a 0,05 s— y durante el «hitstop» o la cámara lenta, las transiciones de los clips
    // iban por delante de la física y, p. ej., la mano no llegaba a lo alto del muro al saltarlo); si el juego
    // está quieto (intro, muerte, pausa) sigue al reloj, como antes
    const tj = this.charGroup.userData.tJuego, dJ = tj != null && this._tjPrev != null ? tj - this._tjPrev : null;
    this._tjPrev = tj;
    const paso = dJ != null && dJ > 0 && dJ < 0.5 ? dJ : Math.min(0.1, Math.max(0, this._dt ?? 0.016));
    this._tAnim = (this._tAnim ?? 0) + paso;
    this._animBody(this.charGroup, p, this._tAnim);
    if (p.weapon === 'bow') this._charBowString(p);
    this._weaponTrail(p);
  }

  /** v15.1: en 3ª persona la cuerda sale de la mano derecha (dedos) y,
      mientras tensas, se ve la flecha encochada apuntando al blanco. */
  _charBowString(p) {
    const u = this.charGroup.userData, inner = u.weapons.bow.userData.inner;
    const draw = p.draw || 0;
    this.charGroup.updateMatrixWorld(true);
    const fingers = (this._fingerV || (this._fingerV = new THREE.Vector3())).set(0, -0.085, 0.015);
    u.armR.hand.localToWorld(fingers);
    const nock = bowDraw(inner, draw, draw > 0.02 ? fingers : null);
    const b = inner.userData.bowGroup;
    if (!b) return;
    if (!this._tpArrow || this._tpArrowType !== (p.arrowType || 'flecha_comun')) {
      if (this._tpArrow) this._tpArrow.parent?.remove(this._tpArrow);
      this._tpArrowType = p.arrowType || 'flecha_comun';
      this._tpArrow = makeDesignArrow(this._tpArrowType) || makeArrow(1);
      this._tpArrow.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    const a = this._tpArrow;
    if (a.parent !== b) b.add(a);
    const at = p.arrowType || 'flecha_comun';
    a.visible = !!nock && draw > 0.04 && (at === 'flecha_comun' ? (p.arrows || 0) : ((p.ammo && p.ammo[at]) || 0)) > 0;
    if (a.visible) {
      // de la cuerda hacia el reposo de la flecha (junto a la empuñadura, -Z)
      a.position.copy(nock);
      const restV = (this._restV || (this._restV = new THREE.Vector3())).set(0, nock.y * 0.2, -0.04);
      const dir = restV.sub(nock).normalize();
      a.quaternion.setFromUnitVectors(this._negZ || (this._negZ = new THREE.Vector3(0, 0, -1)), dir);
    }
  }

  /** v15: estela del arma en 3ª persona: muestras de base y punta de la hoja
      durante el golpe, dibujadas como una cinta que se desvanece. */
  _weaponTrail(p) {
    if (!this.wTrail) {
      const N = 18;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const idx = [];
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false;
      this.scene.add(m);
      this.wTrail = { mesh: m, N, samples: [], tip: new THREE.Vector3(), base: new THREE.Vector3() };
    }
    const T = this.wTrail;
    const ph = p.atk ? atkPhase(p) : null;
    const live = ph && (ph.ph === 'act' || (ph.ph === 'rec' && ph.u < 0.25) || (ph.ph === 'wind' && ph.u > 0.85));
    if (live && weaponTrailPoints(this.charGroup, p.weapon, T.tip, T.base)) {
      T.samples.push({ tip: T.tip.clone(), base: T.base.clone(), age: 0 });
      if (T.samples.length > T.N) T.samples.shift();
    }
    for (const sm of T.samples) sm.age += 1;
    while (T.samples.length && T.samples[0].age > (live ? 30 : 6)) T.samples.shift();
    if (!live && T.samples.length) T.samples.shift();
    const n = T.samples.length;
    const pos = T.mesh.geometry.attributes.position.array, col = T.mesh.geometry.attributes.color.array;
    const tint = p.weapon === 'spear' ? [0.75, 0.85, 1] : [1, 0.95, 0.85];
    for (let i = 0; i < n; i++) {
      const sm = T.samples[i], k = (i + 1) / n;
      pos.set([sm.base.x, sm.base.y, sm.base.z, sm.tip.x, sm.tip.y, sm.tip.z], i * 6);
      const b0 = 0.12 * k, b1 = 0.85 * k * k;
      col.set([tint[0] * b0, tint[1] * b0, tint[2] * b0, tint[0] * b1, tint[1] * b1, tint[2] * b1], i * 6);
    }
    T.mesh.geometry.setDrawRange(0, Math.max(0, (n - 1) * 6));
    T.mesh.geometry.attributes.position.needsUpdate = true;
    T.mesh.geometry.attributes.color.needsUpdate = true;
    T.mesh.visible = n > 1;
  }

  /** Coloca la linterna en el pecho del personaje. Siempre apunta hacia donde
      mira el corredor (un poco por encima del horizonte para alumbrar el
      pasillo, no los pies). */
  _aimFlash(p) {
    const pz0 = (p.z || 0) + (p.fallY || 0);
    const eye = 1.32 + pz0;
    const px = p.x + Math.cos(p.dir) * 0.25;
    const pz = p.y + Math.sin(p.dir) * 0.25;
    const pitch = p.pitch * 0.5 + 0.06;
    const cp = Math.cos(pitch);
    this.flash.position.set(px, eye, pz);
    this.flashTarget.position.set(px + Math.cos(p.dir) * cp * 10, eye + Math.sin(pitch) * 10, pz + Math.sin(p.dir) * cp * 10);
    this.flashFill.position.set(px + Math.cos(p.dir) * 1.6, eye + 0.2, pz + Math.sin(p.dir) * 1.6);
  }

  /* ---------------------------------------------------------- API pública */

  /** v20: aplica un perfil gráfico (bajo/medio/alto/ultra). */
  setProfile(name, { auto = this.profileAuto, adaptive = this.adaptive, keepCast = false } = {}) {
    if (!PROFILES[name]) name = 'alto';
    // f7c4: en Automático, el perfil al que bajó este equipo en los últimos 7 días
    // (si no, cada sesión volvía a empezar alto y tardaba más de 12 s en bajar)
    if (auto && !keepCast) {
      const m = adaptMemory()._auto;
      if (m && PROFILES[m.p] && Date.now() - m.t < 7 * 864e5 && PROFILE_ORDER.indexOf(m.p) < PROFILE_ORDER.indexOf(name)) name = m.p;
    }
    if (!keepCast) this._castFixed = undefined;   // elección del jugador: las sombras siguen al perfil
    const prev = this.profileName;
    this._profileSet = true;
    this.profileName = name; this.profile = PROFILES[name];
    if (this.surf) {   // EXP-01C: resolución de las fotos y tipo de material según el perfil
      this.surf.setLevel(name);
      const L = this.surf.level;
      if (this._surfKey !== `${this.surfacesOn !== false}:${L.std}:${L.noTile}:${L.arm}:${L.ntGrad}`) this._buildSurfaces();
      else for (const st of this.surf.sets) st.want = null;
    }
    const eff = this.profile.baseName || name;   // EXP-01C: «Personalizado» usa los modelos y luces de su perfil base
    calidadArsenal(eff); this._charBladeId = this._charShieldId = Symbol('rehacer');   // M11: modelos ligeros en «bajo»
    this.lightRig?.setProfile(eff);   // M6A: cuántas luces extra se usan (el número de luces no cambia)
    this.profileAuto = !!auto; this.adaptive = adaptive !== false;
    this.quality = this.profile.quality;
    this.farMul = this.profile.farMul;
    setSurfaceDetail(this.quality);
    if (!this.adaptive) this.dynScale = 1;
    // f7c4: resolución aprendida en sesiones anteriores para este perfil. Antes la
    // portada en vivo calibraba el equipo; con la portada en vídeo, sin esto los
    // primeros ~10 s de cada partida iban a una resolución que el equipo no aguanta
    else if (prev !== name || !this._adaptLoaded) { this._adaptLoaded = true; const m = adaptMemory()[name]; if (m) this.dynScale = Math.max(0.55, Math.min(1, m)); }
    if (prev !== name) {
      this.shadowsAuto = true;
      // la vegetación de los muros y del Área se rehace con la densidad nueva
      if (this.wallFlora) this.wallFlora.setDetail(this.profile.flora, this.profile.floraRange, this.profile.floraNear, this.profile.floraLite);
      if (this.bioDress) { this.bioDress.shadows = !!this.profile.shadows; this.bioDress.setDetail(this.profile.bioDress, this.profile.bioRange, this.profile.bioNear, this.profile.bioTreeNear); }
      if (this.profile.nature === true) { this._natureOn = true; this._setNature(true); }
      else if (this.profile.nature === false) { this._natureOn = false; this._setNature(false); }
      else if (this._natureOn === false) this._natureOn = null; // vuelve a probar
    }
    if (this._cssW) { this._applyPixelRatio(); this._applyShadows(); }
  }

  resize(cssW, cssH, quality = null) {
    this._cssW = Math.max(1, cssW || 360);
    this._cssH = Math.max(1, cssH || 200);
    // compatibilidad: un número de calidad sin perfil elegido → perfil equivalente
    if (quality != null && !this._profileSet) this.setProfile(profileFromQuality(quality));
    setSurfaceDetail(this.quality);
    this._applyPixelRatio();
    const aspect = this._cssW / this._cssH;
    this.camera.aspect = aspect;
    // FOV vertical derivado de un horizontal estable (sin ojo de pez)
    const vFov = 2 * Math.atan(Math.tan(this.targetHFov / 2) / aspect);
    this.camera.fov = Math.max(50, Math.min(92, vFov * 180 / Math.PI));
    this._baseFov = this.camera.fov;
    this.camera.updateProjectionMatrix();
    this._applyShadows();
  }

  _applyPixelRatio() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.profile.dprMax);
    this.renderer.setPixelRatio(Math.max(0.5, dpr * this.quality * this.dynScale));
    this.renderer.setSize(this._cssW, this._cssH, false);
  }

  _applyShadows() {
    const ms0 = this.profile.shadows;
    const on = ms0 > 0 && this.shadowsAuto;
    // f7c4 (tirones): cambiar castShadow RECOMPILA todos los sombreadores
    // (35-50 de golpe: medio segundo o más en un móvil). La calidad adaptativa
    // lo hacía al caer los fps, y al bajar de perfil las sombras volvían y se
    // recompilaba otra vez. Ahora castShadow sólo depende del PERFIL; apagar
    // por rendimiento = sin pase de sombras (autoUpdate) e intensidad 0.
    // al bajar de perfil SOLO (Automático) tampoco se toca: se queda como estaba
    const cast = this._castFixed ?? ms0 > 0;
    if (this.sun.castShadow !== cast) this.sun.castShadow = cast;
    this._shadowAU = on || !cast;
    this.renderer.shadowMap.autoUpdate = this._shadowAU && !this._sunOff;
    this.sun.shadow.intensity = on ? 1 : 0;
    const ms = ms0 || 1024;
    if (this.sun.shadow.mapSize.x !== ms) {
      this.sun.shadow.mapSize.set(ms, ms);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
  }

  /** v17.2: vegetación real (true) o árboles procedurales (false). Los troncos
      procedurales siguen siempre como colisión de la cámara. */
  _setNature(on) {
    const pr = this.props;
    if (!pr?.nature) return;
    pr.nature.visible = on;
    for (const m of pr.trees.children) m.visible = !on;
  }

  /** Resolución dinámica: si los fps caen, baja la densidad de píxeles (y en
      último extremo las sombras); si sobran, la vuelve a subir. */
  _adaptResolution() {
    const now = performance.now();
    const dt = this._lastT ? now - this._lastT : 16;
    this._lastT = now;
    this._dt = Math.min(0.1, dt / 1000);
    // EXTRA (corrección): un fotograma lento de verdad (> 250 ms) también
    // cuenta, con tope, para que un equipo muy lento baje la resolución; sólo
    // se descarta una pausa larga (volver de otra pestaña) o la página oculta
    if (dt <= 0 || dt > 1500 || document.hidden) return;
    this._fpsAcc += Math.min(dt, 250); this._fpsN++;
    if (this._fpsAcc < 2500) return;
    const fps = (1000 * this._fpsN) / this._fpsAcc;
    this._fpsAcc = 0; this._fpsN = 0;
    this.lastFps = fps;
    if (!this.adaptive) return; // v20: el jugador fijó la calidad: no se toca nada
    let s = this.dynScale;
    // M4.3: objetivo 60 sostenidos: baja en cuanto cae de 50 y sólo vuelve a
    // subir tras dos tandas seguidas holgadas (sin vaivén de resolución)
    this._hiN = fps > 57 ? (this._hiN || 0) + 1 : 0;
    // f7c4: muy por debajo (< 20 fps) baja el doble de rápido
    if (fps < 50 && s > 0.55) s = Math.max(0.55, s - (fps < 20 ? 0.24 : fps < 38 ? 0.12 : 0.06));
    else if (this._hiN >= 2 && s < 1) { s = Math.min(1, s + 0.06); this._hiN = 0; }
    if (s !== this.dynScale) { this.dynScale = s; this._applyPixelRatio(); rememberAdapt(this.profileName, s); }
    if (fps < 26 && this.dynScale <= 0.55 && this.shadowsAuto) { this.shadowsAuto = false; this._applyShadows(); }
    // v20: en Automático, si ni así llega, baja un perfil (como mucho cada 12 s;
    // nunca sube solo, para no oscilar)
    if (this.profileAuto && fps < 24 && this.dynScale <= 0.55 && !this.shadowsAuto && now - (this._profDownT || 0) > 12000) {
      const i = PROFILE_ORDER.indexOf(this.profileName);
      if (i > 0) { this._profDownT = now; this._castFixed = this.sun.castShadow; this.setProfile(PROFILE_ORDER[i - 1], { keepCast: true }); rememberAdapt('_auto', { p: this.profileName, t: Date.now() }); this.onProfileChange?.(this.profileName); }
    }
    // v17.2: árboles/hierba reales sólo si sobra potencia; si luego no da, se quitan
    if (this.profile.nature !== 'auto') return;
    if (this._natureOn == null && this.props?.nature) {
      if (fps >= 30) { this._natureOn = true; this._setNature(true); }
      else if (this.dynScale <= 0.55 && !this.shadowsAuto) this._natureOn = false;
    } else if (this._natureOn && fps < 20 && this.dynScale <= 0.55 && !this.shadowsAuto) {
      this._natureOn = false; this._setNature(false);
    }
  }

  _markTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,14,6,.75)'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill();
    g.strokeStyle = '#f2c14e'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#ffd77a'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', 32, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Bocadillo de texto (o nombre) sobre la cabeza de un vendedor. */
  _bubbleTex(text, name, color) {
    const c = document.createElement('canvas');
    const W = 640, H = text ? 190 : 84;
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.font = text ? '600 34px Georgia, "Times New Roman", serif' : 'bold 34px Georgia, serif';
    const lines = [];
    if (text) {
      const words = text.split(' ');
      let cur = '';
      for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > W - 70 && cur) { lines.push(cur); cur = w; } else cur = t; }
      if (cur) lines.push(cur);
    }
    const shown = lines.slice(0, 3);
    const boxH = text ? 40 + shown.length * 40 + 14 : 64;
    const y0 = H - boxH - (text ? 16 : 6);
    g.fillStyle = text ? 'rgba(18,14,10,.86)' : 'rgba(10,8,6,.6)';
    g.strokeStyle = color; g.lineWidth = 3;
    const r = 18;
    g.beginPath(); g.roundRect ? g.roundRect(8, y0, W - 16, boxH, r) : g.rect(8, y0, W - 16, boxH); g.fill(); g.stroke();
    if (text) { g.beginPath(); g.moveTo(W / 2 - 16, y0 + boxH); g.lineTo(W / 2, H - 2); g.lineTo(W / 2 + 16, y0 + boxH); g.closePath(); g.fillStyle = 'rgba(18,14,10,.86)'; g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillStyle = color; g.font = 'bold 26px Georgia, serif';
    g.fillText(name.toUpperCase(), W / 2, y0 + 8);
    if (text) {
      g.fillStyle = '#f3ead6'; g.font = 'italic 32px Georgia, "Times New Roman", serif';
      shown.forEach((l, i) => g.fillText(l, W / 2, y0 + 42 + i * 40));
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.userData.ar = W / H;
    return t;
  }

  _syncNpc(game) {
    const camp = game.camp, p = game.player;
    const t = performance.now() * 0.001;
    const surf = p.floor === FL.SURFACE;
    let markV = null;
    for (const [id, vm] of this.vendorModels) {
      const v = camp?.vendor(id);
      const dist = v ? Math.hypot(v.x - p.x, v.y - p.y) : 1e9;
      const show = !!v && surf && dist < 110;
      vm.g.visible = show;
      if (!show) { vm.bubble.visible = false; continue; }
      vm.g.position.set(v.x, 0, v.y);
      vm.g.rotation.y = -v.dir + Math.PI / 2;
      // v18: sólo se anima a quien se ve; de lejos, a medio ritmo y sin sombra
      const near = dist < 22;
      if (vm.g.userData.actor) {
        vm.g.userData.lod05?.(dist);
        const seen = this._npcSeen(v.x, v.y);
        // fuera de cámara ni se dibuja (sus mallas no se recortan solas:
        // frustumCulled = false por el esqueleto); de muy cerca se deja por la sombra
        vm.g.visible = seen || dist < 6;
        if (seen && (near || (this._npcTick = (this._npcTick || 0) + 1) % 2 === 0)) this._animBody(vm.g, v, t + v.i * 1.7);
        const sh = dist < 18;
        if (vm.shadow !== sh) { vm.shadow = sh; vm.g.traverse((o) => { if (o.isMesh && o.visible) o.castShadow = sh; }); }
      } else this._animBody(vm.g, v, t + v.i * 1.7);
      // bocadillo: lo que dice (si se oye) o su nombre cuando estás cerca
      const text = v.say && dist < 24 ? v.say : (dist < 7 ? '' : null);
      const key = text === null ? null : (text || '#name');
      if (key !== vm.text) {
        vm.text = key;
        vm.bubble.material.map?.dispose();
        vm.bubble.material.map = key ? this._bubbleTex(text, `${v.def.name} · ${v.def.title.split('·')[0].trim()}`, v.def.color) : null;
        vm.bubble.material.needsUpdate = true;
      }
      vm.bubble.visible = !!key && !game.cinematic;
      if (key && !game.cinematic) {
        const ar = vm.bubble.material.map.userData.ar;
        const h = text ? 0.36 + Math.min(1, dist / 24) * 0.26 : 0.2;   // M5B: etiquetas más pequeñas
        vm.bubble.scale.set(h * ar, h, 1);
        const top = v.pose === 'sit' ? 1.55 : 2.1;
        vm.bubble.position.set(v.x, top + (vm.def.look.hat ? 0.18 : 0) + h * 0.5, v.y);
      }
      if (id === 'teo' && camp.task && !camp.task.done && camp.taskMet(game)) markV = v;
      if (id === 'teo' && v.lastTalkDay !== game.dayCount && !game.isNight) markV = v;
    }
    this.npcMark.visible = !!markV && !game.intro && !game.cinematic;
    if (markV) this.npcMark.position.set(markV.x, (markV.pose === 'sit' ? 1.8 : 2.4) + Math.sin(t * 3) * 0.08, markV.y);
  }

  /** V19: Ilan, el compañero (corre contigo, cae, se le levanta). */
  /** V22: luces de la ruta de la Huida y puerta de salida. */
  _syncEscape(game) {
    const esc = game.escape;
    const ver = esc?.active ? esc.version : -1;
    if (ver !== this._escVer) {
      this._escVer = ver;
      if (this._esc) { this.scene.remove(this._esc.root); this._esc.dispose(); this._esc = null; }
      if (ver >= 0 && esc.path) { this._esc = buildEscape(esc); this.scene.add(this._esc.root); }
    }
    if (!this._esc) return;
    this._esc.root.visible = game.player.floor === FL.UNDER;
    if (this._esc.root.visible) this._esc.update(performance.now() * 0.001);
  }

  _syncCompanion(game) {
    const c = game.companion, cm = this.compModel, p = game.player;
    if (!cm) return;
    const dist = c ? Math.hypot(c.x - p.x, c.y - p.y) : 1e9;
    const show = !!c && p.floor === c.floor && dist < 110 && !(c.dead && dist > 40);
    cm.g.visible = show && (this._npcSeen(c.x, c.y) || dist < 6);
    if (!show) { cm.bubble.visible = false; return; }
    cm.g.position.set(c.x, 0, c.y);
    cm.g.rotation.y = -c.dir + Math.PI / 2;
    if (cm.g.visible) this._animBody(cm.g, c, performance.now() * 0.001 + 3.1);
    const down = c.state === 'down';
    const text = down ? `¡Levántame! ${Math.ceil(c.downT)} s` : c.say && dist < 30 ? c.say : (dist < 7 && !c.dead ? '' : null);
    const key = text === null ? null : (text || '#name');
    if (key !== cm.text) {
      cm.text = key;
      cm.bubble.material.map?.dispose();
      cm.bubble.material.map = key ? this._bubbleTex(text, `${COMPANION.name} · ${COMPANION.title}`, down ? '#ff6b5e' : COMPANION.color) : null;
      cm.bubble.material.needsUpdate = true;
    }
    cm.bubble.visible = !!key && !game.cinematic;
    if (cm.bubble.visible) {
      const ar = cm.bubble.material.map.userData.ar;
      const h = text ? 0.36 + Math.min(1, dist / 24) * 0.26 : 0.2;   // M5B: etiquetas más pequeñas
      cm.bubble.scale.set(h * ar, h, 1);
      cm.bubble.position.set(c.x, (down ? 0.9 : 2.1) + h * 0.5, c.y);
      // V22: si Ilan corre pegado a la cámara, su cartel taparía la pantalla
      if (cm.bubble.position.distanceTo(this.camera.position) < 3.4) cm.bubble.visible = false;
    }
  }

  /** M4.3: compañeros del cooperativo. Mismo personaje con esqueleto que el
      jugador (con su arma, armadura y animaciones), con el nombre encima.
      Fuera de cámara ni se anima ni se dibuja. */
  _syncMates(game) {
    // EXTRA: el equipo de la expedición asistida se dibuja igual que los compañeros
    const mates = game.coop?.active ? game.coop.mates() : (game.squad?.mates() || []);
    const charOf = (r) => r.def ? { kind: r.def.kind, look: r.def.look, name: r.def.role, color: r.def.color } : CHARS[r.ch] || CHARS.rastreador;
    if (!this.mateModels) this.mateModels = new Map();
    const seen = new Set(), p = game.player, now = performance.now() * 0.001;
    for (const r of mates) {
      const B = r.body;
      seen.add(r.id);
      let m = this.mateModels.get(r.id);
      if (m && m.ch !== r.ch) { this.scene.remove(m.g, m.tag); m.tag.material.map?.dispose(); m.tag.material.dispose(); this.mateModels.delete(r.id); m = null; }
      if (!m) {
        const C = charOf(r);
        const g = buildActor(C.kind, { makeWeapon, look: C.look });
        if (!g) continue;                       // modelos aún cargando
        const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: true }));
        tag.renderOrder = 5;
        m = { g, tag, ch: r.ch, key: null };
        // M6A §17: armas del catálogo de la escuadra (fijas: se montan una vez)
        if (B.bladeId) setCharacterBlade(g, makeWeapon, B.bladeId);
        if (B.shieldId) setCharacterShield(g, makeWeapon, B.shieldId);
        if (B.bowId) setCharacterBow(g, makeWeapon, B.bowId);
        if (B.spearId) { const outer = g.userData.weapons?.spear; if (outer) { for (const c of [...outer.children]) outer.remove(c); outer.add(makeWeapon('spear', { spearId: B.spearId })); } }
        this.scene.add(g, tag);
        this.mateModels.set(r.id, m);
      }
      const dist = Math.hypot(B.x - p.x, B.y - p.y);
      const show = B.floor === p.floor && dist < 120;
      m.g.visible = show && (dist < 6 || this._npcSeen(B.x, B.y));
      m.tag.visible = show && !game.cinematic && dist > 3;
      if (!show) continue;
      m.g.position.set(B.x, 0, B.y);
      m.g.rotation.y = -(B.body ?? B.dir) + Math.PI / 2;
      if (m.g.visible) this._animBody(m.g, B, now);
      const C = charOf(r);
      const hp = Math.round(100 * B.health / (B.maxHealth || 100));
      const say = r.sayT > 0 ? r.say : '';
      const key = `${r.name}|${hp > 0 ? Math.ceil(hp / 10) : 'x'}|${say}`;
      if (key !== m.key) {
        m.key = key;
        m.tag.material.map?.dispose();
        m.tag.material.map = this._bubbleTex(hp > 0 ? say : '¡Caído!', `${r.name} · ${C.name}${hp > 0 && hp < 100 ? ` · ${hp}%` : ''}`, hp > 0 ? C.color : '#ff6b5e');
        m.tag.material.needsUpdate = true;
      }
      // EXTRA (y M5B: etiquetas más discretas): más pequeñas de cerca
      const ar = m.tag.material.map.userData.ar, h = (say ? 0.3 : 0.17) + Math.min(1, dist / 30) * 0.16;
      m.tag.scale.set(h * ar, h, 1);
      m.tag.position.set(B.x, 2.15 + h * 0.5, B.y);
    }
    this._syncTracers(game);
    for (const [id, m] of this.mateModels) {
      if (seen.has(id)) continue;
      this.scene.remove(m.g, m.tag);
      m.tag.material.map?.dispose(); m.tag.material.dispose();
      this.mateModels.delete(id);
    }
  }

  /** EXTRA: flechas de la arquera del equipo (un trazo breve). */
  _syncTracers(game) {
    const list = game.squad?.active ? game.squad.tracers : null;
    if (!this._tracers) {
      if (!list?.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 6), 3).setUsage(THREE.DynamicDrawUsage));
      const mat = new THREE.LineBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.85, depthWrite: false });
      this._tracers = new THREE.LineSegments(geo, mat);
      this._tracers.frustumCulled = false;
      this.scene.add(this._tracers);
    }
    const T = this._tracers, pos = T.geometry.attributes.position.array, pf = game.player.floor;
    let n = 0;
    for (const t of list || []) {
      if (n >= 8 || t.floor !== pf) continue;
      const k = 1 - t.t / 0.22, dx = t.x1 - t.x0, dy = t.y1 - t.y0;
      const a = Math.max(0, k - 0.35), b = Math.min(1, k + 0.05);
      pos.set([t.x0 + dx * a, 1.35, t.y0 + dy * a, t.x0 + dx * b, 1.3, t.y0 + dy * b], n * 6);
      n++;
    }
    T.geometry.setDrawRange(0, n * 2);
    T.geometry.attributes.position.needsUpdate = true;
    T.visible = n > 0;
  }

  /** ¿Cae (x, y) dentro de lo que ve la cámara? (para no animar a quien no se ve) */
  _npcSeen(x, y) {
    if (!this._npcFr) { this._npcFr = new THREE.Frustum(); this._npcPV = new THREE.Matrix4(); this._npcSph = new THREE.Sphere(new THREE.Vector3(), 1.9); this._npcFrT = -1; }
    const now = this.renderer.info.render.frame;
    if (this._npcFrT !== now) {
      this._npcFrT = now;
      this._npcPV.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this._npcFr.setFromProjectionMatrix(this._npcPV);
    }
    this._npcSph.center.set(x, 0.9, y);
    return this._npcFr.intersectsSphere(this._npcSph);
  }

  /** Retrato (busto) de un vendedor para la tienda: se pinta una sola vez
      con un renderizador aparte y se guarda como imagen. */
  portrait(id) {
    this._portraits = this._portraits || {};
    if (this._portraits[id]) return this._portraits[id];
    const def = VENDORS.find((d) => d.id === id);
    if (!def) return '';
    let url = '';
    try {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
      const sc = new THREE.Scene();
      const g = buildActor(id, { look: def.look }) || buildCharacter(makeWeapon, { ...def.look, npc: true, id: def.id });
      const st = { moving: false, bob: 0, pose: 'stand', sayT: 0, drink: 0, weapon: 'fists', armor: {} };
      this._animBody(g, st, 0); this._animBody(g, st, 0.5);
      sc.add(g);
      sc.add(new THREE.HemisphereLight(0xffe2c0, 0x2a2018, 1.4));
      const key = new THREE.DirectionalLight(0xffc89a, 3.2); key.position.set(1.2, 2.4, 2); sc.add(key);
      const rim = new THREE.DirectionalLight(0x9fc4ff, 2.2); rim.position.set(-1.5, 2, -1.5); sc.add(rim);
      g.updateMatrixWorld(true);
      const head = new THREE.Vector3(); g.userData.head.getWorldPosition(head);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 10);
      cam.position.set(head.x + 0.25, head.y + 0.1, head.z + 0.95);
      cam.lookAt(head.x, head.y + 0.06, head.z);
      r.render(sc, cam);
      url = cv.toDataURL('image/png');
      r.dispose(); r.forceContextLoss?.();
    } catch (e) { url = ''; }
    this._portraits[id] = url;
    return url;
  }

  /* --- lluvia: gotas como líneas que caen alrededor de la cámara (shader) --- */
  _buildRain() {
    const N = 2200, R = 26, H = 22;
    const pos = new Float32Array(N * 2 * 3), seed = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() * 2 - 1) * R, y = Math.random() * H, z = (Math.random() * 2 - 1) * R;
      pos.set([x, y, z, x, y, z], i * 6);
      seed[i * 2] = 0; seed[i * 2 + 1] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('tail', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, amt: { value: 0 }, col: { value: new THREE.Color(0.75, 0.8, 0.88) },
        occ: { value: null }, occVP: { value: new THREE.Matrix4() }, occOn: { value: 0 } },
      // EXP-01C §12: la gota se apaga por debajo de lo que la cubre (techo, arco, balcón, toldo), según el
      // mapa de alturas visto desde arriba que pinta _rainCover() con la geometría fija del nivel.
      vertexShader: `attribute float tail; uniform float time; uniform vec3 cam; uniform float amt; varying float vA;
        uniform sampler2D occ; uniform mat4 occVP; uniform float occOn;
        void main(){
          vec3 p = position;
          float sp = 17.0 + fract(p.x * 13.1 + p.z * 7.7) * 6.0;
          p.y = mod(p.y - time * sp, 22.0) - 4.0;
          p.x = mod(p.x - cam.x + 26.0, 52.0) - 26.0 + cam.x;
          p.z = mod(p.z - cam.z + 26.0, 52.0) - 26.0 + cam.z;
          p.y += cam.y;
          float dry = 0.0;
          if (occOn > 0.5) {
            vec4 c = occVP * vec4(p, 1.0); vec2 uv = c.xy * 0.5 + 0.5;
            if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
              vec4 t = texture2D(occ, uv);
              float h = (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / 65535.0 * 112.0 - 16.0;
              dry = step(0.5, t.a) * step(p.y, h - 0.06);
            }
          }
          p += vec3(0.08, 0.55, 0.03) * tail;
          vA = (1.0 - dry) * (1.0 - tail * 0.7) * amt * step(fract(position.x * 3.17 + position.z * 1.3), amt);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'uniform vec3 col; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(col, vA * 0.42); }',
      transparent: true, depthWrite: false, fog: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.visible = false;
    lines.renderOrder = 4;
    return lines;
  }

  /** M6A (complemento): farol de cintura del jugador y de los compañeros.
      · La luz del jugador es la PointLight de relleno de la linterna de
        siempre (`flashFill`): con el farol encendido se vuelve cálida, amplia
        y sale del farol; apagado vuelve a ser el relleno del haz. El farol
        no añade ninguna luz dinámica.
      · Los compañeros piden luz a LightRig (pocas luces según el perfil; el
        resto, halo en el suelo y el farol brillando). */
  _updateCarriedLights(game) {
    const p = game.player, dt = this._dt ?? 0.016, now = performance.now() * 0.001;
    const flick = (d, seed) => 1 - d.flicker * (0.5 + 0.5 * Math.sin(now * 11.3 + seed) * Math.sin(now * 7.1 + seed * 2.3));
    // --- jugador
    const lt = this.charGroup.visible ? attachLantern(this.charGroup) : this.charGroup.userData.lanternObj;
    const d = lampDef(p);
    // M6B-2: la antorcha y el cristal no gastan batería
    const on = !!p.lampOn && (p.battery > 0 || d.fuel !== 'battery') && !game.intro;
    this._lampK += ((on ? 1 : 0) - this._lampK) * Math.min(1, dt * 5);   // encendido y apagado suaves
    const low = d.fuel === 'battery' && p.battery < 12 ? 0.6 + 0.4 * Math.abs(Math.sin(now * 13)) : 1;
    const fF = this.flashFill, k = this._lampK;
    if (lt) {
      lt.visible = !game.intro;
      setLanternGlow(lt, on, flick(d, 0.7));
      // balanceo: acelera, frena o gira → el farol oscila un poco
      const sp = p.speedNow || 0, ds = sp - (this._lampSp ?? sp);
      this._lampSp = sp;
      swingLantern(lt, dt > 0 ? ds / dt : 0, dt);
    }
    if (k > 0.01) {
      // posición: el farol (o la cadera si aún no está montado), un poco por
      // encima para alumbrar suelo y muros por igual
      if (lt) { lt.updateWorldMatrix(true, false); fF.position.setFromMatrixPosition(lt.matrixWorld); fF.position.y += 0.12; }
      else fF.position.set(p.x, 1.0 + (p.z || 0), p.y);
      const rng = d.range * lampRangeMul(game);
      fF.color.setHex(d.color);
      fF.distance = rng * (0.6 + 0.4 * k);
      fF.decay = d.decay;
      fF.intensity = Math.max(d.intensity * k * low * flick(d, 0.7), this._flashFillI || 0);
    } else {
      fF.color.setHex(0xffe8c4); fF.distance = 7; fF.decay = 1.6;
      fF.intensity = this._flashFillI || 0;
    }
    // --- compañeros (expedición asistida y cooperativo)
    const src = this._lightSrc || (this._lightSrc = []);
    src.length = 0;
    if (this.mateModels && !game.intro) {
      const fd = LIGHT_DEFS.farol;
      const mates = game.coop?.active ? game.coop.mates() : (game.squad?.mates() || []);
      for (const r of mates) {
        const m = this.mateModels.get(r.id), B = r.body;
        if (!m || !B || !(B.health > 0)) continue;
        const mlt = attachLantern(m.g);
        const mOn = B.floor === p.floor && isDark(game, B.floor);
        if (mlt) setLanternGlow(mlt, mOn, flick(fd, String(r.id).length));
        if (!mOn) continue;
        let x = B.x, y = 1.0, z = B.y;
        if (mlt && m.g.visible) { mlt.updateWorldMatrix(true, false); x = mlt.matrixWorld.elements[12]; y = mlt.matrixWorld.elements[13] + 0.12; z = mlt.matrixWorld.elements[14]; }
        src.push({ key: 'mate:' + r.id, x, y, z, ground: 0, floor: B.floor, color: fd.color, intensity: fd.intensity * 0.8, range: fd.range * 0.85, decay: fd.decay, prio: LIGHT_PRIORITY.mate });
      }
    }
    this.lightRig.update(src, this.camera.position, p.floor, dt);
  }

  _updateRain(game) {
    const surf = game.player?.floor === FL.SURFACE;
    const amt = surf ? (game.rain || 0) : 0;
    // EXP-01C §12: el suelo y los muros se mojan con la lluvia (unos 20 s) y se secan despacio (unos 2 min)
    const dt = this._dt ?? 0.016, wt = Math.min(1, (game.rain || 0) * 1.4);
    this._wet = (this._wet || 0) + (wt - (this._wet || 0)) * Math.min(1, dt / (wt > (this._wet || 0) ? 20 : 120));
    if (this._wet < 0.003) this._wet = 0;
    WET.uWet.value = surf && this.profile?.wet !== false ? this._wet : 0;
    const u = this.rain.material.uniforms;
    this.rain.visible = amt > 0.01;
    if (!this.rain.visible) {
      if (WET.uWet.value > 0.01) this._rainCover(u);
      return;
    }
    u.time.value = performance.now() * 0.001;
    u.cam.value.copy(this.camera.position);
    u.amt.value = amt * this.profile.rain * (0.35 + 0.65 * this.fxAmb);
    const d = game.dayFactor ?? 1;
    u.col.value.setRGB(0.45 + 0.35 * d, 0.5 + 0.35 * d, 0.58 + 0.32 * d);
    this._rainCover(u);
  }

  /** EXP-01C §12 · la lluvia no atraviesa los techos. Pinta desde arriba, con
      una cámara ortográfica de 64 u centrada en la cámara del juego, la altura
      de lo más alto que hay en cada punto: sólo la geometría fija del piso
      (nivel, sectores cargados, parkour, refugios…), sin transparentes,
      partículas, personajes ni colisionadores invisibles. El sombreador de la lluvia apaga cada gota que
      está por debajo. Se rehace cada 0,5 s o al moverse 3 u: el mapa abarca
      la caja de la lluvia (±26 u) con margen. Coste: una pasada de sólo
      profundidad de 128² (256² en Alto/Ultra) cada medio segundo mientras
      llueve en la superficie. */
  _rainCover(u) {
    const cam = this.camera.position, now = performance.now();
    let rc = this._rc;
    const N = this.quality >= 0.8 ? 256 : 128;
    if (!rc || rc.n !== N) {
      rc?.rt.dispose();
      const S = 64;
      rc = this._rc = rc || {
        cam: new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, 240),
        scene: new THREE.Scene(),
        mat: new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          vertexShader: `varying float vY; void main(){ vec4 p = vec4(position, 1.0);
            #ifdef USE_INSTANCING
              p = instanceMatrix * p;
            #endif
            vec4 w = modelMatrix * p; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: `varying float vY; void main(){ float v = floor(clamp((vY + 16.0) / 112.0, 0.0, 1.0) * 65535.0 + 0.5);
            gl_FragColor = vec4(floor(v / 256.0) / 255.0, mod(v, 256.0) / 255.0, 0.0, 1.0); }`,
        }),
        t: -1e9, x: 1e9, z: 1e9, hide: [],
      };
      rc.n = N;
      rc.rt = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
      rc.scene.overrideMaterial = rc.mat;
      rc.t = -1e9;
    }
    // toda la escena visible menos el cielo, la lluvia y los personajes: así
    // entran el nivel, los sectores cargados, la capa de parkour (plantas
    // altas, balcones, cobertizos), refugios, hitos y vestido
    const groups = this.scene.children.filter((c) => c.visible && c !== this.sky && c !== this.rain && c !== this.charGroup && !c.isLight && !c.isCamera);
    if (this.profile?.rainCover === false || !groups.length) { u.occOn.value = 0; WET.uOccOn.value = 0; return; }
    const moved = Math.hypot(cam.x - rc.x, cam.z - rc.z) > 3;
    if (moved || now - rc.t > 500) {
      rc.t = now; rc.x = cam.x; rc.z = cam.z;
      rc.cam.position.set(cam.x, 200, cam.z); rc.cam.up.set(0, 0, -1); rc.cam.lookAt(cam.x, 0, cam.z);
      rc.cam.updateMatrixWorld(); rc.cam.updateProjectionMatrix();
      const hide = rc.hide; hide.length = 0;
      const see = (m) => m && m.visible !== false && m.colorWrite !== false && !m.transparent && !(m.opacity < 0.5);
      for (const g of groups) g.traverseVisible((o) => {
        if (o.isPoints || o.isLine || o.isSprite || o.isSkinnedMesh || o.userData.noRainCover) { hide.push(o); return; }
        if (o.isMesh && !(Array.isArray(o.material) ? o.material.some(see) : see(o.material))) hide.push(o);
      });
      for (const o of hide) o.visible = false;
      rc.scene.children = groups;
      const r = this.renderer, prevRT = r.getRenderTarget(), prevA = r.getClearAlpha(), prevAuto = r.autoClear;
      r.getClearColor(this._tmpCol ||= new THREE.Color());
      r.setRenderTarget(rc.rt); r.setClearColor(0x000000, 0); r.autoClear = true;
      try { r.render(rc.scene, rc.cam); } finally {
        rc.scene.children = [];
        for (const o of hide) o.visible = true;
        r.setRenderTarget(prevRT); r.setClearColor(this._tmpCol, prevA); r.autoClear = prevAuto;
      }
      u.occVP.value.multiplyMatrices(rc.cam.projectionMatrix, rc.cam.matrixWorldInverse);
      u.occ.value = rc.rt.texture;
      WET.uOccVP.value.copy(u.occVP.value); WET.uOcc.value = rc.rt.texture;
      this.rainCoverPasses = (this.rainCoverPasses || 0) + 1;
    }
    u.occOn.value = 1; WET.uOccOn.value = 1;
  }

  /* ---------------------------------------------------------- v15: subsuelo */

  /** Lámparas rojas de emergencia de CRUEL en los muros de los túneles (una
      por zona de 12 u) y la sala segura junto a cada escotilla, con luz verde. */
  _buildUnderLamps(world, grp) {
    const f = FL.UNDER, W = world.W, H = world.H;
    const blocked = (x, y) => world.isBlocked(f, x, y);
    const lamps = [];
    const buckets = new Set();
    const B = 12;
    const hash = (x, y) => { let h = (x * 73856093) ^ (y * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return ((h >>> 0) % 1000) / 1000; };
    // EXP-01B: en el Bosque Hundido (piso 2) no hay lámparas de CRUEL sino
    // hongos luminosos, más juntos y a ras de suelo
    const forestN = new Set((world.sectors || []).filter((s) => s.floor === f && s.arch === 'bosquehundido').map((s) => s.n));
    const inForest = (x, y) => forestN.size > 0 && forestN.has(world.region[f][y * W + x]);
    for (let y = 2; y < H - 2; y += 2) {
      for (let x = 2; x < W - 2; x += 2) {
        if (blocked(x, y)) continue;
        const fo = inForest(x, y);
        const key = fo ? `f${Math.floor(x / 7)},${Math.floor(y / 7)}` : `${Math.floor(x / B)},${Math.floor(y / B)}`;
        if (buckets.has(key) || hash(x, y) > (fo ? 0.6 : 0.35)) continue;
        if (fo) {
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (const [dx, dy] of dirs) {
            if (!blocked(x + dx, y + dy)) continue;
            buckets.add(key);
            const tone = hash(y + 3, x) < 0.3 ? 0x9fe86a : 0x4fe8c8;
            lamps.push({ x: x + 0.5 + dx * 0.4, y: y + 0.5 + dy * 0.4, nx: -dx, ny: -dy, broken: false, ph: hash(x + 7, y) * 6.28, fungus: true, z: 0.35 + hash(x, y + 5) * 0.8, color: tone });
            break;
          }
          continue;
        }
        // pegada al primer muro vecino
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of dirs) {
          if (!blocked(x + dx, y + dy)) continue;
          buckets.add(key);
          lamps.push({ x: x + 0.5 + dx * 0.47, y: y + 0.5 + dy * 0.47, nx: -dx, ny: -dy, broken: hash(y, x) < 0.18, ph: hash(x + 7, y) * 6.28 });
          break;
        }
      }
    }
    const safe = (world.hatches || []).map((h) => ({ x: h.x + DIL / 2, y: h.y + DIL / 2 }));
    // carcasas metálicas con rejilla + bombilla emisiva.
    // v20: una pareja de InstancedMesh por bloque (antes, una para todo el
    // subsuelo: ~130 000 triángulos de bombillas en cada fotograma); así el
    // frustum y la oclusión descartan las lámparas de los túneles que no se ven
    const housingGeo = new THREE.BoxGeometry(0.3, 0.22, 0.14), bulbGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.7, roughness: 0.5 }), bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), col = new THREE.Color();
    const glowPos = [];
    const glowCol = [];
    const all = [];
    const entries = [];
    const put = (L, color) => {
      entries.push({ L, color });
      col.setHex(color);
      glowPos.push(L.x + L.nx * 0.12, L.fungus ? L.z : 2.5, L.y + L.ny * 0.12);
      glowCol.push(col.r, col.g, col.b);
      all.push(L);
    };
    lamps.forEach((L) => { if (L.fungus) { put(L, L.color); return; } L.color = 0xff2a14; put(L, L.broken ? 0x661008 : 0xff2a14); });
    for (const s of safe) {
      // sala segura: 4 lámparas verdes alrededor de la escotilla
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let x = s.x, y = s.y;
        for (let r = 0; r < 9 && !blocked(Math.floor(x + dx), Math.floor(y + dy)); r++) { x += dx; y += dy; }
        const L = { x: x + dx * 0.45, y: y + dy * 0.45, nx: -dx, ny: -dy, broken: false, ph: 0, safe: true, color: 0x46ff8a };
        put(L, L.color);
      }
    }
    const byChunk = new Map();
    for (const e of entries) {
      const cx = (e.L.x / CHUNK) | 0, cy = (e.L.y / CHUNK) | 0, ck = cx + ':' + cy;
      let b = byChunk.get(ck); if (!b) { b = { cx, cy, list: [] }; byChunk.set(ck, b); }
      b.list.push(e);
    }
    for (const b of byChunk.values()) {
      const housing = new THREE.InstancedMesh(housingGeo, housingMat, b.list.length);
      const bulb = new THREE.InstancedMesh(bulbGeo, bulbMat, b.list.length);
      b.list.forEach(({ L, color }, i) => {
        q.setFromAxisAngle(_UP, Math.atan2(L.nx, L.ny));
        if (L.fungus) {
          // hongo: sin carcasa (escala 0); el sombrerete luminoso es la «bombilla», más grande y aplastada
          m4.makeScale(0, 0, 0); housing.setMatrixAt(i, m4);
          v.set(L.x, L.z, L.y); m4.compose(v, q, _FUNGUS); bulb.setMatrixAt(i, m4);
          col.setHex(color); bulb.setColorAt(i, col);
          return;
        }
        v.set(L.x, 2.5, L.y); m4.compose(v, q, sc); housing.setMatrixAt(i, m4);
        v.set(L.x + L.nx * 0.09, 2.5, L.y + L.ny * 0.09); m4.compose(v, q, sc); bulb.setMatrixAt(i, m4);
        col.setHex(color); bulb.setColorAt(i, col);
      });
      if (bulb.instanceColor) bulb.instanceColor.needsUpdate = true;
      housing.computeBoundingSphere(); bulb.computeBoundingSphere();
      housing.userData.cx = bulb.userData.cx = b.cx; housing.userData.cy = bulb.userData.cy = b.cy;
      grp.add(housing, bulb);
    }
    // halos (un único Points aditivo)
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
    pg.setAttribute('color', new THREE.Float32BufferAttribute(glowCol, 3));
    if (!this._glowTex) this._initBowFx();
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 1.6, map: this._glowTex, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    grp.add(pts);
    // marca en el suelo de cada sala segura: círculo verde pintado
    for (const s of safe) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(SAFE_R - 0.35, SAFE_R, 48),
        new THREE.MeshBasicMaterial({ color: 0x2fae5a, transparent: true, opacity: 0.35, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, 0.03, s.y);
      grp.add(ring);
    }
    this.underLamps = all;
    if (!this.lampLights) {
      this.lampLights = [];
      for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xff2a14, 0, 15, 1.5); this.lampLights.push(l); }   // f7c4: lógicas (ver _allocLights)
    }
    this._lampT = 0;
  }

  /** M6B-2: decorado de la cámara, el Custodio y sus avisos; los braseros usan las luces del subsuelo. */
  _syncChamber(game, now) {
    const w = game.world, ch = w?.chamber, p = game.player;
    if (this._chView && this._chView.ch !== ch) { this._chView.dispose(); this._chView = null; }
    if (!ch || !game.legacy) return;
    const near = p.floor === ch.floor && p.x > ch.x0 - 60 && p.x < ch.x1 + 60 && p.y > ch.y0 - 60 && p.y < ch.y1 + 60;
    if (!near) { this._chView?.hide(); return; }
    if (!this._chView) this._chView = new ChamberView(this.scene, ch);
    this._chView.show();
    if (this.underLamps && !this.underLamps._ch) { this.underLamps.push(...chamberLamps(ch)); this.underLamps._ch = true; this._lampT = 0; }
    this._chView.update(game, game.legacy, now * 1000, this._dt ?? 0.016);
  }

  _updateUnderLamps(game) {
    if (!this.lampLights) return;
    const p = game.player, under = p.floor === FL.UNDER && !game.intro;
    const now = performance.now() / 1000;
    if (!under) { for (const l of this.lampLights) l.intensity = 0; return; }
    // reasignar luces reales a las lámparas más cercanas cada ~0.3 s
    if (now - (this._lampT || 0) > 0.3) {
      this._lampT = now;
      const near = this.underLamps
        .map((L) => ({ L, d: (L.x - p.x) ** 2 + (L.y - p.y) ** 2 }))
        .filter((o) => o.d < 32 * 32)
        .sort((a, b) => a.d - b.d).slice(0, this.lampLights.length);
      this._lampNear = near.map((o) => o.L);
    }
    const near = this._lampNear || [];
    this.lampLights.forEach((l, i) => {
      const L = near[i];
      if (!L) { l.intensity = 0; return; }
      l.position.set(L.x + L.nx * 0.4, L.z ?? 2.35, L.y + L.ny * 0.4);
      l.color.setHex(L.color);
      // parpadeo: las rotas fallan a ratos; las buenas laten despacio
      let k = L.safe ? 1 : 0.8 + 0.2 * Math.sin(now * 2.2 + L.ph);
      if (L.broken) k = (Math.sin(now * 23 + L.ph) > 0.3 && Math.sin(now * 1.7 + L.ph) > -0.2) ? 0.6 : 0.04;
      l.intensity = (L.safe ? 9 : L.fungus ? 6 : 11) * k;
    });
  }

  /* ---------------------------------------------------------- v15: arco */

  _initBowFx() {
    const add = (o) => { o.frustumCulled = false; this.scene.add(o); return o; };
    // chispas de impacto
    this.sparkMesh = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 120));
    this.sparkMesh.count = 0;
    this.sparkMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120 * 3), 3);
    // astillas de flechas rotas
    this.splinterMesh = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 1),
      new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.85 }), 160));
    this.splinterMesh.count = 0;
    // estela de las flechas en vuelo: cinta de triángulos con color que se apaga
    const MAXV = 40 * 14 * 6;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3).setUsage(THREE.DynamicDrawUsage));
    tg.setDrawRange(0, 0);
    this.trailMesh = add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    // trayectoria prevista: puntos + marca de impacto
    this.trajMesh = add(new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 48));
    this.trajMesh.count = 0;
    this.trajHit = add(new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 24),
      new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    this.trajHit.visible = false;
    this.aimRing = add(new THREE.Mesh(new THREE.RingGeometry(0.55, 0.66, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    this.aimRing.visible = false;
    // brillo de las flechas clavadas (para encontrarlas y recogerlas)
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.35, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this._glowTex = new THREE.CanvasTexture(c);
    this.arrowGlow = [];
    this._trajPts = [];
    this._v1 = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3();
  }

  _renderBowFx(game, f) {
    const cb = game.combat; if (!cb) return;
    const cam = this.camera.position, now = performance.now() / 1000;
    // chispas
    let n = 0;
    const col = this._col || (this._col = new THREE.Color());
    for (const s of cb.sparks) {
      if (s.floor !== f || n >= 120) continue;
      const k = 1 - s.t / s.life;
      this._bp.set(s.x, s.h, s.y); this._bq.identity(); this._bs.setScalar(0.4 + k);
      this._bm.compose(this._bp, this._bq, this._bs);
      this.sparkMesh.setMatrixAt(n, this._bm);
      col.setHex(s.color).multiplyScalar(0.6 + 1.4 * k);
      this.sparkMesh.setColorAt(n++, col);
    }
    this.sparkMesh.count = n; this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    // astillas
    n = 0;
    for (const s of cb.splinters) {
      if (s.floor !== f || n >= 160) continue;
      const fade = Math.min(1, (s.life - s.t) / 3);
      this._bp.set(s.x, s.h, s.y);
      (this._eul || (this._eul = new THREE.Euler())).set(s.ground ? Math.PI / 2 - 0.05 : s.rot, s.rot * 0.7, s.ground ? 0 : s.rot * 0.3);
      this._bq.setFromEuler(this._eul);
      this._bs.set(fade, fade, s.len * fade);
      this._bm.compose(this._bp, this._bq, this._bs);
      this.splinterMesh.setMatrixAt(n++, this._bm);
    }
    this.splinterMesh.count = n; this.splinterMesh.instanceMatrix.needsUpdate = true;

    // estelas
    const pos = this.trailMesh.geometry.attributes.position.array;
    const cols = this.trailMesh.geometry.attributes.color.array;
    let v = 0;
    const MAXV = pos.length / 3;
    const A = this._v1, B = this._v2, side = this._v3;
    for (const a of cb.arrows) {
      if (a.floor !== f || a.stuck || a.stuckTo || a.trail.length < 6) continue;
      const tr = a.trail, np = tr.length / 3;
      for (let i = 0; i < np - 1 && v + 6 <= MAXV; i++) {
        A.set(tr[i * 3], tr[i * 3 + 1], tr[i * 3 + 2]);
        B.set(tr[i * 3 + 3], tr[i * 3 + 4], tr[i * 3 + 5]);
        side.subVectors(B, A).cross((this._v4 || (this._v4 = new THREE.Vector3())).subVectors(A, cam)).normalize();
        const t0 = i / (np - 1), t1 = (i + 1) / (np - 1);
        const w0 = 0.004 + 0.028 * t0, w1 = 0.004 + 0.028 * t1;
        const quad = [
          [A, side, w0, t0], [B, side, w1, t1], [A, side, -w0, t0],
          [A, side, -w0, t0], [B, side, w1, t1], [B, side, -w1, t1],
        ];
        for (const [P, S, wv, tt] of quad) {
          pos[v * 3] = P.x + S.x * wv; pos[v * 3 + 1] = P.y + S.y * wv; pos[v * 3 + 2] = P.z + S.z * wv;
          const b = tt * tt * (0.4 + 0.6 * a.power);
          const tc = a.trailCol;   // M7B: las flechas de habilidad dejan su color
          if (tc) { cols[v * 3] = tc[0] * b; cols[v * 3 + 1] = tc[1] * b; cols[v * 3 + 2] = tc[2] * b; }
          else { cols[v * 3] = 1.0 * b; cols[v * 3 + 1] = 0.82 * b; cols[v * 3 + 2] = 0.55 * b; }
          v++;
        }
      }
    }
    this.trailMesh.geometry.setDrawRange(0, v);
    this.trailMesh.geometry.attributes.position.needsUpdate = true;
    this.trailMesh.geometry.attributes.color.needsUpdate = true;

    // brillo de flechas clavadas: late suave para encontrarlas de noche
    let gi = 0;
    for (const a of cb.arrows) {
      if (a.floor !== f || !(a.stuck) || gi >= 30) continue;
      let sp = this.arrowGlow[gi];
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTex, color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.scene.add(sp); this.arrowGlow[gi] = sp;
      }
      gi++;
      const cp = Math.cos(a.pitch);
      sp.position.set(a.x - cp * Math.cos(a.yaw) * 0.55, a.h - Math.sin(a.pitch) * 0.55 + 0.04, a.y - cp * Math.sin(a.yaw) * 0.55);
      const pulse = 0.55 + 0.45 * Math.sin(now * 3 + a.x);
      sp.scale.setScalar(0.45 + 0.2 * pulse);
      sp.material.opacity = 0.35 + 0.4 * pulse;
      sp.visible = true;
    }
    for (; gi < this.arrowGlow.length; gi++) this.arrowGlow[gi].visible = false;

    // trayectoria prevista mientras tensas
    const p = game.player;
    const drawing = p && p.weapon === 'bow' && p.draw > 0 && p.floor === f;
    n = 0;
    this.trajHit.visible = false;
    if (drawing) {
      const { pts, hit } = cb.trajectory(p.draw, this._trajPts);
      const show = Math.min(1, p.draw / 0.35);
      for (let i = 0; i < pts.length && n < 48; i++) {
        const q = pts[i];
        this._bp.set(q.x, q.h, q.y); this._bq.identity();
        // los puntos cercanos más pequeños (no tapan la mira)
        this._bs.setScalar((0.5 + Math.min(1, i / 6) * 0.7) * show);
        this._bm.compose(this._bp, this._bq, this._bs);
        this.trajMesh.setMatrixAt(n++, this._bm);
      }
      if (hit) {
        this.trajHit.visible = true;
        this.trajHit.position.set(hit.x, hit.h + (hit.kind === 'ground' ? 0.02 : 0), hit.y);
        if (hit.kind === 'ground') this.trajHit.rotation.set(-Math.PI / 2, 0, 0);
        else this.trajHit.lookAt(cam);
        this.trajHit.material.color.setHex(hit.kind === 'griever' ? 0xff5a40 : 0xffc070);
        this.trajHit.scale.setScalar(0.8 + 0.4 * Math.sin(now * 8) * 0.25);
      }
    }
    this.trajMesh.count = n; this.trajMesh.instanceMatrix.needsUpdate = true;
    // aro rojo sobre el Griever al que atrae la ayuda al apuntar
    const tg = drawing ? cb.aimTarget : null;
    this.aimRing.visible = !!tg;
    if (tg) {
      this.aimRing.position.set(tg.x, 1.3, tg.y);
      this.aimRing.lookAt(cam);
      this.aimRing.scale.setScalar(1 + 0.08 * Math.sin(now * 10));
    }
  }

  /** M6A (complemento): solo existe la tercera persona. Se conserva la
      función para quien la llame con el modo antiguo ('arms'): siempre deja
      la tercera persona y reinicia la cámara detrás del corredor. */
  setCameraMode() {
    this.mode = 'third';
    this._camPos = null;
    this._camD = undefined;
    this.charGroup.visible = !(this._esperaActor && !this.charGroup.userData.actor);   // M14 §8
  }

  /** Vista alrededor del personaje: detrás → lado → frente → otro lado. */
  cycleOrbit() {
    this.orbit = ((this.orbit || 0) + 1) % 4;
    return ['🎥 Vista: detrás', '🎥 Vista: de lado', '🎥 Vista: de frente', '🎥 Vista: otro lado'][this.orbit];
  }

  /* ---------------------------------------------------------- nivel */

  _disposeGroup(grp) {
    if (!grp) return;
    // v20: además de las geometrías, libera materiales y texturas propios del
    // nivel (puestos, accesorios del Área, lámparas…): antes cada partida nueva
    // dejaba ~20 texturas de lienzo en la GPU. Los materiales del renderer
    // (suelos, muros, techos, calcomanías) y lo compartido entre partidas
    // (vegetación, ganado, modelos cargados) se conservan.
    const keepM = new Set([...Object.values(this.floorMat || {}), ...Object.values(this.wallMat || {}), ...Object.values(this.ceilMat || {}), ...Object.values(wallDecorMaterials())]);
    const keepT = new Set();
    for (const m of keepM) for (const k in m) if (m[k]?.isTexture) keepT.add(m[k]);
    const mats = new Set();
    const walk = (o) => {
      if (o.userData.shared || o.name === 'wallFlora' || o.name === 'herd') return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of [].concat(o.material)) if (m && !keepM.has(m)) mats.add(m);
      for (const c of o.children) walk(c);
    };
    walk(grp);
    for (const m of mats) {
      for (const k in m) { const v = m[k]; if (v?.isTexture && !keepT.has(v)) v.dispose(); }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && !keepT.has(u.value)) u.value.dispose();
      m.dispose();
    }
    this.scene.remove(grp);
  }

  /** Reconstruye sólo la superficie (cuando un sector se mueve de noche). */
  rebuildSurface(world) {
    if (this._builtWorld !== world) return;
    this._buildLevel(world, FL.SURFACE);
  }

  _buildLevel(world, only = null) {
    if (only === null) this._resetOcclusion();
    // EXP-01C: superficie de dibujo por casilla (se rehace: de noche la R1 puede cambiar)
    world._surf = [surfaceGrid(world, 0), world.biome[1] ? surfaceGrid(world, 1) : null];
    const floors = only === null ? [0, 1] : [only];
    if (floors.includes(FL.SURFACE)) { this.props?.oficios?.dispose(); this.props?.box?.hoist?.dispose(); }
    for (const f of floors) { this._disposeGroup(this.floorGroups[f]); this.floorGroups[f] = null; this.camColliders[f] = []; }
    if (only === null || only === FL.SURFACE) { this.doorAnims = []; this.props = null; }
    if (only === null) {
      for (const [, s] of this.entitySprites) { this.scene.remove(s); s.material.dispose(); }
      this.entitySprites.clear();
    }

    for (const f of floors) {
      const grp = new THREE.Group();
      grp.visible = false;

      const r1 = world.r1 && (world.r1.x1 < world.W || world.r1.y1 < world.H) ? world.r1 : null;
      for (const [, qb] of buildFloorGeoms(world, f, false, r1)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, this.floorMat[qb.bio]);
        m.receiveShadow = true;
        m.userData.cx = qb.cx; m.userData.cy = qb.cy;
        grp.add(m);
      }
      if (f === FL.UNDER) {
        for (const [, qb] of buildFloorGeoms(world, f, true, r1)) {
          const geo = qb.toGeometry(); if (!geo) continue;
          const m = new THREE.Mesh(geo, this.ceilMat[qb.bio]);
          m.userData.cx = qb.cx; m.userData.cy = qb.cy;
          grp.add(m);
        }
      }
      for (const [, qb] of buildWallGeoms(world, f, r1, !!this._capsWanted && f === FL.SURFACE)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        const m = new THREE.Mesh(geo, this.wallMat[qb.bio]);
        m.castShadow = true; m.receiveShadow = true;
        m.userData.cx = qb.cx; m.userData.cy = qb.cy; m.userData.gridWall = true;
        grp.add(m);
        this.camColliders[f].push(m);
      }
      // humedad, musgo y lianas pegados a los muros
      for (const m of buildWallDecor(world, f, r1 ? { rect: r1, clip: true } : undefined)) grp.add(m);
      // v18: mapa de muros (oclusión del suelo) y vegetación al pie de los muros
      this.wallMasks = this.wallMasks || [];
      this.wallMasks[f]?.dispose();
      this.wallMasks[f] = buildWallMask(world, f);
      if (f === FL.SURFACE) {
        this.wallFlora?.dispose();
        this.wallFlora = new WallFlora(world, f, grp, this.profile.flora, this.profile.floraRange, this.profile.floraNear, this.profile.floraLite);
        this.herd?.dispose();
        this.herd = new Herd(world, grp);
      }

      if (f === FL.SURFACE) {
        // puertas de piedra: dos hojas que se deslizan desde los muros
        for (const d of world.doors) {
          const i = world.idx(d.x, d.y);
          const h = (world.wallH[f][i] || 54) / 16;
          const holder = new THREE.Group();
          holder.position.set(d.x + DIL / 2, 0, d.y + DIL / 2);
          if (d.axis !== 'v') holder.rotation.y = -Math.PI / 2;
          for (const side of [-1, 1]) {
            const m = new THREE.Mesh(buildDoorHalf(side, h), this.wallMat[world.biome[f][i]]);
            m.castShadow = true; m.receiveShadow = true;
            m.userData = { door: d, side };
            holder.add(m);
            this.doorAnims.push(m);
            this.camColliders[f].push(m);
          }
          grp.add(holder);
        }
        // M3: portones de las Ruinas Exteriores abiertos en el muro de la Región 1
        for (const g of world.gates || []) {
          if (!r1 || g.x >= r1.x1 || g.y >= r1.y1) continue;
          const i = world.idx(g.x, g.y);
          const h = (world.wallH[f][i] || 160) / 16;
          const holder = new THREE.Group();
          holder.position.set(g.x + DIL / 2, 0, g.y + DIL / 2);
          if (g.axis !== 'v') holder.rotation.y = -Math.PI / 2;
          for (const side of [-1, 1]) {
            const m = new THREE.Mesh(buildDoorHalf(side, h), this.wallMat[world.biome[f][i]] || this.wallMat[3]);
            m.castShadow = true; m.receiveShadow = true;
            m.userData = { door: g, side };
            holder.add(m);
            this.doorAnims.push(m);
            this.camColliders[f].push(m);
          }
          grp.add(holder);
        }
        // V19: El Acantilado (abismo, boca del Agujero y panel de la secuencia)
        const cl = buildCliff(world, this.wallMat);
        if (cl) { grp.add(cl.root); this.camColliders[f].push(...cl.colliders); }
        // EXP-01B: el fondo de los abismos de la Región 3 (plano oscuro, como el del Acantilado)
        if (f === FL.SURFACE) for (const v of world.voids || []) {
          const ab = new THREE.Mesh(new THREE.PlaneGeometry(v.x1 - v.x0 + 40, v.y1 - v.y0 + 40), new THREE.MeshBasicMaterial({ color: 0x0a0d12 }));
          ab.rotation.x = -Math.PI / 2; ab.position.set((v.x0 + v.x1) / 2, -CLIFF_DEPTH, (v.y0 + v.y1) / 2);
          ab.name = 'abismo-r3';
          grp.add(ab);
        }
        // EXP-01B: hitos monumentales de la Región 3 (colosos, arcos, torres, raíces, el gran árbol)
        if (world.landmarks?.length) {
          this.lmMats = this.lmMats || {
            stone: this._landmarkStone(),
            wood: new THREE.MeshLambertMaterial({ color: 0x8a6a4e, vertexColors: true }),
          };
          const lmk = buildLandmarks(world, f, this.lmMats);
          if (lmk.root.children.length) { grp.add(lmk.root); this.camColliders[f].push(...lmk.colliders); }
        }
        if (world.decor?.campfire && this.trailWorld !== world) {
          this.trailWorld=world;
          const {x0,y0,w,h}=world.blocks[4];
          floorUniforms.uBounds.value.set(x0,y0,w,h);
          floorUniforms.uTrails.value?.dispose();
          floorUniforms.uTrails.value=footpaths(world);
        }
        this.arcade = new Arcade(world,grp,this.camColliders[f],this.wallMat);
        this.courts = world.courts?.length ? new Courts054(world,grp,this.camColliders[f],this.wallMat):null;
        this.props = buildGladeProps(world);
        grp.add(this.props.root);
        // v17.2: árboles, arbustos, flores y hierba de verdad (se cargan aparte)
        const props = this.props;
        loadNature(this.renderer).then((lib) => {
          if (this.props !== props) return; // el Área se reconstruyó mientras cargaba
          const nat = buildNature(lib, world, world.decor?.trees || [], { leafShadows: this.profile.leafShadows });
          nat.traverse((o) => { o.userData.shared = true; });
          props.exterior.add(nat);
          props.nature = nat;
          // mejora progresiva: se enseña sólo si el aparato va sobrado (ver _adaptResolution)
          if (this.profile.nature === true) this._natureOn = true;
          else if (this.profile.nature === false) this._natureOn = false;
          this._setNature(this._natureOn === true);
        }).catch((e) => console.warn('vegetación real no disponible:', e?.message || e));
        this.camColliders[f].push(...this.props.colliders);
        // v13: puestos de Los Primeros y troncos alrededor de la fogata
        const stalls = new THREE.Group();
        const colors = Object.fromEntries(VENDORS.map((v) => [v.id, v.color]));
        for (const st of world.decor?.stalls || []) {
          const sg = buildStall(st, colors[st.id] || '#a0522d');
          stalls.add(sg);
          onWeaponsLoaded(() => decorateStall(sg, st.id)); // v17.2: armero de Brann, lanza de Silas
          if (!st.mat) sg.traverse((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry') this.camColliders[f].push(o); });
        }
        const cf = world.decor?.campfire;
        if (cf) {
          const seats = [];
          for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; seats.push({ x: cf.x + Math.cos(a) * 2.35, y: cf.y + Math.sin(a) * 2.35 }); }
          stalls.add(buildSeats(seats, cf));
        }
        joinMarket(stalls);
        this.props.exterior.add(stalls);
      }

      this.scene.add(grp);
      if (f === FL.UNDER) this._buildUnderLamps(world, grp);
      this.floorGroups[f] = grp;
    }
  }

  /* ---------------------------------------------------------- entidades */

  _spriteFor(key, tex) {
    let s = this.entitySprites.get(key);
    if (!s) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 });
      s = new THREE.Sprite(mat);
      this.scene.add(s);
      this.entitySprites.set(key, s);
    }
    return s;
  }

  /** Los sprites no reciben luz: se les da un brillo acorde a la hora y a
      si la linterna los ilumina, para que de noche no "brillen solos". */
  _spriteLight(game, x, y) {
    const p = game.player;
    let L = p.floor === FL.UNDER ? 0.32 : 0.3 + 0.7 * (game.dayFactor ?? 1);
    if (p.flashOn && p.battery > 0) {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
      const dot = (dx * Math.cos(p.dir) + dy * Math.sin(p.dir)) / d;
      if (dot > 0.82 && d < 45) L += 0.75 * (1 - d / 45);
    }
    return Math.min(1, L + (game.darkAdapt || 0) * 0.2);
  }

  _syncEntities(game) {
    const f = game.player.floor;
    const seen = new Set();

    // Grievers: modelos 3D (carne + patas mecánicas + cola con aguijón)
    const p = game.player, now = performance.now() * 0.001;
    if (!this.gModels) this.gModels = new Map();
    const gSeen = new Set();
    // M6B-2: la Cámara del Custodio y el Custodio (src/boss3d.js), aparte de los Griever
    this._syncChamber(game, now);
    // EXP-01B §5C: el Verdugo del Paso (cuerpo provisional hasta el modelo de la M13-B)
    if (this._verdugo !== game.verdugo) { this._verdugo?.dispose(); this._verdugo = game.verdugo; }
    game.verdugo?.sync3d(this.scene);
    for (const gv of game.grievers || []) {
      if (gv.bossId || gv.verdugo) continue;
      const far = Math.hypot(gv.x - p.x, gv.y - p.y) > 95;
      // v20: tapada por los muros (celda no visible desde la cámara, con margen):
      // ni se dibuja ni se anima; al asomar se retoma. Con sombras activas, si
      // está dentro del alcance de la sombra del sol se sigue dibujando: su
      // sombra puede asomar por una esquina antes que ella (y es una pista).
      const occluded = this._visOn && f === this._visFloor && !this._vis.pointVisible(gv.x, gv.y) &&
        (!this.sun.castShadow || Math.hypot(gv.x - p.x, gv.y - p.y) > 80);
      if (occluded) this.occludedCreatures = (this.occludedCreatures || 0) + 1;
      const hidden = gv.floor !== f || gv.dormant || (gv.dead && gv.deadT > 2.4) || far || occluded;
      let m = this.gModels.get(gv);
      if (hidden && (far || gv.dormant || gv.dead || gv.floor !== f) && (m?.wild || m?.form)) { this.scene.remove(m.root); m.dispose(); this.gModels.delete(gv); continue; }
      if (hidden) { if (m) m.root.visible = false; if (m) gSeen.add(gv); continue; }
      if (m && (m.form !== gv.form || (gv.spec ? m.spec !== gv.spec : m.spec || m.variant !== (gv.variant || "comun")))) { this.scene.remove(m.root); m.dispose(); m = null; }
      if (!m) { m = gv.form ? new ExpeditionModel(gv,new GrieverModel(gv.variant)) : null; if (m && gv.g2boss) m.bodyFn = () => import('./g2/s03/view/guardian.js').then((q) => q.guardian());   // G2·S03: cuerpo original del Guardián (vista de Claude 2)
        if (!m) m = gv.form ? null : gv.spec ? new BeastModel(gv.spec, gv) : gv.variant === 'palido' ? new PalidoModel() : new GrieverModel(gv.variant || 'comun'); this.scene.add(m.root); this.gModels.set(gv, m); }
      gSeen.add(gv);
      m.root.visible = true;
      if (m.form) { m.update(gv, now, this._dt ?? .016, Math.hypot(gv.x-p.x,gv.y-p.y)); if (gv.mScale && m.body?.obj && m.body.obj.scale.x !== gv.mScale) m.body.obj.scale.setScalar(gv.mScale); continue; }   // G2·S03: el Guardián es más alto que su forma base
      if (gv.variant === 'palido') {
        // esquelético: fuera de cámara ni se anima ni se dibuja
        const cd = Math.hypot(gv.x - this.camera.position.x, gv.y - this.camera.position.z);
        m.update(gv, now, this._dt ?? 0.016, this._npcSeen(gv.x, gv.y), cd);
        this._sink(gv, m);
        continue;
      }
      if (gv.spec) {
        // M6B-1: especies con silueta propia (src/beast3d.js); la escala la pone el modelo
        this._beastCtx ||= { night:false, wallDir:(g)=>this._wallDir(g) };
        this._beastCtx.distance05 = Math.hypot(gv.x-p.x, gv.y-p.y);
        m.update(gv, now, this._dt ?? 0.016, this._beastCtx);
        this._beastCtx.night = !!game.isNight || gv.floor === FL.UNDER;
        this._sink(gv, m);
        continue;
      }
      m.update(gv, now, this._dt ?? 0.016);
      // el Acorazado (misión de Brann) es enorme; cada tipo tiene su tamaño
      m.root.scale.setScalar(gv.elite ? 1.4 : (gv.V?.scale || 1));
      this._sink(gv, m);
    }
    for (const [key, m] of this.gModels) {
      if (!gSeen.has(key) || !(game.grievers || []).includes(key)) { this.scene.remove(m.root); m.dispose(); this.gModels.delete(key); }
    }
    // M6B-2: bolsas de botín en 3D (src/lootdrop3d.js)
    (this.lootBags || (this.lootBags = new LootBags(this.scene))).update(game, f, performance.now());
    for (const it of game.items || []) {
      if (it.taken || it.type === 'lootbag') continue;
      const tex = this.spriteTex[it.type] || this.spriteTex[ITEM_DEFS[it.type]?.sprite];
      if (!tex) continue;
      const s = this._spriteFor(it, tex);
      seen.add(it);
      const def = ITEM_DEFS[it.type] || { h: 0.5, yBase: 0.1 };
      const bob = Math.sin(it.bob || 0) * 0.08;
      s.visible = it.floor === f;
      s.scale.set(def.h * tex.userData.ar, def.h, 1);
      s.position.set(it.x, def.yBase + bob + def.h / 2, it.y);
      const L = Math.min(1, this._spriteLight(game, it.x, it.y) + 0.15);
      s.material.color.setRGB(L, L, L);
    }
    for (const fl of game.flares || []) {
      const tex = this.spriteTex.flare;
      const s = this._spriteFor(fl, tex);
      seen.add(fl);
      s.visible = fl.floor === f && !fl.kind;   // M6B-2: la flecha luminosa y la antorcha tienen su propio dibujo
      s.scale.set(0.5 * tex.userData.ar, 0.5, 1);
      s.position.set(fl.x, 0.25, fl.y);
    }

    const w = game.world;
    if (w.exit) {
      if (!this.beaconSprite) {
        const mat = new THREE.SpriteMaterial({ map: this.spriteTex.beacon, transparent: true, fog: false });
        this.beaconSprite = new THREE.Sprite(mat);
        this.scene.add(this.beaconSprite);
      }
      const ar = this.spriteTex.beacon.userData.ar;
      this.beaconSprite.scale.set(6 * ar, 6, 1);
      this.beaconSprite.position.set(w.exit.x + DIL / 2, 3, w.exit.y + DIL / 2);
      this.beaconSprite.visible = f === FL.SURFACE;
      // v20: con el plano lejano dinámico, la baliza lejana se acerca a la cámara
      // conservando su tamaño aparente (sigue tapada por los muros que haya delante)
      const bp = this.beaconSprite.position, cp = this.camera.position;
      const bd = bp.distanceTo(cp), lim = this.camera.far * 0.9;
      if (bd > lim) { bp.sub(cp).multiplyScalar(lim / bd).add(cp); this.beaconSprite.scale.multiplyScalar(lim / bd); }
    }

    for (const [key, s] of this.entitySprites) {
      if (!seen.has(key)) { this.scene.remove(s); s.material.dispose(); this.entitySprites.delete(key); }
    }

    // flechas
    const arrows = game.combat?.arrows || [];
    let ai = 0;
    for (const a of arrows) {
      if (a.floor !== f) continue;
      if (ai >= 40) break;
      let m = this.arrowPool[ai];
      const type = a.type || 'flecha_comun';
      if (!m || m.userData.type !== type) {
        if (m) { this.scene.remove(m); }
        // v15: flechas diseñadas (o la de serie); más gruesas para verlas volar
        m = makeDesignArrow(type) || makeArrow(1);
        m.scale.set(2.2, 2.2, 1.35);
        m.userData.type = type;
        this.scene.add(m); this.arrowPool[ai] = m;
      }
      ai++;
      m.visible = true;
      const cp = Math.cos(a.pitch);
      this._bp.set(cp * Math.cos(a.yaw), Math.sin(a.pitch), cp * Math.sin(a.yaw)).normalize();
      m.quaternion.setFromUnitVectors(this._negZ || (this._negZ = new THREE.Vector3(0, 0, -1)), this._bp);
      if (a.wobble > 0) { // vibra al clavarse
        this._wq = this._wq || new THREE.Quaternion();
        this._wq.setFromAxisAngle(_UP, a.wobble * 0.14 * Math.sin(now * 46));
        m.quaternion.premultiply(this._wq);
      }
      const back = a.lying ? 0.5 : a.stuck || a.stuckTo ? 0.78 : 0.5; // clavada: la punta entra
      m.position.set(a.x, a.stuckTo ? a.oh : a.h, a.y).addScaledVector(this._bp, -back * 1.35 + (a.stuck && !a.lying || a.stuckTo ? 0.12 : 0));
    }
    for (; ai < this.arrowPool.length; ai++) this.arrowPool[ai].visible = false;
    this._renderBowFx(game, f);
    // sangre: gotas en el aire y manchas en el suelo
    const blood = game.combat?.blood || [];
    let bi = 0;
    for (const b of blood) {
      if (b.floor !== f || bi >= 260) continue;
      const fade = b.ground ? Math.min(1, (b.life - b.t) / 2) : 1;
      if (b.ground) this._bs.set(b.size * 2.2 * fade, 0.012, b.size * 1.8 * fade);
      else { const st = 1 + Math.min(2, Math.hypot(b.vx, b.vy, b.vh) * 0.12); this._bs.set(b.size * 0.6, b.size * 0.6 * st, b.size * 0.6); }
      this._bp.set(b.x, b.h, b.y);
      if (b.ground) this._bq.identity(); else this._bq.setFromUnitVectors(_UP, this._bs.clone().set(b.vx, b.vh, b.vy).normalize());
      this._bm.compose(this._bp, this._bq, this._bs);
      this.bloodMesh.setMatrixAt(bi++, this._bm);
    }
    this.bloodMesh.count = bi;
    this.bloodMesh.instanceMatrix.needsUpdate = true;

    let fi = 0;
    // M6B-2: las pocas luces van a las fuentes más cercanas (bengalas, antorchas, flechas luminosas)
    const fls = (game.flares || []).filter((x) => x.floor === f);
    if (fls.length > this.flarePool.length) { const px = game.player.x, py = game.player.y; fls.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py)); }
    for (const fl of fls) {
      if (fl.floor !== f || fi >= this.flarePool.length) continue;
      const pl = this.flarePool[fi++];
      if (this._acidLit && pl === this.flarePool[this.flarePool.length - 1]) { pl.color.setHex(0xffac55); this._acidLit = false; }
      pl.position.set(fl.x, 0.5, fl.y);
      // M6B-2: color, fuerza y alcance propios (flecha luminosa: verdosa y suave)
      if (pl.color.getHex() !== (fl.color ?? 0xffac55)) pl.color.setHex(fl.color ?? 0xffac55);
      pl.distance = fl.range ?? 14;
      pl.intensity = Math.max(0, fl.intensity || 0) * (fl.lightK ?? 14);
    }
    for (; fi < this.flarePool.length; fi++) this.flarePool[fi].intensity = 0;
    this._renderAcidFx(game, f, now);
    // v17: restos, trampas, escarabajos, tiza y el Muro de los Nombres
    if (game.explore) {
      if (!this.exploreView) this.exploreView = new ExploreView(this.scene);
      this.exploreView.update(game, now, this._dt ?? 0.016);
    } else this.exploreView?.hideAll();
    // M6B-2: cepos que pone el jugador
    const anv = game.world ? forgeAnvils(game) : null;
    if (anv?.length || game.snares?.list.length || this.snareView || (game.flares || []).some((x) => x.kind === 'antorcha')) {
      if (!this.snareView) this.snareView = new SnareView(THREE, this.scene);
      this.snareView.update(game, f, anv);
    }
  }

  /** v16: bolas de ácido del Escupidor (con estela), charcos que burbujean
      y el anillo de polvo del pisotón del Bruto. */
  _initAcidFx() {
    const ballMat = new THREE.MeshBasicMaterial({ color: 0x9dff4a, fog: false });
    const trailMat = new THREE.MeshBasicMaterial({ color: 0x6fd62a, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
    this.spitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), ballMat, 12);
    this.spitTrail = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), trailMat, 12 * 5);
    const poolTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
      gr.addColorStop(0, 'rgba(170,255,90,.95)'); gr.addColorStop(0.55, 'rgba(110,210,40,.75)'); gr.addColorStop(0.85, 'rgba(70,140,20,.35)'); gr.addColorStop(1, 'rgba(40,80,10,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 26; i++) { // burbujas
        const a = Math.random() * 6.28, r = Math.random() * 40, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
        g.strokeStyle = 'rgba(230,255,190,.7)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 1.5 + Math.random() * 4, 0, 7); g.stroke();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    this.poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2 });
    this.poolMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), this.poolMat, 16);
    this.shockMat = new THREE.MeshBasicMaterial({ color: 0xb8a68a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    this.shockMesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), this.shockMat, 6);
    // M6C (E2): hilos y telas de araña (blancos, sin luz verde)
    const webTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.strokeStyle = 'rgba(240,240,232,.85)'; g.lineWidth = 1.4;
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke(); }
      g.lineWidth = 1;
      for (let r = 8; r < 62; r += 7) { g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, rr = r + (i % 2) * 1.5; const x = 64 + Math.cos(a) * rr, y = 64 + Math.sin(a) * rr; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    this.webMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: webTex, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2 }), 16);
    this.webBall = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xf2f0e6, transparent: true, opacity: 0.85, depthWrite: false }), 12 * 4);
    for (const m of [this.spitMesh, this.spitTrail, this.poolMesh, this.shockMesh, this.webMesh, this.webBall]) { m.count = 0; m.frustumCulled = false; this.scene.add(m); }
  }

  _renderAcidFx(game, f, now) {
    const M = this._bm, P = this._bp, Q = this._bq.identity(), S = this._bs;
    let n = 0, tn = 0, lit = null, wn = 0;
    for (const s of game.spits || []) {
      if (s.web) {
        // M6C (E2): hilo de araña: una bola blanca con estela fina
        if (s.floor !== f || wn >= 44) continue;
        for (let k = 0; k < 4; k++) { const dt = k * 0.03, r = 0.09 * (1 - k / 5); M.compose(P.set(s.x - s.vx * dt, s.h - s.vh * dt, s.y - s.vy * dt), Q, S.set(r, r, r)); this.webBall.setMatrixAt(wn++, M); }
        continue;
      }
      if (s.floor !== f || n >= 12) continue;
      const wob = 1 + 0.15 * Math.sin(now * 40 + s.t * 30);
      M.compose(P.set(s.x, s.h, s.y), Q, S.set(0.17 * wob, 0.17 / wob, 0.17 * wob));
      this.spitMesh.setMatrixAt(n++, M);
      for (let k = 1; k <= 5; k++) {
        const dt = k * 0.025, r = 0.13 * (1 - k / 6.5);
        M.compose(P.set(s.x - s.vx * dt, s.h - (s.vh + 14 * dt * 0.5) * dt, s.y - s.vy * dt), Q, S.set(r, r, r));
        this.spitTrail.setMatrixAt(tn++, M);
      }
      lit = s;
    }
    this.spitMesh.count = n; this.spitTrail.count = tn;
    this.spitMesh.instanceMatrix.needsUpdate = true; this.spitTrail.instanceMatrix.needsUpdate = true;
    let pn = 0;
    for (const pl of game.acidPools || []) {
      if (pl.floor !== f || pn >= 16) continue;
      const grow = Math.min(1, pl.t / 0.25), fade = Math.min(1, (pl.life - pl.t) / 0.8);
      const r = pl.r * grow * (0.6 + 0.4 * fade) * (1 + 0.03 * Math.sin(now * 6 + pl.x));
      M.compose(P.set(pl.x, 0.03, pl.y), Q, S.set(r, 1, r));
      this.poolMesh.setMatrixAt(pn++, M);
      if (!lit) lit = { x: pl.x, h: 0.4, y: pl.y, pool: fade };
    }
    this.poolMesh.count = pn; this.poolMesh.instanceMatrix.needsUpdate = true;
    this.webBall.count = wn; this.webBall.instanceMatrix.needsUpdate = true;
    let ww = 0;
    for (const wb of game.webs || []) {
      if (wb.floor !== f || ww >= 16) continue;
      const grow = Math.min(1, wb.t / 0.2), fade = Math.min(1, (wb.life - wb.t) / 1.5), r = wb.r * grow * (0.7 + 0.3 * fade);
      M.compose(P.set(wb.x, 0.035, wb.y), Q, S.set(r, 1, r));
      this.webMesh.setMatrixAt(ww++, M);
    }
    this.webMesh.count = ww; this.webMesh.instanceMatrix.needsUpdate = true;
    // reutiliza una luz de bengala libre para el resplandor verde (sin sumar luces)
    const free = this.flarePool[this.flarePool.length - 1];
    if (lit && free.intensity === 0) { free.color.setHex(0x8cff40); free.distance = 14; free.position.set(lit.x, lit.h + 0.2, lit.y); free.intensity = 5 * (lit.pool ?? 1); this._acidLit = true; }
    else if (this._acidLit && !lit) { free.color.setHex(0xffac55); this._acidLit = false; }
    let sn = 0, op = 0;
    for (const sh of game.combat?.shocks || []) {
      if (sh.floor !== f || sn >= 6) continue;
      const k = sh.t / 0.6, r = sh.r * (0.3 + 1.1 * Math.sqrt(k));
      M.compose(P.set(sh.x, 0.06 + 0.15 * k, sh.y), Q, S.set(r, 1, r));
      this.shockMesh.setMatrixAt(sn++, M);
      op = Math.max(op, 0.65 * (1 - k));
    }
    this.shockMesh.count = sn; this.shockMat.opacity = op; this.shockMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------- cámara */

  _updateCamera(game) {
    this._frameNo = (this._frameNo || 0) + 1;
    const p = game.player, w = game.world;
    const dirX = Math.cos(p.dir), dirZ = Math.sin(p.dir);
    const bob = (p.bobOffset || 0) * 2.2;

    if (game.intro) {
      // subida en la Caja: siempre en primera persona, desde el fondo del pozo
      const k = game.intro.t / game.intro.dur;
      const box = this.props?.box;
      const cx = box ? box.center.x : p.x, cz = box ? box.center.z : p.y;
      // subida rapidísima por el pozo, frenazo seco bajo las compuertas,
      // se abren, y la jaula asoma despacio al Área (como en la película)
      const RISE_END = 0.68, TOP_Y = -2.6;
      const kk = Math.min(1, k / RISE_END);
      const D = SHAFT_DEPTH - 3;
      let y;
      if (k < RISE_END) y = -D + (TOP_Y + D) * (0.3 * kk + 0.7 * kk * kk * (3 - 2 * kk));
      else y = TOP_Y + (EYE_H - TOP_Y) * smooth(0.83, 0.97, k);
      // temblor de la jaula, y un golpe fuerte al frenar
      const t = game.intro.t;
      const jolt = k > RISE_END && k < RISE_END + 0.06 ? (1 - (k - RISE_END) / 0.06) * 0.14 : 0;
      const amp = (k < RISE_END ? 0.03 + 0.035 * Math.sin(kk * Math.PI) : 0) + jolt;
      const sx = Math.sin(t * 37.1) * amp, sy = Math.sin(t * 29.3 + 1) * amp, sz = Math.sin(t * 41.7 + 2) * amp;
      this.camera.position.set(cx + sx, y + sy, cz + sz);
      this.camera.rotation.y = -p.dir - Math.PI / 2;
      this.camera.rotation.x = p.pitch + sy * 0.15;
      this.camera.rotation.z = sx * 0.12;
      this.charGroup.visible = false;
      return;
    }
    this.camera.rotation.z = 0;

    // agacharse bajo techos bajos (subsuelo)
    const cx = Math.max(0, Math.min(w.W - 1, Math.floor(p.x))), cy = Math.max(0, Math.min(w.H - 1, Math.floor(p.y)));
    const localCeil = p.floor === FL.UNDER ? (w.ceilH[p.floor][cy * w.W + cx] || 54) / 16 : 999;
    const targetEye = Math.min(EYE_H, localCeil - 0.18);
    this._eyeY = this._eyeY == null ? targetEye : this._eyeY + (targetEye - this._eyeY) * 0.12;
    // M5B: altura sobre el suelo (saltos, plataformas, escalada). M14 §4: en una escalera el cuerpo sube por la
    // línea de los peldaños, sin saltos de contrahuella (los pies los pone pisarSuelo, actor3d.js)
    let pz = p.z || 0;
    {
      const rz = (!p.mv || p.mv.st === 'ground') && !p.dodge ? w.pk?.rampaAt?.(p.floor, p.x, p.y) : null;
      const obj = rz != null && Math.abs(rz - pz) < 0.5 ? rz : pz;
      const dtz = this._dt ?? 0.016;
      // en la escalera la rampa ya es continua (y llega a 0 y a la planta en sus extremos): se sigue tal cual;
      // el suavizado sólo cubre los cambios de fuente (subir a un saliente, aterrizar…)
      const enRampa = obj === rz;
      this._pzVis = this._pzVis == null || Math.abs(this._pzVis - obj) > 0.7 || p.mv?.act || p.mv?.landT > 0 || p.mv?.st === 'air' || (enRampa && this._enRampa) ? obj : this._pzVis + (obj - this._pzVis) * Math.min(1, dtz * 16);
      this._enRampa = enRampa;
      pz = this._pzVis;
    }
    // M14 §4: el suelo bajo cada pie (peldaño, plataforma o suelo) para apoyarlos
    if (!this.charGroup.userData.suelo) this.charGroup.userData.suelo = (x, y, z) => { const W = this._sueloW; return W?.pk ? W.pk.sueloAt(this._sueloF || 0, x, y, z) : 0; };
    this._sueloW = w; this._sueloF = p.floor;

    // fluidez: leve alabeo al girar (doblar esquinas), FOV que se abre al
    // correr, retroceso al golpear/recibir y sacudida al esquivar
    const dt = this._dt ?? 0.016;
    const turn = this._lastDir == null ? 0 : normAng(p.dir - this._lastDir) / Math.max(0.008, dt);
    this._lastDir = p.dir;
    // v20: ajuste "Sacudidas de cámara" (0 = cámara estable: sin alabeo, sin
    // retroceso, sin sacudida al esquivar y sin cambios de FOV al correr)
    const sh = this.camShake ?? 1;
    const wantRoll = Math.max(-0.05, Math.min(0.05, -turn * 0.012)) * (p.moving ? 1 : 0.4) * sh;
    this._roll += (wantRoll - this._roll) * Math.min(1, dt * 6);
    const wantFov = (p.sprinting ? 9 : p.running ? 4 : 0) * sh;
    this._fovKick += (wantFov - this._fovKick) * Math.min(1, dt * 3);
    const kick = game.camKick;
    const kx = kick ? kick.x * Math.max(0, kick.t / 0.3) * sh : 0;
    const ky = kick ? kick.y * Math.max(0, kick.t / 0.3) * sh : 0;
    const kr = kick && kick.roll ? kick.roll * Math.max(0, kick.t / 0.3) * sh : 0;
    let dodgeY = 0, dodgeR = 0;
    if (p.dodge) { const k = Math.sin(Math.min(1, p.dodge.t / 0.32) * Math.PI) * sh; dodgeY = -0.22 * k; dodgeR = (p.dodge.side || 0) * 0.07 * k; }
    // M14 §6: campo de visión de Ajustes (multiplica el derivado de la pantalla; _baseFov no se toca)
    const baseFov = Math.max(45, Math.min(100, (this._baseFov || this.camera.fov) * (this.camFovMul || 1)));
    const fov = baseFov + this._fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }


    this.charGroup.visible = !(this._esperaActor && !this.charGroup.userData.actor);   // M14 §8
    this.charGroup.position.set(p.x, (p.fallY || 0) + pz, p.y);
    this.charGroup.rotation.y = -(p.body ?? p.dir) + Math.PI / 2;   // M4.1: el cuerpo, no la cámara
    this.charGroup.userData.tJuego = game.time;   // M14 §5: manos y pies trepando van al ritmo del juego
    this._animateCharacter(p);

    // M5B: bajo un techo bajo de la capa de parkour (paso bajo, losa, cobertizo)
    // la cámara de 3.ª persona se queda por debajo del techo, para que se vea
    // al personaje agachado en vez del tejado
    // M14 §6: el techo bajo se mira también por delante y por detrás del personaje (y donde está la cámara), y el
    // límite cambia con suavidad: la cámara baja ANTES de entrar y sale después (antes, al pasar bajo el borde,
    // saltaba más de un metro de golpe y se pegaba al cuerpo; la losa, como volumen, la sigue frenando camvol)
    let pkRaw = Infinity, pkHere = Infinity;
    if (w.pk && (p.crouch || (p.techo ?? 9) < 1.75)) {
      const b = p.body ?? p.dir, bx = Math.cos(b), by = Math.sin(b), z0 = p.z || 0;
      for (const dd of [-1.6, -0.8, 0.7, 1.4]) pkRaw = Math.min(pkRaw, w.pk.ceilAt(p.floor, p.x + bx * dd, p.y + by * dd, 0.6, z0));
      // el techo que hay YA encima (del personaje o de la cámara) manda sin retraso: la esfera de la cámara no lo toca
      pkHere = w.pk.ceilAt(p.floor, p.x, p.y, 0.6, z0);
      if (this._camPos) pkHere = Math.min(pkHere, w.pk.ceilAt(p.floor, this._camPos.x, this._camPos.z, 0.6, z0));
      pkRaw = Math.min(pkRaw, pkHere);
    }
    const pkT = Math.min(pkRaw, 8);
    this._pkCeilS = this._pkCeilS == null ? pkT : this._pkCeilS + (pkT - this._pkCeilS) * (1 - Math.exp(-dt * (pkT < this._pkCeilS ? 6 : 1.5)));
    this._pkCeilS = Math.min(this._pkCeilS, pkHere);
    const pkCeil = this._pkCeilS >= 7.9 ? Infinity : this._pkCeilS;
    // bajo un techo de parkour, el centro de la cámara queda a su radio (≈0,2) y algo más por debajo
    const ceilMargin = Math.min(localCeil - 0.2, pkCeil - 0.28);

    // ---- M6A (complemento): cámara de 3.ª persona, la única jugable ----
    // 1) Altura que sigue la cámara, suavizada: en un salto no rebota con el
    //    cuerpo (sigue despacio y se pone al día al aterrizar); trepando sube a
    //    ritmo medio; si se queda muy atrás, alcanza (el personaje no se sale).
    const st = p.mv?.st || 'ground';
    const climbing = st === 'climb' || st === 'hang' || st === 'mantle' || st === 'vault' || st === 'ledgeUp';
    if (this._camZ == null || !this._camPos) this._camZ = pz;
    this._camZ += (pz - this._camZ) * Math.min(1, dt * (st === 'air' ? 1.6 : climbing ? 6 : 12));
    if (Math.abs(pz - this._camZ) > 1.2) this._camZ = pz - Math.sign(pz - this._camZ) * 1.2;
    const cz = this._camZ;
    // 2) Encuadres que cambian con suavidad: agachado (más baja y cerca),
    //    trepando (algo más lejos y mirando hacia arriba, adonde vas)
    const ease = (key, want, rate) => (this[key] = (this[key] || 0) + (want - (this[key] || 0)) * Math.min(1, dt * rate));
    const crouchK = ease('_crouchK', p.crouch && !climbing ? 1 : 0, 4);
    const climbK = ease('_climbK', climbing ? 1 : 0, 3);
    // órbita suavizada alrededor del personaje (lado / frente / detrás)
    const orbitTarget = [0, Math.PI / 2, Math.PI, -Math.PI / 2][this.orbit || 0];
    this._orbitA += normAng(orbitTarget - this._orbitA) * Math.min(1, dt * 5);
    const oa = this._orbitA;
    const front = Math.cos(oa) < 0.3; // de frente/lado: cámara más baja y cerca
    // v19.1: distancia ajustable en Opciones (cerca / normal / lejos)
    // M4.1: altura ajustable; en guardia (peleando o con el arco) la cámara
    // se acerca un poco y baja para encuadrar al rival
    const stanceK = ease('_stanceK', p.stance && !this.orbit ? 1 : 0, 3);
    // C0 · cámara que se adapta al sitio: anchura del pasillo a los lados del
    // personaje (muestreo barato en la rejilla, 8 veces por segundo), lado
    // más abierto y enemigos cercanos. Estrecho: algo más cerca y alta,
    // mirando por encima de los hombros a lo largo del pasillo, con un poco
    // más de campo; con un muro a un lado, el hombro se va hacia el abierto;
    // en combate, se abre un poco y encuadra también al rival.
    const ctx = this._camCtx(game, p, dt);
    const narrowK = ease('_narrowK', this.orbit ? 0 : ctx.narrow, 2.5);
    const sideK = ease('_sideK', this.orbit ? 0 : ctx.side, 2);
    const fightK = ease('_fightK', this.orbit ? 0 : ctx.fight, 2.5);
    const bigK = ease('_bigK', this.orbit ? 0 : (ctx.big || 0) * ctx.fight, 1.5);
    const camDist = (this.orbit ? 3.4 : 4.2) * (this.camDistMul || 1) * (1 - 0.1 * stanceK) * (1 - 0.12 * crouchK) * (1 + 0.12 * climbK)
      * (1 - 0.16 * narrowK) * (1 + (0.1 * fightK + 0.22 * bigK) * (1 - narrowK));
    const camHeight = Math.min((this.orbit ? 1.7 : 2.4) * (this.camHeightMul || 1) - 0.25 * stanceK - 0.45 * crouchK + 0.2 * climbK + 0.35 * narrowK * (1 - crouchK) + 0.3 * bigK * (1 - narrowK), ceilMargin);
    {
      const wf = baseFov + this._fovKick + (6 * narrowK + 4 * fightK) * (1 - 0.5 * crouchK);
      if (Math.abs(this.camera.fov - wf) > 0.01) { this.camera.fov = wf; this.camera.updateProjectionMatrix(); }
    }
    // dirección de la cámara desde el jugador: detrás (= -dir) girada oa
    const ca = Math.cos(oa), sa = Math.sin(oa);
    const bx = -dirX, bz = -dirZ;
    const ox = bx * ca - bz * sa, oz = bx * sa + bz * ca;
    const horiz = camDist * Math.cos(p.pitch * 0.5);
    const wantY = Math.max(0.35, camHeight - (front ? p.pitch * 0.8 : p.pitch * 2.2)) + cz;
    const originY = Math.min(1.2 - 0.35 * crouchK + cz, ceilMargin);
    // EXP-01: radio de la cámara = esfera que envuelve su plano cercano
    if (this.camera.near !== 0.1) { this.camera.near = 0.1; this.camera.updateProjectionMatrix(); }
    const camR = nearCornerDist(this.camera) + 0.03;
    // 3) Colisión con volumen (5 rayos ≈ esfera) por el brazo normal y, si
    //    choca, por un brazo más alto (por encima del hombro). Se queda el que
    //    deja la cámara más lejos: en un pasillo estrecho la cámara SUBE y mira
    //    hacia abajo en vez de meterse en la nuca. Nunca llega a ser 1.ª persona.
    const tryArm = (lift, hk = 1) => {
      this._camFwd.set(ox * horiz * hk, wantY + lift - originY, oz * horiz * hk);
      const L = this._camFwd.length();
      this._camFwd.normalize();
      // EXP-01: volumen exacto contra la rejilla (muros, suelo, techos,
      // puertas, parkour, biomas) + rayos contra las mallas que no están en
      // ella (accesorios del Área, Acantilado, recintos). Sin mínimos que
      // ignoren el choque: la seguridad de la colisión manda.
      const gv = camSweep(w, p.floor, p.x, originY, p.y, this._camFwd.x, this._camFwd.y, this._camFwd.z, L, camR);
      const h = this._camHits(p.floor, p.x, originY, p.y, L, 0.25, true);
      const free = Math.min(gv, h < L ? Math.max(0, h - camR) : L);
      return { L, free, hit: free < L - 1e-3, fx: this._camFwd.x, fy: this._camFwd.y, fz: this._camFwd.z };
    };
    let arm = tryArm(0);
    if (arm.hit && arm.free < arm.L * 0.75) {
      // brazos alternativos, de menos a más empinados: por encima del hombro
      // y, con la espalda contra un muro, por encima de la cabeza mirando abajo
      const room = Math.max(0, ceilMargin - wantY);
      for (const [lift, hk] of [[0.9, 1], [1.6, 1], [1.6, 0.45], [2.0, 0.18], [2.4, 0]]) {   // EXP-01: el último, vertical (espalda contra el muro)
        const lf = Math.min(lift, room + 0.6);
        if (lf < 0.3) break;
        const alt = tryArm(lf, hk);
        // preferir otro brazo solo si gana distancia de verdad (sin saltos por aristas)
        if (alt.free > arm.free + 0.35) arm = alt;
        if (arm.free >= Math.min(arm.L, 2.2)) break;
      }
    }
    this._camFwd.set(arm.fx, arm.fy, arm.fz);
    // EXP-01B: histéresis al volver de un brazo alto (espalda contra un muro)
    // al normal. Si el brazo nuevo sólo cambia la altura (mismo rumbo) y por
    // la dirección actual hay más hueco, se sigue con la actual: al girar de
    // «encima de la cabeza» a «detrás» la dirección intermedia apunta al muro
    // de atrás y la cámara se acercaba 0,6–0,7 m de golpe al alejarse de él
    // (test-camara, «al dejar el obstáculo»). Cambia cuando el brazo nuevo
    // da tanto hueco como el actual: entonces el giro ya no choca.
    if (this._armDir) {
      const A = this._armDir, hA = Math.hypot(A.x, A.z), hN = Math.hypot(arm.fx, arm.fz);
      const sameHeading = hA < 0.35 || (hN > 1e-3 && (A.x * arm.fx + A.z * arm.fz) / (hA * hN) > 0.96);
      if (sameHeading && Math.abs(A.y - arm.fy) > 0.05) {
        const gv = camSweep(w, p.floor, p.x, originY, p.y, A.x, A.y, A.z, arm.L, camR);
        const h = this._camHits(p.floor, p.x, originY, p.y, arm.L, 0.25, true);
        const curFree = Math.min(gv, h < arm.L ? Math.max(0, h - camR) : arm.L);
        if (curFree > arm.free + 0.05) this._camFwd.copy(A);
      }
    }
    // dirección suavizada (cambiar de brazo no da un salto)
    if (!this._armDir) this._armDir = this._camFwd.clone();
    this._armDir.lerp(this._camFwd, Math.min(1, dt * 8)).normalize();
    this._camFwd.copy(this._armDir);
    // EXP-01: antes era max(MIN_D, libre): con un muro a menos de 1,05 m la
    // cámara se colocaba DENTRO del muro. Ahora manda el choque; si queda muy
    // cerca, el cuerpo se oculta (paso 5) en vez de atravesar la pared.
    // El hueco libre se mide en la dirección que de verdad se usa (la
    // suavizada): medido en la del brazo nuevo, la distancia saltaba antes
    // de que la dirección girase.
    // Se mide hasta la distancia actual si es mayor: así se sabe si acercarse
    // es por un choque (deprisa, la seguridad manda) o porque el encuadre
    // pide un brazo más corto (despacio, sin saltos).
    let wantD = arm.free, safeNow = true;
    {
      const F = this._camFwd, Lc = Math.max(arm.L, this._camD ?? 0);
      const gv = camSweep(w, p.floor, p.x, originY, p.y, F.x, F.y, F.z, Lc, camR);
      const h = this._camHits(p.floor, p.x, originY, p.y, Lc, 0.25, true);
      const free = Math.min(gv, h < Lc ? Math.max(0, h - camR) : Lc);
      wantD = Math.min(arm.L, free);
      safeNow = free >= (this._camD ?? 0) - 0.01;
    }
    // 4) Acercarse deprisa al chocar; alejarse despacio y solo tras un
    //    instante libre (pasar junto a pilares o esquinas no hace bombear la
    //    cámara) — así se recupera la distancia después de un obstáculo.
    if (this._camD === undefined) this._camD = wantD;
    if (wantD < this._camD - 0.02) { this._camD += (wantD - this._camD) * Math.min(1, dt * (safeNow ? 3 : 20)); this._camHoldT = 0.3; this._camDV = 0; }
    else if ((this._camHoldT = (this._camHoldT || 0) - dt) <= 0) {
      // muelle con amortiguación crítica: arranca suave y llega sin rebotar
      const w0 = 3.2, h = Math.min(dt, 0.05);
      this._camDV = (this._camDV || 0) + (w0 * w0 * (wantD - this._camD) - 2 * w0 * (this._camDV || 0)) * h;
      this._camD = Math.min(Math.max(this._camD, wantD), this._camD + this._camDV * h);
    } else this._camDV = 0;
    const finalDist = this._camD;
    const tight = Math.max(0, Math.min(1, (1.9 - finalDist) / 0.9));
    const camY = Math.max(0.3, Math.min(originY + this._camFwd.y * finalDist + tight * 0.3, ceilMargin));
    // hombro hacia el lado abierto (sólo si hay sitio; el tramo se comprueba en _camGuard)
    // M14 §6: hombro elegido en Ajustes. «auto»: hacia el lado abierto (como antes); derecho/izquierdo: fijo, pero se
    // recoge si a ese lado no hay hueco (nunca contra un muro); «centro»: detrás del personaje
    const mode = this.camShoulder || 'auto';
    let shWant = 0.55 * sideK;
    if (mode === 'right' || mode === 'left') {
      const sg = mode === 'right' ? 1 : -1, hueco = sg > 0 ? (ctx.R ?? 4) : (ctx.L ?? 4);
      shWant = sg * 0.5 * Math.max(0, Math.min(1, (hueco - 0.7) / 0.9));
    } else if (mode === 'center') shWant = 0;
    const shK = ease('_shK', shWant, 2.5);
    const shoulder = shK * (1 - narrowK);
    const sx0 = -dirZ * shoulder, sz0 = dirX * shoulder;
    const tx = p.x + this._camFwd.x * finalDist + sx0, tz = p.y + this._camFwd.z * finalDist + sz0;
    // la cámara persigue su objetivo con suavidad (más rápido si se acerca a un muro)
    if (!this._camPos) this._camPos = new THREE.Vector3(tx, camY, tz);
    // M14 §6: intensidad de seguimiento (el choque, siempre deprisa). Exponencial: un fotograma largo (tirón del
    // móvil, hasta 0,1 s) acerca la cámara sin plantarla de golpe en su sitio (antes, min(1, 9·dt) → 0,9: salto de 1 m corriendo)
    const kk = 1 - Math.exp(-dt * (arm.hit ? 16 : 9 * (this.camFollow || 1)));
    this._camPos.x += (tx - this._camPos.x) * kk;
    this._camPos.y += (camY - this._camPos.y) * kk;
    this._camPos.z += (tz - this._camPos.z) * kk;
    // M4.1: comprobación final del tramo personaje → cámara YA suavizada: el
    // suavizado puede dejar la cámara un instante detrás de un muro o de una
    // puerta que se cierra; si el tramo choca, se acerca al punto libre.
    this._camPos.y = Math.max(0.3, Math.min(this._camPos.y, ceilMargin));
    this._camGuard(p.floor, p.x, originY, p.y, this._camPos);
    this.camera.position.set(this._camPos.x, this._camPos.y + dodgeY * 0.3, this._camPos.z);
    this.camStats = { d: finalDist, want: arm.L, lift: arm.fy, hit: arm.hit, width: ctx.width, narrow: narrowK, side: sideK, fight: fightK, big: bigK, fov: this.camera.fov };
    // 5) nunca dentro del personaje: si un muro o una puerta la empujan
    //    contra él, el cuerpo se oculta ese instante (no se ve por dentro)
    {
      const hd = Math.hypot(this._camPos.x - p.x, this._camPos.z - p.y), vy = this._camPos.y - (cz + 0.9);
      if (hd < 0.42 && vy > -0.9 && vy < 1.0) this.charGroup.visible = false;
    }
    // mira al personaje (de frente/lado) o por delante de él (detrás)
    // con el brazo empinado (espalda contra un muro) se mira al propio
    // personaje, no 2 m por delante: si no, quedaría fuera del encuadre
    const steep = ease('_steepK', Math.max(0, Math.min(1, (this._camFwd.y - 0.35) / 0.45)), 6);
    const lead = (front ? 0.2 : 2) * (1 - 0.6 * climbK) * (1 - 0.9 * steep);
    // en combate la mirada se corre hacia el rival (que se vea a los dos)
    const fx0 = ctx.fx * fightK * (1 - steep), fz0 = ctx.fz * fightK * (1 - steep);
    const lx = p.x + dirX * lead + sx0 * 0.6 + fx0 - this.camera.position.x;
    const lookY = (front ? 1.45 : this._eyeY + (p.fallY || 0) - 0.3 * crouchK - 0.5 * steep) + cz + 0.55 * climbK;
    const ly = lookY - this.camera.position.y;
    const lz = p.y + dirZ * lead + sz0 * 0.6 + fz0 - this.camera.position.z;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = Math.atan2(lx, lz) + Math.PI + kx;
    this.camera.rotation.x = Math.atan2(ly, Math.hypot(lx, lz)) + ky;
    this.camera.rotation.z = kr * 0.5;

    // v15.2: al tensar el arco, cámara sobre el hombro derecho que sigue la
    // mira en los dos ejes (sin topes); el centro de la pantalla es donde va
    // la flecha (combat.launch apunta a ese punto)
    const aimWant = p.weapon === 'bow' && (p.draw || 0) > 0 && !this.orbit ? 1 : 0;
    this._aimK = (this._aimK || 0) + (aimWant - (this._aimK || 0)) * Math.min(1, dt * (aimWant ? 7 : 5));
    const ak = this._aimK;
    if (ak > 0.002) {
      const cp = Math.cos(p.pitch), spp = Math.sin(p.pitch);
      const hx = p.x, hy = Math.min(1.58 + pz, ceilMargin - 0.1), hz = p.y;
      // M14 §6: hombro del arco: el elegido; en «auto», el derecho salvo con un muro pegado a la derecha y sitio a la izquierda
      const ctxA = this._ctxC || {};
      const izq = this.camShoulder === 'left' || (this.camShoulder !== 'right' && (ctxA.R ?? 9) < 0.9 && (ctxA.L ?? 9) > (ctxA.R ?? 9) + 0.5);
      this._aimSide = (this._aimSide ?? 1) + ((izq ? -1 : 1) - (this._aimSide ?? 1)) * Math.min(1, dt * 4);
      const rx = -dirZ * this._aimSide, rz = dirX * this._aimSide;   // hacia el hombro (derecha del corredor por defecto)
      // extra M4.2: cámara al hombro que se adapta a la inclinación: mirando
      // arriba se acerca y sube (antes se hundía en el suelo y el cuerpo
      // tapaba el cielo); mirando abajo se aleja por encima del hombro
      const lookUp = Math.max(0, spp), lookDown = Math.max(0, -spp);
      const D = 2.0 - 1.0 * lookUp + 0.3 * lookDown;
      const side = 0.6 + 0.15 * lookUp;
      let ox2 = -dirX * cp * D + rx * side, oy2 = -spp * D + 0.15 + 0.25 * lookUp, oz2 = -dirZ * cp * D + rz * side;
      // que no atraviese muros ni el suelo
      const ol = Math.hypot(ox2, oy2, oz2);
      this._camFwd.set(ox2 / ol, oy2 / ol, oz2 / ol);
      this._camOrigin.set(hx, hy, hz);
      this._raycaster.set(this._camOrigin, this._camFwd);
      this._raycaster.far = ol;
      const hh = this._raycaster.intersectObjects(this.camColliders[p.floor] || [], false);
      const dd = hh.length ? Math.max(0.35, hh[0].distance - 0.25) : ol;
      const cx = hx + this._camFwd.x * dd, cy = Math.max(0.25, Math.min(ceilMargin, hy + this._camFwd.y * dd)), cz = hz + this._camFwd.z * dd;
      this.camera.position.set(
        this.camera.position.x + (cx - this.camera.position.x) * ak,
        this.camera.position.y + (cy - this.camera.position.y) * ak,
        this.camera.position.z + (cz - this.camera.position.z) * ak);
      if (ak > 0.98) this._camPos.set(this.camera.position.x, this.camera.position.y, this.camera.position.z);
      const ry = -p.dir - Math.PI / 2 + kx, rxx = p.pitch + ky;
      const blendA = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * ak;
      this.camera.rotation.y = blendA(this.camera.rotation.y, ry);
      this.camera.rotation.x = this.camera.rotation.x + (rxx - this.camera.rotation.x) * ak;
      this.camera.rotation.z *= 1 - ak;
      // se ve el personaje de espaldas, un poco transparente si tapa la mira
      if (dd < 0.9) this.charGroup.visible = false;
    }
    if (this.inspect) camaraExamen(this, p, this._dt || 0.016, THREE);   // M11: examinar el equipo
    if (this.g2?.camera(this, game, dt, pz)) return;   // G2-S03: cámara diagonal en la Ciudadela (los muros se recortan, no la empujan)
    this._camSafe(w, p, originY, camR);
  }

  /** EXP-01 · última barrera: la pose FINAL de la cámara (tras suavizado,
      hombro, esquiva, arco y examen) se valida con volumen desde el punto
      de seguimiento. Interpolar entre dos posiciones válidas puede cortar
      una esquina: si el tramo choca, la cámara se queda en lo libre y el
      suavizado se reinicia ahí (no vuelve a cruzar). Si ni siquiera eso es
      posible (rincón imposible), se usa la última posición segura o se
      encoge el plano cercano para que no corte la superficie. */
  _camSafe(w, p, oy, r) {
    const c = this.camera.position, f = p.floor;
    const ox = p.x, oz = p.y;
    let dx = c.x - ox, dy = c.y - oy, dz = c.z - oz;
    const L = Math.hypot(dx, dy, dz);
    let fixed = false;
    if (L > 1e-4) {
      dx /= L; dy /= L; dz /= L;
      const g = camSweep(w, f, ox, oy, oz, dx, dy, dz, L, r);
      if (g < L - 1e-3) { c.set(ox + dx * g, oy + dy * g, oz + dz * g); fixed = true; }
    }
    // también el recorrido desde la pose anterior (giros rápidos en esquinas):
    // si cruzaría un sólido, no se interpola a través: se corta el plano
    const prev = this._camLastSafe;
    if (prev && prev.f === f) {
      const ex = c.x - prev.x, ey = c.y - prev.y, ez = c.z - prev.z, M = Math.hypot(ex, ey, ez);
      if (M > 1e-3 && camSweep(w, f, prev.x, prev.y, prev.z, ex / M, ey / M, ez / M, M, r * 0.5) < M - 1e-3) this.camCuts = (this.camCuts || 0) + 1;
    }
    // ¿cabe la esfera completa? si no, el plano cercano se encoge
    let near = 0.1;
    if (camSolid(w, f, c.x, c.y, c.z, r)) {
      const cl = camClear(w, f, c.x, c.y, c.z, r);
      // plano cercano que cabe en lo libre (las esquinas a ≤ cl del centro)
      const k = r > 0 ? cl / r : 0;
      near = Math.max(0.02, 0.1 * k * 0.9);
      if (cl < 0.02 && this._camSafePos) { c.copy(this._camSafePos); near = 0.02; }
      this.camNearShrinks = (this.camNearShrinks || 0) + 1;
    } else {
      (this._camSafePos || (this._camSafePos = c.clone())).copy(c);
    }
    if (Math.abs(this.camera.near - near) > 1e-4) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    if (fixed) {
      this.camGuardHits = (this.camGuardHits || 0) + 1;
      if (this._camPos) this._camPos.copy(c);          // el suavizado sigue desde lo válido
    }
    // nunca se ve el cuerpo por dentro: si la cámara acaba en su volumen
    // (cabeza incluida), ese instante el cuerpo no se dibuja
    {
      const hd = Math.hypot(c.x - p.x, c.z - p.y), vy = c.y - ((p.z || 0) + (p.fallY || 0) + 0.9);
      if (hd < 0.42 && vy > -0.95 && vy < 1.05) this.charGroup.visible = false;
    }
    (this._camLastSafe || (this._camLastSafe = { x: 0, y: 0, z: 0, f: 0 }));
    Object.assign(this._camLastSafe, { x: c.x, y: c.y, z: c.z, f });
  }

  /** C0: contexto de la cámara (anchura del sitio, lado abierto, rivales).
      Se recalcula 8 veces por segundo; entre medias se reutiliza. */
  _camCtx(game, p, dt) {
    const c = this._ctxC || (this._ctxC = { t: 0, narrow: 0, side: 0, fight: 0, fx: 0, fz: 0, width: 9 });
    if ((c.t -= dt) > 0) return c;
    c.t = 0.125;
    const w = game.world, f = p.floor, dx = Math.cos(p.dir), dy = Math.sin(p.dir), rx = -dy, ry = dx;
    const free = (ox, oy, sx, sy) => { let d = 0; for (let k = 0.3; k <= 4; k += 0.3) { if (w.circleBlocked(f, ox + sx * k, oy + sy * k, 0.12)) break; d = k; } return d; };
    // a los lados, en el sitio y un poco por detrás (donde va la cámara)
    let L = 0, R = 0;
    for (const b of [0, -1.2]) {
      const bx = p.x + dx * b, by = p.y + dy * b;
      L += free(bx, by, -rx, -ry); R += free(bx, by, rx, ry);
    }
    L /= 2; R /= 2;
    c.L = L; c.R = R;   // M14 §6: hueco a cada lado (hombro fijo y hombro del arco)
    // la anchura del sitio no depende de hacia dónde mires: de cara a la
    // pared de un pasillo, el pasillo sigue siendo estrecho (mínimo de 4 ejes)
    let wMin = L + R + 0.3;
    for (let a = 0; a < Math.PI; a += Math.PI / 4) {
      const ca = Math.cos(a), sa = Math.sin(a);
      wMin = Math.min(wMin, free(p.x, p.y, ca, sa) + free(p.x, p.y, -ca, -sa) + 0.3);
    }
    c.width = wMin;
    c.narrow = Math.max(0, Math.min(1, (3.4 - c.width) / 2.0));
    // lado abierto: + derecha, − izquierda (sólo si un lado está cerca de verdad)
    const near = Math.min(L, R);
    c.side = near < 1.6 && Math.abs(R - L) > 0.8 ? Math.sign(R - L) * Math.min(1, (1.6 - near) / 1.0) : 0;
    // rivales despiertos cerca: el más cercano manda (M7A: o el fijado)
    let best = null, bd = 9;
    const LK = p.lockOn && !p.lockOn.dead && p.lockOn.floor === f ? p.lockOn : null;
    if (LK) { best = LK; bd = Math.hypot(LK.x - p.x, LK.y - p.y); }
    else for (const g of game.grievers || []) {
      if (g.dead || g.parked || g.floor !== f || (g.state === 0 && !g.atk)) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < bd) { bd = d; best = g; }
    }
    // M7A: criaturas grandes: la cámara se separa algo más (big 0..1)
    c.big = best ? Math.max(0, Math.min(1, ((best.rad || 0.7) - 0.75) / 0.6)) : 0;
    if (best) {
      const k = Math.max(LK ? 0.6 : 0, Math.min(1, (9 - bd) / 4));
      c.fight = Math.max(k, p.stance ? 0.5 : 0);
      const m = Math.min(1.3, bd * 0.4);
      c.fx = (best.x - p.x) / Math.max(bd, 0.01) * m; c.fz = (best.y - p.y) / Math.max(bd, 0.01) * m;
    } else { c.fight = p.stance ? 0.35 : 0; c.fx = c.fz = 0; }
    return c;
  }

  /** M4.1: si el tramo (ox,oy,oz) → pos atraviesa geometría, mueve `pos`
      al punto libre (0,25 u antes del choque). Devuelve true si corrigió. */
  _camGuard(floor, ox, oy, oz, pos) {
    const col = this.camColliders[floor] || [];
    const dx = pos.x - ox, dy = pos.y - oy, dz = pos.z - oz;
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-3 || !col.length) return false;
    this._camOrigin.set(ox, oy, oz);
    this._camSeg = this._camSeg || new THREE.Vector3();
    this._camSeg.set(dx / L, dy / L, dz / L);
    this._raycaster.set(this._camOrigin, this._camSeg);
    this._raycaster.far = L + 0.2;
    const h = this._raycaster.intersectObjects(col, false);
    this.camGuardHits = (this.camGuardHits || 0);
    if (!h.length) return false;
    const d = Math.max(0.35, Math.min(L, h[0].distance - 0.25));
    if (d >= L - 1e-4) return false;
    pos.set(ox + this._camSeg.x * d, oy + this._camSeg.y * d, oz + this._camSeg.z * d);
    this.camGuardHits++;
    return true;
  }

  /** Distancia libre más corta de 3 rayos paralelos (centro, izquierda y
      derecha a `side` u) desde (ox,oy,oz) en la dirección this._camFwd. */
  _camHits(floor, ox, oy, oz, far, side, meshOnly = false) {
    const f = this._camFwd;
    let col = this.camColliders[floor] || [];
    // EXP-01: los muros de la rejilla ya los cubre el volumen exacto (camvol)
    if (meshOnly) {
      const k = this._camMeshKey;
      if (!k || k.f !== floor || k.n !== col.length || k.frame !== this._frameNo) {
        this._camMeshes = col.filter((m) => !m.userData.gridWall);
        this._camMeshKey = { f: floor, n: col.length, frame: this._frameNo };
      }
      col = this._camMeshes;
    }
    const hl = Math.hypot(f.x, f.z) || 1, sx = -f.z / hl, sz = f.x / hl;
    let best = far;
    // M4.1: además de izquierda/derecha, arriba y abajo (aproximación a un
    // "spherecast": la cámara tiene volumen y no roza dinteles ni el suelo)
    for (const [k, v] of [[0, 0], [-1, 0], [1, 0], [0, 1], [0, -1]]) {
      this._camOrigin.set(ox + sx * side * k, oy + side * 0.8 * v, oz + sz * side * k);
      this._raycaster.set(this._camOrigin, f);
      this._raycaster.far = best;
      const h = this._raycaster.intersectObjects(col, false);
      if (h.length && h[0].distance < best) best = h[0].distance;
    }
    this._camOrigin.set(ox, oy, oz);
    return best;
  }

  /* ---------------------------------------------------------- luz, cielo, niebla */

  _setSRGB(color, rgb) { color.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace); }

  /** M4A: mezcla de la atmósfera según la influencia de los biomas cercanos. */
  _biomeMix(w, f, x, y, tile, under, dayK) {
    // bajo tierra: las casillas con atmósfera propia (caverna, EXP-01B: el
    // Bosque Hundido) usan la suya; el resto, la de los túneles de CRUEL
    const ownU = under && underOwn(tile);
    const own = under ? (ownU ? ATM[tile] : ATM[4]) : ATM[tile] || ATM[3];
    const out = this._bioMix || (this._bioMix = { atm: { fog: 0, horizon: [0, 0, 0], top: [0, 0, 0], hemiGround: 0 }, fog: 1, sun: 1, hemi: 1, tint: [1, 1, 1], fogTint: [1, 1, 1] });
    const A = out.atm;
    A.fog = own.fog; A.hemiGround = own.hemiGround;
    for (let i = 0; i < 3; i++) { A.horizon[i] = own.horizon[i]; A.top[i] = own.top[i]; out.tint[i] = 1; out.fogTint[i] = 1; }
    out.fog = 1; out.sun = 1; out.hemi = 1;
    const inf = w.bio && !(under && !ownU) ? w.bio.influence(f, x, y) : [];
    if (!inf.length) return out;
    let tw = 0;
    const accum = (B, wt, atm) => {
      const L = B.light ? (dayK > 0.5 ? B.light.day : B.light.night) : null;
      const Fg = B.fog;
      const fm = Fg ? Fg.night + (Fg.day - Fg.night) * dayK : 1;
      return { L, fm, Fg, wt, atm };
    };
    const parts = [];
    for (const { id, w: wt } of inf) {
      const B = BIOME_CATALOG[id];
      if (!B) continue;
      const rep = TILES[Math.max(...B.tiles)]?.atm;
      parts.push(accum(B, wt, parts.length ? rep : null));
    }
    // luz y niebla de cada bioma, con su peso; el color de los vecinos se mezcla con el propio
    let fog = 0, sun = 0, hemi = 0; const tint = [0, 0, 0], fogTint = [0, 0, 0];
    for (const pt of parts) {
      tw += pt.wt;
      fog += pt.fm * pt.wt;
      sun += (pt.L?.sun ?? 1) * pt.wt; hemi += (pt.L?.hemi ?? 1) * pt.wt;
      for (let i = 0; i < 3; i++) { tint[i] += (pt.L?.tint?.[i] ?? 1) * pt.wt; fogTint[i] += (pt.Fg?.tint?.[i] ?? 1) * pt.wt; }
    }
    if (tw > 0) {
      out.fog = fog / tw; out.sun = sun / tw; out.hemi = hemi / tw;
      for (let i = 0; i < 3; i++) { out.tint[i] = tint[i] / tw; out.fogTint[i] = fogTint[i] / tw; }
    }
    // bajo tierra el sol no cuenta: sólo la luz ambiente
    if (under) { out.sun = 1; }
    let cw = 1;
    for (const pt of parts) {
      if (!pt.atm || under) continue;
      const k = pt.wt;
      A.fog += pt.atm.fog * k;
      for (let i = 0; i < 3; i++) { A.horizon[i] += pt.atm.horizon[i] * k; A.top[i] += pt.atm.top[i] * k; }
      cw += k;
    }
    A.fog /= cw;
    for (let i = 0; i < 3; i++) { A.horizon[i] /= cw; A.top[i] /= cw; }
    return out;
  }

  _updateAtmosphere(game) {
    const p = game.player, w = game.world, f = p.floor;
    const under = f === FL.UNDER;
    const bio = w.biomeAt(f, p.x, p.y);
    const day = under ? 0 : (game.dayFactor ?? 1);
    const dayK = Math.max(0, Math.min(1, (day - 0.18) / 0.82));
    // M4A: atmósfera mezclada con los biomas vecinos (transición sin cortes) y
    // ajustes de luz y niebla de cada bioma de día y de noche (src/data/biomes.js)
    const bm = this._biomeMix(w, f, p.x, p.y, bio, under, dayK);
    const a = bm.atm;
    const sunT = game.sunT ?? 0;
    const adaptMul = 1 + 1.6 * Math.max(0, Math.min(1, game.darkAdapt || 0));

    // intro: el pozo está a oscuras hasta que se abren las compuertas
    let introK = 1;
    if (game.intro) introK = 0.16 + 0.84 * smooth(0.72, 0.86, game.intro.t / game.intro.dur);

    // colores del cielo/niebla: día -> atardecer dorado -> noche
    let horizon = a.horizon, top = a.top;
    if (!under) {
      const dusk = smooth(0.8, 1, sunT) * dayK;
      horizon = mix3(horizon, DUSK, dusk * 0.65);
      horizon = mix3(NIGHT_HORIZON, horizon, dayK);
      top = mix3(NIGHT_TOP, top, dayK);
    }
    horizon = [horizon[0] * bm.fogTint[0], horizon[1] * bm.fogTint[1], horizon[2] * bm.fogTint[2]];
    // M4B: gas del pantano: la niebla se espesa y verdea cerca
    const gasK = Math.min(1, game.disc?.gasVis || 0);
    if (gasK > 0) horizon = mix3(horizon, [0.42, 0.5, 0.28], gasK * 0.6);
    // transición suave al cambiar de bioma
    const lerpK = Math.min(1, this._dt * 2.5);
    for (let i = 0; i < 3; i++) this._fogCol[i] += (horizon[i] - this._fogCol[i]) * lerpK;
    // lluvia: cielo plomizo, más niebla y menos sol
    const rain = under ? 0 : (game.rain || 0);
    if (rain > 0) { horizon = mix3(horizon, [0.36, 0.39, 0.42].map((c) => c * (0.25 + 0.75 * dayK)), rain * 0.7); top = mix3(top, [0.3, 0.33, 0.37].map((c) => c * (0.2 + 0.8 * dayK)), rain * 0.75); }
    // v20: el director cierra un pelo la niebla en la inquietud y la abre en el
    // Área (fogMul 0,92..1,06); nunca la cierra en una persecución
    const targetDen = a.fog * bm.fog * (under ? 1 : 1 + 0.7 * (1 - dayK)) * (1 + 1.4 * rain) * (game.director?.fx.fogMul ?? 1) * (1 + 3 * gasK);
    this._fogDen += (targetDen - this._fogDen) * lerpK;
    this._setSRGB(this.fogObj.color, this._fogCol);
    this.fogObj.density = this._fogDen;
    // v20: el plano lejano sigue a la niebla (exp2: a densidad·d = 2,6 queda un
    // 0,1 % de la escena): no se manda a la GPU lo que la niebla ya borró
    const far = Math.max(90, Math.min(420, (2.6 / Math.max(1e-4, this._fogDen) + 20) * this.farMul));
    if (Math.abs(far - this.camera.far) > 3) { this.camera.far = far; this.camera.updateProjectionMatrix(); }
    this.sky.scale.setScalar(Math.min(1, (this.camera.far * 0.9) / 380));

    this.sky.visible = !under;
    if (under) {
      this._setSRGB(this.scene.background, a.horizon);
    } else {
      const u = this.sky.material.uniforms;
      this._setSRGB(u.top.value, top);
      this._setSRGB(u.horizon.value, this._fogCol);
      this.sky.position.copy(this.camera.position);
    }

    // el sol recorre el cielo durante el día; al caer la tarde se dora
    const az = Math.PI * (0.15 + 0.7 * sunT) + 0.6;
    const el = 0.22 + Math.sin(Math.PI * Math.min(1, sunT)) * 0.9;
    let sdx = Math.cos(az) * Math.cos(el), sdy = Math.sin(el), sdz = Math.sin(az) * Math.cos(el);
    // de noche la misma luz direccional pasa a ser la luna (alta y azulada):
    // los muros colosales se recortan contra el cielo y las puertas se ven cerrar
    const moonK = under ? 0 : 1 - dayK;
    if (!under) {
      const u = this.sky.material.uniforms;
      u.sunDir.value.set(sdx, sdy, sdz);
      u.sunAmt.value = dayK;
      u.moonAmt.value = moonK;
      // EXP-01C: nubes (más con lluvia), su detalle según el perfil y el atardecer
      u.uTime.value = (game.time || 0);
      u.uCloud.value.set(0.42 + 0.5 * rain, rain, this.quality >= 0.8 && this.profile?.clouds !== false ? 1 : 0, smooth(0.7, 1, sunT) + (1 - smooth(0, 0.12, sunT)));
      this._setSRGB(u.sunCol.value, mix3([1, 0.95, 0.84], [1, 0.6, 0.3], smooth(0.75, 1, sunT)));
    }
    const tx = Math.round(p.x), tz = Math.round(p.y);
    this.sunTarget.position.set(tx, 0, tz);
    const lx = sdx + (-0.35 - sdx) * moonK, ly = sdy + (0.82 - sdy) * moonK, lz = sdz + (0.45 - sdz) * moonK;
    this.sun.position.set(tx + lx * 150, ly * 150, tz + lz * 150);
    const sunCol = mix3([1, 0.95, 0.86], [1, 0.62, 0.36], smooth(0.75, 1, sunT));
    this._setSRGB(this.sun.color, mix3(sunCol, [0.55, 0.68, 1], moonK));
    this.sun.intensity = under ? 0 : (5.2 * dayK + 1.25 * moonK) * introK * (1 - 0.65 * rain) * bm.sun;
    // EXP-01C: bajo tierra el sol no alumbra; su mapa de sombras se seguía
    // recalculando cada fotograma (en el Bosque Hundido, 548k triángulos de
    // árboles en la pasada de sombra). Sin cambiar castShadow: no recompila.
    this._sunOff = under;
    { const au = (this._shadowAU ?? true) && !under; if (this.renderer.shadowMap.autoUpdate !== au) this.renderer.shadowMap.autoUpdate = au; }

    this._setSRGB(this.hemi.color, mix3([0.34, 0.42, 0.62], top.map((c) => Math.min(1, c * 1.4 + 0.25)), dayK));
    this.hemi.groundColor.setHex(a.hemiGround);
    setEnvLevel(this.hemi.intensity / 2.4);   // M7C: el brillo del metal sigue a la luz (del fotograma anterior)
    this.hemi.color.r *= bm.tint[0]; this.hemi.color.g *= bm.tint[1]; this.hemi.color.b *= bm.tint[2];
    this.hemi.intensity = (under ? 0.9 : 0.75 + 1.65 * dayK) * bm.hemi * adaptMul * introK + (under ? 0 : (game.flashSky || 0) * 4 * (0.25 + 0.75 * this.fxAmb)); // v20: destellos según «Efectos ambientales»

    const flashOn = p.flashOn && p.battery > 0 && !game.intro;
    this._aimFlash(p);
    const low = p.battery < 12 ? 0.55 + 0.45 * Math.abs(Math.sin(performance.now() * 0.013)) : 1;
    // M6B-2: las lentes fabricadas alargan e intensifican el haz
    const lens = 1 + 0.15 * Math.min(2, p.upgrades?.lens | 0);
    if (this._flashDist0 == null) this._flashDist0 = this.flash.distance;
    this.flash.distance = this._flashDist0 * lens;
    // C0: a pocos pasos de una pared el haz (62 cd, caída 1) quemaba un disco blanco plano.
    // Se mide la distancia a lo que tiene delante y se atenúa de forma suave (como el ojo se adapta).
    let near = 1;
    if (flashOn) {
      const f0 = p.floor | 0, c = Math.cos(p.dir), s = Math.sin(p.dir);
      let d = 6;
      for (let k = 0.45; k <= 6; k += 0.4) { if (w.circleBlocked?.(f0, p.x + c * k, p.y + s * k, 0.08)) { d = k; break; } }
      const want = Math.max(0.2, Math.min(1, Math.pow(d / 6, 1.25)));
      this._flashNear = this._flashNear == null ? want : this._flashNear + (want - this._flashNear) * Math.min(1, (this._dt ?? 0.016) * 6);
      near = this._flashNear;
    }
    this.flash.intensity = flashOn ? 62 * low * lens * near : 0;
    this._flashFillI = flashOn ? 1.6 * low : 0;   // M6A: lo aplica _updateCarriedLights (farol o relleno)

    // fogata: se enciende al atardecer (y hace de luz roja en la intro)
    const fl = this.fireLight;
    if (game.intro && this.props?.box) {
      const k = game.intro.t / game.intro.dur;
      fl.color.setRGB(1, 0.12, 0.08);
      fl.distance = 22;
      fl.position.set(this.props.box.center.x + 1.4, this.camera.position.y + 1.6, this.props.box.center.z + 1.4);
      fl.intensity = k < 0.86 ? 16 * (0.5 + 0.5 * Math.sign(Math.sin(game.intro.t * 6))) + 4 : 0;
    } else if (this.props?.campfire && !under) {
      const cf = this.props.campfire;
      fl.color.setRGB(1, 0.6, 0.28);
      fl.distance = 26;
      fl.position.set(cf.x, 1.2, cf.y);
      const t = performance.now() * 0.001;
      fl.intensity = (1 - dayK * 0.85) * (14 + Math.sin(t * 11) * 2 + Math.sin(t * 23) * 1.4);
    } else {
      fl.intensity = 0;
    }
    if (this.props?.fire) {
      const t = performance.now() * 0.001;
      this.props.fire.scale.set(1.3 + Math.sin(t * 9) * 0.08, 1.6 + Math.sin(t * 13) * 0.15, 1);
    }
  }

  _updateDoors() {
    for (const m of this.doorAnims) {
      const { door, side } = m.userData;
      m.position.x = side * door.open * (DIL / 2);
    }
  }

  _updateIntroProps(game) {
    const box = this.props?.box;
    if (!box) return;
    const intro = game.intro;
    let target = 0;
    if (intro) target = smooth(0.7, 0.82, intro.t / intro.dur);
    // En servicio se retrae sólo la sección trasera. El frente sigue transitable.
    const slide = box.hoist.update(game, this.profile, this.camColliders[FL.SURFACE]);
    box.well.visible = slide > 0;
    box.lidR.scale.z = box.lidL.scale.z = 1 - slide * 0.46;
    box.lidR.position.z = box.lidL.position.z = box.center.z + slide * 0.92;
    if (!intro && game.camp?.supplyT && !game.camp.delivery) target = 1;
    const speed = intro ? 4 : 0.7;
    this._lidOpen += Math.max(-speed * this._dt, Math.min(speed * this._dt, target - this._lidOpen));
    const ang = this._lidOpen * 1.9;
    box.lidL.rotation.z = ang;
    box.lidR.rotation.z = -ang;
    box.shaft.visible = !!intro || this._lidOpen > 0.01;
    box.cage.visible = !!intro || this._lidOpen > 0.01;
    if (intro) box.cage.position.y = this.camera.position.y - EYE_H - 0.08;
    else if (game.camp?.supplyT) {
      const t = game.camp.supplyT;
      box.cage.position.y = Math.min(-0.08, -2.4 + Math.min(1, (9 - t) / 2.5) * 2.32 - Math.max(0, 1.6 - t) * 1.5);
    }
  }

  /* ---------------------------------------------------------- título */

  /** Pantalla de título (M4.2): rodaje en vivo del mundo real con planos
      validados contra la geometría (ver cinematic.js). `this.cineMode`:
      'full' | 'reduced' | 'off' (plano fijo junto a la fogata, menos
      fotogramas). Devuelve la opacidad del fundido a negro (0..1). */
  renderAttract(a) {
    const w = a.world;
    if (w !== this._builtWorld) { this._capsWanted = true; try { this._buildLevel(w); } finally { this._capsWanted = false; } this._builtWorld = w; a.cine = null; }
    this._adaptResolution();
    if (this._visOn || this._visLast) this._resetOcclusion();   // f7c4: el título no usa oclusión
    if (this.floorGroups[0]) this.floorGroups[0].visible = true;
    if (this.props) this.props.root.visible = true;
    if (this.floorGroups[1]) this.floorGroups[1].visible = false;
    const dt = Math.min(0.05, this._dt ?? 0.016);
    const mode = this.cineMode || 'full';
    if (!a.cine || a.cineMode !== mode) {
      a.cineMode = mode;
      a.cine = buildShots(w, (ax, ay, az, bx, by, bz) => this._segBlocked(0, ax, ay, az, bx, by, bz), mode === 'off' ? 'reduced' : mode);
      a.t = 0;
    }
    if (mode === 'off') {
      // sin cinemática: plano fijo (el de la fogata) y un fotograma de cada 3
      a._skip = ((a._skip || 0) + 1) % 3;
      if (a._skip && a._drawn) return 0;
      a._drawn = true;
    }
    a.t += mode === 'off' ? 0 : dt;
    const fog = a.cine.shots.find((s) => s.name === 'fogata');
    const sh = mode === 'off' && fog ? { p: fog.at(0.3, 3.6).p, l: fog.at(0.3, 3.6).l, fade: 0, atm: fog.atm, shot: fog } : shotAt(a.cine, a.t);
    if (!sh) return 1;
    const cam = this.camera;
    cam.position.set(sh.p[0], sh.p[1], sh.p[2]);
    a.cineShot = sh.shot.name;
    // atmósfera del plano (hora del día, llovizna, niebla más abierta en lo alto)
    a.dayFactor = sh.atm.dayFactor; a.sunT = sh.atm.sunT; a.rain = sh.atm.rain || 0;
    a.director = { fx: { fogMul: sh.p[1] > 30 ? 0.45 : sh.p[1] > 12 ? 0.7 : 1 } };
    cam.rotation.order = 'YXZ';
    const lx = sh.l[0] - sh.p[0], ly = sh.l[1] - sh.p[1], lz = sh.l[2] - sh.p[2];
    cam.rotation.y = Math.atan2(lx, lz) + Math.PI;
    cam.rotation.x = Math.atan2(ly, Math.hypot(lx, lz));
    cam.rotation.z = 0;
    const p = a.player;
    p.x = cam.position.x; p.y = cam.position.z;
    if (Math.abs(cam.fov - this._baseFov) > 0.01) { cam.fov = this._baseFov; cam.updateProjectionMatrix(); }
    this.charGroup.visible = false;
    // EXTRA: el mundo real también en el título — las Ruinas Exteriores se
    // cargan alrededor de la cámara (y se sueltan al alejarse, como en la
    // partida), con la vegetación de los muros y el vestido de los biomas.
    // Al empezar la partida el mundo cambia y todo esto se libera.
    if (!this.stream) this.stream = new SectorStream(this, { buildFloorGeoms, buildWallGeoms, buildDoorHalf, buildFlushPatch });
    this.stream.update(a, dt, { maxR: 150 });   // ligero: sólo alrededor del plano
    floorUniforms.uWallMask.value = this.wallMasks?.[0] || null;
    floorUniforms.uMaskSize.value.set(w.W, w.H);
    floorUniforms.uCamp.value.w = 0;   // C0: sin fogata en el título
    windUniform.value = performance.now() * 0.001;
    if (this.wallFlora) this.wallFlora.update(cam.position);
    if (w.bio && this.bioDress?.world !== w) { this.bioDress?.dispose(); this.bioDress = new BiomeDress(w, this); }
    this.bioDress?.update(cam.position, 0, null, a.dayFactor ?? 1, dt);
    this._updateAtmosphere(a);
    this._updateDoors();
    this._updateIntroProps(a);
    this._syncEntities(a);
    this._syncNpc(a);
    this._updateRain(a);
    this._gateByStream(0);
    this._allocLights();
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    return sh.fade;
  }

  /** f7c4: la portada en vídeo (src/portada06.js) no necesita ningún mundo: se libera el de la
      partida que acaba de terminar (geometría, flora, vestido, ruinas). La
      próxima partida construye el suyo como siempre. */
  releaseLevel() {
    if (!this._builtWorld) return;
    this._resetOcclusion();
    this.props?.oficios?.dispose(); this.props?.box?.hoist?.dispose();   // f7c5: también el torno de la Caja
    for (const f of [0, 1]) { this._disposeGroup(this.floorGroups[f]); this.floorGroups[f] = null; this.camColliders[f] = []; }
    this.doorAnims = []; this.props = null;
    for (const [, sp] of this.entitySprites) { this.scene.remove(sp); sp.material.dispose(); }
    this.entitySprites.clear();
    if (this.stream) { this.stream.clear(); this.stream.world = null; this.stream.cells = []; this.stream.cellKeys = null; }
    this.bioDress?.dispose(); this.bioDress = null;
    this.wallFlora?.dispose(); this.wallFlora = null;
    this.herd?.dispose(); this.herd = null;
    this._builtWorld = null;
  }

  /** ¿El tramo A→B atraviesa geometría de colisión de la cámara? */
  _segBlocked(floor, ax, ay, az, bx, by, bz) {
    const col = this.camColliders[floor] || [];
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    if (L < 1e-4 || !col.length) return false;
    this._camOrigin.set(ax, ay, az);
    this._camSeg = this._camSeg || new THREE.Vector3();
    this._camSeg.set(dx / L, dy / L, dz / L);
    this._raycaster.set(this._camOrigin, this._camSeg);
    this._raycaster.far = L + 0.5;
    return this._raycaster.intersectObjects(col, false).length > 0;
  }

  /* ---------------------------------------------------------- oclusión */

  /** v20: dibuja sólo los bloques de suelo/muro/calcomanías que pueden verse
      desde la cámara (ver visibility.js). Los tapados pasan a la capa 1: no
      se dibujan pero siguen proyectando sombra y chocando con la cámara. */
  _applyOcclusion(game) {
    const w = game.world, f = game.player.floor;
    const grp = this.floorGroups[f];
    if (!grp) return;
    if (!this._vis || this._vis.world !== w) { this._vis = new Visibility(w); this._visKey = ''; }
    if (grp !== this._visGrp) {
      this._visGrp = grp; this._visMeshes = []; this._visKey = ''; this._visOn = false;
      grp.traverse((o) => { if (o.isMesh && o.userData.cx != null) this._visMeshes.push(o); });
    }
    const on = this.occlusion && !game.intro;
    if (!on && this.props) this.props.root.visible = true;
    if (!on) {
      if (this._visOn) { for (const m of this._visMeshes) m.layers.set(0); for (const s of this._xVis || []) for (const m of s) m.layers.set(0); this._visOn = false; this._setFloraVis(null); }
      return;
    }
    const c = this.camera.position, now = performance.now();
    // M4.3b: velocidad de la cámara (para prever lo que va a asomar)
    const lc = this._visLastC || (this._visLastC = { x: c.x, z: c.z, t: now, vx: 0, vz: 0 });
    const ldt = (now - lc.t) / 1000;
    if (ldt > 0.03) {
      const k = Math.min(1, ldt * 4);
      lc.vx += ((c.x - lc.x) / ldt - lc.vx) * k; lc.vz += ((c.z - lc.z) / ldt - lc.vz) * k;
      if (Math.hypot(c.x - lc.x, c.z - lc.z) > 12) lc.vx = lc.vz = 0;   // teletransporte: no es velocidad
      lc.x = c.x; lc.z = c.z; lc.t = now;
    }
    const key = f + ':' + Math.floor(c.x / 2) + ':' + Math.floor(c.z / 2) + ':' + Math.round(c.y) + ':' + (w.version || 0) + ':' + Math.round(this.camera.far / 10);
    if (key !== this._visKey || !this._visOn || now - (this._visT || 0) > 600) {
      this._visKey = key; this._visT = now; this._visOn = true;
      // conservador: desde la cámara, desde 4 puntos a 3 u (cubre todo lo
      // que se ve hasta el próximo recálculo, que llega cada 2 u) y desde
      // donde estará la cámara dentro de 0,45 s
      const R = 3, ex = [{ x: c.x + R, z: c.z }, { x: c.x - R, z: c.z }, { x: c.x, z: c.z + R }, { x: c.x, z: c.z - R }];
      const sp = Math.hypot(lc.vx, lc.vz);
      if (sp > 1.5) { const ahead = Math.min(6, sp * 0.45); ex.push({ x: c.x + (lc.vx / sp) * ahead, z: c.z + (lc.vz / sp) * ahead }); }
      const v = this._vis.compute(f, c.x, c.y, c.z, this.camera.far, ex);
      this._visFloor = f;
      for (const m of this._visMeshes) {
        const {cx, cy, fronts05} = m.userData;
        const visible = v.chunkVisible(cx, cy) && (!fronts05 || fronts05.some(a => v.pointVisible(a.x,a.z)));
        m.layers.set(visible ? 0 : 1);
      }
      // Las instancias de copa y los dos lotes del Área tienen límites enormes.
      // No enviarlos a GPU cuando el trazado oculte hasta los bordes del claro.
      // El margen de dos metros se suma a la celda de seis que ya dilata Visibility.
      const area = w.blocks?.[4];
      if (f === FL.SURFACE && this.props && area) {
        this.props.root.visible = v.rectVisible(area.x0 - 2, area.y0 - 2, area.x0 + area.w + 2, area.y0 + area.h + 2);
      }
      this._visLast = v; this._visWorld = w;
      for (const m of this._xVis?.[f] || []) m.layers.set(v.chunkVisible(m.userData.cx, m.userData.cy) ? 0 : 1);
    }
    if (f === FL.SURFACE) this._setFloraVis(this._vis);
  }

  /** M3: mallas de la expansión que entran o salen con la carga dinámica. */
  _visAdd(meshes, f) {
    this._xVis = this._xVis || [new Set(), new Set()];
    // f7c4: sólo la visibilidad calculada para ESTE mundo (la del título no es la de la partida)
    const v = this._visOn && this._visFloor === f && this._visWorld === this.stream?.world ? this._visLast : null;
    for (const m of meshes) { this._xVis[f].add(m); if (v) m.layers.set(v.chunkVisible(m.userData.cx, m.userData.cy) ? 0 : 1); }
  }
  /** f7c4 (muros y suelo desaparecidos en el título): la oclusión pertenece a
      UN mundo. Al construir otro (partida → menú, menú → partida) se olvida
      entera y todo vuelve a la capa que se dibuja. Antes, las ruinas que se
      cargaban en la cinemática del menú tras una partida heredaban la
      visibilidad calculada en la partida (otro laberinto) y casi todas
      quedaban ocultas: arcos, cascotes y plantas flotando sin muros ni suelo. */
  _resetOcclusion() {
    for (const m of this._visMeshes || []) m.layers.set(0);
    for (const s of this._xVis || []) for (const m of s) m.layers.set(0);
    this._visOn = false; this._visLast = null; this._visWorld = null; this._visKey = '';
    this._visGrp = null; this._visMeshes = []; this._visLastC = null;
    this._setFloraVis(null);
  }
  _visRemove(meshes, f) { if (this._xVis) for (const m of meshes) this._xVis[f].delete(m); }

  /** f7c4 (vegetación y arcos flotando): en las Ruinas Exteriores la flora de
      los muros y el vestido del bioma (árboles, columnas, arcos…) se
      construyen a un bloque por fotograma, sin esperar a los muros y al suelo
      de la carga dinámica (presupuesto en ms). Tras un corte de plano o al
      avanzar deprisa flotaban en el aire hasta que llegaban los muros. Ahora
      un bloque de flora o de vestido sólo se enseña cuando TODO lo que pisa
      está construido. Se aplica cada fotograma, justo antes de dibujar. */
  _gateByStream(f) {
    const S = this.stream;
    if (!S?.cellKeys?.size || S.world !== this._builtWorld) return;
    let hidden = 0;
    const fl = this.wallFlora;
    if (fl && f === FL.SURFACE) {
      const C = fl.chunkSize;
      for (const [key, g] of fl.chunks) {
        const ix = key % fl.nx, iy = Math.floor(key / fl.nx);
        const ok = S.rectReady(f, ix * C, iy * C, (ix + 1) * C, (iy + 1) * C);
        if (!ok) { if (g.visible) { g.visible = false; g.userData.gated = true; } if (g.userData.gated) hidden++; }
        else if (g.userData.gated) {
          g.userData.gated = false;
          const v = this._visOn && this._visWorld === S.world ? this._visLast : null;
          g.visible = !v || v.rectVisible(ix * C, iy * C, (ix + 1) * C, (iy + 1) * C);
        }
      }
    }
    const bd = this.bioDress;
    if (bd?.chunks) for (const [, ch] of bd.chunks) {
      if (ch.f !== f || !ch.g.visible) continue;
      if (!S.rectReady(f, ch.ix * BIO_CHUNK, ch.iy * BIO_CHUNK, (ch.ix + 1) * BIO_CHUNK, (ch.iy + 1) * BIO_CHUNK)) { ch.g.visible = false; hidden++; }
    }
    S.stats.gated = hidden;
  }

  /** f7c4: reparte las luces lógicas encendidas (bengalas, fogata, lámparas
      del subsuelo, luces de compañeros/objetos) entre las ranuras físicas. Se
      eligen por influencia en lo que ve la cámara (intensidad × cercanía
      respecto a su alcance). El orden de las ranuras no importa: cada una
      copia posición, color, intensidad, alcance y caída. */
  _allocLights() {
    const S = this.lightSlots;
    if (!S) return;
    const c = this.camera.position, list = this._lightCands || (this._lightCands = []);
    list.length = 0;
    const add = (l) => {
      if (!l || !(l.intensity > 0.001)) return;
      const d = l.position.distanceTo(c), r = l.distance > 0 ? l.distance : 40;
      l.userData.score = l.intensity * Math.max(0.02, 1 - d / (r * 2.5));
      list.push(l);
    };
    for (const l of this.flarePool) add(l);
    add(this.fireLight);
    for (const l of this.lampLights || []) add(l);
    for (const l of this.g2?.lights || []) add(l);
    for (const q of this.lightRig?.pool || []) add(q.light);
    list.sort((a, b) => b.userData.score - a.userData.score);
    for (let i = 0; i < S.length; i++) {
      const s = S[i], l = list[i];
      if (!l) { s.intensity = 0; continue; }
      s.position.copy(l.position); s.color.copy(l.color);
      s.intensity = l.intensity; s.distance = l.distance; s.decay = l.decay;
    }
    this.lightStats = { lit: Math.min(list.length, S.length), wanted: list.length, slots: S.length };
  }

  /** Vegetación de los muros: oculta los bloques de flora tapados. */
  _setFloraVis(vis) {
    const fl = this.wallFlora;
    if (!fl) return;
    const CHF = fl.chunkSize;
    for (const [key, g] of fl.chunks) {
      if (!vis) { g.visible = true; fl.trim(g, null); continue; }
      const ix = key % fl.nx, iy = Math.floor(key / fl.nx);
      g.visible = vis.rectVisible(ix * CHF, iy * CHF, (ix + 1) * CHF, (iy + 1) * CHF);
      if (g.visible) fl.trim(g, vis);
    }
  }

  /* ---------------------------------------------------------- bucle */

  /** M4B: criatura sumergida en el agua del pantano (emboscada): se hunde poco a poco
   *  y sale al atacar. Sólo cambia el dibujo. */
  /** M6B-1: dirección al muro más cercano (el ciempiés se pega a él de día). */
  _wallDir(g) {
    if (g._wd && g._wdX === g.x && g._wdY === g.y) return g._wd;
    const w = this._builtWorld; let best = null, bd = 9;
    if (w) for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
      for (let r = 0.6; r < 3; r += 0.3) if (w.isBlocked?.(g.floor, Math.floor(g.x + cx * r), Math.floor(g.y + cy * r))) { if (r < bd) { bd = r; best = { x: cx, y: cy }; } break; }
    }
    g._wd = best; g._wdX = g.x; g._wdY = g.y;
    return best;
  }

  _sink(gv, m) {
    const want = gv.submerged ? 0.55 * (gv.V?.scale || 1) : 0;
    gv._sink = (gv._sink || 0) + (want - (gv._sink || 0)) * Math.min(1, (this._dt ?? 0.016) * 3);
    if (gv._sink > 0.005) m.root.position.y -= gv._sink;
  }

  /** C0: lo que miran los humanos (src/actorlife.js): el jugador, las
      amenazas despiertas cercanas, el fuego y quién habla. */
  _lifeCtx(game) {
    const p = game.player;
    const th = this._lifeThreats || (this._lifeThreats = []);
    th.length = 0;
    for (const o of game.grievers || []) {
      if (!o.active || o.dead || o.hp <= 0 || o.parked || o.floor !== p.floor) continue;
      if (Math.abs(o.x - p.x) + Math.abs(o.y - p.y) > 24) continue;
      if (o.state === 0 && !o.atk) continue;      // patrullando tranquilo: no se mira
      th.push(o);
    }
    const sp = this._lifeSpk || (this._lifeSpk = []);
    sp.length = 0;
    for (const v of game.camp?.vendors || []) if (v.sayT > 0) sp.push(v);
    setLifeContext({ player: p, threats: th, fire: game.camp?.fire || null, speakers: sp });
  }

  render(game) {
    this.surf?.tick();
    const w = game.world;
    if (w !== this._builtWorld) { this._buildLevel(w); this._builtWorld = w; }
    this._adaptResolution();

    const p = game.player;
    for (let f = 0; f < 2; f++) if (this.floorGroups[f]) this.floorGroups[f].visible = f === p.floor;

    // M3: carga dinámica de las Ruinas Exteriores (antes de la oclusión).
    // P-M4-1: también ANTES de la cámara. Tras un salto (escotilla,
    // reaparición, teletransporte) los bloques cercanos se construyen en este
    // mismo fotograma, y sus colisionadores tienen que existir cuando la
    // cámara comprueba los muros; si no, el primer fotograma podía quedar
    // detrás de un muro que aún no estaba cargado.
    if (!this.stream) this.stream = new SectorStream(this, { buildFloorGeoms, buildWallGeoms, buildDoorHalf, buildFlushPatch });
    this.stream.update(game, this._dt ?? 0.016);
    (this.g2 || (this.g2 = new S03Bridge(this))).sync(game);
    this.courts?.update(p,this._visOn && this._visFloor===p.floor ? this._vis:null);
    this.arcade?.update(p,this._dt ?? 0.016);
    if(this.arcade?.changed){this._visGrp=null;this.arcade.changed=false;}
    this._lifeCtx(game);
    this.props?.trees?.userData.refresh?.(p.x,p.y);
    this.props?.oficios?.update(p,game.dayFactor);
    this._updateCamera(game);
    if (this.charGroup.visible) this.charGroup.userData.gaze07?.(this.camera);
    this.props?.oficios?.visibility(this.camera);
    this._applyOcclusion(game);
    floorUniforms.uWallMask.value = this.wallMasks?.[p.floor] || null;
    floorUniforms.uMaskSize.value.set(w.W, w.H);
    // C0: corro de tierra pisada alrededor de la fogata del Área
    const cf = game.camp?.fire;
    floorUniforms.uCamp.value.set(cf?.x || 0, cf?.y || 0, 6.8, cf && p.floor === FL.SURFACE ? 1 : 0);
    windUniform.value = performance.now() * 0.001;
    if (this.wallFlora && p.floor === FL.SURFACE) this.wallFlora.update(this.camera.position);
    // M5B: capa de parkour (obstáculos, plataformas, cofres en alto, miradores, refugios)
    if (this._pkLayer !== (w.pk || null)) { this._pkLayer = w.pk || null; (this.pk3d || (this.pk3d = new Parkour3D(this))).setWorld(w, this.scene); }
    this.pk3d?.update(game, this._dt ?? 0.016, this.camera);
    // M6B-1: guaridas (huesos, arañazos, nidos) y alijos de los callejones
    if (w.pop) (this.fauna3d || (this.fauna3d = new Fauna3D(this))).update(game, this._dt ?? 0.016);
    // M6C: rastros del ecosistema (huellas, sangre, huesos, arañazos)
    if (w.pop && game.eco) (this.signs3d || (this.signs3d = new Signs3D(this))).update(game, this._dt ?? 0.016);
    // M4A: vestido de los biomas (los dos pisos)
    if (w.bio && this.bioDress?.world !== w) { this.bioDress?.dispose(); this.bioDress = new BiomeDress(w, this); }
    // EXP-01B: bajo tierra la luz del Bosque Hundido no sigue al día (no viene del sol)
    this.bioDress?.update(this.camera.position, p.floor, p.floor === FL.SURFACE && this._visOn ? this._vis : null, p.floor === FL.UNDER ? 0.9 : game.dayFactor ?? 1, this._dt ?? 0.016);
    if (!this.bioParts) this.bioParts = new BiomeParticles(this.scene, 140);
    {
      const tile = w.biomeAt(p.floor, p.x, p.y), B = BIOME_CATALOG[TILES[tile]?.biome];
      const under = p.floor === FL.UNDER, dayK = under ? 1 : (game.dayFactor ?? 1);
      const spec = !B?.particles || (under && !underOwn(tile)) || w.regionAt(p.floor, p.x, p.y) === 0 || game.intro ? null : dayK > 0.45 ? B.particles.day : B.particles.night;
      this.bioParts.update(this._dt ?? 0.016, this.camera.position, spec, (this.profile.bioParticles ?? 1) * (0.35 + 0.65 * this.fxAmb), w, p.floor);
    }
    if (this.herd && p.floor === FL.SURFACE) this.herd.update(this._dt ?? 0.016, p, this.camera.position, (x, y) => this._npcSeen(x, y));
    this._updateAtmosphere(game);
    this.g2?.frame(game, this._dt ?? 0.016); this.g2?.mood(game);
    this._updateDoors();
    this._updateIntroProps(game);
    this._syncEntities(game);
    // M7A: avisos de ataque (ámbar/rojo) y anillo del fijado
    (this.combatFx || (this.combatFx = new CombatFx3D(this.scene))).update(game, performance.now() * 0.001);
    (this.skillFx || (this.skillFx = new SkillFx3D(this.scene))).update(game, performance.now() * 0.001);   // M7B: habilidades
    this._syncNpc(game);
    this._syncCompanion(game);
    this._syncMates(game);
    this._updateCarriedLights(game);   // M6A (complemento): farol del jugador y de los compañeros
    this._syncEscape(game);
    this._updateUnderLamps(game);
    this._updateRain(game);
    this._gateByStream(p.floor);
    this._allocLights();

    this.renderer.clear();
    if (this.art04) this.art04.render(this, () => this.renderer.render(this.scene, this.camera));
    else this.renderer.render(this.scene, this.camera);
    // EXTRA: contadores del fotograma completo
    const ri = this.renderer.info.render, fi = this.frameInfo || (this.frameInfo = { calls: 0, tris: 0 });
    fi.calls = ri.calls; fi.tris = ri.triangles;
    this.onFrame05?.(this);
  }
}
