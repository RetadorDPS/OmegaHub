import * as T from '../vendor/three.module.js';
import { Kit, PI, tau, sin, cos, V, iron, gold, bone, oak, strap, dark, edge, gem, rust } from './taller.js';
import { gripFor } from '../src/data/grips.js';
import { makeWeapon, bowDraw, makeArrow } from '../src/weaponmodels.js';
export function previous(d) {
  return makeWeapon(d.anchor, { [d.slot + 'Id']: d.base });
}
const pair = [-1, 1];
const jewels = [0xff7629, 0x93f1ff, 0xa7a0ff, 0x83ffbd];
function grip(k, i, a, b, r, m, trim) {
  k.flow(
    [
      [0, a, 0, r * 0.31],
      [0, a + 0.015, 0, r * 1.17],
      [0, a + 0.04, 0, r],
      [0, b - 0.01, 0, r],
      [0, b, 0, r * 0.71],
    ],
    m,
  );
  const h = Math.min(b, 0.097);
  for (let s of [a + 0.018, -0.073, h - 0.004, b - 0.025]) k.ring([0, s, 0], r, 0.0037, trim, 'y');
  if (k.q) {
    const spiral = Array.from({ length: 47 }, (_, j) => [sin(j) * r, -0.07 + (j * (h + 0.07)) / 46, cos(j) * r]);
    k.cord(spiral, 0.002, i % 2 ? strap : dark, 4);
  }
}
// Largo, ancho, deriva, perfil de distales y silueta de la guarnición.
const blades = [
  [0.62, 0.037, 0, 0, 0],
  [0.71, 0.025, 0.02, 1, 1],
  [0.75, 0.056, 0, 2, 2],
  [0.86, 0.038, -0.06, 3, 3],
  [0.85, 0.032, 0.105, 4, 4],
  [0.72, 0.05, 0.16, 5, 5],
  [1.04, 0.046, 0, 0, 7],
  [0.94, 0.027, 0, 1, 4],
  [0.76, 0.054, -0.074, 5, 1],
  [0.89, 0.039, 0.194, 3, 6],
  [1.2, 0.06, 0, 2, 8],
  [0.87, 0.044, 0.032, 4, 5],
  [0.89, 0.032, -0.032, 2, 7],
  [0.94, 0.043, 0.07, 6, 6],
  [0.98, 0.039, 0.121, 5, 0],
  [0.84, 0.041, 0, 7, 3],
  [0.91, 0.055, -0.05, 8, 2],
  [1.17, 0.064, 0.03, 6, 7],
  [1.06, 0.049, 0, 7, 8],
  [1.29, 0.061, 0, 9, 9],
];
const knives = [
  [0.24, 0.037, 0.019, 2, 0],
  [0.41, 0.016, 0, 1, 3],
  [0.35, 0.025, 0, 0, 1],
  [0.28, 0.032, 0.056, 3, 2],
  [0.32, 0.036, 0.088, 5, 4],
  [0.34, 0.046, -0.06, 4, 5],
  [0.29, 0.039, 0.018, 8, 1],
  [0.43, 0.021, -0.016, 6, 8],
  [0.38, 0.043, 0, 9, 6],
  [0.35, 0.031, 0, 7, 9],
];
function blade(k, profile, m, trim, bottom = 0.115, short = false) {
  const [length, w, bend, cut, h] = profile,
    cols = 8,
    rows = (cut === 6 || cut === 8 ? 32 : 12) + k.q * 4;
  const width = (t) =>
    w *
    Math.min(1, (1 - t) * (cut === 1 ? 2 : cut === 2 ? 10 : 5)) *
    [
      1 - 0.44 * t,
      1 - 0.75 * t,
      0.83 + 0.4 * t,
      1 + 0.25 * sin(PI * t),
      0.55 + 0.67 * sin(t * PI) ** 4,
      0.6 + 0.65 * t,
      1 - 0.39 * t,
      0.96 - 0.28 * t,
      0.86 + 0.18 * cos(t * PI * 16),
      0.6 + 0.7 * sin(t * PI * 2.7) ** 2,
    ][cut];
  const center = (t) => bend * t * t + (cut === 6 ? sin(PI * t * 6) * w * 0.37 : 0);
  const point = (t, f, s) => [
    center(t) + width(t) * f,
    bottom + length * t,
    s *
      0.011 *
      Math.min(1, (1 - t) * 6) *
      (Math.abs(f) > 0.83 ? (1 - Math.abs(f)) * 4.3 : Math.abs(f) < 0.21 ? 0.56 : 1),
  ];
  for (const s of pair) {
    for (const [a, b, mat] of [
      [-1, -0.77, edge],
      [-0.77, -0.21, m],
      [-0.21, 0.21, h > 5 ? dark : iron],
      [0.21, 0.77, m],
      [0.77, 1, edge],
    ]) {
      k.grid(2, rows, (u, t) => point(t, a + (b - a) * u, s), mat, true);
    }
    if (h > 1) {
      const groove = Array.from({ length: 11 }, (_, j) => point(0.04 + 0.066 * j, 0, s));
      k.cord(groove, 0.0022, trim);
      if (k.q)
        for (let j = 1; j < 6; j++) {
          const [x, y, z] = point(0.088 * j, 0, s);
          k.plate(
            [
              [x - 0.006, y],
              [x, y + 0.016],
              [x + 0.006, y],
              [x, y - 0.016],
            ],
            z,
            0.0016,
            trim,
            0.0003,
          );
        }
    }
  }
  if (cut === 7 || cut === 9)
    for (let s of pair)
      k.flow(
        [
          [0, bottom, 0, 0.026],
          [s * 0.049, bottom + 0.14, 0, 0.019],
          [s * 0.067, bottom + length * 0.44, 0, 0.001],
        ],
        trim,
        5,
        true,
      );
  if (h === -1) return;
  for (let s of pair) {
    const scale = short ? 0.65 : 1;
    const pts = [
      [0, 0],
      [0.04, 0.008],
      [0.088, [-0.012, 0.03, -0.05, 0.014, -0.01, -0.044, 0.053, -0.024, 0.031, 0.067][h]],
      [0.118 + (h % 3) * 0.016, [-0.013, 0.064, -0.048, -0.019, 0.032, -0.109, 0.091, -0.073, 0.003, 0.169][h]],
    ].map(([x, y], j) => [scale * s * x, bottom + scale * y, 0, [0.024, 0.024, 0.014, h > 2 ? 0.002 : 0.014][j]]);
    k.flow(pts, trim, 6, true);
    if (h === 3 || h === 5 || h === 8)
      k.cord([pts.at(-1).slice(0, 3), [s * 0.071, bottom - 0.104, 0], [s * 0.02, -0.087, 0]], 0.007, trim);
  }
  k.clasp(0, bottom, 0.019, short ? 0.017 : 0.028, h > 4 ? gem : iron);
}
function haft(k, i, kind, m, t) {
  const pole = kind === 'asta',
    x = pole ? 1.18 : 0.43 + i * 0.024,
    y = x + 0.06;
  grip(k, i, pole ? -0.58 : -0.18, y, 0.021, i < 4 ? oak : strap, t);
  const at = (a, b) => [a, y + b];
  if (pole) {
    const count = [1, 1, 1, 1, 1, 2, 3, 1, 1, 3, 1, 1][i];
    for (let j = 0; j < count; j++) {
      let s = j - (count - 1) / 2;
      k.flow(
        [
          [0, x, 0, 0.029],
          [s * 0.076, y + 0.085, 0, 0.018],
          [s * 0.09, y + 0.15, 0, 0.017],
          [s * 0.096, y + 0.23, 0, 0.001],
        ],
        t,
      );
    }
    if (count !== 2)
      blade(
        k,
        [
          0.25 + 0.038 * (i % 5),
          [0.023, 0.041, 0.018, 0.036, 0.053, 0.025, 0.026, 0.072, 0.054, 0.03, 0.044, 0.038][i],
          [0, 0.04, 0, -0.045, 0.075, 0, 0, 0, -0.12, 0, 0.05, 0][i],
          i % 7,
          -1,
        ],
        m,
        t,
        y,
      );
    if ([4, 8, 10].includes(i))
      k.plate([at(0, -0.08), at(-0.12, -0.16), at(-0.072, 0.066), at(-0.11, 0.16), at(0, 0.1)], 0, 0.02, m);
    if (i === 11) k.ring([0, y + 0.066, 0], 0.095, 0.008, t);
  } else if (kind === 'hacha') {
    const w = 0.153 + 0.016 * (i % 4),
      beard = [0.05, 0.04, 0.16, 0.08, 0.19, 0.115, 0.06, 0.225, 0.074, 0.105, 0.157, 0.18][i];
    for (let s of i >= 6 && i !== 8 && i !== 9 ? pair : [1]) {
      const shape = [
        [0.005, -0.05],
        [w * 0.5, -0.05],
        [w * 0.77, -beard],
        [w, -beard - 0.024],
        [w * 1.07, -0.01],
        [w * 0.94, 0.102],
        [w * 0.7, 0.067],
        [0.01, 0.035],
      ].map(([a, b]) => at(a * s, b));
      k.plate(shape, 0, 0.033, m, 0.007);
      k.plate([shape[3], shape[4], shape[5], at(w * 0.84 * s, 0.064), at(w * 0.96 * s, -0.02)], 0, 0.044, edge);
      k.cord(
        [at(0.02 * s, -0.02), at(w * 0.66 * s, 0.02), at(w * 0.86 * s, 0.064)].map((p) => [...p, 0.026]),
        0.005,
        t,
      );
    }
    if (i < 6 || i === 8 || i === 9)
      k.flow(
        [
          [0, y, 0, 0.041],
          [-0.077, y, 0, 0.033],
          [-(i % 2 ? 0.103 : 0.178), y + 0.033, 0, i % 2 ? 0.039 : 0.001],
        ],
        dark,
        6,
      );
  } else if ([1, 4, 7, 9].includes(i)) {
    for (let s of pair) {
      const r = i === 4 ? 0.087 : i === 7 ? 0.058 : 0.066;
      k.flow(
        [
          [0, y, 0, 0.061],
          [s * 0.107, y, 0, 0.047],
          [s * 0.135, y, 0, r],
          [s * (i === 7 ? 0.192 : 0.151), y + 0.002, 0, s < 0 && i !== 4 ? 0.003 : r * 0.94],
        ],
        m,
        i === 1 ? 4 : 8,
        true,
      );
    }
    if (i === 9) k.ring([0, y, 0], 0.115, 0.009, gold);
  } else {
    const n = 4 + (i % 5);
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n,
        w = 0.087 + 0.012 * (i % 4);
      k.plate(
        [
          at(0, -0.146),
          at(w * 0.72, -0.06),
          at(w, i === 5 ? 0.04 : -0.024),
          at(w * 0.67, 0.061),
          at(0.005, 0.102),
        ],
        0,
        0.016,
        m,
      ).rotateY(a);
      if (i % 3 === 2)
        k.flow(
          [
            [0, y, 0, 0.029],
            [0.067, y, 0, 0.023],
            [w + 0.08, y + 0.01, 0, 0],
          ],
          t,
          5,
        ).rotateY(a);
    }
  }
  k.ring([0, x - 0.045, 0], 0.026, 0.006, t, 'y');
  k.stone([0, y, 0.024], [0.032, 0.04, 0.02], i > 5 ? gem : t, 0);
}
function focus(k, i, relic, m, t) {
  const a = relic ? i % 4 : Math.floor(i / 5),
    mode = relic ? i : i % 5,
    light = [7, jewels[a]],
    h = relic ? 0.52 : 0.92 + 0.064 * (i % 4);
  grip(k, i, relic ? -0.17 : -0.67, h, 0.024 + (i % 3) * 0.004, a === 1 ? bone : a === 2 ? iron : oak, t);
  // Tres siluetas para las fichas observadas en la auditoría. No asignan botín.
  if (!relic && (i === 0 || i === 5 || i === 12)) {
    if (i === 0) {
      // Ascua. El carbón agrietado se abre sobre una llama entre dos cortezas.
      for (const sign of pair) {
        const d = sign > 0 ? 0.08 : 0;
        k.flow(
          [
            [0, 0.18, 0, 0.022],
            [sign * 0.024, 0.47, -sign * 0.017, 0.031],
            [sign * 0.012, h - 0.15, 0, 0.048],
            [sign * 0.092, h + 0.03, 0, 0.051],
            [sign * 0.14, h + 0.139 + d, 0, 0.032],
            [sign * 0.091, h + 0.281 + d, 0, 0.004],
          ],
          dark,
          7,
          true,
        );
        k.flow(
          [
            [0, h - 0.196, 0.032, 0.006],
            [sign * 0.051, h - 0.018, 0.04, 0.011],
            [sign * 0.121, h + 0.103, 0.032, 0.004],
          ],
          rust,
          5,
        );
      }
      k.stone([0, h + 0.1, 0], [0.062, 0.147, 0.053], light, 1);
      k.ring([0, h - 0.14, 0], 0.061, 0.012, rust, 'y');
    } else if (i === 5) {
      // Escarcha. Un glaciar estratificado con filones de plata.
      for (let j = -2; j <= 2; j++) {
        const d = 0.31 - Math.abs(j) * 0.077 + 0.017 * j;
        k.flow(
          [
            [0, h - 0.17, 0, 0.027],
            [j * 0.049, h + 0.025, 0.016 * (j % 2), 0.048],
            [j * 0.052, h + d * 0.66, 0, 0.032],
            [j * 0.069, h + d, 0.014, 0.002],
          ],
          j === 0 ? light : j % 2 ? edge : bone,
          5,
          true,
        );
      }
      for (const sign of pair)
        k.flow(
          [
            [0, h - 0.26, 0, 0.032],
            [0.052 * sign, h - 0.12, 0, 0.024],
            [0.137 * sign, h, 0, 0.027],
            [0.188 * sign, h + 0.16, 0, 0.004],
          ],
          iron,
        );
    } else {
      // Llave del cielo. Ojo vacío rodeado por dos jambas de latón.
      for (const s of pair) {
        k.flow(
          [
            [0, h - 0.32, 0, 0.028],
            [s * 0.078, h - 0.076, 0, 0.032],
            [s * 0.139, h, 0.0, 0.029],
            [s * 0.139, h + 0.221, 0, 0.023],
            [0, h + 0.362, 0, 0.018],
          ],
          gold,
          6,
          true,
        );
        k.flow(
          [
            [s * 0.14, h + 0.17, 0, 0.024],
            [s * 0.207, h + 0.232, 0, 0.032],
            [s * 0.212, h + 0.287, 0, 0.002],
          ],
          dark,
        );
      }
      k.ring([0, h + 0.113, 0], 0.112, 0.016, iron);
      k.stone([0, h + 0.293, 0], [0.034, 0.055, 0.018], light);
    }
    return;
  }
  const n = [3, 5, 4, 6, 8, 9, 2, 7, 10, 5][mode];
  const r = (0.092 + 0.021 * (i % 4)) * (relic ? 1.36 : 1);
  for (let s of pair) {
    const path = [];
    for (let j = 0; j <= 18; j++) {
      let f = j / 18,
        b = f * PI * (a + 1);
      path.push([
        s * (0.035 + 0.016 * f) * sin(b),
        0.083 + f * (h - 0.083),
        s * 0.034 * cos(b),
        0.007 + 0.005 * f,
      ]);
    }
    k.flow(path, t, 5);
  }
  if (mode === 0 || mode === 3 || mode >= 5) k.ring([0, h + r, 0], r, 0.012, t, 'z', mode === 9 ? PI * 1.6 : tau);
  if (a === 2 || mode === 2) k.ring([0, h + r, 0], r * 0.85, 0.008, t, 'x');
  for (let j = 0; j < n; j++) {
    let th = (j / (n - 1) - 0.5) * (mode === 0 ? 2.45 : mode === 1 ? PI : (tau * (n - 1)) / n);
    let x = r * sin(th),
      y = h + r - r * cos(th);
    const flare = mode === 4 ? 1.86 : 1.41 + 0.38 * sin(i + j * 3);
    k.flow(
      [
        [0, h - 0.05, 0, 0.023],
        [x * 0.75, y, 0, 0.017],
        [x, y + 0.028, 0.016 * sin(j), 0.024],
        [x * flare, h + r - r * cos(th) * flare + 0.09 * (a === 0), 0, 0.0001],
      ],
      j % 2 ? m : t,
      5,
      true,
    );
  }
  k.stone([0, h + r, 0], [0.052 + 0.005 * a, 0.086 + 0.013 * mode, 0.055], light, 0);
  if (a === 1 || relic) for (let j of pair) k.stone([j * r * 0.65, h + r, 0.015], [0.019, 0.063, 0.021], light, 0);
  k.stone([0, relic ? -0.174 : -0.675, 0], [0.04, 0.056, 0.04], t, 0);
}
const arcs = [
  [0.5, 0.09, 0, 0],
  [0.56, 0.15, 0.06, 0],
  [0.78, 0.11, -0.028, 0],
  [0.67, 0.17, 0.052, 0],
  [0.61, 0.086, 0.14, 0],
  [0.63, 0.18, 0.12, 1],
  [0.82, 0.198, 0.17, 1],
  [0.56, 0.13, 0.025, 3],
  [0.58, 0.247, 0.155, 0],
  [0.73, 0.129, 0.07, 2],
  [0.75, 0.175, -0.082, 1],
  [0.83, 0.24, 0.135, 2],
  [0.92, 0.17, 0.05, 3],
  [0.7, 0.1, 0.161, 3],
  [0.83, 0.146, 0.1, 4],
  [0.62, 0.24, 0.06, 4],
  [0.81, 0.238, 0.16, 3],
  [0.78, 0.186, 0.12, 5],
];
function bow(k, i, cross, m, t) {
  const [h, bend, recurve, style] = arcs[cross ? 2 * i : i],
    span = cross ? h * 0.55 : h;
  if (cross) {
    k.flow(
      [
        [0, 0, 0.35, 0.035],
        [0, 0, 0.21, 0.048],
        [0, 0, 0, 0.027],
        [0, 0, -0.31, 0.044],
        [0, 0, -0.49, 0.018],
      ],
      oak,
      6,
      true,
    );
    k.cord(
      [
        [0, -0.12, 0.06],
        [0, 0, 0],
      ],
      0.026,
      strap,
    );
  }
  k.cord(
    [
      [0, -0.111, 0],
      [0, 0.111, 0],
    ],
    0.019,
    strap,
  );
  const ends = [];
  for (let s of pair) {
    const path = [];
    for (let j = 0; j <= 14; j++) {
      const f = j / 14;
      const y = s * (0.084 + f * (span - 0.084)),
        z = bend * f * f - recurve * sin(PI * f * 1.48) + 0.02 * sin(f * tau) * (style >= 2);
      path.push([0, y, z, (0.017 - 0.011 * f) * (1 + 0.43 * sin(PI * f)), 0.022 - 0.014 * f]);
    }
    if (!cross && i === 5) {
      // Plumaje del Martín pescador. Sigue la misma deformación que la silueta base.
      for (let j = 0; j < 3; j++) {
        const [, y, z] = path[j + 5];
        k.flow(
          [
            [0, y, z, 0.012],
            [0, y + s * 0.038, z - 0.042, 0.014],
            [0, y + s * (0.1 - 0.01 * j), z - 0.051, 0.001],
          ],
          j === 1 ? gold : [0, 0x29716b],
          5,
          true,
        );
      }
    }
    ends.push(new V(...path.at(-1)));
    k.flow(path, m);
    k.cord(
      path.map(([x, y, z, w]) => [w * 0.95, y, z]),
      0.003,
      t,
    );
    if (style >= 2)
      k.flow(
        path.map(([x, y, z, w], j) => [0, y, z + 0.058 * sin((PI * j) / 14), w * 0.48]),
        t,
        5,
      );
    if (style === 4 || style === 5) k.ring(ends.at(-1).toArray(), 0.049, 0.009, t, 'x');
    if (style === 1 || style === 3 || style === 5)
      for (let j of [4, 7, 10]) {
        const [, y, z] = path[j];
        k.flow(
          [
            [0, y, z, 0.02],
            [0, y + s * 0.049, z - 0.04, 0.012],
            [0, y + s * 0.08, z - 0.045, 0],
          ],
          t,
          5,
        );
      }
    k.ring([0, s * 0.088, 0], 0.023, 0.005, t, 'y');
  }
  const g = new T.Group(),
    body = k.mesh();
  const attr = body.geometry.attributes.position,
    rest = attr.array.slice();
  const cord = new T.Line(
    new T.BufferGeometry().setFromPoints([new V(), new V(), new V()]),
    new T.LineBasicMaterial({ color: 0xe6cf9d }),
  );
  g.add(body, cord);
  const at = new V();
  function tension(draw, hand) {
    const shift = draw * 0.096;
    for (let j = 0; j < attr.count; j++) {
      let y = rest[3 * j + 1],
        f = Math.min(1, Math.max(0, (Math.abs(y) - 0.084) / (span - 0.084)));
      attr.setY(j, y * (1 - 0.056 * f * draw));
      attr.setZ(j, rest[3 * j + 2] + shift * f * f);
    }
    attr.needsUpdate = true;
    const p = cord.geometry.attributes.position;
    ends.forEach((v, j) => p.setXYZ(j * 2, v.x, v.y * (1 - 0.056 * draw), v.z + shift));
    if (hand && draw > 0.02) at.copy(hand);
    else at.set(0, 0, ends[0].z + 0.009 + draw * 0.43);
    p.setXYZ(1, at.x, at.y, at.z);
    p.needsUpdate = true;
    return at;
  }
  g.userData.tension = tension;
  g.userData.bowGroup = body;
  if (cross) g.rotation.z = PI / 2;
  tension(0);
  return g;
}
export function stretch(g, draw, hand) {
  if (!g.userData.tension) return bowDraw(g, draw, hand);
  return g.userData.tension(draw, hand ? g.worldToLocal(hand.clone()) : null);
}
function shield(k, i, m, t) {
  const [n, w, h, tip, petal] = [
    [28, 0.245, 0.245, 0, 0],
    [20, 0.197, 0.197, 0, 0],
    [8, 0.29, 0.29, 0, 0],
    [8, 0.254, 0.49, 0, 0],
    [10, 0.241, 0.38, 0.55, 0],
    [6, 0.276, 0.39, 0.45, 0],
    [4, 0.34, 0.45, 0, 0],
    [20, 0.23, 0.332, 0.52, 3],
    [10, 0.286, 0.55, 0.09, 0],
    [30, 0.281, 0.33, 0, 5],
    [6, 0.33, 0.31, 0, 0],
    [12, 0.246, 0.43, 0.69, 0],
    [32, 0.322, 0.322, 0, 8],
    [22, 0.24, 0.412, 0.67, 0],
    [8, 0.285, 0.45, 0.28, 4],
    [5, 0.283, 0.41, 0.62, 0],
    [10, 0.315, 0.51, 0.29, 5],
    [12, 0.264, 0.394, 0.57, 6],
    [32, 0.321, 0.37, 0, 8],
    [12, 0.32, 0.54, 0.27, 6],
  ][i];
  const pts = Array.from({ length: n }, (_, j) => {
    const a = (tau * j) / n + (n === 4 ? PI / 4 : 0),
      f = petal ? 1 + 0.124 * cos(a * petal) : 1;
    const shape = (x) => (n === 8 || n === 4 ? Math.sign(x) * Math.abs(x) ** 0.48 : x);
    return [w * f * shape(sin(a)) * (1 - tip * Math.max(0, -cos(a))), h * f * shape(cos(a)) - 0.061 * tip];
  });
  k.plate(pts, 0, 0.036, i < 5 ? oak : m, 0.009);
  for (let a of [1, 0.87])
    k.cord(
      [...pts, pts[0]].map(([x, y]) => [x * a, y * a, 0.021]),
      a === 1 ? 0.013 : 0.004,
      t,
    );
  for (let j = 0; j < n; j += n >= 20 ? 2 : 1) {
    const [x, y] = pts[j];
    k.stone([x * 0.938, y * 0.938, 0.024], [0.008, 0.008, 0.006], t, 0);
    if (i % 3 !== 0 || j % 3 === 0)
      k.flow(
        [
          [0, 0, 0.022, 0.021],
          [x * 0.57, y * 0.57, 0.026, 0.012],
          [x * 0.86, y * 0.86, 0.02, 0.002],
        ],
        i % 2 ? t : dark,
        5,
      );
  }
  k.clasp(0, 0, 0.042, 0.058 + 0.007 * (i % 5), i >= 12 ? gem : t);
  for (const s of pair) {
    const x = s * w * 0.33;
    k.cord(
      [
        [x, -0.115, -0.018],
        [x, -0.072, -0.084],
        [x, 0.071, -0.084],
        [x, 0.115, -0.018],
      ],
      0.016,
      strap,
    );
    k.buckle(x, 0.103, -0.026, 0.019);
  }
  k.cord(
    [
      [-0.097, 0, -0.08],
      [0.097, 0, -0.08],
    ],
    0.014,
    dark,
  );
}
export function forge(d, q = 1, held = false) {
  const { category: c, i } = d,
    k = new Kit(q),
    t = i < 2 ? iron : i % 4 === 2 ? edge : gold;
  const m = [iron, edge, bone, dark, [0, 0x406566], rust][i % 6];
  if (c === 'arco' || c === 'ballesta') return bow(k, i, c === 'ballesta', i < 4 ? oak : m, t);
  if (c === 'escudo') shield(k, i, m, t);
  else if (c === 'baston' || c === 'reliquia') focus(k, i, c === 'reliquia', m, t);
  else if (c === 'espada' || c === 'daga') {
    const short = c === 'daga',
      a = short ? -0.085 : gripFor(d.base).off ? -0.33 : -0.145;
    grip(k, i, a, 0.123, short ? 0.016 : 0.019, strap, t);
    k.stone([0, a, 0], [0.03, 0.035 + 0.006 * (i % 4), 0.026], t, i % 2);
    blade(k, (short ? knives : blades)[i], m, t, 0.112, short);
  } else haft(k, i, c, m, t);
  const obj = k.mesh();
  if (held && c !== 'escudo') obj.rotation.x = -PI / 2;
  return obj;
}
export function arrowFor(w) {
  const a = makeArrow(1);
  w.add(a);
  a.visible = false;
  return a;
}
