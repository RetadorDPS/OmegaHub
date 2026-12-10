/* =============================================================
   Maze Runner — Armas y escudos low-poly (v17.2)

   (M6A: ya no se carga models/weapons.glb; ver abajo)
   models/weapons.glb (ver tools/make-models.py): hachas, martillos,
   dagas, lanza, escudos… Los .blend originales no guardan el color en
   un nodo que el exportador entienda, así que los colores salen de los
   .mtl/.fbx originales (por nombre de material).

   weaponModel(name) devuelve una copia lista para empuñar con la
   convención de las espadas del diseñador: hoja hacia +Y, filo hacia
   +Z, agarre en el origen, medidas en metros. null si aún no cargó.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { buildArsenal, buildShield } from './designs/arsenal.js';

/* M6A: models/weapons.glb tiene la licencia SIN CONFIRMAR (docs/LICENCIAS.md),
   así que el juego ya no lo carga: los mismos nombres devuelven los modelos
   procedurales propios de src/designs/arsenal.js. La API se conserva. */
const NAME_TO_ID = {
  Axe_Small: 'hacha_area', Axe: 'hacha_barbada', Axe_Double: 'hacha_doble', Hammer_Small: 'martillo_forja',
  Hammer_Double: 'martillo_asedio', Dagger: 'daga_hueso', Dagger_2: 'daga_corredor', Spear: 'lanza_hoja',
};
const SHIELD_OF = { Shield_Round: 'rodela_cuero', Shield_Round_2: 'escudo_tablas', Shield_Heater: 'escudo_cometa', Shield_Heater_2: 'escudo_cometa' };

export function weaponsReady() { return true; }
export function onWeaponsLoaded(cb) { try { cb(); } catch (e) { console.warn(e); } }
export function loadWeaponModels() { return Promise.resolve({}); }

function spearProp() {
  // asta sencilla con moharra (sólo decorado)
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6438, roughness: 0.75, flatShading: true });
  const iron = new THREE.MeshStandardMaterial({ color: 0x9aa1a6, metalness: 0.7, roughness: 0.35, flatShading: true });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 2.0, 8), wood); sh.position.y = 0.6; g.add(sh);
  const hd = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 4), iron); hd.position.y = 1.75; g.add(hd);
  return g;
}

/** Copia empuñable del arma (hoja +Y, filo +Z, agarre en el origen) o null. */
export function weaponModel(name) {
  const id = NAME_TO_ID[name];
  if (name === 'Spear') return spearProp();
  const m = id && buildArsenal(THREE, id);
  if (!m) return null;
  const out = new THREE.Group(); out.add(m); out.userData.weapon = name;
  return out;
}

/** Escudo o arma "tal cual" (centrado, para decorados), de alto `len` m. */
export function propModel(name, len) {
  const inner = SHIELD_OF[name] ? buildShield(THREE, SHIELD_OF[name]) : weaponModel(name);
  if (!inner) return null;
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const s = (len || 1) / Math.max(1e-3, box.max.y - box.min.y);
  inner.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  const out = new THREE.Group(); out.add(inner);
  return out;
}

/** v17.2: decorado de los puestos con modelos del pack (coordenadas locales
    del puesto: +Z = lado del vendedor, −Z = clientes, mesa a 0,86 m). */
export function decorateStall(g, id) {
  if (g.userData.packDeco) return;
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
