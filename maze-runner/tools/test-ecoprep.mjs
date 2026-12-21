/* EXP-01B §10 · Preparación del ecosistema vivo (para la EXP-02).
   node tools/test-ecoprep.mjs        (sólo Node, ~1 min)

   Comprueba en 10 semillas que la capa (src/ecoprep.js):
   · existe para todos los sectores de la expansión y, en la R3 y el piso 2,
     trae las 13 cosas del §10 (rondas, territorios, caza, descanso, guaridas,
     agua, huidas, emboscadas, enfrentamientos, aparición nocturna, comida,
     refugios de animales y red de minotauros);
   · es correcta: rutas continuas y cerradas, red de rondas conectada con las
     entradas, puntos sobre suelo del sector, huidas que acaban en una entrada
     (validateEcoPrep), refugios de animales donde un minotauro no cabe y
     estrechos de las rutas de minotauro bien medidos;
   · es determinista y NO cambia nada: el mundo es el mismo antes y después de
     construirla (rejilla, población, exploración, refugios, vestido), no se
     construye sola al crear el mundo y no está en la partida guardada;
   · mide lo que tarda.
   Además dibuja los mapas de la R3 y del piso 2 (semilla 42) en
   docs/exp01b/eco-*.png. */
import { writeFileSync, readFileSync } from 'node:fs';
import { World, T, DIL } from '../src/world.js';
import { buildEcoPrep, validateEcoPrep, MINOTAUR } from '../src/ecoprep.js';
import { drawSector } from './eco-map.mjs';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`  ${c ? '✓' : '✗'} ${msg} ${d !== undefined ? (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };
const hsh = (a) => { let x = 0; for (let i = 0; i < a.length; i++) x = (x * 31 + a[i]) | 0; return x; };
const js = (v) => hsh(new TextEncoder().encode(JSON.stringify(v)));
const fp = (w) => js({
  grid: [hsh(w.grid[0]), hsh(w.grid[1]), hsh(w.xl.grid[0]), hsh(w.xl.grid[1])],
  pop: [w.pop.encounters, w.pop.lairs, w.pop.stashes, w.pop.allSpawns()],
  ex: w.ex.pois.map((p) => [p.id, p.x, p.y]), ref: w.refugios.list.map((p) => [p.id, p.x, p.y]), vest: w.vestido.pois.map((p) => [p.id, p.x, p.y]),
  links: w.links.map((r) => [r.id, r.ok, r.cells]), gates: w.gates.length, xs: w.xspawns,
});
const CATS = ['territories', 'patrols', 'hunting', 'rest', 'lairs', 'water', 'escapes', 'ambush', 'clashes', 'night', 'feeding', 'animalRefuges'];
const SEEDS = [1, 2, 3, 7, 42, 99, 777, 1234, 2024, 31337];

const missing = [], invalid = [], times = [], tally = {};
let deterministic = true, untouched = true, lazy = true, refugeOk = true, pinchOk = true, nightOk = true, ambushOk = true, rescue = 0, routesR3 = 0, fitsR3 = 0, crouch = 0;
let hubsOk = true, toursOk = true;
for (const seed of SEEDS) {
  const w = new World(seed);
  if (w._ecoprep !== undefined) lazy = false;
  const before = fp(w);
  const E = w.ecoPrep();
  times.push(E.ms);
  if (fp(w) !== before) untouched = false;
  const E2 = buildEcoPrep(w, { T, DIL });
  const strip = (e) => JSON.stringify({ s: e.sectors, m: e.minotaur }, (k, v) => (k === 'ms' ? undefined : v instanceof Int16Array ? Array.from(v) : v));
  if (strip(E) !== strip(E2)) deterministic = false;
  if (Object.keys(E.sectors).length !== w.sectors.length) missing.push(`${seed}: faltan sectores`);
  invalid.push(...validateEcoPrep(E, w, T).map((m) => `${seed}: ${m}`));
  for (const [sid, S] of Object.entries(E.sectors)) {
    for (const k of [...CATS, 'patrolLinks']) tally[k] = (tally[k] || 0) + S[k].length;
    if (!/^r0[34]/.test(sid)) continue;
    for (const k of CATS) if (!S[k].length) missing.push(`${seed}:${sid}:${k}`);
    for (const q of S.animalRefuges) if (q.cover === 'estrecho' && E.clearAt(S.floor, q.ly * w.xl.lw + q.lx) >= MINOTAUR.r) refugeOk = false;
    for (const q of S.night) if (q.farFromSafe < 5 * DIL) nightOk = false;
    for (const a of S.ambush) if (a.cover !== 'existente' && Math.abs(a.facing[0]) + Math.abs(a.facing[1]) !== 1) ambushOk = false;
    for (const c of S.clashes) if (c.rescatable) rescue++;
    if (!E.minotaur.hubs[sid]) hubsOk = false;
  }
  for (const q of E.minotaur.routes) {
    if (/^r03|r03-r04/.test(q.link)) { routesR3++; if (q.fits) fitsR3++; }
    if (q.crouch) crouch++;
    // los estrechos son exactamente las celdas (fuera del propio paso) donde no cabe
    const LN = { collapsed: 1, locked: 1, door: 1, secret: 1, oneway: 1, shortcut: 1 };
    const r = w.links.find((l) => l.id === q.link), extra = new Set((r.cells || []).map(([x, y]) => `${x},${y}`));
    let n = 0;
    for (const part of q.cells) for (const [lx, ly] of part.cells) {
      if (LN[r.type] && extra.has(`${lx},${ly}`)) continue;
      const li = ly * w.xl.lw + lx;
      if (E.clearAt(part.f, li) < MINOTAUR.r || E.ceilAt(part.f, li) < MINOTAUR.ceil) n++;
    }
    if (n !== q.pinch.length) pinchOk = false;
  }
  const t3 = E.minotaur.tours.find((t) => t.region === 'r03');
  if (!t3 || t3.sectors.length !== 6) toursOk = false;
  // la partida guardada no lleva nada de esta capa
  if (seed === 42) {
    const src = readFileSync(new URL('../src/save.js', import.meta.url), 'utf8');
    ok(!/ecoPrep|_ecoprep|ecoprep/.test(src), 'la partida guardada no guarda nada de esta capa (se rehace con la semilla)');
    for (const sid of ['r03.s01', 'r03.s02', 'r03.s03', 'r03.s04', 'r03.s05', 'r03.s06', 'r04.s01']) writeFileSync(new URL(`../docs/exp01b/eco-${sid.replace('.', '-')}.png`, import.meta.url), drawSector(w, E, sid, T));
    const S = E.sectors['r04.s01'];
    console.log(`    piso 2 (semilla 42): ${S.patrols.length} rondas, ${S.territories.length} territorios, ${S.hunting.length} zonas de caza, ${S.clashes.length} enfrentamientos (${S.clashes.map((c) => `${c.a.spec}→${c.b.spec} ${c.estado}`).join(', ')}), ${S.water.length} agua (${S.water[0].kind}), ${S.night.length} zonas nocturnas`);
  }
}
ok(lazy, 'no se construye al crear el mundo (sólo cuando la EXP-02 la pida)');
ok(untouched, 'el mundo es idéntico antes y después (rejilla, población, exploración, refugios, vestido, pasos) — 10 semillas');
ok(deterministic, 'determinista: dos construcciones con la misma semilla dan lo mismo');
ok(!missing.length, 'todos los sectores; en la R3 y el piso 2, las 12 categorías por sector en las 10 semillas', missing.slice(0, 6));
ok(!invalid.length, 'rutas continuas y cerradas, red de rondas conectada con las entradas, puntos en suelo del sector, huidas hasta una entrada', invalid.slice(0, 6));
ok(refugeOk, `refugios de animales «estrechos»: un minotauro (radio ${MINOTAUR.r}) no cabe`);
ok(nightOk, 'zonas de aparición nocturna a 5 celdas (30 u) o más de refugios y entradas');
ok(ambushOk, 'cada emboscada mira a una celda de ronda vecina');
ok(rescue > 0, 'hay animales heridos que se podrán salvar', `${rescue} en 10 semillas`);
ok(hubsOk && toursOk, 'minotauros: un centro con holgura en cada sector de la R3 y del piso 2, y un recorrido por los 6 sectores de la R3');
ok(pinchOk, 'rutas de minotauro: los estrechos y techos bajos que se anotan son exactamente los que hay');
ok(routesR3 > 0 && fitsR3 / routesR3 >= 0.6, 'la mayoría de los pasos de la R3 los recorre un minotauro sin estrecharse', `${fitsR3}/${routesR3}; agachado en ${crouch} rutas (cavernas)`);
const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length), mx = Math.max(...times);
ok(mx < 1500, 'tiempo de construcción en Node', `media ${avg} ms, máx. ${mx} ms`);
console.log('    totales (10 semillas):', JSON.stringify(tally));
console.log(`\n${bad ? '❌' : '✅'} ${okN}/${okN + bad}`);
process.exit(bad ? 1 : 0);
