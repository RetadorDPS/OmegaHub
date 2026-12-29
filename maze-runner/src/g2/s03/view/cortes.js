/* G2 · S03 · Recortes calculados sobre las cajas de esta vista. Sólo elige qué pieza alta se baja para ver al corredor; no toca colisión ni secretos.
   Se usa cuando la vista se construyó con las piezas de world/pieces.js (sus cutIds nombran otras piezas). Con `view.build(w.g2s03.layout)`
   y cutIds sacados del Map devuelto mandan los del juego; también puede pedirse la lista con view.recortes(camara, jugador, { refugio }). */
const TAPAN = new Set(['masa', 'soportal', 'pilar', 'puente', 'curve', 'portcullis', 'gate', 'stairs', 'tree', 'wall', 'arch', 'column', 'buttress', 'statue', 'drum', 'shelf']);
const LADOS = [[0, 1.65], [0, .8], [-1.3, .35], [1.3, .35], [-2.6, .35], [2.6, .35]], HOLD = .3;

export class Recortes {
  constructor(v) { this.v = v; this.l = null; this.hasta = new Map(); this.t = 0; }
  _lista() { this.de = this.v.cortables; this.l = []; for (const h of this.de.values()) if (TAPAN.has(h.piece.kind)) this.l.push({ h, b: h.box, ref: h.zone === 'shelter' }); this.hasta.clear(); }
  /** ids que tapan. p: { x, y, h } · refugio: true si ya se puede ver dentro del refugio */
  calcula(cam, p, dt = 0, refugio = false) {
    if (this.de !== this.v.cortables) this._lista(); this.t += dt; const L = this.v.layout, h0 = p.h || 0, cx = cam.x - p.x, cz = cam.z - p.y, n = Math.hypot(cx, cz) || 1, ux = cx / n, uz = cz / n, lx = -uz, lz = ux, R = 22;
    const cerca = this.l.filter(({ b, ref }) => (!ref || refugio) && b.max.y > h0 + .5 && b.max.x > p.x - R && b.min.x < p.x + R && b.max.z > p.y - R && b.min.z < p.y + R);
    for (const [lado, alto] of LADOS) {
      let q = lado; if (lado && L.choca) { const s = Math.sign(lado); q = 0; while (Math.abs(q) < Math.abs(lado) && !L.choca(p.x + lx * (q + s * .35), p.y + lz * (q + s * .35), h0 + .5)) q += s * .35; if (Math.abs(q) < .5) continue; }
      const ox = p.x + lx * q, oy = h0 + alto, oz = p.y + lz * q, dx = cam.x - ox, dy = cam.y - oy, dz = cam.z - oz; for (const e of cerca) if (cruza(e.b, ox, oy, oz, dx, dy, dz)) this.hasta.set(e.h.id, this.t + HOLD);
    }
    const out = []; for (const [id, t] of this.hasta) if (t >= this.t) out.push(id); else this.hasta.delete(id); return out;
  }
}
/** segmento o→o+d contra una caja; lo que ya contiene el origen a ras de suelo no cuenta como estorbo si queda por debajo */
function cruza(b, ox, oy, oz, dx, dy, dz) {
  let a = .02, z = 1; for (const [o, d, m, M] of [[ox, dx, b.min.x, b.max.x], [oy, dy, b.min.y, b.max.y], [oz, dz, b.min.z, b.max.z]]) { if (Math.abs(d) < 1e-6) { if (o < m || o > M) return false; continue; } let t0 = (m - o) / d, t1 = (M - o) / d; if (t0 > t1) [t0, t1] = [t1, t0]; if (t0 > a) a = t0; if (t1 < z) z = t1; if (a > z) return false; } return true;
}
