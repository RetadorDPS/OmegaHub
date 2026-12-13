import * as T from '../vendor/three.module.js';
import { Kit, random, sin, cos, PI, tau, oak, gold, dark, iron, bone } from '../art04/taller.js';

const sides = [-1, 1];
const heart = [7, 0xf6a947],
  jade = [7, 0x68dad0],
  wet = [8, 0x20515c],
  ox = [11, 0x497265],
  bell = [1, 0x95602e],
  ash = [6, 0x2b2535];
function stage(q) {
  const obj = new T.Group(),
    k = new Kit(q),
    rand = random(809);
  const joint = (part, name, x, y, z) => {
    const m = part.mesh();
    m.name = name;
    m.geometry.translate(-x, -y, -z);
    m.position.set(x, y, z);
    obj.add(m);
    return m;
  };
  return { obj, k, joint, rand };
}
function nhal(q) {
  // El bosque ha digerido un relicario. Cuatro arbotantes se prolongan en raíces de carga.
  const { obj, k, joint, rand } = stage(q),
    roots = [],
    moss = [4, 0x4c602a],
    bark = [4, 0x4c3121];
  for (const s of sides)
    for (const d of sides) {
      const limb = new Kit(q);
      for (let i = 0; i < 6; i++) {
        const a = i * 2.39,
          c = cos(a),
          u = sin(a);
        limb.flow(
          [
            [s * 0.53, 3.98, d * 0.42, 0.193],
            [s * (1.39 + c * 0.18), 3.29, d * (0.86 + 0.25 * u), 0.285],
            [s * (1.84 + u * 0.19), 2.98, d * (1.07 + c * 0.19), 0.253],
            [s * (1.59 + c * 0.17), 1.81, d * (1.41 + u * 0.16), 0.169],
            [s * (1.44 + u * 0.12), 0.51, d * (1.51 + c * 0.14), 0.12],
            [s * (1.53 + c * 0.42), 0.134, d * (1.49 + u * 0.44), 0.126],
            [s * (1.61 + c * 0.78), 0.029, d * (1.63 + u * 0.75), 0.017],
          ],
          i === 4 ? moss : i % 2 ? oak : bark,
          9,
        );
      }
      roots.push(joint(limb, 'raíz ' + s + ':' + d, s * 0.79, 3.6, d * 0.48));
    }
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4,
      x = sin(a),
      z = cos(a);
    const pos = (h, r, o, w) => [sin(a + o) * r, h, cos(a + o) * r, w];
    k.flow(
      [
        pos(1.11 + 0.42 * rand(), 0.45, 0, 0.022),
        pos(1.85, 0.92, 0.07, 0.17),
        pos(2.84, 1.21, 0.26, 0.159),
        pos(3.96, 0.79, 0.51, 0.23),
        pos(4.5, 1.13, 0.77, 0.169),
        pos(4.8 + rand(), 1.66, 1, 0.008),
      ],
      i % 4 ? bark : ox,
      8,
    );
    if (i % 2 === 0)
      k.cord(
        [
          pos(1.9, 0.85, 0, 0).slice(0, 3),
          pos(2.85, 1.13, 0.24, 0).slice(0, 3),
          pos(4.18, 0.79, 0.51, 0).slice(0, 3),
        ],
        0.026,
        heart,
      );
    for (let j = 0; j < 4; j++) {
      const u = rand() * 1.42 + 0.66,
        h = 4.4 + rand() * 0.36;
      k.grid(
        4,
        4,
        (t, v) => {
          const a1 = a + (t - 0.5) * 0.51 * sin(PI * v);
          return [
            sin(a1) * (0.68 + v * u),
            h + 0.49 * sin(PI * v) - 0.67 * v * v + 0.13 * t,
            cos(a1) * (0.68 + v * u),
          ];
        },
        j % 2 ? moss : [3, 0x7f882c],
      );
    }
    if (i % 3 === 0)
      k.cord(
        [
          [x * 1.14, 4.52, z * 1.14],
          [x * 1.59, 3.81, z * 1.59],
          [x * 1.54, 2.77 - rand(), z * 1.54],
        ],
        0.023,
        moss,
      );
  }
  k.flow(
    [
      [0, 1.47, 0, 0.03],
      [0, 2.33, 0, 0.63],
      [0, 2.97, 0, 0.75],
      [0, 3.67, 0, 0.19],
    ],
    heart,
    15,
  );
  for (const h of [1.73, 3.98, 4.17]) k.ring([0, h, 0], h < 2 ? 0.83 : 1.04, 0.082, bell, 'y');
  // Fachada partida del relicario y enredaderas que buscan la humedad del suelo.
  for (const s of sides) {
    k.flow(
      [
        [s * 0.119, 1.58, 1.1, 0.016],
        [s * 0.74, 2.19, 1.21, 0.21],
        [s * 0.93, 3.31, 1.07, 0.26],
        [s * 0.59, 3.84, 0.924, 0.2],
        [0, 4.23, 0.87, 0.009],
      ],
      ox,
      9,
    );
    k.cord(
      [
        [s * 0.16, 1.72, 1.19],
        [s * 0.61, 2.23, 1.37],
        [s * 0.8, 3.21, 1.25],
        [s * 0.53, 3.81, 1.1],
        [0, 4.2, 1.02],
      ],
      0.051,
      gold,
    );
    for (let i = 0; i < 32; i++) {
      const a = rand() * PI,
        r = 1.1 + rand() * 0.36;
      const x = s * r * sin(a),
        z = r * cos(a),
        l = rand() * 2.57 + 0.21;
      k.flow(
        [
          [x, 4.54, z, 0.043],
          [x + s * 0.201, 4.17, z, 0.032],
          [x + s * 0.27, 4.13 - l * 0.8, z, 0.014],
          [x + s * 0.21, 4.07 - l, z, 0.002],
        ],
        i % 3 ? moss : oak,
        5,
      );
    }
  }
  k.flow(
    [
      [0, 2.23, 1.27, 0.005],
      [0, 2.82, 1.36, 0.281, 0.223],
      [0, 3.34, 1.29, 0.201],
      [0, 3.79, 1.04, 0.008],
    ],
    heart,
    8,
    true,
  );
  const shell = joint(k, 'semilla', 0, 3.4, 0);
  return {
    obj,
    tick(t, p) {
      const v = p === 3 ? Math.max(0, sin(t * 3)) ** 4 : 0;
      shell.position.y = 3.4 + 0.064 * sin(t * 2) - v * 0.29;
      shell.rotation.y = 0.141 * sin(t * 1.4);
      roots.forEach((m, j) => {
        const a = t * (p === 2 ? 6 : 3) + [0, 3, 3.64, 0.64][j];
        m.rotation.x = p === 1 || p === 2 ? 0.18 * cos(a) : v * (j % 2 ? 0.31 : 0);
        m.position.y = 3.6 + (p === 1 || p === 2 ? 0.44 * Math.max(0, sin(a)) : j % 2 ? 0.54 * v : 0);
      });
    },
  };
}
function ossia(q) {
  const { obj, k, joint } = stage(q),
    arms = [];
  // Concha planiespiral, costillas de crecimiento y sifón ventral.
  const shell = (t) => {
    let r = 0.134 * Math.exp(t * 0.179),
      a = t - 2.95;
    return [0, 3.09 + sin(a) * r, -0.31 + cos(a) * r, r * 0.68, r * 0.59];
  };
  const path = Array.from({ length: 109 }, (_, j) => shell(j * 0.123));
  k.flow(path, [5, 0xd7b59d], q ? 32 : 17);
  for (let i = 23; i < 108; i += 3)
    k.flow(
      [shell(i * 0.123), shell(i * 0.123 + 0.052)].map(([x, y, z, w, h]) => [x, y, z, w * 1.03, h * 1.03]),
      [8, 0x8b4637],
      q ? 32 : 17,
    );
  k.flow(
    [
      [0, 1.32, -1.56, 0.36],
      [0, 1.49, -0.68, 1.19, 0.96],
      [0, 1.4, 0.51, 1.41, 0.92],
      [0, 1.44, 0.95, 1.2, 0.84],
      [0, 1.33, 1.46, 0.99, 0.61],
      [0, 1.19, 1.71, 0.71, 0.53],
      [0, 1.09, 1.93, 0.032],
    ],
    [9, 0x2c5e65],
    26,
  );
  for (const s of sides) {
    k.stone([s * 0.865, 1.54, 1.407], [0.263, 0.187, 0.241], wet, 3);
    k.stone([s * 0.89, 1.565, 1.581], [0.139, 0.075, 0.075], [9, 0xaf8657], 3);
    k.stone([s * 0.916, 1.569, 1.649], [0.096, 0.018, 0.014], ash, 2);
    k.flow(
      [
        [s * 0.56, 1.68, 1.603, 0.018],
        [s * 0.86, 1.661, 1.589, 0.071],
        [s * 1.092, 1.67, 1.407, 0.088],
        [s * 1.41, 1.54, 0.56, 0.01],
      ],
      ox,
    );
    for (let i = 0; i < 9; i++) {
      let x = 0.16 + i * 0.081;
      k.cord(
        [
          [s * x, 1.39, 1.81 - x * 0.28],
          [s * (x + 0.088), 1.72, 1.51 - x * 0.28],
          [s * (x + 0.17), 2.08 - x * 0.11, 0.91],
          [s * (x + 0.21), 2.17 - x * 0.19, 0.39],
        ],
        0.016,
        i % 3 ? wet : ox,
      );
    }
    for (let j = 0; j < 17; j++) {
      const z = 0.9 - j * 0.096;
      k.flow(
        [
          [s * 0.97, 1.42, z, 0.115],
          [s * 1.44, 1.57, z, 0.1],
          [s * 1.65, 1.74, z - 0.21, 0.047],
          [s * (1.7 + 0.22 * sin(j * 0.45)), 1.92, z - 0.44, 0.003],
        ],
        j % 4 ? [9, 0xa84c42] : [9, 0xe89b71],
        8,
      );
    }
  }
  for (let j = 0; j < 10; j++) {
    const limb = new Kit(q),
      a = (j * tau) / 10 + 0.25,
      x = sin(a),
      z = cos(a),
      w = 0.91 + 0.16 * sin(j * 4);
    const points = Array.from({ length: 19 }, (_, i) => {
      const t = i / 18,
        u = a + 0.28 * sin(4 * t + j) + 0.45 * t * t,
        l = 0.67 + t * w * 2.7;
      return [
        sin(u) * l,
        1.03 - 0.88 * sin(Math.min(1, t * 1.78) * 1.57) + 0.39 * t ** 5,
        cos(u) * l + 0.28,
        0.29 * (1 - t) ** 0.81 + 0.013,
      ];
    });
    limb.flow(points, [9, j % 2 ? 0x28505b : 0x366866], q ? 14 : 9);
    for (let i = 4; i < 17; i++) {
      const [X, y, Z, r] = points[i];
      limb.stone(
        [X + z * r * 0.83, y + r * 0.43, Z - x * r * 0.83],
        [r * 0.34, r * 0.34, r * 0.34],
        [9, 0xc88963],
        1,
      );
    }
    arms.push(joint(limb, 'brazo ' + j, ...points[0].slice(0, 3)));
  }
  const m = joint(k, 'manto', 0, 1.56, 0);
  return {
    obj,
    tick(t, p) {
      const attack = p === 3 ? Math.max(0, sin(t * 3.1)) ** 3 : 0;
      m.rotation.x = 0.066 * sin(t * 1.81) + 0.26 * attack;
      m.position.y = 1.56 + 0.051 * cos(t * 2);
      arms.forEach((o, j) => {
        const a = t * (p ? 3.5 : 1.3) + j * 2;
        o.rotation.y = 0.174 * sin(a);
        o.position.y = 1.03 + 0.16 * (1 + sin(a)) + attack * (j === 0 || j === 9 ? 0.93 : 0.15);
      });
    },
  };
}
function urd(q) {
  // La campana gira suspendida entre dos contrapesos. No tiene piernas ni cabeza humana.
  const { obj, k, joint } = stage(q),
    hands = [];
  k.flow(
    [
      [0, 1, 0, 0.07],
      [0, 1.34, 0, 1.94],
      [0, 1.63, 0, 1.9],
      [0, 1.86, 0, 1.56],
      [0, 2.26, 0, 1.39],
      [0, 3.78, 0, 1.12],
      [0, 4.14, 0, 0.88],
      [0, 4.31, 0, 0.37],
      [0, 4.44, 0, 0],
    ],
    bell,
    q ? 48 : 24,
  );
  for (const [h, r] of [
    [1.31, 1.93],
    [1.61, 1.9],
    [1.81, 1.61],
    [2.46, 1.37],
    [3.57, 1.17],
    [3.8, 1.12],
    [4.2, 0.76],
  ])
    k.ring([0, h, 0], r, 0.062, h === 1.61 || h === 3.57 ? gold : ox, 'y');
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24,
      pt = (r, y, u = 0) => [sin(a + u) * r, y, cos(a + u) * r];
    k.flow(
      [
        [1.51, 2.08, 0.133],
        [1.37, 2.57, 0.156],
        [1.25, 3.31, 0.082],
        [1.18, 3.64, 0.009],
      ].map(([r, y, w]) => [...pt(r, y), w]),
      j % 2 ? ox : dark,
      7,
    );
    k.cord([pt(1.97, 1.58), pt(1.955, 1.41, 0.11), pt(1.97, 1.58, 0.22)], 0.022, gold);
    if (j % 2) k.cord([pt(1.62, 2.22), pt(1.54, 2.55), pt(1.35, 3.29)], 0.023, heart);
  }
  k.ring([0, 4.52, 0], 0.49, 0.136, ox);
  for (const s of sides) {
    k.cord(
      [
        [0, 4.82, 0],
        [s * 1.2, 4.01, 0],
        [s * 2.58, 3.27, 0],
      ],
      0.097,
      iron,
    );
    const h = new Kit(q);
    for (let i = 0; i < 5; i++) {
      let y = 3.37 - i * 0.329;
      h.ring([s * 2.59, y, 0], 0.224, 0.074, i % 2 ? gold : iron, i % 2 ? 'x' : 'z');
    }
    h.flow(
      [
        [s * 2.59, 2.23, 0, 0.19],
        [s * 2.59, 1.93, 0, 0.71],
        [s * 2.59, 0.48, 0, 0.804],
        [s * 2.59, 0.23, 0, 0.49],
        [s * 2.59, 0.17, 0, 0.001],
      ],
      ash,
      8,
      true,
    );
    for (const y of [0.5, 0.74, 1.79, 1.96]) h.ring([s * 2.59, y, 0], y < 1 ? 0.756 : 0.686, 0.087, bell, 'y');
    hands.push(joint(h, 'pesa ' + s, s * 2.59, 3.27, 0));
  }
  const m = joint(k, 'bronce', 0, 4.47, 0);
  const tongue = new Kit(q);
  tongue.flow(
    [
      [0, 0, 0, 0.11],
      [0, 0.44, 0, 0.42],
      [0, 0.74, 0, 0.29],
      [0, 1.51, 0, 0.09],
    ],
    heart,
  );
  const pendulum = joint(tongue, 'badajo', 0, 1.5, 0);
  return {
    obj,
    tick(t, p) {
      m.rotation.y = 0.21 * sin(t * (p ? 2 : 0.7));
      pendulum.rotation.x = 0.67 * sin(t * 3);
      hands.forEach((h, i) => {
        const a = t * 3 + PI * i;
        h.rotation.x = (p === 3 ? 1.07 : 0.24) * sin(a);
        h.rotation.z = 0.074 * sin(a * 0.5);
      });
    },
  };
}
function veyra(q) {
  // Manta de ceniza, dos alas ondulantes unidas a la línea lateral y cola de filamentos.
  const { obj, k, joint } = stage(q),
    wings = [];
  k.flow(
    [
      [0, 2.36, -2.36, 0.018],
      [0, 2.39, -1, 0.49, 0.3],
      [0, 2.42, 0.51, 1.11, 0.48],
      [0, 2.34, 1.29, 0.892, 0.37],
      [0, 2.27, 1.65, 0.509, 0.222],
      [0, 2.24, 1.69, 0.019],
    ],
    ash,
    24,
  );
  for (const s of sides) {
    const wing = new Kit(q);
    const point = (u, v) => [
      s * (0.47 + u * 4.68),
      2.42 + 0.84 * u ** 3 + 0.287 * sin(v * PI) - 0.29 * u,
      1.37 - 2.61 * u - 2.78 * v * (1 - u) ** 1.11 + 0.4 * sin(u * PI),
    ];
    wing.grid(28, 16, point, [8, 0x512239]);
    for (let i = 0; i < 12; i++) {
      let v = i / 12;
      wing.flow(
        Array.from({ length: 17 }, (_, j) => [
          ...point(j / 16, v),
          0.006 + (1 - j / 16) * (i % 3 ? 0.041 : 0.079),
        ]),
        i % 3 ? ash : [7, 0xf96523],
        6,
      );
    }
    for (let i = 0; i < 12; i++) {
      const u = i / 12,
        [x, y, z] = point(u, 0.88);
      wing.flow(
        [
          [x, y, z, 0.135],
          [x + s * 0.21, y - 0.057, z - 0.42, 0.143],
          [x + s * 0.54, y - 0.3, z - 1.24 + u, 0.005],
        ],
        dark,
        6,
        true,
      );
    }
    wings.push(joint(wing, 'ala ' + s, s * 0.47, 2.42, 0));
    k.flow(
      [
        [s * 0.69, 2.41, 1.17, 0.23],
        [s * 0.89, 2.31, 1.86, 0.21],
        [s * 0.77, 2.06, 2.14, 0.136],
        [s * 0.49, 1.99, 2.21, 0.011],
      ],
      bell,
    );
    for (let i = 0; i < 8; i++)
      k.cord(
        [
          [s * 0.137, 2.046, 1.15 - i * 0.18],
          [s * 0.56, 2.012, 1.05 - i * 0.18],
          [s * 0.817, 2.241, 0.87 - i * 0.18],
        ],
        0.044,
        heart,
      );
    k.stone([s * 0.67, 2.536, 1.404], [0.15, 0.048, 0.118], heart, 2);
    for (let i = 0; i < 7; i++) {
      const z = 1.521 - i * 0.418,
        h = 2.57 + 0.32 * sin((PI * (i + 1)) / 8);
      k.flow(
        [
          [0, h, z, 0.064],
          [s * (i > 4 ? 0.37 : 0.55), h - 0.05, z - 0.24, 0.087],
          [s * (i > 4 ? 0.532 : 0.82), h - 0.22, z - 0.57, 0.012],
        ],
        i % 2 ? bell : [8, 0x944024],
      );
    }
    for (let i = 0; i < 9; i++) {
      const u = i * 0.094;
      k.flow(
        [
          [s * 0.884, 2.31, 1.78, 0.11],
          [s * (0.997 + u), 2.453, 1.54 - u, 0.076],
          [s * (1.16 + u), 2.6, 1.05 - u, 0.008],
        ],
        dark,
      );
    }
  }
  for (let i = -2; i <= 2; i++)
    k.flow(
      [
        [0, 2.37, -1.54, 0.12],
        [i * 0.19, 2.45, -2.28, 0.092],
        [i * 0.37, 2.13, -3.38, 0.043],
        [i * 0.41, 1.53, -4.41 + 0.36 * Math.abs(i), 0.004],
      ],
      i % 2 ? heart : ash,
    );
  const m = joint(k, 'branquias', 0, 2.37, 0);
  return {
    obj,
    tick(t, p) {
      const a = t * (p === 2 ? 4 : 2.1),
        dive = p === 3 ? 1.35 * Math.max(0, sin(a)) ** 4 : 0,
        dy = 0.28 * cos(a) - dive;
      m.position.y = 2.37 + dy;
      wings.forEach((o, j) => {
        o.rotation.z = sides[j] * (0.32 * sin(a) - 0.07 + 0.14 * dive);
        o.position.y = 2.42 + dy;
      });
    },
  };
}
export function guardian(i, q) {
  return [nhal, ossia, urd, veyra][i](q);
}
