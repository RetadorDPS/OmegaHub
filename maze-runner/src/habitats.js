// Se ejecuta después de elegir los alfas. No consume el generador de ninguna
// de las dos poblaciones históricas, ni reasigna IDs, cofres o guaridas.
const territories = [
  ['r02.s02', 'zorro'],
  ['r02.s03', 'lince'],
  ['r02.s11', 'oso'],
  ['r02.s02','ciervo'], ['r02.s09','castor'], ['r02.s03','leopardo'],
  ['r03.s06','depredador'], ['r03.s02','ignarion'], ['r02.s08','ciguena'],
  ['r02.s11','ave-azul'], ['r02.s09','libelula'],
];
export function newcomers(w, spawns) {
  const result = [];
  for (const [sid, spec] of territories) {
    const s = w.sectorById.get(sid);
    if (!s?.rect || s.floor) continue;
    const r = s.rect;
    const occupied = [
      ...result,
      ...spawns.filter((a) => a.sid === sid),
      ...(w.xspawns[sid] || []),
      ...w.gates,
      ...w.pois,
      ...(w.ex?.pois || []),
      ...(w.ex?.hazards || []),
    ];
    let best = null,
      score = -Infinity;
    for (let y = r.y0 + 9; y < r.y0 + r.h - 6; y += 6)
      for (let x = r.x0 + 9; x < r.x0 + r.w - 6; x += 6) {
        const i = y * w.W + x;
        if (w.grid[0][i] !== 0 || w.regionAt(0, x, y) !== s.def.n || w.ex?.mask?.[0]?.[i]) continue;
        if (w.circleBlocked(0, x, y, 1.31) || w.pk?.near(0, x - 3, y - 3, x + 3, y + 3).length) continue;
        if (occupied.some((o) => Math.abs(o.x - x) < 10 && Math.hypot(o.x - x, o.y - y) < 9 + (o.r || 0)))
          continue;
        const exits = [6, -6, 6 * w.W, -6 * w.W].filter((d) => w.grid[0][i + d] === 0).length;
        if (!exits) continue;
        const fit =
          -Math.abs(exits - ({ zorro:3, lince:1, oso:2, ignarion:4, ciervo:3 }[spec] || 2)) +
          ((Math.imul(x, 190734863) ^ Math.imul(y, 39149023) ^ w.seed) >>> 0) / 4294967296;
        if (fit > score) {
          best = { id: sid + '.wild.' + spec, spec, x, y, sid, floor: 0 };
          score = fit;
        }
      }
    if (best) result.push(best);
  }
  return result;
}
