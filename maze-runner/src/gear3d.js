import { kit07 } from './designs/buril07.js';
import { patina } from './patina06.js';
/* =============================================================
   Maze Runner Mobile — Equipo y vestuario en 3D (v13)

   · Armaduras que se VEN al equiparlas: casco de chatarra remachado,
     chaleco de cuero con cordones, peto de caparazón de Griever con
     hombreras, y brazales de cuero con correas.
   · Vestuario de Los Primeros: sombrero vaquero y guardapolvo de Silas,
     bata de Mara con gafas y moño, delantal de herrero de Brann, chaleco
     y pañuelo de Teo… barbas, bigotes, bolsas y lo que llevan en la mano.
   · Puestos del mercado alrededor de la fogata y troncos para sentarse.

   Se combinan texturas horneadas y pintadas en canvas (sin
   modelos externos). Cualquier pieza se puede sustituir desde
   designs.js sin tocar este archivo.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { metalEnv } from './matlib.js';
import { DESIGNS, HELMET_MODELS, CHEST_MODELS, BOOT_MODELS, GLOVE_MODELS, PANTS_MODELS } from './designs.js';
import { ARMOR } from './camp.js';

export function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  return t;
}

const rnd = Math.random;
const noise = (g, w, h, n, col, sz = 1.5) => { for (let i = 0; i < n; i++) { g.fillStyle = col(); g.fillRect(rnd() * w, rnd() * h, sz, sz); } };

function leatherTex(base = '#5a3a20') {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { // arrugas y zonas gastadas
      const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const lite = rnd() < 0.5;
      gr.addColorStop(0, lite ? 'rgba(255,220,170,.12)' : 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    noise(g, w, h, 500, () => `rgba(0,0,0,${rnd() * 0.2})`, 1);
    // pespunte en los bordes
    g.strokeStyle = 'rgba(225,200,150,.55)'; g.lineWidth = 1.2; g.setLineDash([3, 3]);
    g.strokeRect(4, 4, w - 8, h - 8); g.setLineDash([]);
  });
}

function metalTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#6d6a63'; g.fillRect(0, 0, w, h);
    // placas soldadas, óxido y arañazos
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${90 + rnd() * 40},${85 + rnd() * 30},${75 + rnd() * 30},.6)`; g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 50, 14 + rnd() * 40); }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(120,58,22,.55)'); gr.addColorStop(1, 'rgba(120,58,22,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(230,230,225,.22)'; g.lineWidth = 0.7;
    for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 6); g.stroke(); }
    g.strokeStyle = 'rgba(30,25,20,.7)'; g.lineWidth = 2; // cordón de soldadura
    g.beginPath(); g.moveTo(0, h * 0.5); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * 0.5 + Math.sin(x) * 1.2); g.stroke();
  });
}

function chitinTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2c3128'); gr.addColorStop(0.5, '#3d4434'); gr.addColorStop(1, '#22261f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,170,120,.18)'; g.lineWidth = 1;
    for (let i = 0; i < 30; i++) { const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + rnd() * 4); g.stroke(); }
    noise(g, w, h, 400, () => `rgba(${rnd() < 0.5 ? '0,0,0' : '170,180,130'},${rnd() * 0.14})`, 1.5);
  });
}

function clothTex(base, stains = true) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`; g.fillRect(0, y, w, 1); }
    if (stains) for (let i = 0; i < 16; i++) {
      const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(90,70,45,.3)'); gr.addColorStop(1, 'rgba(90,70,45,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    noise(g, w, h, 300, () => `rgba(255,255,255,${rnd() * 0.05})`);
  });
}

let GM = null;
/** Materiales compartidos del equipo. */
export function gearMats() {
  if (GM) return GM;
  GM = {
    leather: new THREE.MeshStandardMaterial({ map: leatherTex(), roughness: 0.78 }),
    leatherDark: new THREE.MeshStandardMaterial({ map: leatherTex('#3a2414'), roughness: 0.75 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.7 }),
    buckle: new THREE.MeshStandardMaterial({ color: 0xb0a27a, metalness: 0.85, roughness: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ map: metalTex(), metalness: 0.55, roughness: 0.55 }),
    rivet: new THREE.MeshStandardMaterial({ color: 0x8d877a, metalness: 0.8, roughness: 0.35 }),
    chitin: new THREE.MeshStandardMaterial({ map: chitinTex(), metalness: 0.35, roughness: 0.38, color: 0xd8e0c8 }),
    spike: new THREE.MeshStandardMaterial({ color: 0x1c1f1a, metalness: 0.4, roughness: 0.3 }),
    felt: new THREE.MeshStandardMaterial({ map: clothTex('#5b4129', true), roughness: 0.95 }),
    hatband: new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.6 }),
    duster: new THREE.MeshStandardMaterial({ map: clothTex('#8a7656'), roughness: 0.95, side: THREE.DoubleSide }),
    labcoat: new THREE.MeshStandardMaterial({ map: clothTex('#d9d4c6'), roughness: 0.9, side: THREE.DoubleSide }),
    apron: new THREE.MeshStandardMaterial({ map: leatherTex('#4a2f1a'), roughness: 0.7, side: THREE.DoubleSide }),
    vestCloth: new THREE.MeshStandardMaterial({ map: clothTex('#8f6f3c'), roughness: 0.9, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe6ff, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.35 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x2a2018, metalness: 0.4, roughness: 0.4 }),
    tin: new THREE.MeshStandardMaterial({ color: 0x9a9890, metalness: 0.7, roughness: 0.35 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5634, roughness: 0.85 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x4c3420, roughness: 0.85 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xe8dcb8, roughness: 0.95, side: THREE.DoubleSide }),
    glassGreen: new THREE.MeshStandardMaterial({ color: 0x4f7a4a, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.8 }),
    glassAmber: new THREE.MeshStandardMaterial({ color: 0xb06a22, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.8 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3a3c, metalness: 0.8, roughness: 0.45 }),
    ember: new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.6 }),
  };
  for (const m of Object.values(GM)) if (m && m.isMaterial && m.metalness >= 0.4) metalEnv(m);   // M7C (§18)
  for (const m of [GM.strap, GM.hatband]) patina(THREE, m, 'curtido');
  for (const m of [GM.wood, GM.woodDark]) patina(THREE, m, 'fresno');
  return GM;
}

const kit = () => ({ canvasTex, M: gearMats() });

function tryDesign(group, key, ...args) {
  try {
    const f = DESIGNS?.[group]?.[key];
    if (typeof f === 'function') { const g = f(THREE, kit(), ...args); if (g && g.isObject3D) return g; }
  } catch (e) { console.warn('diseño externo falló:', group, key, e); }
  return null;
}

const m = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o;
};

/** Torso hueco con un perfil (radio por altura). phi=0 mira al frente (+Z). */
function shell(profile, mat, segs = 22, sz = 0.74, sx = 1.1, open = 0) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs, open, Math.PI * 2 - open * 2);
  const o = new THREE.Mesh(geo, mat);
  o.scale.set(sx, 1, sz);
  return o;
}

/* ============================================================ armaduras (3ª persona) */

/** Casco de chatarra: cúpula remachada, aro, protector nasal y barboquejo. */
function buildHelmet() {
  const M = gearMats(); const g = new THREE.Group();
  const dome = m(new THREE.SphereGeometry(0.128, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.metal, 0, 0.12, -0.004, 0.93, 1.02, 1.04);
  g.add(dome);
  const rim = m(new THREE.TorusGeometry(0.12, 0.011, 8, 30).rotateX(Math.PI / 2), M.metal, 0, 0.122, -0.004, 0.97, 1, 1.07);
  g.add(rim);
  // cresta soldada y remaches del aro
  g.add(m(new THREE.BoxGeometry(0.012, 0.03, 0.2), M.metal, 0, 0.245, -0.004));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    g.add(m(new THREE.SphereGeometry(0.007, 6, 5), M.rivet, Math.sin(a) * 0.117, 0.13, Math.cos(a) * 0.126 - 0.004));
  }
  const nasal = m(new THREE.BoxGeometry(0.018, 0.07, 0.01), M.metal, 0, 0.1, 0.127);
  g.add(nasal);
  // barboquejo de cuero
  const chin = m(new THREE.TorusGeometry(0.1, 0.007, 5, 18, Math.PI), M.strap, 0, 0.11, 0.0);
  chin.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(chin);
  return g;
}

/** Chaleco de cuero: cuerpo con cordones al frente, hombreras de tira y bolsillo. */
function buildVest() {
  const M = gearMats(); const g = new THREE.Group();
  const prof = [[0.142, 0.0], [0.15, 0.06], [0.152, 0.16], [0.176, 0.27], [0.188, 0.36], [0.172, 0.45], [0.12, 0.5]];
  g.add(shell(prof, M.leather, 24, 0.76, 1.12, 0.12));
  // cordones cruzados al frente
  for (let k = 0; k < 5; k++) {
    const y = 0.06 + k * 0.08;
    const lace = m(new THREE.BoxGeometry(0.06, 0.006, 0.006), M.strap, 0, y, 0.146 - k * 0.002);
    lace.rotation.z = k % 2 ? 0.5 : -0.5;
    g.add(lace);
  }
  // tiras sobre los hombros
  for (const s of [1, -1]) {
    const t = m(new THREE.TorusGeometry(0.13, 0.016, 5, 14, Math.PI), M.leatherDark, s * 0.13, 0.4, 0);
    t.rotation.set(0, Math.PI / 2, 0); t.scale.set(1, 0.55, 1.05);
    g.add(t);
  }
  g.add(m(new THREE.BoxGeometry(0.07, 0.06, 0.02), M.leatherDark, 0.1, 0.18, 0.135));
  g.add(m(new THREE.BoxGeometry(0.3, 0.035, 0.24), M.strap, 0, 0.02, 0)); // cinturón ancho
  g.add(m(new THREE.BoxGeometry(0.05, 0.04, 0.02), M.buckle, 0, 0.02, 0.122));
  return g;
}

/** Peto de caparazón de Griever: bandas solapadas sobre cuero, gorguera. */
function buildPlate() {
  const M = gearMats(); const g = new THREE.Group();
  g.add(shell([[0.148, 0.0], [0.155, 0.1], [0.18, 0.27], [0.19, 0.38], [0.15, 0.48]], M.leatherDark, 22, 0.78, 1.12));
  // cinco bandas de quitina, cada una un poco más ancha arriba (solapadas)
  for (let k = 0; k < 5; k++) {
    const y0 = 0.02 + k * 0.085, r0 = 0.158 + k * 0.009, r1 = r0 + 0.018;
    const band = shell([[r0, y0], [r1, y0 + 0.07], [r1 - 0.012, y0 + 0.095]], M.chitin, 22, 0.8, 1.12, 0.25);
    g.add(band);
  }
  // placa del esternón y gorguera
  g.add(m(new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.chitin, 0, 0.3, 0.06, 1.05, 1.1, 0.5));
  g.add(m(new THREE.TorusGeometry(0.07, 0.02, 8, 18).rotateX(Math.PI / 2), M.chitin, 0, 0.5, 0));
  for (let k = 0; k < 3; k++) g.add(m(new THREE.ConeGeometry(0.012, 0.05, 6).rotateX(Math.PI / 2), M.spike, -0.06 + k * 0.06, 0.34, 0.165));
  return g;
}

/** Hombrera de caparazón (va en el hombro, se mueve con el brazo). */
function buildPauldron(side) {
  const M = gearMats(); const g = new THREE.Group();
  const cap = m(new THREE.SphereGeometry(0.095, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.chitin, 0, -0.02, 0, 1.05, 0.85, 1.1);
  cap.rotation.z = -side * 0.35;
  g.add(cap);
  const lame = m(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.25), M.chitin, 0, -0.07, 0, 1.1, 0.8, 1.1);
  g.add(lame);
  for (let k = 0; k < 2; k++) {
    const sp = m(new THREE.ConeGeometry(0.012, 0.055, 6), M.spike, side * 0.04, 0.05, -0.02 + k * 0.045);
    sp.rotation.z = -side * 0.6; g.add(sp);
  }
  return g;
}

/** Brazal de cuero (antebrazo, pivote del codo; el antebrazo baja por -Y). */
function buildBracer(side) {
  const M = gearMats(); const g = new THREE.Group();
  const tube = m(new THREE.CylinderGeometry(0.056, 0.05, 0.15, 16, 1, true), M.leather, 0, -0.17, 0);
  tube.material = M.leather;
  g.add(tube);
  for (const y of [-0.115, -0.17, -0.225]) {
    g.add(m(new THREE.TorusGeometry(0.056 - (y + 0.115) * -0.04, 0.006, 5, 18).rotateX(Math.PI / 2), M.strap, 0, y, 0));
    g.add(m(new THREE.BoxGeometry(0.016, 0.012, 0.006), M.buckle, side * 0.05, y, 0.02));
  }
  return g;
}

/** v15: la armadura se construye al ponérsela (diseños de src/designs/*). */
export function attachArmor(u) {
  return { u, built: {} };
}

/** Construye un trozo de diseño con seguridad: si falla, null. */
function safeBuild(d, fn, ...args) {
  if (!d || typeof d[fn] !== 'function') return null;
  try { const g = d[fn](THREE, /_brann$|^(casco|peto)_cruel$/.test(d.id) ? kit07 : null, ...args); return g && g.isObject3D ? g : null; } catch (e) { console.warn('diseño', d.id, fn, e); return null; }
}

/** Crea y cuelga del personaje las piezas visibles de la armadura `id`. */
function buildArmorPieces(u, id) {
  const a = ARMOR[id]; const out = [];
  if (!a) return out;
  const put = (parent, o, y = 0) => { if (!o || !parent) return; o.position.y += y; parent.add(o); out.push(o); };
  const arms = [[u.armL, 1], [u.armR, -1]], legs = [[u.legL, 1], [u.legR, -1]];
  switch (a.slot) {
    case 'head': {
      const h = safeBuild(HELMET_MODELS[a.design], 'build');
      if (h) { h.scale.set(0.94, 1, 0.97); put(u.head, h, -0.012); } else put(u.head, tryDesign('armor', 'helmet') || buildHelmet());
      break;
    }
    case 'torso': {
      const d = CHEST_MODELS[a.design];
      const c = safeBuild(d, 'build');
      if (c) {
        // El patrón de los tres sobrevestes sigue la base de la cintura.
        // Elevar el canesú hasta la clavícula sin desplazar el cinturón ni los anclajes.
        const fitted=u.actor && ['peto_guerrero','peto_explorador','peto_hueso','peto_brann','peto_cruel'].includes(a.design);
        if(fitted) c.scale.set(1.026, ['peto_brann','peto_cruel'].includes(a.design)?1.02:1.112, 1.093);
        put(u.spine, c, fitted ? 0.006 : -0.02);
        for (const [arm, side] of arms) put(arm.sh, safeBuild(d, 'buildPauldron', side));
      } else {
        const legacy = id === 'vest' ? buildVest() : buildPlate();
        put(u.spine, legacy, 0.01);
        if (id !== 'vest') for (const [arm, side] of arms) put(arm.sh, buildPauldron(side), 0.01);
      }
      break;
    }
    case 'arms': for (const [arm, side] of arms) put(arm.elbow, tryDesign('armor', 'bracers', side) || buildBracer(side)); break;
    case 'hands': for (const [arm, side] of arms) put(arm.hand, safeBuild(GLOVE_MODELS[a.design], 'build', side)); break;
    case 'feet': for (const [leg, side] of legs) put(leg.ankle, safeBuild(BOOT_MODELS[a.design], 'build', side)); break;
    case 'legs': {
      const d = PANTS_MODELS[a.design];
      put(u.hips, safeBuild(d, 'buildBelt'));
      for (const [leg, side] of legs) { put(leg.hip, safeBuild(d, 'buildThigh', side)); put(leg.knee, safeBuild(d, 'buildShin', side)); }
      break;
    }
    default: break;
  }
  for (const o of out) o.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = false; } });
  return out;
}

/** Muestra lo que lleva puesto (p.armor = {head, torso, arms, hands, legs, feet}). */
export function syncArmor(pieces, armor) {
  if (!pieces) return;
  const want = new Set(Object.values(armor || {}).filter(Boolean));
  for (const id of want) if (!pieces.built[id]) pieces.built[id] = buildArmorPieces(pieces.u, id);
  for (const [id, list] of Object.entries(pieces.built)) { const on = want.has(id); for (const o of list) o.visible = on; }
}

/* ============================================================ vestuario de los Primeros */

function cowboyHat(color) {
  const M = gearMats(); const g = new THREE.Group();
  const felt = M.felt.clone(); if (color) felt.color.set(color);
  // ala: disco con los lados levantados y el frente algo caído
  const brim = new THREE.CylinderGeometry(0.235, 0.235, 0.012, 36, 1);
  const bp = brim.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.11) continue;
    const side = Math.max(0, Math.abs(x) - 0.09);
    bp.setY(i, bp.getY(i) + side * side * 2.6 - Math.max(0, z - 0.08) ** 2 * 0.9);
  }
  brim.computeVertexNormals();
  g.add(m(brim, felt, 0, 0.195, 0));
  // copa con la hendidura de los sombreros del oeste
  const crown = new THREE.CylinderGeometry(0.098, 0.118, 0.13, 22, 3);
  const cp = crown.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    if (cp.getY(i) > 0.06) { const x = cp.getX(i); cp.setY(i, cp.getY(i) - 0.03 * (1 - Math.min(1, Math.abs(x) / 0.05))); cp.setZ(i, cp.getZ(i) * 0.92); }
  }
  crown.computeVertexNormals();
  g.add(m(crown, felt, 0, 0.26, -0.005, 0.95, 1, 1.05));
  g.add(m(new THREE.CylinderGeometry(0.119, 0.12, 0.024, 22, 1, true), M.hatband, 0, 0.215, -0.005, 0.95, 1, 1.05));
  return g;
}

function bandana(color) {
  const M = gearMats(); const g = new THREE.Group();
  const cloth = M.felt.clone(); cloth.map = null; cloth.color.set(color || 0x2f5a6a); cloth.roughness = 0.9;
  g.add(m(new THREE.SphereGeometry(0.122, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cloth, 0, 0.125, -0.008, 0.93, 1.05, 1.05));
  g.add(m(new THREE.TorusGeometry(0.112, 0.012, 6, 24).rotateX(Math.PI / 2 - 0.15), cloth, 0, 0.165, -0.01, 0.93, 1, 1.05));
  const knot = m(new THREE.ConeGeometry(0.025, 0.08, 5), cloth, 0, 0.13, -0.13);
  knot.rotation.x = -2.4; g.add(knot);
  return g;
}

function beard(kind, color, female) {
  if (!kind || female) return null;
  const mat = new THREE.MeshStandardMaterial({ color: color || 0x2b2219, roughness: 0.95 });
  const g = new THREE.Group();
  if (kind === 'stubble') {
    const st = new THREE.MeshStandardMaterial({ color: color || 0x2b2219, roughness: 1, transparent: true, opacity: 0.38 });
    g.add(m(new THREE.SphereGeometry(0.088, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), st, 0, 0.07, 0.024, 0.94, 0.9, 1));
    return g;
  }
  // barba poblada: volumen bajo la mandíbula + patillas + bigote
  const bg = new THREE.SphereGeometry(0.09, 18, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65);
  const p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = 1 + 0.05 * Math.sin(p.getX(i) * 120) * Math.cos(p.getY(i) * 90);
    p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * 1.15, p.getZ(i) * n);
  }
  bg.computeVertexNormals();
  g.add(m(bg, mat, 0, 0.065, 0.03, 0.98, 1, 1.02));
  for (const s of [1, -1]) {
    const mu = m(new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), mat, s * 0.022, 0.07, 0.106);
    mu.rotation.z = s * 1.2; g.add(mu);
    const tip = m(new THREE.CapsuleGeometry(0.008, 0.03, 4, 8), mat, s * 0.045, 0.05, 0.1);
    tip.rotation.z = s * 0.25; g.add(tip);
  }
  return g;
}

function glasses() {
  const M = gearMats(); const g = new THREE.Group();
  for (const s of [1, -1]) {
    g.add(m(new THREE.TorusGeometry(0.021, 0.0032, 6, 18), M.frame, s * 0.038, 0.122, 0.112));
    g.add(m(new THREE.CircleGeometry(0.02, 14), M.glass, s * 0.038, 0.122, 0.113));
    const arm = m(new THREE.BoxGeometry(0.003, 0.003, 0.1), M.frame, s * 0.06, 0.124, 0.065);
    arm.rotation.y = s * 0.12; g.add(arm);
  }
  g.add(m(new THREE.BoxGeometry(0.03, 0.003, 0.003), M.frame, 0, 0.126, 0.113));
  return g;
}

/** Pieza de abrigo largo (guardapolvo, bata) que cuelga de la cadera. */
function coatSkirt(mat, len, flare) {
  const prof = [[0.16, 0], [0.17 + flare * 0.3, -len * 0.4], [0.18 + flare, -len]];
  return shell(prof.map(([r, y]) => [r, y]), mat, 24, 0.8, 1.08, 0.32);
}

/** Viste a un personaje de los Primeros. u = userData del cuerpo. */
export function dressCharacter(u, look) {
  const M = gearMats();
  const extra = { props: {} };
  const ext = tryDesign('outfits', look.id || '');
  if (ext) u.spine.add(ext);
  // sombreros
  if (look.hat === 'cowboy') { const h = cowboyHat(look.hatColor); h.name='ala05'; u.head.add(h); }
  if (look.hat === 'bandana') {const h=bandana(look.hatColor);h.name='panuelo05';u.head.add(h);}
  const b = beard(look.beard, look.beardColor, look.female);
  if (b) u.head.add(b);
  if (look.glasses) { const frame = glasses(); frame.name='montura05'; u.head.add(frame); }
  // pelo: largo (Silas), moño (Mara)
  const hairMat = u.hairMat;
  if (look.hairStyle === 'long') u.head.add(m(new THREE.CapsuleGeometry(0.075, 0.08, 4, 12), hairMat, 0, 0.03, -0.075, 1.3, 1, 0.7));
  if (look.hairStyle === 'bun') {
    u.head.add(m(new THREE.SphereGeometry(0.048, 14, 10), hairMat, 0, 0.2, -0.085));
    u.head.add(m(new THREE.CylinderGeometry(0.003, 0.003, 0.11, 5), M.wood, 0.0, 0.21, -0.09).rotateZ(1.2));
  }
  // ropa
  if (look.coat === 'duster' || look.coat === 'labcoat') {
    const mat = look.coat === 'duster' ? M.duster : M.labcoat;
    const len = look.coat === 'duster' ? 0.62 : 0.42;
    const upper = shell([[0.15, 0.0], [0.155, 0.12], [0.185, 0.28], [0.195, 0.38], [0.17, 0.47], [0.09, 0.53]], mat, 24, 0.76, 1.1, 0.16);
    u.spine.add(upper);
    // solapas
    for (const s of [1, -1]) {
      const lap = m(new THREE.BoxGeometry(0.06, 0.2, 0.012), mat, s * 0.06, 0.38, 0.135);
      lap.rotation.set(-0.15, 0, s * 0.35); u.spine.add(lap);
    }
    const skirt = coatSkirt(mat, len, look.coat === 'duster' ? 0.09 : 0.03);
    skirt.position.y = -0.02; u.hips.add(skirt);
    extra.skirt = skirt;
    if (look.coat === 'labcoat') { // bolsillo con bolígrafo y una mancha de sangre vieja
      u.spine.add(m(new THREE.BoxGeometry(0.06, 0.05, 0.01), mat, -0.1, 0.33, 0.155));
      u.spine.add(m(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), M.frame, -0.09, 0.37, 0.16));
    }
  }
  if (look.coat === 'apron') {
    const ap = new THREE.PlaneGeometry(0.34, 0.86, 4, 8);
    const pp = ap.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i); pp.setZ(i, -x * x * 1.6); }
    ap.computeVertexNormals();
    u.spine.add(m(ap, M.apron, 0, 0.0, 0.17));
    u.spine.add(m(new THREE.TorusGeometry(0.1, 0.01, 5, 16, Math.PI), M.strap, 0, 0.44, 0.05).rotateX(-0.2));
    u.spine.add(m(new THREE.BoxGeometry(0.36, 0.03, 0.26), M.strap, 0, 0.12, 0.0));
  }
  if (look.coat === 'vest') {
    u.spine.add(shell([[0.142, 0.02], [0.15, 0.12], [0.178, 0.27], [0.188, 0.37], [0.165, 0.46]], M.vestCloth, 22, 0.76, 1.12, 0.3));
    for (const s of [1, -1]) u.spine.add(m(new THREE.BoxGeometry(0.06, 0.06, 0.02), M.vestCloth, s * 0.09, 0.2, 0.135));
    u.spine.add(m(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 6), M.wood, 0.11, 0.62 - 0.0, 0.03).rotateZ(1.3)); // lápiz en la oreja
  }
  if (look.scarf) {
    const sc = new THREE.MeshStandardMaterial({ map: clothTex('#ffffff', false), color: look.scarf, roughness: 0.9 });
    u.spine.add(m(new THREE.TorusGeometry(0.07, 0.026, 8, 18).rotateX(Math.PI / 2), sc, 0, 0.53, 0.0));
    const tri = m(new THREE.ConeGeometry(0.07, 0.12, 3), sc, 0, 0.46, 0.1);
    tri.rotation.set(Math.PI + 0.25, 0, 0); u.spine.add(tri);
  }
  if (look.bag === 'satchel') {
    u.hips.add(m(new THREE.BoxGeometry(0.2, 0.16, 0.08), M.leather, 0.2, 0.02, 0.03));
    const strap = m(new THREE.TorusGeometry(0.26, 0.012, 5, 24, Math.PI), M.strap, 0.02, 0.3, 0.0);
    strap.rotation.set(0, Math.PI / 2, 0.75);
    if (u.kind === 'mara') { strap.position.set(-0.109, 0.268, 0.002); strap.scale.set(0.82, 0.86, 1); }
    u.spine.add(strap);
  }
  if (look.bag === 'mapcase') {
    const tube = m(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 12), M.leatherDark, 0.02, 0.28, -0.2);
    tube.rotation.z = 0.7; u.spine.add(tube);
  }
  if (look.wraps) {
    for (const arm of [u.armL, u.armR]) arm.elbow.add(m(new THREE.CylinderGeometry(0.052, 0.046, 0.09, 12), M.felt, 0, -0.2, 0));
  }
  // lo que llevan en la mano (sólo trabajando) y la jarra (en la fogata)
  const mug = new THREE.Group();
  mug.add(m(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 12), M.tin, 0, 0, 0));
  mug.add(m(new THREE.TorusGeometry(0.025, 0.007, 5, 10), M.tin, 0.04, 0, 0).rotateY(Math.PI / 2));
  mug.position.set(0, -0.1, 0.05); mug.visible = false;
  u.armL.hand.add(mug); extra.props.mug = mug;
  const tool = new THREE.Group();
  if (look.prop === 'hammer') {
    tool.add(m(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 8), M.wood, 0, 0, 0.0));
    tool.add(m(new THREE.BoxGeometry(0.06, 0.06, 0.13), M.iron, 0, 0.16, 0.0));
    tool.rotation.x = Math.PI / 2; tool.position.set(0, -0.08, 0.04);
  } else if (look.prop === 'whittle') {
    tool.add(m(new THREE.CylinderGeometry(0.008, 0.01, 0.3, 6), M.wood, 0, 0, 0));
    tool.rotation.x = Math.PI / 2; tool.position.set(0, -0.08, 0.06);
  } else if (look.prop === 'mortar') {
    tool.add(m(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 8), M.woodDark, 0, 0, 0));
    tool.position.set(0, -0.12, 0.05);
  } else if (look.prop === 'map') {
    const paper = m(new THREE.PlaneGeometry(0.32, 0.24), M.paper, 0, 0, 0);
    paper.rotation.x = -1.2; tool.add(paper);
    tool.position.set(-0.08, -0.12, 0.06);
  }
  tool.visible = false;
  u.armR.hand.add(tool); extra.props.tool = tool;
  return extra;
}

/* ============================================================ puestos y troncos */

function awning(color) {
  return canvasTex(64, 64, (g, w, h) => {
    for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#d8cdb4' : color; g.fillRect(x, 0, 16, h); }
    noise(g, w, h, 300, () => `rgba(60,40,20,${rnd() * 0.25})`, 2);
  });
}

/** Un puesto: mesa con mercancía según el oficio y toldo a rayas. */
export function buildStall(st, color) {
  const M = gearMats(); const g = new THREE.Group();
  g.position.set(st.x, 0, st.y);
  // +Z local = lado del vendedor (lejos del fuego); -Z = clientes
  g.rotation.y = -st.face - Math.PI / 2;
  const top = st.mat ? null : m(new THREE.BoxGeometry(1.9, 0.07, 0.85), M.wood, 0, 0.82, 0);
  if (top) {
    g.add(top);
    for (const [x, z] of [[-0.85, -0.35], [0.85, -0.35], [-0.85, 0.35], [0.85, 0.35]]) g.add(m(new THREE.BoxGeometry(0.07, 0.82, 0.07), M.woodDark, x, 0.41, z));
    g.add(m(new THREE.BoxGeometry(1.85, 0.05, 0.6), M.woodDark, 0, 0.25, 0)); // balda
  } else {
    g.add(m(new THREE.BoxGeometry(1.8, 0.02, 1.2), M.felt, 0, 0.01, 0)); // manta
    g.add(m(new THREE.BoxGeometry(0.5, 0.4, 0.4), M.woodDark, 0.7, 0.2, 0.3));
    g.add(m(new THREE.BoxGeometry(0.4, 0.3, 0.35), M.wood, -0.75, 0.15, 0.35));
  }
  const y0 = st.mat ? 0.03 : 0.86;
  if (st.id === 'silas') { // flechas en un cubo, arcos y una lanza en un soporte
    g.add(m(new THREE.CylinderGeometry(0.1, 0.09, 0.22, 12), M.leather, -0.6, y0 + 0.11, 0));
    for (let k = 0; k < 7; k++) g.add(m(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4), M.wood, -0.6 + (k % 3 - 1) * 0.03, y0 + 0.35, (k / 7 - 0.5) * 0.1).rotateZ((k - 3) * 0.04));
    const bow = m(new THREE.TorusGeometry(0.42, 0.012, 5, 24, Math.PI * 0.85), M.woodDark, 0.2, y0 + 0.03, 0);
    bow.rotation.set(-Math.PI / 2, 0, 0.3); g.add(bow);
    g.add(m(new THREE.BoxGeometry(0.4, 0.04, 0.08), M.iron, 0.55, y0 + 0.02, 0.2));
    const sp = m(new THREE.CylinderGeometry(0.015, 0.015, 2.1, 6), M.wood, 1.05, 1.05, -0.25); sp.rotation.z = 0.12; g.add(sp);
  } else if (st.id === 'mara') { // frascos, vendas y un mortero
    const cols = [M.glassGreen, M.glassAmber, M.glassGreen, M.glassAmber, M.glass];
    for (let k = 0; k < 7; k++) g.add(m(new THREE.CylinderGeometry(0.035, 0.04, 0.12 + (k % 3) * 0.04, 10), cols[k % cols.length], -0.7 + k * 0.13, y0 + 0.07, -0.15 + (k % 2) * 0.12));
    g.add(m(new THREE.CylinderGeometry(0.09, 0.07, 0.09, 14), M.woodDark, 0.5, y0 + 0.045, 0.05));
    for (let k = 0; k < 3; k++) g.add(m(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12).rotateZ(Math.PI / 2), M.paper, 0.15 + k * 0.12, y0 + 0.05, 0.2));
  } else if (st.id === 'brann') { // yunque, brasas y un peto en su soporte
    g.add(m(new THREE.BoxGeometry(0.4, 0.14, 0.2), M.iron, -0.4, y0 + 0.07, 0));
    g.add(m(new THREE.ConeGeometry(0.08, 0.2, 4).rotateZ(Math.PI / 2), M.iron, -0.12, y0 + 0.1, 0));
    g.add(m(new THREE.BoxGeometry(0.3, 0.06, 0.3), M.ember, 0.45, y0 + 0.03, 0.05));
    const stand = new THREE.Group();
    stand.add(m(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), M.woodDark, 0, 0.65, 0));
    const pl = buildPlate(); pl.position.y = 0.95; pl.scale.setScalar(1.05); stand.add(pl);
    stand.position.set(1.35, 0, 0.1); g.add(stand);
  } else if (st.id === 'teo') { // mapas extendidos, una brújula y un farol
    for (let k = 0; k < 3; k++) { const p = m(new THREE.PlaneGeometry(0.55, 0.4), M.paper, -0.5 + k * 0.45, y0 + 0.01 + k * 0.003, (k % 2) * 0.1); p.rotation.set(-Math.PI / 2, 0, (k - 1) * 0.2); g.add(p); }
    g.add(m(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), M.buckle, 0.65, y0 + 0.01, -0.15));
    g.add(m(new THREE.CylinderGeometry(0.06, 0.07, 0.18, 8), M.glassAmber, 0.75, y0 + 0.09, 0.2));
  }
  // Toldo y estructura compartida en memoriaDelArea.carpentry.
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Troncos para sentarse alrededor de la fogata. */
export function buildSeats(seats, fire) {
  const M = gearMats(); const g = new THREE.Group();
  for (const s of seats) {
    const log = m(new THREE.CylinderGeometry(0.2, 0.22, 1.2, 10), M.woodDark, s.x, 0.2, s.y);
    const a = Math.atan2(s.y - fire.y, s.x - fire.x);
    log.rotation.set(Math.PI / 2, 0, 0);
    log.rotation.y = 0; log.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -a);
    log.castShadow = true; log.receiveShadow = true;
    g.add(log);
  }
  return g;
}

/** Mochila y tiendas (src/thumbs.js): la pieza de armadura `id` suelta, para su
    miniatura. Mismos diseños que en el personaje; colocación aproximada. */
export function armorShowcase(id) {
  const a = ARMOR[id];
  if (!a) return null;
  const g = new THREE.Group();
  const add = (o, x = 0, y = 0, z = 0) => { if (o) { o.position.set(x, y, z); g.add(o); } };
  switch (a.slot) {
    case 'head': add(safeBuild(HELMET_MODELS[a.design], 'build') || tryDesign('armor', 'helmet') || buildHelmet()); break;
    case 'torso': {
      const d = CHEST_MODELS[a.design], c = safeBuild(d, 'build');
      if (c) { add(c); add(safeBuild(d, 'buildPauldron', 1), 0.2, 0.17); add(safeBuild(d, 'buildPauldron', -1), -0.2, 0.17); }
      else add(id === 'vest' ? buildVest() : buildPlate());
      break;
    }
    case 'arms': add(tryDesign('armor', 'bracers', 1) || buildBracer(1), 0.07); add(tryDesign('armor', 'bracers', -1) || buildBracer(-1), -0.07); break;
    case 'hands': add(safeBuild(GLOVE_MODELS[a.design], 'build', 1), 0.07); add(safeBuild(GLOVE_MODELS[a.design], 'build', -1), -0.07); break;
    case 'feet': add(safeBuild(BOOT_MODELS[a.design], 'build', 1), 0.09); add(safeBuild(BOOT_MODELS[a.design], 'build', -1), -0.09); break;
    case 'legs': {
      const d = PANTS_MODELS[a.design];
      add(safeBuild(d, 'buildBelt'), 0, 0.02);
      for (const s of [1, -1]) { add(safeBuild(d, 'buildThigh', s), s * 0.09, -0.05); add(safeBuild(d, 'buildShin', s), s * 0.09, -0.45); }
      break;
    }
    default: break;
  }
  return g.children.length ? g : null;
}
