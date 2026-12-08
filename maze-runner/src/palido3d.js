/* =============================================================
   Maze Runner — El Pálido (v19), modelo 3D esquelético

   models/palido.glb (tools/make-palido.py): «Forest Monster» de
   Čestmír Dammer (CDmir), CC0, sin la copa de árbol, con la joroba
   alisada, garras más largas y piel gris pálida nueva. 5 animaciones
   del autor: Idle, Walk, Attack, Melee_Hold, Dying.

   Misma interfaz que GrieverModel (root, variant, update, dispose) para
   que render3d lo trate igual. La IA está en entities.js (variante
   'palido' de Griever).
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';

const LIB = { ready: false, scene: null, clips: null, h: 1 };
let promise = null;
export function loadPalido() {
  if (promise) return promise;
  promise = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/palido.glb').then((g) => {
    LIB.scene = g.scene;
    LIB.clips = new Map(g.animations.map((a) => [a.name, a]));
    g.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g.scene, true);
    LIB.h = Math.max(0.01, b.max.y - b.min.y); LIB.y0 = b.min.y;
    g.scene.traverse((m) => {
      if (!m.isMesh) return;
      const mt = m.material;
      // la textura es clara (para verse en la oscuridad): bajo el sol del
      // Laberinto se quema a blanco, así que se apaga el color base
      mt.color.setRGB(0.52, 0.46, 0.42);
      mt.roughness = 0.68; mt.metalness = 0;
      // piel húmeda: un brillo frío muy leve con la linterna
      mt.envMapIntensity = 0.6;
    });
    LIB.ready = true;
    return LIB;
  }).catch((e) => { console.warn('palido.glb', e); });
  return promise;
}

const HEIGHT = 2.15;   // encorvado; erguido pasaría de 2.6 m

export class PalidoModel {
  constructor() {
    this.variant = 'palido';
    this.root = new THREE.Group();
    this.root.name = 'palido';
    this.o = null; this.mixer = null; this.cur = null; this.meshes = [];
    this.heading = 0; this.prev = null; this.speed = 0; this.shadow = true;
    loadPalido();
  }

  _build() {
    const o = skClone(LIB.scene);
    const s = HEIGHT / LIB.h;
    o.scale.setScalar(s);
    o.position.y = -LIB.y0 * s;
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      m.material = m.material.clone();   // destello rojo propio al recibir golpe
      this.meshes.push(m);
    });
    this.o = o;
    this.root.add(o);
    this.mixer = new THREE.AnimationMixer(o);
  }

  _play(name, fade = 0.25, once = false) {
    const c = LIB.clips.get(name);
    if (!c) return null;
    const a = this.mixer.clipAction(c);
    if (this.cur === a) return a;
    a.reset();
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    a.play();
    if (this.cur) this.cur.crossFadeTo(a, fade, false);
    this.cur = a;
    return a;
  }

  /** seen: si está dentro de la cámara (si no, ni se anima ni se dibuja). */
  update(gv, t, dt, seen = true, camDist = 0) {
    if (!LIB.ready) return;
    if (!this.o) this._build();
    // rumbo: hacia donde ataca o hacia donde se mueve
    if (this.prev) {
      const dx = gv.x - this.prev.x, dy = gv.y - this.prev.y, sp = Math.hypot(dx, dy);
      let want = null;
      if (gv.atk) want = Math.atan2(gv.atk.dy, gv.atk.dx);
      else if (sp > 1e-3) want = Math.atan2(dy, dx);
      else if (gv.lurking && gv.fx !== undefined) want = Math.atan2(gv.fy, gv.fx);
      if (want !== null) {
        let dd = want - this.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        this.heading += dd * Math.min(1, dt * (gv.atk ? 14 : 7));
      }
      const v = sp / Math.max(dt, 1e-3);
      this.speed += (v - this.speed) * Math.min(1, dt * 8);
    } else this.prev = { x: 0, y: 0 };
    this.prev.x = gv.x; this.prev.y = gv.y;
    this.root.position.set(gv.x, gv.jumpH || 0, gv.y);
    this.root.rotation.y = Math.PI / 2 - this.heading;   // el modelo mira a +Z

    // animación según lo que hace
    const a = gv.atk;
    if (gv.dead) this._play('Dying', 0.15, true);
    else if (a && a.phase === 'wind') { const ac = this._play('Melee_Hold', 0.12); if (ac) ac.timeScale = 1.6; }
    else if (a) { const ac = this._play('Attack', 0.08, true); if (ac) ac.timeScale = a.kind === 'lunge' ? 1.5 : 1.9; }
    else if (gv.stun > 0 || gv.fleeT > 0 && gv.lightFlee) { const ac = this._play('Melee_Hold', 0.15); if (ac) ac.timeScale = 0.6; }
    else if (this.speed > 0.35) { const ac = this._play('Walk', 0.25); if (ac) ac.timeScale = Math.min(2.6, Math.max(0.7, this.speed / 2.3)); }
    else if (gv.lurking) { const ac = this._play('Melee_Hold', 0.5); if (ac) ac.timeScale = 0.35; }   // agazapado
    else { const ac = this._play('Idle', 0.4); if (ac) ac.timeScale = 1; }

    // golpe recibido: destello rojizo; muerto: se hunde en el suelo al final
    const hit = Math.max(0, gv.hitT || 0) / 0.25;
    for (const m of this.meshes) m.material.emissive.setRGB(0.5 * hit, 0.06 * hit, 0.04 * hit);
    if (gv.dead && gv.deadT > 1.6) this.root.position.y -= (gv.deadT - 1.6) * 0.6;

    const vis = seen || camDist < 7;
    this.o.visible = vis;
    const sh = camDist < 26;
    if (sh !== this.shadow) { this.shadow = sh; for (const m of this.meshes) m.castShadow = sh; }
    if (vis) this.mixer.update(dt);
  }

  dispose() {
    this.mixer?.stopAllAction();
    for (const m of this.meshes) { m.material.dispose(); m.skeleton?.dispose(); } // v20: textura de huesos
  }
}
