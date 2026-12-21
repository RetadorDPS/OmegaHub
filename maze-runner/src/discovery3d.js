/* =============================================================
   Misión 4B — la parte visual de la exploración (ADR-015).

   Piezas low-poly con geometrías y materiales compartidos (móvil primero):
   las construye y descarga src/stream3d.js por bloques, como los cofres y
   las vetas de la M3. Aquí no hay lógica de juego: el estado se lee de
   game.disc (src/discovery.js).

   · Recursos: una forma reconocible por tipo (troncos, matas, hongos,
     cristales, chatarra…); los raros, con un destello lento.
   · Secretos: la pista es SUTIL y está en el propio muro (enredaderas,
     grieta que silba, un sillar distinto, agua que se cuela, el Ojo
     tallado, escombros) y en el suelo delante; nunca un icono flotante.
   · Peligros: se reconocen antes de pisarlos (barro brillante con
     burbujas, neblina amarilla, espinas con bayas, polvo que cae, roca
     mojada); las trampas ocultas (losas, saeteras) sólo de cerca.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { DIL, DOOR_THICK } from './world.js';
import { hashString } from './rng.js';
import { buildRemains } from './explore3d.js';
import { buildVigilia } from './refugios3d.js';
import { buildVestido, animateVestido } from './vestido3d.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

/* ---------------------------------------------------------- materiales y geometrías */
let MM = null;
function mats() {
  if (MM) return MM;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const glow = (c, i = 0.6, o = {}) => std({ color: new THREE.Color(c).multiplyScalar(0.45), emissive: c, emissiveIntensity: i, roughness: 0.35, ...o });
  const basic = (c, op, o = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, ...o });
  MM = {
    bark: std({ color: 0x5a3d22 }), wood: std({ color: 0x7a5530 }), woodDark: std({ color: 0x3f2a18 }),
    leaf: std({ color: 0x3f6a2a, side: THREE.DoubleSide }), leafLight: std({ color: 0x6a9a3a }), grass: std({ color: 0x8a9a4a }),
    resin: glow(0xa05a18, 0.15), amber: glow(0xc87820, 0.3),
    stem: std({ color: 0xcfc0a0 }), cap: std({ color: 0x8a3a2a }), capPale: std({ color: 0xb09a6a }),
    root: std({ color: 0x5a4030 }), reed: std({ color: 0xa0a060 }), sap: std({ color: 0x0d0d0d, roughness: 0.15, metalness: 0.3 }),
    stone: std({ color: 0x5e564a }), stoneDark: std({ color: 0x3e3830 }), stoneOdd: std({ color: 0x6c604a }),
    shard: std({ color: 0x7a7468 }), bronze: std({ color: 0x7a6038, metalness: 0.6, roughness: 0.45 }),
    relic: std({ color: 0x6f7a5c, roughness: 0.6 }), ore: std({ color: 0x5d6a78, metalness: 0.45, roughness: 0.45 }),
    crystal: glow(0x4ab0d8, 0.35, { transparent: true, opacity: 0.85 }), lumita: glow(0x2a50e0, 0.6),
    scrap: std({ color: 0x55575a, metalness: 0.6, roughness: 0.6 }), steel: std({ color: 0x9aa0a8, metalness: 0.85, roughness: 0.3 }),
    gold: std({ color: 0xc9a24a, metalness: 0.75, roughness: 0.3 }), rust: std({ color: 0x6e3b22, metalness: 0.3, roughness: 0.8 }),
    cloth: std({ color: 0x6a5a40, side: THREE.DoubleSide }), clothRed: std({ color: 0x7a2e22 }), ash: std({ color: 0x2a2622 }),
    paper: std({ color: 0xa89c84, side: THREE.DoubleSide }),
    mud: std({ color: 0x2b2116, roughness: 0.18, metalness: 0.1 }), bubble: std({ color: 0x4a3a26, roughness: 0.1 }),
    gas: basic(0xb8b04a, 0.16), thorn: std({ color: 0x2f3a1a }), berry: std({ color: 0xa01818, roughness: 0.4 }),
    wet: std({ color: 0x34424c, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.75 }),
    slab: basic(0x000000, 0.12), slabPale: basic(0xfff4dc, 0.07),
    hole: new THREE.MeshBasicMaterial({ color: 0x0a0908 }), carve: basic(0x15120e, 0.55), crack: basic(0x0d0b09, 0.85),
    vine: std({ color: 0x35571f, side: THREE.DoubleSide }), water: basic(0xcfe4ec, 0.35),
    lit: basic(0xffd27a, 0, { blending: THREE.AdditiveBlending }), glint: basic(0xfff2c0, 0, { blending: THREE.AdditiveBlending }),
    dust: new THREE.PointsMaterial({ color: 0xb8a888, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false }),
    ember: new THREE.MeshBasicMaterial({ color: 0xff8a3a }),
  };
  // los colores lisos se ven mucho más claros que los muros con textura (ACES, exposición 1,3) bajo la
  // linterna: se oscurecen todos por igual (los que brillan, no)
  for (const m of Object.values(MM)) if (m.isMeshStandardMaterial && m.emissive.getHex() === 0) m.color.multiplyScalar(0.3);
  return MM;
}
let GG = null;
function geos() {
  if (GG) return GG;
  GG = {
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), cone: new THREE.ConeGeometry(0.5, 1, 6),
    rock: new THREE.DodecahedronGeometry(0.5, 0), ball: new THREE.SphereGeometry(0.5, 8, 6), plane: new THREE.PlaneGeometry(1, 1),
    gear: new THREE.TorusGeometry(0.5, 0.17, 4, 10), disc: new THREE.CircleGeometry(1, 18), ring: new THREE.RingGeometry(0.8, 1, 18),
    cap: new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
  };
  const pts = new Float32Array(36 * 3);
  for (let i = 0; i < 36; i++) { pts[i * 3] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 1.6; pts[i * 3 + 1] = (i / 36) * 4; pts[i * 3 + 2] = (Math.sin(i * 78.233) * 12345.678 % 1) * 1.6; }
  GG.dust = new THREE.BufferGeometry(); GG.dust.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return GG;
}
/** EXP-01B: materiales, geometrías y ayudante compartidos con src/refugios3d.js. */
export { mats as exMats, geos as exGeos, mesh as exMesh, faceRot as exFaceRot };
/** Geometrías que no se liberan al descargar un bloque (las comparte todo). */
export function exSharedGeos() { return Object.values(geos()); }

function mesh(geo, mat, x, y, z, sx, sy, sz, parent, shadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const rnd = (seed, k) => { const x = Math.sin(seed * 0.0001 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Giro que pone el +Z local mirando hacia (fx, fy) del plano del mundo. */
const faceRot = (f) => Math.atan2(f[0], f[1]);
function glint(g, y, s = 0.5) {
  const m = new THREE.Mesh(geos().ball, mats().glint.clone());
  m.position.y = y; m.scale.setScalar(s); g.add(m);
  m.userData.own = [m.material];
  g.userData.glint = m;
}

/* ---------------------------------------------------------- recursos */
function resLook(id, g, seed) {
  const M = mats(), G = geos();
  const r = (k) => rnd(seed, k);
  switch (id) {
    case 'madera': for (let k = 0; k < 3; k++) { const m = mesh(G.cyl, M.bark, (k - 1) * 0.28, 0.16 + (k === 1 ? 0.24 : 0), 0, 0.3, 1.3, 0.3, g, true); m.rotation.z = Math.PI / 2; m.rotation.y = (r(k) - 0.5) * 0.4; } break;
    case 'fibra': for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; const m = mesh(G.cone, M.grass, Math.cos(a) * 0.18, 0.35, Math.sin(a) * 0.18, 0.08, 0.7 + r(k) * 0.3, 0.08, g); m.rotation.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); } break;
    case 'resina': mesh(G.cyl, M.bark, 0, 0.25, 0, 0.6, 0.5, 0.6, g, true); for (let k = 0; k < 3; k++) mesh(G.ball, M.resin, Math.cos(k * 2.1) * 0.3, 0.3 + k * 0.06, Math.sin(k * 2.1) * 0.3, 0.12, 0.16, 0.12, g); break;
    case 'hierba': for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + r(k); mesh(G.ball, k % 2 ? M.leafLight : M.leaf, Math.cos(a) * 0.22, 0.1, Math.sin(a) * 0.22, 0.3, 0.12, 0.18, g).rotation.y = a; } mesh(G.ball, M.paper, 0, 0.18, 0, 0.06, 0.06, 0.06, g); break;
    case 'hongo': for (let k = 0; k < 4; k++) { const a = k * 1.7, d = 0.12 + k * 0.08, h = 0.18 + r(k) * 0.2; mesh(G.cyl, M.stem, Math.cos(a) * d, h / 2, Math.sin(a) * d, 0.07, h, 0.07, g); mesh(G.cap, k % 2 ? M.cap : M.capPale, Math.cos(a) * d, h - 0.02, Math.sin(a) * d, 0.28, 0.2, 0.28, g); } break;
    case 'raiz': for (let k = 0; k < 4; k++) { const m = mesh(G.cyl, M.root, (r(k) - 0.5) * 0.5, 0.06, (k - 1.5) * 0.15, 0.09, 0.9, 0.09, g); m.rotation.set(Math.PI / 2, 0, (r(k + 9) - 0.5) * 1.2); } break;
    case 'junco': for (let k = 0; k < 9; k++) { const m = mesh(G.cyl, M.reed, (r(k) - 0.5) * 0.5, 0.6, (r(k + 3) - 0.5) * 0.5, 0.03, 1.2 + r(k + 6) * 0.4, 0.03, g); m.rotation.z = (r(k + 1) - 0.5) * 0.3; } break;
    case 'savia': mesh(G.cyl, M.woodDark, 0, 0.35, 0, 0.55, 0.7, 0.55, g, true); for (let k = 0; k < 3; k++) mesh(G.ball, M.sap, Math.cos(k * 2) * 0.28, 0.45 - k * 0.1, Math.sin(k * 2) * 0.28, 0.1, 0.22, 0.1, g); mesh(G.disc, M.sap, 0, 0.012, 0.35, 0.3, 0.3, 1, g).rotation.x = -Math.PI / 2; glint(g, 0.6); break;
    case 'fragmento': for (let k = 0; k < 5; k++) { const m = mesh(G.box, M.shard, (r(k) - 0.5) * 0.7, 0.05, (r(k + 4) - 0.5) * 0.7, 0.3, 0.06, 0.2, g); m.rotation.set(r(k) * 0.4, r(k + 2) * 3, 0); } break;
    case 'engranaje': for (let k = 0; k < 2; k++) { const m = mesh(G.gear, M.bronze, (k - 0.5) * 0.4, 0.06, 0, 0.32 - k * 0.08, 0.32 - k * 0.08, 0.32, g); m.rotation.x = -Math.PI / 2; } mesh(G.box, M.stoneDark, 0.1, 0.08, 0.3, 0.4, 0.16, 0.25, g); break;
    case 'reliquia': mesh(G.box, M.stone, 0, 0.12, 0, 0.45, 0.24, 0.45, g, true); mesh(G.cyl, M.relic, 0, 0.36, 0, 0.14, 0.26, 0.14, g); mesh(G.ball, M.relic, 0, 0.55, 0, 0.16, 0.16, 0.16, g); mesh(G.ring, M.gold, 0, 0.55, 0.08, 0.05, 0.05, 1, g); glint(g, 0.6); break;
    case 'piedra': for (let k = 0; k < 4; k++) mesh(G.rock, M.stone, (r(k) - 0.5) * 0.6, 0.15, (r(k + 5) - 0.5) * 0.6, 0.4 - k * 0.05, 0.3, 0.4, g).rotation.y = k; break;
    case 'mineral': for (let k = 0; k < 4; k++) mesh(G.rock, k ? M.ore : M.stoneDark, (r(k) - 0.5) * 0.6, 0.15, (r(k + 5) - 0.5) * 0.6, 0.36, 0.3, 0.34, g).rotation.set(k, k * 2, 0); break;
    case 'cristal': mesh(G.rock, M.stoneDark, 0, 0.1, 0, 0.6, 0.25, 0.5, g); for (let k = 0; k < 4; k++) { const m = mesh(G.cone, M.crystal, (k - 1.5) * 0.12, 0.3, (r(k) - 0.5) * 0.2, 0.12, 0.45 + r(k) * 0.3, 0.12, g); m.rotation.z = (k - 1.5) * 0.3; } break;
    case 'lumita': mesh(G.rock, M.stoneDark, 0, 0.12, 0, 0.7, 0.3, 0.6, g); for (let k = 0; k < 3; k++) { const m = mesh(G.cone, M.lumita, (k - 1) * 0.15, 0.35, 0, 0.14, 0.55, 0.14, g); m.rotation.z = (k - 1) * 0.35; } glint(g, 0.5, 0.6); break;
    case 'chatarra': for (let k = 0; k < 4; k++) { const m = mesh(G.box, k % 2 ? M.scrap : M.rust, (r(k) - 0.5) * 0.6, 0.1 + k * 0.03, (r(k + 2) - 0.5) * 0.6, 0.35, 0.12, 0.25, g); m.rotation.set(r(k) * 0.5, r(k + 1) * 3, 0); } break;
    case 'acero': for (let k = 0; k < 3; k++) mesh(G.box, M.steel, 0, 0.06 + k * 0.1, (k - 1) * 0.05, 0.9, 0.08, 0.12, g).rotation.y = (k - 1) * 0.15; break;
    case 'insignia': mesh(G.rock, M.stone, 0, 0.14, 0, 0.5, 0.28, 0.5, g); { const m = mesh(G.disc, M.gold, 0, 0.29, 0, 0.16, 0.16, 1, g); m.rotation.x = -Math.PI / 2 + 0.3; } glint(g, 0.45); break;
    case 'ambar': for (let k = 0; k < 3; k++) { const m = mesh(G.cyl, M.root, (k - 1) * 0.25, 0.08, 0, 0.12, 0.8, 0.12, g); m.rotation.set(Math.PI / 2, 0, (k - 1) * 0.6); } mesh(G.ball, M.amber, 0, 0.2, 0, 0.28, 0.24, 0.22, g); glint(g, 0.35); break;
    default: mesh(G.rock, M.stone, 0, 0.15, 0, 0.4, 0.3, 0.4, g);
  }
}

/* ---------------------------------------------------------- secretos */
const SYM_LOOK = {   // forma del signo tallado: anillos, triángulo, cruz, ojo…
  ojo: (g, M, G) => { mesh(G.ring, M.carve, 0, 0, 0, 0.18, 0.12, 1, g); mesh(G.disc, M.carve, 0, 0, 0.001, 0.05, 0.05, 1, g); },
  sol: (g, M, G) => { mesh(G.ring, M.carve, 0, 0, 0, 0.14, 0.14, 1, g); for (let k = 0; k < 6; k++) { const m = mesh(G.plane, M.carve, Math.cos(k) * 0.2, Math.sin(k) * 0.2, 0, 0.1, 0.025, 1, g); m.rotation.z = k; } },
  luna: (g, M, G) => { mesh(G.ring, M.carve, 0, 0, 0, 0.18, 0.18, 1, g); mesh(G.disc, M.stoneOdd, 0.06, 0.03, 0.001, 0.15, 0.15, 1, g); },
  espiral: (g, M, G) => { for (let k = 0; k < 3; k++) { const r = 0.06 + k * 0.06; const m = mesh(G.ring, M.carve, k * 0.02, 0, 0, r, r, 1, g); m.scale.set(r, r, 1); } },
};
function carveSym(sym, parent, z) {
  const M = mats(), G = geos(), g = new THREE.Group();
  (SYM_LOOK[sym] || SYM_LOOK.ojo)(g, M, G);
  g.position.z = z; parent.add(g);
  return g;
}

/** Pistas en las dos caras del portón secreto (se abren con sus hojas). */
export function decorateSecretGate(halves, g, h) {
  const M = mats(), G = geos(), t = DOOR_THICK / 2 + 0.015, seed = hashString(g.id);
  for (const half of halves) {
    const side = half.userData.side;
    const u = side * DIL / 4;           // centro de la hoja a lo largo del muro
    for (const zf of [1, -1]) {
      const z = zf * t, rot = zf > 0 ? 0 : Math.PI;
      const put = (geo, mat, x, y, sx, sy, rz = 0) => { const m = mesh(geo, mat, x, y, z, sx, sy, 1, half); m.rotation.set(0, rot, rz); return m; };
      switch (g.secret) {
        case 'vegetacion':   // enredaderas que cuelgan más espesas que en el resto del muro
          for (let k = 0; k < 6; k++) { const x = u + (rnd(seed, k + side * 7) - 0.5) * 2.4; put(G.plane, M.vine, x, h * 0.55 - rnd(seed, k) * 0.6, 0.35, h * (0.55 + rnd(seed, k + 3) * 0.3)); }
          break;
        case 'grieta':       // una grieta fina que baja en zigzag (silba: lo pone el sonido)
          if (side > 0) for (let k = 0; k < 6; k++) { const x0 = k % 2 ? 0.1 : -0.06, x1 = k % 2 ? -0.06 : 0.1, y0 = 0.4 + k * 0.4, len = Math.hypot(x1 - x0, 0.4) + 0.03; put(G.plane, M.crack, (x0 + x1) / 2, y0 + 0.2, 0.035, len, -Math.atan2(x1 - x0, 0.4)); }
          break;
        case 'piedra':       // un sillar de otro tono, con las juntas limpias
          if (side < 0) { const m = mesh(G.box, M.stoneOdd, -0.9, 1.0, z * 0.98, 0.9, 0.55, 0.04, half); m.rotation.y = rot; }
          break;
        case 'agua':         // agua que se cuela por la base y una franja más oscura
          put(G.plane, M.wet, u, 0.35, DIL / 2 - 0.1, 0.7);
          break;
        case 'combinacion':  // el Ojo Abierto tallado en el centro
          if (side > 0) { const s = carveSym('ojo', half, z); s.position.set(0.05, 1.5, z); s.rotation.y = rot; s.scale.setScalar(0.9); }
          break;
        default: break;
      }
    }
  }
}

function buildTrigger(p, g) {
  const M = mats(), G = geos(), seed = hashString(p.id);
  switch (p.how) {
    case 'vegetacion': for (let k = 0; k < 5; k++) mesh(G.ball, M.leaf, (rnd(seed, k) - 0.5) * 1.2, 0.08, (rnd(seed, k + 4) - 0.2) * 1.0, 0.35, 0.12, 0.25, g); break;
    case 'grieta': for (let k = 0; k < 4; k++) { const m = mesh(G.plane, M.crack, (k - 1.5) * 0.25, 0.014 + k * 0.001, 0.6 + (k % 2) * 0.12, 0.6, 0.05, 1, g); m.rotation.set(-Math.PI / 2, 0, (rnd(seed, k) - 0.5) * 1.4); } break;
    case 'agua': for (let k = 0; k < 2; k++) { const m = mesh(G.ring, M.water.clone(), 0, 0.03 + k * 0.002, 0.8, 0.4, 0.4, 1, g); m.rotation.x = -Math.PI / 2; m.userData.ripple = k; m.userData.own = [m.material]; } break;
    case 'piedra': mesh(G.rock, M.stoneOdd, 0.6, 0.06, 0.8, 0.18, 0.1, 0.16, g); break;
    case 'escombro': break;
    default: break;
  }
}

/* ---------------------------------------------------------- piezas */
function buildChestEx(p, gold) {
  const M = mats(), G = geos(), g = new THREE.Group();
  const s = gold ? 1 : 0.7;
  mesh(G.box, gold ? M.wood : M.woodDark, 0, 0.32 * s, 0, 1.1 * s, 0.64 * s, 0.7 * s, g, true);
  for (const x of [-0.42, 0, 0.42]) mesh(G.box, gold ? M.gold : M.rust, x * s, 0.33 * s, 0, 0.07 * s, 0.66 * s, 0.72 * s, g);
  const lid = new THREE.Group(); lid.position.set(0, 0.64 * s, -0.35 * s); g.add(lid);
  mesh(G.box, M.woodDark, 0, 0.1 * s, 0.35 * s, 1.12 * s, 0.2 * s, 0.72 * s, lid, true);
  if (gold) { mesh(G.box, M.gold, 0, 0.0, 0.72, 0.16, 0.16, 0.05, lid); carveSym('ojo', lid, 0.72).position.set(0, 0.12, 0.72); }
  g.userData.lid = lid;
  if (!gold) { mesh(G.ball, M.cloth, 0.75, 0.22, 0.1, 0.45, 0.42, 0.4, g); }
  return g;
}

/** Fusiona lo estático de una pieza: una malla por material (menos llamadas de dibujo).
 *  No toca lo que se anima (lo que cuelga de `userData` de la pieza o tiene su propio
 *  `userData`), lo oculto ni lo que no es malla. Las geometrías nuevas son de la pieza
 *  y stream3d las libera al descargar el bloque. */
export function mergeStatic(g) {
  const keep = new Set();
  const mark = (o) => o.traverse((c) => keep.add(c));
  // cualquier nodo que guarde referencias a otros (lo que se anima o se oculta) los protege a ellos y a sí mismo
  g.traverse((n) => {
    let refs = false;
    for (const v of Object.values(n.userData)) {
      if (v?.isObject3D) { mark(v); refs = true; } else if (Array.isArray(v)) for (const e of v) if (e?.isObject3D) { mark(e); refs = true; }
    }
    if (refs && n !== g) mark(n);
  });
  // los grupos que se animan o se ocultan enteros (tapa, losas, mochila…) se fusionan por dentro
  const inner = new Set();
  g.traverse((n) => { for (const v of Object.values(n.userData)) for (const e of (Array.isArray(v) ? v : [v])) if (e?.isObject3D && !e.isMesh && e !== g && e.children.length) inner.add(e); });
  for (const n of inner) mergeStatic(n);
  const groups = new Map();
  g.traverse((m) => {
    if (m === g || !m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || keep.has(m) || !m.visible || Object.keys(m.userData).length) return;
    for (let a = m.parent; a && a !== g; a = a.parent) if (!a.visible || keep.has(a)) return;
    const geo = m.geometry, sig = Object.keys(geo.attributes).sort().join(',') + (geo.index ? ':i' : ':n');
    const key = m.material.uuid + '|' + sig + '|' + (m.castShadow ? 1 : 0);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  });
  const rel = new THREE.Matrix4();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => {
      m.updateMatrix(); rel.copy(m.matrix);
      for (let a = m.parent; a && a !== g; a = a.parent) { a.updateMatrix(); rel.premultiply(a.matrix); }
      return m.geometry.clone().applyMatrix4(rel);
    });
    const merged = mergeGeometries(parts, false);
    for (const q of parts) q.dispose();
    if (!merged) continue;
    const one = new THREE.Mesh(merged, list[0].material);
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    for (const m of list) m.parent.remove(m);
    g.add(one);
  }
  return g;
}

/** Pieza 3D de un punto de interés de la M4B (o de un peligro). */
export function buildExProp(p, world) {
  if (p.hz) return mergeStatic(buildHazard(p, world));
  return mergeStatic(buildExPropRaw(p, world));
}

function buildExPropRaw(p, world) {
  const M = mats(), G = geos(), g = new THREE.Group(), seed = hashString(p.id);
  if (buildVigilia(p, g)) return g;   // EXP-01B §8: documentos, el Sello, carteles y rastros
  if (buildVestido(p, g)) return g;   // EXP-01B §5: caídos, mochilas, mapas, mensajes y decorado de la R3
  switch (p.kind) {
    case 'resource': case 'rare': resLook(p.res, g, seed); break;
    case 'explorer': {
      const r = buildRemains({ id: p.id }); r.userData.explore = true; g.add(r);
      mesh(G.box, M.cloth, 0.55, 0.2, 0.25, 0.4, 0.4, 0.25, g, true).rotation.y = 0.4;     // la mochila
      mesh(G.box, M.clothRed, 0.55, 0.42, 0.25, 0.42, 0.06, 0.27, g).rotation.y = 0.4;
      mesh(G.plane, M.paper, -0.3, 0.02, 0.55, 0.25, 0.32, 1, g).rotation.set(-Math.PI / 2, 0, 0.5);   // el cuaderno
      break;
    }
    case 'skeleton': { const r = buildRemains({ id: p.id }); r.userData.explore = true; g.add(r); break; }
    case 'camp': {
      for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; mesh(G.rock, M.stone, Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45, 0.2, 0.15, 0.18, g); }
      mesh(G.disc, M.ash, 0, 0.015, 0, 0.38, 0.38, 1, g).rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) mesh(G.box, M.cloth, s * 0.36, 0.42, -1.3, 0.03, 1.0, 1.5, g, true).rotation.z = s * 0.7;   // lona a dos aguas
      mesh(G.cyl, M.clothRed, 1.1, 0.12, -0.3, 0.24, 1.2, 0.24, g).rotation.x = Math.PI / 2;   // petate
      mesh(G.cyl, M.scrap, -0.75, 0.12, 0.4, 0.26, 0.22, 0.26, g);                           // cazo
      break;
    }
    case 'inscription': {
      mesh(G.box, M.stoneDark, 0, 0.7, 0, 1.0, 1.4, 0.18, g, true);
      for (let k = 0; k < 4; k++) mesh(G.plane, M.carve, 0, 0.45 + k * 0.17, 0.095, 0.7 - (k % 2) * 0.15, 0.03, 1, g);
      carveSym('ojo', g, 0.095).position.set(0, 1.18, 0.095);
      if (p.face) g.userData.rot = faceRot(p.face) + Math.PI;
      break;
    }
    case 'altar': {
      mesh(G.box, M.stone, 0, 0.45, 0, 0.9, 0.9, 0.6, g, true);
      mesh(G.cyl, M.stoneDark, 0, 0.95, 0, 0.55, 0.12, 0.55, g);
      carveSym('ojo', g, 0.305).position.set(0, 0.5, 0.305);
      const e = new THREE.Mesh(G.ball, M.ember); e.position.set(0, 1.02, 0); e.scale.set(0.3, 0.08, 0.3); e.visible = false; g.add(e);
      g.userData.ember = e;
      break;
    }
    case 'secret': buildTrigger(p, g); if (p.face) g.userData.rot = faceRot(p.face); break;
    case 'blocked': {
      const rub = new THREE.Group(); g.add(rub);
      for (let k = 0; k < 11; k++) mesh(G.rock, k % 3 ? M.stone : M.stoneDark, (rnd(seed, k) - 0.5) * 2.2, 0.15 + rnd(seed, k + 2) * 0.5, 0.9 + (rnd(seed, k + 5)) * 0.9, 0.5 + rnd(seed, k + 7) * 0.4, 0.4, 0.5, rub, true).rotation.set(k, k * 2, 0);
      g.userData.rubble = rub;
      if (p.face) g.userData.rot = faceRot(p.face);
      break;
    }
    case 'mystery': {
      mesh(G.box, M.stone, 0, 0.45, 0, 0.7, 0.9, 0.5, g, true);
      const lights = [];
      for (let k = 0; k < 3; k++) { mesh(G.disc, M.carve, (k - 1) * 0.2, 0.75, 0.252, 0.07, 0.07, 1, g); const l = new THREE.Mesh(G.disc, M.lit.clone()); l.position.set((k - 1) * 0.2, 0.75, 0.256); l.scale.set(0.06, 0.06, 1); l.userData.own = [l.material]; g.add(l); lights.push(l); }
      g.userData.lights = lights;
      if (p.face) g.userData.rot = faceRot(p.face) + Math.PI;
      break;
    }
    case 'mechanism': {
      const b = mesh(G.box, M.stoneOdd, 0, 1.0, 0.15, 0.8, 0.5, 0.35, g, true);
      carveSym('ojo', b, 0.51).scale.set(1 / 0.8, 1 / 0.5, 1);
      g.userData.block = b;
      if (p.face) g.userData.rot = faceRot(p.face) + Math.PI;
      break;
    }
    case 'symbol': {
      mesh(G.box, M.stone, 0, 0.55, 0, 0.55, 1.1, 0.4, g, true);
      const s = carveSym(p.sym, g, 0.205); s.position.set(0, 0.8, 0.205);
      const l = new THREE.Mesh(G.disc, M.lit.clone()); l.position.set(0, 0.8, 0.21); l.scale.set(0.24, 0.24, 1); l.userData.own = [l.material]; g.add(l);
      g.userData.light = l;
      if (p.face) g.userData.rot = faceRot(p.face) + Math.PI;
      break;
    }
    case 'vault': return buildChestEx(p, true);
    case 'cache': return buildChestEx(p, false);
    default: return null;
  }
  return g;
}

/* ---------------------------------------------------------- peligros */
function buildHazard(h, world) {
  const M = mats(), G = geos(), g = new THREE.Group(), seed = hashString(h.id), r = h.r;
  g.userData.hz = true;
  switch (h.kind) {
    case 'fango': {
      mesh(G.disc, M.mud, 0, 0.022, 0, r * 0.95, r * 0.8, 1, g).rotation.x = -Math.PI / 2;
      const bub = [];
      for (let k = 0; k < 5; k++) bub.push(mesh(G.ball, M.bubble, (rnd(seed, k) - 0.5) * r, 0.03, (rnd(seed, k + 3) - 0.5) * r * 0.8, 0.12, 0.06, 0.12, g));
      g.userData.bubbles = bub;
      break;
    }
    case 'gas': {
      const puffs = [];
      for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(G.ball, M.gas); m.position.set((rnd(seed, k) - 0.5) * r * 1.2, 0.5 + k * 0.15, (rnd(seed, k + 3) - 0.5) * r * 1.2); m.scale.set(r * 0.9, 0.9, r * 0.9); g.add(m); puffs.push(m); }
      mesh(G.disc, M.mud, 0, 0.02, 0, r * 0.6, r * 0.6, 1, g).rotation.x = -Math.PI / 2;
      g.userData.puffs = puffs;
      break;
    }
    case 'zarzas':
      for (let k = 0; k < 4; k++) {
        const x = (rnd(seed, k) - 0.5) * r * 1.2, z = (rnd(seed, k + 4) - 0.5) * r * 1.2;
        mesh(G.rock, M.thorn, x, 0.3, z, 0.8, 0.6, 0.7, g, true).rotation.y = k;
        for (let j = 0; j < 4; j++) mesh(G.ball, M.berry, x + Math.cos(j * 1.6 + k) * 0.32, 0.35 + (j % 2) * 0.15, z + Math.sin(j * 1.6 + k) * 0.28, 0.06, 0.06, 0.06, g);
        for (let j = 0; j < 3; j++) { const c = mesh(G.cone, M.thorn, x + Math.cos(j * 2.1) * 0.4, 0.4, z + Math.sin(j * 2.1) * 0.35, 0.04, 0.2, 0.04, g); c.rotation.z = Math.cos(j * 2.1) * -1.2; c.rotation.x = Math.sin(j * 2.1) * 1.2; }
      }
      break;
    case 'derrumbe': {
      for (let k = 0; k < 6; k++) mesh(G.rock, M.stone, (rnd(seed, k) - 0.5) * r * 1.4, 0.1, (rnd(seed, k + 2) - 0.5) * r * 1.4, 0.3, 0.2, 0.28, g).rotation.set(k, k, 0);
      for (let k = 0; k < 3; k++) { const m = mesh(G.plane, M.crack, (k - 1) * 0.5, 0.016, (rnd(seed, k + 8) - 0.5), 0.9, 0.05, 1, g); m.rotation.set(-Math.PI / 2, 0, k); }
      const dust = new THREE.Points(G.dust, M.dust); dust.position.set(-0.8, 0, -0.8); dust.visible = false; g.add(dust);
      const fall = [];
      for (let k = 0; k < 3; k++) { const m = mesh(G.rock, M.stoneDark, (k - 1) * 0.6, 6, (rnd(seed, k) - 0.5), 0.45, 0.4, 0.45, g, true); m.visible = false; fall.push(m); }
      g.userData.dust = dust; g.userData.fall = fall;
      break;
    }
    case 'losas': {
      // apenas distinta: baldosas un pelo hundidas con grietas finas (sólo se ve de cerca)
      const tiles = new THREE.Group(); g.add(tiles);
      for (let k = 0; k < 4; k++) { const x = (k % 2 - 0.5) * 0.95, z = (Math.floor(k / 2) - 0.5) * 0.95; mesh(G.plane, M.slab, x, 0.012, z, 0.88, 0.88, 1, tiles).rotation.x = -Math.PI / 2; const c = mesh(G.plane, M.carve, x, 0.016, z, 0.55, 0.02, 1, tiles); c.rotation.set(-Math.PI / 2, 0, rnd(seed, k) * 3); }
      const hole = mesh(G.disc, M.hole, 0, 0.02, 0, 0.95, 0.95, 1, g); hole.rotation.x = -Math.PI / 2; hole.visible = false;
      g.userData.tiles = tiles; g.userData.hole = hole;
      break;
    }
    case 'resbalon':
      mesh(G.disc, M.wet, 0, 0.02, 0, r, r * 0.75, 1, g).rotation.x = -Math.PI / 2;
      break;
    case 'saeteras': {
      mesh(G.plane, M.slabPale, 0, 0.012, 0, 0.85, 0.85, 1, g).rotation.x = -Math.PI / 2;   // la losa algo más clara
      // agujeros finos en los dos muros del pasillo
      const ax = h.axis === 'h' ? [0, 1] : [1, 0];
      for (const s of [-1, 1]) {
        let d = 0.5;
        for (; d < 4; d += 0.25) if (world?.isBlocked?.(h.floor, Math.floor(h.x + ax[0] * s * d), Math.floor(h.y + ax[1] * s * d))) break;
        for (let k = 0; k < 3; k++) {
          const m = mesh(G.box, M.hole, ax[0] * s * (d - 0.02) + (ax[1] ? (k - 1) * 0.25 : 0), 0.7 + (k % 2) * 0.25, ax[1] * s * (d - 0.02) + (ax[0] ? (k - 1) * 0.25 : 0), 0.06, 0.06, 0.06, g);
          void m;
        }
      }
      break;
    }
    default: break;
  }
  return g;
}

/** Estado de una pieza en cada fotograma (recogido, abierto, aviso…). */
export function animateExProp(o, p, game, now, dt) {
  const D = game.disc;
  if (!D) return;
  const st = D.st, u = o.userData;
  if (p.hz) {
    const S = D._hz.get(p.id);
    if (u.bubbles) for (let k = 0; k < u.bubbles.length; k++) { const t = (now * 0.6 + k * 0.37) % 1; u.bubbles[k].scale.setScalar(0.04 + t * 0.12); u.bubbles[k].position.y = 0.03 + t * 0.04; }
    else if (u.puffs) for (let k = 0; k < u.puffs.length; k++) { const m = u.puffs[k]; m.position.y = 0.5 + k * 0.15 + Math.sin(now * 0.7 + k) * 0.15; }
    else if (u.dust) {
      const warn = S && S.warn >= 0;
      u.dust.visible = warn;
      if (warn) u.dust.position.y = -((now * 2.5) % 2);
      const fx = (D.fx || []).filter((e) => e.id === p.id && e.type === 'hazard.fire').pop();
      const ft = fx ? (performance.now() - fx.t) / 1000 : 9;
      for (const m of u.fall) { m.visible = ft < 2.5; m.position.y = Math.max(0.2, 6 - ft * ft * 9.8 * 0.5 * 2); }
    } else if (u.tiles) { const broke = !!st.done[p.id]; u.tiles.visible = !broke; u.hole.visible = broke; }
    return;
  }
  switch (p.kind) {
    case 'mochila': animateVestido(o, p, st); break;   // EXP-01B §5
    case 'resource': case 'rare': o.visible = !D.isTaken(p); if (u.glint) u.glint.material.opacity = 0.12 + 0.5 * Math.pow(Math.max(0, Math.sin(now * 1.3 + p.x)), 8); break;
    case 'vault': case 'cache': if (u.lid) { const tgt = st.done[p.id] ? -1.9 : 0; u.lid.rotation.x += (tgt - u.lid.rotation.x) * Math.min(1, dt * 4); } break;
    case 'altar': if (u.ember) { u.ember.visible = !!st.done[p.id]; if (u.ember.visible) u.ember.scale.y = 0.08 + 0.03 * Math.sin(now * 7); } break;
    case 'blocked': if (u.rubble) { const tgt = st.done[p.secret] ? 0.35 : 1; const s = u.rubble.scale.x + (tgt - u.rubble.scale.x) * Math.min(1, dt * 2); u.rubble.scale.set(s, s, s); u.rubble.position.x = (1 - s) * 1.8; } break;
    case 'mechanism': if (u.block) { const tgt = st.done[p.secret] ? -0.3 : 0.15; u.block.position.z += (tgt - u.block.position.z) * Math.min(1, dt * 3); } break;
    case 'symbol': if (u.light) { const on = st.done[p.secret] || (st.sym[p.secret] || []).includes(p.sym); u.light.material.opacity = on ? 0.55 + 0.15 * Math.sin(now * 3) : 0; } break;
    case 'mystery': if (u.lights) { const n = st.done[p.secret] ? 3 : (st.sym[p.secret] || []).length; u.lights.forEach((l, k) => { l.material.opacity = k < n ? 0.75 : 0; }); } break;
    case 'secret': for (const c of o.children) if (c.userData.ripple != null) { const t = (now * 0.5 + c.userData.ripple * 0.5) % 1; c.scale.set(0.2 + t * 0.6, 0.2 + t * 0.6, 1); c.material.opacity = 0.35 * (1 - t); } break;
    default: break;
  }
}
