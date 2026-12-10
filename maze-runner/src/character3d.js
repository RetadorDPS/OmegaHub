/* =============================================================
   Maze Runner Mobile — Corredor en tercera persona

   Un "clariano" con proporciones humanas: cadera, torso (pecho y
   abdomen), cuello y cabeza con cara (ojos, cejas, nariz, boca,
   orejas, mandíbula) y pelo; camiseta gastada con mangas, pantalón
   cargo con bolsillos, cinturón y botas. Brazos y piernas con codo y
   rodilla, así la caminata dobla las rodillas y el golpe dobla el
   codo. Mochila con correas cuando la llevas, arma en la mano derecha.

   Convención: +Z es "adelante", pies en y=0, unos 1.83 de alto.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { atkPhase } from './combat.js';
import { attachArmor, syncArmor, dressCharacter, gearMats } from './gear3d.js';
import { bodyMaterials, mergeByMaterial, loft, smoothRings, torsoGeo, upperArmGeo, foreArmGeo, thighGeo, shinGeo, bootGeos, addFace, hairGeo, buildRunnerTorsoGear, buildQuiver, buildBracer, buildKneePad } from './body3d.js';

function canvasTex(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

const speckle = (ctx, s, n, rgba, sz = 1.5) => {
  for (let i = 0; i < n; i++) { ctx.fillStyle = rgba(); ctx.fillRect(Math.random() * s, Math.random() * s, sz, sz); }
};

function materials() {
  const shirt = canvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#585c53'; ctx.fillRect(0, 0, s, s);
    // tejido + manchas de sudor y tierra del Área
    for (let y = 0; y < s; y += 2) { ctx.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.04})`; ctx.fillRect(0, y, s, 1); }
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 6 + Math.random() * 18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(70,58,40,.32)'); g.addColorStop(1, 'rgba(70,58,40,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(ctx, s, 300, () => `rgba(255,255,255,${Math.random() * 0.05})`);
  });
  const pants = canvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#3d3a33'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 3) { ctx.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.03})`; ctx.fillRect(x, 0, 1, s); }
    // bolsillos cargo
    ctx.strokeStyle = 'rgba(15,14,12,.6)'; ctx.lineWidth = 2;
    ctx.strokeRect(s * 0.1, s * 0.45, s * 0.3, s * 0.25); ctx.strokeRect(s * 0.6, s * 0.45, s * 0.3, s * 0.25);
    speckle(ctx, s, 200, () => `rgba(90,70,45,${Math.random() * 0.25})`, 2);
  });
  const skinTex = canvasTex(64, (ctx, s) => {
    ctx.fillStyle = '#b07a56'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 260, () => (Math.random() < 0.5 ? `rgba(150,95,65,${Math.random() * 0.18})` : `rgba(230,185,155,${Math.random() * 0.14})`));
  });
  const hairTex = canvasTex(64, (ctx, s) => {
    ctx.fillStyle = '#2b2219'; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(80,62,44,.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 160; i++) { const x = Math.random() * s, y = Math.random() * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 4, y + 3 + Math.random() * 4); ctx.stroke(); }
  });
  const pack = canvasTex(64, (ctx, s) => {
    ctx.fillStyle = '#5e4b30'; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(30,22,12,.6)'; ctx.lineWidth = 2;
    ctx.strokeRect(s * 0.15, s * 0.5, s * 0.7, s * 0.38);
    speckle(ctx, s, 160, () => `rgba(0,0,0,${Math.random() * 0.2})`);
  });
  return {
    shirt: new THREE.MeshStandardMaterial({ map: shirt, roughness: 0.95 }),
    pants: new THREE.MeshStandardMaterial({ map: pants, roughness: 0.95 }),
    skin: new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.62 }),
    hair: new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.85 }),
    boot: new THREE.MeshStandardMaterial({ color: 0x2a2017, roughness: 0.65 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.9 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x3b2a18, roughness: 0.6 }),
    buckle: new THREE.MeshStandardMaterial({ color: 0x9a9284, metalness: 0.8, roughness: 0.35 }),
    eyeW: new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.3 }),
    eyeP: new THREE.MeshStandardMaterial({ color: 0x2d2116, roughness: 0.2 }),
    brow: new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 }),
    lips: new THREE.MeshStandardMaterial({ color: 0x8a5a48, roughness: 0.6 }),
    pack: new THREE.MeshStandardMaterial({ map: pack, roughness: 0.9 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x2c2418, roughness: 0.8 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x5a3c26, roughness: 0.78 }),
    gloveCuff: new THREE.MeshStandardMaterial({ color: 0x2e1d12, roughness: 0.8, side: THREE.DoubleSide }),
  };
}

const capV = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, Math.max(0.001, len), 5, seg);
const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
};
/** v15.1: [color, caña, metal] del guante base según el modelo puesto. */
const GLOVE_TINT = {
  none: [0x5a3c26, 0x2e1d12, 0], guantes_trapo: [0xa88a5e, 0x7d6440, 0], guantes_cuero: [0x83512e, 0x46301d, 0],
  guantes_caparazon: [0x2a2630, 0x1a1612, 0.15], guantes_brann: [0x9aa0a5, 0x3a2a1c, 0.75], guantes_cruel: [0x7d848a, 0xd8dde0, 0.1],
};

/** Cápsula de A a B (para dedos). */
const capAB = (A, B, r, mat) => {
  const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length()), 3, 8), mat);
  m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

/** v15.1: mano enguantada (cuelga −Y; palma hacia −X·side, pulgar a +Z):
    palma, cuatro dedos medio flexionados, pulgar, nudillos y caña con correa. */
function buildGloveHand(side, M) {
  const g = new THREE.Group();
  const s = side;
  g.add(mesh(capV(0.04, 0.035), M.glove, 0, -0.058, 0.002, 0.42, 1, 1));            // palma
  g.add(mesh(new THREE.CylinderGeometry(0.036, 0.033, 0.05, 12, 1, true), M.gloveCuff, 0, 0.004, 0, 0.62, 1, 1.05)); // caña
  g.add(mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 14).rotateX(Math.PI / 2), M.gloveCuff, 0, 0.012, 0, 0.66, 1, 1.08)); // correa
  g.add(mesh(new THREE.BoxGeometry(0.006, 0.012, 0.012), M.buckle, s * 0.024, 0.012, 0));
  const fz = [0.027, 0.009, -0.009, -0.026], fl = [1, 1.08, 1.02, 0.84];
  for (let i = 0; i < 4; i++) {
    const z = fz[i], L = fl[i];
    const k = [0, -0.094, z], m1 = [-s * 0.006, -0.094 - 0.03 * L, z * 1.03], m2 = [-s * 0.018, -0.094 - 0.052 * L, z * 1.02];
    g.add(mesh(new THREE.SphereGeometry(0.0115, 8, 6), M.glove, s * 0.002, k[1] + 0.004, z)); // nudillo
    g.add(capAB(k, m1, 0.0098, M.glove), capAB(m1, m2, 0.0088, M.glove));
  }
  // pulgar: base sobre la palma, hacia delante y abajo, cerrándose un poco
  const t0 = [-s * 0.008, -0.03, 0.03], t1 = [-s * 0.014, -0.06, 0.05], t2 = [-s * 0.022, -0.083, 0.054];
  g.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), M.glove, -s * 0.006, -0.038, 0.026, 0.9, 1.3, 1));
  g.add(capAB(t0, t1, 0.0118, M.glove), capAB(t1, t2, 0.0105, M.glove));
  g.userData.isGlove = true;
  return g;
}

const pivot = (x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); return o; };

export function buildCharacter(makeWeapon, opts = {}) {
  const M = materials();
  if (opts.shirt) M.shirt.color.set(opts.shirt);
  if (opts.pants) M.pants.color.set(opts.pants);
  if (opts.skin) M.skin.color.set(opts.skin);
  if (opts.hair) M.hair.color.set(opts.hair);
  const g = new THREE.Group();

  // ---------- v16: cuerpo esculpido (loft) con el mismo esqueleto de siempre
  const BM = bodyMaterials({ seed: opts.id ? opts.id.length : 0, shirtBase: '#585c53', pantsBase: '#3d3a33' });
  for (const k of ['skin', 'hair', 'shirt', 'pants']) { BM[k].color.copy(M[k].color); }
  M.skin = BM.skin; M.hair = BM.hair; M.shirt = BM.shirt; M.pants = BM.pants;
  const runner = !opts.npc;
  const outfit = { torso: [], arms: [], legs: [] };
  const hips = pivot(0, 0.95, 0);
  g.add(hips);
  hips.add(mesh(loft(smoothRings([[-0.14, 0.118, 0.084, 0.098], [-0.07, 0.14, 0.098, 0.108], [0.0, 0.137, 0.096, 0.1], [0.05, 0.13, 0.094, 0.092]], 2), { seg: 20, capBot: true, capTop: true }), M.pants));
  const BG = bootGeos();
  const mkLeg = (side) => {
    const hip = pivot(side * 0.1, -0.05, 0);
    hip.add(mesh(thighGeo(), M.pants));
    // bolsillo cargo lateral
    hip.add(mesh(new THREE.BoxGeometry(0.03, 0.11, 0.09), M.pants, side * 0.088, -0.25, 0));
    const knee = pivot(0, -0.42, 0);
    hip.add(knee);
    knee.add(mesh(shinGeo(), M.pants));
    // bota alta: caña con vuelta, hebillas
    knee.add(mesh(BG.shaft, BM.boot, 0, -0.215, 0));
    knee.add(mesh(BG.cuff, BM.boot, 0, -0.215, 0));
    for (const y of [-0.3, -0.37]) {
      const st = mesh(new THREE.TorusGeometry(0.066, 0.006, 4, 16), BM.strap, 0, y, 0); st.rotation.x = Math.PI / 2; knee.add(st);
      knee.add(mesh(new THREE.BoxGeometry(0.014, 0.014, 0.006), BM.metal, side * 0.058, y, 0.03));
    }
    if (runner) { const kp = buildKneePad(BM); kp.position.set(0, 0.0, 0.05); knee.add(kp); outfit.legs.push(kp); }
    const ankle = pivot(0, -0.42, 0);
    knee.add(ankle);
    ankle.add(mesh(BG.foot, BM.boot, 0, -0.02, 0.0));
    ankle.add(mesh(new THREE.BoxGeometry(0.1, 0.018, 0.27), M.sole, 0, -0.06, 0.055));
    mergeByMaterial(knee); mergeByMaterial(hip);
    return { hip, knee, ankle };
  };
  const legL = mkLeg(1), legR = mkLeg(-1);
  hips.add(legL.hip, legR.hip);

  // ---------- torso (pecho, dorsales, cintura) y cuello
  const spine = pivot(0, 0.02, 0);
  hips.add(spine);
  const chest = mesh(torsoGeo(!!opts.female), M.shirt);
  spine.add(chest);
  if (!runner) {
    spine.add(mesh(loft([[-0.03, 0.137, 0.099, 0.097], [0.025, 0.137, 0.099, 0.097]], { seg: 22 }), M.belt));
    spine.add(mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), M.buckle, 0, 0.0, 0.1));
  }
  // deltoides (redondean el hombro bajo la manga)
  const shW = opts.female ? 0.2 : 0.22;
  for (const s of [1, -1]) spine.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), M.shirt, s * (shW - 0.035), 0.445, 0, 1.05, 0.9, 1));
  spine.add(mesh(loft(smoothRings([[0.5, 0.064, 0.056, 0.064], [0.57, 0.056, 0.052, 0.058], [0.64, 0.052, 0.05, 0.054], [0.7, 0.045, 0.044, 0.045]], 2), { seg: 16 }), M.skin));
  if (runner) { const tg = buildRunnerTorsoGear(BM); spine.add(tg); outfit.torso.push(tg); }

  // ---------- cabeza modelada
  const head = pivot(0, 0.63, 0.005);
  spine.add(head);
  addFace(head, BM, { stubble: !!opts.beard || runner });
  const hairMesh = mesh(hairGeo(opts.hairStyle === 'buzz' ? 'buzz' : runner ? 'messy' : 'short', (opts.id || 'x').length + 3), M.hair, 0, 0.114, 0.004);
  head.add(hairMesh);
  if (opts.hairStyle === 'bald') hairMesh.visible = false;

  // ---------- brazos (deltoides, bíceps, antebrazo)
  const sleeves = [];
  const mkArm = (side) => {
    const sh = pivot(side * shW, 0.44, 0);
    const k = opts.bareArms ? 1.12 : 1;
    const up = mesh(upperArmGeo(k), opts.longSleeves ? M.shirt : M.skin);
    sh.add(up);
    const shortSl = mesh(loft(smoothRings([[0.045, 0.056, 0.056, 0.056], [-0.04, 0.067, 0.066, 0.064], [-0.13, 0.06, 0.062, 0.058]], 2), { seg: 16, capTop: true }), opts.bareArms ? M.skin : M.shirt);
    sh.add(shortSl);
    const elbow = pivot(0, -0.29, 0);
    sh.add(elbow);
    const fore = mesh(foreArmGeo(k), opts.longSleeves ? M.shirt : M.skin);
    elbow.add(fore);
    if (opts.longSleeves) sleeves.push(shortSl, up, fore);
    if (runner) { const br = buildBracer(BM, side); elbow.add(br); outfit.arms.push(br); }
    const hand = pivot(0, -0.27, 0);
    elbow.add(hand);
    hand.add(buildGloveHand(side, M));
    return { sh, elbow, hand };
  };
  const armL = mkArm(1), armR = mkArm(-1);
  spine.add(armL.sh, armR.sh);
  const quiver = runner ? buildQuiver(BM) : null;
  if (quiver) { quiver.visible = false; hips.add(quiver); }

  // ---------- mochila con correas
  const bag = new THREE.Group();
  bag.add(mesh(capV(0.12, 0.2), M.pack, 0, 0.3, -0.2, 1.35, 1, 0.62));
  bag.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), M.pack, 0, 0.2, -0.29));
  for (const s of [1, -1]) {
    const strap = mesh(new THREE.TorusGeometry(0.15, 0.014, 6, 16, Math.PI), M.strap, s * 0.11, 0.33, -0.02);
    strap.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.25);
    bag.add(strap);
  }
  bag.visible = false;
  spine.add(bag);

  // ---------- armas en la mano derecha (apuntando hacia delante, +Z)
  const weapons = {};
  for (const kind of ['machete', 'spear', 'bow']) {
    const outer = new THREE.Group();
    outer.position.set(0, -0.05, 0.02);
    outer.rotation.y = Math.PI;
    const w = makeWeapon(kind);
    w.rotation.x = kind === 'machete' ? 0.5 : 0;
    if (kind === 'bow') { w.rotation.set(0, 0, 0); outer.rotation.set(0, Math.PI, -Math.PI / 2); }
    outer.add(w);
    outer.visible = false;
    if (kind === 'bow') {
      // v15: el arco va en la mano IZQUIERDA (como un arquero diestro)
      outer.userData.inner = w;
      outer.userData.left = true;
    }
    if (kind !== 'bow') {
      // marcadores de la hoja para la estela: base y punta (en el arma, -Z)
      const box = new THREE.Box3().setFromObject(w);
      const tipZ = kind === 'spear' ? -1.5 : box.min.z;
      const tip = new THREE.Object3D(), baseM = new THREE.Object3D();
      tip.position.set(0, 0, tipZ); baseM.position.set(0, 0, tipZ * (kind === 'spear' ? 0.82 : 0.3));
      w.add(tip, baseM);
      outer.userData.trail = { tip, base: baseM };
    }
    (kind === 'bow' ? armL.hand : armR.hand).add(outer);
    weapons[kind] = outer;
  }

  Object.assign(g.userData, { hips, spine, head, chest, legL, legR, armL, armR, bag, weapons, hairMat: M.hair, sleeves, outfit, quiver, gloveMats: { glove: M.glove, cuff: M.gloveCuff } });
  if (opts.npc) {
    // vestuario de los Primeros (sombrero, barba, bata, delantal, utensilios…)
    const ex = dressCharacter(g.userData, opts);
    g.userData.props = ex.props;
    if (opts.coat === 'duster' || opts.coat === 'labcoat') for (const sl of sleeves) sl.material = opts.coat === 'duster' ? gearMats().duster : gearMats().labcoat;
    g.userData.look = opts;
  } else {
    g.userData.armor = attachArmor(g.userData);
  }
  if (opts.build) g.scale.set(opts.build[0], opts.build[1], opts.build[0]);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return g;
}

/** Poses de los Primeros: sentados bebiendo junto al fuego o trabajando. */
function animateNpc(g, p, t) {
  const u = g.userData, look = u.look || {};
  const props = u.props || {};
  const talking = p.sayT > 0;
  if (props.mug) props.mug.visible = p.pose === 'sit';
  if (props.tool) props.tool.visible = p.pose === 'work';
  if (p.pose === 'sit') {
    // sentado en el tronco: muslos hacia delante, rodillas dobladas
    u.hips.position.y = 0.5;
    u.legL.hip.rotation.set(-1.45, 0, 0.08); u.legR.hip.rotation.set(-1.45, 0, -0.08);
    u.legL.knee.rotation.x = 1.5; u.legR.knee.rotation.x = 1.4;
    u.legL.ankle.rotation.x = -0.1; u.legR.ankle.rotation.x = -0.1;
    u.spine.rotation.set(0.12 + (look.stoop || 0), 0, 0);
    // codos sobre las rodillas; la izquierda sube la jarra para beber
    const d = p.drink > 0 ? Math.sin(Math.min(1, (1.6 - p.drink) / 1.6) * Math.PI) : 0;
    u.armL.sh.rotation.set(-0.7 - 1.0 * d, 0, 0.15);
    u.armL.elbow.rotation.x = -1.2 - 0.9 * d;
    u.armR.sh.rotation.set(-0.55, 0, -0.12);
    u.armR.elbow.rotation.x = -1.1;
    u.head.rotation.set(-0.45 * d + (talking ? Math.sin(t * 7) * 0.06 : 0), talking ? Math.sin(t * 2.3) * 0.15 : 0, 0);
    if (talking) { u.armR.sh.rotation.x = -0.9 + Math.sin(t * 4) * 0.25; u.armR.elbow.rotation.x = -1.4 + Math.sin(t * 5.3) * 0.2; }
    return;
  }
  u.legL.hip.rotation.z = 0; u.legR.hip.rotation.z = 0;
  const stoop = look.stoop || 0;
  u.spine.rotation.x += stoop;
  u.head.rotation.x -= stoop * 0.7;
  if (p.pose === 'work') {
    const k = (p.workT || t);
    if (look.prop === 'hammer') { // martillea sobre el yunque
      const h = Math.max(0, Math.sin(k * 3.4));
      u.armR.sh.rotation.set(-0.6 - 1.4 * h, 0, -0.15); u.armR.elbow.rotation.x = -0.9 - 0.4 * h;
      u.armL.sh.rotation.set(-0.7, 0, 0.1); u.armL.elbow.rotation.x = -0.9;
      u.spine.rotation.x += 0.18;
    } else if (look.prop === 'mortar') { // tritura hierbas en círculos
      u.armR.sh.rotation.set(-0.75 + Math.sin(k * 3) * 0.12, Math.cos(k * 3) * 0.12, -0.1); u.armR.elbow.rotation.x = -1.2;
      u.armL.sh.rotation.set(-0.7, 0, 0.2); u.armL.elbow.rotation.x = -1.3;
      u.spine.rotation.x += 0.2;
    } else if (look.prop === 'map') { // estudia un mapa
      u.armR.sh.rotation.set(-0.85, 0, 0.1); u.armR.elbow.rotation.x = -1.3;
      u.armL.sh.rotation.set(-0.85, 0, -0.1); u.armL.elbow.rotation.x = -1.3;
      u.head.rotation.x = 0.45 + Math.sin(k * 0.7) * 0.05; u.head.rotation.y = Math.sin(k * 0.4) * 0.3;
    } else { // talla flechas con el cuchillo
      u.armR.sh.rotation.set(-0.7, 0, -0.05); u.armR.elbow.rotation.x = -1.3 + Math.max(0, Math.sin(k * 5)) * 0.35;
      u.armL.sh.rotation.set(-0.75, 0, 0.12); u.armL.elbow.rotation.x = -1.35;
      u.head.rotation.x = 0.35;
    }
  } else if (talking) { // gesticula al hablar
    u.armR.sh.rotation.set(-0.5 + Math.sin(t * 3.3) * 0.25, 0, -0.25); u.armR.elbow.rotation.x = -1.1 + Math.sin(t * 4.1) * 0.25;
    u.head.rotation.y = Math.sin(t * 1.7) * 0.12;
  }
}

/* ---------------------------------------------------------------------------
   v15: golpes de cuerpo entero. Cada golpe tiene 2 poses clave — W (carga) y
   S (final del golpe, "follow-through") — y se interpola N→W→S→N con curvas
   distintas por fase: la carga frena al llegar (se ve venir), el impacto
   acelera (latigazo), la vuelta se asienta suave. La pose incluye paso al
   frente, giro de cadera, torsión del pecho, muñeca (la hoja barre un arco)
   y caída del peso.
   Ejes del personaje: mira a +Z; su derecha es -X. hombro.x < 0 = brazo
   adelante/arriba; hombro.z < 0 = brazo derecho hacia fuera.
--------------------------------------------------------------------------- */
const POSE0 = { hipY: 0, spY: 0, spX: 0, spZ: 0, drop: 0, step: 0, rSx: -0.35, rSy: 0, rSz: -0.08, rEl: -0.7, rWx: 0, rWz: 0,
  lSx: 0, lSz: 0.08, lEl: -0.3, ext: 0, hd: 0 };
const ATK_POSES = {
  // machete: tajo de derecha a izquierda, subida, y hachazo vertical
  slashR: { W: { hipY: -0.35, spY: -0.75, spX: -0.05, spZ: 0.08, drop: 0.04, step: 0.1, rSx: -2.2, rSy: 0.3, rSz: -1.25, rEl: -1.5, rWx: -0.4, rWz: 1.1, lSx: -0.9, lSz: 0.5, lEl: -1.2, hd: 0.3 },
            S: { hipY: 0.3, spY: 0.7, spX: 0.18, spZ: -0.1, drop: 0.1, step: 0.55, rSx: -1.0, rSy: -0.6, rSz: 0.55, rEl: -0.2, rWx: 0.3, rWz: -0.9, lSx: 0.2, lSz: 0.35, lEl: -0.9, hd: -0.25 } },
  rise:   { W: { hipY: 0.3, spY: 0.6, spX: 0.2, spZ: -0.05, drop: 0.1, step: 0.2, rSx: -0.4, rSy: -0.4, rSz: 0.5, rEl: -0.6, rWx: 0.6, rWz: -1.0, lSx: -0.6, lSz: 0.4, lEl: -1.2, hd: -0.2 },
            S: { hipY: -0.3, spY: -0.65, spX: -0.1, spZ: 0.12, drop: 0.02, step: 0.5, rSx: -2.5, rSy: 0.4, rSz: -1.1, rEl: -0.35, rWx: -0.5, rWz: 1.0, lSx: -0.2, lSz: 0.7, lEl: -0.8, hd: 0.25 } },
  chop:   { W: { hipY: -0.15, spY: -0.25, spX: -0.3, spZ: 0, drop: 0.02, step: 0.15, rSx: -3.0, rSy: 0, rSz: -0.2, rEl: -1.7, rWx: -0.9, rWz: 0, lSx: -2.6, lSz: -0.2, lEl: -1.4, hd: 0.15 },
            S: { hipY: 0.1, spY: 0.1, spX: 0.55, spZ: 0, drop: 0.2, step: 0.7, rSx: -0.75, rSy: 0, rSz: -0.05, rEl: -0.15, rWx: 0.5, rWz: 0, lSx: -0.8, lSz: 0.1, lEl: -0.5, hd: -0.35 } },
  // lanza: estocadas con todo el cuerpo (la lanza corre por la mano) y barrido
  thrust: { W: { hipY: -0.4, spY: -0.6, spX: -0.08, spZ: 0, drop: 0.08, step: 0.1, rSx: -0.9, rSy: 0.2, rSz: -0.3, rEl: -1.9, rWx: 0.25, rWz: 0, lSx: -1.3, lSz: -0.2, lEl: -0.8, ext: -0.25, hd: 0.4 },
            S: { hipY: 0.25, spY: 0.35, spX: 0.25, spZ: 0, drop: 0.16, step: 0.8, rSx: -1.5, rSy: -0.1, rSz: 0.1, rEl: -0.05, rWx: 0.1, rWz: 0, lSx: -1.5, lSz: 0.3, lEl: -0.15, ext: 0.45, hd: -0.2 } },
  thrust2: { W: { hipY: -0.3, spY: -0.5, spX: -0.12, spZ: -0.06, drop: 0.12, step: 0.15, rSx: -1.1, rSy: 0.2, rSz: -0.3, rEl: -1.8, rWx: 0.1, rWz: 0, lSx: -1.2, lSz: -0.2, lEl: -0.9, ext: -0.2, hd: 0.35 },
            S: { hipY: 0.3, spY: 0.4, spX: 0.32, spZ: 0.05, drop: 0.22, step: 0.9, rSx: -1.35, rSy: -0.15, rSz: 0.15, rEl: -0.05, rWx: 0.35, rWz: 0, lSx: -1.35, lSz: 0.35, lEl: -0.1, ext: 0.5, hd: -0.2 } },
  sweep:  { W: { hipY: -0.5, spY: -0.95, spX: 0.05, spZ: 0.1, drop: 0.12, step: 0.1, rSx: -1.2, rSy: 0.3, rSz: -1.1, rEl: -0.9, rWx: 0, rWz: 0.9, lSx: -1.0, lSz: 0.2, lEl: -1.3, ext: 0.1, hd: 0.4 },
            S: { hipY: 0.45, spY: 0.9, spX: 0.2, spZ: -0.12, drop: 0.2, step: 0.45, rSx: -1.2, rSy: -0.5, rSz: 0.6, rEl: -0.3, rWx: 0, rWz: -0.9, lSx: -0.4, lSz: 0.7, lEl: -0.7, ext: 0.25, hd: -0.35 } },
  // puños (izq = jab/gancho, der = directo) — la pose describe el brazo que golpea
  jab:    { W: { hipY: -0.1, spY: -0.15, spX: 0.05, drop: 0.06, step: 0.1, lSx: -0.8, lSz: 0.1, lEl: -2.0, rSx: -0.9, rSz: 0.2, rEl: -2.0, hd: 0.05 },
            S: { hipY: 0.15, spY: 0.3, spX: 0.12, drop: 0.08, step: 0.45, lSx: -1.6, lSz: -0.1, lEl: -0.1, rSx: -0.9, rSz: 0.25, rEl: -2.0, hd: -0.1 } },
  cross:  { W: { hipY: -0.3, spY: -0.4, spX: 0.05, drop: 0.08, step: 0.15, lSx: -0.9, lSz: 0.1, lEl: -2.0, rSx: -0.7, rSz: -0.1, rEl: -2.1, hd: 0.15 },
            S: { hipY: 0.35, spY: 0.55, spX: 0.15, drop: 0.1, step: 0.55, lSx: -0.8, lSz: 0.3, lEl: -1.9, rSx: -1.6, rSz: 0.15, rEl: -0.05, hd: -0.2 } },
  hook:   { W: { hipY: 0.25, spY: 0.45, spX: 0.05, drop: 0.12, step: 0.2, lSx: -1.0, lSz: 0.9, lEl: -1.6, rSx: -0.9, rSz: 0.2, rEl: -2.0, hd: -0.15 },
            S: { hipY: -0.35, spY: -0.6, spX: 0.15, drop: 0.12, step: 0.45, lSx: -1.4, lSz: -0.6, lEl: -1.4, rSx: -0.9, rSz: 0.2, rEl: -2.0, hd: 0.2 } },
};
const chEaseOut = (u) => 1 - (1 - u) * (1 - u);
const chEaseIn = (u) => u * u * u;
const chSmooth = (u) => u * u * (3 - 2 * u);
function mixPose(out, a, b, k) {
  for (const key in POSE0) {
    const va = a[key] ?? POSE0[key], vb = b[key] ?? POSE0[key];
    out[key] = va + (vb - va) * k;
  }
  return out;
}
const _pose = {};
const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
const _AX = new THREE.Vector3(1, 0, 0), _AY = new THREE.Vector3(0, 1, 0), _AZ = new THREE.Vector3(0, 0, 1);
const _ik = { S: new THREE.Vector3(), E: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(),
  x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() };
const UPPER = 0.29, FORE = 0.27;

/** v15.1: IK de dos huesos para un brazo (todo en coordenadas del tronco).
    Lleva la muñeca a T con el codo hacia `pole`; mezcla con la pose actual
    según k (0 = pose actual, 1 = IK). */
function armIK(arm, T, pole, k) {
  const S = _ik.S.copy(arm.sh.position);
  const d = _ik.d.subVectors(T, S);
  const dist = Math.min(UPPER + FORE - 0.004, Math.max(0.08, d.length()));
  d.normalize();
  const x = (UPPER * UPPER - FORE * FORE + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, UPPER * UPPER - x * x));
  const pl = _ik.p.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  const E = _ik.E.copy(S).addScaledVector(d, x).addScaledVector(pl, h);
  const W = _ik.x.copy(S).addScaledVector(d, dist);           // muñeca alcanzable
  // marco del brazo: -Y hacia el codo; +Z hacia donde se dobla el antebrazo
  const yA = _ik.y.subVectors(S, E).normalize();
  const zA = _ik.z.subVectors(W, E); zA.addScaledVector(yA, -zA.dot(yA));
  if (zA.lengthSq() < 1e-8) zA.copy(pl); zA.normalize();
  const xA = _ik.x.crossVectors(yA, zA);
  _ik.q.setFromRotationMatrix(_ik.m.makeBasis(xA, yA, zA));
  arm.sh.quaternion.slerp(_ik.q, k);
  const cosE = (UPPER * UPPER + FORE * FORE - dist * dist) / (2 * UPPER * FORE);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosE)));
  arm.elbow.rotation.x += (-bend - arm.elbow.rotation.x) * k;
}
const _bw = { F: new THREE.Vector3(), A: new THREE.Vector3(), H: new THREE.Vector3(), R: new THREE.Vector3(),
  t: new THREE.Vector3(), poleL: new THREE.Vector3(), poleR: new THREE.Vector3(), qs: new THREE.Quaternion(), qh: new THREE.Quaternion() };
const _N = {};

/** Pose del golpe en curso (o null). */
function attackPose(p, base) {
  const aph = atkPhase(p);
  if (!aph) return null;
  const P = ATK_POSES[aph.anim];
  if (!P) return null;
  Object.assign(_N, POSE0, base);
  if (aph.ph === 'wind') return mixPose(_pose, _N, P.W, chEaseOut(aph.u));
  if (aph.ph === 'act') return mixPose(_pose, P.W, P.S, chEaseIn(Math.min(1, aph.u * 1.15)));
  return mixPose(_pose, P.S, _N, chSmooth(aph.u));
}

export function animateCharacter(g, p, t) {
  const u = g.userData;
  const walking = p.moving, run = p.running, crouch = !!p.crouch;
  const ph = walking ? p.bob : 0;
  const amp = walking ? (p.sprinting ? 1.0 : run ? 0.78 : crouch ? 0.35 : p.ambling ? 0.32 : 0.55) : 0;
  const s = Math.sin(ph), c = Math.cos(ph);

  // giro (para inclinarse en las curvas como un cuerpo con inercia)
  const yawNow = p.body ?? p.dir ?? 0;   // M4.1: el cuerpo, no la cámara
  if (u._lastDir === undefined) u._lastDir = yawNow;
  let dd = yawNow - u._lastDir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
  u._lastDir = yawNow;
  u._turn = (u._turn || 0) * 0.85 + dd * 0.15 * 60;
  const lean = Math.max(-0.22, Math.min(0.22, -u._turn * (run ? 0.06 : 0.035)));

  // piernas: muslo adelante/atrás, rodilla que recoge, pie que se planta plano
  const thighL = -s * amp, thighR = s * amp;
  const kneeL = walking ? Math.max(0, c) * (run ? 1.35 : 0.8) + 0.06 : 0.04;
  const kneeR = walking ? Math.max(0, -c) * (run ? 1.35 : 0.8) + 0.06 : 0.04;
  const crouchK = crouch ? 1 : 0;
  u.legL.hip.rotation.set(thighL - 0.75 * crouchK, 0, 0);
  u.legR.hip.rotation.set(thighR - 0.75 * crouchK, 0, 0);
  u.legL.knee.rotation.x = kneeL + 1.25 * crouchK;
  u.legR.knee.rotation.x = kneeR + 1.25 * crouchK;
  // pie plano en el apoyo; punta abajo al despegar (empuje)
  const toeL = walking && s > 0 ? -0.25 * s * amp : 0, toeR = walking && s < 0 ? 0.25 * s * amp : 0;
  u.legL.ankle.rotation.x = -(u.legL.hip.rotation.x + u.legL.knee.rotation.x) * 0.9 + toeL;
  u.legR.ankle.rotation.x = -(u.legR.hip.rotation.x + u.legR.knee.rotation.x) * 0.9 + toeR;

  // brazos: balanceo contrario a las piernas; codos más doblados al correr
  const elbowBase = run ? -1.3 : crouch ? -0.9 : -0.32;
  u.armL.sh.rotation.set(s * amp * 0.9, 0, 0.08);
  u.armR.sh.rotation.set(-s * amp * 0.9, 0, -0.08);
  u.armL.elbow.rotation.x = elbowBase - (walking ? Math.max(0, s) * 0.35 : 0);
  u.armR.elbow.rotation.x = elbowBase - (walking ? Math.max(0, -s) * 0.35 : 0);
  u.armL.hand.rotation.set(0, 0, 0); u.armR.hand.rotation.set(0, 0, 0);

  // cadera que gira con la pierna y pecho que contra-gira (marcha humana),
  // respiración (más agitada con poca resistencia), inclinación en curvas
  const tired = p.stamina !== undefined ? 1 - Math.min(1, p.stamina / 100) : 0;
  const br = Math.sin(t * (2.1 + tired * 2.4)) * (0.012 + tired * 0.02);
  u.chest.scale.set(1 + br * 0.7, 1 + br * 0.4, 1 + br * 1.6);
  u.hips.rotation.set(0, -s * amp * 0.16, lean * 0.5);
  u.spine.rotation.set((run ? 0.24 : walking ? 0.07 : 0) + 0.42 * crouchK + br * 0.5, s * amp * 0.3, lean * 0.6);
  u.head.rotation.set((run ? -0.17 : 0) - 0.3 * crouchK, -s * amp * 0.12, -lean * 0.4);
  const bob = walking ? Math.abs(c) * (run ? 0.075 : 0.035) : 0;
  u.hips.position.set(0, 0.95 - (walking ? 0.03 : 0) + bob - 0.3 * crouchK, 0);

  u.bag.visible = !!p.hasBackpack;
  if (u.armor) syncArmor(u.armor, p.armor);
  // v16: la ropa base se oculta bajo la armadura de su zona (sin atravesarse)
  if (u.outfit) {
    const A = p.armor || {};
    for (const o of u.outfit.torso) o.visible = !A.torso;
    for (const o of u.outfit.arms) o.visible = !A.arms;
    for (const o of u.outfit.legs) o.visible = !A.legs;
  }
  if (u.quiver) u.quiver.visible = !!(p.weapons && p.weapons.includes('bow'));
  // v15.1: el guante base toma el color/acabado del modelo puesto
  const gl = (p.armor && p.armor.hands) || 'none';
  if (u.gloveMats && gl !== u._glove) {
    u._glove = gl;
    const L = GLOVE_TINT[gl] || GLOVE_TINT.guantes_cuero;
    u.gloveMats.glove.color.setHex(L[0]); u.gloveMats.glove.metalness = L[2]; u.gloveMats.cuff.color.setHex(L[1]);
  }
  if (u.look) { animateNpc(g, p, t); return; }
  for (const [k, w] of Object.entries(u.weapons)) w.visible = p.weapon === k;
  // con arma: el brazo derecho la sostiene un poco adelantada
  if (p.weapon && p.weapon !== 'fists') {
    u.armR.sh.rotation.x = -0.35 - s * amp * 0.3;
    u.armR.elbow.rotation.x = -0.7;
  }
  if (p.weapon === 'spear' && !p.atk) {
    // lanza en guardia baja con las dos manos
    u.armL.sh.rotation.set(-0.7, 0, -0.25); u.armL.elbow.rotation.x = -1.0;
  }
  const sp = u.weapons.spear?.children[0];
  if (sp) sp.position.z = 0;

  // arco (v15.1, postura de arquero real): de perfil al blanco, brazo del
  // arco recto hacia el objetivo a la altura del hombro, codo de tensar alto
  // y por detrás, y la mano de la cuerda anclada bajo la mandíbula. Los
  // brazos se resuelven con IK para que las manos lleguen de verdad.
  if (!u._shR0) u._shR0 = u.armR.sh.position.clone();
  u.armR.sh.position.copy(u._shR0);
  if (p.weapon === 'bow') {
    const d = p.draw || 0, aim = Math.min(1, d * 3);
    const pt = (p.pitch || 0) * aim;
    // el hombro de tensar se recoge (escápula atrás y arriba) al abrir
    u.armR.sh.position.y += 0.03 * aim;
    u.armR.sh.position.x += 0.12 * aim;                  // escápulas juntas: el hombro va hacia la columna
    // de perfil al blanco (como un arquero real): cadera ~45°, hombros ~85°,
    // la cabeza gira para mirar por encima del hombro del arco
    u.hips.rotation.y = u.hips.rotation.y * (1 - aim) - 0.8 * aim;
    u.spine.rotation.y = u.spine.rotation.y * (1 - aim) - 0.62 * aim;
    u.spine.rotation.z += 0.03 * aim;                      // ligero apoyo atrás
    u.head.rotation.y = u.head.rotation.y * (1 - aim) + 1.34 * aim;
    u.head.rotation.x -= pt * 0.55;
    u.legL.hip.rotation.x -= 0.18 * aim; u.legR.hip.rotation.x += 0.12 * aim;
    u.legL.hip.rotation.z += 0.08 * aim; u.legR.hip.rotation.z -= 0.08 * aim;
    if (aim > 0.001) {
      g.updateMatrixWorld(true);
      // dirección de tiro (mundo del personaje: +Z con la inclinación de la mira)
      const B = _bw;
      B.F.set(0, Math.sin(pt), Math.cos(pt)).applyQuaternion(g.getWorldQuaternion(_qA));
      u.spine.getWorldQuaternion(B.qs);
      B.F.applyQuaternion(B.qs.invert());                   // → tronco
      // ancla: comisura derecha de la boca / mandíbula (local de cabeza)
      B.A.set(-0.05, -0.06, 0.045).applyQuaternion(u.head.quaternion).add(u.head.position);
      // mano del arco: sobre la línea de tiro, a un brazo casi recto del hombro
      const SL = u.armL.sh.position;
      B.t.subVectors(B.A, SL);
      const bq = B.t.dot(B.F), cq = B.t.lengthSq() - 0.545 * 0.545;
      const tt = -bq + Math.sqrt(Math.max(0, bq * bq - cq));
      B.H.copy(B.A).addScaledVector(B.F, Math.max(0.3, tt));
      // la mano de la cuerda: del arco hacia la mandíbula según la tensión
      const span = B.H.distanceTo(B.A);
      // los dedos llegan al ancla; la muñeca queda 7 cm por detrás
      const pull = 0.2 + (span - 0.2) * Math.min(1, d);
      B.R.copy(B.H).addScaledVector(B.F, -pull - 0.15);
      // polos: brazo del arco con el codo girado hacia fuera (sin bloquear);
      // brazo de tensar con el codo alto, atrás y fuera, en línea con la flecha
      B.poleL.set(-0.6, 0.45, 0).addScaledVector(B.F, -0.15);   // pliegue del codo hacia dentro: palma hacia el arco
      // codo de tensar: como en un arquero real, sale por detrás de la
      // espalda a la altura de la flecha (vista cenital: codo, mano y arco
      // en línea), nunca levantado por encima de la cabeza
      // codo de tensar: detrás del hombro en la línea de la flecha, a su
      // altura y apenas hacia la espalda (vista cenital: arco, hombros y
      // codo alineados, como en la referencia)
      B.t.set(0, 1, 0).cross(B.F).normalize();             // lateral
      B.poleR.copy(B.F).multiplyScalar(-0.2).addScaledVector(B.t, 0.08 + 0.45 * (1 - Math.min(1, d)));
      B.poleR.y += 0.04 - 0.15 * (1 - Math.min(1, d));  // a media tensión el codo va por detrás, algo más bajo
      armIK(u.armL, B.H, B.poleL, aim);
      armIK(u.armR, B.R, B.poleR, aim);
      u.armL.hand.rotation.set(0, 0, 0); u.armR.hand.rotation.set(0, 0, 0);
    }
  }

  // arco: orientación en mundo (palas verticales, mirando al frente; en
  // reposo, apuntando al suelo)
  if (p.weapon === 'bow' && u.weapons.bow?.userData.inner) {
    const aim = Math.min(1, (p.draw || 0) * 3);
    const inner = u.weapons.bow.userData.inner;
    g.updateMatrixWorld(true);
    g.getWorldQuaternion(_qA);
    _qB.setFromAxisAngle(_AY, Math.PI); _qA.multiply(_qB);
    _qB.setFromAxisAngle(_AX, (p.pitch || 0) * aim - 0.95 * (1 - aim)); _qA.multiply(_qB);
    _qB.setFromAxisAngle(_AZ, -0.12 * aim); _qA.multiply(_qB);   // ligera inclinación del arquero
    u.weapons.bow.getWorldQuaternion(_qC);
    inner.quaternion.copy(_qC.invert().multiply(_qA));
  }

  // golpes de cuerpo entero
  const base = { rSx: u.armR.sh.rotation.x, rSz: u.armR.sh.rotation.z, rEl: u.armR.elbow.rotation.x,
    lSx: u.armL.sh.rotation.x, lSz: u.armL.sh.rotation.z, lEl: u.armL.elbow.rotation.x,
    spY: u.spine.rotation.y, spX: u.spine.rotation.x, hipY: u.hips.rotation.y, hd: 0 };
  const q = attackPose(p, base);
  if (q) {
    u.hips.rotation.y = q.hipY;
    u.spine.rotation.set(q.spX, q.spY - q.hipY * 0.3, q.spZ);
    u.head.rotation.y = q.hd - q.spY * 0.6;   // la mirada se queda en el objetivo
    u.armR.sh.rotation.set(q.rSx, q.rSy, q.rSz);
    u.armR.elbow.rotation.x = q.rEl;
    u.armR.hand.rotation.set(q.rWx, 0, q.rWz);
    u.armL.sh.rotation.set(q.lSx, 0, q.lSz);
    u.armL.elbow.rotation.x = q.lEl;
    // paso al frente con la izquierda, la derecha empuja; el peso baja
    u.legL.hip.rotation.x = -0.55 * q.step; u.legL.knee.rotation.x = 0.15 + 0.45 * q.step;
    u.legR.hip.rotation.x = 0.4 * q.step; u.legR.knee.rotation.x = 0.1 + 0.25 * q.step;
    u.legL.ankle.rotation.x = -(u.legL.hip.rotation.x + u.legL.knee.rotation.x) * 0.9;
    u.legR.ankle.rotation.x = -(u.legR.hip.rotation.x + u.legR.knee.rotation.x) * 0.6;
    u.hips.position.y -= q.drop;
    u.hips.position.z = 0.12 * q.step;
    if (sp) sp.position.z = -q.ext;          // la lanza corre por la mano
  }
  // lanza: la muñeca compensa el brazo para que la lanza vaya siempre
  // horizontal hacia delante (como se sujeta de verdad), salvo el barrido
  if (p.weapon === 'spear') {
    // orientación deseada en mundo = la del cuerpo (caderas) inclinada un pelo
    // hacia abajo; la mano se pone como (padre)⁻¹ · deseada
    const sweep = q && atkPhase(p)?.anim === 'sweep';
    g.updateMatrixWorld(true);
    u.hips.getWorldQuaternion(_qA);
    _qB.setFromAxisAngle(_AX, sweep ? 0.3 : 0.1);
    _qA.multiply(_qB);
    if (sweep) { _qB.setFromAxisAngle(_AY, q.spY * 0.6); _qA.premultiply(_qB); }
    u.armR.elbow.getWorldQuaternion(_qC);
    u.armR.hand.quaternion.copy(_qC.invert().multiply(_qA));
  }
  // esquiva: el cuerpo se agacha y se inclina hacia el lado
  if (p.dodge) {
    const k = Math.sin(Math.min(1, p.dodge.t / 0.32) * Math.PI);
    u.spine.rotation.z = -(p.dodge.side || 0) * 0.4 * k;
    u.spine.rotation.x = 0.35 * k;
    u.hips.position.y -= 0.18 * k;
  }
  // golpe recibido: sacudida hacia atrás
  if (p.hitT > 0) {
    const k = p.hitT / 0.35;
    u.spine.rotation.x -= 0.35 * k;
    u.head.rotation.x -= 0.3 * k;
  }
}

/** v15: cambia la hoja del arma de filo (diseños de src/designs/espadas.js). */
export function setCharacterBlade(g, makeWeapon, bladeId, wear = 0) {
  const outer = g.userData.weapons?.machete;
  if (!outer) return null;
  for (const c of [...outer.children]) outer.remove(c);
  const w = makeWeapon('machete', { bladeId, wear });
  // M5A: en el personaje con esqueleto el arma cuelga del encaje de la mano
  // (src/grips.js) y no lleva giro propio; el cuerpo procedural, sí
  if (outer.userData.socketed) outer.userData.onBlade?.(bladeId); else w.rotation.x = 0.5;
  const box = new THREE.Box3().setFromObject(w);
  const tip = new THREE.Object3D(), baseM = new THREE.Object3D();
  tip.position.set(0, 0, box.min.z); baseM.position.set(0, 0, box.min.z * 0.3);
  w.add(tip, baseM);
  outer.userData.trail = { tip, base: baseM };
  outer.add(w);
  w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return w;
}

/** M6A: cambia el escudo del antebrazo izquierdo (null = sin escudo). */
export function setCharacterShield(g, makeWeapon, shieldId, wear = 0) {
  const outer = g.userData.shield;
  if (!outer) return null;
  for (const c of [...outer.children]) outer.remove(c);
  if (!shieldId) return null;
  const w = makeWeapon('shield', { shieldId, wear });
  outer.add(w);
  w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return w;
}

/** v15: cambia el arco que lleva el personaje (diseños de src/designs). */
export function setCharacterBow(g, makeWeapon, bowId, wear = 0) {
  const outer = g.userData.weapons?.bow;
  if (!outer) return null;
  const old = outer.userData.inner;
  const w = makeWeapon('bow', { bowId, wear });
  if (old) outer.remove(old);
  outer.add(w);
  outer.userData.inner = w;
  w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return w;
}

/** Puntas del arma en mundo (para la estela): devuelve false si no hay. */
export function weaponTrailPoints(g, kind, outTip, outBase) {
  const w = g.userData.weapons?.[kind];
  const m = w && w.userData.trail;
  if (!m || !w.visible) return false;
  m.tip.getWorldPosition(outTip);
  m.base.getWorldPosition(outBase);
  return true;
}
