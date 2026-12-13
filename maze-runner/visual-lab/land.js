import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { buildGladeProps } from '../src/props3d.js';
import { hall, studio } from '../src/sanctuary/art.js';
import { mesh, group, metal, pi, wheel, put, gold, brass, dark, gem, line, thorn } from './forge.js';
export const biomes = [
  'Campamento del lindero',
  'Los muros vivos',
  'La calzada de los sellos',
  'Marjal de las linternas',
  'Gruta de los dientes',
  'Bastión del ocaso',
  'Observatorio sumergido',
];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const assets = new Map();
function load(url) {
  if (!assets.has(url))
    assets.set(
      url,
      url.endsWith('.glb')
        ? loader.loadAsync(url).then((g) => g.scene)
        : new T.TextureLoader().loadAsync('textures/' + url + '.jpg'),
    );
  return assets.get(url);
}
// Consolidar sólo el decorado inmóvil. Las matrices originales conservan la descompresión de meshopt.
function batch(root) {
  const bins = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.matrixWorld.determinant() < 0) return;
    const key = o.geometry.uuid + o.material.uuid;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(o);
  });
  for (const list of bins.values())
    if (list.length > 1) {
      const first = list[0],
        inst = new T.InstancedMesh(first.geometry, first.material, list.length);
      list.forEach((v, i) => {
        inst.setMatrixAt(i, v.matrixWorld);
        v.removeFromParent();
      });
      root.add(inst);
    }
}
export async function land(i, { quality: q, old, style }) {
  const { block, cut } = studio();
  const obj = new T.Group(),
    fixed = group(obj),
    goals = [];
  let seed = 846;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a, b) => a + (b - a) * rand();
  const cave = i === 4,
    marsh = i === 3,
    fort = i === 5,
    ruin = i === 2,
    maze = i === 1,
    camp = i === 0;
  const warm = new T.MeshBasicMaterial({ color: 0xffe6a3 }),
    ice = new T.MeshBasicMaterial({ color: 0x79ffff });
  const red = metal(style === 1 ? 0x600d15 : 0x9d3822, 0.93, 0.01);
  if (i === 6) {
    const room = hall(!q);
    for (const child of [...room.scene.children]) if (!child.isLight || child.isPointLight) obj.add(child);
    room.feet.visible = room.shade.visible = false;
    const sphere = group(obj, 0, 3, -4);
    for (let n = 0; n < 6; n++) wheel(sphere, n % 2 ? gold : brass, 0, 0, 0, 1.23 + n * 0.14, 0.028);
    cut(sphere, ice, 0, 0, 0, 0.37, 1, 0.37);
    return {
      obj,
      goals,
      tick(t) {
        sphere.children.forEach((o, j) => o.rotation.set(j + t * 0.28, j * 2.35 + t * 0.41, 0));
        room.motes.rotation.y = t * 0.025;
      },
    };
  }
  async function pbr(base, moss, n, color) {
    const [map, normalMap] = await Promise.all([
      load(base + (moss ? '_moss' : '') + '_diff'),
      q ? load(base + '_nor') : null,
    ]);
    const m = metal(color, 0.85, 0.015);
    for (const [key, value] of Object.entries({ map, normalMap }))
      if (value) {
        const t = (m[key] = value.clone());
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.repeat.set(n, n);
        t.anisotropy = q === 2 ? 8 : 2;
        if (key === 'map') t.colorSpace = T.SRGBColorSpace;
      }
    return m;
  }
  const [floor, stone, rock, trees, leaves] = await Promise.all([
    pbr(cave || camp ? 'rock' : 'floor_stone', camp, 16, camp ? 0xa9a074 : 0xbab5ac),
    pbr('wall_stone', !fort, 1, 0xafa796),
    pbr('rock', !cave, 1, 0xbfb8a5),
    load(q === 2 ? 'visual-lab/aliso.glb' : 'visual-lab/aliso-lod.glb'),
    load('models/foliage.glb'),
  ]);
  const plane = mesh(fixed, new T.PlaneGeometry(72, 72), floor, 0, marsh ? -0.43 : -0.012, -7);
  plane.rotation.x = -pi / 2;
  if (old && camp) {
    const props = buildGladeProps({
      decor: {
        trees: [
          [-5, 1],
          [4, -4],
          [-1, -10],
          [6, -10],
          [-8, -7],
        ].map(([x, y]) => ({ x, y, s: 1, kind: 1 })),
        huts: [{ x0: -5, y0: -8, w: 4, h: 4, door: 's' }],
        campfire: { x: 0, y: -1 },
        box: { x0: 40, y0: 40, size: 4 },
      },
    });
    obj.add(props.root);
    return { obj, goals };
  }
  const bark = metal(0x79594b, 0.92, 0),
    leaf = metal(style === 1 ? 0xb54825 : style === 0 ? 0x87ab70 : 0xcedb66, 0.92, 0);
  bark.vertexColors = leaf.vertexColors = true;
  function tree(x, z, size) {
    const g = group(fixed, x, 0, z);
    g.rotation.y = 6 * rand();
    g.scale.setScalar(size);
    trees.traverse((o) => {
      if (o.isMesh) mesh(g, o.geometry, o.name === 'Corona' ? leaf : bark);
    });
  }
  const flora = [];
  leaves.updateMatrixWorld(true);
  leaves.traverse((o) => {
    if (!o.isMesh) return;
    const b = new T.Box3().setFromObject(o, true),
      c = b.getCenter(new T.Vector3());
    const m = o.material.clone();
    m.color.multiplyScalar(0.63);
    const base = new T.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z).multiply(o.matrixWorld);
    flora.push({ o, m, base, h: b.max.y - b.min.y });
  });
  function plant(n, x, z, h, y = -0.028) {
    const a = flora[n],
      d = mesh(fixed, a.o.geometry, a.m);
    d.matrixAutoUpdate = false;
    d.matrix
      .makeRotationY(rand() * 6)
      .scale(new T.Vector3().setScalar(h / a.h))
      .setPosition(x, y, z)
      .multiply(a.base);
  }
  const boulder = new T.DodecahedronGeometry(1, 0);
  const wood = metal(0x543224, 0.94, 0.02),
    ivy = metal(0x415b28, 0.91, 0.01);
  const fire = new T.MeshBasicMaterial({ color: 0xff7928 });
  function lamp(x, y, z) {
    block(fixed, wood, x, y * 0.5, z, 0.125, y, 0.125);
    block(fixed, brass, x, y, z, 0.32, 0.18, 0.32);
    cut(fixed, fire, x, y + 0.31, z, 0.14, 0.33, 0.14);
    cut(fixed, warm, x, y + 0.24, z, 0.151, 0.22, 0.151);
  }
  function hut(x, z, rot) {
    const g = group(fixed, x, marsh ? 0.85 : 0, z);
    g.rotation.y = rot;
    for (const s of [-1, 1]) {
      for (let j = 0; j < 20; j++) {
        const beam = block(g, wood, s * 1.76, 1.1, j * 0.23 - 2, 0.16, 2.4, 0.225);
        beam.rotation.x = range(-0.03, 0.03);
        block(g, j % 4 ? wood : brass, s * 1.14, 3.04 + rand() * 0.05, j * 0.27 - 2.6, 3, 0.18, 0.267).rotation.z =
          -s * 0.69;
      }
      for (let k = 0; k < 8; k++) block(g, wood, s * (0.62 + k * 0.15), 1, 2.5, 0.143, 2.46, 0.19);
      for (let u of [-2, 2.58]) block(g, wood, s * 1.79, 1, u, 0.25, 4.7, 0.25);
      for (let n = 0; n < 11; n++) {
        const x = 0.33 + n * 0.075;
        const l = 1.05 + (0.9 - x) * 0.43 + rand() * 0.16;
        block(g, red, s * x, 2.22 - l * 0.5, 2.7 + 0.054 * Math.sin(n * 1.72), 0.081, l, 0.093).rotation.z =
          s * 0.11;
      }
      cut(g, brass, s * 0.72, 1.83, 2.83, 0.21, 0.38, 0.034);
      for (let j = 0; j < 3; j++) block(g, brass, s * 1.79, 1.66 + j * 0.09, 2.58, 0.27, 0.043, 0.27);
      block(g, brass, s * 1.28, 3, 2.83, 3.61, 0.12, 0.17).rotation.z = -s * 0.69;
    }
    block(g, wood, 0, 0.066, 0.38, 4, 0.21, 5.75);
    block(g, wood, 0, 1, 1.6, 1.52, 2, 0.14);
    for (let n = -2; n <= 2; n++) block(g, warm, n * 0.18, 1.46, 1.71, 0.12, 0.65, 0.16);
    for (let k = 0; k < 18; k++) block(g, wood, 0, 2.23 + k * 0.096, 2.48, 3.68 - k * 0.207, 0.094, 0.1);
  }
  function arch(z, r, lift, broken = false) {
    const g = group(fixed, 0, 0, z);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        block(g, stone, s * (r + 0.46), ((j + 0.5) * lift) / 6, 0, 1.03, lift / 6 - 0.017, 1.41).rotation.y =
          range(-0.05, 0.05);
      for (let y of [0.27, lift - 0.24, lift])
        block(g, y === lift ? brass : rock, s * (r + 0.46), y, 0, 1.45, 0.24, 1.75);
      if (maze || ruin)
        for (let l = 0; l < (q ? 5 : 2); l++) {
          const x = s * (r + rand() * 0.81);
          line(
            g,
            ivy,
            [
              [x, lift + 1, 0.21],
              [x + s * 0.21, lift, 0.95],
              [x - 0.12, lift * 0.62, 0.85],
              [s * (r + 0.28), 0.18, 1.07],
            ],
            range(0.024, 0.088),
          );
        }
      if (fort || style === 1) {
        block(g, red, s * (r + 0.47), lift * 0.64, 1, 0.78, lift * 0.76, 0.062);
        cut(g, gold, s * (r + 0.47), lift * 0.65, 1.06, 0.31, 0.74, 0.05);
      }
    }
    for (let j = -10; j <= 10; j++) {
      if (broken && j > -6 && j < 3) continue;
      const a = (j * pi) / 21,
        f = group(g, 0, lift, 0);
      f.rotation.z = a;
      block(f, stone, 0, r + 0.39, 0, (r + 0.38) * 0.151, 0.84, 1.33);
      block(f, brass, 0, r, 0.69, r * 0.153, 0.085, 0.075);
      if (!j || j % 4 === 0) cut(f, j ? brass : gold, 0, r + 0.3, 0.71, 0.22, j ? 0.47 : 0.79, 0.16);
      if (rand() < (q ? 0.33 : 0.21) && !fort) {
        const len = range(0.7, 3.4);
        for (let k = 0; k < len; k += q ? 0.28 : 0.4)
          plant(
            j % 3 === 0 ? 2 : 1,
            -Math.sin(a) * (r + 0.33) + 0.09 * Math.sin(k * 6),
            z + 0.85,
            0.29,
            lift + Math.cos(a) * (r + 0.33) - k,
          );
      }
    }
  }
  if (!cave) {
    for (let k = 0; k < (q ? 10 : 5); k++) tree(range(-20, 20), range(-34, -20), range(0.97, 2.4));
    for (let s of [-1, 1])
      for (let n = 0; n < (q ? 5 : 3); n++) {
        tree(s * range(6.7, 10), 4 - n * 4.3, range(0.77, 1.19));
        const h = range(8, 21);
        cut(fixed, rock, s * range(13, 27), 0, -n * 7, 8, h, 9);
      }
  }
  if (ruin || maze || fort) {
    arch(-5, 3.3, fort ? 5 : 3.34);
    arch(-13, 3.33, 3.9, ruin);
    arch(-21, 3.3, 4.24);
    for (let s of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const z = 4 - j * 3.92,
          x = s * (maze ? 4.05 : 5.19);
        const h = ruin ? range(1, 6.3) : fort ? 9 : 6.4;
        for (let l = 0; l < h; l += 2) block(fixed, stone, x, l + 1, z, 1.4, 1.99, 3.91);
        if (!ruin)
          for (let k = 0; k < 3; k++)
            block(fixed, rock, x, Math.ceil(h / 2) * 2 + 0.51, z + k * 1.29 - 1.28, 1.6, 1, 0.84);
        if (!fort)
          for (let k = 0; k < (q ? 8 : 3); k++)
            plant(0, x - s * 0.73, z + range(-1.9, 1.9), range(0.42, 1.49), Math.ceil(h / 2) * 2 - 0.21);
      }
      if (fort) {
        for (let j = 0; j < 2; j++) {
          let x = 5.8 * s,
            z = -6 - 11 * j;
          for (let k = 0; k < 6; k++) block(fixed, stone, x, 1 + 2 * k, z, 4, 2, 4);
          for (let k = 0; k < 4; k++) block(fixed, rock, x - 1.5 + k, 12.41, z + 1.6, 0.64, 1.22, 0.84);
        }
      }
      for (let z of [-3, -11, -19]) lamp(3.19 * s, 1.78, z);
    }
    const seal = group(obj, 0, 3, -22);
    for (let r of [2.4, 2.73, 2.88]) wheel(seal, r === 2.73 ? ice : gold, 0, 0, 0, r, 0.062);
    for (let n = 0; n < 18; n++) {
      const h = group(seal);
      h.rotation.z = (n * pi) / 9;
      cut(h, gold, 0, 2.36, 0, 0.19, 0.64, 0.14);
    }
    cut(seal, ice, 0, 0, 0, 0.62, 1.65, 0.43);
    if (ruin)
      for (let z of [1, -6, -14]) {
        const g = group(obj, z === -6 ? 0.96 : -0.96, 1, z);
        goals.push(g);
        wheel(g, gold, 0, 0, 0, 0.4, 0.037);
        cut(g, ice, 0, 0, 0, 0.12, 0.31, 0.12);
      }
  } else if (camp || marsh) {
    hut(-3.2, -6, 0.43);
    hut(3.9, -10, -0.5);
    if (camp) {
      for (let j = 0; j < 12; j++) {
        const a = (pi * j) / 6;
        plant(9, 0.83 * Math.cos(a), 0.83 * Math.sin(a) - 1, 0.24);
        block(fixed, wood, 0.4 * Math.cos(a), 0.32, 0.4 * Math.sin(a) - 1, 0.15, 1.2, 0.15).rotation.set(
          -0.6 * Math.sin(a),
          0,
          0.6 * Math.cos(a),
        );
        cut(
          fixed,
          j % 2 ? fire : warm,
          0.27 * Math.cos(a),
          0.43,
          0.27 * Math.sin(a) - 1,
          0.22,
          range(0.43, 0.92),
          0.21,
        );
      }
      put(obj, new T.PointLight(0xff6929, 14, 7), 0, 1, -1);
      lamp(2.8, 2, -3);
    } else {
      for (let k = 0; k < 54; k++) {
        let x = range(2, 5) * (k % 2 ? 1 : -1),
          z = range(-10, 6);
        plant(0, x, z, range(0.36, 0.86));
      }
      const water = metal(0x295a61, 0.18, 0.42);
      water.normalMap = floor.normalMap;
      water.normalScale.set(0.27, 0.27);
      mesh(fixed, new T.PlaneGeometry(66, 66), water, 0, 0, -6).rotation.x = -pi / 2;
      for (let j = 0; j < 43; j++) {
        const x = Math.sin(j * 0.13) * 1.31,
          z = 6 - j * 0.45;
        block(fixed, wood, x, 0.17, z, 2.35 + rand() * 0.54, 0.17, 0.412).rotation.y = range(-0.054, 0.054);
        if (j % 7 === 0) lamp(x + 1.28 * (j % 2 ? 1 : -1), 1.46, z);
      }
    }
  } else {
    for (let j = 0; j < 140; j++) {
      const x = (j % 2 ? 1 : -1) * range(4.4, 9),
        z = range(-23, 6),
        y = range(0.5, 11);
      const o = mesh(fixed, boulder, rock, x, y, z);
      o.scale.set(3.1, 4, 3.45);
      o.rotation.y = rand() * 6.2;
      cut(fixed, rock, x * 0.54, 9, z, 0.92, range(1, 5), 0.72);
    }
    block(fixed, rock, 0, 11, -8, 24, 5, 50);
    for (let s of [-1, 1])
      for (let k = 0; k < 6; k++) {
        let x = s * range(1.69, 3.15),
          z = 3 - k * 3.91;
        for (let j = 0; j < 9; j++)
          cut(
            fixed,
            j % 3 ? gem : ice,
            x + rand() - 0.5,
            0.19,
            z + rand(),
            0.22,
            range(0.35, 2.26),
            0.18,
          ).rotation.z = range(-0.71, 0.71);
        if (k === 1 || k === 3) put(obj, new T.PointLight(0x37edff, 13, 7), x, 1.3, z + 1.15);
      }
  }
  for (let n = 0; n < [86, 255, 620][q]; n++) {
    let x = range(camp || marsh ? 1.54 : 2.73, maze ? 3.44 : 6.6) * (n % 2 ? 1 : -1),
      z = range(-21, 6);
    if (n % 4 === 0) plant(6 + (n % 3), x, z, range(0.16, 0.76));
    else if (!cave) plant(n % 6 === 5 && n % 7 ? 2 : n % 6, x, z, range(0.15, 0.64));
    if (n % 6 === 0 && !marsh) plant(9, range(-3, 3), z, range(0.036, 0.104));
  }
  if (cave) {
    for (let k = 0; k < 28; k++) cut(fixed, rock, range(-5, 5), 4, -17 - rand() * 3, 1, 6, 2);
    put(obj, new T.PointLight(0xff9a33, 48, 13), 0, 1.4, -12);
    for (let k = 0; k < 15; k++) plant(7, range(-3, 3), -10 + rand() * 2, range(0.5, 2.54));
  }
  batch(fixed);
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 270 }, () => [range(-7, 7), range(0.21, 6), range(-20, 4)]).flat(),
      3,
    ),
  );
  const stars = put(
    obj,
    new T.Points(
      dust,
      new T.PointsMaterial({ color: cave ? 0x81edff : 0xffe1a3, size: 0.043, transparent: true, opacity: 0.82 }),
    ),
  );
  return {
    obj,
    goals,
    tick(t) {
      stars.position.y = Math.sin(t * 0.6) * 0.24;
      stars.position.x = Math.cos(t * 0.32) * 0.49;
      goals.forEach((o, k) => {
        o.rotation.y = t * 1.6 + k;
        o.position.y = 1 + 0.168 * Math.sin(t * 2 + k);
      });
    },
  };
}
