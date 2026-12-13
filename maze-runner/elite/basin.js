import * as T from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { texture } from './actors.js';
const V = T.Vector3,
  pi = Math.PI,
  tau = 2 * pi;
const { sin, cos } = Math;
export function lighting(scene, renderer, q, day, study = false) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = day ? 1.09 : 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = q ? T.PCFSoftShadowMap : T.BasicShadowMap;
  // Cielo analítico en intensidad lineal. La banda solar aporta reflejos al metal sin cargar una panorámica.
  const w = 256,
    h = 128,
    buf = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = j / h,
        x = i / w,
        haze = Math.exp(-((y - 0.54) ** 2) * 74),
        sun = Math.exp(-((y - 0.61) ** 2 + (x - 0.29) ** 2) * 630);
      const c = new T.Color(y > 0.5 ? 0x83a7bd : 0x53463b).multiplyScalar(y > 0.5 ? 1 : 0.7);
      c.lerp(new T.Color(0xffefd7), haze);
      c.add(new T.Color(day ? 0xfff8ef : 0xffcb89).multiplyScalar(23 * sun));
      [c.r, c.g, c.b, 1].forEach((a, k) => (buf[(j * w + i) * 4 + k] = T.DataUtils.toHalfFloat(a)));
    }
  const hdr = new T.DataTexture(buf, w, h, T.RGBAFormat, T.HalfFloatType);
  hdr.mapping = T.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  const pm = new T.PMREMGenerator(renderer),
    baked = pm.fromEquirectangular(hdr);
  pm.dispose();
  hdr.dispose();
  scene.environment = baked.texture;
  scene.environmentIntensity = day ? 0.86 : 0.64;
  const sky = day ? 0xb7d2dc : 0x88adae;
  scene.background = new T.Color(study ? 0x25343c : sky);
  scene.fog = study ? null : new T.FogExp2(sky, day ? 0.032 : 0.041);
  const key = new T.DirectionalLight(day ? 0xfff0d7 : 0xffd18a, day ? 2.36 : 3.64);
  const fill = new T.HemisphereLight(day ? 0xe2f3ff : 0xaccfe8, 0x775045, day ? 1.14 : 1.08);
  const rim = new T.DirectionalLight(day ? 0xd4eaff : 0x81dffa, study ? 2.67 : 1.02);
  rim.position.set(1, 2, -4);
  key.position.set(-11, study ? 12 : 19, study ? 14 : day ? 6 : -9);
  key.target.position.z = study ? 0 : -3;
  key.castShadow = true;
  key.shadow.mapSize.setScalar([512, 1024, 2048][q]);
  const r = study ? 5 : 15;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 65 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = study ? 0.003 : 0.027;
  key.shadow.bias = -0.00022;
  scene.add(key, key.target, rim, fill);
  return () => {
    scene.remove(key, key.target, rim, fill);
    key.shadow.dispose();
    baked.dispose();
  };
}
export function haze() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.35, '#ffffff8a');
  g.addColorStop(1, '#ffffff00');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export async function basin(q) {
  let seed = 3814;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    range = (a, b) => a + (b - a) * rnd();
  const group = new T.Group(),
    bins = new Map(),
    assets = new Map();
  const add = (o) => (group.add(o), o);
  const map = async (name) => {
    if (!assets.has(name))
      assets.set(
        name,
        new T.TextureLoader().loadAsync('textures/' + name + '.jpg').then((t) => {
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = [2, 4, 8][q];
          if (name.endsWith('diff')) t.colorSpace = T.SRGBColorSpace;
          return t;
        }),
      );
    return assets.get(name);
  };
  const [floor, wall, rock, fn, wn, rn] = await Promise.all(
    [
      'floor_stone_diff',
      'wall_stone_moss_diff',
      'rock_moss_diff',
      'floor_stone_nor',
      'wall_stone_nor',
      q ? 'rock_nor' : null,
    ].map((k) => (k ? map(k) : null)),
  );
  const stone = (map, normalMap) =>
    new T.MeshStandardMaterial({ map, normalMap, vertexColors: true, side: T.DoubleSide, roughness: 0.82 });
  const masonry = stone(wall, wn),
    paving = stone(floor, fn),
    moss = stone(rock, rn);
  const gild = new T.MeshStandardMaterial({
    color: 0xb38542,
    metalness: 0.72,
    roughness: 0.42,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const plants = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.86 });
  function batch(geo, m, c, z) {
    const pos = geo.attributes.position,
      arr = [],
      base = new T.Color(c);
    for (let i = 0; i < pos.count; i++) {
      const k = typeof z === 'function' ? z(pos, i) : 1;
      arr.push(base.r * k, base.g * k, base.b * k);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3));
    const key = m.uuid + '_' + Math.floor((pos.getZ(0) + 27) / 10);
    if (!bins.has(key)) bins.set(key, { m, parts: [] });
    bins.get(key).parts.push(geo.index ? geo.toNonIndexed() : geo);
  }
  function tube(pts, r, m = gild, c = 0xffedb5, n = 6) {
    const geo = new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((a) => new V(...a))),
      Math.max(6, pts.length * 2),
      r,
      n,
      false,
    );
    batch(geo, m, c);
  }
  function ring(x, y, z, r, w, flat = false, m = gild, c = 0xffebb2, arc = tau) {
    const g = new T.TorusGeometry(r, w, 5, arc === tau ? 44 : 24, arc);
    if (flat) g.rotateX(-pi / 2);
    batch(g.translate(x, y, z), m, c);
  }
  function profile(x, z, list, n = 12) {
    const g = new T.LatheGeometry(
      list.map((k) => new T.Vector2(...k)),
      n,
    );
    const pos = g.attributes.position;
    for (let j = 0; j < pos.count; j++)
      g.attributes.uv.setXY(j, g.attributes.uv.getX(j) * 1.78, pos.getY(j) * 0.42);
    batch(g.translate(x, 0, z), moss, 0xc0ad96, (p, j) => 0.54 + 0.4 * Math.min(1, Math.max(0, p.getY(j) * 0.78)));
  }
  // Bloques labrados de sección octogonal irregular. Juntas oscuras y labio desgastado.
  function ashlar(x, y, z, w, h, d, m = masonry, angle = 0, col = 0xd4bf9e) {
    const v = [],
      uv = [],
      ix = [],
      cut = range(0.064, 0.175);
    const fac = [
      [1, 1 - cut],
      [1 - cut, 1],
      [-1 + cut, 1],
      [-1, 1 - cut],
      [-1, -1 + cut],
      [-1 + cut, -1],
      [1 - cut, -1],
      [1, -1 + cut],
    ];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 8; i++) {
        let [a, b] = fac[i];
        const k = j === 1 ? 1 : j === 0 ? 0.978 : 0.956;
        a *= w * 0.5 * k;
        b *= d * 0.5 * k;
        const dy = [-0.5 * h, 0.5 * h - Math.min(0.055, 0.18 * h), 0.5 * h][j];
        v.push(x + a * cos(angle) - dy * sin(angle), y + a * sin(angle) + dy * cos(angle), z + b);
        uv.push((x + a + b) * 0.39, (y + dy + b) * 0.42);
        const f = j * 8 + i,
          g = j * 8 + ((i + 1) % 8);
        if (j) ix.push(f - 8, f, g, g, g - 8, f - 8);
      }
    for (let i = 1; i < 7; i++) ix.push(16, i + 16, i + 17, 0, i + 1, i);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(ix);
    const tri = geo.toNonIndexed();
    tri.computeVertexNormals();
    const tone = range(0.72, 1.12);
    batch(tri, m, col, (p, i) => tone * (p.getY(i) < y - h * 0.42 ? 0.53 : 1));
  }
  function pillar(x, z, h) {
    profile(
      x,
      z,
      [
        [1.31, -0.7],
        [1.31, 0.27],
        [1.18, 0.39],
        [1.17, 0.71],
        [0.96, 0.79],
        [0.87, 1.14],
        [0.71, 1.29],
        [0.595, h - 1],
        [0.89, h - 0.72],
        [0.94, h - 0.47],
        [1.16, h - 0.27],
        [1.18, h],
      ],
      16,
    );
    for (const [a, r] of [
      [0.45, 1.18],
      [1.17, 0.85],
      [h - 0.67, 0.91],
    ])
      ring(x, a, z, r, 0.038, true);
    for (let k = 0; k < 8; k++) {
      let a = (k * pi) / 4;
      const path = [
        [0.83, 1.15],
        [0.77, 1.56],
        [0.696, h - 1.6],
        [0.84, h - 0.75],
      ].map(([r, v]) => [x + sin(a) * r, v, z + cos(a) * r]);
      tube(path, 0.083, moss, 0xd1c4a0, 5);
    }
  }
  function vault(z, r, h, depth = 1.6) {
    for (let s of [-1, 1]) pillar((r + 0.5) * s, z, h);
    for (let k = 0; k < 23; k++) {
      let a = ((k + 0.5) * pi) / 23,
        R = r + 0.52;
      ashlar(cos(a) * R, h + sin(a) * R, z, 1.08, k === 11 ? 1.53 : R * 0.134, depth + range(0, 0.085), moss, a);
    }
    for (let w of [r + 0.03, r + 0.92]) ring(0, h, z + depth * 0.51, w, 0.045, false, gild, 0xf5c78b, pi);
  }
  // El agua ocupa dos canales reales bajo una plataforma continua de 7,8 m.
  const floorGeo = new T.BoxGeometry(7.84, 0.85, 30);
  const p = floorGeo.attributes.position;
  for (let i = 0; i < p.count; i++) floorGeo.attributes.uv.setXY(i, p.getX(i) * 0.308, p.getZ(i) * 0.308);
  batch(floorGeo.translate(0, -0.427, -2.5), paving, 0xb8a78d, (p, j) => (Math.abs(p.getX(j)) > 3.9 ? 0.81 : 1));
  for (let side of [-1, 1]) {
    for (let k = 0; k < 24; k++) {
      let z = 11.6 - k * 1.23;
      ashlar(side * 3.83, -0.153, z, 0.54, 0.39, 1.21, moss, range(-0.034, 0.034));
    }
    tube(
      [
        [side * 3.29, 0.006, 12],
        [side * 3.29, 0.006, 0],
        [side * 3.29, 0.006, -17],
      ],
      0.012,
    );
  }
  for (let z of [6, -0.7, -9.6]) {
    for (let r of [2.28, 2.4, 2.79]) ring(0, 0.005, z, r, 0.013, true);
    for (let n = 0; n < 18; n++) {
      const a = (n * tau) / 18;
      let geo = new T.OctahedronGeometry();
      geo
        .scale(0.057, 0.014, 0.18)
        .rotateY(a)
        .translate(2.57 * sin(a), 0.013, z + 2.57 * cos(a));
      batch(geo, gild, 0xffdb92);
    }
  }
  vault(4.5, 4.87, 5.38);
  vault(-5.3, 5.66, 6.1);
  vault(-16.4, 6.65, 7.44, 2.38);
  for (const side of [-1, 1]) {
    for (let n = 0; n < 8; n++) {
      let z = 11.84 - 4.45 * n,
        x = side * (8.7 + range(0, 0.46));
      if (n % 2) pillar(x, z, range(5, 11));
      for (let j = 0; j < 6 + (n % 3) * 2; j++)
        ashlar(x + side * 1.2, j * 1.58 + 0.21, z, 2.13, 1.58, 4.47, masonry, range(-0.026, 0.026));
    }
    for (let i = 0; i < 13; i++) {
      const h = range(5, 23),
        x = side * range(4, 22);
      profile(
        x,
        -range(21, 30),
        [
          [2, -1],
          [1.62, h - 2],
          [1.93, h - 1.8],
          [1.94, h - 1.1],
          [0.18, h],
        ],
        9,
      );
    }
  }
  // El rosetón solar de la esclusa.
  for (let r of [3.91, 4.21, 4.64]) ring(0, 6.2, -18.48, r, 0.083);
  for (let j = 0; j < 28; j++) {
    const a = (j * tau) / 28;
    batch(
      new T.OctahedronGeometry()
        .scale(0.134, j % 2 ? 0.691 : 1.46, 0.163)
        .rotateZ(-a)
        .translate(4.51 * sin(a), 6.2 + 4.51 * cos(a), -18.51),
      gild,
      0xffd278,
    );
  }
  function field(x, z, size, y, hang = false) {
    const v = [],
      colors = [],
      uv = [],
      indices = [];
    let count = q ? 10 : 6;
    for (let j = 0; j < count; j++) {
      let a = j * 2.39 + range(-0.43, 0.43),
        l = size * range(0.47, 1.34),
        w = l * range(0.034, 0.12),
        pitch = range(0.26, 1.15);
      const base = new T.Color([0x58713b, 0x748649, 0x355d41, 0x697b32, 0x8c9541][Math.floor(rnd() * 5)]);
      for (let i = 0; i < 5; i++) {
        let t = i * 0.25,
          h = hang ? -l * t : l * t * (pitch - 0.52 * t),
          d = hang ? l * 0.159 * t : l * t * 0.79,
          b = w * (0.034 + sin(pi * t) ** 0.86);
        for (let s of [-1, 1]) {
          v.push(x + sin(a) * d + s * cos(a) * b, y + h + s * b * 0.32, z + cos(a) * d - s * sin(a) * b);
          uv.push((s + 1) * 0.5, t);
          const c = base.clone().multiplyScalar(0.29 + t * 1.23);
          colors.push(c.r, c.g, c.b);
        }
        const k = v.length / 3 - 2;
        if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
    const geo = new T.BufferGeometry();
    for (let [key, data, n] of [
      ['position', v, 3],
      ['color', colors, 3],
      ['uv', uv, 2],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(data, n));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const key = 'plants' + Math.floor(z / 6);
    if (!bins.has(key)) bins.set(key, { m: plants, parts: [] });
    bins.get(key).parts.push(geo.toNonIndexed());
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const z = range(-17, 11),
        x = side * range(5.11, 8.48),
        h = range(0.38, 1.24);
      const stone = new T.DodecahedronGeometry(1, 0);
      stone
        .scale(h * 1.4, h, h * 1.36)
        .rotateY(z)
        .translate(x, -0.45, z);
      batch(stone, moss, 0x9b996c);
      if (h > 0.65) field(x, z, range(0.59, 1.57), h * 0.84 - 0.5);
      for (let k = 0; k < (q ? 4 : 2); k++) {
        const u = z + range(-1.32, 1.33);
        field(side * range(3.43, 3.98), u, range(0.21, 0.98), 0.006);
      }
    }
    for (let j = 0; j < (q ? 36 : 14); j++)
      field(side * range(2.94, 3.53), range(-16, 11), range(0.085, 0.35), -0.022);
    for (let [z, x, h] of [
      [4.5, 5.37, 5.38],
      [-5.3, 6.16, 6.1],
      [-16.4, 7.15, 7.44],
    ]) {
      for (let i = 0; i < (q ? 7 : 4); i++) {
        const u = x + range(-0.81, 0.86);
        field(side * u, z + 0.96, range(0.4, 1.15), h - 0.058, true);
        field(side * u, z + 0.96, range(0.56, 1.24), h - 0.058);
      }
      for (let i = 0; i < (q ? 4 : 2); i++) {
        const k = i * 0.23;
        tube(
          [
            [side * (x - 0.14 + k), h + 0.46, z + 0.94],
            [side * (x - 0.81 + k), h * 0.69, z + 0.61],
            [side * (x - 0.74 + k), 1.46, z + 0.85],
            [side * (x - 1.12 + k), 0.39, z + 1.24],
            [side * (x - 1.72 + k), -0.24, z + 2.36],
          ],
          0.065 + i * 0.02,
          moss,
          0x746048,
        );
      }
    }
  }
  // Frondas de ribera y hojas de hiedra con nervio central. Cada mata es una instancia.
  const leafV = [],
    leafC = [];
  function blade(a, b, w, tint) {
    const u = b.clone().sub(a),
      center = a.clone().addScaledVector(u, 0.39),
      left = center.clone().add(w),
      right = center.clone().sub(w);
    center.y += w.length() * 0.52;
    for (const [p, f] of [
      [a, 0.45],
      [left, 0.98],
      [center, 0.86],
      [left, 0.98],
      [b, 1.23],
      [center, 0.86],
      [b, 1.23],
      [right, 0.66],
      [center, 0.86],
      [right, 0.66],
      [a, 0.45],
      [center, 0.86],
    ]) {
      leafV.push(...p.toArray());
      leafC.push(tint.r * f, tint.g * f, tint.b * f);
    }
  }
  function colonies(positions) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(leafV, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(leafC, 3));
    geo.computeVertexNormals();
    const plant = add(new T.InstancedMesh(geo, plants, positions.length)),
      tmp = new T.Object3D();
    positions.forEach(([x, y, z, k, a], i) => {
      tmp.position.set(x, y, z);
      tmp.rotation.y = a;
      tmp.scale.setScalar(k);
      tmp.updateMatrix();
      plant.setMatrixAt(i, tmp.matrix);
      plant.setColorAt(i, new T.Color().setScalar(range(0.57, 1.32)));
    });
    leafV.length = leafC.length = 0;
  }
  const vinePos = [],
    fernPos = [];
  for (let s of [-1, 1]) {
    for (let [x, z, h] of [
      [5.37, 4.5, 5.38],
      [6.16, -5.3, 6.1],
      [7.15, -16.4, 7.44],
    ]) {
      for (let j = 0; j < (q ? 12 : 5); j++) {
        const a = range(-1.36, 1.36);
        vinePos.push([s * x + sin(a) * 1.12, h - 0.12, z + cos(a) * 1.12, range(0.63, 1.71), a]);
      }
      for (let j = 0; j < (q ? 7 : 4); j++)
        fernPos.push([s * range(3.21, 3.8), 0.013, z + range(-1.8, 1.8), range(0.58, 1.17), rnd() * tau]);
    }
  }
  for (let i = 0; i < 24; i++) {
    const t = i / 24,
      x = sin(9 * t) * 0.117,
      y = -t * 2.28,
      k = (0.82 + 0.18 * cos(15 * i)) * (1 - 0.5 * t);
    const p = new V(x, y, 0),
      b = p.clone().add(new V((i % 2 ? 1 : -1) * 0.195 * k, -0.22 * k, 0.078 + 0.065 * sin(i * 7)));
    const end = new V(sin(9 * (t + 1 / 24)) * 0.117, y - 2.28 / 24, 0);
    for (const [v, offset] of [
      [p, 0],
      [p, 0.013],
      [end, 0],
      [end, 0],
      [p, 0.013],
      [end, 0.013],
    ]) {
      leafV.push(v.x + offset, v.y, v.z);
      leafC.push(0.06, 0.091, 0.012);
    }
    blade(
      p,
      b,
      new V(0.091 * k, 0.065 * k * (i % 2 ? 1 : -1), 0.045 * cos(i * 4.3)),
      new T.Color(i % 3 ? 0x426634 : 0x879a3e),
    );
  }
  colonies(vinePos);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      f = new V(sin(a), 0, cos(a)),
      w = new V(cos(a), 0, -sin(a));
    const height = range(0.56, 1.28);
    const pos = (t) => new V(f.x * t, Math.sin(t * 2.23) * height * 0.79, f.z * t);
    for (let j = 0; j < 10; j++) {
      let t = j * 0.09;
      const p = pos(t),
        d = pos(t + 0.13);
      blade(p, d, w.clone().multiplyScalar(0.016), new T.Color(0x5e7429));
      for (let s of [-1, 1])
        blade(
          p,
          d.clone().addScaledVector(w, s * (0.156 - 0.091 * t)),
          f.clone().multiplyScalar(0.055 - 0.021 * t),
          new T.Color(j % 2 ? 0x6a8f3c : 0x538033),
        );
    }
  }
  colonies(fernPos);
  // Hojas arrastradas y lascas, en grupos fuera del eje central.
  const shard = new T.OctahedronGeometry();
  const count = [112, 240, 470][q],
    leaves = add(new T.InstancedMesh(shard, new T.MeshStandardMaterial({ roughness: 0.81 }), count));
  const tmp = new T.Object3D();
  for (let n = 0; n < count; n++) {
    let z = range(-17, 12),
      x = (rnd() > 0.5 ? 1 : -1) * 3.56 * rnd() ** 0.34;
    tmp.position.set(x, 0.004, z);
    tmp.rotation.set(0.02, tau * rnd(), range(-0.12, 0.12));
    tmp.scale.set(range(0.014, 0.047), 0.008, range(0.044, 0.144));
    tmp.updateMatrix();
    leaves.setMatrixAt(n, tmp.matrix);
    leaves.setColorAt(n, new T.Color(n % 3 ? 0x807041 : 0x9b6431));
  }
  for (const { m, parts } of bins.values()) {
    const o = add(new T.Mesh(mergeGeometries(parts), m));
    o.receiveShadow = true;
    o.castShadow = m !== gild && m !== plants;
  }
  const scroll = { value: 0 };
  const waterMat = new T.ShaderMaterial({
    uniforms: { current: scroll, swell: { value: texture('alloy-n') } },
    vertexShader: `varying vec3 w;
  void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w;uniform float current;uniform sampler2D swell;
  void main(){
   vec2 st=w.xz*.147;
   vec2 drift=current*vec2(.021,-.016);
   vec2 ripple=texture2D(swell,st+drift).rg+texture2D(swell,st.yx*1.72-drift).rg-1.;
   ripple+=vec2(.028*sin(w.x*18.+current*2.),.018*sin(w.z*23.+current*2.));
   vec3 N=normalize(vec3(ripple.x,1.,ripple.y));
   vec3 V=normalize(cameraPosition-w);
   vec3 R=reflect(-V,N);
   float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
   float wall=sin((w.z+R.z*2.)*1.12+R.x*9.);
   vec3 sky=mix(vec3(.029,.087,.081),vec3(.39,.58,.61),smoothstep(.1,.66,wall));
   float rim=max(0.,1.-abs(abs(w.x)-3.93)*3.+ripple.x);
   float sun=pow(max(0.,dot(R,normalize(vec3(-.2,.43,-1.)))),36.);
   vec3 lake=vec3(.008,.089,.092)*(.86+.31*wall);
   gl_FragColor=vec4(mix(lake,sky,.18+.66*fres)+vec3(.164,.35,.33)*rim+vec3(.68,.53,.26)*sun,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
  });
  const water = add(new T.Mesh(new T.PlaneGeometry(64, 64), waterMat));
  water.rotation.x = -pi / 2;
  water.position.y = -0.173;
  const spray = haze(),
    falls = [];
  for (let side of [-1, 1]) {
    const m = new T.MeshBasicMaterial({
      color: 0xc2ece9,
      transparent: true,
      opacity: 0.113,
      map: spray,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
    for (let j = 0; j < 8; j++) {
      let o = add(new T.Mesh(new T.PlaneGeometry(1.21, 13), m));
      o.position.set(side * (6.81 + range(-1.19, 1.21)), 3.26, -10.59 + rnd());
      falls.push(o);
    }
    for (let j = 0; j < 5; j++) {
      let o = add(
        new T.Sprite(
          new T.SpriteMaterial({
            map: spray,
            color: 0xd9ffff,
            opacity: 0.185,
            transparent: true,
            depthWrite: false,
          }),
        ),
      );
      o.position.set(side * range(5, 7.6), 0.32, -10 + range(-1, 1));
      o.scale.set(4, 1.78, 1);
    }
  }
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 360 }, () => [range(-7, 7), range(0.18, 8), range(-15, 9)]).flat(),
      3,
    ),
  );
  const stars = add(
    new T.Points(
      dust,
      new T.PointsMaterial({
        color: 0xffdf8f,
        size: 0.041,
        transparent: true,
        opacity: 0.74,
        map: spray,
        depthWrite: false,
      }),
    ),
  );
  return {
    obj: group,
    tick(t) {
      scroll.value = t;
      stars.position.x = sin(t * 0.5) * 0.49;
      stars.position.y = 0.23 * sin(t * 0.71);
      falls.forEach((v, i) => {
        v.scale.y = 1 + 0.088 * sin(i + t * 2.7);
        v.position.y = 3 + 0.37 * sin(i * 7 + t * 4);
      });
    },
  };
}
