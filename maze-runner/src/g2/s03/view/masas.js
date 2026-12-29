/* G2 · S03 · Masas de la Ciudadela real: terrazas macizas, muros altos, soportales con arcos rebajados, pilares, pretiles, puentes
   y escalas. Las caras llegan ya calculadas desde adapta.js; aquí sólo se labran. */
import * as THREE from '../../../../vendor/three.module.js';
import { mat4 } from './geo.js';
import { tono, cara, losas, balustrade, HIERRO } from './piedra.js';

const PI = Math.PI;
/** pone la obra en el plano de una cara: x a lo largo, +Z hacia fuera */
const enCara = (o, m, p, f) => { o.m.copy(m).multiply(mat4(f.x - p.x, 0, f.y - p.y, 0, Math.atan2(f.nx, f.ny), 0)); return o; };
const fila = (r, a, b, l0, l1, fn) => { let x = a; while (x < b - .01) { let l = r.e(l0, l1); if (x + l > b - l0 * .6) l = b - x; fn(x + l / 2, l, x); x += l; } };

export function masa(o, p, r, v) {
  const m = o.m.clone(), base = v.tono(p), mu = v.humedad(p), H = p.height, muro = H > 5; o.agua = v.agua(p) * .5;
  for (const [a, b, c, d] of p.techos) {   // arriba: losas que se pisan (4 m) o remate de muro alto
    o.m.copy(m).multiply(mat4((a + c) / 2 - p.x, H, (b + d) / 2 - p.y)); const q = { ...p, width: c - a, depth: d - b };
    if (muro) { tono(o, r, base.map((t) => t * 1.03), .08); const hz = q.width >= q.depth; fila(r, -(hz ? q.width : q.depth) / 2, (hz ? q.width : q.depth) / 2, 1.0, 1.9, (x, l) => { tono(o, r, base.map((t) => t * 1.05), .09); o.musgo = mu * r.e(.2, 1); const s = r() < .16 ? r.e(.2, .5) : r.s(.04); o.bloque('piedra', hz ? x : 0, -.45, hz ? 0 : x, (hz ? l : q.width) - .016, .45 + s, (hz ? q.depth : l) - .016, { bev: .06, esq: .06, jit: .015, r, kb: .6 }); }); }
    else losas(o, q, r, v, { faltan: .015, fila: 1.55, musgo: mu * .8 });
  }
  o.agua = v.agua(p) * .5;
  for (const f of p.lisas) { enCara(o, m, p, f); tono(o, r, base.map((t) => t * .92), .04); o.musgo = 0; o.poli('piedra', [[-f.w / 2, f.y0, -.01], [f.w / 2, f.y0, -.01], [f.w / 2, H - .1, -.01], [-f.w / 2, H - .1, -.01]], [0, 0, 1], [.85, .85, 1, 1], r() * 5, r() * 5); }
  for (const f of p.caras) { enCara(o, m, p, f); fachada(o, p, f, r, v, base, mu); }
  if (p.secreta) for (const f of p.caras) if (f.w <= 3 && f.y0 === 0) { enCara(o, m, p, f); o.color(.05, .045, .05); let x = r.s(.2); const P = []; for (let y = 0; y <= 2.9; y += .36) { x += r.s(.13); P.push([x, y, .05 + .16 * Math.sin(PI * y / 2.9)]); } for (let i = 0; i < P.length - 1; i++) { const [a, y, g] = P[i], [b, z, h] = P[i + 1]; o.poli('piedra', [[a - g, y, .035], [a + g, y, .035], [b + h, z, .035], [b - h, z, .035]], [0, 0, 1], .5); } }
  o.m.copy(m); o.musgo = 0;
}
/** fachada labrada: fondo, zócalo, hiladas, cornisa y machones en las costuras de manzana */
function fachada(o, p, f, r, v, base, mu) {
  const w = f.w, y0 = f.y0, H = f.y1, alto = f.bajo ? 3.45 : H, pie = y0 < .1, col = f.bajo ? base.map((c) => c * .86) : base, fino = o.fino && !f.bajo;
  tono(o, r, col.map((c) => c * .5), .03); o.musgo = 0; o.poli('piedra', [[-w / 2, y0 - .05, -.05], [w / 2, y0 - .05, -.05], [w / 2, alto, -.05], [-w / 2, alto, -.05]], [0, 0, 1], .5);
  const zoc = pie ? .58 : 0; if (pie) fila(r, -w / 2, w / 2, 1.0, 1.9, (x, l) => { tono(o, r, col.map((c) => c * .93), .1); o.musgo = mu * r.e(.8, 1.5); o.bloque('piedra', x, -.1, .02, l - .02, zoc + .1 + r.s(.03), .22, { bev: .05, jit: .012, r, kb: .42 }); });
  const cor = f.bajo ? 0 : .34; cara(o, w, 0, 1, y0 + zoc - .02, alto - cor, r, col, fino, mu);
  if (cor) fila(r, -w / 2, w / 2, .9, 1.7, (x, l) => { tono(o, r, col.map((c) => c * 1.05), .08); o.musgo = mu * r.e(.2, 1); o.bloque('piedra', x, H - cor, -.02, l - .014, cor - .01, .34, { bev: .05, esq: .04, jit: .012, r, kb: .6 }); });
  if (f.bajo || H - y0 < 2 || p.kind === 'grieta') return;
  if (f.sigue?.[1] && w > 1.5) machon(o, w / 2, y0, H, r, col, mu);   // la costura entre manzanas se tapa con un machón: ritmo cada 6 m
  if (!f.sigue?.[1] && r() < .5) machon(o, w / 2 - .5, y0, H, r, col, mu);
}
function machon(o, x, y0, H, r, base, mu) {
  const pon = (y, h, a, d, c = 1, bev = .045) => { tono(o, r, base.map((z) => z * c), .07); o.musgo = mu * r.e(.4, 1.2); o.bloque('piedra', x, y, d / 2 - .06, a, h, d + .1, { bev, esq: .045, jit: .012, r, kb: y < .1 ? .42 : .72 }); };
  if (y0 < .1) { pon(-.1, .66, 1.32, .30, .95, .06); } let y = y0 < .1 ? .56 : y0; const fin = H - .5; while (y < fin - .1) { let h = r.e(.5, .7); if (y + h > fin - .3) h = fin - y; pon(y, h - .012, 1.0 + r.s(.02), .17); y += h; } pon(fin, .16, 1.14, .24, 1.02); pon(fin + .16, .36, 1.32, .33, 1.07, .06);
}
/** arcada: dovelas de arco rebajado y tímpano entre y1 (canto de arriba) y las ménsulas; ancho w, grueso g */
export function arcada(o, w, g, r, v, base, mu, { top = 4, cla = 3.36, imp = 2.5, men = true, caras = [1, -1] } = {}) {
  const n = Math.max(5, Math.round(w / .62) | 1), a = w / 2 - (men ? .26 : 0), b = cla - imp, z = g / 2, X = (t) => -Math.cos(PI * t) * a, Y = (t) => imp + Math.sin(PI * t) ** .72 * b;
  for (const s of caras) { tono(o, r, base.map((c) => c * .52), .02); o.musgo = 0; for (let i = 0; i < 12; i++) { const t = i / 12, u = (i + 1) / 12; o.poli('piedra', [[X(t), Y(t) + .02, s * (z - .05)], [X(u), Y(u) + .02, s * (z - .05)], [X(u), top - .3, s * (z - .05)], [X(t), top - .3, s * (z - .05)]], [0, 0, s], .5); } }
  for (let i = 0; i < n; i++) {   // dovelas
    const e = .008, t = i / n + e, u = (i + 1) / n - e, cl = i === (n - 1) / 2, d = cl ? .06 : r.e(0, .03), al = .46 + (cl ? .10 : 0); tono(o, r, base.map((c) => c * 1.04), .10); o.musgo = mu * r.e(.1, .8); const A = [X(t), Y(t)], B = [X(u), Y(u)], nA = norma(t), nB = norma(u), C = [B[0] + nB[0] * al, Math.min(top - .34, B[1] + nB[1] * al)], D = [A[0] + nA[0] * al, Math.min(top - .34, A[1] + nA[1] * al)], ou = r() * 6, ov = r() * 6;
    for (const s of caras) o.poli('piedra', [A, B, C, D].map((q) => [...q, s * (z + d)]), [0, 0, s], [.85, .85, 1, 1], ou, ov); o.poli('piedra', [[...A, -z - d], [...B, -z - d], [...B, z + d], [...A, z + d]], [0, -1, 0], .42, ou, ov);
  }
  function norma(t) { const c = -Math.cos(PI * t) * .8, s = .45 + Math.sin(PI * t) * .6, l = Math.hypot(c, s); return [c / l, s / l]; }
  for (const s of caras) for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, y0 = Math.min(top - .36, Y(t) + .36), y1 = Math.min(top - .36, Y(u) + .36); if (top - .34 - Math.min(y0, y1) < .06) continue; tono(o, r, base.map((c) => c * .95), .09); o.musgo = mu * r.e(.2, 1); o.poli('piedra', [[X(t), y0, s * (z - .015)], [X(u), y1, s * (z - .015)], [X(u), top - .33, s * (z - .015)], [X(t), top - .33, s * (z - .015)]], [0, 0, s], .9, r() * 6, r() * 6); }
  if (men) for (const s of [-1, 1]) { const x = s * (w / 2 - .14); for (const [y, h, q, c] of [[imp - .62, .22, .30, .92], [imp - .41, .22, .44, .97], [imp - .20, top - .34 - imp + .2, .52, 1]]) { tono(o, r, base.map((k) => k * c), .07); o.musgo = mu * .7; o.bloque('piedra', x, y, 0, q, h, g + .02 + (q - .3) * .3, { bev: .04, esq: .03, jit: .008, r, kb: .55 }); o.poli('piedra', [[x - q / 2, y, -z], [x + q / 2, y, -z], [x + q / 2, y, z], [x - q / 2, y, z]], [0, -1, 0], .35); } }
  for (const s of caras) fila(r, -w / 2, w / 2, .9, 1.7, (x, l) => { tono(o, r, base.map((c) => c * 1.05), .08); o.musgo = mu * r.e(.2, 1); o.bloque('piedra', x, top - .34, s * (z - .12), l - .014, .33, .40, { bev: .05, esq: .04, jit: .012, r, kb: .6 }); });
}
/** cubierta de soportal: se pisa por arriba (4 m) y deja 3,45 m libres debajo. Al recortarse desaparece entera, no se aplasta */
export function soportal(o, p, r, v) {
  const m = o.m.clone(), base = v.tono(p), mu = v.humedad(p), H = p.height; o.agua = v.agua(p) * .5;
  for (const [a, b, c, d] of p.techos) { const x = (a + c) / 2 - p.x, z = (b + d) / 2 - p.y, w = (c - a) / 2, e = (d - b) / 2; o.m.copy(m).multiply(mat4(x, H, z)); losas(o, { ...p, width: w * 2, depth: e * 2 }, r, v, { faltan: 0, fila: 1.55, musgo: mu * .8 }); o.m.copy(m).multiply(mat4(x, 3.45, z)); tono(o, r, base.map((t) => t * .5), .03); o.poli('piedra', [[-w, 0, -e], [w, 0, -e], [w, 0, e], [-w, 0, e]], [0, -1, 0], .5); o.color(.6, .5, .42); o.esc = .8; for (let q = -w + .5; q < w; q += 1.5) o.bloque('madera', q, -.16, 0, .20, .18, e * 2, { bev: 0, r, kb: .4, tapa: false }); o.esc = .42; }
  o.agua = v.agua(p) * .5; for (const f of p.caras) { enCara(o, m, p, f); o.m.multiply(mat4(0, 0, -.2)); if (f.w >= 2) arcada(o, f.w, .4, r, v, base, mu); else { tono(o, r, base, .06); o.bloque('piedra', 0, 3.3, 0, f.w, .68, .44, { bev: .04, r, kb: .6 }); } }
  o.m.copy(m); o.musgo = 0;
}
/** pilar de soportal o pila de puente: basa, fuste achaflanado, capitel en ménsula */
export function pilar(o, p, r, v) {
  const w = p.width, d = p.depth || w, H = p.height, base = v.tono(p), mu = v.humedad(p); o.agua = v.agua(p) * .5; const pon = (y, h, a, c = 1, bev = .045) => { tono(o, r, base.map((t) => t * c), .08); o.musgo = mu * r.e(.4, 1.1); o.bloque('piedra', 0, y, 0, w + a, h, d + a, { bev, esq: .11, jit: .012, r, kb: y < .1 ? .42 : .75 }); };
  pon(-.1, .52, .18, .95, .06); pon(.42, .16, .06); let y = .58; const fin = H - .62; while (y < fin - .1) { let h = r.e(.55, .8); if (y + h > fin - .3) h = fin - y; pon(y, h - .012, -.12 + r.s(.02)); y += h; } pon(fin, .14, .02, 1.02); pon(fin + .14, .22, .16, 1.04); pon(fin + .36, .26, .34, 1.06, .06); o.musgo = 0;
}
/** pretil de 1 m: balaustrada en galerías y cruce; en lo demás, antepecho macizo de grandes bloques con algún hueco escalonado */
export function pretil(o, p, r, v) {
  if (/galleries|arena/.test(p.zone) || (p.zone === 'garden' && r() < .5)) return balustrade(o, { ...p, depth: .36, height: 1 }, r, v);
  const w = p.width, base = v.tono(p), mu = v.humedad(p); o.agua = v.agua(p) * .5; fila(r, -w / 2, w / 2, .9, 1.7, (x, l) => { tono(o, r, base, .1); o.musgo = mu * r.e(.4, 1.2); o.bloque('piedra', x, -.02, 0, l - .014, .64, .42, { bev: .04, jit: .012, r, kb: .5 }); const q = r(); if (q < .07) return; tono(o, r, base.map((c) => c * 1.06), .08); o.bloque('piedra', x, .62, 0, l - .012, .36 + (q > .85 ? .2 : r.s(.02)), .60, { bev: .055, esq: .05, jit: .014, r, kb: .7 }); }); o.musgo = 0;
}
/** puente de la Ciudadela: tablero, arcos rebajados entre pilas y bordillo bajo (sin barandilla: aún no hay choque que la respalde) */
export function puente(o, p, r, v) {
  const m = o.m.clone(), w = p.width, d = p.depth, base = v.tono(p), mu = v.humedad(p); losas(o, { ...p }, r, v, { faltan: 0, fila: 1.2 }); o.agua = v.agua(p) * .5; tono(o, r, base.map((c) => c * .5), .02); o.poli('piedra', [[-w / 2, -.55, -d / 2], [w / 2, -.55, -d / 2], [w / 2, -.55, d / 2], [-w / 2, -.55, d / 2]], [0, -1, 0], .5);
  const c = [-w / 2, ...(p.pilas || []).slice().sort((a, b) => a - b), w / 2]; for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], k = Math.max(1, Math.round((b - a) / 9)); for (let j = 0; j < k; j++) for (const s of [-1, 1]) { const l = (b - a) / k; o.m.copy(m).multiply(mat4(a + (j + .5) * l, -p.h, s * (d / 2 - .22), 0, s < 0 ? PI : 0, 0)); arcada(o, l, .44, r, v, base, mu, { imp: l > 7 ? 2.35 : 2.55 }); } }
  for (const s of [-1, 1]) { o.m.copy(m); fila(r, -w / 2, w / 2, .8, 1.4, (x, l) => { tono(o, r, base.map((q) => q * 1.06), .08); o.musgo = mu * r.e(.3, 1.1); o.bloque('piedra', x, -.02, s * (d / 2 - .17), l - .014, .20 + r.s(.015), .34, { bev: .045, esq: .04, jit: .01, r, kb: .7 }); }); } o.m.copy(m); o.musgo = 0;
}
/** escala de hierro y madera fijada al muro (queda a −Z) */
export function ladder(o, p, r) {
  const w = p.width || 1, H = p.height || 4; for (const s of [-1, 1]) { o.color(...HIERRO); o.metal(new THREE.BoxGeometry(.07, H + .95, .09), mat4(s * w / 2, (H + .95) / 2, 0)); for (const y of [.5, H * .5, H - .2]) o.metal(new THREE.BoxGeometry(.05, .05, .34), mat4(s * w / 2, y, -.18)); }
  for (let y = .32; y < H + .1; y += .34) { const k = r.e(.8, 1.15); o.color(k, k * .94, k * .86); o.esc = 1; o.bloque('madera', 0, y, 0, w, .06, .10, { bev: .01, jit: .004, r, kb: .7 }); }
}
