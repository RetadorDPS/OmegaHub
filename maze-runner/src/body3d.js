/* =============================================================
   Maze Runner — Cuerpo esculpido (v16)

   Geometría «loft»: anillos elípticos a distintas alturas que forman
   un volumen continuo y suave (torso con pecho, dorsales y cintura;
   brazos con deltoides, bíceps y antebrazo; piernas con muslo y
   gemelo; botas con caña y puntera). Mucho más humano que cápsulas
   sueltas y con pocos triángulos, para que vaya fluido en el móvil.

   Además: cabeza modelada (cráneo, pómulos, mandíbula y mentón),
   nariz, ojos con iris y párpado, labios, orejas y pelo despeinado
   por mechones; y el equipo del corredor de la referencia: chaleco
   de cuero, correas cruzadas, pañuelo al cuello, brazales, cinturón
   con bolsa y carcaj, rodilleras y botas altas con hebillas.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';

/* ---------------------------------------------------- texturas */

function tex(size, draw, rep) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 4;
  return t;
}
let _seed = 7;
const rnd = () => ((_seed = (_seed * 16807) % 2147483647) / 2147483647);
const dots = (x, s, n, col, sz = 1.4) => { for (let i = 0; i < n; i++) { x.fillStyle = col(); x.fillRect(rnd() * s, rnd() * s, sz, sz); } };

function leatherTex(base, dark) {
  return tex(256, (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    // poros y arrugas del cuero
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; x.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1); }
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1;
    for (let i = 0; i < 40; i++) { const px = rnd() * s, py = rnd() * s; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 10, py + rnd() * 6, px + 20, py - rnd() * 6, px + 30 + rnd() * 20, py + rnd() * 4); x.stroke(); }
    // desgaste claro
    for (let i = 0; i < 14; i++) {
      const px = rnd() * s, py = rnd() * s, r = 10 + rnd() * 30;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,225,180,.10)'); g.addColorStop(1, 'rgba(255,225,180,0)');
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    // costuras en los bordes (pespunte)
    x.strokeStyle = dark; x.lineWidth = 2; x.setLineDash([5, 4]);
    x.strokeRect(6, 6, s - 12, s - 12); x.setLineDash([]);
  });
}
function clothTex(base, weave = 0.06) {
  return tex(256, (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) { x.fillStyle = `rgba(0,0,0,${weave + rnd() * weave})`; x.fillRect(0, y, s, 1); }
    for (let xx = 0; xx < s; xx += 3) { x.fillStyle = `rgba(255,255,255,${0.015 + rnd() * 0.02})`; x.fillRect(xx, 0, 1, s); }
    for (let i = 0; i < 22; i++) {
      const px = rnd() * s, py = rnd() * s, r = 8 + rnd() * 26;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(70,55,35,.22)'); g.addColorStop(1, 'rgba(70,55,35,0)');
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    dots(x, s, 500, () => `rgba(255,255,255,${rnd() * 0.04})`);
  });
}
function skinTex(base) {
  return tex(128, (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    dots(x, s, 700, () => (rnd() < 0.5 ? `rgba(140,80,55,${rnd() * 0.12})` : `rgba(240,195,165,${rnd() * 0.1})`), 1.2);
  });
}
function hairTex(base) {
  return tex(128, (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    x.lineWidth = 1;
    for (let i = 0; i < 700; i++) {
      const px = rnd() * s, py = rnd() * s, l = 6 + rnd() * 14;
      x.strokeStyle = rnd() < 0.55 ? `rgba(0,0,0,${0.15 + rnd() * 0.25})` : `rgba(150,110,70,${0.12 + rnd() * 0.2})`;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (rnd() - 0.5) * 4, py + l / 2, px + (rnd() - 0.5) * 6, py + l); x.stroke();
    }
  });
}

/** Materiales del cuerpo y del equipo (se crean por personaje: tintes propios). */
export function bodyMaterials(opts = {}) {
  _seed = 7 + (opts.seed || 0);
  const skinCol = opts.skinBase || '#b07a56';
  return {
    skin: new THREE.MeshStandardMaterial({ map: skinTex(skinCol), roughness: 0.58 }),
    lips: new THREE.MeshStandardMaterial({ color: 0xa26a56, roughness: 0.55 }),
    eyeW: new THREE.MeshStandardMaterial({ color: 0xdcd3c8, roughness: 0.3 }),
    iris: new THREE.MeshStandardMaterial({ color: opts.iris || 0x5a3e22, roughness: 0.3 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0c0907, roughness: 0.15 }),
    brow: new THREE.MeshStandardMaterial({ color: 0x23180f, roughness: 0.95 }),
    hair: new THREE.MeshStandardMaterial({ map: hairTex(opts.hairBase || '#3a2a1c'), roughness: 0.82 }),
    shirt: new THREE.MeshStandardMaterial({ map: clothTex(opts.shirtBase || '#4b4f47'), roughness: 0.95 }),
    pants: new THREE.MeshStandardMaterial({ map: clothTex(opts.pantsBase || '#2f2c28', 0.05), roughness: 0.95 }),
    leather: new THREE.MeshStandardMaterial({ map: leatherTex('#5a3d25', 'rgba(25,14,6,.55)'), roughness: 0.68 }),
    leatherDark: new THREE.MeshStandardMaterial({ map: leatherTex('#3a2616', 'rgba(15,8,3,.6)'), roughness: 0.7 }),
    strap: new THREE.MeshStandardMaterial({ map: leatherTex('#4a2f1b', 'rgba(15,8,3,.5)'), roughness: 0.65 }),
    scarf: new THREE.MeshStandardMaterial({ map: clothTex('#8c8068', 0.08), roughness: 1 }),
    boot: new THREE.MeshStandardMaterial({ map: leatherTex('#45301e', 'rgba(15,8,3,.55)'), roughness: 0.6 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xa39a88, metalness: 0.8, roughness: 0.35 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.7 }),
    fletch: new THREE.MeshStandardMaterial({ color: 0xd9d0bd, roughness: 0.9, side: THREE.DoubleSide }),
  };
}

/* ---------------------------------------------------- geometría loft */

/**
 * Tubo suave a partir de anillos elípticos.
 * rings: [y, rx, zf, zb, cz?, cx?] — semiejes lateral, delantero y trasero.
 * opts: { seg, a0, a1 (abierto), capTop, capBot, axis:'y' }
 */
export function loft(rings, opts = {}) {
  const seg = opts.seg || 18;
  const open = opts.a0 !== undefined;
  const a0 = open ? opts.a0 : 0, a1 = open ? opts.a1 : Math.PI * 2;
  const cols = open ? seg + 1 : seg;
  const pos = [], uv = [], idx = [];
  const ys = rings.map((r) => r[0]);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  for (let i = 0; i < rings.length; i++) {
    const [y, rx, zf, zb, cz = 0, cx = 0] = rings[i];
    for (let j = 0; j < cols; j++) {
      const a = a0 + (a1 - a0) * (j / (open ? seg : seg));
      const sa = Math.sin(a), ca = Math.cos(a);
      const rz = ca >= 0 ? zf : zb;
      pos.push(cx + rx * sa, y, cz + rz * ca);
      uv.push(j / seg, (y - yMin) / ((yMax - yMin) || 1));
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < (open ? seg : seg); j++) {
      const j1 = open ? j + 1 : (j + 1) % seg;
      const a = i * cols + j, b = i * cols + j1, c = (i + 1) * cols + j, d = (i + 1) * cols + j1;
      // orden según si los anillos suben o bajan
      if (rings[i + 1][0] > rings[i][0]) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
  }
  const capAt = (i, flip) => {
    const [y, , , , cz = 0, cx = 0] = rings[i];
    const ci = pos.length / 3;
    pos.push(cx, y, cz); uv.push(0.5, 0.5);
    for (let j = 0; j < (open ? seg : seg); j++) {
      const j1 = open ? j + 1 : (j + 1) % seg;
      const a = i * cols + j, b = i * cols + j1;
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  };
  const up = rings[rings.length - 1][0] > rings[0][0];
  if (opts.capTop) capAt(rings.length - 1, !up);
  if (opts.capBot) capAt(0, up);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Suaviza la lista de anillos (Catmull-Rom) para un contorno sin aristas. */
export function smoothRings(rings, sub = 2) {
  const out = [];
  const n = rings.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = rings[Math.max(0, i - 1)], p1 = rings[i], p2 = rings[i + 1], p3 = rings[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      const r = p1.map((_, k) => {
        const a = p0[k] ?? 0, b = p1[k] ?? 0, c = p2[k] ?? 0, d = p3[k] ?? 0;
        return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      });
      out.push(r);
    }
  }
  out.push(rings[n - 1]);
  return out;
}

/** Une geometrías (posición, normal, uv) en una sola: un solo draw call. */
export function mergeGeos(list) {
  const pos = [], nor = [], uv = [];
  for (const { geo, m } of list) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) uv.push(0, 0);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/** Junta las mallas hijas directas de `group` que comparten material en una
    sola (menos llamadas de dibujo en el móvil). No toca subgrupos. */
export function mergeByMaterial(group) {
  group.updateMatrix();
  const by = new Map();
  for (const c of group.children) {
    if (!c.isMesh || c.children.length || c.userData.keep) continue;
    const k = c.material.uuid;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(c);
  }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => { m.updateMatrix(); return { geo: m.geometry, m: m.matrix.clone() }; });
    const merged = new THREE.Mesh(mergeGeos(parts), list[0].material);
    for (const m of list) group.remove(m);
    group.add(merged);
  }
  return group;
}

const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };

/* ---------------------------------------------------- piezas anatómicas */

/** Torso (espacio del tronco: y=0 cinturón, hombros a y≈0.44, cuello 0.55). */
export function torsoGeo(female = false) {
  const w = female ? 0.93 : 1;
  const R = [
    [-0.03, 0.132 * w, 0.094, 0.092],
    [0.06, 0.127 * w, 0.094, 0.09],
    [0.15, 0.131 * w, 0.102, 0.094],
    [0.24, 0.15 * w, 0.118, 0.1],
    [0.32, 0.168 * w, female ? 0.14 : 0.13, 0.106],
    [0.39, 0.182 * w, 0.125, 0.108],
    [0.45, 0.178 * w, 0.1, 0.1],
    [0.5, 0.14 * w, 0.08, 0.085],
    [0.535, 0.085, 0.06, 0.065],
    [0.56, 0.056, 0.048, 0.05],
  ];
  return loft(smoothRings(R, 3), { seg: 22, capBot: true, capTop: true });
}

/** Brazo superior (cuelga −Y desde el hombro, 0.29 de largo). */
export function upperArmGeo(k = 1) {
  const R = [
    [0.03, 0.05 * k, 0.05 * k, 0.05 * k],
    [-0.02, 0.066 * k, 0.064 * k, 0.062 * k],
    [-0.08, 0.06 * k, 0.06 * k, 0.058 * k],
    [-0.15, 0.052 * k, 0.058 * k, 0.05 * k],
    [-0.22, 0.047 * k, 0.05 * k, 0.046 * k],
    [-0.28, 0.042 * k, 0.042 * k, 0.044 * k],
    [-0.31, 0.04 * k, 0.04 * k, 0.04 * k],
  ];
  return loft(smoothRings(R, 2), { seg: 14, capTop: true, capBot: true });
}
/** Antebrazo (desde el codo, 0.27 de largo hasta la muñeca). */
export function foreArmGeo(k = 1) {
  const R = [
    [0.02, 0.042 * k, 0.042 * k, 0.044 * k],
    [-0.04, 0.05 * k, 0.048 * k, 0.05 * k],
    [-0.1, 0.046 * k, 0.043 * k, 0.044 * k],
    [-0.18, 0.037 * k, 0.034 * k, 0.034 * k],
    [-0.25, 0.03 * k, 0.026 * k, 0.026 * k],
    [-0.275, 0.028 * k, 0.025 * k, 0.025 * k],
  ];
  return loft(smoothRings(R, 2), { seg: 14, capTop: true, capBot: true });
}
/** Muslo (desde la cadera, 0.42 hasta la rodilla). */
export function thighGeo() {
  const R = [
    [0.04, 0.085, 0.09, 0.095],
    [-0.06, 0.092, 0.092, 0.092],
    [-0.18, 0.083, 0.085, 0.08],
    [-0.3, 0.071, 0.072, 0.068],
    [-0.4, 0.062, 0.062, 0.06],
    [-0.45, 0.058, 0.06, 0.056],
  ];
  return loft(smoothRings(R, 2), { seg: 16, capTop: true, capBot: true });
}
/** Pierna (desde la rodilla, 0.42 hasta el tobillo): gemelo marcado. */
export function shinGeo() {
  const R = [
    [0.03, 0.062, 0.064, 0.062],
    [-0.06, 0.066, 0.062, 0.076],
    [-0.14, 0.063, 0.056, 0.076],
    [-0.24, 0.05, 0.046, 0.054],
    [-0.34, 0.042, 0.04, 0.042],
    [-0.42, 0.04, 0.038, 0.04],
  ];
  return loft(smoothRings(R, 2), { seg: 16, capTop: true, capBot: true });
}

/** Bota alta: caña (en la rodilla, de tobillo a media pierna), vuelta y
    pie con empeine y puntera (en el tobillo). */
export function bootGeos() {
  const shaft = loft(smoothRings([
    [-0.205, 0.064, 0.07, 0.07], [-0.12, 0.062, 0.062, 0.068], [-0.03, 0.058, 0.058, 0.066], [0.04, 0.062, 0.064, 0.066],
  ], 2), { seg: 16 });
  const cuff = loft([[0.03, 0.07, 0.072, 0.074], [0.075, 0.074, 0.077, 0.078]], { seg: 16 });
  // pie: anillos de talón a puntera (eje del loft → +Z); zf = hacia abajo, zb = hacia arriba
  const foot = loft(smoothRings([
    [-0.075, 0.034, 0.03, 0.032], [-0.045, 0.047, 0.036, 0.05], [0.02, 0.05, 0.036, 0.046],
    [0.09, 0.05, 0.032, 0.03], [0.15, 0.045, 0.027, 0.022], [0.188, 0.028, 0.018, 0.013],
  ], 2), { seg: 16, capTop: true, capBot: true });
  foot.rotateX(Math.PI / 2);
  return { shaft, cuff, foot };
}

/** Cabeza esculpida (centro del cráneo en el origen, frente a +Z). */
export function headGeo() {
  const g = new THREE.SphereGeometry(0.105, 30, 24);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const nx = v.x / 0.105, ny = v.y / 0.105, nz = v.z / 0.105;
    let x = v.x * 0.9, y = v.y * 1.09, z = v.z * 1.0;
    // nuca y occipital redondeados; frente algo plana
    if (nz < -0.2) z *= 1.06;
    if (nz > 0.5 && ny > 0.1) z -= 0.006 * (ny - 0.1);
    // pómulos
    if (nz > 0.3 && ny > -0.35 && ny < 0.05) x *= 1 + 0.05 * (1 - Math.abs(ny + 0.15) * 5);
    // sienes algo hundidas
    if (ny > 0.15 && ny < 0.55 && Math.abs(nx) > 0.75) x *= 0.96;
    // mandíbula: estrecha hacia el mentón y adelantada
    if (ny < -0.2) {
      const k = (-ny - 0.2) / 0.8;
      x *= 1 - 0.22 * k;
      if (nz > 0) z = z * (1 - 0.08 * k) + 0.012 * k;
      if (nz < -0.1) z *= 1 - 0.35 * k;          // cuello por detrás
      y -= 0.012 * k;
    }
    // mentón marcado
    if (ny < -0.75 && nz > 0.35) { z += 0.006; y -= 0.004; }
    // cuencas de los ojos
    const ex = Math.abs(nx) - 0.36, ey = ny - 0.08;
    if (nz > 0.6 && ex * ex + ey * ey * 1.6 < 0.035) z -= 0.007;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Nariz: puente, punta y aletas (un solo volumen). */
export function noseGeo() {
  const g = loft(smoothRings([
    [0.03, 0.007, 0.004, 0.004, 0], [0.0, 0.009, 0.01, 0.004, 0.0], [-0.03, 0.012, 0.018, 0.005, 0.002],
    [-0.045, 0.017, 0.02, 0.006, 0.0], [-0.054, 0.013, 0.012, 0.006, -0.002],
  ], 2), { seg: 12, capTop: true, capBot: true });
  return g;
}

/** Pelo despeinado: casquete + mechones (todo en una geometría). */
export function hairGeo(style = 'messy', seed = 3) {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const parts = [];
  const R = 0.114;
  // casquete: deja libre la frente (nace a la altura de las cejas+) y baja por la nuca
  const cap = new THREE.SphereGeometry(R, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.78);
  const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const zf = z / R, side = Math.abs(x) / R;
    // altura mínima: alta en la frente, media en las sienes, baja en la nuca
    const thr = zf > 0 ? 0.03 * zf + 0.014 : 0.014 + 0.1 * zf;
    // por detrás se ciñe a la nuca (no flota)
    if (zf < -0.3 && y < -0.03) { x *= 0.94; z *= 0.95; }
    if (y < thr) y = thr + (y - thr) * 0.08;
    const n = 1 + 0.03 * Math.sin(x * 140 + z * 50) * Math.sin(z * 110 + y * 60);
    cp.setXYZ(i, x * 0.9 * n, y * 1.08 * n, z * 1.04 * n);
  }
  cap.computeVertexNormals();
  parts.push({ geo: cap, m: M4(0, 0.0, -0.004) });
  if (style === 'buzz') return mergeGeos(parts);
  // mechones: hojas aplastadas que siguen el cráneo, peinadas hacia delante
  // y a un lado (despeinado natural, sin pinchos)
  const n = style === 'short' ? 26 : 44;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const az = r() * Math.PI * 2;
    const el = 0.42 + r() * 1.1;
    if (Math.cos(az) > 0.5 && el < 0.62) continue;            // la cara queda libre
    const nrm = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    const pos = new THREE.Vector3(nrm.x * R * 0.9, nrm.y * R * 1.08, nrm.z * R * 1.04);
    const tf = new THREE.Vector3(0.25, 0, 1).addScaledVector(nrm, -nrm.z).normalize();      // hacia delante
    const td = new THREE.Vector3(0, -1, 0).addScaledVector(nrm, nrm.y).normalize();        // hacia abajo
    const top = nrm.y;
    const dir = new THREE.Vector3().addScaledVector(tf, 0.5 + 0.4 * top).addScaledVector(td, 0.55 * (1 - top)).addScaledVector(nrm, 0.22 + r() * 0.12).normalize();
    const len = (style === 'short' ? 0.03 : 0.042) + r() * 0.025;
    const cone = new THREE.ConeGeometry(0.022 + r() * 0.01, len, 6, 1);
    cone.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    // aplastar hacia la cabeza: girar el eje local Z hacia la normal
    const m = new THREE.Matrix4().compose(pos.addScaledVector(nrm, -0.006), q, new THREE.Vector3(1, 1, 0.26 + r() * 0.1));
    parts.push({ geo: cone, m });
  }
  // flequillo: mechones que caen sobre la frente hacia un lado
  for (let i = 0; i < 7; i++) {
    const x = -0.055 + i * 0.018 + (r() - 0.5) * 0.008;
    const len = 0.045 + r() * 0.025;
    const cone = new THREE.ConeGeometry(0.017, len, 5, 1);
    cone.translate(0, len / 2, 0);
    parts.push({ geo: cone, m: M4(x, 0.064 + r() * 0.01, 0.088 - Math.abs(x) * 0.25, Math.PI * 0.66 + r() * 0.15, 0, 0.45 + (r() - 0.5) * 0.3, 1, 1, 0.4) });
  }
  return mergeGeos(parts);
}

/* ---------------------------------------------------- cara completa */

/** Rasgos sobre la cabeza ya creada (origen de la cabeza = pivote del cuello). */
export function addFace(head, M, opts = {}) {
  const y0 = 0.11;                               // centro del cráneo sobre el pivote
  const skull = mesh(headGeo(), M.skin, 0, y0, 0.004);
  head.add(skull);
  const nose = mesh(noseGeo(), M.skin, 0, y0 + 0.022, 0.094);
  head.add(nose);
  for (const s of [1, -1]) {
    // ojo: blanco, iris, pupila, párpado superior
    const ex = s * 0.035, ey = y0 + 0.014, ez = 0.089;
    const ER = 0.0112;
    head.add(mesh(new THREE.SphereGeometry(ER, 14, 10), M.eyeW, ex, ey, ez));
    const iris = mesh(new THREE.SphereGeometry(0.0062, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.iris, ex, ey, ez + ER - 0.0034);
    iris.rotation.x = Math.PI / 2; head.add(iris);
    const pup = mesh(new THREE.SphereGeometry(0.003, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), M.pupil, ex, ey, ez + ER - 0.0012);
    pup.rotation.x = Math.PI / 2; head.add(pup);
    // párpados superior (algo caído: mirada seria) e inferior
    const lid = mesh(new THREE.SphereGeometry(ER + 0.0012, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), M.skin, ex, ey, ez);
    lid.rotation.x = 0.5; head.add(lid);
    const low = mesh(new THREE.SphereGeometry(ER + 0.0008, 14, 6, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32), M.skin, ex, ey, ez);
    low.rotation.x = -0.25; head.add(low);
    // ceja gruesa, algo fruncida (gesto decidido)
    const brow = mesh(new THREE.CapsuleGeometry(0.0058, 0.03, 3, 6), M.brow, s * 0.037, y0 + 0.037, 0.1);
    brow.rotation.set(0, s * 0.3, Math.PI / 2 + s * 0.14);
    head.add(brow);
    // oreja: pabellón y lóbulo pegados al lateral del cráneo
    const ear = mesh(new THREE.TorusGeometry(0.017, 0.0068, 6, 12), M.skin, s * 0.088, y0 + 0.002, -0.008);
    ear.rotation.set(0, s * 1.35, 0); ear.scale.set(0.7, 1.3, 1);
    head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.013, 8, 6), M.skin, s * 0.085, y0, -0.006, 0.6, 1.2, 1));
  }
  // labios: superior e inferior
  const upper = mesh(new THREE.CapsuleGeometry(0.0034, 0.026, 3, 8), M.lips, 0, y0 - 0.043, 0.1, 1, 1, 0.8);
  upper.rotation.z = Math.PI / 2; head.add(upper);
  const lower = mesh(new THREE.CapsuleGeometry(0.0044, 0.022, 3, 8), M.lips, 0, y0 - 0.0505, 0.0975, 1, 1, 0.8);
  lower.rotation.z = Math.PI / 2; head.add(lower);
  mergeByMaterial(head);
  return {};
}

/* ---------------------------------------------------- equipo del corredor */

/** Superficie del torso (para correas que se ciñen al cuerpo). */
function torsoPoint(y, a, pad = 0.012) {
  // misma silueta que torsoGeo (interpolada de forma sencilla)
  const T = [[-0.03, 0.132, 0.094, 0.092], [0.06, 0.127, 0.094, 0.09], [0.15, 0.131, 0.102, 0.094], [0.24, 0.15, 0.118, 0.1],
    [0.32, 0.168, 0.13, 0.106], [0.39, 0.182, 0.125, 0.108], [0.45, 0.178, 0.1, 0.1], [0.5, 0.14, 0.08, 0.085]];
  let i = 0;
  while (i < T.length - 2 && T[i + 1][0] < y) i++;
  const A = T[i], B = T[i + 1], k = Math.max(0, Math.min(1, (y - A[0]) / (B[0] - A[0])));
  const L = (j) => A[j] + (B[j] - A[j]) * k;
  const ca = Math.cos(a);
  return new THREE.Vector3((L(1) + pad) * Math.sin(a), y, ((ca >= 0 ? L(2) : L(3)) + pad) * ca);
}

/** Correa plana que sigue una curva (cinta, no tubo). */
function bandGeo(points, width = 0.022, thick = 0.004) {
  const curve = new THREE.CatmullRomCurve3(points);
  const N = 40, pos = [], idx = [], uv = [];
  const up = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    // normal hacia fuera del cuerpo (desde el eje Y)
    const out = new THREE.Vector3(p.x, 0, p.z).normalize();
    up.crossVectors(tg, out).normalize();
    for (const [sw, so] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      pos.push(p.x + up.x * sw * width / 2 + out.x * so * thick, p.y + up.y * sw * width / 2, p.z + up.z * sw * width / 2 + out.z * so * thick);
      uv.push(t * 6, sw > 0 ? 1 : 0);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = (i + 1) * 4 + k, d = (i + 1) * 4 + ((k + 1) % 4);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Chaleco, correas cruzadas, pañuelo y cinturón con bolsa (en el tronco). */
export function buildRunnerTorsoGear(M) {
  const g = new THREE.Group();
  // chaleco de cuero abierto por delante (sobre la camiseta)
  const V = [
    [0.02, 0.142, 0.104, 0.1], [0.12, 0.14, 0.11, 0.102], [0.22, 0.158, 0.128, 0.108],
    [0.31, 0.176, 0.14, 0.114], [0.39, 0.19, 0.134, 0.116], [0.45, 0.186, 0.11, 0.11], [0.49, 0.15, 0.09, 0.094],
  ];
  const vest = mesh(loft(smoothRings(V, 2), { seg: 26, a0: 0.42, a1: Math.PI * 2 - 0.42 }), M.leather);
  vest.material = M.leather.clone(); vest.material.side = THREE.DoubleSide;
  g.add(vest);
  // ribete del chaleco (bordes delanteros)
  for (const s of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 6; i++) { const y = 0.02 + i * 0.078; pts.push(torsoPoint(y, s * 0.42, 0.016)); }
    g.add(mesh(bandGeo(pts, 0.012, 0.004), M.leatherDark));
  }
  // correas cruzadas (bandolera en X) delante y detrás, con hebilla central
  const strapPath = (s, back) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = 0.47 - 0.43 * t;
      let a = s * (0.85 - 1.7 * t);
      if (back) a = Math.PI - a;
      pts.push(torsoPoint(y, a, 0.022));
    }
    return pts;
  };
  for (const s of [1, -1]) {
    g.add(mesh(bandGeo(strapPath(s, false), 0.028, 0.005), M.strap));
    g.add(mesh(bandGeo(strapPath(s, true), 0.028, 0.005), M.strap));
  }
  // anillo/hebilla en el cruce del pecho y la espalda
  const ring = new THREE.TorusGeometry(0.017, 0.004, 6, 14);
  const pf = torsoPoint(0.255, 0, 0.03), pb = torsoPoint(0.255, Math.PI, 0.03);
  g.add(mesh(ring, M.metal, pf.x, pf.y, pf.z));
  const rb = mesh(ring, M.metal, pb.x, pb.y, pb.z); g.add(rb);
  // pañuelo al cuello: anillo grueso arrugado + pico delantero
  const sc = loft(smoothRings([[0.5, 0.1, 0.09, 0.09], [0.53, 0.09, 0.085, 0.08], [0.575, 0.066, 0.064, 0.062]], 2), { seg: 20 });
  const sp = sc.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), z = sp.getZ(i), a = Math.atan2(x, z), k = 1 + 0.08 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13);
    sp.setXYZ(i, x * k, sp.getY(i), z * k);
  }
  sc.computeVertexNormals();
  const scarf = mesh(sc, M.scarf); scarf.material = M.scarf.clone(); scarf.material.side = THREE.DoubleSide;
  g.add(scarf);
  const tip = new THREE.ConeGeometry(0.06, 0.12, 4, 1);
  const tipM = mesh(tip, M.scarf, 0, 0.45, 0.095);
  tipM.rotation.set(Math.PI + 0.22, Math.PI / 4, 0); tipM.scale.set(1, 1, 0.3);
  g.add(tipM);
  // cinturón ancho con hebilla, bolsa al costado
  g.add(mesh(loft([[-0.03, 0.142, 0.104, 0.1], [0.03, 0.142, 0.104, 0.1]], { seg: 24 }), M.leatherDark));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.05, 0.012), M.metal, 0, 0, 0.106));
  g.add(mesh(new THREE.BoxGeometry(0.038, 0.03, 0.014), M.leatherDark, 0, 0, 0.11));
  const pouch = new THREE.Group();
  pouch.add(mesh(new THREE.BoxGeometry(0.075, 0.085, 0.045), M.leather, 0, -0.045, 0));
  pouch.add(mesh(new THREE.BoxGeometry(0.079, 0.035, 0.05), M.leatherDark, 0, -0.012, 0.002));
  pouch.add(mesh(new THREE.SphereGeometry(0.006, 6, 4), M.metal, 0, -0.03, 0.027));
  pouch.position.set(0.12, 0.0, 0.07); pouch.rotation.y = 0.75;
  g.add(pouch);
  mergeByMaterial(g);
  return g;
}

/** Carcaj con flechas a la cadera derecha (se muestra si tienes arco). */
export function buildQuiver(M) {
  const q = new THREE.Group();
  q.add(mesh(loft([[-0.2, 0.034, 0.034, 0.034], [0.0, 0.04, 0.04, 0.04], [0.14, 0.044, 0.044, 0.044]], { seg: 12, capBot: true }), M.leather));
  q.add(mesh(new THREE.TorusGeometry(0.044, 0.006, 6, 14).rotateX(Math.PI / 2), M.leatherDark, 0, 0.14, 0));
  q.add(mesh(new THREE.TorusGeometry(0.039, 0.005, 6, 14).rotateX(Math.PI / 2), M.leatherDark, 0, -0.1, 0));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, x = Math.sin(a) * 0.018, z = Math.cos(a) * 0.018;
    q.add(mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 5), M.wood, x, 0.19, z));
    const f = mesh(new THREE.PlaneGeometry(0.014, 0.05), M.fletch, x, 0.22, z); f.rotation.y = a; q.add(f);
  }
  mergeByMaterial(q);
  q.position.set(-0.15, -0.03, -0.08);
  q.rotation.set(0.35, 0, -0.35);
  return q;
}

/** Brazal de cuero con cordones (en el antebrazo, desde el codo). */
export function buildBracer(M, side = 1) {
  const b = new THREE.Group();
  b.add(mesh(loft(smoothRings([[-0.075, 0.052, 0.05, 0.052], [-0.15, 0.046, 0.044, 0.045], [-0.23, 0.038, 0.035, 0.036]], 2), { seg: 16 }), M.leatherDark));
  b.children[0].material = M.leatherDark.clone(); b.children[0].material.side = THREE.DoubleSide;
  // cordones cruzados por fuera
  for (let i = 0; i < 4; i++) {
    const y = -0.09 - i * 0.035;
    const lace = mesh(new THREE.TorusGeometry(0.048 - i * 0.003, 0.0025, 4, 12, 0.9), M.scarf, 0, y, 0);
    lace.rotation.set(Math.PI / 2, 0, side * Math.PI / 2 - 0.45);
    b.add(lace);
  }
  return mergeByMaterial(b);
}

/** Rodillera de cuero (en la rodilla). */
export function buildKneePad(M) {
  const k = new THREE.Group();
  const pad = mesh(new THREE.SphereGeometry(0.062, 14, 10, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.6), M.leatherDark, 0, -0.012, -0.008);
  pad.scale.set(0.95, 1.15, 0.8);
  pad.material = M.leatherDark.clone(); pad.material.side = THREE.DoubleSide;
  k.add(pad);
  const strap = mesh(new THREE.TorusGeometry(0.062, 0.005, 5, 18), M.strap, 0, -0.03, -0.045);
  strap.rotation.x = Math.PI / 2; k.add(strap);
  return k;
}
