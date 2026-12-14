// Un metro por celda, Y vertical en Three, z negativa hacia el norte.
// La misma planta alimenta albañilería, trayectos, colisiones y mapa.
export const rooms = [
  [-5, 4, 5, 12, 'Refugio de los hilanderos'],
  [-2, -16, 2, 6, 'Galería de las ánimas'],
  [-5, -20, 5, -12, 'Plaza del reloj'],
  [-15, -17, -4, -14],
  [4, -18, 14, -14],
  [-19, -20, -11, -11, 'Patio quebrado'],
  [-17, -26, -13, -19],
  [-21, -34, -10, -25, 'Cripta de las llaves'],
  [-25, -18, -18, -16],
  [-28, -21, -24, -14, 'Oratorio oculto'],
  [-12, -31, -6, -28],
  [-8, -29, -6, -18],
  [-7, -20, -4, -18],
  [11, -21, 20, -11, 'Jardín del aljibe'],
  [14, -26, 17, -20],
  [10, -35, 21, -25, 'Atrio de Nhal'],
  [13, -12, 16, 1],
  [9, -1, 14, 2],
  [8, 0, 11, 8],
  [4, 6, 9, 8],
  [-2, -37, 2, -18, 'Escalinata del bronce'],
  [-9, -52, 9, -35, 'Basílica de Urd'],
];
export const N = 72,
  X = 35,
  Z = 56;
const cells = new Uint8Array(N * N);
export const index = (x, z) => Math.floor(x) + X + (Math.floor(z) + Z) * N;
for (const [l, b, r, t] of rooms)
  for (let x = l; x < r; x++) for (let z = b; z < t; z++) cells[index(x, z)] = 1;
export const floor = (x, z) => !!cells[index(x, z)];
export const clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(h, n));
export const ground = (x, z) => clamp((-z - 24) / 10) * 1.6 * (Math.abs(x) < 4 || z <= -35 ? 1 : 0);
export const zone = (x, z) =>
  rooms.find(([l, b, r, t, name]) => name && x >= l && x < r && z >= b && z < t)?.[4] || 'Galerías';
export const lights = [
  // posición de llama, altura relativa, dirección de la ménsula
  [-1.73, -0.67, 1.54, 1, 0],
  [1.73, -11.4, 1.6, -1, 0],
  [1.72, 3.95, 1.73, -1, 0],
  [-4.7, 7, 1.62, 1, 0],
  [2.5, 11.7, 1.6, 0, -1],
  [-3, -19.7, 1.85, 0, 1],
  [4.7, -13.1, 1.7, -1, 0],
  [-9, -14.3, 1.65, 0, -1],
  [-16, -11.3, 1.58, 0, -1],
  [-18.7, -18.9, 1.6, 1, 0],
  [-16.7, -23.9, 1.6, 1, 0],
  [-20.72, -31, 1.8, 1, 0],
  [-10.3, -26.5, 1.62, -1, 0],
  [-7.7, -21.7, 1.59, 1, 0],
  [-27.7, -17.5, 1.56, 1, 0],
  [7.6, -17.72, 1.8, 0, 1],
  [18, -11.29, 1.78, 0, -1],
  [16.7, -23.4, 1.74, -1, 0],
  [10.27, -30, 1.8, 1, 0],
  [20.7, -30, 1.8, -1, 0],
  [13.3, -6, 1.56, 1, 0],
  [10, -0.72, 1.67, 0, 1],
  [8.29, 4.2, 1.7, 1, 0],
  [-1.72, -22.3, 1.7, 1, 0],
  [1.72, -30, 1.82, -1, 0],
  [-3.4, -35.28, 1.86, 0, -1],
  [3.4, -35.28, 1.86, 0, -1],
  ...[-1, 1].flatMap((s) => [
    [s * 8.7, -43, 2, -s, 0],
    [s * 3, -51.7, 2, 0, 1],
  ]),
];
export const arches = [
  [0, -12, 4, 0],
  [-15, -25, 4, 0],
  [11, -16, 4, 1],
  [0, -35, 4, 0],
  [0, -51, 6, 0],
  [15.5, -25, 3, 0],
];
export const props = [
  ['litera', -3, 11.29, 1.96, 0.79, 0.38],
  ['litera', 3, 11.29, 1.96, 0.79, 0.38],
  ['banco', 3.65, 5.34, 1.75, 1.65, 1.1],
  ['caja', -3.1, 9, 1.3, 0.96, 0.93],
  ['tinaja', 1.52, -5.7, 0.74, 0.74, 0.79],
  ['tinaja', 1.29, -6.49, 0.47, 0.47, 0.48],
  ['salto', -8, -15.5, 1, 3, 0.6],
  ['bajo', -21.1, -17, 1.4, 2, 1.18],
  ['trepa', -15, -21, 4, 1.34, 1.35],
  ['terraza', -7, -23, 2, 2, 1.08],
  ['tocón', -7, -24.6, 2, 1.2, 0.46],
  ['raíz', 14.5, -7.4, 3, 1, 0.54],
  ['sello', 0, -22.85, 4, 0.65, 4.3],
  ['tapiz', -23.55, -17, 0.3, 2, 2.9],
  ...[
    [-3, -14],
    [3, -14],
    [-3, -18],
    [3, -18],
    [-18, -14],
    [-12, -18.9],
    [-19.3, -28.5],
    [-11.75, -31.2],
    [11.5, -27.1],
    [19.1, -32.8],
    [-6, -38],
    [6, -38],
    [-6, -44],
    [6, -44],
    [-6, -49],
    [6, -49],
  ].map(([x, z], i) => [
    'pilar',
    x,
    z,
    1.1,
    1.1,
    i === 4 || i === 5 ? 1.64 : i > 9 ? 7.4 : i > 5 ? 4.1 : 3.4,
  ]),
  ...[
    [-18, -31.4],
    [-13, -28.5],
    [-13, -32.1],
  ].map(([x, z]) => ['tumba', x, z, 1.23, 2.5, 0.87]),
  ...[
    [12.5, -18.95],
    [18.3, -15.5],
    [12.28, -12.69],
  ].map(([x, z]) => ['árbol', x, z, 1.52, 1.52, 6]),
];
export const chests = [
  [-26, -18.4, 'Resina áurea'],
  [-15.7, -32.2, 'Llave de bronce'],
  [18, -33.5, 'Vial de luna'],
  [17.9, -19.5, 'Hierbas'],
  [-15, -13, 'Vendas'],
];
for (const [x, z] of chests) props.push(['cofre', x, z, 1.18, 0.78, 0.76]);
export const inside = (o, x, z, r = 0) =>
  Math.abs(o[1] - x) < o[3] / 2 + r && Math.abs(o[2] - z) < o[4] / 2 + r;
export const stepable = (k) => ['salto', 'trepa', 'terraza', 'tocón', 'raíz'].includes(k);
export function line(x, z, a, b, open, secret, solid = false, startY = 0, endY = 0) {
  const steps = Math.ceil(Math.hypot(a - x, b - z) * 4);
  for (let i = 1; i < steps; i++) {
    const u = x + ((a - x) * i) / steps,
      v = z + ((b - z) * i) / steps;
    if (
      !floor(u, v) ||
      (!open && Math.abs(u) < 2 && Math.abs(v + 22.85) < 0.36) ||
      (!secret && u < -23.45 && x >= -23.45)
    )
      return false;
    if (
      solid &&
      props.some(
        (o) =>
          o[5] > 1.05 &&
          !['sello', 'tapiz', 'bajo'].includes(o[0]) &&
          inside(o, u, v) &&
          ground(o[1], o[2]) + o[5] > 1.05 + startY + ((endY - startY) * i) / steps,
      )
    )
      return false;
  }
  return true;
}
