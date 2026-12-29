/* =============================================================
   Maze Runner Mobile — Vida en los muros (v12)

   Los muros del Laberinto llevan siglos al aire libre. Tres capas de
   calcomanías pegadas a las caras de los muros, todas en una sola malla
   por capa (pocas llamadas de dibujo):
   · Manchas de humedad/moho: regueros oscuros que bajan desde la
     coronación del muro, donde el agua de lluvia escurre siempre igual.
   · Musgo en la base: franja verde irregular donde el muro toca la
     tierra húmeda.
   · Lianas/hiedra: cortinas de tallos con hojas de hiedra de verdad
     (tres lóbulos, nervios, luz y sombra), que cuelgan desde arriba y se
     deshilachan al final. Abundan en El Área y las Ruinas.
   ============================================================= */

import { TILES } from './data/biomes.js';
import * as THREE from '../vendor/three.module.js';
import { T } from './world.js';
import { makeRng } from './rng.js';
import { VIS_CHUNK } from './visibility.js';
import { windUniform } from './wallflora3d.js';

const DIRS = [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]];
// por bioma: GLADE, Clásico, Industrial, Ruinas, CRUEL
const VINE = [0.28, 0.08, 0.0, 0.16, 0, 0.42];   // M3: [5] = Ruinas verdes
const STAIN = [0.07, 0.1, 0.12, 0.1, 0.05, 0.08];
const MOSS = [0.22, 0.14, 0.02, 0.2, 0.0, 0.34];
const STAIN_TINT = [[0.13, 0.16, 0.1], [0.14, 0.15, 0.12], [0.36, 0.16, 0.06], [0.16, 0.14, 0.09], [0.1, 0.1, 0.11], [0.12, 0.17, 0.09]];
// M4A: los tipos de suelo nuevos (6..9) toman sus valores del catálogo
for (const t of TILES) if (t.id >= VINE.length) {
  VINE[t.id] = t.decor.vine; STAIN[t.id] = t.decor.stain; MOSS[t.id] = t.decor.moss;
  STAIN_TINT[t.id] = t.decor.stainTint || [0.12, 0.15, 0.09];
}

function canvasTex(w, h, draw, wrap = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Hoja de hiedra: tres lóbulos, degradado, nervios y borde oscuro. */
function ivyLeaf(g, x, y, s, rot, hue) {
  g.save();
  g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.beginPath();
  g.moveTo(0, 6);
  g.bezierCurveTo(-4, 5, -9, 2, -10, -2);
  g.bezierCurveTo(-8, -3, -6, -2, -5, -3);
  g.bezierCurveTo(-6, -7, -3, -10, 0, -12);
  g.bezierCurveTo(3, -10, 6, -7, 5, -3);
  g.bezierCurveTo(6, -2, 8, -3, 10, -2);
  g.bezierCurveTo(9, 2, 4, 5, 0, 6);
  g.closePath();
  const L = 26 + Math.random() * 16;
  const grd = g.createLinearGradient(-8, -10, 8, 6);
  grd.addColorStop(0, `hsl(${hue + 6},36%,${L + 10}%)`);   // EXP-01C §9: menos saturado
  grd.addColorStop(1, `hsl(${hue - 6},40%,${L - 7}%)`);
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = `hsla(${hue - 10},55%,${L - 14}%,0.9)`;
  g.lineWidth = 0.8; g.stroke();
  // nervios
  g.strokeStyle = `hsla(${hue + 20},35%,${L + 22}%,0.55)`;
  g.lineWidth = 0.55;
  g.beginPath(); g.moveTo(0, 5); g.lineTo(0, -10); g.moveTo(0, 1); g.lineTo(-7, -2); g.moveTo(0, 1); g.lineTo(7, -2); g.stroke();
  g.restore();
}

/** Atlas de lianas: 6 tallos que bajan, repetible en vertical. */
function vineTexture() {
  return canvasTex(512, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const strands = 6;
    for (let k = 0; k < strands; k++) {
      const cx = (k + 0.5) * (W / strands);
      const amp = 6 + Math.random() * 10, ph = Math.random() * 6.28, cyc = 1 + ((Math.random() * 2) | 0);
      const X = (y) => cx + Math.sin((y / H) * Math.PI * 2 * cyc + ph) * amp;
      // tallo leñoso, con un segundo tallo fino entrelazado
      for (const [lw, col, off] of [[3.4, '#3b3020', 0], [1.6, '#4d5a2a', 5]]) {
        g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
        g.beginPath();
        for (let y = -4; y <= H + 4; y += 4) {
          const x = X(y) + Math.sin(y * 0.07 + off) * off * 0.6;
          if (y === -4) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // hojas a ambos lados (y repetidas arriba/abajo para que encaje al repetir)
      const hue = 88 + Math.random() * 22;
      for (let y = 0; y < H; y += 9 + Math.random() * 6) {
        for (const side of [-1, 1]) {
          if (Math.random() < 0.18) continue;
          const lx = X(y) + side * (6 + Math.random() * 9), ly = y + Math.random() * 5;
          const s = 0.75 + Math.random() * 0.7;
          const r = side * (0.6 + Math.random() * 0.9) + Math.PI;
          for (const dy of [0, -H, H]) ivyLeaf(g, lx, ly + dy, s, r, hue);
        }
      }
    }
  });
}

/** Regueros de humedad/moho: más intensos arriba, con chorretones. */
function stainTexture() {
  return canvasTex(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * W;
      const len = H * (0.25 + Math.random() * 0.75);
      const w = 2 + Math.random() * 12;
      const a = 0.05 + Math.random() * 0.13;
      const grd = g.createLinearGradient(0, 0, 0, len);
      grd.addColorStop(0, `rgba(255,255,255,${a * 1.8})`);
      grd.addColorStop(0.6, `rgba(255,255,255,${a})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(x - w / 2, 0);
      for (let y = 0; y <= len; y += 8) g.lineTo(x - w / 2 + Math.sin(y * 0.05 + i) * 1.5, y);
      g.lineTo(x, len + 6);
      for (let y = len; y >= 0; y -= 8) g.lineTo(x + w / 2 + Math.sin(y * 0.05 + i) * 1.5, y);
      g.closePath(); g.fill();
    }
    // banda superior saturada (donde el agua se acumula)
    const top = g.createLinearGradient(0, 0, 0, H * 0.18);
    top.addColorStop(0, 'rgba(255,255,255,0.5)'); top.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = top; g.fillRect(0, 0, W, H * 0.18);
  });
}

/** Musgo de la base: manchas densas abajo, borde superior irregular. */
function mossTexture() {
  return canvasTex(256, 128, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * W;
      const y = H - Math.pow(Math.random(), 1.7) * H * (0.55 + 0.45 * Math.abs(Math.sin(x * 0.03) * Math.sin(x * 0.011 + 1)));
      const r = 1 + Math.random() * 3.2;
      const l = 18 + Math.random() * 22;
      // EXP-01C §9: verde oliva apagado (antes 40–65 % de saturación: al sol y con ACES se leía como un seto de neón)
      g.fillStyle = `hsla(${70 + Math.random() * 24},${20 + Math.random() * 16}%,${l * 0.85}%,${0.55 + Math.random() * 0.45})`;
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      if (x < 6) { g.beginPath(); g.arc(x + W, y, r, 0, 6.283); g.fill(); }
      if (x > W - 6) { g.beginPath(); g.arc(x - W, y, r, 0, 6.283); g.fill(); }
    }
    // brotes claros
    for (let i = 0; i < 240; i++) {
      g.fillStyle = `hsla(${66 + Math.random() * 20},32%,${34 + Math.random() * 12}%,0.8)`;
      g.fillRect(Math.random() * W, H - Math.random() * H * 0.6, 1, 1 + Math.random() * 2);
    }
  });
}

class DecalBuilder {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; }
  /** Rectángulo pegado a una cara de muro: base a..b a la altura y0, alto h. */
  add(ax, az, bx, bz, y0, h, nx, nz, u0, u1, v0, v1, cTop, cBot) {
    const ux = bx - ax, uz = bz - az;
    if (-uz * nx + ux * nz < 0) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; [u0, u1] = [u1, u0]; }
    const P = [[ax, y0, az], [bx, y0, bz], [bx, y0 + h, bz], [ax, y0 + h, az]];
    const U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const C = [cBot, cBot, cTop, cTop];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...P[i]); this.nrm.push(nx, 0, nz); this.uv.push(...U[i]); this.col.push(...C[i]);
    }
  }
  toGeometry() {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4));
    return g;
  }
}

/* EXP-01C §9 · las cortinas de lianas se mecen con el viento, ancladas a la
   coronación del muro: el alfa del vértice vale 1 arriba y 0,25 abajo, así
   que (1 − alfa) mide lo lejos que está la punta del anclaje. La punta se
   separa un poco del muro y oscila a lo largo de él, con fase según el
   sitio (cada cortina a su ritmo). Coste: unas operaciones por vértice. */
function swayVine(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        float k = clamp((1.0 - color.a) / 0.75, 0.0, 1.0); k *= k;
        float ph = uWind * 1.3 + position.x * 0.37 + position.z * 0.29;
        float sw = sin(ph) * 0.6 + sin(ph * 2.3 + 1.7) * 0.4;
        vec3 along = normalize(vec3(-normal.z, 0.0, normal.x) + 1e-5);
        transformed += normal * k * (0.018 + 0.015 * sw) + along * k * 0.045 * sw;
      }`);
  };
  m.customProgramCacheKey = () => 'mz-vine-sway';
  return m;
}

let MATS = null;
export function wallDecorMaterials() {
  if (MATS) return MATS;
  const common = { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true };
  MATS = {
    vine: swayVine(new THREE.MeshLambertMaterial({ ...common, map: vineTexture(), transparent: false, alphaTest: 0.45, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
    stain: new THREE.MeshLambertMaterial({ ...common, map: stainTexture(), transparent: true, depthWrite: false, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    moss: new THREE.MeshLambertMaterial({ ...common, map: mossTexture(), transparent: false, alphaTest: 0.5, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  return MATS;
}

/** Calcomanías de un piso del mundo. Devuelve mallas listas para añadir. */
export function buildWallDecor(world, floor, opts = {}) {
  const W = world.W, H = world.H;
  const grid = world.grid[floor], biome = world.biome[floor], wallH = world.wallH[floor];
  // M3: `rect` limita el recorrido (la Región 1, o un bloque de la expansión);
  // `clip` trata lo de fuera del rectángulo como si no existiera (así la
  // Región 1 recibe exactamente las mismas calcomanías que antes de crecer el
  // mundo); `seed` da a cada bloque su propia secuencia, independiente del orden de carga.
  const R = opts.rect || { x0: 0, y0: 0, x1: W, y1: H };
  const clip = !!opts.clip;
  const rng = makeRng(opts.seed != null ? opts.seed >>> 0 : (world.seed ^ 0x5eed1e5 ^ (floor * 7919)) >>> 0);
  // v20: por bloques (como los muros) para que la oclusión y el frustum los descarten
  const CH = VIS_CHUNK, chunks = new Map();
  let vines, stains, moss;
  const useChunk = (x, y) => {
    const k = ((x / CH) | 0) + ':' + ((y / CH) | 0);
    let c = chunks.get(k);
    if (!c) { c = { k, cx: (x / CH) | 0, cy: (y / CH) | 0, vines: new DecalBuilder(), stains: new DecalBuilder(), moss: new DecalBuilder() }; chunks.set(k, c); }
    vines = c.vines; stains = c.stains; moss = c.moss;
  };
  const isWall = clip
    ? (x, y) => x >= R.x0 && y >= R.y0 && x < R.x1 && y < R.y1 && grid[y * W + x] === T.WALL
    : (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === T.WALL;
  // cuántas celdas seguidas de cara de muro libre hay a lo largo de la tangente
  const span = (x, y, dx, dy, tx, ty, max) => {
    let n = 0;
    for (let k = 1; k <= max; k++) {
      const cx = x + tx * k, cy = y + ty * k;
      if (!isWall(cx, cy) || isWall(cx + dx, cy + dy)) break;
      n++;
    }
    return n;
  };
  for (let y = R.y0; y < R.y1; y++) {
    for (let x = R.x0; x < R.x1; x++) {
      const i = y * W + x;
      if (grid[i] !== T.WALL || (floor === 0 && world.g2s03?.has(i))) continue;
      useChunk(x, y);
      const bio = biome[i] < STAIN.length ? biome[i] : 3;
      const h = (wallH[i] || 54) / 16;
      for (const [dx, dy, nx, nz] of DIRS) {
        if (isWall(x + dx, y + dy)) continue;
        const tx = -dy, ty = dx; // tangente a lo largo de la cara
        const left = span(x, y, dx, dy, -tx, -ty, 2), right = span(x, y, dx, dy, tx, ty, 2);
        const faceX = x + 0.5 + dx * 0.5, faceZ = y + 0.5 + dy * 0.5;
        const place = (w, off, l = left, r = right) => {
          const c = Math.max(-l - 0.5 + w / 2, Math.min(r + 0.5 - w / 2, off));
          const cx = faceX + tx * c, cz = faceZ + ty * c;
          return [cx - tx * w / 2, cz - ty * w / 2, cx + tx * w / 2, cz + ty * w / 2];
        };
        const o = 0.035;

        // regueros de humedad desde la coronación
        if (rng.chance(STAIN[bio])) {
          const w = Math.min(left + right + 1, 1.2 + rng.range(0, 2.6));
          const [ax, az, bx, bz] = place(w, rng.range(-0.5, 0.5));
          const len = Math.min(h - 0.4, h * (0.3 + rng.range(0, 0.55)));
          const [r, g, b] = STAIN_TINT[bio];
          const a = 0.75 + rng.range(0, 0.25);
          const u0 = rng.range(0, 1);
          stains.add(ax + nx * o * 0.5, az + nz * o * 0.5, bx + nx * o * 0.5, bz + nz * o * 0.5, h - len, len, nx, nz,
            u0, u0 + w / 3, 0, 1, [r, g, b, a], [r, g, b, a]);
        }

        // musgo en la base
        if (rng.chance(MOSS[bio])) {
          const w = Math.min(left + right + 1, 1 + rng.range(0, 2.2));
          const [ax, az, bx, bz] = place(w, rng.range(-0.4, 0.4));
          const hh = 0.35 + rng.range(0, 1.05);   // EXP-01C: musgo a ras de suelo (antes hasta 2,3 u: parecía un seto)
          const t = 0.8 + rng.range(0, 0.35);
          const u0 = rng.range(0, 1);
          moss.add(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, -0.05, hh, nx, nz,
            u0, u0 + w / 2, 0, 1, [t, t, t * 0.95, 1], [t, t, t * 0.95, 1]);
        }

        // cortinas de lianas que cuelgan desde arriba
        if (rng.chance(VINE[bio])) {
          const support = (dir, length) => {
            let n = 0;
            while (n < length && (wallH[i + dir*(n+1)*(tx+ty*W)] || 54)/16 >= h) n++;
            return n - .06; // margen para el viento en cada canto
          };
          const l = support(-1,left), r = support(1,right);
          const strands = 1 + rng.int(3);
          for (let s = 0; s < strands; s++) {
            const w = Math.min(l + r + 1, 1.0 + rng.range(0, 1.8));
            const [ax, az, bx, bz] = place(w, rng.range(-0.8, 0.8), l, r);
            const drop = Math.min(h - 0.3, 2.5 + rng.range(0, h * 0.75));
            const top = h - .035;
            // EXP-01C §9: verdes apagados y algo secos (antes 0,82–1,0 / 1 / 0,74–0,89: verde de juguete)
            const dry = rng.range(0, 1);
            const tint = bio === 3 ? [0.86, 0.8, 0.6] : [0.74 + 0.16 * dry, 0.84 + 0.04 * dry, 0.64 + 0.06 * dry];
            const u0 = rng.int(6) / 6;
            const reps = drop / 2.6;
            const oo = .018 + s * .006;
            // alfa de vértice: abajo se deshilacha (la prueba alfa recorta hojas sueltas)
            vines.add(ax + nx * oo, az + nz * oo, bx + nx * oo, bz + nz * oo, top - drop, drop, nx, nz,
              u0, u0 + Math.max(1 / 6, w / 2.2), 1 - reps, 1, [...tint, 1], [...tint, 0.25]);
          }
        }
      }
    }
  }
  const M = wallDecorMaterials();
  const out = [];
  for (const c of chunks.values()) {
    const tag = (m) => { m.userData.cx = c.cx; m.userData.cy = c.cy; out.push(m); };
    const sg = c.stains.toGeometry(); if (sg) { const m = new THREE.Mesh(sg, M.stain); m.renderOrder = 1; tag(m); }
    const mg = c.moss.toGeometry(); if (mg) { const m = new THREE.Mesh(mg, M.moss); m.receiveShadow = true; tag(m); }
    const vg = c.vines.toGeometry(); if (vg) { const m = new THREE.Mesh(vg, M.vine); m.receiveShadow = true; tag(m); }
  }
  return out;
}
