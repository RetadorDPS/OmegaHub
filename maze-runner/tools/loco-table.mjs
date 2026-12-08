/* M4.1 — tabla de equilibrio de la resistencia por nivel (sale de los
   mismos parámetros que usa el juego: src/locomotion.js y src/rpg.js).
   Uso: node tools/loco-table.mjs [--md]   */
import { balanceRow, LOCO } from '../src/locomotion.js';
import { xpForLevel, MAX_LEVEL } from '../src/rpg.js';

const md = process.argv.includes('--md');
const f1 = (v) => v.toFixed(1);
const rows = [];
let prev = null, prevInc = Infinity, mono = true, dimin = true;
for (let L = 1; L <= MAX_LEVEL; L++) {
  const r = balanceRow(L);
  if (prev) {
    const inc = r.max - prev.max;
    if (!(inc > 0)) mono = false;
    if (inc > prevInc + 1e-9) dimin = false;
    prevInc = inc;
  }
  prev = r;
  rows.push([L, xpForLevel(L), f1(r.max), f1(r.regenIdle), f1(r.regenWalk), r.trotDrain.toFixed(2), r.sprintDrain.toFixed(2),
    f1(r.sprintTime), f1(r.trotTime), f1(r.recoverIdle), f1(r.fullIdle), f1(r.fullWalk)]);
}
const head = ['Nivel', 'XP total', 'Máx.', 'Recup. quieto/s', 'Recup. andando/s', 'Gasto trote/s', 'Gasto carrera/s',
  'Carrera hasta agotar (s)', 'Trote hasta agotar (s)', 'Volver a correr (30 %) quieto (s)', 'Lleno quieto (s)', 'Lleno andando (s)'];
if (md) {
  console.log('| ' + head.join(' | ') + ' |');
  console.log('|' + head.map(() => '---').join('|') + '|');
  for (const r of rows) console.log('| ' + r.join(' | ') + ' |');
} else {
  console.log(head.join('\t'));
  for (const r of rows) console.log(r.join('\t'));
}
console.log(`\nFórmula: máx = ${LOCO.stamina.base} × (1 + ${LOCO.stamina.gain} × (L−1)/(L−1+${LOCO.stamina.half}))`);
console.log(`Monótona: ${mono ? 'sí' : 'NO'} · incrementos decrecientes: ${dimin ? 'sí' : 'NO'}`);
if (!mono || !dimin) process.exit(1);
