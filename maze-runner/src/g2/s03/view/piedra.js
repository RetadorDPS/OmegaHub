/* G2 · S03 · Arquitectura: cada función recibe (o: Obra ya colocada en la pieza, p: pieza, r: azar de la pieza, v: vista).
   Medidas de la pieza: width = ancho (+X local), depth = fondo (Z local), height = alto. */
import * as THREE from '../../../../vendor/three.module.js';
import { mat4 } from './geo.js';

const PI = Math.PI, TAU = PI * 2;
export const CALIZA = [.98, .93, .84], SOMBRA = [.60, .57, .53], NOCHE = [.74, .80, .92];
export function tono(o, r, base = CALIZA, k = .10) { const q = 1 + r.s(k), c = r.s(k * .35); o.color(base[0] * (q + c), base[1] * q, base[2] * (q - c)); }
/** latón envejecido, bronce, hierro */
export const LATON = [1.18, 1.06, .86], BRONCE = [.46, .40, .34], HIERRO = [.24, .245, .27];

/* ------------------------------------------------------------------ suelos */
/** enlosado a rompejunta: losas de 1,1–2,2 u con juntas, alguna partida y otra que falta */
export function losas(o, p, r, v, { w = p.width, d = p.depth, y = 0, fila = 1.45, base = v.tono(p), sin = [], faltan = .02, musgo = v.humedad(p) } = {}) {
  o.color(.80, .80, .70); o.agua = v.agua(p); o.esc = .3; o.musgo = 0;
  o.poli('tierra', [[-w / 2, y - .055, -d / 2], [w / 2, y - .055, -d / 2], [w / 2, y - .055, d / 2], [-w / 2, y - .055, d / 2]], [0, 1, 0], .62);
  o.esc = .42; const g = .022, nf = Math.max(1, Math.round(d / fila)), f = d / nf;
  for (let i = 0; i < nf; i++) {
    const z0 = -d / 2 + i * f, z1 = z0 + f; let x = -w / 2;
    while (x < w / 2 - .05) {
      let l = r.e(1.1, 2.2); if (x + l > w / 2 - .8) l = w / 2 - x;
      const x1 = x + l, cx = (x + x1) / 2, cz = (z0 + z1) / 2, W = o.m.elements, wx = W[0] * cx + W[8] * cz + W[12], wz = W[2] * cx + W[10] * cz + W[14]; const de = x; x = x1;
      if (sin.some((s) => Math.hypot(wx - s.x, wz - s.y) < s.r - .9)) continue;
      if (r() < faltan) {   // losa perdida: fragmentos hundidos entre la hierba
        for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { if (r() < .3) continue; const sx = (x1 - de) / 3, sz = f / 2, X = de + (b + .5) * sx + r.s(.05), Z = z0 + (a + .5) * sz + r.s(.05), h = r.e(.36, .46); tono(o, r, base.map((c) => c * .9), .12); o.musgo = Math.min(1, musgo * 1.5 + .2); o.bloque('piedra', X, y - .12, Z, sx * h * 2, .12 - r.e(.01, .045), sz * h * 2, { yaw: r.s(.25), bev: .025, esq: r.e(.05, .16), jit: .03, r, kb: .3, inclina: .06 }); }
        continue;
      }
      const jx = () => r.s(.035), Q = [[de + g, z0 + g], [x1 - g, z0 + g], [x1 - g, z1 - g], [de + g, z1 - g]].map((q) => [q[0] + jx(), q[1] + jx()]);
      tono(o, r, base, .13); o.musgo = musgo * r.e(.45, 1.05);
      const alza = y + r.s(.012), op = { bev: .022, jit: 0, r, kb: .2, inclina: .006 };
      if (r() < .24) {   // partida: dos trozos con la grieta abierta y a distinta altura
        const u = r.e(.3, .7), t = r.e(.3, .7), A = [Q[0][0] + (Q[1][0] - Q[0][0]) * u, Q[0][1]], B = [Q[3][0] + (Q[2][0] - Q[3][0]) * t, Q[2][1]], e = .014;
        o.prisma('piedra', [Q[0], [A[0] - e, A[1]], [B[0] - e, B[1]], Q[3]], y - .1, alza, op); o.prisma('piedra', [[A[0] + e, A[1]], Q[1], Q[2], [B[0] + e, B[1]]], y - .1, y + r.s(.018), op);
      } else o.prisma('piedra', Q, y - .1, alza, op);
    }
  }
  o.musgo = 0;
}
export function floor(o, p, r, v) {
  const s = p.surfaceId || '';
  if (/grass|hierba|earth|tierra/.test(s)) { o.color(1, 1.05, .82); o.agua = v.agua(p); o.esc = .28; const n = Math.max(1, Math.round(p.width / 3)), m = Math.max(1, Math.round(p.depth / 3));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = -p.width / 2 + i * p.width / n, b = -p.depth / 2 + j * p.depth / m; o.poli('tierra', [[a, 0, b], [a + p.width / n, 0, b], [a + p.width / n, 0, b + p.depth / m], [a, 0, b + p.depth / m]], [0, 1, 0], 1); }
    return; }
  if (/wood|madera/.test(s)) { const n = Math.round(p.width / .24); for (let i = 0; i < n; i++) { const q = r.e(.75, 1.1); o.color(q, q * .95, q * .9); o.esc = 1; o.bloque('madera', -p.width / 2 + (i + .5) * p.width / n, -.12, 0, p.width / n - .012, .12 + r.s(.008), p.depth, { bev: .012, r, kb: .3 }); } return; }
  losas(o, p, r, v, { sin: v.redondas(p), fila: /cobble|adoquin/.test(s) ? .62 : 1.45 });
}
/** cinta de latón grabado en arco (a0→a1, radio medio R, ancho w): canto, relieve y cerco de piedra */
export function cinta(o, R, w, a0, a1, y, r, { banda = 0, t = .035, n = null, col = LATON } = {}) {
  n ??= Math.max(3, Math.ceil(Math.abs(a1 - a0) * R / .55)); const L = o.lote('metal'), v0 = banda ? .632 : .758, v1 = banda ? .742 : .992; L.cabe((n + 1) * 8, n * 18); o.color(...col);
  const i0 = L.n, a_u = (a) => (a - a0) * R / w * (banda ? .1185 : .25);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), u = a_u(a), q = .92 + .08 * Math.sin(a * 9), A = R - w / 2, B = R + w / 2, e = .012;
    o._v(L, c * A, y, s * A, -c, .3, -s, u, v0, .35); o._v(L, c * (A + e), y + t, s * (A + e), -c * .5, 1, -s * .5, u, v0, q);
    o._v(L, c * (A + e), y + t, s * (A + e), 0, 1, 0, u, v0, q); o._v(L, c * (B - e), y + t, s * (B - e), 0, 1, 0, u, v1, q);
    o._v(L, c * (B - e), y + t, s * (B - e), c * .5, 1, s * .5, u, v1, q); o._v(L, c * B, y, s * B, c, .3, s, u, v1, .35);
  }
  for (let i = 0; i < n; i++) { const b = i0 + i * 6; for (const k of [0, 2, 4]) { const A = b + k, B = b + k + 1, C = b + k + 6, D = b + k + 7; for (const q of [A, C, B, B, C, D]) L.i[L.ni++] = q; } }
}
/** cinta recta de latón a lo largo de X local */
export function strip(o, p, r) {
  const L = o.lote('metal'); const w = p.depth || .5; let x = -p.width / 2; const fin = p.width / 2, t = .03, v0 = .758, v1 = .992;
  while (x < fin - .1) {
    const l = Math.min(r.e(1.6, 4.2), fin - x), x1 = x + l - .03; o.color(...LATON.map((c) => c * r.e(.86, 1.06)));
    if (r() > .10) { L.cabe(12, 18); const y = r.s(.006), W = w / 2, i0 = L.n, u0 = r(), u1 = u0 + l / w * .25;
      for (const [xx, u] of [[x, u0], [x1, u1]]) { o._v(L, xx, y - .03, -W, 0, .2, -1, u, v0, .4); o._v(L, xx, y + t, -W + .012, 0, 1, -.5, u, v0, 1); o._v(L, xx, y + t, -W + .012, 0, 1, 0, u, v0, 1); o._v(L, xx, y + t, W - .012, 0, 1, 0, u, v1, 1); o._v(L, xx, y + t, W - .012, 0, 1, .5, u, v1, 1); o._v(L, xx, y - .03, W, 0, .2, 1, u, v1, .4); }
      for (const k of [0, 2, 4]) { const A = i0 + k, B = A + 1, C = A + 6, D = A + 7; for (const q of [A, B, C, B, D, C]) L.i[L.ni++] = q; } }
    x += l;
  }
}
/** plaza circular: losas en corona y tres anillos de latón partidos (motivo de los mecanismos y la orientación) */
export function ring(o, p, r, v, { laton = p.brass !== false } = {}) {
  const R = p.width / 2, y = .02, base = v.tono(p), mu = v.humedad(p) * .7; o.agua = v.agua(p); o.esc = .42;
  o.color(.8, .8, .7); { const n = 40, P = []; for (let i = 0; i < n; i++) P.push([Math.cos(i / n * TAU) * R, y - .05, Math.sin(i / n * TAU) * R]); o.poli('tierra', P, [0, 1, 0], .55); }
  const cor = []; let a = R; while (a > 1.5) { const h = Math.min(r.e(1.0, 1.45), a - .7); cor.push([a - h, a]); a -= h; } cor.push([0, a]);
  for (const [A, B] of cor) {
    const n = Math.max(A ? 7 : 1, Math.round(B * TAU / r.e(1.5, 2.0))), g0 = r() * TAU;
    if (!A) { const P = []; for (let i = 0; i < 14; i++) P.push([Math.cos(i / 14 * TAU) * (B - .02), Math.sin(i / 14 * TAU) * (B - .02)]); tono(o, r, base, .06); o.musgo = mu * .5; o.prisma('piedra', P, y - .1, y, { bev: .02, r, kb: .2 }); continue; }
    for (let i = 0; i < n; i++) {
      const g = .02 / B, a0 = g0 + i / n * TAU + g, a1 = g0 + (i + 1) / n * TAU - g, P = [], k = Math.max(2, Math.ceil((a1 - a0) * B / .8));
      for (let j = 0; j <= k; j++) { const q = a0 + (a1 - a0) * j / k; P.push([Math.cos(q) * (B - .02), Math.sin(q) * (B - .02)]); }
      for (let j = k; j >= 0; j--) { const q = a0 + (a1 - a0) * j / k; P.push([Math.cos(q) * (A + .02), Math.sin(q) * (A + .02)]); }
      tono(o, r, base, .12); o.musgo = mu * r.e(.4, 1.1);
      const alto = y + r.s(.010), op = { bev: .02, r, kb: .2, inclina: .004 };
      if (r() < .2) { const m = Math.ceil(k / 2), a_ = [P[m][0], P[m][1]], b_ = [P[2 * k + 1 - m][0] + r.s(.2), P[2 * k + 1 - m][1] + r.s(.2)]; o.prisma('piedra', [...P.slice(0, m), a_, b_, ...P.slice(2 * k + 2 - m)], y - .1, alto, op); o.prisma('piedra', [a_, ...P.slice(m + 1, 2 * k + 1 - m), b_], y - .1, y + r.s(.012), op); }
      else o.prisma('piedra', P, y - .1, alto, op);
    }
  }
  o.musgo = 0;
  if (laton) for (const [f, w, b] of R > 9 ? [[.93, .95, 0], [.76, .5, 1], [.60, .8, 0], [.42, .55, 0], [.24, .46, 1], [.12, .34, 0]] : [[.90, .46, 0], [.62, .36, 0], [.36, .20, 1]]) {   // tres anillos: tramos que giran entre sí, con huecos
    const n = 4, g = r() * TAU; for (let i = 0; i < n; i++) { const a0 = g + i / n * TAU + r.e(.03, .1), a1 = g + (i + 1) / n * TAU - r.e(.16, .62); if (a1 - a0 > .3) cinta(o, R * f, Math.min(w, R * .09), a0, a1, y + .002, r, { banda: b, col: LATON.map((c) => c * r.e(.85, 1.05)) }); }
  }
}

/* ------------------------------------------------------------------ muros */
/** hilada de sillares en una cara: sólo lo que se ve (frente y biseles) */
export function cara(o, w, z, s, y0, y1, r, base, fino, mu) {
  let y = y0, k = 0; const alto = fino ? .56 : .95;
  while (y < y1 - .05) {
    let h = r.e(alto * .85, alto * 1.15); if (y + h > y1 - alto * .5) h = y1 - y;
    let x = -w / 2; const des = (k++ % 2) * .5;
    while (x < w / 2 - .01) {
      let l = r.e(fino ? .75 : 1.5, fino ? 1.45 : 2.6) * (x === -w / 2 && des ? .6 : 1); if (x + l > w / 2 - .5) l = w / 2 - x;
      const g = .012, a = x + g, b = x + l - g, c = y + g, d = y + h - g, q = r() < .16 ? r.e(.03, .06) : r.e(0, .028), e = .026, Z = z + s * q, z0 = z - s * .03, kao = Math.min(1, .55 + (y - y0) * .5 + .12);
      tono(o, r, base, .12); o.musgo = mu * r.e(.3, 1.1) * (y < 1.1 ? 1.25 : .8); const ou = r() * 7, ov = r() * 7, j = () => r.s(.010);
      const A = [[a, c, z0], [b, c, z0], [b, d, z0], [a, d, z0]], B = [[a + e + j(), c + e + j(), Z], [b - e + j(), c + e + j(), Z], [b - e + j(), d - e + j(), Z], [a + e + j(), d - e + j(), Z]];
      o.poli('piedra', B, [0, 0, s], [kao * .92, kao * .92, 1, 1], ou, ov);
      if (fino) for (let i = 0; i < 4; i++) { const t = (i + 1) % 4; o.poli('piedra', [A[i], A[t], B[t], B[i]], [[0, -1, .5 * s], [1, 0, .5 * s], [0, 1, .5 * s], [-1, 0, .5 * s]][i], [.4, .4, .95, .95], ou, ov); }
      x += l;
    }
    y += h;
  }
}
/** muro: zócalo, hiladas en las caras vistas, cantos y remate de grandes bloques; `caps` recorta la altura con el índice de la pieza */
export function wall(o, p, r, v) {
  const w = p.width, d = p.depth || 1, H = p.height || 4, base = v.tono(p), mu = v.humedad(p), fino = o.fino; const zoc = Math.min(.62, H * .3), cap = Math.min(.42, H * .3), prot = .10;
  o.agua = v.agua(p) * .6;
  tono(o, r, base.map((c) => c * .62), .04); o.bloque('piedra', 0, -.1, 0, w - .02, H - cap + .1, d - .06, { bev: 0, r, kb: .5 });
  // zócalo
  for (const s of [-1, 1]) { let x = -w / 2; while (x < w / 2 - .01) { let l = r.e(1.0, 1.9); if (x + l > w / 2 - .6) l = w / 2 - x; tono(o, r, base.map((c) => c * .94), .1); o.musgo = mu * r.e(.8, 1.5); o.bloque('piedra', x + l / 2, -.1, s * (d / 2 + prot / 2 - .1), l - .02, zoc + .1 + r.s(.03), prot + .2, { bev: .05, jit: .014, r, kb: .42 }); x += l; } }
  if (H - cap > zoc + .1) { cara(o, w, d / 2, 1, zoc - .02, H - cap, r, base, fino, mu); cara(o, w, -d / 2, -1, zoc - .02, H - cap, r, base, fino, mu);
    o.color(...base.map((c) => c * .9)); for (const s of [-1, 1]) for (let y = zoc; y < H - cap - .05;) { let h = r.e(.5, .65); if (y + h > H - cap - .3) h = H - cap - y; tono(o, r, base, .1); o.musgo = mu * .6; const x = s * w / 2, q = x + s * r.e(0, .03); o.poli('piedra', [[q, y + .012, -d / 2], [q, y + .012, d / 2], [q, y + h - .012, d / 2], [q, y + h - .012, -d / 2]], [s, 0, 0], [.75, .75, 1, 1], r() * 7, r() * 7); y += h; } }
  // remate: bloques grandes, algunos alzados
  if (p.cap !== false) { let x = -w / 2; const vuela = .14; while (x < w / 2 - .01) { let l = r.e(.85, 1.6); if (x + l > w / 2 - .55) l = w / 2 - x; tono(o, r, base.map((c) => c * 1.05), .08); o.musgo = mu * r.e(.2, 1.0);
    const q = r(), sube = q < .13 ? r.e(.34, .62) : q < .34 ? r.e(.14, .30) : r.e(-.03, .03), ex = (x === -w / 2 ? vuela * .5 : 0), fx = (x + l > w / 2 - .01 ? vuela * .5 : 0);
    if (r() > .035) o.bloque('piedra', x + l / 2 + (fx - ex) / 2, H - cap, r.s(.02), l - .016 + ex + fx, cap + sube, d + vuela * 2 + r.s(.03), { bev: .055, esq: .07, jit: .016, r, kb: .62 }); x += l; } }
  if (p.cap !== false && p.pilares !== false && w > 3) {   // machones que rompen la línea del remate, uno cada 4–6 m
    const n = Math.max(1, Math.round(w / 5.2)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n + r.s(w / n * .18), a = r.e(.95, 1.3), b = d + .34, t = H + r.e(.34, .60);
      const pon = (y, h, k, c = 1, bev = .05) => { tono(o, r, base.map((z) => z * c), .07); o.musgo = mu * r.e(.4, 1.2); o.bloque('piedra', x, y, 0, a + k, h, b + k, { bev, esq: .06, jit: .014, r, kb: y < .1 ? .42 : .72 }); };
      pon(-.1, .6, .22, .95); let y = .5; const fin = H - .30; while (y < fin - .1) { let h = r.e(.5, .7); if (y + h > fin - .3) h = fin - y; pon(y, h - .012, r.s(.02)); y += h; }
      pon(fin, .18, .16, 1.02); pon(fin + .18, t - fin - .18, .34, 1.07, .075); if (r() < .55) pon(t, .20, .02, 1.05, .06); } }
  o.musgo = 0;
}
/** pilastra o contrafuerte: base escalonada, fuste de sillares y remate */
export function buttress(o, p, r, v) {
  const w = p.width || 1.3, d = p.depth || 1.3, H = p.height || 5, base = v.tono(p), mu = v.humedad(p); o.agua = v.agua(p) * .5;
  const pon = (y, h, a, b, t = 1, bev = .045) => { tono(o, r, base.map((c) => c * t), .08); o.musgo = mu * r.e(.4, 1.1); o.bloque('piedra', 0, y, 0, a, h, b, { bev, esq: .05, jit: .014, r, kb: y < .1 ? .42 : .7 }); };
  pon(-.1, .55, w + .36, d + .36, .95, .06); pon(.45, .24, w + .18, d + .18, 1, .06);
  let y = .69; const fin = H - .62; while (y < fin - .1) { let h = r.e(.48, .68); if (y + h > fin - .3) h = fin - y; pon(y, h - .012, w + r.s(.025), d + r.s(.025)); y += h; }
  pon(fin, .20, w + .16, d + .16, 1.02); pon(fin + .20, .42, w + .34, d + .34, 1.06, .07); pon(fin + .62, .24, w * .72, d * .72, 1.05, .06); o.musgo = 0;
}
/** columna redonda con basa, éntasis y capitel; sostiene lo que diga la altura */
export function column(o, p, r, v) {
  const R = (p.width || 1) / 2, H = p.height || 4, base = v.tono(p), sg = o.fino ? 14 : 9; o.agua = v.agua(p) * .5; const mu = v.humedad(p);
  tono(o, r, base, .05); o.musgo = mu; o.bloque('piedra', 0, -.1, 0, R * 2.5, .42, R * 2.5, { bev: .05, esq: .06, jit: .01, r, kb: .4 });
  const T = (P, y, M) => o.geo('piedra', new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), sg), mat4(0, y, 0, 0, r() * 6, 0), { eu: R * 2.6, uv: (t, x, yy, z, u) => { t[0] = u * R * 2.6 + M; t[1] = yy * .42 + M; }, k: (x, yy) => Math.min(1, .62 + (y + yy) * .3) });
  T([[R * 1.18, 0], [R * 1.22, .08], [R * 1.12, .18], [R * 1.02, .22], [R * 1.0, .26]], .32, 1.3);
  let y = .58; const fin = H - .55; while (y < fin - .05) { let h = r.e(.8, 1.15); if (y + h > fin - .5) h = fin - y; tono(o, r, base, .08); o.musgo = mu * r.e(.3, .9); const q = 1 - (y / H) * .09; T([[R * q * .985, .005], [R * q, .035], [R * q * .985, h - .035], [R * q * .965, h - .005]], y, r() * 5); y += h; }
  T([[R * .90, 0], [R * .98, .05], [R * .92, .09], [R * 1.05, .20], [R * 1.22, .30]], fin, 2.2); o.bloque('piedra', 0, H - .26, 0, R * 2.6, .26, R * 2.6, { bev: .04, esq: .05, jit: .01, r, kb: .7 }); o.musgo = 0;
}
/** arco: jambas y dovelas; width = luz total, depth = grueso, height = alto exterior. Deja libre el paso */
export function arch(o, p, r, v, { jamba = Math.min(.95, p.width * .17) } = {}) {
  const w = p.width, d = p.depth || 1.4, H = p.height || 5, base = v.tono(p), mu = v.humedad(p), R = w / 2 - jamba, y0 = Math.max(1, H - R - .95); o.agua = v.agua(p) * .5;
  for (const s of [-1, 1]) { let y = -.1; while (y < y0 - .05) { let h = r.e(.5, .75); if (y + h > y0 - .35) h = y0 - y; tono(o, r, base, .1); o.musgo = mu * r.e(.4, 1.2); const q = y < 0 ? .14 : r.s(.02); o.bloque('piedra', s * (w / 2 - jamba / 2), y, 0, jamba + q, h - .012, d + q, { bev: .045, esq: .05, jit: .012, r, kb: y < 0 ? .45 : .75 }); y += h; }
    tono(o, r, base, .05); o.bloque('piedra', s * (w / 2 - jamba / 2), y0 - .16, 0, jamba + .22, .2, d + .22, { bev: .04, r, kb: .7 }); }
  const n = Math.max(7, Math.round(PI * R / .62) | 1), t = Math.min(.95, jamba) * .82;
  tono(o, r, base.map((c) => c * .5), .03); for (let i = 0; i < 12; i++) { const a = PI * i / 12, b = PI * (i + 1) / 12, z = d / 2 - .05, q = (x, k) => [Math.cos(x) * k, y0 + Math.sin(x) * k], [A, B, C, D] = [q(a, R + .02), q(a, R + t), q(b, R + t), q(b, R + .02)], m = (a + b) / 2;   // alma del arco: cierra las juntas
    for (const s of [-1, 1]) o.poli('piedra', [A, B, C, D].map((k) => [...k, s * z]), [0, 0, s], .6); o.poli('piedra', [[...A, -z], [...D, -z], [...D, z], [...A, z]], [-Math.cos(m), -Math.sin(m), 0], .4); o.poli('piedra', [[...B, -z], [...C, -z], [...C, z], [...B, z]], [Math.cos(m), Math.sin(m), 0], .6); }
  for (let i = 0; i < n; i++) {   // dovelas con sus cuatro caras y el intradós en sombra
    const g = .012, a0 = PI * i / n + g, a1 = PI * (i + 1) / n - g, cl = i === (n - 1) / 2 ? .14 : 0, z = d / 2 + (cl ? .07 : r.e(0, .025)), R1 = R + t + cl; tono(o, r, base.map((c) => c * 1.03), .1); o.musgo = mu * r.e(.1, .7);
    const q = (a, k) => [Math.cos(a) * k, y0 + Math.sin(a) * k], A = q(a0, R), B = q(a0, R1), C = q(a1, R1), D = q(a1, R), am = (a0 + a1) / 2, ou = r() * 6, ov = r() * 6;
    for (const s of [-1, 1]) o.poli('piedra', [A, B, C, D].map((k) => [k[0], k[1], s * z]), [0, 0, s], 1, ou, ov);
    o.poli('piedra', [[...A, -z], [...D, -z], [...D, z], [...A, z]], [-Math.cos(am), -Math.sin(am), 0], .5, ou, ov); o.poli('piedra', [[...B, -z], [...C, -z], [...C, z], [...B, z]], [Math.cos(am), Math.sin(am), 0], .9, ou, ov);
  }
  for (const s of [-1, 1]) for (const f of [-1, 1]) {   // enjutas hasta el remate
    const N = 6, Y = H - .42, P = [[s * w / 2, y0], [s * w / 2, Y]]; tono(o, r, base.map((c) => c * .93), .04);
    for (let i = N; i >= 0; i--) { const a = PI / 2 * i / N, X = Math.cos(a) * (R + t * .8); const yy = Math.min(Y, y0 + Math.sin(a) * (R + t * .8)); const a2 = PI / 2 * Math.max(0, i - 1) / N; if (i) { const X2 = Math.cos(a2) * (R + t * .8), y2 = Math.min(Y, y0 + Math.sin(a2) * (R + t * .8)); o.poli('piedra', [[s * X, yy, f * d * .46], [s * X2, y2, f * d * .46], [s * X2, Y, f * d * .46], [s * X, Y, f * d * .46]], [0, 0, f], .92); } }
    void P; }
  let x = -w / 2; while (x < w / 2 - .01) { let l = r.e(.9, 1.5); if (x + l > w / 2 - .5) l = w / 2 - x; tono(o, r, base.map((c) => c * 1.05), .08); o.musgo = mu * r.e(.2, 1); o.bloque('piedra', x + l / 2, H - .42, 0, l - .015, .42 + (r() < .2 ? .16 : 0), d + .3, { bev: .055, esq: .07, jit: .015, r, kb: .6 }); x += l; }
  o.musgo = 0;
}
/** hornacina o vano oscuro adosado a un muro: arco ciego con fondo en sombra */
export function niche(o, p, r, v) {
  const q = { ...p, depth: p.depth || .6 }; arch(o, q, r, v, { jamba: Math.min(.5, p.width * .2) }); o.color(.10, .09, .09); const w = p.width, H = p.height; o.poli('piedra', [[-w / 2 + .1, 0, -q.depth / 2 + .04], [w / 2 - .1, 0, -q.depth / 2 + .04], [w / 2 - .1, H - .4, -q.depth / 2 + .04], [-w / 2 + .1, H - .4, -q.depth / 2 + .04]], [0, 0, 1], [.5, .5, .2, .2]);
}
export function plinth(o, p, r, v) {
  const w = p.width, d = p.depth || w, H = p.height || 1, base = v.tono(p), mu = v.humedad(p); o.agua = v.agua(p) * .5; const e = H > .8 ? 3 : 2;
  for (let i = 0; i < e; i++) { const y = i === 0 ? -.1 : H * [.34, .72][i - 1] * (e === 2 ? 1.3 : 1), y1 = i === e - 1 ? H : H * [.34, .72][i] * (e === 2 ? 1.3 : 1), q = 1 - i * .13; tono(o, r, base, .07); o.musgo = mu * r.e(.7, 1.3); o.bloque('piedra', 0, y, 0, w * q, y1 - y, d * q, { bev: .05, esq: .07, jit: .014, r, kb: i ? .7 : .4 }); } o.musgo = 0;
}
/** escombro: sillares caídos y cascotes */
export function rubble(o, p, r, v) {
  const w = p.width, d = p.depth || w, n = Math.max(3, Math.round(w * d * 2.2)), base = v.tono(p); o.agua = v.agua(p) * .5;
  for (let i = 0; i < n; i++) { const s = r.e(.14, .62) * (i < n / 3 ? 1 : .55), a = r() * TAU, q = Math.sqrt(r()); tono(o, r, base, .1); o.musgo = v.humedad(p) * r.e(.4, 1.3); o.bloque('piedra', Math.cos(a) * q * w / 2, -.05, Math.sin(a) * q * d / 2, s * r.e(1, 1.7), s * r.e(.6, 1) + .05, s * r.e(.8, 1.2), { yaw: r() * PI, bev: .04, esq: .06, jit: .03, r, kb: .4, inclina: .22 }); } o.musgo = 0;
}
/** escalera: height = subida total, depth = desarrollo; el frente (+Z local) es el arranque de abajo */
export function stairs(o, p, r, v) {
  const w = p.width, H = p.height, D = p.depth, n = p.steps || Math.max(2, Math.round(H / .2)), h = H / n, f = D / n, base = v.tono(p); o.agua = v.agua(p) * .5;
  for (let i = 0; i < n; i++) { const z = D / 2 - (i + 1) * f; let x = -w / 2; while (x < w / 2 - .01) { let l = r.e(1.2, 2.2); if (x + l > w / 2 - .7) l = w / 2 - x; tono(o, r, base.map((c) => c * 1.04), .08); o.musgo = v.humedad(p) * r.e(.2, .9); o.bloque('piedra', x + l / 2, i * h - (i ? .02 : .1), z + f / 2 + .02, l - .012, h + (i ? .02 : .1) + r.s(.004), f + .05, { bev: .028, jit: .008, r, kb: .38 }); x += l; } }
  tono(o, r, base.map((c) => c * .7), .03); for (const s of [-1, 1]) o.poli('piedra', [[s * w / 2, -.1, D / 2], [s * w / 2, -.1, -D / 2], [s * w / 2, H - h, -D / 2]], [s, 0, 0], [.4, .4, .9]);
  o.poli('piedra', [[-w / 2, -.1, -D / 2], [w / 2, -.1, -D / 2], [w / 2, H - .02, -D / 2], [-w / 2, H - .02, -D / 2]], [0, 0, -1], [.4, .4, .9, .9]); o.musgo = 0;
}
/** balaustrada: pedestales, balaustres torneados y pasamanos */
export function balustrade(o, p, r, v) {
  const w = p.width, d = p.depth || .42, H = p.height || 1.05, base = v.tono(p), n = Math.max(1, Math.round(w / 2.6)), t = w / n, sg = o.fino ? 8 : 5; o.agua = v.agua(p) * .5; const mu = v.humedad(p);
  const pend = (p.slope || 0) / w;   // desnivel a lo largo de X local (escaleras)
  for (let i = 0; i <= n; i++) { const x = -w / 2 + i * t; tono(o, r, base, .07); o.musgo = mu * r.e(.2, 1); o.bloque('piedra', x, x * pend - .12, 0, .46, H + .12, .46, { bev: .035, jit: .008, r, kb: .5 }); o.bloque('piedra', x, x * pend + H, 0, .60, .16, .60, { bev: .045, esq: .04, jit: .01, r, kb: .75 }); }
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * t + .23, b = a + t - .46, roto = r() < .10; tono(o, r, base, .07);
    const riel = (y, hh, z) => { const A = [[a, y + a * pend, -z], [b, y + b * pend, -z], [b, y + b * pend, z], [a, y + a * pend, z]], B = A.map((q) => [q[0], q[1] + hh, q[2] * .86]); o.poli('piedra', B, [0, 1, 0], 1, i, y); for (const [k, m, s] of [[0, 1, -1], [2, 3, 1]]) o.poli('piedra', [A[k], A[m], B[m], B[k]], [0, 0, s], [.6, .6, 1, 1], i, y); };
    riel(-.06, .20, d / 2); if (roto) continue; riel(H - .16, .17, d / 2 + .02);
    const m = Math.max(2, Math.round((b - a) / .36)); for (let j = 0; j < m; j++) { const x = a + (j + .5) * (b - a) / m; o.geo('piedra', new THREE.LatheGeometry([[.075, 0], [.085, .04], [.05, .09], [.098, .28], [.085, .42], [.045, .58], [.07, .66], [.075, H - .30]].map(([q, y]) => new THREE.Vector2(q, y)), sg), mat4(x, .14 + x * pend, 0), { eu: .3, ev: .3, k: .92 }); }
  } o.musgo = 0;
}
/** puente: tablero transitable a la altura h de la pieza + balaustradas y arcos de sostén hasta el suelo (height = canto) */
export function bridge(o, p, r, v) {
  const w = p.width, d = p.depth, base = v.tono(p), alto = p.h || 3, canto = p.height || .55; const m = o.m.clone();
  losas(o, p, r, v, { faltan: 0, fila: 1.2 }); o.m.copy(m);
  tono(o, r, base.map((c) => c * .8), .03); for (const s of [-1, 1]) { let x = -w / 2; while (x < w / 2 - .01) { let l = r.e(.9, 1.6); if (x + l > w / 2 - .5) l = w / 2 - x; tono(o, r, base, .09); o.bloque('piedra', x + l / 2, -canto, s * (d / 2 - .12), l - .012, canto + .03, .5, { bev: .04, jit: .01, r, kb: .7 }); x += l; } }
  o.color(...base.map((c) => c * .5)); o.poli('piedra', [[-w / 2, -canto, -d / 2], [w / 2, -canto, -d / 2], [w / 2, -canto, d / 2], [-w / 2, -canto, d / 2]], [0, -1, 0], .45);
  if (p.arches !== false) { const n = Math.max(1, p.arches || Math.round(w / 6)), t = w / n; for (let i = 0; i < n; i++) { const q = { ...p, width: t, depth: d - .3, height: alto - canto + .40, h: 0 }; o.m.copy(m).multiply(mat4(-w / 2 + (i + .5) * t, -alto, 0)); arch(o, q, r, v, { jamba: Math.min(1, t * .17) }); } o.m.copy(m); }
  for (const s of [-1, 1]) if (p.rails !== false) { o.m.copy(m).multiply(mat4(0, 0, s * (d / 2 - .25))); balustrade(o, { ...p, depth: .36, height: 1.0, slope: 0 }, r, v); } o.m.copy(m);
}
/** torre redonda, tambor macizo o pretil curvo: arc = ángulo que ocupa */
export function curve(o, p, r, v) {
  const R = p.width / 2, H = p.height, d = p.depth || 1, A = p.arc || TAU, base = v.tono(p), mu = v.humedad(p), n = Math.max(6, Math.round(A * R / 1.25)); o.agua = v.agua(p) * .5;
  const cuna = (i, a, b, y0, y1, q, op) => { const e = .010 / R, a0 = -A / 2 + A * i / n + e, a1 = -A / 2 + A * (i + 1) / n - e, P = [[a0, b], [(a0 + a1) / 2, b], [a1, b], [a1, a], [(a0 + a1) / 2, a], [a0, a]].map(([t, k]) => [Math.sin(t) * k, Math.cos(t) * k]); o.prisma('piedra', P, y0, y1, { bev: .04, jit: .012, r, kb: q, ...op }); };
  tono(o, r, base.map((c) => c * .5), .03); for (let i = 0; i < n; i++) cuna(i, R + .06, R + d - .06, -.1, H - .3, .5, { bev: 0, jit: 0, tapa: false });   // alma: las juntas nunca dejan ver el otro lado
  let y = -.1; const fin = H - .4; let k = 0; while (y < fin - .05) { let h = r.e(.52, .72); if (y + h > fin - .3) h = fin - y; const s = (k++ % 2) * .5; for (let i = 0; i < n; i++) { const z = y < 0 ? .12 : r.e(0, .03); tono(o, r, base, .11); o.musgo = mu * r.e(.3, 1.1) * (y < 1 ? 1.3 : .8); cuna(i + (A >= TAU ? s : 0), R - z, R + d + z, y, y + h - .01, y < 0 ? .45 : .75, { tapa: false }); } y += h; }
  for (let i = 0; i < n; i++) { tono(o, r, base.map((c) => c * 1.05), .08); o.musgo = mu * r.e(.2, 1); cuna(i, R - .13, R + d + .13, fin, H + (r() < .16 ? r.e(.1, .25) : 0), .65, { bev: .055 }); } o.musgo = 0;
}
