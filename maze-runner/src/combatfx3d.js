/* =============================================================
   Maze Runner — Señales de combate en 3D (Misión 7A)

   · Aviso de ataque: mientras una criatura prepara un golpe contra ti, un
     rombo late sobre ella. ÁMBAR = se puede parar o bloquear; ROJO con «!»
     = imparable (embestida, golpe al suelo, esporas: hay que esquivarlo).
     El color sale de los datos del ataque (ATTACKS[kind].unblock /
     shieldOnly), no de la especie, así cualquier criatura nueva lo hereda.
   · Fijado: un anillo fino a los pies de la criatura fijada (p.lockOn).
   Todo con sprites y un anillo de pocos vértices: barato en móvil.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { ATTACKS } from './entities.js';

function diamondTex(fill, mark) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32); g.rotate(Math.PI / 4);
  g.fillStyle = 'rgba(10,6,2,.7)'; g.fillRect(-19, -19, 38, 38);
  g.fillStyle = fill; g.fillRect(-15, -15, 30, 30);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (mark) { g.fillStyle = '#1a0500'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 34); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tipo de aviso de un ataque: 'red' (imparable), 'amber' (se puede parar). */
export function telegraphOf(kind, hasShield = false) {
  const K = ATTACKS[kind];
  if (!K) return 'amber';
  if (K.unblock || (K.shieldOnly && !hasShield)) return 'red';
  return 'amber';
}

export class CombatFx3D {
  constructor(scene) {
    this.scene = scene;
    this.tex = { amber: diamondTex('#ffb640', false), red: diamondTex('#ff3a20', true) };
    this.pool = [];
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.amber, transparent: true, depthTest: false, fog: false }));
      s.renderOrder = 6; s.visible = false; s.scale.set(0.34, 0.34, 1);
      scene.add(s); this.pool.push(s);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 4;
    scene.add(ring); this.ring = ring;
    this.shown = 0;   // avisos visibles (lo leen las pruebas)
  }

  update(game, t) {
    const p = game.player;
    let n = 0;
    const on = !game.intro && !game.cinematic && game.settings?.combatCues !== false;
    if (on && p) {
      const shield = !!p.gear?.on?.shield;
      for (const gr of game.grievers || []) {
        if (n >= this.pool.length) break;
        const a = gr.atk;
        if (!a || a.phase !== 'wind' || a.foe || gr.dead || !gr.active || gr.floor !== p.floor) continue;
        const d = Math.hypot(gr.x - p.x, gr.y - p.y);
        if (d > 12) continue;
        const kind = telegraphOf(a.kind, shield);
        const s = this.pool[n++];
        if (s.material.map !== this.tex[kind]) { s.material.map = this.tex[kind]; s.material.needsUpdate = true; }
        const sc = gr.V?.scale || 1;
        const k = Math.min(1, a.t / Math.max(0.1, a.wind || 0.5));
        const pulse = 0.8 + 0.25 * Math.sin(t * (kind === 'red' ? 26 : 18));
        const size = (0.26 + 0.12 * k) * pulse * (kind === 'red' ? 1.2 : 1);
        s.scale.set(size, size, 1);
        s.material.opacity = 0.55 + 0.45 * k;
        s.position.set(gr.x, (gr.z || 0) + 1.5 * sc + 0.45, gr.y);
        s.visible = true;
      }
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].visible = false;
    this.shown = n;
    // fijado
    const L = p?.lockOn;
    if (on && L && !L.dead && L.active !== false && L.floor === p.floor) {
      const r = (L.rad || 0.7) * (L.V?.scale || 1) * 0.95 + 0.15;
      this.ring.scale.set(r, r, r);
      this.ring.position.set(L.x, (L.z || 0) + 0.04, L.y);
      this.ring.material.opacity = 0.4 + 0.2 * Math.sin(t * 5);
      this.ring.visible = true;
    } else this.ring.visible = false;
  }
}
