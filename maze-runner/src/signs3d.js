/* =============================================================
   Misión 6C (§14) — Rastros en el suelo: huellas, surcos, sangre,
   huesos roídos, arañazos y excrementos (src/ecology.js los genera).

   Calcos planos con texturas dibujadas en un canvas (sin archivos ni
   licencias): un InstancedMesh por tipo, sólo los de cerca (45 u) y del
   piso del jugador. Se rehacen cuando cambian las señales o te mueves.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

const NEAR = 45, MAXN = 120;
const KINDS = ['pata', 'pata_s', 'pezuna', 'garra', 'surco', 'losa', 'sangre', 'huesos', 'arañazo', 'excremento'];
const SIZE = { pata: 0.42, pata_s: 0.26, pezuna: 0.42, garra: 0.6, surco: 0.9, losa: 0.75, sangre: 0.55, huesos: 0.9, arañazo: 1.3, excremento: 0.4 };

function tex(k) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  const blob = (cx, cy, rx, ry, col, a = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2); x.fill(); };
  const dark = 'rgba(20,14,8,0.85)';
  if (k === 'pata' || k === 'pata_s') {
    // par de huellas: almohadilla y cuatro dedos (izquierda adelantada)
    for (const [ox, oy] of [[22, 40], [42, 24]]) {
      blob(ox, oy, 6, 7, dark);
      for (let i = 0; i < 4; i++) blob(ox - 7 + i * 4.6, oy - 10 - (i === 1 || i === 2 ? 2 : 0), 2.2, 3, dark);
    }
  } else if (k === 'pezuna') {
    for (const [ox, oy] of [[22, 40], [42, 22]]) { blob(ox - 3, oy, 3, 7, dark, 0.15); blob(ox + 3, oy, 3, 7, dark, -0.15); }
  } else if (k === 'garra') {
    for (const [ox, oy] of [[20, 42], [44, 22]]) { blob(ox, oy, 5, 5, dark); for (let i = -1; i <= 1; i++) { x.strokeStyle = dark; x.lineWidth = 2.2; x.beginPath(); x.moveTo(ox + i * 4, oy - 4); x.lineTo(ox + i * 6, oy - 14); x.stroke(); } }
  } else if (k === 'surco') {
    x.strokeStyle = 'rgba(30,22,14,0.75)'; x.lineWidth = 9; x.lineCap = 'round';
    x.beginPath(); x.moveTo(4, 32); x.bezierCurveTo(20, 18, 40, 46, 60, 30); x.stroke();
  } else if (k === 'losa') {
    x.fillStyle = 'rgba(40,36,30,0.7)'; x.fillRect(12, 8, 18, 22); x.fillRect(34, 34, 18, 22);
  } else if (k === 'sangre') {
    for (let i = 0; i < 7; i++) blob(18 + Math.random() * 28, 18 + Math.random() * 28, 2 + Math.random() * 6, 2 + Math.random() * 5, 'rgba(110,8,6,0.85)', Math.random() * 3);
  } else if (k === 'huesos') {
    x.strokeStyle = 'rgba(220,208,180,0.95)'; x.lineCap = 'round';
    for (const [a, b, cc, d] of [[10, 20, 52, 30], [18, 48, 46, 36], [30, 10, 34, 54]]) { x.lineWidth = 5; x.beginPath(); x.moveTo(a, b); x.lineTo(cc, d); x.stroke(); blob(a, b, 4, 4, 'rgba(225,212,186,0.95)'); blob(cc, d, 4, 4, 'rgba(225,212,186,0.95)'); }
    blob(32, 32, 14, 12, 'rgba(60,20,12,0.35)');
  } else if (k === 'arañazo') {
    x.strokeStyle = 'rgba(16,10,6,0.85)'; x.lineWidth = 3; x.lineCap = 'round';
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(10 + i * 9, 6); x.lineTo(20 + i * 9, 58); x.stroke(); }
  } else if (k === 'excremento') {
    for (let i = 0; i < 4; i++) blob(24 + i * 5, 30 + (i % 2) * 6, 6, 4.5, 'rgba(48,34,20,0.95)', i);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Signs3D {
  constructor(r3d) {
    this.r = r3d; this.meshes = new Map(); this.ver = -1; this.t = 0; this.px = 1e9; this.py = 1e9; this.pf = -1;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const k of KINDS) {
      const m = new THREE.MeshStandardMaterial({ map: tex(k), transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4 });
      const im = new THREE.InstancedMesh(geo, m, MAXN);
      im.count = 0; im.frustumCulled = false; im.renderOrder = 1; im.name = 'signs:' + k;
      this.r.scene.add(im); this.meshes.set(k, im);
    }
    // EXP-01C: los 10 tipos comparten programa; se compila ya, porque las mallas vacías no se
    // dibujan y el primer rastro que aparecía (de noche, a mitad de partida) lo compilaba en el acto
    try { const r = this.r.renderer; if (r?.compile && this.r.camera) r.compile(this.meshes.get(KINDS[0]), this.r.camera, this.r.scene); } catch (e) { /* se compilará al dibujar */ }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }

  update(game, dt) {
    const E = game.eco, p = game.player; if (!E || !p) return;
    this.t -= dt;
    const moved = Math.abs(p.x - this.px) > 6 || Math.abs(p.y - this.py) > 6 || p.floor !== this.pf;
    const signs = E.liveSigns();
    if (E.ver === this.ver && E === this._eco && !moved && this.t > 0) return;
    this._eco = E;
    this.t = 1; this.ver = E.ver; this.px = p.x; this.py = p.y; this.pf = p.floor;
    const n = new Map(KINDS.map((k) => [k, 0]));
    const t = game.time;
    for (const L of [signs, E.fixed]) for (const s of L) {
      if (s.floor !== p.floor || Math.abs(s.x - p.x) > NEAR || Math.abs(s.y - p.y) > NEAR) continue;
      const im = this.meshes.get(s.k); if (!im) continue;
      const i = n.get(s.k); if (i >= MAXN) continue;
      // las huellas viejas se ven más pequeñas y gastadas (no hay opacidad por instancia)
      const age = s.fixed ? 0 : Math.min(1, (t - s.t) / (900 * (s.life || 1)));
      const sz = SIZE[s.k] * (1 - 0.35 * age);
      this._q.setFromAxisAngle(this._up, -s.a - Math.PI / 2);
      this._v.set(s.x, 0.025 + (i % 7) * 0.0015, s.y); this._s.set(sz, 1, sz);
      this._m.compose(this._v, this._q, this._s);
      im.setMatrixAt(i, this._m); n.set(s.k, i + 1);
    }
    for (const [k, im] of this.meshes) { im.count = n.get(k); im.instanceMatrix.needsUpdate = true; im.visible = im.count > 0; }
  }
}
