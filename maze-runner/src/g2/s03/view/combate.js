/* G2 · S03 · Combate visible: avisos en el suelo, estelas de arma y golpes. Todo nace de los eventos del juego (mismo reloj y mismo ataque
   que el daño, los emite Claude 1); aquí no se decide nada.

   windup  → aviso. { id, actorId, x, y, h, yaw, radius, arc?, width?, inner?, shape?, delay?, duration }
             shape: 'fan' (con arc) · 'line' (con width) · 'chain' · 'circle'. Sin shape: arc → sector, width → línea, si no círculo.
             El dibujo se corta en los muros (rayos contra la capa) y sólo existe en su planta.
             Se retira con strike del mismo actor, con death/cancel, si el actor deja de atacar o desaparece, o al cambiar de zona.
   strike  → estela del arma (cian la del jugador, brasa la del Guardián) · impact → chispa, polvo, agua o tela según surfaceId.
   Cada criatura tiene su firma: forma + contorno + dibujo interior, nunca sólo color. */
import * as THREE from '../../../../vendor/three.module.js';
import { formaDe, hasta, viva } from './ataques.js';

const NA = 32, NR = 14, HUECOS = 6;
/** firma por criatura: e = dibujo interior, c = color */
export const FIRMAS = {
  jefe: { e: 0, c: [1, .085, .03] }, lancero: { e: 1, c: [1, .36, .06] }, cadena: { e: 2, c: [1, .16, .05] }, lobo: { e: 3, c: [1, .60, .14] }, leopardo: { e: 4, c: [1, .80, .22] }, minotauro: { e: 5, c: [1, .20, .08] },
};
/** familia de un actor a partir de su especie o variante */
export function familia(a) { const s = (a && typeof a === 'object' ? [a.species, a.kind, a.spec, a.variant, a.species ?? a.kind ?? a.variant ?? a.id].join(' ') : String(a || '')).toLowerCase(); return /guardian|jefe|boss|custodio/.test(s) ? 'jefe' : /lanc|asta|lance/.test(s) ? 'lancero' : /leopard|lince|depredador|puma/.test(s) ? 'leopardo' : /lobo|wolf|licantrop|hombre/.test(s) ? 'lobo' : /minotaur|toro|bruto|golem/.test(s) ? 'minotauro' : 'lobo'; }

const VA = `attribute vec3 aD; varying vec3 vD; varying float vF; void main(){ vD = aD; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FA = `uniform float uK, uT, uFin, uR, uE, uAn, uAl, uIn, uFl; uniform vec3 uC; uniform sampler2D uDet; varying vec3 vD; varying float vF;
/* vD.x: metros al costado más próximo · vD.y: distancia al origen · vD.z: posición transversal −1..1 */
float ray(float x, float a){ float w = fwidth(x) + .012; return smoothstep(a + w, a - w * .2, abs(x)); }
void main(){ float d = vD.y, R = uR, cos_ = vD.x, u = vD.z; if (d > R + .02 || d < uIn - .02) discard;
  float bor = ray(cos_, .055) + ray(R - d, .06) + (uIn > .05 ? ray(d - uIn, .05) : 0.); bor = min(bor, 1.); float den = smoothstep(0., .5, cos_) ; float f = max(uIn, .0) + (R - uIn) * uK; float lleno = smoothstep(f + .05, f - .25, d), frente = exp(-pow((d - f) * 3.2, 2.));
  float g = texture2D(uDet, vec2(u * .6, d * .11 + .3)).g, m = 0.;
  if (uE < .5) { m = ray(fract(d / 2.6) * 2.6 - 1.3, .03) * .55 + ray(fract((u * .5 + .5) * 6.) - .5, .012) * .28; }                                 // jefe: anillos y radios
  else if (uE < 1.5) { float q = fract(d * .8 - uT * 1.6 + abs(u) * .7); m = smoothstep(.5, .62, q) * smoothstep(.95, .80, q) * .9 * step(abs(u), .82); }   // lanza: puntas que avanzan
  else if (uE < 2.5) { float q = fract(d * .9 + uT * 1.4), e = length(vec2((q - .5) * 1.5, u * .8)); m = smoothstep(.10, .0, abs(e - .42)) * .95; }          // cadena: eslabones que vuelven
  else if (uE < 3.5) { float q = u + sin(d * 1.1) * .10; m = (ray(q + .52, .045) + ray(q, .065) + ray(q - .52, .045)) * smoothstep(.1, .5, d / R) * smoothstep(1.02, .75, d / R); }   // garra: tres zarpazos
  else if (uE < 4.5) { float an = fract(u * 4. + uT * .25); m = step(.5, an) * ray(d - R * .72, .07) + ray(d - R * .22, .05) + ray(d - R * (1. - uK * .78), .05); }   // salto: diana que se cierra
  else { float q = fract(d * .42 - uT * .8 + abs(u) * .42); m = smoothstep(.42, .5, q) * smoothstep(.86, .78, q) * (.55 + .8 * g); }                            // embestida: cuñas gruesas y rotas
  float pul = .5 + .5 * sin(uT * mix(7., 26., smoothstep(.62, 1., uK))), a = bor * .95 + m * (.34 + .30 * lleno) + den * 0. + (.24 + .22 * lleno) * (.70 + .6 * g) + frente * .30 + uFl * .55; a *= mix(1., .82 + .18 * pul, smoothstep(.62, 1., uK));
  vec3 c = uC * (.62 + .30 * lleno + .25 * m); c = mix(c, vec3(1., .50, .20) * mix(vec3(1.), uC * 1.4, .45), clamp(bor * .8 + frente * .35, 0., 1.)); c = mix(c, vec3(1., .82, .55), uFl * .7); gl_FragColor = vec4(c, clamp(a, 0., .94) * uAl * uFin);   // color de señal: sin mapeo de tonos, para que no lo lave el sol
  #include <colorspace_fragment>
}`;
class Aviso {
  constructor(v, padre) {
    const n = (NA + 1) * (NR + 1); this.v = v; this.g = new THREE.BufferGeometry(); this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.D = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('position', this.P); this.g.setAttribute('aD', this.D); const ix = []; for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } this.g.setIndex(ix);
    const u = (x) => ({ value: x }); this.u = { uK: u(0), uT: v.mats.u.uT, uFin: u(1), uR: u(1), uE: u(0), uAn: u(0), uAl: u(1), uIn: u(0), uFl: u(0), uC: u(new THREE.Color()), uDet: v.mats.u.uDet }; this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ name: 'g2s03-aviso', vertexShader: VA, fragmentShader: FA, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 2; this.m.name = 'g2s03:aviso'; padre.add(this.m); this.e = null;
  }
  /** e = evento; fam = familia del actor; ahora = reloj de la vista */
  pon(e, fam, ahora, choca) {
    this.e = e; this.fam = fam; this.actor = e.actorId; this.t0 = ahora + (e.delay || 0); this.dur = Math.max(.12, e.duration || .9); this.cae = 0; this.zona = e.zone; const forma = this.forma = e.shape || (e.arc ? 'fan' : e.width ? 'line' : 'circle'), F = FIRMAS[forma === 'chain' ? 'cadena' : fam] || FIRMAS.lobo, R = e.radius || 3, h = (e.h || 0) + .075, yaw = e.yaw || 0, fx = -Math.sin(yaw), fy = Math.cos(yaw), lx = fy, ly = -fx, p = this.P.array, d = this.D.array, ini = e.inner || 0;
    const alcance = (x, y, dx, dy, L) => { if (!choca) return L; for (let q = ini + .15; q < L; q += .2) if (choca(x + dx * q, y + dy * q, e.h || 0)) return Math.max(ini, q - .12); return L; }; let i3 = 0;
    for (let i = 0; i <= NA; i++) { const s = i / NA, c = s * 2 - 1; let ox = e.x, oy = e.y, dx, dy, an = null; if (forma === 'line' || forma === 'chain') { const w = (e.width || 1.2) / 2; ox += lx * c * w; oy += ly * c * w; dx = fx; dy = fy; } else { an = forma === 'circle' ? Math.PI * c : (e.arc || Math.PI * .6) / 2 * c; dx = fx * Math.cos(an) + lx * Math.sin(an); dy = fy * Math.cos(an) + ly * Math.sin(an); }
      const M = e.polar ? Math.max(ini + .05, hasta(e.polar, an)) : R, L = alcance(ox, oy, dx, dy, M); for (let j = 0; j <= NR; j++) { const q = ini + (L - ini) * j / NR; p[i3] = ox + dx * q; p[i3 + 1] = h; p[i3 + 2] = oy + dy * q; d[i3] = forma === 'circle' ? 9 : an != null ? (1 - Math.abs(c)) * (e.arc || 1.9) / 2 * q : (1 - Math.abs(c)) * (e.width || 1.2) / 2; d[i3 + 1] = q * R / M; d[i3 + 2] = c; i3 += 3; } }
    this.P.needsUpdate = this.D.needsUpdate = true; const u = this.u; u.uR.value = R; u.uIn.value = ini; u.uE.value = e.style ?? (forma === 'circle' && fam !== 'jefe' && fam !== 'minotauro' ? 4 : F.e); u.uC.value.setRGB(...F.c); u.uFl.value = 0; u.uFin.value = 1; u.uK.value = 0; this.m.visible = !(e.delay > 0);
  }
  /** la criatura sigue girando hacia el corredor hasta comprometerse: la zona gira con ella, sin reiniciar la cuenta */
  sigue(n, choca) { const e = this.e; if (this.cae || n.kind !== e.kind || Math.abs(n.x - e.x) + Math.abs(n.y - e.y) + Math.abs(n.radius - e.radius) + 2 * Math.abs(Math.sin((n.yaw - (e.yaw || 0)) / 2)) < .04) return; const { t0, dur } = this; this.pon({ ...e, ...n, delay: 0 }, this.fam, 0, choca); this.t0 = t0; this.dur = dur; }
  suelta(rap = 5) { if (this.e && !this.cae) this.cae = rap; }
  golpe() { this.dado = true; }
  avanza(t, dt, reducido) {
    if (!this.e) return; const k = (t - this.t0) / this.dur, u = this.u; if (k < 0) return; this.m.visible = true; u.uK.value = Math.min(1, k); u.uAl.value = 1; if (this.dado) { u.uFl.value = reducido ? .25 : 1; this.dado = false; this.cae = 5.5; } u.uFl.value = Math.max(0, u.uFl.value - dt * 7); if (!this.cae && t > this.t0 + this.dur + .4) this.cae = 6;   // sin golpe confirmado se apaga solo
    if (this.cae) { u.uFin.value -= dt * this.cae; if (u.uFin.value <= 0) this.quita(); }
  }
  quita() { this.e = null; this.m.visible = false; }
}

/* ---------- golpes: un único lote instanciado con vida propia en la gráfica --------------------------------------------------------- */
const VG = `attribute vec4 iP; attribute vec4 iV; attribute vec4 iT; uniform float uT; varying vec2 vU; varying float vK, vTi, vH;
void main(){ float e = uT - iT.x, k = e / iT.y; vU = uv * 2. - 1.; vK = k; vTi = iV.w; vH = iT.z; if (e < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), v = iV.xyz, c; float s = iP.w; vec2 q = position.xy; vec3 w;
  if (iV.w < .5) { vec3 a = v + vec3(0., -9. * e, 0.); c = iP.xyz + v * e + vec3(0., -4.5 * e * e, 0.); c.y = max(c.y, .06); vec3 dv = vec3(dot(a, R), dot(a, U), 0.); vec2 n = normalize(dv.xy + 1e-4); vec2 t = vec2(-n.y, n.x); vec2 o = n * q.y * s * (1. + length(v) * .55) + t * q.x * s * .28; w = c + R * o.x + U * o.y; }         // 0 chispa
  else if (iV.w < 1.5) { c = iP.xyz + v * (1. - exp(-e * 3.)) / 3. + vec3(0., .25 * e, 0.); w = c + (R * q.x + U * q.y) * s * (.5 + 1.5 * sqrt(k)); }                                                                                                             // 1 polvo
  else if (iV.w < 2.5) { c = iP.xyz + v * e + vec3(0., -4.9 * e * e, 0.); w = c + (R * q.x + U * q.y * 1.6) * s; }                                                                                                                                       // 2 gota
  else if (iV.w < 3.5) { w = iP.xyz + (R * q.x + U * q.y) * s * (.35 + 1.1 * sqrt(k)); }                                                                                                                                                                 // 3 destello
  else { w = iP.xyz + vec3(q.x, 0., q.y) * s * (.2 + 1.8 * sqrt(k)); }                                                                                                                                                                                   // 4 onda en el suelo
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const FG = `uniform sampler2D uDet; uniform vec3 uAmb, uSol; varying vec2 vU; varying float vK, vTi, vH;
void main(){ if (vK < 0. || vK > 1.) discard; float r = length(vU), a = 0.; vec3 c = vec3(0.);
  if (vTi < .5) { a = smoothstep(1., .1, abs(vU.x)) * smoothstep(1., .4, abs(vU.y)) * (1. - vK * vK); c = mix(vec3(3.4, 2.1, .9), vec3(2.6, .55, .08), vK) * a; a *= .3; }
  else if (vTi < 1.5) { float n = texture2D(uDet, vU * .22 + vH * 5.).g; a = smoothstep(1., .15, r + (n - .5) * .9) * (1. - vK) * .46; c = (uAmb * .55 + uSol * .20) * vec3(.80, .72, .60) * a; }
  else if (vTi < 2.5) { a = smoothstep(1., .3, r) * (1. - vK) * .75; c = (uAmb * .9 + uSol * .35) * vec3(.80, .95, .95) * a; }
  else if (vTi < 3.5) { float n = atan(vU.y, vU.x), p = pow(.5 + .5 * cos(n * 5. + vH * 9.), 6.); a = (smoothstep(.55, 0., r) + p * smoothstep(1., .1, r) * .8) * pow(1. - vK, 2.); c = vec3(2.6, 1.7, .8) * a; a *= .25; }
  else { float o = abs(r - .86); a = smoothstep(.12, .0, o) * (1. - vK) * .7; c = vec3(1.5, 1.05, .55) * a; a *= .4; }
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/* ---------- estelas ---------- */
const VE = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FE = `uniform float uK, uB; uniform sampler2D uDet; uniform vec3 uC; varying vec2 vU; void main(){ float c = uK * 1.35, x = vU.x, cola = smoothstep(c - .62, c, x) * step(x, c), f = pow(vU.y, mix(1.6, .9, uB)) * smoothstep(1.02, .93, vU.y); float n = texture2D(uDet, vec2(x * 1.6, vU.y * .5 - uK)).g; float a = cola * f * (1. - smoothstep(.7, 1., uK)); a *= mix(1., smoothstep(.25, .65, n + vU.y * .4), .35 + .5 * uB); float fi = smoothstep(.86, .95, vU.y) * cola * (1. - uK); vec3 o = uC * a + mix(uC, vec3(1.), .7) * fi * .55; gl_FragColor = vec4(o, a * .30);
  #include <colorspace_fragment>
}`;
class Estela {
  constructor(v, padre) { const u = (x) => ({ value: x }); this.v = v; this.u = { uK: u(0), uB: u(0), uDet: v.mats.u.uDet, uC: u(new THREE.Color()) }; this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ name: 'g2s03-estela', vertexShader: VE, fragmentShader: FE, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.m.visible = false; this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.name = 'g2s03:estela'; padre.add(this.m); this.viva = false; }
  pon(e, propio, t) { const R = e.radius || 1.9, A = Math.min(5.6, e.arc || 2.3), N = 28, p = [], uv = [], ix = [], lado = e.side || 1; for (let i = 0; i <= N; i++) { const s = i / N, a = (s - .5) * A * lado, r0 = R * (propio ? .46 : .55), y = (s - .5) * (propio ? .55 : .8) * lado; for (const [r, q] of [[r0, 0], [R, 1]]) { p.push(-Math.sin(a) * r, y * .5 + (q ? .05 : 0), Math.cos(a) * r); uv.push(s, q); } if (i < N) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } this.m.geometry.dispose(); const g = this.m.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.m.position.set(e.x, (e.h || 0) + (propio ? 1.05 : 1.7), e.y); this.m.rotation.set(0, -(e.yaw || 0), 0); this.u.uC.value.setRGB(...(e.color || (propio ? [.10, .62, .80] : [1.0, .26, .035]))); this.u.uB.value = propio ? 0 : 1; this.t0 = t + (e.delay || 0); this.dur = Math.max(.16, e.duration || .26) * 1.5; this.viva = true; }
  avanza(t) { if (!this.viva) return; const k = (t - this.t0) / this.dur; this.m.visible = k >= 0 && k < 1; this.u.uK.value = Math.max(0, Math.min(1, k)); if (k >= 1) this.viva = false; }
}

/** cian de quien juega: nunca se confunde con un aviso enemigo */
const GUIA = [.16, .66, .90];
export class Combate {
  constructor(v) {
    this.v = v; const g = this.g = new THREE.Group(); g.name = 'g2s03:combate'; this.avisos = Array.from({ length: HUECOS }, () => new Aviso(v, g)); this.estelas = Array.from({ length: 3 }, () => new Estela(v, g)); this.vistos = new Map(); this.sacudida = 0; this.esp = 0;
    const N = this.N = v.fino ? 224 : 96, q = new THREE.PlaneGeometry(2, 2), G = this.G = new THREE.InstancedBufferGeometry(); G.index = q.index; G.attributes.position = q.attributes.position; G.attributes.uv = q.attributes.uv; for (const k of ['iP', 'iV', 'iT']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, a); } G.attributes.iT.array.fill(-99); G.instanceCount = N; this.k = 0; this.fin = -1;
    this.lote = new THREE.Mesh(G, new THREE.ShaderMaterial({ name: 'g2s03-golpes', vertexShader: VG, fragmentShader: FG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uDet: v.mats.u.uDet, uAmb: v.luz.amb, uSol: v.luz.sol } })); this.lote.frustumCulled = false; this.lote.renderOrder = 7; this.lote.visible = false; this.lote.name = 'g2s03:golpes'; g.add(this.lote); this.raiz = g;
  }
  mota(x, h, y, s, tipo, vx = 0, vy = 0, vz = 0, vida = .5, esp = 0) { const i = this.k++ % this.N, A = this.G.attributes; A.iP.array.set([x, h, y, s], i * 4); A.iV.array.set([vx, vy, vz, tipo], i * 4); A.iT.array.set([this.t + esp + this.esp, vida, Math.random(), 0], i * 4); for (const k of ['iP', 'iV', 'iT']) A[k].needsUpdate = true; this.fin = Math.max(this.fin, this.t + esp + this.esp + vida); }
  _r(a) { return (Math.random() * 2 - 1) * a; }
  polvo(x, h, y, n, f = 1, s = .45) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = f * (.5 + Math.random()); this.mota(x + Math.cos(a) * .12, h + .12, y + Math.sin(a) * .12, s * (.7 + .6 * Math.random()), 1, Math.cos(a) * q, .35 * f, Math.sin(a) * q, .55 + .4 * Math.random()); } }
  chispas(x, h, y, yaw, n, f = 1) { const fx = Math.sin(yaw || 0), fy = -Math.cos(yaw || 0); for (let i = 0; i < n; i++) this.mota(x, h, y, .05 + .04 * Math.random(), 0, (fx * 1.6 + this._r(2.6)) * f, (1.2 + 2.6 * Math.random()) * f, (fy * 1.6 + this._r(2.6)) * f, .22 + .32 * Math.random()); }
  gotas(x, h, y, n, f = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; this.mota(x, h + .05, y, .035 + .035 * Math.random(), 2, Math.cos(a) * f * (.4 + Math.random()), f * (1.4 + 1.5 * Math.random()), Math.sin(a) * f * (.4 + Math.random()), .35 + .25 * Math.random()); } }
  evento(e, F) {
    // sin forma declarada, la zona sale del ataque que la criatura está haciendo de verdad
    if ((e.type === 'windup' || e.type === 'strike') && e.actorId !== 'player') { const g = viva(this.v.ctx.game, e.actorId), n = !e.shape || g?._brain?._shape ? formaDe(g) : null; if (n) e = { ...e, arc: undefined, width: undefined, ...n, viva: true }; }
    const T = this.t, fam = familia(F.actores.get(e.actorId) || e.species || e.actorId), propio = e.actorId === 'player' || e.actorId === F.player?.id, k = this.v.fino ? 1 : .5, h = e.h || 0, clave = e.id != null ? e.type + ':' + e.id : null; if (clave) { if (this.vistos.has(clave)) return false; this.vistos.set(clave, T); } this.esp = e.delay || 0;
    switch (e.type) {
      case 'windup': { if (propio) break; if (e.viva) for (const a of this.avisos) if (a.e?.viva && a.actor === e.actorId && a.e.id !== e.id) a.suelta(9);   /* una criatura, un ataque vivo */ const ya = this.avisos.find((a) => a.e && a.actor === e.actorId && a.e.id === e.id); let a = ya || this.avisos.find((q) => !q.e); if (!a) a = this.avisos.reduce((p, q) => (q.t0 < p.t0 ? q : p)); a.pon({ zone: F.zone, ...e }, fam, T, this.v.layout?.choca); break; }
      case 'strike': { for (const a of this.avisos) if (a.e && a.actor === e.actorId && (e.windupId == null || a.e.id === e.windupId) && T >= a.t0 - .05) a.golpe(); if (propio || fam === 'jefe' || fam === 'minotauro' || fam === 'lancero') { if (e.shape !== 'chain' && e.shape !== 'line' && e.shape !== 'circle') (this.estelas.find((q) => !q.viva) || this.estelas[0]).pon(e, propio, T); } if (!propio && (e.shape === 'line' || e.shape === 'circle') && e.radius) { const n = Math.round(9 * k), dx = -Math.sin(e.yaw || 0), dy = Math.cos(e.yaw || 0); if (e.shape === 'line') for (let i = 0; i < n; i++) this.polvo(e.x + dx * e.radius * (i + .5) / n, h, e.y + dy * e.radius * (i + .5) / n, 1, 1.1, .6); else { this.polvo(e.x, h, e.y, n * 2, 2.6, .6); this.mota(e.x, h + .08, e.y, (e.radius || 2) * .55, 4, 0, 0, 0, .45); } } if (!propio && fam === 'jefe') this.tiembla(.55, F); break; }
      case 'impact': { const s = String(e.surfaceId || ''), z = e.h != null && e.h > .3 ? e.h : h + 1.05; if (/water|agua/.test(s)) { this.v.aguas.onda(e.x, e.y, 1.2); this.gotas(e.x, h, e.y, Math.round(12 * k), 1.1); } else if (/metal|shield|escudo|armor|bronce/.test(s)) { this.mota(e.x, z, e.y, F.reducedMotion ? .3 : .55, 3, 0, 0, 0, .14); this.chispas(e.x, z, e.y, e.yaw, Math.round(18 * k), 1.15); } else if (/stone|piedra|wall|muro|slab|cobble/.test(s)) { this.polvo(e.x, z - .4, e.y, Math.round(8 * k), 1.2, .42); this.chispas(e.x, z, e.y, e.yaw, Math.round(5 * k), .7); } else if (/wood|madera/.test(s)) this.polvo(e.x, z - .4, e.y, Math.round(5 * k), .9, .3); else { this.mota(e.x, z, e.y, F.reducedMotion ? .25 : .46, 3, 0, 0, 0, .13); this.polvo(e.x, z - .3, e.y, Math.round(4 * k), .8, .26); } if (e.actorId === 'player' || e.targetId === 'player') this.tiembla(.35, F); break; }
      case 'dodge': this.polvo(e.x, h, e.y, Math.round(7 * k), 1.3, .4); break;
      case 'step': if (/water|agua/.test(e.surfaceId || '') || this.v.enAgua(e.x, e.y, h)) { this.v.aguas.onda(e.x, e.y, .7); this.gotas(e.x, h, e.y, Math.round(4 * k), .6); } else if (e.run || (e.radius || 0) > .6) this.polvo(e.x, h, e.y, 1, .5, .26); break;
      case 'splash': this.gotas(e.x, h, e.y, Math.round(14 * k * (e.radius || 1)), 1.2); break;
      case 'discover': this.mota(e.x, h + .08, e.y, e.radius || 1.6, 4, 0, 0, 0, 1.1); for (let i = 0; i < 10 * k; i++) this.mota(e.x + this._r(.8), h + .2, e.y + this._r(.8), .035, 0, this._r(.3), 1.6 + Math.random(), this._r(.3), .8); break;
      case 'death': this.corta(e.actorId); this.polvo(e.x, h, e.y, Math.round((fam === 'jefe' ? 26 : 9) * k), fam === 'jefe' ? 2.6 : 1.1, fam === 'jefe' ? .9 : .5); break;
      case 'cancel': this.corta(e.actorId, e.windupId); break;
    } return true;
  }
  /** trayectoria propia mientras se arrastra (arco o habilidad): { shape, x, y, h, yaw, radius, width|arc, nula } o null */
  guia(o) { let a = this.g0; if (!o) { if (a) a.quita(); return; } a = this.g0 ||= new Aviso(this.v, this.raiz); a.pon({ ...o, style: 1 }, 'lancero', 0, this.v.layout?.choca); a.u.uC.value.setRGB(...(o.nula ? [.45, .42, .40] : GUIA)); a.u.uK.value = .55; a.u.uAl.value = o.nula ? .45 : .85; a.m.visible = true; }
  tiembla(f, F) { if (!F.reducedMotion) this.sacudida = Math.max(this.sacudida, f); }
  corta(actor, id) { for (const a of this.avisos) if (a.e && a.actor === actor && (id == null || a.e.id === id)) a.suelta(9); }
  update(F, dt, t) {
    this.t = t; this.lote.material.uniforms.uT.value = t; F.actores = new Map((F.actors || []).map((a) => [a.id, a])); const hay = Array.isArray(F.actors);
    for (const a of this.avisos) if (a.e) { const q = F.actores.get(a.actor), g = a.e.viva && viva(this.v.ctx.game, a.actor); if (g && g.atk?.phase === 'wind') { const n = formaDe(g); if (n) a.sigue(n, this.v.layout?.choca); } else if (a.e.viva && (!g || g.dead || g.active === false || !g.atk)) a.suelta(9); if (hay && (!q || q.dead || q.interrupted || (q.atk === null && t > a.t0 + .12))) a.suelta(9); if (F.zone && a.zona && F.zone !== a.zona && !(g && g.atk)) a.suelta(9); if (F.player && Math.abs((F.player.h || 0) - (a.e.h || 0)) > 2.2) a.suelta(9); a.avanza(t, dt, F.reducedMotion); }
    for (const e of this.estelas) e.avanza(t); this.lote.visible = t < this.fin; this.sacudida = Math.max(0, this.sacudida - dt * 2.6); if (this.vistos.size > 200) for (const [k, q] of this.vistos) if (t - q > 6) this.vistos.delete(k);
  }
  limpia() { this.g0?.quita(); for (const a of this.avisos) a.quita(); for (const e of this.estelas) { e.viva = false; e.m.visible = false; } this.vistos.clear(); this.fin = -1; this.lote.visible = false; this.G.attributes.iT.array.fill(-99); this.G.attributes.iT.needsUpdate = true; }
  dispose() { for (const a of [...this.avisos, ...(this.g0 ? [this.g0] : [])]) { a.g.dispose(); a.m.material.dispose(); } for (const e of this.estelas) { e.m.geometry.dispose(); e.m.material.dispose(); } this.G.dispose(); this.lote.material.dispose(); this.raiz.removeFromParent(); }
}
