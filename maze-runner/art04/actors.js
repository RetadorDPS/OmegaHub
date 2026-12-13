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
function iris() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [i, s] of [
    [0, '#000000'],
    [0.34, '#0d0a09'],
    [0.39, '#b37b32'],
    [0.65, '#527c6b'],
    [0.9, '#285451'],
    [1, '#0c0907'],
  ])
    grad.addColorStop(i, s);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 320; j++) {
    g.save();
    g.translate(128, 128);
    g.rotate(j * 2.39);
    g.fillStyle = j % 3 ? '#1a13113a' : '#ead79646';
    g.fillRect(49 + Math.sin(j) * 7, 0, 42 + 25 * Math.cos(j * 2.5), 1.6);
    g.restore();
  }
  g.fillStyle = '#fffbec';
  g.beginPath();
  g.arc(92, 88, 13, 0, 7);
  g.fill();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function faceSetup(g, q) {
  const skin = g.getObjectByName('skin'),
    hair = g.getObjectByName('locks');
  skin.material = surface('skin');
  hair.material = surface('locks');
  skin.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 portrait;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nportrait=position;');
    shader.fragmentShader =
      'varying vec3 portrait;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 q=portrait;
 vec2 st=floor(q.xy*1153.);
 float tiny=fract(sin(dot(st,vec2(79.29,11.31)))*42785.);
 float cheek=smoothstep(.058,.096,q.z)*(1.-smoothstep(.004,.023,length(vec2(abs(q.x)-.048,q.y-.022))));
 diffuseColor.rgb*=1.-.4*step(.96,tiny)*cheek;
 float line=abs(q.x+.044-q.y*.233+.00032*sin(894.*q.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.294,.082,.041),.71*(1.-smoothstep(.00035,.0016,line))*smoothstep(.013,.027,q.y)*(1.-smoothstep(.061,.079,q.y))*step(.075,q.z));
 `,
      );
  };

  const sclera = new T.MeshStandardMaterial({ color: 0xb99d8d, roughness: 0.29 }),
    ir = new T.MeshStandardMaterial({ map: iris(), roughness: 0.28 });
  const white = [],
    pupils = [];
  for (let s of [-1, 1]) {
    const x = 0.03165 * s,
      y = 0.041,
      z = 0.0796;
    white.push(new T.SphereGeometry(0.0162, 32, 20).translate(x, y, z));
    pupils.push(new T.CircleGeometry(0.0062, 32).translate(x, y + 0.00015, z + 0.0163));
  }
  const p = new T.Mesh(mergeGeometries(pupils), ir);
  g.add(new T.Mesh(mergeGeometries(white), sclera), p);
  const a = skin.geometry.attributes.position;
  const lids = a.clone(),
    brow = a.clone();
  for (let j = 0; j < a.count; j++) {
    let x = a.getX(j),
      y = a.getY(j),
      z = a.getZ(j),
      u = Math.abs(x) - 0.03165,
      v = y - 0.041;
    if (z < 0.082) continue;
    const w =
      Math.min(1, Math.max(0, (0.024 - Math.abs(u)) / 0.009)) *
      Math.max(0, Math.min(1, (0.019 - Math.abs(v)) / 0.01));
    lids.setY(j, y - v * w);
    lids.setZ(j, z + Math.abs(v) * w * 0.53);
    const f = Math.exp(-((u + 0.008) ** 2 / 0.00028 + (v - 0.018) ** 2 / 0.000078));
    brow.setY(j, y - 0.004 * f);
  }
  skin.geometry.morphAttributes.position = [lids, brow];
  skin.updateMorphTargets();
  return (t, angry) => {
    skin.morphTargetInfluences[0] = Math.max(0, 1 - Math.abs((t % 4.3) - 3.85) * 9);
    skin.morphTargetInfluences[1] = angry ? 0.96 : 0.22;
    p.position.x = 0.00067 * Math.sin(t * 2.3);
  };
}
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
