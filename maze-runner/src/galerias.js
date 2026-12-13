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
}
