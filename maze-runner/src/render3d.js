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
import { T, FL, DIL, DOOR_THICK } from './world.js';
import { buildTextures, buildSprites } from './textures.js';
import { ITEM_DEFS } from './entities.js';
import { buildGladeProps, SHAFT_DEPTH } from './props3d.js';
import { GrieverModel } from './griever3d.js';
import { Viewmodel, makeWeapon } from './viewmodel.js';

const EYE_H = 1.65;
const UVS = 0.5; // 1 baldosa de textura cada 2 unidades: piedras más grandes, menos repetición

// atmósfera por bioma (colores en sRGB perceptual; se convierten al usarlos)
const ATM = [
  { fog: 0.0085, horizon: [0.74, 0.81, 0.83], top: [0.30, 0.52, 0.82], hemiGround: 0x4a4230 },
  { fog: 0.013, horizon: [0.64, 0.68, 0.68], top: [0.31, 0.46, 0.68], hemiGround: 0x3a3426 },
  { fog: 0.016, horizon: [0.56, 0.60, 0.64], top: [0.27, 0.38, 0.56], hemiGround: 0x30323a },
  { fog: 0.011, horizon: [0.82, 0.74, 0.60], top: [0.42, 0.56, 0.76], hemiGround: 0x5a4a32 },
  { fog: 0.05, horizon: [0.02, 0.025, 0.03], top: [0.02, 0.025, 0.03], hemiGround: 0x101012 },
];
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

/** Suelo (y=0) o, sólo en el subsuelo, techo a su altura real. La
    superficie es a cielo abierto, como el laberinto de la película. */
function buildFloorGeoms(world, floor, ceiling) {
  const W = world.W, H = world.H;
  const grid = world.grid[floor], biome = world.biome[floor], ceilH = world.ceilH[floor];
  const box = floor === FL.SURFACE && !ceiling ? world.decor?.box : null;
  const inBox = (x, y) => box && x >= box.x0 && x < box.x0 + box.size && y >= box.y0 && y < box.y0 + box.size;
  const builders = new Map();
  const get = (bio) => builders.get(bio) || (builders.set(bio, new QuadBuilder()), builders.get(bio));

  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const i = y * W + x;
      const t = grid[i];
      if (t === T.WALL || inBox(x, y)) { x++; continue; }
      const bio = biome[i];
      const isHatch = t === T.HATCH_DOWN || t === T.HATCH_UP;
      let x1 = x + 1;
      while (x1 < W) {
        const j = y * W + x1;
        const tj = grid[j];
        if (tj === T.WALL || inBox(x1, y) || biome[j] !== bio) break;
        if (ceiling && ceilH[j] !== ceilH[i]) break;
        const hatchJ = tj === T.HATCH_DOWN || tj === T.HATCH_UP;
        if (hatchJ !== isHatch) break;
        x1++;
      }
      const qb = get(bio);
      const [r, g, b] = isHatch && !ceiling ? HATCH_TINT : [1, 1, 1];
      const yy = ceiling ? (ceilH[i] || 54) / 16 : 0;
      qb.addFlatQuad(x, yy, y, x1, y + 1, ceiling ? -1 : 1, r, g, b);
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
const BASE = -0.3; // la base del muro baja del suelo: sin grietas de píxeles en la junta

function buildWallGeoms(world, floor) {
  const W = world.W, H = world.H;
  const grid = world.grid[floor], biome = world.biome[floor], wallH = world.wallH[floor];
  const builders = new Map();
  const get = (bio) => builders.get(bio) || (builders.set(bio, new QuadBuilder()), builders.get(bio));
  const isWall = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === T.WALL;
  const exposed = (x, y, dx, dy) => {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
    return grid[ny * W + nx] !== T.WALL;
  };
  const hOf = (i) => (wallH[i] || 54) / 16;

  // norte/sur: fusiona a lo largo de X dentro de cada fila
  for (const d of [DIRS[3], DIRS[2]]) {
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        const i = y * W + x;
        if (!isWall(x, y) || !exposed(x, y, d.dx, d.dy)) { x++; continue; }
        const bio = biome[i], h = hOf(i);
        let x1 = x + 1;
        while (x1 < W) {
          const j = y * W + x1;
          if (!isWall(x1, y) || !exposed(x1, y, d.dx, d.dy) || biome[j] !== bio || hOf(j) !== h) break;
          x1++;
        }
        const z = d.dy < 0 ? y : y + 1;
        get(bio).addWallQuad(x, BASE, z, x1, BASE, z, h - BASE, d.nx, 0, d.nz, x);
        x = x1;
      }
    }
  }
  // este/oeste: fusiona a lo largo de Y dentro de cada columna
  for (const d of [DIRS[1], DIRS[0]]) {
    for (let x = 0; x < W; x++) {
      let y = 0;
      while (y < H) {
        const i = y * W + x;
        if (!isWall(x, y) || !exposed(x, y, d.dx, d.dy)) { y++; continue; }
        const bio = biome[i], h = hOf(i);
        let y1 = y + 1;
        while (y1 < H) {
          const j = y1 * W + x;
          if (!isWall(x, y1) || !exposed(x, y1, d.dx, d.dy) || biome[j] !== bio || hOf(j) !== h) break;
          y1++;
        }
        const px = d.dx < 0 ? x : x + 1;
        get(bio).addWallQuad(px, BASE, y, px, BASE, y1, h - BASE, d.nx, 0, d.nz, y);
        y = y1;
      }
    }
  }
  // franjas entre muros de distinta altura (El Área 16.5u junto a un
  // sector de 9–12u): sin ellas se veía el cielo a través del muro alto.
  for (const d of DIRS) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isWall(x, y)) continue;
        const nx = x + d.dx, ny = y + d.dy;
        if (!isWall(nx, ny)) continue;
        const i = y * W + x, h = hOf(i), hn = hOf(ny * W + nx);
        if (hn >= h - 0.01) continue;
        const qb = get(biome[i]);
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
  return builders;
}

// hiedra/lianas: mucha en El Área y las Ruinas, algo en el bioma Clásico,
// nada en el metal Industrial ni en el subsuelo CRUEL.
const VINE_CHANCE = [0.22, 0.06, 0, 0.12, 0];
const VINE_TINT = [
  [0.8, 1, 0.68], [0.72, 0.95, 0.66], [1, 1, 1], [0.95, 0.88, 0.58], [1, 1, 1],
];
const VINE_DIRS = [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]];

function buildVineDecor(world, floor, rng) {
  const W = world.W, H = world.H;
  const grid = world.grid[floor], biome = world.biome[floor], wallH = world.wallH[floor];
  const qb = new QuadBuilder();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (grid[i] !== T.WALL) continue;
      const bio = biome[i];
      const chance = VINE_CHANCE[bio];
      if (chance <= 0) continue;
      const h = (wallH[i] || 54) / 16;
      for (const [dx, dy, nx, nz] of VINE_DIRS) {
        const nxp = x + dx, nyp = y + dy;
        if (nxp < 0 || nyp < 0 || nxp >= W || nyp >= H || grid[nyp * W + nxp] === T.WALL) continue;
        if (!rng.chance(chance)) continue;
        const [r, g, b] = VINE_TINT[bio];
        const width = 0.5 + rng.range(0, 0.4);
        const dropLen = Math.min(h - 0.2, 1.2 + rng.range(0, Math.max(2, h * 0.6)));
        const topY = h - rng.range(0, Math.max(0.1, h * 0.25));
        const cx = x + 0.5 + dx * 0.5 - nz * rng.range(-0.3, 0.3);
        const cz = y + 0.5 + dy * 0.5 + nx * rng.range(-0.3, 0.3);
        const ox = nx * 0.06, oz = nz * 0.06;
        const tx = -nz, tz = nx;
        const ax = cx - tx * width / 2 + ox, az = cz - tz * width / 2 + oz;
        const bx = cx + tx * width / 2 + ox, bz = cz + tz * width / 2 + oz;
        qb.addDecalQuad(ax, topY - dropLen, az, bx, topY - dropLen, bz, dropLen, nx, 0, nz, r, g, b);
      }
    }
  }
  return qb.toGeometry();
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

function makeSkyDome() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Color(1, 0.94, 0.82) },
      sunAmt: { value: 1 },
      moonAmt: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; uniform float moonAmt; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(h, 0.5));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunCol * (pow(s, 1200.0) * 8.0 + pow(s, 14.0) * 0.28) * sunAmt;
        // noche: luna llena y estrellas sobre el Laberinto
        float m = max(dot(d, normalize(vec3(-0.35, 0.82, 0.45))), 0.0);
        col += vec3(0.75, 0.82, 1.0) * (smoothstep(0.9993, 0.9996, m) * 1.6 + pow(m, 40.0) * 0.12) * moonAmt;
        float st = step(0.9965, hash(floor(d * 260.0))) * smoothstep(0.05, 0.4, d.y);
        col += vec3(st) * 0.9 * moonAmt;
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

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;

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

    this._buildMaterials();
    this._buildLights();

    this.mode = 'arms'; // 'arms' | 'third' | 'first'
    this.charGroup = this._buildCharacter();
    this.charGroup.visible = false;
    this.scene.add(this.charGroup);
    this.viewmodel = new Viewmodel();

    this._builtWorld = null;
    this.floorGroups = [null, null];
    this.camColliders = [[], []];
    this.doorAnims = [];
    this.props = null;
    this._lidOpen = 0;

    this.entitySprites = new Map();
    this.beaconSprite = null;
    this.flarePool = [];
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffac55, 0, 14, 1.6);
      this.scene.add(pl);
      this.flarePool.push(pl);
    }
    // una sola luz para la fogata y para la luz roja del pozo en la intro
    this.fireLight = new THREE.PointLight(0xff9a4a, 0, 24, 1.5);
    this.scene.add(this.fireLight);

    this._raycaster = new THREE.Raycaster();
    this._camFwd = new THREE.Vector3();
    this._camOrigin = new THREE.Vector3();
    this._tmpCol = new THREE.Color();

    this.quality = 1;
    this.dynScale = 1;
    this.shadowsAuto = true;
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
    this.vineMat = new THREE.MeshLambertMaterial({
      map: this._vineTexture(), vertexColors: true,
      transparent: true, alphaTest: 0.3, side: THREE.DoubleSide,
      // la liana va pegada al muro: el desplazamiento de profundidad evita
      // el parpadeo (z-fighting) que se veía de lejos
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  }

  _vineTexture() {
    const w = 64, h = 192;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#3c5a2a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    for (let y = 6; y <= h; y += 6) ctx.lineTo(w / 2 + Math.sin(y * 0.25) * 6, y);
    ctx.stroke();
    const leafColors = ['#4c7a34', '#5c8f3e', '#3f6628', '#689a46', '#557f37'];
    for (let y = 4; y < h; y += 7) {
      const lx = w / 2 + Math.sin(y * 0.25) * 6;
      for (const side of [-1, 1]) {
        if (Math.random() < 0.25) continue;
        ctx.fillStyle = leafColors[(Math.random() * leafColors.length) | 0];
        ctx.save();
        ctx.translate(lx + side * (7 + Math.random() * 6), y + Math.random() * 4);
        ctx.rotate(side * (0.4 + Math.random() * 0.5));
        ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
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
    this.scene.add(this.sun);

    this.flashTarget = new THREE.Object3D();
    this.flashTarget.position.set(0, 0, -1);
    this.camera.add(this.flashTarget);
    this.flash = new THREE.SpotLight(0xfff0cf, 0, 60, 0.5, 0.55, 1.3);
    this.flash.target = this.flashTarget;
    this.camera.add(this.flash);
    this.scene.add(this.camera);
  }

  /* --- personaje en tercera persona (sin modelo importado: piezas con
     ropa pintada en canvas; el arma va en la mano derecha) --- */

  _charCanvasTex(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    draw(ctx, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }

  _limb(pivotX, pivotY, pivotZ, geo, mat, length) {
    const pivot = new THREE.Object3D();
    pivot.position.set(pivotX, pivotY, pivotZ);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = -length / 2;
    pivot.add(mesh);
    return pivot;
  }

  _buildCharacter() {
    const g = new THREE.Group();
    const jacketTex = this._charCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = '#4a5340'; ctx.fillRect(0, 0, s, s * 0.62);
      ctx.fillStyle = '#39402f'; ctx.fillRect(0, s * 0.62, s, s * 0.1);
      ctx.fillStyle = '#5c6b4a'; ctx.fillRect(0, s * 0.72, s, s * 0.28);
      ctx.strokeStyle = 'rgba(20,22,16,0.55)'; ctx.lineWidth = Math.max(1, s * 0.012);
      ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s * 0.62); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(s * 0.5, s * (0.08 + i * 0.1), Math.max(1, s * 0.012), 0, Math.PI * 2);
        ctx.fillStyle = '#1c1e18'; ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 160; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 1.5, 1.5);
    });
    const jacket = new THREE.MeshStandardMaterial({ map: jacketTex, roughness: 0.9 });
    const pantsTex = this._charCanvasTex(64, (ctx, s) => {
      ctx.fillStyle = '#332e28'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4);
    });
    const pants = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.95 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc89468, roughness: 0.85 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a241c, roughness: 0.9 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.26), jacket);
    torso.position.y = 1.08;
    const faceTex = this._charCanvasTex(64, (ctx, s) => {
      ctx.fillStyle = '#c89468'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#241f18';
      ctx.beginPath(); ctx.ellipse(s * 0.33, s * 0.46, s * 0.09, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 0.67, s * 0.46, s * 0.09, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#17130e';
      ctx.fillRect(s * 0.26, s * 0.3, s * 0.16, s * 0.045);
      ctx.fillRect(s * 0.58, s * 0.3, s * 0.16, s * 0.045);
      ctx.strokeStyle = 'rgba(30,18,10,0.65)'; ctx.lineWidth = s * 0.035; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 0.4, s * 0.72); ctx.lineTo(s * 0.6, s * 0.72); ctx.stroke();
    });
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.85 });
    // caras de BoxGeometry: +X,-X,+Y,-Y,+Z,-Z — +Z es "adelante" (medido)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), [skin, skin, hairMat, skin, faceMat, skin]);
    head.position.y = 1.56;
    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), hairMat);
    hairCap.position.y = 1.75;
    const packTex = this._charCanvasTex(96, (ctx, s) => {
      ctx.fillStyle = '#5c4a30'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#4a3b26'; ctx.fillRect(s * 0.1, s * 0.55, s * 0.8, s * 0.35);
      ctx.strokeStyle = '#2e2515'; ctx.lineWidth = s * 0.03;
      ctx.beginPath(); ctx.moveTo(s * 0.22, 0); ctx.lineTo(s * 0.22, s); ctx.moveTo(s * 0.78, 0); ctx.lineTo(s * 0.78, s); ctx.stroke();
    });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.18), new THREE.MeshStandardMaterial({ map: packTex, roughness: 0.95 }));
    bag.position.set(0, 1.1, -0.22);
    bag.visible = false;

    const armGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.5, 8);
    const legGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.58, 8);
    const armL = this._limb(0.27, 1.32, 0, armGeo, jacket, 0.5);
    const armR = this._limb(-0.27, 1.32, 0, armGeo, jacket, 0.5);
    const legL = this._limb(0.13, 0.82, 0, legGeo, pants, 0.58);
    const legR = this._limb(-0.13, 0.82, 0, legGeo, pants, 0.58);
    for (const leg of [legL, legR]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.22), boot);
      b.position.set(0, -0.34, 0.03); leg.children[0].add(b);
    }
    for (const arm of [armL, armR]) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skin);
      h.position.y = -0.28; arm.children[0].add(h);
    }
    // armas en la mano derecha (giradas para apuntar hacia delante, +Z)
    const weapons = {};
    for (const kind of ['machete', 'spear']) {
      const outer = new THREE.Group();
      outer.position.set(0, -0.53, 0.04);
      outer.rotation.y = Math.PI;
      const w = makeWeapon(kind);
      w.rotation.x = kind === 'machete' ? 0.5 : 0;
      outer.add(w);
      outer.visible = false;
      armR.add(outer);
      weapons[kind] = outer;
    }

    g.add(torso, head, hairCap, bag, armL, armR, legL, legR);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    Object.assign(g.userData, { armL, armR, legL, legR, bag, weapons });
    return g;
  }

  _animateCharacter(p) {
    const g = this.charGroup;
    const u = g.userData;
    const walking = p.moving;
    const amp = p.running ? 0.75 : 0.45;
    const ph = walking ? p.bob : 0;
    const swing = Math.sin(ph) * amp;
    u.legL.rotation.x = swing;
    u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 0.85;
    u.armR.rotation.x = swing * 0.85;
    u.bag.visible = !!p.hasBackpack;
    for (const [k, w] of Object.entries(u.weapons)) w.visible = p.weapon === k;
    if (p.attackT >= 0) {
      const k = Math.sin(Math.min(1, p.attackT / 0.35) * Math.PI);
      u.armR.rotation.x = -1.6 * k;
    }
    const bobY = walking ? Math.abs(Math.sin(ph)) * (p.running ? 0.06 : 0.035) : Math.sin(ph * 0.4) * 0.01;
    g.position.y = Math.max(0, bobY);
    g.rotation.z = walking ? Math.sin(ph) * (p.running ? 0.05 : 0.03) : 0;
    g.rotation.x = walking ? (p.running ? 0.1 : 0.04) : 0;
  }

  /* ---------------------------------------------------------- API pública */

  resize(cssW, cssH, quality = 1) {
    this._cssW = Math.max(1, cssW || 360);
    this._cssH = Math.max(1, cssH || 200);
    this.quality = Math.max(0.4, Math.min(1, quality || 1));
    this._applyPixelRatio();
    const aspect = this._cssW / this._cssH;
    this.camera.aspect = aspect;
    // FOV vertical derivado de un horizontal estable (sin ojo de pez)
    const vFov = 2 * Math.atan(Math.tan(this.targetHFov / 2) / aspect);
    this.camera.fov = Math.max(50, Math.min(92, vFov * 180 / Math.PI));
    this.camera.updateProjectionMatrix();
    this.viewmodel.setAspect(aspect);
    this._applyShadows();
  }

  _applyPixelRatio() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(Math.max(0.5, dpr * this.quality * this.dynScale));
    this.renderer.setSize(this._cssW, this._cssH, false);
  }

  _applyShadows() {
    const on = this.quality >= 0.8 && this.shadowsAuto;
    if (this.sun.castShadow !== on) this.sun.castShadow = on;
    const ms = this.quality >= 0.95 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== ms) {
      this.sun.shadow.mapSize.set(ms, ms);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
  }

  /** Resolución dinámica: si los fps caen, baja la densidad de píxeles (y en
      último extremo las sombras); si sobran, la vuelve a subir. */
  _adaptResolution() {
    const now = performance.now();
    const dt = this._lastT ? now - this._lastT : 16;
    this._lastT = now;
    this._dt = Math.min(0.1, dt / 1000);
    if (dt <= 0 || dt > 250) return;
    this._fpsAcc += dt; this._fpsN++;
    if (this._fpsAcc < 2500) return;
    const fps = (1000 * this._fpsN) / this._fpsAcc;
    this._fpsAcc = 0; this._fpsN = 0;
    let s = this.dynScale;
    if (fps < 38 && s > 0.55) s = Math.max(0.55, s - 0.12);
    else if (fps > 56 && s < 1) s = Math.min(1, s + 0.08);
    if (s !== this.dynScale) { this.dynScale = s; this._applyPixelRatio(); }
    if (fps < 26 && this.dynScale <= 0.55 && this.shadowsAuto) { this.shadowsAuto = false; this._applyShadows(); }
  }

  setCameraMode(mode) {
    this.mode = ['arms', 'third', 'first'].includes(mode) ? mode : 'arms';
    this.charGroup.visible = this.mode === 'third';
  }

  toggleCameraMode() {
    const order = ['arms', 'third', 'first'];
    this.setCameraMode(order[(order.indexOf(this.mode) + 1) % order.length]);
    return this.mode;
  }

  /* ---------------------------------------------------------- nivel */

  _disposeGroup(grp) {
    if (!grp) return;
    grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.scene.remove(grp);
  }

  _buildLevel(world) {
    for (let f = 0; f < 2; f++) { this._disposeGroup(this.floorGroups[f]); this.floorGroups[f] = null; }
    this.doorAnims = [];
    this.camColliders = [[], []];
    this.props = null;
    for (const [, s] of this.entitySprites) { this.scene.remove(s); s.material.dispose(); }
    this.entitySprites.clear();

    for (let f = 0; f < 2; f++) {
      const grp = new THREE.Group();
      grp.visible = false;

      for (const [bio, qb] of buildFloorGeoms(world, f, false)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        const m = new THREE.Mesh(geo, this.floorMat[bio]);
        m.receiveShadow = true;
        grp.add(m);
      }
      if (f === FL.UNDER) {
        for (const [bio, qb] of buildFloorGeoms(world, f, true)) {
          const geo = qb.toGeometry(); if (!geo) continue;
          grp.add(new THREE.Mesh(geo, this.ceilMat[bio]));
        }
      }
      for (const [bio, qb] of buildWallGeoms(world, f)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        const m = new THREE.Mesh(geo, this.wallMat[bio]);
        m.castShadow = true; m.receiveShadow = true;
        grp.add(m);
        this.camColliders[f].push(m);
      }
      const vineGeo = buildVineDecor(world, f, world.rng);
      if (vineGeo) { const vm = new THREE.Mesh(vineGeo, this.vineMat); vm.receiveShadow = true; grp.add(vm); }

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
        this.props = buildGladeProps(world);
        grp.add(this.props.root);
        this.camColliders[f].push(...this.props.colliders);
      }

      this.scene.add(grp);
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
    for (const gv of game.grievers || []) {
      const far = Math.hypot(gv.x - p.x, gv.y - p.y) > 95;
      const hidden = gv.floor !== f || gv.dormant || (gv.dead && gv.deadT > 2.4) || far;
      let m = this.gModels.get(gv);
      if (hidden) { if (m) m.root.visible = false; if (m) gSeen.add(gv); continue; }
      if (!m) { m = new GrieverModel(); this.scene.add(m.root); this.gModels.set(gv, m); }
      gSeen.add(gv);
      m.root.visible = true;
      m.update(gv, now, this._dt || 0.016);
    }
    for (const [key, m] of this.gModels) {
      if (!gSeen.has(key) || !(game.grievers || []).includes(key)) { this.scene.remove(m.root); m.dispose(); this.gModels.delete(key); }
    }
    for (const it of game.items || []) {
      if (it.taken) continue;
      const tex = this.spriteTex[it.type];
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
      s.visible = fl.floor === f;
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
    }

    for (const [key, s] of this.entitySprites) {
      if (!seen.has(key)) { this.scene.remove(s); s.material.dispose(); this.entitySprites.delete(key); }
    }

    let fi = 0;
    for (const fl of game.flares || []) {
      if (fl.floor !== f || fi >= this.flarePool.length) continue;
      const pl = this.flarePool[fi++];
      pl.position.set(fl.x, 0.5, fl.y);
      pl.intensity = Math.max(0, fl.intensity || 0) * 14;
    }
    for (; fi < this.flarePool.length; fi++) this.flarePool[fi].intensity = 0;
  }

  /* ---------------------------------------------------------- cámara */

  _updateCamera(game) {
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
    const eyeH = this._eyeY;

    if (this.mode !== 'third') {
      this.camera.position.set(p.x, eyeH + bob, p.y);
      // -π/2 extra: con sólo -p.dir la vista quedaba 90° girada respecto a
      // la dirección real de movimiento (medido en vivo)
      this.camera.rotation.y = -p.dir - Math.PI / 2;
      this.camera.rotation.x = p.pitch;
      this.charGroup.visible = false;
      return;
    }

    this.charGroup.visible = true;
    this.charGroup.position.set(p.x, 0, p.y);
    this.charGroup.rotation.y = -p.dir + Math.PI / 2;
    this._animateCharacter(p);

    const ceilMargin = localCeil - 0.2;
    const camDist = 4.2, camHeight = Math.min(2.4, ceilMargin);
    const wantX = p.x - dirX * camDist * Math.cos(p.pitch * 0.5);
    const wantZ = p.y - dirZ * camDist * Math.cos(p.pitch * 0.5);
    const wantY = camHeight - p.pitch * 2.2;
    const originY = Math.min(1.2, ceilMargin);
    this._camFwd.set(wantX - p.x, wantY - originY, wantZ - p.y);
    const dist = this._camFwd.length();
    this._camFwd.normalize();
    this._camOrigin.set(p.x, originY, p.y);
    this._raycaster.set(this._camOrigin, this._camFwd);
    this._raycaster.far = dist;
    const hits = this._raycaster.intersectObjects(this.camColliders[p.floor] || [], false);
    let finalDist = dist;
    if (hits.length) finalDist = Math.max(0.6, hits[0].distance - 0.3);
    const camY = Math.min(originY + this._camFwd.y * finalDist, ceilMargin);
    this.camera.position.set(p.x + this._camFwd.x * finalDist, camY, p.y + this._camFwd.z * finalDist);
    const lx = p.x + dirX * 2 - this.camera.position.x;
    const ly = eyeH - this.camera.position.y;
    const lz = p.y + dirZ * 2 - this.camera.position.z;
    this.camera.rotation.y = Math.atan2(lx, lz) + Math.PI;
    this.camera.rotation.x = Math.atan2(ly, Math.hypot(lx, lz));
  }

  /* ---------------------------------------------------------- luz, cielo, niebla */

  _setSRGB(color, rgb) { color.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace); }

  _updateAtmosphere(game) {
    const p = game.player, w = game.world, f = p.floor;
    const under = f === FL.UNDER;
    const bio = w.biomeAt(f, p.x, p.y);
    const a = ATM[under ? 4 : bio];
    const day = under ? 0 : (game.dayFactor ?? 1);
    const dayK = Math.max(0, Math.min(1, (day - 0.18) / 0.82));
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
    // transición suave al cambiar de bioma
    const lerpK = Math.min(1, this._dt * 2.5);
    for (let i = 0; i < 3; i++) this._fogCol[i] += (horizon[i] - this._fogCol[i]) * lerpK;
    const targetDen = a.fog * (under ? 1 : 1 + 0.7 * (1 - dayK));
    this._fogDen += (targetDen - this._fogDen) * lerpK;
    this._setSRGB(this.fogObj.color, this._fogCol);
    this.fogObj.density = this._fogDen;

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
      this._setSRGB(u.sunCol.value, mix3([1, 0.95, 0.84], [1, 0.6, 0.3], smooth(0.75, 1, sunT)));
    }
    const tx = Math.round(p.x), tz = Math.round(p.y);
    this.sunTarget.position.set(tx, 0, tz);
    const lx = sdx + (-0.35 - sdx) * moonK, ly = sdy + (0.82 - sdy) * moonK, lz = sdz + (0.45 - sdz) * moonK;
    this.sun.position.set(tx + lx * 150, ly * 150, tz + lz * 150);
    const sunCol = mix3([1, 0.95, 0.86], [1, 0.62, 0.36], smooth(0.75, 1, sunT));
    this._setSRGB(this.sun.color, mix3(sunCol, [0.55, 0.68, 1], moonK));
    this.sun.intensity = under ? 0 : (5.2 * dayK + 1.25 * moonK) * introK;

    this._setSRGB(this.hemi.color, mix3([0.34, 0.42, 0.62], top.map((c) => Math.min(1, c * 1.4 + 0.25)), dayK));
    this.hemi.groundColor.setHex(a.hemiGround);
    this.hemi.intensity = (under ? 0.9 : 0.75 + 1.65 * dayK) * adaptMul * introK;

    const flashOn = p.flashOn && p.battery > 0 && !game.intro;
    this.flash.intensity = flashOn ? 18 : 0;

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
    const speed = intro ? 4 : 0.7;
    this._lidOpen += Math.max(-speed * this._dt, Math.min(speed * this._dt, target - this._lidOpen));
    const ang = this._lidOpen * 1.9;
    box.lidL.rotation.z = ang;
    box.lidR.rotation.z = -ang;
    box.shaft.visible = !!intro;
    box.cage.visible = !!intro;
    if (intro) box.cage.position.y = this.camera.position.y - EYE_H - 0.08;
  }

  /* ---------------------------------------------------------- bucle */

  render(game) {
    const w = game.world;
    if (w !== this._builtWorld) { this._buildLevel(w); this._builtWorld = w; }
    this._adaptResolution();

    const p = game.player;
    for (let f = 0; f < 2; f++) if (this.floorGroups[f]) this.floorGroups[f].visible = f === p.floor;

    this._updateCamera(game);
    this._updateAtmosphere(game);
    this._updateDoors();
    this._updateIntroProps(game);
    this._syncEntities(game);

    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.mode === 'arms' && !game.intro) {
      this.viewmodel.update(game);
      this.viewmodel.render(this.renderer);
    }
  }
}
