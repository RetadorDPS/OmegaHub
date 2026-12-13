// Cada perfil se superpone a las colisiones de su propia columnata.
// Las piezas suspendidas dejan libre el volumen de la arena y la puerta corredera.
import { gold, dark, oak, iron, bone, rust } from '../art04/taller.js';
const { PI, cos, sin } = Math;
export function canopy(k, i, stone, glow, q) {
  const sides = [-1, 1];
  const flow = (p, m, n = 7) => k.flow(p, m, q ? n : 5, true);
  if (i === 0) {
    // Dos generaciones de raíces se entrelazan en torno a un lucernario roto.
    for (const side of sides)
      for (let j = 0; j < 4; j++) {
        const z = 7 - j * 4.86,
          x = side * 7.21;
        for (let b = 0; b < 3; b++) {
          const v = (b - 1) * 0.52;
          flow(
            [
              [x + v, -0.16, z, 0.38],
              [x - v * 0.6, 2, z + v, 0.45],
              [x - 0.58 * side, 4.85, z - v, 0.56],
              [x - 1.6 * side, 6.42, z + v, 0.38],
              [side * 3.54, 8.07, z + v * 1.6, 0.29],
              [side * 0.48, 9.3, z + 2 * v, 0.15],
              [-1.95 * side, 8.89, z + v, 0.018],
            ],
            b === 0 ? dark : oak,
          );
        }
        for (let a = 0; a < 6; a++) {
          const u = side * (4.87 + a * 0.22),
            h = 4.26 + sin(a * 39 + j * 6) * 0.83;
          flow(
            [
              [u, 7, z, 0.066],
              [u + 0.09, 6.03, z + 0.15, 0.051],
              [u - 0.132, h, z + 0.16, 0.018],
            ],
            [4, 0x62552d],
            5,
          );
        }
      }
  } else if (i === 1) {
    // Nervios de una concha fósil. Espiral clavada al muro del desagüe, detrás de la compuerta.
    for (let j = 0; j < 4; j++) {
      const z = 7 - j * 4.86,
        r = 6.48 + sin(j) * 1.21;
      for (let a = 0; a < 4; a++) {
        const path = [];
        for (let b = 0; b <= 16; b++) {
          const t = (PI * b) / 16;
          path.push([r * cos(t), 5.24 + sin(t) * (4.66 - 0.61 * a), z + sin(t) * a * 0.69, 0.28 - 0.057 * a]);
        }
        flow(path, a === 2 ? gold : a ? bone : stone);
      }
    }
    for (const s of sides)
      for (let j = 0; j < 3; j++) {
        const x = s * 6.37,
          y = 4.62,
          z = -11.17 + j * 0.18,
          p = [];
        for (let t = 0; t < 42; t++) {
          const a = t * 0.244,
            r = 0.26 + 0.254 * a;
          p.push([x + s * r * cos(a), y + r * sin(a), z, 0.051 + 0.019 * a]);
        }
        flow(p, j === 1 ? gold : bone);
      }
  } else if (i === 2) {
    // El campanario perdió el eje central. Los contrapesos quedan en las galerías laterales.
    for (const s of sides) {
      flow(
        [
          [s * 6, 7.36, -11, 0.38],
          [s * 6, 7.36, 9, 0.38],
        ],
        rust,
      );
      for (let j = 0; j < 4; j++) {
        const u = 7 - j * 4.86,
          x = s * 6,
          h = 3.56 + 0.86 * sin(j * 6.67 + s);
        k.ring([x, 7.45, u], 0.84, 0.22, iron, 'x');
        flow(
          [
            [x, 7.64, u, 0.074],
            [x, h, u, 0.074],
          ],
          gold,
        );
        flow(
          [
            [x, h, u, 0.65],
            [x, h + 0.29, u, 0.83],
            [x, h + 1.04, u, 0.57],
            [x, h + 1.25, u, 0.11],
          ],
          rust,
          12,
        );
        k.ring([x, h + 0.27, u], 0.84, 0.073, gold, 'y');
        k.ring([x, h, u], 0.61, 0.045, glow, 'y');
        k.grid(
          6,
          7,
          (v, w) => [
            s * (7.04 + sin(w * 7 + v) * 0.11),
            7.81 - 5.62 * w + 0.34 * Math.abs(v - 0.5),
            u + 0.71 + 2.35 * v,
          ],
          [3, 0x601f1b],
        );
      }
    }
  } else {
    // Una bóveda abierta. La corona suspendida replica el pliegue de las aletas.
    for (let b = 0; b < 3; b++)
      k.ring([0, 8.46 + b * 0.46, -3], 3.54 + b * 0.69, 0.166, b === 1 ? glow : dark, 'y');
    for (let j = 0; j < 18; j++) {
      const a = (j * PI) / 9;
      const point = (r, y, w, h = 0) => [cos(a + h) * r, y, -3 + sin(a + h) * r, w];
      flow(
        [
          point(3.43, 8.42, 0.19),
          point(4.87, 9.41, 0.4, 0.05),
          point(6.4, 8.16, 0.33, 0.15),
          point(8.7, 4.36, 0.16, 0.29),
          point(9.78, 3.78, 0.041, 0.37),
        ],
        j % 2 ? stone : iron,
      );
    }
    for (const s of sides)
      for (let b = 0; b < 4; b++) {
        const x = s * (8.35 - b * 0.61),
          z = 7 - b * 4.86;
        flow(
          [
            [x, 0, z, 0.46],
            [x - 0.43 * s, 5, z, 0.46],
            [x - 2.91 * s, 8, z, 0.18],
            [s * 2.71, 8.53, -3, 0.069],
          ],
          rust,
        );
      }
  }
}
