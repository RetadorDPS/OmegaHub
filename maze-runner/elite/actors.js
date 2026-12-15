import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { loadActors, buildActor, animateActor } from '../src/actor3d.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { makeWeapon } from '../src/weaponmodels.js';
const files = new GLTFLoader(),
  maps = new Map();
export const load = async (name, q) =>
  (await files.loadAsync('elite/' + name + (q === 0 ? '-m' : '') + '.glb')).scene;
export function texture(key) {
  if (!maps.has(key)) {
    const t = new T.TextureLoader().load('elite/' + key + '.jpg');
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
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
export async function sword(q) {
  const o = await load('sword', q);
  o.traverse((m) => {
    if (m.isMesh) m.material = surface(m.name.split('__')[1]);
  });
  return o;
}
// Los nombres del GLB identifican las islas rígidas. Compartir un único esqueleto entre todos los acabados.
function fit(g, armor) {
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
    const mesh = new T.SkinnedMesh(mergeGeometries(parts), surface(m));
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
export async function warrior(q = 1, helmet = true) {
  const [head, armor, weapon] = await Promise.all([
    helmet ? load('helm', q) : load('face', q === 1 ? 0 : q),
    load('harness', q),
    sword(q),
    loadActors(),
  ]);
  weapon.rotation.x = -Math.PI * 0.5;
  const obj = buildActor('player', {
    runner: true,
    look: { hairStyle: [] },
    makeWeapon: (k) => (k === 'machete' ? weapon : makeWeapon(k)),
  });
  const u = obj.userData;
  u.root.traverse((o) => {
    if (o.isSkinnedMesh) o.visible = false;
  });
  u.meshes.parts = {};
  u.meshes.hair = [];
  u.meshes.shoes = null;
  u.weapons.machete.userData.onBlade('espada_bronce');
  const blink = helmet ? helmSetup(head) : faceSetup(head, q);
  u.head.add(head);
  fit(obj, armor);
  const p = {
    health: 100,
    stamina: 100,
    weapon: 'machete',
    weapons: ['machete'],
    armor: {},
    bladeId: 'espada_bronce',
    x: 0,
    y: 0,
    dir: Math.PI / 2,
    body: Math.PI / 2,
    pitch: 0,
  };
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return {
    obj,
    weapon,
    head,
    tick(t, a) {
      Object.assign(p, {
        moving: a.speed > 0.1,
        running: a.speed > 3,
        speedNow: a.speed || 0,
        crouch: a.duck,
        stance: a.guard || !!a.atk,
        guard: a.guard,
        atk: a.atk,
        dodge: a.dodge,
        hitT: a.hurt || 0,
        mv: a.jump != null ? { st: 'air', t: a.jump, jumped: true } : null,
        vz: 3.7 - 9 * (a.jump || 0),
      });
      animateActor(obj, p, t);
      blink?.(t, !!a.atk || a.guard || a.hurt > 0);
    },
  };
}
const sat = T.MathUtils.clamp;
// Pesos en el espacio de reposo de la malla continua. La traslación distal compensa el avance en apoyo.
export async function native(q, boss = false) {
  const model = await load(boss ? 'tide' : 'beast', q);
  const obj = new T.Group(),
    bones = [],
    joints = [];
  function joint(x, y, z) {
    const b = new T.Bone();
    b.position.set(x, y, z);
    obj.add(b);
    bones.push(b);
    joints.push(b.position.clone());
    return bones.length - 1;
  }
  joint(0, 0, 0);
  if (boss) {
    for (let i = 0; i < 8; i++) joint((i < 4 ? -1 : 1) * 1.21, 1.63, 0.65);
    joint(0, 3, -0.25);
  } else {
    for (const z of [-0.54, 0.475])
      for (const x of [-0.228, 0.228]) {
        joint(x, 0.75, z);
        joint(x, 0.25, z);
      }
    joint(0, 0.92, 0.89);
    joint(0, 0.77, -0.7);
  }
  obj.updateMatrixWorld(true);
  const skel = new T.Skeleton(bones);
  model.traverse((o) => {
    if (!o.isMesh) return;
    let [part, m] = o.name.split('__');
    const g = o.geometry,
      p = g.attributes.position;
    const indices = new Uint16Array(p.count * 4),
      weights = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const k = i * 4,
        x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const pair = (a, b, f) => {
        indices[k] = a;
        indices[k + 1] = b;
        weights[k] = 1 - f;
        weights[k + 1] = f;
      };
      pair(0, 0, 0);
      if (boss) {
        if (part === 'arms')
          pair(
            0,
            1 + (x < 0 ? 0 : 4) + sat(Math.floor((Math.abs(x) - 0.85) * 1.44), 0, 3),
            sat((Math.hypot(z, x) - 1.04) / 1.46, 0, 1),
          );
        if (part === 'shell') pair(9, 0, 0);
      } else if (part === 'jaw') pair(9, 0, 0);
      else if (z < -0.84) pair(0, 10, sat((-z - 0.84) * 1.9, 0, 1));
      else if (y < 0.77 && z < 0.82) {
        const j = 1 + (x > 0 ? 2 : 0) + (z > 0 ? 4 : 0);
        if (y < 0.37) pair(j + 1, j, sat((y - 0.14) / 0.23, 0, 1));
        else pair(j, 0, sat((y - 0.37) / 0.4, 0, 1));
      }
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
    const mesh = new T.SkinnedMesh(g, surface(m));
    mesh.name = part;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    obj.add(mesh);
    mesh.bind(skel, new T.Matrix4());
  });
  let gait = 0;
  return {
    obj,
    tick(t, speed, dt, wind = 0, strike = 0, dead = 0, hurt = 0) {
      if (boss) {
        bones[0].position.y = Math.sin(t * 1.7) * 0.085 + wind * 0.34 - strike * 0.41;
        bones[9].rotation.x = 0.062 * Math.sin(t * 1.62) - wind * 0.13 + strike * 0.24;
        for (let j = 1; j <= 8; j++) {
          const b = bones[j],
            s = j <= 4 ? -1 : 1;
          b.rotation.y = s * (0.102 * Math.sin(1.7 * t + j * 0.55) - strike * 0.24);
          b.position.y =
            joints[j].y + 0.146 * Math.sin(2 * t + j * 0.78) + wind * (0.36 + (j % 4) * 0.27) - strike * 0.18;
          b.position.z = joints[j].z + strike * 0.81;
        }
        obj.rotation.x = strike * 0.14 + dead * 0.27;
      } else {
        const stride = speed > 2 ? 1.71 : 1.04;
        gait = (gait + (speed * dt) / stride) % 1;
        const walk = Math.min(1, speed * 3);
        for (let i = 0; i < 4; i++) {
          const phase = (gait + ([0, 3].includes(i) ? 0.5 : 0)) % 1;
          const arc = phase < 0.5 ? 0 : Math.sin((phase - 0.5) * Math.PI * 2);
          const dz = stride * walk * (phase < 0.5 ? 0.25 - phase : phase - 0.75);
          for (let n = 0; n < 2; n++) {
            let j = 1 + i * 2 + n,
              b = bones[j];
            b.position.z = joints[j].z + dz * (n ? 1 : 0.49);
            b.position.y = joints[j].y + arc * walk * (n ? 0.161 : 0.079);
          }
        }
        bones[0].position.y =
          0.022 * Math.sin(t * 3) + 0.04 * walk * Math.cos(gait * 12.566) - wind * 0.16 + strike * 0.11;
        bones[10].rotation.y = 0.34 * Math.sin(t * 3.1);
        bones[9].rotation.x = 0.064 + 0.048 * Math.sin(t * 3) + wind * 0.32 + strike * 0.22;
        obj.rotation.z = dead * 1.12;
      }
      obj.scale.y = 1 - dead * 0.73;
      obj.children.forEach((o) => {
        if (o.isMesh && o.name !== 'mask' && o.material.emissive.g < 0.4)
          o.material.emissive.setRGB(hurt * 0.62, hurt * 0.094, hurt * 0.02);
      });
    },
  };
}
