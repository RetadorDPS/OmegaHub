/* =============================================================
   Maze Runner Mobile — Griever en 3D

   Como en la película: un cuerpo de babosa enorme, carnoso y húmedo,
   montado sobre patas mecánicas de araña, con una cola de escorpión
   terminada en aguijón y luces rojas que laten. Las patas caminan con
   un paso alterno (IK de dos huesos), la cola se balancea y el cuerpo
   respira. Al morir se desploma y se hunde.

   Geometrías y texturas se comparten entre todos los Grievers; sólo el
   material de la carne es por individuo (para el destello al golpearlo).
   ============================================================= */

import * as THREE from '../vendor/three.module.js';

let SHARED = null;

function rand(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function fleshTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = rand(7);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#8f7670'); grd.addColorStop(0.5, '#6e5955'); grd.addColorStop(1, '#4c3d3b');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  // manchas de carne
  for (let i = 0; i < 70; i++) {
    const x = r() * 256, y = r() * 256, rad = 6 + r() * 26;
    const gg = g.createRadialGradient(x, y, 0, x, y, rad);
    const pink = r() < 0.5;
    gg.addColorStop(0, pink ? 'rgba(150,92,88,.45)' : 'rgba(30,24,22,.45)');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // venas
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(${110 + r() * 50},${18 + r() * 20},${28 + r() * 20},${0.35 + r() * 0.3})`;
    g.lineWidth = 0.8 + r() * 2.2;
    g.beginPath();
    let x = r() * 256, y = r() * 256;
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      const nx = x + (r() - 0.5) * 70, ny = y + (r() - 0.5) * 70;
      g.quadraticCurveTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40, nx, ny);
      x = nx; y = ny;
    }
    g.stroke();
  }
  // pústulas y poros
  for (let i = 0; i < 160; i++) {
    const x = r() * 256, y = r() * 256, rad = 1 + r() * 3.5;
    g.fillStyle = `rgba(${20 + r() * 30},${10 + r() * 15},${12 + r() * 15},${0.25 + r() * 0.3})`;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,220,210,.12)';
    g.beginPath(); g.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.4, 0, 7); g.fill();
  }
  // brillo húmedo
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,240,230,${0.05 + r() * 0.12})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.set(2, 2);
  return t;
}

/** v16: hierro viejo de CRUEL (placas del Bruto): óxido, arañazos y remaches. */
function ironTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = rand(19);
  g.fillStyle = '#4b4945'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = r() * 256, y = r() * 256, rad = 4 + r() * 30;
    const gg = g.createRadialGradient(x, y, 0, x, y, rad);
    const rust = r() < 0.55;
    gg.addColorStop(0, rust ? `rgba(${120 + r() * 50},${52 + r() * 25},${22 + r() * 12},.55)` : 'rgba(25,25,27,.45)');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // chorretones de óxido hacia abajo
  for (let i = 0; i < 40; i++) {
    const x = r() * 256, y = r() * 200, h = 20 + r() * 60;
    const gg = g.createLinearGradient(0, y, 0, y + h);
    gg.addColorStop(0, 'rgba(130,60,25,.45)'); gg.addColorStop(1, 'rgba(130,60,25,0)');
    g.fillStyle = gg; g.fillRect(x, y, 1.5 + r() * 3, h);
  }
  // arañazos brillantes (garras, muros)
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(200,200,195,${0.12 + r() * 0.25})`;
    g.lineWidth = 0.5 + r();
    const x = r() * 256, y = r() * 256, a = r() * Math.PI, l = 8 + r() * 40;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Placas de la coraza del Bruto: tejas curvas que se solapan sobre la
    cabeza y la mitad delantera del lomo, con remaches y dos cuernos. */
function brutePlates() {
  const parts = [], rivets = [];
  const m = new THREE.Matrix4();
  const BX = 1.08, BY = 0.84, BZ = 1.42; // torso del Bruto
  const zs = [-1.08, -0.78, -0.46, -0.14, 0.18];
  zs.forEach((z, i) => {
    const k = Math.sqrt(Math.max(0.05, 1 - (z / BZ) ** 2));
    const rx = BX * k * 1.2, ry = BY * k * 1.22; // por fuera de los bultos de la carne
    const span = 1.15 + i * 0.07;
    const geo = new THREE.CylinderGeometry(1, 1.04, 0.42, 22, 1, true, Math.PI - span, span * 2);
    geo.rotateX(Math.PI / 2);
    // la teja se inclina un poco (la de detrás monta sobre la de delante)
    m.makeRotationX(-0.12).premultiply(new THREE.Matrix4().makeScale(rx, ry, 1)).setPosition(0, 0.02, z);
    geo.applyMatrix4(m);
    parts.push(geo);
    for (let j = 0; j <= 6; j++) {
      const a = Math.PI - span * 0.9 + (j / 6) * span * 1.8;
      const v = new THREE.SphereGeometry(0.035, 6, 4);
      v.translate(Math.sin(a) * rx * 1.015, -Math.cos(a) * ry * 1.015 + 0.02, z - 0.17);
      rivets.push(v);
    }
  });
  // casco de la cabeza
  // casco: cubre frente y coronilla, deja libre la boca de lamprea
  const cap = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.3);
  cap.rotateX(-0.45);
  cap.scale(0.66 * 1.22, 0.56 * 1.24, 0.62 * 1.22);
  cap.translate(0, -0.05, -1.33);
  parts.push(cap);
  // cuernos hacia delante
  for (const sx of [-1, 1]) {
    const h = new THREE.ConeGeometry(0.09, 0.62, 7);
    h.rotateX(-Math.PI / 2 + 0.55); h.rotateZ(-sx * 0.3);
    h.translate(sx * 0.32, 0.55, -1.62);
    parts.push(h);
  }
  // hombreras sobre las patas delanteras
  for (const sx of [-1, 1]) {
    const sh = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    sh.scale(0.34, 0.2, 0.42); sh.rotateZ(-sx * 0.9);
    sh.translate(sx * 0.9, 0.2, -0.85);
    parts.push(sh);
  }
  return { plates: mergeAll(parts), rivets: mergeAll(rivets) };
}

/** Deforma una esfera para que parezca carne con bultos. */
function lumpy(geo, amp, seed) {
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 5.1 + seed) * Math.sin(v.y * 4.3 + seed * 2) * Math.sin(v.z * 3.7 + seed * 3)
      + 0.5 * Math.sin(v.x * 11 + v.z * 9 + seed);
    v.multiplyScalar(1 + n * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Une geometrías no indexadas/indexadas con atributos position/normal/uv. */
export function mergeAll(list) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

/** v18: relieve de la carne (arrugas, venas, poros) sacado de su propia
    textura: la luminancia hace de altura y se convierte en normales. */
function normalFromCanvas(src, strength = 2.2) {
  const W = src.width, H = src.height;
  const d = src.getContext('2d').getImageData(0, 0, W, H).data;
  const h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) h[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), o = img.data;
  const at = (x, y) => h[((y + H) % H) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), k = (y * W + x) * 4;
    o[k] = (-dx / l * 0.5 + 0.5) * 255; o[k + 1] = (dy / l * 0.5 + 0.5) * 255; o[k + 2] = (1 / l * 0.5 + 0.5) * 255; o[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** v18: metal oxidado real (Poly Haven, CC0) para patas, juntas y placas. */
function rustMaps(mats) {
  const L = new THREE.TextureLoader();
  const ld = (n, srgb) => new Promise((res) => L.load(`textures/metal_rust_${n}.jpg`, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; res(t);
  }, undefined, () => res(null)));
  Promise.all([ld('diff', true), ld('nor', false), ld('rough', false)]).then(([d, n, r]) => {
    if (!d) return;
    for (const [m, rep, tint] of mats) {
      const cl = (t) => { if (!t) return null; const c = t.clone(); c.repeat.set(rep[0], rep[1]); return c; };
      m.map = cl(d); m.normalMap = cl(n); m.roughnessMap = cl(r);
      m.color.setHex(tint); m.roughness = 1; m.metalness = 0.75;
      m.needsUpdate = true;
    }
  });
}

function shared() {
  if (SHARED) return SHARED;
  const fleshMap = fleshTexture();
  SHARED = {
    fleshMap,
    metal: new THREE.MeshStandardMaterial({ color: 0x5a5d62, metalness: 0.8, roughness: 0.4 }),
    joint: new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.9, roughness: 0.3 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xc9bfa6, roughness: 0.45, metalness: 0.05 }),
    glowMat: new THREE.MeshBasicMaterial({ color: 0xff5030, fog: false }),
    mouthMat: new THREE.MeshStandardMaterial({ color: 0x1a0807, roughness: 0.3 }),
    body: lumpy(new THREE.SphereGeometry(1, 30, 20), 0.07, 1.3),
    sac: lumpy(new THREE.SphereGeometry(1, 24, 16), 0.09, 4.1),
    head: lumpy(new THREE.SphereGeometry(1, 22, 14), 0.06, 2.2),
    seg: new THREE.CylinderGeometry(1, 1, 1, 8, 1).translate(0, 0.5, 0),
    segTaper: new THREE.CylinderGeometry(0.6, 1, 1, 8, 1).translate(0, 0.5, 0),
    jointGeo: new THREE.SphereGeometry(1, 10, 8),
    spike: new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0),
    tooth: new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0),
    mouth: new THREE.TorusGeometry(0.28, 0.08, 8, 16),
    glow: new THREE.SphereGeometry(1, 10, 8),
  };
  const tmp = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), o = new THREE.Object3D();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    o.position.set(Math.cos(a) * 0.26, -0.08 + Math.sin(a) * 0.26, -1.86);
    o.scale.set(0.035, 0.16, 0.035);
    o.lookAt(o.position.x * 0.2, -0.08 + (o.position.y + 0.08) * 0.2, -2.4);
    o.rotateX(Math.PI / 2);
    o.updateMatrix();
    tmp.push(SHARED.tooth.clone().applyMatrix4(o.matrix));
  }
  for (let i = 0; i < 7; i++) {
    const z = -1.0 + i * 0.36;
    e.set(0.5, 0, (i % 2 ? -0.35 : 0.35));
    m4.compose(new THREE.Vector3((i % 2 ? 0.18 : -0.18), 0.62 - Math.abs(z) * 0.12, z), q.setFromEuler(e), new THREE.Vector3(0.06, 0.32 + (i % 3) * 0.1, 0.06));
    tmp.push(SHARED.spike.clone().applyMatrix4(m4));
  }
  SHARED.boneParts = mergeAll(tmp);
  const gl = [];
  for (const [x, y, z] of [[0.5, 0.25, -0.6], [-0.52, 0.2, -0.4], [0.35, 0.4, 0.5], [-0.3, 0.45, 0.8], [0.6, -0.1, 0.1], [-0.6, -0.05, 0.3], [0.16, 0.02, -1.75], [-0.16, 0.02, -1.75]]) {
    const ee = Math.hypot(x / 0.95, y / 0.72, z / 1.35) || 1;
    const k = z < -1.5 ? 1 : 1.03 / ee;
    m4.makeScale(0.075, 0.075, 0.075).setPosition(x * k, y * k, z * k);
    gl.push(SHARED.glow.clone().applyMatrix4(m4));
  }
  SHARED.glowParts = mergeAll(gl);
  // v16: materiales y piezas de los tipos nuevos
  SHARED.glowAmber = new THREE.MeshBasicMaterial({ color: 0xffb030, fog: false });
  SHARED.glowGreen = new THREE.MeshBasicMaterial({ color: 0x8cff40, fog: false });
  SHARED.iron = new THREE.MeshStandardMaterial({ map: ironTexture(), color: 0xb0aaa0, metalness: 0.7, roughness: 0.55, side: THREE.DoubleSide });
  SHARED.rivet = new THREE.MeshStandardMaterial({ color: 0x8a8378, metalness: 0.85, roughness: 0.35 });
  if (typeof document !== 'undefined') {
    SHARED.fleshNormal = normalFromCanvas(fleshMap.image);
    rustMaps([[SHARED.metal, [1, 3], 0x9a8f86], [SHARED.joint, [1, 1], 0x6a625c], [SHARED.iron, [1.5, 1.5], 0xb8aca0]]);
  }
  const bp = brutePlates();
  SHARED.plates = bp.plates; SHARED.rivets = bp.rivets;
  // espinas extra del lomo del Acechador (más finas y largas)
  const sp = [];
  for (let i = 0; i < 9; i++) {
    const z = -1.1 + i * 0.3;
    e.set(0.75, 0, (i % 2 ? -0.5 : 0.5));
    m4.compose(new THREE.Vector3((i % 2 ? 0.12 : -0.12), 0.58 - Math.abs(z) * 0.14, z), q.setFromEuler(e), new THREE.Vector3(0.035, 0.45 + (i % 3) * 0.12, 0.035));
    sp.push(SHARED.spike.clone().applyMatrix4(m4));
  }
  SHARED.stalkerSpines = mergeAll(sp);
  return SHARED;
}

const UP = new THREE.Vector3(0, 1, 0);
const hunting0 = (gv) => gv.state === 1;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3();

/** Coloca un segmento (cilindro unidad a lo largo de +Y) entre A y B. */
function placeSeg(o, A, B, radius) {
  _d.subVectors(B, A);
  const len = _d.length() || 1e-4;
  o.position.copy(A);
  o.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
  o.scale.set(radius, len, radius);
}
function put(inst, i, o) { o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }

const LEGS = [
  // [lado, z en el cuerpo, ángulo de apertura, fase]
  [1, -0.85, 0.75, 0], [1, -0.3, 0.25, Math.PI], [1, 0.25, -0.2, 0], [1, 0.8, -0.6, Math.PI],
  [-1, -0.85, 0.75, Math.PI], [-1, -0.3, 0.25, 0], [-1, 0.25, -0.2, Math.PI], [-1, 0.8, -0.6, 0],
];
const TAIL_N = 7;

/** Aspecto de cada tipo: tinte de la carne, proporciones, patas y luces. */
const LOOK = {
  comun: { tint: 0xffffff, torso: [0.95, 0.72, 1.35], head: [0.62, 0.52, 0.6], reach: 2.0, knee: 0.95, legR: [0.12, 0.085], tail: 1, glow: 'glowMat' },
  acechador: { tint: 0xc2cbd0, torso: [0.74, 0.6, 1.45], head: [0.5, 0.44, 0.66], reach: 2.45, knee: 1.25, legR: [0.085, 0.06], tail: 1.25, glow: 'glowAmber' },
  bruto: { tint: 0x9c8c84, torso: [1.08, 0.84, 1.42], head: [0.66, 0.56, 0.62], reach: 1.9, knee: 0.8, legR: [0.17, 0.125], tail: 0.85, glow: 'glowMat' },
  escupidor: { tint: 0xd8d2b8, torso: [0.92, 0.7, 1.3], head: [0.58, 0.5, 0.58], reach: 2.0, knee: 1.0, legR: [0.11, 0.08], tail: 1.1, glow: 'glowGreen' },
};

export class GrieverModel {
  constructor(variant = 'comun') {
    const S = shared();
    const LK = this.look = LOOK[variant] || LOOK.comun;
    this.variant = variant;
    this.flesh = new THREE.MeshStandardMaterial({
      map: S.fleshMap, roughness: variant === 'acechador' ? 0.6 : 0.55, metalness: 0.02, color: new THREE.Color(LK.tint).multiplyScalar(0.7),
      normalMap: S.fleshNormal || null, normalScale: new THREE.Vector2(1.7, 1.7),
      emissive: new THREE.Color(0x000000),
    });
    const root = this.root = new THREE.Group();
    const body = this.body = new THREE.Group();
    root.add(body);

    // cuerpo principal (frente = -Z), saco trasero y cabeza
    const torso = new THREE.Mesh(S.body, this.flesh);
    torso.scale.set(...LK.torso);
    torso.castShadow = true;
    // el Escupidor lleva el saco hinchado de ácido (verde, translúcido, brilla)
    if (variant === 'escupidor') {
      this.sacMat = new THREE.MeshStandardMaterial({
        map: S.fleshMap, color: 0x86b852, roughness: 0.18, metalness: 0.05,
        emissive: new THREE.Color(0x2c7a12), transparent: true, opacity: 0.92,
      });
    }
    const sac = new THREE.Mesh(S.sac, this.sacMat || this.flesh);
    this.sacBase = variant === 'escupidor' ? [1.08, 0.95, 1.12] : variant === 'acechador' ? [0.6, 0.52, 0.7] : [0.8, 0.68, 0.85];
    sac.scale.set(...this.sacBase); sac.position.set(0, variant === 'escupidor' ? 0.26 : 0.12, variant === 'escupidor' ? 1.4 : 1.25);
    sac.castShadow = true;
    const head = new THREE.Mesh(S.head, this.flesh);
    head.scale.set(...LK.head); head.position.set(0, -0.05, -1.95 + LK.head[2]); // la boca queda en la punta
    this.sac = sac; this.head = head;
    body.add(torso, sac, head);
    if (variant === 'bruto') {
      const pl = new THREE.Mesh(S.plates, S.iron);
      pl.castShadow = true;
      body.add(pl, new THREE.Mesh(S.rivets, S.rivet));
    }
    if (variant === 'acechador') body.add(new THREE.Mesh(S.stalkerSpines, S.bone));

    // boca circular con dientes (lamprea) y púas del lomo: una sola malla
    const mouth = new THREE.Mesh(S.mouth, S.mouthMat);
    mouth.position.set(0, -0.08, -1.88);
    body.add(mouth);
    body.add(new THREE.Mesh(S.boneParts, S.bone));
    // luces rojas que laten bajo la piel (una malla)
    this.glow = new THREE.Mesh(S.glowParts, S[LK.glow]);
    body.add(this.glow);

    // patas mecánicas (fémur + tibia instanciados), rodillas y garras; cola
    const inst = (geo, mat, n, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false; m.castShadow = !!shadow;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(m); return m;
    };
    this.legSegs = inst(S.segTaper, S.metal, LEGS.length * 2, true);
    this.knees = inst(S.jointGeo, S.joint, LEGS.length);
    this.claws = inst(S.spike, S.joint, LEGS.length);
    this.tailI = inst(S.segTaper, S.metal, TAIL_N, true);
    root.remove(this.tailI); body.add(this.tailI);
    this.sting = new THREE.Mesh(S.spike, S.bone);
    body.add(this.sting);
    // el Escupidor remata la cola con una vejiga de ácido por donde dispara
    if (variant === 'escupidor') {
      this.bulb = new THREE.Mesh(S.glow, this.sacMat);
      body.add(this.bulb);
    }
    this.legs = LEGS.map(([side, z, splay, phase]) => ({ side, z, splay, phase }));
    this._o = new THREE.Object3D();
    this.walk = Math.random() * 10;
    this.heading = 0;
    this.prev = null;
    this._pts = Array.from({ length: TAIL_N + 1 }, () => new THREE.Vector3());
  }

  dispose() { this.flesh.dispose(); this.sacMat?.dispose(); }

  /** gv: el Griever del juego; t: segundos; dt: delta; light: 0..1 extra. */
  update(gv, t, dt) {
    const root = this.root;
    // rumbo a partir del movimiento real
    // ataque telegrafiado: se encara al objetivo, se alza / levanta la garra
    const a = gv.atk;
    let rear = 0, strike = 0, claw = 0, slam = 0, rec = 0, crouch = 0, spitW = 0, spitS = 0, stomp = 0;
    if (a) {
      const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      const sd = a.dur || (a.kind === 'lunge' ? 0.24 : 0.13);
      if (a.kind === 'leap') {
        // se agazapa, salta estirado y cae clavando las patas
        if (a.phase === 'wind') crouch = sm(a.t / a.wind);
        else if (a.phase === 'strike') { crouch = 1 - sm(a.t / sd * 3); strike = Math.sin(Math.min(1, a.t / sd) * Math.PI); }
        else { rec = 1 - sm(a.t / (a.rec || 0.7)); crouch = 0.5 * rec; }
      } else if (a.kind === 'slam') {
        // se alza sobre las patas traseras con las delanteras en alto y aplasta
        if (a.phase === 'wind') { rear = sm(a.t / a.wind) * 1.25; claw = sm(a.t / a.wind); }
        else if (a.phase === 'strike') { const k = sm(a.t / sd); rear = 1.25 * (1 - k); claw = 1 - k; stomp = k; }
        else { stomp = 1 - sm(a.t / (a.rec || 0.9)); }
      } else if (a.kind === 'spit') {
        if (a.phase === 'wind') spitW = sm(a.t / a.wind);
        else if (a.phase === 'strike') { spitW = 1 - sm(a.t / sd); spitS = Math.sin(Math.min(1, a.t / sd) * Math.PI * 0.5); }
        else spitS = 1 - sm(a.t / (a.rec || 0.45));
      } else if (a.kind === 'lunge') {
        if (a.phase === 'wind') rear = sm(a.t / a.wind);
        else if (a.phase === 'strike') { rear = 1 - sm(a.t / sd * 1.6); strike = Math.sin(Math.min(1, a.t / sd) * Math.PI * 0.5); }
        else { strike = 1 - sm(a.t / 0.5); rec = 1 - sm(a.t / 0.65); }
      } else {
        if (a.phase === 'wind') claw = sm(a.t / a.wind);
        else if (a.phase === 'strike') { claw = 1 - sm(a.t / sd); slam = Math.sin(Math.min(1, a.t / sd) * Math.PI * 0.5); }
        else { slam = 1 - sm(a.t / 0.35); }
      }
    }
    this._atkV = { rear, strike, claw, slam, rec };
    if (this.prev) {
      const dx = gv.x - this.prev.x, dy = gv.y - this.prev.y;
      const sp = Math.hypot(dx, dy);
      if (a) {
        const want = Math.atan2(a.dy, a.dx);
        let dd = want - this.heading;
        dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        this.heading += dd * Math.min(1, dt * 14);
      } else if (sp > 1e-3) {
        const want = Math.atan2(dy, dx);
        let dd = want - this.heading;
        dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        this.heading += dd * Math.min(1, dt * 8);
      }
      this.walk += sp * 2.4;
      this.speed = sp / Math.max(dt, 1e-3);
    } else { this.prev = { x: 0, y: 0 }; this.speed = 0; }
    this.prev.x = gv.x; this.prev.y = gv.y;

    root.position.set(gv.x, gv.jumpH || 0, gv.y);
    root.rotation.y = -this.heading - Math.PI / 2;

    const dead = gv.dead;
    const dk = dead ? Math.min(1, gv.deadT / 1.2) : 0;
    const moving = Math.min(1, (this.speed || 0) / 3);
    const breathe = Math.sin(t * 2.2 + this.walk * 0.1) * 0.03;
    const bodyY = (1.25 + Math.sin(this.walk * 2) * 0.06 * moving + breathe) * (1 - 0.72 * dk) - (dead && gv.deadT > 1.2 ? (gv.deadT - 1.2) * 0.8 : 0);
    // se alza antes de embestir (temblando), se lanza bajo y estirado
    const quiver = rear > 0.2 ? Math.sin(t * 60) * 0.015 * rear : 0;
    const twoSided = this.variant === 'bruto' ? 0 : 1; // el Bruto alza las dos garras a la vez
    this.body.position.y = bodyY + 0.42 * rear - 0.25 * strike - 0.12 * rec + quiver + 0.1 * claw - 0.45 * crouch - 0.35 * stomp + 0.1 * spitW;
    this.body.position.z = -0.55 * strike + 0.25 * rear + 0.15 * spitW - 0.2 * spitS;
    this.body.rotation.z = Math.sin(this.walk) * 0.04 * moving + dk * 0.35 + (0.12 * claw - 0.1 * slam) * twoSided;
    this.body.rotation.x = -0.06 + Math.sin(this.walk * 2 + 1) * 0.03 * moving + 0.42 * rear - 0.22 * strike + 0.12 * claw - 0.15 * slam - 0.12 * crouch - 0.28 * stomp + 0.18 * spitW - 0.12 * spitS;
    const sb = this.sacBase, sw = 1 + 0.22 * spitW - 0.18 * spitS;
    this.sac.scale.set(sb[0] * sw + breathe * 2, sb[1] * sw + breathe * 2.5, sb[2] * sw + breathe);
    if (this.sacMat) {
      const pg = 0.55 + 0.45 * Math.sin(t * (hunting0(gv) ? 7 : 2.5));
      this.sacMat.emissive.setRGB(0.06 * pg + 0.08 * spitW, 0.26 * pg + 0.6 * spitW, 0.03 * pg);
    }
    // v19.1: en alerta deja de balancear la cabeza: se queda clavado mirando
    this.head.rotation.y = gv.state === 3 ? 0 : Math.sin(t * 1.3) * (gv.state === 4 ? 0.4 : 0.15);

    // destello rojo al recibir un golpe; luces que laten (más rápido si caza)
    const hunting = gv.state === 1; // CHASE
    const warn = Math.max(rear, claw, crouch, spitW);
    if (gv.hitT > 0) this.flesh.emissive.setRGB(0.6, 0.05, 0.02);
    else if (warn > 0) {
      // aviso: la carne late (rojo; verde ácido en el Escupidor)
      const f = 0.5 + 0.5 * Math.sin(t * 30);
      if (this.variant === 'escupidor') this.flesh.emissive.setRGB(0.04 * warn * f, 0.12 * warn * f, 0);
      else this.flesh.emissive.setRGB(0.22 * warn * f, 0.02 * warn, 0);
    }
    else this.flesh.emissive.setRGB(0, 0, 0);
    const pulse = warn > 0 ? 0.5 + 0.5 * Math.sin(t * 34) : 0.6 + 0.4 * Math.sin(t * (hunting ? 12 : gv.state === 3 ? 8 : 4));
    this.glow.visible = !dead && pulse > 0.3;

    // patas (en espacio local del root)
    const stride = 0.55 * moving;
    const LK = this.look, air = Math.min(1, (gv.jumpH || 0) / 1.2);
    for (const L of this.legs) {
      const ph = this.walk + L.phase;
      const swing = Math.sin(ph), lift = Math.max(0, Math.cos(ph)) * 0.45 * moving;
      // cadera en el costado del cuerpo
      _a.set(L.side * 0.75, bodyY + 0.05, L.z * 1.1 + this.body.position.z);
      // pie: hacia fuera y al suelo, adelantado/atrasado según la fase
      const reach = (dead ? 0.9 : LK.reach) * (1 - 0.35 * air) * (1 + 0.15 * crouch);
      _b.set(L.side * (0.75 + reach * Math.cos(L.splay)), dead ? 0.1 : lift + air * 0.5, L.z * 1.1 - reach * Math.sin(L.splay) * 0.6 - swing * stride);
      // patas delanteras: se levantan como garras (zarpazo) o se clavan al embestir
      if (L.z < -0.3) {
        const cl = claw * (L.side > 0 || !twoSided ? 1 : 0.55);
        _b.y += 1.5 * cl + 0.9 * rear;
        _b.z -= 0.6 * cl + 0.9 * slam + 0.8 * strike + 0.5 * stomp;
        _b.x -= L.side * 0.5 * slam * twoSided;
        _b.y -= 0.3 * stomp;
      }
      // rodilla: alta, como una araña
      _k.lerpVectors(_a, _b, 0.45);
      _k.y = Math.max(_a.y, _b.y) + (dead ? 0.3 : LK.knee * (1 - 0.3 * crouch));
      _k.x += L.side * (0.15 + 0.25 * crouch);
      const o = this._o, li = this.legs.indexOf(L);
      placeSeg(o, _a, _k, LK.legR[0]); put(this.legSegs, li * 2, o);
      placeSeg(o, _k, _b, LK.legR[1]); put(this.legSegs, li * 2 + 1, o);
      o.position.copy(_k); o.quaternion.identity(); o.scale.setScalar(LK.legR[0] * 1.1); put(this.knees, li, o);
      // garra apuntando al suelo
      _d.subVectors(_b, _k).normalize();
      o.position.copy(_b);
      o.quaternion.setFromUnitVectors(UP, _d);
      o.scale.set(0.08, 0.36, 0.08);
      put(this.claws, li, o);
    }
    this.legSegs.instanceMatrix.needsUpdate = true;
    this.knees.instanceMatrix.needsUpdate = true;
    this.claws.instanceMatrix.needsUpdate = true;

    // cola: arco por encima del lomo, balanceándose; se tensa al cazar
    // el Escupidor arquea la cola por encima de la cabeza para apuntar
    const curl = (hunting ? 1.15 : 0.9) + 0.35 * rear + 0.5 * strike + 0.55 * spitW + 0.3 * spitS + 0.25 * crouch;
    const TL = LK.tail;
    const pts = this._pts;
    for (let i = 0; i <= TAIL_N; i++) {
      const u = i / TAIL_N;
      const ang = u * Math.PI * curl;
      pts[i].set(
        Math.sin(t * (this.variant === 'acechador' ? 3.1 : 1.7) + u * 3) * 0.28 * u * (1 - spitW),
        0.3 + Math.sin(ang) * 1.5 * TL * (1 - dk * 0.8),
        1.75 + (Math.sin(ang * 0.5) * 0.5 - (1 - Math.cos(ang)) * 0.55) * TL,
      );
    }
    const o = this._o;
    const tailR = this.variant === 'bruto' ? 0.26 : this.variant === 'acechador' ? 0.15 : 0.2;
    for (let i = 0; i < TAIL_N; i++) { placeSeg(o, pts[i], pts[i + 1], tailR * (1 - i / (TAIL_N + 2))); put(this.tailI, i, o); }
    const tipA = pts[TAIL_N], tipB = pts[TAIL_N - 1];
    _d.subVectors(tipA, tipB).normalize();
    this.sting.position.copy(tipA);
    this.sting.quaternion.setFromUnitVectors(UP, _d);
    if (this.bulb) {
      const bs = 0.24 * (1 + 0.35 * spitW - 0.3 * spitS);
      this.bulb.position.copy(tipA).addScaledVector(_d, -0.05);
      this.bulb.scale.set(bs, bs * 1.2, bs);
      this.sting.scale.set(0.06, 0.32, 0.06);
      this.sting.position.addScaledVector(_d, 0.12);
    } else this.sting.scale.set(0.08, this.variant === 'acechador' ? 0.7 : 0.55, 0.08);
    this.tailI.instanceMatrix.needsUpdate = true;
  }
}
