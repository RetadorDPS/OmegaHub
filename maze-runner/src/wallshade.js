/* =============================================================
   Maze Runner — Muros monumentales (v18)

   Añade al material de los muros (sin texturas nuevas, todo en el
   sombreador, según la posición real en el mundo):
   - variación por bloques de sillería (ningún tramo igual a otro),
   - manchas grandes de humedad y suciedad,
   - chorreones verticales de agua que bajan desde lo alto,
   - musgo que trepa desde el suelo a rodales (según el sector),
   - grietas finas,
   - base oscura y húmeda, y cabeza del muro más clara por el sol.
   Y al suelo: oclusión junto a los muros (el suelo se oscurece y se
   ensucia de musgo al pie de la piedra), a partir de un mapa de muros
   suavizado que se genera con el laberinto.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { T } from './world.js';

// v18.1: el ruido ya no se calcula por píxel (64 hashes por fragmento eran
// demasiado para móviles): se precalcula una vez en una textura 256×256
// que se repite (R = fbm de 4 octavas, periodo 8; G = ruido simple,
// periodo 32; B = fbm con otra semilla). Mismas distribuciones de valores
// que antes, así que los umbrales del sombreador no cambian.
const NOISE = `
varying vec3 vWPos;
uniform sampler2D uMzNoise;
float mzH21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mzN(vec2 p) { return texture2D(uMzNoise, p / 32.0).g; }
float mzFbm(vec2 p) { return texture2D(uMzNoise, p / 8.0).r; }
float mzFbm2(vec2 p) { return texture2D(uMzNoise, p / 8.0).b; }
`;
let noiseTex = null;
function mzNoiseTexture() {
  if (noiseTex) return noiseTex;
  const N = 256;
  const lattice = (per, seed) => {
    const a = new Float32Array(per * per);
    let s = seed >>> 0;
    for (let i = 0; i < a.length; i++) { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); a[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    return a;
  };
  // ruido de valor periódico (interpolación suave) en [0, 1)
  const vnoise = (lat, per, x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
    const a = lat[y0 * per + x0], b = lat[y0 * per + x1], c = lat[y1 * per + x0], d = lat[y1 * per + x1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
  const fbm = (seed, x, y) => {     // x, y en [0, 8): 4 octavas periódicas
    let amp = 0.5, sum = 0, per = 8;
    for (let o = 0; o < 4; o++) { sum += amp * vnoise(LAT[seed][o], per, x * (per / 8), y * (per / 8)); per *= 2; amp *= 0.5; }
    return sum;
  };
  const LAT = [0, 1].map((sd) => [8, 16, 32, 64].map((per, o) => lattice(per, 9173 * (sd + 1) + o * 131)));
  const latG = lattice(32, 4242);
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, v = (j + 0.5) / N, k = (j * N + i) * 4;
    data[k] = Math.round(fbm(0, u * 8, v * 8) * 255);
    data[k + 1] = Math.round(vnoise(latG, 32, u * 32, v * 32) * 255);
    data[k + 2] = Math.round(fbm(1, u * 8, v * 8) * 255);
    data[k + 3] = 255;
  }
  noiseTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}
const noiseUniform = { value: null };
/** Perfil gráfico: 1 = detalle completo (Media/Alta), 0 = sólo lo barato (Baja). */
export const detailUniform = { value: 1 };
export function setSurfaceDetail(quality) { detailUniform.value = quality >= 0.8 ? 1 : 0; }

const VERT = (sh) => {
  sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
};

/** Muro: moss = cuánto musgo trepa (0 = nada, 1 = mucho). */
export function enhanceWall(mat, moss = 1) {
  mat.onBeforeCompile = (sh) => {
    VERT(sh);
    noiseUniform.value = mzNoiseTexture();
    sh.uniforms.uMzNoise = noiseUniform;
    sh.uniforms.uMzDetail = detailUniform;
    sh.uniforms.uMoss = { value: moss };
    sh.fragmentShader = 'uniform float uMoss; uniform float uMzDetail;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    {
      float hgt = vWPos.y;
      float al = vWPos.x + vWPos.z;              // a lo largo del muro (son rectos)
      vec2 wp = vec2(al, hgt);
      float blk = mzH21(floor(vec2(al / 3.1 + floor(hgt / 2.3) * 0.5, hgt / 2.3)));
      diffuseColor.rgb *= 0.86 + 0.26 * blk;
      if (uMzDetail > 0.5) {
      float big = mzFbm(wp * vec2(0.07, 0.05));
      diffuseColor.rgb *= 0.74 + 0.5 * big;
      float st = mzFbm(vec2(al * 0.85, hgt * 0.04 + 3.0));
      float streak = smoothstep(0.52, 0.78, st) * smoothstep(1.5, 7.0, hgt);
      diffuseColor.rgb *= 1.0 - 0.32 * streak;
      float mn = mzFbm2(wp * vec2(0.33, 0.42) + 7.0);
      float reach = 1.4 + 4.2 * mn * mn;
      float moss = (1.0 - smoothstep(reach * 0.5, reach, hgt)) * smoothstep(0.42, 0.62, mn) * uMoss;
      float lumW = dot(diffuseColor.rgb, vec3(0.33));
      vec3 mossCol = vec3(0.2, 0.25, 0.11) * (0.7 + 0.6 * mzN(wp * 7.0)) * (0.55 + 1.1 * lumW);
      diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, clamp(moss, 0.0, 1.0) * 0.6);
      float cr = abs(mzN(wp * vec2(0.62, 0.41) + 11.0) - 0.5);
      float crack = (1.0 - smoothstep(0.004, 0.02, cr)) * smoothstep(0.55, 0.7, mzN(wp * 0.11 + 3.0));
      diffuseColor.rgb *= 1.0 - 0.6 * crack;
      }
      diffuseColor.rgb *= 1.0 - 0.42 * (1.0 - smoothstep(-0.2, 1.5, hgt));
      diffuseColor.rgb *= 1.0 + 0.1 * smoothstep(6.0, 15.0, hgt);
    }`);
  };
  mat.customProgramCacheKey = () => 'mz-wall';
  mat.needsUpdate = true;
  return mat;
}

/** Mapa de muros suavizado de una planta (para la oclusión del suelo). */
export function buildWallMask(world, floor) {
  const W = world.W, H = world.H, g = world.grid[floor];
  let a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) a[i] = g[i] === T.WALL ? 1 : 0;
  // dos pasadas de caja (≈ gaussiana) de radio 1
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; s += a[y * W + xx]; n++; }
      b[y * W + x] = s / n;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; s += b[yy * W + x]; n++; }
      a[y * W + x] = s / n;
    }
  }
  const data = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) data[i] = Math.round(Math.min(1, a[i]) * 255);
  const tex = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Uniformes compartidos por todos los suelos (se cambia el mapa al bajar). */
export const floorUniforms = { uWallMask: { value: null }, uMaskSize: { value: new THREE.Vector2(1, 1) } };

/** Suelo: se oscurece y se llena de musgo al pie de los muros. */
export function enhanceFloor(mat, moss = 1) {
  mat.onBeforeCompile = (sh) => {
    VERT(sh);
    noiseUniform.value = mzNoiseTexture();
    sh.uniforms.uMzNoise = noiseUniform;
    sh.uniforms.uMzDetail = detailUniform;
    Object.assign(sh.uniforms, floorUniforms);
    sh.uniforms.uMossF = { value: moss };
    sh.fragmentShader = 'uniform sampler2D uWallMask; uniform vec2 uMaskSize; uniform float uMossF; uniform float uMzDetail;\n' + NOISE
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    {
      float w = texture2D(uWallMask, vWPos.xz / uMaskSize).r;
      float ao = smoothstep(0.04, 0.62, w);
      if (uMzDetail > 0.5) {
      float n = mzFbm2(vWPos.xz * 0.45);
      float mossF = ao * smoothstep(0.35, 0.65, n + 0.15) * uMossF;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.17, 0.07) * (0.8 + 0.5 * n), mossF * 0.55);
      }
      diffuseColor.rgb *= 1.0 - 0.5 * ao;
      diffuseColor.rgb *= 0.88 + 0.24 * mzFbm(vWPos.xz * 0.06 + 5.0);
    }`);
  };
  mat.customProgramCacheKey = () => 'mz-floor';
  mat.needsUpdate = true;
  return mat;
}
