import { PI, sin, cos, tau, iron, edge, dark, gold, bone, strap } from '../art04/taller.js';
const indigo = [3, 0x293867],
  velvet = [3, 0x6a2430],
  enamel = [0, 0x193b4a],
  gilt = [1, 0xd4a15b];
const pair = [-1, 1];
export function insignia(k, i) {
  if (i === 27) {
    // Eclipse. Lúnula rodeando una moneda oscura, visera superpuesta y guardanuca.
    for (const s of pair) {
      k.plate(
        [
          [0.077, 0.059],
          [0.137, 0.095],
          [0.158, 0.187],
          [0.141, 0.249],
          [0.09, 0.284],
          [0.124, 0.225],
          [0.117, 0.168],
          [0.051, 0.109],
        ].map(([x, y]) => [s * x, y]),
        -0.028,
        0.019,
        gilt,
        0.004,
      );
      k.flow(
        [
          [s * 0.013, 0.072, 0.149, 0.006],
          [s * 0.066, 0.097, 0.101, 0.017],
          [s * 0.099, 0.086, 0.041, 0.018],
          [s * 0.112, 0.063, -0.025, 0.007],
        ],
        gilt,
        9,
      );
      for (let j = 0; j < 4; j++) {
        k.grid(
          9,
          4,
          (u, v) => {
            const a = s * (0.87 + 1.39 * u),
              r = 0.129 - 0.002 * j + 0.008 * v;
            return [sin(a) * r, 0.062 - j * 0.026 - 0.034 * v - 0.046 * u, cos(a) * r - 0.015];
          },
          j % 2 ? dark : enamel,
        );
      }
    }
    k.clasp(0, 0.141, 0.119, 0.043, dark);
    k.ring([0, 0.141, 0.126], 0.026, 0.0026, gilt);
    k.flow(
      [
        [0, 0.176, 0.117, 0.001],
        [0, 0.128, 0.145, 0.013],
        [0, 0.072, 0.148, 0.014],
        [0, 0.016, 0.149, 0.001],
      ],
      gilt,
      6,
      true,
    );
  } else if (i === 25) {
    // León del desierto. Turbante de campaña y babera de lino en diagonal.
    for (let j = 0; j < 6; j++) {
      const line = (u) => {
        const a = u * tau;
        return [0.126 * sin(a), 0.089 + j * 0.018 + 0.021 * cos(a + j * 0.6), 0.151 * cos(a) - 0.024];
      };
      k.grid(
        36,
        5,
        (u, v) => {
          const [x, y, z] = line(u);
          return [x * (1 + 0.066 * sin(v * PI)), y + 0.033 * v, z + 0.011 * sin(v * PI) * cos(u * tau)];
        },
        j === 2 ? velvet : [3, 0x977044],
      );
      k.cord(
        Array.from({ length: 37 }, (_, j) => line(j / 36)),
        0.002,
        gilt,
      );
    }
    k.clasp(0.063, 0.143, 0.121, 0.023, enamel);
  } else if (i === 10) {
    // Lobo de la nieve. Guardanuca redondeado y bandas de piel de invierno.
    for (const s of pair) {
      for (let j = 0; j < 22; j++) {
        const a = s * (0.89 + j * 0.101),
          r = 0.134 + 0.003 * sin(j);
        k.flow(
          [
            [r * sin(a), 0.067, r * cos(a) - 0.02, 0.012],
            [r * sin(a), 0.019 + 0.013 * sin(j), r * cos(a) - 0.023, 0.018],
            [(r + 0.017) * sin(a), -0.021 - 0.027 * sin(j * 2.7) ** 2, (r + 0.015) * cos(a) - 0.028, 0.0002],
          ],
          j % 3 ? [10, 0x978479] : [10, 0xc0ad92],
          5,
        );
      }
      k.cord(
        [
          [s * 0.02, 0.084, 0.137],
          [s * 0.072, 0.09, 0.094],
          [s * 0.103, 0.082, 0.046],
        ],
        0.005,
        strap,
      );
    }
  } else if (i === 7) {
    // Tiara. Cadena de perlas de río entre las dos sienes.
    for (const s of pair)
      for (let j = 0; j < 11; j++) {
        const a = j * 0.113;
        k.stone(
          [s * 0.121 * sin(a), 0.094 - 0.025 * sin(a * 3), 0.158 * cos(a) - 0.022],
          [0.006, 0.007, 0.006],
          bone,
          1,
        );
      }
  } else if (i === 8) {
    // Capucha del escriba, costura doble y una pluma de cobre lateral.
    k.flow(
      [
        [0.102, 0.025, 0.06, 0.008],
        [0.119, 0.129, 0.022, 0.011],
        [0.14, 0.186, -0.008, 0.026],
        [0.149, 0.229, -0.093, 0.011],
        [0.177, 0.244, -0.149, 0.001],
      ],
      velvet,
    );
    k.cord(
      [
        [0.102, 0.025, 0.07],
        [0.132, 0.12, 0.028],
        [0.161, 0.19, -0.011],
        [0.158, 0.223, -0.087],
        [0.177, 0.244, -0.149],
      ],
      0.0028,
      gold,
    );
  }
}
export function mantle(k, i) {
  if (i === 11) {
    // Oráculo. Dos caídas de paño y un bordado de constelaciones.
    for (const s of pair) {
      function fall(u, v) {
        const t = 0.07 + 0.091 * u;
        return [
          s * (t + 0.046 * (1 - v) + v * 0.008 * sin(v * 5)),
          1.467 - v * 0.403 - 0.036 * u,
          0.184 - 0.05 * u * u - 0.055 * Math.cos(v * tau) + 0.012 * sin(u * PI * 3),
        ];
      }
      k.grid(12, 18, fall, indigo);
      for (const u of [0.04, 0.88, 0.96])
        k.cord(
          Array.from({ length: 19 }, (_, j) => fall(u, j / 18)),
          0.003,
          gilt,
          4,
        );
      for (let j = 0; j < 6; j++) {
        const [x, y, z] = fall(0.43 + 0.12 * sin(j * 3), 0.22 + j * 0.106);
        k.stone([x, y, z + 0.004], [0.009, 0.013, 0.008], edge, 0);
      }
    }
  } else if (i === 9) {
    // Custodio del frío. Sobrecuello de pelo con ganchos que descienden a la quilla.
    for (let j = 0; j < 68; j++) {
      const a = j * 2.4,
        r = 0.173 + 0.015 * sin(j);
      k.flow(
        [
          [r * sin(a), 1.509, r * cos(a), 0.016],
          [0.201 * sin(a), 1.454, 0.178 * cos(a), 0.023],
          [0.229 * sin(a), 1.413 - 0.063 * cos(a) ** 2 - 0.021 * sin(a * 16), 0.187 * cos(a), 0.001],
        ],
        j % 3 ? [10, 0xc2bdb5] : [10, 0x98a0a9],
        5,
      );
    }
    for (const s of pair)
      k.cord(
        [
          [s * 0.175, 1.426, 0.125],
          [s * 0.126, 1.37, 0.166],
          [0, 1.313, 0.195],
        ],
        0.009,
        iron,
      );
  } else if (i === 8) {
    // Lector de brasas. Relicario textil sobre el corazón y orla de latón.
    for (const s of pair) {
      for (let i = 0; i < 4; i++) {
        const y = 1.28 + 0.038 * i;
        k.flow(
          [
            [0, y, 0.19, 0.004],
            [s * 0.068, y + 0.026, 0.184, 0.023, 0.01],
            [s * 0.156, y + 0.062, 0.127, 0.013, 0.01],
            [s * 0.182, y + 0.087, 0.09, 0.002],
          ],
          i % 2 ? velvet : dark,
          7,
        );
      }
      k.cord(
        [
          [0, 1.248, 0.19],
          [s * 0.082, 1.261, 0.186],
          [s * 0.166, 1.311, 0.121],
        ],
        0.005,
        gold,
      );
    }
  }
}
