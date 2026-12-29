/* G2 · S03 · Materiales. Un solo parche de sombreador para todos: corte de muros por índice, viento, grietas, musgo,
   humedad, lámparas propias (sin añadir luces a la escena: no recompila el juego) y bruma baja.
   Alto = MeshStandard con normales; ligero = MeshLambert. Texturas: Poly Haven CC0 (textures/pbr) y propias (textures/g2s03). */
import * as THREE from '../../../../vendor/three.module.js';
import { metalEnv } from '../../../matlib.js';

export const MAX_LAMPARAS = 8, MAX_CORTES = 1024;
export const MARCA = 1.77;   // caída (decay) de las luces de la vista: sus materiales las ignoran porque ya las suman aparte

export class Materiales {
  constructor({ calidad = 'alto', renderer = null } = {}) {
    this.alto = calidad !== 'ligero'; this.mats = new Map(); this.tex = new Map(); this.muerto = false; this.renderer = renderer;
    this.cortes = new Float32Array(MAX_CORTES * 4); this.texCortes = new THREE.DataTexture(this.cortes, MAX_CORTES, 1, THREE.RGBAFormat, THREE.FloatType); this.texCortes.needsUpdate = true;
    this.nl = this.alto ? MAX_LAMPARAS : 4;
    this.u = {
      uT: { value: 0 }, uViento: { value: 1 }, uCut: { value: this.texCortes }, uDet: { value: this.t('g2s03/detalle', false) },
      uLP: { value: Array.from({ length: this.nl }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLC: { value: Array.from({ length: this.nl }, () => new THREE.Color(0)) },
      uBruma: { value: new THREE.Vector4(0, 0, 1, 0) }, uBrumaC: { value: new THREE.Color(0) }, uMojado: { value: 0 }, uMusgoC: { value: new THREE.Color(.085, .112, .030) },
    };
  }
  t(ruta, srgb, rep = true) {
    const k = ruta + srgb; if (this.tex.has(k)) return this.tex.get(k);
    const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.alto ? 8 : 2;
    this.tex.set(k, t);
    const p = new Promise((res) => { const im = new Image(); im.onload = () => { if (!this.muerto) { t.image = im; t.needsUpdate = true; } res(); }; im.onerror = () => { console.warn('G2 S03: falta la textura', ruta); res(); }; im.src = 'textures/' + ruta + '.webp'; });
    (this.cargas ||= []).push(p); return t;
  }
  listo() { return Promise.all(this.cargas || []); }
  pbr(n) { const r = this.alto ? '1k' : '512'; return { map: this.t(`pbr/${r}/${n}_d`, true), ...(this.alto ? { normalMap: this.t(`pbr/${r}/${n}_n`, false) } : {}) }; }
  crea(o, d = {}) {
    const { metalness, roughness, normalScale, ...l } = o;
    const m = this.alto ? new THREE.MeshStandardMaterial({ ...l, metalness: metalness ?? 0, roughness: roughness ?? .9 }) : new THREE.MeshLambertMaterial(l);
    if (this.alto && normalScale) m.normalScale.set(normalScale, normalScale);
    m.vertexColors = true; this.parche(m, d); m.userData.sombra = d.sombra; return m;
  }
  de(n) {
    if (this.mats.has(n)) return this.mats.get(n);
    let m = null;
    if (n === 'piedra') m = this.crea({ ...this.pbr('roca'), normalScale: .8, roughness: .86 }, { piedra: true, sat: .16, gan: 1.18 });
    else if (n === 'tierra') m = this.crea({ ...this.pbr('hierba_suelo'), roughness: 1 }, { sat: .7, gan: .62, sombra: false });
    else if (n === 'arena') m = this.crea({ ...this.pbr('grava'), roughness: 1 }, { sat: .5, gan: 1.2, sombra: false });
    else if (n === 'madera') m = this.crea({ ...this.pbr('madera_vieja'), roughness: .8, normalScale: .9 }, { sat: .85, gan: 1.9 });
    else if (n === 'corteza') m = this.crea({ ...this.pbr('corteza'), roughness: .95, normalScale: 1.3 }, { sat: .8, gan: 2.0, musgo: true });
    else if (n === 'metal') { m = this.crea({ map: this.t('g2s03/metal_d', true), ...(this.alto ? { normalMap: this.t('g2s03/metal_n', false) } : {}), metalness: .55, roughness: .52, normalScale: 1.1 }, { gan: 1.05, sat: .82 }); if (this.alto) metalEnv(m, 1.1); }
    else if (n === 'tela') m = this.crea({ map: this.t('g2s03/telas', true, false), alphaTest: .5, side: THREE.DoubleSide, roughness: .95 }, { gan: 1.35, tela: true });
    else if (n === 'hojas') m = this.crea({ map: this.t('g2s03/hojas', true, false), alphaTest: .42, side: THREE.DoubleSide, roughness: .72 }, { gan: .72, hoja: true });
    if (m) { m.name = 'g2s03-' + n; this.mats.set(n, m); }
    return m;
  }
  parche(m, d) {
    const U = this.u, alto = this.alto, NL = this.nl, f = (x) => Number(x).toFixed(4);
    m.customProgramCacheKey = () => 'g2s03' + JSON.stringify(d) + alto;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aC; attribute vec4 aG; uniform sampler2D uCut; uniform float uT, uViento; varying vec3 vW, vWN; varying vec4 vG; varying float vQ;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vG = aG; vQ = 0.; vec4 w0 = modelMatrix * vec4(transformed, 1.);
if (aG.z > 0.) { float f0 = uT * 1.7 + w0.x * .6 + w0.z * .45; transformed += aG.z * uViento * vec3(sin(f0) + .4 * sin(f0 * 2.7 + w0.y), .16 * sin(f0 * 1.9), cos(f0 * .83) + .3 * sin(f0 * 3.1)) * .16; }
if (abs(aC) > .5) { vec4 ct = texelFetch(uCut, ivec2(int(abs(aC) + .5), 0), 0); if (aC > 0. && ct.w < .5) { if (w0.y > ct.y) transformed.y -= (w0.y - ct.y) * .992 * ct.x; } else vQ = step(ct.y, w0.y) * ct.x; if (ct.z > .5) vQ = 2.; }
vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`);
      let F = s.fragmentShader;
      F = F.replace('#include <common>', `#include <common>
uniform sampler2D uDet; uniform float uT, uMojado; uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform vec4 uBruma; uniform vec3 uBrumaC, uMusgoC; varying vec3 vW, vWN; varying vec4 vG; varying float vQ; float g2Moja = 0.;`);
      F = F.replace('#include <map_fragment>', `if (vQ > .02) { float dq = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5); if (dq < vQ) discard; }
#include <map_fragment>
${d.piedra ? 'diffuseColor.rgb = mix(texture2D(map, vMapUv, 5.).rgb, diffuseColor.rgb, .58);' : ''}
{ float lu = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(vec3(lu), diffuseColor.rgb, ${f(d.sat ?? 1)}) * ${f((d.gan ?? 1) * 2)}; }`);
      F = F.replace('#include <color_fragment>', `#include <color_fragment>
float g2ao = vG.w; diffuseColor.rgb *= mix(.30, 1., g2ao);
${d.piedra || d.musgo ? `{ bool pl = abs(vWN.y) > .6; vec2 q = pl ? vW.xz : vec2(vW.x + vW.z, vW.y * 1.15);
vec3 dt = texture2D(uDet, q * .118).rgb; float gr = texture2D(uDet, q * .118).g;
diffuseColor.rgb *= mix(vec3(.66, .64, .66), vec3(1.16, 1.12, 1.04), smoothstep(.2, .8, dt.b));
${d.piedra ? `float cr = texture2D(uDet, q * .205 + .37).r; diffuseColor.rgb *= 1. - .70 * smoothstep(.10, .5, cr) * (pl ? 1. : .55);` : ''}
float mu = vG.x * (pl ? 1.25 : .8) + (1. - g2ao) * .5 * step(.02, vG.x); float mk = smoothstep(1.06 - mu * .62, 1.40 - mu * .62, gr + .36 * dt.b + (1. - g2ao) * .25); vec3 mc = mix(uMusgoC, uMusgoC.grb * vec3(1.0, .82, .9), .4 * smoothstep(.35, .7, dt.b)) * (.35 + 1.5 * gr * gr);
diffuseColor.rgb = mix(diffuseColor.rgb, mc, mk * .85);
g2Moja = max(vG.y, uMojado * (pl ? 1. : .45)) * (1. - mk * .7); float ch = pl ? smoothstep(.50, .66, 1. - dt.b + .22 * (gr - .5)) : 0.;
diffuseColor.rgb *= 1. - .42 * g2Moja; g2Moja *= .62 + .55 * ch; }` : ''}`);
      if (alto) {
        F = F.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, .16, clamp(g2Moja, 0., 1.));`);
        F = F.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(mix(normal, nonPerturbedNormal, clamp(g2Moja, 0., 1.) * .75));`);
      }
      F = F.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight ); if (abs(pointLight.decay - ${f(MARCA)}) < .002) directLight.color = vec3(0.);`)
        + `
{ for (int i = 0; i < ${NL}; i++) { vec3 dl = uLP[i].xyz - vW; float ds = length(dl), rg = uLP[i].w; if (ds > rg) continue; float at = 1. - ds / rg; at *= at; at /= (.35 + ds * ds * .10);
IncidentLight g2l; g2l.visible = true; g2l.direction = normalize((viewMatrix * vec4(dl, 0.)).xyz); g2l.color = uLC[i] * at;
${d.hoja || d.tela ? 'g2l.direction = normalize(g2l.direction + geometryNormal * .6);' : ''}
RE_Direct(g2l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }`);
      if (d.hoja) F = F.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.85, 1., .45) * directionalLights[0].color * .075 * g2ao;
#endif`);
      F = F.replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= mix(.45, 1., g2ao);`);
      F = F.replace('#include <fog_fragment>', `#include <fog_fragment>
if (uBruma.x > 0.) { float hh = clamp((uBruma.y + uBruma.z - vW.y) / uBruma.z, 0., 1.); float nz = texture2D(uDet, vW.xz * .031 + uT * vec2(.006, .0035)).b * texture2D(uDet, vW.xz * .057 - uT * vec2(.004, .007)).g; gl_FragColor.rgb = mix(gl_FragColor.rgb, uBrumaC, clamp(uBruma.x * hh * hh * smoothstep(.16, .42, nz), 0., .8)); }`);
      s.fragmentShader = F;
    };
  }
  /** corte del índice i: k 0..1, y absoluta de la tapa */
  corta(i, k, y) { this.cortes[i * 4] = k; this.cortes[i * 4 + 1] = y; this.texCortes.needsUpdate = true; }
  /** la pieza i desaparece por encima del corte en vez de aplastarse (tableros y cubiertas) */
  esfuma(i) { this.cortes[i * 4 + 3] = 1; }
  oculta(i, si) { this.cortes[i * 4 + 2] = si ? 1 : 0; this.texCortes.needsUpdate = true; }
  dispose() { this.muerto = true; for (const m of this.mats.values()) m.dispose(); for (const t of this.tex.values()) t.dispose(); this.texCortes.dispose(); this.mats.clear(); this.tex.clear(); }
}
