/* =============================================================
   Misión 7C (parte 1, §13-14) — Anatomía procedural de las criaturas.

   Sustituye las «esferas y palos» de la M6B por formas continuas:
   un TUBO de sección elíptica que recorre una línea (espina, cuello,
   cráneo, hueso de la pata, cola) con anchura, altura dorsal y altura
   ventral propias en cada punto. Así salen un tórax hondo y una cintura
   recogida, un cráneo con stop y hocico, un muslo musculoso que se
   afina hasta el corvejón o una cola que engorda y se afila.

   Sin recursos externos (geometría propia) y barata: un tubo de 9 puntos
   y 14 lados son ~400 vértices. La costura de la UV se duplica y sus
   normales se promedian (sin arista visible). La UV recorre: u alrededor
   (0 = lado «arriba» del tubo, 0,5 = vientre) y v a lo largo, en metros
   × vK, para que el pelo tenga la misma densidad en todo el cuerpo.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

const _t = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3();

/** Interpola (Catmull-Rom) la lista de nudos: posiciones y radios. */
function smooth(knots, sub) {
  const out = [], n = knots.length;
  const lerpK = (a, b, c, d, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  };
  const keys = ['x', 'y', 'z', 'w', 'up', 'dn'];
  for (let i = 0; i < n - 1; i++) {
    const p0 = knots[Math.max(0, i - 1)], p1 = knots[i], p2 = knots[i + 1], p3 = knots[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, r = {};
      for (const k of keys) r[k] = lerpK(p0[k], p1[k], p2[k], p3[k], t);
      r.w = Math.max(0.002, r.w); r.up = Math.max(0.002, r.up); r.dn = Math.max(0.002, r.dn);
      out.push(r);
    }
  }
  out.push({ ...knots[n - 1] });
  return out;
}

/**
 * Tubo anatómico.
 * knots: [[x, y, z, w, up, dn?], …] — centro, semiancho lateral, semialto hacia «arriba» y hacia «abajo».
 * opts: { seg=14, sub=3, upRef=[0,1,0] (qué es «arriba» de la sección), capA, capB (redondea los extremos),
 *         vK=1.6 (repeticiones de la textura por metro), sideRef=[1,0,0] }
 */
// M7C (§19): nivel de detalle de la plantilla que se está construyendo (1 = máximo). Las especies pequeñas
// y las medianas no necesitan 14 lados por sección a la distancia de juego: menos triángulos en el móvil.
let LOD = 1;
export function setLod(k) { LOD = Math.max(0.4, Math.min(1, k)); }
export function tube(knots, opts = {}) {
  const seg = Math.max(5, Math.round((opts.seg || 14) * LOD)), sub = Math.min(opts.sub ?? 3, LOD < 0.7 ? 2 : 3);
  const K = knots.map((k) => ({ x: k[0], y: k[1], z: k[2], w: k[3], up: k[4], dn: k[5] ?? k[4] }));
  let P = K.length > 2 && sub > 1 ? smooth(K, sub) : K;
  // extremos redondeados con anillos que se cierran (casquete): sin abanicos que estiren la textura
  const dome = (end, k) => {
    if (!k) return [];
    const c = end ? P[P.length - 1] : P[0], n = end ? P[P.length - 2] : P[1];
    const d = new THREE.Vector3(c.x - n.x, c.y - n.y, c.z - n.z).normalize(), r = Math.min(c.w, (c.up + c.dn) / 2) * k;
    return (seg <= 8 ? [0.55, 0.93] : [0.45, 0.8, 0.97]).map((f) => { const a = f * Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a);
      return { x: c.x + d.x * r * sn, y: c.y + d.y * r * sn, z: c.z + d.z * r * sn, w: c.w * cs, up: c.up * cs, dn: c.dn * cs }; });
  };
  const kA = opts.capA === false ? 0 : (opts.capA ?? 0.6), kB = opts.capB === false ? 0 : (opts.capB ?? 0.6);
  P = [...dome(false, kA).reverse(), ...P, ...dome(true, kB)];
  const upRef = new THREE.Vector3(...(opts.upRef || [0, 1, 0]));
  const sideRef = new THREE.Vector3(...(opts.sideRef || [1, 0, 0]));
  const vK = opts.vK ?? 1.6;
  const pos = [], uv = [], idx = [];
  const cols = seg + 1;
  let len = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], c = P[i];
    _t.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    // lado: la referencia lateral sin su componente a lo largo del tubo
    _s.copy(sideRef).addScaledVector(_t, -sideRef.dot(_t));
    if (_s.lengthSq() < 1e-6) _s.set(0, 0, 1).addScaledVector(_t, -_t.z);
    _s.normalize();
    _u.crossVectors(_t, _s).normalize();
    if (_u.dot(upRef) < 0) { _u.negate(); }
    if (i > 0) { const q = P[i - 1]; len += Math.hypot(c.x - q.x, c.y - q.y, c.z - q.z); }
    for (let j = 0; j < cols; j++) {
      const ang = (j / seg) * Math.PI * 2, sa = Math.sin(ang), ca = Math.cos(ang);
      const r = ca >= 0 ? c.up : c.dn;
      pos.push(c.x + _s.x * c.w * sa + _u.x * r * ca, c.y + _s.y * c.w * sa + _u.y * r * ca, c.z + _s.z * c.w * sa + _u.z * r * ca);
      uv.push(j / seg, len * vK);
    }
  }
  const rows = P.length;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // tapas: un vértice central adelantado (extremo redondeado)
  const cap = (i, dir, k) => {
    const c = P[i], n = P[i + (dir < 0 ? 1 : -1)];
    _t.set(c.x - n.x, c.y - n.y, c.z - n.z).normalize();
    const r = Math.min(c.w, (c.up + c.dn) / 2) * k;
    const ci = pos.length / 3;
    pos.push(c.x + _t.x * r, c.y + _t.y * r, c.z + _t.z * r); uv.push(0.5, (dir < 0 ? -0.05 : len + 0.05) * vK);
    for (let j = 0; j < seg; j++) {
      const a = i * cols + j, b = a + 1;
      if (dir < 0) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  };
  if (kA) cap(0, -1, 0.05);
  if (kB) cap(rows - 1, 1, 0.05);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // la costura (j = 0 y j = seg) comparte normal
  const nor = g.attributes.normal;
  for (let i = 0; i < rows; i++) {
    const a = i * cols, b = a + seg;
    const x = nor.getX(a) + nor.getX(b), y = nor.getY(a) + nor.getY(b), z = nor.getZ(a) + nor.getZ(b), l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(a, x / l, y / l, z / l); nor.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** Pata con dedos: almohadilla ovalada y 4 dedos (lobo, carroñero, rata). */
export function pawGeo(r) {
  const list = [];
  list.push(tube([[0, 0.25 * r, 0.25 * r, r * 0.8, r * 0.45, r * 0.25], [0, 0.18 * r, -0.45 * r, r * 0.95, r * 0.4, r * 0.25], [0, 0.12 * r, -0.9 * r, r * 0.75, r * 0.3, r * 0.2]], { seg: 8, sub: 1, upRef: [0, 1, 0] }));
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * r * 0.42, z = -r * (1.05 + (i === 1 || i === 2 ? 0.12 : 0));
    list.push(tube([[x, 0.14 * r, z + 0.2 * r, r * 0.2, r * 0.18, r * 0.12], [x, 0.08 * r, z - 0.2 * r, r * 0.17, r * 0.13, r * 0.08]], { seg: 5, sub: 1, upRef: [0, 1, 0], capA: false }));   // dedos: 5 lados (se ven a 3–10 m)
  }
  return list;
}

/** Pezuña partida (jabalí, carnero). */
export function hoofGeo(r) {
  const list = [];
  for (const s of [-1, 1]) list.push(tube([[s * r * 0.36, r * 0.65, 0.05 * r, r * 0.42, r * 0.42], [s * r * 0.36, r * 0.25, -0.12 * r, r * 0.46, r * 0.5, r * 0.4], [s * r * 0.3, 0.04 * r, -0.4 * r, r * 0.28, r * 0.3, r * 0.06]], { seg: 7, sub: 1, upRef: [0, 0, -1] }));
  return list;
}

/** Oreja: hoja cóncava (más fina por detrás), sale hacia +Y. */
export function earGeo(h, w) {
  return tube([[0, 0, 0, w, w * 0.45, w * 0.2], [0, h * 0.45, 0, w * 0.9, w * 0.35, w * 0.12], [0, h, 0, w * 0.12, w * 0.06, w * 0.04]], { seg: 8, sub: 2, upRef: [0, 0, -1], sideRef: [1, 0, 0], capB: 0.2 });
}

/** Garra o diente curvo (cono que se dobla), sale hacia +Y. */
export function clawGeo(h, r, bend = 0.35) {
  return tube([[0, 0, 0, r, r], [0, h * 0.5, -h * bend * 0.3, r * 0.65, r * 0.65], [0, h, -h * bend, r * 0.08, r * 0.08]], { seg: 6, sub: 2, upRef: [0, 0, -1], capB: 0.1 });
}

/** Roca irregular (centinela): icosaedro desplazado con ruido determinista. */
export function rockGeo(seed = 1, rough = 0.22, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  let s = seed * 9973 >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const off = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!off.has(k)) off.set(k, 1 + (rnd() - 0.5) * 2 * rough);
    const f = off.get(k);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  const ng = g.toNonIndexed(); ng.computeVertexNormals();   // facetas: piedra tallada
  // UV por proyección en caja (la textura de piedra no se estira)
  const q = ng.attributes.position, n = ng.attributes.normal, uv = new Float32Array(q.count * 2);
  for (let i = 0; i < q.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax > ay && ax > az ? [q.getZ(i), q.getY(i)] : ay > az ? [q.getX(i), q.getZ(i)] : [q.getX(i), q.getY(i)];
    uv[i * 2] = u * 0.5 + 0.5; uv[i * 2 + 1] = v * 0.5 + 0.5;
  }
  ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return ng;
}
