/* =============================================================
   Maze Runner — EXP-01C §7: superficies PBR de muros, suelos y techos.

   · Un material por superficie (casilla o estilo de sector), creado al
     arrancar con la textura procedural de siempre como reserva.
   · Las fotos (textures/pbr/<res>/) se cargan la primera vez que el
     material se dibuja (onBeforeRender): sólo ocupa memoria lo visitado.
   · Presupuesto de vídeo por perfil: si las fotos grandes pasan de
     `budget`, las que llevan más tiempo sin verse vuelven a 512.
   · Alto/Ultra: material físico (MeshStandardMaterial) con rugosidad y
     oclusión del mapa ARM, y antirrepetición en el sombreador (dos
     lecturas desplazadas por rodales, técnica de I. Quílez con
     textureGrad para que no salgan costuras de mip).
   · Rendimiento/Equilibrado: Lambert con difuso y relieve (como antes).
   Los retoques de siempre (musgo, chorreones, grietas, oclusión al pie
   de los muros) se aplican encima igual que antes (src/wallshade.js).
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { PBR, TILE_SURF, ARCH_SURF, SURF_LEVELS } from './data/surfaces.js';
import { enhanceWall, enhanceFloor } from './wallshade.js';

const UVS = 0.5;                     // UV = unidades × 0.5 (QuadBuilder de render3d)
const MB = { '512': 1.4, '1k': 5.6, '2k': 22.4 };   // MB de vídeo por mapa RGBA con mips

/* antirrepetición: dos lecturas con desplazamiento distinto por rodal.
   EXP-01C (rendimiento): el ruido, las derivadas y los desplazamientos se calculan
   una sola vez por píxel (antes, una vez por mapa); la segunda lectura sólo se hace
   en la franja de mezcla entre rodales (≈60 % del área) y el mapa ARM (rugosidad
   y oclusión son la misma foto) se lee una vez. Medido en SwiftShader: el Área en
   Alto pasaba de 541 a 1722 ms por fotograma con la versión anterior. */
const NT_FN = `
vec2 mzOA, mzOB, mzDX, mzDY; float mzF; vec4 mzARM; bool mzARMi = false;
void mzNTsetup(vec2 uv) {
  float k = texture2D(uMzNoise, uv * 0.031).g;
  mzDX = dFdx(uv); mzDY = dFdy(uv);
  float l = k * 8.0, i = floor(l);
  mzF = smoothstep(0.2, 0.8, fract(l));
  mzOA = sin(vec2(3.0, 7.0) * i); mzOB = sin(vec2(3.0, 7.0) * (i + 1.0));
}
vec4 mzNT(sampler2D t, vec2 uv) {
  MZ_PREP
  if (mzF < 0.002) return MZ_S(t, uv + mzOA);
  if (mzF > 0.998) return MZ_S(t, uv + mzOB);
  return mix(MZ_S(t, uv + mzOA), MZ_S(t, uv + mzOB), mzF);
}
`;
// modo de lectura (pruebas de coste): 'grad' (derivadas explícitas), 'lod' (nivel de mip explícito), 'tex' (implícito)
const ntMode = (m) => globalThis.__mzNTMode || m;
const NT_S = {
  grad: ['', 'textureGrad(t, U, mzDX, mzDY)'],
  lod: ['vec2 mzSz = vec2(textureSize(t, 0)), mzA = mzDX * mzSz, mzB = mzDY * mzSz; float mzL = 0.5 * log2(max(max(dot(mzA, mzA), dot(mzB, mzB)), 1e-8)) - 0.35;', 'textureLod(t, U, mzL)'],
  tex: ['', 'texture2D(t, U)'],
};
const ntFn = (m) => { const [prep, smp] = NT_S[m]; return NT_FN.replace('MZ_PREP', prep).replace(/MZ_S\(t, (uv \+ mz\w+)\)/g, (_, u) => smp.replace('U', u)); };
/* mode: 'lod' (Alto: nivel de mip calculado una vez, sin anisotropía; en SwiftShader
   cuesta lo mismo que sin antirrepetición) o 'grad' (Ultra: derivadas explícitas,
   conserva el filtrado anisótropo; ×2,8 en SwiftShader). */
function addNoTile(mat, mode = 'lod') {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    const C = THREE.ShaderChunk;
    const fs = sh.fragmentShader
      .replace('#include <map_fragment>', C.map_fragment.replace('texture2D( map, vMapUv )', 'mzNT( map, vMapUv )'))
      .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )', 'mzNT( normalMap, vNormalMapUv )'))
      .replace('#include <roughnessmap_fragment>', C.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', '( mzARMi = true, mzARM = mzNT( roughnessMap, vRoughnessMapUv ) )'))
      .replace('#include <aomap_fragment>', C.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )', '( mzARMi ? mzARM : mzNT( aoMap, vAoMapUv ) )'));
    // todos los mapas comparten la misma transformación de UV (SurfaceLib.use)
    sh.fragmentShader = fs.replace('void main() {', ntFn(ntMode(mode)) + 'void main() {\n#ifdef USE_MAP\n  mzNTsetup( vMapUv );\n#else\n  mzF = 0.0; mzOA = vec2(0.0); mzDX = mzDY = vec2(0.0);\n#endif\n');
  };
  mat.customProgramCacheKey = () => key.call(mat) + '-nt2' + ntMode(mode);
  return mat;
}

/* EXP-01C §12 · superficies mojadas. Uniformes compartidos por todos los
   materiales de superficie: uWet (0 seco … 1 empapado) lo sube la lluvia y
   baja despacio al escampar; uOcc* es el mapa de techos de la lluvia
   (render3d._rainCover): lo que está a cubierto no se moja. El suelo se
   oscurece y se vuelve brillante (rugosidad baja en Alto/Ultra) con
   charcos a rodales; los muros se mojan más al pie (escorrentía). */
export const WET = { uWet: { value: 0 }, uOcc: { value: null }, uOccVP: { value: new THREE.Matrix4() }, uOccOn: { value: 0 } };
function addWet(mat, kind) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev?.(sh, r);
    Object.assign(sh.uniforms, WET);
    sh.fragmentShader = 'uniform float uWet; uniform sampler2D uOcc; uniform mat4 uOccVP; uniform float uOccOn;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (uWet > 0.002) {
      float mzDry = 0.0;
      if (uOccOn > 0.5) {
        vec4 oc = uOccVP * vec4(vWPos, 1.0); vec2 ou = oc.xy * 0.5 + 0.5;
        if (ou.x > 0.0 && ou.x < 1.0 && ou.y > 0.0 && ou.y < 1.0) {
          vec4 ot = texture2D(uOcc, ou);
          float oh = (floor(ot.r * 255.0 + 0.5) * 256.0 + floor(ot.g * 255.0 + 0.5)) / 65535.0 * 112.0 - 16.0;
          mzDry = step(0.5, ot.a) * step(vWPos.y + 0.25, oh);
        }
      }
      ${kind === 'floor'
        ? `float mzPud = smoothstep(0.56, 0.7, texture2D(uMzNoise, vWPos.xz / 22.0).b) * smoothstep(0.45, 0.9, uWet);
      float mzW = uWet * (1.0 - mzDry);`
        : `float mzPud = 0.0;
      float mzW = uWet * (1.0 - mzDry) * (0.45 + 0.55 * smoothstep(2.2, 0.0, vWPos.y)) * (0.75 + 0.5 * texture2D(uMzNoise, vec2(vWPos.x + vWPos.z, vWPos.y * 0.25) / 8.0).r);`}
      diffuseColor.rgb *= 1.0 - (0.34 + 0.12 * mzPud) * mzW;
      #ifdef STANDARD
        roughnessFactor = mix(roughnessFactor, mix(0.32, 0.06, mzPud), 0.8 * mzW);
      #endif
    }`);
  };
  mat.customProgramCacheKey = () => key.call(mat) + '-wet';
}


export class SurfaceLib {
  constructor(renderer, profile = 'alto') {
    this.renderer = renderer;
    this.loader = new THREE.TextureLoader();
    this.tex = new Map();           // 'res/nombre_mapa' → Promise<Texture>
    this.sets = [];                 // { mat, spec, res (cargada), want, used, loading }
    this.frame = 0;
    this.setLevel(profile);
  }

  setLevel(profile) {
    this.levelName = SURF_LEVELS[profile] ? profile : 'alto';
    this.level = { ...SURF_LEVELS[this.levelName] };
    if (this._texRes) this.level.res = this._texRes;
  }
  /** ajuste «Texturas» del menú: '512' | '1k' | '2k' | null (según el perfil) */
  setTextureRes(res) { this._texRes = res || null; this.setLevel(this.levelName); for (const s of this.sets) s.want = null; }

  _load(res, name, map) {
    const k = `${res}/${name}_${map}`;
    let p = this.tex.get(k);
    if (p) return p;
    const aniso = Math.min(this.levelName === 'ultra' ? 16 : 8, this.renderer.capabilities.getMaxAnisotropy());
    p = new Promise((ok, ko) => this.loader.load(`textures/pbr/${res}/${name}_${map}.webp`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = map === 'd' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = aniso;
      ok(t);
    }, undefined, ko));
    this.tex.set(k, p);
    return p;
  }

  /** EXP-01C: texturas neutras de 1×1 (normal plana; AO y rugosidad 1). El material nace con todos sus
      huecos ocupados, así que cuando llega la foto sólo se cambian texturas: no se recompila el sombreador
      (era un tirón la primera vez que se veía cada superficie). No cambian el aspecto antes de la carga. */
  _neutral(kind) {
    this._neu = this._neu || {};
    if (!this._neu[kind]) {
      const c = kind === 'n' ? [128, 128, 255, 255] : [255, 255, 255, 255];
      const t = new THREE.DataTexture(new Uint8Array(c), 1, 1);
      t.colorSpace = kind === 'd' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
      this._neu[kind] = t;
    }
    return this._neu[kind];
  }

  /** Crea el material de una superficie. kind: 'wall' | 'floor' | 'ceil'.
      fallback = el material de siempre (su textura procedural sirve de reserva). */
  make(spec, kind, fallback, { moss = 0.5, tile = -1 } = {}) {
    const P = PBR[spec.m];
    if (!P) return fallback;
    const L = this.level;
    const Ctor = L.std ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
    const mat = new Ctor({ map: fallback?.map || this._neutral('d'), vertexColors: true, color: spec.tint ?? 0xffffff });
    if (L.std) { mat.roughness = P.rough; mat.metalness = 0; }
    mat.normalMap = this._neutral('n');
    if (L.arm) { mat.aoMap = this._neutral('arm'); if (L.std) mat.roughnessMap = mat.aoMap; }
    if (kind === 'wall') enhanceWall(mat, moss);
    else if (kind === 'floor') enhanceFloor(mat, moss, tile);
    else { mat.customProgramCacheKey = () => 'mz-ceil'; }
    if (L.noTile && kind !== 'ceil') addNoTile(mat, L.ntGrad ? 'grad' : 'lod');
    if (kind !== 'ceil') addWet(mat, kind);
    const rep = 1 / (UVS * P.size * (spec.scale || 1));   // una foto cada size·scale metros
    const set = { mat, spec, P, kind, rep, res: null, want: null, used: 0, loading: false };
    mat.userData.surf = spec.m;
    mat.onBeforeRender = () => { set.used = this.frame; if (set.res !== this._resFor(set) && !set.loading) this._fill(set); };
    this.sets.push(set);
    return mat;
  }

  _resFor(set) {
    if (set.want) return set.want;
    // archivo único (MazeRunner.html): sólo lleva el juego de 512 dentro
    if (typeof window !== 'undefined' && window.__mrSingleFile) return '512';
    let r = this.level.res;
    if (r === '2k' && !set.P.hi) r = '1k';
    return r;
  }

  async _fill(set) {
    const res = this._resFor(set), name = set.spec.m, L = this.level;
    set.loading = true;
    try {
      const [d, n, a] = await Promise.all([this._load(res, name, 'd'), this._load(res, name, 'n'), L.arm ? this._load(res, name, 'arm') : null]);
      const m = set.mat, rep = set.rep;
      const use = (t) => { if (!t) return null; const c = t.repeat.x === rep ? t : t.clone(); c.repeat.set(rep, rep); return c; };
      const old = [m.map, m.normalMap, m.roughnessMap, m.aoMap].filter((t) => t && t.userData?.pbr);
      const needs = !m.normalMap || (L.arm && !m.aoMap);
      m.map = use(d); m.map.userData.pbr = true;
      m.normalMap = use(n); m.normalMap.userData.pbr = true;
      const k = set.P.nk * (set.spec.nk ?? 1); m.normalScale.set(k, k);
      if (a) {
        const t = use(a); t.userData.pbr = true;
        m.aoMap = t; m.aoMapIntensity = 0.85;
        if (m.isMeshStandardMaterial) m.roughnessMap = t;
      }
      if (needs) m.needsUpdate = true;
      for (const t of old) if (![m.map, m.normalMap, m.roughnessMap, m.aoMap].includes(t)) t.dispose();
      set.res = res;
    } catch (e) {
      set.loading = false;
      // sin la foto grande (archivo único, sin red): se prueba con la de 512
      if (res !== '512') { set.want = '512'; return this._fill(set); }
      console.warn('superficie PBR no disponible:', name, res, e?.message || e);
      set.res = res;                  // no se reintenta en bucle: se queda la reserva
    } finally { set.loading = false; }
  }

  /** Una vez por fotograma: contador y, cada ~3 s, el presupuesto de vídeo. */
  tick() {
    this.frame++;
    if (this.frame % 180) return;
    const big = this.sets.filter((s) => s.res && s.res !== '512');
    const mb = (s) => (this.level.arm ? 3 : 2) * MB[s.res];
    let tot = big.reduce((a, s) => a + mb(s), 0);
    if (tot <= this.level.budget) return;
    // las que llevan más tiempo sin dibujarse vuelven a 512 (las texturas grandes se liberan)
    big.sort((a, b) => a.used - b.used);
    for (const s of big) {
      if (tot <= this.level.budget || this.frame - s.used < 120) break;
      tot -= mb(s); s.want = '512';
      this._fill(s).then(() => { s.want = null; });
      // la caché guarda la promesa: se olvida para poder liberar la memoria
      for (const map of ['d', 'n', 'arm']) this.tex.delete(`${s.res}/${s.spec.m}_${map}`);
    }
  }

  stats() {
    const by = {};
    for (const s of this.sets) if (s.res) by[s.res] = (by[s.res] || 0) + 1;
    const mb = this.sets.reduce((a, s) => a + (s.res ? (this.level.arm ? 3 : 2) * MB[s.res] : 0), 0);
    return { level: this.levelName, materials: this.sets.length, loaded: by, estMB: Math.round(mb) };
  }
}

/** Estilos de superficie: casilla → spec, y sector (arch) → estilo propio. */
export { TILE_SURF, ARCH_SURF };

/** Superficie que se dibuja en cada casilla (biome, salvo los sectores con estilo propio).
    Sólo para el dibujo: no se guarda ni lo lee el juego. */
export function surfaceGrid(world, floor) {
  const base = world.biome[floor];
  if (!world.sectors?.length || !world.region) return base;
  const map = new Map();
  for (const s of world.sectors) { const a = ARCH_SURF[s.def?.arch]; if (a && (s.floor || 0) === floor) map.set(s.n, a.id); }
  if (!map.size) return base;
  const reg = world.region[floor], out = new Uint8Array(base);
  for (let i = 0; i < out.length; i++) { const id = map.get(reg[i]); if (id !== undefined) out[i] = id; }
  return out;
}
