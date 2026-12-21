/* =============================================================
   M6B-2 §14–15 — Lo que se ve de la Cámara del Custodio.

   · El Custodio: coloso de piedra oscura con bandas de bronce, maza de
     piedra en la derecha, losa-escudo en la izquierda, una rendija de ojo
     y el núcleo ámbar en la espalda (su punto débil: brilla más cuando
     está expuesto). Poses propias: arrodillado (dormido), levantarse,
     andar, cada ataque (preparación → golpe), maza clavada, aturdido,
     rugido de la fase 2 (grietas que arden) y derrumbe.
   · Avisos en el suelo (rojo, crecen mientras se prepara): círculo del
     mazazo, abanico del barrido, franja de la embestida y anillo de la
     onda. Sin luces nuevas: materiales básicos aditivos.
   · La cámara: braseros (usan las luces del subsuelo que ya existen: no
     se recompila ningún sombreador), mural pintado, sello de seis
     ranuras, reja, montacargas, restos del explorador y la marca de los
     exploradores en el suelo.
   Todo procedural (sin recursos externos).
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { BOSS } from './boss.js';
import { rockGeo } from './anatomy3d.js';
import { metalEnv } from './matlib.js';
import { sharedTex } from './beast3d.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
let M = null;
function mats() {
  if (M) return M;
  M = {
    // M7C (§15): piedra tallada con relieve y bronce antiguo con pátina
    stone: std({ color: 0x5a554d, roughness: 0.92, ...sharedTex('stone'), normalScale: new THREE.Vector2(1.2, 1.2) }),
    stoneDk: std({ color: 0x45403a, roughness: 0.95, ...sharedTex('stone'), normalScale: new THREE.Vector2(1.2, 1.2) }),
    bronze: std({ color: 0x8a6a38, metalness: 0.7, roughness: 0.45, ...sharedTex('chitin') }),
    patina: std({ color: 0x3a5446, metalness: 0.35, roughness: 0.72 }),
    lichen: std({ color: 0x5f6a3e, roughness: 1, map: sharedTex('fur').map }),
    rune: new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    core: new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8a1a, emissiveIntensity: 1.2, roughness: 0.4 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xffc070 }),
    crack: new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 }),
    warn: new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    warnEdge: new THREE.MeshBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    ring: new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    iron: std({ color: 0x3a3c40, metalness: 0.65, roughness: 0.5 }),
    wood: std({ color: 0x4f3721 }),
    bone: std({ color: 0xcfc2a2, roughness: 0.8 }),
    cloth: std({ color: 0x5a4a32 }),
    gold: std({ color: 0xc9a24a, metalness: 0.75, roughness: 0.35 }),
    mark: new THREE.MeshBasicMaterial({ color: 0xc9a24a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
  };
  for (const k of ['bronze', 'gold', 'iron', 'patina']) metalEnv(M[k]);   // M7C (§18)
  return M;
}

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0, r1, h, m, s = 7) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, s), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

/* =============================================================
   El Custodio (mira hacia +X en su espacio local)
   ============================================================= */
export class BossModel {
  constructor() {
    const m = mats();
    const root = this.root = new THREE.Group();
    root.name = 'custodio';
    const body = this.body = new THREE.Group();   // todo lo que se agacha / se arrodilla
    root.add(body);
    // M7C (§15): el mismo esqueleto (cadera, rodillas, hombros, codos, manos), ahora con bloques de
    // piedra tallada en lugar de cajas: siluetas irregulares, bandas de bronce con pátina, liquen en
    // los hombros (edad), corona rota y runas talladas que laten con el núcleo (poder).
    const R = (seed, rough = 0.16) => new THREE.Mesh(rockGeo(seed, rough, 1), m.stone);
    const Rd = (seed, rough = 0.16) => new THREE.Mesh(rockGeo(seed, rough, 1), m.stoneDk);
    const sc = (o, x, y, z) => { o.scale.set(x, y, z); return o; };
    // piernas (cadera a 2,0)
    this.legs = [-1, 1].map((s) => {
      const hip = at(new THREE.Group(), 0, 2.0, s * 0.62);
      hip.add(sc(at(R(101 + s), 0, -0.5, 0), 0.4, 0.6, 0.38));                       // muslo
      const knee = at(new THREE.Group(), 0, -1.05, 0); hip.add(knee);
      knee.add(sc(at(R(105 + s), 0, -0.46, 0), 0.32, 0.56, 0.32));                   // espinilla
      knee.add(sc(at(Rd(109 + s, 0.1), 0.14, -0.98, 0), 0.42, 0.15, 0.36));          // pie
      knee.add(sc(at(Rd(111 + s, 0.12), 0.42, -1.02, 0), 0.16, 0.1, 0.3));          // dedos
      knee.add(sc(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), m.bronze), 0.02, -0.04, 0), 0.3, 0.2, 0.3));   // rodillera
      knee.add(sc(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), m.bronze), 0, -0.78, 0), 0.31, 0.07, 0.31));    // tobillera
      body.add(hip);
      return { hip, knee };
    });
    // cadera y torso
    body.add(sc(at(Rd(121), 0, 2.1, 0), 0.5, 0.32, 0.82));
    for (let k = 0; k < 5; k++) body.add(sc(at(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), k % 2 ? m.bronze : m.patina), 0.32, 1.85, (k - 2) * 0.3), 0.06, 0.55 - Math.abs(k - 2) * 0.08, 0.26));   // faldón de placas
    const torso = this.torso = at(new THREE.Group(), 0, 2.3, 0); body.add(torso);
    torso.add(sc(at(R(131, 0.1), 0.02, 0.75, 0), 0.62, 0.78, 0.95));               // pecho
    torso.add(sc(at(R(133, 0.12), 0.25, 1.05, 0), 0.4, 0.45, 0.8));               // pectoral
    torso.add(sc(at(Rd(135), -0.05, 1.42, 0), 0.5, 0.26, 1.1));                   // hombros
    torso.add(sc(at(Rd(137, 0.1), 0, 0.3, 0), 0.5, 0.3, 0.75));                   // vientre
    const band = (y, w, d, mat) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), mat); return sc(at(b, 0, y, 0), w, 0.14, d); };
    torso.add(band(0.42, 0.56, 0.86, m.bronze));                                    // cinturón
    torso.add(band(1.2, 0.62, 0.98, m.patina));                                     // banda del pecho
    for (let k = 0; k < 6; k++) torso.add(sc(at(new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), m.bronze), 0.55, 0.42, -0.6 + k * 0.24), 0.045, 0.045, 0.045));   // remaches
    // runas talladas del pecho (laten con el núcleo)
    this.runes = new THREE.Group(); torso.add(this.runes);
    for (const [y, z, h, rz] of [[1.0, 0, 0.5, 0], [1.12, -0.16, 0.22, 0.9], [1.12, 0.16, 0.22, -0.9], [0.78, -0.12, 0.2, -0.5], [0.78, 0.12, 0.2, 0.5]]) {
      const r = at(new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.035), m.rune), 0.64, y, z); r.rotation.x = rz; this.runes.add(r);
    }
    // grietas que arden en la fase 2
    for (let k = 0; k < 4; k++) {
      const c = box(0.04, 0.5 + k * 0.08, 0.05, m.crack);
      c.position.set(0.6, 0.55 + k * 0.22, -0.5 + k * 0.33); c.rotation.x = (k % 2 ? 0.5 : -0.4); torso.add(c);
    }
    // núcleo de la espalda (punto débil) con su jaula de bronce
    const core = this.core = at(new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), m.core), -0.58, 0.95, 0);
    torso.add(core);
    const cage = at(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 14), m.bronze), -0.6, 0.95, 0);
    cage.rotation.y = Math.PI / 2; torso.add(cage);
    for (let k = 0; k < 4; k++) { const bar = at(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), m.bronze), -0.66, 0.95, 0); bar.rotation.x = k * Math.PI / 4; torso.add(bar); }
    // cabeza: yelmo de piedra con ceño, rendija del ojo y corona rota
    const head = this.head = at(new THREE.Group(), 0.1, 1.75, 0); torso.add(head);
    head.add(sc(at(R(141, 0.12), 0, 0.24, 0), 0.34, 0.32, 0.3));   // M7C: piedra clara (la oscura se perdía en la penumbra de la cámara)
    head.add(sc(at(R(143, 0.1), 0.18, 0.36, 0), 0.18, 0.08, 0.3));               // ceño
    head.add(sc(at(R(145, 0.14), 0.16, 0.06, 0), 0.2, 0.12, 0.24));              // mandíbula
    head.add(band(0.48, 0.32, 0.29, m.bronze));
    for (let k = 0; k < 5; k++) { if (k === 3) continue; const a = (k / 5) * Math.PI * 2; head.add(sc(at(new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), m.bronze), Math.cos(a) * 0.3, 0.62, Math.sin(a) * 0.27), 0.075, 0.32 - (k === 1 ? 0.16 : 0), 0.075)); }   // corona (una punta rota)
    this.eye = at(box(0.05, 0.07, 0.38, m.eye), 0.33, 0.28, 0); head.add(this.eye);
    // M7C: runa de la frente y surcos de las mejillas: la cabeza se lee aun fuera de la luz de la sala (laten con el núcleo)
    for (const [y, z, h, rx] of [[0.46, 0, 0.14, 0], [0.43, -0.05, 0.08, 0.9], [0.43, 0.05, 0.08, -0.9], [0.14, -0.12, 0.12, 0.25], [0.14, 0.12, 0.12, -0.25]]) {
      const r = at(new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.025), m.rune), 0.335, y, z); r.rotation.x = rx; head.add(r);
    }
    // brazos (hombro a 1,4 del torso)
    const arm = (s) => {
      const sh = at(new THREE.Group(), 0, 1.38, s * 1.12); torso.add(sh);
      sh.add(sc(at(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.bronze), 0, 0.02, 0), 0.46, 0.3, 0.42));   // hombrera
      sh.add(sc(at(new THREE.Mesh(rockGeo(151 + s, 0.25, 1), m.lichen), 0, 0.2, 0), 0.26, 0.06, 0.22));                                          // liquen
      sh.add(sc(at(R(155 + s), 0, -0.48, 0), 0.3, 0.52, 0.3));
      const el = at(new THREE.Group(), 0, -0.98, 0); sh.add(el);
      el.add(sc(at(R(159 + s), 0, -0.44, 0), 0.29, 0.5, 0.3));
      el.add(sc(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), m.bronze), 0, -0.62, 0), 0.31, 0.18, 0.31));   // brazal
      const hand = at(new THREE.Group(), 0, -0.95, 0); el.add(hand);
      hand.add(sc(at(Rd(163 + s, 0.12), 0, 0, 0), 0.24, 0.22, 0.23));
      return { sh, el, hand };
    };
    this.R = arm(1); this.L = arm(-1);
    // maza: mango hacia delante desde la mano derecha
    const maul = this.maul = new THREE.Group(); this.R.hand.add(maul);
    maul.add(at(cyl(0.08, 0.08, 2.2, m.wood, 6), 0, -0.6, 0));
    maul.add(sc(at(R(171, 0.12), 0, -1.7, 0), 0.46, 0.36, 0.38));
    maul.add(sc(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), m.bronze), 0, -1.42, 0), 0.2, 0.1, 0.2));
    maul.add(sc(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), m.bronze), 0, -1.7, 0), 0.44, 0.08, 0.4));
    maul.rotation.z = Math.PI / 2 * 0.15;
    // losa-escudo en el antebrazo izquierdo, con el emblema de los exploradores en bronce
    const slab = sc(at(Rd(181, 0.08), 0.18, -0.35, 0), 0.12, 0.7, 0.5); this.L.el.add(slab);
    const emb = at(new THREE.Group(), 0.3, -0.35, 0); this.L.el.add(emb);
    emb.add(sc(at(new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 6, 18), m.bronze), 0, 0, 0), 0.32, 0.32, 0.32)).children[0].rotation.y = Math.PI / 2;
    emb.add(sc(at(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m.patina), 0, 0, 0), 0.03, 0.9, 0.06));
    // escala total ≈ BOSS.height
    root.scale.setScalar(BOSS.height / 4.3);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
    this._d = 0;
  }

  /** v = brain.view(); gr = el Griever (posición). */
  update(gr, v, now, dt) {
    const root = this.root, body = this.body, R = this.R, L = this.L;
    root.position.set(gr.x, 0, gr.y);
    root.rotation.y = -v.face;
    // valores de reposo
    let crouch = 0, lean = 0, twist = 0, rArm = 0.25, rOut = 0.15, lArm = 0.35, lOut = 0.25, rEl = -0.5, lEl = -0.9, headTilt = 0, knee = 0, walk = 0;
    let eye = 1, core = 1.2;
    const t = v.t, a = v.atk;
    const k01 = (x) => Math.max(0, Math.min(1, x));
    if (v.st === 'sleep' || v.st === 'wake' || (v.dead && v.deadT > 0)) {
      // arrodillado: la estatua del centro de la cámara
      const up = v.st === 'wake' ? k01(t / 2.4) : 0;
      const kneel = 1 - up;
      crouch = 1.15 * kneel; knee = 1.6 * kneel; lean = 0.45 * kneel; headTilt = 0.4 * kneel;
      rArm = 0.25 + 0.6 * kneel; lArm = 0.35 + 0.5 * kneel;
      eye = v.st === 'sleep' ? 0 : up; core = v.st === 'sleep' ? 0.15 : 0.3 + up;
    }
    if (v.st === 'fight' || v.st === 'roar') {
      walk = v.walk;
      if (v.st === 'roar') { const r = Math.sin(k01(t / 1.6) * Math.PI); rArm = 0.25 + 2.2 * r; lArm = 0.35 + 2.2 * r; headTilt = -0.5 * r; lean = -0.2 * r; eye = 2; }
    }
    if (a) {
      const w = k01(a.t / (a.wind || 1));
      if (a.kind === 'slam') {
        if (a.phase === 'wind') { rArm = 0.25 + 2.55 * w; rEl = -0.5 + 0.4 * w; lean = -0.15 * w; }
        else { rArm = 1.25; rEl = 0; lean = 0.35; }
      } else if (a.kind === 'sweep') {
        if (a.phase === 'wind') { twist = 0.9 * w; rOut = 0.15 + 1.1 * w; rArm = 0.6; }
        else { const s = k01(a.t / 0.25); twist = 0.9 - 1.9 * s; rOut = 1.25; rArm = 1.0; }
      } else if (a.kind === 'charge') {
        if (a.phase === 'wind') { crouch = 0.35 * w; lean = 0.25 * w; headTilt = 0.35 * w; eye = 1 + 2 * w; }
        else { lean = 0.45; headTilt = 0.4; walk = 2.6; lArm = 1.2; lOut = 0.4; eye = 3; }
      } else if (a.kind === 'quake') {
        if (a.phase === 'wind') { rArm = 0.25 + 2.7 * w; lArm = 0.35 + 2.6 * w; lean = -0.2 * w; eye = 1 + w; }
      }
    }
    if (v.st === 'stuck') { rArm = 1.25; rEl = 0; lean = 0.5; crouch = 0.25; headTilt = 0.3; core = 3.2; }
    if (v.st === 'stun') { const s = Math.sin(now * 5) * 0.12; lean = -0.35 + s; twist = s * 2; crouch = 0.2; headTilt = -0.4; eye = 0.3; core = 3.2; rArm = 0.1; lArm = 0.1; }
    if (v.exposed && v.st !== 'stuck' && v.st !== 'stun') core = 2.6;
    if (v.dead) {
      // derrumbe: se hunde, se inclina y se apaga
      const d = k01(v.deadT / 2.2);
      crouch = Math.max(crouch, 1.4 * d); lean = 0.9 * d; knee = 1.8 * d; eye = 0; core = 1.6 * (1 - d);
      root.position.y = -0.6 * k01((v.deadT - 2.2) / 4);
    }
    // andar
    this._d += dt * (walk ? 2.6 * walk : 0);
    const sw = walk ? Math.sin(this._d * 2.2) * 0.45 : 0;
    const s = (x, target, rate = 10) => x + (target - x) * Math.min(1, dt * rate);
    this._p = this._p || { crouch: 1.15, lean: 0.45, twist: 0, rArm: 1, rOut: 0.15, lArm: 1, lOut: 0.25, rEl: -0.5, lEl: -0.9, head: 0.4, knee: 1.6 };
    const P = this._p, fast = a && a.phase === 'strike' ? 28 : 9;
    P.crouch = s(P.crouch, crouch, 6); P.lean = s(P.lean, lean); P.twist = s(P.twist, twist, fast);
    P.rArm = s(P.rArm, rArm, fast); P.rOut = s(P.rOut, rOut, fast); P.lArm = s(P.lArm, lArm, fast); P.lOut = s(P.lOut, lOut);
    P.rEl = s(P.rEl, rEl, fast); P.lEl = s(P.lEl, lEl); P.head = s(P.head, headTilt); P.knee = s(P.knee, knee, 6);
    body.position.y = -P.crouch + (walk ? Math.abs(Math.cos(this._d * 2.2)) * 0.06 : 0);
    this.torso.rotation.z = -P.lean;
    this.torso.rotation.y = P.twist;
    this.head.rotation.z = -P.head;
    // brazos: girar en Z lleva el brazo hacia delante; en X, hacia fuera
    R.sh.rotation.set(-P.rOut, 0, P.rArm); R.el.rotation.z = -P.rEl * -1;
    L.sh.rotation.set(P.lOut, 0, P.lArm - sw * 0.3); L.el.rotation.z = P.lEl * -1 * -1;
    R.el.rotation.z = Math.abs(P.rEl);
    L.el.rotation.z = Math.abs(P.lEl);
    this.legs.forEach((g, i) => {
      const ph = i ? sw : -sw;
      g.hip.rotation.z = ph + P.knee * 0.55;
      g.knee.rotation.z = -Math.max(0, -ph) * 0.6 - P.knee;
    });
    // ojo, núcleo y grietas
    const flick = 0.85 + 0.15 * Math.sin(now * 9);
    this.eye.visible = eye > 0.05;
    this.eye.scale.set(1, 0.6 + 0.4 * Math.min(1.5, eye), 1);
    mats().core.emissiveIntensity = core * flick;
    mats().rune.opacity = (0.18 + 0.22 * Math.min(3, core) / 3) * flick;   // M7C: las runas laten con el núcleo
    this.core.scale.setScalar(0.9 + 0.12 * Math.min(3, core) * flick);
    mats().crack.opacity = v.phase === 2 && !v.dead ? 0.55 + 0.35 * Math.sin(now * 6) : 0;
    // destello al recibir un golpe
    mats().stone.emissive.setHex(v.hitT > 0 ? 0x3a2414 : 0x000000);
  }

  dispose() {
    this.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
}

/* =============================================================
   Avisos en el suelo
   ============================================================= */
class Tells {
  constructor(scene) {
    const m = mats();
    this.group = new THREE.Group(); scene.add(this.group);
    const flat = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.rotation.x = -Math.PI / 2; o.renderOrder = 3; o.visible = false; this.group.add(o); return o; };
    this.slam = flat(new THREE.CircleGeometry(BOSS.slam.r, 40), m.warn);
    this.slamEdge = flat(new THREE.RingGeometry(BOSS.slam.r - 0.12, BOSS.slam.r, 48), m.warnEdge);
    const arc = Math.acos(BOSS.sweep.arc) * 2;
    this.fan = flat(new THREE.CircleGeometry(BOSS.sweep.r, 28, -arc / 2, arc), m.warn);
    this.strip = flat(new THREE.PlaneGeometry(1, 1), m.warn);
    this.quake = flat(new THREE.RingGeometry(0.92, 1, 64), m.ring);
  }
  update(v, gr) {
    const a = v.atk, y = 0.05;
    for (const o of [this.slam, this.slamEdge, this.fan, this.strip]) o.visible = false;
    if (a && a.phase === 'wind') {
      const w = Math.min(1, a.t / (a.wind || 1));
      if (a.kind === 'slam') {
        this.slam.visible = this.slamEdge.visible = true;
        this.slam.position.set(a.x, y, a.y); this.slamEdge.position.set(a.x, y + 0.01, a.y);
        this.slam.scale.setScalar(0.25 + 0.75 * w);
        mats().warn.opacity = 0.18 + 0.3 * w;
      } else if (a.kind === 'sweep') {
        this.fan.visible = true; this.fan.position.set(gr.x, y, gr.y);
        this.fan.rotation.z = v.face; mats().warn.opacity = 0.15 + 0.3 * w;
      } else if (a.kind === 'charge') {
        const L = BOSS.charge.speed * BOSS.charge.max * 0.9, d = a.dir ?? v.face;
        this.strip.visible = true;
        this.strip.scale.set(L, BOSS.rad * 2, 1);
        this.strip.position.set(gr.x + Math.cos(d) * L / 2, y, gr.y + Math.sin(d) * L / 2);
        this.strip.rotation.z = -d; mats().warn.opacity = 0.12 + 0.28 * w;
      } else if (a.kind === 'quake') {
        this.quake.visible = true; this.quake.position.set(gr.x, y, gr.y);
        this.quake.scale.setScalar(2 + Math.sin(a.t * 14) * 0.3);
      }
    }
    if (v.ring) {
      this.quake.visible = true; this.quake.position.set(v.ring.x, y + 0.02, v.ring.y);
      this.quake.scale.setScalar(v.ring.r);
    } else if (!(a && a.kind === 'quake' && a.phase === 'wind')) this.quake.visible = false;
  }
  dispose(scene) { scene.remove(this.group); this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
}

/* =============================================================
   La cámara: decorado, reja, montacargas, braseros
   ============================================================= */
function muralTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#4a4238'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${30 + Math.random() * 40},${26 + Math.random() * 30},${20 + Math.random() * 20},0.25)`; x.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 3); }
  // seis franjas (sectores)
  const cols = ['#7a5a3a', '#5a6a3a', '#6a4a5a', '#3a5a6a', '#6a6a3a', '#5a3a3a'];
  cols.forEach((cl, i) => { x.fillStyle = cl; x.fillRect(20 + i * 30, 20, 22, 216); });
  // el círculo partido por seis rayas (la marca de los exploradores)
  x.strokeStyle = '#d8b26a'; x.lineWidth = 4;
  x.beginPath(); x.arc(110, 128, 40, 0, Math.PI * 2); x.stroke();
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.beginPath(); x.moveTo(110, 128); x.lineTo(110 + Math.cos(a) * 40, 128 + Math.sin(a) * 40); x.stroke(); }
  // el coloso con su maza y el punto ámbar
  x.fillStyle = '#2a2622';
  x.fillRect(330, 70, 60, 110); x.fillRect(340, 180, 18, 50); x.fillRect(365, 180, 18, 50); x.fillRect(345, 45, 32, 28);
  x.fillRect(390, 80, 70, 14); x.fillRect(450, 60, 34, 46);
  x.fillStyle = '#ffb040'; x.beginPath(); x.arc(326, 110, 7, 0, Math.PI * 2); x.fill();
  // figuras pequeñas
  x.fillStyle = '#c8b48a';
  for (const [fx, fy] of [[250, 190], [275, 200], [300, 205], [470, 200], [495, 195]]) { x.fillRect(fx, fy, 7, 22); x.beginPath(); x.arc(fx + 3.5, fy - 5, 5, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = '#c8b48a'; x.lineWidth = 2; x.beginPath(); x.moveTo(300, 200); x.lineTo(322, 116); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function markTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 10;
  x.beginPath(); x.arc(128, 128, 110, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 70, 0, Math.PI * 2); x.stroke();
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.beginPath(); x.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); x.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class ChamberView {
  constructor(scene, ch) {
    const m = mats();
    this.scene = scene; this.ch = ch;
    const g = this.group = new THREE.Group(); g.name = 'camara-custodio'; scene.add(g);
    const C = ch.center;
    // marca de los exploradores en el suelo de la cámara
    const mk = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: markTexture(), color: 0xc9a24a, transparent: true, opacity: 0.32, depthWrite: false }));
    mk.rotation.x = -Math.PI / 2; mk.position.set(C.x, 0.03, C.y); g.add(mk);
    // basas y capiteles de bronce en las columnas
    for (const p of ch.pillars) {
      g.add(at(box(2.5, 0.5, 2.5, m.stoneDk), p.x, 0.25, p.y));
      g.add(at(box(2.3, 0.25, 2.3, m.bronze), p.x, 3.6, p.y));
    }
    // braseros
    this.flames = [];
    const fireMap = ch.braziers.length ? brazierGlow() : null;
    for (const b of ch.braziers) {
      g.add(at(cyl(0.18, 0.28, 1.0, m.stoneDk, 8), b.x, 0.5, b.y));
      g.add(at(cyl(0.55, 0.3, 0.35, m.bronze, 10), b.x, 1.15, b.y));
      const f = at(new THREE.Sprite(new THREE.SpriteMaterial({
        map: fireMap, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
      })), b.x, 1.71, b.y);
      g.add(f); this.flames.push(f);
    }
    // mural (pared norte de la sala antigua)
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshStandardMaterial({ map: muralTexture(), roughness: 0.95 }));
    mural.position.set(ch.mural.x, 2.1, ch.ante.y0 + 0.04); g.add(mural);
    // sello de seis ranuras (pared norte del pasillo)
    const seal = this.seal = new THREE.Group(); seal.position.set(ch.seal.x, 1.7, ch.gate.y0 + 0.06); g.add(seal);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 24), m.stoneDk); disc.rotation.x = Math.PI / 2; seal.add(disc);
    this.slots = [];
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, s = box(0.08, 0.32, 0.08, m.gold.clone());
      s.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.08); s.rotation.z = a + Math.PI / 2; seal.add(s); this.slots.push(s);
    }
    // reja del pasillo
    const gate = this.gate = new THREE.Group(); gate.position.set(ch.gate.x, 0, ch.gate.y); g.add(gate);
    const gh = 3.6, gw = ch.gate.y1 - ch.gate.y0;
    for (let k = 0; k <= 8; k++) gate.add(at(cyl(0.05, 0.05, gh, m.iron, 5), 0, gh / 2, -gw / 2 + (k / 8) * gw));
    for (const yy of [0.4, 1.6, 2.9]) gate.add(at(box(0.08, 0.1, gw, m.iron), 0, yy, 0));
    this.gateY = 0;
    // montacargas
    const lift = this.lift = new THREE.Group(); lift.position.set(ch.lift.x, 0, ch.lift.y); g.add(lift);
    lift.add(at(cyl(1.6, 1.6, 0.2, m.bronze, 16), 0, 0.1, 0));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; lift.add(at(cyl(0.08, 0.08, 9, m.iron, 5), Math.cos(a) * 1.5, 4.5, Math.sin(a) * 1.5)); }
    this.liftGlow = at(new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 32), m.mark), 0, 0.22, 0);
    this.liftGlow.rotation.x = -Math.PI / 2; lift.add(this.liftGlow);
    // restos del explorador
    const rm = new THREE.Group(); rm.position.set(ch.ante.x0 + 1.0, 0, ch.ante.y1 - 2.2); g.add(rm);
    rm.add(at(box(0.5, 0.6, 0.35, m.cloth), 0.1, 0.55, 0));                         // mochila
    rm.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), m.bone), 0.25, 0.95, 0));
    for (const [x, z, r] of [[0.35, -0.12, 1.3], [0.35, 0.12, 1.4]]) { const b = at(cyl(0.035, 0.03, 0.6, m.bone, 5), x + 0.25, 0.08, z); b.rotation.z = r; rm.add(b); }
    rm.add(at(box(0.22, 0.04, 0.16, m.wood), 0.7, 0.03, 0.1));                       // el diario
    // escalera de los exploradores (por donde se llega)
    for (let k = 0; k < 4; k++) g.add(at(box(0.6, 0.25 * (k + 1), 2.4, m.stoneDk), ch.ante.x0 + 0.3, 0.125 * (k + 1), ch.entry.y));
    this.tells = new Tells(scene);
    this.model = null;
    g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  }

  /** Cada fotograma (sólo si el jugador está en el subsuelo cerca de la cámara). */
  update(game, legacy, now, dt) {
    const ch = this.ch;
    this.group.visible = true;
    // la reja sube y baja
    const want = ch.gateShut ? 0 : 3.4;
    this.gateY += (want - this.gateY) * Math.min(1, dt * (ch.gateShut ? 9 : 2));
    this.gate.position.y = this.gateY;
    // el sello brilla cuando está abierto
    const open = legacy.sealOpen;
    for (const s of this.slots) { s.material.emissive?.setHex(open ? 0x8a5a10 : 0x000000); }
    // braseros
    this.flames.forEach((f, i) => { const k = 0.85 + 0.2 * Math.sin(now * 0.011 + i * 1.7) + 0.08 * Math.sin(now * 0.037 + i); f.scale.set(1.32, 1.28*k, 1); f.position.y=1.30+.41*k; f.material.rotation=.08*Math.sin(now*.009+i); });
    // el montacargas se ilumina tras la victoria
    this.liftGlow.material.opacity = legacy.won?.custodio ? 0.5 + 0.3 * Math.sin(now * 0.004) : 0.12;
    // el Custodio
    const b = legacy.boss();
    if (b && b._brain && !(b.dead && b.deadT > 30)) {
      if (!this.model) { this.model = new BossModel(); this.scene.add(this.model.root); }
      const v = b._brain.view();
      this.model.root.visible = true;
      this.model.update(b, v, now * 0.001, dt);
      this.tells.update(v, b);
    } else if (this.model) { this.model.root.visible = false; this.tells.update({ atk: null, ring: null }, null); }
  }

  hide() {
    this.group.visible = false;
    if (this.model) this.model.root.visible = false;
    if (this.tells) this.tells.group.visible = false;
  }
  show() { this.group.visible = true; if (this.tells) this.tells.group.visible = true; }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material?.map) o.material.map.dispose(); } });
    this.flames?.[0]?.material.map?.dispose();
    this.flames?.forEach(f=>f.material.dispose());
    if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); }
    this.tells.dispose(this.scene);
  }
}

/** Las luces que ya existen del subsuelo (render3d.js, lampLights) también alumbran los braseros. */
export function chamberLamps(ch) {
  return ch.braziers.map((b, i) => ({ x: b.x, y: b.y, nx: 0, ny: 0, color: 0xff9a3a, ph: i * 1.3, safe: false, broken: false, chamber: true, z: 1.9 }));
}

// Una textura por cámara compartida por todos sus braseros.
function brazierGlow() {
  if (typeof document === "undefined") return null;
  const c=document.createElement('canvas'); c.width=c.height=128;
  const ctx=c.getContext('2d');
  function plume(x,y,w,h,angle,core) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,core); g.addColorStop(.42,'rgba(255,124,16,.68)');
    g.addColorStop(1,'rgba(255,58,4,0)');
    ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2); ctx.restore();
  }
  ctx.globalCompositeOperation='lighter';
  plume(64,80,62,47,0,'rgba(255,107,8,.35)');
  plume(42,78,15,37,-.31,'#ffb34e');
  plume(83,72,16,43,.24,'#ffb150');
  plume(61,56,17,54,.13,'#fff2ad');
  plume(64,89,29,21,0,'#fffddd');
  return new THREE.CanvasTexture(c);
}
