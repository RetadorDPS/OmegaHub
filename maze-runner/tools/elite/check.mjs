import { Duel } from '../../elite/duel.js';
import assert from 'node:assert/strict';
let a = new Duel();
for (let i = 0; i < 1700 && !a.final; i++) {
  if (i % 18 === 0) a.strike();
  a.update(1 / 60, { x: 0, z: -1, run: true });
  if (i % 120 === 0) console.log(a.p.health, a.p.y, a.target.health);
}
console.log(a.final);
assert.equal(a.final, 'La esclusa queda libre');
for (let rate of [15, 30, 60, 90]) {
  a.reset();
  for (let n = 0; n < rate * 20 && !a.final; n++) {
    if (n % Math.round(rate * 0.3) === 0) a.strike();
    a.update(1 / rate, { x: 0, z: -1, run: true });
  }
  assert.equal(a.target.health, 0);
  a.reset();
  for (let n = 0; n < rate * 90 && !a.final; n++) a.update(1 / rate, { x: 0, z: -1, run: true });
  assert.equal(a.p.health, 0);
  a.reset();
  assert.equal(a.p.health, 140);
  for (let n = 0; n < rate * 8; n++) a.update(1 / rate, { x: -1, z: 0, run: true });
  assert.equal(a.p.x, -3.18);
  a.jump();
  a.update(1 / rate, {});
  assert(a.p.z > 0);
  a.reset();
  a.dodge();
  assert(a.invulnerable);
  a.reset();
  a.target.mark = { x: a.p.x, y: a.p.y, left: 0, total: 0.7, radius: 1 };
  a.update(1 / rate, { guard: true });
  assert.equal(a.p.health, 140);
  console.log('OK', rate);
}
