/* G2 · S03 · Vegetación: tarjetas de racimos orientadas hacia fuera y hacia arriba (nunca de canto a la cámara elevada),
   siempre nacidas de un apoyo: tronco, muro, remate, borde de agua o junta. El tinte va por vértice. */
import * as THREE from '../../../../vendor/three.module.js';
import { mat4 } from './geo.js';
import { tono } from './piedra.js';

const PI = Math.PI, TAU = PI * 2;
export const VERDES = { seco: [[.42, .44, .13], [.55, .50, .15], [.34, .38, .12]], normal: [[.30, .42, .11], [.40, .50, .14], [.24, .36, .10]], humedo: [[.20, .42, .13], [.30, .52, .15], [.15, .33, .12]], rojo: [[.62, .14, .07], [.74, .25, .08], [.48, .09, .07]], noche: [[.16, .30, .20], [.20, .36, .22], [.12, .25, .18]] };
const tinta = (o, r, pal, k = 1) => { const c = r.de(pal), q = r.e(.78, 1.22) * k * 1.7; o.color(c[0] * q, c[1] * q, c[2] * q); };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const uni = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
/** racimo de tamaño s en p, mirando a n con giro al azar */
export function racimo(o, r, celda, p, n, s, k = 1, w = 0) {
  n = uni(n); const u = uni(cruz(Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n)), v = cruz(n, u), a = r() * TAU, c = Math.cos(a) * s, d = Math.sin(a) * s;
  o.tarjeta(celda, p, u.map((x, i) => x * c + v[i] * d), v.map((x, i) => x * c - u[i] * d), n, k, w, w);
}
/** mata de pie: tres tarjetas en abanico inclinadas hacia fuera */
export function mata(o, r, celda, x, y, z, s, k = 1, w = .35, inc = .35) {
  const a0 = r() * PI, n = o.fino ? 3 : 2; for (let i = 0; i < n; i++) { const a = a0 + i / n * PI + r.s(.2), c = Math.cos(a), d = Math.sin(a), t = r.s(inc); o.tarjeta(celda, [x - d * t * s * .5, y + s * .92, z + c * t * s * .5], [c * s, 0, d * s], [-d * t * s, s, c * t * s], [-d * .25, 1, c * .25], k, 0, w); }
}
export function tree(o, p, r, v) {
  const H = p.height || 7, W = p.width || 5, pal = v.verdor(p), R = Math.max(.16, H * .034), n = o.fino ? 9 : 6; const inc = [r.s(.5), r.s(.5)];
  const tubo = (P, a, b, k = 1) => { const c = new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c, P.length * 2, 1, n, false), A = g.attributes.position, N = g.attributes.normal, m = P.length * 2; for (let i = 0; i <= m; i++) { const t = i / m, C = c.getPointAt(t), rr = (a + (b - a) * t ** .8) * (1 + (P.raiz && t < .16 ? (1 - t / .16) ** 2 * .9 : 0)); for (let j = 0; j <= n; j++) { const q = i * (n + 1) + j, bul = 1 + .10 * Math.sin(j / n * TAU * 3 + i); A.setXYZ(q, C.x + N.getX(q) * rr * bul, C.y + N.getY(q) * rr * bul, C.z + N.getZ(q) * rr * bul); } } o.color(.95, .88, .78); o.geo('corteza', g, null, { eu: H * .35, ev: .7, k: (x, y) => Math.min(1, .45 + y * .25) * k }); return c; };
  o.musgo = v.humedad(p) * .9; const cima = [inc[0] * H * .22, H * .62, inc[1] * H * .22], tr = [[0, -.15, 0], [inc[0] * .25, H * .2, inc[1] * .2], [inc[0] * .8, H * .42, inc[1] * .9], cima]; tr.raiz = true; tubo(tr, R, R * .5);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r.s(.4), l = r.e(.55, 1.1); tubo([[Math.cos(a) * R * .5, .28, Math.sin(a) * R * .5], [Math.cos(a) * R * 1.8, .12, Math.sin(a) * R * 1.8], [Math.cos(a + .3) * (R * 2 + l), -.08, Math.sin(a + .3) * (R * 2 + l)]], R * .42, .03); } o.musgo = 0;
  const copas = [[cima[0], H * .80, cima[2], W * .34]]; const nr = 6; for (let i = 0; i < nr; i++) { const a = i / nr * TAU + r.s(.5), l = W * r.e(.26, .42), y = H * r.e(.56, .78), f = [cima[0] + Math.cos(a) * l, y, cima[2] + Math.sin(a) * l]; tubo([[inc[0] * .8, H * r.e(.38, .5), inc[1] * .9], [cima[0] * .7 + Math.cos(a) * l * .5, y - H * .07, cima[2] * .7 + Math.sin(a) * l * .5], f], R * .36, .03, .9); copas.push([...f, W * r.e(.20, .28)]); }
  const dens = (o.fino ? 1 : .5) * (p.density ?? 1), cel = p.leaf ?? 2, seg = v.corteDe(p); o.corte = seg;
  for (const [x, y, z, q] of copas) { const m = Math.round(58 * dens * Math.min(2.4, q)); for (let i = 0; i < m; i++) { const a = r() * TAU, c = r.e(-.45, 1), s = Math.sqrt(1 - c * c), rr = q * (.55 + .45 * r() ** .5), d = [Math.cos(a) * s, c * .72, Math.sin(a) * s], P = [x + d[0] * rr, y + d[1] * rr, z + d[2] * rr]; const alto = (P[1] - H * .5) / (H * .5); tinta(o, r, pal, .62 + .60 * Math.max(0, alto) + (rr / q - .8) * .3); racimo(o, r, r() < .25 ? 15 : cel, P, [d[0] + r.s(.5), d[1] + .55, d[2] + r.s(.5)], r.e(.34, .56), .45 + .55 * Math.max(0, Math.min(1, .3 + c * .7)), .55); } }
  if (p.wisteria || /wister|glicin/.test(p.surfaceId || '')) for (let i = 0; i < 46 * dens; i++) { const [x, y, z, q] = r.de(copas.slice(1)), a = r() * TAU, l = r.e(.35, .62), rr = q * r.e(.4, 1); o.color(.95, .9, 1); for (const b of [0, PI / 2]) { const c = Math.cos(a + b) * l * .5, d = Math.sin(a + b) * l * .5; o.tarjeta(7, [x + Math.cos(a) * rr, y - q * .35 - l, z + Math.sin(a) * rr], [c, 0, d], [0, l, 0], [0, .8, .4], .95, .9, .1); } }
  v.sueltas(o, r, 0, 0, W * .55, Math.round(W * 1.2), pal);
}
/** hiedra que cuelga de un apoyo (muro, remate): nace en height y baja `length`; el muro queda a −Z local */
export function vine(o, p, r, v) {
  const w = p.width || 2, H = p.height || 3.5, l = Math.min(H, p.length || H * .75), pal = p.tone ? VERDES[p.tone] : v.verdor(p), red = p.tone === 'rojo', d = p.depth ?? .05, dens = (o.fino ? 1 : .55) * (p.density ?? 1); if (H > 1) sobre(o, r, w, H + .02, d - .45, .55, pal, dens);
  const g = Math.max(2, Math.round(w / .34)); for (let i = 0; i < g; i++) { const x0 = -w / 2 + (i + .5) * w / g + r.s(.12), L = l * r.e(.35, 1) * (1 - .35 * Math.abs(i / (g - 1 || 1) * 2 - 1)), f = r() * 6, X = (y) => x0 + .16 * Math.sin((H - y) * 1.7 + f); const P = []; for (let y = H + .06; y > H - L; y -= .4) P.push(new THREE.Vector3(X(y), y, d + .02)); if (P.length > 2) { o.color(.6, .48, .36); o.geo('corteza', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length, .016, 4), null, { eu: .3, ev: .3 }); }
    const m = Math.round(L * 8.5 * dens); for (let k = 0; k < m; k++) { const t = r() ** 1.15, y = Math.max(.10, H - t * L); tinta(o, r, pal, .72 + .5 * (1 - t)); racimo(o, r, red ? r.de([0, 1, 15]) : r.de([0, 1]), [X(y) + r.s(.20 + .10 * (1 - t)), y, d + r.e(.05, .22)], [r.s(.45), .55, 1], r.e(.13, .23) * (1 - t * .35), .62 + .38 * (1 - t), .10 + .25 * t); } }
}
function sobre(o, r, w, y, z, d, pal, dens) { const m = Math.round(w * 7.5 * dens); for (let i = 0; i < m; i++) { tinta(o, r, pal, 1.15); racimo(o, r, r.de([0, 1]), [r.s(w / 2), y + r.e(.02, .14), z + r.s(d)], [r.s(.4), 1, .35 + r.s(.4)], r.e(.14, .24), .95, .12); } }
/** macizo según humedad: seco = hierba y florecillas; húmedo = helechos, hojas anchas y juncos */
export function plant(o, p, r, v) {
  const w = p.width || 1.4, d = p.depth || w, h = v.humedad(p), pal = v.verdor(p), n = Math.max(2, Math.round(w * d * (o.fino ? 4.2 : 2.2) * (p.density ?? 1))), S = p.height || .6;
  for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()), x = Math.cos(a) * q * w / 2, z = Math.sin(a) * q * d / 2, t = r(); tinta(o, r, pal, .8 + .35 * r()); if (h > .55 ? t < .34 : t < .12) mata(o, r, 5, x, 0, z, S * r.e(.42, .72), .9, .2, .8); else if (h > .55 && t < .50) mata(o, r, 14, x, 0, z, S * r.e(.35, .6), .9, .15, .9); else if (h > .7 && t < .62) mata(o, r, 6, x, 0, z, S * r.e(.7, 1.1), .9, .5, .2); else if (t > .90) { o.color(1.3, 1.25, 1.05); mata(o, r, 11, x, 0, z, S * r.e(.4, .6), 1, .35, .5); } else mata(o, r, 4, x, 0, z, S * r.e(.38, .72), .85, .45, .6); }
}
/** hierba fina en las juntas y hojarasca suelta de un enlosado (no estorba ni choca) */
export function juntas(o, p, r, v) {
  const pal = v.verdor(p), hum = v.humedad(p), rojo = pal === VERDES.rojo, A = p.width * p.depth, k = o.fino ? 1 : .45, sin = v.redondas(p), W = o.m.elements;
  const libre = (x, z, m) => { const a = W[0] * x + W[8] * z + W[12], b = W[2] * x + W[10] * z + W[14]; return !sin.some((s) => Math.hypot(a - s.x, b - s.y) < s.r + m); };
  const verdes = rojo ? VERDES.seco : pal; for (let i = 0, n = A * (.10 + .22 * hum) * k; i < n; i++) { const x = r.s(p.width / 2), z = r.s(p.depth / 2), g = Math.round((z + p.depth / 2) / 1.45) * 1.45 - p.depth / 2; if (!libre(x, g, -.4)) continue; const m = 1 + Math.floor(r() * 3); for (let j = 0; j < m; j++) { tinta(o, r, verdes, .72); mata(o, r, r() < .75 ? 4 : 5, x + r.s(.28), -.02, g + r.s(.06), r.e(.07, .17), .9, .2, .8); } }
  for (let i = 0, n = A * .035 * k; i < n; i++) { const x = r.s(p.width / 2), z = r.s(p.depth / 2); if (libre(x, z, -2)) v.sueltas(o, r, x, z, 1.1, 3, rojo ? VERDES.rojo : VERDES.seco); }
}
/** cañaveral: mancha irregular, alta en el corazón y baja y rala en el borde, con tallos viejos pajizos entre los verdes */
export function reeds(o, p, r, v) {
  const w = p.width || 1, d = p.depth || w, n = Math.round(w * d * (o.fino ? 9 : 5)) + 2, H = p.height || 1.1, pal = v.verdor(p), f1 = r() * TAU, f2 = r() * TAU, chico = w * d < 3;
  for (let i = 0; i < n; i++) { const a = r() * TAU, q = r() ** .58, b = 1 + .16 * Math.sin(3 * a + f1) + .10 * Math.sin(5 * a + f2), k = q * b, x = Math.cos(a) * k * w * .5, z = Math.sin(a) * k * d * .5, c = 1 - .62 * q * q, viejo = r() < .16;
    tinta(o, r, viejo ? VERDES.seco : pal, viejo ? 1.05 : .72 + .3 * r()); mata(o, r, viejo || r() < .72 ? 6 : 4, x, chico ? -.25 : -.12, z, H * c * r.e(.34, .62), chico ? .9 : .72, chico ? .6 : .22 + .3 * q, .3); }
}
/** nenúfares y lotos sobre la lámina de agua (h = superficie) */
export function lily(o, p, r) {
  const w = p.width || 2, d = p.depth || w, n = Math.max(3, Math.round(w * d * 1.5)); for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()), x = Math.cos(a) * q * w / 2, z = Math.sin(a) * q * d / 2, s = r.e(.16, .36), g = r() * TAU, k = r.e(.75, 1.15) * 1.7; o.color(k * .85, k, k * .72); o.tarjeta(8, [x, .022 + r() * .012, z], [Math.cos(g) * s, 0, Math.sin(g) * s], [Math.sin(g) * s, 0, -Math.cos(g) * s], [r.s(.05), 1, r.s(.05)], .95);
    if (r() < .30) for (const [c, inc, e] of [[8, .95, 1], [6, .42, .8]]) for (let j = 0; j < c; j++) { const b = j / c * TAU + inc, t = s * .50 * e, cx = Math.cos(b), cz = Math.sin(b); o.color(1.9, 1.75, 1.8); o.tarjeta(9, [x + cx * t * inc * .75, .05 + t * (1.1 - inc * .55), z + cz * t * inc * .75], [-cz * t * .48, 0, cx * t * .48], [cx * t * inc, t * (1.15 - inc * .6), cz * t * inc], [cx * .4, .9, cz * .4], 1); } }
}
export function rock(o, p, r, v) {
  const w = p.width || 1, n = p.count || 1; for (let i = 0; i < n; i++) { const s = i ? w * r.e(.18, .45) : w, a = r() * TAU, R = i ? w * r.e(.45, .75) : 0, g = new THREE.IcosahedronGeometry(1, o.fino ? 3 : 2), P = g.attributes.position, f = [r() * 9, r() * 9, r() * 9]; const cap = []; for (let c = 0; c < 9; c++) { const y = r.e(-.4, 1), t = r() * TAU, q = Math.sqrt(1 - y * y); cap.push([Math.cos(t) * q, y, Math.sin(t) * q, r.e(.62, .86)]); }
    for (let j = 0; j < P.count; j++) { let x = P.getX(j), y = P.getY(j), z = P.getZ(j); for (const [a1, b1, c1, d1] of cap) { const e = x * a1 + y * b1 + z * c1; if (e > d1) { x -= a1 * (e - d1) * .9; y -= b1 * (e - d1) * .9; z -= c1 * (e - d1) * .9; } } const q = 1 + .05 * Math.sin(x * 5 + f[0]) * Math.sin(y * 6 + f[1]) + .03 * Math.sin(z * 11 + f[2]); P.setXYZ(j, x * q, y * q, z * q); } g.computeVertexNormals();
    tono(o, r, v.tono(p).map((c) => c * .85), .08); o.musgo = Math.max(.25, v.humedad(p)) * 1.15; o.agua = v.agua(p) * .7; const H = (p.height || w * .8) * (i ? s / w : 1); o.geo('piedra', g, mat4(Math.cos(a) * R, H * .22, Math.sin(a) * R, r.s(.2), r() * 6, r.s(.2), [s * .5, H * .62, s * r.e(.38, .5)]), { uv: (t, x, y, z) => { t[0] = (x + z * .6) * s * .3; t[1] = (y + z * .5) * s * .3; }, k: (x, y) => .5 + .5 * Math.max(0, Math.min(1, y + .55)) }); } o.musgo = 0;
}
