// Cada frente necesita seis metros de mampostería y al menos una boca abierta.
// Se da prioridad a perspectivas largas y se reservan los fondos de saco.
export const axes = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
export function fronts(w, b) {
  const sites = [],
    result = [];
  const free = (x, z) => w.grid[0][z * w.W + x] === 0;
  for (let x = b.x0 + 9; x < b.x0 + b.w - 6; x += 6)
    for (let z = b.y0 + 9; z < b.y0 + b.h - 6; z += 6) {
      if (!free(x, z) || w.pk.near(0, x - 2.9, z - 2.9, x + 2.9, z + 2.9).length) continue;
      const cl = w.cliffRect;
      if (cl && x <= cl.x1 + 4 && x >= cl.x0 - 4 && z <= cl.y1 + 4 && z >= cl.y0 - 4) continue;
      for (const [dx, dz] of axes) {
        const i = (z + 6 * dz) * w.W + x + 6 * dx;
        if (w.grid[0][i] !== 1 || !free(x - dx * 6, z - dz * 6)) continue;
        const span = +free(x - dx * 12, z - dz * 12) + +free(x - dx * 18, z - dz * 18);
        const alcove = !free(x + dz * 6, z - dx * 6) && !free(x - dz * 6, z + dx * 6);
        const hash = (Math.imul(x, 2654435761) ^ Math.imul(z, 19349663) ^ w.seed) >>> 0;
        sites.push({
          x,
          z,
          dx,
          dz,
          alcove,
          hash,
          sector: b.sector,
          score: span + (alcove ? 0.4 : 0) + hash / 4294967296,
        });
      }
    }
  for (const a of sites.sort((a, b) => b.score - a.score)) {
    if (result.some((p) => Math.hypot(a.x - p.x, a.z - p.z) < 31)) continue;
    result.push(a);
    if (result.length === 6) break;
  }
  return result;
}
