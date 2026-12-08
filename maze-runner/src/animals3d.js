/* =============================================================
   Maze Runner — Ganado del Área (v18)

   Dos vacas y un burro (Quaternius, "Ultimate Animated Animals", CC0;
   models/animals.glb, ver tools/make-animals.mjs) pastan en un rincón
   tranquilo de la pradera, como el ganado que sube en la Caja en la
   película. Sólo decoración: no chocan ni influyen en el juego.

   - El sitio se elige al construir el nivel, lejos de la Caja, la
     fogata, las chozas, los puestos y el bosque (no cambia el mapa).
   - Cada animal alterna pastar, comer, mirar y andar unos pasos; si el
     corredor se acerca mucho, se aparta al trote.
   - Sólo se anima si está en pantalla y a menos de 70 u.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';
import { mulberry32 } from './rng.js';
import { T, BIOME } from './world.js';

const LIB = { ready: false };
let promise = null;
export function loadAnimals() {
  if (promise) return promise;
  promise = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/animals.glb').then((g) => {
    for (const c of g.scene.children) LIB[c.name] = c;
    LIB.clips = new Map(g.animations.map((a) => [a.name, a]));
    LIB.ready = true;
    return LIB;
  });
  return promise;
}

/** Busca un claro de pradera para el ganado (sin tocar el mapa). */
function pickPasture(world) {
  const d = world.decor; if (!d) return null;
  const W = world.W, H = world.H, g = world.grid[0], bio = world.biome[0];
  const box = d.box, bx = box.x0 + box.size / 2, by = box.y0 + box.size / 2;
  const obstacles = [];
  for (const h of d.huts || []) obstacles.push([h.x0 + h.w / 2, h.y0 + h.h / 2, Math.max(h.w, h.h) / 2 + 4]);
  for (const s of d.stalls || []) obstacles.push([s.x, s.y, 6]);
  if (d.campfire) obstacles.push([d.campfire.x, d.campfire.y, 12]);
  if (d.garden) obstacles.push([d.garden.x0 + d.garden.w / 2, d.garden.y0 + d.garden.h / 2, 8]);
  obstacles.push([bx, by, 16]);
  const f = d.forest;
  let best = null, bestS = -Infinity;
  for (let y = 4; y < H - 4; y += 2) {
    for (let x = 4; x < W - 4; x += 2) {
      if (bio[y * W + x] !== BIOME.GLADE || g[y * W + x] !== T.FLOOR) continue;
      if (f && x >= f.x0 - 3 && x < f.x0 + f.w + 3 && y >= f.y0 - 3 && y < f.y0 + f.h + 3) continue;
      // margen libre alrededor (muros, árboles, chozas)
      let ok = true;
      for (let yy = y - 5; yy <= y + 5 && ok; yy++) for (let xx = x - 5; xx <= x + 5; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || g[yy * W + xx] !== T.FLOOR) { ok = false; break; }
      }
      if (!ok) continue;
      let s = 1e9;
      for (const [ox, oy, r] of obstacles) s = Math.min(s, Math.hypot(x - ox, y - oy) - r);
      if (s < 0) continue;
      s = Math.min(s, 14) - Math.hypot(x - bx, y - by) * 0.02;   // tranquilo, pero no en el quinto pino
      if (s > bestS) { bestS = s; best = { x: x + 0.5, y: y + 0.5 }; }
    }
  }
  return best;
}

export class Herd {
  constructor(world, parent) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'herd';
    parent.add(this.group);
    this.animals = [];
    this.home = pickPasture(world);
    this.built = false;
    this.rnd = mulberry32((world.seed ^ 0xc0ffee) >>> 0);
  }

  _build() {
    this.built = true;
    if (!this.home) return;
    const kinds = ['Cow', 'Cow', 'Donkey'];
    kinds.forEach((k, i) => {
      const src = LIB[k]; if (!src) return;
      const o = skClone(src);
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
        // colores planos del pack → un punto más mate y terroso
        if (m.material && !m.material.userData.mz) { m.material = m.material.clone(); m.material.userData.mz = true; m.material.roughness = 0.9; m.material.metalness = 0;
          const hsl = {}; m.material.color.getHSL(hsl); m.material.color.setHSL(hsl.h, hsl.s * 0.72, hsl.l * 0.9); } } });
      o.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(o, true);
      const s = (k === 'Cow' ? 1.45 : 1.3) / Math.max(0.01, box.max.y - box.min.y);
      o.scale.setScalar(s);
      const a = this.rnd() * Math.PI * 2, r = 1.5 + this.rnd() * 3;
      const an = { o, kind: k, x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r, dir: this.rnd() * 6.28,
        mixer: new THREE.AnimationMixer(o), cur: null, meshes: [], shadow: true, state: 'eat', t: 2 + this.rnd() * 6, tx: 0, ty: 0, speed: 0, seed: i };
      o.traverse((m) => { if (m.isMesh) an.meshes.push(m); });
      o.position.set(an.x, 0, an.y);
      this.group.add(o);
      this.animals.push(an);
      this._play(an, 'Eating', 0);
    });
  }

  _play(an, clip, fade = 0.4) {
    const c = LIB.clips.get(an.kind + '_' + clip);
    if (!c) return;
    const a = an.mixer.clipAction(c);
    if (an.cur === a) return;
    a.reset().play();
    if (an.cur) an.cur.crossFadeTo(a, fade, false);
    else a.time = this.rnd() * c.duration;
    an.cur = a;
  }

  update(dt, player, cam, seenFn) {
    if (!LIB.ready) return;
    if (!this.built) this._build();
    const H = this.home; if (!H) return;
    for (const an of this.animals) {
      // ¿cerca y a la vista? (si no, ni se piensa ni se anima)
      const dc = Math.hypot(an.x - cam.x, an.y - cam.z);
      const vis = dc < 60;   // más lejos, entre la niebla, no se distinguen
      an.o.visible = vis;
      if (!vis) continue;
      const sh = dc < 28;   // sombra sólo de cerca
      if (sh !== an.shadow) { an.shadow = sh; for (const m of an.meshes) m.castShadow = sh; }
      const dp = player ? Math.hypot(an.x - player.x, an.y - player.y) : 99;
      // el corredor se acerca demasiado: se aparta al trote
      if (dp < 2.6 && an.state !== 'flee') {
        an.state = 'flee'; an.t = 1.6;
        const ang = Math.atan2(an.y - player.y, an.x - player.x) + (this.rnd() - 0.5) * 0.6;
        an.tx = an.x + Math.cos(ang) * 5; an.ty = an.y + Math.sin(ang) * 5;
      }
      an.t -= dt;
      if (an.t <= 0) {
        const r = this.rnd();
        if (r < 0.4) { an.state = 'walk'; an.t = 6; const a = this.rnd() * 6.28, d = 1 + this.rnd() * 5;
          an.tx = H.x + Math.cos(a) * d; an.ty = H.y + Math.sin(a) * d; }
        else if (r < 0.8) { an.state = 'eat'; an.t = 4 + this.rnd() * 8; }
        else { an.state = 'idle'; an.t = 2 + this.rnd() * 4; }
      }
      let speed = 0;
      if (an.state === 'walk' || an.state === 'flee') {
        const dx = an.tx - an.x, dy = an.ty - an.y, d = Math.hypot(dx, dy);
        if (d < 0.25) { an.state = 'eat'; an.t = 3 + this.rnd() * 6; }
        else {
          speed = an.state === 'flee' ? 2.6 : 0.9;
          const want = Math.atan2(dy, dx);
          let dd = want - an.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
          an.dir += dd * Math.min(1, dt * 3);
          const k = Math.max(0, Math.cos(dd));
          an.x += Math.cos(an.dir) * speed * k * dt; an.y += Math.sin(an.dir) * speed * k * dt;
          // no salir del prado ni meterse en muros/chozas
          const g = this.world.grid[0], W = this.world.W;
          if (g[Math.floor(an.y) * W + Math.floor(an.x)] !== T.FLOOR || Math.hypot(an.x - H.x, an.y - H.y) > 9) {
            an.x -= Math.cos(an.dir) * speed * k * dt; an.y -= Math.sin(an.dir) * speed * k * dt;
            an.state = 'idle'; an.t = 1;
          }
        }
      }
      this._play(an, speed > 2 ? 'Gallop' : speed > 0 ? 'Walk' : an.state === 'eat' ? 'Eating' : (an.seed % 2 ? 'Idle_Headlow' : 'Idle'));
      an.o.position.set(an.x, 0, an.y);
      an.o.rotation.y = -an.dir + Math.PI / 2;
      const seen = !seenFn || seenFn(an.x, an.y);
      an.o.visible = seen || dc < 8;   // fuera de cámara no se dibuja
      if (dc < 70 && seen) an.mixer.update(dt);
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const an of this.animals) an.mixer.stopAllAction();
    // v20: cada animal clonado tiene su esqueleto (y su textura de huesos en la GPU)
    const sk = new Set();
    this.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) sk.add(o.skeleton); });
    for (const s of sk) s.dispose();
  }
}
