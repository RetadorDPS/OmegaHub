import { arch, tree, stump } from '../art04/paisaje.js';
import { landmark } from '../art04/hitos.js';
import { PK } from '../src/parkour.js';
import { sin, cos, PI, tau, oak, gold, dark, iron } from '../art04/taller.js';

// Los ocho planos tienen en común únicamente el espacio de carga y el contrato de colisión.
export const routes = [
  ['La horquilla del olmo', 'Cruza la raíz o rodea el olmo por la izquierda', [-3, -11]],
  ['El jardín de las horas', 'Busca el paso hundido al este del patio', [3, -11]],
  ['Aldea de bajamar', 'Sigue las tablas hacia la orilla izquierda', [0, -13]],
  ['Las fauces de sal', 'Rodea la columna calcárea y sigue el lago', [-2, -10]],
  ['La última leva', 'Cruza el patio del rastrillo y sube a la barbacana', [0, -12]],
  ['Meridiana enterrada', 'Entra por la grieta al oeste de las dunas', [-2, -13]],
  ['El arco azul', 'Sigue la morrena junto al hielo roto', [0, -11]],
  ['Molino de escoria', 'Desvíate al oeste y cruza el canal elevado', [2, -12]],
];
export function terrain({ b, k, wall, feature, glow, rng, plants, tops, q, rock }) {
  const { block, crag, stone } = wall,
    S = [-1, 1];
  const pools = [];
  const mass = (id, x, z, w, d, h, col = rock) => {
    block(x, 0, z, w, h, d, col);
    feature(id, x, z, w, d, h);
  };
  function cliff(x, z, w, d, h, name = 'farallón') {
    crag(x, h * 0.37, z, w * 0.54, h * 0.68, d * 0.54);
    feature(name, x, z, w, d, h);
  }
  function oakAt(x, z, h) {
    tree(k, x, z, h, b, rng, tops);
    feature('tronco', x, z, 1.3, 1.3, h);
    fringe(x, z, 1, 1.4);
  }
  function fringe(x, z, r = 1, span = 1) {
    for (let j = 0; j < (q ? 18 : 9); j++) {
      const a = j * 2.39,
        l = r + span * rng() ** 2;
      plants.push([x + l * cos(a), 0, z + l * sin(a)]);
    }
  }
  function portico(x, z, h, r, broken = 0) {
    for (const s of S) {
      const u = x + s * (r + 0.32);
      mass('pilar', u, z, 1.02, 1.27, h);
      for (const y of [0, 0.24, h - 0.45, h - 0.23]) block(u, y, z, 1.23, 0.215, 1.48);
      if (b < 2) fringe(u, z, 0.74, 0.66);
    }
    arch(k, x, h, z, r, 0.69, stone, b === 4 ? gold : stone, broken);
  }
  function deck(x, z, w, d, h) {
    feature('pasarela', x, z, w, d, h);
    const n = Math.ceil(d / 0.33);
    for (let i = 0; i < n; i++) {
      const a = z - d / 2 + ((i + 0.5) * d) / n;
      k.plate(
        [
          [-w * 0.52, -0.08],
          [w * (0.47 + 0.08 * rng()), -0.08],
          [w * 0.5, 0.02],
          [-w * 0.51, 0.02],
        ],
        0,
        d / n - 0.029,
        oak,
        0.009,
      )
        .rotateY(0.022 * sin(i))
        .translate(x, h - 0.02, a);
      if (i % 5 === 0)
        for (let s of S)
          k.flow(
            [
              [x + s * (w / 2 + 0.065), -0.12, a, 0.097],
              [x + s * (w / 2 + 0.072), h + 0.17 + rng() * 0.16, a, 0.078],
              [x + s * (w / 2 + 0.071), h + 0.34, a, 0.001],
            ],
            oak,
            7,
          );
    }
  }
  // Barreras naturales exteriores irregulares y siluetas a contraluz.
  for (let s of S) {
    feature('borde', s * 10.4, -2, 1.2, 34, 22);
    for (let i = 0; i < 10; i++) {
      const z = 14 - 3.7 * i + rng(),
        h = 3 + rng() * (b === 6 ? 15 : b === 2 ? 3 : 9);
      if (b === 4) {
        block(s * 11, 0, z, 2.4, 6, 5);
        block(s * 11, 6, z, 2.6, 0.41, 5);
        for (const j of [-1, 1]) block(s * 11, 6.41, z + j, 1.9, 1, 1);
      } else crag(s * (12.2 + rng() * 1.7), h * 0.26, z, 2.85, h, 4.11);
      if (b <= 2 && i % 3 === 0) tree(k, s * 10.7, z, h + 2, b, rng, tops);
      if (b <= 2) fringe(s * 9.5, z, 0.34, 1.7);
    }
  }
  for (const z of [-19, 14]) {
    feature('límite', 0, z, 20, 1, 18);
    for (let j = -4; j <= 4; j++) crag(j * 3.1, 2, z + Math.sign(z) * 4, 4, 3 + rng() * 13, 4.6);
  }
  if (b === 0) {
    for (const a of [
      [-5, 6, 8],
      [4, 4, 10],
      [0.6, -1, 12],
      [-5.7, -3.6, 6.4],
      [5, -7, 8],
      [-1, -14, 9],
      [7, 10, 7],
      [-8, -10, 7],
    ])
      oakAt(...a);
    for (const a of [
      [-6, 1, 5, 4, 3],
      [6, -2, 4, 4, 6],
      [-0.7, -7, 3.8, 3, 2.8],
      [-6, -14, 4, 7, 5],
    ])
      cliff(...a);
    stump(k, 1.65, 3, 5.3, 0.81, 0.81);
    feature('olmo caído', 1.65, 3, 5.3, 0.81, 0.81, PK.LOW);
    for (const s of S) {
      k.flow(
        [
          [0.6, 0.81, -1, 0.46],
          [s * 1.7, 0.32, 0.4, 0.32],
          [s * 2, 0.24, 1.39, 0.24],
          [s * 3, -0.08, 1.9, 0.05],
        ],
        [4, 0x53412b],
      );
    }
    portico(3, -13, 2.7, 1.73, 5);
  } else if (b === 1) {
    portico(-2, 1.6, 3.3, 2.16);
    portico(-2, -8, 3.3, 2.16, 7);
    oakAt(-2, -3.4, 10);
    oakAt(6, -6.8, 9);
    for (let j = 0; j < 4; j++) {
      const z = 1.6 - j * 3.2;
      mass('arcada', -7.4, z, 1.26, 1.47, 4.13);
      if (j < 3) block(-7.4, 3.92, z - 1.6, 1.53, 0.61, 3.28);
      for (let i = 0; i < 6; i++)
        k.cord(
          [
            [-7.12, 4, z],
            [-6.72, 3.26, z - i * 0.21],
            [-6.75, 0.8 + rng() * 2, z - i * 0.34],
          ],
          0.024,
          [4, 0x35411c],
        );
    }
    mass('zócalo', -2, -3.4, 4.5, 4, 0.32);
    for (const x of [3, 7.3]) mass('contrafuerte', x, 1.55, 1.35, 2.2, 3.21);
    block(5.15, 1.17, 1.55, 4.37, 1.63, 2.19);
    feature('cripta', 5.15, 1.55, 4.32, 2.19, 1.17, PK.CRAWL, 1.63);
    for (const [x, h] of [
      [-5.8, 1.4],
      [-4.45, 1.11],
      [-3.1, 0.71],
      [-1.75, 0.52],
    ])
      mass('derrumbe', x, 5, 1.35, 1.04, h);
    for (let i = 0; i < 3; i++) portico(2, -13 - i * 2.36, 3.52, 3, i === 2 ? 4 : 0);
  } else if (b === 2) {
    landmark(b, k, wall, feature, glow);
    pools.push([0, -2, 21, 34, 0.097]);
    for (const [x, z, w, d] of [
      [0, 9, 5, 4],
      [-2, 2, 6, 4],
      [4, -3, 6, 4],
      [-1, -14, 7, 5],
    ]) {
      mass('isla', x, z, w, d, 0.28, 0x51412e);
      for (let j = 0; j < 26; j++) {
        let a = j * 2.4,
          X = x + Math.sign(cos(a)) * Math.min(0.5, Math.abs(cos(a)) * 0.63) * w,
          Z = z + Math.sign(sin(a)) * Math.min(0.5, Math.abs(sin(a)) * 0.63) * d;
        crag(X, 0.07, Z, 0.35 + rng() * 0.39, 0.24, 0.49);
        plants.push([X, 0.15, Z]);
      }
    }
    deck(-1.18, 5.5, 1.98, 3.1, 0.37);
    deck(-4.1, -3.31, 1.64, 6.7, 0.36);
    deck(2.94, -8.25, 1.86, 6.55, 0.365);
    for (const [x, z] of [
      [-6, 6],
      [5, 4],
      [-1, -6],
      [8, -13],
    ]) {
      oakAt(x, z, 6.6);
      for (let j = 0; j < 9; j++) {
        let a = j * 2.4;
        k.flow(
          [
            [x, 1.56, z, 0.196],
            [x + cos(a), 1.1, z + sin(a), 0.128],
            [x + 1.6 * cos(a), 0.59, z + 1.6 * sin(a), 0.092],
            [x + 2 * cos(a), -0.16, z + 2 * sin(a), 0.074],
          ],
          oak,
          7,
        );
      }
    }
  } else if (b === 3) {
    landmark(b, k, wall, feature, glow);
    pools.push([-4, -9, 10, 16, 0.061]);
    cliff(-1, 1, 5, 4, 8, 'colada');
    cliff(6, 5, 5, 8, 7);
    cliff(-7, 4, 6, 11, 8);
    for (let i = 0; i < 17; i++) {
      const x = ((i % 3) - 1) * 7,
        z = 11 - 4.9 * Math.floor(i / 3);
      crag(x, 10, z, 7, 3.7, 5);
      for (let j = 0; j < 7; j++) {
        const a = x + rng() * 6 - 3,
          c = z + rng() * 4 - 2;
        k.flow(
          [
            [a, 8.5, c, 0.65],
            [a + 0.09, 6.91, c, 0.34],
            [a + 0.12, 5.38 - rng() * 3, c, 0.007],
          ],
          stone,
          7,
          true,
        );
      }
    }
    for (let i = 0; i < 30; i++) {
      const a = 2.4 * i,
        x = -1 + 2.42 * cos(a),
        z = 1 + 2.26 * sin(a);
      k.flow(
        [
          [x, -0.06, z, 0.38],
          [x, 0.38, z, 0.28],
          [x + 0.09, 0.68 + 1.5 * rng(), z, 0.01],
        ],
        stone,
        8,
        true,
      );
      if (i % 6 === 0) fringe(x, z, 0.1, 0.4);
    }
    for (let i = 0; i < 5; i++) mass('estrato', 4.2, -11 - i, 3.4, 1, 0.32 + i * 0.32);
  } else if (b === 4) {
    portico(0, -2.61, 4.31, 3.1);
    for (const s of S) {
      mass('adarve', s * 7, -2.61, 5.6, 3.37, 8.41);
      const x = s * 5.61;
      feature('torre', x, -0.91, 3.62, 3.62, 12);
      k.flow(
        [
          [x, 0, -0.91, 2.14],
          [x, 1.36, -0.91, 1.86],
          [x, 9.43, -0.91, 1.79],
          [x, 10.06, -0.91, 2.15],
          [x, 10.32, -0.91, 2.15],
          [x, 10.32, -0.91, 0],
        ],
        stone,
        18,
        true,
      );
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        block(x + 1.86 * sin(a), 10.32, -0.91 + 1.86 * cos(a), 0.59, 0.84, 0.48, rock, a);
        for (let y of [3.8, 7.22])
          block(x + 1.83 * sin(a), y, -0.91 + 1.83 * cos(a), 0.16, 0.83, 0.063, 0x181616, a);
      }
      for (let y of [1.32, 4.95, 9.55]) k.ring([x, y, -0.91], 1.872, 0.087, stone, 'y');
      for (let i = 0; i < 5; i++) mass('escalera', s * 7, 8 - i * 0.8, 3, 0.8, 0.36 * (i + 1));
      mass('tribuna', s * 7, 2.85, 3, 3.1, 1.8);
      for (const z of [-7, -11, -15]) {
        mass('cuartel', s * 5.4, z, 1.37, 1.3, 6);
        block(s * 5.4, 5.8, z, 1.54, 0.97, 4.1);
      }
      k.grid(
        14,
        12,
        (u, v) => [
          s * (5.6 + 1.56 * (u - 0.5)),
          8.7 - v * 4.44 + 0.56 * Math.abs(u - 0.5),
          1.04 + sin(u * 8 + v * 4) * 0.123,
        ],
        [3, 0x862820],
      );
      k.ring([s * 5.6, 7.3, 1.21], 0.45, 0.039, gold);
    }
    for (let x = -3; x <= 3; x += 0.5)
      k.flow(
        [
          [x, 8, -2.55, 0.073],
          [x, 4.8, -2.55, 0.073],
          [x, 4.4, -2.55, 0.001],
        ],
        dark,
        6,
      );
    block(0, 7.81, -2.61, 9.33, 0.81, 2.48);
    portico(0, -16, 5.4, 2.13);
  } else if (b === 5) {
    landmark(b, k, wall, feature, glow);
    for (const [x, z, w, d, h] of [
      [3, 3, 8, 5, 4],
      [-8, 4, 3, 7, 6],
      [-4, -3, 4, 3, 3.3],
      [8, 9, 4, 6, 5],
    ]) {
      cliff(x, z, w, d, h, 'arenisca');
      for (let j = 0; j < 6; j++) crag(x, (h * (j + 0.5)) / 7, z, w * (0.5 + 0.036 * sin(j)), 0.38, d * 0.54);
    }
    for (let i = 0; i < 5; i++) mass('friso', 1.31, -3 - i, 4.31, 1, 0.32 + i * 0.28);
    for (let j = 0; j < 3; j++) portico(-2.51 * j, -16, 2.51, 1.18, j === 0 ? 0 : 7);
    for (let j = 0; j < 16; j++) fringe(8 * sin(j * 4), 10 * cos(j), 0.2, 0.26);
  } else if (b === 6) {
    landmark(b, k, wall, feature, glow);
    pools.push([0, -1, 20, 30, 0.022]);
    for (let s of S) {
      for (let i = 0; i < 9; i++) {
        let x = s * (6 + 1.9 * sin(i * 0.88 + s)),
          z = 10 - 3 * i,
          h = 4 + 9 * rng();
        cliff(x, z, 3.92, 4, h, 'serac');
        crag(x, h * 0.88, z, 2.32, h * 0.27, 2.14);
      }
    }
    for (let i = 0; i < 6; i++) mass('morrena', -1.7, 6 - i * 0.91, 2.84, 0.91, 0.33 + i * 0.29, 0xd3e5e8);
    mass('espolón', -1.7, -0.36, 2.84, 2.8, 1.78, 0xc0dfef);
    cliff(1.63, -1, 2.5, 4, 5.4, 'témpano');
    crag(0.19, 5.46, -1.23, 5.56, 1.93, 2.47);
    for (let j = 0; j < 16; j++) {
      const x = rng() * 6 - 3,
        z = -0.7 + rng() * 0.57;
      k.flow(
        [
          [x, 4.61, z, 0.19],
          [x, 3.61, z, 0.115],
          [x, 2.91 + rng() * 0.61, z, 0.001],
        ],
        [7, 0x90d3ed],
        6,
      );
    }
  } else {
    landmark(b, k, wall, feature, glow);
    pools.push([-3, 1.2, 14, 2, 0.034], [3, -5, 14, 3, 0.034]);
    for (const [x, z, w, d] of [
      [-3, 1.2, 14, 2],
      [3, -5, 14, 3],
    ]) {
      feature('canal', x, z, w, d, 3);
      for (let s of S) block(x, 0, z + (s * d) / 2, w, 0.29, 0.2);
    }
    for (let s of S) {
      feature('cimentación', s * 6.86, 1, 1.5, 1.6, 8);
      const x = 6 * s,
        z = s < 0 ? 6 : -9;
      mass('forja', x, z, 3.6, 3, 2);
      for (let r of [1.02, 1.65]) k.ring([x, 3.56, z + 1.6], r, 0.163, iron);
      for (let j = 0; j < 16; j++) {
        const a = (j * PI) / 8;
        k.cord(
          [
            [x, 3.56, z + 1.6],
            [x + cos(a) * 1.94, 3.56 + sin(a) * 1.94, z + 1.6],
          ],
          0.1,
          dark,
        );
      }
    }
    for (let i = 0; i < 8; i++) mass('yunque', -5.4, -6.9 - i * 0.8, 2.9, 0.8, 0.34 * (i + 1));
  }
  return pools;
}
