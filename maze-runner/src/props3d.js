import { Oficios06 } from './oficios06.js';
import {bole,carpentry,verge,woodLine} from './memoriaDelArea.js';
import {foliage,crown} from './ramaje.js';
/* =============================================================
   Maze Runner Mobile — El Área en 3D

   Árboles (InstancedMesh: cientos de piezas en 4 llamadas de
   dibujo), chozas de tablones con techo de paja, huerto, fogata y la
   Caja: el ascensor del centro con sus dos compuertas abatibles, el
   pozo y la jaula por la que subes al empezar. Texturas pintadas en
   canvas, cero assets externos, igual que el resto del juego.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { mergeVertices } from '../vendor/BufferGeometryUtils.js';

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const noiseDots = (ctx, w, h, n, color, size = 2) => {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
};

function woodTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    const planks = 6;
    for (let i = 0; i < planks; i++) {
      const x = (i * w) / planks;
      const tone = 70 + ((i * 37) % 30);
      ctx.fillStyle = `rgb(${tone + 40},${tone + 18},${tone - 8})`;
      ctx.fillRect(x, 0, w / planks, h);
      ctx.strokeStyle = 'rgba(40,24,10,0.35)'; ctx.lineWidth = 1;
      for (let k = 0; k < 7; k++) {
        const gx = x + 4 + Math.random() * (w / planks - 8);
        ctx.beginPath(); ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 4, h * 0.3, gx - 4, h * 0.7, gx + 2, h); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(20,12,5,0.85)'; ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = 'rgba(30,20,10,0.8)';
      ctx.beginPath(); ctx.arc(x + w / planks / 2, h * 0.15, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w / planks / 2, h * 0.85, 3, 0, Math.PI * 2); ctx.fill();
    }
    noiseDots(ctx, w, h, 900, 'rgba(0,0,0,0.12)');
  });
}

function thatchTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8d7440'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const l = 10 + Math.random() * 18;
      const c = 110 + Math.random() * 70;
      ctx.strokeStyle = `rgba(${c},${c * 0.82},${c * 0.42},0.7)`;
      ctx.lineWidth = 1 + Math.random();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 4, y + l); ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) { ctx.fillStyle = 'rgba(50,35,12,0.35)'; ctx.fillRect(0, y, w, 3); }
  }, [2, 2]);
}

function barkTexture() {
  return canvasTex(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a3826'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w;
      ctx.strokeStyle = `rgba(${20 + Math.random() * 30},${14 + Math.random() * 20},8,0.7)`;
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath(); ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); ctx.stroke();
    }
    noiseDots(ctx, w, h, 300, 'rgba(120,100,70,0.25)');
  }, [1, 3]);
}

function metalTexture(hazard) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a4f55'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(20,22,25,0.8)'; ctx.lineWidth = 3;
    for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(0, (k * h) / 4); ctx.lineTo(w, (k * h) / 4); ctx.stroke(); }
    ctx.fillStyle = 'rgba(200,205,210,0.6)';
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(12 + i * 32, (k * h) / 4 + 10, 3, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const g = ctx.createRadialGradient(Math.random() * w, Math.random() * h, 0, Math.random() * w, Math.random() * h, 40);
      g.addColorStop(0, 'rgba(120,60,20,0.35)'); g.addColorStop(1, 'rgba(120,60,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (hazard) {
      ctx.fillStyle = '#d8b21c'; ctx.fillRect(0, 0, w, h * 0.16);
      ctx.fillStyle = '#16171a';
      for (let x = -40; x < w; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, h * 0.16); ctx.lineTo(x + 20, h * 0.16); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 20, 0); ctx.closePath(); ctx.fill();
      }
    }
    noiseDots(ctx, w, h, 1200, 'rgba(0,0,0,0.15)');
  });
}

function fireTexture() {
  const t = canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.75, 2, w / 2, h * 0.6, w * 0.45);
    g.addColorStop(0, 'rgba(255,250,210,1)');
    g.addColorStop(0.25, 'rgba(255,190,70,0.95)');
    g.addColorStop(0.6, 'rgba(240,90,20,0.6)');
    g.addColorStop(1, 'rgba(200,40,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.95);
    ctx.quadraticCurveTo(w * 0.1, h * 0.45, w * 0.5, h * 0.05);
    ctx.quadraticCurveTo(w * 0.9, h * 0.45, w * 0.8, h * 0.95);
    ctx.closePath(); ctx.fill();
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Fusiona geometrías transformadas en una sola (no indexada). */
function mergeGeos(list) {
  const pos = [], nrm = [], uv = [], cols = [];
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const anyCol = list.some((q) => q.geo.attributes.color);   // C0: colores por vértice (fogata)
  for (const { geo, m } of list) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nrm.push(v.x, v.y, v.z);
      uv.push(u.getX(i), u.getY(i));
      if (anyCol) cols.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1);
    }
  }
  const out = new THREE.BufferGeometry();
  if (anyCol) out.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
  new THREE.Vector3(sx, sy, sz),
);

function shadowed(o) { o.castShadow = true; o.receiveShadow = true; return o; }

/* ---------------------------------------------------------- árboles */

function buildTrees(trees) {
  const group = new THREE.Group();
  if (!trees.length) return group;
  const barkMat = new THREE.MeshLambertMaterial({ map: barkTexture() });
  const leafMat = foliage(); leafMat.vertexColors = true;
  const trunkGeo = bole();
  const blobGeo = crown(false,22), coneGeo = crown(true,26);
  const broad = trees.filter((t) => t.kind === 1), pines = trees.filter((t) => t.kind !== 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, trees.length);
  const blobs = new THREE.InstancedMesh(blobGeo, leafMat, Math.max(1, broad.length * 3));
  const cones = new THREE.InstancedMesh(coneGeo, leafMat, Math.max(1, pines.length * 3));
  const col = new THREE.Color();
  let ti = 0, bi = 0, ci = 0;
  for (const t of trees) {
    const s = t.s;
    const pine = t.kind !== 1;
    const trunkH = pine ? 4.5 * s + 2.5 : 5.5 * s + 1.5;
    const rot = (t.x * 13.7 + t.y * 7.1) % (Math.PI * 2);
    trunks.setMatrixAt(ti++, mat4(t.x, 0, t.y, rot, 1.25 * s, trunkH, 1.25 * s));
    if (pine) {
      const layers = [[0.42, 2.6, 3.4], [0.62, 2.0, 2.9], [0.8, 1.35, 2.4]];
      for (const [hy, r, ch] of layers) {
        cones.setMatrixAt(ci, mat4(t.x, trunkH * hy, t.y, rot, r * s, ch * s, r * s));
        col.setRGB(.62,.54+.15*Math.cos(rot+hy),.54);
        cones.setColorAt(ci++, col);
      }
    } else {
      const parts = [[0, 0.95, 0, 2.5], [0.9, 0.8, 0.5, 1.9], [-0.8, 0.85, -0.6, 2.0]];
      for (const [ox, hy, oz, r] of parts) {
        blobs.setMatrixAt(bi, mat4(t.x + ox * s, trunkH * hy + 0.6 * s, t.y + oz * s, rot, r * s, r * 0.85 * s, r * s));
        col.setRGB(.87+.22*Math.sin(rot+ox),.99,.65);
        blobs.setColorAt(bi++, col);
      }
    }
  }
  trunks.count = ti; blobs.count = bi; cones.count = ci;
  for (const m of [trunks, blobs, cones]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; shadowed(m); }
  group.add(trunks, blobs, cones);
  woodLine(group,trees,barkMat,leafMat,trunks,blobs,cones);
  group.userData.colliders = [trunks];
  return group;
}

/* ---------------------------------------------------------- chozas */

function buildHuts(huts) {
  const group = new THREE.Group();
  if (!huts.length) return group;
  // Un único mapa precalculado. La luz cálida de rebote mantiene el
  // color de la madera bajo la luz cenital verdosa del Área.
  const wood = new THREE.MeshLambertMaterial({ color:0x865132 });
  let active = true;
  wood.addEventListener('dispose', () => { active = false; });
  new THREE.TextureLoader().load('textures/tablones06.webp', (map) => {
    if (!active) { map.dispose(); return; }
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    wood.color.setHex(0xffc1a0);
    wood.emissive.setHex(0x714431);
    wood.map = wood.emissiveMap = map;
    wood.needsUpdate = true;
  });
  const thatch = new THREE.MeshLambertMaterial({ map: thatchTexture(), color:0xc7805e });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cone = new THREE.ConeGeometry(1, 1, 4);
  const wallParts = [], roofParts = [], floorParts = [];
  const T_ = 0.26; // cara interior a 0,41 m, muebles dentro del metro sólido de World
  for (const hut of huts) {
    const { x0, y0, w, h, door } = hut;
    const WH = hut.kind === 'main' ? 3.6 : 2.9;
    const gapA = door === 'n' || door === 's' ? x0 + (w >> 1) - 1 : y0 + (h >> 1) - 1;
    const segs = [];
    const side = (fixed, a, b, horizontal, hasGap) => {
      const cut = (s0, s1) => { if (s1 - s0 > 0.05) segs.push({ fixed, s0, s1, horizontal }); };
      if (hasGap) { cut(a, gapA); cut(gapA + 2, b); } else cut(a, b);
      if (hasGap) segs.push({ fixed, s0: gapA, s1: gapA + 2, horizontal, lintel: true });
    };
    side(y0 + 0.28, x0, x0 + w, true, door === 'n');
    side(y0 + h - 0.28, x0, x0 + w, true, door === 's');
    side(x0 + 0.28, y0, y0 + h, false, door === 'w');
    side(x0 + w - 0.28, y0, y0 + h, false, door === 'e');
    for (const s of segs) {
      const len = s.s1 - s.s0, mid = (s.s0 + s.s1) / 2;
      const yc = s.lintel ? WH - 0.35 : WH / 2, hh = s.lintel ? 0.7 : WH;
      if (s.horizontal) wallParts.push({ geo: box, m: mat4(mid, yc, s.fixed, 0, len, hh, T_) });
      else wallParts.push({ geo: box, m: mat4(s.fixed, yc, mid, 0, T_, hh, len) });
    }
    // postes de esquina, un poco más gruesos: lectura de "cabaña"
    for (const [px, pz] of [[x0 + 0.5, y0 + 0.5], [x0 + w - 0.5, y0 + 0.5], [x0 + 0.5, y0 + h - 0.5], [x0 + w - 0.5, y0 + h - 0.5]]) {
      wallParts.push({ geo: box, m: mat4(px, WH / 2 + 0.1, pz, 0, 0.65, WH + 0.2, 0.65) });
    }
    // tejado de paja: pirámide cuadrada con alero
    const rh = hut.kind === 'main' ? 3.4 : 2.7;
    roofParts.push({ geo: cone, m: mat4(x0 + w / 2, WH + rh / 2 - .16, y0 + h / 2, Math.PI / 4, (w + 1.8) / Math.SQRT2, rh, (h + 1.8) / Math.SQRT2) });
    // suelo de tablones dentro
    floorParts.push({ geo: box, m: mat4(x0 + w / 2, 0.02, y0 + h / 2, 0, w - .6, 0.04, h - .6) });
  }
  const walls = shadowed(new THREE.Mesh(mergeGeos(wallParts), wood));
  const roofs = shadowed(new THREE.Mesh(mergeGeos(roofParts), thatch));
  const floors = new THREE.Mesh(mergeGeos(floorParts), wood);
  floors.receiveShadow = true;
  group.add(walls, roofs, floors);
  group.userData.colliders = [walls, roofs];
  return group;
}

/* ---------------------------------------------------------- huerto */

function buildGarden(garden) {
  const group = new THREE.Group();
  if (!garden) return group;
  const soil = new THREE.MeshLambertMaterial({
    map: canvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#4b3524'; ctx.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 16) { ctx.fillStyle = 'rgba(30,18,10,0.6)'; ctx.fillRect(0, y, w, 5); }
      noiseDots(ctx, w, h, 600, 'rgba(110,80,50,0.4)');
    }, [garden.w / 4, garden.h / 4]),
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(garden.w, garden.h), soil);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(garden.x0 + garden.w / 2, 0.02, garden.y0 + garden.h / 2);
  plane.receiveShadow = true;
  group.add(plane);
  const rows = Math.floor(garden.h / 1.4), per = Math.floor(garden.w / 1.1);
  const plantGeo = new THREE.ConeGeometry(0.32, 1.1, 5);
  plantGeo.translate(0, 0.55, 0);
  const plants = new THREE.InstancedMesh(plantGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), rows * per);
  const col = new THREE.Color();
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < per; k++) {
      const x = garden.x0 + 0.6 + k * 1.1, z = garden.y0 + 0.8 + r * 1.4;
      const s = 0.7 + Math.random() * 0.6;
      plants.setMatrixAt(i, mat4(x, 0, z, Math.random() * 6, s, s, s));
      col.setHSL(0.27 + Math.random() * 0.06, 0.55, 0.28 + Math.random() * 0.1);
      plants.setColorAt(i++, col);
    }
  }
  plants.count = i;
  plants.castShadow = true;
  group.add(plants);
  return group;
}

/* ---------------------------------------------------------- fogata */

function buildCampfire(cf) {
  const group = new THREE.Group();
  if (!cf) return { group, fire: null };
  // C0: piedras de río redondeadas y distintas entre sí (no dodecaedros
  // iguales), tiznadas por dentro y por arriba, y un lecho de ceniza.
  const stone = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const parts = [];
  const N = 13;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + Math.sin(k * 2.3) * 0.12;
    const sz = 0.22 + 0.09 * ((k * 7) % 5) / 4, rr = 0.86 + 0.06 * Math.sin(k * 1.7);
    const g0 = new THREE.IcosahedronGeometry(sz, 1); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
    const g = mergeVertices(g0); g0.dispose();          // vértices compartidos: sombreado suave
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const P = g.attributes.position, col = new Float32Array(P.count * 3);
    const base = [0.19, 0.16, 0.12].map((c) => c * (0.75 + 0.5 * ((k * 5) % 7) / 6));   // albedo lineal
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const n = 1 + 0.13 * Math.sin(x * 19 + k) * Math.cos(z * 17 - k) + 0.08 * Math.sin(y * 23 + k * 3);
      P.setXYZ(i, x * n * 1.15, (y < -sz * 0.3 ? -sz * 0.3 : y) * n * 0.75, z * n);
      // hollín: la cara hacia el fuego (x local −, tras girar) y la parte alta
      const soot = Math.min(1, Math.max(0, -x / sz) * 0.8 + Math.max(0, y / sz) * 0.35);
      for (let c = 0; c < 3; c++) col[i * 3 + c] = base[c] * (1 - 0.72 * soot);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    parts.push({ geo: g, m: mat4(cf.x + Math.cos(a) * rr, sz * 0.32, cf.y + Math.sin(a) * rr, -a, 1, 1, 1) });
  }
  // lecho de ceniza y brasas (disco con el centro gris claro y el borde negro)
  const ash = new THREE.CircleGeometry(0.78, 20);
  ash.rotateX(-Math.PI / 2);
  { const P = ash.attributes.position, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)) / 0.78; const v = 0.05 + 0.13 * (1 - r) * (1 - r); col.set([v * 1.05, v, v * 0.95], i * 3); }
    ash.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  parts.push({ geo: ash, m: mat4(cf.x, 0.02, cf.y, 0, 1, 1, 1) });
  const rocks = shadowed(new THREE.Mesh(mergeGeos(parts), stone));
  const logMat = new THREE.MeshLambertMaterial({ map: barkTexture() });
  const logGeo = new THREE.CylinderGeometry(0.09, 0.1, 1.3, 6);
  const logParts = [0, 1.05, 2.1].map((a) => ({ geo: logGeo, m: mat4(cf.x, 0.25, cf.y, a, 1, 1, 1, Math.PI / 2.6, 0) }));
  const logs = shadowed(new THREE.Mesh(mergeGeos(logParts), logMat));
  const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  fire.position.set(cf.x, 0.75, cf.y);
  fire.scale.set(1.3, 1.6, 1);
  group.add(rocks, logs, fire);
  return { group, fire };
}

/* ---------------------------------------------------------- la Caja */

export const SHAFT_DEPTH = 110;

function buildBox(box) {
  const { x0, y0, size } = box;
  const cx = x0 + size / 2, cz = y0 + size / 2;
  const plate = new THREE.MeshStandardMaterial({ map: metalTexture(false), metalness: 0.6, roughness: 0.55 });
  const hazard = new THREE.MeshStandardMaterial({ map: metalTexture(true), metalness: 0.4, roughness: 0.6 });
  const group = new THREE.Group();

  // marco con franjas de peligro alrededor de las compuertas
  const bar = new THREE.BoxGeometry(1, 1, 1);
  const frame = mergeGeos([
    { geo: bar, m: mat4(cx, 0.05, y0 - 0.25, 0, size + 1, 0.1, 0.5) },
    { geo: bar, m: mat4(cx, 0.05, y0 + size + 0.25, 0, size + 1, 0.1, 0.5) },
    { geo: bar, m: mat4(x0 - 0.25, 0.05, cz, 0, 0.5, 0.1, size) },
    { geo: bar, m: mat4(x0 + size + 0.25, 0.05, cz, 0, 0.5, 0.1, size) },
  ]);
  const frameMesh = new THREE.Mesh(frame, hazard);
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // compuertas: bisagras en los bordes exteriores (eje Z), se abren hacia arriba
  const lidGeo = new THREE.BoxGeometry(size / 2, 0.14, size);
  const mkLid = (hingeX, dirSign) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0, cz);
    const lid = new THREE.Mesh(lidGeo, plate);
    lid.position.set(dirSign * size / 4, -0.07, 0);
    lid.castShadow = true; lid.receiveShadow = true;
    pivot.add(lid);
    pivot.userData.dir = dirSign;
    return pivot;
  };
  const lidL = mkLid(x0, 1), lidR = mkLid(x0 + size, -1);
  group.add(lidL, lidR);

  // pozo (sólo durante la subida): muy profundo, con vigas, raíles y luces
  // rojas que pasan a toda velocidad — es lo que hace sentir que SUBES
  const shaft = new THREE.Group();
  const depth = SHAFT_DEPTH;
  const wallTex = metalTexture(false);
  wallTex.repeat.set(2, depth / 2);
  const shaftMat = new THREE.MeshStandardMaterial({ map: wallTex, metalness: 0.45, roughness: 0.75, side: THREE.DoubleSide, color: 0x9a948c });
  const wall = new THREE.PlaneGeometry(size + 1.2, depth);
  const half = size / 2 + 0.6;
  const sides = [[cx, cz - half, 0], [cx, cz + half, Math.PI], [cx - half, cz, Math.PI / 2], [cx + half, cz, -Math.PI / 2]];
  for (const [x, z, ry] of sides) {
    const m = new THREE.Mesh(wall, shaftMat);
    m.position.set(x, -depth / 2, z); m.rotation.y = ry;
    shaft.add(m);
  }
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(size + 1.2, size + 1.2), shaftMat);
  bottom.rotation.x = -Math.PI / 2; bottom.position.set(cx, -depth, cz);
  shaft.add(bottom);
  // vigas horizontales cada 2.6 u + raíles verticales en las esquinas
  const ribParts = [];
  for (let y = -depth + 1; y < -0.6; y += 2.6) {
    ribParts.push({ geo: bar, m: mat4(cx, y, cz - half + 0.12, 0, size + 1.2, 0.22, 0.24) });
    ribParts.push({ geo: bar, m: mat4(cx, y, cz + half - 0.12, 0, size + 1.2, 0.22, 0.24) });
    ribParts.push({ geo: bar, m: mat4(cx - half + 0.12, y, cz, 0, 0.24, 0.22, size + 1.2) });
    ribParts.push({ geo: bar, m: mat4(cx + half - 0.12, y, cz, 0, 0.24, 0.22, size + 1.2) });
  }
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ribParts.push({ geo: bar, m: mat4(cx + ox * (half - 0.25), -depth / 2, cz + oz * (half - 0.25), 0, 0.3, depth, 0.3) });
  }
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.7, roughness: 0.5 });
  shaft.add(new THREE.Mesh(mergeGeos(ribParts), ribMat));
  // lámparas de emergencia: brillan solas (MeshBasic), alternando paredes
  const lampParts = [], lampParts2 = [];
  let side = 0;
  for (let y = -depth + 4; y < -4; y += 4.2) {
    const [x, z, ry] = sides[side % 4];
    const ox = Math.sin(ry) * 0.08, oz = Math.cos(ry) * 0.08;
    (side % 3 === 2 ? lampParts2 : lampParts).push({ geo: bar, m: mat4(x + ox, y, z + oz, ry, 1.1, 0.26, 0.1) });
    side++;
  }
  shaft.add(new THREE.Mesh(mergeGeos(lampParts), new THREE.MeshBasicMaterial({ color: 0xff2a18, fog: false })));
  shaft.add(new THREE.Mesh(mergeGeos(lampParts2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false })));
  shaft.visible = false;

  // jaula que sube contigo: plataforma, postes, barandillas y cajas de suministros
  const cage = new THREE.Group();
  const cageParts = [
    { geo: bar, m: mat4(0, 0, 0, 0, size - 0.2, 0.16, size - 0.2) },
  ];
  for (const [px, pz] of [[-1.85, -1.85], [1.85, -1.85], [-1.85, 1.85], [1.85, 1.85]]) cageParts.push({ geo: bar, m: mat4(px, 1.4, pz, 0, 0.12, 2.8, 0.12) });
  for (const hy of [1.0, 2.7]) {
    cageParts.push({ geo: bar, m: mat4(0, hy, -1.85, 0, 3.8, 0.08, 0.08) });
    cageParts.push({ geo: bar, m: mat4(0, hy, 1.85, 0, 3.8, 0.08, 0.08) });
    cageParts.push({ geo: bar, m: mat4(-1.85, hy, 0, 0, 0.08, 0.08, 3.8) });
    cageParts.push({ geo: bar, m: mat4(1.85, hy, 0, 0, 0.08, 0.08, 3.8) });
  }
  for (let k = -1.5; k <= 1.5; k += 0.5) {
    cageParts.push({ geo: bar, m: mat4(k, 1.85, -1.85, 0, 0.05, 1.7, 0.05) });
    cageParts.push({ geo: bar, m: mat4(k, 1.85, 1.85, 0, 0.05, 1.7, 0.05) });
    cageParts.push({ geo: bar, m: mat4(-1.85, 1.85, k, 0, 0.05, 1.7, 0.05) });
    cageParts.push({ geo: bar, m: mat4(1.85, 1.85, k, 0, 0.05, 1.7, 0.05) });
  }
  cage.add(new THREE.Mesh(mergeGeos(cageParts), plate));
  const crateMat = new THREE.MeshLambertMaterial({ map: woodTexture() });
  const crates = mergeGeos([
    { geo: bar, m: mat4(-1.2, 0.45, 1.2, 0.2, 0.9, 0.75, 0.9) },
    { geo: bar, m: mat4(-1.25, 1.15, 1.15, -0.1, 0.7, 0.6, 0.7) },
    { geo: bar, m: mat4(1.25, 0.4, 1.3, 0.5, 0.8, 0.65, 0.6) },
  ]);
  cage.add(new THREE.Mesh(crates, crateMat));
  cage.position.set(cx, -SHAFT_DEPTH + 2, cz);
  cage.visible = false;

  return { group, lidL, lidR, shaft, cage, center: { x: cx, z: cz } };
}

/** Construye todo el decorado del Área a partir de world.decor. */
export function buildGladeProps(world) {
  const d = world.decor;
  const root = new THREE.Group();
  if (!d) return { root, exterior: root, colliders: [], box: null, fire: null };
  const trees = buildTrees(d.trees);
  const huts = buildHuts(d.huts);
  const garden = buildGarden(d.garden);
  const camp = buildCampfire(d.campfire);
  const box = buildBox(d.box);
  const exterior = new THREE.Group();
  exterior.add(trees, garden, camp.group, verge(world));
  root.add(exterior, huts, box.group, box.shaft, box.cage, carpentry(d));
  const colliders = [...(trees.userData.colliders || []), ...(huts.userData.colliders || [])];
  return { root, colliders, box, fire: camp.fire, campfire: d.campfire, trees, exterior, oficios: new Oficios06(d.huts,root,exterior) };
}
