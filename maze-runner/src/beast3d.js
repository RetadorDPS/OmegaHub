import { cargarCriaturaT2 } from './criaturasT2.js';
import {wild05} from './faunaOrganica.js';
/* =============================================================
   Misión 6B (parte 1, §18, §28) — Modelos 3D de las especies.

   Una silueta PROPIA por especie (nada de «el mismo modelo con otro
   color»): cuadrúpedos de proporciones distintas (lobo, jabalí, liebre,
   carroñero, carnero), reptil, sapo, insectos (zancudo, escarabajo),
   gigantes de piedra y de hierro, ciempiés, larva, murciélago y hongo.

   Todo es geometría procedural (sin recursos externos ni licencias): cada
   especie declara pivotes (huesos) y piezas; las piezas de un mismo pivote
   y material se FUSIONAN en una sola malla (pocas llamadas de dibujo) y la
   geometría se comparte entre todos los individuos de la especie. Sólo el
   material de la piel es por individuo (destello al golpearla, aviso).

   Interfaz igual que GrieverModel: new BeastModel(spec, gv), .root,
   .update(gv, t, dt, ctx), .dispose(). ctx: { night, wallDir(gv) }.
   Posturas (gv.posture, de src/behaviors.js): sleep, rest, feed, warn,
   stalk, flee, hop, stone, hide; ataques por gv.atk (bite, swipe, leap,
   lunge, charge, slam, spit, spore).
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { setLod, tube, pawGeo, hoofGeo, earGeo, clawGeo, rockGeo } from './anatomy3d.js';
import { speciesV } from './data/species.js';

/* ------------------------------------------------------------------ texturas */
let TEX = null;
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = rnd({ fur: 3, scale: 5, stone: 7, chitin: 11, flesh: 13, wool: 17 }[kind] || 1);
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128);
  if (kind === 'fur') {
    // M7C: mechones direccionales (a lo largo de v), con raíz oscura y punta clara
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) { const x = r() * 128, y = r() * 128, rad = 8 + r() * 18, v = 150 + r() * 80 | 0, gg = g.createRadialGradient(x, y, 0, x, y, rad); gg.addColorStop(0, `rgba(${v},${v},${v},.3)`); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 1900; i++) {
      const x = r() * 128, y = r() * 128, l = 3 + r() * 6, v = r() < 0.4 ? 95 + r() * 55 | 0 : 190 + r() * 65 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.3 + r() * 0.45})`; g.lineWidth = 0.6 + r() * 0.9;
      const cx = x + (r() - 0.5) * 2.5;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, y + l * 0.5, x + (r() - 0.5) * 3, y + l); g.stroke();
      if (y + l > 128) { g.beginPath(); g.moveTo(x, y - 128); g.quadraticCurveTo(cx, y - 128 + l * 0.5, x + (r() - 0.5) * 3, y - 128 + l); g.stroke(); }
    }
  } else if (kind === 'wool') {
    for (let i = 0; i < 500; i++) {
      const x = r() * 128, y = r() * 128, l = 3 + r() * 4, v = 150 + r() * 105 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.4})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, y, l, 0, Math.PI * 2); g.stroke();
    }
  } else if (kind === 'scale') {
    for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) {
      const v = 130 + r() * 110 | 0; g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.ellipse(x + (y % 16 ? 4 : 0), y + 4, 4.4, 3.6, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(40,40,40,.5)'; g.stroke();
    }
  } else if (kind === 'stone') {
    for (let i = 0; i < 160; i++) {
      const x = r() * 128, y = r() * 128, rad = 3 + r() * 14, v = 110 + r() * 120 | 0;
      g.fillStyle = `rgba(${v},${v},${v},0.45)`; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(30,30,30,.55)';
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = r() * 128, y = r() * 128; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'chitin') {
    const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#e8e8e8'); gr.addColorStop(0.5, '#9a9a9a'); gr.addColorStop(1, '#dcdcdc');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) { const v = r() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(r() * 128, r() * 128, 1.5, 1.5); }
  } else {
    for (let i = 0; i < 90; i++) {
      const x = r() * 128, y = r() * 128, rad = 4 + r() * 16, v = r() < 0.5 ? 230 : 120;
      const gg = g.createRadialGradient(x, y, 0, x, y, rad); gg.addColorStop(0, `rgba(${v},${v},${v},.4)`); gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  return t;
}
function tex(kind) { TEX = TEX || {}; return TEX[kind] || (TEX[kind] = canvasTex(kind)); }
/** M7C (§18): relieve sacado de la propia textura (pelo, escamas, piedra, quitina). */
function nrm(kind) {
  TEX = TEX || {}; const k = 'n_' + kind;
  if (TEX[k]) return TEX[k];
  const src = tex(kind).image, W = src.width, H = src.height, st = { fur: 2.2, wool: 3, scale: 4, stone: 3.5, chitin: 1.2, flesh: 2.5 }[kind] || 2;
  const d = src.getContext('2d').getImageData(0, 0, W, H).data, h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) h[i] = d[i * 4] / 255;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), o = img.data, at = (x, y) => h[((y + H) % H) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * st, dy = (at(x, y + 1) - at(x, y - 1)) * st, l = Math.hypot(dx, dy, 1), q = (y * W + x) * 4;
    o[q] = (-dx / l * 0.5 + 0.5) * 255; o[q + 1] = (dy / l * 0.5 + 0.5) * 255; o[q + 2] = (1 / l * 0.5 + 0.5) * 255; o[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2;
  return (TEX[k] = t);
}

/* ------------------------------------------------------------------ geometrías base */
const G = {};
const geo = {
  sph: () => G.sph || (G.sph = new THREE.SphereGeometry(1, 14, 10)),
  sphLo: () => G.sphLo || (G.sphLo = new THREE.SphereGeometry(1, 8, 6)),
  half: () => G.half || (G.half = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
  // segmento de pata: cilindro que cuelga del pivote (de 0 a -1 en Y)
  seg: () => G.seg || (G.seg = new THREE.CylinderGeometry(1, 0.78, 1, 8, 1).translate(0, -0.5, 0)),
  // segmento que sale hacia +Y
  segUp: () => G.segUp || (G.segUp = new THREE.CylinderGeometry(0.75, 1, 1, 8, 1).translate(0, 0.5, 0)),
  cone: () => G.cone || (G.cone = new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0)),
  box: () => G.box || (G.box = new THREE.BoxGeometry(1, 1, 1)),
  cyl: () => G.cyl || (G.cyl = new THREE.CylinderGeometry(1, 1, 1, 10)),
  torus: () => G.torus || (G.torus = new THREE.TorusGeometry(1, 0.28, 6, 14)),
};
/** Cuerno en espiral (carnero): tubo a lo largo de una espiral. */
function hornGeo(side) {
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18, a = u * Math.PI * 1.7, r = 0.32 * (1 - u * 0.45);
    pts.push(new THREE.Vector3(side * (0.05 + u * 0.32), Math.sin(a) * r + 0.05, -Math.cos(a) * r + 0.3));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 24, 0.09, 7, false);
  // se afina hacia la punta
  const pos = g.attributes.position, n = 25, rs = 8;
  for (let i = 0; i < n; i++) {
    const c = curve.getPointAt(i / (n - 1)), k = 1 - (i / (n - 1)) * 0.7;
    for (let j = 0; j < rs; j++) {
      const v = i * rs + j; if (v >= pos.count) break;
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * k, c.y + (pos.getY(v) - c.y) * k, c.z + (pos.getZ(v) - c.z) * k);
    }
  }
  g.computeVertexNormals();
  return g;
}
/** Membrana (ala de murciélago o de insecto): triángulos planos con UV. */
function membraneGeo(pts) {
  const g = new THREE.BufferGeometry(), pos = [], nor = [], uv = [];
  for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); uv.push(p[0], p[2]); }
  // doble cara: también hacia abajo
  for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i + 1], pts[i]]) { pos.push(p[0], p[1] - 0.004, p[2]); nor.push(0, -1, 0); uv.push(p[0], p[2]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function stalkGeo() {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(0.42 + Math.sin(u * Math.PI) * 0.28 - u * 0.12, u * 1.0)); }
  return new THREE.LatheGeometry(pts, 12);
}

/* ------------------------------------------------------------------ materiales */
const MATS = {};
function std(o) { return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o }); }
const SHARED = {
  eye: () => SHARED._eye || (SHARED._eye = std({ color: 0x0a0806, roughness: 0.15, metalness: 0.2 })),
  horn: () => SHARED._horn || (SHARED._horn = std({ color: 0xd8c8a0, roughness: 0.55, map: tex('chitin') })),
  bone: () => SHARED._bone || (SHARED._bone = std({ color: 0xe0d6bc, roughness: 0.7 })),
  dark: () => SHARED._dark || (SHARED._dark = std({ color: 0x1c1612, roughness: 0.9 })),
};
const ROCKS = {};
const rock = (seed, rough = 0.2) => ROCKS[seed + '_' + rough] || (ROCKS[seed + '_' + rough] = rockGeo(seed, rough, 1));
function glowMat(color) { const k = 'g' + color; return MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial({ color, toneMapped: false })); }

/* ------------------------------------------------------------------ plantillas */
// Cada plantilla declara pivotes y piezas; build() las fusiona por pivote y material.
class Rig {
  constructor() { this.order = []; this.piv = {}; }
  pivot(name, parent, pos = [0, 0, 0], rot = [0, 0, 0]) { this.piv[name] = { name, parent, pos, rot, parts: [] }; this.order.push(name); return this; }
  add(pv, g, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], shadow = true) { this.piv[pv].parts.push({ g, mat, pos, rot, scl, shadow }); return this; }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
/** M7C: une geometrías conservando el color de vértice (contrasombreado). */
function mergeC(list) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1);
  let o = 0, anyC = false;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) { col.set(g.attributes.color.array, o * 3); anyC = true; }
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  void anyC; out.setAttribute('color', new THREE.BufferAttribute(col, 3));   // siempre: el material puede usar color de vértice
  return out;
}
/** M7C (§13, §18): contrasombreado de la piel: lomo algo más oscuro, vientre del color del vientre. */
function shade(g, K) {
  if (!K || K.belly == null) return;
  _c1.setHex(K.skin); _c2.setHex(K.belly);
  const bR = [_c2.r / Math.max(0.02, _c1.r), _c2.g / Math.max(0.02, _c1.g), _c2.b / Math.max(0.02, _c1.b)];
  _c2.setHex(K.dark ?? K.skin);
  const dR = [_c2.r / Math.max(0.02, _c1.r), _c2.g / Math.max(0.02, _c1.g), _c2.b / Math.max(0.02, _c1.b)];
  const nor = g.attributes.normal, col = new Float32Array(nor.count * 3);
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < nor.count; i++) {
    const ny = nor.getY(i), tb = ss(-0.15, -0.8, ny), td = ss(0.3, 0.95, ny) * 0.4;
    let sp = 1;
    if (K.spots) { const P = g.attributes.position, v = Math.sin(P.getX(i) * 23 + 1.3) * Math.sin(P.getY(i) * 19 + 0.7) * Math.sin(P.getZ(i) * 21 + 2.1); sp = v > 0.28 ? 0.55 : 1; }
    for (let k = 0; k < 3; k++) col[i * 3 + k] = sp * Math.min(2.5, (1 - tb) * (1 - td) + tb * bR[k] + td * dR[k] * (1 - tb));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
function bake(rig, K) {
  const out = [];
  for (const name of rig.order) {
    const P = rig.piv[name], byMat = new Map();
    for (const pt of P.parts) {
      const band = rig.meta.spider && (pt.mat === 'leg' || (pt.mat === 'dark' && name !== 'body'));
      const k = band ? 'skin' : pt.mat + (pt.shadow ? '' : '~');
      if (!byMat.has(k)) byMat.set(k, []);
      let g = pt.g.clone();
      _q.setFromEuler(_e.set(pt.rot[0], pt.rot[1], pt.rot[2]));
      g.applyMatrix4(_m.compose(new THREE.Vector3(...pt.pos), _q, new THREE.Vector3(...pt.scl)));
      if (pt.mat === 'skin') { if (g.index) g = g.toNonIndexed(); shade(g, K); }
      if (band) {
        const col = new Float32Array(g.attributes.position.count * 3);
        const c = new THREE.Color(K[pt.mat]);
        for (let i=0;i<col.length;i+=3) c.toArray(col,i);
        g.setAttribute('color', new THREE.BufferAttribute(col,3));
      }
      byMat.get(k).push(g);
    }
    const meshes = [];
    for (const [k, list] of byMat) { const g = mergeC(list); g.computeBoundingSphere(); meshes.push({ mat: k.replace('~', ''), shadow: !k.endsWith('~'), g }); }
    out.push({ name, parent: P.parent, pos: P.pos, rot: P.rot, meshes });
  }
  return out;
}

/* ---- cuadrúpedo genérico (lobo, jabalí, liebre, carroñero, carnero, sapo) ---- */
function quadRig(o) {
  // M7C (§13): anatomía continua (tubos) en lugar de esferas y palos. Mismos pivotes,
  // mismas medidas de apoyo (las patas siguen tocando el suelo en el mismo sitio).
  const R = new Rig();
  const L = o.len, H = o.h, HB = o.hipH ?? o.h, br = o.bodyR, bw = br[0], bh = br[1];
  const bodyY = (H + HB) / 2;
  const pitch = Math.atan2(H - HB, L * 0.8);
  R.pivot('body', null, [0, bodyY, 0], [pitch, 0, 0]);
  const ch = o.chest ?? 1, tk = o.tuck ?? 0.22, hp = o.hump ? 1 : 0;
  // perfil del tronco, de la grupa (+Z) al pecho (−Z): [t, ancho, alto dorsal, alto ventral, centro]
  const prof = o.prof || [
    [0.53, 0.4, 0.42, 0.4, 0.14], [0.42, 0.86, 0.8, 0.76, 0.1], [0.24, 0.78, 0.76, 0.8 - tk, 0.1 + tk * 0.35],
    [0.02, 0.9, 0.84, 0.92, 0.02], [-0.22, 0.95 * ch, 0.9 + hp * 0.22, 1.0 * ch, 0], [-0.38, 0.86 * ch, 0.98 + hp * 0.28, 0.92 * ch, 0.07],
    [-0.53, 0.52, 0.74 + hp * 0.12, 0.66, 0.18]];
  const torso = prof.map(([tt, w, up, dn, cy]) => [0, cy * bh, tt * L, w * bw, up * bh, dn * bh]);
  R.add('body', tube(torso, { seg: 16 }), 'skin');
  if (o.wool) R.add('body', tube(torso.slice(1, -1).map(([x, y, z, w, up, dn]) => [x, y + 0.03, z, w * 1.16, up * 1.18, dn * 1.05]), { seg: 16, vK: 2.2 }), 'wool');
  if (o.moss) for (let i = 0; i < 7; i++) R.add('body', geo.sphLo(), 'moss', [(i % 3 - 1) * bw * 0.28, bh * (0.78 + hp * 0.2), -L * 0.3 + i * L * 0.075], [0.2, i, 0], [0.11 + (i % 2) * 0.04, 0.05, 0.13]);
  if (o.mane) {
    // cresta de pelo erizado sobre la cruz y el lomo (sustituye a los conos)
    const z0 = -L * 0.5, z1 = z0 + L * (o.maneLen ?? 0.55), mh = o.maneH ?? 0.07;
    R.add('body', tube([[0, bh * (0.62 + hp * 0.12), z0, 0.03, mh * 0.5, 0.06], [0, bh * (0.8 + hp * 0.25), z0 + (z1 - z0) * 0.3, 0.035, mh, 0.08], [0, bh * (0.76 + hp * 0.1), z0 + (z1 - z0) * 0.7, 0.03, mh * 0.7, 0.08], [0, bh * 0.7, z1, 0.02, mh * 0.2, 0.06]], { seg: 6, vK: 3 }), o.maneMat || 'dark');
  }
  // cuello y cabeza
  const nz = -L * 0.46, ny = bh * (o.neckY ?? 0.35), nt = o.neckTilt ?? -0.5;
  R.pivot('neck', 'body', [0, ny, nz], [nt, 0, 0]);
  const hz = -o.neckLen * 0.89, hy = o.neckLen * 0.45, nr = o.neckR ?? bw * 0.42, ruff = o.ruff ?? 1;
  R.add('neck', tube([[0, -nr * 0.4, nr * 0.9, nr * 1.4, nr * 1.25, nr * 1.5], [0, hy * 0.35, hz * 0.35, nr * 1.15 * ruff, nr * 1.05 * ruff, nr * 1.2 * ruff], [0, hy * 0.95, hz * 0.95, nr * 0.82, nr * 0.8, nr * 0.85]], { seg: 14 }), 'skin');
  R.pivot('head', 'neck', [0, hy, hz], [-nt - pitch * 0.85, 0, 0]);   // la cabeza no hereda la inclinación del lomo
  const [hx, hh, hd] = o.headR, sn = o.snout, sw = (o.snoutW ?? 0.55) * hx;
  R.add('head', tube([
    [0, 0.05 * hh, 0.85 * hd, 0.55 * hx, 0.55 * hh, 0.5 * hh], [0, 0.06 * hh, 0.42 * hd, 0.95 * hx, 0.95 * hh, 0.8 * hh],
    [0, 0, -0.15 * hd, hx, 0.88 * hh, 0.85 * hh], [0, -0.1 * hh, -0.7 * hd, 0.8 * hx, 0.6 * hh, 0.72 * hh],
    [0, -0.18 * hh, -hd - sn * 0.45, sw, 0.44 * hh, 0.5 * hh], [0, -0.18 * hh, -hd - sn * 0.95, sw * 0.8, 0.36 * hh, 0.38 * hh]], { seg: 14, capB: 0.5 }), 'skin');
  // nariz (trufa o disco del jabalí)
  if (o.disc) R.add('head', geo.cyl(), 'nose', [0, -0.18 * hh, -hd - sn * 0.97], [Math.PI / 2, 0, 0], [sw * 0.62, 0.03, 0.3 * hh]);
  else R.add('head', geo.sphLo(), 'nose', [0, -0.1 * hh, -hd - sn * 0.96], [0, 0, 0], [sw * 0.5, 0.2 * hh, 0.08 * hh + 0.015]);
  const eyeK = (o.eyeK ?? 1) * hx / 0.17, ex = 0.7 * hx, ey = 0.3 * hh, ez = -0.6 * hd;
  for (const s of [-1, 1]) R.add('head', geo.sph(), 'eye', [s * ex, ey, ez], [0, s * 0.5, 0], [0.026 * eyeK, 0.02 * eyeK, 0.03 * eyeK], false);
  // arco de la ceja: sombrea el ojo (mirada de depredador)
  R.pivot('eyes', 'head', [0, ey, ez]);
  for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * (ex + 0.004), 0, -0.002], [0, s * 0.5, 0], [0.024 * eyeK, 0.018 * eyeK, 0.028 * eyeK], false);
  if (o.ears) for (const s of [-1, 1]) R.add('head', earGeo(o.ears[0], o.ears[1]), 'skin', [s * hx * 0.52, hh * 0.62, hd * 0.2], [-0.2 - (o.earBack || 0) * 2, 0, -s * (o.earSplay ?? 0.25)]);
  if (o.tusks) for (const s of [-1, 1]) R.add('head', clawGeo(o.tusks * 0.6, 0.024, -0.7), 'horn', [s * sw * 0.85, -0.28 * hh, -hd - sn * 0.6], [-0.5, 0, -s * 0.6]);
  if (o.fangs) for (const s of [-1, 1]) R.add('head', clawGeo(o.fangs, 0.012, 0.25), 'bone', [s * sw * 0.55, -0.3 * hh, -hd - sn * 0.8], [Math.PI, 0, 0], [1, 1, 1], false);
  if (o.horns) for (const s of [-1, 1]) R.add('head', hornGeo(s), 'horn', [0, hh * 0.35, -hd * 0.1], [0, 0, 0], [1.3, 1.3, 1.3]);
  if (o.beard) R.add('head', tube([[0, -hh * 0.6, -hd * 0.5, 0.05, 0.05], [0, -hh * 1.2, -hd * 0.62, 0.04, 0.035], [0, -hh * 1.7, -hd * 0.6, 0.01, 0.01]], { seg: 6, upRef: [0, 0, -1] }), 'dark');
  // mandíbula
  R.pivot('jaw', 'head', [0, -hh * 0.42, -hd * 0.3]);
  R.add('jaw', tube([[0, 0, 0.2 * hd, 0.72 * hx, 0.22 * hh, 0.25 * hh], [0, 0.02, -0.4 * hd - sn * 0.4, sw * 0.88, 0.16 * hh, 0.18 * hh], [0, 0.05 * hh, -0.68 * hd - sn * 0.9, sw * 0.62, 0.1 * hh, 0.1 * hh]], { seg: 10 }), 'skin');
  R.add('jaw', geo.box(), 'mouth', [0, 0.04 * hh, -o.snout * 0.45 - hd * 0.35], [0, 0, 0], [sw * 0.62, 0.01, o.snout * 0.7 + hd * 0.2], false);
  // cola
  if (o.tail) {
    const T = o.tail, tl = T.len, tr = T.r, d = [0, Math.cos(1.1), Math.sin(1.1)], dr = T.droop ?? 0;
    R.pivot('tail', 'body', [0, bh * 0.35, L * 0.47], [T.up ?? 0.6, 0, 0]);
    const prof = T.brush ? [1.0, 1.55, 1.45, 0.35] : [1.0, 0.7, 0.45, 0.12];
    const kn = [0, 0.33, 0.66, 1].map((u, i) => [0, d[1] * tl * u - dr * tl * u * u, d[2] * tl * u, tr * prof[i], tr * prof[i]]);
    R.add('tail', tube(kn, { seg: 9, capB: 0.4 }), T.mat || 'skin');
    if (T.tuft) R.add('tail', geo.sphLo(), 'dark', [0, d[1] * tl - dr * tl, d[2] * tl], [0, 0, 0], [tr * 1.3, tr * 1.3, tr * 2]);
  }
  // patas: hombro/cadera y codo/rodilla; la trasera, digitígrada (corvejón alto y hacia atrás)
  const lx = bw * (o.legX ?? 0.62), hop = o.gait === 'hop';
  for (const [nm, s, z, front] of [['fl', -1, -L * 0.36, 1], ['fr', 1, -L * 0.36, 1], ['bl', -1, L * 0.34, 0], ['br', 1, L * 0.34, 0]]) {
    const top = -bh * 0.45, legH = (front ? H : HB) - bh * 0.55;
    const l1 = legH * (front ? 0.52 : (o.hindK ?? 0.55)), l2 = legH * (front ? 0.52 : 0.5);
    const r = o.legR * (front ? 1 : (o.hindR ?? 1.15)), th = !front && o.thigh ? 1.45 : 1;
    const foot = o.hoof ? hoofGeo(r * 0.95) : pawGeo(r * (hop && !front ? 1.25 : 1.05));
    const footS = hop && !front ? [1, 1, 1.9] : [1, 1, 1];
    R.pivot(nm, 'body', [s * lx, top, z], [-pitch, 0, 0]);
    if (front) {
      R.add(nm, tube([[0, l1 * 0.3, 0, r * 0.8, r * 1.0, r * 1.0], [0, -l1 * 0.12, 0.01, r * 1.2, r * 1.4, r * 1.55], [0, -l1 * 0.62, 0.02, r * 0.95, r * 0.9, r * 1.15], [0, -l1 * 1.02, 0.02, r * 0.75, r * 0.75, r * 1.0]], { seg: 12, upRef: [0, 0, -1], capA: 0.2, capB: 1.0 }), 'skin');
      R.pivot(nm + 'k', nm, [0, -l1, 0], [0, 0, 0]);
      R.add(nm + 'k', tube([[0, l2 * 0.06, 0.01, r * 0.74, r * 0.74, r * 0.85], [0, -l2 * 0.42, 0, r * 0.62, r * 0.6, r * 0.62], [0, -l2 * 0.8, 0, r * 0.5, r * 0.5, r * 0.5], [0, -l2 - r * 0.25, -r * 0.2, r * 0.55, r * 0.5, r * 0.45]], { seg: 9, upRef: [0, 0, -1], capA: 0.15 }), 'skin');
      for (const g of foot) R.add(nm + 'k', g, o.hoof ? 'dark' : 'skin', [0, -l2 - r * 0.62, -r * 0.1], [0, 0, 0], footS);
    } else {
      const kz = -0.2 * l1, fz = 0.2 * l1;   // rodilla adelantada; el pie vuelve bajo la cadera
      R.add(nm, tube([[0, l1 * 0.3, 0.04, r * 0.9 * th, r * 1.1 * th, r * 1.2 * th], [0, -l1 * 0.15, -0.05 * l1, r * 1.45 * th, r * 1.85 * th, r * 1.7 * th], [0, -l1 * 0.62, kz * 0.75, r * 1.0, r * 1.0, r * 1.0], [0, -l1 * 1.02, kz, r * 0.72, r * 0.75, r * 0.75]], { seg: 12, upRef: [0, 0, -1], capA: 0.2, capB: 1.0 }), 'skin');
      R.pivot(nm + 'k', nm, [0, -l1, kz], [0, 0, 0]);
      const fzr = fz - kz;
      R.add(nm + 'k', tube([[0, l2 * 0.06, -0.01, r * 0.74, r * 0.8, r * 0.8], [0, -l2 * 0.3, fzr * 0.62 + 0.05 * l2, r * 0.6, r * 0.5, r * 0.62], [0, -l2 * 0.56, fzr + 0.12 * l2, r * 0.45, r * 0.4, r * 0.58], [0, -l2 * 0.86, fzr + 0.04 * l2, r * 0.42, r * 0.4, r * 0.4], [0, -l2 - r * 0.25, fzr - r * 0.1, r * 0.45, r * 0.45, r * 0.42]], { seg: 9, upRef: [0, 0, -1], capA: 0.15 }), 'skin');
      for (const g of foot) R.add(nm + 'k', g, o.hoof ? 'dark' : 'skin', [0, -l2 - r * 0.62, fzr - r * 0.1], [0, 0, 0], footS);
    }
  }
  R.meta = { kind: 'quad', bodyY, pitch, L, H, HB, legH: H - bh * 0.55, gait: o.gait || 'walk', step: o.step ?? 2.2 };
  return R;
}

/* ---- reptil (caimán) ---- */
function reptileRig() {
  // M7C (§13): tronco aplanado y continuo, hocico largo y plano, cola alta y estrecha con doble cresta.
  const R = new Rig();
  R.pivot('body', null, [0, 0.42, 0]);
  R.add('body', tube([[0, 0, 1.02, 0.3, 0.19, 0.17], [0, 0.02, 0.6, 0.5, 0.25, 0.21], [0, 0.03, 0, 0.6, 0.27, 0.23], [0, 0.02, -0.6, 0.52, 0.25, 0.2], [0, 0.03, -1.0, 0.34, 0.21, 0.18]], { seg: 16, vK: 2.4 }), 'skin');
  for (let i = 0; i < 9; i++) for (const s of [-1, 0, 1]) if (s === 0 ? i % 2 : true) R.add('body', geo.cone(), 'plate', [s * (0.13 + 0.02 * Math.sin(i)), 0.26 - Math.abs(i - 4) * 0.004, -0.8 + i * 0.2], [-0.25, 0, s * 0.15], [0.045, 0.07 + (s ? 0 : 0.02), 0.07]);
  R.pivot('neck', 'body', [0, 0.02, -0.92]);
  R.add('neck', tube([[0, 0.01, 0.2, 0.36, 0.21, 0.18], [0, 0.02, -0.15, 0.33, 0.2, 0.17], [0, 0.02, -0.42, 0.3, 0.17, 0.12]], { seg: 14, vK: 2.4 }), 'skin');
  R.pivot('head', 'neck', [0, 0.02, -0.35]);
  R.add('head', tube([[0, 0.03, 0.1, 0.27, 0.13, 0.07], [0, 0.04, -0.15, 0.29, 0.14, 0.07], [0, 0.01, -0.5, 0.19, 0.08, 0.05], [0, 0.0, -0.86, 0.15, 0.065, 0.04], [0, 0.0, -0.95, 0.13, 0.06, 0.04]], { seg: 14, vK: 2.4, capB: 0.6 }), 'skin');
  R.add('head', geo.sphLo(), 'skin', [0, 0.06, -0.9], [0, 0, 0], [0.07, 0.035, 0.05]);   // narinas
  for (const s of [-1, 1]) { R.add('head', geo.sph(), 'skin', [s * 0.13, 0.13, -0.07], [0, 0, 0], [0.07, 0.06, 0.08]); R.add('head', geo.sph(), 'eye', [s * 0.14, 0.165, -0.1], [0, 0, 0], [0.035, 0.022, 0.035], false); }
  R.pivot('eyes', 'head', [0, 0.165, -0.1]);
  for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * 0.142, 0.004, -0.004], [0, 0, 0], [0.03, 0.02, 0.032], false);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) R.add('head', geo.cone(), 'bone', [s * (0.17 - i * 0.008), -0.045, -0.15 - i * 0.1], [Math.PI, 0, 0], [0.014, 0.05 + (i === 2 ? 0.025 : 0), 0.014], false);
  R.pivot('jaw', 'head', [0, -0.06, -0.02]);
  R.add('jaw', tube([[0, -0.02, 0.1, 0.27, 0.05, 0.08], [0, -0.02, -0.5, 0.18, 0.035, 0.05], [0, -0.01, -0.9, 0.13, 0.03, 0.04]], { seg: 12, vK: 2.4 }), 'skin');
  R.add('jaw', geo.box(), 'mouth', [0, 0.02, -0.42], [0, 0, 0], [0.26, 0.008, 0.74], false);
  // cola en 4 tramos: más alta que ancha, con doble cresta que se une en una
  let parent = 'body', z = 0.9, r = 0.3;
  for (let i = 0; i < 4; i++) {
    const nm = 't' + i, r2 = r * 0.72;
    R.pivot(nm, parent, [0, 0, z]);
    R.add(nm, tube([[0, 0, -0.05, r * 0.72, r * 0.8, r * 0.62], [0, 0, 0.35, r * 0.62, r * 0.72, r * 0.56], [0, 0, 0.7, r2 * 0.72, r2 * 0.8, r2 * 0.62]], { seg: 12, vK: 2.4, capA: false, capB: i === 3 ? 0.8 : false }), 'skin');
    for (let k = 0; k < 3; k++) for (const s of i < 2 ? [-1, 1] : [0]) R.add(nm, geo.cone(), 'plate', [s * r * 0.3, r * 0.68, 0.1 + k * 0.2], [-0.3, 0, s * 0.1], [0.04, 0.08 * (1 - i * 0.15), 0.07]);
    parent = nm; z = 0.62; r = r2;
  }
  for (const [nm, s, z0] of [['fl', -1, -0.6], ['fr', 1, -0.6], ['bl', -1, 0.6], ['br', 1, 0.6]]) {
    R.pivot(nm, 'body', [s * 0.45, -0.05, z0], [0, 0, s * 1.15]);
    R.add(nm, tube([[0, 0.08, 0, 0.1, 0.12, 0.12], [0, -0.15, 0, 0.09, 0.09, 0.1], [0, -0.36, 0, 0.065, 0.07, 0.07]], { seg: 10, vK: 2.4, upRef: [0, 0, -1] }), 'skin');
    R.pivot(nm + 'k', nm, [0, -0.34, 0], [0, 0, -s * 1.25]);
    R.add(nm + 'k', tube([[0, 0.03, 0, 0.065, 0.07, 0.07], [0, -0.26, -0.02, 0.05, 0.05, 0.05]], { seg: 9, vK: 2.4, sub: 1, upRef: [0, 0, -1] }), 'skin');
    for (let t = 0; t < 4; t++) { const a = (t - 1.5) * 0.35; R.add(nm + 'k', tube([[0, -0.27, -0.02, 0.03, 0.02, 0.015], [Math.sin(a) * 0.13, -0.29, -0.02 - Math.cos(a) * 0.13, 0.012, 0.01, 0.008]], { seg: 6, sub: 1, capB: 0.8 }), 'skin'); }
  }
  R.meta = { kind: 'reptile', bodyY: 0.42, L: 3 };
  return R;
}

/* ---- insecto (zancudo, escarabajo) ---- */
function insectRig(o) {
  const R = new Rig();
  R.pivot('body', null, [0, o.bodyY, 0]);
  if (o.beetle) {
    // M7C: dos élitros abombados con su sutura, pronoto con reborde, vientre segmentado: escarabajo, no balón
    for (const s of [-1, 1]) {
      R.add('body', tube([[s * 0.16, 0.0, -0.5, 0.26, 0.3, 0.06], [s * 0.22, 0.12, -0.2, 0.36, 0.5, 0.08], [s * 0.23, 0.12, 0.4, 0.36, 0.5, 0.08], [s * 0.16, 0.04, 0.95, 0.25, 0.32, 0.06], [s * 0.05, -0.04, 1.2, 0.07, 0.08, 0.03]], { seg: 14, upRef: [0, 1, 0], sideRef: [s, 0, 0], vK: 1.1, capA: 0.3, capB: 0.5 }), 'skin');
      R.add('body', tube([[s * 0.38, 0.02, -0.4, 0.03, 0.035], [s * 0.58, 0.11, -0.1, 0.03, 0.035], [s * 0.58, 0.11, 0.45, 0.03, 0.035], [s * 0.4, 0.05, 0.95, 0.025, 0.03]], { seg: 5, upRef: [0, 1, 0] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);   // reborde del élitro
      for (const dx of [0.12, 0.34]) R.add('body', tube([[s * dx, 0.6, -0.15, 0.012, 0.014], [s * dx, 0.61, 0.35, 0.012, 0.014], [s * dx * 0.8, 0.34, 0.95, 0.01, 0.012]], { seg: 4, sub: 2, upRef: [0, 1, 0] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);   // estrías
    }
    R.add('body', tube([[0, 0.5, -0.2, 0.014, 0.02], [0, 0.53, 0.35, 0.014, 0.02], [0, 0.3, 0.95, 0.012, 0.02]], { seg: 4, sub: 2, upRef: [0, 1, 0] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);   // sutura
    R.add('body', tube([[0, 0.02, -0.5, 0.44, 0.34, 0.1], [0, 0.04, -0.75, 0.42, 0.3, 0.1], [0, -0.02, -0.98, 0.3, 0.2, 0.1]], { seg: 14, upRef: [0, 1, 0], vK: 2.4, capB: 0.4 }), 'skin');   // pronoto
    for (const s of [-1, 1]) R.add('body', clawGeo(0.2, 0.05, 0.4), 'horn', [s * 0.24, 0.2, -0.92], [-1.25, 0, s * 0.35], [1, 1, 1], false);   // cuernos del pronoto
    for (let i = 0; i < 4; i++) R.add('body', geo.sph(), 'belly', [0, 0.0, -0.4 + i * 0.34], [0, 0, 0], [0.44 - i * 0.06, 0.09, 0.19], false);   // esternitos
  } else if (o.spider) {
    // M6C (E2): araña: cefalotórax y un abdomen grande y veteado detrás
    R.add('body', tube([[0, 0, 0.26, 0.12, 0.08, 0.08], [0, 0.02, 0.05, 0.25, 0.17, 0.14], [0, 0, -0.25, 0.2, 0.13, 0.12]], { seg: 12, vK: 3 }), 'skin');
    R.add('body', geo.sph(), 'skin', [0, 0.05, 0.25], [0, 0, 0], [0.07, 0.06, 0.08]);   // pedicelo
    R.add('body', tube([[0, 0.1, 0.22, 0.18, 0.18, 0.15], [0, 0.2, 0.48, 0.42, 0.37, 0.33], [0, 0.17, 0.82, 0.3, 0.27, 0.25], [0, 0.1, 1.0, 0.08, 0.08, 0.07]], { seg: 14, vK: 2 }), 'belly');
    // Tejedora. Folio de ocre que sigue el volumen del abdomen.
    for (const sign of [-1, 1]) {
      for (const [z, y, w] of [[0.35, 0.51, 0.21], [0.49, 0.56, 0.31], [0.62, 0.54, 0.27], [0.76, 0.47, 0.21], [0.86, 0.403, 0.13]]) {
        R.add('body', tube([[sign*0.032,y-0.007,z,0.008,0.008],[sign*w*0.52,y-0.018,z-0.035,0.044,0.021],[sign*w,y-0.102,z+0.016,0.022,0.021],[sign*w*1.12,y-0.178,z+0.028,0.002,0.002]], {seg:6,sub:2,upRef:[0,1,0]}), 'dark');
      }
    }
  } else {
    R.add('body', geo.sph(), 'skin', [0, 0, 0], [0, 0, 0], [0.22, 0.2, 0.26]);
    R.add('body', geo.sph(), 'belly', [0, 0.12, 0.55], [-0.5, 0, 0], [0.18, 0.17, 0.48]);
    for (let i = 0; i < 4; i++) R.add('body', geo.torus(), 'dark', [0, 0.1 + i * 0.07, 0.3 + i * 0.13], [-0.5 + Math.PI / 2, 0, 0], [0.16 - i * 0.012, 0.16 - i * 0.012, 0.12], false);
  }
  R.pivot('head', 'body', o.beetle ? [0, 0, -1.2] : [0, 0.02, -0.28]);
  if (o.beetle) {
    R.add('head', geo.sph(), 'dark', [0, 0, -0.08], [0, 0, 0], [0.26, 0.2, 0.22]);
    R.add('head', geo.cone(), 'horn', [0, 0.12, -0.25], [-1.05, 0, 0], [0.09, 0.55, 0.09]);
    for (const s of [-1, 1]) R.add('head', geo.cone(), 'dark', [s * 0.16, -0.08, -0.3], [-1.35, s * 0.45, 0], [0.05, 0.3, 0.05]);
  } else if (o.spider) {
    R.add('head', geo.sph(), 'skin', [0, 0, -0.04], [0, 0, 0], [0.16, 0.13, 0.14]);
    for (const s of [-1, 1]) {
      R.add('head', tube([[s * 0.05, -0.04, -0.12, 0.05, 0.055], [s * 0.055, -0.12, -0.16, 0.04, 0.045], [s * 0.05, -0.17, -0.15, 0.025, 0.03]], { seg: 7, upRef: [0, 0, -1] }), 'skin');   // quelíceros
      R.add('head', clawGeo(0.07, 0.015, 0.6), 'horn', [s * 0.05, -0.17, -0.15], [Math.PI, 0, -s * 0.3], [1, 1, 1], false);   // colmillos
      R.add('head', tube([[s * 0.09, -0.06, -0.1, 0.02, 0.02], [s * 0.14, -0.02, -0.24, 0.018, 0.018], [s * 0.12, -0.12, -0.33, 0.015, 0.015]], { seg: 5, upRef: [0, 1, 0] }), 'leg', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);   // pedipalpos
    }
    for (const [x, y, z, r] of [[0.035, 0.08, -0.13, 0.03], [-0.035, 0.08, -0.13, 0.03], [0.08, 0.1, -0.09, 0.018], [-0.08, 0.1, -0.09, 0.018], [0.03, 0.13, -0.08, 0.016], [-0.03, 0.13, -0.08, 0.016], [0.09, 0.07, -0.05, 0.014], [-0.09, 0.07, -0.05, 0.014]]) R.add('head', geo.sph(), 'eye', [x, y, z], [0, 0, 0], [r*.72, r*.72, r*.72], false);   // 8 ojos
  } else {
    R.add('head', geo.sph(), 'skin', [0, 0, -0.06], [0, 0, 0], [0.12, 0.12, 0.12]);
    for (const s of [-1, 1]) R.add('head', geo.sph(), 'eyeRed', [s * 0.09, 0.03, -0.08], [0, 0, 0], [0.07, 0.08, 0.07], false);
    R.add('head', geo.cone(), 'dark', [0, -0.04, -0.12], [-1.75, 0, 0], [0.018, 0.62, 0.018], false);   // probóscide
    for (const s of [-1, 1]) R.add('head', geo.cone(), 'dark', [s * 0.05, 0.1, -0.12], [-0.6, 0, s * 0.4], [0.008, 0.28, 0.008], false);
  }
  R.pivot('eyes', 'head', [0, 0.05, -0.15]);
  if (o.spider) {
    for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s*0.035, 0.032, 0], [0,0,0], [0.009,0.009,0.009], false);
  } else for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * (o.beetle ? 0.2 : 0.09), 0, -0.02], [0, 0, 0], [0.05, 0.05, 0.05], false);
  // 6 patas
  const legs = [];
  const rows = o.spider ? [[0, -0.5], [1, -0.17], [2, 0.17], [3, 0.5]] : [[0, -0.45], [1, 0], [2, 0.42]];   // M6C: la araña, 8 patas
  for (const [i, z] of rows) for (const s of [-1, 1]) {
    const nm = 'l' + i + (s < 0 ? 'l' : 'r');
    const zz = o.beetle ? z * 1.4 - 0.2 : o.spider ? z * 0.32 - 0.05 : z * 0.3;
    const mid = o.spider ? 1.5 : 1;
    R.pivot(nm, 'body', [s * (o.beetle ? 0.55 : o.spider ? 0.2 : 0.14), o.beetle ? -0.1 : -0.04, zz], [0, (o.beetle ? 0.4 : o.spider ? 0.42 : 0.5) * (i - mid) * -s, s * (o.beetle ? 1.0 : o.spider ? 2.15 : 2.2)]);   // M7C: la araña lleva las rodillas por encima del cuerpo
    R.add(nm, tube([[0, 0.02, 0, o.legR * 1.25, o.legR * 1.25], [0, -o.l1 * 0.5, 0, o.legR * 1.05, o.legR * 1.15], [0, -o.l1, 0, o.legR * 0.8, o.legR * 0.8]], { seg: 7, upRef: [0, 0, -1], capB: 1 }), o.beetle ? 'dark' : 'leg');
    R.pivot(nm + 'k', nm, [0, -o.l1, 0], [0, 0, -s * (o.beetle ? 1.7 : o.spider ? 1.85 : 2.6)]);
    R.add(nm + 'k', tube([[0, 0, 0, o.legR * 0.75, o.legR * 0.75], [0, -o.l2 * 0.55, 0, o.legR * 0.62, o.legR * 0.62], [0, -o.l2 * 0.9, 0, o.legR * 0.35, o.legR * 0.35], [0, -o.l2 * 1.04, 0, o.legR * 0.12, o.legR * 0.12]], { seg: 6, upRef: [0, 0, -1], capB: 0.5 }), o.beetle ? 'dark' : 'leg');
    if (o.spider) {
      R.add(nm, tube([[0,-o.l1*.14,0,.066,.066],[0,-o.l1*.35,0,.062,.062],[0,-o.l1*.57,0,.055,.058]], {seg:7,sub:1,upRef:[0,0,-1]}), 'skin');
      R.add(nm+'k', tube([[0,-.089,0,.04,.04],[0,-.132,0,.041,.041],[0,-.164,0,.039,.039]], {seg:7,sub:1,upRef:[0,0,-1]}), 'dark');
    }
    if (o.beetle || o.spider) for (let k = 0; k < 3; k++) R.add(nm + 'k', geo.cone(), o.beetle ? 'dark' : 'leg', [0, -o.l2 * (0.25 + k * 0.22), 0.0], [0, 0, Math.PI * 0.6], [o.legR * 0.25, o.legR * 1.4, o.legR * 0.25], false);   // espinas
    legs.push(nm);
  }
  if (o.wings) for (const s of [-1, 1]) {
    R.pivot('w' + (s < 0 ? 'l' : 'r'), 'body', [s * 0.12, 0.17, 0.02], [0.15, 0, 0]);
    R.add('w' + (s < 0 ? 'l' : 'r'), membraneGeo([[0, 0, 0], [s * 0.25, 0, -0.15], [s * 0.9, 0, 0.1], [s * 0.95, 0, 0.35], [s * 0.5, 0, 0.45], [s * 0.1, 0, 0.25]]), 'wing', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
  }
  R.meta = { kind: 'insect', bodyY: o.bodyY, legs, beetle: !!o.beetle, spider: !!o.spider };
  return R;
}

/* ---- gigante bípedo (centinela de piedra, guardia de hierro) ---- */
function bipedRig(o) {
  const R = new Rig(), S = o.size;
  const hipY = 1.05 * S;
  R.pivot('hips', null, [0, hipY, 0]);
  if (o.iron) R.add('hips', geo.box(), 'skin', [0, 0, 0], [0, 0, 0], [0.75 * S, 0.32 * S, 0.45 * S]);
  else R.add('hips', rock(3), 'skin', [0, 0, 0], [0, 0.3, 0], [0.42 * S, 0.2 * S, 0.27 * S]);   // M7C: bloques de roca tallada, no cajas
  R.pivot('torso', 'hips', [0, 0.16 * S, 0]);
  if (o.iron) {
    R.add('torso', geo.cyl(), 'skin', [0, 0.45 * S, 0], [0, 0, 0], [0.42 * S, 0.9 * S, 0.3 * S]);
    R.add('torso', geo.sph(), 'skin', [0, 0.62 * S, -0.08 * S], [0, 0, 0], [0.5 * S, 0.42 * S, 0.33 * S]);
    for (const s of [-1, 1]) R.add('torso', geo.half(), 'skin', [s * 0.55 * S, 0.88 * S, 0], [0, 0, -s * 0.5], [0.3 * S, 0.24 * S, 0.3 * S]);
    R.add('torso', geo.box(), 'trim', [0, 0.25 * S, -0.32 * S], [0, 0, 0], [0.62 * S, 0.06 * S, 0.06 * S]);
    R.add('torso', geo.box(), 'trim', [0, 0.62 * S, -0.41 * S], [0, 0, 0], [0.08 * S, 0.5 * S, 0.04 * S]);
  } else {
    R.add('torso', rock(5, 0.1), 'skin', [0, 0.52 * S, 0], [0.05, 0.2, 0], [0.5 * S, 0.46 * S, 0.3 * S]);
    for (const s of [-1, 1]) R.add('torso', rock(7 + s), 'skin', [s * 0.42 * S, 0.93 * S, 0.02 * S], [0.2, s, 0.3 * s], [0.34 * S, 0.22 * S, 0.33 * S]);
    R.add('torso', rock(11), 'skin', [0, 1.0 * S, 0.06 * S], [0, 0.5, 0], [0.3 * S, 0.16 * S, 0.28 * S]);
    R.add('torso', rock(13), 'skin', [0, 0.18 * S, 0.02 * S], [0, 0.9, 0], [0.38 * S, 0.18 * S, 0.25 * S]);
    R.add('torso', geo.sphLo(), 'moss', [0.25 * S, 1.12 * S, 0.1 * S], [0, 0, 0], [0.25 * S, 0.08 * S, 0.22 * S]);
    R.add('torso', geo.sphLo(), 'moss', [-0.4 * S, 0.3 * S, 0.2 * S], [0, 0, 0], [0.18 * S, 0.1 * S, 0.2 * S]);
  }
  R.pivot('runes', 'torso', [0, 0.55 * S, (o.iron ? -0.29 : -0.33) * S]);
  if (o.iron) R.add('runes', geo.box(), 'trim', [0, 0, -0.12 * S], [0, 0, 0], [0.01, 0.01, 0.01], false);
  else {
    R.add('runes', geo.box(), 'runeGlow', [0, 0.12 * S, 0], [0, 0, 0], [0.05 * S, 0.42 * S, 0.02 * S], false);
    R.add('runes', geo.box(), 'runeGlow', [0, 0.2 * S, 0], [0, 0, 0], [0.38 * S, 0.05 * S, 0.02 * S], false);
    for (const s of [-1, 1]) R.add('runes', geo.box(), 'runeGlow', [s * 0.15 * S, -0.08 * S, 0], [0, 0, s * 0.7], [0.04 * S, 0.24 * S, 0.02 * S], false);
  }
  R.pivot('head', 'torso', [0, 1.15 * S, -0.02 * S]);
  if (o.iron) {
    R.add('head', geo.cyl(), 'skin', [0, 0.2 * S, 0], [0, 0, 0], [0.24 * S, 0.42 * S, 0.24 * S]);
    R.add('head', geo.half(), 'skin', [0, 0.41 * S, 0], [0, 0, 0], [0.25 * S, 0.18 * S, 0.25 * S]);
    R.add('head', geo.cone(), 'trim', [0, 0.55 * S, 0.02 * S], [0, 0, 0], [0.04 * S, 0.28 * S, 0.12 * S]);
    R.add('head', geo.box(), 'dark', [0, 0.25 * S, -0.22 * S], [0, 0, 0], [0.32 * S, 0.05 * S, 0.06 * S], false);
  } else {
    R.add('head', rock(17, 0.14), 'skin', [0, 0.2 * S, 0], [0, 0.4, 0], [0.26 * S, 0.23 * S, 0.24 * S]);
    R.add('head', rock(19), 'skin', [0, 0.33 * S, -0.1 * S], [0.3, 0, 0], [0.24 * S, 0.08 * S, 0.14 * S]);   // ceño
    R.add('head', geo.box(), 'dark', [0, 0.25 * S, -0.2 * S], [0, 0, 0], [0.34 * S, 0.06 * S, 0.06 * S], false);
  }
  R.pivot('eyes', 'head', [0, 0.25 * S, (o.iron ? -0.245 : -0.232) * S]);
  R.add('eyes', geo.box(), 'eyeGlow', [0, 0, 0], [0, 0, 0], [0.3 * S, 0.035 * S, 0.02 * S], false);
  for (const s of [-1, 1]) {
    const sh = s < 0 ? 'al' : 'ar';
    R.pivot(sh, 'torso', [s * (o.iron ? 0.62 : 0.72) * S, 0.95 * S, 0], [0, 0, s * 0.12]);
    if (o.iron) R.add(sh, geo.seg(), 'skin', [0, 0, 0], [0, 0, 0], [0.13 * S, 0.62 * S, 0.13 * S]);
    else { R.add(sh, rock(23 + s), 'skin', [0, -0.08 * S, 0], [0, s, 0], [0.24 * S, 0.21 * S, 0.24 * S]); R.add(sh, rock(29 + s), 'skin', [0, -0.4 * S, 0], [0, s * 2, 0], [0.18 * S, 0.27 * S, 0.18 * S]); }
    R.pivot(sh + 'k', sh, [0, -0.62 * S, 0]);
    if (o.iron) { R.add(sh + 'k', geo.seg(), 'skin', [0, 0, 0], [0, 0, 0], [0.12 * S, 0.58 * S, 0.12 * S]); R.add(sh + 'k', geo.box(), 'trim', [0, -0.68 * S, 0], [0, 0, 0], [0.2 * S, 0.2 * S, 0.2 * S]); }
    else { R.add(sh + 'k', rock(31 + s), 'skin', [0, -0.3 * S, 0], [0, s, 0], [0.17 * S, 0.3 * S, 0.17 * S]); R.add(sh + 'k', rock(37 + s, 0.16), 'skin', [0, -0.68 * S, 0], [0, s * 3, 0], [0.2 * S, 0.18 * S, 0.2 * S]); }
    if (o.iron && s > 0) {
      // maza en la mano derecha
      R.add(sh + 'k', geo.cyl(), 'trim', [0, -0.75 * S, -0.45 * S], [Math.PI / 2, 0, 0], [0.04 * S, 1.0 * S, 0.04 * S]);
      R.add(sh + 'k', geo.sph(), 'skin', [0, -0.75 * S, -0.98 * S], [0, 0, 0], [0.17 * S, 0.17 * S, 0.17 * S]);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; R.add(sh + 'k', geo.cone(), 'trim', [Math.cos(a) * 0.15 * S, -0.75 * S + Math.sin(a) * 0.15 * S, -0.98 * S], [0, 0, a - Math.PI / 2], [0.04 * S, 0.12 * S, 0.04 * S], false); }
    }
    const lg = s < 0 ? 'll' : 'lr';
    R.pivot(lg, 'hips', [s * 0.26 * S, -0.1 * S, 0]);
    if (o.iron) R.add(lg, geo.seg(), 'skin', [0, 0, 0], [0, 0, 0], [0.19 * S, 0.5 * S, 0.21 * S]);
    else R.add(lg, rock(41 + s), 'skin', [0, -0.24 * S, 0], [0, s, 0], [0.2 * S, 0.28 * S, 0.21 * S]);
    R.pivot(lg + 'k', lg, [0, -0.5 * S, 0]);
    if (o.iron) { R.add(lg + 'k', geo.seg(), 'skin', [0, 0, 0], [0, 0, 0], [0.16 * S, 0.45 * S, 0.18 * S]); R.add(lg + 'k', geo.box(), 'trim', [0, -0.46 * S, -0.08 * S], [0, 0, 0], [0.28 * S, 0.14 * S, 0.42 * S]); }
    else { R.add(lg + 'k', rock(43 + s), 'skin', [0, -0.22 * S, 0], [0, s * 2, 0], [0.17 * S, 0.25 * S, 0.18 * S]); R.add(lg + 'k', rock(47 + s, 0.12), 'skin', [0, -0.45 * S, -0.07 * S], [0, 0, 0], [0.16 * S, 0.08 * S, 0.24 * S]); }
  }
  R.meta = { kind: 'biped', hipY, S, iron: !!o.iron };
  return R;
}

/* ---- segmentados (ciempiés, larva ciega) ---- */
function segRig(o) {
  const R = new Rig();
  R.pivot('head', null, [0, o.r, 0]);
  if (o.palps) {
    R.add('head', geo.sph(), 'skin', [0, 0, -0.05], [0, 0, 0], [o.r * 1.05, o.r * 0.95, o.r * 0.9]);
    R.add('head', geo.cyl(), 'mouth', [0, 0, -o.r * 0.85], [Math.PI / 2, 0, 0], [o.r * 0.42, 0.05, o.r * 0.42], false);
  } else if (o.snake) {
    // M7C: cabeza de serpiente: cuña ancha detrás, hocico romo, escamas supraoculares y lengua bífida
    const r = o.r;
    R.add('head', tube([[0, 0, r * 0.9, r * 0.75, r * 0.55, r * 0.5], [0, 0.01, 0, r * 1.15, r * 0.62, r * 0.5], [0, 0, -r * 0.9, r * 0.8, r * 0.45, r * 0.38], [0, -0.01, -r * 1.5, r * 0.45, r * 0.3, r * 0.25]], { seg: 12, vK: 4, capB: 0.7 }), 'skin');
    for (const s of [-1, 1]) { R.add('head', geo.sph(), 'eye', [s * r * 0.72, r * 0.3, -r * 0.55], [0, 0, 0], [r * 0.2, r * 0.18, r * 0.22], false); R.add('head', geo.sphLo(), 'skin', [s * r * 0.62, r * 0.48, -r * 0.5], [0, 0, 0], [r * 0.3, r * 0.1, r * 0.3]); }
    for (const s of [-1, 1]) R.add('head', geo.cone(), 'mouth', [s * r * 0.08, -r * 0.1, -r * 1.75], [-Math.PI / 2, 0, -s * 0.35], [r * 0.04, r * 0.55, r * 0.03], false);
  } else {
    R.add('head', geo.sph(), 'skin', [0, 0, 0], [0, 0, 0], [o.r * 0.9, o.r * 0.6, o.r * 0.9]);
    for (const s of [-1, 1]) R.add('head', geo.cone(), 'dark', [s * o.r * 0.4, 0.05, -o.r * 0.6], [-1.3, s * 0.3, 0], [0.02, o.r * 2.2, 0.02], false);
    for (const s of [-1, 1]) R.add('head', geo.cone(), 'horn', [s * o.r * 0.3, -o.r * 0.2, -o.r * 0.7], [-1.6, -s * 0.6, 0], [0.05, o.r * 0.8, 0.04]);
  }
  R.pivot('eyes', 'head', [0, o.r * 0.25, -o.r * 0.6]);
  if (o.snake) for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * o.r * 0.74, o.r * 0.05, o.r * 0.05], [0, 0, 0], [o.r * 0.19, o.r * 0.17, o.r * 0.21], false);
  else if (!o.palps) for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * o.r * 0.35, 0, 0], [0, 0, 0], [0.04, 0.04, 0.04], false);
  if (o.palps) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    R.pivot('p' + i, 'head', [Math.cos(a) * o.r * 0.45, Math.sin(a) * o.r * 0.45, -o.r * 0.75], [-1.2 - Math.sin(a) * 0.3, Math.cos(a) * 0.4, 0]);
    R.add('p' + i, geo.cone(), 'belly', [0, 0, 0], [0, 0, 0], [0.06, 0.5, 0.06], false);
  }
  for (let i = 0; i < o.n; i++) {
    const nm = 's' + i, k = 1 - (i / o.n) * o.taper;
    R.pivot(nm, null, [0, o.r * k, 0]);
    // M7C: segmentos que se solapan (antes quedaban huecos: la serpiente era un collar de cuentas)
    R.add(nm, geo.sph(), o.snake ? 'skin' : i % 2 && o.bands ? 'belly' : 'skin', [0, 0, 0], [0, 0, 0], [o.r * k * (o.flat ?? 1), o.r * k * (o.palps ? 1 : o.snake ? 0.8 : 0.55), o.seg * (o.snake ? 1.25 : 0.8)]);
    if (o.snake && i === o.n - 1) R.add(nm, tube([[0, 0, 0, o.r * k * 0.9, o.r * k * 0.7], [0, 0, o.seg * 1.2, o.r * k * 0.5, o.r * k * 0.4], [0, 0, o.seg * 2.6, o.r * k * 0.08, o.r * k * 0.08]], { seg: 10 }), 'skin');   // punta de la cola
    if (o.legs) for (const s of [-1, 1]) R.add(nm, tube([[s * o.r * 0.6 * k, 0, 0, 0.03, 0.03], [s * o.r * 1.3 * k, o.r * 0.35, -0.02, 0.025, 0.025], [s * o.r * 1.75 * k, -o.r * 0.55, -0.04, 0.012, 0.012]], { seg: 6, sub: 2, upRef: [0, 0, -1], sideRef: [0, 1, 0] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
  }
  R.meta = { kind: 'seg', n: o.n, seg: o.seg, r: o.r, inch: !!o.palps, taper: o.taper, snake: !!o.snake };
  return R;
}

/* ---- murciélago ---- */
function batRig() {
  // M7C (§13): cuerpo peludo continuo, orejas grandes y alas con dedos y borde festoneado.
  const R = new Rig();
  R.pivot('body', null, [0, 0, 0]);
  R.add('body', tube([[0, -0.01, 0.3, 0.06, 0.05, 0.05], [0, 0, 0.12, 0.15, 0.13, 0.14], [0, 0.01, -0.1, 0.15, 0.13, 0.13], [0, 0.03, -0.22, 0.1, 0.09, 0.09]], { seg: 12, vK: 5 }), 'skin');
  for (const s of [-1, 1]) R.add('body', tube([[s * 0.06, -0.06, 0.22, 0.025, 0.025], [s * 0.1, -0.12, 0.34, 0.015, 0.015]], { seg: 6, sub: 1, capB: 0.8 }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);   // patas con garras
  R.pivot('head', 'body', [0, 0.05, -0.26]);
  R.add('head', tube([[0, 0.01, 0.08, 0.08, 0.08, 0.07], [0, 0.01, -0.02, 0.1, 0.09, 0.08], [0, -0.01, -0.1, 0.06, 0.05, 0.05], [0, -0.02, -0.15, 0.035, 0.03, 0.03]], { seg: 12, vK: 5, capB: 0.6 }), 'skin');
  R.add('head', geo.sphLo(), 'nose', [0, -0.005, -0.16], [0, 0, 0], [0.028, 0.02, 0.012]);
  for (const s of [-1, 1]) R.add('head', earGeo(0.2, 0.06), 'wing', [s * 0.055, 0.06, 0.01], [-0.25, 0, -s * 0.45], [1, 1, 1], false);
  for (const s of [-1, 1]) R.add('head', clawGeo(0.03, 0.007, 0.1), 'bone', [s * 0.018, -0.035, -0.13], [Math.PI, 0, 0], [1, 1, 1], false);
  R.pivot('eyes', 'head', [0, 0.03, -0.1]);
  for (const s of [-1, 1]) R.add('eyes', geo.sphLo(), 'eyeGlow', [s * 0.045, 0, 0], [0, 0, 0], [0.016, 0.016, 0.014], false);
  for (const s of [-1, 1]) {
    const a = s < 0 ? 'wl' : 'wr';
    R.pivot(a, 'body', [s * 0.12, 0.05, -0.05]);
    // húmero y antebrazo, y la membrana entre el brazo y el flanco
    R.add(a, tube([[0, 0, 0, 0.02, 0.02], [s * 0.22, 0.02, -0.04, 0.016, 0.016], [s * 0.45, 0, -0.05, 0.012, 0.012]], { seg: 6, sub: 2, sideRef: [0, 0, 1] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    R.add(a, membraneGeo([[0, 0, 0.24], [0, 0, -0.04], [s * 0.45, 0, -0.06], [s * 0.42, 0, 0.12], [s * 0.3, 0, 0.2], [s * 0.15, 0, 0.27]]), 'wing', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    R.pivot(a + 'k', a, [s * 0.45, 0, -0.05]);
    // tres dedos largos y la membrana festoneada entre ellos
    const tips = [[s * 0.5, 0, -0.02], [s * 0.42, 0, 0.2], [s * 0.22, 0, 0.34]];
    for (const t of tips) R.add(a + 'k', tube([[0, 0, 0, 0.01, 0.01], [t[0] * 0.5, 0.01, t[2] * 0.5, 0.008, 0.008], [t[0], 0, t[2], 0.004, 0.004]], { seg: 5, sub: 1, sideRef: [0, 0, 1] }), 'dark', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    R.add(a + 'k', membraneGeo([[0, 0, 0], tips[0], [s * 0.4, 0, 0.08], tips[1], [s * 0.26, 0, 0.24], tips[2], [s * 0.05, 0, 0.26], [0, 0, 0.18]]), 'wing', [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
  }
  R.meta = { kind: 'bat' };
  return R;
}

/* ---- hongo de esporas ---- */
function fungusRig() {
  const R = new Rig();
  R.pivot('stalk', null, [0, 0, 0]);
  R.add('stalk', stalkGeo(), 'belly', [0, 0.05, 0], [0, 0, 0], [1, 1, 1]);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; R.add('stalk', geo.cone(), 'dark', [Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4], [Math.sin(a) * 2.2, 0, -Math.cos(a) * 2.2], [0.09, 0.55, 0.09]); }
  R.pivot('cap', 'stalk', [0, 1.0, 0]);
  R.add('cap', geo.half(), 'skin', [0, -0.05, 0], [0, 0, 0], [1.0, 0.75, 1.0]);
  R.add('cap', geo.cyl(), 'gill', [0, -0.06, 0], [0, 0, 0], [0.96, 0.04, 0.96], false);
  R.pivot('eyes', 'cap', [0, 0, 0]);
  for (let i = 0; i < 11; i++) { const a = i * 2.4, rr = 0.3 + (i % 4) * 0.15; R.add('eyes', geo.sphLo(), 'eyeGlow', [Math.cos(a) * rr * 1.25, 0.72 * Math.sqrt(Math.max(0, 1 - rr * rr)) + 0.02 - 0.05, Math.sin(a) * rr * 1.25], [0, 0, 0], [0.09, 0.05, 0.09], false); }
  R.meta = { kind: 'fungus' };
  return R;
}

/* ------------------------------------------------------------------ especies */
// colores: skin, belly, dark, extra; textura de la piel; brillo de los ojos
const LOOK = {
  lobo: { tex: 'fur', skin: 0x6b6152, belly: 0xa89c86, dark: 0x2e2820, eye: 0xffd040, rig: () => quadRig({ len: 1.55, h: 0.88, hipH: 0.84, bodyR: [0.22, 0.29], chest: 1.15, tuck: 0.38, neckLen: 0.42, neckR: 0.17, headR: [0.17, 0.17, 0.22], snout: 0.26, snoutW: 0.5, ears: [0.16, 0.07], legR: 0.07, tail: { len: 0.62, r: 0.07, up: 1.2, droop: 0.35, brush: true }, ruff: 1.35, fangs: 0.035, belly: true, step: 2.4 }) },
  jabali: { tex: 'fur', nose: 0x30201c, skin: 0x4a3c30, belly: 0x6a5a48, dark: 0x1e1812, moss: 0x5a7a30, eye: 0xff7a30, rig: () => quadRig({ len: 1.6, h: 0.92, hipH: 0.82, bodyR: [0.44, 0.45], hump: true, neckLen: 0.2, neckR: 0.32, neckTilt: -0.15, headR: [0.24, 0.24, 0.3], snout: 0.3, snoutW: 0.7, ears: [0.14, 0.08], earSplay: 0.6, tusks: 0.24, disc: true, legR: 0.075, tail: { len: 0.25, r: 0.03, up: 0.3, tuft: true }, mane: 12, moss: true, hoof: true, belly: true, step: 2.8 }) },
  liebre: { tex: 'fur', skin: 0x8a8580, belly: 0xc8c2b8, dark: 0x3a3632, eye: 0xd0d0a0, rig: () => quadRig({ len: 0.55, h: 0.36, hipH: 0.44, bodyR: [0.15, 0.17], neckLen: 0.1, neckR: 0.09, neckTilt: -0.8, headR: [0.09, 0.09, 0.11], snout: 0.06, snoutW: 0.7, ears: [0.32, 0.05], earBack: -0.35, earSplay: 0.12, eyeK: 0.6, legR: 0.03, hindK: 0.7, hindR: 1.4, thigh: true, tail: { len: 0.05, r: 0.05, up: 1.2, mat: 'belly', tuft: false }, gait: 'hop', belly: true, step: 3.4 }) },
  carronero: { tex: 'fur', spots: true, skin: 0x7a6a4a, belly: 0xa89870, dark: 0x2a2418, eye: 0xc0ff60, rig: () => quadRig({ len: 1.4, h: 1.0, hipH: 0.7, bodyR: [0.28, 0.32], chest: 1.3, neckLen: 0.38, neckR: 0.18, neckTilt: -0.25, headR: [0.2, 0.2, 0.22], snout: 0.22, snoutW: 0.62, ears: [0.13, 0.08], earSplay: 0.5, legR: 0.07, hindR: 0.9, tail: { len: 0.35, r: 0.05, up: -0.3, tuft: true }, mane: 1, maneLen: 0.7, maneH: 0.09, spots: true, belly: true, step: 2.2 }) },
  ariete: { tex: 'fur', skin: 0x8a7a62, belly: 0x6a5c4a, dark: 0x2a221a, wool: 0xb8ac94, eye: 0xffa020, rig: () => quadRig({ len: 1.85, h: 1.22, hipH: 1.15, bodyR: [0.48, 0.5], wool: true, neckLen: 0.38, neckR: 0.22, neckTilt: -0.4, headR: [0.2, 0.22, 0.3], snout: 0.18, snoutW: 0.6, ears: [0.12, 0.06], earSplay: 1.1, horns: true, beard: true, legR: 0.08, hoof: true, tail: { len: 0.2, r: 0.07, up: -0.4, mat: 'wool' }, step: 2.6 }) },
  sapo: { tex: 'flesh', skin: 0x5a6a3a, belly: 0xc8b878, dark: 0x2a3218, eye: 0xb0ff40, rig: () => { const R = quadRig({ len: 0.9, h: 0.5, hipH: 0.62, bodyR: [0.45, 0.32], neckLen: 0.05, neckR: 0.3, neckTilt: -0.3, headR: [0.36, 0.22, 0.26], snout: 0.05, snoutW: 1.4, eyeK: 1.6, legR: 0.07, hindK: 0.6, hindR: 1.6, thigh: true, gait: 'hop', belly: true, step: 2 }); for (const s of [-1, 1]) R.add('head', geo.sph(), 'sac', [s * 0.36, -0.06, 0.02], [0, 0, 0], [0.16, 0.15, 0.16], false); for (const s of [-1, 1]) R.add('head', geo.sph(), 'skin', [s * 0.18, 0.2, -0.05], [0, 0, 0], [0.11, 0.1, 0.11]); return R; } },
  caiman: { tex: 'scale', skin: 0x4e5638, belly: 0xa89a70, dark: 0x22261a, plate: 0x3a3a28, eye: 0xffd020, rig: reptileRig },
  zancudo: { tex: 'chitin', skin: 0x5a4a3a, belly: 0x8a6a40, dark: 0x1a1410, leg: 0x3a3028, eye: 0xff3010, rig: () => insectRig({ bodyY: 1.25, legR: 0.018, l1: 0.75, l2: 1.15, wings: true }) },
  escarabajo: { tex: 'chitin', skin: 0x3a6a7a, belly: 0x1a2a2a, dark: 0x141a1c, metal: true, eye: 0x60e0ff, rig: () => insectRig({ bodyY: 0.78, legR: 0.06, l1: 0.5, l2: 0.55, beetle: true }) },
  centinela: { tex: 'stone', skin: 0x8a8678, dark: 0x2a2824, moss: 0x5a6a38, rune: 0x60d0ff, eye: 0x80e0ff, rig: () => bipedRig({ size: 1.15 }) },
  guardia: { tex: 'stone', skin: 0x7a7a80, trim: 0x6a5a40, dark: 0x0a0a0c, metal: true, eye: 0xff3018, rig: () => bipedRig({ size: 1.05, iron: true }) },
  ciempies: { tex: 'chitin', skin: 0x7a6a58, belly: 0x5a4a38, dark: 0x2a2018, eye: 0xff9030, rig: () => segRig({ n: 11, seg: 0.24, r: 0.2, taper: 0.4, legs: true, flat: 1.3, bands: true }) },
  reptador: { tex: 'flesh', skin: 0xd8ccc0, belly: 0xc0a8a0, dark: 0x6a5a58, eye: 0xffffff, rig: () => segRig({ n: 6, seg: 0.38, r: 0.42, taper: 0.55, palps: true, bands: true }) },
  murcielago: { tex: 'fur', nose: 0x3a2622, skin: 0x4a3a34, dark: 0x1a1412, wingC: 0x3a2a26, eye: 0xff4020, rig: batRig },
  // M6C (E2): especies nuevas (mismos esqueletos, otras proporciones)
  arana: { tex: 'chitin', skin: 0x493227, belly: 0x34262a, dark: 0xe9ba6b, leg: 0x50322c, eye: 0xd99042, rig: () => insectRig({ bodyY: 0.709, legR: 0.049, l1: 0.6, l2: 1.0, spider: true }) },
  serpiente: { tex: 'scale', skin: 0x5a6a34, belly: 0x1e2414, dark: 0x1a1a10, eye: 0xffc020, rig: () => segRig({ n: 14, seg: 0.21, r: 0.12, taper: 0.7, flat: 1.15, bands: true, snake: true }) },
  rata: { tex: 'fur', skin: 0x5a5048, belly: 0x8a7e70, dark: 0x2a2420, eye: 0xff5030, rig: () => quadRig({ len: 0.5, h: 0.28, hipH: 0.3, bodyR: [0.13, 0.13], neckLen: 0.08, neckR: 0.07, neckTilt: -0.3, headR: [0.07, 0.07, 0.1], snout: 0.1, snoutW: 0.55, ears: [0.06, 0.05], earSplay: 0.5, eyeK: 0.8, legR: 0.025, tail: { len: 0.5, r: 0.018, up: 1.4, droop: 0.12, mat: 'belly', tuft: false }, belly: true, step: 3.6 }) },
  hongo: { tex: 'flesh', skin: 0x9a5a3a, belly: 0xd8ccb0, dark: 0x5a4a38, gill: 0xb8a888, eye: 0xc0ff80, rig: fungusRig },
};

// Reserva durante el streaming, también para navegadores sin decodificador.
LOOK.lince = { ...LOOK.lobo, skin: 0x957153 };
LOOK.oso = { ...LOOK.jabali, skin: 0x4f3424 };
LOOK.zorro = { ...LOOK.lobo, skin: 0xb35e30 };
const wings = new Set(['ciguena','ave-azul','libelula']);
for(const id of wings) LOOK[id]=id==='libelula'?LOOK.zancudo:LOOK.murcielago;
for(const id of ['ciervo','castor','ignarion','leopardo','depredador']) LOOK[id]=id==='castor'?LOOK.liebre:id==='ignarion'?LOOK.oso:LOOK.lobo;
async function wingView(spec) {
  const v=await cargarCriaturaT2(spec), insect=spec==='libelula';
  v.obj.rotation.y=Math.PI;
  return {obj:v.obj,dispose:v.dispose,update(g,t,step,w,s,dk,e,d,dt){
    const moving=step>dt*.15;
    v.update(g.dead?'Muerte':g.hitT>0?'Recibir golpe':moving?(insect||step>dt*1.6?'Volar':'Andar'):
      insect?'Volar quieta':g.act==='feed'?'Picotear':'Reposo',t,dt);
  }};
}
const TEMPL = {};
function template(spec) { if (!TEMPL[spec]) { setLod(0.35 + 0.45 * (speciesV(spec)?.rad ?? 1)); const R = LOOK[spec].rig(); setLod(1); TEMPL[spec] = { parts: bake(R, LOOK[spec]), meta: R.meta }; } return TEMPL[spec]; }

function speciesMats(spec) {
  if (MATS[spec]) return MATS[spec];
  const K = LOOK[spec], T = tex(K.tex);
  const metal = !!K.metal;
  const M = {
    skin: std({ color: K.skin, map: T, normalMap: nrm(K.tex), normalScale: new THREE.Vector2(0.7, 0.7), vertexColors: K.belly != null, roughness: metal ? 0.42 : K.tex === 'stone' ? 0.95 : K.tex === 'scale' ? 0.62 : K.tex === 'chitin' ? 0.45 : 0.86, metalness: metal ? 0.22 : 0 }),
    belly: std({ color: K.belly ?? K.skin, map: T, roughness: 0.85 }),
    dark: std({ color: K.dark ?? 0x1a1a1a, roughness: 0.8, metalness: metal ? 0.3 : 0 }),
    moss: std({ color: K.moss ?? 0x506a30, roughness: 1, map: tex('fur') }),
    wool: std({ color: K.wool ?? 0xb0a490, map: tex('wool'), normalMap: nrm('wool'), roughness: 1 }),
    plate: std({ color: K.plate ?? K.dark ?? 0x333333, map: tex('scale'), roughness: 0.7 }),
    leg: std({ color: K.leg ?? K.dark ?? 0x222222, roughness: 0.6 }),
    trim: std({ color: K.trim ?? 0x5a4a30, roughness: 0.45, metalness: 0.3 }),
    gill: std({ color: K.gill ?? 0xaa9988, roughness: 0.9 }),
    wing: new THREE.MeshStandardMaterial({ color: K.wingC ?? 0xc8d0d0, roughness: 0.4, transparent: true, opacity: K.wingC ? 0.95 : 0.42, side: THREE.DoubleSide, depthWrite: !!K.wingC }),
    mouth: std({ color: 0x4a1a18, roughness: 0.5 }),
    nose: std({ color: K.nose ?? 0x1a1412, roughness: 0.35 }),
    sac: std({ color: 0x9ac040, roughness: 0.2, transparent: true, opacity: 0.9, emissive: new THREE.Color(0x203a08) }),
    eye: SHARED.eye(), horn: SHARED.horn(), bone: SHARED.bone(), eyeRed: std({ color: 0x5a0a06, roughness: 0.2, metalness: 0.3 }),
    eyeGlow: glowMat(K.eye ?? 0xffd040), runeGlow: glowMat(K.rune ?? 0x60d0ff),
  };
  MATS[spec] = M;
  return M;
}

/* ------------------------------------------------------------------ modelo */
const _v = new THREE.Vector3();
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export class BeastModel {
  constructor(spec, gv) {
    this.spec = spec; this.variant = gv?.variant;
    const T = template(spec), M = speciesMats(spec);
    this.meta = T.meta;
    this.skin = M.skin.clone();   // destello y aviso por individuo
    this.skin.emissive = new THREE.Color(0);
    const root = this.root = new THREE.Group();
    this.p = {}; this.base = {};
    for (const pv of T.parts) {
      const o = new THREE.Group();
      o.position.set(...pv.pos); o.rotation.set(...pv.rot);
      for (const m of pv.meshes) {
        const mesh = new THREE.Mesh(m.g, m.mat === 'skin' ? this.skin : M[m.mat] || M.skin);
        mesh.castShadow = m.shadow; mesh.receiveShadow = false;
        o.add(mesh);
      }
      (pv.parent ? this.p[pv.parent] : root).add(o);
      this.p[pv.name] = o;
      this.base[pv.name] = { p: o.position.clone(), r: o.rotation.clone() };
    }
    this.walk = Math.random() * 10; this.heading = 0; this.prev = null; this.speed = 0;
    this.leaderK = gv?.alpha ? 1.3 : gv?.leader && ['lobo', 'carronero'].includes(spec) ? 1.14 : 1;   // M6C (E2): el alfa, bastante más grande
    this._trail = null;
  }

  dispose() { this.expired=true; this.wild?.dispose(); this.skin.dispose(); }

  _reset() { for (const k in this.p) { const o = this.p[k], b = this.base[k]; o.position.copy(b.p); o.rotation.copy(b.r); o.scale.set(1, 1, 1); } }

  update(gv, t, dt, ctx = {}) {
    const root = this.root, a = gv.atk;
    // rumbo: hacia el ataque o hacia donde se mueve; quieta, hacia donde mira la IA
    let step05 = 0;
    if (this.prev) {
      const dx = gv.x - this.prev.x, dy = gv.y - this.prev.y, sp = Math.hypot(dx, dy);
      let want = null;
      if (a) want = Math.atan2(a.dy ?? gv.fy ?? 0, a.dx ?? gv.fx ?? 1);
      else if (sp > 1e-3) want = Math.atan2(dy, dx);
      else if (gv.fx != null && (gv.posture === 'warn' || gv.posture === 'stalk')) want = Math.atan2(gv.fy, gv.fx);
      const h0 = this.heading;
      if (want != null) { let dd = want - this.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); this.heading += dd * Math.min(1, dt * (a ? 12 : 7)); }
      this.speed += ((sp / Math.max(dt, 1e-3)) - this.speed) * Math.min(1, dt * 8);
      // M7C (§14): en los cuadrúpedos que andan, el ciclo avanza lo que barre el pie apoyado (sin patinar):
      // medio ciclo = 2 · pata · sen(amplitud del paso), con la pata a la escala real de la criatura
      const M = this.meta, A = (0.42 + 0.25 * Math.min(1.6, this.speed / 4)) * Math.max(0.12, Math.min(1, this.speed / 3.2));   // la amplitud real (× «moving» de _quad)
      const k = M.kind === 'quad' && M.legH > 0 ? Math.PI / (2 * M.legH * (gv.V?.scale || 1) * this.leaderK * Math.sin(A)) / (M.gait === 'hop' ? 0.8 : 1) : (M.step ?? 2.2);   // el salto usa w·0,8
      this.walk += sp * k;
      // M13: al girar en el sitio las patas también dan pasos (arco que recorre la mano, ~0,55 m del centro)
      step05 = sp + Math.abs(this.heading - h0) * 0.55 * (gv.V?.scale || 1);
    } else { this.prev = { x: gv.x, y: gv.y }; }
    this.prev.x = gv.x; this.prev.y = gv.y;
    root.position.set(gv.x, 0, gv.y);
    root.rotation.set(0, -this.heading - Math.PI / 2, 0);
    root.scale.setScalar((gv.V?.scale || 1) * this.leaderK);
    this._reset();

    const dead = gv.dead, dk = dead ? Math.min(1, gv.deadT / 0.9) : 0;
    const moving = Math.min(1, this.speed / 3.2);
    const post = dead ? null : gv.posture === 'hunt' ? 'stalk' : gv.posture;   // M6C: cazando a otra criatura, agazapada
    // ataque: fases suavizadas
    let wind = 0, strike = 0, rec = 0;
    this._prog = a ? (a.phase === 'strike' ? Math.min(1, a.t / (a.dur || 0.2)) : a.phase === 'recover' ? 1 : 0) : 0;
    if (a) {
      if (a.phase === 'wind') wind = sm(a.t / (a.wind || 0.5));
      else if (a.phase === 'strike') strike = Math.sin(Math.min(1, a.t / (a.dur || 0.2)) * Math.PI);
      else rec = 1 - sm(a.t / (a.rec || 0.5));
    }
    const kind = a?.kind;
    // piel: golpe (rojo), aviso de ataque (late), piedra (apagada)
    if (gv.hitT > 0) this.skin.emissive.setRGB(0.55, 0.05, 0.02);
    else if (wind > 0) { const f = 0.5 + 0.5 * Math.sin(t * 30); this.skin.emissive.setRGB(0.2 * wind * f, 0.03 * wind, 0); }
    else this.skin.emissive.setRGB(0, 0, 0);
    // ojos: brillan de noche (si el perfil lo dice), al cazar o al avisar
    const eyes = this.p.eyes;
    if (eyes) eyes.visible = !this.wild && !dead && !gv.sleeping && !gv.stone && (gv.state === 1 || post === 'warn' || (ctx.night && !!gv.glow) || this.meta.kind === 'biped' && !gv.stone);

    if ((wings.has(this.spec)||['lobo','jabali','caiman','oso','lince','zorro','ciervo','castor','ignarion','leopardo','depredador'].includes(this.spec)) && ctx.distance05 < 36 && !this.loading05) {
      this.loading05=true;
      (wings.has(this.spec)?wingView(this.spec):wild05(this.spec)).then(view=>{
        if(this.expired){view.dispose();return;}
        this.wild=view;
        for(const child of root.children) child.visible=false;
        root.add(view.obj);
      }).catch(e=>console.warn('Se conserva la malla de reserva',this.spec,e));
    }
    if(this.wild){
      this.wild.update(gv,t,step05/Math.max(.1,root.scale.x),wind,strike,dk,this.skin.emissive,ctx.distance05,dt);
      if(dead&&!gv.carcass&&gv.deadT>1.6) root.position.y-=Math.min(4,(gv.deadT-1.6)*.6);
      return;
    }
    const k = this.meta.kind;
    if (k === 'quad') this._quad(gv, t, moving, post, kind, wind, strike, rec, dk);
    else if (k === 'reptile') this._reptile(gv, t, moving, post, kind, wind, strike, rec, dk);
    else if (k === 'insect') this._insect(gv, t, moving, post, kind, wind, strike, rec, dk);
    else if (k === 'biped') this._biped(gv, t, moving, post, kind, wind, strike, rec, dk);
    else if (k === 'seg') this._seg(gv, t, dt, moving, post, kind, wind, strike, rec, dk, ctx);
    else if (k === 'bat') this._bat(gv, t, moving, post, kind, wind, strike, rec, dk);
    else if (k === 'fungus') this._fungus(gv, t, post, kind, wind, strike, rec, dk);
    // M6C: un cadáver de una caza (src/ecology.js) se queda en el suelo hasta que se lo comen
    if (dead && gv.carcass) { /* tendido */ }
    else if (dead && gv.deadT > 1.6) root.position.y -= Math.min(4, (gv.deadT - 1.6) * 0.6);
  }

  /* -------- cuadrúpedos -------- */
  _quad(gv, t, moving, post, kind, wind, strike, rec, dk) {
    const P = this.p, M = this.meta, body = P.body, hop = M.gait === 'hop';
    const w = this.walk, legs = ['fl', 'fr', 'bl', 'br'];
    const breathe = Math.sin(t * 2) * 0.012;
    let low = 0, fold = 0, neckX = 0, headX = 0;
    const speedK = Math.min(1.6, this.speed / 4);
    if (post === 'sleep' || post === 'rest' || post === 'stone') { fold = 1; low = M.legH * 0.78; neckX = post === 'sleep' ? 0.75 : 0.1; headX = post === 'sleep' ? 0.35 : 0; }
    else if (post === 'feed') { neckX = 0.95 + Math.sin(t * 4.5) * 0.08; headX = 0.25; low = M.legH * 0.05; }
    else if (post === 'warn') { low = M.legH * 0.12; neckX = 0.35; headX = -0.35; body.rotation.x -= 0.08; P.jaw.rotation.x = -0.35 - Math.sin(t * 9) * 0.05; }
    else if (post === 'stalk') { low = M.legH * 0.18; neckX = 0.3; }
    body.position.y = M.bodyY - low + breathe * (fold ? 2 : 1);
    if (post === 'sleep') body.scale.set(1 + breathe * 1.5, 1 + breathe * 2.5, 1);
    if (!fold) {
      for (let i = 0; i < 4; i++) {
        const nm = legs[i], front = i < 2;
        let ph = w + (i === 0 || i === 3 ? 0 : Math.PI);
        if (hop) ph = w * 0.8 + (front ? 0 : Math.PI * 0.6);
        const swing = Math.sin(ph) * (0.42 + 0.25 * speedK) * moving;
        const lift = Math.max(0, Math.cos(ph)) * (0.55 + 0.3 * speedK) * Math.min(1, moving * 2.2);   // M7C: al paso lento el pie también se levanta (no se arrastra)
        P[nm].rotation.x += swing;
        P[nm + 'k'].rotation.x += front ? -lift : lift;
      }
      body.position.y += hop ? Math.abs(Math.sin(w * 0.8)) * 0.18 * moving * M.H : Math.abs(Math.sin(w)) * 0.025 * moving;
      body.rotation.x += hop ? Math.sin(w * 0.8) * 0.12 * moving : 0;
    } else {
      for (let i = 0; i < 4; i++) { const nm = legs[i], front = i < 2; P[nm].rotation.x += front ? 1.35 : 0.95; P[nm + 'k'].rotation.x += front ? -0.2 : -2.0; }
    }
    P.neck.rotation.x -= neckX; P.head.rotation.x -= headX;
    if (!fold && !post) P.head.rotation.y = Math.sin(t * 0.7 + gv.id) * 0.25 * (1 - moving);
    if (P.tail) { P.tail.rotation.y = Math.sin(t * (gv.state === 1 ? 9 : 2.5) + w) * 0.35; if (post === 'warn') P.tail.rotation.x -= 0.6; if (fold) P.tail.rotation.x += 0.6; }
    // ataques
    if (kind === 'bite' || kind === 'lunge') {
      P.neck.rotation.x += 0.3 * wind - 0.5 * strike;
      P.jaw.rotation.x -= 0.6 * Math.max(wind, strike);
      body.position.z -= 0.35 * strike * (kind === 'lunge' ? 2 : 1);
      body.rotation.x += 0.12 * wind;
    } else if (kind === 'leap') {
      body.position.y -= 0.25 * wind * M.H; body.rotation.x += -0.1 * wind + 0.3 * strike;
      for (const nm of ['bl', 'br']) P[nm].rotation.x -= 0.6 * strike - 0.3 * wind;
      for (const nm of ['fl', 'fr']) P[nm].rotation.x += 0.9 * strike;
      P.jaw.rotation.x -= 0.7 * strike;
    } else if (kind === 'charge') {
      P.neck.rotation.x -= 0.55 * Math.max(wind, strike); P.head.rotation.x -= 0.3 * Math.max(wind, strike);
      if (wind > 0) P.fl.rotation.x += Math.sin(t * 16) * 0.5 * wind;   // escarba
      body.rotation.x -= 0.12 * Math.max(wind, strike);
    } else if (kind === 'swipe') {
      P.neck.rotation.y += Math.sin(Math.min(1, wind + strike) * Math.PI) * 0.6 * (strike > 0 ? -1 : 1);
      P.neck.rotation.x -= 0.3 * wind;
      body.rotation.x += 0.3 * wind - 0.2 * strike;
      P.fl.rotation.x += 0.7 * wind; P.fr.rotation.x += 0.7 * wind;
    } else if (kind === 'spit') {
      P.neck.rotation.x += 0.4 * wind - 0.4 * strike; P.jaw.rotation.x -= 0.8 * strike + 0.2 * wind;
    }
    if (rec) P.neck.rotation.x -= 0.15 * rec;
    // la piel del sapo: los sacos laten
    if (dk) { body.rotation.z = dk * 1.4; body.position.y = M.bodyY * (1 - 0.55 * dk); for (const nm of legs) P[nm].rotation.x = 0.3; P.neck.rotation.x -= 0.5 * dk; }
  }

  /* -------- reptil -------- */
  _reptile(gv, t, moving, post, kind, wind, strike, rec, dk) {
    const P = this.p, w = this.walk;
    const und = Math.sin(w) * 0.22 * moving;
    P.body.rotation.y = und;
    let tailK = post === 'rest' ? 0.2 : 1;
    for (let i = 0; i < 4; i++) P['t' + i].rotation.y = Math.sin(w - i * 0.9 + t * (moving ? 0 : 0.8)) * (0.25 + i * 0.05) * (0.35 + moving) * tailK;
    P.neck.rotation.y = -und * 0.8;
    for (const [i, nm] of ['fl', 'fr', 'bl', 'br'].entries()) {
      const ph = w + (i === 0 || i === 3 ? 0 : Math.PI);
      P[nm].rotation.y += Math.sin(ph) * 0.6 * moving;
      P[nm].rotation.x += Math.max(0, Math.cos(ph)) * 0.3 * moving;
    }
    if (post === 'rest') { P.body.position.y = 0.3; P.jaw.rotation.x = -0.35 - Math.sin(t * 0.3) * 0.08; }   // al sol, con la boca abierta
    if (gv.submerged) P.body.position.y = 0.22;
    if (kind === 'bite' || kind === 'lunge') { P.jaw.rotation.x = -0.9 * wind - 0.2 * strike; P.head.rotation.x += 0.35 * wind - 0.25 * strike; P.body.position.z -= 0.6 * strike; }
    if (dk) { P.body.rotation.z = dk * 2.6; P.body.position.y = 0.42 + 0.1 * dk; }
  }

  /* -------- insectos -------- */
  _insect(gv, t, moving, post, kind, wind, strike, rec, dk) {
    const P = this.p, M = this.meta, w = this.walk;
    const flyH = !M.beetle && gv.fly && !gv.sleeping && !dk ? gv.fly + Math.sin(t * 3 + gv.id) * 0.15 : 0;
    P.body.position.y = M.bodyY + flyH;
    for (const [i, nm] of M.legs.entries()) {
      const tri = (Math.floor(i / 2) + (i % 2)) % 2;   // trípode
      const ph = w * 1.4 + tri * Math.PI;
      if (flyH > 0.2) { P[nm].rotation.x += 0.3; P[nm + 'k'].rotation.z *= 0.7; continue; }
      if (M.spider) {
        // Cuatro apoyos alternos. Las dos parejas centrales recogen antes que las largas.
        const side = i % 2 ? 1 : -1;
        const row = i >> 1, beat = ph + (row === 1 || row === 2 ? .29 : 0);
        const lift = Math.max(0, Math.cos(beat)) ** 2 * moving;
        P[nm].rotation.y += side * Math.sin(beat) * (.36 - .026 * row) * moving;
        P[nm].rotation.z += side * .17 * lift;
        P[nm + 'k'].rotation.z -= side * .095 * lift;
        continue;
      }
      P[nm].rotation.y += Math.sin(ph) * 0.4 * moving;
      P[nm].rotation.z *= 1 - Math.max(0, Math.cos(ph)) * 0.15 * moving;
    }
    if (P.wl) { const f = flyH > 0.2 ? Math.sin(t * 55) * 0.7 : 0.05; P.wl.rotation.z = -f; P.wr.rotation.z = f; }
    if (post === 'feed' && M.beetle) P.head.rotation.x = 0.25 + Math.sin(t * 3) * 0.1;
    if (kind === 'bite' || kind === 'leap') { P.head.rotation.x += 0.4 * wind - 0.5 * strike; P.body.position.z -= 0.4 * strike; P.body.rotation.x += 0.2 * wind; }
    if (kind === 'charge' || kind === 'swipe') { P.head.rotation.x += 0.25 * Math.max(wind, strike); P.body.rotation.x += 0.1 * wind; P.head.rotation.y = Math.sin(t * 20) * 0.15 * wind; }
    // M6C (E2): la araña se alza sobre las patas de atrás y apunta el abdomen antes de lanzar el hilo; enroscada, se encoge
    if (kind === 'web') { P.body.rotation.x -= 0.55 * wind - 0.3 * strike; P.body.position.y += 0.15 * wind; for (const nm of M.legs.slice(0, 2)) P[nm].rotation.x -= 0.8 * wind; }
    if (post === 'curl') { P.body.position.y = M.bodyY * 0.45; for (const nm of M.legs) P[nm + 'k'].rotation.z *= 1.6; }
    if (dk) { P.body.rotation.z = Math.PI * dk; P.body.position.y = (M.bodyY + flyH * (1 - dk)) * (1 - 0.4 * dk); for (const nm of M.legs) P[nm + 'k'].rotation.z *= 1 + Math.sin(t * 20) * 0.2 * (1 - dk); }
  }

  /* -------- gigantes -------- */
  _biped(gv, t, moving, post, kind, wind, strike, rec, dk) {
    const P = this.p, M = this.meta, w = this.walk * 0.85;
    const stone = gv.stone;
    if (!stone) {
      const sw = Math.sin(w) * 0.5 * moving;
      P.ll.rotation.x = sw; P.lr.rotation.x = -sw;
      P.llk.rotation.x = -Math.max(0, -Math.sin(w)) * 0.7 * moving; P.lrk.rotation.x = -Math.max(0, Math.sin(w)) * 0.7 * moving;
      P.al.rotation.x = -sw * 0.6; P.ar.rotation.x = sw * 0.6;
      P.hips.position.y = M.hipY + Math.abs(Math.cos(w)) * 0.05 * moving;
      P.torso.rotation.y = Math.sin(w) * 0.08 * moving;
      P.head.rotation.y = Math.sin(t * 0.6) * 0.2 * (1 - moving);
    } else {
      // de guardia, inmóvil: manos sobre el pecho, cabeza gacha
      P.al.rotation.x = 0.3; P.ar.rotation.x = 0.3; P.alk.rotation.x = 1.45; P.ark.rotation.x = 1.45;
      P.al.rotation.z -= 0.15; P.ar.rotation.z += 0.15; P.alk.rotation.z = 0.5; P.ark.rotation.z = -0.5; P.head.rotation.x = -0.25;
    }
    if (P.runes) P.runes.visible = !stone && !dk;
    const pr = this._prog;
    if (kind === 'slam') {
      // alza los brazos por encima de la cabeza y los descarga
      const arm = wind > 0 ? 2.8 * wind : 2.8 - 2.2 * pr;
      P.al.rotation.x += arm; P.ar.rotation.x += arm;
      P.torso.rotation.x += 0.25 * wind - 0.45 * strike;
      P.hips.position.y -= 0.18 * strike;
    } else if (kind === 'charge') {
      P.torso.rotation.x -= 0.45 * Math.max(wind, strike); P.al.rotation.x -= 0.6 * wind; P.ar.rotation.x -= 0.6 * wind;
    } else if (kind === 'swipe') {
      P.ar.rotation.x += 1.4 * wind + 0.6 * strike; P.ar.rotation.z += 1.0 * strike; P.torso.rotation.y += 0.5 * wind - 0.9 * strike;
    }
    if (rec) P.torso.rotation.x -= 0.15 * rec;
    if (dk) { P.hips.position.y = M.hipY * (1 - 0.6 * dk); P.torso.rotation.x = -1.2 * dk; P.ll.rotation.x = 1.4 * dk; P.lr.rotation.x = 1.3 * dk; P.llk.rotation.x = -1.6 * dk; P.lrk.rotation.x = -1.5 * dk; }
  }

  /* -------- segmentados -------- */
  _seg(gv, t, dt, moving, post, kind, wind, strike, rec, dk, ctx) {
    const P = this.p, M = this.meta, w = this.walk;
    const inch = M.inch, n = M.n;
    // cuerpo: ondulación lateral (ciempiés) o vertical (larva); la cabeza en el origen, el cuerpo hacia +Z
    let z = 0;
    const amp = (0.12 + 0.12 * moving) * (post === 'sleep' ? 0.2 : 1);
    for (let i = 0; i < n; i++) {
      const s = P['s' + i], k = 1 - (i / n) * M.taper;
      z += M.seg * (i ? 0.92 : 0.75) * (inch ? 1 - 0.18 * Math.max(0, Math.sin(w * 1.2 - i * 0.9)) * moving : 1);
      const ph = w * 1.5 - i * (M.snake ? 0.42 : 0.75) + t * 1.2 * (1 - moving);   // M7C: la serpiente ondula en curvas largas (sin huecos entre tramos)
      s.position.z = z;
      if (inch) { s.position.y = M.r * k + Math.max(0, Math.sin(w * 1.2 - i * 0.9)) * 0.25 * moving; s.position.x = Math.sin(t * 0.8 - i * 0.6) * 0.05; }
      else { s.position.x = Math.sin(ph) * amp * (i / n + 0.3); s.position.y = M.r * k * 0.6; s.rotation.y = Math.cos(ph) * 0.4; }
    }
    if (!inch) P.head.position.x = Math.sin(w * 1.5) * amp * 0.3;
    for (let i = 0; i < 4 && inch; i++) if (P['p' + i]) P['p' + i].rotation.x = this.base['p' + i].r.x + Math.sin(t * 6 + i * 1.6) * 0.35 + 0.4 * wind;
    if (kind === 'bite' || kind === 'leap' || kind === 'lunge' || kind === 'poison') { P.head.rotation.x = -0.4 * wind + 0.3 * strike; P.head.position.y += 0.35 * wind * (inch ? 1.5 : kind === 'poison' ? 2.4 : 1); P.head.position.z -= 0.4 * strike * (kind === 'poison' ? 1.8 : 1); }   // M6C (E2): la serpiente se yergue en S antes de morder
    // pegado al muro (de día): de pie a lo largo de la pared
    if (gv.onWall && !dk) {
      const wd = ctx.wallDir?.(gv);
      if (wd) {
        const ang = Math.atan2(wd.y, wd.x);
        this.root.rotation.set(0, -ang - Math.PI / 2, 0);
        this.root.rotateX(Math.PI / 2 - 0.1);
        this.root.position.x += wd.x * 0.45; this.root.position.z += wd.y * 0.45; this.root.position.y = 0.35;
      }
    }
    if (dk) { for (let i = 0; i < n; i++) P['s' + i].rotation.z = dk * 2.6; P.head.rotation.z = dk * 2.6; }
  }

  /* -------- murciélago -------- */
  _bat(gv, t, moving, post, kind, wind, strike, rec, dk) {
    const P = this.p;
    if (post === 'sleep' && !dk) {
      // colgado del techo, envuelto en las alas
      this.root.position.y = 2.75;
      P.body.rotation.x = Math.PI; P.body.position.y = 0;
      P.wl.rotation.z = -1.3; P.wr.rotation.z = 1.3; P.wlk.rotation.z = -2.2; P.wrk.rotation.z = 2.2;
      P.body.rotation.z = Math.sin(t * 0.7 + gv.id) * 0.08;
      return;
    }
    const h = dk ? Math.max(0.1, (gv.fly || 1.8) * (1 - dk)) : (gv.fly || 1.8) + Math.sin(t * 4 + gv.id) * 0.25 - 0.9 * strike;
    P.body.position.y = h;
    const f = Math.sin(t * (gv.state === 1 ? 26 : 18) + gv.id);
    P.wl.rotation.z = -f * 0.9; P.wr.rotation.z = f * 0.9; P.wlk.rotation.z = -f * 0.5; P.wrk.rotation.z = f * 0.5;
    P.body.rotation.x = -0.15 + 0.4 * strike;
    if (dk) { P.body.rotation.z = dk * 2; P.wl.rotation.z = -0.2; P.wr.rotation.z = 0.2; }
  }

  /* -------- hongo -------- */
  _fungus(gv, t, post, kind, wind, strike, rec, dk) {
    const P = this.p;
    const br = 1 + Math.sin(t * 1.3 + gv.id) * 0.03;
    let sy = br, sx = br;
    if (kind === 'spore') { sx += 0.25 * wind - 0.2 * strike; sy += 0.3 * wind - 0.45 * strike; }
    P.cap.scale.set(sx, sy, sx);
    P.stalk.scale.set(1 + 0.08 * wind, 1 - 0.05 * strike, 1 + 0.08 * wind);
    P.cap.rotation.z = Math.sin(t * 0.5 + gv.id) * 0.04;
    if (dk) { P.cap.position.y = 1.0 * (1 - 0.6 * dk); P.cap.rotation.z = dk * 0.9; P.stalk.scale.y = 1 - 0.5 * dk; }
  }
}

/** M7C: texturas procedurales compartidas (piedra, quitina…) para otros modelos (el Custodio). */
export function sharedTex(kind) { return { map: tex(kind), normalMap: nrm(kind) }; }

/** ¿Hay silueta propia para esta especie? */
export const hasBeast = (spec) => !!LOOK[spec];
/** Para las pruebas de memoria: las plantillas de especie se guardan para siempre
    (una por especie vista), igual que las demás cachés compartidas. */
export function beastCache() {
  let geos = 0; for (const t of Object.values(TEMPL)) for (const p of t.parts) geos += p.meshes.length;
  return { species: Object.keys(TEMPL).length, geos, tex: TEX ? Object.keys(TEX).length : 0 };
}
