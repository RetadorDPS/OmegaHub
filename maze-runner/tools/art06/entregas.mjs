import { Game } from '../../src/game.js';
import { Camp } from '../../src/camp.js';
import { restoreRun, loadRunData, saveRun } from '../../src/save.js';
import { clearDockHint, tickDelivery, nearby, collect, dispatch, ports } from '../../src/suministros06.js';
import assert from 'node:assert/strict';
const data = new Map();
let fail = false;
globalThis.localStorage = {
  getItem: (k) => data.get(k) || null,
  setItem: (k, v) => {
    if (fail) throw Error('cuota');
    data.set(k, v);
  },
  removeItem: (k) => data.delete(k),
};
function start() {
  const world = { spawn: { x: 0, y: 0 }, seed: 4242, regionAt: () => 0, circleBlocked: () => false };
  const camp = new Camp(world);
  const game = Object.assign(Object.create(Game.prototype), {
    world,
    camp,
    _spawnPalidos: null,
    state: 'play',
    player: { x: 0, y: 0.6, health: 100, stamina: 100, inv: [], floor: 0 },
    items: [],
    grievers: [],
    time: 0,
    seed: 4242,
    visited: new Set(),
    dayCount: 0,
    cycleT: 30,
    audio: { pickup() {}, rumble() {} },
    toast() {},
    saveNow() {
      return saveRun(this, 'prueba');
    },
  });
  return game;
}
const g = start(),
  c = g.camp,
  p = g.player;
assert.deepEqual(
  ports(c)
    .map((t) => t.vendor)
    .sort(),
  ['brann', 'mara', 'silas', 'teo'],
);
for (const mode of ['_coopRun', '_expRun', '_trialRun']) assert.equal(dispatch({ ...g, [mode]: true }), null);
c.update(0.01, g);
assert.equal(c.delivery, null);
g.cycleT = 31;
p.y = -1;
c.update(0.01, g);
assert.equal(c.supplyT, 9);
assert.match(clearDockHint(c, p), /plataforma/);
assert.ok(!g.world.supplyDock);
p.y = 0.6;
c.update(0.05, g);
assert.ok(g.world.supplyDock);
assert.equal(nearby(c, g), null);
tickDelivery(c, g, 4);
assert.equal(nearby(c, g), 'Ración');
p.floor = 1;
assert.equal(collect(c, g), false);
p.floor = 0;
p.x = 6;
assert.equal(collect(c, g), false);
p.x = 0;
p.inv = [
  { type: 'food', n: 5 },
  { type: 'medkit', n: 1 },
];
g.interact();
assert.equal(c.delivery.taken, false);
p.inv[1] = { type: 'food', n: 1 };
fail = true;
g.interact();
assert.deepEqual(
  p.inv.map((s) => s.n),
  [5, 1],
);
assert.equal(c.delivery.taken, false);
p.inv = [];
g.interact();
assert.equal(p.inv.length, 0);
assert.equal(c.supplyT, 6);
fail = false;
assert.ok(g.saveNow());
const before = loadRunData();
const h = start();
restoreRun(h, before);
h.camp.update(0.01, h);
assert.equal(nearby(h.camp, h), 'Ración');
h.interact();
assert.equal(h.player.inv[0].n, 1);
for (let i = 0; i < 5; i++) {
  const r = start();
  restoreRun(r, loadRunData());
  r.camp.update(0.03, r);
  assert.equal(collect(r.camp, r), false);
  assert.deepEqual(r.player.inv, [{ type: 'food', n: 1 }]);
  tickDelivery(r.camp, r, 5);
  assert.equal(r.world.supplyDock, null);
  r.dayCount++;
  r.cycleT = 9;
  r.camp.update(0.05, r);
  assert.equal(r.camp.delivery.type, 'battery');
  tickDelivery(r.camp, r, 3);
  r.isNight = true;
  tickDelivery(r.camp, r, 0.1);
  assert.equal(collect(r.camp, r), false);
  tickDelivery(r.camp, r, 4);
  assert.equal(r.world.supplyDock, null);
  r.isNight = false;
  r.dayCount++;
  r.visited.add(1);
  r.camp.update(0.05, r);
  assert.equal(r.camp.delivery.type, 'medkit');
}
delete before.camp.delivery;
const legacy = start();
restoreRun(legacy, before);
legacy.camp.update(0.01, legacy);
assert.equal(collect(legacy.camp, legacy), false);
console.log(
  'OK · llegadas, progreso, ocupación, interacción, pilas, cuota, guardado/restauración ×5, noche, modos y legado',
);
