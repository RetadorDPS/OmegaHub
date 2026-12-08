/* M4.2: pruebas de las tres ranuras de guardado y de la migración de la
   partida antigua (mazerunner.run.v1). Se ejecuta en Node con un
   localStorage en memoria: node tools/test-slots.mjs */
const mem = new Map();
let failNext = 0; // simula escrituras que fallan (memoria llena / corte)
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (failNext > 0) { failNext--; throw new Error('QuotaExceededError'); } mem.set(k, String(v)); },
  removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
const S = await import('../src/save.js');
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };
const run = (name, extra = {}) => JSON.stringify({ format: 1, seed: 1234, runName: name, difficulty: 'normal', savedAt: Date.now(), summary: { day: 3, level: 4 }, player: { x: 10, y: 20, stamina: 50, inv: [{ type: 'medkit', n: 2 }] }, game: { time: 500 }, ...extra });

console.log('1) migración de la partida antigua');
const legacy = run('Hermano');
mem.set('mazerunner.run.v1', legacy);
const m1 = S.migrateLegacy();
ok(m1.to === 1, 'la partida antigua va a la ranura 1');
ok(mem.get('mazerunner.slot.1') === legacy, 'la ranura 1 es idéntica byte a byte');
ok(mem.get('mazerunner.run.v1.backup') === legacy, 'hay copia de seguridad intacta');
ok(mem.get('mazerunner.run.v1') === legacy, 'la clave antigua no se toca');
ok(m1.sum === S.checksum(legacy), 'la huella de la migración coincide');
ok(S.getActiveSlot() === 1, 'la ranura activa pasa a ser la 1');

console.log('2) idempotencia');
mem.set('mazerunner.slot.1', run('Hermano', { savedAt: 99 }));
const before = mem.get('mazerunner.slot.1');
const m2 = S.migrateLegacy();
ok(m2.at === m1.at && mem.get('mazerunner.slot.1') === before, 'migrar otra vez no cambia nada ni pisa la ranura');
ok([...mem.keys()].filter((k) => k.startsWith('mazerunner.slot.') && !k.endsWith('.meta') && !k.endsWith('.prev')).length === 1, 'no se crean ranuras de más');

console.log('3) no sobrescribe ranuras ocupadas');
mem.clear();
mem.set('mazerunner.run.v1', legacy);
mem.set('mazerunner.slot.1', run('Otro'));
const m3 = S.migrateLegacy();
ok(m3.to === 2 && JSON.parse(mem.get('mazerunner.slot.1')).runName === 'Otro', 'con la 1 ocupada va a la 2 y la 1 queda intacta');
mem.clear();
mem.set('mazerunner.run.v1', legacy);
for (const n of [1, 2, 3]) mem.set(`mazerunner.slot.${n}`, run('R' + n));
const m4 = S.migrateLegacy();
ok(m4.to === null && mem.get('mazerunner.run.v1.backup') === legacy, 'con las tres llenas no pisa nada y deja la copia de seguridad');
ok([1, 2, 3].every((n) => JSON.parse(mem.get(`mazerunner.slot.${n}`)).runName === 'R' + n), 'las tres ranuras siguen iguales');

console.log('4) ranuras independientes');
mem.clear();
S.migrateLegacy();
for (const n of [1, 2, 3]) { S.setActiveSlot(n); localStorage.setItem(`mazerunner.slot.${n}`, run('J' + n, { savedAt: 1000 + n })); }
S.setActiveSlot(2);
ok(S.loadRunData().runName === 'J2', 'loadRunData lee la ranura activa');
S.clearRun();
ok(!S.loadSlot(2) && S.loadSlot(1).runName === 'J1' && S.loadSlot(3).runName === 'J3', 'borrar la 2 no toca la 1 ni la 3');
ok(S.mostRecentSlot() === 3, '«Continuar» elige la guardada más reciente');
const L = S.listSlots();
ok(L.length === 3 && L[1].empty && L[0].summary.runName === 'J1' && L[0].summary.level === 4, 'listSlots da el resumen de cada ranura');
ok(!S.setActiveSlot(4) && !S.loadSlot(0) && !S.deleteSlot(7), 'números de ranura no válidos se rechazan');

console.log('5) escritura interrumpida');
S.setActiveSlot(1);
const good = mem.get('mazerunner.slot.1');
mem.set('mazerunner.slot.1.prev', good);
mem.set('mazerunner.slot.1', '{"seed":1234,"player":{"x":1'); // escritura cortada a medias
ok(S.loadSlot(1)?.runName === 'J1', 'si la principal está dañada se recupera la copia anterior');
mem.set('mazerunner.slot.1', good);
mem.delete('mazerunner.slot.1.prev');
failNext = 2; // la copia .prev y la principal fallan; se reintenta
S.markDeathInSave(); // escribe con las dos primeras escrituras fallando
failNext = 0;
ok(S.loadSlot(1)?.reviveOnLoad === true, 'con memoria llena se libera la copia anterior y se reintenta');
const now = mem.get('mazerunner.slot.1');
failNext = 99; S.markDeathInSave(); failNext = 0;
ok(mem.get('mazerunner.slot.1') === now, 'si no se puede escribir nada, la partida anterior queda intacta');
ok(S.saveRun(null) === false, 'saveRun sin partida no escribe');

console.log('6) cooperativo separado');
mem.set('mazerunner.coop.session', '{"room":"x"}');
S.deleteSlot(1); S.deleteSlot(2); S.deleteSlot(3);
ok(mem.get('mazerunner.coop.session') === '{"room":"x"}', 'borrar ranuras no toca datos del cooperativo');
ok(S.listSlots().every((s) => s.empty), 'los datos del cooperativo no aparecen como ranuras');

console.log(`\n${pass} correctas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
