/* =============================================================
   Maze Runner — Brazos reales en primera persona (extra M4.2)

   Antes los brazos de la vista en 1ª persona eran piezas sueltas
   (cilindros, esferas y un puño de cápsulas) y se veían muy por detrás
   del personaje en 3ª persona. Ahora son LOS MISMOS brazos del corredor
   en 3ª persona: el modelo con esqueleto de Quaternius (CC0) con su
   manga de explorador, el brazalete de cuero y manos con cinco dedos
   articulados. Del cuerpo sólo se dibujan los brazos.

   El viewmodel sigue decidiendo DÓNDE va cada mano (agarres del arma,
   golpes por fotogramas clave, muelles, arco…) y resuelve hombro-codo-
   muñeca; aquí esas posiciones se pasan a los huesos:
   · brazo y antebrazo apuntan al codo y a la muñeca, con el pliegue del
     codo en el plano que da la IK (sin giros raros);
   · el antebrazo acompaña parte de la rotación de la mano (pronación),
     así la muñeca no se retuerce como un caramelo;
   · la mano copia la orientación del agarre (pulgar, dorso, dedos);
   · los dedos se cierran según el agarre: puño (puños, machete, lanza,
     empuñadura del arco), cuerda (tres dedos en gancho) o mano abierta.
   Si los modelos no cargan, el viewmodel usa los brazos de siempre.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { buildActor, onActorsLoaded } from './actor3d.js';
import { syncArmor } from './gear3d.js';

const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qg = new THREE.Quaternion();

/** Cuaternión de la base (x = `xv`, y = `yv` ortogonalizado, z = x × y). */
function basis(xv, yv, out = new THREE.Quaternion()) {
  _x.copy(xv).normalize();
  _y.copy(yv).addScaledVector(_x, -yv.dot(_x)).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

const FINGERS = ['index', 'middle', 'ring', 'pinky'];

/** Ángulos de cierre (grados) por falange [01, 02, 03] según el agarre. */
const GRIP_CURL = {
  // puño alrededor de un mango (también el puño desnudo)
  fist: { index: [62, 88, 50], middle: [70, 92, 52], ring: [74, 94, 52], pinky: [78, 92, 50], thumb: [34, 42, 34], thumbIn: 0 },
  // cuerda del arco: índice, corazón y anular en gancho; meñique recogido
  string: { index: [12, 78, 46], middle: [10, 82, 48], ring: [16, 84, 46], pinky: [58, 92, 50], thumb: [30, 26, 16], thumbIn: 0 },
  // mano relajada (tras soltar la cuerda)
  open: { index: [8, 16, 10], middle: [10, 18, 10], ring: [12, 20, 12], pinky: [14, 22, 14], thumb: [8, 10, 6], thumbIn: 0 },
};

/** Escala del modelo en la vista de brazos (perspectiva cercana: brazos
    algo mayores que el cuerpo real, como en cualquier juego en 1ª persona). */
const SCALE = 1.22;

export class FPArms {
  /** `parent`: el grupo raíz del viewmodel (espacio de cámara). */
  constructor(parent) {
    this.parent = parent;
    this.ready = false;
    this.failed = false;
    onActorsLoaded(() => { try { this._build(); } catch (e) { this.failed = true; console.warn('brazos con esqueleto no disponibles:', e?.message || e); } });
  }

  _build() {
    const g = buildActor('player', {});
    if (!g) { this.failed = true; return; }
    const u = g.userData;
    const root = u.root;
    root.updateMatrixWorld(true);
    // sólo los brazos (manga, manos y brazalete); el resto del cuerpo no se dibuja
    root.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.parent && o.parent !== root && o.parent.type === 'Group' ? o.parent.name : o.name;
      const arms = /Ranger_Arms/.test(name);
      o.visible = arms;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
    });
    for (const k of ['bag', 'quiver']) if (u[k]) u[k].visible = false;
    for (const k of ['spine', 'hips', 'head']) if (u[k]) for (const ch of u[k].children) ch.visible = false;
    const B = (n) => root.getObjectByName(n);
    const P = (n) => B(n).getWorldPosition(new THREE.Vector3());
    const Q = (n) => B(n).getWorldQuaternion(new THREE.Quaternion());
    // datos de reposo (espacio del actor, sin escala) por brazo
    this.side = {};
    for (const [s, sign] of [['r', 1], ['l', -1]]) {
      const U0 = P('upperarm_' + s), E0 = P('lowerarm_' + s), W0 = P('hand_' + s);
      const M0 = P('middle_01_' + s), I0 = P('index_01_' + s), K0 = P('pinky_01_' + s);
      const fwd = new THREE.Vector3(0, 0, 1);              // el actor mira a +Z
      const armDir0 = E0.clone().sub(U0).normalize(), foreDir0 = W0.clone().sub(E0).normalize();
      const hinge0 = new THREE.Vector3().crossVectors(armDir0, fwd).normalize();
      const finger0 = M0.clone().sub(W0).normalize();
      const thumb0 = I0.clone().sub(K0); thumb0.addScaledVector(finger0, -thumb0.dot(finger0)).normalize();
      const back0 = new THREE.Vector3().crossVectors(finger0, thumb0).multiplyScalar(sign).normalize();
      const up = B('upperarm_' + s), lo = B('lowerarm_' + s), hd = B('hand_' + s);
      const d = {
        sign, up, lo, hd, cla: B('clavicle_' + s),
        Qu0: Q('upperarm_' + s), Ql0: Q('lowerarm_' + s), Qh0: Q('hand_' + s),
        Bu0: basis(hinge0, armDir0), Bl0: basis(hinge0, foreDir0), A0: basis(thumb0, back0),
        claQ0: Q('clavicle_' + s), claInv: B('clavicle_' + s).matrixWorld.clone().invert(),
        U0, lenU: U0.distanceTo(E0), lenF: E0.distanceTo(W0), palm: W0.distanceTo(M0),
        fingers: [], grip: null,
      };
      // dedos: hueso, reposo local y eje de cierre (hacia la palma) en local
      const palmN = back0.clone().negate();
      for (const f of [...FINGERS, 'thumb']) {
        const chain = [1, 2, 3].map((i) => B(`${f}_0${i}_${s}`));
        const tip = B(`${f}_04_leaf_${s}`);
        const bones = chain.map((b, i) => {
          const bp = b.getWorldPosition(new THREE.Vector3());
          const np = (chain[i + 1] || tip).getWorldPosition(new THREE.Vector3());
          const dir = np.sub(bp).normalize();
          // el pulgar se cierra hacia la palma y hacia los dedos a la vez
          // (el pulgar cruza la palma hacia el meñique: se cierra sobre los dedos)
          const target = f === 'thumb' ? palmN.clone().multiplyScalar(0.55).addScaledVector(thumb0, -0.85).normalize() : palmN;
          const axisW = new THREE.Vector3().crossVectors(dir, target).normalize();
          const qw = b.getWorldQuaternion(new THREE.Quaternion());
          const axisL = axisW.applyQuaternion(qw.invert());
          return { b, rest: b.quaternion.clone(), axis: axisL };
        });
        // giro de oposición del pulgar (hacia el índice) en su primera falange
        let oppAxis = null;
        if (f === 'thumb') {
          const qw = chain[0].getWorldQuaternion(new THREE.Quaternion());
          oppAxis = finger0.clone().applyQuaternion(qw.invert()).normalize();
        }
        d.fingers.push({ f, bones, oppAxis });
      }
      this.side[s] = d;
    }
    // el actor va en el espacio de cámara del viewmodel: mirando a -Z y a escala
    g.rotation.y = Math.PI;
    g.scale.setScalar(SCALE);
    // hombro derecho del modelo -> hombro derecho del viewmodel
    const shR = this.side.r.U0.clone().applyEuler(g.rotation).multiplyScalar(SCALE);
    g.position.set(0.215 - shR.x, -0.34 - shR.y, 0.12 - shR.z);
    g.updateMatrix();
    this.g = g; this.u = u;
    this.parent.add(g);
    // posiciones de hombro (espacio del viewmodel) para la IK
    for (const s of ['r', 'l']) this.side[s].shoulderVM = this.side[s].U0.clone().applyMatrix4(g.matrix);
    this.ready = true;
    this.visible = true;
  }

  /** Largo de brazo y antebrazo en el espacio del viewmodel. */
  lengths(side) { const d = this.side[side > 0 ? 'r' : 'l']; return { upper: d.lenU * SCALE, fore: d.lenF * SCALE }; }

  /** Hombro en el espacio del viewmodel. */
  shoulder(side) { return this.side[side > 0 ? 'r' : 'l'].shoulderVM; }

  setVisible(v) { if (this.g) this.g.visible = v; }

  /** Guantes y brazales de la armadura equipada (lo demás no se ve). */
  setArmor(armor) {
    if (!this.ready || !this.u.armor) return;
    const a = armor || {};
    const key = `${a.arms || ''}|${a.hands || ''}`;
    if (key === this._armorKey) return;
    this._armorKey = key;
    syncArmor(this.u.armor, { arms: a.arms, hands: a.hands });
  }

  /** Coloca un brazo: S hombro, E codo, W muñeca (espacio del viewmodel),
      handQ orientación de la mano con la convención del viewmodel (x = eje
      del mango con el pulgar a -x en la derecha, +y dorso, +z hacia la
      muñeca) y `grip` = 'fist' | 'string' | 'open'. */
  pose(side, S, E, W, handQ, grip = 'fist') {
    if (!this.ready) return;
    const d = this.side[side > 0 ? 'r' : 'l'];
    const g = this.g;
    // del espacio del viewmodel al del actor (sin escala)
    _mi.copy(g.matrix).invert();
    const s = _a.copy(S).applyMatrix4(_mi), e = _b.copy(E).applyMatrix4(_mi), w = _c.copy(W).applyMatrix4(_mi);
    _qg.copy(g.quaternion).invert();
    const hq = _q3.copy(_qg).multiply(handQ);
    // hombro: el hueso del brazo se lleva al punto que dio la IK (el
    // tronco no se dibuja, así que el pequeño estirón no se ve)
    d.up.position.copy(s).applyMatrix4(d.claInv);
    const dirU = _d.subVectors(e, s).normalize();
    const dirF = new THREE.Vector3().subVectors(w, e).normalize();
    let hinge = new THREE.Vector3().crossVectors(dirU, dirF);
    if (hinge.lengthSq() < 1e-6) hinge = this._lastHinge?.[d.sign] || new THREE.Vector3(d.sign, 0, 0);
    hinge.normalize();
    (this._lastHinge ||= {})[d.sign] = hinge.clone();
    // brazo
    const Qu = basis(hinge, dirU).multiply(_q.copy(d.Bu0).invert()).multiply(d.Qu0);
    this._setWorld(d.up, Qu, d.claQ0);
    // antebrazo + pronación
    const Ql = basis(hinge, dirF).multiply(_q.copy(d.Bl0).invert()).multiply(d.Ql0);
    // mano deseada (en espacio del actor): base anatómica
    const thumbT = new THREE.Vector3(d.sign > 0 ? -1 : 1, 0, 0).applyQuaternion(hq);
    const backT = new THREE.Vector3(0, 1, 0).applyQuaternion(hq);
    const Qh = basis(thumbT, backT).multiply(_q.copy(d.A0).invert()).multiply(d.Qh0);
    // giro que le falta al antebrazo para que la mano no se retuerza
    const follow = _q2.copy(Ql).multiply(_q.copy(d.Ql0).invert()).multiply(d.Qh0);   // mano "sin girar"
    const tF = new THREE.Vector3(0, 0, 1).applyQuaternion(follow), tH = new THREE.Vector3(0, 0, 1).applyQuaternion(Qh);
    tF.addScaledVector(dirF, -tF.dot(dirF)); tH.addScaledVector(dirF, -tH.dot(dirF));
    if (tF.lengthSq() > 1e-6 && tH.lengthSq() > 1e-6) {
      tF.normalize(); tH.normalize();
      const ang = Math.atan2(new THREE.Vector3().crossVectors(tF, tH).dot(dirF), tF.dot(tH));
      Ql.premultiply(_q.setFromAxisAngle(dirF, ang * 0.65));
    }
    this._setWorld(d.lo, Ql, Qu);
    this._setWorld(d.hd, Qh, Ql);
    this._curl(d, grip);
  }

  /** Pone la rotación de `bone` en espacio del actor sabiendo la del padre. */
  _setWorld(bone, qActor, parentQ) {
    bone.quaternion.copy(parentQ).invert().multiply(qActor);
  }

  /** Cierra los dedos hacia el agarre (con un muelle para que no salten). */
  _curl(d, grip) {
    const C = GRIP_CURL[grip] || GRIP_CURL.fist;
    if (!d.cur) { d.cur = { ...C }; d.curGrip = grip; }
    const k = d.curGrip === grip ? 1 : 0.25;  // al cambiar de agarre, transición
    d.curGrip = grip;
    const DEG = Math.PI / 180;
    for (const F of d.fingers) {
      const tgt = C[F.f];
      const now = d.cur[F.f] = (d.cur[F.f] || tgt).map((v, i) => v + (tgt[i] - v) * k);
      F.bones.forEach((bn, i) => {
        bn.b.quaternion.copy(bn.rest).multiply(_q.setFromAxisAngle(bn.axis, now[i] * DEG));
      });
      if (F.oppAxis) {
        d.cur.thumbIn = (d.cur.thumbIn ?? C.thumbIn) + (C.thumbIn - (d.cur.thumbIn ?? C.thumbIn)) * k;
        F.bones[0].b.quaternion.multiply(_q.setFromAxisAngle(F.oppAxis, d.cur.thumbIn * DEG * d.sign));
      }
    }
  }
}
