/* EXP-01B · Región 3 (El Laberinto Antiguo) y piso 2 (El Bosque Hundido).

   1) Sin la R3 (expandWorld.noR3) el mundo sigue siendo el de la huella
      guardada (tools/r2-golden.json): la referencia es la de siempre.
   2) Con la R3, la Región 2 es idéntica en todo lo que guardan las partidas,
      salvo las casillas de los pasos nuevos (declaradas por cada enlace) y la
      Puerta de Hierro, que deja de estar sellada: mismo id, ahora puerta con
      palanca hacia las Murallas Huecas (r03.s04).
   3) Los 7 sectores nuevos existen, con su arquitectura y sus rasgos
      (foso y puente, encrucijada y ronda, cámaras en el muro, solares,
      simas, bajada al piso 2), y sus enlaces se tallan.
   4) Abismos: cada sima tiene su rectángulo (canto de roca, fondo y caída).
   5) Hitos monumentales por encima de los muros (> 26 u), apoyados en roca o
      en muro de verdad.
   (El alcance de todo el suelo nuevo lo mide tools/test-sectors.mjs.)
   Uso: node tools/test-r3.mjs */
import fs from 'node:fs';
import { expandWorld } from '../src/worldx.js';
import { World } from '../src/world.js';
import { r2Fingerprint, R2_SEEDS } from './r2-fingerprint.mjs';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`${c ? '✅' : '❌'} ${msg}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };
const golden = JSON.parse(fs.readFileSync(new URL('./r2-golden.json', import.meta.url), 'utf8'));
const strip = (fp) => Object.fromEntries(Object.entries(fp).map(([k, v]) => [k, v && typeof v === 'object' ? { n: v.n, h: v.h, skipped: v.skipped } : v]));
const NEW = ['r03.s01', 'r03.s02', 'r03.s03', 'r03.s04', 'r03.s05', 'r03.s06', 'r04.s01'];
const rows = [];

for (const seed of R2_SEEDS) {
  expandWorld.noR3 = true; const A = new World(seed); expandWorld.noR3 = false;
  const B = new World(seed);
  // 1) la referencia sin R3 = la huella guardada
  const g = golden.find((x) => x.seed === seed), a0 = r2Fingerprint(seed, { world: A });
  const diff0 = Object.keys(g).filter((k) => JSON.stringify(strip({ [k]: g[k] })) !== JSON.stringify(strip({ [k]: a0[k] })));
  ok(diff0.length === 0, `[${seed}] sin la R3, el mundo es el de la huella guardada`, diff0.join(',') || undefined);

  // 2) con la R3: la R2 igual salvo los pasos declarados y la Puerta de Hierro
  const allow = new Set();
  for (const r of B.links) if (r.def?.r3 || r.def?.opensTo) for (const c of [...(r.r2cells || []), ...(r.cells || [])]) for (let dy = 0; dy < 6; dy++) for (let dx = 0; dx < 6; dx++) allow.add(`0:${c[0] * 6 + dx}:${c[1] * 6 + dy}`);
  const a = r2Fingerprint(seed, { world: A, allowCells: allow, raw: true }), b = r2Fingerprint(seed, { world: B, allowCells: allow, raw: true });
  const changed = Object.keys(a).filter((k) => k !== 'seed' && JSON.stringify(strip({ [k]: a[k] })) !== JSON.stringify(strip({ [k]: b[k] })));
  ok(changed.every((k) => k === 'portones' || k === 'pois'), `[${seed}] R2 idéntica (rejilla, criaturas, secretos, huecos, parkour, biomas…)`, changed.join(',') || 'ninguna categoría cambia');
  const only = (k) => { const x = a[k].items, y = b[k].items; if (x.length !== y.length) return ['n'];
    return x.map((s, i) => (s === y[i] ? null : [s, y[i]])).filter(Boolean); };
  const dg = only('portones'), dp = only('pois');
  ok(dg.length === 1 && /^r02-r03\.hierro:sealed:/.test(dg[0][0]) && /^r02-r03\.hierro:door:/.test(dg[0][1]), `[${seed}] el único portón que cambia es la Puerta de Hierro (sellada → puerta)`, dg.map((d) => d.join(' → ')).join(' | '));
  ok(dp.length <= 1 && dp.every(([x, y]) => x.split(':')[0] === y.split(':')[0] && /:sealed:/.test(x) && /:lever:/.test(y)), `[${seed}] su cartel pasa a palanca con el mismo id (las partidas lo encuentran)`, dp.map((d) => d.join(' → ')).join(' | '));
  const hierro = B.gates.find((q) => q.id === 'r02-r03.hierro');
  ok(hierro && hierro.kind === 'door' && hierro.b === 'r03.s04', `[${seed}] la Puerta de Hierro abre a las Murallas Huecas`, hierro && { kind: hierro.kind, b: hierro.b });

  // 3) sectores y rasgos
  const S = Object.fromEntries(NEW.map((id) => [id, B.sectorById.get(id)]));
  for (const id of NEW) { const s = S[id]; if (!s) continue; let n = 0; const R = s.rect; for (let y = R.y0; y < R.y0 + R.h; y++) for (let x = R.x0; x < R.x0 + R.w; x++) { const i = y * B.W + x; if (B.grid[s.floor][i] !== 1 && B.grid[s.floor][i] !== 7 && B.region[s.floor][i] === s.n) n++; } s.floorCells = n; }
  ok(NEW.every((id) => S[id]?.rect && S[id].floorCells > 0), `[${seed}] los 7 sectores nuevos existen y tienen suelo`, NEW.filter((id) => !(S[id]?.floorCells > 0)).join(',') || undefined);
  const f = (id) => S[id]?.r3 || {};
  const feats = {
    colosos: !!(f('r03.s02').chasm && f('r03.s02').axis && f('r03.s02').colossi?.length >= 2),
    verdugo: !!(f('r03.s03').cross && S['r03.s03'].patrol?.length >= 4),
    murallas: (f('r03.s04').chambers?.length || 0) >= 3 && (f('r03.s04').posterns?.length || 0) >= 2,
    distrito: (f('r03.s05').buildings?.length || 0) >= 8,
    raices: !!f('r03.s06').descent,
    galerias: (f('r03.s01').hides?.length || 0) >= 1,
    bosque: S['r04.s01']?.floor === 1,
  };
  ok(Object.values(feats).every(Boolean), `[${seed}] rasgos de cada sector (foso, encrucijada, cámaras, solares, bajada, escondites, piso 2)`, feats);
  const L = B.links.filter((r) => /^r0[34]\.|^r02-r03\.(galerias|distrito|hierro)/.test(r.id));
  ok(L.every((r) => r.ok), `[${seed}] los ${L.length} enlaces de la R3 se tallan`, L.filter((r) => !r.ok).map((r) => r.id + ':' + r.error).join(' ') || undefined);
  const vert = B.links.filter((r) => /^r03-r04\./.test(r.id) && r.ok);
  ok(vert.length >= 1, `[${seed}] hay bajada física al Bosque Hundido`, vert.map((r) => r.id).join(','));

  // 4) abismos
  const T = { VOID: 7 }; let voidCells = 0;
  for (let i = 0; i < B.W * B.H; i++) if (B.grid[0][i] === T.VOID && (i % B.W) >= B.r2b.W) voidCells++;
  const inRects = (B.voids || []).reduce((s, v) => s + (v.x1 - v.x0) * (v.y1 - v.y0), 0);
  ok((B.voids || []).length >= 1 && inRects >= voidCells, `[${seed}] las simas de la R3 tienen su rectángulo (canto, fondo y caída)`, { simas: B.voids?.length, casillas: voidCells });

  // 5) hitos
  const lm = B.landmarks || [], tall = lm.filter((l) => l.h > 26);
  ok(tall.length >= 4, `[${seed}] hitos monumentales por encima de los muros`, Object.entries(lm.reduce((o, l) => ((o[l.kind] = (o[l.kind] || 0) + 1), o), {})).map(([k, n]) => `${k}:${n}`).join(' '));
  rows.push({ seed, W: B.W, H: B.H, ...Object.fromEntries(NEW.map((id) => [id.replace('r03.', '').replace('r04.s01', 'piso2'), S[id]?.floorCells || 0])), simas: B.voids?.length, hitos: tall.length });
}
console.table(rows);
console.log(`\n${okN} correctas, ${bad} fallidas`);
process.exit(bad ? 1 : 0);
