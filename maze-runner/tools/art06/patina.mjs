// Baldosas periódicas. No se ejecuta en el teléfono.
import sharp from 'sharp';
const { sin, cos, hypot, floor, PI } = Math,
  tau = PI * 2;
let seed = 618100;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function field(nx, ny) {
  const tile = Array.from({ length: ny }, () => Array.from({ length: nx }, random));
  const at = (x, y) => tile[(y + ny) % ny][(x + nx) % nx];
  const blend = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * nx,
      y = v * ny,
      i = floor(x),
      j = floor(y);
    return blend(blend(at(i, j), at(i + 1, j), x - i), blend(at(i, j + 1), at(i + 1, j + 1), x - i), y - j);
  };
}
for (const [name, n] of [
  ['tablones', 512],
  ['fresno', 192],
  ['curtido', 192],
]) {
  const board = name === 'tablones',
    hide = name === 'curtido';
  const slow = field(board ? 19 : 5, board ? 5 : 3),
    clump = field(19, 17),
    detail = field(board ? 146 : 49, board ? 21 : 8),
    pits = field(71, 73);
  const data = Buffer.alloc(3 * n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        grain = random() - 0.5;
      const i = floor(u * 16),
        b = u * 16 - i;
      const dx = b - 0.47 - 0.22 * sin(i * 74),
        dy = v - 0.48 - 0.32 * cos(i * 71);
      const knot = Math.exp(-dx * dx * 6 - dy * dy * 175);
      const a =
        u +
        0.027 * (slow(u, v) - 0.5) +
        0.003 * sin(v * tau * 2 + sin(u * tau * 4)) +
        (board ? dx * knot * 0.056 : 0.008 * clump(u, v));
      const fibre = 0.5 + 0.5 * sin(tau * (a * (board ? 131 : 27) + detail(a, v) * 0.41));
      let light = 0.66 + 0.24 * detail(a, v) + 0.13 * slow(u, v) + 0.085 * grain - 0.16 * fibre ** 6;
      if (board) {
        light *= (0.86 + 0.125 * sin(i * 27.3)) * (0.54 + 0.46 * Math.min(1, Math.min(v, 1 - v) * 7));
        light -= 0.34 * knot + 0.4 * (b < 0.047) + 0.13 * (b > 0.9);
        light += 0.116 * (b > 0.048 && b < 0.09);
      }
      if (hide) {
        const cell = pits(u + 0.014 * slow(u, v), v);
        light = 0.73 + 0.22 * clump(u, v) + 0.13 * grain + 0.091 * cell - 0.28 * Math.exp(-32 * cell * cell);
      }
      const rgb = board ? [173, 107, 68] : hide ? [255, 240, 229] : [251, 239, 216];
      for (let k = 0; k < 3; k++) data[(x + y * n) * 3 + k] = Math.min(255, Math.max(3, light * rgb[k]));
    }
  await sharp(data, { raw: { width: n, height: n, channels: 3 } })
    .webp({ quality: 91 })
    .toFile('textures/' + name + '06.webp');
}
// Tapiz de la primera expedición. Ciclo de ocho radios, nudos de hilo,
// pigmento desgastado en el eje del paso y flecos de urdimbre desiguales.
const w = 320,
  h = 512,
  threads = Buffer.alloc(w * h * 4),
  dye = field(8, 19),
  dust = field(40, 44);
const umber = [64, 33, 26],
  wine = [104, 46, 36],
  cream = [192, 144, 82],
  pine = [30, 54, 49];
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const a = Math.abs(x - w / 2),
      b = Math.abs(y - h / 2),
      m = Math.min(160 - a, 242 - b),
      r = Math.hypot(a, b),
      theta = Math.atan2(b, a);
    const end = b > 241,
      knot = Math.abs((a % 28) - 14) + Math.abs((b % 28) - 14);
    let c = wine;
    if (m < 37)
      c =
        m < 2 || m > 34 || Math.abs(m - 8) < 1.5 || Math.abs(m - 27) < 2
          ? cream
          : m < 7 || m > 28
            ? umber
            : knot < 7
              ? cream
              : pine;
    else {
      const star = 82 + 23 * Math.cos(8 * theta) + 6 * Math.cos(16 * theta);
      const cross = a + Math.abs(b - 153) * 1.3;
      if (r < star + 5)
        c = r > star ? umber : r > star - 5 || Math.abs(r - 38) < 3 || r < 9 ? cream : r > 35 ? pine : umber;
      else if (cross < 49) c = cross < 11 || cross > 42 ? cream : pine;
      else if (knot < 2.8) c = umber;
      if (r < 67 && r > 12 && Math.abs(Math.sin(8 * theta)) < 0.075) c = cream;
    }
    if (end) c = cream;
    const l =
      (0.76 +
        0.25 * dye(x / w, y / h) +
        0.2 * random() +
        0.055 * Math.cos(x * 3.14) +
        0.08 * Math.sin(y * 2.9 + x)) *
      (0.62 + 0.38 * Math.min(1, m / 31 + 0.42));
    for (let k = 0; k < 3; k++)
      threads[(y * w + x) * 4 + k] = Math.min(255, c[k] * l + 14 * dust(x / w, y / h));
    threads[(y * w + x) * 4 + 3] = end && (x % 5 < 2 || b > 251 + 4 * sin(floor(x / 5) * 391)) ? 0 : 255;
  }
await sharp(threads, { raw: { width: w, height: h, channels: 4 } })
  .webp({ quality: 86 })
  .toFile('textures/tejido06.webp');
