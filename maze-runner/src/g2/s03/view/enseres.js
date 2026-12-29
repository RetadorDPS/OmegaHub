/* G2 · S03 · Enseres: hierro, bronce, madera y tela. Lo que se mueve (puertas, torno, cadenas) devuelve su animación con v.anima(). */
import * as THREE from '../../../../vendor/three.module.js';
import { mat4 } from './geo.js';
import { tono, plinth, arch, CALIZA, LATON, BRONCE, HIERRO, cinta } from './piedra.js';

const PI = Math.PI, TAU = PI * 2, V2 = (l) => l.map(([a, b]) => new THREE.Vector2(a, b));
const cil = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n, 1);
const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const toro = (R, t, n = 16, m = 6, arc = TAU) => new THREE.TorusGeometry(R, t, m, n, arc);

/* ------------------------------------------------------------------ cadenas */
/** eslabones a lo largo de una lista de puntos [x,y,z] */
export function eslabones(o, pts, t = .055, col = HIERRO) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), L = c.getLength(), paso = t * 3.1, n = Math.max(2, Math.floor(L / paso)); const q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, P = c.getPointAt(u), T = c.getTangentAt(u); q.setFromUnitVectors(X, T); const k = .85 + .3 * ((i * 7) % 3) / 3; o.color(col[0] * k, col[1] * k, col[2] * k);
    const M = new THREE.Matrix4().compose(P, q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, i % 2 ? PI / 2 : 0)), new THREE.Vector3(1.55, 1, 1)); o.metal(toro(t * 1.35, t * .42, o.fino ? 10 : 7, o.fino ? 5 : 4), M); }
}
export function chain(o, p, r) {   // de (0,height,0) al suelo; o tendida entre extremos si width > 0
  const H = p.height || 3, w = p.width || 0; if (w > .3) { const c = p.sag ?? w * .12, P = []; for (let i = 0; i <= 8; i++) { const u = i / 8; P.push([-w / 2 + u * w, H - 4 * c * u * (1 - u), 0]); } eslabones(o, P, p.depth || .06); }
  else { const P = [[0, H, 0], [0, H * .5, 0], [.02, .25, 0]]; let a = r() * 6; for (let i = 0; i < 5; i++) { a += r.s(1.2); P.push([Math.cos(a) * .22 * (i + 1) + .05, .06, Math.sin(a) * .2 * (i + 1)]); } eslabones(o, P, p.depth || .06); }
}

/* ------------------------------------------------------------------ fuego */
/** pebetero de bronce: sobre pedestal si height > 0,5; grande si width > 1,2; colgado si kind = firebowl */
export function brazier(o, p, r, v) {
  const R = (p.width || .7) / 2, H = p.height ?? 1.25, gr = R > .55;
  const cuenco = Math.max(.30, R * .75), alto = Math.max(.12, H - cuenco);
  if (!p.hang) { if (alto > .3) { plinth(o, { ...p, width: R * 2.1, depth: R * 2.1, height: alto - .06 }, r, v); } }
  o.color(...BRONCE); const y = p.hang ? H : alto - .04, sg = o.fino ? (gr ? 28 : 18) : 12;
  o.metal(new THREE.LatheGeometry(V2([[R * .34, 0], [R * .42, .03], [R * .24, .08], [R * .62, cuenco * .36], [R * .94, cuenco * .72], [R * 1.05, cuenco * .92], [R * 1.12, cuenco], [R * 1.02, cuenco * 1.03], [R * .92, cuenco * .86], [0, cuenco * .72]]), sg), mat4(0, y, 0), { k: (x, yy) => .55 + .45 * Math.min(1, yy / cuenco) });
  o.color(...LATON); o.metal(toro(R * 1.08, R * .05, sg, 6), mat4(0, y + cuenco * .98, 0, PI / 2)); if (gr) { o.metal(toro(R * .80, R * .035, sg, 5), mat4(0, y + cuenco * .56, 0, PI / 2)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; o.metal(toro(R * .15, R * .032, 12, 5), mat4(Math.cos(a) * R * 1.12, y + cuenco * .74, Math.sin(a) * R * 1.12, 0, -a + PI / 2)); } }
  o.limpia(); o.corte = v.corteDe(p); const n = gr ? 16 : 8; for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * R * .72; o.color(.09, .07, .06); o.bloque('piedra', Math.cos(a) * q, y + cuenco * .74, Math.sin(a) * q, R * r.e(.2, .4), R * r.e(.12, .26), R * r.e(.2, .34), { yaw: r() * 3, bev: .015, jit: .012, r, kb: .5, inclina: .3 }); }
  v.fuego(o, p, 0, y + cuenco * .80, 0, R * (gr ? 1.45 : 1.25), gr ? 1.5 : 1);
}
/** soporte de hierro en la pared con cuenco de fuego colgado de tres cadenas (kind firebowl) o farol (lantern) */
export function lantern(o, p, r, v) {
  const H = p.height || 2.4, vu = p.depth || .75, bowl = p.kind === 'firebowl'; o.color(...HIERRO);
  if (p.standing) { o.metal(cil(.16, .20, .06, 10), mat4(0, .03, 0)); farol(o, 0, .06, 0, 1.15); v.fuego(o, p, 0, .24, 0, .14, .6, true); return; }
  o.metal(caja(.12, .55, .06), mat4(0, H + .1, .03)); o.metal(caja(.055, .055, vu), mat4(0, H + .28, vu / 2)); o.metal(toro(vu * .52, .022, 10, 5, PI / 2), mat4(0, H + .28 - vu * .52, .04, 0, -PI / 2, 0)); o.metal(toro(.09, .018, 10, 5), mat4(0, H + .24, vu * .55, 0, PI / 2));
  if (bowl) { const y = H - .62, R = (p.width || .7) / 2; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; eslabones(o, [[0, H + .26, vu], [Math.cos(a) * R * .6, H - .15, vu + Math.sin(a) * R * .6], [Math.cos(a) * R, y + .22, vu + Math.sin(a) * R]], .028); } const m = o.m.clone(); o.m.multiply(mat4(0, 0, vu)); brazier(o, { ...p, hang: true, height: y, x: p.x, y: p.y, width: R * 2 }, r, v); o.m.copy(m); }
  else { farol(o, 0, H - .32, vu, 1); eslabones(o, [[0, H + .26, vu], [0, H + .05, vu]], .022); v.fuego(o, p, 0, H - .16, vu, .13, .7, true); }
}
function farol(o, x, y, z, s) {
  o.color(...HIERRO); o.metal(cil(.13 * s, .15 * s, .035 * s, 6), mat4(x, y, z)); o.metal(cil(.05 * s, .16 * s, .10 * s, 6), mat4(x, y + .36 * s, z)); o.metal(toro(.04 * s, .010 * s, 8, 4), mat4(x, y + .44 * s, z));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o.metal(caja(.014 * s, .32 * s, .014 * s), mat4(x + Math.cos(a) * .125 * s, y + .17 * s, z + Math.sin(a) * .125 * s)); }
}
/** hoguera de piedras (refugio): brasas, leños y trébede */
export function campfire(o, p, r, v) {
  const R = (p.width || 1.3) / 2, base = v.tono(p); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r.s(.1); tono(o, r, base.map((c) => c * .72), .14); o.bloque('piedra', Math.cos(a) * R * .86, -.04, Math.sin(a) * R * .86, r.e(.26, .36), r.e(.18, .28), r.e(.2, .28), { yaw: a + PI / 2, bev: .05, esq: .05, jit: .025, r, kb: .4, inclina: .15 }); }
  o.color(.08, .07, .065); o.prisma('piedra', Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * R * .76, Math.sin(i / 12 * TAU) * R * .76]), -.02, .05, { bev: .02, r, jit: .02 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, q = r.e(.5, .7); o.color(.42, .30, .22); o.geo('corteza', cil(.045, .06, R * 1.15, 7), mat4(Math.cos(a) * R * .30, .16, Math.sin(a) * R * .30, Math.sin(a) * 1.15 * q + .5 * Math.sin(a), 0, -Math.cos(a) * 1.15 * q - .5 * Math.cos(a)), { eu: .3, ev: .6, k: (x, y) => (y < 0 ? .5 : 1) }); }
  v.fuego(o, p, 0, .12, 0, R * .78, 1.25);
}

/* ------------------------------------------------------------------ mecanismos */
/** torno: caballetes de piedra, tambor con cadena, rueda de radios; gira con v.anima (evento gate) */
export function winch(o, p, r, v) {
  const w = p.width || 3.4, s = Math.min(1.25, (p.height || 1.9) / 1.9), y = 1.02 * s; plinth(o, { ...p, width: w * .92, depth: 1.25 * s, height: .34 }, r, v);
  const lado = (x) => { tono(o, r, v.tono(p), .06); o.bloque('piedra', x, .3, 0, .42 * s, .62 * s, .85 * s, { bev: .05, esq: .06, jit: .012, r, kb: .55 }); o.color(...BRONCE); o.metal(new THREE.CylinderGeometry(.34 * s, .34 * s, .30 * s, 16, 1, false, 0, TAU), mat4(x, y, 0, 0, 0, PI / 2)); o.color(...LATON); for (const q of [-.16, .16]) o.metal(toro(.31 * s, .035 * s, 18, 6), mat4(x + q * s, y, 0, 0, PI / 2)); };
  lado(-w * .16); lado(w * .42);
  const G = v.grupo(p, o); const q = G.obra; q.color(...BRONCE);
  q.metal(cil(.09 * s, .09 * s, w * 1.02, 10), mat4(0, 0, 0, 0, 0, PI / 2)); q.color(.62, .47, .35); q.metal(cil(.24 * s, .24 * s, w * .50, 16), mat4(w * .13, 0, 0, 0, 0, PI / 2)); q.color(...LATON); for (const x of [-.10, .36]) q.metal(cil(.36 * s, .36 * s, .07, 18), mat4(w * x, 0, 0, 0, 0, PI / 2));
  for (let i = 0; i < 9; i++) { const x = w * (-.07 + i * .045), c = .30 + .08 * (i % 3); q.color(c, c * .97, c * .95); const n = 13; for (let j = 0; j < n; j++) { const a = j / n * TAU + i * .3; q.metal(toro(.070 * s, .024 * s, 8, 4), new THREE.Matrix4().multiplyMatrices(mat4(x + (j / n) * w * .045, Math.cos(a) * .285 * s, Math.sin(a) * .285 * s, a, 0, 0), mat4(0, 0, 0, j % 2 ? 0 : 1.3, PI / 2, 0, [1.4, 1, 1]))); } }
  const Rr = .92 * s, xr = -w * .40; q.color(...LATON); q.metal(toro(Rr, .075 * s, 30, 8), mat4(xr, 0, 0, 0, PI / 2)); q.color(...BRONCE); q.metal(toro(Rr * .80, .035 * s, 26, 6), mat4(xr, 0, 0, 0, PI / 2)); q.metal(cil(.20 * s, .20 * s, .34, 14), mat4(xr, 0, 0, 0, 0, PI / 2)); q.color(...LATON); q.metal(new THREE.SphereGeometry(.14 * s, 12, 8), mat4(xr - .18, 0, 0));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.color(...BRONCE); q.metal(cil(.038 * s, .05 * s, Rr * 1.02, 7), new THREE.Matrix4().multiplyMatrices(mat4(xr, 0, 0, a), mat4(0, Rr * .5, 0))); q.color(...LATON); q.metal(new THREE.SphereGeometry(.085 * s, 9, 7), mat4(xr, Math.cos(a) * Rr, Math.sin(a) * Rr)); q.metal(cil(.028 * s, .04 * s, .24 * s, 6), new THREE.Matrix4().multiplyMatrices(mat4(xr, 0, 0, a), mat4(0, Rr + .13 * s, 0))); }
  G.pon(0, y, 0); v.anima(p, 'gate', (k) => { G.g.rotation.x = k * 9; });
  // cadena rota que cae del tambor
  for (let j = 0; j < (p.broken === false ? 1 : 3); j++) { const x = w * (.02 + j * .13), P = [[x, y + .26 * s, .10], [x, y - .05, .36 * s], [x + .03, .5, .46 * s], [x + .02, .10, .62 * s]]; let a = PI / 2 + r.s(.8), px = x, pz = .62 * s; for (let i = 0; i < 6; i++) { a += r.s(.9); px += Math.cos(a) * .24; pz += Math.abs(Math.sin(a)) * .22; P.push([px, .05, pz]); } eslabones(o, P, .055 * s, [.42, .38, .34]); }
}
/** tambor de contrapeso de la plaza: gran cilindro de bronce con cadenas tensas al rastrillo */
export function drum(o, p, r, v) {
  const R = (p.height || 2.6) / 2 * .8, w = p.width || 2.6; plinth(o, { ...p, width: w + .7, depth: R * 2, height: .5 }, r, v); tono(o, r, v.tono(p), .06); for (const s of [-1, 1]) o.bloque('piedra', s * (w / 2 + .08), .45, 0, .5, R * 1.05, R * 1.5, { bev: .07, esq: .1, jit: .015, r, kb: .55 });
  const G = v.grupo(p, o), q = G.obra; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = .62 + .3 * r(); q.color(k, k * .9, k * .8); q.esc = .7; q.geo('madera', caja(w * .82, R * .30, .10), new THREE.Matrix4().multiplyMatrices(mat4(0, 0, 0, a), mat4(0, 0, R * .72)), { eu: w * .8, ev: .3 }); } for (const x of [-.44, .44]) { q.color(...BRONCE); q.metal(cil(R, R, .14, 30), mat4(w * x, 0, 0, 0, 0, PI / 2)); q.metal(toro(R, .07, 32, 7), mat4(w * x, 0, 0, 0, PI / 2)); q.color(...HIERRO); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q.metal(new THREE.SphereGeometry(.08, 7, 5), mat4(w * x + Math.sign(x) * .08, Math.cos(a) * R * .72, Math.sin(a) * R * .72)); } }
  for (let i = 0; i < 7; i++) { q.color(.40, .36, .33); q.metal(toro(R * .79, .062, 30, 6), mat4(w * (-.33 + i * .11), 0, 0, 0, PI / 2)); } G.pon(0, .5 + R * .95, 0); v.anima(p, 'gate', (k) => { G.g.rotation.x = -k * 5; });
  if (p.chainTo) { const [x, y, z] = p.chainTo; eslabones(o, [[0, .5 + R * 1.7, R * .3], [x * .5, y * .72 + .5, z * .5], [x, y, z]], .10, [.42, .37, .32]); }
}
const HOJA = (q, w, h, lado, r) => {   // hoja calada: barrotes, anillos concéntricos y volutas; se ve el otro lado
  const X = (u) => lado * w * u; q.color(...BRONCE); for (const u of [.03, .97]) q.metal(caja(.12, h, .14), mat4(X(u), h / 2, 0)); for (const y of [.07, h * .34, h * .40, h * .80, h - .06]) q.metal(caja(w, .10, .12), mat4(X(.5), y, 0)); const n = Math.max(4, Math.round(w / .34)); for (let i = 1; i < n; i++) { q.metal(cil(.026, .026, h - .1, 6), mat4(X(i / n), h / 2, 0)); q.color(...LATON); q.metal(new THREE.ConeGeometry(.05, .20, 6), mat4(X(i / n), h + .08, 0)); q.color(...BRONCE); }
  const R = Math.min(w * .40, h * .19), yc = h * .60; for (const [f, t] of [[1, .055], [.68, .040], [.36, .036]]) { q.color(...LATON); q.metal(toro(R * f, t, 26, 7), mat4(X(.5), yc, .02)); } for (let i = 0; i < 8; i++) q.metal(cil(.018, .018, R * .64, 5), new THREE.Matrix4().multiplyMatrices(mat4(X(.5), yc, .02, 0, 0, i / 8 * TAU), mat4(0, R * .68, 0))); q.metal(new THREE.SphereGeometry(R * .15, 10, 7), mat4(X(.5), yc, .03));
  for (const [y, k] of [[h * .20, 1], [h * .90, .62]]) for (const s of [-1, 1]) { q.color(...LATON); q.metal(toro(w * .15 * k, .026, 14, 5, 4.4), mat4(X(.5) + s * w * .20, y, .02, 0, 0, s > 0 ? .4 : 2.0)); q.metal(toro(w * .075 * k, .020, 10, 5), mat4(X(.5) + s * w * .20, y, .03)); } q.color(...BRONCE); q.metal(caja(w * .94, h * .20, .035), mat4(X(.5), h * .17, -.03)); void r;
};
/** portón: arco y dos hojas de bronce; open 0..1 inicial; se abre con el evento gate */
export function gate(o, p, r, v) {
  const w = p.width, H = p.height || 6, j = p.luz ? (w - p.luz * 2) / 2 : Math.min(.95, w * .17); arch(o, p, r, v, { jamba: j }); const luz = w / 2 - j, h = Math.max(1, H - luz - .95) + luz * .62, hojas = [];
  for (const s of [-1, 1]) { const G = v.grupo(p, o); HOJA(G.obra, luz - .04, h, -s, r); G.pon(s * luz, .03, 0); hojas.push([G, s]); }
  const k0 = p.open ?? 0; v.anima(p, 'gate', (k) => { for (const [G, s] of hojas) G.g.rotation.y = s * (k0 + (1 - k0) * k) * 1.75; });
}
/** rastrillo de la plaza: reja de bronce con la rueda central; sube con el evento gate */
export function portcullis(o, p, r, v) {
  const w = p.width, H = p.height || 6, j = Math.min(1.1, w * .16); arch(o, p, r, v, { jamba: j }); const luz = w / 2 - j, alto = Math.max(1, H - luz - .95) + luz; const G = v.grupo(p, o), q = G.obra; const n = Math.round(luz * 2 / .55);
  const lim = (x) => Math.max(1, H - luz - .95) + Math.sqrt(Math.max(0, luz * luz - x * x)) - .05;
  for (let i = 0; i <= n; i++) { const x = -luz + .08 + (luz * 2 - .16) * i / n, y = lim(x); q.color(...BRONCE); q.metal(caja(.12, y, .12), mat4(x, y / 2, 0)); q.color(...HIERRO); q.metal(new THREE.ConeGeometry(.09, .28, 5), mat4(x, -.02, 0, PI)); }
  for (let y = .5; y < alto - .3; y += .72) { const m = Math.sqrt(Math.max(.05, Math.min(1, 1 - Math.max(0, (y - (alto - luz)) / luz) ** 2))) * luz; q.color(...BRONCE); q.metal(caja(m * 2, .13, .10), mat4(0, y, .02)); q.color(...LATON); for (let i = 0; i <= n; i++) { const x = -luz + .08 + (luz * 2 - .16) * i / n; if (Math.abs(x) < m) q.metal(new THREE.SphereGeometry(.06, 6, 4), mat4(x, y, .09)); } }
  const yr = alto * .52, R = luz * .52; q.color(...LATON); for (const f of [1, .66, .34]) q.metal(toro(R * f, .075 * (f + .2), 30, 7), mat4(0, yr, .12)); for (let i = 0; i < 8; i++) q.metal(caja(.075, R * .66, .08), new THREE.Matrix4().multiplyMatrices(mat4(0, yr, .12, 0, 0, i / 8 * TAU), mat4(0, R * .67, 0))); q.metal(new THREE.SphereGeometry(R * .17, 12, 8), mat4(0, yr, .14));
  G.pon(0, .06, 0); v.anima(p, 'gate', (k) => { G.g.position.y = G.y0 + ((p.open || 0) + (1 - (p.open || 0)) * k) * (alto - .5); });
}

/* ------------------------------------------------------------------ telas */
const REG = { verde: [0, .25, .25, 1], granate: [.25, .25, .5, 1], alfombra: [.5, .5, 1, 1], mapa: [.5, .25, .75, .5], cuero: [.75, .25, 1, .5], lona: [.5, 0, 1, .25], pverde: [0, .125, .125, .25], pgranate: [.125, .125, .25, .25], pcrudo: [.25, .125, .375, .25] };
/** paño: rejilla deformada por fn(u,v) → [x,y,z]; reg = región del atlas */
export function pano(o, reg, nu, nv, fn, { viento = () => 0, k = 1 } = {}) {
  const L = o.lote('tela'), [a, b, c, d] = REG[reg], e = .003; L.cabe((nu + 1) * (nv + 1), nu * nv * 6); const i0 = L.n, P = (u, v) => fn(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, q = P(u, v), x1 = P(u + .02, v), x0 = P(u - .02, v), y1 = P(u, v + .02), y0 = P(u, v - .02), A = x1.map((t, m) => t - x0[m]), B = y1.map((t, m) => t - y0[m]);
    o._v(L, q[0], q[1], q[2], A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0], a + e + (c - a - 2 * e) * u, b + e + (d - b - 2 * e) * v, typeof k === 'function' ? k(u, v) : k, 0, viento(u, v)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = i0 + j * (nu + 1) + i, B = A + 1, C = A + nu + 1, D = C + 1; for (const q of [A, B, D, A, D, C]) L.i[L.ni++] = q; }
}
export function banner(o, p, r, v) {   // cuelga de su asta a la altura height; mira al frente de la pieza
  const w = p.width || 1.2, H = p.height || 4, l = p.length || Math.min(H - .8, w * 3), z = .22, reg = v.pano(p), f = r() * 6; o.color(...LATON); o.metal(cil(.035, .035, w + .5, 8), mat4(0, H, z, 0, 0, PI / 2)); for (const s of [-1, 1]) { o.metal(new THREE.ConeGeometry(.075, .2, 8), mat4(s * (w / 2 + .33), H, z, 0, 0, -s * PI / 2)); o.metal(caja(.05, .05, z + .05), mat4(s * w * .42, H, z / 2)); }
  o.color(1, 1, 1); pano(o, reg, 6, 12, (u, t) => { const q = 1 - t; return [(u - .5) * w * (1 - .03 * q), H - .03 - q * l, z + .03 + Math.sin(u * 9 + f + q * 1.5) * .055 * (.2 + q) + q * q * .10]; }, { viento: (u, t) => (1 - t) ** 1.5 * .55, k: (u, t) => .78 + .22 * t });
}
export function rug(o, p, r) { o.color(1, 1, 1); const a = r() * 6; pano(o, 'alfombra', 10, 8, (u, t) => [(u - .5) * p.width, .035 + .012 * Math.sin(u * 13 + a) * Math.sin(t * 9 + a), -(t - .5) * p.depth], { k: 1 }); }

/* ------------------------------------------------------------------ refugio */
const tabla = (o, r, x, y, z, w, h, d, q = {}) => { const k = r.e(.75, 1.15); o.color(k, k * .94, k * .86); o.esc = .9; o.bloque('madera', x, y, z, w, h, d, { bev: .014, jit: .005, r, kb: .6, ...q }); };
export function table(o, p, r, v) {   // la caja de interacción es width × depth × height
  const w = p.width || 2, d = p.depth || 1.1, H = p.height || .8; const n = Math.max(3, Math.round(d / .22)); for (let i = 0; i < n; i++) tabla(o, r, r.s(.02), H - .07, -d / 2 + (i + .5) * d / n, w + r.s(.03), .07, d / n - .008); for (const a of [-1, 1]) { for (const b of [-1, 1]) tabla(o, r, a * (w / 2 - .14), 0, b * (d / 2 - .12), .11, H - .06, .11); tabla(o, r, a * (w / 2 - .14), .16, 0, .07, .09, d - .3); } tabla(o, r, 0, .18, 0, w - .3, .08, .07);
  if (p.map === false) return; o.color(1, 1, 1); const m = o.m.clone(); o.m.multiply(mat4(.05, H + .012, 0, 0, .14)); pano(o, 'mapa', 6, 5, (u, t) => [(u - .5) * w * .62, .006 + .05 * (Math.max(0, u - .9) * 8) ** 2 * .3 + .05 * (Math.max(0, .1 - u) * 8) ** 2 * .3, -(t - .5) * d * .72]); o.m.copy(m);
  for (let i = 0; i < 3; i++) { o.color(.95, .86, .66); o.geo('tela', cil(.03, .03, .42, 8), mat4(w * .38, H + .035 + (i > 1 ? .05 : 0), d * (-.28 + (i % 2) * .08 + (i > 1 ? .04 : 0)), 0, .4 + i * .1, PI / 2), { uv: (t, x, y) => { t[0] = .53 + x; t[1] = .3 + y * .3; } }); }
  o.color(...LATON); o.metal(cil(.05, .07, .05, 10), mat4(-w * .36, H + .025, d * .22)); o.color(1.4, 1.3, 1.05); o.geo('tela', cil(.022, .026, .13, 7), mat4(-w * .36, H + .11, d * .22), { uv: (t) => { t[0] = .28; t[1] = .18; } }); if (!p.unlit) v.fuego(o, p, -w * .36, H + .17, d * .22, .045, .28);
  o.color(...LATON); o.metal(toro(.075, .010, 14, 5), mat4(w * .12, H + .03, d * .30, PI / 2)); for (const s of [-1, 1]) o.metal(caja(.012, .012, .22), mat4(-w * .02 + s * .03, H + .035, d * .32, 0, s * .22));
}
export function stool(o, p, r) { const R = (p.width || .44) / 2, H = p.height || .46; o.color(.95, .88, .78); o.esc = .9; o.geo('madera', cil(R, R * .94, .07, 14), mat4(0, H - .035, 0), { eu: .8, ev: .3, uv: (t, x, y, z) => { t[0] = x; t[1] = z; } }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + r(); o.geo('madera', cil(.025, .035, H, 7), mat4(Math.cos(a) * R * .66, H / 2 - .03, Math.sin(a) * R * .66, Math.sin(a) * .16, 0, -Math.cos(a) * .16), { eu: .2, ev: .5 }); } }
export function bed(o, p, r) {   // jergón con manta doblada y almohada
  const w = p.width || 1, d = p.depth || 2.1, H = p.height || .34; for (const s of [-1, 1]) { tabla(o, r, s * (w / 2 - .05), 0, 0, .09, H * .8, d); tabla(o, r, 0, 0, s * (d / 2 - .05), w, H * .8 + (s < 0 ? .28 : 0), .09); }
  const col = (reg, c, k0, k1, y, g) => { o.color(...c); pano(o, reg, 8, 10, (u, t) => { const q = Math.min(u, 1 - u) * 2, e = Math.min(1, q * 5), z = -d / 2 + d * (k0 + (k1 - k0) * (1 - t)); return [(u - .5) * w * g, y * (.55 + .45 * Math.sqrt(e)) + .02 * Math.sin(u * 11 + t * 7), z]; }, { k: (u) => .6 + .4 * Math.min(1, Math.min(u, 1 - u) * 8) }); };
  col('lona', [1.1, 1.02, .88], .03, .99, H + .08, .96); col('pverde', [1, 1, 1], .42, .98, H + .13, 1.04); col('pcrudo', [1.2, 1.15, 1], .36, .46, H + .16, 1.05); o.color(1.25, 1.18, 1.02); o.geo('tela', new THREE.SphereGeometry(1, 14, 8), mat4(0, H + .14, -d / 2 + .30, 0, .06, 0, [w * .36, .10, .19]), { uv: (t, x, y) => { t[0] = .62 + x * .08; t[1] = .12 + y * .05; }, k: (x, y) => .7 + .3 * y });
}
export function shelf(o, p, r) {   // estantería con frascos, libros y rollos
  const w = p.width || 1.6, d = p.depth || .4, H = p.height || 2; for (const s of [-1, 1]) tabla(o, r, s * (w / 2 - .04), 0, 0, .07, H, d); const n = Math.max(2, Math.round(H / .5)); for (let i = 0; i <= n; i++) { const y = .06 + (H - .12) * i / n; tabla(o, r, 0, y, 0, w - .08, .05, d); if (i === n) break; let x = -w / 2 + .14; while (x < w / 2 - .14) { const k = r(), h = r.e(.14, .30); if (k < .45) { o.color(...r.de([[.9, .2, .14], [.16, .36, .34], [.55, .38, .2], [.32, .26, .22]])); o.esc = .5; o.geo('tela', caja(.05, h, d * .6), mat4(x, y + .05 + h / 2, 0, 0, 0, r.s(.06)), { uv: (t, a, b) => { t[0] = .8 + a; t[1] = .35 + b * .3; } }); x += .062; } else if (k < .75) { o.color(...r.de([[.5, .62, .50], [.66, .50, .34], [.44, .50, .62]])); const R = r.e(.045, .075); o.geo('piedra', new THREE.LatheGeometry(V2([[0, 0], [R, .01], [R * 1.1, h * .5], [R * .5, h * .72], [R * .55, h * .84]]), 9), mat4(x + R, y + .05, r.s(.05)), { eu: .05, ev: .05 }); x += R * 2 + .05; } else x += r.e(.08, .2); } }
}
export function bag(o, p, r) {   // botiquín de cuero con tapa, correas y cruz de tres anillos en latón
  const w = p.width || .6, d = p.depth || .34, h = p.height || .4; o.color(1.15, 1, .9); const uv = (t, x, y, z) => { t[0] = .87 + (x + z) * .16; t[1] = .375 + y * .2; }; o.geo('tela', new THREE.SphereGeometry(1, 16, 12), mat4(0, h * .46, 0, 0, 0, 0, [w * .52, h * .50, d * .55]), { uv, k: (x, y) => .55 + .45 * Math.max(0, y + .4) }); o.color(.9, .74, .62); o.geo('tela', new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, 1.5), mat4(0, h * .50, .01, .18, 0, 0, [w * .55, h * .52, d * .62]), { uv }); o.color(...LATON); for (const s of [-1, 1]) o.metal(caja(.06, .05, .03), mat4(s * w * .24, h * .5, d * .60)); for (const k of [.09, .055]) o.metal(toro(k, .008, 14, 5), mat4(0, h * .5, d * .62, -.2)); o.color(.8, .6, .5); o.geo('tela', toro(w * .30, .022, 14, 6, PI), mat4(0, h * .88, 0), { uv }); void r;
}
/** relieve: losa de arenisca con un rostro que escucha (cruce); mira al frente */
export function relief(o, p, r, v) {
  const w = p.width || 2.2, H = p.height || 3, base = v.tono(p); o.agua = v.agua(p) * .12; tono(o, r, base, .04); o.musgo = v.humedad(p) * .3; o.bloque('piedra', 0, 0, .10, w, H, .30, { bev: .06, esq: .05, jit: .01, r, kb: .5 }); o.color(...base.map((c) => c * .72)); o.poli('piedra', [[-w * .42, H * .06, .262], [w * .42, H * .06, .262], [w * .42, H * .94, .262], [-w * .42, H * .94, .262]], [0, 0, 1], .7);
  const n = o.fino ? 46 : 24, m = o.fino ? 62 : 32, g = new THREE.PlaneGeometry(w * .82, H * .86, n, m), P = g.attributes.position, G = (x, y, a, b, c, d) => Math.exp(-(((x - a) / c) ** 2 + ((y - b) / d) ** 2));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) / w * 2, y = P.getY(i) / H * 2; const cara = Math.max(0, 1 - ((x + .04) / .36) ** 2 - ((y - .24) / .40) ** 2); let z = Math.sqrt(cara) * .30; z += .10 * G(x, y, -.05, .18, .06, .14) - .06 * G(x, y, -.19, .30, .09, .035) - .06 * G(x, y, .11, .30, .09, .035) + .045 * G(x, y, -.04, -.01, .10, .03) - .035 * G(x, y, -.04, -.035, .09, .012);
    const rc = Math.hypot(x + .04, (y - .30) * .88); z += (rc > .36 && y > -.55 ? .13 * Math.max(0, 1 - Math.abs(rc - .47) / .14) * (.72 + .28 * Math.sin(Math.atan2(y - .3, x) * 13 + rc * 34)) : 0); z += .20 * Math.max(0, 1 - ((x - .02) / .22) ** 2) * (y < -.05 && y > -.42 ? .75 : 0) * .6; z += y < -.30 ? .15 * Math.max(0, 1 - (x / (.40 + (-.30 - y) * .8)) ** 2) * (.8 + .2 * Math.cos(x * 26 + y * 4)) : 0; z += .22 * G(x, y, .36, .20, .07, .15) + .12 * G(x, y, .44, -.10, .08, .22) + .10 * G(x, y, .43, -.38, .10, .20);
    P.setZ(i, Math.min(.42, z) * .62); } g.computeVertexNormals(); o.color(...base.map((c) => c * 1.04)); o.geo('piedra', g, mat4(0, H * .5, .27), { eu: w * .3, ev: H * .3, k: (x, y, z) => .70 + Math.min(.30, z * 1.6) });
}
/** luz del día que entra por una grieta: haz aditivo que se apaga hacia el suelo (sin luz real) */
export function shaft(o, p, r, v) { v.haz(p); void o; void r; }
export { cinta, CALIZA };
