/* =============================================================
   Maze Runner Mobile — Brazos en primera persona ("viewmodel") v12

   Reescrito desde cero para que las manos AGARREN el arma:
   · Cada arma tiene puntos de agarre (grips). La mano se coloca
     exactamente en el agarre, con el puño cerrado alrededor del mango
     (los dedos son arcos que rodean el eje del mango).
   · Los brazos salen de hombros fuera de cámara y se resuelven con
     cinemática inversa de dos huesos (hombro-codo-muñeca). Si el golpe
     llega más lejos de lo que da el brazo, el hombro avanza con él
     (el cuerpo acompaña): la mano nunca se separa del brazo.
   · Lanza a dos manos (mano trasera y delantera en el asta), arco con
     la izquierda en la empuñadura y la derecha tensando la cuerda.
   · Golpes por fotogramas clave (preparación → impacto → recuperación)
     con trayectorias curvas, rotaciones esféricas y un muelle crítico
     que suaviza el paso entre golpes del combo.
   Se dibuja en una segunda pasada con la profundidad limpia: los brazos
   nunca atraviesan un muro.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { FL } from './world.js';
import { mergeAll } from './griever3d.js';
import { atkPhase } from './combat.js';
import { fpArmorParts } from './gear3d.js';
import { BOWS, ARROWS, SWORD_MODELS, buildDesign } from './designs.js';
import { FPArms } from './fparms.js';
import { buildShield, SPEAR_LOOKS, spearMetal } from './designs/arsenal.js';
import { WEAPON_DEFS, oneHanded } from './data/items.js';

/* M6A: desgaste visible y ligero. Material oscurecido y mate por tramos
   (gastada / rota), compartido: ninguna textura por ejemplar. */
const WORN = new Map();
export const wearBucket = (inst) => (!inst || !(inst.durMax > 0) ? 0 : inst.dur <= 0 ? 2 : inst.dur / inst.durMax < 0.35 ? 1 : 0);
export function applyWear(obj, bucket) {
  if (!bucket || !obj) return obj;
  obj.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.color) return;
    const k = o.material.uuid + '|' + bucket;
    let m = WORN.get(k);
    if (!m) {
      m = o.material.clone();
      m.color.multiplyScalar(bucket === 2 ? 0.55 : 0.78);
      if (typeof m.roughness === 'number') m.roughness = Math.min(1, m.roughness + 0.22 * bucket);
      if (typeof m.metalness === 'number') m.metalness *= bucket === 2 ? 0.45 : 0.75;
      WORN.set(k, m);
    }
    o.material = m;
  });
  return obj;
}
// M6A: arcos únicos sobre un diseño de siempre, con otro acabado
const TINTS = new Map();
function tintObject(obj, hex) {
  obj.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.color) return;
    const k = o.material.uuid + '|t' + hex;
    let m = TINTS.get(k);
    if (!m) { m = o.material.clone(); m.color.lerp(new THREE.Color(hex), 0.55); TINTS.set(k, m); }
    o.material = m;
  });
}

/* ------------------------------------------------------------ materiales */

let MATS = null;
function mats() {
  if (MATS) return MATS;
  MATS = {
    steel: new THREE.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.75, roughness: 0.3, map: steelTexture() }),
    edge: new THREE.MeshStandardMaterial({ color: 0xf0f3f5, metalness: 0.9, roughness: 0.12 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a6438, roughness: 0.72, map: woodTexture() }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x5b3c1f, roughness: 0.6, map: woodTexture() }),
    rivet: new THREE.MeshStandardMaterial({ color: 0xc9a36a, metalness: 0.8, roughness: 0.35 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x9aa1a6, metalness: 0.55, roughness: 0.32 }),
    cord: new THREE.MeshStandardMaterial({ color: 0xcdbf9c, roughness: 0.9 }),
    string: new THREE.MeshBasicMaterial({ color: 0xe8e0c8 }),
    feather: new THREE.MeshStandardMaterial({ color: 0x8c2a1c, roughness: 0.9, side: THREE.DoubleSide }),
  };
  return MATS;
}

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  return t;
}

function steelTexture() {
  return canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#c8cdd2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { // rayas de afilado y uso
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? '90,96,104' : '240,244,248'},${0.08 + Math.random() * 0.15})`;
      g.lineWidth = 0.5; const y = Math.random() * h, x = Math.random() * w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + Math.random() * 30, y + (Math.random() - 0.5) * 2); g.stroke();
    }
    for (let i = 0; i < 14; i++) { // óxido y manchas
      g.fillStyle = `rgba(${110 + Math.random() * 40},${60 + Math.random() * 20},30,${0.12 + Math.random() * 0.2})`;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 0, 7); g.fill();
    }
  });
}

function woodTexture() {
  return canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#9a7244'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 1) {
      g.fillStyle = `rgba(60,36,16,${0.05 + 0.12 * Math.abs(Math.sin(x * 0.7 + Math.sin(x * 0.13) * 3))})`;
      g.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(50,30,12,.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 2, 6, 0, 0, 7); g.fill(); }
  });
}

function skinTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#c99470'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const r = Math.random();
      g.fillStyle = r < 0.5 ? `rgba(150,92,62,${0.08 + Math.random() * 0.12})` : `rgba(235,190,160,${0.05 + Math.random() * 0.1})`;
      g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    g.strokeStyle = 'rgba(70,45,30,.18)'; g.lineWidth = 0.6;
    for (let i = 0; i < 120; i++) { const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2 + Math.random() * 3, y + (Math.random() - 0.5) * 2); g.stroke(); }
    g.strokeStyle = 'rgba(110,120,150,.12)'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(Math.random() * 128, 0); g.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 90, Math.random() * 128, 128); g.stroke(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(80,60,40,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, 7); g.fill(); }
  });
}

/** v15.1: cuero de guante (gris: se tiñe con el color del modelo puesto):
    grano, costuras y desgaste en los nudillos. */
function gloveTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) {
      const v = 150 + Math.random() * 90 | 0;
      g.fillStyle = `rgba(${v},${v},${v},${0.12 + Math.random() * 0.18})`;
      g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    // arrugas del cuero
    g.strokeStyle = 'rgba(40,40,40,.22)'; g.lineWidth = 0.8;
    for (let i = 0; i < 70; i++) { const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y + (Math.random() - 0.5) * 5, x + 6 + Math.random() * 6, y + (Math.random() - 0.5) * 3); g.stroke(); }
    // costuras
    g.strokeStyle = 'rgba(235,225,200,.55)'; g.lineWidth = 1.1; g.setLineDash([2.5, 2]);
    for (const x of [22, 54, 86, 116]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3, 128); g.stroke(); }
    g.setLineDash([]);
    // roces y suciedad
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 7, 2 + Math.random() * 3, Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(30,22,14,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, 7); g.fill(); }
  });
}

/** Color/acabado del guante según lo que lleves (sin guantes: cuero viejo). */
export const GLOVE_LOOK = {
  none: { color: 0x5a3c26, metal: 0, rough: 0.78, cuff: 0x2e1d12 },
  guantes_trapo: { color: 0xa88a5e, metal: 0, rough: 0.95, cuff: 0x7d6440 },
  guantes_cuero: { color: 0x83512e, metal: 0, rough: 0.72, cuff: 0x46301d },
  guantes_caparazon: { color: 0x2a2630, metal: 0.15, rough: 0.5, cuff: 0x1a1612 },
  guantes_brann: { color: 0x9aa0a5, metal: 0.75, rough: 0.38, cuff: 0x3a2a1c },
  guantes_cruel: { color: 0x7d848a, metal: 0.1, rough: 0.6, cuff: 0xd8dde0 },
};

function clothTexture() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#5d6650'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) { g.fillStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.05})`; g.fillRect(0, y, 64, 1); }
    for (let x = 0; x < 64; x += 2) { g.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.03})`; g.fillRect(x, 0, 1, 64); }
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(60,45,30,${Math.random() * 0.2})`; g.beginPath(); g.arc(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 0, 7); g.fill(); }
  }, [2, 1]);
}

/* ------------------------------------------------------------ armas */

/** Segmento cilíndrico de A a B (para palas del arco, ataduras…). */
const _Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function placeSeg(o, A, B, r = 1) {
  _d.subVectors(B, A);
  const len = _d.length() || 1e-4;
  o.position.copy(A).addScaledVector(_d, 0.5);
  o.quaternion.setFromUnitVectors(_Y, _d.multiplyScalar(1 / len));
  o.scale.set(r, len, r);
}

function bladeGeometry() {
  // perfil del machete (x = largo hacia la punta, y = ancho), extruido fino
  const s = new THREE.Shape();
  s.moveTo(0.07, 0.022);
  s.lineTo(0.5, 0.03);
  s.quadraticCurveTo(0.6, 0.032, 0.635, -0.005);
  s.quadraticCurveTo(0.6, -0.06, 0.48, -0.064);
  s.quadraticCurveTo(0.25, -0.058, 0.07, -0.045);
  s.lineTo(0.07, 0.022);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0035, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -0.002);
  g.rotateY(Math.PI / 2); // x de la figura -> -Z del arma
  return g;
}

function addRivets(g, M, zs, x = 0.022) {
  for (const z of zs) for (const s of [1, -1]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 8).rotateZ(Math.PI / 2), M.rivet);
    r.position.set(s * x, 0, z); g.add(r);
  }
}

/** Moharra en hoja de laurel con sección de rombo (arista central marcada):
    a lo largo de -Z desde el cubo hasta la punta. */
function spearheadGeometry(L = 0.36, W = 0.05) {
  const N = 18, pos = [];
  const ring = (t) => {
    const w = W * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - 0.28 * t) + 0.004;
    const h = 0.011 + 0.004 * (1 - t);              // grosor de la arista central
    const z = -t * L;
    return [[w, 0, z], [0, h, z], [-w, 0, z], [0, -h, z]];
  };
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  let prev = ring(0);
  for (let i = 1; i <= N; i++) {
    const cur = i === N ? [[0, 0, -L - 0.02], [0, 0, -L - 0.02], [0, 0, -L - 0.02], [0, 0, -L - 0.02]] : ring(i / N);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      tri(prev[k], cur[k], cur[k2]); tri(prev[k], cur[k2], prev[k2]);
    }
    prev = cur;
  }
  const r0 = ring(0); tri(r0[0], r0[2], r0[1]); tri(r0[0], r0[3], r0[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();                           // sin índices: caras planas, filos nítidos
  return g;
}

/** Lanza (agarre trasero en el origen, punta hacia -Z, ~2,35 m): asta de
    fresno, dos empuñaduras de cuero en espiral, cubo con remaches, atadura
    de cuero crudo, moharra de acero y regatón de hierro. */
function buildSpear(M, look = null) {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x5d5a55, metalness: 0.7, roughness: 0.45 });
  // asta algo más gruesa en el centro (como un asta torneada a mano)
  const prof = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push(new THREE.Vector2(0.021 + 0.004 * Math.sin(Math.PI * t), t * 1.98)); }
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(prof, 12).rotateX(-Math.PI / 2), M.wood);
  shaft.position.z = 0.6;  // de +0,6 (regatón) a -1,38 (cubo)
  g.add(shaft);
  // empuñaduras: tira de cuero en espiral
  const wrap = (z0, len) => {
    const turns = Math.round(len / 0.022);
    for (let i = 0; i < turns; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.0052, 5, 14), M.leather);
      r.position.z = z0 - i * (len / turns); r.rotation.x = 0.18; r.rotation.y = 0.05 * (i % 2 ? 1 : -1);
      g.add(r);
    }
  };
  wrap(0.12, 0.26);            // mano trasera (derecha)
  wrap(-0.3, 0.26);            // mano delantera (izquierda)
  // cubo de la moharra (cónico) con dos remaches
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.026, 0.13, 12).rotateX(-Math.PI / 2), iron);
  socket.position.z = -1.43; g.add(socket);
  for (const sx of [1, -1]) {
    const rv = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), M.rivet);
    rv.position.set(sx * 0.024, 0, -1.41); g.add(rv);
  }
  // atadura de cuero crudo bajo el cubo
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0045, 5, 14), M.cord);
    r.position.z = -1.3 - i * 0.013; r.rotation.x = 0.25 * (i % 2 ? 1 : -1);
    g.add(r);
  }
  // moharra (M6A: las variantes cambian su forma y su metal; el asta, no)
  const hl = look?.len || 0.36, hw = look?.w || 0.05;
  const head = new THREE.Mesh(spearheadGeometry(hl, hw), look ? spearMetal(THREE, look.metal) : M.steel);
  head.position.z = -1.49; g.add(head);
  const edge = new THREE.Mesh(spearheadGeometry(hl, hw * 1.04), M.edge);   // filo pulido, asomando por los lados
  edge.scale.set(1, 0.35, 1); edge.position.z = -1.49; g.add(edge);
  if (look?.glow) {
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, hl * 0.8), new THREE.MeshBasicMaterial({ color: look.glow }));
    gl.position.set(0, 0.012, -1.49 - hl * 0.4); g.add(gl);
  }
  // regatón
  const butt = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.07, 10).rotateX(Math.PI / 2), iron);
  butt.position.z = 0.63; g.add(butt);
  g.userData.forgedSpear = true;
  return g;
}

/** Geometría del arco: palas por segmentos (se doblan al tensar) y cuerda. */
function buildBow(M) {
  const g = new THREE.Group();
  // empuñadura (riser) con cuero
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.045), M.darkWood);
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 12), M.leather);
  wrap.scale.set(1, 1, 1.25);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.03), M.darkWood);
  shelf.position.set(-0.02, 0.065, -0.004);
  g.add(riser, wrap, shelf);
  const limbGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  const limbs = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(limbGeo, M.wood);
    g.add(m); limbs.push(m);
  }
  const strGeo = new THREE.CylinderGeometry(1, 1, 1, 4, 1);
  const strings = [new THREE.Mesh(strGeo, M.string), new THREE.Mesh(strGeo, M.string)];
  g.add(...strings);
  g.userData.bow = { limbs, strings };
  setBowDraw(g, 0);
  return g;
}

const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3();
/** Dobla las palas y coloca la cuerda según la tensión (0..1). Devuelve
    la posición del punto de encoche en coordenadas del arco. */
function setBowDraw(g, draw, nockAt = null) {
  if (g.userData.bow.design) return setDesignBowDraw(g, draw, nockAt);
  const { limbs, strings } = g.userData.bow;
  const L = 0.56, bend = 0.06 + 0.13 * draw;
  // cada pala: curva desde el extremo del riser (y=±0.13) hasta la punta
  const pt = (s, u, out) => {
    const y = 0.13 + (L - 0.13 - 0.03 * draw) * u;
    // recurvado: la pala se curva hacia delante (-Z) y la punta vuelve atrás
    const z = -0.012 + bend * u * u - 0.03 * Math.sin(u * Math.PI) * (1 - draw * 0.6);
    return out.set(0, s * y, z);
  };
  let k = 0;
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      pt(s, i / 5, _A); pt(s, (i + 1) / 5, _B);
      const r = 0.017 - 0.0022 * i;
      placeSeg(limbs[k++], _A, _B, r);
      limbs[k - 1].scale.z = r * 0.55; // palas planas
    }
  }
  const nock = nockAt ? nockAt.clone() : new THREE.Vector3(0, 0, 0.03 + 0.42 * draw);
  pt(1, 1, _A); placeSeg(strings[0], _A, nock, 0.0018);
  pt(-1, 1, _B); placeSeg(strings[1], _B, nock, 0.0018);
  return nock;
}

/* v15: arcos diseñados (src/designs/arcos.js). El diseño mira a +Z; aquí se
   gira para que, como el de serie, dispare hacia -Z, y se le añade la cuerda
   (dos tramos hasta el punto de encoche) para poder tensarla. */
const _Yax = new THREE.Vector3(0, 1, 0);
function buildDesignBow(id) {
  const model = buildDesign(THREE, BOWS[id]);
  if (!model) return null;
  const M = mats();
  const g = new THREE.Group();
  model.rotation.y = Math.PI;
  g.add(model);
  const strGeo = new THREE.CylinderGeometry(1, 1, 1, 4, 1);
  const strings = [new THREE.Mesh(strGeo, M.string), new THREE.Mesh(strGeo, M.string)];
  g.add(...strings);
  const top = (model.userData.stringTop || new THREE.Vector3(0, 0.6, -0.1)).clone().applyAxisAngle(_Yax, Math.PI);
  const bot = (model.userData.stringBottom || new THREE.Vector3(0, -0.6, -0.1)).clone().applyAxisAngle(_Yax, Math.PI);
  g.userData.bow = { design: true, id, top, bot, strings, tier: BOWS[id].tier };
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  setDesignBowDraw(g, 0);
  return g;
}
function setDesignBowDraw(g, draw, nockAt = null) {
  const { top, bot, strings } = g.userData.bow;
  // las poleas del Teseo dejan tensar más con menos curva de cuerda
  const nock = nockAt ? nockAt.clone() : new THREE.Vector3(0, (top.y + bot.y) / 2, (top.z + bot.z) / 2 + 0.005 + 0.44 * draw);
  placeSeg(strings[0], top, nock, 0.0018);
  placeSeg(strings[1], bot, nock, 0.0018);
  return nock;
}

/** Tensa la cuerda de un arma-arco hecha con makeWeapon('bow'). */
export function bowDraw(weaponGroup, draw, handWorld = null) {
  const b = weaponGroup?.userData?.bowGroup;
  if (!b) return null;
  // v15.1: en 3ª persona la cuerda va a la mano que tensa (en mundo)
  let at = null;
  if (handWorld && draw > 0.02) {
    b.updateMatrixWorld(true);
    at = b.worldToLocal(handWorld.clone());
    const rest = setBowDraw(b, 0);
    // si la mano está lejos de la cuerda (p. ej. aún subiendo), mezcla
    const k = Math.min(1, draw * 4);
    at.lerp(rest, 1 - k);
  }
  // M5A: al soltar, la cuerda vuelve al reposo pasándose hacia delante y
  // vibra un instante (amortiguada, ~0,2 s). Sólo visual: el disparo ya salió.
  const R = b.userData.release || (b.userData.release = { last: 0, t0: -1, amp: 0 });
  if (draw > 0.02) { R.last = draw; R.t0 = -1; } else {
    if (R.last >= 0.15) { R.t0 = performance.now(); R.amp = R.last; }
    R.last = 0;
    if (R.t0 >= 0) {
      const t = (performance.now() - R.t0) / 1000;
      if (t < 0.22) {
        const rest = setBowDraw(b, 0);
        rest.z -= 0.05 * R.amp * Math.exp(-t / 0.05) * Math.cos(t * 2 * Math.PI / 0.032);
        return setBowDraw(b, 0, rest);
      }
      R.t0 = -1;
    }
  }
  return setBowDraw(b, draw, at);
}

/** Flecha diseñada (src/designs/flechas.js) apuntando a -Z, culatín en el origen. */
export function makeDesignArrow(id, scale = 1) {
  const model = buildDesign(THREE, ARROWS[id]);
  if (!model) return null;
  const g = new THREE.Group();
  model.rotation.y = Math.PI;
  g.add(model);
  g.scale.setScalar(scale);
  g.userData.arrowId = id;
  return g;
}

/** Flecha apuntando a -Z con el culatín en el origen. */
export function makeArrow(scale = 1) {
  const M = mats();
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.74, 6).rotateX(Math.PI / 2), M.wood);
  shaft.position.z = -0.37;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.05, 4).rotateX(-Math.PI / 2), M.stone);
  head.position.z = -0.765; head.scale.set(1, 1, 0.35); head.rotation.z = Math.PI / 4;
  const nock = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.016, 6).rotateX(Math.PI / 2), M.leather);
  nock.position.z = -0.006;
  g.add(shaft, head, nock);
  const fGeo = new THREE.PlaneGeometry(0.018, 0.075);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(fGeo, M.feather);
    f.rotation.set(Math.PI / 2, (i / 3) * Math.PI * 2, 0, 'YXZ');
    f.rotateY(0);
    const a = (i / 3) * Math.PI * 2;
    f.position.set(Math.cos(a) * 0.011, Math.sin(a) * 0.011, -0.06);
    f.rotation.set(0, 0, a); f.rotateX(Math.PI / 2);
    g.add(f);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Arma apuntando hacia -Z, con el agarre principal en el origen. */
export function makeWeapon(kind, opts = {}) {
  const M = mats();
  const g = new THREE.Group();
  if (kind === 'bow' && opts.bowId) {
    const U = WEAPON_DEFS[opts.bowId];
    const db = buildDesignBow(U?.bowBase || opts.bowId);
    if (db) {
      if (U?.bowBase) tintObject(db, 0x2c3440);
      applyWear(db, opts.wear);
      g.add(db); g.userData.bowGroup = db; g.userData.bowId = opts.bowId; return g;
    }
  }
  if (kind === 'shield') {
    const sh = buildShield(THREE, opts.shieldId);
    if (sh) { applyWear(sh, opts.wear); g.add(sh); g.userData.shieldId = opts.shieldId; }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  if (kind === 'machete' && opts.bladeId) {
    // hojas del diseñador: hoja +Y y filo +Z → hoja −Z y filo −Y (como el machete de serie)
    const b = buildDesign(THREE, SWORD_MODELS[opts.bladeId]);
    if (b) {
      b.rotation.order = 'ZYX'; b.rotation.set(-Math.PI / 2, 0, Math.PI);
      applyWear(b, opts.wear);
      g.add(b); g.userData.bladeId = opts.bladeId;
      return g;
    }
  }
  if (kind === 'machete') {
    const blade = new THREE.Mesh(bladeGeometry(), M.steel);
    // filo pulido a lo largo del borde inferior
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.007, 0.42), M.edge);
    edge.position.set(0, -0.052, -0.3); edge.rotation.x = -0.035;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.085, 0.016), M.leather);
    guard.position.set(0, -0.01, -0.075);
    // mango: dos cachas de madera con remaches
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.13, 4, 10).rotateX(Math.PI / 2), M.darkWood);
    handle.scale.set(0.85, 1.25, 1);
    addRivets(g, M, [-0.035, 0.035], 0.016);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M.darkWood);
    pommel.scale.set(0.8, 1.2, 0.8); pommel.position.set(0, -0.006, 0.085);
    g.add(blade, edge, guard, handle, pommel);
  } else if (kind === 'spear') {
    // extra M4.2: lanza de verdad (antes: el modelo del pack, finísimo — "un palillo")
    g.add(applyWear(buildSpear(M, SPEAR_LOOKS[opts.spearId] || null), opts.wear));
  } else if (kind === 'bow') {
    const bow = buildBow(M);
    g.add(bow);
    g.userData.bowGroup = bow;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* ------------------------------------------------------------ mano */

/** Puño cerrado alrededor de un mango que pasa por el eje X local.
    Origen = centro del mango. +Y = dorso de la mano. +Z = hacia la muñeca.
    El pulgar queda en -X (mano derecha). */
function fistGeometry() {
  const parts = [];
  const capBetween = (A, B, r) => {
    const d = new THREE.Vector3().subVectors(B, A);
    const len = d.length();
    const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 3, 8);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.applyQuaternion(q);
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    parts.push(g);
  };
  const sphere = (x, y, z, sx, sy, sz) => {
    const g = new THREE.SphereGeometry(1, 12, 9);
    g.scale(sx, sy, sz); g.translate(x, y, z);
    parts.push(g);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // palma/dorso: losa redondeada encima del mango, de la muñeca a los nudillos
  const palm = new THREE.CapsuleGeometry(0.019, 0.05, 4, 12).rotateZ(Math.PI / 2);
  palm.scale(1, 1, 2.1);
  palm.translate(0, 0.03, 0.028);
  parts.push(palm);
  // talón de la mano (hipotenar) que cierra por debajo
  sphere(0.026, 0.006, 0.045, 0.022, 0.024, 0.03);
  // muñeca
  const wrist = new THREE.CylinderGeometry(0.031, 0.034, 0.05, 12).rotateX(Math.PI / 2);
  wrist.scale(1.12, 0.85, 1); wrist.translate(0, 0.02, 0.085);
  parts.push(wrist);
  // dedos: tres falanges que rodean el mango (arcos alrededor del eje X)
  const R = 0.033;
  const ang = [30, 95, 160, 222].map((d) => d * Math.PI / 180);
  const fx = [-0.031, -0.01, 0.011, 0.031], fr = [0.0118, 0.0122, 0.0115, 0.0102], fl = [0.97, 1.03, 1, 0.86];
  for (let i = 0; i < 4; i++) {
    const x = fx[i];
    const pts = ang.map((a, k) => {
      const rr = (R + (k === 0 ? 0.004 : 0)) * (k ? fl[i] : 1);
      return V(x, rr * Math.cos(a), -rr * Math.sin(a) + 0.002);
    });
    sphere(x, pts[0].y + 0.002, pts[0].z + 0.004, fr[i] * 1.25, fr[i] * 1.15, fr[i] * 1.2); // nudillo
    capBetween(pts[0], pts[1], fr[i]);
    capBetween(pts[1], pts[2], fr[i] * 0.95);
    capBetween(pts[2], pts[3], fr[i] * 0.88);
  }
  // pulgar: eminencia tenar + dos falanges que cierran sobre el índice
  sphere(-0.034, 0.012, 0.03, 0.022, 0.02, 0.032);
  const T0 = V(-0.044, 0.008, 0.026), T1 = V(-0.052, -0.004, -0.004), T2 = V(-0.044, -0.016, -0.03), T3 = V(-0.03, -0.018, -0.042);
  capBetween(T0, T1, 0.0155);
  capBetween(T1, T2, 0.0135);
  capBetween(T2, T3, 0.0118);
  return mergeAll(parts);
}

/** Mano abierta-relajada no hace falta: siempre empuña algo o va en guardia. */

/* ------------------------------------------------------------ utilidades */

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const ease = (u) => u * u * (3 - 2 * u);
const easeOut = (u) => 1 - (1 - u) * (1 - u) * (1 - u);
const accel = (u) => u * u * (2.2 - 1.2 * u);
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();

/** Orientación del arma: fwd = hacia donde apunta la hoja (-Z), up = lomo/muñeca (+Y). */
function weaponQuat(fwd, up, out = new THREE.Quaternion()) {
  _z.copy(fwd).normalize().negate();
  _y.copy(up).addScaledVector(_z, -up.dot(_z)).normalize();
  _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** Orientación de la mano: x = eje del mango (el pulgar mira a -x en la
    derecha y a +x en la izquierda), z = hacia la muñeca. */
function handQuat(x, z, out = new THREE.Quaternion()) {
  _x.copy(x).normalize();
  _z.copy(z).addScaledVector(_x, -z.dot(_x)).normalize();
  _y.crossVectors(_z, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/* ------------------------------------------------------------ poses
   Coordenadas de cámara: +X derecha, +Y arriba, -Z delante. Hombros en
   z=+0.2 (detrás del ojo, fuera de cuadro).

   Arma de una mano (machete): {p: posición del agarre, f: dirección de la
   hoja}. El lomo (lado de la muñeca) se orienta solo hacia el hombro, así
   la muñeca nunca queda rota. Puños: {p, x}: x = eje del puño. */

const SH = { R: [0.21, -0.34, 0.12], L: [-0.21, -0.34, 0.12] };
const SLIDE_MAX = 0.24; // cuánto puede adelantarse el hombro (escápula + giro de tronco)

// M6A: mano del escudo en guardia (vista en primera persona)
const SHIELD_UP = new THREE.Vector3(-0.07, -0.12, -0.38);
const _shOff = new THREE.Vector3();

const POSES = {
  fists: {
    idle: { R: { p: [0.16, -0.19, -0.4], x: [0.45, -0.85, 0.1] }, L: { p: [-0.16, -0.17, -0.43], x: [0.45, 0.85, -0.1] } },
    run: { R: { p: [0.2, -0.3, -0.3], x: [0.6, -0.75, 0.2] }, L: { p: [-0.2, -0.3, -0.32], x: [0.6, 0.75, -0.2] } },
    moves: {
      jab: { // izquierda recta
        wind: { L: { p: [-0.14, -0.2, -0.33], x: [0.5, 0.85, 0] } },
        hit: { L: { p: [-0.05, -0.12, -0.74], x: [1, 0.1, 0] }, R: { p: [0.14, -0.22, -0.33], x: [0.45, -0.85, 0.1] } },
      },
      cross: { // derecha cruzada, la cadera gira
        wind: { R: { p: [0.17, -0.23, -0.3], x: [0.5, -0.85, 0] } },
        hit: { R: { p: [0.03, -0.11, -0.76], x: [1, -0.1, 0] }, L: { p: [-0.17, -0.2, -0.32], x: [0.4, 0.9, 0] } },
      },
      hook: { // gancho de izquierda, abierto
        wind: { L: { p: [-0.36, -0.2, -0.3], x: [0.2, 0.95, 0.2] } },
        mid: { L: { p: [-0.25, -0.1, -0.6], x: [0.3, 0.3, -0.9] } },
        hit: { L: { p: [0.08, -0.1, -0.56], x: [0.2, 0.15, -1] }, R: { p: [0.15, -0.21, -0.34], x: [0.45, -0.85, 0.1] } },
      },
    },
  },
  machete: {
    idle: { R: { p: [0.21, -0.23, -0.45], f: [-0.22, 0.82, -0.52] }, L: { p: [-0.25, -0.3, -0.42], x: [0.6, 0.8, 0] } },
    run: { R: { p: [0.25, -0.34, -0.33], f: [0.1, 0.55, 0.8] }, L: { p: [-0.26, -0.38, -0.32], x: [0.6, 0.8, 0] } },
    moves: {
      slashR: { // diagonal descendente: de arriba-derecha a abajo-izquierda
        wind: { R: { p: [0.33, 0.0, -0.24], f: [0.4, 0.78, 0.48] }, L: { p: [-0.22, -0.28, -0.42], x: [0.6, 0.8, 0] } },
        mid: { R: { p: [0.12, -0.06, -0.62], f: [-0.45, 0.35, -0.82] } },
        hit: { R: { p: [-0.17, -0.24, -0.55], f: [-0.85, -0.32, -0.42] }, L: { p: [-0.3, -0.34, -0.32], x: [0.6, 0.8, 0] } },
      },
      rise: { // tajo ascendente: de abajo-derecha a arriba-izquierda
        wind: { R: { p: [0.3, -0.42, -0.34], f: [0.45, -0.55, -0.7] }, L: { p: [-0.25, -0.3, -0.42], x: [0.6, 0.8, 0] } },
        mid: { R: { p: [0.1, -0.24, -0.66], f: [-0.2, 0.15, -1] } },
        hit: { R: { p: [-0.14, -0.02, -0.55], f: [-0.62, 0.68, -0.4] }, L: { p: [-0.3, -0.36, -0.32], x: [0.6, 0.8, 0] } },
      },
      chop: { // golpe vertical por encima de la cabeza (remate del combo)
        wind: { R: { p: [0.19, 0.12, -0.4], f: [0.05, 0.6, 0.8] }, L: { p: [-0.18, -0.22, -0.4], x: [0.5, 0.85, 0] } },
        mid: { R: { p: [0.08, 0.02, -0.62], f: [0, 0.8, -0.6] } },
        hit: { R: { p: [0.05, -0.2, -0.62], f: [-0.04, -0.2, -0.98] }, L: { p: [-0.26, -0.36, -0.34], x: [0.6, 0.8, 0] } },
      },
      // M6A: golpes de las familias nuevas (src/combat.js MOVES)
      thrust: { // estocada de espada o daga: recoge junto a la cadera y estira
        wind: { R: { p: [0.25, -0.27, -0.24], f: [-0.05, 0.16, -0.99] } },
        hit: { R: { p: [0.07, -0.17, -0.72], f: [-0.03, 0.08, -1] } },
      },
      sweep: { // barrido horizontal (armas largas y bastón)
        wind: { R: { p: [0.36, -0.12, -0.28], f: [0.85, 0.2, -0.5] } },
        mid: { R: { p: [0.1, -0.12, -0.6], f: [0, 0.15, -1] } },
        hit: { R: { p: [-0.25, -0.16, -0.45], f: [-0.85, 0.1, -0.5] } },
      },
    },
  },
  spear: {
    // {p: punto del asta bajo la mano derecha, f: hacia la punta, u: arriba}
    // extra M4.2: lanza baja a la derecha, la punta hacia la mira (un poco a
    // la derecha y por debajo); la mano derecha queda atrás, fuera de cuadro
    idle: { S: { p: [0.17, -0.31, -0.2], f: [-0.03, 0.075, -1], u: [0, 1, 0] } },
    run: { S: { p: [0.21, -0.38, -0.14], f: [-0.32, 0.42, -0.85], u: [0.25, 1, 0] } },
    moves: {
      thrust: { // estocada al frente
        wind: { S: { p: [0.2, -0.33, -0.06], f: [-0.04, 0.07, -1], u: [0, 1, 0] } },
        hit: { S: { p: [0.1, -0.22, -0.62], f: [-0.02, 0.03, -1], u: [0, 1, 0] } },
      },
      thrust2: { // estocada alta, a la cara
        wind: { S: { p: [0.21, -0.35, -0.08], f: [-0.05, 0.2, -0.98], u: [0, 1, 0] } },
        hit: { S: { p: [0.09, -0.15, -0.6], f: [-0.03, 0.16, -0.99], u: [0, 1, 0] } },
      },
      sweep: { // barrido horizontal con el asta (remate, derriba)
        wind: { S: { p: [0.24, -0.29, -0.22], f: [0.62, 0.1, -0.78], u: [0, 1, 0] } },
        mid: { S: { p: [0.13, -0.27, -0.44], f: [0.02, 0.08, -1], u: [0, 1, 0] } },
        hit: { S: { p: [-0.06, -0.29, -0.4], f: [-0.78, 0.05, -0.62], u: [0, 1, 0] } },
      },
    },
  },
};

// agarres en coordenadas del arma: posición, eje del mango (x) y muñeca (z)
const BOW_FULL = {};

/* extra M4.2: el cuerpo acompaña el golpe (giro de tronco en espacio de
   cámara): [guiñada, cabeceo, alabeo] en la carga y en el impacto */
/** M6A: golpes sin postura propia en 1ª persona → el más parecido. */
const ANIM_ALIAS = { chop2h: 'chop' };

const TWIST = {
  jab: { wind: [0.02, 0, 0], hit: [0.05, -0.01, 0.01] },
  cross: { wind: [0.04, 0, 0.01], hit: [-0.08, -0.01, -0.03] },
  hook: { wind: [-0.06, 0, -0.02], hit: [0.09, 0, 0.04] },
  slashR: { wind: [0.08, 0.02, 0.05], hit: [-0.1, -0.02, -0.06] },
  rise: { wind: [0.05, -0.03, -0.05], hit: [-0.07, 0.03, 0.06] },
  chop: { wind: [0.01, 0.06, 0], hit: [-0.02, -0.08, 0] },
  thrust: { wind: [0.02, 0, 0], hit: [-0.02, -0.015, 0] },
  thrust2: { wind: [0.02, -0.01, 0], hit: [-0.02, 0.01, 0] },
  sweep: { wind: [0.09, 0, 0.02], hit: [-0.11, 0, -0.04] },
  chop2h: { wind: [0.01, 0.07, 0], hit: [-0.02, -0.1, 0] },
};

/* extra M4.2: acciones al usar objetos (mano libre): comida/bebida a la
   boca, venda sobre el antebrazo, pila a la linterna del cinturón */
const USE_DUR = 1.35;
const USE_POSE = {
  food: { p: [-0.03, -0.17, -0.3], x: [0.25, 0.9, -0.3] },
  medkit: { p: [0.05, -0.19, -0.4], x: [1, 0.25, 0] },
  battery: { p: [-0.07, -0.18, -0.34], x: [0.6, 0.8, 0] },
};
function useProps() {
  const M = mats();
  const mk = (geo, mat) => new THREE.Mesh(geo, mat);
  // odre de cuero con tapón
  const food = new THREE.Group();
  const skin = mk(new THREE.SphereGeometry(0.045, 12, 10), M.leather); skin.scale.set(0.8, 1.25, 0.6);
  const neck = mk(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 10), M.leather); neck.position.y = 0.065;
  const cork = mk(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 8), M.wood); cork.position.y = 0.09;
  food.add(skin, neck, cork); food.rotation.set(0.4, 0, 0.9); food.position.set(0, -0.035, 0.01);
  // venda: rollo blanco con banda roja
  const medkit = new THREE.Group();
  const roll = mk(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.95 }));
  const band = mk(new THREE.CylinderGeometry(0.0265, 0.0265, 0.012, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa3221b, roughness: 0.8 }));
  medkit.add(roll, band); medkit.position.set(0, -0.03, 0.005);
  // pila
  const battery = new THREE.Group();
  const cell = mk(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f5d3a, metalness: 0.3, roughness: 0.5 }));
  const cap = mk(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8).rotateZ(Math.PI / 2), M.steel); cap.position.x = 0.034;
  battery.add(cell, cap); battery.position.set(0, -0.03, 0.005);
  const all = {};
  for (const [k, inner] of Object.entries({ food, medkit, battery })) {
    const o = new THREE.Group(); o.add(inner);   // `inner` lleva el desplazamiento dentro de la mano
    o.visible = false; o.traverse((x) => { if (x.isMesh) x.frustumCulled = false; });
    all[k] = o;
  }
  return all;
}

const GRIPS = {
  machete: { R: { p: [0, -0.005, 0], x: [0, 0, 1], z: [0, 1, 0] } },
  // lanza: derecha atrás con la palma hacia arriba, izquierda delante
  spear: {
    R: { p: [0, 0, 0], x: [0, 0, 1], z: [0.62, -0.78, 0] },
    L: { p: [0, 0, -0.42], x: [0, 0, -1], z: [-0.62, -0.78, 0] },
  },
  bow: {
    L: { p: [0, 0, 0], x: [0, 1, 0], z: [-0.25, -0.15, 1] },
  },
};

/* ------------------------------------------------------------ muelle */

class Spring {
  constructor() { this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.init = false; }
  step(p, q, dt, omega) {
    if (!this.init) { this.p.copy(p); this.q.copy(q); this.init = true; return; }
    const k = 1 - Math.exp(-omega * dt);
    this.p.lerp(p, k);
    this.q.slerp(q, k);
  }
}

/* ------------------------------------------------------------ brazo con IK */

class Arm {
  constructor(side, M) {
    this.side = side;
    this.group = new THREE.Group();
    this.shoulder = v3(side > 0 ? SH.R : SH.L);
    this.upperLen = 0.32; this.foreLen = 0.3;
    this.pole = new THREE.Vector3(side * 0.55, -1, 0.15).normalize();
    // brazo (manga) — muy largo hacia atrás: aunque el hombro avance en
    // una estocada, el extremo nunca entra en cuadro
    this.upper = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 1, 14, 1, true).translate(0, 0.5, 0), M.shirt);
    // del hombro hacia el tronco (fuera de cuadro): nunca deja un extremo suelto
    this.link = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 1, 14, 1, true).translate(0, 0.5, 0), M.shirt);
    this.shJoint = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), M.shirt);
    // codo y manga remangada
    this.elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), M.skin);
    this.cuff = new THREE.Group();
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 18).rotateX(Math.PI / 2), M.shirt);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.019, 8, 18).rotateX(Math.PI / 2), M.shirt);
    r2.position.y = -0.03;
    this.cuff.add(r1, r2);
    // antebrazo: perfil con el músculo cerca del codo, se afina a la muñeca
    const prof = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = 0.036 + 0.012 * (1 - t) + 0.009 * Math.sin(Math.PI * Math.min(1, t / 0.55)) * (t < 0.55 ? 1 : 0);
      prof.push(new THREE.Vector2(r, t));
    }
    this.fore = new THREE.Mesh(new THREE.LatheGeometry(prof, 16), M.skin);
    this.band = null;
    if (side > 0) { // muñequera de cuero en la derecha
      this.band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0), M.band);
    }
    // mano
    this.hand = new THREE.Group();
    const fist = new THREE.Mesh(M.fistGeo, M.glove);
    fist.scale.x = side; // izquierda = derecha en espejo (pulgar a +X)
    this.hand.add(fist);
    // v15.1: puño del guante (caña con correa y hebilla) sobre la muñeca
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.055, 14, 1, true).rotateX(Math.PI / 2), M.gloveCuff);
    cuff.position.set(0, 0.02, 0.112); cuff.scale.set(1.08, 0.88, 1);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0055, 6, 18), M.gloveCuff);
    strap.position.set(0, 0.02, 0.1); strap.scale.set(1.1, 0.9, 1);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.014), M.buckle);
    buckle.position.set(side * -0.02, 0.055, 0.1);
    this.hand.add(cuff, strap, buckle);
    this.group.add(this.upper, this.link, this.shJoint, this.elbow, this.cuff, this.fore, this.hand);
    if (this.band) this.group.add(this.band);
    // v13: armadura visible en tus brazos (brazal de cuero, codera de caparazón)
    const ap = fpArmorParts();
    this.bracer = ap.bracer; this.cop = ap.cop; this.vestSleeve = ap.cuff;
    this.bracer.visible = this.cop.visible = this.vestSleeve.visible = false;
    this.group.add(this.bracer, this.cop, this.vestSleeve);
    this.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    this._S = new THREE.Vector3(); this._E = new THREE.Vector3(); this._W = new THREE.Vector3();
  }

  /** Cuánto le falta a la mano para llegar (0 si llega). */
  deficit(handPos, handQ) {
    const W = _C.set(0, 0.02, 0.1).applyQuaternion(handQ).add(handPos);
    return Math.max(0, W.distanceTo(this.shoulder) - (this.upperLen + this.foreLen) * 0.985 - SLIDE_MAX);
  }

  /** Coloca la mano (pos + orientación) y resuelve hombro-codo-muñeca. */
  solve(handPos, handQ, lunge = 0) {
    this.hand.position.copy(handPos);
    this.hand.quaternion.copy(handQ);
    const W = this._W.set(0, 0.02, 0.1).applyQuaternion(handQ).add(handPos);
    const S = this._S.copy(this.shoulder);
    S.z -= lunge * 0.1;
    const a = this.upperLen, b = this.foreLen;
    _d.subVectors(W, S);
    let dist = _d.length();
    const maxR = (a + b) * 0.985;
    if (dist > maxR) { // el hombro acompaña (limitado): avanza hacia la mano
      S.addScaledVector(_d.normalize(), Math.min(SLIDE_MAX, dist - maxR));
      _d.subVectors(W, S); dist = Math.min(maxR, _d.length());
    }
    dist = Math.max(0.12, dist);
    const dir = _d.clone().normalize();
    const x = (a * a - b * b + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = _C.copy(this.pole).addScaledVector(dir, -this.pole.dot(dir)).normalize();
    const E = this._E.copy(S).addScaledVector(dir, x).addScaledVector(pole, h);
    // si aun así no llega, el antebrazo se estira hasta la muñeca (sin huecos)
    // brazo: del codo al hombro, y del hombro hacia el tronco (detrás)
    _A.subVectors(S, E); const ul = _A.length(); _A.normalize();
    this.upper.position.copy(E);
    this.upper.quaternion.setFromUnitVectors(_Y, _A);
    this.upper.scale.set(1, ul + 0.03, 1);
    this.shJoint.position.copy(S);
    _B.set(this.shoulder.x * 0.6, this.shoulder.y - 0.2, this.shoulder.z + 0.75).sub(S);
    const ll = _B.length(); _B.normalize();
    this.link.position.copy(S);
    this.link.quaternion.setFromUnitVectors(_Y, _B);
    this.link.scale.set(1, ll, 1);
    this.elbow.position.copy(E);
    // antebrazo del codo a la muñeca
    _B.subVectors(W, E); const fl = _B.length(); _B.normalize();
    this.fore.position.copy(E);
    this.fore.quaternion.setFromUnitVectors(_Y, _B);
    this.fore.scale.set(1.08, fl, 1);
    this.cuff.position.copy(E).addScaledVector(_A, 0.035).addScaledVector(_B, 0.01);
    _C.addVectors(_A, _B.clone().negate()).normalize();
    this.cuff.quaternion.setFromUnitVectors(_Y, _C.lengthSq() > 0.01 ? _C : _A);
    if (this.band) {
      this.band.position.copy(E).addScaledVector(_B, fl * 0.8);
      this.band.quaternion.copy(this.fore.quaternion);
      this.band.scale.set(0.044, fl * 0.12, 0.042);
      this.band.visible = !this.bracer.visible;
    }
    if (this.bracer.visible) { // del 30 % al 92 % del antebrazo
      this.bracer.position.copy(E).addScaledVector(_B, fl * 0.3);
      this.bracer.quaternion.copy(this.fore.quaternion);
      this.bracer.scale.set(0.05, fl * 0.62, 0.048);
    }
    if (this.cop.visible) {
      this.cop.position.copy(E).addScaledVector(_A, 0.01);
      _C.addVectors(_A, _B).negate(); // punta exterior del codo
      if (_C.lengthSq() < 1e-4) _C.copy(this.pole);
      this.cop.quaternion.setFromUnitVectors(_Y, _C.normalize());
    }
    if (this.vestSleeve.visible) {
      this.vestSleeve.position.copy(E).addScaledVector(_A, 0.05);
      this.vestSleeve.quaternion.copy(this.upper.quaternion);
      this.vestSleeve.scale.set(0.074, 0.6, 0.074);
    }
    if (this.rig) this.rig.pose(this.side, S, E, W, handQ, this.grip || 'fist');
  }

  setArmor(armor) {
    if (this.rig) return; // extra M4.2: con los brazos reales, la armadura va en el modelo
    const a = armor || {};
    this.bracer.visible = a.arms === 'bracers';
    this.cop.visible = (a.torso === 'plate' || a.torso === 'alpha');
    this.vestSleeve.visible = (a.torso === 'plate' || a.torso === 'alpha');
  }
}

/* ------------------------------------------------------------ viewmodel */

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.02, 20);
    this.baseFov = 62;
    this.hemi = new THREE.HemisphereLight(0xe8eef5, 0x40382a, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff2da, 1.6);
    this.sun.position.set(0.6, 1.2, 0.4);
    this.rim = new THREE.DirectionalLight(0xbcd4ff, 0.8);
    this.rim.position.set(-0.8, 0.4, -1);
    this.scene.add(this.hemi, this.sun, this.rim);

    const M = mats();
    this.M = {
      skin: new THREE.MeshStandardMaterial({ map: skinTexture(), roughness: 0.6, metalness: 0, emissive: 0x2a0d06, emissiveIntensity: 0.25 }),
      shirt: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.95, side: THREE.DoubleSide }),
      band: new THREE.MeshStandardMaterial({ color: 0x3b2614, roughness: 0.7 }),
      glove: new THREE.MeshStandardMaterial({ map: gloveTexture(), color: GLOVE_LOOK.none.color, roughness: 0.78 }),
      gloveCuff: new THREE.MeshStandardMaterial({ color: GLOVE_LOOK.none.cuff, roughness: 0.8, side: THREE.DoubleSide }),
      buckle: new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.35, metalness: 0.8 }),
      fistGeo: fistGeometry(),
    };

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.armR = new Arm(1, this.M);
    this.armL = new Arm(-1, this.M);
    this.root.add(this.armR.group, this.armL.group);
    // extra M4.2: los brazos del modelo de 3ª persona (si cargan) sustituyen a los procedurales
    this.fp = new FPArms(this.root);

    this.weapons = { machete: makeWeapon('machete'), spear: makeWeapon('spear'), bow: makeWeapon('bow') };
    this._bowId = null; this._arrowId = null;
    for (const w of Object.values(this.weapons)) { w.visible = false; this.root.add(w); }
    this.arrow = makeArrow();
    this.arrow.visible = false;
    this.root.add(this.arrow);
    this.props = useProps();
    for (const o of Object.values(this.props)) this.root.add(o);

    // muelles: arma (o mano derecha), mano izquierda
    this.sW = new Spring(); this.sL = new Spring(); this.sR = new Spring();
    this._kind = null;
    this._lastDir = null;
    this.sway = new THREE.Vector2();
    this._t = 0;
    this._tmpQ = new THREE.Quaternion(); this._tmpQ2 = new THREE.Quaternion();
    this._p = new THREE.Vector3(); this._p2 = new THREE.Vector3();
  }

  setAspect(a) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
  }

  _ensureEnv(renderer) {
    if (this._env || !renderer) return;
    // entorno sencillo para reflejos del metal y luz suave en la piel
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(5, 24, 12);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 sky = mix(vec3(0.55,0.6,0.62), vec3(0.85,0.9,0.95), smoothstep(0.0,0.8,h)); vec3 gr = mix(vec3(0.22,0.2,0.16), vec3(0.4,0.37,0.3), smoothstep(-0.6,0.0,h)); gl_FragColor = vec4(h > 0.0 ? sky : gr, 1.0); }',
    });
    env.add(new THREE.Mesh(geo, mat));
    const pm = new THREE.PMREMGenerator(renderer);
    this._env = pm.fromScene(env, 0.04).texture;
    pm.dispose();
    this.scene.environment = this._env;
  }

  /** Pose de un conjunto (idle/run/fotograma) ya convertida a transformaciones. */
  _resolve(kind, set, out) {
    if (!set) return;
    const shR = v3(SH.R), shL = v3(SH.L);
    if (set.R) {
      out.R = { p: v3(set.R.p) };
      if (set.R.f) out.R.q = weaponQuat(v3(set.R.f), shR.clone().sub(out.R.p));
      else out.R.q = handQuat(v3(set.R.x), shR.clone().sub(out.R.p));
    }
    if (set.L) out.L = { p: v3(set.L.p), q: handQuat(v3(set.L.x), shL.clone().sub(v3(set.L.p))) };
    if (set.S) out.R = { p: v3(set.S.p), q: weaponQuat(v3(set.S.f), v3(set.S.u)) };
  }

  _blend(A, B, u, out, mid) {
    for (const k of ['R', 'L']) {
      const a = A[k], b = B[k];
      if (!a || !b) { out[k] = a || b; continue; }
      const m = mid && mid[k];
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      if (m) { // curva cuadrática que pasa cerca de "mid"
        const c = m.p.clone().multiplyScalar(2).addScaledVector(a.p, -0.5).addScaledVector(b.p, -0.5);
        const i = 1 - u;
        p.copy(a.p).multiplyScalar(i * i).addScaledVector(c, 2 * i * u).addScaledVector(b.p, u * u);
        if (u < 0.5) q.copy(a.q).slerp(m.q, u * 2); else q.copy(m.q).slerp(b.q, (u - 0.5) * 2);
      } else {
        p.copy(a.p).lerp(b.p, u);
        q.copy(a.q).slerp(b.q, u);
      }
      out[k] = { p, q };
    }
    return out;
  }

  /** Pose objetivo del arma/manos para este fotograma. */
  _target(p) {
    const kind = p.weapon === 'bow' ? 'bow' : (POSES[p.weapon] ? p.weapon : 'fists');
    if (kind === 'bow') return null;
    const P = POSES[kind];
    const idle = {}; this._resolve(kind, P.idle, idle);
    const run = {}; this._resolve(kind, P.run, run);
    const runK = p.running && !p.atk ? 1 : 0;
    this._runK = (this._runK || 0) + (runK - (this._runK || 0)) * Math.min(1, (this._dt ?? 0.016) * 6);
    const base = this._blend(idle, run, this._runK, {});
    const ph = atkPhase(p);
    const an = ph && (P.moves[ph.anim] ? ph.anim : ANIM_ALIAS[ph.anim]);
    if (!ph || !P.moves[an]) return base;
    const mv = P.moves[an];
    const wind = { ...base }; this._resolve(kind, mv.wind, wind);
    const hit = { ...wind }; this._resolve(kind, mv.hit, hit);
    let mid = null;
    if (mv.mid) { mid = {}; this._resolve(kind, mv.mid, mid); }
    if (ph.ph === 'wind') return this._blend(base, wind, easeOut(ph.u), {});
    if (ph.ph === 'act') return this._blend(wind, hit, accel(ph.u), {}, mid);
    const r = ease(Math.max(0, (ph.u - 0.22) / 0.78)); // mantiene el impacto un instante
    return this._blend(hit, base, r, {});
  }

  update(game) {
    const p = game.player;
    const dt = Math.min(0.05, game.realDt || 0.016);
    this._dt = dt; this._t += dt;
    const kind = p.weapon === 'bow' ? 'bow' : (POSES[p.weapon] ? p.weapon : 'fists');
    for (const [k, w] of Object.entries(this.weapons)) w.visible = k === kind;
    this._useRig();
    if (this.fp.ready) this.fp.setArmor(p.armor);
    this.armR.grip = 'fist'; this.armL.grip = 'fist';
    this.armR.setArmor(p.armor); this.armL.setArmor(p.armor);
    const gl = (p.armor && p.armor.hands) || 'none';
    if (gl !== this._glove) {
      this._glove = gl;
      const L = GLOVE_LOOK[gl] || GLOVE_LOOK.guantes_cuero;
      this.M.glove.color.setHex(L.color); this.M.glove.metalness = L.metal; this.M.glove.roughness = L.rough;
      this.M.gloveCuff.color.setHex(L.cuff);
    }
    this._syncBladeModel(p);
    if (kind !== this._kind) { // al cambiar de arma: sube desde abajo
      this._kind = kind; this.sW.init = false; this.sL.init = false; this.sR.init = false;
      this._equipT = 0;
    }
    this._equipT = Math.min(1, (this._equipT ?? 1) + dt * 3.2);

    // inercia al girar la cámara (el arma va un poco por detrás)
    const d = this._lastDir == null ? 0 : normA(p.dir - this._lastDir);
    this._lastDir = p.dir;
    const dp = this._lastPitch == null ? 0 : p.pitch - this._lastPitch;
    this._lastPitch = p.pitch;
    this.sway.x += (-d * 0.9 - this.sway.x) * Math.min(1, dt * 9);
    this.sway.y += (dp * 0.7 - this.sway.y) * Math.min(1, dt * 9);
    this.sway.x = Math.max(-0.06, Math.min(0.06, this.sway.x));
    this.sway.y = Math.max(-0.05, Math.min(0.05, this.sway.y));

    // balanceo al andar (figura de 8), respiración, golpe recibido, esquiva
    const amp = p.moving ? (p.sprinting ? 2.1 : p.running ? 1.6 : 1) : 0.2;
    const bx = Math.cos(p.bob * 0.5) * 0.013 * amp;
    const by = Math.abs(Math.sin(p.bob * 0.5)) * 0.017 * amp + Math.sin(this._t * 1.7) * 0.003;
    let ox = bx + this.sway.x, oy = -by + this.sway.y - (1 - easeOut(this._equipT)) * 0.35, oz = 0;
    let roll = -this.sway.x * 1.4 + Math.cos(p.bob * 0.5) * 0.012 * amp;
    if (p.hitT > 0) { const k = p.hitT / 0.35; oy -= 0.05 * k; ox += Math.sin(p.hitDir || 0) * -0.04 * k; roll += 0.12 * k * Math.sin(p.hitDir || 1); }
    if (p.dodge) { const k = Math.sin(Math.min(1, p.dodge.t / 0.32) * Math.PI); ox -= (p.dodge.side || 0) * 0.06 * k; oy -= 0.06 * k; roll += (p.dodge.side || 0) * 0.18 * k; }
    this.root.position.set(ox, oy + 0.055, oz - 0.045);
    this.root.rotation.set(0, 0, roll);

    // extra M4.2: torsión del tronco con el golpe
    const ph = atkPhase(p);
    const tw = ph && TWIST[ph.anim];
    if (tw) {
      const W = tw.wind || [0, 0, 0], H = tw.hit || [0, 0, 0];
      let a, b;
      if (ph.ph === 'wind') { a = easeOut(ph.u); b = 0; } else if (ph.ph === 'act') { a = 1 - accel(ph.u); b = accel(ph.u); } else { a = 0; b = 1 - ease(ph.u); }
      this.root.rotation.y += W[0] * a + H[0] * b;
      this.root.rotation.x += W[1] * a + H[1] * b;
      this.root.rotation.z += W[2] * a + H[2] * b;
    }
    // extra M4.2: acción al usar un objeto
    this._use = this._useState(p, dt);
    // extra M4.2: cada brazo se balancea a su ritmo al andar (contrapuesto al paso)
    const swing = p.moving && !p.atk && !(p.draw > 0) ? (p.sprinting ? 1.6 : p.running ? 1.2 : 0.7) : 0;
    this._swingK = (this._swingK || 0) + (swing - (this._swingK || 0)) * Math.min(1, dt * 5);
    const sp = Math.sin(p.bob * 0.5) * this._swingK;
    this._gaitR = this._gaitR || new THREE.Vector3(); this._gaitL = this._gaitL || new THREE.Vector3();
    this._gaitR.set(0, Math.abs(sp) * 0.008, -sp * 0.028);
    this._gaitL.set(0, Math.abs(sp) * 0.008, sp * 0.028);
    const fast = ph && ph.ph === 'act';
    const omega = fast ? 55 : 20;
    const lungeK = ph && (kind === 'spear') && ph.ph !== 'wind' ? (ph.ph === 'act' ? accel(ph.u) : 1 - ease(ph.u)) : 0;

    // M6A: escudo en la mano izquierda (con puños o arma de una mano)
    const shUse = this._syncShield(p, kind);
    // en 1ª persona la guardia siempre está puesta: quieto el escudo solo asoma
    // (35 %); en alto del todo al parar un golpe (shieldUpT, src/game.js)
    const shUp = !shUse ? 0 : (p.shieldUpT || 0) > 0 ? 1 : !p.atk && !p.moving ? 0.35 : 0;
    this._shUp = (this._shUp || 0) + (shUp - (this._shUp || 0)) * Math.min(1, dt * 14);

    if (kind === 'bow') this._updateBow(p, dt);
    else {
      const T = this._target(p);
      if (kind === 'fists') {
        T.R.p = T.R.p.clone().add(this._gaitR); T.L.p = T.L.p.clone().add(this._gaitL);
        if (this._use) this._useTarget(T.L);
        else if (shUse) T.L.p.lerp(SHIELD_UP, this._shUp);
        this.sR.step(T.R.p, T.R.q, dt, omega);
        this.sL.step(T.L.p, T.L.q, dt, omega);
        this.armR.solve(this.sR.p, this.sR.q);
        this.armL.solve(this.sL.p, this.sL.q);
      } else {
        this.sW.step(T.R.p.clone().add(this._gaitR), T.R.q, dt, omega);
        const w = this.weapons[kind];
        w.position.copy(this.sW.p); w.quaternion.copy(this.sW.q);
        // a dos manos: si la mano delantera no llega, el arma se recoge
        const twoHands = GRIPS[kind].L && !this._use;   // al usar un objeto, la lanza va a una mano
        if (twoHands) {
          for (let it = 0; it < 2; it++) {
            this._gripTransform(w, GRIPS[kind].L, this._p2, this._tmpQ2);
            const def = this.armL.deficit(this._p2, this._tmpQ2);
            if (def <= 0.001) break;
            _d.subVectors(this.armL.shoulder, this._p2).normalize();
            w.position.addScaledVector(_d, def);
          }
        }
        // mano derecha en su agarre
        const gR = GRIPS[kind].R;
        this._gripTransform(w, gR, this._p, this._tmpQ);
        this.armR.solve(this._p, this._tmpQ, lungeK * 0.4);
        if (twoHands) {
          const gL = GRIPS[kind].L;
          this._gripTransform(w, gL, this._p2, this._tmpQ2);
          this.armL.solve(this._p2, this._tmpQ2, lungeK);
        } else {
          const L = T.L ? { p: T.L.p.clone().add(this._gaitL), q: T.L.q } : { p: v3(POSES.fists.idle.L.p), q: handQuat(v3(POSES.fists.idle.L.x), v3(SH.L).sub(v3(POSES.fists.idle.L.p))) };
          if (this._use) this._useTarget(L);
          else if (shUse) L.p.lerp(SHIELD_UP, this._shUp);
          this.sL.step(L.p, L.q, dt, omega * 0.7);
          this.armL.solve(this.sL.p, this.sL.q);
        }
      }
      this.arrow.visible = false;
    }
    this._placeProp(kind);
    this._placeShield(shUse);
    this.camera.fov += ((kind === 'bow' ? this.baseFov - 10 * (p.draw || 0) : this.baseFov) - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    // luz acorde al entorno: de noche los brazos no "brillan"
    const day = p.floor === FL.UNDER ? 0 : (game.dayFactor ?? 1);
    const flash = p.flashOn && p.battery > 0 ? 0.8 : 0;
    this.hemi.intensity = 0.3 + 1.2 * day + flash;
    this.sun.intensity = 0.25 + 1.6 * day;
    this.rim.intensity = 0.2 + 0.6 * day;
    this.scene.environmentIntensity = 0.15 + 0.55 * day + flash * 0.3;
  }

  /** Extra M4.2: estado de la acción de usar objeto (null si no hay). */
  _useState(p, dt) {
    const ua = p.useAnim;
    if (!ua || !USE_POSE[ua.type]) return null;
    if (ua.id !== this._useId) { this._useId = ua.id; this._useT = 0; }
    this._useT += dt;
    if (this._useT >= USE_DUR) return null;
    const t = this._useT;
    const k = t < 0.3 ? ease(t / 0.3) : t > USE_DUR - 0.32 ? ease((USE_DUR - t) / 0.32) : 1;
    return { type: ua.type, k, t };
  }

  /** Lleva la mano libre (objetivo `T`, se modifica) hacia la pose de la acción. */
  _useTarget(T) {
    const u = this._use, P = USE_POSE[u.type];
    const pos = v3(P.p);
    if (u.type === 'medkit') pos.x += Math.sin(u.t * 13) * 0.025 * u.k;           // enrolla la venda
    if (u.type === 'food') pos.y += Math.sin(Math.min(1, u.t / 0.9) * Math.PI) * 0.015; // trago
    const q = handQuat(v3(P.x), v3(SH.L).sub(pos));
    T.p = T.p.clone().lerp(pos, u.k);
    T.q = T.q.clone().slerp(q, u.k);
  }

  /** El objeto en la mano durante la acción. */
  _placeProp(kind) {
    const u = this._use;
    for (const [k, o] of Object.entries(this.props)) o.visible = !!u && u.type === k && u.k > 0.15;
    if (!u || !this.props[u.type]) return;
    const o = this.props[u.type];
    const hand = kind === 'bow' ? this.sR : this.sL;
    o.position.copy(hand.p); o.quaternion.copy(hand.q);
    o.updateMatrix();
  }

  /** Extra M4.2: activa los brazos con esqueleto en cuanto están listos. */
  _useRig() {
    if (this._rigOn || !this.fp.ready) return;
    this._rigOn = true;
    for (const arm of [this.armR, this.armL]) {
      const L = this.fp.lengths(arm.side);
      arm.rig = this.fp;
      arm.shoulder.copy(this.fp.shoulder(arm.side));
      arm.upperLen = L.upper; arm.foreLen = L.fore;
      arm.group.visible = false;
    }
  }

  _gripTransform(w, g, outP, outQ) {
    if (!g._q) { g._q = handQuat(v3(g.x), v3(g.z)); g._p = v3(g.p); }
    outP.copy(g._p).applyQuaternion(w.quaternion).add(w.position);
    outQ.copy(w.quaternion).multiply(g._q);
  }

  /** v15: cambia el modelo de arco/flecha si el corredor equipa otro. */
  /** v15: cambia la hoja del arma de filo (src/designs/espadas.js). */
  _syncBladeModel(p) {
    const wb = wearBucket(p.gear?.on?.blade);
    const id = (p.bladeId || '') + '|' + wb;
    this._syncSpearModel(p);
    if (id === (this._bladeId ?? null)) return;
    this._bladeId = id;
    const old = this.weapons.machete;
    const nw = makeWeapon('machete', { bladeId: p.bladeId || null, wear: wb });
    // en la vista de brazos la hoja se acorta un poco (perspectiva cercana)
    if (nw.userData.bladeId) nw.children[0]?.scale.multiplyScalar(0.72);
    nw.visible = old.visible;
    nw.position.copy(old.position); nw.quaternion.copy(old.quaternion); nw.scale.copy(old.scale);
    old.parent?.add(nw); old.parent?.remove(old);
    this.weapons.machete = nw;
  }

  /** M6A: escudo de la vista en primera persona. Se monta bajo demanda (solo
      si hay escudo equipado) y se rehace al cambiar de escudo o de desgaste. */
  _syncShield(p, kind) {
    const use = !!p.shieldId && !this._use && (kind === 'fists' || (kind === 'machete' && oneHanded(p.bladeId)));
    const wb = wearBucket(p.gear?.on?.shield);
    const id = p.shieldId ? p.shieldId + '|' + wb : null;
    if (id !== (this._shieldK ?? null)) {
      this._shieldK = id;
      if (this.shield) { this.root.remove(this.shield); this.shield = null; }
      if (p.shieldId) {
        const sh = makeWeapon('shield', { shieldId: p.shieldId, wear: wb });
        const o = new THREE.Group();
        sh.scale.multiplyScalar(0.45);
        sh.rotation.y = Math.PI;               // la cara (+Z del modelo) mira al frente
        o.add(sh); o.visible = false;
        this.root.add(o);
        this.shield = o;
      }
    }
    return use && !!this.shield;
  }

  _placeShield(use) {
    const o = this.shield;
    if (!o) return;
    o.visible = use;
    if (!use) return;
    const k = this._shUp || 0;
    // por delante del antebrazo; en guardia, centrado y casi de frente
    o.position.copy(this.sL.p).add(_shOff.set(-0.07 + 0.1 * k, 0.02 + 0.02 * k, -0.04));
    o.rotation.set(-0.15 + 0.15 * k, 0.85 * (1 - k), 0.2 * (1 - k));
  }

  /** M6A: la lanza equipada (variantes de moharra) y su desgaste. */
  _syncSpearModel(p) {
    const wb = wearBucket(p.gear?.on?.spear);
    const id = (p.spearId || '') + '|' + wb;
    if (id === (this._spearId ?? '|0')) return;
    this._spearId = id;
    const old = this.weapons.spear;
    const nw = makeWeapon('spear', { spearId: p.spearId, wear: wb });
    nw.visible = old.visible;
    nw.position.copy(old.position); nw.quaternion.copy(old.quaternion); nw.scale.copy(old.scale);
    old.parent?.add(nw); old.parent?.remove(old);
    this.weapons.spear = nw;
  }

  /** v17.2: al llegar los modelos del pack, rehace la hoja y la lanza. */
  refreshPackModels() {
    this._bladeId = Symbol('rehacer');
    const old = this.weapons.spear;
    const nw = makeWeapon('spear');
    nw.visible = old.visible;
    nw.position.copy(old.position); nw.quaternion.copy(old.quaternion); nw.scale.copy(old.scale);
    old.parent?.add(nw); old.parent?.remove(old);
    this.weapons.spear = nw;
  }

  _syncBowModel(p) {
    const wb = wearBucket(p.gear?.on?.bow);
    const id = p.bowId ? p.bowId + '|' + wb : null;
    if (id !== this._bowId) {
      this._bowId = id;
      const old = this.weapons.bow;
      const nw = makeWeapon('bow', { bowId: p.bowId || null, wear: wb });
      nw.visible = old.visible;
      this.root.remove(old);
      this.root.add(nw);
      this.weapons.bow = nw;
    }
    const aid = p.arrowType || null;
    if (aid !== this._arrowId) {
      this._arrowId = aid;
      const na = (aid && makeDesignArrow(aid)) || makeArrow();
      na.visible = false;
      this.root.remove(this.arrow);
      this.root.add(na);
      this.arrow = na;
    }
  }

  _updateBow(p, dt) {
    if (!BOW_FULL.p) { // reposo de la flecha en R, mirando de la mandíbula (N) hacia R
      const R = new THREE.Vector3(-0.035, -0.05, -0.62), N = new THREE.Vector3(0.03, -0.12, -0.12);
      const f = R.clone().sub(N).normalize(), u = new THREE.Vector3(0.18, 1, 0.1);
      const q = weaponQuat(f, u);
      const P = R.clone().sub(new THREE.Vector3(-0.012, 0.065, 0).applyQuaternion(q));
      Object.assign(BOW_FULL, { p: P.toArray(), f: f.toArray(), u: u.toArray() });
    }
    this._syncBowModel(p);
    const w = this.weapons.bow;
    const draw = p.draw || 0;
    const aim = ease(Math.min(1, draw * 3));
    // reposo: arco bajo y cruzado; apuntando: vertical delante, ligeramente inclinado
    const rest = { p: [-0.16, -0.22, -0.56], f: [0.55, 0.15, -0.82], u: [-0.75, 0.62, 0.2] };
    // extra M4.2: tensado como un arquero de verdad: brazo del arco estirado a
    // la izquierda, arco algo inclinado, cuerda hasta la mandíbula (la mano
    // queda casi fuera de cuadro) y la flecha apuntando justo bajo la mira
    const full = BOW_FULL;
    let shot = 0;
    if (p.shotT >= 0) shot = Math.sin(Math.min(1, p.shotT / 0.35) * Math.PI);
    const P = v3(rest.p).lerp(v3(full.p), aim);
    P.y += shot * 0.02; P.z -= shot * 0.015;
    const f = v3(rest.f).lerp(v3(full.f), aim), u = v3(rest.u).lerp(v3(full.u), aim);
    f.y += shot * 0.05;
    const q = weaponQuat(f, u);
    // temblor del brazo al mantener la tensión al máximo
    if (draw >= 1) { const t = this._t; P.x += Math.sin(t * 17) * 0.0016; P.y += Math.sin(t * 23 + 1) * 0.0016; }
    this.sW.step(P, q, dt, 22);
    w.position.copy(this.sW.p); w.quaternion.copy(this.sW.q);
    const nockLocal = setBowDraw(w.userData.bowGroup, draw);
    bowDraw(w, draw);   // M5A: lleva la cuenta de la suelta; al soltar, la cuerda vibra (la mano va al reposo)
    // mano izquierda en la empuñadura
    this._gripTransform(w, GRIPS.bow.L, this._p2, this._tmpQ2);
    this.armL.solve(this._p2, this._tmpQ2);
    // mano derecha en la cuerda (si acaba de disparar, se abre hacia atrás)
    const nockW = nockLocal.clone().applyQuaternion(w.quaternion).add(w.position);
    const handP = nockW.clone();
    handP.addScaledVector(new THREE.Vector3(0.012, -0.02, 0.02).applyQuaternion(w.quaternion), 1);
    if (shot > 0) handP.add(new THREE.Vector3(0.05 * shot, 0.02 * shot, 0.07 * shot));
    const hq = handQuat(new THREE.Vector3(0, -1, 0).applyQuaternion(w.quaternion), new THREE.Vector3(0.45, -0.3, 1));
    let hqF = hq;
    if (this._use && !(draw > 0)) { // la mano de la cuerda suelta y hace la acción
      const T = { p: handP, q: hq }; this._useTarget(T);
      T.p.x = -T.p.x * 0.4 + 0.08 * this._use.k; handP.copy(T.p); hqF = T.q;
    }
    this.sR.step(handP, hqF, dt, 40);
    this.armR.grip = this._use && !(draw > 0) ? 'fist' : shot > 0.05 ? 'open' : 'string';
    this.armR.solve(this.sR.p, this.sR.q);
    // flecha encochada (si quedan y no acaba de salir)
    const has = p.arrows > 0 && !(p.shotT >= 0 && p.shotT < 0.3);
    this.arrow.visible = has;
    if (has) {
      this.arrow.position.copy(nockW);
      // apunta desde la cuerda hacia el reposo de la flecha junto al riser
      const rest2 = new THREE.Vector3(-0.012, 0.065, 0).applyQuaternion(w.quaternion).add(w.position);
      const dir = rest2.sub(nockW).normalize();
      this.arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    }
  }

  render(renderer) {
    this._ensureEnv(renderer);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}

function normA(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
