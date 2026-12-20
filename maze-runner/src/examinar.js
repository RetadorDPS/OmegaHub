/* =============================================================
   Maze Runner — Examinar el equipo (M11)

   Mochila → «👁 Examinar». La cámara deja de seguir al corredor y gira
   libremente a su alrededor para ver de cerca armas y armaduras:
     · arrastrar: girar alrededor (y subir o bajar la mirada)
     · pellizcar o rueda: acercar y alejar (0,55 – 4,5 m)
     · Cabeza / Cuerpo / Arma: a qué se mira
     · ⟲: giro automático lento
   Mientras se examina, la capa recoge todos los toques: el corredor se
   queda quieto (no se mueve ni ataca sin querer). ✕ o Escape para salir.
   Sólo cambia la cámara: no pausa, no guarda nada, no toca la partida.
   ============================================================= */

const FOCUS = { cabeza: 1.62, cuerpo: 1.12, arma: null };
let layer = null;

export function examinando(game) { return !!game?.renderer?.inspect; }

export function abrirExamen(game) {
  const R = game.renderer, p = game.player;
  if (!R || !p || R.inspect) return;
  // de frente, un poco por encima del pecho
  R.inspect = { yaw: p.dir, pitch: 0.12, dist: 2.2, focus: 'cuerpo', auto: false, y: null };
  layer = document.createElement('div');
  layer.id = 'examen';
  layer.innerHTML = `<div class="ex-bar">
      <button type="button" data-f="cabeza">Cabeza</button><button type="button" data-f="cuerpo" class="on">Cuerpo</button><button type="button" data-f="arma">Arma</button>
      <button type="button" data-a="auto" title="Giro automático">⟲</button><button type="button" data-a="mas" title="Acercar">＋</button><button type="button" data-a="menos" title="Alejar">－</button>
      <button type="button" data-a="salir" class="ex-x" title="Salir (Esc)">✕</button></div>
    <div class="ex-tip">Arrastra para girar · pellizca o rueda para acercar</div>`;
  document.body.appendChild(layer);
  const I = R.inspect;
  const clampD = () => { I.dist = Math.max(0.55, Math.min(4.5, I.dist)); };
  layer.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    I.focus = b.dataset.f;
    if (I.focus === 'cabeza') I.dist = Math.min(I.dist, 1.1);
    if (I.focus === 'arma') I.dist = Math.min(I.dist, 1.4);
    layer.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  layer.querySelector('[data-a="auto"]').addEventListener('click', (e) => { e.stopPropagation(); I.auto = !I.auto; e.currentTarget.classList.toggle('on', I.auto); });
  layer.querySelector('[data-a="mas"]').addEventListener('click', (e) => { e.stopPropagation(); I.dist *= 0.8; clampD(); });
  layer.querySelector('[data-a="menos"]').addEventListener('click', (e) => { e.stopPropagation(); I.dist *= 1.25; clampD(); });
  layer.querySelector('[data-a="salir"]').addEventListener('click', (e) => { e.stopPropagation(); cerrarExamen(game); });
  // gestos: un dedo gira, dos dedos acercan
  const pts = new Map();
  let pinch0 = 0, dist0 = 0;
  layer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.ex-bar')) return;
    layer.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = I.dist; }
    I.auto = false; layer.querySelector('[data-a="auto"]').classList.remove('on');
  });
  layer.addEventListener('pointermove', (e) => {
    const q = pts.get(e.pointerId);
    if (!q) return;
    if (pts.size === 1) {
      I.yaw -= (e.clientX - q.x) * 0.008;
      I.pitch = Math.max(-0.5, Math.min(1.1, I.pitch + (e.clientY - q.y) * 0.006));
    }
    q.x = e.clientX; q.y = e.clientY;
    if (pts.size === 2 && pinch0 > 0) { const [a, b] = [...pts.values()]; I.dist = dist0 * pinch0 / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); clampD(); }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', (e) => { e.preventDefault(); I.dist *= Math.exp(e.deltaY * 0.0012); clampD(); }, { passive: false });
  layer._key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrarExamen(game); } };
  window.addEventListener('keydown', layer._key, true);
  if (game.input) game.input.frozen = true;
}

export function cerrarExamen(game) {
  const R = game?.renderer;
  if (R) { R.inspect = null; R._camPos = null; R._camD = undefined; }
  if (layer) { window.removeEventListener('keydown', layer._key, true); layer.remove(); layer = null; }
  if (game?.input) game.input.frozen = false;
}

/** Cámara de examen (la llama render3d al final de _updateCamera). */
export function camaraExamen(R, p, dt, THREE) {
  const I = R.inspect, g = R.charGroup;
  if (I.auto) I.yaw += dt * 0.45;
  let fy = FOCUS[I.focus];
  let fx = p.x, fz = p.y;
  const base = (p.z || 0);
  if (I.focus === 'arma') {
    // M13-B.2: el arma que se lleva en la mano (hoja, lanza o arco); con hoja y escudo, la hoja
    const W = g?.userData.weapons || {};
    const w = W[p.weapon === 'bow' ? 'bow' : p.weapon === 'spear' ? 'spear' : 'machete'] || W.machete;
    const v = R._exV || (R._exV = new THREE.Vector3());
    if (w && w.children.length) {
      w.updateWorldMatrix(true, true);
      new THREE.Box3().setFromObject(w).getCenter(v);
      fx = v.x; fz = v.z; fy = v.y - base;
    } else fy = 1.0;
  }
  // el foco se mueve con suavidad (al cambiar de cabeza a arma no da un salto)
  const tgt = R._exT || (R._exT = new THREE.Vector3(fx, base + fy, fz));
  const k = Math.min(1, dt * 6);
  tgt.x += (fx - tgt.x) * k; tgt.y += (base + fy - tgt.y) * k; tgt.z += (fz - tgt.z) * k;
  const cp = Math.cos(I.pitch);
  const cam = R.camera;
  cam.position.set(tgt.x + Math.cos(I.yaw) * cp * I.dist, Math.max(base + 0.12, tgt.y + Math.sin(I.pitch) * I.dist), tgt.z + Math.sin(I.yaw) * cp * I.dist);
  cam.lookAt(tgt);
  if (Math.abs(cam.fov - 50) > 0.01) { cam.fov = 50; cam.updateProjectionMatrix(); }
  if (g) g.visible = true;
}
