/* =============================================================
   Maze Runner — Agarre de armas y capa del tren superior (M5A, ADR-016)

   Cómo sujeta y lleva sus armas el personaje con esqueleto
   (src/actor3d.js). Los datos están en src/data/grips.js.

   1. Encaje (socket) desde la mano real. Con los huesos de la mano en
      reposo se miden tres ejes: muñeca → nudillos (a), meñique → índice
      (c) y la normal de la palma hacia el pulgar (n). El mango pasa por
      delante de la palma, cruzándola de c, y la hoja sale por el lado del
      pulgar, un poco inclinada hacia los dedos (tilt). El arma cuelga de
      ese encaje, así que la mano SIEMPRE está en la empuñadura: nada de
      armas flotantes ni giros globales por arma.
   2. Dedos cerrados alrededor del mango (curl), sobre la pose del clip.
   3. Capa del tren superior. La biblioteca de animaciones gratuita no tiene
      locomoción con armas, así que, después del mezclador, el brazo que
      empuña se lleva a la postura de su familia y estado (reposo, andar,
      correr, guardia, bloqueo, agotado) con IK de dos huesos, y la muñeca
      se orienta para que el arma apunte donde dice la postura. El balanceo
      sigue al pie contrario de verdad (no a un reloj), así acompaña a la
      marcha en cualquier clip y velocidad. Los cambios de postura se
      suavizan (sin saltos) y, durante un golpe, manda el clip de ataque.
   4. Mano secundaria: en armas de dos manos, la otra mano agarra el mango
      a la distancia configurada (IK), con la muñeca recta hacia el hombro.

   Coste: por personaje armado y fotograma, dos IK de dos huesos, unas
   decenas de cuaterniones y ninguna reserva de memoria (todo reutiliza
   objetos temporales). Nada de física.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { gripFor } from './data/grips.js';
import { strikeOf, strikePose, tipLength } from './strikes.js';

const V = () => new THREE.Vector3();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _g = V(), _h = V(), _t = V(), _u = V(), _w = V();
const _k1 = V(), _k2 = V(), _k3 = V(), _k4 = V(), _k5 = V(), _k6 = V(), _k7 = V();   // sólo para la IK
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

const wpos = (o, out) => out.setFromMatrixPosition(o.matrixWorld);

/* ---------------------------------------------------------------- mano */

/** Ejes de la mano en el espacio local de su hueso (medidos en reposo). */
export function handFrame(root, side) {
  const B = (n) => root.getObjectByName(n + '_' + side);
  const hand = B('hand');
  root.updateMatrixWorld(true);
  const inv = _m.copy(hand.matrixWorld).invert();
  const L = (n) => new THREE.Vector3().setFromMatrixPosition(B(n).matrixWorld).applyMatrix4(inv);
  const mid = L('middle_01'), idx = L('index_01'), pnk = L('pinky_01'), th = L('thumb_04_leaf');
  const a = mid.clone().normalize();
  const c = idx.clone().sub(pnk); c.addScaledVector(a, -c.dot(a)).normalize();
  const n = new THREE.Vector3().crossVectors(a, c);
  if (n.dot(th) < 0) n.negate();
  const across = (idx.dot(c) + pnk.dot(c)) / 2;   // centro del mango entre índice y meñique
  return { hand, a, c, n, knuckle: mid.length(), across };
}

/** Objeto colgado del hueso de la mano con el marco del arma (−Z hoja, −Y filo). */
export function buildSocket(frame, cfg) {
  const S = { tilt: 0, roll: 0, along: 0.08, palm: 0.027, ...cfg.socket };
  const { a, c, n } = frame;
  const o = new THREE.Object3D();
  o.name = 'grip_' + (cfg.id || '');
  const P = new THREE.Vector3().addScaledVector(a, S.along).addScaledVector(n, S.palm).addScaledVector(c, frame.across);
  let Zw, Yw;
  if (S.kind === 'bow') {
    // la flecha sale por encima del puño hacia los nudillos; las palas por c
    Zw = a.clone().negate();
    Yw = c.clone();
  } else if (S.kind === 'shield') {
    // el escudo se apoya en el antebrazo: su cara mira hacia el dorso de la mano
    // (M6A: antes miraba a la palma; la cara quedaba hacia el cuerpo)
    Zw = n.clone().negate();
    Yw = c.clone();
  } else {
    const Bd = c.clone().multiplyScalar(Math.cos(S.tilt)).addScaledVector(a, Math.sin(S.tilt)).normalize();
    const E = a.clone().addScaledVector(Bd, -a.dot(Bd)).normalize();      // el filo hacia los nudillos
    if (S.roll) E.applyAxisAngle(Bd, S.roll);
    Zw = Bd.negate(); Yw = E.negate();
  }
  Yw.addScaledVector(Zw, -Yw.dot(Zw)).normalize();
  const Xw = new THREE.Vector3().crossVectors(Yw, Zw);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xw, Yw, Zw));
  o.position.copy(P);
  o.userData.socket = { P, q: o.quaternion.clone() };
  frame.hand.add(o);
  return o;
}

/**
 * Ancla donde se lleva guardada un arma (vaina, espalda…): hija del hueso
 * `cfg.stow.bone`, con la posición y la dirección de los datos en el marco
 * del cuerpo (el de `root`). Se mide con el hueso EN REPOSO: la primera
 * llamada (al construir el personaje) guarda su giro respecto a `root`, así
 * que cambiar de hoja a mitad de partida no lo mide en plena animación.
 */
export function buildStow(root, cfg, prev = null) {
  const st = cfg.stow;
  if (!st) return null;
  const bone = root.getObjectByName(st.bone);
  if (!bone) return null;
  const cache = root.userData.stowRest || (root.userData.stowRest = {});
  let R = cache[st.bone];
  if (!R) {
    root.updateMatrixWorld(true);
    const rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const sc = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld);
    R = cache[st.bone] = { qInv: rq.multiply(bone.getWorldQuaternion(new THREE.Quaternion())).invert(), s: sc.x || 1 };
  }
  const o = prev || new THREE.Object3D();
  o.name = 'stow_' + (cfg.id || '');
  const dir = V().set(st.dir[0], st.dir[1], st.dir[2]).normalize();
  const up = st.up ? V().set(st.up[0], st.up[1], st.up[2]) : V().set(0, 0, -1);
  const Wq = weaponQuat(dir, up, new THREE.Quaternion());
  if (o.parent !== bone) bone.add(o);
  o.position.set(st.pos[0], st.pos[1], st.pos[2]).applyQuaternion(R.qInv).divideScalar(R.s);
  o.quaternion.copy(R.qInv).multiply(Wq);
  // M13: lo que va a la espalda sale hacia fuera cuando se lleva mochila (actor3d: stowFuera)
  o.userData.base = o.position.clone();
  o.userData.qBase = o.quaternion.clone();   // M14 §5: bajo un techo bajo, lo largo de la espalda se tumba (actor3d agacharseBajo)
  o.userData.elev = st.bone === 'spine_03' ? Math.asin(Math.max(-1, Math.min(1, dir.y))) : 0;
  o.userData.lado = Math.sign(dir.x) || 1;
  o.userData.eje = V().set(0, 0, 1).applyQuaternion(R.qInv).normalize();   // eje adelante-atrás del tronco, en el hueso
  o.userData.ejeL = V().set(1, 0, 0).applyQuaternion(R.qInv).normalize();  // y el de lado a lado
  o.userData.atras = st.bone === 'spine_03' ? V().set(0, 0, -1).applyQuaternion(R.qInv).divideScalar(R.s) : null;
  return o;
}

/** Encaje de la mano secundaria: el del arma con su propia inclinación (off.tilt). */
export function offSocketCfg(cfg) {
  return { ...cfg, socket: { ...cfg.socket, tilt: cfg.off?.tilt ?? 0 } };
}

/** Cambia el encaje de un hueco (al cambiar de hoja): mismo objeto, otra medida. */
export function updateSocket(o, frame, cfg) {
  const tmp = buildSocket(frame, cfg);
  frame.hand.remove(tmp);
  o.position.copy(tmp.position); o.quaternion.copy(tmp.quaternion);
  o.userData.socket = tmp.userData.socket;
  o.name = tmp.name;
  return o;
}

/** Huesos de los dedos con su eje de flexión (local de cada hueso, en reposo). */
export function fingerRig(root, side, frame) {
  const B = (n) => root.getObjectByName(n + '_' + side);
  root.updateMatrixWorld(true);
  const nW = frame.n.clone().transformDirection(frame.hand.matrixWorld);
  const rig = [];
  const add = (name, next, ang) => {
    const b = B(name), nb = B(next);
    if (!b || !nb) return;
    const dir = wpos(nb, V()).sub(wpos(b, V())).normalize();
    const axW = new THREE.Vector3().crossVectors(dir, nW).normalize();
    b.getWorldQuaternion(_q).invert();
    const ax = axW.applyQuaternion(_q).normalize();
    rig.push({ b, ax, ang, rest: b.quaternion.clone() });
  };
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const k = f === 'pinky' ? 1.08 : f === 'ring' ? 1.04 : 1;
    add(f + '_01', f + '_02', 0.95 * k); add(f + '_02', f + '_03', 1.3 * k); add(f + '_03', f + '_04_leaf', 0.8 * k);
  }
  add('thumb_01', 'thumb_02', 0.3); add('thumb_02', 'thumb_03', 0.55); add('thumb_03', 'thumb_04_leaf', 0.45);
  return rig;
}

/** Cierra los dedos (k = 0 deja el clip, 1 = puño de agarre). */
export function curlFingers(rig, curl, k) {
  if (!rig || k <= 0.001) return;
  for (const f of rig) {
    _q.setFromAxisAngle(f.ax, f.ang * curl);
    _q2.copy(f.rest).multiply(_q);
    f.b.quaternion.slerp(_q2, k);
  }
}

/* ---------------------------------------------------------------- IK */

function rotWorld(bone, qWorld) {
  bone.parent.getWorldQuaternion(_qp);
  _q3.copy(_qp).invert();
  bone.quaternion.premultiply(_qp).premultiply(qWorld).premultiply(_q3);
  bone.updateMatrixWorld(true);
}

/** IK de dos huesos: la muñeca (c) a T con el codo hacia `pole` (mundo). */
export function twoBoneIK(a, b, c, T, pole, k) {
  if (k <= 0.001) return;
  const A = wpos(a, _k1), Bp = wpos(b, _k2), C = wpos(c, _k3);
  const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(C);
  const dv = _k4.subVectors(T, A);
  const dist = Math.min(l1 + l2 - 0.002, Math.max(0.05, dv.length()));
  dv.normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pl = _k5.copy(pole).addScaledVector(dv, -pole.dot(dv));
  if (pl.lengthSq() < 1e-8) pl.set(0, -1, 0); pl.normalize();
  const Ed = pl.multiplyScalar(h).addScaledVector(dv, x).add(A);
  _q.setFromUnitVectors(Bp.sub(A).normalize(), _k6.subVectors(Ed, A).normalize());
  if (k < 1) _q.slerp(_q2.identity(), 1 - k);
  rotWorld(a, _q);
  const B2 = wpos(b, _k2), C2 = wpos(c, _k3);
  const Wd = _k7.copy(dv).multiplyScalar(dist).add(A);
  _q.setFromUnitVectors(C2.sub(B2).normalize(), Wd.sub(B2).normalize());
  if (k < 1) _q.slerp(_q2.identity(), 1 - k);
  rotWorld(b, _q);
}

/** Pone el hueso con orientación de mundo `qWorld` (mezcla k). */
function setBoneWorldQuat(bone, qWorld, k) {
  bone.parent.getWorldQuaternion(_qp);
  _q.copy(_qp).invert().multiply(qWorld);
  bone.quaternion.slerp(_q, k);
  bone.updateMatrixWorld(true);
}

/**
 * Lleva el encaje `socket` (colgado de la mano de `arm`) al punto `G` con la
 * orientación de arma `Wq` (mundo): calcula dónde tiene que quedar la
 * muñeca, mueve el brazo con IK y gira la mano.
 */
const _handQ = new THREE.Quaternion(), _sq = new THREE.Quaternion();
export function placeGrip(arm, socket, G, Wq, pole, k) {
  if (k <= 0.001) return;
  const s = socket.userData.socket;
  _sq.copy(s.q).invert();
  _handQ.copy(Wq).multiply(_sq);                              // mano = arma · encaje⁻¹
  const wrist = _h.copy(s.P).applyQuaternion(_handQ).negate().add(G);
  const [up, low, hand] = arm.bones;
  twoBoneIK(up, low, hand, wrist, pole, k);
  setBoneWorldQuat(hand, _handQ, k);
}

/**
 * Lomo (+Y del arma) que deja la muñeca lo más recta posible con la hoja
 * hacia `dir`: entre todos los giros alrededor de la hoja, el que alinea el
 * eje muñeca → nudillos con el antebrazo que saldrá de la IK. Dos pasadas,
 * porque la muñeca se mueve un poco al girar el arma. Sin tocar huesos.
 */
const _n1 = V(), _n2 = V(), _n3 = V(), _n4 = V(), _n5 = V(), _n6 = V(), _nq = new THREE.Quaternion(), _nq2 = new THREE.Quaternion();
function naturalUp(arm, socket, G, dir, pole, guess, out) {
  const s = socket.userData.socket, fr = arm.frame;
  if (!fr) return out.copy(guess || UP);
  const [up, low, hand] = arm.bones;
  const A = wpos(up, _n1), l1 = A.distanceTo(wpos(low, _n2)), l2 = _n2.distanceTo(wpos(hand, _n3));
  _nq2.copy(s.q).invert();
  const aW = _n4.copy(fr.a).applyQuaternion(_nq2);           // nudillos, en ejes del arma
  const ax = aW.x, ay = aW.y, r = Math.hypot(ax, ay);
  if (r < 1e-4) return out.copy(guess || UP);
  if (guess) out.copy(guess); else out.copy(UP);
  for (let it = 0; it < 2; it++) {
    weaponQuat(dir, out, _nq);
    _nq.multiply(_nq2);                                         // mano
    const wrist = _n2.copy(s.P).applyQuaternion(_nq).negate().add(G);
    // codo que dará la IK (misma cuenta que twoBoneIK)
    const dv = _n3.subVectors(wrist, A);
    const dist = Math.min(l1 + l2 - 0.002, Math.max(0.05, dv.length()));
    dv.normalize();
    const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const pl = _n5.copy(pole).addScaledVector(dv, -pole.dot(dv));
    if (pl.lengthSq() < 1e-8) pl.set(0, -1, 0);
    pl.normalize().multiplyScalar(h).addScaledVector(dv, x).add(A);   // codo
    const F = _n3.copy(dv).multiplyScalar(dist).add(A).sub(pl).normalize();   // antebrazo
    // F sin la componente de la hoja: hacia ahí tienen que mirar los nudillos
    const Z = _n5.copy(dir).negate().normalize();
    const u = F.addScaledVector(Z, -F.dot(Z));
    if (u.lengthSq() < 1e-6) break;
    u.normalize();
    const v = _n1.crossVectors(Z, u);
    out.copy(u).multiplyScalar(ay / r).addScaledVector(v, ax / r);
    A.copy(wpos(up, _n1));
  }
  return out;
}

/** Orientación de arma con la hoja hacia `dir` y su lomo (+Y) hacia `up`. */
function weaponQuat(dir, up, out) {
  const Z = _t.copy(dir).negate().normalize();
  const Y = _u.copy(up).addScaledVector(Z, -up.dot(Z));
  if (Y.lengthSq() < 1e-6) Y.copy(UP).addScaledVector(Z, -Z.y);
  Y.normalize();
  const X = _w.crossVectors(Y, Z);
  return out.setFromRotationMatrix(_m2.makeBasis(X, Y, Z));
}

/* ---------------------------------------------------------------- capa */

const STATES = ['idle', 'walk', 'run', 'ready', 'block', 'tired'];

/** Pesos de cada postura según lo que hace el jugador (suman 1). */
function stateWeights(p, v, out) {
  for (const s of STATES) out[s] = 0;
  if (p.blocking) { out.block = 1; return out; }
  if (p.stance || p.aiming) {
    // en guardia: andando se relaja un poco la punta, pero sigue arriba
    out.ready = 1; return out;
  }
  if ((p.tired || p.exhausted) && v < 4) { out.tired = 1; return out; }
  const run = Math.min(1, Math.max(0, (v - 3.2) / 2.2));
  const walk = Math.min(1, Math.max(0, v / 1.0));
  out.idle = 1 - walk;
  out.walk = walk * (1 - run);
  out.run = walk * run;
  return out;
}

/** Estado por personaje (reutilizado; sin reservas por fotograma). */
function gripState(u, key = 'grip') {
  return u[key] || (u[key] = {
    w: 0, at: V(), dir: V().set(0, -0.7, 0.7), up: V(), hasUp: 0, pole: V().set(-0.6, -0.4, -0.7),
    sw: 0, init: false, weights: {}, id: null, equip: 1,
  });
}

const _bodyQ = new THREE.Quaternion();
const _tgt = { at: V(), dir: V(), up: V(), pole: V() };
const _sp = { at: [0, 0, 0], dir: [0, 0, 0], pole: [0, 0, 0] };

/**
 * Capa del tren superior para el arma `id` que empuña el personaje `u`.
 * k: peso global de la capa (0..1: lo reduce un golpe, una esquiva…).
 * Devuelve el estado (para la herramienta de calibración).
 */
export function applyGripLayer(g, u, p, id, slot, v, dt, k, stKey = 'grip') {
  const cfg = gripFor(id);
  const arm = cfg.hand === 'l' ? u.armL : u.armR;
  const socket = u.sockets?.[slot];
  const S = gripState(u, stKey);   // M6A: el escudo lleva su propio estado (otra mano)
  if (!socket) return S;
  const W = stateWeights(p, v, S.weights);
  // postura objetivo: mezcla de las de cada estado
  _tgt.at.set(0, 0, 0); _tgt.dir.set(0, 0, 0); _tgt.up.set(0, 0, 0); _tgt.pole.set(0, 0, 0);
  let swing = 0, lift = 0, upW = 0;
  for (const s of STATES) {
    const w = W[s]; if (!w) continue;
    const P = cfg.poses[s];
    _tgt.at.x += P.at[0] * w; _tgt.at.y += P.at[1] * w; _tgt.at.z += P.at[2] * w;
    _tgt.dir.x += P.dir[0] * w; _tgt.dir.y += P.dir[1] * w; _tgt.dir.z += P.dir[2] * w;
    _tgt.pole.x += P.pole[0] * w; _tgt.pole.y += P.pole[1] * w; _tgt.pole.z += P.pole[2] * w;
    if (P.up) { _tgt.up.x += P.up[0] * w; _tgt.up.y += P.up[1] * w; _tgt.up.z += P.up[2] * w; upW += w; }
    swing += (P.swing || 0) * w; lift += (P.lift || 0) * w;
  }
  // golpe con postura propia de la familia (lanza: estocada y barrido): de la
  // guardia a la carga (wind), al golpe (act) y de vuelta a la guardia (rec)
  // M7A: el golpe sigue su arco (src/strikes.js), el mismo que usa el impacto
  // (src/combat.js): de la guardia a la carga, el corte y la vuelta
  const mv = !!(u.aph && !u.aph.pose && slot !== 'shield' && cfg.socket?.kind !== 'bow' && cfg.socket?.kind !== 'shield');
  if (mv) {
    const SK = strikeOf(cfg, u.aph.anim);
    strikePose(SK, u.aph.ph, u.aph.u, cfg.poses.ready, _sp, u.aph.low || 0);
    _tgt.at.set(_sp.at[0], _sp.at[1], _sp.at[2]); _tgt.dir.set(_sp.dir[0], _sp.dir[1], _sp.dir[2]); _tgt.pole.set(_sp.pole[0], _sp.pole[1], _sp.pole[2]);
    upW = 0;
  }
  // el peso del arma: más caída y menos balanceo
  const heavy = cfg.weight || 0;
  swing *= 1 - 0.45 * heavy;
  // al cambiar de arma: se saca de donde se lleva guardada (desenvainar)
  if (S.init && S.id !== id && cfg.draw) { S.equip = 0; }
  // M7B: sin postura de desenvainar (arco, escudo…) no hay transición: antes,
  // pasar de un arma que se desenvaina a una que no en el mismo instante rompía el cuadro
  if (S.equip < 1 && !cfg.draw) S.equip = 1;
  if (S.equip < 1) {
    S.equip = Math.min(1, S.equip + dt * 2.8);
    const e = 1 - (1 - S.equip) * (1 - S.equip), D = cfg.draw;
    _tgt.at.set(D.at[0] + (_tgt.at.x - D.at[0]) * e, D.at[1] + (_tgt.at.y - D.at[1]) * e, D.at[2] + (_tgt.at.z - D.at[2]) * e);
    _tgt.dir.set(D.dir[0] + (_tgt.dir.x - D.dir[0]) * e, D.dir[1] + (_tgt.dir.y - D.dir[1]) * e, D.dir[2] + (_tgt.dir.z - D.dir[2]) * e);
  }
  // suavizado (transiciones sin saltos); la primera vez se coloca de golpe
  const fresh = !S.init;
  const r = fresh || mv ? 1 : Math.min(1, dt * 9);
  S.at.lerp(_tgt.at, r); S.dir.lerp(_tgt.dir, r); S.pole.lerp(_tgt.pole, r);
  S.up.lerp(_tgt.up, r); S.hasUp += (upW - S.hasUp) * r;
  S.init = true; S.id = id;
  S.w += ((k > 0 ? k : 0) - S.w) * (fresh ? 1 : Math.min(1, dt * 10));
  if (S.w <= 0.002) return S;

  // marco del cuerpo: el del personaje (giro y ladeo), sin el tronco
  u.root.getWorldQuaternion(_bodyQ);
  // balanceo: el brazo va con la pierna contraria (se mide el pie de verdad)
  const side = cfg.hand === 'l' ? 1 : -1;
  const fk = cfg.hand === 'l' ? 'footR' : 'footL';
  const foot = S[fk] || (S[fk] = u.root.getObjectByName(cfg.hand === 'l' ? 'foot_r' : 'foot_l'));   // se busca una vez
  const pel = u.bones.pelvis;
  let stride = 0;
  if (foot && pel) {
    wpos(foot, _a).sub(wpos(pel, _b));
    _a.applyQuaternion(_q.copy(_bodyQ).invert());
    stride = Math.max(-1, Math.min(1, _a.z / 0.32));
  }
  S.sw += (stride - S.sw) * Math.min(1, dt * 14);
  void side;
  // a dos manos: si el clip deja atrás el hombro de la mano de apoyo, el
  // tronco se abre lo justo para que las dos manos lleguen al mango
  if (cfg.off) abreTronco(u, cfg, S, mv, dt);
  // punto de agarre en mundo
  const sh = wpos(arm.bones[0], _c);
  const at = _d.copy(S.at);
  at.z += swing * S.sw;
  at.y += lift * (1 - Math.abs(S.sw)) - 0.03 * heavy;
  const G = at.applyQuaternion(_bodyQ).add(sh);
  // orientación del arma (la punta sigue un poco al balanceo)
  const dir = _e.copy(S.dir);
  dir.z += 0.25 * swing * S.sw; dir.normalize().applyQuaternion(_bodyQ);
  const pole = _g.copy(S.pole).normalize().applyQuaternion(_bodyQ);
  if (mv) apartaDelCuerpo(u, cfg, id, slot, G, dir, S.w);
  // giro del arma alrededor de la hoja: el que deja la muñeca más recta
  // (natural); una postura puede fijar el lomo (up) cuando hace falta
  const upv = _f;
  const hasUp = S.hasUp > 0.05;
  if (hasUp) upv.copy(S.up).normalize().applyQuaternion(_bodyQ);
  if (S.hasUp < 0.95) {
    const nat = naturalUp(arm, socket, G, dir, pole, hasUp ? upv : null, _n6);
    if (hasUp) upv.lerp(nat, 1 - S.hasUp).normalize(); else upv.copy(nat);
  }
  const Wq = weaponQuat(dir, upv, S.wq || (S.wq = new THREE.Quaternion()));
  (S.G || (S.G = V())).copy(G);
  placeGrip(arm, socket, G, Wq, pole, S.w);
  return S;
}

/* Alcance de la mano de apoyo: con el arma en la mano principal, el mango pasa
   por P(t) = hombro principal + at + dir·t. Girando el tronco sólo cambia el
   vector entre hombros, así que se busca el giro más pequeño con el que algún
   punto útil del mango queda al alcance del otro brazo. El impacto no depende
   de esto: usa el hombro fijo de src/strikes.js. */
const OFF_MIN = 0.14, GIRO_MAX = 1.05, _o1 = V(), _o2 = V(), _o3 = V(), _oq = new THREE.Quaternion();
/* El arma no entra en el cuerpo al golpear: si su línea (regatón → punta) pasa
   por dentro del tronco o de un muslo, el agarre se aparta lo que falta. */
const _p1 = V(), _p2 = V(), _p3 = V(), _p4 = V(), _p5 = V(), _p6 = V();
const CUERPO = [['pelvis', 'spine_03', 0.16], ['spine_03', 'neck_01', 0.15], ['thigh_r', 'calf_r', 0.085], ['thigh_l', 'calf_l', 0.085]];
/** Largo real del modelo por delante (punta) y por detrás (cola) de la mano, medido una vez por arma. */
function largoReal(u, cfg, id, slot) {
  const M = u.largos ||= {}; if (M[id]) return M[id];
  const arma = u.weapons?.[slot], enc = u.sockets?.[slot];
  const r = { punta: tipLength(cfg), cola: Math.max(0.1, (cfg.len || 0.6) - tipLength(cfg)) };
  if (!arma || arma.parent !== enc) return r;
  enc.updateWorldMatrix(true, true); const inv = _m2.copy(enc.matrixWorld).invert(), caja = new THREE.Box3(), una = new THREE.Box3(), m = new THREE.Matrix4();
  arma.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); caja.union(una.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); });
  if (caja.isEmpty()) return r;
  r.cola = Math.max(r.cola, Math.min(1.2, caja.max.z)); r.punta = Math.max(0.1, Math.min(2.4, -caja.min.z));
  return (M[id] = r);
}
function apartaDelCuerpo(u, cfg, id, slot, G, dir, k) {
  const C = u.cuerpoSeg ||= CUERPO.map(([a, b, r]) => [u.root.getObjectByName(a), u.root.getObjectByName(b), r]).filter((c) => c[0] && c[1]);
  const { punta, cola } = largoReal(u, cfg, id, slot), grueso = cfg.weight >= 0.8 ? 0.075 : cfg.weight >= 0.5 ? 0.055 : 0.03;
  const arm = cfg.hand === 'l' ? u.armL : u.armR, sh = wpos(arm.bones[0], _p6), alcance = largoBrazo(arm) + 0.04;
  for (let it = 0; it < 4; it++) for (const [a, b, r] of C) {
    const A = wpos(a, _p1), E = wpos(b, _p2).sub(A), P = _p3.copy(G).addScaledVector(dir, -cola), L = punta + cola;
    // puntos más cercanos entre los dos segmentos
    const w = _p4.subVectors(P, A), ee = E.dot(E), de = dir.dot(E), dw = dir.dot(w), ew = E.dot(w), den = ee - de * de;
    let s = den > 1e-5 ? Math.max(0, Math.min(L, (de * ew - ee * dw) / den)) : 0;
    const t = Math.max(0, Math.min(1, (ew + s * de) / ee));
    s = Math.max(0, Math.min(L, t * de - dw));
    const d = _p5.copy(P).addScaledVector(dir, s).sub(A).addScaledVector(E, -t), dist = d.length(), falta = r + grueso - dist;
    if (falta <= 0) continue;
    // hacia fuera, y siempre por delante del cuerpo
    d.multiplyScalar(1 / (dist || 1)); _p4.set(0, 0, 1).applyQuaternion(_bodyQ); const f = d.dot(_p4); if (f < 0.25) d.addScaledVector(_p4, 0.4 - f).normalize();
    // con el brazo ya estirado, lo que toca es el pomo: se aparta inclinando el arma
    const lejos = _p4.copy(G).addScaledVector(d, falta).distanceTo(sh) > alcance, palanca = cola - s;
    if (lejos && palanca > 0.08) dir.addScaledVector(d, -Math.min(0.35, falta / palanca) * k).normalize();
    else G.addScaledVector(d, Math.min(0.28, falta) * k);
  }
}

const largoBrazo = (arm) => arm.largo || (arm.largo = wpos(arm.bones[0], _o1).distanceTo(wpos(arm.bones[1], _o2)) + _o2.distanceTo(wpos(arm.bones[2], _o3)));
function abreTronco(u, cfg, S, golpe, dt) {
  const main = cfg.hand === 'l' ? u.armL : u.armR, otro = cfg.hand === 'l' ? u.armR : u.armL, B = u.bones;
  if (!main || !otro || !B?.sp3) return;
  let quiere = 0;
  if (golpe) {
    const L = largoBrazo(otro) + 0.03, inv = _oq.copy(_bodyQ).invert();
    const e = wpos(main.bones[0], _o1).sub(wpos(otro.bones[0], _o2)).applyQuaternion(inv);
    const D = _o3.copy(S.dir).normalize(), t0 = Math.min(OFF_MIN + 0.04, cfg.off.at);
    let mejor = Infinity;
    for (let i = 0; i <= 21; i++) for (const s of i ? [1, -1] : [1]) {
      const a = s * i * 0.05, c = Math.cos(a), n = Math.sin(a);
      const x = e.x * c + e.z * n + S.at.x + D.x * t0, y = e.y + S.at.y + D.y * t0, z = -e.x * n + e.z * c + S.at.z + D.z * t0;
      const falta = Math.max(0, Math.hypot(x, y, z) - L) + i * 1e-4;
      if (falta < mejor - 1e-6) { mejor = falta; quiere = a; }
    }
  }
  S.giro = (S.giro || 0) + (Math.max(-GIRO_MAX, Math.min(GIRO_MAX, quiere)) - (S.giro || 0)) * Math.min(1, dt * (golpe ? 34 : 9));
  const k = S.giro * S.w;
  if (Math.abs(k) < 0.004) return;
  _o1.set(0, 1, 0).applyQuaternion(_bodyQ);
  rotWorld(B.sp2 || B.sp3, _oq.setFromAxisAngle(_o1, B.sp2 ? k * 0.5 : k));
  if (B.sp2) rotWorld(B.sp3, _oq.setFromAxisAngle(_o1, k * 0.5));
  if (B.neck) rotWorld(B.neck, _oq.setFromAxisAngle(_o1, -0.8 * k));   // la mirada sigue en el blanco
}

/** Mano secundaria en el mango (armas de dos manos). */
const _offWq = new THREE.Quaternion(), _offQ = new THREE.Quaternion();
export function applyOffHand(g, u, id, slot, k) {
  const cfg = gripFor(id);
  if (!cfg.off || k <= 0.001) return;
  const main = u.sockets?.[slot];
  const offArm = cfg.hand === 'l' ? u.armR : u.armL;
  const offSock = u.offSockets?.[slot];
  if (!main || !offSock) return;
  main.updateMatrixWorld(true);
  // el mango: −Z del encaje principal
  main.getWorldQuaternion(_offWq);
  const T = _a.set(0, 0, -1).applyQuaternion(_offWq);           // hacia la punta
  // la mano desliza por el mango hasta donde llega el brazo (nunca se queda en el aire)
  const M = wpos(main, _b), H = wpos(offArm.bones[0], _o1).sub(M), L = largoBrazo(offArm) + 0.03, m = H.dot(T);
  const libre = L * L - (H.lengthSq() - m * m), tope = libre > 0 ? m + Math.sqrt(libre) : m;
  const at = Math.max(Math.min(OFF_MIN, cfg.off.at), Math.min(cfg.off.at, tope));
  const G = M.addScaledVector(T, at);
  const pole = _f.set(cfg.hand === 'l' ? -0.7 : 0.7, -0.6, -0.3);
  u.root.getWorldQuaternion(_q3); pole.applyQuaternion(_q3);
  // el pulgar hacia la punta, como la mano principal, y el giro alrededor del
  // mango que deja la muñeca más recta (el mismo cálculo que la principal)
  const up = naturalUp(offArm, offSock, G, T, pole, null, _e);
  const Wq = weaponQuat(T, up, _offQ);
  placeGrip(offArm, offSock, G, Wq, pole, k);
}

/** Medidas para la calibración: flexión de la muñeca (grados) de cada brazo. */
export function wristBend(arm) {
  const [, low, hand] = arm.bones;
  const f = wpos(hand, _a).sub(wpos(low, _b)).normalize();
  const fr = arm.frame;
  if (!fr) return 0;
  const aW = _c.copy(fr.a).transformDirection(hand.matrixWorld);
  return Math.round(Math.acos(Math.max(-1, Math.min(1, f.dot(aW)))) * 180 / Math.PI);
}
