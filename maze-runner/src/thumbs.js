/* =============================================================
   Maze Runner — Miniaturas 3D de armas, escudos, arcos, bastones y
   armaduras (mochila, tiendas y tienda de desarrollo).

   Cada miniatura es el MISMO modelo que se ve en la mano o en el
   cuerpo (src/weaponmodels.js, src/gear3d.js armorShowcase), dibujado
   una vez en un lienzo pequeño aparte y guardado como imagen en
   memoria (no en el disco, no en la partida). Se hacen bajo demanda,
   unas pocas por fotograma, y el lienzo aparte se libera al acabar.

   API:
     thumbUrl(id)        → imagen ya hecha o null (y la encarga)
     thumbImg(id, icon)  → HTML de la miniatura (con el icono de reserva)
     onThumb(fn)         → aviso (id, url) cuando una queda lista
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { WEAPON_DEFS, FAMILIES } from './data/items.js';
import { makeWeapon } from './weaponmodels.js';
import { armorShowcase } from './gear3d.js';
import { ARMOR } from './camp.js';
import { EXTERNOS, onExterno } from './externos.js';

const SIZE = 128;
const cache = new Map();          // id → dataURL ('' si no hay modelo)
const queue = [];
const listeners = new Set();
let R = null, scene = null, cam = null, idleT = 0, raf = 0;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function onThumb(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Imagen hecha, o null mientras se prepara ('' = sin modelo: usar el icono). */
export function thumbUrl(id) {
  if (cache.has(id)) return cache.get(id);
  if (!queue.includes(id)) queue.push(id);
  if (!raf) raf = requestAnimationFrame(pump);
  return null;
}

/** HTML de la miniatura: la imagen si ya está; si no, el icono (se cambia solo). */
export function thumbImg(id, icon = '•') {
  const u = thumbUrl(id);
  return u ? `<img class="th" data-th="${esc(id)}" src="${u}" alt="">` : `<img class="th hidden" data-th="${esc(id)}" alt=""><i class="th-ic" data-thic="${esc(id)}">${icon}</i>`;
}

/** Pone en el documento las miniaturas que acaban de salir. */
function paint(id, url) {
  if (!url) return;
  for (const im of document.querySelectorAll(`img[data-th="${CSS.escape(id)}"]`)) { im.src = url; im.classList.remove('hidden'); }
  for (const ic of document.querySelectorAll(`[data-thic="${CSS.escape(id)}"]`)) ic.remove();
}

function setup() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  R.setPixelRatio(1);
  R.setSize(SIZE, SIZE, false);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.25;
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2a2f3a, 1.6));
  const k = new THREE.DirectionalLight(0xffffff, 2.6); k.position.set(2, 3, 4); scene.add(k);
  const r = new THREE.DirectionalLight(0x9fc4ff, 1.2); r.position.set(-3, 1, -2); scene.add(r);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
}

function release() {
  if (!R) return;
  try { R.dispose(); R.forceContextLoss(); } catch { /* nada */ }
  R = null; scene = null; cam = null;
}

/** Modelo suelto de una pieza del catálogo y su tipo de pose. */
function modelOf(id) {
  if (EXTERNOS.showcase[id]) { const o = EXTERNOS.showcase[id](); return o ? [o, 'armor'] : [null, '']; }   // M11
  const d = WEAPON_DEFS[id];
  if (d) {
    const slot = FAMILIES[d.family]?.slot;
    if (slot === 'blade') return [makeWeapon('machete', { bladeId: id }), 'long'];
    if (slot === 'spear') return [makeWeapon('spear', { spearId: id }), 'long'];
    if (slot === 'bow') return [makeWeapon('bow', { bowId: id }), 'long'];
    if (slot === 'shield') return [makeWeapon('shield', { shieldId: id }), 'flat'];
    return [null, ''];
  }
  if (ARMOR[id]) return [armorShowcase(id), 'armor'];
  return [null, ''];
}

const V = () => new THREE.Vector3();
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

/** Coloca el modelo: lo largo en diagonal, lo plano mirando a la cámara. */
function pose(obj, kind) {
  const holder = new THREE.Group(), pivot = new THREE.Group();
  pivot.add(obj); holder.add(pivot);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(V()), c = box.getCenter(V());
  if (kind === 'armor') {
    pivot.rotation.set(0.12, 0.5, 0);
  } else {
    const s = [size.x, size.y, size.z];
    const ord = [0, 1, 2].sort((a, b) => s[b] - s[a]);
    const L = ord[0], S = ord[2], M = ord[1];
    const sign = [c.x, c.y, c.z][L] < 0 ? -1 : 1;           // la punta hacia arriba
    const up = kind === 'long' ? new THREE.Vector3(0.7071, 0.7071, 0) : new THREE.Vector3(0, 1, 0);
    const cols = [V(), V(), V()];
    cols[L].copy(up).multiplyScalar(sign);
    cols[S].set(0, 0, 1);
    cols[M].crossVectors(cols[S], up);
    const m = new THREE.Matrix4().makeBasis(cols[0], cols[1], cols[2]);
    if (m.determinant() < 0) { cols[M].negate(); m.makeBasis(cols[0], cols[1], cols[2]); }
    pivot.quaternion.setFromRotationMatrix(m);
    // un poco de volumen: giro leve sobre el eje largo (o de lado, si es plano)
    holder.quaternion.setFromAxisAngle(kind === 'long' ? up : AX[1], kind === 'long' ? 0.42 : 0.38);
  }
  holder.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(holder), c2 = b2.getCenter(V()), s2 = b2.getSize(V());
  holder.position.sub(c2);
  return { holder, half: Math.max(s2.x, s2.y) * 0.54 || 0.5 };
}

function renderOne(id) {
  let url = '';
  try {
    const [obj, kind] = modelOf(id);
    if (obj) {
      if (!R) setup();
      const { holder, half } = pose(obj, kind);
      cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.updateProjectionMatrix();
      scene.add(holder);
      R.render(scene, cam);
      url = R.domElement.toDataURL('image/png');
      scene.remove(holder);
    }
  } catch (e) { console.warn('miniatura', id, e); url = ''; }
  cache.set(id, url);
  paint(id, url);
  for (const fn of listeners) { try { fn(id, url); } catch { /* nada */ } }
}

// M11: los modelos GLB que aún cargan esperan fuera de la cola; al quedar listos se dibujan
const waiting = new Set();
onExterno((id) => {
  if (!waiting.delete(id)) return;
  cache.delete(id);
  thumbUrl(id);
});
function pump() {
  raf = 0;
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 5) {
    const id = queue.shift();
    if (EXTERNOS.pending(id)) { waiting.add(id); continue; }
    renderOne(id);
    break; // Una lectura de GPU por fotograma.
  }
  if (queue.length) { raf = requestAnimationFrame(pump); return; }
  clearTimeout(idleT);
  idleT = setTimeout(() => { if (!queue.length) release(); }, 4000);
}
