/* G2 · S03 · Obra: acumula piedra, metal, tela y hojas en pocas mallas (una por material y trozo de 24 u).
   Ejes locales de una pieza con giro lógico θ: +X local = (cosθ, senθ) del mundo; el FRENTE mira a +Z local = (−senθ, cosθ).
   Atributos propios: aC = índice de corte (negativo: desaparece en vez de aplanarse) · aG = musgo, agua, viento, oclusión. */
import * as THREE from '../../../../vendor/three.module.js';

export function azar(seed) {
  let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.e = (a0, b0) => a0 + (b0 - a0) * f();
  f.s = (k) => (f() * 2 - 1) * k;
  f.de = (l) => l[Math.floor(f() * l.length)];
  return f;
}

class Malla {
  constructor() { this.n = 0; this.ni = 0; this.f = new Float32Array(6144); this.b = new Uint8Array(12288); this.i = new Uint32Array(3072); }
  cabe(nv, ni) {
    if ((this.n + nv) * 6 > this.f.length) { const k = Math.max(this.n + nv, this.n * 2); const f = new Float32Array(k * 6), b = new Uint8Array(k * 12); f.set(this.f); b.set(this.b); this.f = f; this.b = b; }
    if (this.ni + ni > this.i.length) { const i = new Uint32Array(Math.max(this.ni + ni, this.ni * 2)); i.set(this.i); this.i = i; }
  }
  geometria() {
    const n = this.n, P = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n);
    for (let k = 0; k < n; k++) { const q = k * 6; P[k * 3] = this.f[q]; P[k * 3 + 1] = this.f[q + 1]; P[k * 3 + 2] = this.f[q + 2]; U[k * 2] = this.f[q + 3]; U[k * 2 + 1] = this.f[q + 4]; C[k] = this.f[q + 5]; }
    const ib = new THREE.InterleavedBuffer(this.b.slice(0, n * 12), 12), nb = new THREE.InterleavedBuffer(new Int8Array(ib.array.buffer), 12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(C, 1));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 4, true)); g.setAttribute('aG', new THREE.InterleavedBufferAttribute(ib, 4, 8, true));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.i.subarray(0, this.ni)) : this.i.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const u8 = (x) => (x <= 0 ? 0 : x >= 1 ? 255 : (x * 255 + .5) | 0), s8 = (x) => Math.max(-127, Math.min(127, Math.round(x * 127))) & 255;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

export class Obra {
  constructor({ trozo = 24, fino = true } = {}) { this.lotes = new Map(); this.T = trozo; this.fino = fino; this.m = new THREE.Matrix4(); this.clave = '0,0'; this.limpia(); }
  limpia() { this.tinte = [1, 1, 1]; this.corte = 0; this.musgo = 0; this.agua = 0; this.viento = 0; this.esc = .42; return this; }
  /** coloca la obra en una pieza del trazado (x, y lógicos, h altura, yaw lógico) */
  en(p) {
    this.limpia();
    this.m.compose(_p.set(p.x, p.h || 0, p.y), _q.setFromEuler(_e.set(0, -(p.yaw || 0), 0)), _s);
    this.clave = Math.floor(p.x / this.T) + ',' + Math.floor(p.y / this.T);
    return this;
  }
  libre() { this.limpia(); this.m.identity(); this.clave = 'suelto'; return this; }
  color(r, g, b) { this.tinte = [r, g, b]; return this; }
  lote(mat) { this._c = mat === 'piedra' || mat === 'tierra' ? this.corte : -Math.abs(this.corte); const k = mat + '|' + this.clave; let l = this.lotes.get(k); if (!l) this.lotes.set(k, l = new Malla()); return l; }
  _v(L, x, y, z, nx, ny, nz, u, v, k, mu = this.musgo, w = this.viento) {
    const e = this.m.elements, q = L.n * 6, b = L.n * 12, f = L.f, B = L.b, t = this.tinte;
    f[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; f[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; f[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    f[q + 3] = u; f[q + 4] = v; f[q + 5] = this._c;
    let a = e[0] * nx + e[4] * ny + e[8] * nz, c = e[1] * nx + e[5] * ny + e[9] * nz, d = e[2] * nx + e[6] * ny + e[10] * nz; const l = Math.hypot(a, c, d) || 1;
    B[b] = s8(a / l); B[b + 1] = s8(c / l); B[b + 2] = s8(d / l); B[b + 3] = 0;
    B[b + 4] = u8(t[0] * .5); B[b + 5] = u8(t[1] * .5); B[b + 6] = u8(t[2] * .5); B[b + 7] = 255;   // el color va a la mitad: admite tintes hasta 2
    B[b + 8] = u8(mu); B[b + 9] = u8(this.agua); B[b + 10] = u8(w); B[b + 11] = u8(k);
    return L.n++;
  }
  /** polígono plano convexo; `n` = dirección hacia la que mira; k = oclusión por vértice */
  poli(mat, pts, n, k = 1, ou = 0, ov = 0) {
    const L = this.lote(mat), c = pts.length; L.cabe(c, (c - 2) * 3);
    const [a, b, d] = [pts[0], pts[1], pts[2]];
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < c; i++) { const p = pts[i], q = pts[(i + 1) % c]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); }
    void a; void b; void d;
    const l = Math.hypot(x, y, z); if (l < 1e-9) return; x /= l; y /= l; z /= l;
    const inv = n && x * n[0] + y * n[1] + z * n[2] < 0; if (inv) { x = -x; y = -y; z = -z; }
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z), s = this.esc, i0 = L.n;
    for (let i = 0; i < c; i++) {
      const p = pts[i], uu = Y >= X && Y >= Z ? p[0] : X > Z ? p[2] : p[0], vv = Y >= X && Y >= Z ? p[2] : p[1];
      this._v(L, p[0], p[1], p[2], x, y, z, uu * s + ou, vv * s + ov, typeof k === 'number' ? k : k[i]);
    }
    for (let i = 1; i < c - 1; i++) { L.i[L.ni++] = i0; L.i[L.ni++] = inv ? i0 + i + 1 : i0 + i; L.i[L.ni++] = inv ? i0 + i : i0 + i + 1; }
  }
  /** prisma de planta convexa [[x,z]…] entre y0 e y1, con canto biselado y vértices gastados */
  prisma(mat, pl, y0, y1, { bev = .03, jit = 0, r = null, kb = .5, lados = null, tapa = true, ou = null, ov = null, inclina = 0 } = {}) {
    const n = pl.length; let cx = 0, cz = 0; for (const p of pl) { cx += p[0]; cz += p[1]; } cx /= n; cz /= n;
    const J = r && jit ? () => r.s(jit) : () => 0; ou ??= r ? r() * 9 : 0; ov ??= r ? r() * 9 : 0;
    const ix = r && inclina ? r.s(inclina) : 0, iz = r && inclina ? r.s(inclina) : 0;
    const A = [], B = [], C = [];
    for (const [x, z] of pl) {
      const dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz) || 1, b = Math.min(bev * 1.35, d * .4), px = x + J(), pz = z + J(), h = y1 + (x - cx) * ix + (z - cz) * iz + J() * .5;
      A.push([px, y0, pz]); B.push([px, h - bev, pz]); C.push([px + dx / d * b, h, pz + dz / d * b]);
    }
    const plana = bev > 0 && y1 - y0 < .16;   // losa de suelo: sus costados quedan metidos en la junta, no se ven
    for (let i = 0; i < n; i++) {
      if (lados && !lados[i]) continue;
      const j = (i + 1) % n, nx = (pl[i][0] + pl[j][0]) / 2 - cx, nz = (pl[i][1] + pl[j][1]) / 2 - cz, l = Math.hypot(nx, nz) || 1;
      if (!plana) this.poli(mat, [A[i], A[j], B[j], B[i]], [nx / l, 0, nz / l], [kb, kb, 1, 1], ou, ov);
      if (bev > 0) this.poli(mat, [B[i], B[j], C[j], C[i]], [nx / l, 1, nz / l], 1, ou, ov);
    }
    if (tapa) this.poli(mat, bev > 0 ? C : B, [0, 1, 0], 1, ou, ov);
  }
  /** sillar: caja biselada apoyada en y0, centrada en (x, z), girada `yaw` en planta; esq = chaflán vertical */
  bloque(mat, x, y0, z, w, h, d, o = {}) {
    const a = w / 2, b = d / 2, e = this.fino ? Math.min(o.esq || 0, a * .5, b * .5) : 0, c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0);
    const q = e ? [[-a + e, -b], [a - e, -b], [a, -b + e], [a, b - e], [a - e, b], [-a + e, b], [-a, b - e], [-a, -b + e]] : [[-a, -b], [a, -b], [a, b], [-a, b]];
    this.prisma(mat, q.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]), y0, y0 + h, o);
  }
  /** añade una geometría de three (torno, tubo…) con su matriz; uv en metros o por función */
  geo(mat, g, M = null, { k = null, uv = null, eu = 1, ev = 1, musgo = null, viento = null } = {}) {
    const L = this.lote(mat), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, n = P.count, ni = I ? I.count : n; L.cabe(n, ni);
    const guarda = this.m; if (M) this.m = new THREE.Matrix4().multiplyMatrices(guarda, M);
    const i0 = L.n, t = [0, 0];
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (uv) uv(t, x, y, z, U ? U.getX(i) : 0, U ? U.getY(i) : 0); else { t[0] = (U ? U.getX(i) : 0) * eu; t[1] = (U ? U.getY(i) : 0) * ev; }
      this._v(L, x, y, z, N.getX(i), N.getY(i), N.getZ(i), t[0], t[1], k == null ? 1 : typeof k === 'number' ? k : k(x, y, z), musgo == null ? this.musgo : typeof musgo === 'number' ? musgo : musgo(x, y, z), viento == null ? this.viento : typeof viento === 'number' ? viento : viento(x, y, z));
    }
    const inv = this.m.determinant() < 0;
    if (I) for (let i = 0; i < ni; i += 3) { L.i[L.ni++] = i0 + I.getX(i); L.i[L.ni++] = i0 + I.getX(i + (inv ? 2 : 1)); L.i[L.ni++] = i0 + I.getX(i + (inv ? 1 : 2)); }
    else for (let i = 0; i < ni; i++) L.i[L.ni++] = i0 + i;
    this.m = guarda; g.dispose?.();
    return this;
  }
  /** pieza lisa de metal batido: usa la mitad lisa del atlas, sin costuras a esta escala */
  metal(g, M, o = {}) { return this.geo('metal', g, M, { uv: (t, x, y, z, u, v) => { t[0] = u * .8 + z * .3; t[1] = .04 + .40 * (.5 + .5 * Math.sin(v * 2.2 + x * 1.7 + y * 1.1)); }, ...o }); }
  /** tarjeta de follaje de celda c (0–15) con centro en p, ejes u y v (vectores), normal n */
  tarjeta(c, p, u, v, n, k = 1, w0 = this.viento, w1 = this.viento) {
    const L = this.lote('hojas'); L.cabe(4, 6); const cx = (c & 3) / 4, cy = 1 - ((c >> 2) + 1) / 4, e = .004, i0 = L.n;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this._v(L, p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b, n[0], n[1], n[2], cx + (a > 0 ? .25 - e : e), cy + (b > 0 ? .25 - e : e), k, 0, b > 0 ? w1 : w0);
    const I = L.i; I[L.ni++] = i0; I[L.ni++] = i0 + 1; I[L.ni++] = i0 + 2; I[L.ni++] = i0; I[L.ni++] = i0 + 2; I[L.ni++] = i0 + 3;
  }
  /** mallas listas para la escena */
  /** una malla por lote; generador, para repartir la unión entre fotogramas */
  *mallas(mats) {
    for (const [k, l] of this.lotes) {
      if (!l.ni) continue;
      const mat = k.split('|')[0], M = mats.de(mat); if (!M) continue;
      const m = new THREE.Mesh(l.geometria(), M); m.name = 'g2s03:' + k; m.castShadow = M.userData.sombra !== false; m.receiveShadow = true; m.matrixAutoUpdate = false; yield m;
    }
    this.lotes.clear();
  }
}
