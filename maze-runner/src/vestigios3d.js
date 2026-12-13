import * as T from '../vendor/three.module.js';
const { cos, sin, PI } = Math,
  tau = 2 * PI;
// Fachadas sin puerta funcional. La parte baja está tallada dentro del muro.
// Coordenadas en el plano del frente y profundidad hacia la plaza.
export function carve({ add, cloth, beam }, { x, z, dx, dz, sector, hash, alcove }) {
  const at = (u, h, d = 0) => [x + dx * (3 - d) + dz * u, h, z + dz * (3 - d) - dx * u];
  const place = (g, c, u, h, d) => add(g.rotateY(Math.atan2(dx, dz)), c, ...at(u, h, d));
  const block = (u, h, d, w, l, b, c) => place(new T.BoxGeometry(w, l, b), c, u, h, d);
  const bar = (a, b, r, c, q = r, n = 8) => beam(at(...a), at(...b), r, c, q, n);
  const arc = (u, h, d, r, t, c, start = 0, len = tau) =>
    place(new T.TorusGeometry(r, t, 5, Math.ceil((36 * len) / tau), len).rotateZ(start), c, u, h, d);
  const tube = (path, r, end, c, n = 13) => {
    const spline = new T.CatmullRomCurve3(path.map((q) => new T.Vector3(...q)));
    const frame = spline.computeFrenetFrames(n, false);
    cloth(
      (s, v) => {
        const j = Math.round(s * n),
          a = tau * v,
          k = (r + (end - r) * s) * (1 + 0.085 * sin(7 * a + s * 8));
        const p = spline
          .getPointAt(s)
          .addScaledVector(frame.normals[j], k * cos(a))
          .addScaledVector(frame.binormals[j], k * sin(a));
        return at(p.x, p.y, p.z);
      },
      n,
      7,
      c,
    );
  };
  const bronze = 0xbd8341,
    edge = 0xf3ce81,
    iron = 0x433934,
    ash = 0xc7b899,
    deep = 0x32353a,
    verd = 0x497363;
  const sides = [-1, 1];
  // Las juntas interrumpen la simetría. Las dovelas se escalonan en profundidad.
  function arch(h, r, width, n, c, d) {
    for (let j = 0; j < n; j++) {
      if (hash % 7 === 1 && j === n - 3) continue;
      const a = (j * PI) / n + 0.009,
        b = ((j + 1) * PI) / n - 0.009;
      const shape = new T.Shape();
      const outer = r + width + ((j * 7) % 3) * 0.035;
      shape.moveTo(r * cos(a), r * sin(a));
      for (const [angle, rad] of [
        [a, outer],
        [b, outer],
        [b, r],
      ])
        shape.lineTo(rad * cos(angle), rad * sin(angle));
      shape.closePath();
      place(
        new T.ExtrudeGeometry(shape, {
          depth: d + 0.045 * sin(j * 79),
          bevelSize: 0.018,
          bevelThickness: 0.023,
          bevelSegments: 1,
        }),
        j === n >> 1 ? bronze : c,
        0,
        h,
        -0.08,
      );
    }
  }
  function vault(r, h, c) {
    for (const s of sides) {
      const u = s * (r + 0.18);
      bar([u, 0, -0.045], [u, h, 0.01], 0.27, c, 0.18, 12);
      for (let j = 0; j < 4; j++)
        block(u, h - 0.4 + j * 0.117, 0.035, 0.53 + j * 0.13, 0.103, 0.38 + 0.13 * j, j === 2 ? bronze : c);
    }
    arch(h, r, 0.39, 15, c, 0.52);
    arc(0, h, 0.424, r + 0.04, 0.05, edge, 0, PI);
  }
  if (sector === 1) {
    // Cancel de los peregrinos. Ventanas ciegas y paños desgarrados.
    vault(2.26, 4.78, ash);
    for (let j = -1; j <= 1; j++) {
      const h = 3.92 - Math.abs(j) * 0.81;
      block(j * 1.35, h / 2, 0.016, 1.14, h, 0.08, deep);
      for (const s of sides) bar([j * 1.35 + s * 0.53, 0, 0.108], [j * 1.35 + s * 0.53, h, 0.108], 0.077, bronze);
      arc(j * 1.35, h, 0.103, 0.53, 0.071, bronze, 0, PI);
      cloth(
        (u, v) => [
          ...at(
            j * 1.35 + (u - 0.5) * 0.81,
            h - (h - 1.09 + 0.35 * sin(PI * u) + 0.18 * sin(u * 15 + j)) * v,
            0.169 + 0.066 * sin(13 * u + v),
          ),
        ],
        10,
        5,
        0x972d26,
      );
      bar([1.35 * j - 0.53, h, 0.16], [1.35 * j + 0.53, h, 0.16], 0.05, edge);
      arc(1.35 * j, h - 0.66, 0.24, 0.209, 0.029, edge);
    }
    arc(0, 5.48, 0.29, 0.68, 0.113, bronze);
    for (let k = 0; k < 12; k++)
      bar([0, 5.48, 0.16], [0.73 * cos((k * PI) / 6), 5.48 + 0.73 * sin((k * PI) / 6), 0.2], 0.03, edge);
  } else if (sector === 2) {
    // Una turbina detenida. El rotor se hunde en la pared en la zona transitable.
    for (const s of sides) {
      bar([2.57 * s, 0, -0.23], [2.57 * s, 9, -0.23], 0.41, iron, 0.41, 12);
      for (let i = 0; i < 5; i++)
        bar([2.57 * s, i * 2.08, -0.24], [2.57 * s, i * 2.08 + 0.18, -0.24], 0.47, bronze, 0.47, 12);
    }
    const h = 4.78;
    for (const [r, t, c] of [
      [2.28, 0.21, iron],
      [2.1, 0.082, edge],
      [1.77, 0.16, bronze],
      [0.61, 0.12, verd],
    ])
      arc(0, h, 0.18, r, t, c);
    for (let j = 0; j < 19; j++) {
      const a = (j * tau) / 19;
      const p = (a, r, d) => [r * cos(a), h + r * sin(a), d];
      cloth(
        (u, v) => at(...p(a + 0.34 * u + v * 0.188, 0.47 + u * 1.27, 0.14 + 0.24 * v)),
        5,
        1,
        j % 2 ? verd : bronze,
      );
      place(new T.BoxGeometry(0.37, 0.28, 0.31).rotateZ(a), bronze, ...p(a, 2.52, 0.092));
    }
    bar([0, h, -0.2], [0, h, 0.72], 0.56, iron, 0.39, 16);
    bar([0, h, 0.69], [0, h, 0.81], 0.322, bronze, 0.292);
  } else if (sector === 3) {
    // Higuera estranguladora que se alimenta de la cisterna.
    for (let i = 0; i < 11; i++) {
      const j = i - 5,
        s = j < 0 ? -1 : 1,
        u = j * 0.485,
        h = 2.27 + 0.193 * Math.abs(j);
      tube(
        [
          [u, -0.12, -0.17],
          [u + 0.18 * sin(i), 1.4, -0.14],
          [u * 0.83, h, -0.07],
          [s * 0.46 + 0.48 * sin(i), 4, 0.42 + sin(i * 3) * 0.31],
          [s * (1.9 + 0.38 * sin(i)), 5.8 + 0.51 * cos(i), 0.31],
          [s * (3.46 + 0.76 * cos(i)), 7.7 + 0.3 * j, -0.49],
        ],
        0.232,
        0.101,
        [0x61422c, 0x84795a, 0x544e36][i % 3],
      );
      const k = u * 0.84;
      tube(
        [
          [k, h, 0],
          [k + 0.3, 1.7, 0.12],
          [u * 0.62, 0.56, 0.14],
          [u * 0.5, 0, 0.16],
        ],
        0.073,
        0.024,
        0x73853e,
        8,
      );
    }
    for (let i = 0; i < 33; i++) {
      const u = 2.65 * sin(i * 8),
        h = 5.56 + sin(i * 2) + Math.abs(u) * 0.53;
      cloth(
        (a, v) =>
          at(
            u + 0.082 * sin(v * 8 + i) + 0.18 * (a - 0.5),
            h - v * (1.5 + cos(i * 9)),
            0.46 - 0.61 * (1 - v) ** 3 + 0.13 * sin(i),
          ),
        1,
        8,
        i % 2 ? 0x597733 : 0x9eb04d,
      );
    }
  } else if (sector === 4) {
    // El columbario. Urnas de barro roto tras los dinteles.
    for (let k = 0; k < 4; k++) {
      const h = k * 1.32;
      for (let j = -2; j <= 2; j++) {
        const u = j * 1.031;
        if ((j + 3 * k + hash) % 8 === 0) continue;
        block(u, h + 0.6, 0.029, 0.87, 1.16, 0.09, deep);
        block(u, h + 0.029, 0.063, 1.01, 0.176, 0.35, ash);
        arc(u, h + 0.83, 0.12, 0.414, 0.079, ash, 0, PI);
        for (const s of sides) bar([u + s * 0.414, h + 0.07, 0.11], [u + s * 0.414, h + 0.82, 0.11], 0.069, ash);
        if ((j + 5 * k + hash) % 4 === 0) continue;
        const pts = [
          [0.12, 0],
          [0.213, 0.21],
          [0.225, 0.4],
          [0.128, 0.51],
          [0.115, 0.58],
          [0.18, 0.59],
          [0.18, 0.64],
          [0.08, 0.64],
        ];
        place(
          new T.LatheGeometry(
            pts.map(([a, b]) => new T.Vector2(a, b)),
            9,
          ),
          k % 2 ? 0xc47743 : 0x908168,
          u,
          h + 0.103,
          0.021,
        );
      }
    }
    arch(5.41, 2.43, 0.57, 13, ash, 0.45);
  } else if (sector === 5) {
    vault(2.14, 5.27, 0x9b947b);
    for (let j = -1; j <= 1; j++) {
      const u = j * 1.29,
        h = 3.31 + Math.abs(j) * 0.65,
        r = j ? 0.56 : 1;
      const pts = [
        [0.94, 0],
        [0.72, 0.23],
        [0.55, 0.61],
        [0.48, 1.43],
        [0.37, 1.59],
        [0.08, 1.7],
        [0.06, 1.49],
        [0.36, 1.36],
        [0.47, 0.54],
        [0.74, 0],
        [0.94, 0],
      ];
      place(
        new T.LatheGeometry(
          pts.map(([a, b]) => new T.Vector2(a * r, b * r)),
          20,
        ),
        verd,
        u,
        h,
        0.87,
      );
      for (const y of [0.09, 0.3, 1.41])
        place(
          new T.TorusGeometry((y > 0.4 ? 0.49 : y > 0.2 ? 0.69 : 0.88) * r, 0.052 * r, 5, 20).rotateX(PI / 2),
          bronze,
          u,
          h + y * r,
          0.87,
        );
      bar([u, h - 0.31 * r, 0.87], [u, h + 1.6 * r, 0.87], 0.137 * r, bronze, 0.053);
      bar([u, h + 1.65 * r, 0.87], [u, 5.39, 0.87], 0.053, iron);
    }
    block(0, 5.35, 0.61, 5.8, 0.31, 1.36, iron);
  } else if (sector === 6) {
    // Ascensor con contrapesos. Un ramal de cadena se ha roto.
    for (const s of sides) {
      block(s * 2.43, 4.9, 0, 0.34, 9.8, 0.41, iron);
      for (let j = 0; j < 4; j++) {
        const h = 4.2 + j * 1.49;
        bar([s * 2.38, h, 0], [s * 1.49, h + 1.48, 0.83], 0.136, bronze);
        block(0, h + 0.76, 0.45, 5.34, 0.19, 0.92, iron);
      }
      const u = s * 1.2;
      arc(u, 7.23, 1, 0.75, 0.19, bronze);
      bar([u, 7.23, 0], [u, 7.23, 1.36], 0.32, iron);
      for (let j = 0; j < (s > 0 ? 7 : 13); j++) {
        const h = 7.21 - j * 0.309;
        place(
          new T.TorusGeometry(0.124, 0.043, 4, 10).scale(1, 1.65, 1).rotateY(j % 2 ? 0.94 : -0.14),
          j % 3 ? bronze : edge,
          u + 0.75 * s,
          h,
          1,
        );
      }
    }
    block(-1.95, 3.41, 0.84, 1.01, 0.73, 1.25, iron);
    for (let j = 0; j < 3; j++) block(-1.95, 3.15 + 0.22 * j, 0.84, 1.08, 0.071, 1.33, bronze);
  } else if (sector === 7) {
    // Costillas fósiles parcialmente mineralizadas. La columna se pierde en la roca.
    tube(
      [
        [-0.7, 0.03, -0.33],
        [-0.38, 2, -0.12],
        [0.16, 4, 0.37],
        [-0.26, 6, 0.29],
        [0.2, 9, -0.25],
      ],
      0.46,
      0.21,
      0x89715c,
    );
    for (let j = 0; j < 9; j++) {
      const h = 2.28 + j * 0.669,
        u = 0.34 * sin((h - 2) * 1.5) - 0.12;
      const r = 1.32 + sin(j * 0.41);
      bar([u, h, -0.26], [u, h, 0.66], 0.4, ash, 0.18);
      for (const s of sides) {
        if (s > 0 && j === 3) continue;
        tube(
          [
            [u, h, 0.48],
            [s * r * 0.55, h + 0.32, 0.37],
            [s * r, h + 0.21, 0.58],
            [s * r * 0.93, h - 0.34, 0.89],
            [s * (r - 0.48), h - 0.82, j < 2 ? 0.11 : 1.55],
          ],
          0.192,
          0.018,
          ash,
          9,
        );
      }
    }
  } else {
    vault(2.47, 4.3, 0x8a8275);
    const h = 3.88;
    for (const [r, c] of [
      [0.98, bronze],
      [1.72, verd],
      [2.09, edge],
    ])
      arc(0, h, 0.153, r, 0.083, c);
    for (let j = 0; j < 32; j++) {
      const a = (tau * j) / 32;
      const p = (r, d) => [r * cos(a), h + r * sin(a), d];
      bar(p(1.8, 0.152), p(j % 4 ? 2.16 : 2.44, 0.151), 0.068, bronze, 0.018);
      if (!(j % 4)) bar(p(0.35, 0.152), p(1.75, 0.15), 0.049, edge);
    }
    for (const s of sides)
      place(new T.TorusGeometry(1.68, 0.066, 5, 36).scale(1, 0.34, 1).rotateZ(0.69 * s), edge, 0, h, 0.36);
    place(new T.IcosahedronGeometry(0.74, 2).scale(1, 1, 0.45), deep, 0, h, 0.29);
    arc(0, h, 0.42, 0.71, 0.036, edge);
  }
  // El recinto principal continúa por los laterales y sobre el suelo. En
  // cruces abiertos el vuelo se acorta y nunca se plantan pilares sin muro.
  if (alcove) {
    for (const s of sides) {
      const U = 2.98 * s;
      if (sector === 2 || sector === 6) {
        const y = sector === 2 ? 2.54 : 4.7;
        for (let i = 0; i < 3; i++) {
          const h = y + i * 0.42;
          bar([U, h, -0.21], [U, h, 6.04], 0.142, iron, 0.142, 9);
          for (const d of [1.71, 4.35]) bar([U, h, d], [U, h, d + 0.17], 0.194, i === 1 ? verd : bronze);
        }
        for (const d of [1.7, 4.42]) {
          bar([U, 0, d], [U, 6.62, d], 0.122, deep);
          bar([U, 2.77, d], [s * 1.56, 4.64, d], 0.139, iron);
          block(s * 1.48, 4.67, d, 3.2, 0.22, 0.33, bronze);
        }
        for (const d of [2.4, 3.5]) block(s * 1.35, 0.007, d, 2.61, 0.012, 0.98, iron);
        for (let j = 0; j < 12; j++) block(s * 1.38, 0.025, 1.97 + j * 0.17, 2.49, 0.018, 0.048, 0x765844);
      } else if (sector === 3) {
        tube(
          [
            [U, -0.16, 4.55],
            [s * 2.88, 1.79, 4],
            [s * 2.97, 2.44, 2.61],
            [s * 1.89, 4.38, 1.61],
            [s * 0.21, 4.52, 0.34],
          ],
          0.17,
          0.368,
          0x675441,
        );
        tube(
          [
            [U, 0, 3.11],
            [U, 1.31, 2.17],
            [s * 2.63, 2.71, 1.79],
            [s * 1.65, 3.56, 0.12],
          ],
          0.088,
          0.219,
          0x4f4b30,
        );
        for (let j = 0; j < 7; j++) {
          const u = U - s * 0.131 * j,
            d = 1.09 + 0.35 * j;
          tube(
            [
              [U, 0.33, d],
              [u, 0.029, d + 0.08],
              [u - 0.44 * s, 0.051, d + 0.59],
              [u - 0.62 * s, 0, d + 1.93],
            ],
            0.069,
            0.004,
            0x706243,
            7,
          );
        }
      } else if (sector === 7) {
        for (let j = 0; j < 6; j++) {
          const d = 0.79 + j * 0.89,
            h = 4.2 + 0.67 * cos(j * 1.33);
          tube(
            [
              [U, -0.12, d],
              [U, 1.38, d + 0.24],
              [s * 2.81, 2.64, d],
              [s * 1.38, h, d - 0.29],
              [s * (j === 3 ? 0.08 : 0.36 + 0.17 * sin(j)), h + 0.22, d - 0.47],
            ],
            0.167,
            0.052,
            j % 2 ? 0xa9987a : ash,
            10,
          );
        }
      } else {
        const steel = sector === 8 ? verd : ash;
        for (const d of [1.07, 4.95]) {
          const h = sector === 4 ? 2.82 : 3.26;
          bar([U, 0, d], [U, h, d], 0.21, steel, 0.14, 9);
          for (const [a, w] of [
            [0.06, 0.21],
            [h - 0.17, 0.22],
            [h, 0.33],
          ])
            block(U, a, d, w * 1.6, 0.151, w * 2, bronze);
          tube(
            [
              [U, h, d],
              [s * 2.42, h + 1.03, d],
              [s * 1.34, h + 1.62, d],
              [0, h + 1.82, d],
            ],
            0.186,
            0.145,
            steel,
            7,
          );
        }
        if (sector === 1)
          cloth(
            (u, v) =>
              at(U - 0.12 * s - 0.07 * s * sin(u * 31), 3.49 - v * (2.5 + 0.24 * sin(u * 27)), 1.44 + 3.1 * u),
            19,
            3,
            0x7d2f29,
          );
        if (sector === 4)
          for (let k = 0; k < 3; k++) {
            const d = 1.83 + k * 1.18;
            block(U, 1.16, d, 0.13, 2.29, 0.94, deep);
            tube(
              [
                [U, 0.12, d - 0.5],
                [U, 2.22, d - 0.5],
                [U, 2.63, d],
                [U, 2.22, d + 0.5],
                [U, 0.12, d + 0.5],
              ],
              0.107,
              0.11,
              ash,
              9,
            );
            bar([U, 0.25, d], [U, 1.68, d], 0.118, 0xaa9168, 0.032);
          }
      }
    }
  }
  if ([1, 4, 5, 8].includes(sector)) {
    const c = sector === 8 ? edge : 0xae936b;
    for (const r of [1.83, 2, 2.36]) {
      for (let j = 0; j < 9; j++) {
        if ((hash + j * 53) % 11 === 0) continue;
        cloth(
          (u, v) => {
            const a = ((j + 0.98 * u) * tau) / 9,
              rad = r + v * 0.063;
            return at(rad * cos(a), 0.018, 2.87 + rad * sin(a));
          },
          5,
          1,
          c,
        );
      }
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6;
      cloth(
        (u, v) => {
          const t = a + 0.41 * (u - 0.5) * (1 - v),
            r = 1.79 - v * (j % 3 ? 0.48 : 1.04);
          return at(r * cos(t), 0.016, 2.87 + r * sin(t));
        },
        4,
        1,
        j % 3 ? verd : c,
      );
    }
  }
  // Marcas de vigilia sólo en nichos sin salida.
  if (alcove)
    for (let j = 0; j < 7; j++) {
      const u = 1.76 + 0.41 * cos(j * 5),
        d = 0.57 + 0.34 * sin(j * 12.7),
        h = 0.14 + 0.26 * (1 + sin(hash + j));
      bar([u, 0, d], [u, h, d], 0.045, ash);
      bar([u, h, d], [u, h + 0.084, d], 0.033, 0xffac47, 0.002);
    }
}
