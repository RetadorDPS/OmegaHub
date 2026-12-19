/* =============================================================
   Maze Runner — Efectos de las habilidades en 3D (Misión 7B)

   Barato para móvil: todo sale de grupos fijos creados una vez
   (anillos, destellos y un único trazo de líneas para los rayos), con
   mezcla aditiva y sin luces nuevas (la luz del fuego la ponen las
   bengalas que ya existen). Lee el estado de src/skills.js y
   src/spells.js; no simula nada.
     · anillos en el suelo (ondas, giros, zonas, auras de los efectos)
     · marcas sobre las criaturas (expuesta, debilitada, aturdida)
     · orbes de los hechizos con su estela, rayos y la barrera
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

const RINGS = 14, GLOWS = 64, BEAM_SEG = 96;

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Color y anillo de los efectos que duran sobre el jugador. */
const AURA = { defensa_reforzada: 0x9ec8ff, riposte: 0xffe6a0, furia: 0xff4a30, disparo_en_movimiento: 0xa0ff90, baluarte: 0xffc070, sobrecarga: 0xb890ff, second_wind: 0x8ff0a0 };

export class SkillFx3D {
  constructor(scene) {
    this.scene = scene;
    const rg = new THREE.RingGeometry(0.9, 1, 40);
    this.rings = [];
    for (let i = 0; i < RINGS; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 5; m.frustumCulled = false;
      scene.add(m); this.rings.push(m);
    }
    const tex = glowTex();
    this.glows = [];
    for (let i = 0; i < GLOWS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.visible = false; s.renderOrder = 6; scene.add(s); this.glows.push(s);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEAM_SEG * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BEAM_SEG * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    bg.setDrawRange(0, 0);
    this.beam = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.beam.frustumCulled = false; this.beam.renderOrder = 6; scene.add(this.beam);
    // barrera: una esfera de alambre suave (una sola malla)
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x8fc0ff, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.shield.visible = false; this.shield.renderOrder = 6; scene.add(this.shield);
    this._c = new THREE.Color();
    this.shown = { rings: 0, glows: 0, beams: 0 };   // lo leen las pruebas
  }

  update(game, t) {
    const p = game.player, S = game.skills;
    let ri = 0, gi = 0;
    const on = !!(p && S && !game.intro && game.state !== 'title');
    const ring = (x, y, h, r, col, op) => {
      if (ri >= RINGS) return;
      const m = this.rings[ri++];
      m.position.set(x, h, y); m.scale.set(r, r, 1);
      m.material.color.setHex(col); m.material.opacity = op; m.visible = true;
    };
    const glow = (x, h, y, sz, col, op, xray = false) => {
      if (gi >= GLOWS) return;
      const s = this.glows[gi++];
      if (s.material.depthTest === xray) { s.material.depthTest = !xray; s.renderOrder = xray ? 20 : 0; }   // M12: Percepción se ve a través de la piedra
      s.position.set(x, h, y); s.scale.set(sz, sz, 1);
      s.material.color.setHex(col); s.material.opacity = op; s.visible = true;
    };
    if (on) {
      const f = p.floor;
      // efectos efímeros: anillos que se abren y marcas sobre criaturas
      for (const e of S.fx) {
        const k = Math.min(1, e.t / e.dur);
        if (e.k === 'ring') { if (e.floor === f) ring(e.x, e.y, 0.06, e.r * (0.35 + 0.75 * Math.sqrt(k)), e.col, 0.85 * (1 - k)); }
        else if (e.gr && e.gr.floor === f && !e.gr.dead) {
          const gr = e.gr, sc = gr.V?.scale || 1, top = (gr.jumpH || 0) + 1.6 * sc + 0.35;
          if (e.k === 'sense') { glow(gr.x, top - 0.5 * sc, gr.y, 0.55 * sc * (0.85 + 0.15 * Math.sin(t * 4)), e.col, 0.75 * (1 - k * 0.6), true); continue; }
          if (e.k === 'stars') {
            for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.094; glow(gr.x + Math.cos(a) * 0.35 * sc, top, gr.y + Math.sin(a) * 0.35 * sc, 0.16, e.col, 0.9); }
          } else {
            ring(gr.x, gr.y, 0.05, 0.75 * sc * (gr.V?.rad || 1), e.col, 0.35 + 0.2 * Math.sin(t * 6));
            glow(gr.x, top, gr.y, 0.22, e.col, 0.7);
          }
        }
      }
      // zonas en el suelo
      for (const z of S.zones) {
        if (z.floor !== f) continue;
        const fade = Math.min(1, (z.dur - z.t) / 0.6, z.t / 0.25);
        if (z.k === 'flame') {   // llamas: lenguas de luz que suben y titilan (sin luces nuevas)
          for (let i = 0; i < 3; i++) {
            const ph = (t * 1.7 + i * 0.33 + z.x * 0.1) % 1, ox = Math.sin(i * 2.1 + z.y) * z.r * 0.35, oy = Math.cos(i * 2.1 + z.x) * z.r * 0.35;
            glow(z.x + ox, 0.25 + ph * 0.9, z.y + oy, (0.75 - ph * 0.45) * (0.9 + 0.2 * Math.sin(t * 19 + i)), i ? 0xff6a20 : 0xffb050, 0.85 * fade * (1 - ph * 0.6));
          }
          continue;
        }
        ring(z.x, z.y, 0.05, z.r, z.col, 0.55 * fade);
        if (z.k !== 'caltrops') ring(z.x, z.y, 0.06, z.r * (0.4 + 0.6 * ((t * 0.8) % 1)), z.col, 0.4 * fade);
      }
      // auras de los efectos activos sobre el jugador
      for (const e of p.fx || []) {
        const col = AURA[e.id];
        if (!col || e.t <= 0) continue;
        ring(p.x, p.y, 0.05, 0.85 + 0.06 * Math.sin(t * 7), col, 0.45 * Math.min(1, e.t / 0.6));
      }
      // proyectiles mágicos: núcleo + estela corta
      for (const b of S.bolts) {
        if (b.floor !== f) continue;
        glow(b.x, b.h, b.y, b.size * (1 + 0.12 * Math.sin(t * 30)), b.col, 1);
        for (let i = 1; i <= 3; i++) glow(b.x - b.vx * 0.012 * i, b.h - b.vh * 0.012 * i, b.y - b.vy * 0.012 * i, b.size * (1 - i * 0.22), b.col, 0.5 - i * 0.12);
      }
    }
    for (let i = ri; i < RINGS; i++) this.rings[i].visible = false;
    for (let i = gi; i < GLOWS; i++) this.glows[i].visible = false;
    // rayos: polilíneas quebradas
    let v = 0;
    if (on) {
      const pos = this.beam.geometry.attributes.position.array, col = this.beam.geometry.attributes.color.array;
      for (const bm of S.beams) {
        if (bm.floor !== p.floor) continue;
        const fade = Math.max(0, 1 - bm.t / bm.dur);
        this._c.setHex(bm.col).multiplyScalar(fade);
        for (let i = 0; i + 1 < bm.pts.length && v + 2 <= BEAM_SEG * 2; i++) {
          const a = bm.pts[i], b = bm.pts[i + 1];
          pos[v * 3] = a[0]; pos[v * 3 + 1] = a[1]; pos[v * 3 + 2] = a[2]; col[v * 3] = this._c.r; col[v * 3 + 1] = this._c.g; col[v * 3 + 2] = this._c.b; v++;
          pos[v * 3] = b[0]; pos[v * 3 + 1] = b[1]; pos[v * 3 + 2] = b[2]; col[v * 3] = this._c.r; col[v * 3 + 1] = this._c.g; col[v * 3 + 2] = this._c.b; v++;
        }
      }
      this.beam.geometry.attributes.position.needsUpdate = true;
      this.beam.geometry.attributes.color.needsUpdate = true;
    }
    this.beam.geometry.setDrawRange(0, v);
    // barrera
    const bar = on && p.barrier > 0;
    this.shield.visible = bar;
    if (bar) {
      const k = Math.min(1, p.barrier / Math.max(1, p.barrierMax || p.barrier));
      this.shield.position.set(p.x, 1.0 + (p.z || 0), p.y);
      this.shield.scale.set(0.85, 1.15, 0.85);
      this.shield.rotation.y = t * 0.6;
      this.shield.material.opacity = 0.18 + 0.3 * k + 0.08 * Math.sin(t * 8);
    }
    this.shown = { rings: ri, glows: gi, beams: v / 2 };
  }
}
