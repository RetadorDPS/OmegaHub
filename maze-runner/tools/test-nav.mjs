/* Misión 3 — rutas de las criaturas (A*, src/ai/nav.js) en el mundo
   ampliado (Node, sin navegador). Para varias semillas:
   1. Región 1: las rutas son IDÉNTICAS a las de la navegación anterior
      (modo legacy = el código de antes de M3, solo la Región 1), en 300
      pares de puntos al azar por semilla (superficie y subsuelo);
   2. expansión: con los portones abiertos hay ruta entre todos los
      sectores de superficie, desde El Área a cada uno y desde puntos al
      azar de cada sector a su centro;
   3. los portones cerrados cortan la ruta (y al abrirlos vuelve).
   Uso: node tools/test-nav.mjs */
import { World } from '../src/world.js';
import { Navigation } from '../src/ai/nav.js';
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fail++; };
for (const seed of [42, 7, 2026, 1234]) {
  const w = new World(seed), nav = new Navigation(w), old = new Navigation(w, { legacy: true });
  let rnd = seed; const r = () => ((rnd = (rnd * 1103515245 + 12345) >>> 0) / 4294967296);
  const R = w.r1;
  let same = 0, tried = 0;
  for (let k = 0; k < 300; k++) {
    const f = k % 4 === 3 ? 1 : 0;
    const pick = () => { for (;;) { const x = 3 + r() * (R.W - 6), y = 3 + r() * (R.H - 6); if (!w.isBlocked(f, Math.floor(x), Math.floor(y))) return [x, y]; } };
    const [x0, y0] = pick(), [x1, y1] = pick();
    const a = nav.find(f, x0, y0, x1, y1, { force: true }), b = old.find(f, x0, y0, x1, y1, { force: true });
    tried++; if (JSON.stringify(a) === JSON.stringify(b)) same++;
  }
  ok(same === tried, `semilla ${seed}: Región 1, rutas idénticas a las de antes ${same}/${tried}`);
  const free = (s) => { let best = null; for (let y = s.rect.y0; y < s.rect.y0 + s.rect.h; y += 2) for (let x = s.rect.x0; x < s.rect.x0 + s.rect.w; x += 2) { if (w.circleBlocked(s.floor, x + 0.5, y + 0.5, 0.6)) continue; const d = Math.hypot(x - s.center.x, y - s.center.y); if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d }; } return best; };
  const S = w.sectors.filter((s) => s.floor === 0);
  // el Portón de la Brecha: de un lado a otro (por sus puntos interiores), con poca búsqueda
  const brecha = w.gates.find((g) => g.id === 'r01-r02.brecha');
  const viaGate = () => { const A = brecha.inner.a, B = brecha.inner.b; return nav.find(0, A[0] * 6 + 3, A[1] * 6 + 3, B[0] * 6 + 3, B[1] * 6 + 3, { force: true, maxNodes: 40 }); };
  brecha.open = 0; nav.frame(); const closedShort = viaGate();
  for (const g of w.gates) if (g.kind !== 'sealed') g.open = 1;
  nav.frame(); const openShort = viaGate();
  ok(!closedShort && !!openShort, `semilla ${seed}: el Portón de la Brecha corta la ruta cerrado y la deja pasar abierto`);
  let pairs = 0, pairsOk = 0;
  for (const a of S) for (const b of S) { if (a === b) continue; pairs++; const pa = free(a), pb = free(b); if (nav.find(0, pa.x, pa.y, pb.x, pb.y, { force: true, maxNodes: 20000 })) pairsOk++; }
  let spawnOk = 0; for (const b of S) { const pb = free(b); if (nav.find(0, w.spawn.x, w.spawn.y, pb.x, pb.y, { force: true, maxNodes: 30000 })) spawnOk++; }
  let samp = 0, sampOk = 0;
  for (let k = 0; k < 400; k++) {
    const s = S[k % S.length], x = s.rect.x0 + r() * s.rect.w, y = s.rect.y0 + r() * s.rect.h;
    if (w.circleBlocked(0, x, y, 0.5)) continue;
    samp++; const pb = free(s); if (nav.find(0, x, y, pb.x, pb.y, { force: true, maxNodes: 20000 })) sampOk++;
  }
  ok(pairsOk === pairs && spawnOk === S.length && sampOk === samp, `semilla ${seed}: expansión — sector↔sector ${pairsOk}/${pairs}, desde El Área ${spawnOk}/${S.length}, puntos al azar→centro ${sampOk}/${samp}`);
}
console.log(fail ? `${fail} FALLOS` : 'OK — rutas de criaturas: Región 1 idéntica y expansión navegable');
process.exit(fail ? 1 : 0);
