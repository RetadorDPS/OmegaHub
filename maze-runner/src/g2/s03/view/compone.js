/* G2 · S03 · Composición de las plazas y calles: islas de arquitectura y jardín que llenan los claros grandes y dan escala.
   Lógica pura y determinista. Una isla sólo se pone si su huella (más un paso libre de 2,5 m) está despejada y si, con ella puesta,
   todo el suelo que antes se unía sigue unido. Lo que ocupa sitio sale en `estorbos` como cajas giradas {id, x, y, w, d, yaw, h0, h}. */
const PI = Math.PI, W = PI / 2;
const MACIZO = { wall: 0, buttress: 0, column: -.1, plinth: 0, statue: 0, curve: 0, winch: 0, drum: 0, table: 0, brazier: -.1, shelf: 0, bed: 0, campfire: 0, rock: -.3, relief: -9, tree: -99 };
/** cajas de choque de una pieza (vacío si no estorba) */
export function cajasDe(p) {
  if (MACIZO[p.kind] == null) return []; const h0 = p.h || 0, h = h0 + (p.height || 1), c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), en = (x, z) => [p.x + x * c - z * s, p.y + x * s + z * c], caja = (x, z, w, d, i = 0, yaw = p.yaw || 0) => { const [X, Y] = en(x, z); return { id: p.id + (i ? ':' + i : ''), x: X, y: Y, w, d, yaw, h0, h }; };
  if (p.kind === 'tree') { const r = Math.max(.36, (p.height || 7) * .055); return [caja(0, 0, r * 2, r * 2)]; } if (p.kind === 'relief') return [];
  if (p.kind === 'curve') { const R = p.width / 2 + (p.depth || 1) / 2, n = Math.max(2, Math.ceil(p.arc * R / 1.6)), l = []; for (let i = 0; i < n; i++) { const t = -p.arc / 2 + p.arc * (i + .5) / n; l.push(caja(Math.sin(t) * R, Math.cos(t) * R, p.arc * R / n + .1, p.depth || 1, i + 1, (p.yaw || 0) - t)); } return l; }
  const m = MACIZO[p.kind]; return [caja(0, 0, (p.width || 1) + m, (p.depth || (p.kind === 'winch' ? 1.3 : p.kind === 'drum' ? 2.2 : p.width) || 1) + m)];
}
const arcoCajas = (p) => { const j = Math.min(.95, p.width * .17), c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0); return [-1, 1].map((q) => ({ id: `${p.id}:${q}`, x: p.x + q * (p.width / 2 - j / 2) * c, y: p.y + q * (p.width / 2 - j / 2) * s, w: j, d: p.depth || 1.4, yaw: p.yaw || 0, h0: p.h || 0, h: (p.h || 0) + p.height })); };

/* islas: piezas [kind, x, y, extra] alrededor de (0, 0), pensadas para verse desde +x +y */
export const ISLAS = {
  ruina: (a) => [['wall', -.6, -1.9, { width: 4.6, depth: 1.1, height: 3.0 + a() }], ['wall', -2.5, .7, { width: 3.6, depth: 1.1, height: 2.2 + a() * .6, yaw: -W }], ['buttress', -2.6, -1.9, { width: 1.5, depth: 1.5, height: 4.2 }], ['vine', -.2, -1.2, { width: 2.0, height: 3.1, length: 2.2 }], ['vine', -1.85, .8, { width: 1.6, height: 2.3, length: 1.7, yaw: -W }], ['rubble', 2.2, -1.5, { width: 1.3, depth: 1 }], ['plant', -1.4, -.8, { width: 1.4, depth: .7 }], ['plant', .9, -1.0, { width: 1.1, depth: .6 }]],
  jardinera: (a, z) => [['plinth', 0, 0, { width: 3.4, depth: 3.4, height: .62 }], ['tree', 0, 0, { h: .5, width: 5.2 + a(), height: 6 + a() * 1.4, wisteria: z === 'garden', tone: z === 'arena' || z === 'galleries' ? 'rojo' : undefined }], ['plant', -.7, .7, { h: .6, width: 1.5, depth: .9 }], ['plant', .7, -.6, { h: .6, width: 1.5, depth: .9 }], ['plant', 1.0, .9, { h: .6, width: 1.0, depth: .8 }]],
  columnas: () => [['column', -2.2, -.6, { width: 1.05, height: 4.6 }], ['column', 2.2, -.6, { width: 1.05, height: 2.3 }], ['rubble', 1.0, .5, { width: 1.6, depth: 1.1 }], ['wall', 0, -.7, { width: 3.2, depth: .8, height: 1.05 }], ['plant', -1.0, .2, { width: 1.4, depth: .6 }]],
  portal: (a, z) => [['arch', 0, 0, { width: 5.4, depth: 1.4, height: 5.4 }], ['buttress', -3.4, 0, { width: 1.5, depth: 1.8, height: 5.0 }], ['buttress', 3.4, 0, { width: 1.5, depth: 1.8, height: 5.0 }], ['banner', -3.4, .92, { width: 1.0, height: 4.3, length: 2.7 }], ['banner', 3.4, .92, { width: 1.0, height: 4.3, length: 2.7 }], ['vine', 1.2, .72, { width: 2.0, height: 5.4, length: 1.5, tone: z === 'galleries' ? 'rojo' : undefined }], ['plant', -4.4, .8, { width: 1.1, depth: .6 }]],
  antepecho: () => [['wall', 0, 0, { width: 5.0, depth: 1.0, height: 1.5 }], ['buttress', 2.7, 0, { width: 1.3, depth: 1.3, height: 2.3 }], ['vine', -.8, .55, { width: 2.0, height: 1.55, length: 1.2 }], ['plant', 1.2, .8, { width: 1.3, depth: .6 }], ['plant', -1.8, -.8, { width: 1.3, depth: .6 }]],
  esquina: (a, z) => [['wall', -.2, .9, { width: 4.4, depth: 1.3, height: 4.4 }], ['wall', .9, -.2, { width: 4.4, depth: 1.3, height: 4.4, yaw: -W }], ['wall', 1.0, 1.0, { width: 2.6, depth: 1.2, height: 5.0, yaw: -W / 2 }], ['banner', -1.1, 1.62, { width: .9, height: 4.0, length: 2.5 }], ['banner', 1.62, -1.1, { width: .9, height: 4.0, length: 2.5, yaw: -W }], ['firebowl', .0, 1.58, { width: .7, height: 3.0, depth: .8 }], ['vine', -2.2, 1.6, { width: 1.4, height: 4.4, length: 3 }], ['vine', 1.6, -2.2, { width: 1.4, height: 4.4, length: 3, yaw: -W }]],
  macizo: () => [['rock', -.4, -.5, { width: 1.5, height: 1.0, count: 4, h: -.1 }], ['plant', .6, .3, { width: 2.8, depth: 1.8, height: .7 }], ['reeds', -1.1, .5, { width: .9, depth: .6, height: 1.3, h: .2 }]],
  arbol: (a, z) => [['tree', 0, 0, { width: 6 + a(), height: 6.8 + a() * 1.4, wisteria: z === 'garden' && a() < .6, tone: z === 'arena' ? 'rojo' : undefined }], ['rock', 1.1, .3, { width: .9, height: .6, count: 3, h: -.1 }], ['plant', .5, .9, { width: 2.6, depth: 1.4, height: .6 }], ['plant', -1.0, -.4, { width: 1.8, depth: 1.4, height: .6 }]],
  curvo: () => [['curve', 0, 0, { width: 13, depth: .9, height: 1.5, arc: 1.25, yaw: -W / 2 }]],
};
/** girar una isla de 0 a 3 cuartos */
const gira = ([k, x, y, q], g) => { let X = x, Y = y; for (let i = 0; i < g; i++) [X, Y] = [-Y, X]; return [k, X, Y, { ...q, yaw: (q.yaw || 0) + g * W }]; };

export class Compositor {
  /** limpio(x, y): celda de suelo libre · pon(id, kind, x, y, extra) · azar() */
  constructor({ x0, y0, w, h, limpio, pisa, pon, azar, zonaEn }) { Object.assign(this, { x0, y0, w, h, limpio, pisa, pon, azar, zonaEn }); this.oc = new Uint8Array(w * h); this.cajas = []; this.n = 0; this.total = this.unidas(); }
  /** nº de celdas pisables unidas a la primera; con lo ocupado hasta ahora */
  unidas(extra = null) { const { w, h } = this, v = new Uint8Array(w * h), q = []; if (this.sem == null) for (let i = 0; i < w * h && this.sem == null; i++) if (this.pisa(i)) { this.sem = i; } const lib = (i) => this.pisa(i) && !this.oc[i] && !extra?.has(i); let s = this.sem, oc = 0; for (let i = 0; i < w * h; i++) if (this.pisa(i) && !lib(i)) oc++; if (!lib(s)) return -1; v[s] = 1; q.push(s); for (let a = 0; a < q.length; a++) { const i = q[a], x = i % w; for (const [j, ok] of [[i + 1, x < w - 1], [i - 1, x > 0], [i + w, i + w < w * h], [i - w, i >= w]]) if (ok && !v[j] && lib(j)) { v[j] = 1; q.push(j); } } return q.length + oc; }
  /** celdas que tapa una caja (con margen m) */
  celdas(c, m = 0) { const l = [], R = Math.hypot(c.w, c.d) / 2 + m + 1, a = Math.cos(c.yaw), b = Math.sin(c.yaw); for (let y = Math.floor(c.y - R); y <= c.y + R; y++) for (let x = Math.floor(c.x - R); x <= c.x + R; x++) { const dx = x + .5 - c.x, dy = y + .5 - c.y; if (Math.abs(dx * a + dy * b) <= c.w / 2 + m + .3 && Math.abs(-dx * b + dy * a) <= c.d / 2 + m + .3) l.push([x, y]); } return l; }
  /** intenta poner la isla; `paso` = metros libres que exige alrededor; `z` fuerza el carácter */
  isla(tipo, x, y, { giro = 0, paso = 2.5, z = this.zonaEn(x, y), escala = null } = {}) {
    const ps = ISLAS[tipo](this.azar, z).map((p) => gira(p, giro)), id = `isla.${tipo}.${this.n++}`, pz = ps.map(([kind, X, Y, q], i) => ({ id: `${id}.${i}`, kind, x: x + X, y: y + Y, zone: z, ...q })), cj = pz.flatMap((p) => (p.kind === 'arch' ? arcoCajas(p) : cajasDe(p))); void escala;
    const tapa = new Set(); for (const c of cj) { for (const [a, b] of this.celdas(c, paso)) if (!this.limpio(a, b) || this.oc[(b - this.y0) * this.w + a - this.x0]) return null; for (const [a, b] of this.celdas(c)) tapa.add((b - this.y0) * this.w + a - this.x0); }
    if (this.unidas(tapa) < this.total) return null; for (const i of tapa) this.oc[i] = 1; const muros = pz.filter((p) => ['wall', 'buttress', 'arch'].includes(p.kind)); for (const p of pz) { if (['vine', 'banner', 'firebowl'].includes(p.kind)) p.surfaceId = muros.map((m) => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) })).sort((a, b) => a.d - b.d)[0]?.m.id; this.pon(p.id, p.kind, p.x, p.y, p); } this.cajas.push(...cj); return pz;
  }
  /** la isla en el hueco válido más cercano a (x, y), hasta r metros */
  busca(tipo, x, y, op = {}, r = 3) { const l = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) l.push([a, b]); l.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)); for (const [a, b] of l) for (const giro of op.giros || [op.giro || 0]) { const q = this.isla(tipo, x + a, y + b, { ...op, giro }); if (q) return q; } return null; }
  /** reserva el sitio de algo ya colocado, sin comprobar */
  reserva(p) { for (const c of cajasDe(p)) { this.cajas.push(c); for (const [a, b] of this.celdas(c)) { const i = (b - this.y0) * this.w + a - this.x0; if (a >= this.x0 && b >= this.y0 && a < this.x0 + this.w && b < this.y0 + this.h) this.oc[i] = 1; } } }
  despeja(x, y, r) { this.vacios ||= []; this.vacios.push([x, y, r]); const l = this.limpio; this.limpio = (a, b) => l(a, b) && Math.hypot(a + .5 - x, b + .5 - y) > r; }
}
