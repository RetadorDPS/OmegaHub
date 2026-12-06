/* =============================================================
   Maze Runner Mobile — Brazos en primera persona ("viewmodel")

   La tercera vista de cámara: primera persona viendo tus brazos y el
   arma que llevas. Se dibuja en una segunda pasada con el búfer de
   profundidad limpio, así los brazos nunca atraviesan un muro cuando
   te pegas a él. Incluye el balanceo al caminar/correr y la
   animación de cada golpe (puñetazo, tajo de machete, estocada).
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { FL } from './world.js';

const steel = () => new THREE.MeshStandardMaterial({ color: 0xc2c9cf, metalness: 0.85, roughness: 0.32 });
const leather = () => new THREE.MeshStandardMaterial({ color: 0x3a2716, roughness: 0.85 });
const woodMat = () => new THREE.MeshStandardMaterial({ color: 0x7a5a36, roughness: 0.8 });

/** Arma apuntando hacia -Z, con la empuñadura en el origen. */
export function makeWeapon(kind) {
  const g = new THREE.Group();
  if (kind === 'machete') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.52), steel());
    blade.position.z = -0.34;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.5), new THREE.MeshStandardMaterial({ color: 0xf2f5f7, metalness: 0.95, roughness: 0.15 }));
    edge.position.set(0, -0.05, -0.34);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.08), steel());
    tip.position.set(0, 0.012, -0.62); tip.rotation.x = 0.5;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.025), leather());
    guard.position.z = -0.085;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.048, 0.17), leather());
    g.add(blade, edge, tip, guard, handle);
  } else if (kind === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 2.0, 8), woodMat());
    shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.45;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 8), steel());
    tip.rotation.x = -Math.PI / 2; tip.position.z = -1.58;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), leather());
    wrap.rotation.x = Math.PI / 2; wrap.position.z = -1.4;
    g.add(shaft, tip, wrap);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function skinTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c99470'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const r = Math.random();
    g.fillStyle = r < 0.5 ? `rgba(150,92,62,${0.08 + Math.random() * 0.12})` : `rgba(235,190,160,${0.05 + Math.random() * 0.1})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  // vello fino y venas muy suaves
  g.strokeStyle = 'rgba(70,45,30,.18)'; g.lineWidth = 0.6;
  for (let i = 0; i < 120; i++) { const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2 + Math.random() * 3, y + (Math.random() - 0.5) * 2); g.stroke(); }
  g.strokeStyle = 'rgba(110,120,150,.12)'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(Math.random() * 128, 0); g.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 90, Math.random() * 128, 128); g.stroke(); }
  // suciedad del Área
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(80,60,40,${Math.random() * 0.12})`; const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.arc(x, y, 2 + Math.random() * 6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function clothTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#5d6650'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) { g.fillStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.05})`; g.fillRect(0, y, 64, 1); }
  for (let x = 0; x < 64; x += 2) { g.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.03})`; g.fillRect(x, 0, 1, 64); }
  for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(60,45,30,${Math.random() * 0.2})`; g.beginPath(); g.arc(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
  return t;
}

const ATK_DUR = { fists: 0.28, machete: 0.32, spear: 0.4 };
const ease = (u) => u * u * (3 - 2 * u);

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.02, 20);
    this.hemi = new THREE.HemisphereLight(0xe8eef5, 0x40382a, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff2da, 1.6);
    this.sun.position.set(0.6, 1.2, 0.4);
    this.rim = new THREE.DirectionalLight(0xbcd4ff, 0.8);
    this.rim.position.set(-0.8, 0.4, -1);
    this.scene.add(this.hemi, this.sun, this.rim);

    // piel con poros/vello sutil, manga de algodón remangada y muñequera de cuero
    const skin = new THREE.MeshStandardMaterial({ map: skinTexture(), roughness: 0.62, metalness: 0 });
    const shirt = new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.95 });
    const band = new THREE.MeshStandardMaterial({ color: 0x3b2614, roughness: 0.7 });
    const cap = (r, len, segs = 10) => new THREE.CapsuleGeometry(r, len, 4, segs).rotateX(Math.PI / 2);

    const mkArm = (side) => {
      const arm = new THREE.Group();
      // antebrazo: más grueso en el codo, ovalado, sin aristas
      const foreGeo = new THREE.CylinderGeometry(0.052, 0.039, 0.46, 16, 3).rotateX(Math.PI / 2);
      const fore = new THREE.Mesh(foreGeo, skin);
      fore.scale.set(1.12, 0.9, 1);
      fore.position.z = -0.21;
      // manga remangada a la altura del codo (dos pliegues)
      const roll1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 8, 18), shirt);
      roll1.scale.set(1.12, 0.92, 1); roll1.position.z = 0.0;
      const roll2 = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.02, 8, 18), shirt);
      roll2.scale.set(1.12, 0.92, 1); roll2.position.z = 0.04;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.2, 16).rotateX(Math.PI / 2), shirt);
      sleeve.scale.set(1.1, 0.92, 1); sleeve.position.z = 0.13;
      arm.add(fore, roll1, roll2, sleeve);
      // muñequera de cuero (sólo la derecha, como los corredores)
      if (side > 0) {
        const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.045, 16).rotateX(Math.PI / 2), band);
        wb.scale.set(1.12, 0.92, 1); wb.position.z = -0.39;
        arm.add(wb);
      }

      // mano cerrada en puño: palma redondeada, nudillos, dedos doblados y pulgar
      const hand = new THREE.Group();
      hand.position.z = -0.5;
      const palm = new THREE.Mesh(cap(0.036, 0.05, 12), skin);
      palm.scale.set(1.35, 0.72, 1); palm.position.z = 0.005;
      hand.add(palm);
      for (let i = 0; i < 4; i++) {
        const x = (-0.033 + i * 0.022) * side;
        const len = i === 1 || i === 2 ? 1 : 0.88;
        // falange proximal (los nudillos) y dedo doblado hacia la palma
        const prox = new THREE.Mesh(cap(0.0118, 0.026 * len), skin);
        prox.position.set(x, 0.004, -0.052);
        prox.rotation.x = -0.35;
        const mid = new THREE.Mesh(cap(0.011, 0.022 * len), skin);
        mid.position.set(x, -0.02, -0.072);
        mid.rotation.x = Math.PI / 2 - 0.2;
        const tip = new THREE.Mesh(cap(0.0102, 0.016 * len), skin);
        tip.position.set(x, -0.04, -0.054);
        tip.rotation.x = Math.PI - 0.1;
        hand.add(prox, mid, tip);
      }
      const thumb1 = new THREE.Mesh(cap(0.015, 0.03), skin);
      thumb1.position.set(-side * 0.046, -0.012, -0.012);
      thumb1.rotation.set(0.2, -side * 0.75, 0);
      const thumb2 = new THREE.Mesh(cap(0.013, 0.024), skin);
      thumb2.position.set(-side * 0.03, -0.03, -0.05);
      thumb2.rotation.set(0.35, side * 1.15, 0);
      hand.add(thumb1, thumb2);
      arm.add(hand);
      arm.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      arm.userData.hand = hand;
      return arm;
    };
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.armR = mkArm(1);
    this.armL = mkArm(-1);
    this.root.add(this.armR, this.armL);
    this.weapons = { machete: makeWeapon('machete'), spear: makeWeapon('spear') };
    for (const w of Object.values(this.weapons)) { w.visible = false; this.armR.userData.hand.add(w); }
  }

  setAspect(a) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
  }

  update(game) {
    const p = game.player;
    const kind = p.weapon || 'fists';
    for (const [k, w] of Object.entries(this.weapons)) w.visible = k === kind;

    // pose base de cada arma
    const R = this.armR, L = this.armL;
    if (kind === 'spear') {
      R.position.set(0.22, -0.3, -0.05); R.rotation.set(0.05, 0.12, 0);
      L.position.set(-0.08, -0.28, -0.42); L.rotation.set(0.04, -0.25, 0);
      this.weapons.spear.rotation.set(0.04, -0.05, 0);
    } else if (kind === 'machete') {
      R.position.set(0.3, -0.33, -0.12); R.rotation.set(0.2, 0.05, -0.15);
      L.position.set(-0.36, -0.42, -0.2); L.rotation.set(0.25, -0.15, 0);
      this.weapons.machete.rotation.set(0.75, 0, 0);
    } else {
      R.position.set(0.28, -0.34, -0.12); R.rotation.set(0.25, 0.08, 0);
      L.position.set(-0.28, -0.36, -0.14); L.rotation.set(0.25, -0.08, 0);
    }

    // balanceo al caminar/correr
    const amp = p.moving ? (p.running ? 1.7 : 1) : 0.25;
    const bx = Math.cos(p.bob * 0.5) * 0.012 * amp, by = Math.abs(Math.sin(p.bob)) * 0.016 * amp;
    this.root.position.set(bx, -by, 0);

    // animación del golpe
    if (p.attackT >= 0) {
      const dur = ATK_DUR[kind] || 0.3;
      const u = Math.min(1, p.attackT / dur);
      const k = Math.sin(u * Math.PI);
      if (kind === 'spear') {
        R.position.z -= 0.55 * k; L.position.z -= 0.45 * k;
      } else if (kind === 'machete') {
        const e = ease(u);
        R.rotation.z = -0.9 + 1.9 * e;
        R.rotation.y = -0.45 + 0.95 * e;
        R.rotation.x = 0.2 + 0.7 * k;
        R.position.y += 0.12 * k;
      } else {
        R.position.z -= 0.3 * k; R.rotation.x += 0.15 * k;
      }
    }

    // luz acorde al entorno: de noche los brazos no "brillan"
    const day = p.floor === FL.UNDER ? 0 : (game.dayFactor ?? 1);
    const flash = p.flashOn && p.battery > 0 ? 0.8 : 0;
    this.hemi.intensity = 0.35 + 1.4 * day + flash;
    this.sun.intensity = 0.25 + 1.5 * day;
    this.rim.intensity = 0.25 + 0.6 * day;
  }

  render(renderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
