/* =============================================================
   Maze Runner — Reparto de luces locales (M6A, complemento)

   Las luces dinámicas cuestan en cada píxel de cada material iluminado, y
   en three.js cambiar CUÁNTAS hay obliga a recompilar los sombreadores.
   Por eso:
   · La luz del jugador (farol o relleno de la linterna) es SIEMPRE la misma
     PointLight de antes (`flashFill`): el farol no añade ninguna luz.
   · Para compañeros y objetos luminosos hay un grupo FIJO de luces
     (LIGHT_POOL), el mismo en todos los perfiles: así cambiar de perfil (la
     calidad automática lo hace sola al empezar) no recompila nada. El perfil
     sólo decide cuántas se usan (LIGHT_BUDGET: bajo 0, el resto 1); las que
     sobran quedan a intensidad 0.
   · Cada fotograma se reparten entre las fuentes que piden luz: prioridad y,
     a igualdad, la más cercana a la cámara. Las demás no se quedan a oscuras
     del todo: su objeto brilla y dejan un halo cálido en el suelo (un disco
     aditivo, sin coste de iluminación).
   · Sin sombras: una luz puntual con sombras dibuja la escena seis veces.
   · Las intensidades entran y salen con suavidad (sin parpadeos al
     reasignar una luz de una fuente a otra).
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { LIGHT_BUDGET, LIGHT_POOL } from './data/lights.js';

const MAX_HALOS = 8;

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LightRig {
  /** f7c4: virtual = las luces del grupo no entran en la escena; las reparte
      Renderer._allocLights entre las ranuras físicas (ver render3d.js). */
  constructor(scene, { virtual = false } = {}) {
    this.scene = scene;
    this.pool = [];             // { light, key, k }
    this.budget = 0;
    this.fade = new Map();      // key → intensidad suavizada 0..1
    this.halos = [];
    this.stats = { sources: 0, lit: 0, halos: 0 };
    for (let i = 0; i < LIGHT_POOL; i++) {
      const light = new THREE.PointLight(0xffb468, 0, 9, 1.35);
      if (!virtual) scene.add(light);
      this.pool.push({ light, key: null });
    }
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this._haloMat = new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    for (let i = 0; i < MAX_HALOS; i++) {
      const m = new THREE.Mesh(geo, this._haloMat.clone());
      m.visible = false; m.renderOrder = 2; m.frustumCulled = false;
      scene.add(m);
      this.halos.push(m);
    }
  }

  /** Cuántas luces del grupo se usan según el perfil (bajo/medio/alto/ultra).
      Nunca añade ni quita luces de la escena: eso recompilaría todo. */
  setProfile(name) { this.budget = Math.min(this.pool.length, LIGHT_BUDGET[name] ?? 1); }

  /** `sources`: [{ key, x, y, z, color, intensity, range, decay, prio, floor }]
      (y = altura; x/z = plano del suelo, como en la escena). */
  update(sources, cam, floor, dt) {
    const k = Math.min(1, dt * 6);
    const live = new Set();
    const list = [];
    for (const s of sources) {
      if (s.floor != null && s.floor !== floor) continue;
      live.add(s.key);
      s.d = Math.hypot(s.x - cam.x, s.z - cam.z);
      list.push(s);
    }
    list.sort((a, b) => (b.prio - a.prio) || (a.d - b.d));
    // suavizado por fuente (las que se apagan se desvanecen)
    for (const s of list) this.fade.set(s.key, (this.fade.get(s.key) ?? 0) + (1 - (this.fade.get(s.key) ?? 0)) * k);
    for (const [key, v] of this.fade) if (!live.has(key)) { const nv = v - v * k; if (nv < 0.01) this.fade.delete(key); else this.fade.set(key, nv); }
    // luces dinámicas: a las primeras de la lista (sin mover una luz de
    // fuente si esa fuente sigue entre las elegidas)
    const chosen = list.slice(0, Math.min(this.pool.length, this.budget));
    const chosenKeys = new Set(chosen.map((s) => s.key));
    const free = this.pool.filter((p) => !p.key || !chosenKeys.has(p.key));
    for (const p of this.pool) if (p.key && !chosenKeys.has(p.key)) p.key = null;
    for (const s of chosen) {
      let slot = this.pool.find((p) => p.key === s.key);
      if (!slot) { slot = free.shift(); if (!slot) break; slot.key = s.key; }
      const L = slot.light;
      L.position.set(s.x, s.y, s.z);
      L.color.setHex(s.color);
      L.distance = s.range; L.decay = s.decay;
      L.intensity = s.intensity * (this.fade.get(s.key) ?? 0);
    }
    for (const p of this.pool) if (!p.key) p.light.intensity = 0;
    // halos en el suelo para las que no tienen luz dinámica
    let h = 0;
    for (const s of list) {
      if (chosenKeys.has(s.key) || h >= this.halos.length) continue;
      const m = this.halos[h++];
      const r = s.range * 0.55;
      m.visible = true;
      m.position.set(s.x, (s.ground ?? 0) + 0.03, s.z);
      m.scale.set(r * 2, 1, r * 2);
      m.material.color.setHex(s.color).multiplyScalar(0.32 * (this.fade.get(s.key) ?? 0));
    }
    for (let i = h; i < this.halos.length; i++) this.halos[i].visible = false;
    this.stats = { sources: list.length, lit: chosen.length, halos: h };
  }

  /** Apaga todo (cambio de nivel, título). */
  clear() {
    for (const p of this.pool) { p.light.intensity = 0; p.key = null; }
    for (const m of this.halos) m.visible = false;
    this.fade.clear();
  }
}
