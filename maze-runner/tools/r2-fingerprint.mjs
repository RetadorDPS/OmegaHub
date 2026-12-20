/* EXP-01B · Huella de la Región 2 (Las Ruinas Exteriores) tal como la guardan
   las partidas: todo lo que tiene identificador estable y estado persistente
   (portones, cofres, restos, vetas, salas secretas, espacios interiores,
   criaturas, guaridas, alijos) y la rejilla lógica y física de sus sectores.

   Sirve para demostrar que añadir regiones nuevas (EXP-01B) no mueve nada de
   lo que ya existía. La rejilla se compara por sector y por piso; las celdas
   del borde que abren los enlaces nuevos se declaran aparte (`allow`).

   Uso: node tools/r2-fingerprint.mjs [--write]   (escribe tools/r2-golden.json)
        import { r2Fingerprint } … para comparar desde las pruebas. */
import fs from 'node:fs';
import { World } from '../src/world.js';

function fnv(h, v) { v = v | 0; for (let k = 0; k < 4; k++) { h ^= (v >>> (k * 8)) & 0xff; h = Math.imul(h, 16777619); } return h >>> 0; }
function fnvStr(h, s) { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) & 0xff; h = Math.imul(h, 16777619); } return h >>> 0; }
const r = (v) => Math.round((v || 0) * 10);
const isR2 = (sid) => typeof sid === 'string' && sid.startsWith('r02');

/** Categorías de la huella. `allowCells` (Set de "f:x:y" físicas) se salta en la rejilla. */
export function r2Fingerprint(seed, { allowCells = null, world = null, raw = false } = {}) {
  const w = world || new World(seed);
  const out = {};
  const cat = (name, items) => { let h = 2166136261; for (const it of items) h = fnvStr(h, it + '|'); out[name] = { n: items.length, h: h.toString(16), ...(raw ? { items } : {}) }; };
  const r2s = w.sectors.filter((s) => isR2(s.id));
  cat('sectores', r2s.map((s) => `${s.id}:${JSON.stringify(s.lrect)}:${s.floor}`));
  // rejilla física de cada sector de la R2 (su rectángulo), por piso
  let h = 2166136261, skipped = 0;
  for (const s of r2s) {
    const f = s.floor, R = s.rect;
    for (let y = R.y0; y < R.y0 + R.h; y++) for (let x = R.x0; x < R.x0 + R.w; x++) {
      if (allowCells?.has(`${f}:${x}:${y}`)) { skipped++; continue; }
      const i = y * w.W + x;
      h = fnv(h, w.grid[f][i]); h = fnv(h, w.region[f][i]); h = fnv(h, w.wallH[f][i]);
      // el índice de portón (1000 + posición en w.gates) depende de cuántos portones haya antes: se guarda su id
      const di = w.doorIdx[f][i]; h = fnvStr(h, di >= 1000 ? 'g:' + (w.gates[di - 1000]?.id ?? '?') : String(di));
    }
  }
  out.rejilla = { h: h.toString(16), skipped };
  cat('portones', (w.gates || []).filter((g) => isR2(g.a) || isR2(g.b) || isR2(g.id)).map((g) => `${g.id}:${g.kind}:${g.lx}:${g.ly}:${g.axis}`));
  cat('pois', (w.pois || []).filter((p) => isR2(p.sid)).map((p) => `${p.id}:${p.kind}:${r(p.x)}:${r(p.y)}:${p.floor}`));
  cat('ex.pois', (w.ex?.pois || []).filter((p) => isR2(p.sid)).map((p) => `${p.id}:${p.kind}:${r(p.x)}:${r(p.y)}:${p.floor}`));
  cat('ex.secretos', (w.ex?.secrets || []).filter((p) => isR2(p.sid)).map((p) => `${p.id}:${p.kind}:${(p.door || []).join(',')}:${p.floor}`));
  cat('ex.peligros', (w.ex?.hazards || []).filter((p) => isR2(p.sid)).map((p) => `${p.id}:${p.kind}:${r(p.x)}:${r(p.y)}`));
  cat('huecos', (w.hollows?.list || []).filter((p) => isR2(p.sid)).map((p) => `${p.id}:${p.cls}:${JSON.stringify(p.cells)}:${JSON.stringify(p.doors)}`));
  const xs = []; for (const [sid, list] of Object.entries(w.xspawns || {})) if (isR2(sid)) for (const sp of list) xs.push(`${sp.id}:${r(sp.x)}:${r(sp.y)}:${sp.floor}:${sp.variant || ''}`);
  cat('criaturas.sector', xs);
  cat('criaturas.especies', (w.pop?.allSpawns?.() || []).filter((sp) => isR2(sp.sid)).map((sp) => `${sp.id}:${sp.spec}:${r(sp.x)}:${r(sp.y)}:${sp.floor}`));
  cat('guaridas', Object.values(w.pop?.lairs || {}).flat().filter((q) => q && isR2(q.sid)).map((q) => `${q.id}:${r(q.x)}:${r(q.y)}`));
  cat('alijos', Object.values(w.pop?.stashes || {}).flat().filter((q) => q && isR2(q.sid)).map((q) => `${q.id}:${r(q.x)}:${r(q.y)}`));
  const secAt = (f, x, y) => w.sectorByN?.get(w.region[f]?.[Math.floor(y) * w.W + Math.floor(x)])?.id;
  cat('parkour', (w.pk?.feats || []).filter((q) => q && isR2(secAt(q.f ?? 0, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2))).map((q) => `${q.id ?? ''}:${q.k}:${r(q.x0)}:${r(q.y0)}:${r(q.x1)}:${r(q.y1)}:${r(q.h)}`));
  cat('biomas.obstaculos', (() => { const a = [], B = w.bio; if (!B?.chunk) return a; const CHs = 32; for (const s of r2s) { const R = s.rect, f = s.floor; for (let iy = Math.floor(R.y0 / CHs); iy <= Math.floor((R.y0 + R.h - 1) / CHs); iy++) for (let ix = Math.floor(R.x0 / CHs); ix <= Math.floor((R.x0 + R.w - 1) / CHs); ix++) for (const b of B.chunk(f, ix, iy).blockers) if (b.x >= R.x0 && b.y >= R.y0 && b.x < R.x0 + R.w && b.y < R.y0 + R.h) a.push(`${f}:${r(b.x)}:${r(b.y)}:${r(b.r)}`); } return [...new Set(a)].sort(); })());
  return { seed, ...out };
}

export const R2_SEEDS = [1, 7, 42, 1234, 99991, 0xC0FFEE, 2026, 31337];

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = R2_SEEDS.map((s) => r2Fingerprint(s));
  if (process.argv.includes('--write')) {
    fs.writeFileSync(new URL('./r2-golden.json', import.meta.url), JSON.stringify(res, null, 1) + '\n');
    console.log('escrito tools/r2-golden.json');
  }
  for (const x of res) console.log(x.seed, Object.entries(x).filter(([k]) => k !== 'seed').map(([k, v]) => `${k}:${v.n ?? ''}`).join(' '));
}
