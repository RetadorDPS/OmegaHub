import * as T from '../../vendor/three.module.js';

// Shared primitives per encounter. Repeated architectural elements are batched below.
export function studio() {
  const cache = new Map(),
    mats = new Map();
  function geo(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  }
  function mat(c) {
    if (c.isMaterial) return c;
    if (!mats.has(c))
      mats.set(
        c,
        c[0] === '!'
          ? new T.MeshBasicMaterial({ color: '#' + c.slice(1), side: T.DoubleSide })
          : new T.MeshStandardMaterial({
              color: c,
              roughness: c === gold ? 0.34 : 0.67,
              metalness: c === gold ? 0.55 : 0.14,
              side: T.DoubleSide,
            }),
      );
    return mats.get(c);
  }
  function put(g, o, x = 0, y = 0, z = 0) {
    g.add(o);
    o.position.set(x, y, z);
    return o;
  }
  const group = (g, ...p) => put(g, new T.Group(), ...p);
  function mesh(g, shape, c, ...p) {
    return put(g, new T.Mesh(shape, mat(c)), ...p);
  }
  function block(g, c, x, y, z, w, h, d) {
    const o = mesh(
      g,
      geo('box', () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  function cut(g, c, x, y, z, w, h, d) {
    const o = mesh(
      g,
      geo('cut', () => new T.OctahedronGeometry()),
      c,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  function wheel(g, c, x, y, z, r, b) {
    return mesh(
      g,
      geo('w' + r + '/' + b, () => new T.TorusGeometry(r, b, 6, 64)),
      c,
      x,
      y,
      z,
    );
  }
  function turn(g, c, x, y, z, profile, n = 12) {
    return mesh(
      g,
      geo(
        'p' + profile + '/' + n,
        () =>
          new T.LatheGeometry(
            profile.map(([r, h]) => new T.Vector2(r, h)),
            n,
          ),
      ),
      c,
      x,
      y,
      z,
    );
  }
  function plate(g, c, x, y, z, path, depth = 0.07) {
    const s = new T.Shape(path.map(([a, b]) => new T.Vector2(a, b)));
    return mesh(
      g,
      geo(
        's' + path + '/' + depth,
        () =>
          new T.ExtrudeGeometry(s, {
            depth,
            bevelSegments: 1,
            bevelThickness: depth * 0.18,
            bevelSize: depth * 0.22,
          }),
      ),
      c,
      x,
      y,
      z,
    );
  }
  return { group, mesh, block, cut, wheel, turn, plate, put };
}
export const gold = '#efac53',
  ink = '#10172a',
  jade = '#225264',
  ice = '!80ffed',
  fire = '!ff8741';
function batch(root) {
  root.updateMatrixWorld(true);
  const bins = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const k = o.geometry.uuid + o.material.uuid;
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(o);
  });
  for (const list of bins.values()) {
    const a = list[0],
      m = new T.InstancedMesh(a.geometry, a.material, list.length);
    list.forEach((o, i) => m.setMatrixAt(i, o.matrixWorld));
    root.add(m);
    list.forEach((o) => o.removeFromParent());
  }
}
function pavement(low) {
  const c = document.createElement('canvas'),
    s = (c.width = c.height = low ? 1024 : 2048);
  const x = c.getContext('2d');
  x.translate(s / 2, s / 2);
  x.scale(s / 32, s / 32);
  x.fillStyle = '#061322';
  x.fillRect(-16, -16, 32, 32);
  const ring = (r, col, w) => {
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    x.lineWidth = w;
    x.strokeStyle = col;
    x.stroke();
  };
  for (let i = 0; i < 16; i++) {
    const n = 8 * Math.ceil((i + 1) / 3),
      a = (2 * Math.PI) / n;
    for (let j = 0; j < n; j++) {
      x.beginPath();
      x.arc(0, 0, i + 0.98, j * a + 0.002, (j + 1) * a - 0.002);
      x.arc(0, 0, i + 0.02, (j + 1) * a - 0.002, j * a + 0.002, true);
      x.fillStyle = ['#294154', '#324957', '#243444', '#334753', '#334255'][(i * 13 + j * 7 + j * j) % 5];
      x.fill();
    }
    x.rotate(0.18);
  }
  for (const r of [2, 3.8, 4, 8, 8.2, 10.8, 11, 12.4]) ring(r, '#b39056', 0.055);
  for (let j = 0; j < 24; j++) {
    x.rotate(Math.PI / 12);
    x.beginPath();
    x.moveTo(0, 1.3);
    x.lineTo(0.78, 4.6);
    x.lineTo(0, j % 3 ? 7.8 : 10.8);
    x.lineTo(-0.78, 4.6);
    x.closePath();
    x.lineWidth = 0.038;
    x.strokeStyle = '#c39855';
    x.stroke();
    x.fillStyle = '#64e8dd';
    x.fillRect(-0.04, 8.45, 0.08, 1.1);
    for (let k = 0; k < 8; k++) {
      x.rotate(Math.PI / 96);
      x.fillStyle = '#bc9858';
      x.fillRect(0, 10.45, 0.048, k % 2 ? 0.16 : 0.3);
    }
  }
  for (let j = 0; j < 85000; j++) {
    x.fillStyle = j % 2 ? '#ffffff10' : '#00000022';
    x.fillRect(Math.random() * 32 - 16, Math.random() * 32 - 16, 0.09, 0.036);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function hall(low) {
  const scene = new T.Scene(),
    A = studio(),
    { group, mesh, block, cut, wheel, turn, put } = A;
  scene.background = new T.Color(0x102034);
  scene.fog = new T.FogExp2(0x19304a, 0.031);
  scene.add(new T.HemisphereLight(0xffefd7, 0x879adc, 1.65));
  put(scene, new T.DirectionalLight(0xffd5a0, 2.1), 5, 8, 4);
  put(scene, new T.PointLight(0x34fbff, 160, 29), 0, 6, -6);
  const floor = mesh(
    scene,
    new T.CircleGeometry(16, 96),
    new T.MeshStandardMaterial({ map: pavement(low), roughness: 0.52 }),
  );
  floor.rotation.x = -Math.PI / 2;
  const stone = '#363952',
    wall = '#1b2339',
    arches = group(scene);
  for (let i = 0; i < 16; i++) {
    const bay = group(arches);
    bay.rotation.y = (i * Math.PI) / 8;
    const col = group(bay, 0, 0, -15.6);
    turn(col, stone, 0, 0, 0, [
      [1.32, 0],
      [1.32, 0.42],
      [1, 0.55],
      [1, 1.2],
      [0.74, 1.64],
      [0.58, 9],
      [1, 9.7],
      [1.15, 10],
      [0.8, 10.4],
      [0.4, 16],
    ]);
    for (const h of [0.46, 1.32, 8.8, 9.6, 10.25])
      turn(col, gold, 0, h, 0, [
        [0.68, 0],
        [1.08, 0.04],
        [1.08, 0.15],
        [0.7, 0.2],
      ]);
    for (let j = 0; j < 8; j++) {
      const rib = group(col);
      rib.rotation.y = (j * Math.PI) / 4;
      cut(rib, gold, 0, 5, 0.69, 0.095, 3.65, 0.095);
      cut(rib, jade, 0, 9.9, 0.8, 0.42, 1.75, 0.4);
    }
    bay.rotation.y += Math.PI / 16;
    block(bay, wall, 0, 9, -22, 9, 23, 1);
    for (const x of [-3, 3]) {
      block(bay, stone, x, 8, -20, 0.6, 19, 1);
      block(bay, ice, x, 8, -19.45, 0.075, 14, 0.06);
      const rib = block(bay, stone, x * 0.5, 11, -15.25, 0.62, 4.8, 1.35);
      rib.rotation.z = Math.sign(x) * 0.76;
      const trim = block(bay, gold, x * 0.5, 10.76, -14.53, 0.1, 4.6, 0.12);
      trim.rotation.z = rib.rotation.z;
    }
    block(bay, wall, 0, 15.3, -15.35, 6.2, 5.3, 1);
    cut(bay, gold, 0, 13.4, -14.7, 0.65, 1.8, 0.24);
    cut(bay, ice, 0, 13.4, -14.43, 0.34, 1, 0.16);
    block(bay, stone, 0, 0, -18, 8, 0.35, 5);
    block(bay, stone, 0, 16, -8, 0.55, 0.72, 17).rotation.x = 0.22;
    if (i % 2) {
      block(bay, '#892e39', 0, 8, -17.8, 2, 7, 0.1);
      cut(bay, gold, 0, 6, -17.68, 0.7, 1.4, 0.09);
      cut(bay, ink, 0, 6, -17.57, 0.4, 0.85, 0.05);
    }
    const lamp = group(col, 0, 0, 1.5);
    turn(lamp, gold, 0, 0, 0, [
      [0.5, 0],
      [0.28, 0.25],
      [0.18, 1.1],
      [0.64, 1.45],
      [0.52, 1.58],
    ]);
    cut(lamp, fire, 0, 1.87, 0, 0.32, 0.82, 0.32);
    cut(lamp, '!fff6ae', 0, 1.69, 0.2, 0.24, 0.53, 0.2);
  }
  for (let i = 0; i < 6; i++) block(arches, stone, 0, i * 0.26, -15 - i * 0.6, 10 - i, 0.34, 1.8);
  batch(arches);
  const sun = group(scene, 0, 7.1, -13.7);
  for (const r of [2.78, 3, 3.68, 4.4]) wheel(sun, r === 3 ? ice : gold, 0, 0, 0, r, r === 3 ? 0.12 : 0.052);
  mesh(sun, new T.CircleGeometry(2.84, 64), ink, 0, 0, -0.12);
  for (let i = 0; i < 48; i++) {
    const ray = group(sun);
    ray.rotation.z = (i * Math.PI) / 24;
    cut(ray, i % 4 ? gold : ice, 0, 4, 0, 0.17, i % 4 ? 0.51 : 1.55, 0.13);
  }
  // Batch in the local frame of the rotating dial.
  sun.position.set(0, 0, 0);
  batch(sun);
  sun.position.set(0, 7.1, -13.7);
  const mist = document.createElement('canvas');
  mist.width = mist.height = 128;
  const ctx = mist.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'white');
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const soft = new T.CanvasTexture(mist);
  function glow(x, y, z, c, size) {
    const o = put(
      scene,
      new T.Sprite(
        new T.SpriteMaterial({
          map: soft,
          color: c,
          blending: T.AdditiveBlending,
          opacity: 0.58,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
    );
    o.scale.setScalar(size);
  }
  glow(0, 7, -13.85, 0x4effef, 15);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + Math.PI / 16;
    glow(-14 * Math.sin(a), 1.96, -14 * Math.cos(a), 0xff6818, 4);
  }
  const dust = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < (low ? 170 : 540); i++)
    pts.push(Math.random() * 28 - 14, Math.random() * 14, Math.random() * 28 - 14);
  dust.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const motes = put(scene, new T.Points(dust, new T.PointsMaterial({ color: 0xffdf8f, size: 0.048 })));
  function shadow(r) {
    const o = mesh(
      scene,
      new T.PlaneGeometry(r, r),
      new T.MeshBasicMaterial({ map: soft, color: 0x000008, transparent: true, opacity: 0.96, depthWrite: false }),
    );
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  return { scene, A, sun, motes, shade: shadow(5), feet: shadow(2) };
}

// The split blade points down local -Z, as required by the game's machete socket.
export function blade(A) {
  const { group, turn, plate, cut, wheel } = A,
    g = new T.Group(),
    h = group(g);
  h.rotation.x = -Math.PI / 2;
  turn(h, ink, 0, 0, 0, [
    [0.022, -0.145],
    [0.021, 0.13],
  ]);
  for (let i = -3; i <= 3; i++)
    turn(h, gold, 0, i * 0.036, 0, [
      [0.024, 0],
      [0.024, 0.007],
    ]);
  cut(h, gold, 0, -0.16, 0, 0.044, 0.063, 0.044);
  wheel(h, gold, 0, 0.193, 0, 0.083, 0.012);
  cut(h, ice, 0, 0.19, 0, 0.033, 0.066, 0.028);
  for (const s of [-1, 1]) {
    const f = group(h);
    f.scale.x = s;
    plate(
      f,
      gold,
      0,
      0.12,
      -0.018,
      [
        [0, 0],
        [0.19, -0.05],
        [0.107, 0.023],
        [0.075, 0.127],
        [0.05, 0.044],
      ],
      0.036,
    );
    plate(
      f,
      '#9bcee2',
      0,
      0,
      -0.014,
      [
        [0.009, 0.27],
        [0.058, 0.22],
        [0.085, 0.36],
        [0.034, 0.78],
        [0.002, 1.05],
        [0.016, 0.53],
      ],
      0.028,
    );
    for (const z of [-0.018, 0.016])
      plate(
        f,
        jade,
        0,
        0,
        z,
        [
          [0.014, 0.29],
          [0.054, 0.24],
          [0.048, 0.43],
          [0.009, 0.92],
        ],
        0.003,
      );
    cut(f, ice, 0.016, 0.495, 0, 0.008, 0.24, 0.023);
  }
  return g;
}
export function mantle(A) {
  const { group, plate, cut, wheel, turn } = A,
    g = new T.Group();
  turn(g, jade, 0, 0, 0, [
    [0.165, 0.04],
    [0.187, 0.23],
    [0.246, 0.4],
    [0.174, 0.49],
    [0.104, 0.51],
  ]).scale.z = 0.76;
  for (const s of [-1, 1]) {
    const side = group(g);
    side.scale.x = s;
    for (let i = 0; i < 3; i++) {
      const path = [
        [0, 0.04],
        [0.11, 0.066],
        [0.167, 0.008],
        [0.13, -0.077],
        [0.04, -0.045],
      ];
      plate(side, i === 2 ? gold : ink, 0.13, 0.367 + i * 0.049, -0.113, path, 0.21);
      cut(side, ice, 0.217, 0.34 + i * 0.049, -0.153, 0.068, 0.011, 0.01);
    }
    plate(
      side,
      gold,
      0,
      0.14,
      -0.191,
      [
        [0, 0],
        [0.19, 0.25],
        [0.03, 0.15],
      ],
      0.013,
    );
  }
  wheel(g, gold, 0, 0.31, -0.195, 0.089, 0.012);
  cut(g, ice, 0, 0.31, -0.195, 0.047, 0.112, 0.032);
  return g;
}
export function guardian(A, scene) {
  const { group, cut, plate, wheel, turn } = A,
    g = group(scene),
    torso = group(g, 0, 1.68, 0),
    arms = [],
    legs = [],
    wings = [];
  const enamel = '#16616a',
    brass = '#a8542c',
    bone = '#ffe7b0';
  const core = new T.MeshBasicMaterial({ color: 0x63fff4 });
  turn(torso, ink, 0, 0, 0, [
    [0.48, -0.4],
    [0.39, 0.14],
    [0.74, 0.84],
    [0.67, 1.12],
    [0.33, 1.29],
    [0.24, 1.5],
  ]).scale.z = 0.7;
  for (let i = 0; i < 4; i++)
    turn(torso, i === 0 ? gold : jade, 0, i * 0.148, 0, [
      [0.42 + i * 0.04, 0],
      [0.51 + i * 0.04, 0.155],
      [0.4, 0.18],
    ]).scale.z = 0.77;
  const mask = group(torso, 0, 1.47, 0.05);
  turn(mask, ink, 0, 0, 0, [
    [0.14, -0.22],
    [0.335, 0.11],
    [0.31, 0.38],
    [0.13, 0.54],
    [0, 0.58],
  ]);
  cut(mask, core, 0, 0.1, 0.325, 0.28, 0.044, 0.065);
  cut(mask, gold, 0, 0.3, 0.333, 0.097, 0.46, 0.085);
  wheel(torso, gold, 0, 0.84, 0.584, 0.324, 0.044);
  cut(torso, core, 0, 0.84, 0.58, 0.188, 0.345, 0.127);
  for (const s of [-1, 1]) {
    const face = group(mask),
      side = group(torso);
    face.scale.x = side.scale.x = s;
    plate(face, bone, 0, 0, 0.31, [
      [0.03, 0.15],
      [0.31, 0.21],
      [0.46, 0.65],
      [0.23, 0.42],
      [0.06, 0.53],
    ]);
    plate(face, brass, 0, 0, 0.28, [
      [0.02, 0.04],
      [0.32, 0.11],
      [0.19, -0.18],
      [0.035, -0.31],
    ]);
    plate(face, gold, 0, 0, -0.06, [
      [0.24, 0.25],
      [0.67, 0.88],
      [0.52, 0.23],
      [0.22, -0.02],
    ]);
    plate(side, gold, 0, 0, 0.39, [
      [0, 0.27],
      [0.78, 0.85],
      [0.9, 1.27],
      [0.3, 1.09],
    ]);
    plate(side, enamel, 0, 0, 0.48, [
      [0.11, 0.48],
      [0.69, 0.89],
      [0.82, 1.19],
      [0.13, 0.97],
    ]);
    const wing = group(side, 0.41, 1, -0.44);
    wings.push(wing);
    for (let j = 0; j < 5; j++) {
      const vane = group(wing);
      vane.rotation.z = -0.42 - j * 0.4;
      const l = 2.55 - j * 0.18;
      plate(
        vane,
        j % 2 ? brass : jade,
        0,
        0,
        0,
        [
          [-0.072, 0],
          [-0.18, l * 0.62],
          [0.032, l],
          [0.17, l * 0.65],
          [0.12, 0.28],
        ],
        0.115,
      );
      cut(vane, j % 2 ? gold : core, 0, l * 0.62, 0.13, 0.067, l * 0.32, 0.044);
    }
    const arm = group(side, 0.9, 1.06, 0);
    arms.push(arm);
    turn(arm, ink, 0, 0, 0, [
      [0.2, -1.47],
      [0.18, -0.78],
      [0.243, 0],
      [0, 0.13],
    ]);
    for (let i = 0; i < 3; i++) {
      const pauldron = group(arm, 0, 0.08 - i * 0.18, 0);
      pauldron.rotation.z = 0.23;
      turn(
        pauldron,
        i === 0 ? gold : enamel,
        0,
        0,
        0,
        [
          [0.49, -0.18],
          [0.41, 0.03],
          [0.22, 0.19],
          [0, 0.22],
        ],
        8,
      );
    }
    cut(arm, core, 0, -0.12, 0.475, 0.078, 0.2, 0.04);
    turn(
      arm,
      gold,
      0,
      0,
      0,
      [
        [0.23, -1.39],
        [0.36, -0.79],
        [0.18, -0.66],
      ],
      8,
    );
    cut(arm, jade, 0, -1.07, 0.23, 0.228, 0.46, 0.16);
    for (let i = -1; i <= 1; i++) cut(arm, bone, i * 0.116, -1.53, 0.1, 0.086, 0.293, 0.123);
    const leg = group(g, 0.374 * s, 1.66, 0);
    legs.push(leg);
    turn(leg, ink, 0, 0, 0, [
      [0.21, -1.5],
      [0.25, -0.78],
      [0.29, 0],
    ]);
    turn(
      leg,
      enamel,
      0,
      0,
      0,
      [
        [0.24, -1.46],
        [0.36, -0.85],
        [0.22, -0.73],
      ],
      8,
    );
    cut(leg, gold, 0, -0.78, 0.22, 0.21, 0.33, 0.13);
    turn(
      leg,
      brass,
      0,
      -1.66,
      0.102,
      [
        [0.27, 0],
        [0.29, 0.125],
        [0.21, 0.31],
      ],
      8,
    ).scale.z = 1.48;
    plate(side, jade, 0, 0, 0.3, [
      [0.03, 0],
      [0.51, 0.1],
      [0.77, -0.58],
      [0.32, -1.06],
      [0.12, -0.66],
    ]);
    cut(side, gold, 0.34, -0.45, 0.39, 0.085, 0.455, 0.05);
  }
  const halo = wheel(torso, gold, 0, 1.57, -0.53, 0.99, 0.034);
  const sword = blade(A);
  sword.scale.setScalar(2.5);
  sword.rotation.x = -0.57;
  arms[0].add(sword);
  sword.position.y = -1.42;
  return {
    g,
    pose(t, step, lift, phase, death, flash) {
      core.color.set(flash ? 0xffffff : phase === 3 ? 0xff492b : phase === 2 ? 0xffae38 : 0x63fff4);
      torso.position.y = 1.68 + 0.043 * Math.sin(t * 3) - death * 0.64;
      torso.rotation.x = 0.1 - lift * 0.23 + death * 0.82;
      halo.rotation.y = Math.sin(t) * 0.32;
      arms.forEach((a, i) => {
        a.rotation.x = -0.17 - lift * (i ? 1.22 : 2.26) + 0.08 * Math.sin(t * 2 + i);
        a.rotation.z = 0.18 + 0.49 * lift;
        wings[i].rotation.z = 0.15 * Math.sin(t * 2) + lift * 0.34 - (phase - 1) * 0.19 - death * 0.86;
        legs[i].rotation.x = (i ? 1 : -1) * step * 0.33;
        legs[i].position.y = 1.66 + 0.18 * Math.max(0, step * (i ? 1 : -1));
      });
      g.scale.setScalar(1 - death ** 5);
    },
  };
}
