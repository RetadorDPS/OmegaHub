/* =============================================================
   EXP-01B §5 — Aspecto del vestido de la Región 3 (src/vestido.js).

   Caídos: un esqueleto articulado (pelvis, columna, costillas, cráneo,
   brazos y piernas entre articulaciones) con ocho poses distintas y
   variación por pieza (giros, cráneo rodado, yelmo oxidado, ropa de
   color distinto, un antebrazo que falta…), más el ajuar de su escena.
   Decorado: hogueras frías, lonas, sacos, cajas, barriles, cuerdas,
   herramientas, marcas en los muros, puertas tapiadas, restos de
   pelea, marcas de arrastre, flechas de tiza y los puestos vacíos del
   Distrito.

   Primitivas con los materiales de discovery3d (mismo tono bajo la
   linterna); discovery3d.mergeStatic las funde por material. Marco
   local: +Z = hacia donde mira la pieza; en las piezas de muro, −Z es
   la piedra. Sin colisiones (como el mobiliario de los refugios).

   Modelos nuevos (M13-B): setDressModel('caido' | 'mochila' |
   'decor.<dk>' | …, fn). fn(p, g) añade su modelo a g y devuelve true;
   si devuelve false, se dibuja la versión procedimental.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { exMats, exGeos, exMesh as mesh } from './discovery3d.js';
import { hashString } from './rng.js';

/* ---------------------------------------------------------- modelos de fuera */
const DRESS_MODELS = new Map();
/** Sustituye el aspecto de un tipo (p. ej. 'caido', 'caido.duelo', 'mochila', 'decor.cajas'). */
export function setDressModel(kind, fn) { if (typeof fn === 'function') DRESS_MODELS.set(kind, fn); else DRESS_MODELS.delete(kind); }

/* ---------------------------------------------------------- materiales propios */
let OWN = null;
function own() {
  if (OWN) return OWN;
  const std = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...o }); m.color.multiplyScalar(0.3); return m; };
  const paint = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  OWN = {
    bone: std(0xd6cbb0), boneDark: std(0x9a8f78), socket: new THREE.MeshBasicMaterial({ color: 0x0a0806 }),
    rags: [std(0x5a4a36), std(0x3e4a3a), std(0x4a3a48), std(0x6a5a40), std(0x2f3a4a)],
    boot: std(0x3a2a1c), leather: std(0x5a3a22), rope: std(0x9a8456), canvas: std(0x5e5238, { side: THREE.DoubleSide }),
    iron: std(0x4a4a4c, { metalness: 0.6, roughness: 0.55 }), rusty: std(0x6e4a2e, { metalness: 0.35, roughness: 0.75 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x3a3a2a, emissive: 0x2a1c08, emissiveIntensity: 0.25, transparent: true, opacity: 0.6, roughness: 0.2 }),
    chalk: paint(0xd8d2c0, 0.8), charcoal: paint(0x0c0a08, 0.8), scratch: paint(0xc8b898, 0.4), stain: paint(0x1a0e08, 0.55),
    blood: paint(0x2a0c06, 0.5), ink: paint(0x2a2016, 0.75), groove: paint(0x050403, 0.7),
  };
  return OWN;
}

/* ---------------------------------------------------------- ayudantes */
const UP = new THREE.Vector3(0, 1, 0), ZF = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function limb(g, a, b, r, mat) {
  _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); _d.subVectors(_b, _a);
  const len = _d.length(); if (len < 1e-4) return null;
  const m = new THREE.Mesh(exGeos().cyl, mat);
  m.position.addVectors(_a, _b).multiplyScalar(0.5);
  m.scale.set(r * 2, len, r * 2);
  m.quaternion.setFromUnitVectors(UP, _d.normalize());
  m.receiveShadow = true; g.add(m);
  return m;
}
const ball = (g, p, r, mat, sx = 1, sy = 1, sz = 1) => mesh(exGeos().ball, mat, p[0], p[1], p[2], r * 2 * sx, r * 2 * sy, r * 2 * sz, g);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rndOf = (seed) => (k) => { const x = Math.sin(seed * 0.0013 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const mirror = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = v; return r; };

/* ---------------------------------------------------------- poses (articulaciones, en metros) */
// L = izquierda (+X), R = derecha (−X). face: hacia dónde mira el cráneo. front: el pecho.
const POSES = {
  sentado: {
    pelvis: [0, 0.13, -0.15], chest: [0, 0.62, -0.3], head: [0.06, 0.78, -0.22], face: [0.3, -0.45, 0.8], front: [0, 0.3, 1],
    shL: [0.18, 0.56, -0.28], elL: [0.26, 0.3, -0.18], haL: [0.24, 0.08, 0.05],
    shR: [-0.18, 0.56, -0.28], elR: [-0.25, 0.32, -0.12], haR: [-0.1, 0.2, 0.12],
    hipL: [0.1, 0.12, -0.12], knL: [0.13, 0.14, 0.32], anL: [0.15, 0.07, 0.76],
    hipR: [-0.1, 0.12, -0.12], knR: [-0.14, 0.38, 0.22], anR: [-0.16, 0.07, 0.5],
  },
  acurrucado: {
    pelvis: [0, 0.13, -0.12], chest: [0, 0.58, -0.18], head: [0, 0.6, 0.06], face: [0, -0.7, 0.7], front: [0, 0, 1],
    shL: [0.17, 0.52, -0.12], elL: [0.22, 0.42, 0.18], haL: [-0.06, 0.45, 0.25],
    shR: [-0.17, 0.52, -0.12], elR: [-0.22, 0.44, 0.17], haR: [0.06, 0.47, 0.24],
    hipL: [0.1, 0.12, -0.08], knL: [0.12, 0.48, 0.18], anL: [0.11, 0.07, 0.15],
    hipR: [-0.1, 0.12, -0.08], knR: [-0.12, 0.48, 0.18], anR: [-0.11, 0.07, 0.15],
  },
  boca_abajo: {
    pelvis: [0, 0.11, -0.35], chest: [0, 0.13, 0.15], head: [0.05, 0.11, 0.38], face: [0.5, -0.6, 0.3], front: [0, -1, 0],
    shL: [0.18, 0.12, 0.12], elL: [0.24, 0.07, 0.42], haL: [0.22, 0.04, 0.7],
    shR: [-0.18, 0.12, 0.12], elR: [-0.3, 0.07, -0.08], haR: [-0.26, 0.04, -0.32],
    hipL: [0.1, 0.11, -0.38], knL: [0.28, 0.08, -0.75], anL: [0.3, 0.07, -1.18],
    hipR: [-0.1, 0.11, -0.38], knR: [-0.12, 0.08, -0.83], anR: [-0.13, 0.16, -1.24],
  },
  de_espaldas: {
    pelvis: [0, 0.1, -0.3], chest: [0, 0.12, 0.2], head: [-0.06, 0.12, 0.42], face: [-0.5, 0.8, 0.2], front: [0, 1, 0],
    shL: [0.18, 0.12, 0.17], elL: [0.42, 0.08, 0.3], haL: [0.6, 0.05, 0.48],
    shR: [-0.18, 0.12, 0.17], elR: [-0.38, 0.08, 0.02], haR: [-0.48, 0.05, -0.2],
    hipL: [0.1, 0.1, -0.33], knL: [0.2, 0.3, -0.68], anL: [0.24, 0.07, -0.98],
    hipR: [-0.1, 0.1, -0.33], knR: [-0.16, 0.09, -0.77], anR: [-0.2, 0.07, -1.2],
  },
  partido: {
    // dos mitades: el tronco hacia +Z (la columna acaba en el corte) y la pelvis con las piernas hacia −Z
    pelvis: [0.12, 0.1, -0.6], chest: [0, 0.12, 0.45], cut: [0, 0.1, 0.12], head: [0.02, 0.12, 0.68], face: [0.4, 0.85, 0.2], front: [0, 1, 0],
    shL: [0.18, 0.12, 0.42], elL: [0.4, 0.07, 0.6], haL: [0.55, 0.05, 0.82],
    shR: [-0.18, 0.12, 0.42], elR: [-0.42, 0.07, 0.36], haR: [-0.62, 0.05, 0.42],
    hipL: [0.22, 0.1, -0.6], knL: [0.26, 0.09, -1.04], anL: [0.28, 0.07, -1.48],
    hipR: [0.02, 0.1, -0.62], knR: [-0.04, 0.12, -1.05], anR: [-0.06, 0.07, -1.5],
  },
  sobre_mesa: {
    pelvis: [0, 0.48, -0.25], chest: [0, 0.86, 0.12], head: [0.06, 0.84, 0.36], face: [0.25, -0.85, 0.35], front: [0, -0.5, 0.85],
    shL: [0.18, 0.86, 0.1], elL: [0.3, 0.78, 0.38], haL: [0.1, 0.79, 0.52],
    shR: [-0.18, 0.86, 0.1], elR: [-0.3, 0.78, 0.36], haR: [-0.12, 0.79, 0.5],
    hipL: [0.1, 0.47, -0.22], knL: [0.12, 0.49, 0.2], anL: [0.14, 0.07, 0.24],
    hipR: [-0.1, 0.47, -0.22], knR: [-0.14, 0.49, 0.18], anR: [-0.18, 0.07, 0.1],
  },
  guardia: {
    pelvis: [0, 0.5, -0.2], chest: [0.03, 0.98, -0.3], head: [0.08, 1.06, -0.13], face: [0.2, -0.6, 0.8], front: [0, 0.1, 1],
    shL: [0.2, 0.93, -0.28], elL: [0.3, 0.68, -0.15], haL: [0.26, 0.55, 0.05],
    shR: [-0.16, 0.93, -0.3], elR: [-0.24, 0.72, -0.08], haR: [-0.2, 0.88, 0.02],
    hipL: [0.1, 0.49, -0.17], knL: [0.14, 0.5, 0.25], anL: [0.16, 0.07, 0.32],
    hipR: [-0.1, 0.49, -0.17], knR: [-0.14, 0.5, 0.25], anR: [-0.13, 0.07, 0.36],
  },
};
// bajo el escombro: boca abajo, con la cabeza hacia el muro (−Z) y las piernas asomando
POSES.bajo_escombro = (() => { const o = {}; for (const [k, v] of Object.entries(POSES.boca_abajo)) o[k] = [-v[0], v[1], -v[2]]; const sw = (a, b) => { const t = o[a]; o[a] = o[b]; o[b] = t; }; for (const j of ['sh', 'el', 'ha', 'hip', 'kn', 'an']) sw(j + 'L', j + 'R'); return o; })();

/** Esqueleto en una pose. v: variación (0..999). Devuelve el grupo y las articulaciones usadas. */
export function buildSkeleton(pose, v = 0, opt = {}) {
  const P = POSES[pose] || POSES.sentado, o = own(), r = rndOf(v + 17);
  const J = mirror(P);
  // variación: manos, codos, rodillas y cabeza se mueven un poco
  for (const k of ['haL', 'haR', 'elL', 'elR', 'knL', 'knR', 'head']) J[k] = [J[k][0] + (r(k.length * 3 + 1) - 0.5) * 0.08, Math.max(0.04, J[k][1] + (r(k.length * 5 + 2) - 0.5) * 0.05), J[k][2] + (r(k.length * 7 + 3) - 0.5) * 0.08];
  const g = new THREE.Group();
  const B = o.bone, BD = o.boneDark;
  // columna (y vértebras), pelvis y caderas
  const top = J.chest, bottom = J.cut || J.pelvis;
  limb(g, bottom, top, 0.022, BD);
  for (let i = 1; i < 7; i++) ball(g, lerp(bottom, top, i / 7), 0.026, BD);
  if (J.cut) { limb(g, J.pelvis, lerp(J.pelvis, [J.pelvis[0], J.pelvis[1], J.pelvis[2] + 0.18], 1), 0.022, BD); }
  ball(g, J.pelvis, 0.1, B, 1.0, 0.55, 0.7);
  limb(g, J.hipL, J.hipR, 0.03, B);
  // costillas: aros alrededor de la columna, de más anchos a más estrechos
  _d.set(top[0] - bottom[0], top[1] - bottom[1], top[2] - bottom[2]).normalize();
  const fr = new THREE.Vector3(...(J.front || [0, 0, 1])).normalize();
  for (let i = 0; i < 5; i++) {
    const t = (J.cut ? 0.15 : 0.45) + i * (J.cut ? 0.16 : 0.11), c = lerp(bottom, top, t), rr = 0.15 - Math.abs(i - 2) * 0.015;
    const m = new THREE.Mesh(exGeos().gear, B);
    m.position.set(c[0] + fr.x * 0.06, c[1] + fr.y * 0.06, c[2] + fr.z * 0.06);
    m.scale.set(rr * 2, rr * 1.5, 0.12);
    m.quaternion.setFromUnitVectors(ZF, _d);
    if (!(opt.missRib && i === 2)) g.add(m);
  }
  // clavículas, brazos y manos
  limb(g, J.shL, J.shR, 0.016, B);
  const noArm = r(31) < 0.12 ? (r(32) < 0.5 ? 'L' : 'R') : '';
  for (const s of ['L', 'R']) {
    ball(g, J['sh' + s], 0.032, B);
    limb(g, J['sh' + s], J['el' + s], 0.02, B);
    if (noArm === s) continue;
    limb(g, J['el' + s], J['ha' + s], 0.016, B);
    ball(g, J['ha' + s], 0.04, BD, 1, 0.35, 1.3);
  }
  // piernas y botas
  for (const s of ['L', 'R']) {
    limb(g, J['hip' + s], J['kn' + s], 0.027, B); ball(g, J['kn' + s], 0.033, B);
    limb(g, J['kn' + s], J['an' + s], 0.021, B);
    const a = J['an' + s], k = J['kn' + s];
    const boot = mesh(exGeos().box, o.boot, a[0], Math.max(0.05, a[1]), a[2], 0.1, 0.1, 0.24, g);
    boot.rotation.y = Math.atan2(a[0] - k[0], a[2] - k[2]) * 0.3;
  }
  // ropa hecha jirones: el torso y los muslos
  const rag = o.rags[v % o.rags.length];
  const mid = lerp(bottom, top, 0.6);
  const shirt = limb(g, lerp(bottom, top, 0.3), top, 0.13, rag); if (shirt) shirt.scale.z = 0.18;
  void mid;
  for (const s of ['L', 'R']) limb(g, J['hip' + s], lerp(J['hip' + s], J['kn' + s], 0.85), 0.06, rag);
  // cráneo (puede haber rodado) y, a veces, el yelmo
  const rolled = !opt.keepHead && r(41) < 0.15 && J.head[1] < 0.3;
  const hp = rolled ? [J.head[0] + (r(42) - 0.5) * 0.8, 0.1, J.head[2] + 0.35 + r(43) * 0.3] : J.head;
  const skull = new THREE.Group(); skull.position.set(...hp); g.add(skull);
  const face = new THREE.Vector3(...(J.face || [0, 0, 1])).normalize();
  skull.quaternion.setFromUnitVectors(ZF, face);
  if (rolled) skull.rotateZ(r(44) * 6.28);
  ball(skull, [0, 0.02, -0.01], 0.1, B, 0.9, 1, 1.1);
  ball(skull, [0, -0.045, 0.05], 0.065, B, 1, 0.7, 0.8);
  for (const sx of [-1, 1]) ball(skull, [sx * 0.034, -0.01, 0.09], 0.026, o.socket, 1, 0.9, 0.5);
  ball(skull, [0, -0.05, 0.1], 0.012, o.socket, 0.8, 1.3, 0.5);
  mesh(exGeos().box, B, 0, -0.1, 0.05, 0.08, 0.025, 0.06, skull).rotation.x = 0.3 + r(45) * 0.3;   // mandíbula
  if (r(47) < 0.25 || opt.helmet) { const hm = mesh(exGeos().cap, o.rusty, 0, 0.04, -0.01, 0.24, 0.2, 0.26, skull); hm.rotation.x = -0.15; }
  return { g, J };
}

/* ---------------------------------------------------------- ajuar de los caídos */
const AJUAR = {
  manta(g, J, o, G) { const c = lerp(J.knL, J.knR, 0.5); const m = mesh(G.box, o.rags[1], c[0], c[1] + 0.06, c[2] + 0.05, 0.6, 0.04, 0.7, g); m.rotation.set(-0.12, 0.1, 0); },
  farol(g, J, o, G) {
    const x = J.haL[0] + 0.25, z = J.haL[2] + 0.1;
    mesh(G.box, o.iron, x, 0.02, z, 0.16, 0.03, 0.16, g); mesh(G.box, o.glass, x, 0.14, z, 0.12, 0.2, 0.12, g);
    mesh(G.cone, o.iron, x, 0.28, z, 0.16, 0.08, 0.16, g); mesh(G.gear, o.iron, x, 0.36, z, 0.1, 0.1, 0.1, g).rotation.x = Math.PI / 2;
  },
  espada_rota(g, J, o, G) {
    const h = J.haR; const a = mesh(G.box, o.iron, h[0] - 0.05, 0.03, h[2] + 0.25, 0.05, 0.015, 0.45, g); a.rotation.y = 0.3;
    mesh(G.box, o.leather, h[0] - 0.12, 0.035, h[2] + 0.02, 0.04, 0.03, 0.14, g).rotation.y = 0.3;
    mesh(G.box, o.iron, h[0] - 0.1, 0.035, h[2] + 0.08, 0.18, 0.03, 0.03, g).rotation.y = 0.3;
    const b = mesh(G.box, o.iron, h[0] + 0.9, 0.012, h[2] + 0.9, 0.05, 0.012, 0.4, g); b.rotation.y = -0.8;
  },
  olla(g, J, o, G) { const m = mesh(G.cyl, o.iron, 0.55, 0.12, 0.5, 0.3, 0.22, 0.3, g); m.rotation.z = Math.PI / 2 - 0.2; },
  pico(g, J, o, G) { const m = new THREE.Group(); m.position.set(0.5, 0.04, 0.55); m.rotation.y = 0.6; g.add(m); mesh(G.cyl, o.leather, 0, 0, 0, 0.05, 0.85, 0.05, m).rotation.x = Math.PI / 2; mesh(G.box, o.rusty, 0, 0.02, 0.42, 0.55, 0.05, 0.06, m); },
  lanza(g, J, o, G) { const a = [J.haR[0] - 0.02, 0.02, J.haR[2] + 0.25], top = [J.haR[0] + 0.05, 2.05, J.haR[2] - 0.45]; limb(g, a, top, 0.02, o.leather); limb(g, top, lerp(a, top, 1.12), 0.035, o.rusty); },
  mesa(g, J, o, G) {
    const M = exMats();
    mesh(G.box, M.wood, 0, 0.74, 0.5, 1.1, 0.05, 0.62, g, true);
    for (const [x, z] of [[-0.5, 0.24], [0.5, 0.24], [-0.5, 0.76], [0.5, 0.76]]) mesh(G.box, M.woodDark, x, 0.36, z, 0.06, 0.72, 0.06, g);
    mesh(G.box, M.woodDark, 0, 0.44, -0.25, 0.42, 0.06, 0.38, g); for (const [x, z] of [[-0.17, -0.4], [0.17, -0.4], [-0.17, -0.1], [0.17, -0.1]]) mesh(G.box, M.woodDark, x, 0.21, z, 0.05, 0.42, 0.05, g);
    mesh(G.cyl, o.ink, 0.38, 0.8, 0.62, 0.06, 0.08, 0.06, g);   // el tintero
    for (let k = 0; k < 3; k++) mesh(G.plane, M.paper, -0.35 + k * 0.08, 0.768 + k * 0.002, 0.68 - k * 0.04, 0.22, 0.28, 1, g).rotation.set(-Math.PI / 2, 0, 0.4 - k * 0.35);
  },
  escudo_roto(g, J, o, G) {
    const M = exMats();
    for (const [x, z, a] of [[0.7, 0.3, 0.2], [0.95, -0.15, 1.4]]) { const m = mesh(G.cyl, M.wood, x, 0.03, z, 0.6, 0.04, 0.3, g); m.rotation.y = a; mesh(G.box, o.iron, x, 0.055, z, 0.04, 0.02, 0.3, g).rotation.y = a; }
  },
};

function buildCaido(p, g) {
  const o = own(), G = exGeos();
  const { g: sk, J } = buildSkeleton(p.pose, p.v ?? hashString(p.id) % 1000, { helmet: p.esc === 'duelo' && (p.v % 3 === 0) });
  g.add(sk);
  // mancha vieja bajo el cuerpo
  const c = lerp(J.pelvis, J.chest, 0.5);
  mesh(G.disc, o.stain, c[0], 0.012, c[2], p.pose === 'partido' ? 0.9 : 0.6, p.pose === 'partido' ? 1.3 : 0.75, 1, g).rotation.x = -Math.PI / 2;
  for (const a of p.ajuar || []) AJUAR[a]?.(g, J, o, G);
  if (p.pose === 'guardia') { const M = exMats(); mesh(G.box, M.wood, 0, 0.23, -0.2, 0.55, 0.46, 0.45, g, true); mesh(G.box, M.woodDark, 0, 0.465, -0.2, 0.56, 0.02, 0.46, g); }
  if (p.pose === 'bajo_escombro') {
    const M = exMats(), r = rndOf(p.v || 1);
    for (let k = 0; k < 9; k++) { const s = 0.3 + r(k) * 0.35; mesh(G.rock, k % 3 ? M.stone : M.stoneDark, (r(k + 10) - 0.5) * 0.9, s * 0.4 + (k > 5 ? 0.25 : 0), -0.2 - r(k + 20) * 0.7, s * 1.3, s, s * 1.1, g, true); }
    const beam = mesh(G.box, M.woodDark, 0.1, 0.35, -0.35, 0.18, 0.18, 1.6, g, true); beam.rotation.set(0.35, 0.9, 0.1);
    if ((p.v || 0) % 2) limb(g, [J.anL[0], 0.08, J.anL[2]], [J.anL[0] + 0.3, 0.02, J.anL[2] + 1.4], 0.015, o.rope);   // la cuerda atada al tobillo
  }
  if (p.pose === 'partido') { const m = mesh(G.plane, o.groove, 0.05, 0.013, -0.22, 2.2, 0.035, 1, g); m.rotation.set(-Math.PI / 2, 0, 0.08); }
  if (p.pose === 'boca_abajo' && p.esc === 'huida') for (let k = 0; k < 5; k++) mesh(G.plane, o.scratch, J.anR[0] + (k % 2) * 0.06, 0.012, J.anR[2] - 0.4 - k * 0.45, 0.06, 0.4, 1, g).rotation.x = -Math.PI / 2;   // el surco que dejó
  if (p.darts) for (let k = 0; k < 3; k++) { const c2 = lerp(J.pelvis, J.chest, 0.4 + k * 0.2); limb(g, [c2[0] + (k - 1) * 0.08, c2[1] + 0.05, c2[2]], [c2[0] + (k - 1) * 0.1, c2[1] + 0.32, c2[2] - 0.08], 0.008, o.iron); }
  return true;
}

/* ---------------------------------------------------------- mochila y mapa */
function buildMochila(p, g) {
  const o = own(), G = exGeos(), M = exMats(), r = rndOf(hashString(p.id));
  const pack = new THREE.Group(); g.add(pack);
  if (p.spilled) pack.rotation.set(0, 0, Math.PI / 2 - 0.2);
  pack.position.y = p.spilled ? 0.2 : 0;
  mesh(G.box, o.canvas, 0, 0.25, 0, 0.42, 0.5, 0.26, pack, true);
  mesh(G.box, o.leather, 0, 0.46, 0.04, 0.44, 0.12, 0.28, pack);
  mesh(G.cyl, o.rags[(r(1) * 5) | 0], 0, 0.56, -0.02, 0.14, 0.44, 0.14, pack).rotation.z = Math.PI / 2;   // la manta enrollada
  for (const sx of [-1, 1]) mesh(G.box, o.leather, sx * 0.13, 0.25, -0.14, 0.05, 0.42, 0.02, pack);
  // lo que lleva dentro (se ve hasta que la registras)
  const loot = new THREE.Group(); g.add(loot);
  if (p.spilled) for (let k = 0; k < 4; k++) mesh(k % 2 ? G.box : G.cyl, k % 2 ? M.wood : o.rope, 0.35 + r(k) * 0.4, 0.05, (r(k + 5) - 0.5) * 0.6, 0.14, 0.08, 0.2, loot).rotation.y = r(k + 9) * 3;
  else mesh(G.cyl, o.rope, 0.3, 0.05, 0.15, 0.2, 0.1, 0.2, loot);
  g.userData.loot = loot;
  return true;
}

function buildMapa(p, g) {
  const o = own(), G = exGeos(), M = exMats();
  const sheet = new THREE.Group(); g.add(sheet);
  sheet.position.set(0, p.onTable ? 0.775 : 0.015, p.onTable ? -0.45 : 0);
  mesh(G.plane, M.paper, 0, 0, 0, 0.5, 0.38, 1, sheet).rotation.x = -Math.PI / 2;
  // líneas a carboncillo: galerías y una zona tachada
  const r = rndOf(hashString(p.id));
  for (let k = 0; k < 7; k++) { const m = mesh(G.plane, o.charcoal, (r(k) - 0.5) * 0.36, 0.002, (r(k + 7) - 0.5) * 0.26, 0.012, 0.12 + r(k + 14) * 0.12, 1, sheet); m.rotation.set(-Math.PI / 2, 0, r(k + 21) * 3.14); }
  for (let k = 0; k < 5; k++) { const m = mesh(G.plane, o.charcoal, 0.12, 0.003, 0.06, 0.01, 0.12, 1, sheet); m.rotation.set(-Math.PI / 2, 0, 0.7 + k * 0.08); }
  if (!p.onTable) mesh(G.rock, M.stone, 0.18, 0.04, -0.1, 0.1, 0.07, 0.09, sheet);
  g.userData.sheet = sheet;
  return true;
}

/* ---------------------------------------------------------- en los muros */
function wallMarks(g, p) {
  const o = own(), G = exGeos();
  const w = new THREE.Group(); w.position.set(0, 1.35, -0.135); g.add(w);
  const r = rndOf(hashString(p.id));
  switch (p.kind === 'mensaje' ? 'mensaje' : p.mk) {
    case 'mensaje': {
      const lines = 2 + ((r(1) * 2) | 0);
      for (let l = 0; l < lines; l++) for (let k = 0, x = -0.6; k < 6 && x < 0.6; k++) { const len = 0.08 + r(l * 10 + k) * 0.18; mesh(G.plane, o.charcoal, x + len / 2, 0.25 - l * 0.18, 0, len, 0.05, 1, w); x += len + 0.05; }
      mesh(G.cyl, o.charcoal, 0.2, -1.32, 0.12, 0.03, 0.12, 0.03, w).rotation.z = Math.PI / 2;   // el carboncillo, en el suelo
      break;
    }
    case 'rayas': for (let k = 0; k < 7 + ((r(2) * 12) | 0); k++) { const grp = (k / 5) | 0, i = k % 5; const m = mesh(G.plane, o.scratch, -0.5 + grp * 0.3 + i * 0.045, 0, 0, 0.02, 0.24, 1, w); if (i === 4) { m.rotation.z = 1.1; m.position.x -= 0.09; m.scale.y = 0.3; } } break;
    case 'flecha': { mesh(G.plane, o.chalk, 0, 0, 0, 0.5, 0.05, 1, w); for (const s of [-1, 1]) { const m = mesh(G.plane, o.chalk, 0.2, s * 0.06, 0, 0.18, 0.045, 1, w); m.rotation.z = s * 0.7; } w.rotation.z = r(3) < 0.5 ? 0 : Math.PI; break; }
    case 'cruz': for (const s of [-1, 1]) mesh(G.plane, o.chalk, 0, 0, 0, 0.5, 0.06, 1, w).rotation.z = s * 0.75; break;
    case 'garras': for (let k = 0; k < 4; k++) { const m = mesh(G.plane, o.scratch, -0.15 + k * 0.1, 0.1, 0, 0.025, 0.7, 1, w); m.rotation.z = 0.35; } break;
    default: for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) mesh(G.plane, o.scratch, -0.45 + k * 0.28, 0.3 - l * 0.16, 0, 0.18 + r(l * 4 + k) * 0.06, 0.035, 1, w);   // nombres rascados
  }
}

function buildTapiada(g) {
  const M = exMats(), G = exGeos(), o = own();
  for (const sx of [-1, 1]) mesh(G.box, M.woodDark, sx * 0.75, 1.1, -0.08, 0.14, 2.2, 0.14, g, true);
  mesh(G.box, M.woodDark, 0, 2.2, -0.08, 1.7, 0.16, 0.16, g, true);
  mesh(G.box, o.socket, 0, 1.08, -0.14, 1.36, 2.1, 0.02, g);   // el hueco oscuro de la puerta
  for (let k = 0; k < 6; k++) { const m = mesh(G.box, M.wood, 0, 0.25 + k * 0.34, 0.0, 1.6, 0.18, 0.05, g, true); m.rotation.z = (k % 2 ? 1 : -1) * 0.04; }
  const beam = mesh(G.box, M.woodDark, 0, 1.1, 0.06, 0.16, 2.4, 0.1, g, true); beam.rotation.z = 0.62;
  for (let k = 0; k < 5; k++) mesh(G.rock, M.stone, (k - 2) * 0.33, 0.15, 0.25, 0.38, 0.3, 0.32, g, true);
  for (let k = 0; k < 4; k++) mesh(G.plane, o.scratch, -0.4 + k * 0.25, 1.6, 0.03, 0.02, 0.4, 1, g).rotation.z = 0.2;
}

/* ---------------------------------------------------------- decorado */
const DECOR = {
  hoguera(g) {
    const M = exMats(), G = exGeos();
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; mesh(G.rock, M.stone, Math.cos(a) * 0.55, 0.09, Math.sin(a) * 0.55, 0.24, 0.17, 0.2, g); }
    mesh(G.disc, M.ash, 0, 0.015, 0, 0.48, 0.48, 1, g).rotation.x = -Math.PI / 2;
    for (let k = 0; k < 4; k++) mesh(G.cyl, M.ash, 0, 0.08, 0, 0.09, 0.7, 0.09, g).rotation.set(Math.PI / 2, k * 0.8, 0);
    for (const sx of [-1, 1]) { mesh(G.cyl, M.woodDark, sx * 0.7, 0.45, 0, 0.04, 0.9, 0.04, g); }
    mesh(G.cyl, M.woodDark, 0, 0.86, 0, 0.03, 1.5, 0.03, g).rotation.z = Math.PI / 2;
    mesh(G.cyl, own().iron, 0.1, 0.6, 0, 0.26, 0.2, 0.26, g);   // el caldero colgado
  },
  lona(g) {
    const o = own(), M = exMats(), G = exGeos();
    for (const sx of [-1, 1]) { const m = mesh(G.box, o.canvas, sx * 0.5, 0.62, -0.2, 0.03, 1.35, 1.9, g, true); m.rotation.z = sx * 0.78; }
    mesh(G.cyl, M.woodDark, 0, 1.08, -0.2, 0.05, 2.0, 0.05, g).rotation.x = Math.PI / 2;
    for (const z of [-1.1, 0.7]) mesh(G.cyl, M.woodDark, 0, 0.54, z, 0.05, 1.08, 0.05, g);
    mesh(G.box, o.rags[0], 0, 0.04, -0.3, 0.9, 0.06, 1.5, g);   // el petate de dentro
  },
  sacos(g) { const o = own(), G = exGeos(); for (let k = 0; k < 3; k++) { const m = mesh(G.ball, o.canvas, (k - 1) * 0.45, 0.22 + (k === 1 ? 0.18 : 0), -0.1 + (k === 1 ? -0.1 : 0), 0.5, 0.46, 0.42, g, true); m.rotation.y = k; } },
  cajas(g, p) {
    const M = exMats(), G = exGeos(), r = rndOf(hashString(p.id));
    for (let k = 0; k < 3; k++) { const s = 0.5 + r(k) * 0.2; const m = mesh(G.box, k === 2 ? M.woodDark : M.wood, (k - 1) * 0.62, s / 2 + (k === 2 && r(9) < 0.5 ? 0.55 : 0), -0.1, s, s, s, g, true); m.rotation.y = r(k + 3) * 0.6; }
    for (let k = 0; k < 3; k++) mesh(G.box, M.wood, 1.0 + k * 0.1, 0.03, 0.3, 0.6, 0.03, 0.14, g).rotation.y = 0.4 + k * 0.5;   // tablas de una caja rota
  },
  barriles(g) { const M = exMats(), o = own(), G = exGeos(); for (const [x, z] of [[-0.35, 0], [0.35, -0.1]]) { mesh(G.cyl, M.wood, x, 0.45, z, 0.6, 0.9, 0.6, g, true); for (const y of [0.15, 0.75]) mesh(G.cyl, o.rusty, x, y, z, 0.62, 0.05, 0.62, g); } const m = mesh(G.cyl, M.wood, 1.0, 0.3, 0.3, 0.6, 0.9, 0.6, g, true); m.rotation.z = Math.PI / 2; },
  herramientas(g) {
    const o = own(), G = exGeos(), M = exMats();
    const sh = new THREE.Group(); sh.rotation.y = 0.4; g.add(sh); mesh(G.cyl, M.woodDark, 0, 0.03, 0, 0.05, 1.1, 0.05, sh).rotation.x = Math.PI / 2; mesh(G.box, o.rusty, 0, 0.03, 0.65, 0.26, 0.02, 0.32, sh);
    const hm = new THREE.Group(); hm.position.set(0.5, 0, -0.2); hm.rotation.y = -0.9; g.add(hm); mesh(G.cyl, M.woodDark, 0, 0.03, 0, 0.04, 0.45, 0.04, hm).rotation.x = Math.PI / 2; mesh(G.box, o.iron, 0, 0.05, 0.22, 0.16, 0.08, 0.08, hm);
    mesh(G.box, M.woodDark, -0.5, 0.15, -0.3, 0.4, 0.3, 0.3, g, true);   // la caja de herramientas
  },
  cuerda(g) { const o = own(), G = exGeos(); for (let k = 0; k < 4; k++) mesh(G.gear, o.rope, 0, 0.04 + k * 0.035, 0, 0.5 - k * 0.04, 0.5 - k * 0.04, 0.5, g).rotation.x = Math.PI / 2; },
  cuerda_muro(g, p) {
    const o = own(), G = exGeos(), r = rndOf(hashString(p.id)), top = 3.2 + r(1) * 2.5;
    mesh(G.box, o.iron, 0, top, -0.12, 0.06, 0.06, 0.12, g);   // la clavija
    const n = Math.round(top / 0.5);
    for (let k = 0; k < n; k++) { const a = [Math.sin(k * 1.3) * 0.03, top - k * (top / n), -0.05], b = [Math.sin((k + 1) * 1.3) * 0.03, top - (k + 1) * (top / n), -0.05]; limb(g, a, b, 0.016, o.rope); if (k % 2) ball(g, b, 0.03, o.rope); }
    if (r(2) < 0.5) { const m = mesh(G.gear, o.rope, 0.2, 0.05, 0.15, 0.45, 0.45, 0.5, g); m.rotation.x = Math.PI / 2; }   // lo que sobra, en el suelo
  },
  restos_combate(g, p) {
    const o = own(), G = exGeos(), M = exMats(), r = rndOf(hashString(p.id));
    for (let k = 0; k < 5; k++) { const m = mesh(G.box, o.iron, (r(k) - 0.5) * 1.4, 0.02, (r(k + 5) - 0.5) * 1.2, 0.05, 0.015, 0.35 + r(k + 9) * 0.4, g); m.rotation.y = r(k + 13) * 3.14; }
    const hm = mesh(G.cap, o.rusty, 0.35, 0.08, 0.2, 0.26, 0.14, 0.24, g); hm.rotation.set(0.9, 0.4, 0.3);
    const sh = mesh(G.cyl, M.wood, -0.45, 0.03, -0.3, 0.55, 0.04, 0.55, g); sh.rotation.set(0.1, 0, 0.12);
    mesh(G.plane, o.groove, -0.45, 0.06, -0.3, 0.6, 0.03, 1, g).rotation.set(-Math.PI / 2, 0, 0.6);   // el corte que lo atravesó
    mesh(G.disc, o.stain, 0, 0.011, 0, 0.8, 0.6, 1, g).rotation.x = -Math.PI / 2;
  },
  arrastre(g) { const o = own(), G = exGeos(); for (let k = 0; k < 3; k++) mesh(G.plane, o.groove, (k - 1) * 0.07, 0.012 + k * 0.001, 0, 0.025, 5.5, 1, g).rotation.x = -Math.PI / 2; mesh(G.plane, o.scratch, 0.16, 0.011, 0.8, 0.04, 3.0, 1, g).rotation.x = -Math.PI / 2; },
  flecha(g) { const o = own(), G = exGeos(); mesh(G.plane, o.chalk, 0, 0.013, 0, 0.08, 0.9, 1, g).rotation.x = -Math.PI / 2; for (const s of [-1, 1]) { const m = mesh(G.plane, o.chalk, s * 0.12, 0.014, 0.36, 0.07, 0.34, 1, g); m.rotation.set(-Math.PI / 2, 0, s * 0.7); } },
  puesto(g, p) {
    const M = exMats(), o = own(), G = exGeos();
    switch (p.role) {
      case 'herrero':
        mesh(G.box, o.iron, 0, 0.45, 0.2, 0.7, 0.2, 0.3, g, true); mesh(G.box, M.woodDark, 0, 0.18, 0.2, 0.4, 0.36, 0.4, g, true); mesh(G.cone, o.iron, 0.45, 0.47, 0.2, 0.18, 0.25, 0.18, g).rotation.z = -Math.PI / 2;
        mesh(G.box, M.stoneDark, -0.9, 0.5, -0.3, 0.9, 1.0, 0.8, g, true); mesh(G.disc, M.ash, -0.9, 1.01, -0.3, 0.3, 0.3, 1, g).rotation.x = -Math.PI / 2;   // la fragua, fría
        break;
      case 'curandero':
        mesh(G.box, M.woodDark, -0.5, 0.25, -0.2, 0.8, 0.5, 1.8, g, true); mesh(G.box, o.rags[1], -0.5, 0.52, -0.2, 0.75, 0.05, 1.6, g);
        mesh(G.box, M.wood, 0.7, 0.9, -0.35, 0.9, 0.04, 0.3, g); for (let k = 0; k < 5; k++) mesh(G.cyl, o.glass, 0.35 + k * 0.17, 1.0, -0.35, 0.08, 0.16, 0.08, g);
        break;
      case 'explorador':
        mesh(G.box, M.wood, 0, 0.74, 0, 1.0, 0.05, 0.6, g, true); for (const [x, z] of [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]]) mesh(G.box, M.woodDark, x, 0.36, z, 0.06, 0.72, 0.06, g);
        mesh(G.plane, M.paper, 0, 0.768, 0, 0.5, 0.38, 1, g).rotation.x = -Math.PI / 2; DECOR.cuerda(g);
        break;
      default:   // comerciante: el mostrador vacío
        mesh(G.box, M.wood, 0, 0.5, 0.25, 1.6, 1.0, 0.45, g, true); mesh(G.box, M.woodDark, 0, 1.02, 0.25, 1.7, 0.05, 0.55, g);
        mesh(G.cyl, o.iron, 0.5, 1.1, 0.25, 0.05, 0.16, 0.05, g); mesh(G.box, o.iron, 0.5, 1.2, 0.25, 0.4, 0.02, 0.02, g);   // la balanza
        for (const sx of [-1, 1]) mesh(G.cyl, o.iron, 0.5 + sx * 0.18, 1.12, 0.25, 0.14, 0.02, 0.14, g);
    }
    mesh(G.cyl, M.woodDark, 0, 0.25, -0.5, 0.36, 0.5, 0.36, g);   // el taburete de quien vendrá
  },
};

/* ---------------------------------------------------------- entrada desde discovery3d */
/** Para discovery3d.buildExPropRaw: los tipos del vestido (o false). */
export function buildVestido(p, g) {
  const key = p.kind === 'decor' ? `decor.${p.dk}` : p.kind;
  const ext = DRESS_MODELS.get(p.kind === 'caido' ? `caido.${p.esc}` : key) || DRESS_MODELS.get(p.kind);
  if (ext && ext(p, g)) { if (p.rot != null) g.userData.rot = p.rot; return true; }
  switch (p.kind) {
    case 'caido': buildCaido(p, g); break;
    case 'mochila': buildMochila(p, g); break;
    case 'mapa': buildMapa(p, g); break;
    case 'mensaje': wallMarks(g, p); break;
    case 'tapiada': buildTapiada(g); break;
    case 'decor':
      if (p.dk === 'marcas') wallMarks(g, p);
      else if (DECOR[p.dk]) DECOR[p.dk](g, p);
      else return false;
      break;
    default: return false;
  }
  if (p.rot != null) g.userData.rot = p.rot;
  return true;
}

/** Lo que cambia al usarlo: la mochila registrada queda vacía; el mapa copiado, en su sitio (no se lo lleva nadie más). */
export function animateVestido(o, p, st) {
  const u = o.userData;
  if (p.kind === 'mochila' && u.loot) u.loot.visible = !st.done[p.id];
}
