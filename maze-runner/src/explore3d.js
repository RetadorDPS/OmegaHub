/* =============================================================
   Maze Runner — v17: lo que se ve de la exploración

   · Los Caídos: esqueletos sentados contra el muro, con la ropa
     hecha jirones y su mochila (Edda, con su bufanda azul y el
     martillo de su hermano).
   · Trampas de CRUEL: losas de dardos (con los agujeros en los dos
     muros), fosos tapados con ramas (abiertos: negro y pinchos) y
     la cuchilla-péndulo que barre el pasillo de muro a muro.
   · Escarabajos-cuchilla: cuerpo de metal, seis patas y un ojo rojo,
     corriendo por la cara de los muros.
   · Tiza: flechas blancas del corredor y la E azul de Edda.
   · El Muro de los Nombres del Área.

   Cada objeto se construye una vez y se rehace sólo si cambia su
   estado (saqueado, abierto, desmontado…). Sólo se muestra lo que
   está en tu piso y a menos de ~70 unidades.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { FL } from './world.js';
import { mergeByMaterial } from './body3d.js';

const VIEW = 70;

/* ------------------------------------------------------------ texturas */

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Tela vieja: trama, manchas y agujeros (alphaTest los recorta). */
function ragTexture(base, dark) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.05})`; g.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 3) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(x, 0, 1, H); }
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = 8 + Math.random() * 34;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, dark); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // agujeros y bajo deshilachado
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      const x = Math.random() * W, y = Math.random() * H * 0.9, r = 4 + Math.random() * 16;
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, rr = r * (0.55 + Math.random() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
    }
    for (let x = 0; x < W; x += 4) g.fillRect(x, H - 6 - Math.random() * 40, 3 + Math.random() * 3, 60);
  });
}

const TEX = {};
function textures() {
  if (TEX.ready) return TEX;
  TEX.ready = true;
  TEX.shirt = ragTexture('#6e6450', 'rgba(40,28,16,.55)');
  TEX.shirt2 = ragTexture('#4f5a4a', 'rgba(30,24,14,.55)');
  TEX.shirt3 = ragTexture('#7a6a58', 'rgba(60,30,18,.5)');
  TEX.pants = ragTexture('#3d3a33', 'rgba(20,16,10,.5)');
  TEX.scarf = ragTexture('#2c4f9e', 'rgba(10,20,50,.45)');
  TEX.canvas = canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = '#56603e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,230'},${Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.strokeStyle = 'rgba(30,24,14,.6)'; g.lineWidth = 2; g.strokeRect(8, 8, W - 16, H - 16);
  });
  // losa de presión: piedra más lisa y clara, con su junta
  TEX.plate = canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = '#5f5b53'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { const v = (Math.random() * 30) | 0; g.fillStyle = `rgba(${70 + v},${66 + v},${58 + v},.35)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.strokeStyle = 'rgba(20,16,12,.85)'; g.lineWidth = 5; g.strokeRect(3, 3, W - 6, H - 6);
    g.strokeStyle = 'rgba(255,250,235,.18)'; g.lineWidth = 1.5; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = 'rgba(30,24,18,.4)'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText('◇', W / 2, H / 2 + 8);
  });
  // ramas y hojas tapando el foso
  TEX.branches = canvasTex(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const gr = g.createRadialGradient(cx, cy, 20, cx, cy, W / 2);
    gr.addColorStop(0, 'rgba(46,38,26,1)'); gr.addColorStop(0.8, 'rgba(56,48,32,.92)'); gr.addColorStop(1, 'rgba(56,48,32,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, W / 2, 0, 7); g.fill();
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.283, r = Math.random() * W * 0.45, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const b = Math.random() * 6.283, l = 20 + Math.random() * 70;
      g.strokeStyle = `rgb(${70 + Math.random() * 40},${52 + Math.random() * 30},${30 + Math.random() * 20})`; g.lineWidth = 2 + Math.random() * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke();
    }
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * 6.283, r = Math.random() * W * 0.47, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.fillStyle = `rgba(${50 + Math.random() * 40},${52 + Math.random() * 40},${24 + Math.random() * 16},.85)`;
      g.beginPath(); g.ellipse(x, y, 3 + Math.random() * 5, 1.5 + Math.random() * 2.5, Math.random() * 3, 0, 7); g.fill();
    }
  });
  // el foso abierto: negro que se hunde
  TEX.hole = canvasTex(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(6,4,2,1)'); gr.addColorStop(0.86, 'rgba(40,30,18,.95)'); gr.addColorStop(1, 'rgba(60,46,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill();
  });
  // agujeros de los dardos en el muro
  TEX.dartHoles = canvasTex(256, 64, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) {
      const x = 22 + i * 42, y = 20 + (i % 3) * 12;
      const gr = g.createRadialGradient(x, y, 1, x, y, 9);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(10,8,6,.95)'); gr.addColorStop(1, 'rgba(40,30,20,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
      g.fillStyle = 'rgba(120,70,40,.35)'; g.fillRect(x - 2, y + 6, 4, 10); // churrete de óxido
    }
  });
  TEX.stain = canvasTex(128, 128, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = W / 2 + (Math.random() - 0.5) * 50, y = H / 2 + (Math.random() - 0.5) * 50, r = 14 + Math.random() * 30;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(28,18,10,.55)'); gr.addColorStop(1, 'rgba(28,18,10,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
  });
  TEX.note = canvasTex(128, 96, (g, W, H) => {
    g.fillStyle = '#d9ceb0'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,90,50,.25)'; for (let i = 0; i < 300; i++) g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    g.strokeStyle = 'rgba(30,50,110,.75)'; g.lineWidth = 1.6;
    for (let y = 16; y < H - 8; y += 10) { g.beginPath(); g.moveTo(10, y); for (let x = 10; x < W - 12; x += 6) g.lineTo(x, y + (Math.random() - 0.5) * 2.5); g.stroke(); }
    g.fillStyle = 'rgba(40,70,160,.9)'; g.font = 'bold 18px Georgia'; g.fillText('E', W - 22, H - 10);
  });
  // tiza: flecha blanca (corredor) y E + flecha azul (Edda)
  const chalk = (col, withE) => canvasTex(256, 160, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
    const rough = (x0, y0, x1, y1, w) => {
      for (let k = 0; k < 3; k++) {
        g.globalAlpha = 0.45 + Math.random() * 0.3; g.lineWidth = w * (0.7 + Math.random() * 0.5);
        g.beginPath(); g.moveTo(x0 + (Math.random() - 0.5) * 3, y0 + (Math.random() - 0.5) * 3); g.lineTo(x1 + (Math.random() - 0.5) * 3, y1 + (Math.random() - 0.5) * 3); g.stroke();
      }
    };
    const x0 = withE ? 92 : 24;
    rough(x0, 86, 228, 80, 12); rough(228, 80, 190, 44, 11); rough(228, 80, 192, 118, 11);
    if (withE) { rough(28, 34, 28, 128, 12); rough(28, 34, 72, 34, 11); rough(28, 80, 64, 80, 11); rough(28, 128, 72, 128, 11); }
    // polvo de tiza
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { g.globalAlpha = Math.random() * 0.6; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  });
  TEX.chalk = chalk('#f4f1e8', false);
  TEX.chalkEdda = chalk('#4f7fe0', true);
  TEX.glint = canvasTex(64, 64, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,220,150,.6)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  TEX.eye = canvasTex(64, 64, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,90,60,1)'); gr.addColorStop(0.3, 'rgba(255,30,10,.7)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  return TEX;
}

/* ------------------------------------------------------------ materiales */

const MAT = {};
function mats() {
  if (MAT.ready) return MAT;
  const T = textures();
  MAT.ready = true;
  MAT.bone = new THREE.MeshStandardMaterial({ color: 0xbcae8e, roughness: 0.86, metalness: 0 });
  MAT.boneDark = new THREE.MeshStandardMaterial({ color: 0xa89a7c, roughness: 0.9 });
  MAT.socket = new THREE.MeshBasicMaterial({ color: 0x0b0806 });
  const rag = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, alphaTest: 0.5, side: THREE.DoubleSide });
  MAT.shirts = [rag(T.shirt), rag(T.shirt2), rag(T.shirt3)];
  MAT.pants = rag(T.pants);
  MAT.scarf = rag(T.scarf);
  MAT.pack = new THREE.MeshStandardMaterial({ map: T.canvas, roughness: 0.92 });
  MAT.strap = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 });
  MAT.boot = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.62 });
  MAT.sole = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.9 });
  MAT.iron = new THREE.MeshStandardMaterial({ color: 0x5a5856, roughness: 0.45, metalness: 0.75 });
  MAT.rust = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.7, metalness: 0.55 });
  MAT.darkIron = new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.5, metalness: 0.8 });
  MAT.edge = new THREE.MeshStandardMaterial({ color: 0xb8b8b4, roughness: 0.2, metalness: 0.95 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.85 });
  MAT.plate = new THREE.MeshStandardMaterial({ map: T.plate, roughness: 0.6 });
  MAT.plateSpot = new THREE.MeshStandardMaterial({ map: T.plate, roughness: 0.6, emissive: 0x401008, emissiveIntensity: 0.5 });
  MAT.recess = new THREE.MeshBasicMaterial({ color: 0x0a0806 });
  MAT.branches = new THREE.MeshStandardMaterial({ map: T.branches, roughness: 0.95, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  MAT.hole = new THREE.MeshBasicMaterial({ map: T.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  MAT.dartHoles = new THREE.MeshBasicMaterial({ map: T.dartHoles, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  MAT.stain = new THREE.MeshBasicMaterial({ map: T.stain, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  MAT.note = new THREE.MeshStandardMaterial({ map: T.note, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  MAT.stone = new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 0.95 });
  MAT.chalk = new THREE.MeshBasicMaterial({ map: T.chalk, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: true });
  MAT.chalkEdda = new THREE.MeshBasicMaterial({ map: T.chalkEdda, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: true });
  MAT.glint = new THREE.SpriteMaterial({ map: T.glint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  MAT.beetle = new THREE.MeshStandardMaterial({ color: 0x2c2e30, roughness: 0.3, metalness: 0.85 });
  MAT.beetleBelly = new THREE.MeshStandardMaterial({ color: 0x4a4436, roughness: 0.55, metalness: 0.6 });
  MAT.beetleLeg = new THREE.MeshStandardMaterial({ color: 0x18191a, roughness: 0.4, metalness: 0.8 });
  MAT.eyeOn = new THREE.MeshStandardMaterial({ color: 0xff2a10, emissive: 0xff2010, emissiveIntensity: 2.2 });
  MAT.eyeOff = new THREE.MeshStandardMaterial({ color: 0x220806, roughness: 0.6 });
  MAT.eyeGlow = new THREE.SpriteMaterial({ map: T.eye, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  MAT.dart = new THREE.MeshStandardMaterial({ color: 0x8a8070, metalness: 0.7, roughness: 0.35 });
  MAT.stripe = new THREE.MeshStandardMaterial({ color: 0xb02818, roughness: 0.5, metalness: 0.4 });
  return MAT;
}

/* ------------------------------------------------------------ geometrías compartidas */

const GEO = {};
function geos() {
  if (GEO.ready) return GEO;
  GEO.ready = true;
  GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 7, 1);
  GEO.sph = new THREE.SphereGeometry(1, 14, 10);
  GEO.sphLo = new THREE.SphereGeometry(1, 8, 6);
  GEO.box = new THREE.BoxGeometry(1, 1, 1);
  GEO.rib = new THREE.TorusGeometry(1, 0.085, 5, 16, Math.PI * 1.25);
  GEO.plane = new THREE.PlaneGeometry(1, 1);
  GEO.disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  GEO.cone = new THREE.ConeGeometry(1, 1, 6);
  // abierta por delante (θ=0 es +Z): se ven las costillas
  GEO.shirt = new THREE.CylinderGeometry(0.2, 0.17, 0.5, 14, 3, true, 0.62, Math.PI * 2 - 1.24);
  GEO.capsule = new THREE.CapsuleGeometry(1, 1, 4, 12);
  GEO.sleeve = new THREE.CylinderGeometry(1, 0.85, 1, 8, 1, true);
  // la cuchilla: media luna con filo
  const s = new THREE.Shape();
  s.moveTo(-0.95, 0.2);
  s.quadraticCurveTo(0, -0.7, 0.95, 0.2);
  s.quadraticCurveTo(0, -0.28, -0.95, 0.2);
  GEO.blade = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 1, curveSegments: 18 }).translate(0, 0, -0.025);
  const e = new THREE.Shape();
  e.moveTo(-0.97, 0.18);
  e.quadraticCurveTo(0, -0.74, 0.97, 0.18);
  e.quadraticCurveTo(0, -0.62, -0.97, 0.18);
  GEO.bladeEdge = new THREE.ExtrudeGeometry(e, { depth: 0.012, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.006);
  return GEO;
}

const _up = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
/** Hueso/cilindro de a a b (en coordenadas locales del grupo). */
function limb(grp, a, b, r, mat, geo) {
  const G = geos();
  const m = new THREE.Mesh(geo || G.cyl, mat);
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  _v.subVectors(B, A);
  const len = _v.length();
  m.scale.set(r, len, r);
  m.position.copy(A).addScaledVector(_v, 0.5);
  m.quaternion.setFromUnitVectors(_up, _v.normalize());
  grp.add(m);
  return m;
}
function ball(grp, p, r, mat, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geos().sph, mat);
  m.position.set(...p); m.scale.set(r * sx, r * sy, r * sz);
  grp.add(m);
  return m;
}
function box(grp, p, s, mat, rot = null) {
  const m = new THREE.Mesh(geos().box, mat);
  m.position.set(...p); m.scale.set(...s);
  if (rot) m.rotation.set(...rot);
  grp.add(m);
  return m;
}

/* ------------------------------------------------------------ los Caídos */

/** Esqueleto sentado con la espalda contra el muro (local: muro en −Z, mira a +Z). */
/** M3: libera un objeto construido aquí sin tocar las geometrías compartidas. */
export function disposeExploreObject(o) {
  const shared = new Set(Object.values(GEO));
  o.traverse((c) => {
    for (const x of c.userData?.own || []) x.dispose?.();
    if (c.isMesh && !shared.has(c.geometry)) c.geometry.dispose();
  });
}

export function buildRemains(r) {
  const M = mats(), G = geos();
  const g = new THREE.Group();
  const seed = [...(r.id || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0);
  const rnd = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const lean = 0.25 + rnd(1) * 0.25;
  // mancha vieja en el suelo
  const st = new THREE.Mesh(G.disc, M.stain); st.scale.setScalar(0.9); st.position.set(0, 0.012, 0.3); g.add(st);
  // columna apoyada en el muro
  const pelvis = [0, 0.11, 0.14], top = [0, 0.6, -0.12 - lean * 0.1];
  limb(g, pelvis, top, 0.022, M.bone);
  for (let i = 0; i < 9; i++) { const k = i / 8; ball(g, [0, 0.11 + (0.49 * k), 0.14 - (0.26 + lean * 0.1) * k - 0.02], 0.026, M.boneDark, 1, 0.6, 1); }
  // pelvis
  for (const sx of [-1, 1]) ball(g, [sx * 0.075, 0.15, 0.1], 0.075, M.bone, 0.55, 1, 0.85).rotation.z = sx * 0.5; // ilíacos
  ball(g, [0, 0.12, 0.06], 0.05, M.boneDark, 0.9, 1.1, 0.6);                                         // sacro
  // costillas
  for (let i = 0; i < 6; i++) {
    const k = i / 5, y = 0.34 + k * 0.22, z = 0.05 - k * 0.12 - lean * 0.05;
    const rr = 0.11 + Math.sin(k * Math.PI) * 0.03;
    const rib = new THREE.Mesh(G.rib, M.bone);
    rib.scale.set(rr, rr * 0.75, rr);
    rib.position.set(0, y, z + 0.02);
    rib.rotation.set(Math.PI / 2 - 0.35 - lean * 0.4, 0, Math.PI * 0.375 + Math.PI);
    g.add(rib);
  }
  ball(g, [0, 0.47, 0.11 - lean * 0.08], 0.024, M.bone, 0.8, 4.5, 0.6); // esternón
  // cráneo caído hacia un lado
  const skull = new THREE.Group();
  ball(skull, [0, 0.025, -0.015], 0.098, M.bone, 0.9, 0.98, 1.12);                // bóveda
  ball(skull, [0, -0.045, 0.055], 0.064, M.bone, 1.0, 0.72, 0.8);                // cara
  for (const sx of [-1, 1]) ball(skull, [sx * 0.05, -0.035, 0.06], 0.026, M.bone, 1.2, 0.8, 1); // pómulos
  // cuencas: hondas y oscuras
  for (const sx of [-1, 1]) ball(skull, [sx * 0.033, -0.012, 0.094], 0.025, M.socket, 1, 0.9, 0.55).userData.keep = true;
  ball(skull, [0, -0.05, 0.106], 0.012, M.socket, 0.75, 1.3, 0.5).userData.keep = true; // nariz
  for (let i = 0; i < 6; i++) box(skull, [-0.025 + i * 0.01, -0.087, 0.088 - Math.abs(i - 2.5) * 0.004], [0.008, 0.016, 0.01], M.boneDark); // dientes
  const jaw = new THREE.Group();
  box(jaw, [0, -0.02, 0.04], [0.08, 0.022, 0.06], M.bone);
  for (const sx of [-1, 1]) box(jaw, [sx * 0.045, 0.015, 0.0], [0.016, 0.06, 0.03], M.bone, [0.2, 0, 0]);
  jaw.position.set(0, -0.085, 0.02); jaw.rotation.x = 0.25 + rnd(5) * 0.25;  // la boca, entreabierta
  mergeByMaterial(jaw); skull.add(jaw);
  skull.position.set(0, 0.72, -0.07 - lean * 0.1);
  skull.rotation.set(0.12 + rnd(2) * 0.25, (rnd(3) - 0.5) * 0.9, (rnd(4) < 0.5 ? -1 : 1) * (0.25 + rnd(6) * 0.3));
  g.add(skull);
  // brazos caídos
  for (const sx of [-1, 1]) {
    const sh = [sx * 0.17, 0.56, -0.06 - lean * 0.08], el = [sx * 0.24, 0.32, 0.02 + rnd(5 + sx) * 0.08], ha = [sx * (0.22 + rnd(7 + sx) * 0.12), 0.05, 0.2 + rnd(9 + sx) * 0.16];
    ball(g, sh, 0.035, M.bone);
    limb(g, sh, el, 0.02, M.bone);
    limb(g, el, ha, 0.016, M.bone);
    ball(g, ha, 0.04, M.boneDark, 1, 0.35, 1.3);
  }
  // piernas: una estirada, otra doblada
  const bent = rnd(11) < 0.5 ? -1 : 1;
  for (const sx of [-1, 1]) {
    const hip = [sx * 0.09, 0.12, 0.16];
    const knee = sx === bent ? [sx * 0.15, 0.36, 0.48] : [sx * 0.12, 0.13, 0.6];
    const ank = sx === bent ? [sx * 0.17, 0.06, 0.78] : [sx * 0.15, 0.07, 1.02];
    limb(g, hip, knee, 0.026, M.bone);
    ball(g, knee, 0.034, M.bone);
    limb(g, knee, ank, 0.021, M.bone);
    // bota vieja
    // bota de cuero gastada: caña, empeine y suela
    const boot = new THREE.Group();
    limb(boot, [0, 0.0, 0], [0, 0.16, -0.02], 0.052, M.boot);
    ball(boot, [0, 0.02, 0.07], 0.06, M.boot, 0.95, 0.75, 1.75);
    box(boot, [0, -0.035, 0.07], [0.1, 0.022, 0.25], M.sole);
    mergeByMaterial(boot);
    boot.position.set(ank[0], 0.045, ank[2]);
    boot.rotation.set(-0.15, sx * 0.25, sx * (0.3 + rnd(20 + sx) * 0.4)); // los pies caen hacia fuera
    g.add(boot);
    // pantalón deshilachado
    const leg = limb(g, hip, knee, 1, M.pants, G.sleeve); leg.scale.x = leg.scale.z = 0.075;
    const shin = limb(g, knee, [(knee[0] + ank[0]) / 2, (knee[1] + ank[1]) / 2, (knee[2] + ank[2]) / 2], 1, M.pants, G.sleeve); shin.scale.x = shin.scale.z = 0.062;
  }
  // camisa hecha jirones sobre las costillas
  const shirt = new THREE.Mesh(G.shirt, M.shirts[seed % 3]);
  shirt.position.set(0, 0.42, 0.02 - lean * 0.06);
  shirt.rotation.x = -0.35 - lean * 0.35;
  shirt.scale.set(1.05, 1, 0.82);
  g.add(shirt);
  for (const sx of [-1, 1]) {
    const sl = limb(g, [sx * 0.17, 0.56, -0.06 - lean * 0.08], [sx * 0.22, 0.38, 0.0], 1, M.shirts[seed % 3], G.sleeve);
    sl.scale.x = sl.scale.z = 0.055;
  }
  // mochila a un lado
  const side = rnd(13) < 0.5 ? -1 : 1;
  const pack = new THREE.Group();
  if (!r.looted) {
    const body = new THREE.Mesh(G.capsule, M.pack); body.scale.set(0.16, 0.12, 0.1); body.position.y = 0.24; pack.add(body);
    const flap = new THREE.Mesh(G.sph, M.pack); flap.scale.set(0.16, 0.08, 0.11); flap.position.set(0, 0.4, 0.02); pack.add(flap);
    const pk = new THREE.Mesh(G.capsule, M.pack); pk.scale.set(0.1, 0.04, 0.05); pk.position.set(0, 0.14, 0.09); pack.add(pk);
    for (const sx of [-1, 1]) box(pack, [sx * 0.09, 0.22, -0.105], [0.04, 0.4, 0.015], M.strap);
    box(pack, [0, 0.3, 0.13], [0.04, 0.12, 0.012], M.strap);
    box(pack, [0, 0.3, 0.115], [0.035, 0.03, 0.01], M.iron); // hebilla
    const gl = new THREE.Sprite(M.glint); gl.scale.setScalar(0.11); gl.position.set(0, 0.3, 0.13); pack.add(gl); pack.userData.glint = gl;
  } else {
    // vacía y tirada: la lona aplastada y abierta
    const body = new THREE.Mesh(G.capsule, M.pack); body.scale.set(0.17, 0.08, 0.06); body.rotation.x = Math.PI / 2 - 0.2; body.position.y = 0.07; pack.add(body);
    const flap = new THREE.Mesh(G.sph, M.pack); flap.scale.set(0.15, 0.02, 0.12); flap.position.set(0, 0.04, 0.28); flap.rotation.x = 0.2; pack.add(flap);
    box(pack, [0.24, 0.02, 0.1], [0.04, 0.02, 0.4], M.strap, [0, 0.6, 0]);
  }
  pack.position.set(side * (0.48 + rnd(14) * 0.2), 0, 0.05 + rnd(15) * 0.2);
  pack.rotation.y = (rnd(16) - 0.5) * 1.2;
  g.add(pack);
  if (r.edda) {
    // bufanda azul de Edda y el martillo de Brann
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.048, 8, 16), M.scarf);
    sc.position.set(0, 0.63, -0.06 - lean * 0.1); sc.rotation.x = Math.PI / 2 - 0.45; sc.scale.set(1.15, 1, 0.9); g.add(sc);
    const tail = limb(g, [0.12, 0.6, -0.02], [0.2, 0.33, 0.08], 1, M.scarf, G.box); tail.scale.x = 0.065; tail.scale.z = 0.016;
    const tail2 = limb(g, [0.1, 0.6, -0.03], [0.24, 0.4, 0.02], 1, M.scarf, G.box); tail2.scale.x = 0.055; tail2.scale.z = 0.014;
    const hm = new THREE.Group();
    limb(hm, [0, 0, 0], [0, 0.34, 0], 0.018, M.wood);
    box(hm, [0, 0.36, 0], [0.13, 0.06, 0.06], M.iron);
    hm.position.set(-side * 0.38, 0.03, 0.42); hm.rotation.set(Math.PI / 2, 0, 0.9);
    g.add(hm);
  } else if (rnd(17) < 0.45) {
    // lanza rota o machete oxidado a su lado
    const wp = new THREE.Group();
    if (rnd(18) < 0.5) { limb(wp, [0, 0, 0], [0, 0.9, 0], 0.016, M.wood); const tip = new THREE.Mesh(G.cone, M.rust); tip.scale.set(0.03, 0.14, 0.03); tip.position.y = 0.96; wp.add(tip); }
    else { limb(wp, [0, 0, 0], [0, 0.14, 0], 0.02, M.wood); box(wp, [0, 0.38, 0], [0.06, 0.48, 0.008], M.rust); }
    wp.position.set(-side * 0.5, 0.02, 0.5); wp.rotation.set(Math.PI / 2, 0, 0.6 + rnd(19));
    g.add(wp);
  }
  // menos llamadas de dibujo: se juntan las piezas que comparten material
  for (const c of g.children) if (c.isGroup) mergeByMaterial(c);
  mergeByMaterial(g);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* ------------------------------------------------------------ trampas */

/** M4B: materiales propios y transparentes para que la trampa se funda con el suelo de lejos. */
function fadeable(g, only) {
  const list = [], own = g.userData.own || (g.userData.own = []);
  g.traverse((m) => {
    if (!m.isMesh || (only && !only(m))) return;
    m.material = m.material.clone(); m.material.transparent = true; m.material.depthWrite = false;
    list.push(m.material); own.push(m.material);
  });
  g.userData.fade = list;
}

function buildDarts(t, w) {
  const M = mats(), G = geos();
  const g = new THREE.Group();
  const ax = t.ax === 'x';
  if (!t.disarmed) {
    const pl = new THREE.Mesh(G.box, t.spotted ? M.plateSpot : M.plate);
    pl.scale.set(1.7, 0.05, 1.7); pl.position.y = 0.025; pl.receiveShadow = true; pl.userData.plate = true;
    g.add(pl);
  } else {
    const rc = new THREE.Mesh(G.box, M.recess); rc.scale.set(1.5, 0.01, 1.5); rc.position.y = 0.006; g.add(rc);
    for (let i = 0; i < 4; i++) limb(g, [-0.5 + i * 0.33, 0.01, -0.4], [-0.5 + i * 0.33, 0.01, 0.4], 0.02, M.rust);
    const lifted = new THREE.Mesh(G.box, M.plate);
    lifted.scale.set(1.7, 0.05, 1.7); lifted.position.set(1.1, 0.5, 0.2); lifted.rotation.set(0.2, 0.3, 1.25);
    g.add(lifted);
  }
  // agujeros en los dos muros (a 3 del centro, en el eje transversal)
  for (const sd of [-1, 1]) {
    const d = new THREE.Mesh(G.plane, M.dartHoles);
    d.scale.set(1.8, 0.45, 1);
    if (ax) { d.position.set(0, 1.05, sd * 2.985); d.rotation.y = sd > 0 ? Math.PI : 0; }
    else { d.position.set(sd * 2.985, 1.05, 0); d.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; }
    g.add(d);
  }
  void w;
  return g;
}

function buildPit(t) {
  const M = mats(), G = geos();
  const g = new THREE.Group();
  if (!t.open) {
    const c = new THREE.Mesh(G.disc, M.branches); c.scale.setScalar(1.2); c.position.y = 0.02; c.rotation.y = t.phase; g.add(c);
    // ramas sueltas cruzadas encima (le dan relieve)
    for (let i = 0; i < 7; i++) {
      const a = t.phase + i * 0.9, l = 0.7 + ((i * 29) % 10) / 10 * 0.6, ox = Math.cos(a + 1.3) * 0.35 * ((i % 3) - 1), oz = Math.sin(a + 1.3) * 0.35 * ((i % 3) - 1);
      limb(g, [ox - Math.cos(a) * l, 0.035, oz - Math.sin(a) * l], [ox + Math.cos(a) * l, 0.045, oz + Math.sin(a) * l], 0.016 + (i % 2) * 0.008, M.wood);
    }
    mergeByMaterial(g);
    if (t.spotted) { // el borde hundido se nota
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.12, 32).rotateX(-Math.PI / 2), M.stain); ring.position.y = 0.025; g.add(ring);
    }
  } else {
    const h = new THREE.Mesh(G.disc, M.hole); h.scale.setScalar(1.25); h.position.y = 0.014; g.add(h);
    // pinchos que asoman
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283 + t.phase, rr = 0.15 + ((i * 37) % 10) / 10 * 0.6;
      const sp = new THREE.Mesh(G.cone, i % 3 ? M.rust : M.wood);
      const hh = 0.28 + ((i * 53) % 10) / 10 * 0.3;
      sp.scale.set(0.045, hh, 0.045); sp.position.set(Math.cos(a) * rr, hh / 2 - 0.05, Math.sin(a) * rr);
      sp.rotation.set((Math.random() - 0.5) * 0.25, 0, (Math.random() - 0.5) * 0.25);
      g.add(sp);
    }
    // ramas rotas en el borde
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.3, r0 = 1.0 + Math.random() * 0.25;
      limb(g, [Math.cos(a) * r0, 0.025, Math.sin(a) * r0], [Math.cos(a + 0.4) * (r0 - 0.35), -0.05, Math.sin(a + 0.4) * (r0 - 0.35)], 0.02, M.wood);
    }
  }
  return g;
}

function buildBlade(t) {
  const M = mats(), G = geos();
  const H = t.H || (t.floor === FL.UNDER ? 3.25 : 4.6), L = t.L || H - 1.15;
  const g = new THREE.Group();
  const ax = t.ax === 'x';
  // viga de muro a muro (transversal al pasillo) con el eje colgando en medio
  const beam = new THREE.Group();
  box(beam, [0, H + 0.24, 0], [6.1, 0.3, 0.34], M.wood);
  for (const k of [-2, -1, 0, 1, 2]) box(beam, [k * 1.2, H + 0.24, 0], [0.06, 0.34, 0.38], M.darkIron); // abrazaderas
  for (const sd of [-1, 1]) box(beam, [sd * 2.9, H + 0.24, 0], [0.32, 0.4, 0.42], M.iron);
  box(beam, [0, H + 0.06, 0], [0.18, 0.24, 0.5], M.iron);
  limb(beam, [0, H, -0.3], [0, H, 0.3], 0.05, M.iron);
  mergeByMaterial(beam);
  g.add(beam);
  // el péndulo: gira alrededor del eje del pasillo
  const pend = new THREE.Group();
  pend.position.y = H;
  box(pend, [0, -L / 2, 0], [0.1, L, 0.1], M.darkIron);
  box(pend, [0, -L + 0.12, 0], [0.22, 0.24, 0.12], M.rust);
  const bl = new THREE.Mesh(G.blade, M.darkIron); bl.position.y = -L + 0.08; bl.scale.set(1.3, 1.25, 1); pend.add(bl);
  const ed = new THREE.Mesh(G.bladeEdge, M.edge); ed.position.y = -L + 0.08; ed.scale.set(1.3, 1.25, 3.2); pend.add(ed);
  for (const sx of [-1, 1]) box(pend, [sx * 0.5, -L + 0.02, 0], [0.06, 0.06, 0.08], M.rust); // remaches
  // cadenas que la sujetan a la viga
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.5) / 5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 5, 10), M.darkIron);
    ring.position.set(0, -L * k * 0.18 - 0.05, 0); ring.rotation.y = i % 2 ? Math.PI / 2 : 0;
    pend.add(ring);
  }
  // la hoja está en el plano del barrido (transversal al pasillo)
  g.add(pend);
  // marco local: X = de muro a muro, Z = a lo largo del pasillo
  if (ax) g.rotation.y = Math.PI / 2;
  g.userData.pend = pend;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* ------------------------------------------------------------ escarabajos */

function buildBeetle() {
  const M = mats(), G = geos();
  const g = new THREE.Group();      // local: +Y = normal del muro, +Z = hacia donde corre
  const body = new THREE.Group();
  ball(body, [0, 0.06, 0], 0.15, M.beetle, 0.9, 0.42, 1.25);
  ball(body, [0, 0.035, 0], 0.14, M.beetleBelly, 0.85, 0.25, 1.15);
  box(body, [0, 0.12, -0.02], [0.03, 0.012, 0.3], M.stripe);           // franja de CRUEL
  ball(body, [0, 0.07, 0.2], 0.075, M.beetle, 1, 0.75, 0.9);            // cabeza
  const eye = ball(body, [0, 0.1, 0.27], 0.028, M.eyeOn); eye.userData.keep = true;
  const glow = new THREE.Sprite(M.eyeGlow); glow.scale.setScalar(0.32); glow.position.set(0, 0.1, 0.29); body.add(glow);
  // mandíbulas-cuchilla
  for (const sx of [-1, 1]) limb(body, [sx * 0.04, 0.05, 0.25], [sx * 0.015, 0.04, 0.36], 0.008, M.edge);
  mergeByMaterial(body);
  g.add(body);
  const legs = [];
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.1, 0.04, -0.09 + i * 0.09);
    limb(leg, [0, 0, 0], [sx * 0.11, 0.06, 0], 0.009, M.beetleLeg);
    limb(leg, [sx * 0.11, 0.06, 0], [sx * 0.2, -0.03, (i - 1) * 0.05], 0.007, M.beetleLeg);
    mergeByMaterial(leg);
    g.add(leg); legs.push({ leg, sx, i });
  }
  g.userData = { body, legs, eye, glow };
  return g;
}

/* ------------------------------------------------------------ tiza y muro */

function buildMark(m) {
  const M = mats(), G = geos();
  const d = new THREE.Mesh(G.plane, m.edda ? M.chalkEdda : M.chalk);
  d.scale.set(m.edda ? 0.95 : 0.8, m.edda ? 0.6 : 0.5, 1);
  d.scale.x *= -(m.side || 1);
  d.position.set(m.x + m.nx * 0.03, m.h || 1.5, m.y + m.ny * 0.03);
  d.rotation.y = Math.atan2(m.nx, m.ny);
  return d;
}

function namesTexture(names, runName) {
  return canvasTex(2048, 720, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    // la hiedra arrancada a mano: un paño de piedra limpia, de bordes irregulares
    g.beginPath();
    // contorno rectangular, mordido por la hiedra
    const m = 14, jag = () => (Math.random() - 0.3) * 26;
    for (let x = m; x <= W - m; x += 24) g.lineTo(x, m + Math.max(0, jag()));
    for (let y = m; y <= H - m; y += 24) g.lineTo(W - m - Math.max(0, jag()), y);
    for (let x = W - m; x >= m; x -= 24) g.lineTo(x, H - m - Math.max(0, jag()));
    for (let y = H - m; y >= m; y -= 24) g.lineTo(m + Math.max(0, jag()), y);
    g.closePath();
    g.fillStyle = '#8d877a'; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 9000; i++) { const v = (Math.random() * 50) | 0; g.fillStyle = `rgba(${100 + v},${96 + v},${86 + v},.25)`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
    for (let i = 0; i < 40; i++) { // restos de raíces y manchas de humedad
      const x = Math.random() * W, y = Math.random() * H, r = 20 + Math.random() * 80;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(50,60,36,.22)'); gr.addColorStop(1, 'rgba(50,60,36,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
    const cols = 5, rows = Math.ceil((names.length - 1) / cols);
    const cw = W / cols, rh = (H - 150) / rows;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const carve = (txt, x, y, size, fresh) => {
      g.font = `700 ${size}px 'Cinzel', Georgia, serif`;
      g.fillStyle = 'rgba(255,250,236,.45)'; g.fillText(txt, x + 3, y + 3);           // borde iluminado del surco
      g.fillStyle = 'rgba(12,9,6,.6)'; g.fillText(txt, x - 1.5, y - 1.5);               // sombra dentro del surco
      g.fillStyle = fresh ? 'rgba(28,20,12,.97)' : 'rgba(40,32,24,.92)'; g.fillText(txt, x, y);
      return g.measureText(txt).width;
    };
    names.slice(0, -1).forEach((n, i) => {
      const c = i % cols, r = (i / cols) | 0;
      const x = cw * c + cw / 2 + ((i * 37) % 13 - 6), y = 40 + r * rh + rh / 2 + ((i * 53) % 9 - 4);
      const wdt = carve(n.name.toUpperCase(), x, y, n.state === 'alive' ? 66 : 58, false);
      if (n.state === 'dead') {
        g.strokeStyle = 'rgba(24,16,10,.95)'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(x - wdt / 2 - 10, y + 4); g.lineTo(x + wdt / 2 + 10, y - 6); g.stroke();
      }
    });
    // tu nombre, recién grabado y más claro
    const me = (runName || 'TÚ').toUpperCase();
    g.font = "700 78px 'Cinzel', Georgia, serif";
    g.fillStyle = 'rgba(255,250,235,.55)'; g.fillText(me, W / 2 + 2, H - 62);
    g.fillStyle = 'rgba(48,36,24,.95)'; g.fillText(me, W / 2, H - 64);
    g.strokeStyle = 'rgba(230,220,200,.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(W / 2 - 240, H - 112); g.lineTo(W / 2 + 240, H - 112); g.stroke();
  });
}

function buildWall(W, names, runName) {
  const tex = namesTexture(names, runName);
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 });
  const m = new THREE.Mesh(geos().plane, mat);
  m.scale.set(W.len, W.len * 0.36, 1);
  m.position.set(W.x + W.nx * 0.03, 1.2 + W.len * 0.18, W.y + W.ny * 0.03);
  m.rotation.y = Math.atan2(W.nx, W.ny);
  m.userData.own = [tex, mat];
  return m;
}

function buildNote() {
  const M = mats(), G = geos();
  const g = new THREE.Group();
  const p = new THREE.Mesh(G.plane, M.note);
  p.scale.set(0.3, 0.22, 1); p.rotation.x = -Math.PI / 2; p.position.y = 0.02; g.add(p);
  ball(g, [0.06, 0.05, 0.02], 0.06, M.stone, 1.2, 0.7, 1);
  return g;
}

/* ------------------------------------------------------------ vista */

export class ExploreView {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'explore';
    scene.add(this.root);
    this.ents = new Map();   // objeto de datos → { k, o }
    this.wallEnt = null;
    const M = mats(), G = geos();
    this.dartMesh = new THREE.InstancedMesh(G.cyl, M.dart, 64);
    this.dartMesh.count = 0; this.dartMesh.frustumCulled = false;
    this.root.add(this.dartMesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
    this._qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    this._qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  }

  _drop(o) {
    this.root.remove(o);
    disposeExploreObject(o);
  }

  /** Construye/rehace un objeto sólo si su clave de estado cambió. */
  _sync(obj, key, build, seen) {
    let e = this.ents.get(obj);
    if (!e || e.k !== key) {
      if (e) this._drop(e.o);
      e = { k: key, o: build() };
      this.ents.set(obj, e);
      this.root.add(e.o);
    }
    seen.add(obj);
    return e.o;
  }

  hideAll() { this.root.visible = false; }

  update(game, now, dt) {
    const ex = game.explore, p = game.player;
    if (!ex || !p) { this.root.visible = false; return; }
    this.root.visible = true;
    const f = p.floor, w = game.world;
    const near = (o) => o.floor === f && Math.abs(o.x - p.x) < VIEW && Math.abs(o.y - p.y) < VIEW;
    const seen = new Set();

    // los Caídos
    for (const r of ex.remains) {
      const o = this._sync(r, `${r.looted ? 1 : 0}|${r.x.toFixed(1)},${r.y.toFixed(1)}`, () => {
        const g = buildRemains(r);
        g.position.set(r.x, 0, r.y);
        g.rotation.y = this._wallYaw(w, r) ?? r.rot ?? 0;
        return g;
      }, seen);
      o.visible = near(r);
      const gl = o.visible && o.children.find((c) => c.userData?.glint)?.userData.glint;
      if (gl) gl.material.opacity = 0.15 + 0.6 * Math.pow(Math.max(0, Math.sin(now * 1.7 + r.x)), 6);
    }

    // trampas
    for (const t of ex.traps) {
      const key = t.kind === 'darts' ? `d${t.spotted ? 1 : 0}${t.disarmed ? 1 : 0}` : t.kind === 'pit' ? `p${t.open ? 1 : 0}${t.spotted ? 1 : 0}` : `b${t.H || 0}`;
      const o = this._sync(t, `${key}|${t.x},${t.y},${t.ax}`, () => {
        const g = t.kind === 'darts' ? buildDarts(t, w) : t.kind === 'pit' ? buildPit(t) : buildBlade(t);
        g.position.set(t.x, 0, t.y);
        // M4B: de lejos la trampa se funde con el suelo; de cerca (o ya vista) se distingue
        if ((t.kind === 'darts' && !t.disarmed) || (t.kind === 'pit' && !t.open)) fadeable(g, t.kind === 'darts' ? (m) => m.userData.plate : null);
        return g;
      }, seen);
      o.visible = near(t);
      if (o.visible && o.userData.fade) {
        const k = t.spotted ? 1 : Math.max(0, Math.min(1, (8 - Math.hypot(t.x - p.x, t.y - p.y)) / 4));
        const op = t.kind === 'darts' ? 0.22 + 0.78 * k : k;
        for (const m of o.userData.fade) m.opacity = op;
      }
      if (o.visible && t.kind === 'blade' && o.userData.pend) o.userData.pend.rotation.z = (t.ax === 'x' ? -1 : 1) * (t.ang || 0);
    }

    // escarabajos
    for (const b of ex.beetles) {
      const o = this._sync(b, b.alive ? 'a' : 'd', () => buildBeetle(), seen);
      o.visible = near(b) && (b.alive || b.deadT < 90);
      if (!o.visible) continue;
      const U = o.userData;
      if (b.alive) {
        // en la cara del muro: +Y local = normal, +Z local = dirección de avance
        const nx = b.nx, ny = b.ny, fx = b.tx * b.dir, fy = b.ty * b.dir;
        o.position.set(b.x + nx * 0.02, b.h, b.y + ny * 0.02);
        const Y = this._p.set(nx, 0, ny), Z = this._s.set(fx, 0, fy);
        // la cara del muro es vertical: el avance lleva además el vaivén vertical
        Z.y = (b.vh || 0) * 0.35; Z.normalize();
        const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
        Z.crossVectors(X, Y).normalize();
        this._m.makeBasis(X, Y, Z);
        o.quaternion.setFromRotationMatrix(this._m);
        const run = (b.fleeT > 0 ? 26 : 11) * now;
        for (const L of U.legs) L.leg.rotation.y = Math.sin(run + L.i * 2.1 + (L.sx > 0 ? Math.PI : 0)) * 0.45;
        U.eye.material = MAT.eyeOn; U.glow.visible = true;
        U.glow.material.opacity = b.cd > 0 ? 1 : 0.55 + 0.35 * Math.sin(now * 5 + b.x);
      } else {
        // muerto: patas arriba al pie del muro
        o.position.set(b.x + b.nx * 0.35, 0.06, b.y + b.ny * 0.35);
        o.quaternion.setFromAxisAngle(this._s.set(b.tx, 0, b.ty), Math.PI);
        for (const L of U.legs) L.leg.rotation.y = 0.5 * L.sx;
        U.eye.material = MAT.eyeOff; U.glow.visible = false;
      }
    }

    // tiza
    for (const m of ex.marks) {
      const o = this._sync(m, `${m.x},${m.y},${m.side}`, () => buildMark(m), seen);
      o.visible = near(m);
    }
    // notas de Edda (en el suelo hasta que las lees)
    for (const n of ex.notes) {
      const o = this._sync(n, `${n.x},${n.y}`, () => { const g = buildNote(); g.position.set(n.x, 0, n.y); g.rotation.y = n.x * 3.1; return g; }, seen);
      o.visible = near(n) && !n.read;
    }

    // muro de los nombres
    if (ex.wall) {
      const names = ex.wallNames();
      const key = names.map((n) => n.state[0]).join('') + (game.runName || '');
      const o = this._sync(ex.wall, key, () => buildWall(ex.wall, names, game.runName), seen);
      o.visible = f === FL.SURFACE && Math.hypot(ex.wall.x - p.x, ex.wall.y - p.y) < VIEW + 20;
    }

    for (const [obj, e] of this.ents) if (!seen.has(obj)) { this._drop(e.o); this.ents.delete(obj); }

    // dardos en vuelo: de un muro al otro en ~0.3 s
    let n = 0;
    for (const d of ex.darts) {
      if (d.floor !== f || n >= 64) continue;
      const k = Math.min(1, d.t / d.life);
      const cross = d.side * (2.9 - 5.8 * k);
      const x = d.ax === 'x' ? d.x + d.a : d.x + cross, y = d.ax === 'x' ? d.y + cross : d.y + d.a;
      this._p.set(x, d.h, y);
      this._q.copy(d.ax === 'x' ? this._qz : this._qx);
      this._s.set(0.012, 0.32, 0.012);
      this._m.compose(this._p, this._q, this._s);
      this.dartMesh.setMatrixAt(n++, this._m);
    }
    this.dartMesh.count = n;
    if (n) this.dartMesh.instanceMatrix.needsUpdate = true;
    void dt;
  }

  /** Orientación para que los restos den la espalda al muro más cercano. */
  _wallYaw(w, r) {
    let best = null, bd = 9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let s = 0.4; s <= 2.6; s += 0.3) {
        if (w.isBlocked(r.floor, Math.floor(r.x + dx * s), Math.floor(r.y + dy * s))) { if (s < bd) { bd = s; best = [dx, dy]; } break; }
      }
    }
    if (!best) return null;
    // local −Z debe apuntar al muro: +Z (mirada) = −dirección del muro
    return Math.atan2(-best[0], -best[1]);
  }
}
