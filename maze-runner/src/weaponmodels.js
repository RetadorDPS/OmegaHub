import { kit07 } from './designs/buril07.js';
import { stamp07 } from './designs/troquel07.js';
import { bend07 } from './designs/flex07.js';
/* =============================================================
   Maze Runner — Modelos de armas compartidos (machete, lanza, arcos,
   flechas, escudos y hojas del diseñador)

   M6A (complemento): la vista en primera persona («viewmodel», brazos con
   cinemática inversa) se retiró por decisión del propietario. Este módulo
   conserva solo lo que usa la tercera persona, las vitrinas y el banco de
   agarres: las fábricas de armas, la tensión del arco y el desgaste visible.
   Convención: arma apuntando hacia −Z, con el agarre principal en el origen.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { metalEnv } from './matlib.js';
import { BOWS, ARROWS, SWORD_MODELS, buildDesign } from './designs.js';
import { buildShield, SPEAR_LOOKS, spearMetal } from './designs/arsenal.js';
import { WEAPON_DEFS } from './data/items.js';
import { EXTERNOS } from './externos.js';


/* M6A: desgaste visible y ligero. Material oscurecido y mate por tramos
   (gastada / rota), compartido: ninguna textura por ejemplar. */
const WORN = new Map();
function finishClone(m) {
  const copy=m.clone();
  if (m.userData.buril07) {
    copy.onBeforeCompile=m.onBeforeCompile;
    copy.customProgramCacheKey=m.customProgramCacheKey;
  }
  return copy;
}
export const wearBucket = (inst) => (!inst || !(inst.durMax > 0) ? 0 : inst.dur <= 0 ? 2 : inst.dur / inst.durMax < 0.35 ? 1 : 0);
export function applyWear(obj, bucket) {
  if (!bucket || !obj) return obj;
  obj.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.color) return;
    const k = o.material.uuid + '|' + bucket;
    let m = WORN.get(k);
    if (!m) {
      m = finishClone(o.material);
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
    if (!m) { m = finishClone(o.material); m.color.lerp(new THREE.Color(hex), 0.55); TINTS.set(k, m); }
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
  for (const m of Object.values(MATS)) if (m.metalness >= 0.4) metalEnv(m);   // M7C (§18)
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
  const iron = metalEnv(new THREE.MeshStandardMaterial({ color: 0x5d5a55, metalness: 0.7, roughness: 0.45 }));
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
  stamp07(THREE,g);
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
  const model = buildDesign(THREE, BOWS[id],kit07);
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
  g.userData.bow.flex = bend07(model, id, top, bot);
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  setDesignBowDraw(g, 0);
  return g;
}
function setDesignBowDraw(g, draw, nockAt = null) {
  g.userData.bow.flex?.(draw);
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
/* M13-B.2: arco con modelo GLB (Tripo 02, EXTERNOS.bow). El modelo ya viene en el marco del juego (palas en Y,
   cuerda en +Z, puño en el origen) con las puntas de la cuerda medidas. Al tensar, las palas se doblan hacia la
   cuerda con un morph (como bend07) calculado una vez por geometría: el GLB va cuantizado, así que el
   desplazamiento se calcula en el espacio del arco y se pasa al de cada malla. */
const _m4 = new THREE.Matrix4(), _m3 = new THREE.Matrix3(), _pv = new THREE.Vector3(), _dv = new THREE.Vector3();
function flexGLB(model, top, bot) {
  const H = Math.min(top.y, -bot.y), start = 0.16 * H / 0.7, reach = 0.075 * H / 0.7, rise = 0.032 * H / 0.7;
  const delta = (y, out) => {
    const u = Math.min(1, Math.max(0, (Math.abs(y) - start) / ((y > 0 ? top.y : -bot.y) - start)));
    const q = u * u * (1.55 - 0.55 * u);
    return out.set(0, -Math.sign(y) * rise * q, reach * q);
  };
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const parts = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    if (!geo.userData.flexGLB) {
      const p = geo.attributes.position, off = new Float32Array(p.count * 3);
      _m4.multiplyMatrices(inv, mesh.matrixWorld);                  // malla → arco
      _m3.setFromMatrix4(new THREE.Matrix4().copy(_m4).invert());   // desplazamientos arco → malla
      for (let j = 0; j < p.count; j++) {
        _pv.fromBufferAttribute(p, j).applyMatrix4(_m4);
        delta(_pv.y, _dv);
        if (!_dv.z) continue;
        _dv.applyMatrix3(_m3);
        off[3 * j] = _dv.x; off[3 * j + 1] = _dv.y; off[3 * j + 2] = _dv.z;
      }
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = [new THREE.Float32BufferAttribute(off, 3)];
      geo.userData.flexGLB = true;
    }
    mesh.updateMorphTargets();
    parts.push(mesh.morphTargetInfluences);
  });
  const a = top.clone(), b = bot.clone(), da = delta(a.y, new THREE.Vector3()), db = delta(b.y, new THREE.Vector3());
  let prev = -1;
  return (draw) => {
    const f = Math.max(0, Math.min(1, draw));
    if (prev === f) return;
    prev = f;
    top.copy(a).addScaledVector(da, f);
    bot.copy(b).addScaledVector(db, f);
    for (const part of parts) if (part) part[0] = f;
  };
}
function buildGLBBow(spec) {
  const M = mats();
  const g = new THREE.Group();
  g.add(spec.model);
  const strGeo = new THREE.CylinderGeometry(1, 1, 1, 4, 1);
  const strings = [new THREE.Mesh(strGeo, M.string), new THREE.Mesh(strGeo, M.string)];
  g.add(...strings);
  const top = spec.top.clone(), bot = spec.bot.clone();
  g.userData.bow = { design: true, glb: true, top, bot, strings };
  g.userData.bow.flex = flexGLB(spec.model, top, bot);
  spec.model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  setDesignBowDraw(g, 0);
  return g;
}

export function makeWeapon(kind, opts = {}) {
  const M = mats();
  const g = new THREE.Group();
  if (kind === 'bow' && opts.bowId && EXTERNOS.bow[opts.bowId]) {
    const spec = EXTERNOS.bow[opts.bowId]();
    if (spec) {
      const b = buildGLBBow(spec);
      applyWear(b, opts.wear);
      g.add(b); g.userData.bowGroup = b; g.userData.bowId = opts.bowId; return g;
    }
  }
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
    const sh = EXTERNOS.shield[opts.shieldId]?.() || buildShield(THREE, opts.shieldId);   // M11: escudos GLB (src/externos.js)
    if (sh) { applyWear(sh, opts.wear); g.add(sh); g.userData.shieldId = opts.shieldId; }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  if (kind === 'machete' && opts.bladeId) {
    // hojas del diseñador: hoja +Y y filo +Z → hoja −Z y filo −Y (como el machete de serie)
    const b = buildDesign(THREE, SWORD_MODELS[opts.bladeId], kit07);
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
    // M13-B.2: lanzas GLB (Tripo 02) por EXTERNOS.spear; mientras cargan, la de siempre
    const ext = EXTERNOS.spear[opts.spearId]?.();
    g.add(applyWear(ext || buildSpear(M, SPEAR_LOOKS[opts.spearId] || null), opts.wear));
    if (ext) g.userData.spearId = opts.spearId;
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
