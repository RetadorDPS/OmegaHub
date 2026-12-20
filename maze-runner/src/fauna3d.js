/* =============================================================
   Misión 6B (parte 1, §24–25) — Guaridas y alijos en 3D.

   Las guaridas se reconocen ANTES de entrar (señales visuales de peligro):
   huesos y un cráneo, arañazos en el suelo hacia la boca del callejón, una
   mancha oscura y, según la especie, su cubil (madriguera, hozadero, charca,
   santuario de piedra con runas, osario, grieta con sacos de huevos, nido,
   armería, guano). Los depredadores clavan un cráneo en una estaca a la
   entrada. Dentro, el botín (un fardo) desaparece al registrarlo.

   Los alijos de los callejones son un hatillo, una caja o un saco.
   Se construyen al acercarse (70 u) y se liberan al alejarse (95 u).
   Todo procedural; piezas fusionadas por material (pocas llamadas).
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { mergeAll } from './griever3d.js';

const NEAR = 70, FAR = 95;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
let M = null;
function mats() {
  if (M) return M;
  M = {
    bone: std({ color: 0xd9cfb4, roughness: 0.75 }),
    dirt: std({ color: 0x4a3a2a }),
    dark: std({ color: 0x120e0a, roughness: 1 }),
    stain: new THREE.MeshStandardMaterial({ color: 0x2a1510, roughness: 0.6, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    scratch: new THREE.MeshBasicMaterial({ color: 0x0c0806, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    puddle: std({ color: 0x3a4a22, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    stone: std({ color: 0x77736a }),
    wood: std({ color: 0x5a4028 }),
    cloth: std({ color: 0x7a6a4c }),
    fur: std({ color: 0x5a5044 }),
    egg: std({ color: 0xe8e0c8, roughness: 0.3, transparent: true, opacity: 0.85 }),
    metal: std({ color: 0x5a5a5e, roughness: 0.4, metalness: 0.6 }),
    guano: std({ color: 0xcac4b0, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    reed: std({ color: 0x5a6a30 }),
    rune: new THREE.MeshBasicMaterial({ color: 0x60d0ff, toneMapped: false }),
    silk: std({ color: 0xece8dc, roughness: 0.9, transparent: true, opacity: 0.6, depthWrite: false }),   // M6C (E2): telar de araña
    trash: std({ color: 0x4a4236, roughness: 1 }),
  };
  return M;
}
const G = {
  cyl: new THREE.CylinderGeometry(1, 1, 1, 7),
  sph: new THREE.SphereGeometry(1, 9, 7),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0),
  disc: new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
  torus: new THREE.TorusGeometry(1, 0.08, 5, 12, Math.PI),
};

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

class Kit {
  constructor() { this.by = new Map(); }
  add(mat, g, pos, rot = [0, 0, 0], scl = [1, 1, 1]) {
    const q = g.clone();
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl)));
    if (!this.by.has(mat)) this.by.set(mat, []);
    this.by.get(mat).push(q);
  }
  bone(x, z, a, len, r, y = 0.05) {
    this.add('bone', G.cyl, [x, y, z], [0, a, Math.PI / 2], [r, len, r]);
    for (const s of [-1, 1]) this.add('bone', G.sph, [x + Math.cos(a) * s * len * 0.5, y + 0.01, z - Math.sin(a) * s * len * 0.5], [0, 0, 0], [r * 1.7, r * 1.4, r * 1.7]);
  }
  skull(x, y, z, a, k = 1) {
    this.add('bone', G.sph, [x, y + 0.12 * k, z], [0, a, 0], [0.16 * k, 0.14 * k, 0.19 * k]);
    this.add('bone', G.box, [x - Math.sin(a) * 0.14 * k, y + 0.05 * k, z - Math.cos(a) * 0.14 * k], [0, a, 0], [0.16 * k, 0.07 * k, 0.12 * k]);
    for (const s of [-1, 1]) this.add('dark', G.sph, [x + Math.cos(a) * s * 0.06 * k - Math.sin(a) * 0.14 * k, y + 0.15 * k, z - Math.sin(a) * s * 0.06 * k - Math.cos(a) * 0.14 * k], [0, 0, 0], [0.035 * k, 0.035 * k, 0.035 * k]);
  }
  build() {
    const grp = new THREE.Group(), MM = mats();
    for (const [k, list] of this.by) {
      const mesh = new THREE.Mesh(mergeAll(list), MM[k]);
      mesh.castShadow = !['stain', 'scratch', 'puddle', 'guano', 'rune'].includes(k);
      mesh.receiveShadow = true;
      grp.add(mesh);
    }
    return grp;
  }
}

/** Guarida: (0,0) en el centro del callejón; la boca hacia +X local (el grupo se gira). */
function buildLair(q) {
  const r = rnd(hash(q.id)), K = new Kit(), look = q.look;
  // mancha oscura y huesos esparcidos
  K.add('stain', G.disc, [0, 0.02, 0], [0, 0, 0], [2.3, 1, 1.9]);
  for (let i = 0; i < 7; i++) K.bone(-1.4 + r() * 2.4, -1.5 + r() * 3, r() * 6.28, 0.35 + r() * 0.35, 0.035 + r() * 0.02);
  K.skull(-0.9 + r() * 0.6, 0.02, -0.6 + r() * 1.2, r() * 6.28, 1.1);
  // arañazos en el suelo hacia la boca (señal de peligro)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) K.add('scratch', G.box, [1.6 + i * 0.75, 0.025, -0.8 + j * 0.28 + i * 0.12], [0, 0.35 - i * 0.08, 0], [0.55, 0.01, 0.035]);
  if (look === 'madriguera' || look === 'hozadero') {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; K.add(look === 'madriguera' ? 'dirt' : 'dirt', G.sph, [Math.cos(a) * 1.4 - 0.6, 0.05, Math.sin(a) * 1.2], [0, 0, 0], [0.35 + r() * 0.25, 0.18 + r() * 0.12, 0.3 + r() * 0.2]); }
    if (look === 'madriguera') { K.add('dark', G.disc, [-0.6, 0.035, 0], [0, 0, 0], [0.9, 1, 0.8]); for (let i = 0; i < 6; i++) K.add('fur', G.sph, [-0.6 + (r() - 0.5) * 1.6, 0.06, (r() - 0.5) * 1.4], [0, 0, 0], [0.16, 0.05, 0.12]); }
    else for (let i = 0; i < 5; i++) K.add('wood', G.cyl, [(r() - 0.5) * 2.4, 0.06, (r() - 0.5) * 2.4], [0, r() * 6, Math.PI / 2], [0.03, 0.6 + r() * 0.5, 0.03]);
  } else if (look === 'charca') {
    K.add('puddle', G.disc, [-0.3, 0.03, 0], [0, 0, 0], [2.2, 1, 1.8]);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28; K.add('reed', G.cone, [Math.cos(a) * 2 - 0.3, 0, Math.sin(a) * 1.7], [(r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3], [0.03, 0.9 + r() * 0.7, 0.03]); }
  } else if (look === 'santuario') {
    K.add('stone', G.box, [-1.2, 0.35, 0], [0, 0, 0], [0.9, 0.7, 1.6]);
    K.add('stone', G.box, [-1.2, 0.78, 0], [0, 0, 0], [1.1, 0.16, 1.9]);
    for (let i = 0; i < 3; i++) K.add('rune', G.box, [-0.74, 0.42, -0.5 + i * 0.5], [0, 0, 0], [0.02, 0.3, 0.06]);
    for (let i = 0; i < 6; i++) K.add('stone', G.box, [(r() - 0.5) * 2.6, 0.12, (r() - 0.5) * 2.6], [r(), r(), r()], [0.3 + r() * 0.3, 0.2 + r() * 0.2, 0.3]);
  } else if (look === 'osario') {
    for (let i = 0; i < 12; i++) K.bone(-1.6 + r() * 2.6, -1.6 + r() * 3.2, r() * 6.28, 0.3 + r() * 0.5, 0.035, 0.05 + r() * 0.12);
    for (let i = 0; i < 5; i++) K.add('bone', G.torus, [-0.8, 0.28, -0.5 + i * 0.22], [0, Math.PI / 2, 0], [0.32 - i * 0.02, 0.36, 0.3]);
    K.skull(-1.4, 0.02, 0.8, 2, 1.2); K.skull(-1.1, 0.02, -1, -1, 0.9);
  } else if (look === 'grieta') {
    K.add('dark', G.box, [-2.6, 1.2, 0], [0, 0, 0.12], [0.12, 2.6, 0.5]);
    for (let i = 0; i < 5; i++) K.add('egg', G.sph, [-2.35, 0.3 + r() * 1.8, (r() - 0.5) * 1.2], [0, 0, 0], [0.12, 0.16, 0.12]);
  } else if (look === 'nido') {
    for (let i = 0; i < 9; i++) K.add('egg', G.sph, [-0.9 + (r() - 0.5) * 1.2, 0.12, (r() - 0.5) * 1.2], [0, 0, 0], [0.18, 0.22, 0.18]);
    K.add('puddle', G.disc, [-0.9, 0.025, 0], [0, 0, 0], [1.5, 1, 1.4]);
  } else if (look === 'armeria') {
    for (const s of [-1, 1]) K.add('wood', G.cyl, [-1.6, 0.7, s * 0.9], [0, 0, 0], [0.05, 1.4, 0.05]);
    K.add('wood', G.cyl, [-1.6, 1.25, 0], [Math.PI / 2, 0, 0], [0.04, 1.9, 0.04]);
    for (let i = 0; i < 4; i++) K.add('metal', G.cyl, [-1.55, 0.75, -0.6 + i * 0.4], [0.2, 0, 0.1], [0.025, 1.6, 0.025]);
    for (let i = 0; i < 3; i++) K.add('metal', G.cyl, [(r() - 0.5) * 2, 0.04, (r() - 0.5) * 2], [r() * 0.4, 0, Math.PI / 2 - 0.1], [0.32, 0.04, 0.32]);
  } else if (look === 'guano') {
    for (let i = 0; i < 14; i++) K.add('guano', G.disc, [(r() - 0.5) * 3.4, 0.022 + i * 0.0006, (r() - 0.5) * 3], [0, 0, 0], [0.18 + r() * 0.35, 1, 0.15 + r() * 0.3]);
  } else if (look === 'telar') {
    // M6C (E2): hilos tendidos en abanico, una sábana de seda en el suelo y capullos colgando
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22; K.add('silk', G.cyl, [-0.4 + Math.cos(a) * 1.1, 1.3 + Math.sin(i * 1.7) * 0.5, Math.sin(a) * 1.4], [r() * 0.6, 0, Math.PI / 2 - 0.35 + r() * 0.7], [0.008, 2.6 + r(), 0.008]); }
    K.add('silk', G.disc, [-0.6, 0.03, 0], [0, 0, 0], [1.7, 1, 1.5]);
    for (let i = 0; i < 4; i++) { const x = -1.4 + r() * 1.6, z = (r() - 0.5) * 2; K.add('silk', G.cyl, [x, 1.75, z], [0, 0, 0], [0.006, 0.9, 0.006]); K.add('egg', G.sph, [x, 1.15, z], [0, 0, 0], [0.13, 0.24, 0.13]); }
    for (let i = 0; i < 5; i++) K.bone(-1.6 + r() * 2, -1 + r() * 2, r() * 6.28, 0.2 + r() * 0.3, 0.025, 0.04);
  } else if (look === 'basurero') {
    // M6C (E2): montones de basura removida, trapos y huesos roídos
    for (let i = 0; i < 8; i++) K.add('trash', G.sph, [-1.2 + r() * 2.2, 0.05, (r() - 0.5) * 2.4], [0, r() * 3, 0], [0.3 + r() * 0.35, 0.12 + r() * 0.12, 0.25 + r() * 0.3]);
    for (let i = 0; i < 5; i++) K.add('cloth', G.box, [-1 + r() * 2, 0.04, (r() - 0.5) * 2], [0, r() * 3, 0], [0.3 + r() * 0.3, 0.02, 0.2 + r() * 0.2]);
    for (let i = 0; i < 8; i++) K.bone(-1.6 + r() * 2.6, -1.4 + r() * 2.8, r() * 6.28, 0.15 + r() * 0.25, 0.02, 0.03);
    K.add('dark', G.disc, [-1.3, 0.03, 0.6], [0, 0, 0], [0.45, 1, 0.35]);
  }
  // cráneo en una estaca a la entrada (depredadores)
  if (['madriguera', 'osario', 'santuario', 'armeria', 'grieta'].includes(look)) {
    K.add('wood', G.cyl, [2.6, 0.6, 1.0], [0, 0, 0.06], [0.04, 1.2, 0.04]);
    K.skull(2.62, 1.12, 1.0, Math.PI / 2, 0.9);
  }
  const g = K.build();
  // botín: un fardo en el fondo
  const loot = new Kit();
  loot.add('cloth', G.sph, [-1.9, 0.22, 0.4], [0, 0.4, 0], [0.32, 0.24, 0.26]);
  loot.add('wood', G.cyl, [-1.9, 0.24, 0.4], [0, 0.4, Math.PI / 2], [0.02, 0.5, 0.02]);
  const lg = loot.build(); g.add(lg); g.userData.loot = lg;
  return g;
}

function buildStash(q) {
  const K = new Kit();
  if (q.look === 'caja') {
    K.add('wood', G.box, [0, 0.25, 0], [0, 0.3, 0], [0.7, 0.5, 0.5]);
    for (const s of [-1, 1]) K.add('metal', G.box, [s * 0.22, 0.25, 0], [0, 0.3, 0], [0.04, 0.52, 0.52]);
  } else if (q.look === 'saco') {
    K.add('cloth', G.sph, [0, 0.3, 0], [0, 0, 0], [0.32, 0.36, 0.3]);
    K.add('cloth', G.cone, [0, 0.58, 0], [0, 0, 0], [0.1, 0.18, 0.1]);
  } else {
    K.add('cloth', G.sph, [0, 0.2, 0], [0, 0.5, 0], [0.36, 0.2, 0.26]);
    K.add('wood', G.cyl, [0, 0.4, 0], [0, 0.5, Math.PI / 2 - 0.3], [0.02, 0.9, 0.02]);
  }
  K.add('stain', G.disc, [0, 0.02, 0], [0, 0, 0], [0.7, 1, 0.6]);
  return K.build();
}

export class Fauna3D {
  constructor(r3d) { this.r = r3d; this.live = new Map(); this.t = 0; }

  update(game, dt) {
    const P = game.world?.pop, p = game.player;
    if (!P || !game.fauna) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.4;
      for (const q of [...P.lairs, ...P.stashes]) {
        const d = q.floor === p.floor ? Math.hypot(q.x - p.x, q.y - p.y) : 1e9;
        let o = this.live.get(q.id);
        if (!o && d < NEAR) {
          o = q.kind === 'lair' ? buildLair(q) : buildStash(q);
          o.position.set(q.x, 0, q.y);
          // la boca del callejón (ox, oy) hacia +X local
          o.rotation.y = -Math.atan2(q.oy || 0, q.ox ?? 1);   // EXP-01: `ox || 1` giraba 45° las guaridas abiertas al norte/sur
          this.r.scene.add(o); this.live.set(q.id, o);
        } else if (o && d > FAR) {
          this.r.scene.remove(o);
          o.traverse((c) => c.geometry?.dispose?.());
          this.live.delete(q.id);
          continue;
        }
        if (o) {
          o.visible = q.floor === p.floor;
          const looted = game.fauna.isLooted(q);
          if (q.kind === 'stash') o.visible = o.visible && !looted;
          else if (o.userData.loot) o.userData.loot.visible = !looted;
        }
      }
    }
  }
}
