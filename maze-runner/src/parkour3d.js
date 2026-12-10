/* =============================================================
   Misión 5B — Dibujo de la capa de parkour (src/parkour.js).

   Cada sitio (tronco, muro roto, estrado, muralla, torre, paso bajo…) se
   construye como un grupo con sus geometrías FUSIONADAS por material
   (2–4 draw calls por sitio) sólo cuando la cámara se acerca, y se libera
   al alejarse (dispose de sus geometrías; materiales compartidos).

   Lenguaje visual (M5B §6): las caras ESCALABLES llevan siempre lo mismo
   —asideros de piedra clara y cuerdas o enredaderas verdes— para que se
   reconozcan a distancia. Lo que no lleva eso no se escala.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { PK, SIDE } from './parkour.js';
import { barkCanvas } from './proctex.js';

const NEAR = 95, FAR = 135;      // construir / liberar (u)

let MATS = null;
function mats(R) {
  if (MATS) return MATS;
  const stoneMap = R?.wallMat?.[3]?.map || null;
  const bark = new THREE.CanvasTexture(barkCanvas(256)); bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.colorSpace = THREE.SRGBColorSpace;
  const L = (o) => { const m = new THREE.MeshLambertMaterial(o); m.userData.shared = true; return m; };
  MATS = {
    stone: L({ map: stoneMap, color: 0xb9b0a2 }),
    stoneDark: L({ map: stoneMap, color: 0x7d756b }),
    rock: L({ map: stoneMap, color: 0x8e8a83 }),
    wood: L({ map: bark, color: 0x9a7650 }),
    woodDark: L({ map: bark, color: 0x5e4630 }),
    plank: L({ color: 0x7a5a3a }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.6, roughness: 0.55 }),
    vine: L({ color: 0x4f7a34, side: THREE.DoubleSide }),
    hold: L({ color: 0xd8cfbd }),                       // asideros: claros, se leen de lejos
    rope: L({ color: 0xb79a63 }),
    moss: L({ color: 0x3f5f2a }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.7, roughness: 0.35 }),
    flag: L({ color: 0xc8402e, side: THREE.DoubleSide }),
  };
  MATS.iron.userData.shared = true; MATS.gold.userData.shared = true;
  return MATS;
}

/** Caja con UV a escala de mundo (la textura no se estira con el tamaño). */
function box(sx, sy, sz, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const su = ax > 0.5 ? sz : sx, sv = ay > 0.5 ? sz : sy;
    uv.setXY(i, uv.getX(i) * su * 0.5, uv.getY(i) * sv * 0.5);
  }
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}
function cyl(r, len, x, y, z, axis = 'x', seg = 9) {
  const g = new THREE.CylinderGeometry(r, r * 0.92, len, seg);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6, uv.getY(i) * len * 0.5);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
function rock(sx, sy, sz, x, y, z, seed) {
  const g = new THREE.DodecahedronGeometry(0.5, 0);
  g.scale(sx, sy, sz); g.rotateY(seed * 1.7); g.translate(x, y, z);
  return g;
}

/* el mundo del juego es (x, y) en el plano; three.js usa (x, z) con y arriba */
class Bag {
  constructor() { this.by = new Map(); }
  add(mat, g) { let a = this.by.get(mat); if (!a) this.by.set(mat, a = []); a.push(g); }
  build(group) {
    for (const [mat, list] of this.by) {
      const g = list.length === 1 ? list[0] : mergeGeometries(list.map((q) => q.index ? q.toNonIndexed() : q), false);
      if (!g) continue;
      for (const q of list) if (q !== g) q.dispose();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.pk = true;
      group.add(m);
    }
  }
}

function seedOf(ft) { return ((ft.x0 * 73856093) ^ (ft.y0 * 19349663) ^ (ft.id * 83492791)) >>> 0; }

/** Cara escalable: asideros claros en rejilla + cuerdas/enredaderas. */
function climbFace(bag, M, ft, side, style) {
  const n = { [SIDE.N]: [0, -1], [SIDE.S]: [0, 1], [SIDE.E]: [1, 0], [SIDE.W]: [-1, 0] }[side];
  const alongX = n[1] !== 0;
  const a0 = alongX ? ft.x0 : ft.y0, a1 = alongX ? ft.x1 : ft.y1;
  const fx = n[0] > 0 ? ft.x1 : n[0] < 0 ? ft.x0 : 0, fy = n[1] > 0 ? ft.y1 : n[1] < 0 ? ft.y0 : 0;
  const s = seedOf(ft);
  const veg = style === 'roots' || style === 'rootrock' || style === 'boardwalk';
  const rope = style === 'tower';
  for (let a = a0 + 0.45; a < a1 - 0.3; a += 0.7) {
    for (let z = 0.45; z < ft.h - 0.15; z += 0.55) {
      const j = (((s >> ((a * 3 + z * 5) & 15)) & 7) - 3.5) * 0.04;
      const wx = alongX ? a + j : fx + n[0] * 0.06, wy = alongX ? fy + n[1] * 0.06 : a + j;
      if (rope) { bag.add(M.wood, box(alongX ? 0.62 : 0.08, 0.07, alongX ? 0.08 : 0.62, wx, z, wy)); continue; }
      bag.add(M.hold, box(alongX ? 0.26 : 0.12, 0.09, alongX ? 0.12 : 0.26, wx, z, wy));
    }
    // cuerda o enredadera de arriba abajo
    const wx = alongX ? a + 0.2 : fx + n[0] * 0.04, wy = alongX ? fy + n[1] * 0.04 : a + 0.2;
    if (rope) { bag.add(M.rope, box(0.06, ft.h, 0.06, wx - (alongX ? 0.3 : 0), ft.h / 2, wy - (alongX ? 0 : 0.3))); bag.add(M.rope, box(0.06, ft.h, 0.06, wx + (alongX ? 0.3 : 0), ft.h / 2, wy + (alongX ? 0 : 0.3))); }
    else if (veg || ((s >> (a & 7)) & 1)) bag.add(M.vine, box(alongX ? 0.14 : 0.03, ft.h * 0.92, alongX ? 0.03 : 0.14, wx, ft.h * 0.5, wy));
  }
}

function buildFeature(bag, M, ft) {
  const w = ft.x1 - ft.x0, d = ft.y1 - ft.y0, cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2, h = ft.h;
  const s = seedOf(ft), long = w >= d;
  switch (ft.style) {
    case 'log': case 'column': {
      const r = h / 2, len = long ? w : d;
      bag.add(ft.style === 'log' ? M.wood : M.stone, cyl(r, len, cx, r, cy, long ? 'x' : 'z'));
      if (ft.style === 'log') for (let k = 0; k < 2; k++) bag.add(M.woodDark, cyl(0.09, 0.6, cx + (long ? (k - 0.5) * len * 0.5 : 0), r * 1.6, cy + (long ? 0 : (k - 0.5) * len * 0.5), 'y', 6));
      else { bag.add(M.stoneDark, box(long ? 0.5 : d * 0.9, h * 1.05, long ? d * 0.9 : 0.5, long ? ft.x0 + 0.25 : cx, h * 0.52, long ? cy : ft.y0 + 0.25)); }
      break;
    }
    case 'brokenwall': case 'ruinwall': {
      const n = Math.max(2, Math.round((long ? w : d) / 1.2));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, hh = h * (0.86 + (((s >> k) & 3) * 0.06));
        const bx = long ? ft.x0 + (t0 + t1) / 2 * w : cx, by = long ? cy : ft.y0 + (t0 + t1) / 2 * d;
        bag.add(M.stone, box(long ? w / n * 0.98 : w, hh, long ? d : d / n * 0.98, bx, hh / 2, by));
      }
      if (ft.style === 'ruinwall') bag.add(M.moss, box(w * 0.98, 0.05, d * 0.98, cx, h + 0.02, cy));
      break;
    }
    case 'barricade': {
      const len = long ? w : d;
      for (let k = 0; k < 3; k++) bag.add(M.plank, box(long ? len : 0.12, 0.22, long ? 0.12 : len, cx + (long ? 0 : (k - 1) * 0.3), 0.25 + k * 0.32, cy + (long ? (k - 1) * 0.3 : 0)));
      for (let k = 0; k < Math.max(2, len / 1.4); k++) { const t = (k + 0.5) / Math.max(2, len / 1.4); bag.add(M.woodDark, box(0.5, h, 0.5, long ? ft.x0 + t * w : cx, h / 2, long ? cy : ft.y0 + t * d)); }
      break;
    }
    case 'rock': case 'rockface': {
      bag.add(M.rock, box(w, h, d, cx, h / 2, cy));
      for (let k = 0; k < 3; k++) bag.add(M.rock, rock(Math.min(w, 1.4), h * 0.5, Math.min(d, 1.4), ft.x0 + ((s >> (k * 4)) & 15) / 15 * w, h * 0.85, ft.y0 + ((s >> (k * 4 + 2)) & 15) / 15 * d, k));
      break;
    }
    case 'crate': case 'plank': case 'boardwalk': {
      bag.add(ft.style === 'crate' ? M.wood : M.plank, box(w, 0.18, d, cx, h - 0.09, cy));
      const nx = Math.max(2, Math.round(w / 1.5)), ny = Math.max(2, Math.round(d / 1.5));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) bag.add(M.woodDark, box(0.18, h - 0.18, 0.18, ft.x0 + 0.15 + i * (w - 0.3) / (nx - 1), (h - 0.18) / 2, ft.y0 + 0.15 + j * (d - 0.3) / (ny - 1)));
      if (ft.style === 'crate') bag.add(M.plank, box(w * 0.96, (h - 0.2) * 0.96, d * 0.96, cx, (h - 0.2) / 2, cy));
      break;
    }
    case 'stone': {
      if (ft.k === PK.STONE) { bag.add(M.rock, cyl((w + d) / 4, h, cx, h / 2 - 0.1, cy, 'y', 8)); break; }
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
      bag.add(M.stoneDark, box(w + 0.1, 0.12, d + 0.1, cx, h - 0.06, cy));
      break;
    }
    case 'steps': case 'stones': case 'rampart': case 'ledges': {
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
      bag.add(M.stoneDark, box(w + 0.12, 0.16, d + 0.12, cx, h - 0.08, cy));
      if (ft.style === 'rampart' && h > 1.5) {         // almenas en el borde
        for (let a = 0.4; a < (long ? w : d) - 0.3; a += 1.6) bag.add(M.stoneDark, box(long ? 0.7 : 0.25, 0.5, long ? 0.25 : 0.7, long ? ft.x0 + a : ft.x0 + 0.12, h + 0.25, long ? ft.y0 + 0.12 : ft.y0 + a));
      }
      break;
    }
    case 'roots': case 'rootrock': {
      bag.add(M.rock, box(w, h, d, cx, h / 2, cy));
      for (let k = 0; k < 5; k++) bag.add(M.woodDark, cyl(0.12 + ((s >> k) & 3) * 0.03, h * 1.1, ft.x0 + ((s >> (k * 3)) & 7) / 7 * w, h * 0.5, ft.y0 + ((s >> (k * 3 + 1)) & 7) / 7 * d, 'y', 6));
      bag.add(M.moss, box(w * 0.98, 0.06, d * 0.98, cx, h + 0.03, cy));
      break;
    }
    case 'tower': {
      for (const [px, py] of [[ft.x0 + 0.2, ft.y0 + 0.2], [ft.x1 - 0.2, ft.y0 + 0.2], [ft.x0 + 0.2, ft.y1 - 0.2], [ft.x1 - 0.2, ft.y1 - 0.2]]) bag.add(M.wood, cyl(0.17, h + 1.1, px, (h + 1.1) / 2, py, 'y', 7));
      bag.add(M.plank, box(w, 0.2, d, cx, h - 0.1, cy));
      bag.add(M.plank, box(w * 0.92, h * 0.42, d * 0.92, cx, h * 0.21, cy));    // cuerpo bajo cerrado (no se ve el hueco)
      for (const z of [h + 0.45, h + 0.95]) { bag.add(M.woodDark, box(w, 0.08, 0.08, cx, z, ft.y0 + 0.2)); bag.add(M.woodDark, box(w, 0.08, 0.08, cx, z, ft.y1 - 0.2)); bag.add(M.woodDark, box(0.08, 0.08, d, ft.x0 + 0.2, z, cy)); bag.add(M.woodDark, box(0.08, 0.08, d, ft.x1 - 0.2, z, cy)); }
      // cuerpo alto con travesaños en diagonal
      bag.add(M.woodDark, box(0.08, h * 0.6, w * 1.1, ft.x0 + 0.2, h * 0.68, cy, 0));
      bag.add(M.woodDark, box(0.08, h * 0.6, w * 1.1, ft.x1 - 0.2, h * 0.68, cy, 0));
      break;
    }
    // pasos bajos: hueco libre de 0 a h, macizo encima (hasta top)
    case 'slab': {
      const t = (ft.top || h + 0.9) - h;
      bag.add(M.stone, box(w * 1.02, 0.45, d * 1.02, cx, h + 0.22, cy));
      bag.add(M.stoneDark, box(long ? w : 0.6, t, long ? 0.6 : d, long ? cx : ft.x0 + 0.3, h + t / 2, long ? ft.y0 + 0.3 : cy));
      for (let k = 0; k < 3; k++) bag.add(M.rock, rock(0.9, 0.7, 0.9, ft.x0 + ((s >> (k * 5)) & 7) / 7 * w, h + 0.6, ft.y0 + ((s >> (k * 5 + 3)) & 7) / 7 * d, k));
      addSideSupports(bag, M.stoneDark, ft, long);
      break;
    }
    case 'trunk': {
      const len = long ? w : d, r = 0.55;
      bag.add(M.wood, cyl(r, len + 0.6, cx, h + r, cy, long ? 'x' : 'z'));
      bag.add(M.vine, box(long ? len * 0.8 : 0.05, 0.9, long ? 0.05 : len * 0.8, cx, h + 0.2, cy));
      addSideSupports(bag, M.woodDark, ft, long);
      break;
    }
    case 'portcullis': {
      const len = long ? w : d;
      bag.add(M.stoneDark, box(long ? len : d, (ft.top || h + 1) - h, long ? d : len, cx, (h + (ft.top || h + 1)) / 2, cy));
      for (let a = 0.25; a < len; a += 0.4) bag.add(M.iron, box(0.06, 0.55, 0.06, long ? ft.x0 + a : cx, h + 0.1, long ? cy : ft.y0 + a));
      addSideSupports(bag, M.stoneDark, ft, long);
      break;
    }
    case 'tunnel': {
      const t = (ft.top || h + 1) - h;
      bag.add(M.rock, box(w, t, d, cx, h + t / 2, cy));
      for (let k = 0; k < 4; k++) bag.add(M.rock, rock(1.2, 1.0, 1.2, ft.x0 + ((s >> (k * 4)) & 15) / 15 * w, h + t, ft.y0 + ((s >> (k * 4 + 1)) & 15) / 15 * d, k));
      addSideSupports(bag, M.rock, ft, long);
      break;
    }
    case 'shed': case 'bramble': {
      const t = (ft.top || h + 1) - h;
      if (ft.style === 'shed') {
        const roof = box(w * 1.05, 0.12, d * 1.1, cx, h + 0.35, cy); bag.add(M.plank, roof);
        bag.add(M.woodDark, box(0.16, h + 0.6, 0.16, ft.x0 + 0.1, (h + 0.6) / 2, ft.y0 + 0.1));
        bag.add(M.woodDark, box(0.16, h + 0.2, 0.16, ft.x1 - 0.1, (h + 0.2) / 2, ft.y1 - 0.1));
        bag.add(M.woodDark, box(0.16, t + h, 0.16, ft.x1 - 0.1, (t + h) / 2, ft.y0 + 0.1));
        bag.add(M.plank, box(w * 0.5, 0.1, d * 0.6, cx + w * 0.2, h + 0.7, cy - d * 0.1));
      } else {
        bag.add(M.moss, box(w, t, d, cx, h + t / 2, cy));
        for (let k = 0; k < 4; k++) bag.add(M.vine, rock(1.1, 0.9, 1.1, ft.x0 + ((s >> (k * 4)) & 15) / 15 * w, h + t * 0.6, ft.y0 + ((s >> (k * 4 + 2)) & 15) / 15 * d, k));
      }
      break;
    }
    default:
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
  }
  if (ft.climb) for (const sd of [SIDE.N, SIDE.E, SIDE.S, SIDE.W]) if (ft.climb & sd) climbFace(bag, M, ft, sd, ft.style);
}

/** Apoyos laterales de un paso bajo (para que se lea qué sujeta la losa). */
function addSideSupports(bag, mat, ft, long) {
  // el paso cruza el pasillo: los apoyos van contra los muros (extremos del lado largo)
  const w = ft.x1 - ft.x0, d = ft.y1 - ft.y0;
  if (long) { bag.add(mat, box(0.35, ft.h, d, ft.x0 + 0.17, ft.h / 2, (ft.y0 + ft.y1) / 2)); bag.add(mat, box(0.35, ft.h, d, ft.x1 - 0.17, ft.h / 2, (ft.y0 + ft.y1) / 2)); }
  else { bag.add(mat, box(w, ft.h, 0.35, (ft.x0 + ft.x1) / 2, ft.h / 2, ft.y0 + 0.17)); bag.add(mat, box(w, ft.h, 0.35, (ft.x0 + ft.x1) / 2, ft.h / 2, ft.y1 - 0.17)); }
}

function buildCache(M, c) {
  const g = new THREE.Group();
  const B = (sx, sy, sz, x, y, z, m) => { const q = new THREE.Mesh(box(sx, sy, sz, x, y, z), m); q.castShadow = true; g.add(q); return q; };
  if (c.kind === 'cofre') {
    B(0.9, 0.5, 0.56, 0, 0.25, 0, M.wood);
    for (const x of [-0.34, 0.34]) B(0.07, 0.52, 0.58, x, 0.26, 0, M.iron);
    const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.28); g.add(lid);
    const l = new THREE.Mesh(box(0.92, 0.16, 0.58, 0, 0.08, 0.28), M.woodDark); lid.add(l);
    const k = new THREE.Mesh(box(0.12, 0.13, 0.05, 0, 0.0, 0.58), M.gold); lid.add(k);
    g.userData.lid = lid;
  } else {
    // restos de un explorador: mochila y un trapo
    B(0.5, 0.42, 0.32, 0, 0.21, 0, M.plank);
    B(0.7, 0.04, 0.5, 0.25, 0.02, 0.2, M.flag);
  }
  g.position.set(c.x, c.z, c.y);
  return g;
}

/** Llama de las fogatas (textura y material compartidos). */
let FIRE = null;
function fireMat() {
  if (FIRE) return FIRE;
  const c = document.createElement('canvas'); c.width = 64; c.height = 96;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 72, 2, 32, 58, 30);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.3, 'rgba(255,185,70,.95)'); g.addColorStop(0.65, 'rgba(235,90,20,.55)'); g.addColorStop(1, 'rgba(200,40,0,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(12, 92); x.quadraticCurveTo(4, 44, 32, 4); x.quadraticCurveTo(60, 44, 52, 92); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  FIRE = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  return FIRE;
}

/** Refugio de corredores: círculo de piedras, fogata, troncos para sentarse y un cobertizo de tablas. */
function buildRefuge(M, rf) {
  const g = new THREE.Group(), bag = new Bag();
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; bag.add(M.rock, rock(0.42, 0.3, 0.42, Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, k)); }
  for (const a of [0, 1.05, 2.1]) { const q = cyl(0.09, 1.2, 0, 0.22, 0, 'x', 6); q.rotateY(a); bag.add(M.woodDark, q); }
  // troncos-asiento alrededor
  for (const a of [0.4, 2.5, 4.4]) { const q = cyl(0.2, 1.5, 0, 0.2, 0, 'x', 8); q.rotateY(a + Math.PI / 2); q.translate(Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1); bag.add(M.wood, q); }
  // cobertizo: dos postes y un techo inclinado de tablas
  for (const sx of [-1.2, 1.2]) bag.add(M.woodDark, box(0.14, 2.1, 0.14, sx, 1.05, -2.6));
  const roof = box(2.8, 0.08, 1.6, 0, 0, 0); roof.rotateX(-0.45); roof.translate(0, 1.85, -2.05); bag.add(M.plank, roof);
  bag.add(M.flag, box(1.2, 0.04, 0.7, 0.2, 0.03, -2.1));   // petate
  bag.build(g);
  const fire = new THREE.Sprite(fireMat()); fire.position.set(0, 0.7, 0); fire.scale.set(1.1, 1.5, 1); g.add(fire);
  g.userData.fire = fire;
  g.position.set(rf.x, 0, rf.y);
  return g;
}

function buildLookout(M, lk) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(cyl(0.05, 1.6, 0, 0.8, 0, 'y', 6), M.woodDark); g.add(pole);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.36), M.flag); fl.position.set(0.3, 1.4, 0); g.add(fl);
  g.userData.flag = fl;
  g.position.set(lk.x + 0.6, lk.z, lk.y + 0.6);
  return g;
}

export class Parkour3D {
  constructor(R) {
    this.R = R; this.root = new THREE.Group(); this.root.name = 'parkour';
    this.built = new Map();     // site id → { group, geos }
    this.t = 0; this.layer = null;
    this.stats = { built: 0, freed: 0, live: 0 };
  }
  setWorld(world, scene) {
    this.clear();
    this.layer = world?.pk || null;
    if (scene && this.root.parent !== scene) scene.add(this.root);
    // sitios por id con sus rasgos
    this.bySite = new Map();
    if (this.layer) {
      for (const ft of this.layer.feats) { let s = this.bySite.get(ft.site); if (!s) this.bySite.set(ft.site, s = { feats: [], caches: [], looks: [] }); s.feats.push(ft); }
      for (const c of this.layer.caches) this.bySite.get(c.site)?.caches.push(c);
      for (const l of this.layer.lookouts) this.bySite.get(l.site)?.looks.push(l);
      for (const r of this.layer.refuges) { let s = this.bySite.get(r.site); if (!s) this.bySite.set(r.site, s = { feats: [], caches: [], looks: [] }); (s.fires || (s.fires = [])).push(r); }
    }
  }
  clear() {
    for (const id of [...this.built.keys()]) this._free(id);
  }
  _build(site) {
    const M = mats(this.R), entry = this.bySite.get(site.id); if (!entry) return;
    const group = new THREE.Group(); group.userData.site = site.id;
    const bag = new Bag();
    for (const ft of entry.feats) buildFeature(bag, M, ft);
    bag.build(group);
    const caches = [];
    for (const c of entry.caches) { const g = buildCache(M, c); g.userData.cache = c; group.add(g); caches.push(g); }
    for (const l of entry.looks) group.add(buildLookout(M, l));
    const fires = [];
    for (const r of entry.fires || []) { const q = buildRefuge(M, r); group.add(q); fires.push(q.userData.fire); }
    group.userData.fires = fires;
    // la cámara de tercera persona choca con las estructuras (no se mete dentro de una torre)
    const cols = this.R?.camColliders?.[site.f];
    group.userData.cols = [];
    if (cols) for (const o of group.children) if (o.isMesh && o.userData.pk) { cols.push(o); group.userData.cols.push(o); }
    group.userData.caches = caches;
    group.userData.floor = site.f;
    this.root.add(group);
    this.built.set(site.id, group);
    this.stats.built++;
  }
  _free(id) {
    const g = this.built.get(id); if (!g) return;
    const cols = this.R?.camColliders?.[g.userData.floor];
    if (cols && g.userData.cols?.length) for (const o of g.userData.cols) { const i = cols.indexOf(o); if (i >= 0) cols.splice(i, 1); }
    g.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); } });
    this.root.remove(g);
    this.built.delete(id);
    this.stats.freed++;
  }
  /** Cada medio segundo: construye lo cercano, libera lo lejano; cofres abiertos. */
  update(game, dt, cam) {
    if (!this.layer) return;
    const p = game.player; if (!p) return;
    const cx = cam ? cam.position.x : p.x, cy = cam ? cam.position.z : p.y;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.5;
      let builtNow = 0;
      for (const s of this.layer.sites) {
        const d = Math.hypot(s.x - cx, s.y - cy), on = this.built.has(s.id);
        if (!on && d < NEAR && s.f === p.floor && builtNow < 3) { this._build(s); builtNow++; }
        else if (on && (d > FAR || s.f !== p.floor)) this._free(s.id);
      }
      this.stats.live = this.built.size;
    }
    // estado de los cofres (abiertos al saquearlos) y banderines
    const taken = game.pkTaken;
    const now = performance.now() / 1000;
    for (const g of this.built.values()) {
      g.visible = g.userData.floor === p.floor;
      for (const c of g.userData.caches) {
        const open = taken?.[c.userData.cache.id] != null;
        const lid = c.userData.lid;
        if (lid) lid.rotation.x += ((open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 6);
        else c.visible = !open;
      }
      for (const f of g.userData.fires) { const k = 1 + Math.sin(now * 11 + f.id) * 0.07 + Math.sin(now * 17.3) * 0.05; f.scale.set(1.1 * k, 1.5 * (2 - k), 1); }
      for (const o of g.children) if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(now * 2.2 + g.userData.site) * 0.35;
    }
  }
}
