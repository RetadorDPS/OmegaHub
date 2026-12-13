import * as T from '../vendor/three.module.js';
import { Kit, sin, cos, random } from '../art04/taller.js';

// Cutícula basáltica con márgenes de óxido. Cada apéndice conserva su pivote proximal.
export function scorpion(q) {
  const obj = new T.Group(),
    k = new Kit(q),
    rand = random(593),
    flank = [8, 0x443028],
    back = [8, 0x303443],
    lip = [11, 0x97562f],
    joint = [2, 0x26171b],
    tip = [5, 0xc0864b],
    eye = [0, 0x100e0e];
  function pivot(g, x, y, z, name) {
    const m = g.mesh();
    m.geometry.translate(-x, -y, -z);
    m.position.set(x, y, z);
    m.name = name;
    obj.add(m);
    return m;
  }
  function ridge(g, a, b, r, color) {
    const v = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(v);
    g.flow(
      [
        [0, 0.54],
        [0.13, 0.91],
        [0.22, 1],
        [0.81, 0.78],
        [0.95, 0.58],
        [1, 0.52],
      ].map(([u, w]) => [...v.clone().addScaledVector(d, u).toArray(), r * w, r * w * 0.92]),
      color,
      q ? 10 : 7,
    );
    g.stone(b, [r * 0.57, r * 0.59, r * 0.58], joint);
  }
  k.flow(
    [
      [0, 0.265, -0.83, 0.083],
      [0, 0.25, -0.68, 0.27, 0.12],
      [0, 0.24, -0.26, 0.352, 0.163],
      [0, 0.25, 0.32, 0.282, 0.146],
      [0, 0.25, 0.545, 0.212, 0.12],
      [0, 0.26, 0.56, 0.001],
    ],
    joint,
  );
  for (let i = 0; i < 7; i++) {
    let z = 0.112 - 0.134 * i,
      r = [0.305, 0.342, 0.364, 0.368, 0.354, 0.31, 0.246][i];
    k.flow(
      [
        [0, 0.253, z + 0.093, r * 0.85, r * 0.4],
        [0, 0.254, z + 0.068, r * 0.999, r * 0.49],
        [0, 0.25, z - 0.053, r * 0.98, r * 0.505],
        [0, 0.25, z - 0.086, r * 0.84, r * 0.42],
      ],
      i % 2 ? back : flank,
      18,
    );
    for (let s of [-1, 1]) {
      const curve = [];
      for (let a = 0; a < 11; a++) {
        const x = a * 0.144;
        curve.push([s * r * sin(x), 0.251 + r * 0.5 * cos(x), z - 0.046 + 0.037 * sin(x * 2)]);
      }
      k.cord(curve, 0.009, lip);
      for (let l = 0; l < 4; l++) {
        let a = 0.39 + l * 0.23;
        k.stone(
          [s * r * sin(a), 0.253 + r * 0.494 * cos(a), z + 0.003 + rand() * 0.044],
          [0.025, 0.016, 0.034],
          back,
          0,
        );
      }
    }
  }
  k.flow(
    [
      [0, 0.26, 0.135, 0.29, 0.145],
      [0, 0.265, 0.279, 0.325, 0.171],
      [0, 0.26, 0.493, 0.264, 0.155],
      [0, 0.255, 0.561, 0.223, 0.126],
      [0, 0.268, 0.572, 0.002],
    ],
    back,
    22,
  );
  const legs = [],
    arms = [];
  for (let s of [-1, 1]) {
    k.cord(
      [
        [s * 0.04, 0.44, 0.33],
        [s * 0.11, 0.412, 0.45],
        [s * 0.206, 0.344, 0.54],
      ],
      0.017,
      flank,
    );
    for (let i = 0; i < 4; i++)
      k.stone(
        [s * (i ? 0.19 + i * 0.012 : 0.04), i ? 0.365 - i * 0.014 : 0.431, i ? 0.486 : 0.381],
        Array(3).fill(i ? 0.014 : 0.028),
        eye,
      );
    k.flow(
      [
        [s * 0.083, 0.26, 0.526, 0.063],
        [s * 0.073, 0.27, 0.629, 0.086],
        [s * 0.061, 0.247, 0.69, 0.048],
        [s * 0.021, 0.218, 0.705, 0.001],
      ],
      flank,
    );
    for (let i = 0; i < 4; i++) {
      let j = new Kit(q),
        z = 0.315 - i * 0.202,
        h = 0.47 + i * 0.047,
        d = [0.44, 0.19, -0.205, -0.616][i],
        w = [0.894, 1.116, 1.198, 1.046][i];
      const pts = [
        [s * 0.211, 0.216, z],
        [s * 0.44, 0.214, z + d * 0.33],
        [s * (w - 0.269), h, z + d * 0.71],
        [s * (w - 0.105), 0.269, z + d * 0.859],
        [s * w, 0.049, z + d],
        [s * (w + 0.088), 0.006, z + d * 1.12],
      ];
      for (let a = 0; a < 5; a++)
        ridge(j, pts[a], pts[a + 1], [0.084, 0.071, 0.061, 0.038, 0.019][a], [joint, flank, back, lip, tip][a]);
      legs.push([pivot(j, ...pts[0], 'tarso' + s + ':' + i), s, i]);
    }
    const j = new Kit(q);
    ridge(j, [s * 0.196, 0.238, 0.436], [s * 0.61, 0.27, 0.512], 0.116, flank);
    ridge(j, [s * 0.61, 0.27, 0.512], [s * 0.69, 0.386, 0.888], 0.127, back);
    j.flow(
      [
        [s * 0.69, 0.386, 0.817, 0.076],
        [s * 0.654, 0.404, 0.955, 0.149, 0.124],
        [s * 0.588, 0.417, 1.113, 0.193, 0.15],
        [s * 0.518, 0.415, 1.25, 0.148, 0.108],
        [s * 0.396, 0.398, 1.375, 0.054],
        [s * 0.274, 0.43, 1.514, 0.028],
        [s * 0.211, 0.47, 1.53, 0.002],
      ],
      flank,
      20,
    );
    j.flow(
      [
        [s * 0.531, 0.404, 1.131, 0.077],
        [s * 0.353, 0.441, 1.24, 0.068],
        [s * 0.235, 0.451, 1.314, 0.041],
        [s * 0.175, 0.462, 1.432, 0.027],
        [s * 0.18, 0.45, 1.471, 0.001],
      ],
      lip,
    );
    for (let a = 0; a < 5; a++) {
      const u = a / 5;
      j.cord(
        [
          [s * 0.694, 0.434, 0.924],
          [s * (0.746 - u * 0.29), 0.482 + 0.088 * sin(u * 3), 1.102],
          [s * 0.497, 0.48, 1.265],
        ],
        0.009,
        lip,
      );
      j.flow(
        [
          [s * (0.317 - u * 0.112), 0.448, 1.265 + u * 0.124, 0.017],
          [s * (0.313 - u * 0.096), 0.448, 1.301 + u * 0.124, 0.001],
        ],
        tip,
        5,
      );
    }
    arms.push([pivot(j, s * 0.195, 0.24, 0.436, 'pedipalpo' + s), s]);
  }
  const tail = new Kit(q),
    pts = [
      [0, 0.25, -0.758],
      [0, 0.352, -1.088],
      [0.036, 0.689, -1.224],
      [0.092, 1.05, -1.173],
      [0.113, 1.315, -0.857],
      [0.082, 1.361, -0.422],
    ];
  for (let i = 0; i < 5; i++) {
    ridge(tail, pts[i], pts[i + 1], 0.12 + 0.011 * i, i % 2 ? flank : back);
    for (let s of [-1, 1]) {
      const line = pts.slice(i, i + 2).map(([x, y, z]) => [x + s * 0.094, y, z]);
      tail.cord(line, 0.014, lip);
    }
  }
  tail.flow(
    [
      [0.082, 1.36, -0.45, 0.077],
      [0.045, 1.353, -0.303, 0.142],
      [0.004, 1.298, -0.188, 0.161],
      [0, 1.232, -0.091, 0.092],
      [0, 1.134, -0.067, 0.056],
    ],
    lip,
    18,
  );
  tail.flow(
    [
      [0, 1.179, -0.079, 0.066],
      [0, 1.057, -0.036, 0.041],
      [0, 0.923, -0.085, 0.022],
      [0, 0.863, -0.144, 0.001],
    ],
    tip,
  );
  const sting = pivot(tail, 0, 0.25, -0.758, 'metasoma');
  obj.add(k.mesh());
  return {
    obj,
    tick(t, pose) {
      const stride = [0, 0.139, 0.235, 0][pose],
        strike = pose === 3 ? Math.max(0, sin(4 * t)) ** 4 : 0;
      for (const [m, s, i] of legs) {
        const a = t * (pose === 2 ? 13 : 7) + i * 2.88 + s * 1.57;
        const lift = Math.max(0,sin(a)) ** 2;
        m.rotation.y = s * stride * cos(a);
        m.rotation.z = s * stride * (0.66 - .054*i) * lift;
      }
      for (const [m, s] of arms) {
        m.rotation.y = s * (0.084 * sin(t * 3 + s) - 0.134 * strike);
        m.rotation.x = -0.062 * cos(t * 2 + s) - 0.297 * strike;
      }
      sting.rotation.x = 0.055 * sin(t * 2.1) - .151*Math.max(0,sin(4*t+.97))**3*(pose===3?1:0) + strike * 0.841;
      sting.rotation.z = 0.08 * cos(t * 1.71);
    },
  };
}
