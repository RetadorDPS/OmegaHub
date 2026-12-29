/* G2 · S03 · Agua somera: fondo real de piedra y arena, lámina con normales animadas, color por profundidad, espuma junto a
   orillas y obstáculos (distancia horneada por vértice), ondas locales y reflejo barato: cielo y lámparas, sin segunda pasada. */
import * as THREE from '../../../../vendor/three.module.js';
import { mat4 } from './geo.js';
import { tono } from './piedra.js';

const NO = 8, V = `#include <common>
#include <fog_pars_vertex>
attribute vec2 aO; varying vec3 vW; varying vec2 vO; varying vec3 vN2;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vO = aO; vN2 = normal; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const F = (nl, alto) => `#include <common>
#include <fog_pars_fragment>
uniform sampler2D uAgua, uDet; uniform float uT; uniform vec3 uAmb, uSol, uSolD, uCielo, uFondo, uClara; uniform vec4 uLP[${nl}]; uniform vec3 uLC[${nl}]; uniform vec4 uOnda[${NO}]; uniform float uTurbia; varying vec3 vW; varying vec2 vO; varying vec3 vN2;
void main(){
#ifdef CAIDA
  vec2 q = vec2(vO.x * .55, vW.y * .16 + uT * .42); float a = texture2D(uAgua, q).b, b = texture2D(uAgua, vec2(vO.x * 1.3 + .3, vW.y * .30 + uT * .68)).b, h = texture2D(uDet, vec2(vO.x * .9, vW.y * .12 + uT * .30)).g;
  float e = smoothstep(.30, .62, h) * .75 + a * .5 + b * .45; float bor = smoothstep(0., .18, vO.y) * smoothstep(0., .18, 1. - vO.y); vec3 lz = uAmb * 1.1 + uSol * .30;
  vec3 c = mix(uClara * .75, vec3(.90, .97, .98), clamp(e, 0., 1.)) * lz; for (int i = 0; i < ${nl}; i++) { float d = distance(uLP[i].xyz, vW); if (d < uLP[i].w) c += uLC[i] * .22 * pow(1. - d / uLP[i].w, 2.); }
  gl_FragColor = vec4(c, clamp((.42 + e * .6) * (.35 + .65 * bor), 0., .96));
#else
  vec2 p = vW.xz; vec3 n1 = texture2D(uAgua, p * .16 + uT * vec2(.013, .021)).rgb, n2 = texture2D(uAgua, p * .33 - uT * vec2(.024, .011)).rgb; vec2 s = (n1.xy + n2.xy - 1.) * .55;
  float an = 0.; for (int i = 0; i < ${NO}; i++) { float t = uT - uOnda[i].z; if (t < 0. || t > 2.4) continue; vec2 d = p - uOnda[i].xy; float l = length(d) + .001, fr = l - t * 1.15, k = exp(-fr * fr * 26.) * (1. - t / 2.4) * uOnda[i].w; s += d / l * cos(fr * 19.) * k * 1.3; an += k * max(0., cos(fr * 19.)); }
  vec3 N = normalize(vec3(s.x, 1., s.y)), E = normalize(cameraPosition - vW), H; float fre = .03 + .97 * pow(1. - max(dot(N, E), 0.), 5.); float prof = vO.y / max(E.y, .3);
  float cau = texture2D(uAgua, p * .30 + s * .10 + uT * vec2(.012, -.017)).b * texture2D(uAgua, p * .23 - s * .08 - uT * vec2(.016, .009)).b; vec3 lz = uAmb + uSol * max(uSolD.y, 0.) * .42;
  float ab = 1. - exp(-prof * uTurbia); vec3 c = mix(uClara, uFondo, clamp(prof * .85, 0., 1.)) * lz; float al = mix(.20, .84, ab);
  c += uSol * cau * .28 * uClara * (1. - ab * .5); al = clamp(al - cau * .10, 0., 1.);
  float nub = texture2D(uDet, p * .021 + reflect(-E, N).xz * .12 + uT * .002).b; vec3 rf = uCielo * (.45 + 1.1 * smoothstep(.35, .7, nub)); c = mix(c, rf, clamp(fre * 1.2 + .035, 0., 1.));
  H = normalize(uSolD + E); c += uSol * pow(max(dot(N, H), 0.), 260.) * 2.2;
  for (int i = 0; i < ${nl}; i++) { vec3 L = uLP[i].xyz - vW; float d = length(L); if (d > uLP[i].w) continue; float at = pow(1. - d / uLP[i].w, 2.); L /= d; c += uLC[i] * at * (pow(max(dot(N, normalize(L + E)), 0.), 90.) * 1.6 + .035 * uClara); }
  float es = texture2D(uAgua, p * .62 + s * .1 + uT * vec2(.02, -.014)).b, es2 = texture2D(uDet, p * .7 - uT * .02).g; float o = vO.x, ola = .16 + .05 * sin(uT * 1.3 + p.x * 1.7 + p.y); float ef = smoothstep(ola + .10, ola - .10, o + (es2 - .5) * .34) * .36 + smoothstep(.55, .0, o) * smoothstep(.45, .95, es) * .20; ef += an * .35;
#ifdef FINA
  ef += smoothstep(.80, 1.2, es * es2 * 1.9) * .10;
#endif
  c = mix(c, vec3(.86, .95, .93) * (lz * 1.05 + .02), clamp(ef, 0., .85)); al = max(al, clamp(ef, 0., .9));
  gl_FragColor = vec4(c, al);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export class Aguas {
  constructor(v) {
    this.v = v; const M = v.mats; this.ondas = Array.from({ length: NO }, () => new THREE.Vector4(0, 0, -99, 0)); this.k = 0;
    const mk = (caida) => new THREE.ShaderMaterial({ name: 'g2s03-agua', vertexShader: V, fragmentShader: F(M.nl, M.alto), fog: true, transparent: true, depthWrite: false, side: caida ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(caida ? { CAIDA: 1 } : {}), ...(M.alto ? { FINA: 1 } : {}) },
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: M.u.uT, uLP: M.u.uLP, uLC: M.u.uLC, uDet: M.u.uDet, uAgua: { value: M.t('g2s03/agua', false) }, uOnda: { value: this.ondas }, uAmb: v.luz.amb, uSol: v.luz.sol, uSolD: v.luz.dir, uCielo: v.luz.cielo, uFondo: { value: new THREE.Color(.006, .085, .090) }, uClara: { value: new THREE.Color(.085, .36, .35) }, uTurbia: { value: 1.3 } } });
    this.lamina = mk(false); this.caida = mk(true); this.mallas = [];
  }
  onda(x, y, f = 1) { this.ondas[this.k++ % NO].set(x, y, this.v.mats.u.uT.value, f); }
  /** estanque: width × depth (round = elíptico), height = profundidad; h = nivel del agua */
  water(o, p, r, v, padre) {
    const w = p.width, d = p.depth || w, P = p.height || .55, red = /round|redond/.test(p.surfaceId || '') || p.round; const N = 36, borde = red ? Array.from({ length: N }, (_, i) => [Math.cos(i / N * 6.2832) * w / 2, Math.sin(i / N * 6.2832) * d / 2]) : [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    o.agua = 1; o.color(.72, .82, .74); o.esc = .35; o.poli('arena', borde.map(([x, z]) => [x, -P, z]), [0, 1, 0], .8); tono(o, r, v.tono(p).map((c) => c * .7), .05); o.musgo = .8; for (let i = 0; i < borde.length; i++) { const a = borde[i], b = borde[(i + 1) % borde.length], sube = !p.orilla || p.orilla[[2, 1, 3, 0][i]] ? .10 : -.12; if (sube < 0 && P < .5) continue; o.poli('piedra', [[a[0], -P, a[1]], [b[0], -P, b[1]], [b[0], sube, b[1]], [a[0], sube, a[1]]], [-(a[0] + b[0]), 0, -(a[1] + b[1])], [.4, .4, 1, 1]); }
    const nl = Math.min(90, Math.round(w * d * .35)); for (let i = 0; i < nl; i++) { const x = r.s(w / 2 - .3), z = r.s(d / 2 - .3); if (red && Math.hypot(x / w * 2, z / d * 2) > .93) continue; const s = r.e(.3, 1.2); tono(o, r, v.tono(p).map((c) => c * .72), .12); o.musgo = r.e(.3, 1); o.bloque('piedra', x, -P - .1, z, s, .1 + r.e(.02, .14), s * r.e(.6, 1), { yaw: r() * 3, bev: .03, esq: .1, jit: .04, r, kb: .5 }); } o.musgo = 0;
    const paso = v.fino ? .5 : .9, nx = Math.max(2, Math.ceil(w / paso)), nz = Math.max(2, Math.ceil(d / paso)), pos = [], ori = [], idx = [], m = o.m.elements, obs = v.obstaculos(p); const id = new Map();
    const nodo = (i, j) => { const k = i * 9999 + j; if (id.has(k)) return id.get(k); let x = -w / 2 + w * i / nx, z = -d / 2 + d * j / nz, q; if (red) { const t = Math.hypot(x / w * 2, z / d * 2); if (t > 1) { x /= t; z /= t; } q = Math.max(0, 1 - t) * Math.min(w, d) / 2; } else { const O = p.orilla; q = Math.min(!O || O[0] ? x + w / 2 : 9, !O || O[1] ? w / 2 - x : 9, !O || O[2] ? z + d / 2 : 9, !O || O[3] ? d / 2 - z : 9); } const X = m[0] * x + m[8] * z + m[12], Z = m[2] * x + m[10] * z + m[14]; for (const s of obs) q = Math.min(q, Math.max(0, s.r != null ? Math.hypot(X - s.x, Z - s.y) - s.r : cajaD(s, X, Z))); id.set(k, pos.length / 3); pos.push(X, m[13], Z); ori.push(q, (p.optica || P) * Math.min(1, .45 + q * .5)); return id.get(k); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (red && Math.hypot((i + .5) / nx * 2 - 1, (j + .5) / nz * 2 - 1) > 1.04) continue; const a = nodo(i, j), b = nodo(i + 1, j), c = nodo(i + 1, j + 1), e = nodo(i, j + 1); idx.push(a, e, b, b, e, c); }
    this._malla(pos, ori, idx, this.lamina, padre, 2);
  }
  /** cascada: cae de height a la base; width = ancho; sale del vano hacia +Z */
  waterfall(o, p, r, v, padre) {
    const w = p.width || 2, H = p.height || 4, s = p.depth || .7, m = o.m, A = new THREE.Vector3(), pos = [], ori = [], idx = []; const nu = 10, nv = 12; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, t = j / nv, x = (u - .5) * w * (1 + t * .10); A.set(x, H * (1 - t ** 1.25), .05 + s * Math.sqrt(t) + .06 * Math.sin(u * 14 + t * 3)).applyMatrix4(m); pos.push(A.x, A.y, A.z); ori.push((u - .5) * w, u); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } this._malla(pos, ori, idx, this.caida, padre, 3);
    for (let i = 0; i < Math.round(w * 3); i++) { A.set(r.s(w / 2), .12, s + r.s(.25)).applyMatrix4(m); v.llamas.mete(A.x, A.y, A.z, r.e(.5, .95), 6, r()); }
  }
  _malla(pos, ori, idx, mat, padre, ro) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(ori, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0), 3)); g.setIndex(idx); const M = new THREE.Mesh(g, mat); M.renderOrder = ro; M.name = 'g2s03:agua'; M.matrixAutoUpdate = false; padre.add(M); }
  dispose() { this.lamina.dispose(); this.caida.dispose(); }
}
const cajaD = (s, X, Z) => { const c = Math.cos(s.yaw || 0), q = Math.sin(s.yaw || 0), dx = X - s.x, dz = Z - s.y, a = Math.abs(dx * c + dz * q) - s.w / 2, b = Math.abs(-dx * q + dz * c) - s.d / 2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)); };
void mat4;
