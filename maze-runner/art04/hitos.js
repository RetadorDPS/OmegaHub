import { tau, PI, sin, cos, gold, bone, oak, iron, dark, random } from './taller.js';

// Vocabulario local en torno al mismo gálibo de paso y las mismas cotas de ensayo.
export function landmark(b, k, wall, feature, glow) {
  const rng = random(8901 + b),
    sides = [-1, 1],
    { block, crag, stone } = wall;
  function banner(x, y, z, height, m) {
    const w = 0.76;
    k.cord(
      [
        [x - w, y, z],
        [x + w, y, z],
      ],
      0.068,
      gold,
    );
    k.grid(
      16,
      12,
      (u, v) => [
        x + w * (2 * u - 1),
        y - (height - 0.79 * Math.abs(0.5 - u)) * v + 0.05 * v * sin(u * 8),
        z + 0.083 * sin(8 * PI * u + v) + 0.16 * v * sin(v * 4),
      ],
      m,
    );
    for (let s of sides)
      k.cord(
        [
          [x + s * 0.62, y, z + 0.13],
          [x + s * 0.62, y - height + 0.4, z + 0.076],
          [x, y - height, z + 0.073],
        ],
        0.025,
        gold,
      );
    k.ring([x, y - 1.11, z + 0.245], 0.34, 0.04, gold);
    k.stone([x, y - 1.11, z + 0.245], [0.14, 0.42, 0.054], glow, 0);
  }
  if (b === 2) {
    // Palafitos sobre la orilla. Las puntas de las cubiertas caen hacia el agua.
    for (let s of sides) {
      let x = s * 5.31,
        z = s === 1 ? -8.77 : -10.81;
      feature('palafito', x, z, 4, 3.8, 5.1);
      for (let u of sides)
        for (let v of sides) {
          k.cord(
            [
              [x + u * 1.72, -0.16, z + v * 1.5],
              [x + u * 1.76, 3.18, z + v * 1.51],
            ],
            0.124,
            oak,
          );
        }
      block(x, 1.27, z, 4, 0.28, 3.78, 0x603622);
      k.flow(
        [
          [x, 3, z, 3.39],
          [x, 3.21, z, 2.93],
          [x, 4.52, z, 1.15],
          [x, 5.3, z, 0.028],
        ],
        [3, 0x895f2f],
        8,
        true,
      );
      for (let j = 0; j < 20; j++) {
        const u = x + rng() * 4 - 2;
        k.cord(
          [
            [u, 3.19, z + 1.79],
            [u + 0.04, 2.78, z + 1.81],
            [u - 0.12, 1.57 + rng(), z + 1.87],
          ],
          0.025,
          [4, 0x6a6127],
        );
      }
      k.ring([x, 2.16, z + 1.85], 0.28, 0.042, oak);
      k.stone([x, 2.16, z + 1.85], [0.12, 0.228, 0.12], glow, 1);
      for (let j = 0; j < 42; j++) {
        const X = s * (2.37 + rng() * 4.71),
          Z = 10 - rng() * 17,
          r = 0.07 + rng() * 0.23;
        k.grid(9, 1, (u, v) => [X + v * r * cos(u * 5.89 + j), 0.028 + v * 0.025, Z + v * r * sin(u * 5.89 + j)], [
          3,
          j % 2 ? 0x718639 : 0x394625,
        ]);
        if (j % 5 === 1) k.stone([X, 0.106, Z], [0.057, 0.091, 0.057], [9, 0xdfa78c], 1);
      }
    }
  }
  if (b === 3 || b === 6) {
    // Carámbanos y drusas crecen desde la falla que cruza el techo.
    const z = b === 6 ? -6 : -7;
    for (let s of sides) {
      const x = s * 4.68;
      crag(x, 2, z, 2.46, 5.31, 2.24);
      feature('falla', x, z, 4.26, 3.8, 7.36);
      for (let j = 0; j < 12; j++) {
        let a = x + rng() * 2.13 - 1.05,
          y = 1 + rng() * 4.4;
        k.flow(
          [
            [a, 0, z + 1.42, 0.436],
            [a - s * 0.45, y * 0.77, z + 1.35, 0.312],
            [a - s * 0.84, y, z + 1.26, 0.004],
          ],
          j % 4 === 0 ? glow : stone,
          5,
          true,
        );
      }
    }
    crag(0, 7.52, z, 6.1, 2.11, 2.36);
    for (let j = 0; j < 31; j++) {
      let x = rng() * 9 - 4.5,
        u = z + rng() * 1.14,
        y = 4.31 + rng() * 1.38;
      k.flow(
        [
          [x, 7.5, u, 0.31],
          [x, 5.69, u, 0.145],
          [x + 0.053, y, u, 0.002],
        ],
        b === 6 ? (j % 3 ? [6, 0xc0e1f6] : glow) : j % 4 ? stone : glow,
        5,
        true,
      );
    }
  }
  if (b === 4) {
    for (let s of sides) {
      for (let j = 0; j < 4; j++)
        banner(s * (3.25 + j * 0.18), 5.31, -16.13 + j * 4.72, 3.51, [3, j % 2 ? 0x882b24 : 0x3c4658]);
    }
    for (let x = -3; x <= 3; x += 0.5) {
      k.flow(
        [
          [x, 8.91, -2.61, 0.083],
          [x, 5.45, -2.61, 0.088],
          [x, 5.05 + cos(x) * 0.39, -2.61, 0.001],
        ],
        dark,
        5,
        true,
      );
    }
    for (let y of [6.4, 7.1, 7.8])
      k.cord(
        [
          [-3.58, y, -2.61],
          [3.58, y, -2.61],
        ],
        0.071,
        iron,
      );
  }
  if (b === 5) {
    // Un instrumento astronómico marca el rumbo en el desierto.
    for (let j = 0; j < 3; j++)
      k.ring([0, 0, 0], 2.96 - 0.47 * j, 0.083, gold)
        .rotateY(j * 0.87)
        .rotateX(j * 0.43)
        .translate(0, 6.69, -3.56);
    k.stone([0, 6.69, -3.56], [0.74, 0.74, 0.74], glow, 2);
    for (let s of sides) {
      for (let j = 0; j < 8; j++) {
        const x = s * (6.61 + 0.28 * j);
        block(x, 0.49 * j, -8, 3.08, 0.54, 8.3 - j * 0.57, 0xc17e44);
      }
      feature('zigurat', s * 6.66, -8, 3.01, 8.33, 4.26);
      for (let j = 0; j < 2; j++) {
        let x = s * 4.23,
          z = -5.8 - j * 7.9;
        feature('obelisco', x, z, 1.24, 1.24, 8);
        k.flow(
          [
            [x, 0, z, 0.92],
            [x, 0.48, z, 0.92],
            [x, 0.52, z, 0.811],
            [x, 6.64, z, 0.469],
            [x, 7.69, z, 0.001],
          ],
          stone,
          4,
          true,
        );
        banner(x, 5.96, z + 0.77, 3.64, [3, 0x17616a]);
      }
    }
  }
  if (b === 7) {
    // Costillar de fundición con un crisol suspendido.
    for (let j = 0; j < 4; j++) {
      const z = 1 - j * 4.94;
      for (let s of sides) {
        let x = s * (j === 0 ? 6.86 : 5.74);
        if (j) feature('costilla', x, z, 1.46, 1.62, 8);
        k.flow(
          [
            [x, 0, z, 0.75],
            [x, 2.68, z, 0.639],
            [x * 0.74, 4.16, z, 0.57],
            [x * 0.41, 5.09, z, 0.392],
            [0, 5.73, z, 0.188],
          ],
          dark,
          8,
          true,
        );
        for (let a of [-1, 1])
          k.cord(
            [
              [x, 0, z + a * 0.69],
              [x, 2.68, z + a * 0.6],
              [x * 0.74, 4.16, z + a * 0.56],
              [x * 0.41, 5.09, z + a * 0.39],
              [0, 5.73, z + a * 0.196],
            ],
            0.024,
            glow,
          );
      }
    }
    k.flow(
      [
        [0, 2.83, -7.2, 0.004],
        [0, 3.12, -7.2, 0.82],
        [0, 3.72, -7.2, 1.42],
        [0, 3.79, -7.2, 1.33],
      ],
      iron,
      12,
      true,
    );
    k.ring([0, 3.7, -7.2], 1.38, 0.12, glow, 'y');
    for (let s of sides)
      for (let j = 0; j < 9; j++)
        k.ring([s * (1.3 + 0.16 * j), 3.7 + 0.335 * j, -7.2], 0.219, 0.053, dark, j % 2 ? 'x' : 'z');
  }
}
