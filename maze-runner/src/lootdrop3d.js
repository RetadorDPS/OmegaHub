/* =============================================================
   Maze Runner — Bolsas de botín en 3D (M6B-2 §3)

   Cada bolsa ('lootbag', src/lootdrop.js) se ve en el suelo:
     · un saco de cuero atado (geometría compartida);
     · un aro plano del color de la rareza de su mejor pieza;
     · desde raro, una columna de luz tenue (aditiva, sin luz dinámica:
       no cuesta sombras ni luces en el móvil) que se ve de lejos;
     · si la bolsa lleva una sola pieza de equipo, la pieza misma tumbada
       junto al saco (plantilla por arma, clonada: geometría compartida).
   Todo se reutiliza: geometrías y materiales son de módulo, y las bolsas
   que desaparecen sólo se quitan de la escena.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { RARITIES, WEAPON_DEFS, FAMILIES } from './data/items.js';
import { makeWeapon } from './weaponmodels.js';

let G = null;
function shared() {
  if (G) return G;
  const prof = [[0.0, 0], [0.13, 0.01], [0.17, 0.08], [0.16, 0.17], [0.1, 0.25], [0.045, 0.29], [0.06, 0.33], [0.04, 0.36]].map(([r, y]) => new THREE.Vector2(r, y));
  G = {
    sack: new THREE.LatheGeometry(prof, 9),
    tie: new THREE.TorusGeometry(0.05, 0.012, 5, 10).rotateX(Math.PI / 2).translate(0, 0.29, 0),
    ring: new THREE.RingGeometry(0.42, 0.55, 28).rotateX(-Math.PI / 2),
    beam: new THREE.CylinderGeometry(0.05, 0.16, 5.5, 10, 1, true).translate(0, 2.75, 0),
    leather: new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9, flatShading: true }),
    cord: new THREE.MeshStandardMaterial({ color: 0xcdbf9c, roughness: 0.9 }),
    ringM: {}, beamM: {},
  };
  return G;
}
function ringMat(rar) {
  const S = shared();
  return S.ringM[rar] || (S.ringM[rar] = new THREE.MeshBasicMaterial({ color: RARITIES[rar]?.color || '#c8c8c8', transparent: true, opacity: 0.55, depthWrite: false, fog: true }));
}
function beamMat(rar) {
  const S = shared();
  return S.beamM[rar] || (S.beamM[rar] = new THREE.MeshBasicMaterial({ color: RARITIES[rar]?.color || '#ffffff', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true }));
}

const SHOW = new Map();   // def → plantilla de la pieza tumbada (o null)
function showModel(def) {
  if (SHOW.has(def)) { const t = SHOW.get(def); return t ? t.clone() : null; }
  let m = null;
  try {
    const d = WEAPON_DEFS[def], slot = FAMILIES[d?.family]?.slot;
    if (slot === 'blade') m = makeWeapon('machete', { bladeId: def });
    else if (slot === 'spear') m = makeWeapon('spear', { spearId: def });
    else if (slot === 'bow') m = makeWeapon('bow', { bowId: def });
    else if (slot === 'shield') m = makeWeapon('shield', { shieldId: def });
    if (m) {
      const outer = new THREE.Group();
      if (slot === 'shield') m.rotation.x = -Math.PI / 2; else m.rotation.z = Math.PI / 2;
      outer.add(m);
      outer.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      m = outer;
    }
  } catch (e) { m = null; }
  SHOW.set(def, m);
  return m ? m.clone() : null;
}

export class LootBags {
  constructor(scene) { this.scene = scene; this.map = new Map(); }

  /** Pinta las bolsas del piso f. Devuelve cuántas hay a la vista. */
  update(game, f, now) {
    const S = shared();
    const seen = new Set();
    for (const it of game.items || []) {
      if (it.taken || it.type !== 'lootbag') continue;
      seen.add(it);
      let e = this.map.get(it);
      if (!e || e.ver !== it.ver) {
        if (e) this.scene.remove(e.g);
        const g = new THREE.Group();
        const sack = new THREE.Mesh(S.sack, S.leather); sack.castShadow = true; g.add(sack);
        g.add(new THREE.Mesh(S.tie, S.cord));
        const rar = it.rar || 'comun', order = RARITIES[rar]?.order || 0;
        const ring = new THREE.Mesh(S.ring, ringMat(rar)); ring.position.y = 0.02; ring.renderOrder = 2; g.add(ring);
        let beam = null;
        if (order >= 2) { beam = new THREE.Mesh(S.beam, beamMat(rar)); beam.renderOrder = 3; g.add(beam); }
        if (it.show) { const m = showModel(it.show); if (m) { m.position.set(0.32, 0.05, 0.1); m.rotation.y = ((it.x * 7 + it.y * 13) % 6.28); g.add(m); } }
        g.rotation.y = (it.x * 3.1 + it.y * 1.7) % 6.28;
        this.scene.add(g);
        e = { g, ring, beam, ver: it.ver, order };
        this.map.set(it, e);
      }
      e.g.visible = it.floor === f;
      e.g.position.set(it.x, 0, it.y);
      // lo valioso «respira»
      if (e.order >= 2) { const k = 0.5 + 0.5 * Math.sin(now * 0.003 + it.x); e.ring.material.opacity = 0.45 + 0.3 * k; e.ring.scale.setScalar(1 + 0.08 * k); }
    }
    for (const [it, e] of this.map) if (!seen.has(it)) { this.scene.remove(e.g); this.map.delete(it); }
    return seen.size;
  }
}
