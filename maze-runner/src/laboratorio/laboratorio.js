/* =============================================================
   M13-B · Laboratorio de modelos (laboratorio.html)

   Inspecciona uno a uno los 65 modelos de Tripo (fichas.js) DENTRO del
   motor del juego: el mismo actor, esqueleto, clips, capa de agarre,
   golpes (combat.MOVES), arcos, escudos y fauna (faunaOrganica) que la
   partida. Nada se simula aparte: si algo se ve mal aquí, se ve mal en
   el juego.

   · Suelo en cinta: al andar, el suelo corre bajo los pies a la velocidad
     del personaje o del animal. Un pie apoyado debe quedarse quieto
     respecto a las baldosas; si se desliza, se ve.
   · Aves, libélula y serpiente usan el esqueleto propio de
     src/criaturasT2.js (vista «criatura»), que también enseña la estatua
     y las piezas del conjunto. Las variantes de reserva (sin textura) se
     ven tal como las exportó Tripo (vista «original»), sin animar.
   · Carga perezosa: cada modelo baja al elegirlo y se libera al cambiar
     (nada se precarga; sw.js no guarda nada de aquí por adelantado).

   window.__lab: { fichas, elegir(id), animar(nombre), estado(), orb, escena }
   para las pruebas automáticas (tools/m13b/lab-*.mjs).
   ============================================================= */
import * as T from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import { loadActors, buildActor } from '../actor3d.js';
import { animarConElite } from '../arsenal11.js';
import { soltarTripo, cuerpoTripo, calidadTripo } from '../tripo01.js';
import { makeWeapon, bowDraw, makeDesignArrow, makeArrow } from '../weaponmodels.js';
import { setCharacterBlade, setCharacterShield, setCharacterBow } from '../character3d.js';
import { onExterno, EXTERNOS } from '../externos.js';
import { WEAPON_DEFS, FAMILIES, oneHanded } from '../data/items.js';
import { MOVES } from '../combat.js';
import { wild05 } from '../faunaOrganica.js';
import { entradaT2 } from '../tripo02.js';
import { cargarCriaturaT2, CRIATURAS_T2, ANIMS } from '../criaturasT2.js';
import { initEnv } from '../matlib.js';
import { FICHAS, ESTADOS, GRUPOS } from './fichas.js';

const $ = (s) => document.querySelector(s);
const cv = $('#vista');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/* ---------------------------------------------------------- escena */
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
R.outputColorSpace = T.SRGBColorSpace;
R.toneMapping = T.ACESFilmicToneMapping;
R.toneMappingExposure = 1.2;
R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
initEnv(R);
const scene = new T.Scene();
scene.background = new T.Color(0x0d0f12);
scene.fog = new T.Fog(0x0d0f12, 9, 22);
const cam = new T.PerspectiveCamera(34, 1, 0.05, 60);
scene.add(new T.HemisphereLight(0xc9d8ff, 0x2a2018, 0.85));
const key = new T.DirectionalLight(0xffe2b8, 2.4);
key.position.set(2.6, 4.2, 3.0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -1, near: 0.5, far: 14 });
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new T.DirectionalLight(0x8fb6ff, 1.5);
rim.position.set(-3, 2.6, -3.2);
scene.add(rim);

// suelo en cinta: baldosas de piedra (lienzo propio) con desplazamiento de textura
const baldosa = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#2b2722';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 30 + Math.random() * 22;
    x.fillStyle = `rgba(${v},${v - 3},${v - 7},0.5)`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  x.strokeStyle = '#141210';
  x.lineWidth = 5;
  x.strokeRect(0, 0, 256, 256);
  x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 128); x.moveTo(0, 128); x.lineTo(256, 128); x.moveTo(64, 128); x.lineTo(64, 256); x.moveTo(192, 128); x.lineTo(192, 256); x.stroke();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
})();
const TILE = 1.0;   // metros por baldosa
baldosa.repeat.set(24 / TILE, 24 / TILE);
const suelo = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshStandardMaterial({ map: baldosa, roughness: 0.92, metalness: 0 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
scene.add(suelo);
let cinta = 0;   // metros recorridos (para mover las baldosas)

const escenario = new T.Group();
scene.add(escenario);

/* ---------------------------------------------------------- cámara orbital */
const orb = { yaw: 0.6, pitch: 0.18, dist: 3.4, ty: 1.0, auto: false, base: null };
function encuadrar(alto, dist) {
  orb.ty = alto * 0.55;
  orb.dist = dist ?? Math.max(1.4, alto * 2.1);
  orb.base = { ...orb };
}
// para lo grande: que quepa entero en el 72 % de la altura de la vista y por encima de la barra de animaciones
// (el 12 % de abajo). V: metros visibles en vertical a esa distancia (campo de 34°: 2·tan 17° = 0,611).
function encuadrarGrande(alto, ancho = 0) {
  const V = Math.max(alto, ancho * 0.8) / 0.72;
  encuadrar(alto, V / 0.611);
  orb.ty = alto / 2 - 0.06 * V;
  orb.base = { ...orb };
}
(() => {
  const pts = new Map();
  let lx = 0, ly = 0, d0 = 0, z0 = 0, tap = 0;
  cv.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, e); lx = e.clientX; ly = e.clientY; orb.auto = false;
    try { cv.setPointerCapture(e.pointerId); } catch { /* ignorar */ }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); z0 = orb.dist; }
    const now = performance.now(); if (now - tap < 300 && pts.size === 1) reencuadrar(); tap = now;
  });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2 && d0 > 0) { const [a, b] = [...pts.values()]; orb.dist = Math.max(0.5, Math.min(14, z0 * d0 / Math.max(10, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)))); return; }
    if (pts.size === 1) {
      orb.yaw -= (e.clientX - lx) * 0.01;
      orb.pitch = Math.max(-0.35, Math.min(1.35, orb.pitch + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); orb.dist = Math.max(0.5, Math.min(14, orb.dist * (e.deltaY > 0 ? 1.08 : 0.92))); }, { passive: false });
})();
function reencuadrar() { if (orb.base) Object.assign(orb, orb.base, { base: orb.base }); }

/* ---------------------------------------------------------- estado */
const S = {
  ficha: null, anim: null, t0: performance.now(), tAnim: 0,
  actor: null, p: null, arma: null, fauna: null, gv: null, original: null, cofre: null, criaturas: null,
  suelta: false, malla: false, vel: 0, cargando: false, error: null, tris: 0, token: 0,
};

function pBase(personaje = 'mateo') {
  return {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, dir: Math.PI / 2, body: Math.PI / 2, floor: 0,
    weapon: null, weapons: [], armor: {}, health: 100, maxHealth: 100, stamina: 100, maxStamina: 100,
    personaje, speedNow: 0, moving: false, running: false, stance: false, crouch: false, pose: null,
    atk: null, draw: 0, aiming: false, dodge: null, hitT: 0, hitDir: 0, hasBackpack: false, arrows: 20, gear: { on: {}, bag: [] },
  };
}

/* ---------------------------------------------------------- liberar lo anterior */
function liberarObjeto(o) {
  const mats = new Set();
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.geometry?.dispose();
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mats.add(mt);
  });
  for (const mt of mats) {
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) mt?.[k]?.dispose();
    mt?.dispose();
  }
}
function limpiar() {
  S.token++;
  if (S.actor) { soltarTripo(S.actor); S.actor.removeFromParent(); S.actor = null; }
  if (S.fauna) { S.fauna.dispose(); S.fauna = null; }
  if (S.original) { S.original.removeFromParent(); liberarObjeto(S.original); S.original = null; }
  if (S.cofre) { S.cofre.removeFromParent(); liberarObjeto(S.cofre); S.cofre = null; }
  for (const c of S.criaturas || []) c.dispose();
  S.criaturas = null;
  if (S.armaSuelta) { S.armaSuelta.removeFromParent(); S.armaSuelta = null; }
  if (S.flecha) { S.flecha.removeFromParent(); S.flecha = null; }
  for (const c of [...escenario.children]) escenario.remove(c);
  S.p = null; S.gv = null; S.anim = null; S.error = null; S.tris = 0; S.vel = 0; S.suelta = false;
}

/* ---------------------------------------------------------- animaciones por vista */
// Cada animación: { n: nombre, f(p|gv, t, dt) } que pone el estado del fotograma. v: velocidad del suelo (m/s).
const A_HUMANO = [
  { n: 'Reposo', v: 0, f: () => {} },
  { n: 'Andar', v: 1.4, f: (p) => { p.moving = true; } },
  { n: 'Trotar', v: 3.6, f: (p) => { p.moving = true; } },
  { n: 'Correr', v: 5.8, f: (p) => { p.moving = true; p.running = true; } },
  { n: 'Agachado', v: 0, f: (p) => { p.crouch = true; } },
  { n: 'Agachado andando', v: 1.0, f: (p) => { p.crouch = true; p.moving = true; } },
  { n: 'Sentarse', v: 0, f: (p, t) => { p.pose = 'sit'; } },
  { n: 'Esquivar', v: 0, f: (p, t) => { const k = t % 1.6; p.dodge = k < 0.5 ? { t: k, dur: 0.5, dx: 0, dy: 1, kind: 'roll' } : null; } },
  { n: 'Recibir golpe', v: 0, f: (p, t) => { const k = t % 1.4; p.hitT = k < 0.35 ? 0.35 - k : 0; p.hitDir = Math.PI / 2; } },
  { n: 'Agotado', v: 0, f: (p) => { p.stamina = 3; p.tired = true; } },
  { n: 'Agotado andando', v: 1.1, f: (p) => { p.stamina = 3; p.tired = true; p.moving = true; } },
  { n: 'Muerte', v: 0, f: (p) => { p.health = 0; } },
];
// golpes de un arma: la combinación de su familia (combat.MOVES), en bucle
function golpes(def, pesado) {
  const fam = FAMILIES[def.family] || {};
  const set = MOVES[def.moves || (fam.slot === 'spear' ? 'spear' : fam.moves)] || MOVES.machete;
  return (p, t) => {
    // recorre la combinación entera y vuelve a empezar tras una pausa de 0,6 s
    const dur = set.reduce((s, m) => s + m.wind + m.act + m.rec, 0) + 0.6;
    let k = t % dur, i = 0;
    for (; i < set.length; i++) { const m = set[i], d = m.wind + m.act + m.rec; if (k < d) break; k -= d; }
    p.stance = true;
    p.atk = i < set.length ? { move: set[i], t: k, id: i, heavy: !!pesado, low: 0 } : null;
  };
}
function animsArma(def) {
  const fam = FAMILIES[def.family] || {};
  const L = [A_HUMANO[0], A_HUMANO[1], A_HUMANO[3], { n: 'Guardia', v: 0, f: (p) => { p.stance = true; } }];
  if (fam.slot === 'bow') {
    L.push({ n: 'Tensar y soltar', v: 0, f: (p, t) => { const k = t % 2.4; p.aiming = k < 1.6; p.draw = k < 1.2 ? k / 1.2 : k < 1.6 ? 1 : 0; } });
    L.push({ n: 'Tensado a tope', v: 0, f: (p) => { p.aiming = true; p.draw = 1; } });
  } else if (fam.slot === 'shield') {
    L.push({ n: 'Cubrirse', v: 0, f: (p) => { p.stance = true; p.shieldUpT = 1; } });
    L.push({ n: 'Golpes con escudo', v: 0, f: golpes(WEAPON_DEFS.espada_acero) });
  } else {
    L.push({ n: 'Combinación', v: 0, f: golpes(def) });
    L.push({ n: 'Golpe pesado', v: 0, f: golpes(def, true) });
  }
  return L;
}
const A_FAUNA = [
  { n: 'Reposo', v: 0, f: () => {} },
  { n: 'Paso', v: 1.2, f: () => {} },
  { n: 'Trote', v: 3.2, f: () => {} },
  { n: 'Galope', v: 7.5, f: () => {} },
  { n: 'Acecho', v: 0.7, f: (g) => { g.wind = 1; } },
  { n: 'Mordisco', v: 0, f: (g, t) => { const k = t % 1.2; g.wind = k < 0.4 ? k / 0.4 : 0; g.strike = k >= 0.4 && k < 0.7 ? Math.sin((k - 0.4) / 0.3 * Math.PI) : 0; } },
  { n: 'Salto de ataque', v: 0, f: (g, t) => { const k = t % 1.8; if (k < 0.5) { g.wind = k / 0.5; g.atk = { kind: 'leap', phase: 'wind' }; } else if (k < 0.94) { g.wind = 0; g.atk = { kind: 'leap', phase: 'strike', t: k - 0.5, dur: 0.44 }; } else g.atk = null; } },
  { n: 'Recibir golpe', v: 0, f: (g, t) => { const k = t % 1.2; g.hitT = k < 0.25 ? 0.25 - k : 0; g.flash = g.hitT > 0 ? 0.6 : 0; } },
  { n: 'Comer', v: 0, f: (g) => { g.posture = 'feed'; } },
  { n: 'Descansar', v: 0, f: (g) => { g.posture = 'rest'; } },
  { n: 'Muerte', v: 0, f: (g, t) => { g.dk = Math.min(1, t / 0.8); } },
];
const A_COFRE = [
  { n: 'Cerrado', v: 0, f: (c) => { c.objetivo = 0; } },
  { n: 'Abrir y cerrar', v: 0, f: (c, t) => { c.objetivo = (t % 3) < 1.5 ? -1.9 : 0; } },
  { n: 'Abierto', v: 0, f: (c) => { c.objetivo = -1.9; } },
];
const A_ORIGINAL = [
  { n: 'Quieto', v: 0, f: () => {} },
  { n: 'Girar', v: 0, f: () => { orb.auto = true; } },
];

/* ---------------------------------------------------------- montar cada vista */
async function montarActor(f, p) {
  const tk = S.token;
  await loadActors();
  if (tk !== S.token) throw new Error('cancelado');   // se eligió otro modelo mientras cargaba
  const a = buildActor('player', { makeWeapon, main07: true });   // como el protagonista de la partida (render3d._useActors)
  a.userData.isMain = true;
  a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  escenario.add(a);
  S.actor = a; S.p = p;
  const h = f.altura || 1.8;
  if (h <= 1.95) encuadrar(h, 3.6); else encuadrarGrande(h * 0.85, h * 0.7);   // las criaturas grandes van encorvadas
}
function armar(p, a, id) {
  const def = WEAPON_DEFS[id];
  const slot = FAMILIES[def?.family]?.slot;
  if (slot === 'bow') { p.weapon = 'bow'; p.weapons = ['bow']; p.bowId = id; setCharacterBow(a, makeWeapon, id); }
  else if (slot === 'spear') { p.weapon = 'spear'; p.weapons = ['spear']; p.spearId = id; montarLanza(a, id); }
  else if (slot === 'shield') {
    p.weapon = 'machete'; p.weapons = ['machete']; p.bladeId = 'espada_acero'; p.shieldId = id;
    setCharacterBlade(a, makeWeapon, 'espada_acero'); setCharacterShield(a, makeWeapon, id);
  } else { p.weapon = 'machete'; p.weapons = ['machete']; p.bladeId = id; setCharacterBlade(a, makeWeapon, id); }
}
function montarLanza(a, id) {
  const outer = a.userData.weapons?.spear;
  if (!outer) return;
  for (const c of [...outer.children]) outer.remove(c);
  outer.add(makeWeapon('spear', { spearId: id }));
}
// cuando baja el GLB de un arma, se vuelve a montar (como en la partida)
onExterno((id) => {
  if (!S.actor || !S.p) return;
  if ([S.p.bladeId, S.p.spearId, S.p.bowId, S.p.shieldId].includes(id)) armar(S.p, S.actor, S.ficha.arma || id);
  if (S.ficha?.arma === id) montarSuelta();
});
function montarSuelta() {
  if (S.armaSuelta) { S.armaSuelta.removeFromParent(); S.armaSuelta = null; }
  const id = S.ficha?.arma;
  if (!id || !S.suelta) return;
  const def = WEAPON_DEFS[id], slot = FAMILIES[def?.family]?.slot;
  const w = makeWeapon(slot === 'bow' ? 'bow' : slot === 'spear' ? 'spear' : slot === 'shield' ? 'shield' : 'machete', { bladeId: id, spearId: id, bowId: id, shieldId: id });
  // de pie, junto al personaje: hojas y hachas con la cabeza arriba; lanzas de pie; arcos y escudos de frente
  const g = new T.Group();
  g.add(w);
  // hojas y lanzas van a lo largo de −Z en makeWeapon: +90° en X las pone de pie con la punta arriba
  if (slot !== 'bow' && slot !== 'shield') w.rotation.x = Math.PI / 2;
  g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g);
  g.position.set(1.1, -box.min.y + 0.02, 0);
  w.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  escenario.add(g);
  S.armaSuelta = g;
}

async function montarOriginal(f) {
  const tk = S.token;
  const { scene: m } = await loader.loadAsync(f.original);
  if (tk !== S.token) { liberarObjeto(m); return; }
  const box = new T.Box3().setFromObject(m);
  const size = box.getSize(new T.Vector3());
  // talla de exhibición: lo bastante grande para verlo (Tripo normaliza a ~1 unidad)
  const alto = f.grupo === 'Armas' ? 1.2 : 1.8;
  const s = alto / Math.max(1e-3, size.y);
  m.scale.setScalar(s);
  const c = box.getCenter(new T.Vector3());
  m.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  let tris = 0;
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  escenario.add(m);
  S.original = m; S.tris = tris;
  S.medidas = { x: +(size.x).toFixed(3), y: +(size.y).toFixed(3), z: +(size.z).toFixed(3) };
  encuadrar(alto);
}

async function montarFauna(f) {
  const tk = S.token;
  const v = await wild05(f.especie || 'lobo', f.faunaT2 ? entradaT2(f.faunaT2) : null);
  if (tk !== S.token) { v.dispose(); return; }
  const holder = new T.Group();
  holder.add(v.obj);
  escenario.add(holder);
  S.fauna = v; S.faunaHolder = holder;
  S.gv = {};
  const h = f.cruz ? f.cruz * 1.25 : 1.0;
  encuadrarGrande(h, h * 2.2);
}

async function montarCofre() {
  const tk = S.token;
  const { scene } = await loader.loadAsync('models/tripo02/juego/cofre.glb');
  if (tk !== S.token) { liberarObjeto(scene); return; }
  const caja = scene.getObjectByName('Caja'), tapa = scene.getObjectByName('Tapa');
  const g = new T.Group();
  const pivot = new T.Group();
  pivot.position.copy(tapa.position);
  tapa.position.set(0, 0, 0);
  pivot.add(tapa);
  g.add(caja, pivot);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const box = new T.Box3().setFromObject(g);
  const s = 0.9 / Math.max(0.01, box.max.x - box.min.x);   // un cofre de 90 cm de ancho
  g.scale.setScalar(s);
  g.position.y = -box.min.y * s;
  escenario.add(g);
  S.cofre = g; S.lid = pivot; S.gv = { objetivo: 0 };
  encuadrar(0.8, 2.2);
}

// M13-B.6 · aves, libélula, serpiente y piezas estáticas (src/criaturasT2.js). Las del conjunto se ven juntas, en fila.
async function montarCriatura(f) {
  const tk = S.token;
  const ids = f.piezas || [f.archivo];
  const vs = await Promise.all(ids.map((id) => cargarCriaturaT2(id)));
  if (tk !== S.token) { for (const v of vs) v.dispose(); return; }
  S.criaturas = vs;
  let x = 0, alto = 0;
  const anchos = vs.map((v) => new T.Box3().setFromObject(v.obj).getSize(new T.Vector3()).x);
  const total = anchos.reduce((a, b) => a + b, 0) + 0.3 * (vs.length - 1);
  vs.forEach((v, i) => {
    v.obj.position.x = vs.length > 1 ? -total / 2 + x + anchos[i] / 2 : 0;
    x += anchos[i] + 0.3;
    escenario.add(v.obj);
    alto = Math.max(alto, v.alto || new T.Box3().setFromObject(v.obj).getSize(new T.Vector3()).y);
  });
  S.tris = vs.reduce((a, v) => a + v.tris, 0);
  const tipo = vs[0].tipo;
  const vuela = tipo === 'insecto' ? (CRIATURAS_T2[ids[0]].vuelo || 0) : 0;
  encuadrarGrande(alto + vuela, total);
}
function animsCriatura(f) {
  const id = (f.piezas || [f.archivo])[0];
  const tipo = CRIATURAS_T2[id]?.tipo || 'estatua';
  const L = tipo === 'estatua' ? null : ANIMS[tipo];
  return L ? L.map(([n, v]) => ({ n, v, f: () => {} })) : A_ORIGINAL;
}

/* ---------------------------------------------------------- elegir */
function animsDe(f) {
  if (f.vista === 'humano') return A_HUMANO;
  if (f.vista === 'arma') return animsArma(WEAPON_DEFS[f.arma]);
  if (f.vista === 'mochila') return [A_HUMANO[0], A_HUMANO[1], A_HUMANO[3], A_HUMANO[4], { n: 'Con arco y lanza a la espalda', v: 1.4, f: (p) => { p.moving = true; p.weapons = ['machete', 'bow', 'spear']; } }];
  if (f.vista === 'fauna') return A_FAUNA;
  if (f.vista === 'cofre') return A_COFRE;
  if (f.vista === 'criatura') return animsCriatura(f);
  return A_ORIGINAL;
}
export async function elegir(id) {
  const f = FICHAS.find((x) => x.id === id || x.archivo === id);
  if (!f) return false;
  limpiar();
  const tk = S.token;
  S.ficha = f; S.cargando = true; S.anims = animsDe(f);
  orb.yaw = 0.6; orb.pitch = 0.18; orb.auto = false;   // cada modelo empieza en el mismo ángulo
  pintarLista(); pintarFicha(); pintarAnims();
  try {
    if (f.vista === 'humano') {
      const p = pBase(f.personaje || 'mateo');
      if (f.armadura) p.armor = { torso: f.armadura };
      if (f.cuerpo) p.cuerpoT2 = f.cuerpo;   // M13-B.6: cuerpo de Tripo 02 sobre el esqueleto del actor
      await montarActor(f, p);
    } else if (f.vista === 'arma') {
      const p = pBase('mateo');
      await montarActor(f, p);
      armar(p, S.actor, f.arma);
      S.suelta = true; montarSuelta();
      orb.yaw = 0.9; encuadrar(1.8, 3.8);
    } else if (f.vista === 'mochila') {
      const p = pBase('mateo'); p.hasBackpack = true;
      await montarActor(f, p);
      orb.yaw = 2.6; encuadrar(1.8, 3.2);
    } else if (f.vista === 'fauna') await montarFauna(f);
    else if (f.vista === 'cofre') await montarCofre();
    else if (f.vista === 'criatura') await montarCriatura(f);
    else await montarOriginal(f);
    if (tk !== S.token) return false;
    animar(S.anims[0].n);
  } catch (e) {
    if (String(e?.message) === 'cancelado') return false;
    S.error = String(e?.message || e);
    console.warn('laboratorio', f.archivo, e);
  }
  S.cargando = false;
  history.replaceState(null, '', '?m=' + encodeURIComponent(f.archivo));
  pintarFicha();
  return true;
}
export function animar(n) {
  const a = (S.anims || []).find((x) => x.n === n);
  if (!a) return false;
  S.anim = a; S.tAnim = 0; orb.auto = false;
  if (S.fauna) S.faunaRestT = 0;
  pintarAnims();
  return true;
}

/* ---------------------------------------------------------- bucle */
const _v = new T.Vector3(), _f = new T.Vector3();
let last = performance.now(), fpsN = 0, fpsT = 0, fps = 0;
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fpsN++; fpsT += dt; if (fpsT >= 0.5) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
  const w = cv.clientWidth | 0, h = cv.clientHeight | 0;
  if (w && h && (R._w !== w || R._h !== h)) { R._w = w; R._h = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const t = (now - S.t0) / 1000;
  S.tAnim += dt;
  const A = S.anim;
  let v = 0;
  if (S.actor && S.p && A) {
    // el estado se rehace cada fotograma desde la base: nada se queda pegado de la animación anterior
    const p = S.p, keep = { weapon: p.weapon, weapons: p.weapons, bladeId: p.bladeId, spearId: p.spearId, bowId: p.bowId, shieldId: p.shieldId, armor: p.armor, personaje: p.personaje, hasBackpack: p.hasBackpack, cuerpoT2: p.cuerpoT2 };
    Object.assign(p, pBase(p.personaje), keep);
    A.f(p, S.tAnim, dt);
    v = A.v;
    p.speedNow = v; p.vx = 0;
    animarConElite(S.actor, p, t);
    if (p.weapon === 'bow') cuerdaArco(p);
  } else if (S.fauna && A) {
    const g = { posture: null, atk: null, hitT: 0, wind: 0, strike: 0, dk: 0, flash: 0 };
    A.f(g, S.tAnim, dt);
    v = A.v;
    const flash = (S._flash || (S._flash = new T.Color())).setRGB(g.flash, 0, 0);
    S.fauna.update(g, t, v * dt, g.wind, g.strike, g.dk, flash, 3, dt);
  } else if (S.cofre && A) {
    A.f(S.gv, S.tAnim, dt);
    S.lid.rotation.x += (S.gv.objetivo - S.lid.rotation.x) * Math.min(1, dt * 4);
  } else if (S.criaturas && A) {
    A.f(null, S.tAnim, dt);
    v = A.v;
    for (const c of S.criaturas) c.update(A.n, S.tAnim, dt);
  } else if (A) A.f(null, S.tAnim, dt);
  // cinta: las baldosas corren hacia atrás respecto a hacia dónde mira el modelo
  S.vel = v;
  if (v > 0) {
    cinta += v * dt;
    const dirZ = S.fauna ? -1 : 1;     // el actor mira a +Z; los animales de faunaOrganica, a −Z
    baldosa.offset.y = (-dirZ * cinta / TILE) % 1;
  }
  if (orb.auto) orb.yaw += dt * 0.4;
  const cp = Math.cos(orb.pitch);
  cam.position.set(Math.sin(orb.yaw) * cp * orb.dist, orb.ty + Math.sin(orb.pitch) * orb.dist, Math.cos(orb.yaw) * cp * orb.dist);
  cam.lookAt(0, orb.ty, 0);
  for (const o of escenario.children) o.visible = true;
  R.render(scene, cam);
  if ((S._hud = (S._hud || 0) + dt) > 0.25) { S._hud = 0; pintarMedidas(); }
}
// la cuerda a los dedos de la mano derecha y la flecha en la cuerda (como render3d._charBowString)
function cuerdaArco(p) {
  const u = S.actor.userData, inner = u.weapons?.bow?.userData.inner;
  if (!inner) return;
  S.actor.updateMatrixWorld(true);
  _f.set(0, -0.085, 0.015);
  u.armR.hand.localToWorld(_f);
  const nock = bowDraw(inner, p.draw, p.draw > 0.02 ? _f : null);
  const b = inner.userData.bowGroup;
  if (!b) return;
  if (!S.flecha) { S.flecha = makeDesignArrow('flecha_comun') || makeArrow(1); }
  if (S.flecha.parent !== b) b.add(S.flecha);
  S.flecha.visible = !!nock && p.draw > 0.04;
  if (S.flecha.visible) {
    S.flecha.position.copy(nock);
    _v.set(0, nock.y * 0.2, -0.04).sub(nock).normalize();
    S.flecha.quaternion.setFromUnitVectors(new T.Vector3(0, 0, -1), _v);
  }
}

/* ---------------------------------------------------------- interfaz */
const filtro = { estado: null, texto: '' };
function pintarLista() {
  const ul = $('#lista');
  const q = filtro.texto.trim().toLowerCase();
  let html = '';
  for (const g of GRUPOS) {
    const fs = FICHAS.filter((f) => f.grupo === g && (!filtro.estado || f.estado === filtro.estado) && (!q || (f.nombre + ' ' + f.archivo).toLowerCase().includes(q)));
    if (!fs.length) continue;
    html += `<li class="grupo">${g} <span>${fs.length}</span></li>`;
    for (const f of fs) html += `<li><button type="button" data-id="${f.id}" class="${S.ficha === f ? 'on' : ''}"><i class="e-${f.estado}" title="${ESTADOS[f.estado][0]}"></i>${f.nombre}<small>${f.lote === 1 ? 'lote 1 · ' : ''}${f.archivo}</small></button></li>`;
  }
  ul.innerHTML = html || '<li class="vacio">Nada con ese filtro</li>';
  ul.querySelectorAll('button[data-id]').forEach((b) => b.addEventListener('click', () => { elegir(b.dataset.id); document.body.classList.remove('lista-abierta'); }));
  const cuenta = (e) => FICHAS.filter((f) => f.estado === e).length;
  $('#resumen').innerHTML = Object.entries(ESTADOS).map(([k, [n]]) => `<button type="button" data-e="${k}" class="${filtro.estado === k ? 'on' : ''}"><i class="e-${k}"></i>${n} ${cuenta(k)}</button>`).join('');
  $('#resumen').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { filtro.estado = filtro.estado === b.dataset.e ? null : b.dataset.e; pintarLista(); }));
}
function pintarFicha() {
  const f = S.ficha, el = $('#ficha');
  if (!f) { el.innerHTML = ''; return; }
  const [en, ed] = ESTADOS[f.estado];
  let filas = '';
  const def = f.arma && WEAPON_DEFS[f.arma];
  if (def) {
    const fam = FAMILIES[def.family] || {};
    const st = def.stats || {};
    filas += `<tr><th>Familia</th><td>${fam.name || def.family}${fam.hands === 2 || (fam.slot === 'blade' && !oneHanded(def.id)) ? ' · dos manos' : ''}</td></tr>`;
    if (st.dmg) filas += `<tr><th>Daño</th><td>${st.dmg}</td></tr>`;
    if (st.speed) filas += `<tr><th>Velocidad</th><td>${st.speed}</td></tr>`;
    if (st.reach) filas += `<tr><th>Alcance</th><td>${st.reach}</td></tr>`;
    if (st.drawTime) filas += `<tr><th>Tensado</th><td>${st.drawTime} s · alcance ${st.range} m</td></tr>`;
    if (st.block) filas += `<tr><th>Bloqueo</th><td>${Math.round(st.block * 100)} % · coste ${st.cost}</td></tr>`;
    filas += `<tr><th>Peso</th><td>${def.weight} kg</td></tr>`;
    filas += `<tr><th>En el catálogo</th><td><code>${def.id}</code></td></tr>`;
  }
  if (f.especie) filas += `<tr><th>Especie</th><td><code>${f.especie}</code> (sustituye a la de siempre)</td></tr>`;
  if (S.tris) filas += `<tr><th>Triángulos</th><td>${Math.round(S.tris).toLocaleString('es')}</td></tr>`;
  if (S.medidas && S.original) filas += `<tr><th>Caja (Tripo)</th><td>${S.medidas.x} × ${S.medidas.y} × ${S.medidas.z}</td></tr>`;
  el.innerHTML = `<h2>${f.nombre}</h2>
    <p class="estado e-${f.estado}"><i class="e-${f.estado}"></i>${en} · <span>${ed}</span></p>
    <p>${f.nota}</p>
    <table>${filas}<tr><th>Archivo</th><td><code>${f.original}</code></td></tr></table>
    ${S.cargando ? '<p class="cargando">Cargando…</p>' : ''}${S.error ? `<p class="error">No se pudo cargar: ${S.error}</p>` : ''}
    ${f.vista === 'arma' ? `<label class="opt"><input type="checkbox" id="optSuelta" ${S.suelta ? 'checked' : ''}> Arma suelta al lado</label>` : ''}
    <label class="opt"><input type="checkbox" id="optMalla" ${S.malla ? 'checked' : ''}> Ver la malla (alambre)</label>`;
  $('#optSuelta')?.addEventListener('change', (e) => { S.suelta = e.target.checked; montarSuelta(); });
  $('#optMalla')?.addEventListener('change', (e) => { S.malla = e.target.checked; alambre(S.malla); });
}
function alambre(on) {
  escenario.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && 'wireframe' in m) m.wireframe = on;
  });
}
function pintarAnims() {
  const el = $('#anims');
  el.innerHTML = (S.anims || []).map((a) => `<button type="button" class="${S.anim === a ? 'on' : ''}">${a.n}</button>`).join('');
  el.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => animar(S.anims[i].n)));
}
function pintarMedidas() {
  const i = R.info.render;
  $('#medidas').textContent = `${fps.toFixed(0)} fps · ${i.calls} llamadas · ${(i.triangles / 1000).toFixed(1)} k triángulos${S.vel ? ` · suelo ${S.vel.toFixed(1)} m/s` : ''}`;
}
$('#buscar').addEventListener('input', (e) => { filtro.texto = e.target.value; pintarLista(); });
$('#botonLista').addEventListener('click', () => document.body.classList.toggle('lista-abierta'));
$('#botonFicha').addEventListener('click', () => document.body.classList.toggle('ficha-cerrada'));
$('#reencuadrar').addEventListener('click', reencuadrar);
$('#girar').addEventListener('click', () => { orb.auto = !orb.auto; });

/* ---------------------------------------------------------- arranque */
window.__lab = {
  fichas: FICHAS, elegir, animar,
  estado: () => ({
    ficha: S.ficha?.id, anim: S.anim?.n, anims: (S.anims || []).map((a) => a.n), cargando: S.cargando, error: S.error, tris: S.tris,
    actor: !!S.actor, fauna: !!S.fauna, original: !!S.original, cofre: !!S.cofre,
    armas: S.actor ? { blade: S.p?.bladeId, spear: S.p?.spearId, bow: S.p?.bowId, shield: S.p?.shieldId, glb: !!(S.p && EXTERNOS) } : null,
    calls: R.info.render.calls, fps: +fps.toFixed(1), memoria: { ...R.info.memory },
  }),
  orb, escena: escenario,
  cuerpo: () => (S.actor ? cuerpoTripo(S.actor) : null),
  // diagnóstico: dónde está cada arma del actor (visible, padre, hijos, posición en mundo)
  depurar: () => {
    const u = S.actor?.userData;
    if (!u) return null;
    const pos = (o) => { const v = new T.Vector3(); o.getWorldPosition(v); return v.toArray().map((x) => +x.toFixed(2)); };
    const W = Object.fromEntries(Object.entries(u.weapons || {}).map(([k, w]) => [k, { vis: w.visible, padre: w.parent?.name || w.parent?.type, hijos: w.children.length, pos: pos(w) }]));
    return { W, sockets: Object.keys(u.sockets || {}), p: { weapon: S.p.weapon, weapons: S.p.weapons, bladeId: S.p.bladeId } };
  },
};
calidadTripo('alto');   // banco de inspección: mallas y mapas enteros de los cuerpos
pintarLista();
frame();
const q = new URLSearchParams(location.search);
elegir(q.get('m') || 'Mateo');
