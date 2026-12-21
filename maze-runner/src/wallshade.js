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
/** EXP-01C: la misma textura de ruido para el cielo (nubes) y otros sombreadores. */
export function noiseTexture() { return mzNoiseTexture(); }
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
  // Dos cajas de tres equivalen a [1,2,3,2,1] / 9 en cada eje.
  // Una ventana de cinco filas evita reservar dos mapas de flotantes.
  // El zócalo de chozas, árboles y otras celdas sólidas recibe una sombra
  // más ligera que la de la roca. El perímetro replica la última muestra.
  const data = new Uint8Array(W * H), src = new Uint8Array(W + 4);
  const rows = Array.from({length:5}, () => new Uint8Array(W));
  for (let j = 0; j < H + 4; j++) {
    const start = Math.min(H - 1, Math.max(0, j - 2)) * W;
    for (let x = 0; x < W; x++) {
      const t = g[start + x];
      src[x+2] = t === T.WALL ? 3 : t === T.PROP ? 2 : 0;
    }
    src[0] = src[1] = src[2];
    src[W+2] = src[W+3] = src[W+1];
    const last = rows[j%5];
    for (let x = 0; x < W; x++) {
      last[x] = src[x] + 2*src[x+1] + 3*src[x+2] + 2*src[x+3] + src[x+4];
    }
    if (j < 4) continue;
    const a=rows[(j-4)%5], b=rows[(j-3)%5], c=rows[(j-2)%5], d=rows[(j-1)%5];
    const offset=(j-4)*W;
    for (let x = 0; x < W; x++) {
      data[offset+x] = Math.round((a[x] + 2*b[x] + 3*c[x] + 2*d[x] + last[x]) * (255/243));
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Uniformes compartidos por todos los suelos (se cambia el mapa al bajar).
    C0: uCamp = (x, z, radio, activo) de la fogata del Área (tierra pisada). */
export const floorUniforms = { uBounds: {value:new THREE.Vector4()}, uTrails: {value:null}, uWallMask: { value: null }, uMaskSize: { value: new THREE.Vector2(1, 1) }, uCamp: { value: new THREE.Vector4(0, 0, 0, 0) } };

/** C0: carácter del suelo de cada casilla (src/data/biomes.js TILES).
    dirt: claros de tierra pisada · peb: guijarros · leaf: hojarasca ·
    crack: grietas · wet: charcos/humedad (oscurece) · dcol: color de la tierra
    (albedo LINEAL: el sombreador trabaja en lineal). */
export const GROUND = {
  0: { dirt: 0.55, peb: 0.35, leaf: 0.1, crack: 0, wet: 0.15, dcol: [0.113, 0.088, 0.059] },    // El Área (pradera)
  1: { dirt: 0.25, peb: 0.45, leaf: 0.35, crack: 0.3, wet: 0.3, dcol: [0.092, 0.080, 0.063] },   // Clásico
  2: { dirt: 0.15, peb: 0.15, leaf: 0, crack: 0.8, wet: 0.45, dcol: [0.050, 0.050, 0.055] },     // Industrial (manchas de aceite)
  3: { dirt: 0.45, peb: 0.7, leaf: 0.45, crack: 0.45, wet: 0.25, dcol: [0.126, 0.101, 0.071] },   // Ruinas
  4: { dirt: 0, peb: 0.2, leaf: 0, crack: 0.6, wet: 0.2, dcol: [0.042, 0.021, 0.017] },          // CRUEL
  5: { dirt: 0.35, peb: 0.4, leaf: 0.6, crack: 0.2, wet: 0.3, dcol: [0.092, 0.076, 0.050] },    // Ruinas verdes
  6: { dirt: 0.5, peb: 0.15, leaf: 0.3, crack: 0, wet: 0.85, dcol: [0.067, 0.059, 0.038] },     // Pantano
  7: { dirt: 0.2, peb: 0.8, leaf: 0, crack: 0.5, wet: 0.5, dcol: [0.067, 0.063, 0.059] },       // Caverna
  8: { dirt: 0.3, peb: 0.4, leaf: 0.1, crack: 0.7, wet: 0.2, dcol: [0.101, 0.088, 0.076] },     // Fortaleza
  9: { dirt: 0.3, peb: 0.3, leaf: 0.9, crack: 0, wet: 0.35, dcol: [0.084, 0.063, 0.038] },       // Bosque profundo
};

/** Suelo: se oscurece y se llena de musgo al pie de los muros. */
export function enhanceFloor(mat, moss = 1, tile = -1) {
  const G = GROUND[tile] || { dirt: 0, peb: 0, leaf: 0, crack: 0, wet: 0, dcol: [0.084, 0.071, 0.055] };
  const uG = { value: new THREE.Vector4(G.dirt, G.peb, G.leaf, G.crack) };
  const uG2 = { value: new THREE.Vector4(G.wet, ...G.dcol) };
  mat.onBeforeCompile = (sh) => {
    VERT(sh);
    noiseUniform.value = mzNoiseTexture();
    sh.uniforms.uMzNoise = noiseUniform;
    sh.uniforms.uMzDetail = detailUniform;
    Object.assign(sh.uniforms, floorUniforms);
    sh.uniforms.uMossF = { value: moss };
    sh.uniforms.uG = uG; sh.uniforms.uG2 = uG2;
    sh.fragmentShader = 'uniform sampler2D uTrails; uniform vec4 uBounds; uniform sampler2D uWallMask; uniform vec2 uMaskSize; uniform float uMossF; uniform float uMzDetail; uniform vec4 uG; uniform vec4 uG2; uniform vec4 uCamp;\n' + NOISE
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    {
      float w = texture2D(uWallMask, vWPos.xz / uMaskSize).r;
      float ao = smoothstep(0.04, 0.62, w);
      vec2 P = vWPos.xz;
      // C0 · antirrepetición: segunda lectura de la textura, girada y a otra
      // escala, mezclada a rodales (se pierde la rejilla de baldosas)
      #ifdef USE_MAP
      {
        vec2 uv2 = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.47 + vec2(0.31, 0.17);
        vec3 alt = diffuse * texture2D(map, uv2).rgb;
        #ifdef USE_COLOR
        alt *= vColor.rgb;
        #endif
        float bl = smoothstep(0.38, 0.62, mzFbm(P * 0.085 + 2.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, alt, bl * 0.55);
      }
      #endif
      if (uMzDetail > 0.5) {
      float lum0 = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      // claros de tierra pisada (y el corro gastado alrededor de la fogata)
      float cd = uCamp.w > 0.5 ? length(P - uCamp.xy) / max(uCamp.z, 0.01) : 9.0;
      float camp = (1.0 - smoothstep(0.55, 1.05, cd + 0.35 * (mzFbm(P * 0.6) - 0.5))) * uCamp.w;
      float dn = mzFbm(P * 0.11 + 9.0);
      float dirt = max(smoothstep(0.66 - 0.2 * uG.x, 0.8 - 0.2 * uG.x, dn) * uG.x, camp * 0.95);
      vec3 dcol = uG2.yzw * (0.62 + 0.75 * mzN(P * 2.7)) * (0.75 + 0.6 * smoothstep(0.02, 0.2, lum0));
      diffuseColor.rgb = mix(diffuseColor.rgb, dcol, clamp(dirt, 0.0, 1.0) * 0.85);
      // humedad: rodales más oscuros y algo fríos (charcos secos, barro)
      float wet = smoothstep(0.6, 0.72, mzFbm2(P * 0.07 + 4.0)) * uG2.x;
      diffuseColor.rgb *= 1.0 - 0.38 * wet;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.85, 0.92, 1.0), wet * 0.5);
      // guijarros: una piedra por celda (algunas), con su sombra de contacto
      {
        vec2 q = P * 3.1; vec2 c = floor(q);
        float h1 = mzH21(c), h2 = mzH21(c + 17.3), h3 = mzH21(c + 5.1);
        vec2 ctr = c + 0.25 + 0.5 * vec2(h1, h2);
        vec2 dd = (q - ctr) * mat2(1.0, 0.0, 0.0, 1.35);
        float r = 0.09 + 0.13 * h3, d = length(dd);
        float on = step(1.0 - uG.y * 0.16 * (0.45 + dirt + 0.8 * ao), h2);
        float stone = (1.0 - smoothstep(r * 0.7, r, d)) * on;
        float shade = (smoothstep(r * 0.9, r * 1.1, d) - smoothstep(r * 1.15, r * 1.6, d)) * on;
        // piedra del mismo tono que el suelo (algo más clara y gris), no un punto blanco
        float lb = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 scol = mix(diffuseColor.rgb, vec3(lb), 0.6) * (1.05 + 0.55 * h1) * (0.92 + 0.18 * (dd.y < 0.0 ? 1.0 : 0.0));
        diffuseColor.rgb *= 1.0 - 0.35 * shade;
        diffuseColor.rgb = mix(diffuseColor.rgb, scol, stone);
      }
      // hojarasca seca: hojas pequeñas, orientadas al azar, en rodales
      {
        float patchL = smoothstep(0.4, 0.62, mzFbm(P * 0.16 + 21.0)) * uG.z;
        vec2 q = P * 5.3; vec2 c = floor(q);
        float h1 = mzH21(c + 3.7), h2 = mzH21(c + 9.1), a = h1 * 6.283;
        vec2 dd = q - c - 0.5 - 0.3 * vec2(h2 - 0.5, h1 - 0.5);
        dd = mat2(cos(a), -sin(a), sin(a), cos(a)) * dd;
        float leaf = (1.0 - smoothstep(0.85, 1.0, length(dd * vec2(3.2, 6.5)))) * step(1.0 - patchL * 0.85, h2);
        vec3 lcol = mix(vec3(0.1, 0.045, 0.014), vec3(0.17, 0.09, 0.022), h1) * (0.75 + 0.4 * h2);
        diffuseColor.rgb = mix(diffuseColor.rgb, lcol, leaf * 0.85);
      }
      // grietas finas (losas, asfalto, roca)
      // (cortas y quebradas: el ruido fino corta la línea en tramos)
      float cr = abs(mzN(P * 1.7 + 13.0) - 0.5) + 0.02 * mzN(P * 11.0);
      float crack = (1.0 - smoothstep(0.004, 0.013, cr)) * smoothstep(0.58, 0.7, mzN(P * 0.21 + 1.0)) * smoothstep(0.35, 0.6, mzN(P * 3.3 + 5.0)) * uG.w;
      diffuseColor.rgb *= 1.0 - 0.4 * crack;
      float n = mzFbm2(vWPos.xz * 0.45);
      float mossF = ao * smoothstep(0.35, 0.65, n + 0.15) * uMossF;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.17, 0.07) * (0.8 + 0.5 * n), mossF * 0.55);
      }
      ${tile===0 ? `
      vec2 uvCamp = (P - uBounds.xy) / max(uBounds.zw,vec2(1.));
      if (uCamp.w > .5 && all(greaterThan(uvCamp,vec2(0.))) && all(lessThan(uvCamp,vec2(1.)))) {
        float tufts = mzFbm(P*.36);
        vec2 trail = texture2D(uTrails,uvCamp + (vec2(tufts,mzFbm2(P*.26))-.48)*.011).rg;
        float tread=smoothstep(.15,.83,trail.r+tufts*.43-.19);
        vec3 mulch=diffuseColor.rgb;
        float fine=mzN(P*11.);
        float value=dot(mulch,vec3(.39,.52,.09));
        vec3 earth=vec3(.24,.153,.083)*(.33+value*4.5+fine*.33);
        vec3 meadow=mulch*mix(vec3(.78,1.05,.72),vec3(1.31,1.09,.77),tufts);
        diffuseColor.rgb=mix(meadow,earth,tread)*(1.-.74*trail.g);
      }` : ''}
      diffuseColor.rgb *= 1.0 - 0.5 * ao;
      diffuseColor.rgb *= 0.88 + 0.24 * mzFbm(vWPos.xz * 0.06 + 5.0);
    }`);
  };
  mat.customProgramCacheKey = () => tile===0 ? 'mz-ground-05' : 'mz-floor';
  mat.needsUpdate = true;
  return mat;
}
