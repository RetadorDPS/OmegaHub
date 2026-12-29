/* =============================================================
   Misión 5B — Dibujo de la capa de parkour (src/parkour.js).

   Cada sitio (tronco, muro roto, estrado, muralla, torre, paso bajo…) se
   construye como un grupo con sus geometrías FUSIONADAS por material
   (2–4 draw calls por sitio) sólo cuando la cámara se acerca, y se libera
   al alejarse (dispose de sus geometrías; materiales compartidos).

   Lenguaje visual (M5B §6): las caras ESCALABLES llevan siempre lo mismo
   —asideros de piedra clara y cuerdas o enredaderas verdes— para que se
   reconozcan a distancia. Lo que no lleva eso no se escala.
   ============================================================= */
import { vestirCofre, soltarCofre } from './tripo02props.js';
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { PK, SIDE } from './parkour.js';
import { barkCanvas } from './proctex.js';

const NEAR = 95, FAR = 135;      // construir / liberar (u)

let MATS = null;
function mats(R) {
  if (MATS) return MATS;
  const stoneMap = R?.wallMat?.[3]?.map || null;
  const bark = new THREE.CanvasTexture(barkCanvas(256)); bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.colorSpace = THREE.SRGBColorSpace;
  const L = (o) => { const m = new THREE.MeshLambertMaterial(o); m.userData.shared = true; return m; };
  MATS = {
    stone: L({ map: stoneMap, color: 0xb9b0a2 }),
    stoneDark: L({ map: stoneMap, color: 0x7d756b }),
    rock: L({ map: stoneMap, color: 0x8e8a83 }),
    wood: L({ map: bark, color: 0x9a7650 }),
    woodDark: L({ map: bark, color: 0x5e4630 }),
    plank: L({ color: 0x7a5a3a }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.6, roughness: 0.55 }),
    vine: L({ color: 0x46592f, side: THREE.DoubleSide }),   // EXP-01C §9: verde apagado (antes 0x4f7a34)
    hold: L({ color: 0xd8cfbd }),                       // asideros: claros, se leen de lejos
    rope: L({ color: 0xb79a63 }),
    moss: L({ color: 0x2f4224 }),   // C0: más oscuro (antes se leía como una placa verde)
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.7, roughness: 0.35 }),
    flag: L({ color: 0xc8402e, side: THREE.DoubleSide }),
  };
  MATS.iron.userData.shared = true; MATS.gold.userData.shared = true;
  return MATS;
}

/** Caja con UV a escala de mundo (la textura no se estira con el tamaño). */
function box(sx, sy, sz, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const su = ax > 0.5 ? sz : sx, sv = ay > 0.5 ? sz : sy;
    uv.setXY(i, uv.getX(i) * su * 0.5, uv.getY(i) * sv * 0.5);
  }
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}
function cyl(r, len, x, y, z, axis = 'x', seg = 9) {
  const g = new THREE.CylinderGeometry(r, r * 0.92, len, seg);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6, uv.getY(i) * len * 0.5);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
function rock(sx, sy, sz, x, y, z, seed) {
  const g = new THREE.DodecahedronGeometry(0.5, 0);
  g.scale(sx, sy, sz); g.rotateY(seed * 1.7); g.translate(x, y, z);
  return g;
}

/** C0: piedra o roca irregular (icosaedro deformado con ruido estable). */
function boulder(sx, sy, sz, x, y, z, seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(0.5, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const n = Math.sin(vx * 7.1 + seed) * Math.cos(vz * 6.3 - seed * 0.7) * 0.5 + Math.sin(vy * 9.7 + seed * 1.3) * 0.5;
    const k = 1 + 0.16 * n;
    p.setXYZ(i, vx * k, vy < -0.2 ? -0.2 + (vy + 0.2) * 0.3 : vy * k, vz * k);   // base aplanada: asienta en el suelo
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (sx + sz), uv.getY(i) * sy);
  g.scale(sx, sy, sz); g.rotateY(seed * 1.3); g.translate(x, y, z);
  return g;
}
/** C0: rama o viga inclinada entre dos puntos (cilindro de a a b). */
function beam(r, ax, ay, az, bx, by, bz, seg = 7) {
  const len = Math.hypot(bx - ax, by - ay, bz - az);
  const g = new THREE.CylinderGeometry(r * 0.85, r, len, seg);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6, uv.getY(i) * len * 0.5);
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

/* el mundo del juego es (x, y) en el plano; three.js usa (x, z) con y arriba */
class Bag {
  constructor() { this.by = new Map(); }
  add(mat, g) { let a = this.by.get(mat); if (!a) this.by.set(mat, a = []); a.push(g); }
  build(group) {
    for (const [mat, list] of this.by) {
      const g = list.length === 1 ? list[0] : mergeGeometries(list.map((q) => q.index ? q.toNonIndexed() : q), false);
      if (!g) continue;
      for (const q of list) if (q !== g) q.dispose();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true; m.receiveShadow = true;
      m.userData.pk = true;
      group.add(m);
    }
  }
}

function seedOf(ft) { return ((ft.x0 * 73856093) ^ (ft.y0 * 19349663) ^ (ft.id * 83492791)) >>> 0; }

/** Cara escalable: asideros claros en rejilla + cuerdas/enredaderas. */
function climbFace(bag, M, ft, side, style) {
  const n = { [SIDE.N]: [0, -1], [SIDE.S]: [0, 1], [SIDE.E]: [1, 0], [SIDE.W]: [-1, 0] }[side];
  const alongX = n[1] !== 0;
  const a0 = alongX ? ft.x0 : ft.y0, a1 = alongX ? ft.x1 : ft.y1;
  const fx = n[0] > 0 ? ft.x1 : n[0] < 0 ? ft.x0 : 0, fy = n[1] > 0 ? ft.y1 : n[1] < 0 ? ft.y0 : 0;
  const s = seedOf(ft);
  const veg = style === 'roots' || style === 'rootrock' || style === 'boardwalk';
  const rope = style === 'tower';
  for (let a = a0 + 0.45; a < a1 - 0.3; a += 0.7) {
    for (let z = 0.45; z < ft.h - 0.15; z += 0.55) {
      const j = rope ? 0 : (((s >> ((a * 3 + z * 5) & 15)) & 7) - 3.5) * 0.04;   // M14 §5: escala de cuerda con peldaños rectos
      const wx = alongX ? a + j : fx + n[0] * 0.06, wy = alongX ? fy + n[1] * 0.06 : a + j;
      if (rope) { bag.add(M.wood, box(alongX ? 0.62 : 0.08, 0.07, alongX ? 0.08 : 0.62, wx, z, wy)); continue; }
      bag.add(M.hold, box(alongX ? 0.26 : 0.12, 0.09, alongX ? 0.12 : 0.26, wx, z, wy));
    }
    // cuerda o enredadera de arriba abajo
    // M14 §5: en la escala, las dos cuerdas van a los extremos de cada peldaño (antes, 20 cm desplazadas)
    const wx = alongX ? a + (rope ? 0 : 0.2) : fx + n[0] * 0.04, wy = alongX ? fy + n[1] * 0.04 : a + (rope ? 0 : 0.2);
    if (rope) { bag.add(M.rope, box(0.06, ft.h, 0.06, wx - (alongX ? 0.3 : 0), ft.h / 2, wy - (alongX ? 0 : 0.3))); bag.add(M.rope, box(0.06, ft.h, 0.06, wx + (alongX ? 0.3 : 0), ft.h / 2, wy + (alongX ? 0 : 0.3))); }
    else if (veg || ((s >> (a & 7)) & 1)) vineChain(bag, M, alongX, wx, wy, ft.h * 0.92, s + a * 7);
  }
}

/** EXP-01C §9: enredadera colgada de lo alto, en tramos que serpentean a lo
    largo del muro (antes, una barra recta de arriba abajo). Mismo hueco. */
function vineChain(bag, M, alongX, wx, wy, len, seed) {
  const n = Math.max(3, Math.round(len / 0.42)), seg = len / n, top = len + 0.08;
  const off = (i) => Math.sin(i * 1.15 + seed * 0.61) * 0.1 + Math.sin(i * 0.47 + seed) * 0.06;
  for (let i = 0; i < n; i++) {
    const o0 = off(i), o1 = off(i + 1), d = o1 - o0, l = Math.hypot(seg, d), y = top - (i + 0.5) * seg, o = (o0 + o1) / 2;
    const g = new THREE.BoxGeometry(alongX ? 0.06 + 0.04 * ((i + seed) % 2) : 0.03, l * 1.06, alongX ? 0.03 : 0.06 + 0.04 * ((i + seed) % 2));
    if (alongX) g.rotateZ(Math.atan2(d, seg)); else g.rotateX(-Math.atan2(d, seg));
    g.translate(alongX ? wx + o : wx, y, alongX ? wy : wy + o);
    bag.add(M.vine, g);
  }
}

// Cada remate acaba a la altura que entrega probe(). No puede haber
// almenas ni barandillas atravesando los cuatro accesos desde el borde.
function ledge053(bag, M, ft, kind) {
  const { x0, x1, y0, y1, h } = ft,
    w = x1 - x0,
    d = y1 - y0,
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  const seed = seedOf(ft);
  if (kind === 'estacion') {
    // El antiguo cajón del cabrestante ha perdido el cierre de arriba.
    for (const x of [x0 + 0.1, x1 - 0.1])
      for (const y of [y0 + 0.1, y1 - 0.1]) bag.add(M.woodDark, box(0.18, h - 0.14, 0.18, x, (h - 0.14) / 2, y));
    for (let i = 0; i < 6; i++)
      bag.add(M.wood, box(w, 0.14, d / 6 - 0.009, cx, h - 0.07, y0 + ((i + 0.5) * d) / 6));
    for (const sign of [-1, 1]) {
      const x = cx + sign * (w * 0.5 - 0.035),
        y = cy + sign * (d * 0.5 - 0.035);
      bag.add(M.woodDark, beam(0.081, x, 0.1, y0 + 0.1, x, h - 0.14, y1 - 0.1));
      bag.add(M.woodDark, beam(0.081, x0 + 0.1, 0.1, y, x1 - 0.1, h - 0.14, y));
      for (let i = 0; i < 7; i++) {
        const z = ((h - 0.14) * (i + 0.5)) / 7;
        bag.add(M.wood, box(0.048, (h - 0.16) / 7 - 0.012, d - 0.26, x - sign * 0.096, z, cy));
        bag.add(M.wood, box(w - 0.26, (h - 0.16) / 7 - 0.012, 0.048, cx, z, y - sign * 0.096));
      }
      for (const z of [0.22, h - 0.21]) {
        bag.add(M.iron, box(0.055, 0.105, d, x + sign * 0.026, z, cy));
        bag.add(M.iron, box(w, 0.105, 0.055, cx, z, y + sign * 0.026));
      }
      for (let i = 0; i < 5; i++) {
        const z = ((i + 0.83) * h) / 5;
        bag.add(M.wood, beam(0.049, x + sign * 0.08, z, cy - 0.34, x + sign * 0.08, z, cy + 0.34, 6));
        bag.add(M.wood, beam(0.049, cx - 0.34, z, y + sign * 0.08, cx + 0.34, z, y + sign * 0.08, 6));
      }
      for (const k of [-0.25, 0.25]) {
        bag.add(M.rope, beam(0.023, x + sign * 0.068, 0, cy + k, x + sign * 0.068, h, cy + k, 5));
        bag.add(M.rope, beam(0.023, cx + k, 0, y + sign * 0.068, cx + k, h, y + sign * 0.068, 5));
      }
    }
    return;
  }
  // Hiladas a rompejuntas. Las aristas expuestas conservan restos de cal.
  // En el arrecife la caliza se fractura por estratos, sin cortes verticales.
  const reef = kind === 'arrecife',
    layers = Math.ceil(h / (reef ? 0.32 : 0.48)),
    tall = h / layers,
    long = w > d;
  const span = long ? w : d,
    mat = reef ? M.rock : M.stone;
  const hash = (i) => Math.sin(seed * 0.011 + i * 7.735);
  for (let row = 0; row < layers; row++) {
    const n = reef || row === layers - 1 ? 1 : 2 + (row % 2);
    let u = 0;
    for (let col = 0; col < n; col++) {
      const end = col === n - 1 ? span : ((col + 1 + hash(row * 5 + col) * 0.27) * span) / n;
      const length = end - u - 0.008;
      const x = long ? x0 + u + (end - u) / 2 : cx,
        y = long ? cy : y0 + u + (end - u) / 2;
      const over = row === layers - 1 ? 0.068 : 0.036 * hash(row + col);
      const g = box(long ? length : w + over, tall - 0.009, long ? d + over : length, x, (row + 0.5) * tall, y);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i),
          Y = p.getY(i),
          Z = p.getZ(i);
        const q = hash(
          row * 7 + Math.sign(X - x) + 2 * Math.sign(Z - y) + 0.3 * Math.sign(Y - (row + 0.5) * tall),
        );
        p.setXYZ(
          i,
          X + q * (reef ? 0.092 : 0.016),
          Y + (Y > h - 0.03 ? 0 : q * 0.017),
          Z - q * (reef ? 0.071 : 0.014),
        );
      }
      g.computeVertexNormals();
      bag.add(hash(row + col) < -0.55 && row !== layers - 1 ? M.stoneDark : mat, g);
      u = end;
    }
    // Piedras de paso gastadas por los pies. Empotrarlas en el frente, sin rejilla.
    for (const sign of [-1, 1]) {
      const j = hash(row * 3 + sign) * 0.25,
        z = (row + 0.82) * tall;
      bag.add(mat, boulder(0.58 + j * 0.5, 0.14, 0.32, cx + j, z, cy + sign * d * 0.5, row + sign, 0));
      bag.add(mat, boulder(0.32, 0.14, 0.55 - j * 0.5, cx + sign * w * 0.5, z, cy - j, row + sign, 0));
    }
  }
}

function buildFeature(bag, M, ft, kind) {
  if (ft.climb && ['estacion','campanario','meridiana','tribuna','arrecife'].includes(kind)) return ledge053(bag, M, ft, kind);

  const w = ft.x1 - ft.x0, d = ft.y1 - ft.y0, cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2, h = ft.h;
  const s = seedOf(ft), long = w >= d;
  switch (ft.style) {
    case 'conduit': {
      const axis=long?'x':'z', length=long?w:d;
      bag.add(M.stoneDark,cyl(h*.466,length,cx,h*.469,cy,axis,15));
      for(const q of [-1,0,1])bag.add(M.stone,cyl(h*.5,.087,cx+(long?q:0)*length*.46,h*.5,cy+(long?0:q)*length*.46,axis,14));
      break;
    }
    case 'log': case 'column': {
      const r = h / 2, len = long ? w : d;
      if (ft.style === 'log') {
        // C0: tronco caído de verdad. Sin estacas: asienta en el suelo (algo
        // hundido), con muñones de ramas rotas, la cepa de raíces en un extremo
        // y musgo por encima; alguna piedra calza la base.
        const ax = long ? 1 : 0, ay = long ? 0 : 1, e0 = long ? ft.x0 : ft.y0;
        const P = (t, up = 0, side = 0) => [long ? e0 + t * len : cx + side, up, long ? cy + side : e0 + t * len];
        // Mantener la corona de apoyo dentro de la altura física. La corteza se abre en el corte.
        const trunk = new THREE.CylinderGeometry(r, r, len, 16, 8);
        const pos = trunk.attributes.position, uv = trunk.attributes.uv;
        for (let i=0;i<pos.count;i++) {
          const t = pos.getY(i)/len+.5, a = Math.atan2(pos.getZ(i),pos.getX(i));
          const radial = .90+.082*t+.055*Math.sin(a*7+t+s)+.032*Math.sin(3*a-t*7);
          const cut = t<.01 ? .053*(1+Math.sin(7*a+s)) : 0;
          pos.setXYZ(i,pos.getX(i)*radial,pos.getY(i)+cut,pos.getZ(i)*radial+.05*Math.sin(t*6));
          uv.setXY(i,uv.getX(i)*r*6,uv.getY(i)*len*.6);
        }
        trunk.computeVertexNormals();
        if (long) trunk.rotateZ(-Math.PI/2); else trunk.rotateX(Math.PI/2);
        bag.add(M.wood, trunk.translate(cx,r*.94,cy));
        for(let i=0;i<7;i++){
          const [x,y,z]=P(.19+i*.096,h*(.918+.026*Math.sin(i+s)),Math.cos(i*.9)*r*.23);
          bag.add(M.moss,boulder(long?len*.18:r*.93,.095,long?r*.93:len*.18,x,y,z,s+i,0));
        }
        for (let k = 0; k < 3; k++) {
          const t = 0.22 + k * 0.27 + (((s >> (k * 3)) & 3) - 1.5) * 0.03, sd = ((s >> k) & 1) ? 1 : -1;
          const [bx0, , bz0] = P(t, 0, 0);
          bag.add(M.woodDark, beam(0.06 + 0.02 * (k & 1), bx0, r * 1.2, bz0, bx0 + ay * sd * 0.35 + ax * 0.12, r * 1.9 + 0.1 * k, bz0 + ax * sd * 0.35 + ay * 0.12, 6));
        }
        const [rx, , rz] = P(1.0);
        bag.add(M.woodDark, boulder(r * 2.6, r * 2.5, r * 2.6, rx + ax * 0.05, r * 0.95, rz + ay * 0.05, s & 31, 1));     // cepa

        for (let k = 0; k < 2; k++) { const [qx, , qz] = P(0.3 + k * 0.4, 0, (k ? 1 : -1) * (r + 0.12)); bag.add(M.rock, boulder(0.32, 0.22, 0.28, qx, 0.08, qz, k + (s & 7), 0)); }
        break;
      }
      bag.add(M.stone, cyl(r, len, cx, r, cy, long ? 'x' : 'z'));
      { bag.add(M.stoneDark, box(long ? 0.5 : d * 0.9, h * 1.05, long ? d * 0.9 : 0.5, long ? ft.x0 + 0.25 : cx, h * 0.52, long ? cy : ft.y0 + 0.25)); }
      break;
    }
    case 'brokenwall': case 'ruinwall': {
      const n = Math.max(2, Math.round((long ? w : d) / 1.2));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, hh = h * (0.86 + (((s >> k) & 3) * 0.06));
        const bx = long ? ft.x0 + (t0 + t1) / 2 * w : cx, by = long ? cy : ft.y0 + (t0 + t1) / 2 * d;
        bag.add(M.stone, box(long ? w / n * 0.98 : w, hh, long ? d : d / n * 0.98, bx, hh / 2, by));
      }
      if (ft.style === 'ruinwall') for (let k = 0; k < 2; k++) bag.add(M.moss, boulder(w * (0.45 + 0.2 * k), 0.07, d * (0.5 + 0.15 * k), cx + (k - 0.5) * w * 0.25, h - 0.005, cy + (k - 0.5) * d * 0.2, (s >> k) & 31, 1));
      break;
    }
    case 'barricade': {
      const len = long ? w : d;
      for (let k = 0; k < 3; k++) bag.add(M.plank, box(long ? len : 0.12, 0.22, long ? 0.12 : len, cx + (long ? 0 : (k - 1) * 0.3), 0.25 + k * 0.32, cy + (long ? (k - 1) * 0.3 : 0)));
      for (let k = 0; k < Math.max(2, len / 1.4); k++) { const t = (k + 0.5) / Math.max(2, len / 1.4); const px = long ? ft.x0 + t * w : cx, pz = long ? cy : ft.y0 + t * d; bag.add(M.woodDark, beam(0.2, px, 0, pz, px + 0.04, h, pz - 0.03, 8)); bag.add(M.rock, boulder(0.5, 0.25, 0.45, px, 0.08, pz, k + (s & 15), 0)); }
      break;
    }
    case 'rock': case 'rockface': {
      // C0: roca de verdad (no una caja): un bloque irregular que cubre la caja de
      // colisión, con otra roca menor al pie y tierra suelta
      bag.add(M.rock, boulder(w * 1.18, h * 1.16, d * 1.18, cx, h * 0.5, cy, s & 63, 1));
      bag.add(M.rock, boulder(Math.min(w, 1.2) * 0.6, h * 0.45, Math.min(d, 1.2) * 0.6, long ? ft.x1 + 0.15 : cx + 0.2, h * 0.16, long ? cy + 0.25 : ft.y1 + 0.15, (s >> 6) & 31, 1));
      if (h > 0.6) bag.add(M.moss, boulder(w * 0.7, 0.12, d * 0.7, cx, h * 1.02, cy, (s >> 3) & 31, 1));
      break;
    }
    case 'crate': {
      // C0: en lugar de un cajón, un sillar caído de la muralla: piedra tallada
      // gastada, con las esquinas rotas, musgo arriba y cascotes al pie
      bag.add(M.stone, box(w * 0.98, h * 0.96, d * 0.98, cx, h * 0.48, cy, (((s & 7) - 3.5) * 0.012)));
      bag.add(M.stoneDark, box(w * 1.02, 0.1, d * 1.02, cx, h * 0.97, cy));
      for (let k = 0; k < 4; k++) {
        const ex = k & 1 ? ft.x1 : ft.x0, ey = k & 2 ? ft.y1 : ft.y0;
        bag.add(M.rock, boulder(0.36, 0.26, 0.32, ex + (k & 1 ? 0.12 : -0.12), 0.1, ey + (k & 2 ? 0.1 : -0.1), k + (s & 15), 0));
      }
      bag.add(M.moss, boulder(w * 0.6, 0.08, d * 0.55, cx - w * 0.1, h * 1.0, cy + d * 0.05, s & 31, 1));
      break;
    }
    case 'plank': case 'boardwalk': {
      bag.add(M.plank, box(w, 0.18, d, cx, h - 0.09, cy));
      const nx = Math.max(2, Math.round(w / 1.5)), ny = Math.max(2, Math.round(d / 1.5));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) bag.add(M.woodDark, box(0.18, h - 0.18, 0.18, ft.x0 + 0.15 + i * (w - 0.3) / (nx - 1), (h - 0.18) / 2, ft.y0 + 0.15 + j * (d - 0.3) / (ny - 1)));
      break;
    }
    case 'stone': {
      if (ft.k === PK.STONE) { bag.add(M.rock, cyl((w + d) / 4, h, cx, h / 2 - 0.1, cy, 'y', 8)); break; }
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
      bag.add(M.stoneDark, box(w + 0.1, 0.12, d + 0.1, cx, h - 0.06, cy));
      break;
    }
    // EXP-01B (src/vertical.js): planta alta de las casas y balcones con
    // escalinata. `ft.face` = lado abierto; `ft.gap` = tramo [a, b] del borde
    // abierto por donde llega la escalera (sin barandilla).
    case 'loft': case 'balcon': {
      const open = ft.face || 0, alongX = open === 1 || open === 4;   // N o S: el borde abierto corre a lo largo de x
      const edge = open === 1 ? ft.y0 : open === 4 ? ft.y1 : open === 8 ? ft.x0 : ft.x1;
      const a0 = alongX ? ft.x0 : ft.y0, a1 = alongX ? ft.x1 : ft.y1, gap = ft.gap || [0, 0];
      const at = (a, y, inset = 0.12) => (alongX ? [a, y, edge + (open === 1 ? inset : -inset)] : [edge + (open === 8 ? inset : -inset), y, a]);
      if (ft.style === 'loft') {
        // tablero de tablas sobre vigas, pies derechos en el borde abierto
        bag.add(M.plank, box(w, 0.22, d, cx, h - 0.11, cy));
        const nb = Math.max(2, Math.round((alongX ? w : d) / 1.6));
        for (let i = 0; i <= nb; i++) {
          const a = a0 + 0.2 + i * (a1 - a0 - 0.4) / nb;
          const [bx, , bz] = at(a, 0, 0.2);
          bag.add(M.woodDark, box(alongX ? 0.2 : w, 0.24, alongX ? d : 0.2, alongX ? bx : cx, h - 0.34, alongX ? cy : bz));   // viga
          bag.add(M.woodDark, box(0.22, h - 0.22, 0.22, bx, (h - 0.22) / 2, bz));                                            // pie derecho
        }
        // barandilla: pasamanos y balaustres, con hueco donde llega la escalera
        const runs = gap[1] > gap[0] ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
        for (const [r0, r1] of runs) {
          if (r1 - r0 < 0.3) continue;
          const [mx, , mz] = at((r0 + r1) / 2, 0);
          bag.add(M.wood, box(alongX ? r1 - r0 : 0.1, 0.1, alongX ? 0.1 : r1 - r0, mx, h + 0.95, mz));
          for (let a = r0 + 0.15; a < r1; a += 0.5) { const [px, , pz] = at(a, 0); bag.add(M.woodDark, box(0.07, 0.95, 0.07, px, h + 0.47, pz)); }
        }
        // cantos cortos al aire (planta que sólo ocupa un tramo del muro): barandilla también
        const ends = ft.ends || [false, false];
        for (const k of [0, 1]) {
          if (!ends[k]) continue;
          const a = k ? a1 - 0.08 : a0 + 0.08, q0 = alongX ? ft.y0 : ft.x0, q1 = alongX ? ft.y1 : ft.x1;
          if (alongX) bag.add(M.wood, box(0.1, 0.1, d, a, h + 0.95, cy)); else bag.add(M.wood, box(w, 0.1, 0.1, cx, h + 0.95, a));
          for (let q = q0 + 0.15; q < q1; q += 0.5) bag.add(M.woodDark, alongX ? box(0.07, 0.95, 0.07, a, h + 0.47, q) : box(0.07, 0.95, 0.07, q, h + 0.47, a));
        }
      } else {
        // balcón de piedra: cuerpo macizo, cornisa y pretil en el borde abierto
        bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
        bag.add(M.stoneDark, box(w + 0.16, 0.18, d + 0.16, cx, h - 0.09, cy));
        const runs = gap[1] > gap[0] ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
        for (const [r0, r1] of runs) {
          if (r1 - r0 < 0.4) continue;
          const [mx, , mz] = at((r0 + r1) / 2, 0, 0.18);
          bag.add(M.stoneDark, box(alongX ? r1 - r0 : 0.32, 0.85, alongX ? 0.32 : r1 - r0, mx, h + 0.42, mz));
          bag.add(M.stone, box(alongX ? r1 - r0 + 0.1 : 0.42, 0.1, alongX ? 0.42 : r1 - r0 + 0.1, mx, h + 0.9, mz));
        }
        // cantos cortos al aire: el pretil sigue por ellos
        const ends = ft.ends || [false, false];
        for (const k of [0, 1]) {
          if (!ends[k]) continue;
          const a = k ? a1 - 0.16 : a0 + 0.16;
          if (alongX) { bag.add(M.stoneDark, box(0.32, 0.85, d, a, h + 0.42, cy)); bag.add(M.stone, box(0.42, 0.1, d + 0.1, a, h + 0.9, cy)); }
          else { bag.add(M.stoneDark, box(w, 0.85, 0.32, cx, h + 0.42, a)); bag.add(M.stone, box(w + 0.1, 0.1, 0.42, cx, h + 0.9, a)); }
        }
        // ménsulas bajo la cornisa del borde abierto
        for (let a = a0 + 0.6; a < a1 - 0.3; a += 1.8) { const [px, , pz] = at(a, 0, 0.1); bag.add(M.stoneDark, box(0.35, 0.5, 0.35, px, h - 0.45, pz)); }
      }
      break;
    }
    case 'steps': case 'stones': case 'rampart': case 'ledges': {
      if (ft.sub) {   // M14 §4: escalera de vertical.js: cada caja se dibuja con sus medios peldaños (contrahuella 0,2)
        const S = ft.sub;
        for (let j = Math.floor(S.s0 / S.l); j * S.l < S.s1 - 1e-6 && j < S.n; j++) {
          const sa = Math.max(S.s0, j * S.l), sb = Math.min(S.s1, (j + 1) * S.l);
          if (sb - sa < 0.01) continue;
          const hh = S.top - S.r * (j + 1), m = S.a0 + S.dir * (sa + sb) / 2, len = sb - sa, cw = S.c1 - S.c0, cc = (S.c0 + S.c1) / 2;
          if (S.ax === 'x') { bag.add(M.stone, box(len, hh, cw, m, hh / 2, cc)); bag.add(M.stoneDark, box(len + 0.04, 0.06, cw + 0.06, m, hh - 0.03, cc)); }
          else { bag.add(M.stone, box(cw, hh, len, cc, hh / 2, m)); bag.add(M.stoneDark, box(cw + 0.06, 0.06, len + 0.04, cc, hh - 0.03, m)); }
        }
        break;
      }
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
      bag.add(M.stoneDark, box(w + 0.12, 0.16, d + 0.12, cx, h - 0.08, cy));
      if (ft.style === 'rampart' && h > 1.5) {         // almenas en el borde
        for (let a = 0.4; a < (long ? w : d) - 0.3; a += 1.6) bag.add(M.stoneDark, box(long ? 0.7 : 0.25, 0.5, long ? 0.25 : 0.7, long ? ft.x0 + a : ft.x0 + 0.12, h + 0.25, long ? ft.y0 + 0.12 : ft.y0 + a));
      }
      break;
    }
    case 'roots': case 'rootrock': {
      bag.add(M.rock, box(w, h, d, cx, h / 2, cy));
      for (let k = 0; k < 5; k++) bag.add(M.woodDark, cyl(0.12 + ((s >> k) & 3) * 0.03, h * 1.1, ft.x0 + ((s >> (k * 3)) & 7) / 7 * w, h * 0.5, ft.y0 + ((s >> (k * 3 + 1)) & 7) / 7 * d, 'y', 6));
      bag.add(M.moss, boulder(w * 0.8, 0.08, d * 0.75, cx, h - 0.005, cy, s & 31, 1));
      break;
    }
    case 'tower': {
      for (const [px, py] of [[ft.x0 + 0.2, ft.y0 + 0.2], [ft.x1 - 0.2, ft.y0 + 0.2], [ft.x0 + 0.2, ft.y1 - 0.2], [ft.x1 - 0.2, ft.y1 - 0.2]]) bag.add(M.wood, cyl(0.17, h + 1.1, px, (h + 1.1) / 2, py, 'y', 7));
      bag.add(M.plank, box(w, 0.2, d, cx, h - 0.1, cy));
      bag.add(M.plank, box(w * 0.92, h * 0.42, d * 0.92, cx, h * 0.21, cy));    // cuerpo bajo cerrado (no se ve el hueco)
      for (const z of [h + 0.45, h + 0.95]) { bag.add(M.woodDark, box(w, 0.08, 0.08, cx, z, ft.y0 + 0.2)); bag.add(M.woodDark, box(w, 0.08, 0.08, cx, z, ft.y1 - 0.2)); bag.add(M.woodDark, box(0.08, 0.08, d, ft.x0 + 0.2, z, cy)); bag.add(M.woodDark, box(0.08, 0.08, d, ft.x1 - 0.2, z, cy)); }
      // cuerpo alto con travesaños en diagonal
      bag.add(M.woodDark, box(0.08, h * 0.6, w * 1.1, ft.x0 + 0.2, h * 0.68, cy, 0));
      bag.add(M.woodDark, box(0.08, h * 0.6, w * 1.1, ft.x1 - 0.2, h * 0.68, cy, 0));
      break;
    }
    // pasos bajos: hueco libre de 0 a h, macizo encima (hasta top)
    case 'slab': {
      const t = (ft.top || h + 0.9) - h;
      bag.add(M.stone, box(w * 1.02, 0.45, d * 1.02, cx, h + 0.22, cy));
      bag.add(M.stoneDark, box(long ? w : 0.6, t, long ? 0.6 : d, long ? cx : ft.x0 + 0.3, h + t / 2, long ? ft.y0 + 0.3 : cy));
      for (let k = 0; k < 3; k++) bag.add(M.rock, rock(0.9, 0.7, 0.9, ft.x0 + ((s >> (k * 5)) & 7) / 7 * w, h + 0.6, ft.y0 + ((s >> (k * 5 + 3)) & 7) / 7 * d, k));
      addSideSupports(bag, M.stoneDark, ft, long);
      break;
    }
    case 'trunk': {
      const len = long ? w : d, r = 0.55;
      bag.add(M.wood, cyl(r, len + 0.6, cx, h + r, cy, long ? 'x' : 'z'));
      bag.add(M.vine, box(long ? len * 0.8 : 0.05, 0.9, long ? 0.05 : len * 0.8, cx, h + 0.2, cy));
      addSideSupports(bag, M.woodDark, ft, long);
      break;
    }
    case 'portcullis': {
      const len = long ? w : d;
      const high = (ft.top || h + 1) - h;
      bag.add(M.stoneDark, box(w, high - 0.4, d, cx, h + (high + 0.4) / 2, cy));
      bag.add(M.iron, box(long ? w : .12, .09, long ? .12 : d, cx, h + .21, cy));
      for (let a = 0.25; a < len; a += 0.4) bag.add(M.iron, box(0.06, 0.55, 0.06, long ? ft.x0 + a : cx, h + 0.275, long ? cy : ft.y0 + a));
      addSideSupports(bag, M.stoneDark, { ...ft, h: h+.4 }, long);
      break;
    }
    case 'tunnel': {
      const t = (ft.top || h + 1) - h;
      bag.add(M.rock, box(w, t, d, cx, h + t / 2, cy));
      for (let k = 0; k < 4; k++) bag.add(M.rock, rock(1.2, 1.0, 1.2, ft.x0 + ((s >> (k * 4)) & 15) / 15 * w, h + t, ft.y0 + ((s >> (k * 4 + 1)) & 15) / 15 * d, k));
      addSideSupports(bag, M.rock, ft, long);
      break;
    }
    case 'shed': case 'bramble': {
      const t = (ft.top || h + 1) - h;
      if (ft.style === 'shed') {
        // C0: no una caseta: un techo derrumbado que cruza el pasillo. Vigas de
        // tronco de muro a muro (eje largo), algo inclinadas, que apoyan en un
        // murete roto contra una pared y en dos pies derechos y cascotes contra
        // la otra; tablas sueltas encima. Se pasa por el eje corto, por debajo
        // de h (la entrada y la salida quedan libres).
        const L2 = long ? w : d, S2 = long ? d : w, a0 = long ? ft.x0 : ft.y0, b0 = long ? ft.y0 : ft.x0;
        const W3 = (a, b, y) => (long ? [a, y, b] : [b, y, a]);
        const nb = Math.max(3, Math.round(S2 / 0.42));
        for (let k = 0; k < nb; k++) {
          const b = b0 + (k + 0.5) / nb * S2 + (((s >> (k % 12)) & 3) - 1.5) * 0.04;
          const hi = h + 0.3 + ((s >> k) & 1) * 0.1, lo = h + 0.12 + (k % 2) * 0.05;
          const [x1, y1, z1] = W3(a0 - 0.15, b - 0.03, hi), [x2, y2, z2] = W3(a0 + L2 + 0.15, b + 0.03, lo);
          bag.add(k % 2 ? M.woodDark : M.wood, beam(0.1, x1, y1, z1, x2, y2, z2, 7));
        }
        // murete roto contra una pared
        const [wx, , wz] = W3(a0 + 0.17, b0 + S2 / 2, 0);
        bag.add(M.stone, box(long ? 0.35 : S2, h + 0.36, long ? S2 : 0.35, wx, (h + 0.36) / 2, wz));
        bag.add(M.rock, boulder(0.45, 0.3, 0.4, wx, h + 0.42, wz, s & 31, 0));
        // pies derechos (troncos rugosos) y cascotes contra la otra
        for (const b of [b0 + 0.12, b0 + S2 - 0.12]) {
          const [px, , pz] = W3(a0 + L2 - 0.14, b, 0);
          bag.add(M.woodDark, beam(0.09, px, 0, pz, px + 0.02, h + 0.14, pz - 0.02, 6));
          bag.add(M.rock, boulder(0.36, 0.26, 0.34, px, 0.1, pz, (s + Math.round(b * 7)) & 31, 0));
        }
        const [tx, ty, tz] = W3(a0 + L2 * 0.55, b0 + S2 * 0.5, h + 0.48);
        bag.add(M.plank, box(long ? L2 * 0.5 : S2 * 0.8, 0.06, long ? S2 * 0.8 : L2 * 0.5, tx, ty, tz, 0.12));
      } else {
        bag.add(M.moss, box(w, t, d, cx, h + t / 2, cy));
        for (let k = 0; k < 4; k++) bag.add(M.vine, rock(1.1, 0.9, 1.1, ft.x0 + ((s >> (k * 4)) & 15) / 15 * w, h + t * 0.6, ft.y0 + ((s >> (k * 4 + 2)) & 15) / 15 * d, k));
      }
      break;
    }
    default:
      bag.add(M.stone, box(w, h, d, cx, h / 2, cy));
  }
  if (ft.climb) for (const sd of [SIDE.N, SIDE.E, SIDE.S, SIDE.W]) if (ft.climb & sd) climbFace(bag, M, ft, sd, ft.style);
}

/** Apoyos laterales de un paso bajo (para que se lea qué sujeta la losa). */
function addSideSupports(bag, mat, ft, long) {
  if (ft.piers) {
    for (const {x0, x1, y0, y1} of ft.piers) {
      bag.add(mat, box(x1 - x0, ft.h, y1 - y0, (x0 + x1) / 2, ft.h / 2, (y0 + y1) / 2));
    }
    return;
  }
  // el paso cruza el pasillo: los apoyos van contra los muros (extremos del lado largo)
  const w = ft.x1 - ft.x0, d = ft.y1 - ft.y0;
  if (long) { bag.add(mat, box(0.35, ft.h, d, ft.x0 + 0.17, ft.h / 2, (ft.y0 + ft.y1) / 2)); bag.add(mat, box(0.35, ft.h, d, ft.x1 - 0.17, ft.h / 2, (ft.y0 + ft.y1) / 2)); }
  else { bag.add(mat, box(w, ft.h, 0.35, (ft.x0 + ft.x1) / 2, ft.h / 2, ft.y0 + 0.17)); bag.add(mat, box(w, ft.h, 0.35, (ft.x0 + ft.x1) / 2, ft.h / 2, ft.y1 - 0.17)); }
}

function buildCache(M, c) {
  const g = new THREE.Group();
  const B = (sx, sy, sz, x, y, z, m) => { const q = new THREE.Mesh(box(sx, sy, sz, x, y, z), m); q.castShadow = true; g.add(q); return q; };
  if (c.kind === 'cofre') {
    B(0.9, 0.5, 0.56, 0, 0.25, 0, M.wood);
    for (const x of [-0.34, 0.34]) B(0.07, 0.52, 0.58, x, 0.26, 0, M.iron);
    const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.28); g.add(lid);
    const l = new THREE.Mesh(box(0.92, 0.16, 0.58, 0, 0.08, 0.28), M.woodDark); lid.add(l);
    const k = new THREE.Mesh(box(0.12, 0.13, 0.05, 0, 0.0, 0.58), M.gold); lid.add(k);
    g.userData.lid = lid;
    vestirCofre(g, 0.9);   // M13: el cofre de Tripo 02 cuando llega (la caja de arriba es la reserva)
  } else {
    // restos de un explorador: mochila y un trapo
    B(0.5, 0.42, 0.32, 0, 0.21, 0, M.plank);
    B(0.7, 0.04, 0.5, 0.25, 0.02, 0.2, M.flag);
  }
  g.position.set(c.x, c.z, c.y);
  return g;
}

/** Llama de las fogatas (textura y material compartidos). */
let FIRE = null;
function fireMat() {
  if (FIRE) return FIRE;
  const c = document.createElement('canvas'); c.width = 64; c.height = 96;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 72, 2, 32, 58, 30);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.3, 'rgba(255,185,70,.95)'); g.addColorStop(0.65, 'rgba(235,90,20,.55)'); g.addColorStop(1, 'rgba(200,40,0,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(12, 92); x.quadraticCurveTo(4, 44, 32, 4); x.quadraticCurveTo(60, 44, 52, 92); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  FIRE = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  return FIRE;
}

/** Refugio de corredores: círculo de piedras, fogata, troncos para sentarse y un cobertizo de tablas. */
function buildRefuge(M, rf) {
  const g = new THREE.Group(), bag = new Bag();
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; bag.add(M.rock, rock(0.42, 0.3, 0.42, Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, k)); }
  for (const a of [0, 1.05, 2.1]) { const q = cyl(0.09, 1.2, 0, 0.22, 0, 'x', 6); q.rotateY(a); bag.add(M.woodDark, q); }
  // troncos-asiento alrededor
  for (const a of [0.4, 2.5, 4.4]) { const q = cyl(0.2, 1.5, 0, 0.2, 0, 'x', 8); q.rotateY(a + Math.PI / 2); q.translate(Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1); bag.add(M.wood, q); }
  // cobertizo: dos postes y un techo inclinado de tablas
  for (const sx of [-1.2, 1.2]) bag.add(M.woodDark, box(0.14, 2.1, 0.14, sx, 1.05, -2.6));
  const roof = box(2.8, 0.08, 1.6, 0, 0, 0); roof.rotateX(-0.45); roof.translate(0, 1.85, -2.05); bag.add(M.plank, roof);
  bag.add(M.flag, box(1.2, 0.04, 0.7, 0.2, 0.03, -2.1));   // petate
  bag.build(g);
  const fire = new THREE.Sprite(fireMat()); fire.position.set(0, 0.7, 0); fire.scale.set(1.1, 1.5, 1); g.add(fire);
  g.userData.fire = fire;
  g.position.set(rf.x, 0, rf.y);
  return g;
}

function buildLookout(M, lk) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(cyl(0.05, 1.6, 0, 0.8, 0, 'y', 6), M.woodDark); g.add(pole);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.36), M.flag); fl.position.set(0.3, 1.4, 0); g.add(fl);
  g.userData.flag = fl;
  g.position.set(lk.x + 0.6, lk.z, lk.y + 0.6);
  return g;
}

export class Parkour3D {
  constructor(R) {
    this.R = R; this.root = new THREE.Group(); this.root.name = 'parkour';
    this.built = new Map();     // site id → { group, geos }
    this.t = 0; this.layer = null;
    this.stats = { built: 0, freed: 0, live: 0 };
  }
  setWorld(world, scene) {
    this.clear();
    this.layer = world?.pk || null;
    if (scene && this.root.parent !== scene) scene.add(this.root);
    // sitios por id con sus rasgos
    this.bySite = new Map();
    if (this.layer) {
      for (const ft of this.layer.feats) { let s = this.bySite.get(ft.site); if (!s) this.bySite.set(ft.site, s = { feats: [], caches: [], looks: [] }); s.feats.push(ft); }
      for (const c of this.layer.caches) this.bySite.get(c.site)?.caches.push(c);
      for (const l of this.layer.lookouts) this.bySite.get(l.site)?.looks.push(l);
      for (const r of this.layer.refuges) { let s = this.bySite.get(r.site); if (!s) this.bySite.set(r.site, s = { feats: [], caches: [], looks: [] }); (s.fires || (s.fires = [])).push(r); }
    }
  }
  clear() {
    for (const id of [...this.built.keys()]) this._free(id);
  }
  _build(site) {
    const M = mats(this.R), entry = this.bySite.get(site.id); if (!entry) return;
    const group = new THREE.Group(); group.userData.site = site.id;
    const bag = new Bag();
    for (const ft of entry.feats) if (!ft.g2 && !ft.off) buildFeature(bag, M, ft, site.kind);   // G2-S03: lo dibuja su vista
    bag.build(group);
    const caches = [];
    for (const c of entry.caches) { const g = buildCache(M, c); g.userData.cache = c; group.add(g); caches.push(g); }
    for (const l of entry.looks) group.add(buildLookout(M, l));
    const fires = [];
    for (const r of entry.fires || []) { const q = buildRefuge(M, r); group.add(q); fires.push(q.userData.fire); }
    group.userData.fires = fires;
    // la cámara de tercera persona choca con las estructuras (no se mete dentro de una torre)
    const cols = this.R?.camColliders?.[site.f];
    group.userData.cols = [];
    if (cols) for (const o of group.children) if (o.isMesh && o.userData.pk) { cols.push(o); group.userData.cols.push(o); }
    group.userData.caches = caches;
    group.userData.floor = site.f;
    // La caja incluye cobertizo, escaleras, cofre y banderín. El margen
    // cubre los elementos animados sin descartar todo un sitio por su centro.
    group.userData.land05 = new THREE.Box3().setFromObject(group).expandByScalar(1.5);
    this.root.add(group);
    this.built.set(site.id, group);
    this.stats.built++;
  }
  _free(id) {
    const g = this.built.get(id); if (!g) return;
    const cols = this.R?.camColliders?.[g.userData.floor];
    if (cols && g.userData.cols?.length) for (const o of g.userData.cols) { const i = cols.indexOf(o); if (i >= 0) cols.splice(i, 1); }
    for (const c of g.userData.caches || []) soltarCofre(c);   // M13: la malla del cofre es compartida
    g.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); } });
    this.root.remove(g);
    this.built.delete(id);
    this.stats.freed++;
  }
  /** Cada medio segundo: construye lo cercano, libera lo lejano; cofres abiertos. */
  update(game, dt, cam) {
    if (!this.layer) return;
    const p = game.player; if (!p) return;
    const cx = cam ? cam.position.x : p.x, cy = cam ? cam.position.z : p.y;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.5;
      let builtNow = 0;
      for (const s of this.layer.sites) {
        const d = Math.hypot(s.x - cx, s.y - cy), on = this.built.has(s.id);
        if (!on && d < NEAR && s.f === p.floor && builtNow < 3) { this._build(s); builtNow++; }
        else if (on && (d > FAR || s.f !== p.floor)) this._free(s.id);
      }
      this.stats.live = this.built.size;
    }
    // estado de los cofres (abiertos al saquearlos) y banderines
    const taken = game.pkTaken;
    const now = performance.now() / 1000;
    for (const g of this.built.values()) {
      const {min, max} = g.userData.land05;
      const vis = this.R?._visOn && this.R._visFloor === p.floor && this.R._visWorld === game.world ? this.R._vis : null;
      g.visible = g.userData.floor === p.floor && (!vis || vis.rectVisible(min.x,min.z,max.x,max.z));
      if (!g.visible) continue;
      for (const c of g.userData.caches) {
        const open = taken?.[c.userData.cache.id] != null;
        const lid = c.userData.lid;
        if (lid) lid.rotation.x += ((open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 6);
        else c.visible = !open;
      }
      for (const f of g.userData.fires) { const k = 1 + Math.sin(now * 11 + f.id) * 0.07 + Math.sin(now * 17.3) * 0.05; f.scale.set(1.1 * k, 1.5 * (2 - k), 1); }
      for (const o of g.children) if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(now * 2.2 + g.userData.site) * 0.35;
    }
  }
}
