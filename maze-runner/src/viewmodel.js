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

const ATK_DUR = { fists: 0.28, machete: 0.32, spear: 0.4 };
const ease = (u) => u * u * (3 - 2 * u);

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.02, 20);
    this.hemi = new THREE.HemisphereLight(0xe8eef5, 0x40382a, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff2da, 1.6);
    this.sun.position.set(0.6, 1.2, 0.4);
    this.scene.add(this.hemi, this.sun);

    const skin = new THREE.MeshLambertMaterial({ color: 0xc89468 });
    const sleeve = new THREE.MeshLambertMaterial({ color: 0x4f5944 });
    const glove = new THREE.MeshLambertMaterial({ color: 0x2a221a });

    const mkArm = (side) => {
      const arm = new THREE.Group();
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.5), sleeve);
      fore.position.z = -0.25;
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.06), glove);
      cuff.position.z = -0.48;
      const hand = new THREE.Group();
      hand.position.z = -0.56;
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.13), skin);
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.08), skin);
      thumb.position.set(side * -0.055, 0.02, -0.01);
      hand.add(palm, thumb);
      arm.add(fore, cuff, hand);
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
  }

  render(renderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
