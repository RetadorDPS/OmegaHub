// Territorio 1. La talla de laberinto vuelve a abrir siempre los centros impares
// al reordenar un sector. Los apoyos se quedan DENTRO de esas islas de 6 × 6.
// Los añadimos al final para no desplazar ni una referencia de cofre o refugio.
export function supports(layer, PK) {
  const w = layer.w;
  for (const b of w.blocks || []) {
    const sid = b.sector;
    if (sid !== 1 && sid !== 2) continue;
    const stone = sid === 1,
      seen = [];
    for (let z = b.y0 + 6; z < b.y0 + b.h - 6; z += 12) {
      for (let x = b.x0 + 6; x < b.x0 + b.w - 6; x += 12) {
        if (seen.length >= 6) break;
        const cl = w.cliffRect;
        if (cl && x <= cl.x1 && x + 6 >= cl.x0 && z <= cl.y1 && z + 6 >= cl.y0) continue;
        const salt = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ w.seed) >>> 0;
        if (salt % 5 !== 2 || seen.some(([a, c]) => Math.hypot(a - x, c - z) < 23)) continue;
        if (!layer._rectOk(0, x + 0.1, z + 0.1, x + 5.9, z + 5.9, sid)) continue;
        if (w.doors.some((d) => Math.hypot(d.x - x, d.y - z) < 13)) continue;
        const site = layer._site(
          stone ? 'dovela_caida' : 'tuberia_rota',
          0,
          x + 3,
          z + 3,
          sid,
          stone ? 'ruinas' : 'fortaleza',
        );
        const across = !!(salt & 64);
        const rect = (a, c, l, d, h, style, k) =>
          layer._add({
            site: site.id,
            b: site.b,
            f: 0,
            k,
            style,
            h,
            climb: 0,
            x0: x + (across ? a : c),
            y0: z + (across ? c : a),
            x1: x + (across ? a + l : c + d),
            y1: z + (across ? c + d : a + l),
          });
        // Las dos salidas laterales dejan sitio para esquivar sin saltar.
        rect(0.73, 2.44, 3.04, 0.81, 0.81, stone ? 'column' : 'conduit', PK.LOW);
        rect(3.77, 2.36, 1.05, 1.02, 1.09, stone ? 'stone' : 'plank', PK.LOW);
        rect(3.77, 3.4, 1.1, 0.88, 0.38, stone ? 'stone' : 'plank', PK.STONE);
        seen.push([x, z]);
      }
    }
  }
  if (w.art053) terraces(layer, PK);
}
// Huellas de la segunda ocupación. Coordenadas relativas al centro estable
// de la celda. La última columna describe la altura libre bajo el derrumbe.
export const remains = [
  null,
  ['atrio', 'ruinas', [[0, 0, 3.35, 1.9, 1.05, 'slab', 2.08]]],
  [
    'estacion',
    'fortaleza',
    [
      [-1, 0, 1.2, 2.4, 0.74, 'plank'],
      [0.47, 0.34, 1.65, 1.63, 2.32, 'tower'],
    ],
  ],
  [
    'raiz',
    'bosque',
    [
      [0, 0.46, 3.23, 1.4, 1.04, 'trunk', 2.14],
      [-0.93, -0.7, 1.19, 0.66, 0.55, 'roots'],
    ],
  ],
  [
    'tribuna',
    'ruinas',
    [
      [0, -0.97, 2.91, 0.78, 0.62, 'stone'],
      [-0.24, -0.02, 2.38, 1.1, 1.28, 'ruinwall'],
      [-0.58, 1.14, 1.7, 1.21, 2.4, 'brokenwall'],
    ],
  ],
  [
    'campanario',
    'ruinas',
    [
      [0.58, -0.3, 1.91, 2.52, 2.98, 'ruinwall'],
      [-0.95, 0.38, 1.15, 1.21, 1.05, 'column'],
    ],
  ],
  ['rastrillo', 'fortaleza', [[0.08, 0, 3.55, 1.29, 1.09, 'portcullis', 2.96]]],
  [
    'arrecife',
    'cuevas',
    [
      [0, 0, 2.84, 2.3, 1.97, 'rockface'],
      [1.04, -1.47, 0.89, 0.67, 0.87, 'rock'],
    ],
  ],
  [
    'meridiana',
    'ruinas',
    [
      [-0.45, 0.64, 2.33, 1.7, 3.16, 'brokenwall'],
      [0.31, -0.93, 2.92, 1.29, 1.31, 'ruinwall'],
    ],
  ],
];
function terraces(L, PK) {
  const w = L.w;
  for (const b of w.blocks || []) {
    const sid = b.sector;
    if (!remains[sid]) continue;
    const [name, biome, pieces] = remains[sid],
      sites = [];
    for (let z = b.y0 + 9; z < b.y0 + b.h - 6; z += 12)
      for (let x = b.x0 + 9; x < b.x0 + b.w - 6; x += 12) {
        const cl = w.cliffRect;
        if (cl && x <= cl.x1 + 4 && x >= cl.x0 - 4 && z <= cl.y1 + 4 && z >= cl.y0 - 4) continue;
        if (
          !L._rectOk(0, x - 2.95, z - 2.95, x + 2.95, z + 2.95, sid) ||
          w.doors.some((d) => Math.hypot(d.x - x, d.y - z) < 16)
        )
          continue;
        const hash = (Math.imul(x, 0x92734237) ^ Math.imul(z, 0x3f11237) ^ w.seed) >>> 0;
        sites.push({ x, z, hash });
      }
    const chosen = [];
    for (const { x, z, hash } of sites.sort((a, b) => a.hash - b.hash)) {
      if (chosen.some((p) => Math.hypot(x - p.x, z - p.y) < 29)) continue;
      const site = L._site(name, 0, x, z, sid, biome);
      chosen.push(site);
      for (const [a, c, l, d, h, style, top] of pieces) {
        const [dx, dz, width, depth] = hash & 1 ? [a, c, l, d] : [c, a, d, l];
        const u = x + dx * (hash & 8 ? 1 : -1),
          v = z + dz * (hash & 16 ? 1 : -1);
        const feature = L._add({
          site: site.id,
          b: biome,
          f: 0,
          k: top ? PK.CRAWL : h > 1.1 ? PK.PLAT : PK.LOW,
          style,
          h,
          top,
          climb: h > 1.8 ? 15 : 0,
          x0: u - width / 2,
          x1: u + width / 2,
          y0: v - depth / 2,
          y1: v + depth / 2,
        });
        // Los pies del vano pertenecen a la misma huella. No generan ID,
        // superficies de aterrizaje ni acciones de trepa independientes.
        if (top) {
          const { x0, x1, y0, y1 } = feature;
          const thickness = 0.35;
          feature.piers = width > depth
            ? [{ x0, x1: x0 + thickness, y0, y1 }, { x0: x1 - thickness, x1, y0, y1 }]
            : [{ x0, x1, y0, y1: y0 + thickness }, { x0, x1, y0: y1 - thickness, y1 }];
        }
      }
      if (chosen.length >= 6) break;
    }
  }
}
