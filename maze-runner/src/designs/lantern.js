/* =============================================================
   Maze Runner — Farol de cintura (M6A, complemento). Geometría propia.

   Pequeño farol de hierro con cristal y llama, colgado de un gancho en el
   cinturón (cadera derecha, algo atrás: no estorba a la vaina de la
   izquierda ni al brazo que golpea). Materiales compartidos entre todos los
   faroles (encendido / apagado): ninguna textura ni material por ejemplar.

   Convención del ancla de la cadera (actor3d / character3d): +Y arriba,
   +Z adelante, +X a la IZQUIERDA del personaje.
   ============================================================= */

import * as THREE from '../../vendor/three.module.js';

let M = null;
function mats() {
  if (M) return M;
  // Halo compartido. El test de profundidad impide verlo a través del muro.
  let haloMap = null;
  if (typeof document !== 'undefined') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(255,230,152,0.65)');
  fade.addColorStop(.42,'rgba(255,149,48,0.23)');
  fade.addColorStop(1,'rgba(255,94,10,0)');
  ctx.fillStyle = fade; ctx.fillRect(0,0,64,64);
  haloMap = new THREE.CanvasTexture(canvas);
  }
  M = {
    halo: new THREE.SpriteMaterial({map:haloMap, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}),
    iron: new THREE.MeshStandardMaterial({ color: 0x2b2622, metalness: 0.7, roughness: 0.45 }),
    brass: new THREE.MeshStandardMaterial({ color: 0x8a6a34, metalness: 0.8, roughness: 0.35 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.85 }),
    glassOff: new THREE.MeshStandardMaterial({ color: 0x6d6250, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.55 }),
    glassOn: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa64a, emissiveIntensity: 1.6, roughness: 0.2, transparent: true, opacity: 0.85 }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
  };
  return M;
}

/** Posición del gancho en el ancla de la cadera. */
export const LANTERN_HIP = { x: -0.2, y: -0.03, z: -0.09 };

/** Construye el farol. Origen = gancho; el cuerpo cuelga hacia −Y. */
export function buildLantern() {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'farol';
  // correa del cinturón y gancho
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.012), m.leather);
  strap.position.set(0, 0.01, 0);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 5, 10), m.iron);
  hook.position.set(0, -0.022, 0);
  g.add(strap, hook);
  // cuerpo (se balancea): asa, sombrerete, cristal, cuatro varillas, base
  const body = new THREE.Group();
  body.position.set(0, -0.034, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0025, 4, 12, Math.PI), m.iron);
  handle.position.y = -0.005;
  handle.rotation.z = Math.PI;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.03, 8), m.iron);
  cap.position.y = -0.03;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 10), m.brass);
  ring.position.y = -0.047;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.075, 10, 1, true), m.glassOff);
  glass.position.y = -0.088;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), m.flame);
  flame.scale.set(1, 1.7, 1);
  flame.position.y = -0.09;
  flame.visible = false;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.03, 0.016, 10), m.iron);
  base.position.y = -0.132;
  const halo = new THREE.Sprite(m.halo);
  halo.position.copy(flame.position); halo.visible = false;
  body.add(halo);
  body.add(handle, cap, ring, glass, flame, base);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.08, 4), m.iron);
    rod.position.set(Math.cos(a) * 0.034, -0.088, Math.sin(a) * 0.034);
    body.add(rod);
  }
  g.add(body);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o !== flame && o !== glass; o.receiveShadow = false; } });
  g.userData.lantern = { body, glass, flame, halo, on: null, swing: 0, swingV: 0 };
  return g;
}

/** Enciende o apaga el brillo del farol (material compartido). */
export function setLanternGlow(g, on, flick = 1) {
  const L = g?.userData?.lantern;
  if (!L) return;
  if (L.on !== on) {
    L.on = on;
    L.glass.material = on ? mats().glassOn : mats().glassOff;
    L.flame.visible = L.halo.visible = on;
  }
  if (on) L.halo.scale.setScalar(0.23 * flick);
  if (on) L.flame.scale.set(flick, 1.7 * flick, flick);
}

/** Balanceo de péndulo (muelle amortiguado) según cómo se mueve el cuerpo. */
export function swingLantern(g, accel, dt) {
  const L = g?.userData?.lantern;
  if (!L || !(dt > 0)) return;
  const k = 60, c = 7;   // rigidez y amortiguación: oscila poco y se para pronto
  L.swingV += (-k * L.swing - c * L.swingV - accel * 2.2) * dt;
  L.swing = Math.max(-0.6, Math.min(0.6, L.swing + L.swingV * dt));
  L.body.rotation.x = L.swing;
}

/** Cuelga el farol del ancla de la cadera de un modelo (jugador o compañero).
    Devuelve el farol (o el que ya tenía). */
export function attachLantern(model) {
  const u = model?.userData;
  if (!u) return null;
  if (u.lanternObj && u.lanternObj.parent) return u.lanternObj;
  const hips = u.hips;
  if (!hips) return null;
  const lt = buildLantern();
  lt.position.set(LANTERN_HIP.x, LANTERN_HIP.y, LANTERN_HIP.z);
  lt.scale.setScalar(1.3);   // algo mayor que el real: se lee bien en una pantalla de móvil
  hips.add(lt);
  u.lanternObj = lt;
  return lt;
}
