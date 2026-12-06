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
  };
}

const capV = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, Math.max(0.001, len), 5, seg);
const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
};
const pivot = (x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); return o; };

export function buildCharacter(makeWeapon, opts = {}) {
  const M = materials();
  if (opts.shirt) M.shirt.color.set(opts.shirt);
  if (opts.pants) M.pants.color.set(opts.pants);
  if (opts.skin) M.skin.color.set(opts.skin);
  if (opts.hair) M.hair.color.set(opts.hair);
  const g = new THREE.Group();

  // ---------- cadera y piernas
  const hips = pivot(0, 0.95, 0);
  g.add(hips);
  hips.add(mesh(capV(0.12, 0.13).rotateZ(Math.PI / 2), M.pants, 0, -0.03, 0, 1, 1, 0.78));
  const mkLeg = (side) => {
    const hip = pivot(side * 0.1, -0.05, 0);
    hip.add(mesh(capV(0.08, 0.28), M.pants, 0, -0.2, 0, 1, 1, 1.02));
    // bolsillo cargo lateral
    hip.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.1), M.pants, side * 0.08, -0.25, 0));
    const knee = pivot(0, -0.42, 0);
    hip.add(knee);
    knee.add(mesh(capV(0.064, 0.28), M.pants, 0, -0.19, 0));
    // bota: caña + pie redondeado + suela
    knee.add(mesh(new THREE.CylinderGeometry(0.07, 0.068, 0.15, 12), M.boot, 0, -0.36, 0));
    const ankle = pivot(0, -0.42, 0);
    knee.add(ankle);
    ankle.add(mesh(capV(0.055, 0.15).rotateX(Math.PI / 2), M.boot, 0, -0.005, 0.05, 1.2, 1, 1));
    ankle.add(mesh(new THREE.BoxGeometry(0.13, 0.03, 0.27), M.sole, 0, -0.055, 0.05));
    return { hip, knee, ankle };
  };
  const legL = mkLeg(1), legR = mkLeg(-1);
  hips.add(legL.hip, legR.hip);

  // ---------- torso
  const spine = pivot(0, 0.02, 0);
  hips.add(spine);
  spine.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16), M.belt, 0, 0.0, 0, 1, 1, 0.75));
  spine.add(mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), M.buckle, 0, 0.0, 0.105));
  spine.add(mesh(capV(0.13, 0.1), M.shirt, 0, 0.13, 0, 1.05, 1, 0.74));
  const chest = mesh(capV(0.16, 0.1), M.shirt, 0, 0.34, 0, 1.15, 1, 0.7);
  spine.add(chest);
  // hombros redondeados
  for (const s of [1, -1]) spine.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), M.shirt, s * 0.19, 0.45, 0, 1.1, 0.9, 1));
  // cuello del jersey y cuello
  spine.add(mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 14).rotateX(Math.PI / 2), M.shirt, 0, 0.53, 0.0));
  spine.add(mesh(new THREE.CylinderGeometry(0.047, 0.052, 0.1, 12), M.skin, 0, 0.57, 0));

  // ---------- cabeza
  const head = pivot(0, 0.63, 0.005);
  spine.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.112, 22, 18), M.skin, 0, 0.11, 0, 0.88, 1.08, 1));
  head.add(mesh(new THREE.SphereGeometry(0.085, 18, 14), M.skin, 0, 0.055, 0.022, 0.92, 0.82, 0.98)); // mandíbula
  for (const s of [1, -1]) {
    head.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), M.skin, s * 0.1, 0.1, -0.005, 0.35, 0.8, 0.6)); // orejas
    head.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), M.eyeW, s * 0.038, 0.122, 0.092, 1, 0.8, 0.6));
    head.add(mesh(new THREE.SphereGeometry(0.0085, 8, 6), M.eyeP, s * 0.038, 0.121, 0.101));
    const brow = mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), M.brow, s * 0.039, 0.148, 0.098);
    brow.rotation.z = s * -0.12;
    head.add(brow);
  }
  const nose = mesh(new THREE.ConeGeometry(0.016, 0.045, 8), M.skin, 0, 0.093, 0.112);
  nose.rotation.x = Math.PI / 2 + 0.35;
  head.add(nose);
  head.add(mesh(new THREE.BoxGeometry(0.036, 0.007, 0.01), M.lips, 0, 0.052, 0.1));
  // pelo corto y despeinado
  const hairGeo = new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4);
  const hp = hairGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const n = 1 + 0.06 * Math.sin(hp.getX(i) * 90) * Math.sin(hp.getZ(i) * 70);
    hp.setXYZ(i, hp.getX(i) * n, hp.getY(i) * n, hp.getZ(i) * n);
  }
  hairGeo.computeVertexNormals();
  const hairTop = mesh(hairGeo, M.hair, 0, 0.125, -0.008, 0.92, 1.05, 1.04);
  const hairBack = mesh(new THREE.SphereGeometry(0.11, 14, 10), M.hair, 0, 0.1, -0.05, 0.92, 0.95, 0.8); // nuca
  head.add(hairTop, hairBack);
  if (opts.hairStyle === 'bald') { hairTop.visible = false; hairBack.visible = false; }

  // ---------- brazos
  const sleeves = [];
  const shW = opts.female ? 0.2 : 0.22;
  const mkArm = (side) => {
    const sh = pivot(side * shW, 0.44, 0);
    const shortSl = mesh(capV(0.068, 0.08), opts.bareArms ? M.skin : M.shirt, 0, -0.07, 0); // manga corta
    sh.add(shortSl);
    const up = mesh(capV(0.054, 0.18), opts.longSleeves ? M.shirt : M.skin, 0, -0.16, 0);
    sh.add(up);
    const elbow = pivot(0, -0.29, 0);
    sh.add(elbow);
    const fore = mesh(capV(0.047, 0.19), opts.longSleeves ? M.shirt : M.skin, 0, -0.12, 0);
    elbow.add(fore);
    if (opts.longSleeves) sleeves.push(shortSl, up, fore);
    if (opts.bareArms) { up.scale.set(1.15, 1, 1.15); fore.scale.set(1.15, 1, 1.15); }
    const hand = pivot(0, -0.27, 0);
    elbow.add(hand);
    hand.add(mesh(capV(0.04, 0.045), M.skin, 0, -0.04, 0, 1, 1, 0.7));
    hand.add(mesh(capV(0.016, 0.03), M.skin, -side * 0.035, -0.035, 0.02));
    return { sh, elbow, hand };
  };
  const armL = mkArm(1), armR = mkArm(-1);
  spine.add(armL.sh, armR.sh);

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
    armR.hand.add(outer);
    weapons[kind] = outer;
  }

  if (opts.female) { chest.scale.set(1.05, 1, 0.74); for (const c of spine.children) if (c.geometry?.type === 'SphereGeometry' && Math.abs(c.position.x) > 0.15) c.position.x *= 0.9; }

  Object.assign(g.userData, { hips, spine, head, chest, legL, legR, armL, armR, bag, weapons, hairMat: M.hair, sleeves });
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

export function animateCharacter(g, p, t) {
  const u = g.userData;
  const walking = p.moving, run = p.running;
  const ph = walking ? p.bob : 0;
  const amp = walking ? (run ? 0.8 : 0.5) : 0;
  const s = Math.sin(ph), c = Math.cos(ph);

  // piernas: muslo adelante/atrás, rodilla que se dobla al recoger el pie
  const thighL = -s * amp, thighR = s * amp;
  u.legL.hip.rotation.x = thighL;
  u.legR.hip.rotation.x = thighR;
  u.legL.knee.rotation.x = walking ? Math.max(0, c) * (run ? 1.3 : 0.75) + 0.05 : 0.04;
  u.legR.knee.rotation.x = walking ? Math.max(0, -c) * (run ? 1.3 : 0.75) + 0.05 : 0.04;
  u.legL.ankle.rotation.x = -u.legL.knee.rotation.x * 0.35;
  u.legR.ankle.rotation.x = -u.legR.knee.rotation.x * 0.35;

  // brazos: balanceo contrario, codos más doblados al correr
  const elbowBase = run ? -1.25 : -0.3;
  u.armL.sh.rotation.set(s * amp * 0.9, 0, 0.08);
  u.armR.sh.rotation.set(-s * amp * 0.9, 0, -0.08);
  u.armL.elbow.rotation.x = elbowBase - (walking ? Math.max(0, s) * 0.3 : 0);
  u.armR.elbow.rotation.x = elbowBase - (walking ? Math.max(0, -s) * 0.3 : 0);

  // respiración, giro de torso al andar e inclinación al correr
  const breathe = Math.sin(t * 2.1) * 0.012;
  u.chest.scale.set(1.15 + breathe, 1 + breathe, 0.7 + breathe);
  u.spine.rotation.set(run ? 0.22 : walking ? 0.06 : 0, s * amp * 0.12, 0);
  u.head.rotation.set(run ? -0.15 : 0, -s * amp * 0.08, 0);
  const bob = walking ? Math.abs(c) * (run ? 0.07 : 0.035) : 0;
  u.hips.position.y = 0.95 - (walking ? 0.03 : 0) + bob;

  u.bag.visible = !!p.hasBackpack;
  if (u.armor) syncArmor(u.armor, p.armor);
  if (u.look) { animateNpc(g, p, t); return; }
  for (const [k, w] of Object.entries(u.weapons)) w.visible = p.weapon === k;
  // con arma: el brazo derecho la sostiene un poco adelantada
  if (p.weapon && p.weapon !== 'fists') {
    u.armR.sh.rotation.x = -0.35 - s * amp * 0.3;
    u.armR.elbow.rotation.x = -0.7;
  }

  // arco: brazo izquierdo extendido, el derecho tensa hacia la cara
  if (p.weapon === 'bow') {
    const d = p.draw || 0, aim = Math.min(1, d * 3);
    u.armL.sh.rotation.set(-1.45 * aim - 0.3 * (1 - aim), 0, 0.25 * aim);
    u.armL.elbow.rotation.x = -0.1 - 0.6 * (1 - aim);
    u.armR.sh.rotation.set(-1.4 * aim - 0.3 * (1 - aim), 0, -0.5 * aim);
    u.armR.elbow.rotation.x = -0.5 - 1.6 * d;
    u.spine.rotation.y = 0.45 * aim;
    u.head.rotation.y = -0.4 * aim;
  }

  // golpes por fases (preparación → impacto → recuperación)
  const aph = atkPhase(p);
  if (aph) {
    const kind = p.weapon || 'fists';
    // k: -0.35 (cargado) … 1 (impacto) … 0 (vuelta)
    const k = aph.ph === 'wind' ? -0.35 * (1 - (1 - aph.u) * (1 - aph.u)) : aph.ph === 'act' ? -0.35 + 1.35 * aph.u * aph.u : 1 - aph.u * aph.u * (3 - 2 * aph.u);
    const arc = Math.max(0, k);
    if (kind === 'machete') {
      const dirS = aph.anim === 'rise' ? -1 : 1;
      if (aph.anim === 'chop') {
        u.armR.sh.rotation.x = -2.7 + 2.5 * Math.max(0, k) - (k < 0 ? 0.0 : 0);
        u.armR.sh.rotation.z = -0.15;
        u.armR.elbow.rotation.x = -1.0 + 0.9 * arc;
        u.spine.rotation.x = 0.25 * arc;
      } else {
        u.armR.sh.rotation.x = dirS > 0 ? -2.4 + 2.4 * (k + 0.35) / 1.35 : -0.4 - 1.9 * (k + 0.35) / 1.35;
        u.armR.sh.rotation.z = -0.6 + 0.8 * (k + 0.35) / 1.35;
        u.armR.elbow.rotation.x = -0.9 + 0.8 * arc;
      }
      u.spine.rotation.y = 0.4 - 0.85 * (k + 0.35) / 1.35;
    } else if (kind === 'spear') {
      u.armR.sh.rotation.x = -1.25;
      u.armR.elbow.rotation.x = -1.4 + 1.35 * arc + 0.3 * Math.min(0, k);
      u.armL.sh.rotation.x = -1.2; u.armL.elbow.rotation.x = -0.9 + 0.65 * arc;
      if (aph.anim === 'sweep') { u.spine.rotation.y = 0.6 - 1.2 * (k + 0.35) / 1.35; }
      else u.spine.rotation.y = -0.3 * arc + 0.15 * Math.min(0, k) * -1;
      u.spine.rotation.x = 0.15 * arc;
    } else {
      const left = aph.anim === 'jab' || aph.anim === 'hook';
      const A = left ? u.armL : u.armR;
      A.sh.rotation.x = -1.5 * arc - 0.35;
      A.sh.rotation.z = aph.anim === 'hook' ? (left ? 1 : -1) * 0.9 * arc : 0;
      A.elbow.rotation.x = -1.7 + 1.55 * arc;
      const O = left ? u.armR : u.armL;
      O.sh.rotation.x = -0.9; O.elbow.rotation.x = -1.9; // guardia
      u.spine.rotation.y = (left ? 0.3 : -0.35) * arc;
    }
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
