/* =============================================================
   EXP-01B §7–§8 — Aspecto de los refugios y de los relatos de la
   Vigilia (documentos, el Sello, carteles y rastros).

   Primitivas con los materiales de discovery3d (mismo tono bajo la
   linterna). Marco local de un refugio: +Z = el hueco libre (la
   entrada), −Z = el muro de la espalda. Todo cabe en un radio de 2 u
   (el sitio se eligió con ese hueco libre). Sin colisiones: el
   mobiliario no estorba el paso.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { exMats, exGeos, exMesh as mesh, exFaceRot as faceRot } from './discovery3d.js';
import { REFUGE_TYPES } from './data/refugios.js';
import { hashString } from './rng.js';

let OWN = null;
function own() {
  if (OWN) return OWN;
  const std = (c) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0 }); m.color.multiplyScalar(0.3); return m; };
  const paint = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  OWN = {
    blue: std(0x2f4f86),            // la manta azul (los refugios seguros, §8 documento 12)
    straw: std(0x8a7a48), bone: std(0xcfc4a8), white: std(0xd8d4c8),
    sello: paint(0x5a1a12, 0.82), selloDeep: paint(0x120c08, 0.9), selloOld: paint(0x4a2a1a, 0.45),
    chalk: paint(0x6aa0e0, 0.85), scratch: paint(0xc8b898, 0.35), print: paint(0x0d0a08, 0.55),
  };
  return OWN;
}

/* ---------------------------------------------------------- refugios */
const PIECES = {
  cama(g, M, G, o, T) {
    mesh(G.box, M.woodDark, -0.5, 0.09, -1.15, 1.5, 0.18, 0.8, g, true);
    mesh(G.box, o.straw, -0.5, 0.2, -1.15, 1.4, 0.06, 0.72, g);
    mesh(G.cyl, M.cloth, -1.05, 0.27, -1.15, 0.2, 0.55, 0.2, g).rotation.x = Math.PI / 2;   // almohada (un petate)
  },
  manta(g, M, G, o, T, type) {
    const mat = type === 'seguro' ? o.blue : M.cloth;
    if (T.furn.includes('cama')) mesh(G.box, mat, -0.35, 0.25, -1.13, 1.0, 0.05, 0.78, g);
    else { mesh(G.box, mat, -0.2, 0.03, -1.2, 1.3, 0.05, 0.9, g).rotation.y = 0.15; mesh(G.cyl, mat, 0.45, 0.1, -1.25, 0.2, 0.8, 0.2, g).rotation.x = Math.PI / 2; }
  },
  mesa(g, M, G) {
    mesh(G.box, M.wood, 1.15, 0.72, -1.0, 1.0, 0.06, 0.6, g, true);
    for (const [x, z] of [[0.72, -1.25], [1.58, -1.25], [0.72, -0.75], [1.58, -0.75]]) mesh(G.box, M.woodDark, x, 0.35, z, 0.06, 0.7, 0.06, g);
    mesh(G.cyl, M.scrap, 1.3, 0.8, -1.05, 0.14, 0.1, 0.14, g);                          // un cazo
    mesh(G.plane, M.paper, 0.95, 0.756, -0.95, 0.22, 0.3, 1, g).rotation.set(-Math.PI / 2, 0, 0.3);
  },
  hoguera(g, M, G) {
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; mesh(G.rock, M.stone, 0.2 + Math.cos(a) * 0.4, 0.08, 0.7 + Math.sin(a) * 0.4, 0.2, 0.15, 0.18, g); }
    mesh(G.disc, M.ash, 0.2, 0.015, 0.7, 0.32, 0.32, 1, g).rotation.x = -Math.PI / 2;
    for (let k = 0; k < 3; k++) mesh(G.cyl, M.bark, 0.2, 0.1, 0.7, 0.08, 0.6, 0.08, g).rotation.set(Math.PI / 2, k * 1.05, 0);
    const e = new THREE.Mesh(G.ball, M.ember); e.position.set(0.2, 0.07, 0.7); e.scale.set(0.42, 0.12, 0.42); e.userData.ember = true; g.add(e);
    g.userData.ember = e;
  },
  recipiente(g, M, G) {
    mesh(G.cyl, M.stoneOdd, 1.5, 0.22, -0.25, 0.32, 0.44, 0.32, g, true);
    mesh(G.cyl, M.stoneDark, 1.55, 0.15, 0.1, 0.24, 0.3, 0.24, g);
    mesh(G.cyl, M.woodDark, 1.25, 0.2, -0.5, 0.3, 0.4, 0.3, g);                       // un cubo
  },
  almacen(g, M, G) {
    const c = new THREE.Group(); c.position.set(-1.45, 0, 0.1); c.rotation.y = Math.PI / 2; g.add(c);
    mesh(G.box, M.woodDark, 0, 0.25, 0, 0.85, 0.5, 0.5, c, true);
    mesh(G.box, M.bronze, 0, 0.36, 0, 0.88, 0.05, 0.53, c);
  },
  cerradura(g, M, G) { mesh(G.box, M.bronze, -1.18, 0.33, 0.1, 0.05, 0.12, 0.1, g); },
  puerta(g, M, G) {
    const d = new THREE.Group(); d.position.set(1.35, 0, 1.0); d.rotation.y = 0.9; g.add(d);
    for (let k = 0; k < 4; k++) mesh(G.box, k % 2 ? M.wood : M.woodDark, (k - 1.5) * 0.24, 0.95, 0, 0.22, 1.9, 0.06, d, true);
    mesh(G.box, M.woodDark, 0, 1.45, 0.05, 1.0, 0.1, 0.04, d); mesh(G.box, M.woodDark, 0, 0.45, 0.05, 1.0, 0.1, 0.04, d);
  },
  provisiones(g, M, G) {
    mesh(G.ball, M.cloth, 0.45, 0.2, -1.5, 0.45, 0.4, 0.4, g);
    mesh(G.ball, M.clothRed, 0.78, 0.15, -1.55, 0.35, 0.3, 0.32, g);
  },
  herramientas(g, M, G) {
    for (const [x, rz, head] of [[0.25, 0.18, 1], [0.05, -0.12, 0]]) {
      const t = new THREE.Group(); t.position.set(x, 0, -1.78); t.rotation.z = rz; t.rotation.x = -0.18; g.add(t);
      mesh(G.cyl, M.bark, 0, 0.55, 0, 0.05, 1.1, 0.05, t);
      if (head) mesh(G.box, M.scrap, 0, 1.08, 0, 0.32, 0.08, 0.08, t); else mesh(G.cone, M.scrap, 0, 1.12, 0, 0.12, 0.25, 0.06, t);
    }
  },
  medico(g, M, G, o) {
    mesh(G.box, o.white, 1.45, 0.1, 0.4, 0.38, 0.2, 0.28, g);
    mesh(G.box, M.clothRed, 1.45, 0.205, 0.4, 0.2, 0.01, 0.06, g); mesh(G.box, M.clothRed, 1.45, 0.205, 0.4, 0.06, 0.01, 0.2, g);
    mesh(G.cyl, o.white, 1.2, 0.05, 0.6, 0.1, 0.25, 0.1, g).rotation.z = Math.PI / 2;   // un rollo de venda
  },
  escombro(g, M, G, o, T, type, seed) {
    for (let k = 0; k < 6; k++) { const a = ((seed >> k) & 7) / 8 * Math.PI * 2; mesh(G.rock, k % 2 ? M.stone : M.stoneDark, Math.cos(a) * 1.3, 0.12, 0.2 + Math.sin(a) * 1.1, 0.35 + (k % 3) * 0.1, 0.25, 0.3, g).rotation.y = a; }
    mesh(G.box, M.woodDark, -0.9, 0.06, 0.8, 1.4, 0.06, 0.2, g).rotation.y = 0.6;
  },
};

/** Barricada: tablas en pie (seguro) o caídas (por reparar). Se cambia sola al repararlo. */
function barricade(g, M, G) {
  const up = new THREE.Group(), down = new THREE.Group();
  for (let k = 0; k < 4; k++) mesh(G.box, k % 2 ? M.wood : M.woodDark, -1.5 + k * 0.32, 0.8, 1.6, 0.26, 1.6, 0.07, up);
  mesh(G.box, M.woodDark, -1.0, 1.25, 1.64, 1.4, 0.1, 0.05, up);
  for (let k = 0; k < 4; k++) { const m = mesh(G.box, k % 2 ? M.wood : M.woodDark, -1.2 + k * 0.4, 0.04 + k * 0.01, 1.4 + (k % 2) * 0.2, 0.26, 1.6, 0.07, down); m.rotation.set(-Math.PI / 2, 0, 0.2 * (k - 1.5)); }
  g.add(up); g.add(down);
  g.userData.barricade = [up, down];   // en lista: mergeStatic no los funde
}

/** Escondite: un biombo de tablas delante del hueco. */
function screen(g, M, G) {
  for (let k = 0; k < 5; k++) { const m = mesh(G.box, k % 2 ? M.wood : M.woodDark, -1.0 + k * 0.42, 0.7, 1.0 - Math.abs(k - 2) * 0.12, 0.3, 1.4, 0.06, g, true); m.rotation.z = (k - 2) * 0.05; }
}

export function buildRefugio(p) {
  const M = exMats(), G = exGeos(), o = own(), g = new THREE.Group(), T = REFUGE_TYPES[p.rtype] || REFUGE_TYPES.seguro;
  const seed = hashString(p.id);
  for (const f of T.furn) PIECES[f]?.(g, M, G, o, T, p.rtype, seed);
  if (p.rtype === 'escondite') screen(g, M, G);
  if (T.repair) barricade(g, M, G);
  g.userData.refugio = true;
  g.userData.rot = p.rot ?? 0;
  return g;
}

/** Cada fotograma: brasas y barricada según el estado (reparado o no). */
export function animateRefugio(o, p, now) {
  const e = o.userData.ember; if (e) e.scale.y = 0.12 + 0.04 * Math.sin(now * 7 + p.x);
  const b = o.userData.barricade; if (b) { const ok = p.state === 'seguro'; b[0].visible = ok; b[1].visible = !ok; }
}

/* ---------------------------------------------------------- la Vigilia */

/** El Sello en el muro: círculo, raya que baja y travesaño (pintado o tallado). */
function sello(g, p) {
  const G = exGeos(), o = own();
  const s = new THREE.Group(); s.position.set(0, 1.55, -0.135); g.add(s);
  const mat = p.deep ? o.selloDeep : o.sello;
  mesh(G.ring, mat, 0, 0.22, 0, 0.26, 0.26, 1, s);
  mesh(G.plane, mat, 0, -0.16, 0.001, 0.06, 0.52, 1, s);
  mesh(G.plane, mat, 0, -0.42, 0.001, 0.36, 0.06, 1, s);
  if (p.tier === 'cerca' && /revés/.test(p.text)) {   // el antiguo, del revés, debajo
    const r = new THREE.Group(); r.position.set(0.05, -0.02, -0.002); r.rotation.z = Math.PI; s.add(r);
    mesh(G.ring, o.selloOld, 0, 0.22, 0, 0.3, 0.3, 1, r); mesh(G.plane, o.selloOld, 0, -0.16, 0, 0.07, 0.52, 1, r); mesh(G.plane, o.selloOld, 0, -0.42, 0, 0.4, 0.07, 1, r);
  }
  if (p.tier === 'medio' && /raya por cada día/.test(p.text)) for (let k = 0; k < 19; k++) mesh(G.plane, mat, -0.45 + (k % 10) * 0.1, -0.7 - Math.floor(k / 10) * 0.16, 0.001, 0.025, 0.12, 1, s);
  g.userData.rot = faceRot([-p.face[0], -p.face[1]]);
}

/** Cartel: poste y tabla con forma de flecha que apunta a p.dir. */
function cartel(g, p) {
  const M = exMats(), G = exGeos(), o = own();
  mesh(G.box, M.woodDark, 0, 0.95, 0, 0.12, 1.9, 0.12, g, true);
  const b = new THREE.Group(); b.position.set(0, 1.55, 0.35); g.add(b);
  mesh(G.box, M.wood, 0, 0, 0, 0.05, 0.34, 0.85, b, true);
  const tip = mesh(G.cone, M.wood, 0, 0, 0.55, 0.32, 0.28, 0.05, b); tip.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  // la flecha pintada en las dos caras
  for (const sx of [-1, 1]) {
    mesh(G.plane, o.selloDeep, sx * 0.03, 0, 0.1, 0.5, 0.05, 1, b).rotation.y = sx * Math.PI / 2;
    if (!p.truth) { const m = mesh(G.plane, o.scratch, sx * 0.029, 0.02, 0.05, 0.45, 0.07, 1, b); m.rotation.set(0, sx * Math.PI / 2, 0.5); }   // la flecha rascada de debajo
  }
  if (p.chalk) { const c = mesh(G.plane, o.chalk, 0, 0.9, 0.065, 0.06, 0.5, 1, g); c.rotation.z = Math.PI; mesh(G.cone, o.chalk, 0, 0.6, 0.065, 0.16, 0.16, 0.01, g).rotation.x = Math.PI / 2; }
  g.userData.rot = faceRot(p.dir);
}

/** Rastros: huellas, tajos, huesos. Se orientan hacia p.dir. */
function rastro(g, p) {
  const M = exMats(), G = exGeos(), o = own();
  const k = p.rk;
  if (k === 'bajan' || k === 'suben') {
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 0.16 : -0.16, z = -2.6 + i * 0.4;
      if (k === 'bajan') { mesh(G.disc, o.print, side, 0.012, z, 0.09, 0.16, 1, g).rotation.x = -Math.PI / 2; mesh(G.disc, o.print, side, 0.012, z + 0.15, 0.07, 0.07, 1, g).rotation.x = -Math.PI / 2; }
      else if (i % 2 === 0) for (let t = 0; t < 4; t++) { const m = mesh(G.plane, o.print, side + (t - 1.5) * 0.07, 0.013, z + 0.12, 0.035, 0.3, 1, g); m.rotation.set(-Math.PI / 2, 0, (t - 1.5) * 0.12); }
    }
  } else if (k === 'tajos') {
    mesh(G.box, M.stoneDark, 0, 0.45, 0, 1.2, 0.9, 0.6, g, true);   // un bloque caído, marcado
    for (let t = 0; t < 4; t++) { const m = mesh(G.plane, o.selloDeep, -0.3 + t * 0.18, 0.55, 0.301, 0.04, 0.55, 1, g); m.rotation.z = 0.5; }
    const sw = new THREE.Group(); sw.position.set(0.9, 0.03, 0.4); sw.rotation.y = 0.7; g.add(sw);
    mesh(G.box, M.rust, 0, 0, 0, 0.08, 0.04, 1.1, sw); mesh(G.box, M.woodDark, 0, 0, -0.65, 0.3, 0.05, 0.07, sw);
  } else if (k === 'huesos') {
    for (let t = 0; t < 4; t++) { const m = mesh(G.cyl, o.bone, (t - 1.5) * 0.35, 0.08, (t % 2) * 0.3, 0.12, 1.5 - t * 0.1, 0.12, g); m.rotation.set(Math.PI / 2, 0, (t - 1.5) * 0.4); }
    for (let t = 0; t < 5; t++) { const m = mesh(G.ring, o.bone, 0.9, 0.25, -0.6 + t * 0.22, 0.5, 0.5, 1, g); m.rotation.y = Math.PI / 2; }
  }
  g.userData.rot = faceRot(p.dir || [0, 1]);
}

/** Documento: una caja con un papel sujeto con una piedra. */
function documento(g) {
  const M = exMats(), G = exGeos();
  mesh(G.box, M.woodDark, 0, 0.22, 0, 0.5, 0.44, 0.4, g, true);
  mesh(G.plane, M.paper, 0, 0.445, 0, 0.3, 0.36, 1, g).rotation.set(-Math.PI / 2, 0, 0.25);
  mesh(G.rock, M.stone, 0.08, 0.48, 0.05, 0.12, 0.08, 0.1, g);
}

/** Para discovery3d.buildExPropRaw: los cuatro tipos de la Vigilia (o null). */
export function buildVigilia(p, g) {
  switch (p.kind) {
    case 'sello': sello(g, p); return true;
    case 'cartel': cartel(g, p); return true;
    case 'rastro': rastro(g, p); return true;
    case 'documento': documento(g); return true;
    default: return false;
  }
}
