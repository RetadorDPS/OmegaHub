import { World } from '../../src/world.js';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import fs from 'node:fs/promises';
const base = new URL('../../', import.meta.url);
class Local extends Request {
  constructor(url, o) {
    super(new URL(url, 'https://prueba.invalid/'), o);
  }
}
globalThis.Request = Local;
globalThis.ProgressEvent = class extends Event {};
globalThis.fetch = async (req) => {
  const url = new URL(req.url);
  assert.equal(url.host, 'prueba.invalid');
  return new Response(await fs.readFile(new URL(url.pathname.slice(1), base)), {
    headers: { 'Content-Type': 'model/gltf-binary' },
  });
};
import { Torno06, preparePorters } from '../../src/torno06.js';
import { Camp } from '../../src/camp.js';
import { ports } from '../../src/suministros06.js';
import { PROFILES } from '../../src/profiles.js';

function count(node) {
  const mats = new Set(),
    buffers = new Set();
  let calls = 0,
    tris = 0;
  node.traverseVisible((o) => {
    if (!o.isMesh) return;
    mats.add(o.material);
    calls++;
    tris += o.geometry.index.count / 3;
    for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) buffers.add(a.array.buffer);
  });
  return { calls, tris, materials: mats.size, bytes: [...buffers].reduce((n, b) => n + b.byteLength, 0) };
}
const group = new T.Group(),
  cols = [],
  t = new Torno06(group, { x: 0, z: 0 });
const times = [];
for (let i = 0; i < 8; i++) {
  t.release();
  const start = performance.now();
  await t.load((t.ticket = {}));
  assert.ok(t.node);
  times.push(performance.now() - start);
}
const g = { player: { x: 0, y: 1, floor: 0 }, camp: { supplyT: 6, delivery: { type: 'food' } } };
let all;
for (const m of Object.values(t.parts)) {
  m.visible = true;
}
t.node.visible = true;
all = count(t.node);
const variants = {};
for (const type of ['food', 'medkit', 'battery']) {
  g.camp.delivery.type = type;
  for (const [name, profile] of Object.entries(PROFILES)) {
    for (const y of [1, 6, 12, 16, 24]) {
      g.player.y = y;
      t.update(g, profile, cols);
      assert.equal(cols.length, 1);
      assert.ok(t.parts[type].visible);
      assert.equal(['food', 'medkit', 'battery'].filter((k) => t.parts[k].visible).length, 1);
      const mode = t.parts.filigrana.visible ? 'near' : 'far';
      variants[type + '-' + mode] = count(t.node);
    }
  }
}
g.player.y = 1;
const bench = {};
for (const motion of [true, false]) {
  const samples = [];
  for (let j = 0; j < 21; j++) {
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      g.camp.supplyT = motion ? 9 - (i % 91) / 30 : 6;
      t.update(g, PROFILES.medio, cols);
      if (t.parts.battery.visible && t.parts.tapa.rotation.x !== 0) throw Error('Tapa sobre la carga');
    }
    samples.push(performance.now() - start);
  }
  bench[motion ? 'motionUs' : 'seatedUs'] = samples.sort((a, b) => a - b)[10];
}
g.camp.delivery.taken = true;
g.camp.supplyT = 3;
t.update(g, PROFILES.alto, cols);
assert.ok(!t.parts.battery.visible);
g.player.floor = 1;
t.update(g, PROFILES.alto, cols);
assert.equal(cols.length, 0);
assert.equal(group.children.length, 0);
const job = t.load((t.ticket = {}));
t.dispose();
await job;
assert.equal(group.children.length, 0);
const report = { all, variants, times, bench };
console.log(report);
const world = new World(4242, true, 1),
  c = new Camp(world);
world.supplyDock = { ...t.dock, x: c.box.x, y: c.box.y - 1.18 };
assert.ok(world.circleBlocked(0, c.box.x, c.box.y - 1, 0.25));
for (const pt of ports(c)) assert.ok(!world.circleBlocked(0, pt.approach.x, pt.approach.y, 0.3));
report.ports = ports(c);
const actors = new T.Group();
const kit = await preparePorters();
for (const v of c.vendors) {
  const a = new T.Group();
  a.userData.look = v.def.look;
  actors.add(a);
  kit.lift(a, v.id);
  kit.lift(a, v.id);
  assert.equal(a.children.length, 1);
  assert.equal(a.userData.parcel06.name, v.id);
}
const parcels = new T.Group();
for (const actor of actors.children) parcels.add(actor.userData.parcel06.clone());

report.parcels = count(parcels);
assert.equal(report.parcels.materials, 1);
kit.dispose();
for (const actor of actors.children) assert.ok(!actor.userData.parcel06);
console.log(report.parcels);
if (process.env.OUT06) await fs.writeFile(process.env.OUT06 + 'coste.json', JSON.stringify(report, null, 2));
