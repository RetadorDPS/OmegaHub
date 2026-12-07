/* =============================================================
   Maze Runner — Armas y escudos low-poly (v17.2)

   models/weapons.glb (ver tools/make-models.py): hachas, martillos,
   dagas, lanza, escudos… Los .blend originales no guardan el color en
   un nodo que el exportador entienda, así que los colores salen de los
   .mtl/.fbx originales (por nombre de material).

   weaponModel(name) devuelve una copia lista para empuñar con la
   convención de las espadas del diseñador: hoja hacia +Y, filo hacia
   +Z, agarre en el origen, medidas en metros. null si aún no cargó.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';

// Kd de los .mtl originales (lineales)
const KD = {
  Black: [0.025, 0.02, 0.018], DarkBrown: [0.073, 0.056, 0.052], DarkSteel: [0.213, 0.213, 0.179],
  DarkWood: [0.13, 0.058, 0.029], Gold: [0.457, 0.374, 0.127], LightGold: [0.6, 0.48, 0.16],
  LightRed: [0.432, 0.104, 0.098], LightSteel: [0.37, 0.393, 0.432], LightWood: [0.191, 0.084, 0.041],
  Red: [0.352, 0.034, 0.049], Steel: [0.301, 0.322, 0.352], White: [0.64, 0.64, 0.64],
  LightBlue: [0.1, 0.24, 0.3], Green: [0.02, 0.29, 0.03],
};
const METAL = { Steel: 1, LightSteel: 1, DarkSteel: 1, Gold: 1, LightGold: 1 };

/* Cómo se empuña cada arma: largo total (m), punto de agarre (fracción desde
   abajo), giro para que el filo mire a +Z. */
export const GRIP = {
  Axe_Small: { len: 0.72, grip: 0.12, rotY: -Math.PI / 2 },
  Axe: { len: 0.95, grip: 0.12, rotY: -Math.PI / 2 },
  Axe_Double: { len: 1.05, grip: 0.12, rotY: -Math.PI / 2 },
  Hammer_Small: { len: 0.8, grip: 0.12, rotY: -Math.PI / 2 },
  Hammer_Double: { len: 0.95, grip: 0.12, rotY: -Math.PI / 2 },
  Dagger: { len: 0.42, grip: 0.12, rotY: -Math.PI / 2 },
  Dagger_2: { len: 0.48, grip: 0.12, rotY: -Math.PI / 2 },
  Spear: { len: 2.3, grip: 0.38, rotY: 0 },
  Shield_Round: { len: 0.62 }, Shield_Round_2: { len: 0.62 },
  Shield_Heater: { len: 0.72 }, Shield_Heater_2: { len: 0.72 },
};

const LIB = {};
let promise = null;
const listeners = [];

export function weaponsReady() { return !!LIB._ready; }
export function onWeaponsLoaded(cb) { if (LIB._ready) cb(); else listeners.push(cb); }

export function loadWeaponModels() {
  if (promise) return promise;
  promise = (async () => {
    const mats = new Map();
    const mat = (name) => {
      const key = (name || '').replace(/\.\d+$/, '');
      if (!mats.has(key)) {
        const kd = KD[key] || [0.3, 0.3, 0.3];
        const m = new THREE.MeshStandardMaterial({
          color: new THREE.Color().setRGB(kd[0], kd[1], kd[2], THREE.LinearSRGBColorSpace),
          metalness: METAL[key] ? 0.75 : 0.0, roughness: METAL[key] ? 0.38 : 0.82, flatShading: true,
        });
        m.name = key;
        mats.set(key, m);
      }
      return mats.get(key);
    };
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/weapons.glb');
    for (const node of gltf.scene.children) {
      node.traverse((o) => { if (o.isMesh) { o.material = mat(o.material?.name); o.castShadow = true; } });
      LIB[node.name] = node;
    }
    LIB._ready = true;
    for (const cb of listeners.splice(0)) { try { cb(); } catch (e) { console.warn(e); } }
    return LIB;
  })();
  return promise;
}

/** Copia empuñable del arma (o null si aún no ha cargado / no existe). */
export function weaponModel(name) {
  const src = LIB[name];
  if (!src) return null;
  const g = GRIP[name] || { len: 0.8, grip: 0.1, rotY: 0 };
  const inner = src.clone(true);
  inner.position.set(0, 0, 0);
  inner.rotation.set(0, g.rotY || 0, 0);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const h = box.max.y - box.min.y;
  const s = g.len / Math.max(1e-3, h);
  inner.scale.setScalar(s);
  // agarre en el origen: el mango ya pasa por x=z=0; y a la fracción indicada
  inner.position.set(0, -(box.min.y + h * (g.grip ?? 0.5)) * s, 0);
  const out = new THREE.Group();
  out.add(inner);
  out.userData.weapon = name;
  return out;
}

/** Escudo o arma "tal cual" (centrado, para decorados), de alto `len` m. */
export function propModel(name, len) {
  const src = LIB[name];
  if (!src) return null;
  const inner = src.clone(true);
  inner.position.set(0, 0, 0); inner.rotation.set(0, 0, 0); inner.scale.setScalar(1);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const s = (len || GRIP[name]?.len || 1) / Math.max(1e-3, box.max.y - box.min.y);
  inner.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  const out = new THREE.Group(); out.add(inner);
  return out;
}

/** v17.2: decorado de los puestos con modelos del pack (coordenadas locales
    del puesto: +Z = lado del vendedor, −Z = clientes, mesa a 0,86 m). */
export function decorateStall(g, id) {
  if (!LIB._ready || g.userData.packDeco) return;
  const add = (o, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (!o) return;
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ');
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.add(o);
  };
  const y0 = 0.86;
  if (id === 'brann') {
    // armero detrás de la mesa: dos postes y un travesaño con escudos colgados
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 });
    for (const x of [-0.75, 0.75]) add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.07), wood), x, 0.95, 0.6);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.07), wood), 0, 1.75, 0.6);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.06), wood), 0, 1.05, 0.6);
    add(propModel('Shield_Round', 0.62), -0.38, 1.1, 0.55, 0.12, Math.PI);
    add(propModel('Shield_Heater', 0.7), 0.36, 1.05, 0.55, 0.1, Math.PI);
    add(propModel('Axe_Double', 1.05), 0, 1.5, 0.52, 0, Math.PI, Math.PI / 2);
    // sobre la mesa: el hacha corta y el martillo de forja
    add(weaponModel('Axe_Small'), -0.05, y0 + 0.04, -0.18, 0, 0.3, Math.PI / 2);
    add(weaponModel('Hammer_Small'), 0.2, y0 + 0.06, 0.12, 0, -0.5, Math.PI / 2);
  } else if (id === 'silas') {
    add(weaponModel('Spear'), -1.12, 1.0, 0.65, 0, 0, -0.08);
    add(weaponModel('Dagger_2'), 0.3, y0 + 0.03, -0.2, 0, 0.9, Math.PI / 2);
    add(propModel('Shield_Round_2', 0.55), 0.95, 0.3, 0.5, -0.2, Math.PI + 0.3);
  }
  g.userData.packDeco = true;
}
