import {expression} from '../src/retratos.js';
import { finish } from './taller.js';
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const files = new GLTFLoader(),
  maps = new Map();
export const load = async (name, q) =>
  (await files.loadAsync('art04/' + name + (q === 0 ? '-m' : '') + '.glb')).scene;
export function texture(key) {
  if (!maps.has(key)) {
    const t = new T.TextureLoader().load('art04/' + key + '.jpg');
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.userData.shared = true;
    maps.set(key, t);
  }
  return maps.get(key);
}
export function surface(type) {
  const props = {
    steel: ['alloy', 0.82, 0.83],
    gold: ['alloy', 0.81, 0.94],
    skin: ['skin', 0, 1],
    leather: ['leather', 0.02, 1],
    cloth: ['weave', 0, 1],
    scales: ['scales', 0.11, 0.94],
  }[type];
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.73 });
  if (props) {
    let [key, metal, r] = props;
    mat.metalness = metal;
    mat.roughness = r;
    mat.normalMap = texture(key + '-n');
    mat.aoMap = mat.roughnessMap = texture(key + '-r');
  }
  if (type === 'steel' || type === 'gold') mat.normalScale.setScalar(0.52);
  if (type === 'steel')
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float fan=texture2D(roughnessMap,vRoughnessMapUv).b;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.238,.084),fan*.67);
  `,
      );
    };
  if (type === 'light') mat.emissive.set(0x1e8c87);
  if (type === 'locks') {
    mat.flatShading = false;
    mat.roughness = 0.64;
  }
  return mat;
}
export const faceSetup = (g) => expression(g,surface);
// Los nombres del GLB identifican las islas rígidas. Compartir un único esqueleto entre todos los acabados.
export function fit(g, armor) {
  const u = g.userData;
  g.updateMatrixWorld(true);
  const bones = [],
    groups = {};
  const bone = (n) => {
    const o = u.root.getObjectByName(n);
    if (!o) throw Error('Falta el hueso ' + n);
    if (!bones.includes(o)) bones.push(o);
    return bones.indexOf(o);
  };
  armor.traverse((o) => {
    if (!o.isMesh) return;
    const [name, m] = o.name.split('__'),
      id = bone(name),
      geo = o.geometry,
      p = geo.attributes.position;
    const ids = new Uint16Array(p.count * 4),
      weights = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      let k = i * 4,
        y = p.getY(i);
      ids[k] = id;
      weights[k] = 1;
      if (name === 'spine_03' && p.getZ(i) < -0.152 && y < 1.38) {
        ids[k + 1] = bone('pelvis');
        weights[k + 1] = Math.min(0.83, (1.38 - y) * 1.76);
        weights[k] -= weights[k + 1];
      }
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
    (groups[m] ??= []).push(geo);
  });
  const skeleton = new T.Skeleton(bones);
  for (const [m, parts] of Object.entries(groups)) {
    const mesh = new T.SkinnedMesh(mergeGeometries(parts), m === 'atlas' ? finish() : surface(m));
    mesh.name = 'Junco ' + m;
    mesh.frustumCulled = false;
    g.add(mesh);
    mesh.bind(skeleton, new T.Matrix4());
  }
}
// Un solo material. El color de vértice distingue el pavonado, el esmalte y las aberturas.
export function helmSetup(head) {
  const mat = surface('gold');
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 pigment = diffuseColor.rgb;
      float enamel = smoothstep(.16, .45, pigment.g - pigment.r);
      float slit = 1. - smoothstep(.005, .029, pigment.b);
      float plate = smoothstep(.016,.043,pigment.b-pigment.r)*(1.-enamel);
      float scallop = texture2D(roughnessMap,vRoughnessMapUv).b;
      diffuseColor.rgb = mix(pigment,vec3(.29,.176,.065),plate*scallop*.47);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
      metalnessFactor *= (1.-.7*enamel)*(1.-slit);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .99, slit);
      totalEmissiveRadiance += enamel*pigment*.35;`,
      );
  };
  head.getObjectByName('Pleamar').material = mat;
}
