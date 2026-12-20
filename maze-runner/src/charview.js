/* =============================================================
   Maze Runner — Visor de personaje (Misión 12, «Nueva partida»)

   Muestra al personaje elegido (Mateo o Iria, src/tripo01.js PERSONAJES)
   de cuerpo entero, con el MISMO esqueleto, clips y piel que en la
   partida: respira y se mueve en reposo (animateActor). Se gira 360°
   arrastrando y se acerca pellizcando o con la rueda. Luz de estudio
   (llave cálida, contraluz frío, relleno del cielo) y un suelo que lo
   asienta.

   Coste: un WebGLRenderer propio SÓLO mientras el panel está abierto
   (como las miniaturas de la mochila); al cerrarlo se libera todo
   (contexto, cuerpo, plantillas) y no queda nada en memoria.
   ============================================================= */
import * as T from '../vendor/three.module.js';
import { loadActors, buildActor, animateActor } from './actor3d.js';
import { antesTripo, despuesTripo, soltarTripo, PERSONAJES } from './tripo01.js';

export class CharView {
  constructor(canvas) {
    this.cv = canvas;
    this.id = PERSONAJES[0].id;
    this.yaw = -0.35; this.dist = 3.3; this.auto = true;
    this.p = { x: 0, y: 0, z: 0, dir: Math.PI / 2, body: Math.PI / 2, floor: 0, weapon: null, weapons: [], armor: {}, health: 100, maxHealth: 100, stamina: 100, maxStamina: 100, personaje: this.id };
    this._raf = 0;
    this._bind();
  }

  /** Muestra a un personaje (id de PERSONAJES). */
  set(id) {
    if (!PERSONAJES.some((x) => x.id === id)) return;
    this.id = id; this.p.personaje = id;
    this.loading = true;
  }

  open() {
    if (this.r) return;
    if (this.cv._lost) {   // un lienzo cuyo contexto se soltó no admite otro: se cambia por uno nuevo
      const n = this.cv.cloneNode(false);
      this.cv.replaceWith(n); this.cv = n; this._bind();
    }
    const r = this.r = new T.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true, powerPreference: 'low-power' });
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1, 0.1, 40);
    s.add(new T.HemisphereLight(0xc9d8ff, 0x3a2a1c, 0.95));
    const key = new T.DirectionalLight(0xffe2b8, 2.3);
    key.position.set(2.2, 3.4, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 2.2, bottom: -0.2, near: 0.5, far: 9 });
    key.shadow.bias = -0.0004;
    s.add(key);
    const rim = new T.DirectionalLight(0x8fb6ff, 1.7);
    rim.position.set(-2.4, 2.6, -2.8);
    s.add(rim);
    const fill = new T.PointLight(0xffb070, 0.8, 6);
    fill.position.set(-1.4, 0.6, 1.6);
    s.add(fill);
    // suelo: un disco de piedra oscura que se funde con el fondo
    const g = document.createElement('canvas'); g.width = g.height = 128;
    const c = g.getContext('2d'), grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(60,52,44,0.95)'); grd.addColorStop(0.6, 'rgba(36,30,26,0.75)'); grd.addColorStop(1, 'rgba(20,16,14,0)');
    c.fillStyle = grd; c.fillRect(0, 0, 128, 128);
    this._floorTex = new T.CanvasTexture(g);
    this._floorTex.colorSpace = T.SRGBColorSpace;
    const floor = new T.Mesh(new T.CircleGeometry(1.6, 48), new T.MeshStandardMaterial({ map: this._floorTex, transparent: true, roughness: 0.95, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    s.add(floor);
    const shadow = new T.Mesh(new T.CircleGeometry(1.2, 48), new T.ShadowMaterial({ opacity: 0.45 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.receiveShadow = true;
    s.add(shadow);
    this._extra = [floor, shadow];
    this.loading = true;
    loadActors().then(() => {
      if (!this.r) return;
      const a = this.actor = buildActor('player', {});
      if (!a) return;
      a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      s.add(a);
    }).catch((e) => console.warn('Visor de personaje: sin modelos', e));
    this.t0 = performance.now();
    const loop = () => { this._raf = requestAnimationFrame(loop); this._frame(); };
    loop();
  }

  _frame() {
    const r = this.r;
    if (!r) return;
    const w = this.cv.clientWidth | 0, h = this.cv.clientHeight | 0;
    if (!w || !h) return;
    if (this._w !== w || this._h !== h) { this._w = w; this._h = h; r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    const t = (performance.now() - this.t0) / 1000;
    const dt = Math.min(0.05, t - (this._t ?? t)); this._t = t;
    if (this.auto) this.yaw += dt * 0.25;
    const a = this.actor;
    if (a) {
      a.rotation.y = this.yaw;
      antesTripo(a);
      animateActor(a, this.p, t);
      despuesTripo(a, this.p);
      const S = a.userData.tripo;
      this.loading = !S?.cuerpo || S.k?.split('-')[0].toLowerCase() !== this.id;
    }
    // cámara: de cuerpo entero (lejos) a medio cuerpo (cerca)
    const k = (this.dist - 1.4) / (4.2 - 1.4);
    const ty = 0.95 + (1 - k) * 0.6;
    this.cam.position.set(0, ty + 0.12, this.dist);
    this.cam.lookAt(0, ty, 0);
    r.render(this.scene, this.cam);
    this.cv.classList.toggle('loading', !!this.loading);
  }

  _bind() {
    const cv = this.cv, pts = new Map();
    // con el juego girado (móvil sujeto en vertical) el «horizontal» de la pantalla es el eje Y del dedo
    const hx = (e) => (document.documentElement.classList.contains('force-land') ? e.clientY : e.clientX);
    let d0 = 0, z0 = 0, lx = 0;
    cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); lx = hx(e); this.auto = false; try { cv.setPointerCapture(e.pointerId); } catch { /* ignorar */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); z0 = this.dist; } });
    cv.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, e);
      if (pts.size === 2 && d0 > 0) { const [a, b] = [...pts.values()]; this._zoom(z0 * d0 / Math.max(10, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))); return; }
      if (pts.size === 1) { const x = hx(e); this.yaw += (x - lx) * 0.012; lx = x; }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.auto = false; this._zoom(this.dist * (e.deltaY > 0 ? 1.08 : 0.92)); }, { passive: false });
  }
  _zoom(d) { this.dist = Math.max(1.4, Math.min(4.2, d)); }

  /** Al cerrar el panel: se libera todo (contexto WebGL, cuerpo y plantillas). */
  close() {
    cancelAnimationFrame(this._raf); this._raf = 0;
    if (this.actor) { soltarTripo(this.actor); this.scene?.remove(this.actor); this.actor = null; }
    for (const m of this._extra || []) { m.geometry.dispose(); m.material.dispose(); }
    this._floorTex?.dispose();
    if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; this.cv._lost = true; }
    this.scene = null; this._w = this._h = 0;
  }
}
