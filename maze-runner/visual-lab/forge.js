import * as T from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { studio } from '../src/sanctuary/art.js';
import { makeWeapon } from '../src/weaponmodels.js';
export const { group, mesh, turn, cut, plate, wheel, block, put } = studio();
export const pi = Math.PI;
export function metal(color, roughness = 0.38, metalness = 0.7) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
}
export const gold = metal(0xe4ac61),
  brass = metal(0x986039),
  silver = metal(0xc1d4df, 0.28),
  blue = metal(0x294255),
  dark = metal(0x192331),
  hide = metal(0x693722, 0.76, 0.05),
  bone = metal(0xe7d5a5, 0.64, 0.04),
  gem = metal(0x20d0c4, 0.16, 0.3);
gem.emissive.set(0x095855);
const patina = new T.TextureLoader().load('textures/metal_rust_rough.jpg');
patina.wrapS = patina.wrapT = T.RepeatWrapping;
for (const m of [silver, blue, gold, brass, dark, hide]) {
  m.roughnessMap = patina;
  m.bumpMap = patina;
  m.bumpScale = 0.00075;
}
export function line(g, m, points, r, n = 5) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return mesh(g, new T.TubeGeometry(path, Math.max(6, points.length * 2), r, n, false), m);
}
// Perfil elíptico que admite asimetrías de dobladillo, ensanchamientos y pliegues.
export function shell(g, m, rows, flutes = 0, arc = pi * 2, start = -pi, n = 36) {
  let v = [],
    uv = [],
    ix = [];
  for (let j = 0; j < rows.length; j++) {
    const [y, x, z, sag = 0, dz = 0] = rows[j];
    for (let i = 0; i <= n; i++) {
      const a = start + (i / n) * arc,
        f = 1 + flutes * Math.cos(12 * a);
      v.push(Math.sin(a) * x * f, y - sag * Math.pow(Math.abs(Math.cos(a)), 6), Math.cos(a) * z * f + dz);
      uv.push(i / n, j / (rows.length - 1));
      let k = j * (n + 1) + i;
      if (i * j) ix.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return mesh(g, geo, m);
}
export function thorn(g, m, path, r) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, 10, r, 7, false),
    p = geo.attributes.position;
  for (let j = 0; j <= 10; j++) {
    const center = curve.getPointAt(j / 10);
    for (let i = 0; i < 8; i++) {
      const k = j * 8 + i,
        u = new T.Vector3().fromBufferAttribute(p, k).lerp(center, (j / 10) ** 1.35);
      p.setXYZ(k, u.x, u.y, u.z);
    }
  }
  geo.computeVertexNormals();
  return mesh(g, geo, m);
}
function ferrule(g, m, y, r, h) {
  return turn(
    g,
    m,
    0,
    y,
    0,
    [
      [r * 0.85, 0],
      [r, h * 0.12],
      [r, h * 0.85],
      [r * 0.85, h],
    ],
    16,
  );
}
export function relic(g, y, z, r, m = gem) {
  wheel(g, gold, 0, y, z, r, 0.07 * r);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    cut(g, i % 2 ? brass : gold, Math.sin(a) * r, y + Math.cos(a) * r, z, 0.11 * r, 0.28 * r, 0.1 * r).rotation.z =
      -a;
  }
  cut(g, m, 0, y, z, r * 0.5, r * 0.86, r * 0.38);
}
export const arms = [
  'Espada del estuario',
  'Mandoble de Soria',
  'Daga de médula',
  'Hacha de brecha',
  'Lanza de marea',
  'Martillo del diezmo',
  'Arco de zarza',
  'Escudo del vigía',
  'Báculo de los ecos',
  'La boca del sol',
];
export const grips = [
  'espada_bronce',
  'mandoble_ruinas',
  'daga_corredor',
  'hacha_area',
  'spear',
  'martillo_forja',
  'bow',
  'escudo_tablas',
  'baston_viajero',
  'eco_laberinto',
];
// Reduce envíos agrupando relieves rígidos en el espacio de su soporte.
// No fusionar palas tensables, articulaciones ni paños con otros soportes.
export function weld(root) {
  const bins = new Map();
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const transform = inv.clone().multiply(o.matrixWorld);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(transform);
    if (transform.determinant() < 0) {
      for (const a of Object.values(g.attributes)) {
        const n = a.itemSize;
        for (let i = 0; i < a.count; i += 3)
          for (let k = 0; k < n; k++) {
            const l = i * n + k,
              r = l + n,
              v = a.array[l];
            a.array[l] = a.array[r];
            a.array[r] = v;
          }
      }
    }
    if (!bins.has(o.material)) bins.set(o.material, []);
    bins.get(o.material).push([o, g]);
  });
  for (const [m, items] of bins)
    if (items.length > 1) {
      const merged = mergeGeometries(items.map((v) => v[1]));
      if (!merged) continue;
      items.forEach(([o, g]) => {
        o.removeFromParent();
        g.dispose();
      });
      mesh(root, merged, m);
    }
  return root;
}
export function forge(i, base = false) {
  const obj = make(i, base);
  return base || i === 6 ? obj : weld(obj);
}
function make(i, base) {
  const kind = i === 6 ? 'bow' : i === 4 ? 'spear' : i === 7 ? 'shield' : 'machete';
  if (base) return makeWeapon(kind, { bladeId: grips[i], shieldId: 'escudo_tablas' });
  if (i === 6) {
    const bow = makeWeapon('bow'),
      b = bow.userData.bowGroup;
    b.userData.bow.limbs.forEach((l, k) => {
      l.material = k % 6 < 2 ? gold : blue;
      if (k % 3 === 0) {
        const f = group(l);
        cut(f, gold, 0, 0, 0, 1.42, 0.51, 1.65);
      }
    });
    for (let s of [-1, 1]) {
      const f = group(b);
      f.scale.y = s;
      thorn(
        f,
        blue,
        [
          [0, 0.106, 0],
          [0, 0.162, -0.058],
          [0, 0.267, -0.057],
          [0, 0.337, -0.104],
        ],
        0.026,
      );
      thorn(
        f,
        gold,
        [
          [0, 0.096, -0.012],
          [0, 0.136, -0.073],
          [0, 0.223, -0.099],
        ],
        0.013,
      );
      const d = group(f, 0, 0.178, -0.036);
      d.rotation.y = pi / 2;
      relic(d, 0, 0, 0.037);
    }
    return bow;
  }
  const root = new T.Group(),
    g = group(root);
  if (i === 7) {
    turn(
      g,
      blue,
      0,
      0,
      0,
      [
        [0.393, 0],
        [0.38, 0.05],
        [0.13, 0.098],
        [0, 0.13],
      ],
      40,
    ).rotation.x = pi / 2;
    for (const r of [0.13, 0.35, 0.393]) wheel(g, gold, 0, 0, 0.055, r, 0.011);
    for (let j = 0; j < 16; j++) {
      const a = group(g);
      a.rotation.z = (j * pi) / 8;
      cut(a, j % 2 ? brass : gold, 0, 0.236, 0.077, 0.037, 0.119, 0.018);
      cut(a, bone, 0, 0.37, 0.056, 0.008, 0.008, 0.01);
    }
    relic(g, 0, 0.139, 0.11);
    return root;
  }
  g.rotation.x = -pi / 2;
  const l = [1.03, 1.41, 0.46, 0.74, 1.54, 0.69, 0, 0, 1.21, 1.47][i],
    end = i === 4 || i === 8 ? -0.61 : i === 1 || i === 9 ? -0.31 : -0.136;
  const shaft = [3, 4, 5, 8].includes(i),
    y = shaft ? l - 0.15 : 0.12;
  ferrule(g, hide, end, 0.021, y - end + 0.02);
  for (let j = end; j < y; j += 0.029) ferrule(g, j < 0.14 ? dark : brass, j, 0.0225, j < 0.14 ? 0.022 : 0.004);
  for (const h of [end, y - 0.019]) ferrule(g, gold, h, 0.036, 0.035);
  cut(g, brass, 0, end - 0.021, 0, 0.042, 0.065, 0.042);
  if (i === 3 || i === 5) {
    const t = group(g, 0, l - 0.081, 0);
    if (i === 3) {
      plate(
        t,
        dark,
        0,
        0,
        -0.026,
        [
          [-0.093, -0.035],
          [-0.064, 0.05],
          [0.1, 0.084],
          [0.204, 0.151],
          [0.236, 0.05],
          [0.22, -0.084],
          [0.122, -0.2],
          [0.106, -0.073],
          [0.032, -0.03],
        ],
        0.052,
      );
      plate(
        t,
        silver,
        0,
        0,
        -0.03,
        [
          [0.17, 0.13],
          [0.205, 0.15],
          [0.237, 0.05],
          [0.221, -0.084],
          [0.124, -0.2],
          [0.148, -0.119],
          [0.186, -0.014],
        ],
        0.06,
      );
    } else {
      for (let s of [-1, 1]) {
        let f = group(t);
        f.scale.x = s;
        turn(
          f,
          blue,
          0,
          0,
          0,
          [
            [0.087, 0],
            [0.122, 0.095],
            [0.103, 0.14],
            [0.127, 0.18],
            [0.111, 0.22],
            [0, 0.22],
          ],
          8,
        ).rotation.z = -pi / 2;
        for (let x of [0.095, 0.175]) ferrule(f, gold, x, 0.127, 0.018).position.set(x, 0, 0);
        for (const o of f.children) o.rotation.z = -pi / 2;
      }
    }
    for (const s of [-1, 1]) relic(t, 0, 0.1 * s, 0.053);
    return root;
  }
  if (i === 8) {
    for (const s of [-1, 1]) {
      thorn(
        g,
        gold,
        [
          [0, y, 0],
          [s * 0.128, y + 0.154, 0],
          [s * 0.117, y + 0.28, 0],
          [s * 0.049, y + 0.39, 0],
        ],
        0.035,
      );
      thorn(
        g,
        blue,
        [
          [0, y - 0.21, 0],
          [s * 0.096, y + 0.1, 0],
          [s * 0.22, y + 0.245, 0],
        ],
        0.027,
      );
    }
    relic(g, y + 0.19, 0, 0.09);
    return root;
  }
  const w = [0.052, 0.076, 0.035, 0, 0.048, 0, 0, 0, 0, 0.107][i];
  for (const s of [-1, 1]) {
    const f = group(g);
    f.scale.x = s;
    const a = i === 9 ? 1 : 0.45;
    if (i !== 4) {
      const guard = plate(
        f,
        gold,
        0,
        y,
        -0.021,
        [
          [0, -0.026],
          [0.105, -0.011],
          [0.238 * a, -0.064],
          [0.29 * a, -0.029],
          [0.14 * a, 0.036],
          [0.084, 0.144 * a],
          [0, 0.047],
        ],
        0.042,
      );
      if (i === 2) guard.scale.setScalar(0.68);
      thorn(
        f,
        blue,
        [
          [0.025, y - 0.03, 0],
          [0.121 * a, y + 0.005, 0],
          [0.202 * a, y + 0.126, 0],
        ],
        0.019,
      );
    }
    const ridge = i === 9 ? w * 0.23 : 0;
    plate(
      f,
      silver,
      0,
      0,
      -0.009,
      [
        [ridge, y + 0.016],
        [w, y + 0.05],
        [w * 1.14, y + (l - y) * 0.26],
        [w * 0.67, l - (l - y) * 0.18],
        [0, l],
        [ridge, l - (l - y) * 0.27],
      ],
      0.018,
    );
    for (let b of [-1, 1]) {
      plate(
        f,
        i === 9 ? blue : dark,
        0,
        0,
        b * 0.012,
        [
          [ridge, y + 0.04],
          [w * 0.65, y + 0.09],
          [w * 0.25, l - (l - y) * 0.22],
          [ridge, l - (l - y) * 0.19],
        ],
        0.003,
      );
      cut(f, gold, w * 0.39, y + (l - y) * 0.29, b * 0.017, 0.003, (l - y) * 0.14, 0.003);
    }
    if (i === 9)
      for (let k = 0; k < 4; k++)
        thorn(
          f,
          gold,
          [
            [0.04, 0.24 + k * 0.092, 0],
            [0.13, 0.31 + k * 0.092, 0],
            [0.17 - k * 0.014, 0.46 + k * 0.092, 0],
          ],
          0.023,
        );
  }
  for (const s of [-1, 1]) relic(g, y + 0.027, s * 0.028, i === 9 ? 0.085 : 0.034);
  return root;
}
