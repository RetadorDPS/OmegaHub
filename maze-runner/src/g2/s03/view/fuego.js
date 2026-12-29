/* G2 · S03 · Fuego, pavesas, humo, halos, bruma de cascada, polen y luciérnagas: un único lote instanciado (una llamada de dibujo).
   Tipos: 0 llama · 1 pavesa · 2 humo · 3 halo · 4 haz de luz · 5 mota de polen/luciérnaga · 6 vapor de agua. */
import * as THREE from '../../../../vendor/three.module.js';
const V = `#include <common>
#include <fog_pars_vertex>
attribute vec4 iP; attribute vec4 iD; uniform float uT, uNoche, uCorte; varying vec2 vU; varying vec4 vD; varying float vK;
void main(){ vU = uv; vD = iD; vK = 1.; vec3 c = iP.xyz; float s = iP.w, t = iD.x, h = iD.y; vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 q = position.xy; vec3 w;
  if (t < .5) { vec3 up = normalize(U * .45 + vec3(0., .75, 0.)); w = c + R * q.x * s * 1.15 + up * (q.y + .40) * s * 2.35; }
  else if (t < 1.5) { float f = fract(uT * (.28 + .22 * h) + h * 7.3), a = h * 40. + uT * (h - .5) * 2.; vec3 d = vec3(cos(a) * .55 + .35 * sin(uT + h * 30.), 0., sin(a) * .55) * s * (.35 + f * 1.3); w = c + d + vec3(0., f * s * 4.6, 0.) + (R * q.x + U * q.y) * .052 * (1. - f * .6); vK = (1. - f) * step(.0, s); }
  else if (t < 2.5) { float f = fract(uT * .10 + h); w = c + vec3(.35 * sin(uT * .5 + h * 20.) * f + f * .5, s * .9 + f * s * 4.2, .3 * cos(uT * .4 + h * 11.) * f) + (R * q.x + U * q.y) * s * (.9 + f * 2.8); vK = sin(3.1416 * f); }
  else if (t < 3.5) { w = c + (R * q.x + U * q.y) * s * 5.2 + normalize(cameraPosition - c) * .35; }
  else if (t < 4.5) { vec3 e = normalize(vec3(iD.z, -1., iD.w)); vec3 l = normalize(cross(e, cameraPosition - c)); w = c + e * (q.y + .5) * s * 3.4 + l * q.x * s * (.55 + .55 * (q.y + .5)); }
  else if (t < 5.5) { float a = h * 60.; w = c + vec3(sin(uT * .21 + a) * 1.6, .5 * sin(uT * .33 + a * 1.7), cos(uT * .17 + a * .6) * 1.6) + (R * q.x + U * q.y) * s; vK = .35 + .65 * pow(.5 + .5 * sin(uT * (1. + h) + a), 3.); }
  else { float f = fract(uT * .55 + h); w = c + vec3(sin(h * 50.) * .3 * f, f * .55 * s, cos(h * 71.) * .3 * f) + (R * q.x + U * q.y) * s * (.6 + f); vK = sin(3.1416 * f) * .55; }
  vec4 mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const F = `#include <common>
#include <fog_pars_fragment>
uniform sampler2D uDet; uniform float uT, uNoche; uniform vec3 uAmb, uSol; varying vec2 vU; varying vec4 vD; varying float vK;
void main(){ float t = vD.x, h = vD.y, a = 0.; vec3 c = vec3(0.); vec2 q = vU * 2. - 1.; float r = length(q);
  if (t < .5) { float y = vU.y, n = texture2D(uDet, vec2(vU.x * .42 + h * 7., vU.y * .34 - uT * (.55 + .2 * h))).g, m = texture2D(uDet, vec2(vU.x * .9 + h * 3., vU.y * .7 - uT * .95)).b; float x = q.x + (n - .5) * 1.5 * y + .16 * sin(uT * 7. + h * 30. + y * 5.) * y; float an = .62 * pow(max(0., 1. - y), .75) * smoothstep(-.02, .16, y) + .10; float f = 1. - abs(x) / an; f = f * 1.25 - y * .55 + (n + m - 1.) * 1.05; float k = smoothstep(0., .32, f), co = smoothstep(.35, .95, f - y * .25); c = mix(vec3(1.5, .20, .015), vec3(2.3, .82, .10), smoothstep(.05, .55, f)); c = mix(c, vec3(3.1, 2.1, .85), co); c *= k; a = k * .55; }
  else if (t < 1.5) { a = smoothstep(1., .2, r) * vK; c = vec3(3.2, 1.15, .22) * a; a *= .2; }
  else if (t < 2.5) { float n = texture2D(uDet, vU * .5 + h).g; a = smoothstep(1., .1, r + (n - .5) * .7) * vK * .10; c = (vec3(dot(uAmb, vec3(.34))) * vec3(.42, .39, .37) + vec3(.03, .022, .016)) * a; }
  else if (t < 3.5) { float g = exp(-r * r * 4.2) * smoothstep(1., .6, r); c = vec3(1., .46, .14) * g * (.10 + .24 * uNoche) * (.9 + .1 * sin(uT * 9. + h * 20.)); }
  else if (t < 4.5) { float g = pow(max(0., 1. - q.x * q.x), 2.) * smoothstep(0., .12, vU.y) * smoothstep(1., .35, vU.y); float n = texture2D(uDet, vec2(vU.x * .35 + h, uT * .006 + h)).b; c = uSol * vec3(1., .93, .75) * g * smoothstep(.25, .75, n) * .075; }
  else if (t < 5.5) { float g = smoothstep(1., .0, r); c = mix(uSol * .55 + .05, vec3(1.6, 2.2, .5), uNoche) * g * g * vK; }
  else { float n = texture2D(uDet, vU * .6 + h).g; a = smoothstep(1., .1, r + (n - .5) * .8) * vK * .30; c = (uAmb * .9 + uSol * .25) * a; }
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#ifdef USE_FOG
  float ff = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor *= ff;
#endif
}`;
export class Llamas {
  constructor(v) {
    this.d = []; this.v = v; this.sucio = false; this.cap = 0; const g = this.g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv;
    this.mat = new THREE.ShaderMaterial({ name: 'g2s03-fuego', vertexShader: V, fragmentShader: F, fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: v.mats.u.uT, uDet: v.mats.u.uDet, uNoche: v.luz.noche, uAmb: v.luz.amb, uSol: v.luz.sol, uCorte: { value: 0 } } });
    this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 5; this.m.name = 'g2s03:fuego'; this.m.visible = false; this._crece(64);
  }
  /** más sitio: se suelta la geometría entera (three guarda el máximo de instancias del primer dibujo y no libera atributos sueltos) */
  _crece(n) { this.g.dispose(); this.cap = Math.ceil(n * 1.4 / 64) * 64; for (const k of ['iP', 'iD']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(k, a); } this.g._maxInstanceCount = undefined; }
  mete(x, y, z, s, tipo, semilla = 0, a = 0, b = 0, zona = null) { this.d.push([x, y, z, s, tipo, semilla, a, b, zona ?? this.v.zonaEnObra, this.v.corteEnObra || 0]); this.sucio = true; }
  sube(zonas) {   // sólo las zonas a la vista
    if (!this.sucio) return; this.sucio = false; const l = this.d.filter((q) => (!q[8] || !zonas || zonas.has(q[8])) && !(q[9] && this.v.mats.cortes[q[9] * 4] > .5)), n = l.length; if (n > this.cap) this._crece(n); const P = this.g.attributes.iP, D = this.g.attributes.iD; l.sort((a, b) => ({ 2: 0, 4: 1, 6: 2, 3: 3, 0: 4, 1: 5, 5: 6 }[a[4]] - { 2: 0, 4: 1, 6: 2, 3: 3, 0: 4, 1: 5, 5: 6 }[b[4]])); l.forEach((q, i) => { P.array.set(q.slice(0, 4), i * 4); D.array.set(q.slice(4, 8), i * 4); }); P.needsUpdate = D.needsUpdate = true; this.g.instanceCount = n; this.m.visible = n > 0; this.n = n;
  }
  dispose() { this.g.dispose(); this.mat.dispose(); }
}
