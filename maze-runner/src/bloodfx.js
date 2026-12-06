/* =============================================================
   Maze Runner Mobile — Sangre en pantalla al recibir un golpe (v12)

   Cuando un Griever te alcanza la pantalla no solo se tiñe: aparecen
   salpicaduras por el lado del que vino el golpe (manchas irregulares
   con gotas satélite), regueros que escurren hacia abajo y un latido
   rojo en los bordes que tarda en irse. Con poca vida queda un borde
   oscuro y sanguinolento permanente que late con el corazón.
   Se dibuja en un canvas 2D aparte solo mientras hay algo que mostrar.
   ============================================================= */

const RES = 0.5; // resolución relativa (es un efecto difuso, no necesita más)

export class BloodFx {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas?.getContext('2d');
    this.splats = [];
    this.pulse = 0;        // destello rojo del golpe
    this.low = 0;          // 0..1 cuanto menos vida
    this.t = 0;
    this.active = false;
    this.w = 0; this.h = 0;
  }

  _fit() {
    const cv = this.cv;
    const w = Math.max(2, Math.round(cv.clientWidth * RES)), h = Math.max(2, Math.round(cv.clientHeight * RES));
    if (w !== this.w || h !== this.h) { cv.width = w; cv.height = h; this.w = w; this.h = h; }
  }

  /** dmg: daño recibido. rel: ángulo del golpe respecto a la mirada
      (0 = de frente, >0 derecha, <0 izquierda, ±π = por la espalda). */
  hit(dmg, rel = 0) {
    if (!this.ctx) return;
    this._fit();
    const W = this.w, H = this.h;
    const k = Math.min(1.6, 0.5 + dmg / 22);
    this.pulse = Math.min(1.4, this.pulse + 0.7 + dmg / 40);
    // lado del golpe en pantalla
    const sx = Math.sin(rel);           // -1 izq … +1 der
    const back = Math.cos(rel) < -0.3;  // por detrás: bordes inferiores
    const n = Math.round(2 + k * 3);
    for (let i = 0; i < n; i++) {
      let x, y;
      if (back) { x = W * (0.15 + Math.random() * 0.7); y = H * (0.78 + Math.random() * 0.25); }
      else {
        const side = Math.abs(sx) < 0.25 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(sx);
        x = side > 0 ? W * (0.82 + Math.random() * 0.2) : W * (Math.random() * 0.18);
        y = H * (0.08 + Math.random() * 0.8);
        if (Math.abs(sx) < 0.25 && Math.random() < 0.4) { x = W * (0.25 + Math.random() * 0.5); y = H * (Math.random() * 0.2); }
      }
      this.splats.push(this._makeSplat(x, y, (0.05 + Math.random() * 0.07) * Math.min(W, H) * k));
    }
    if (this.splats.length > 22) this.splats.splice(0, this.splats.length - 22);
    this.active = true;
  }

  _makeSplat(x, y, r) {
    const blobs = [];
    // mancha principal irregular: anillo de lóbulos
    const lobes = 9 + ((Math.random() * 6) | 0);
    const pts = [];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      pts.push({ a, r: r * (0.65 + Math.random() * 0.55) });
    }
    // gotas satélite proyectadas en una dirección
    const dirA = Math.random() * Math.PI * 2;
    for (let i = 0; i < 10; i++) {
      const a = dirA + (Math.random() - 0.5) * 1.6;
      const d = r * (1.1 + Math.random() * 1.8);
      blobs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: r * (0.05 + Math.random() * 0.16) });
    }
    // regueros que escurren hacia abajo
    const drips = [];
    const nd = 1 + ((Math.random() * 3) | 0);
    for (let i = 0; i < nd; i++) {
      drips.push({ x: (Math.random() - 0.5) * r * 1.2, w: r * (0.07 + Math.random() * 0.08), len: 0, max: r * (1.5 + Math.random() * 3.5), sp: r * (0.6 + Math.random() * 1.2) });
    }
    return { x, y, r, pts, blobs, drips, t: 0, life: 3.2 + Math.random() * 1.6, rot: Math.random() * 6.28 };
  }

  setHealth(h) { this.low = Math.max(0, Math.min(1, (40 - h) / 40)); if (this.low > 0) this.active = true; }

  clear() { this.splats = []; this.pulse = 0; this.low = 0; if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h); this.active = false; }

  update(dt) {
    if (!this.ctx || !this.active) return;
    this._fit();
    this.t += dt;
    const c = this.ctx, W = this.w, H = this.h;
    c.clearRect(0, 0, W, H);
    this.pulse = Math.max(0, this.pulse - dt * 1.6);

    // borde rojo: golpe + vida baja (late con el corazón)
    const beat = this.low > 0 ? (0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(this.t * (3.2 + this.low * 2))), 6)) : 0;
    const edge = Math.min(1, this.pulse * 0.75 + this.low * (0.35 + 0.3 * beat));
    if (edge > 0.01) {
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(90,0,0,0)');
      g.addColorStop(0.6, `rgba(120,4,2,${0.35 * edge})`);
      g.addColorStop(1, `rgba(60,0,0,${0.92 * edge})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (this.pulse > 0.6) {
      c.fillStyle = `rgba(160,10,5,${(this.pulse - 0.6) * 0.35})`;
      c.fillRect(0, 0, W, H);
    }

    for (const s of this.splats) {
      s.t += dt;
      const fade = s.t < s.life - 1.2 ? 1 : Math.max(0, (s.life - s.t) / 1.2);
      const fresh = Math.max(0, 1 - s.t / 1.8); // la sangre fresca es más brillante
      c.save();
      c.translate(s.x, s.y);
      c.globalAlpha = 0.82 * fade;
      const r0 = Math.round(95 + 70 * fresh), g0 = Math.round(4 + 6 * fresh);
      const col = `rgb(${r0},${g0},${g0})`;
      const dark = `rgb(${Math.round(r0 * 0.45)},0,0)`;
      // mancha
      c.beginPath();
      const pts = s.pts;
      for (let i = 0; i <= pts.length; i++) {
        const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
        const a1 = p.a + s.rot, a2 = q.a + s.rot + (i === pts.length - 1 ? Math.PI * 2 : 0);
        const x1 = Math.cos(a1) * p.r, y1 = Math.sin(a1) * p.r;
        const am = (a1 + a2) / 2, rm = (p.r + q.r) / 2 * 1.08;
        if (i === 0) c.moveTo(x1, y1);
        else c.quadraticCurveTo(Math.cos(am - (a2 - a1) / 2) * rm, Math.sin(am - (a2 - a1) / 2) * rm, x1, y1);
      }
      const gr = c.createRadialGradient(-s.r * 0.2, -s.r * 0.2, s.r * 0.1, 0, 0, s.r * 1.15);
      gr.addColorStop(0, dark); gr.addColorStop(0.55, col); gr.addColorStop(1, dark);
      c.fillStyle = gr;
      c.fill();
      // gotas
      c.fillStyle = col;
      for (const b of s.blobs) { c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill(); }
      // regueros
      for (const d of s.drips) {
        if (d.len < d.max) d.len = Math.min(d.max, d.len + d.sp * dt * (1 - d.len / d.max * 0.7));
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(d.x - d.w, 0);
        c.lineTo(d.x + d.w, 0);
        c.lineTo(d.x + d.w * 0.7, d.len);
        c.arc(d.x, d.len, d.w * 1.25, 0, Math.PI);
        c.closePath();
        c.fill();
      }
      // brillo húmedo
      if (fresh > 0) {
        c.globalAlpha = 0.25 * fresh * fade;
        c.fillStyle = '#ffb0a0';
        c.beginPath(); c.ellipse(-s.r * 0.25, -s.r * 0.3, s.r * 0.22, s.r * 0.1, -0.6, 0, 6.283); c.fill();
      }
      c.restore();
    }
    this.splats = this.splats.filter((s) => s.t < s.life);
    if (!this.splats.length && this.pulse <= 0 && this.low <= 0) { c.clearRect(0, 0, W, H); this.active = false; }
  }
}
