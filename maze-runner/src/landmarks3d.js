/* =============================================================
   EXP-01B — Hitos monumentales de la Región 3 (src/worldx3.js → w.landmarks).

   Las estatuas de los Colosos, los arcos, las torres de las Murallas y del
   Paso del Verdugo, la raíz madre del Umbral y el gran árbol del Bosque
   Hundido miden 30–50 u: muy por encima de los muros (≤ 26 u), así que se
   ven desde lejos, por encima de los pasillos, y orientan.

   Geometría procedimental (sin modelos ni dependencias nuevas), una malla
   fusionada por material y por hito. Lo que se puede tocar (pedestal,
   pilares, base de la torre, tronco) es muro de verdad en la rejilla:
   aquí sólo se dibuja lo que queda por encima o lo que cubre la caja.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

// uv en metros (la textura de piedra repite cada ~4 u, como en los muros)
function metricUV(g, sx, sy) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / 4, uv.getY(i) * sy / 4);
  return g;
}
function paint(g, r, gg, b) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
function place(g, x, y, z, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
const box = (w, h, d, k = 1) => paint(metricUV(new THREE.BoxGeometry(w, h, d), Math.max(w, d), h), k, k * 0.98, k * 0.95);
const cyl = (r0, r1, h, seg = 12, k = 1) => paint(metricUV(new THREE.CylinderGeometry(r0, r1, h, seg, 1), Math.PI * 2 * Math.max(r0, r1), h), k, k * 0.98, k * 0.95);
const sph = (r, k = 1) => paint(metricUV(new THREE.SphereGeometry(r, 12, 8), Math.PI * 2 * r, Math.PI * r), k, k * 0.98, k * 0.95);

/* ------------------------------------------------------------ cada hito */

// cilindro entre dos puntos (brazos, ramas)
function limb(a, b, r0, r1, k = 1) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = cyl(r1, r0, L, 9, k);   // r0 en A (abajo de la geometría), r1 en B
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q);
  const m = A.clone().add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

// un gigante encapuchado, con las dos manos sobre el pomo de una espada
// clavada delante (de pie sobre su pedestal de 5 u)
function coloso(l) {
  const H = l.h, b = l.base || 5, s = (H - b) / 36, parts = [];
  const knee = b + 9 * s, hip = b + 16 * s, sh = b + 28 * s, z = 0;
  // EXP-01C §13: el pedestal es de 4×4 u y el bajo del manto medía 7,2·s de radio (5–8 u):
  // la estatua quedaba como una campana flotando sobre el nicho. Ahora el manto se recoge
  // en los pies, que apoyan en una cornisa sobre el pedestal, y se abre hacia la rodilla.
  parts.push(place(box(4.6, 0.6, 4.6, 0.86), 0, b + 0.3, z));                                        // cornisa del pedestal
  parts.push(place(cyl(2.05, 2.05, 0.9, 12, 0.84), 0, b + 0.6 + 0.45, z));                           // pies y repulgo
  parts.push(place(cyl(5.4 * s, 2.05, knee - b - 1.5, 12, 0.9), 0, b + 1.5 + (knee - b - 1.5) / 2, z)); // bajo del manto
  parts.push(place(cyl(4.6 * s, 5.4 * s, hip - knee, 12, 0.93), 0, knee + (hip - knee) / 2, z));     // manto
  parts.push(place(cyl(5.2 * s, 4.4 * s, sh - hip, 12, 0.96), 0, hip + (sh - hip) / 2, z));          // pecho, más ancho arriba
  parts.push(place(box(12.5 * s, 2.6 * s, 5.4 * s, 0.9), 0, sh, z));                                  // hombros
  parts.push(place(sph(2.6 * s, 0.82), 0, sh + 3.6 * s, 0.6 * s));                                    // cabeza (en sombra)
  parts.push(place(cyl(1.0 * s, 3.8 * s, 7.4 * s, 12, 0.88), 0, sh + 4.2 * s, -0.5 * s, 0, -0.22));    // capucha
  const pommel = [0, sh - 9 * s, 5.2 * s];
  for (const sd of [-1, 1]) {
    const shoulder = [sd * 5.4 * s, sh - 0.4 * s, z], elbow = [sd * 5.8 * s, sh - 6.5 * s, 2.6 * s], hand = [sd * 1.1 * s, pommel[1] + 0.6 * s, pommel[2]];
    parts.push(limb(shoulder, elbow, 1.9 * s, 1.6 * s, 0.93));
    parts.push(limb(elbow, hand, 1.6 * s, 1.3 * s, 0.93));
    parts.push(place(sph(1.4 * s, 0.9), ...hand));                                                    // puño
  }
  // la espada: pomo, puño, guarda y hoja hasta el pedestal
  const blade0 = b, guard = pommel[1] - 3.6 * s;
  parts.push(place(sph(1.0 * s, 0.75), pommel[0], pommel[1] + 1.4 * s, pommel[2]));
  parts.push(place(box(0.9 * s, 3.6 * s, 0.9 * s, 0.7), pommel[0], pommel[1] - 1.2 * s, pommel[2]));
  parts.push(place(box(8 * s, 0.9 * s, 1.2 * s, 0.8), pommel[0], guard, pommel[2]));
  parts.push(place(box(1.8 * s, guard - blade0, 0.45 * s, 1.1), pommel[0], blade0 + (guard - blade0) / 2, pommel[2]));
  const g = mergeGeometries(parts.map(strip));
  // mira hacia la avenida (face ±1 en y)
  place(g, l.x, 0, l.y, (l.face || 1) > 0 ? 0 : Math.PI);
  return g;
}

// arco monumental: dos pilares (su base es muro de verdad) y la arcada encima
function arco(l) {
  const [ax, ay] = l.a, [bx, by] = l.b, span = Math.hypot(bx - ax, by - ay), H = l.h;
  const pier = H * 0.7, parts = [];
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    parts.push(place(box(3.4, pier, 3.4, 0.95), x, pier / 2, y));
    parts.push(place(box(4.4, 1.4, 4.4, 0.85), x, pier + 0.7, y));                                   // capitel
  }
  // la arcada: medio anillo apoyado en los capiteles, y el ático encima
  const R = span / 2, mx = (ax + bx) / 2, my = (ay + by) / 2, ang = Math.atan2(by - ay, bx - ax);
  const ring = paint(metricUV(new THREE.TorusGeometry(R, 1.7, 8, 24, Math.PI), Math.PI * R, 3.4), 0.93, 0.91, 0.88);
  parts.push(place(ring, 0, 0, 0));
  const top = pier + 1.4, attic = Math.max(2, H - top - R);
  parts.push(place(box(span + 4.4, attic, 3.4, 0.9), 0, R + attic / 2, 0));
  const g = mergeGeometries(parts.slice(0, 4).map(strip));
  const a = mergeGeometries(parts.slice(4).map(strip));
  place(a, mx, top, my, -ang);
  return mergeGeometries([g, a]);
}

// torre cuadrada, ligeramente ataludada, con almenas; rota si toca
function torre(l, rng) {
  const H = l.h, parts = [];
  parts.push(place(cyl(3.0 * Math.SQRT2, 3.6 * Math.SQRT2, H, 4, 0.95), l.x, H / 2, l.y, Math.PI / 4));
  parts.push(place(box(7.6, 1.6, 7.6, 0.85), l.x, H + 0.8, l.y));
  for (let k = 0; k < 4; k++) {
    if (rng() < 0.3) continue;                                                                         // una almena caída
    const a = (k / 4) * Math.PI * 2;
    parts.push(place(box(1.6, 2.4, 1.6, 0.9), l.x + Math.cos(a) * 3, H + 2.8, l.y + Math.sin(a) * 3));
  }
  parts.push(place(box(0.8, 3, 0.4, 0.2), l.x, H * 0.75, l.y - 3.2));                                 // tronera
  return mergeGeometries(parts.map(strip));
}

// raíces que salen de la roca y se enredan sobre la bajada
function raizmadre(l) {
  const parts = [];
  const top = new THREE.Vector3(l.x, l.h, l.y);
  for (const [fx, fy] of l.feet) {
    const base = new THREE.Vector3(fx, 0, fy);
    const mid = base.clone().lerp(top, 0.5); mid.y = l.h * 0.85;
    const curve = new THREE.CatmullRomCurve3([base, new THREE.Vector3(fx, l.h * 0.35, fy), mid, top]);
    parts.push(paint(metricUV(new THREE.TubeGeometry(curve, 20, 1.6, 7, false), 40, 10), 0.55, 0.45, 0.36));
  }
  parts.push(place(sph(4.5, 0.5), l.x, l.h, l.y));                                                     // el nudo
  return mergeGeometries(parts.map(strip));
}

// el gran árbol del Bosque Hundido: tronco que cubre la caja de 4×4, raíces
// en el suelo y ramas que se extienden bajo la piedra del techo
function arbol(l, rng) {
  const H = l.h, parts = [];
  parts.push(place(cyl(2.9, 3.5, H, 14, 0.62), l.x, H / 2, l.y));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rng() * 0.4;
    const root = new THREE.CatmullRomCurve3([new THREE.Vector3(l.x + Math.cos(a) * 2.6, 1.6, l.y + Math.sin(a) * 2.6), new THREE.Vector3(l.x + Math.cos(a) * 5, 0.4, l.y + Math.sin(a) * 5), new THREE.Vector3(l.x + Math.cos(a) * 7.5, -0.2, l.y + Math.sin(a) * 7.5)]);
    parts.push(paint(metricUV(new THREE.TubeGeometry(root, 8, 0.6, 6, false), 8, 4), 0.5, 0.4, 0.32));
    const br = new THREE.CatmullRomCurve3([new THREE.Vector3(l.x, H * 0.62, l.y), new THREE.Vector3(l.x + Math.cos(a) * 7, H * 0.85, l.y + Math.sin(a) * 7), new THREE.Vector3(l.x + Math.cos(a) * 16, H - 0.8, l.y + Math.sin(a) * 16)]);
    parts.push(paint(metricUV(new THREE.TubeGeometry(br, 12, 0.9, 6, false), 16, 6), 0.52, 0.42, 0.34));
  }
  return mergeGeometries(parts.map(strip));
}

// troncos y raíces de 2×2 u (muro en la rejilla): un cilindro de corteza que tapa la caja
function trunk(d, k) {
  return place(paint(metricUV(new THREE.CylinderGeometry(1.5, 1.75, d.hh, 9, 1), 10, d.hh), k, k * 0.82, k * 0.66), d.x + d.w / 2, d.hh / 2, d.y + d.h / 2);
}

/** Construye los hitos del piso `floor`. Devuelve { root, colliders } (los
    colisionadores son para la cámara volumétrica: sólo lo que no es ya muro). */
export function buildLandmarks(world, floor, mats) {
  const root = new THREE.Group();
  root.name = 'landmarks-r3';
  const stone = [], wood = [];
  let seed = 1;
  for (const l of world.landmarks || []) {
    if ((l.floor || 0) !== floor) continue;
    seed = (seed * 16807 + Math.round(l.x * 7 + l.y)) % 2147483647;
    let s = seed;
    const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    if (l.kind === 'coloso') stone.push(coloso(l));
    else if (l.kind === 'arco') stone.push(arco(l));
    else if (l.kind === 'torre') stone.push(torre(l, rng));
    else if (l.kind === 'raizmadre') wood.push(raizmadre(l));
    else if (l.kind === 'arbol') wood.push(arbol(l, rng));
  }
  for (const s of world.sectors || []) {
    if (s.floor !== floor) continue;
    for (const d of s.details || []) {
      if (d.kind === 'tronco') wood.push(trunk(d, 0.55));
      else if (d.kind === 'raiz') wood.push(trunk(d, 0.5));
    }
  }
  const add = (list, mat) => {
    if (!list.length) return;
    const m = new THREE.Mesh(mergeGeometries(list.map(strip)), mat);
    m.castShadow = true; m.receiveShadow = true;
    root.add(m);
  };
  add(stone, mats.stone);
  add(wood, mats.wood);
  return { root, colliders: root.children };
}
