import {stamp07,crest07} from './troquel07.js';
import { patina } from '../patina06.js';
import {focus} from './focos.js';
import { tides } from './mareas.js';
// arsenal.js — Maze Runner · Arsenal procedural (M6A)
// Código propio del proyecto: ninguna malla ni textura externa (0 €, sin licencias).
// Mismo formato que src/designs/espadas.js: cada pieza { id, build(THREE) }.
//   Hojas y armas de mano: hoja/cabeza hacia +Y, filo hacia +Z, empuñadura en el origen
//   (el mango baja hasta y ≈ −0,1; las de dos manos, más).
//   Escudos (buildShield): cara hacia +Z, centro en el origen, el brazo pasa por detrás.
// Las geometrías se comparten por id (caché) y los materiales por color: muchas
// armas iguales en escena cuestan una sola vez.

const TAU = Math.PI * 2;
const GEO = new Map();     // `${id}` → Group plantilla (se clona)
const MATS = new Map();    // `${color}|${metal}|${rough}` → material

function mat(THREE, color, metal = 0.1, rough = 0.7, extra = null) {
  const k = `${color}|${metal}|${rough}|${extra ? JSON.stringify(extra) : ''}`;
  let m = MATS.get(k);
  if (!m) {
    // M7C: sombreado suave (el facetado de la M6A hacía de cada hoja un plástico de polígonos) y entorno en los metales
    m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...(extra || {}) }); MATS.set(k, m);
    if (metal >= 0.4) { m.roughnessMap = forged(THREE); m.bumpMap = m.roughnessMap; m.bumpScale = 0.25; globalThis.__mrMetal?.(m); }
  }
  return m;
}
/** M7C: acero forjado: rayado del pulido a lo largo de la hoja y pequeñas picaduras (rugosidad + relieve). */
let FORGED = null;
function forged(THREE) {
  if (FORGED || typeof document === 'undefined') return FORGED;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 128, 128);
  let s = 9; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 420; i++) { const v = 90 + r() * 90 | 0; g.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.35})`; g.lineWidth = 0.5 + r(); const x = r() * 128, y = r() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + 10 + r() * 30); g.stroke(); }
  for (let i = 0; i < 90; i++) { const v = 160 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.beginPath(); g.arc(r() * 128, r() * 128, 0.6 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
  FORGED = new THREE.CanvasTexture(c); FORGED.wrapS = FORGED.wrapT = THREE.RepeatWrapping; FORGED.repeat.set(9, 9);
  return FORGED;
}
const PAL = {
  steel: [0xb7bec4, 0.75, 0.32], darkSteel: [0x6d7276, 0.7, 0.42], iron: [0x55585c, 0.65, 0.5], rust: [0x7a4a2c, 0.35, 0.8],
  bronze: [0xa7773a, 0.7, 0.4], gold: [0xd9a640, 0.85, 0.3], bone: [0xe6dcc4, 0.05, 0.7], black: [0x24262b, 0.6, 0.35],
  wood: [0x8a6438, 0.0, 0.75], darkWood: [0x5b3c1f, 0.0, 0.7], ash: [0xb08d5e, 0.0, 0.72], leather: [0x3d2817, 0.0, 0.85],
  leatherRed: [0x6a2a1e, 0.0, 0.8], cord: [0xcdbf9c, 0.0, 0.9], pale: [0xd9e4ec, 0.8, 0.22], mist: [0x9fd4ff, 0.5, 0.3],
  crimson: [0x9b1b2a, 0.5, 0.35], hide: [0x9a7a52, 0.0, 0.85],
};
const M = (THREE, k) => {
  const [c, me, ro] = PAL[k] || PAL.steel;
  const m = mat(THREE, c, me, ro);
  if (k === 'wood' || k === 'darkWood' || k === 'ash') patina(THREE, m, 'fresno');
  if (k === 'leather' || k === 'leatherRed' || k === 'hide') { m.userData.leather07 = true; patina(THREE, m, 'curtido'); }
  return m;
};

/* ---------------------------------------------------------- piezas */

/** Hoja extruida: perfil en el plano (z = filo, y = largo). */
function blade(THREE, o) {
  const { len = 0.5, w = 0.05, t = 0.008, tip = 'point', curve = 0, spine = 1, y0 = 0.11 } = o;
  const N = 14, edge = [], back = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N, y = s * len;
    let we = w * 0.5, ws = w * 0.5 * spine;
    if (tip === 'leaf') { const b = 1 + 0.45 * Math.sin(Math.min(1, s / 0.75) * Math.PI * 0.9); we *= b; ws *= b; }
    if (tip === 'cleaver') { we *= 1 + 0.35 * s; }
    const taper = tip === 'cleaver' ? (s > 0.9 ? 1 - (s - 0.9) / 0.1 * 0.6 : 1) : s > 0.72 ? 1 - (s - 0.72) / 0.28 : 1;
    const clip = tip === 'clip' && s > 0.7 ? 1 - (s - 0.7) / 0.3 : 1;
    const off = curve * s * s * len;
    edge.push([y, we * Math.max(0.02, taper) + off]);
    back.push([y, -ws * Math.max(0.02, taper * clip) + off]);
  }
  const sh = new THREE.Shape();
  sh.moveTo(back[0][1], 0);
  for (const [y, z] of edge) sh.lineTo(z, y);
  sh.lineTo(edge[N][1] * 0.3 + back[N][1] * 0.7, len + (tip === 'cleaver' ? 0 : 0.012));
  for (let i = N; i >= 0; i--) sh.lineTo(back[i][1], back[i][0]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: t * 0.35, bevelSize: Math.min(0.004, w * 0.08), bevelSegments: 1, steps: 1 });
  g.rotateY(-Math.PI / 2); g.translate(t / 2, y0, 0);
  return g;
}

function handle(THREE, g, mk, len = 0.2, r = 0.016, y1 = 0.09, wrap = 'leather') {
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r, len, 8), M(THREE, wrap));
  h.position.y = y1 - len / 2; g.add(h);
  return h;
}
function pommel(THREE, g, mk, y, r = 0.02, k = 'iron') {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), M(THREE, k)); m.position.y = y; m.scale.set(1, 0.8, 1); g.add(m);
}
function cross(THREE, g, w, k = 'iron', y = 0.1, h = 0.022) {
  const m = new THREE.Mesh(crest07(THREE,w,h,w<.09?'knife':w>.21?'archaic':'sword'), M(THREE, k)); m.position.y = y; g.add(m);
}
function shaft(THREE, g, y0, y1, r = 0.018, k = 'wood') {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, y1 - y0, 8), M(THREE, k)); m.position.y = (y0 + y1) / 2; g.add(m);
  return m;
}
function bands(THREE, g, ys, r = 0.02, k = 'leather') {
  for (const y of ys) { const b = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 4, 10), M(THREE, k)); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
}

/** Cabeza de hacha: media luna extruida hacia +Z. */
function axeHead(THREE, o) {
  const { h = 0.14, d = 0.11, beard = 0, t = 0.012 } = o;
  const sh = new THREE.Shape();
  sh.moveTo(-0.02, -0.025);
  sh.lineTo(d * 0.45, -0.03 - beard * 0.5);
  sh.quadraticCurveTo(d * 0.85, -h * 0.5 - beard, d, -h * 0.5 - beard);
  sh.quadraticCurveTo(d * 1.12, 0, d, h * 0.5);
  sh.quadraticCurveTo(d * 0.8, h * 0.42, d * 0.45, 0.03);
  sh.lineTo(-0.02, 0.025);
  sh.lineTo(-0.04, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2); g.translate(t / 2, 0, 0);
  return g;
}

/* ---------------------------------------------------------- recetas */

const R = {
  daga({ THREE, g, o }) {
    g.add(new THREE.Mesh(blade(THREE, { len: o.len || 0.2, w: o.w || 0.034, tip: o.tip || 'point', t: 0.006 }), M(THREE, o.blade || 'steel')));
    cross(THREE, g, o.guard ?? 0.06, o.metal || 'iron', 0.1, 0.016);
    handle(THREE, g, 0, 0.17, 0.014, 0.092, o.grip || 'leather');
    pommel(THREE, g, 0, -0.09, 0.016, o.metal || 'iron');
  },
  hueso({ THREE, g }) {
    g.add(new THREE.Mesh(blade(THREE, { len: 0.19, w: 0.03, tip: 'point', t: 0.01 }), M(THREE, 'bone')));
    handle(THREE, g, 0, 0.17, 0.016, 0.1, 'hide');
    bands(THREE, g, [0.06, 0.02, -0.02, -0.06], 0.018, 'cord');
  },
  cuchillo({ THREE, g, o }) {
    g.add(new THREE.Mesh(blade(THREE, { len: o.len || 0.2, w: o.w || 0.042, tip: o.tip || 'clip', curve: o.curve || 0, spine: 0.9, t: 0.006 }), M(THREE, o.blade || 'steel')));
    cross(THREE, g, 0.05, 'darkSteel', 0.102, 0.012);
    handle(THREE, g, 0, 0.17, 0.016, 0.096, o.grip || 'darkWood');
    pommel(THREE, g, 0, -0.085, 0.017, 'darkSteel');
  },
  machete({ THREE, g, o }) {
    g.add(new THREE.Mesh(blade(THREE, { len: o.len || 0.46, w: o.w || 0.06, tip: 'cleaver', curve: 0.02, spine: 0.95, t: 0.006 }), M(THREE, o.blade || 'darkSteel')));
    handle(THREE, g, 0, 0.19, 0.018, 0.1, 'darkWood');
    pommel(THREE, g, 0, -0.095, 0.02, 'darkWood');
  },
  espada({ THREE, g, o }) {
    g.add(new THREE.Mesh(blade(THREE, { len: o.len || 0.6, w: o.w || 0.05, tip: o.tip || 'point', t: 0.008 }), M(THREE, o.blade || 'steel')));
    cross(THREE, g, o.guard || 0.15, o.metal || 'iron');
    handle(THREE, g, 0, o.hl || 0.19, 0.016, 0.09, o.grip || 'leather');
    pommel(THREE, g, 0, -(o.hl || 0.19) + 0.08, 0.022, o.metal || 'iron');
    if (o.teeth) {   // M6B-2: lomo dentado (sierra)
      const L = o.len || 0.6, W = o.w || 0.05;
      for (let i = 0; i < o.teeth; i++) { const y = 0.16 + (i / o.teeth) * L * 0.62; const tt = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 3), M(THREE, o.blade || 'steel')); tt.rotation.x = -Math.PI / 2; tt.position.set(0, y, -W * 0.5 - 0.006); g.add(tt); }
    }
    if (o.gem) { const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), mat(THREE, o.gem, 0.3, 0.2, { emissive: o.gem, emissiveIntensity: 0.6 })); gm.position.y = 0.1; gm.position.x = 0.013; g.add(gm); }
  },
  pesada({ THREE, g, o }) {
    g.add(new THREE.Mesh(blade(THREE, { len: o.len || 0.95, w: o.w || 0.065, tip: 'point', t: 0.01 }), M(THREE, o.blade || 'steel')));
    cross(THREE, g, o.guard || 0.26, o.metal || 'iron', 0.1, 0.03);
    handle(THREE, g, 0, 0.42, 0.018, 0.09, o.grip || 'leather');
    pommel(THREE, g, 0, -0.34, 0.028, o.metal || 'iron');
    if (o.glow) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.003, (o.len || 0.95) * 0.8, 0.008), mat(THREE, o.glow, 0.2, 0.3, { emissive: o.glow, emissiveIntensity: 1.2 })); r.position.y = 0.13 + (o.len || 0.95) * 0.4; r.position.x = 0.007; g.add(r); }
  },
  hacha({ THREE, g, o }) {
    const L = o.len || 0.62;
    shaft(THREE, g, o.butt ?? -0.12, L, 0.017, o.wood || 'ash');
    const head = new THREE.Mesh(axeHead(THREE, { h: o.h || 0.13, d: o.d || 0.1, beard: o.beard || 0 }), M(THREE, o.blade || 'darkSteel'));
    head.position.y = L - 0.06; g.add(head);
    if (o.double) { const h2 = head.clone(); h2.rotation.y = Math.PI; g.add(h2); }
    else { const pk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.04), M(THREE, o.blade || 'darkSteel')); pk.position.set(0, L - 0.06, -0.035); g.add(pk); }
    bands(THREE, g, [0.06, 0.0, -0.06].filter((y) => y > (o.butt ?? -0.12) + 0.01), 0.019, 'leather');
  },
  maza({ THREE, g, o }) {
    const L = o.len || 0.55;
    shaft(THREE, g, -0.12, L - 0.04, 0.017, o.wood || 'darkWood');
    if (o.flanged) {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 8), M(THREE, 'iron')); core.position.y = L; g.add(core);
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.11, 0.04), M(THREE, o.metal || 'darkSteel')); const a = i / 6 * TAU; f.position.set(Math.sin(a) * 0.045, L, Math.cos(a) * 0.045); f.rotation.y = a; g.add(f); }
      const tp = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.04, 6), M(THREE, 'iron')); tp.position.y = L + 0.08; g.add(tp);
    } else {
      const club = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.2, 8), M(THREE, 'darkWood')); club.position.y = L - 0.04; g.add(club);
      for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 4), M(THREE, 'rust')); const a = i * 2.39996, y = L - 0.11 + (i % 5) * 0.035; const r = 0.035 + (y - (L - 0.14)) * 0.08; s.position.set(Math.sin(a) * r, y, Math.cos(a) * r); s.lookAt(Math.sin(a) * 2, y, Math.cos(a) * 2); s.rotateX(Math.PI / 2); g.add(s); }
    }
    bands(THREE, g, [0.05, -0.05], 0.019, 'leather');
  },
  martillo({ THREE, g, o }) {
    const L = o.len || 0.6;
    // a dos manos: la derecha junto al extremo y la izquierda 32 cm más arriba
    // (src/data/grips.js heavy2h.off): nada de mango sobrante hacia el muslo
    shaft(THREE, g, o.two ? -0.035 : -0.12, L, o.two ? 0.02 : 0.017, o.wood || 'darkWood');
    const hd = new THREE.Mesh(new THREE.BoxGeometry(o.hw || 0.08, o.hh || 0.08, o.hd || 0.2), M(THREE, o.metal || 'iron'));
    hd.position.y = L; g.add(hd);
    for (const z of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry((o.hw || 0.08) * 1.12, (o.hh || 0.08) * 1.12, 0.02), M(THREE, o.trim || 'darkSteel')); f.position.set(0, L, z * ((o.hd || 0.2) / 2 - 0.01)); g.add(f); }
    if (o.spike) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 6), M(THREE, o.trim || 'darkSteel')); sp.position.y = L + (o.hh || 0.08) / 2 + 0.03; g.add(sp); }
    if (o.pick) { const pk = new THREE.Mesh(new THREE.ConeGeometry(0.022, o.pick, 5), M(THREE, o.metal || 'iron')); pk.rotation.x = -Math.PI / 2; pk.position.set(0, L, -(o.hd || 0.2) / 2 - o.pick / 2); g.add(pk); }   // M6B-2: pico de guerra
    bands(THREE, g, o.two ? [0.05, -0.01, 0.28, 0.36] : [0.05, -0.05], o.two ? 0.022 : 0.019, 'leather');
  },
  baston({ THREE, g, o, id }) {
    // M6A: 1,27 m, empuñado cerca del extremo (al barrer, el regatón no toca el muslo)
    shaft(THREE, g, -0.06, 1.21, o?.crystal ? .023 : .018, o?.wood || 'ash');
    for (const y of [1.21, -0.06]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, o?.cap || 0.06, 8), M(THREE, o?.metal || 'iron')); c.position.y = y; g.add(c); }
    if (o?.knob) { const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04, 0), M(THREE, o.metal || 'iron')); k.position.y = 1.25; g.add(k); }   // M6B-2: bastón herrado
    if (o?.crystal) focus(THREE, g, id, M, mat(THREE, o.crystal, .25, .17, {emissive:o.crystal,emissiveIntensity:.59}));
    bands(THREE, g, [0.05, 0.0, 0.5, 0.6], 0.02, 'leather');
  },
  tuberia({ THREE, g }) {
    shaft(THREE, g, -0.12, 0.5, 0.019, 'rust');
    const el = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 8, Math.PI / 2), M(THREE, 'rust'));
    el.position.set(0, 0.5, 0.05); el.rotation.y = Math.PI / 2; el.rotation.z = Math.PI; g.add(el);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8), M(THREE, 'iron')); cap.position.set(0, 0.55, 0.06); cap.rotation.x = Math.PI / 2; g.add(cap);
    bands(THREE, g, [0.04, -0.02, -0.08], 0.021, 'cord');
  },
  garrote({ THREE, g }) {
    const pts = []; for (let i = 0; i <= 8; i++) { const s = i / 8; pts.push(new THREE.Vector2(0.016 + s * s * 0.03, -0.12 + s * 0.66)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), M(THREE, 'darkWood')); g.add(m);
    for (let i = 0; i < 6; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 4), M(THREE, 'wood')); const a = i * 2.1, y = 0.25 + (i % 3) * 0.08, r = 0.016 + ((y + 0.12) / 0.66) ** 2 * 0.03; k.position.set(Math.sin(a) * r, y, Math.cos(a) * r); g.add(k); }
  },
  // M6B-2: lucero del alba (bola con púas)
  lucero({ THREE, g, o }) {
    const L = o.len || 0.56;
    shaft(THREE, g, -0.12, L - 0.05, 0.017, o.wood || 'darkWood');
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r || 0.055, 0), M(THREE, o.metal || 'iron')); ball.position.y = L; g.add(ball);
    const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'), seen = new Set();
    for (let i = 0; i < ico.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(), k = v.toArray().map((x) => x.toFixed(2)).join();
      if (seen.has(k)) continue; seen.add(k);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.045, 4), M(THREE, o.spikes || 'darkSteel'));
      sp.position.copy(v.clone().multiplyScalar((o.r || 0.055) + 0.018)).add(new THREE.Vector3(0, L, 0));
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(sp);
    }
    bands(THREE, g, [0.05, -0.05], 0.019, 'leather');
  },
  // M6B-2: fémur de criatura con una piedra atada
  femur({ THREE, g, o }) {
    const pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push(new THREE.Vector2(0.018 + 0.012 * Math.sin(s * Math.PI) ** 6 + (s > 0.85 ? (s - 0.85) * 0.25 : 0) + (s < 0.1 ? (0.1 - s) * 0.15 : 0), -0.13 + s * 0.68)); }
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 8), M(THREE, 'bone')));
    for (const x of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), M(THREE, 'bone')); k.position.set(x * 0.022, 0.55, 0); g.add(k); }
    if (o.stone) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), mat(THREE, 0x6e6a62, 0, 0.9)); st.position.set(0, 0.47, 0.03); g.add(st); bands(THREE, g, [0.45, 0.49], 0.03, 'cord'); }
    bands(THREE, g, [0.02, -0.03, -0.08], 0.021, 'hide');
  },
  // M6B-2: palanca de hierro (pata de cabra)
  palanca({ THREE, g }) {
    shaft(THREE, g, -0.12, 0.5, 0.012, 'iron');
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10, Math.PI * 1.1), M(THREE, 'iron'));
    hook.position.set(0, 0.5, 0.045); hook.rotation.y = Math.PI / 2; g.add(hook);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.035, 0.03), M(THREE, 'darkSteel')); claw.position.set(0, 0.5, 0.09); g.add(claw);
    const flat = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 0.03), M(THREE, 'darkSteel')); flat.position.y = -0.14; flat.rotation.x = 0.3; g.add(flat);
    bands(THREE, g, [0.0, -0.05], 0.016, 'cord');
  },
};

/* ---------------------------------------------------------- catálogo visual */

const LOOKS = {
  // las 4 que antes salían de models/weapons.glb (licencia sin confirmar)
  daga_corredor: ['daga', { len: 0.22, w: 0.036, grip: 'leather' }],
  hacha_area: ['hacha', { len: 0.6, h: 0.12, d: 0.095, beard: .037 }],
  martillo_forja: ['martillo', { len: 0.62, hw: 0.075, hh: 0.075, hd: 0.17 }],
  hacha_doble: ['hacha', { len: 0.9, h: 0.17, d: 0.13, double: true, wood: 'darkWood', butt: -0.04 }],
  // nuevas (M6A)
  daga_hueso: ['hueso', {}],
  cuchillo_monte: ['cuchillo', {}],
  cuchillo_curvo: ['cuchillo', { len: 0.22, curve: 0.06, grip: 'leatherRed' }],
  machete_desbroce: ['machete', { len: 0.52, w: 0.065, blade: 'steel' }],
  espada_bronce: ['espada', { len: 0.48, w: 0.055, tip: 'leaf', blade: 'bronze', metal: 'bronze', guard: 0.09, hl: 0.17 }],
  espada_peregrino: ['espada', { len: 0.68, w: 0.048, guard: 0.17 }],
  mandoble_ruinas: ['pesada', { len: 1.0, w: 0.062, metal: 'bronze', guard: 0.22 }],
  hachuela: ['hacha', { len: 0.45, h: 0.1, d: 0.08 }],
  hacha_barbada: ['hacha', { len: 0.88, h: 0.16, d: 0.12, beard: 0.06, wood: 'darkWood', butt: -0.04 }],
  maza_clavos: ['maza', { len: 0.52 }],
  maza_rebordes: ['maza', { len: 0.55, flanged: true }],
  martillo_asedio: ['martillo', { len: 0.85, hw: 0.11, hh: 0.11, hd: 0.26, spike: true, two: true, metal: 'darkSteel', trim: 'iron' }],
  baston_viajero: ['baston', {}],
  tuberia: ['tuberia', {}],
  garrote: ['garrote', {}],
  // M6B-2: ampliación del arsenal
  estilete: ['daga', { len: 0.27, w: 0.02, guard: 0.05, metal: 'darkSteel' }],
  daga_ritual: ['daga', { len: 0.23, w: 0.042, tip: 'leaf', blade: 'bronze', metal: 'gold', grip: 'leatherRed', guard: 0.075 }],
  alfanje: ['machete', { len: 0.6, w: 0.075, blade: 'steel' }],
  espada_dentada: ['espada', { len: 0.52, w: 0.056, teeth: 9, guard: 0.12, metal: 'darkSteel' }],
  espada_bastarda: ['espada', { len: 0.78, w: 0.05, guard: 0.21, hl: 0.26, metal: 'darkSteel', grip: 'leatherRed' }],
  montante_hierro: ['pesada', { len: 0.92, w: 0.058, metal: 'iron', blade: 'darkSteel', guard: 0.2 }],
  hacha_hueso: ['hacha', { len: 0.5, h: 0.12, d: 0.09, blade: 'bone', wood: 'darkWood' }],
  hacha_verdugo: ['hacha', { len: 0.95, h: 0.24, d: 0.17, blade: 'black', wood: 'darkWood', butt: -0.04 }],
  lucero_alba: ['lucero', { len: 0.56 }],
  maza_hueso: ['femur', { stone: true }],
  martillo_guerra: ['martillo', { len: 0.66, hw: 0.065, hh: 0.065, hd: 0.11, pick: 0.13, metal: 'steel', trim: 'darkSteel' }],
  baston_herrado: ['baston', { wood: 'darkWood', metal: 'bronze', cap: 0.12, knob: true }],
  // M7B: bastones de mago (foco arcano)
  baston_aprendiz: ['baston', { crystal: 0x6fa8ff, cs: 0.038 }],
  vara_cristal: ['baston', { wood: 'darkWood', metal: 'steel', crystal: 0x9ad8ff, cs: 0.05 }],
  baculo_brasas: ['baston', { wood: 'darkWood', metal: 'gold', crystal: 0xff8a3a, cs: 0.055 }],
  pata_cabra: ['palanca', {}],
  filo_custodio: ['espada', { len: 0.74, w: 0.052, blade: 'black', metal: 'gold', grip: 'leatherRed', guard: 0.2, gem: 0xff7a2a }],
  // únicas
  colmillo_umbral: ['daga', { len: 0.25, w: 0.03, blade: 'black', metal: 'black', grip: 'leatherRed', guard: 0.07 }],
  la_paciente: ['espada', { len: 0.72, w: 0.046, blade: 'pale', metal: 'gold', grip: 'leatherRed', guard: 0.18, gem: 0x58c8ff }],
  quiebramuros: ['martillo', { len: 0.66, hw: 0.1, hh: 0.1, hd: 0.2, metal: 'black', trim: 'gold' }],
  eco_laberinto: ['pesada', { len: 1.05, w: 0.066, blade: 'black', metal: 'crimson', guard: 0.19, glow: 0xff3050 }],
};

/** Construye (o clona de la caché) el modelo de un arma de mano. */
export function buildArsenal(THREE, id) {
  const L = LOOKS[id];
  if (!L) return null;
  let tpl = GEO.get(id);
  if (!tpl) {
    tpl = new THREE.Group();
    R[L[0]]({ THREE, g: tpl, o: L[1], id });
    tides(THREE, tpl, id);
    tpl.name = 'arsenal_' + id;
    stamp07(THREE,tpl);
    GEO.set(id, tpl);
  }
  return tpl.clone();
}

/* ---------------------------------------------------------- escudos */

const SHIELDS = {
  escudo_tablas: { shape: 'round', r: 0.27, wood: 'wood', rim: 'iron', boss: 'iron', planks: 5 },
  rodela_cuero: { shape: 'round', r: 0.24, wood: 'hide', rim: 'leather', boss: 'bronze', planks: 0 },
  escudo_cometa: { shape: 'kite', r: 0.3, wood: 'darkWood', rim: 'iron', boss: 'iron', planks: 0, paint: 0x2f4a6a },
  muro_ultima_puerta: { shape: 'door', r: 0.32, wood: 'darkWood', rim: 'gold', boss: 'gold', planks: 4 },
  escudo_hueso: { shape: 'round', r: 0.25, wood: 'hide', rim: 'bone', boss: 'bone', planks: 0 },             // M6B-2
  paves_ruinas: { shape: 'door', r: 0.36, wood: 'bronze', rim: 'darkSteel', boss: 'bronze', planks: 0 },    // M6B-2
  egida_custodio: { shape: 'kite', r: 0.31, wood: 'black', rim: 'gold', boss: 'gold', planks: 0 },          // M6B-2: recompensa del guardián
};
export const SHIELD_IDS = Object.keys(SHIELDS);

export function buildShield(THREE, id) {
  const S = SHIELDS[id];
  if (!S) return null;
  let tpl = GEO.get('sh:' + id);
  if (!tpl) {
    tpl = new THREE.Group();
    const t = 0.03;
    let geo;
    if (S.shape === 'round') geo = new THREE.CylinderGeometry(S.r, S.r, t, 18).rotateX(Math.PI / 2);
    else {
      const sh = new THREE.Shape();
      if (S.shape === 'kite') { sh.moveTo(0, S.r * 0.75); sh.quadraticCurveTo(S.r * 0.75, S.r * 0.72, S.r * 0.7, S.r * 0.2); sh.quadraticCurveTo(S.r * 0.5, -S.r * 0.7, 0, -S.r * 1.25); sh.quadraticCurveTo(-S.r * 0.5, -S.r * 0.7, -S.r * 0.7, S.r * 0.2); sh.quadraticCurveTo(-S.r * 0.75, S.r * 0.72, 0, S.r * 0.75); }
      else { const w = S.r * 0.62, h = S.r * 1.05; sh.moveTo(-w, -h); sh.lineTo(w, -h); sh.lineTo(w, h * 0.7); sh.quadraticCurveTo(0, h * 1.15, -w, h * 0.7); sh.lineTo(-w, -h); }
      geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1 }); geo.translate(0, 0, -t / 2);
    }
    const face = new THREE.Mesh(geo, S.paint ? mat(THREE, S.paint, 0.05, 0.75) : M(THREE, S.wood));
    tpl.add(face);
    if (S.planks) for (let i = 1; i < S.planks; i++) { const x = -S.r + (2 * S.r * i) / S.planks; const l = new THREE.Mesh(new THREE.BoxGeometry(0.006, S.shape==='round'?2*Math.sqrt(S.r**2-x**2):S.r*1.8, 0.004), M(THREE, 'darkWood')); l.position.set(x, 0, t / 2 + 0.002); tpl.add(l); }
    if (S.shape === 'round') { const rim = new THREE.Mesh(new THREE.TorusGeometry(S.r, 0.012, 5, 22), M(THREE, S.rim)); tpl.add(rim); }
    else { for (const y of [-0.12, 0.12]) { const b = new THREE.Mesh(new THREE.BoxGeometry(S.r * 1.3, 0.025, 0.012), M(THREE, S.rim)); b.position.set(0, y, t / 2 + 0.006); tpl.add(b); } }
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 6, 0, TAU, 0, Math.PI / 2), M(THREE, S.boss));
    boss.rotation.x = Math.PI / 2; boss.position.z = t / 2; tpl.add(boss);
    if (S.shape === 'door') { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), M(THREE, 'gold')); knob.position.set(S.r * 0.4, 0, t / 2 + 0.02); tpl.add(knob); }
    if(S.shape==='kite'){
      // Guardacanto continuo sobre la misma curva de la cara.
      const contour=geo.parameters.shapes.getPoints(8).map(p=>new THREE.Vector3(p.x,p.y,.015));
      if(contour.at(-1).equals(contour[0]))contour.pop();
      const rim=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(contour,true),30,.009,4,true);
      tpl.add(new THREE.Mesh(rim,M(THREE,S.rim)));
    }
    // correas por detrás (por donde pasa el antebrazo)
    for (const y of [-0.07, 0.07]) { const st = new THREE.Mesh(new THREE.TorusGeometry(.078,.013,4,9,Math.PI).rotateX(-Math.PI/2), M(THREE, 'leather')); st.scale.z=.35; st.position.set(0, y, -t / 2); tpl.add(st); }
    tides(THREE, tpl, id);
    tpl.name = 'shield_' + id;
    stamp07(THREE,tpl);
    GEO.set('sh:' + id, tpl);
  }
  return tpl.clone();
}

/* ---------------------------------------------------------- lanzas
   Variantes sobre la lanza forjada de siempre (src/weaponmodels.js buildSpear):
   misma asta y agarres, otra moharra y otro metal. */
export const SPEAR_LOOKS = {
  lanza_tosca: null,
  lanza_hoja: { len: 0.42, w: 0.075, metal: 'steel' },
  pica_ruinas: { len: 0.5, w: 0.05, metal: 'bronze' },
  aguja_niebla: { len: 0.55, w: 0.032, metal: 'pale', glow: 0x9fd4ff },
  lanza_cazador: { len: 0.3, w: 0.04, metal: 'iron' },                    // M6B-2
};
export function spearMetal(THREE, k) { return M(THREE, k); }

export default Object.keys(LOOKS).map((id) => ({ id, build: (THREE) => buildArsenal(THREE, id) }));
