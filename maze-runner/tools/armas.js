/* M5A · Banco de armas (herramienta de desarrollo; ver armas.html). */
import * as THREE from '../vendor/three.module.js';
import { loadActors, onActorsLoaded, buildActor, animateActor } from '../src/actor3d.js';
import { makeWeapon, bowDraw } from '../src/weaponmodels.js';
import { wristBend, updateSocket, offSocketCfg, buildStow } from '../src/grips.js';
import { WEAPON_GRIPS, gripFor, clearGripCache } from '../src/data/grips.js';
import { loadWeaponModels } from '../src/weapons3d.js';
import { MOVES } from '../src/combat.js';
import { movesKey } from '../src/data/items.js';
import { STRIDE } from '../src/gait.js';
import { setCharacterBlade, setCharacterBow, setCharacterShield } from '../src/character3d.js';

const Q = new URLSearchParams(location.search);
const S = {
  w: Q.get('w') || 'machete', kind: Q.get('kind') || 'player', blade: Q.get('blade') || '', bow: Q.get('bow') || '', shield: Q.get('shield') || '',
  st: Q.get('st') || 'walk', ph: +(Q.get('ph') ?? 0.25), atk: +(Q.get('atk') ?? 0),
  cam: Q.get('cam') || 'q34', bones: Q.get('bones') === '1', axes: Q.get('axes') === '1', clip: Q.get('clip') !== '0',
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a3038);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.05, 50);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3228, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(2.5, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x4a4f45, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(6, 12, 0x6a7a6a, 0x505a50); grid.position.y = 0.002; scene.add(grid);

let actor = null, skel = null;
const helpers = [];
const markers = new THREE.Group(); scene.add(markers);
window.bench = { ready: false, state: S, report: null, actor: () => actor };

/** Jugador de mentira con lo que animateActor lee. */
function fakePlayer() {
  const st = S.st;
  const v = { idle: 0, ready: 0, block: 0, draw: 0, tired: 1.2, walk: 1.4, jog: 3.4, sprint: 6.3, atk: 0 }[st] ?? 0;
  const p = {
    weapon: S.w, weapons: ['machete', 'spear', 'bow'], bladeId: S.blade || null, bowId: S.bow || null, shieldId: S.shield || null,
    speedNow: v, vx: 0, moving: v > 0, running: v > 4, body: 0, dir: 0, pitch: 0, health: 100, armor: {},
    hasBackpack: false, stance: st === 'ready' || st === 'block' || st === 'atk', moveRel: 0,
    gaitPhi: S.ph, draw: st === 'draw' ? Math.max(0.05, S.ph) : 0, tired: st === 'tired', blocking: st === 'block',
  };
  // M6A: cada familia de hoja con sus golpes (src/combat.js movesFor)
  const list = (p.weapon === 'machete' && MOVES[movesKey(p.bladeId || 'espada_machete_area')]) || MOVES[p.weapon];
  if (st === 'atk' && list) {
    const m = list[Math.min(list.length - 1, S.atk | 0)];
    p.atk = { move: m, t: S.ph * (m.wind + m.act + m.rec), id: 1 };
  }
  return p;
}

const CAMS = {
  front: [0, 1.15, 3.1], back: [0, 1.15, -3.1], left: [3.1, 1.15, 0], right: [-3.1, 1.15, 0],
  q34: [2.2, 1.35, 2.3], game: [0.55, 1.75, -2.7],
};
function placeCamera() {
  const c = CAMS[S.cam] || CAMS.q34;
  camera.position.set(...c);
  camera.lookAt(S.cam === 'game' ? new THREE.Vector3(0, 1.25, 3) : new THREE.Vector3(0, 1.0, 0));
}

function rebuild() {
  if (actor) { scene.remove(actor); actor = null; }
  for (const h of helpers) scene.remove(h); helpers.length = 0;
  actor = buildActor(S.kind, { makeWeapon });
  if (!actor) return;
  scene.add(actor);
  const u = actor.userData;
  if (S.blade) setCharacterBlade(actor, makeWeapon, S.blade);
  if (S.bow) setCharacterBow(actor, makeWeapon, S.bow);
  if (S.shield) setCharacterShield(actor, makeWeapon, S.shield);
  if (S.bones) { skel = new THREE.SkeletonHelper(u.root); helpers.push(skel); scene.add(skel); }
  if (S.axes) for (const a of [u.armR.hand, u.armL.hand]) { const ax = new THREE.AxesHelper(0.12); a.add(ax); }
  pose();
}

/** Volumen simplificado del cuerpo (cápsulas) para marcar intersecciones. */
function bodyCapsules(u) {
  const P = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const B = (n) => u.root.getObjectByName(n);
  const seg = (a, b, r, name) => ({ a: P(B(a)), b: P(B(b)), r, name });
  return [
    seg('pelvis', 'spine_03', 0.16, 'tronco'), seg('spine_03', 'neck_01', 0.15, 'pecho'), seg('neck_01', 'Head', 0.1, 'cuello'),
    seg('thigh_l', 'calf_l', 0.085, 'muslo izq.'), seg('calf_l', 'foot_l', 0.06, 'pierna izq.'),
    seg('thigh_r', 'calf_r', 0.085, 'muslo der.'), seg('calf_r', 'foot_r', 0.06, 'pierna der.'),
    seg('upperarm_l', 'lowerarm_l', 0.05, 'brazo izq.'), seg('lowerarm_l', 'hand_l', 0.042, 'antebrazo izq.'),
    seg('upperarm_r', 'lowerarm_r', 0.05, 'brazo der.'), seg('lowerarm_r', 'hand_r', 0.042, 'antebrazo der.'),
  ];
}
/** Puntos del arma visible: vértices reales (submuestreados) en mundo. */
const _pv = new THREE.Vector3();
function weaponPoints(u) {
  const out = [];
  // M6A: el escudo también se mide (va sujeto al antebrazo: el brazo no cuenta)
  const list = Object.entries(u.weapons);
  if (u.shield) list.push(['shield', u.shield]);
  for (const [k, w] of list) {
    if (!w.visible) continue;
    w.updateMatrixWorld(true);
    w.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const pos = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 120));
      for (let i = 0; i < pos.count; i += step) out.push({ p: _pv.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone(), name: k + ':' + (o.name || o.geometry.type) });
    });
  }
  return out;
}
const _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3();
function pointSegDist(p, a, b) {
  const ab = _s1.subVectors(b, a), t = Math.max(0, Math.min(1, _s2.subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq())));
  return _s2.copy(a).addScaledVector(ab, t).distanceTo(p);
}

function checkClipping(u) {
  markers.clear();
  const caps = bodyCapsules(u), pts = weaponPoints(u), worst = new Map();
  // la mano que empuña y el final de su antebrazo tocan el mango a propósito
  const hands = [u.armR.bones[2], u.armL.bones[2]].map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld));
  for (const q of pts) {
    const nearHand = Math.min(...hands.map((h) => h.distanceTo(q.p)));
    for (const c of caps) {
      if (nearHand < 0.13 && /brazo/.test(c.name)) continue;
      if (/^shield:/.test(q.name) && /brazo/.test(c.name)) continue;
      const pen = c.r - pointSegDist(q.p, c.a, c.b);
      if (pen <= 0.006) continue;
      const key = q.name + '|' + c.name;
      const prev = worst.get(key);
      if (!prev || pen > prev.pen) worst.set(key, { pen, at: q.p });
    }
  }
  const hits = [];
  for (const [key, v] of worst) {
    const [arma, cuerpo] = key.split('|');
    hits.push({ arma, cuerpo, cm: +(v.pen * 100).toFixed(1) });
    if (S.clip) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2040, depthTest: false })); m.position.copy(v.at); markers.add(m); }
  }
  return hits;
}

/** Medidas útiles del agarre: ángulo de la hoja, distancia mano-mango. */
function measures(u) {
  const out = {};
  for (const [k, w] of Object.entries(u.weapons)) {
    if (!w.visible) continue;
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(w.matrixWorld);   // hoja / punta / tiro (−Z del arma)
    out[k] = { hojaArriba: +(Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI).toFixed(0), adelante: +dir.z.toFixed(2), fuera: +(-dir.x).toFixed(2) };
  }
  return out;
}

function pose() {
  if (!actor) return;
  const u = actor.userData;
  const p = fakePlayer();
  // dos pasadas: la primera fija los pesos de la mezcla sin transición
  u._t = undefined;
  // 6C: el actor nace con un reloj aleatorio (autoT) para que los PNJ no vayan sincronizados;
  // el banco lo fija para que cada medida sea reproducible (antes daba 1,5–1,6 cm según el azar)
  u.autoT = 0;
  for (let i = 0; i < 8; i++) animateActor(actor, p, i * 0.1);
  actor.updateMatrixWorld(true);
  // la cuerda del arco va a los dedos de la mano que tensa (como render3d)
  if (p.weapon === 'bow') {
    const inner = u.weapons.bow.userData.inner;
    const fingers = new THREE.Vector3(0, -0.085, 0.015); u.armR.hand.localToWorld(fingers);
    bowDraw(inner, p.draw, p.draw > 0.02 ? fingers : null);
  }
  placeCamera();
  const hits = checkClipping(u);
  window.bench.report = { st: S.st, w: S.w, ph: S.ph, hits, medidas: measures(u), muneca: { der: wristBend(u.armR), izq: wristBend(u.armL) } };
  document.getElementById('tag').textContent = `${S.w}${S.blade ? ' · ' + S.blade : ''} · ${S.st} · fase ${S.ph} · ${S.cam}` + (hits.length ? `  · ⚠ ${hits.length} intersección(es)` : '');
  renderer.render(scene, camera);
}

/** Coste por fotograma de animateActor (ms de media en n pasadas) con el estado actual. */
window.bench.time = (n = 600) => {
  const p = fakePlayer(), u = actor.userData;
  u._t = undefined;
  for (let i = 0; i < 30; i++) animateActor(actor, p, i / 60);
  const t0 = performance.now();
  for (let i = 0; i < n; i++) { p.gaitPhi = (i / 40) % 1; animateActor(actor, p, (30 + i) / 60); }
  return (performance.now() - t0) / n;
};
window.bench.set = (o) => { Object.assign(S, o); rebuild(); return window.bench.report; };
window.bench.pose = (o) => { Object.assign(S, o); pose(); return window.bench.report; };

/* ---------------- edición en vivo de src/data/grips.js (no se guarda: se copia el JSON) */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepAssign(dst, src) {
  for (const [k, v] of Object.entries(src)) dst[k] = isObj(v) ? deepAssign(isObj(dst[k]) ? dst[k] : {}, v) : v;
  return dst;
}
/** Ajusta un arma o familia en caliente: bench.tune('machete', {socket:{tilt:0.3}, poses:{idle:{dir:[0,-1,0.5]}}}). */
window.bench.tune = (id, patch) => {
  WEAPON_GRIPS[id] = deepAssign(WEAPON_GRIPS[id] || { family: 'blade1h' }, patch);
  clearGripCache();
  const u = actor?.userData;
  if (u) for (const [slot, gid] of Object.entries(u.gripIds)) {
    const g = gripFor(gid), fr = (h) => (h === 'l' ? u.armL.frame : u.armR.frame);
    updateSocket(u.sockets[slot], fr(g.hand), g);
    if (u.offSockets[slot]) updateSocket(u.offSockets[slot], fr(g.hand === 'l' ? 'r' : 'l'), offSocketCfg(g));
    if (g.stow) u.stows[slot] = buildStow(u.root, g, u.stows[slot]);
  }
  pose();
  return window.bench.report;
};
const round = (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v);
/** JSON de los datos propios de un arma (para pegarlo en src/data/grips.js). */
window.bench.dump = (id) => JSON.stringify(WEAPON_GRIPS[id] || {}, round);
window.bench.full = (id) => JSON.stringify(gripFor(id), round);
function currentGripId() { const u = actor?.userData; const slot = S.w; return u?.gripIds?.[slot] || slot; }

/* ---------------- interfaz */
function ui() {
  const b = document.getElementById('body');
  const sel = (key, opts) => `<label>${key}<select data-k="${key}">${opts.map((o) => `<option ${o === String(S[key]) ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  b.innerHTML = sel('kind', ['player', 'player_f']) + sel('w', ['fists', 'machete', 'spear', 'bow']) + sel('blade', ['', 'espada_chapa', 'espada_machete_area', 'espada_aguijon', 'espada_brann', 'espada_cruel', 'daga_corredor', 'hacha_area', 'martillo_forja', 'hacha_doble'])
    + sel('st', ['idle', 'walk', 'jog', 'sprint', 'ready', 'atk', 'draw', 'block', 'tired'])
    + sel('cam', Object.keys(CAMS))
    + `<label>fase<input type=range min=0 max=1 step=0.01 value=${S.ph} data-k=ph></label>`
    + `<label>golpe<input type=range min=0 max=2 step=1 value=${S.atk} data-k=atk></label>`
    + `<label>huesos<input type=checkbox ${S.bones ? 'checked' : ''} data-k=bones></label>`
    + `<label>ejes de las manos<input type=checkbox ${S.axes ? 'checked' : ''} data-k=axes></label>`
    + `<label>ajuste (JSON, se suma a grips.js)<textarea id=tune rows=4 style="width:100%;font:11px monospace" placeholder='{"socket":{"tilt":0.3}}'></textarea></label>`
    + `<button id=apply>aplicar</button> <button id=copy>copiar datos del arma</button>`
    + `<div id=out></div>`;
  b.oninput = (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
    S[k] = v;
    if (['w', 'kind', 'blade', 'bones', 'axes'].includes(k)) rebuild(); else pose();
    document.getElementById('out').textContent = JSON.stringify(window.bench.report, null, 1);
  };
  document.getElementById('apply').onclick = () => {
    try { window.bench.tune(currentGripId(), JSON.parse(document.getElementById('tune').value || '{}')); document.getElementById('out').textContent = JSON.stringify(window.bench.report, null, 1); }
    catch (e) { document.getElementById('out').textContent = 'JSON no válido: ' + e.message; }
  };
  document.getElementById('copy').onclick = () => { const t = window.bench.full(currentGripId()); navigator.clipboard?.writeText(t); document.getElementById('out').textContent = t; };
  document.getElementById('head').onclick = () => document.getElementById('ui').classList.toggle('min');
}

addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); pose(); });
void STRIDE;
await Promise.all([loadActors(), loadWeaponModels().catch(() => null)]);
onActorsLoaded(() => { rebuild(); ui(); window.bench.ready = true; });
