import { Oficios06, oficios } from '../../src/oficios06.js';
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
const world = new World(4242, true, 1);
const houses = world.decor.huts;
const list = oficios(houses);
assert.deepEqual(
  list.map((t) => t.key),
  ['lonja', 'brann', 'mara', 'teo', 'silas'],
);
for (const room of list) {
  for (const pt of [room.entry, room.work, room.visit]) {
    assert.ok(!world.circleBlocked(0, pt.x, pt.y, 0.36), room.key);
  }
}
for (const door of ['n', 'e', 's', 'w']) {
  const layout = houses.map((h) => ({ ...h, door }));
  for (const [i, t] of oficios(layout).entries()) {
    const h = layout[i];
    assert.equal(t.entry.x, h.x0 + { n: h.w >> 1, s: h.w >> 1, e: h.w - 0.5, w: 0.5 }[door]);
    assert.equal(t.entry.y, h.y0 + { n: 0.5, s: h.h - 0.5, e: h.h >> 1, w: h.h >> 1 }[door]);
  }
  const parent = new T.Group(),
    props = new Oficios06(layout, parent, new T.Group());
  for (const [i, r] of props.rooms.entries()) {
    const h = layout[i];
    const job = {};
    r.job = job;
    await props.load(r, job);
    assert.ok(r.node, r.key);
    parent.updateMatrixWorld(true);
    let calls = 0,
      tri = 0;
    for (const g of r.node.children) {
      g.traverse((m) => {
        if (!m.isMesh) return;
        calls++;
        tri += m.geometry.index.count / 3;
        const p = m.geometry.getAttribute('position'),
          v = new T.Vector3();
        assert.ok(m.geometry.getAttribute('uv'));
        assert.ok(m.geometry.getAttribute('color'));
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld);
          const x = v.x - h.x0,
            z = v.z - h.y0;
          assert.ok(x > 0 && z > 0 && x < h.w && z < h.h, r.key);
          if (v.y > 0.06 && v.y < 2.3)
            assert.ok(x < 1.002 || z < 1.002 || x > h.w - 1.002 || z > h.h - 1.002, r.key + ' invade suelo');
        }
      });
    }
    if (door === 'n') console.log(r.id, calls, tri);
    assert.equal(calls, 1);
    assert.ok(tri <= 12000);
    const cam = new T.PerspectiveCamera(54, 1.56, 0.04, 90);
    cam.position.set(r.x, 1.65, r.y);
    cam.lookAt(r.focus.x, 1.65, r.focus.y);
    props.visibility(cam);
    assert.ok(!props.exterior.visible && r.node.visible);
    cam.lookAt(r.entry.x, 1.65, r.entry.y);
    props.visibility(cam);
    assert.ok(props.exterior.visible);
    cam.position.set(r.focus.x - Math.sin(r.yaw) * 3, 1.65, r.focus.y - Math.cos(r.yaw) * 3);
    cam.lookAt(r.x, 1.65, r.y);
    props.visibility(cam);
    assert.ok(props.exterior.visible);
    props.release(r);
    assert.equal(parent.children.length, 0);
    const cancel = props.load(r, (r.job = {}));
    props.release(r);
    await cancel;
    assert.equal(parent.children.length, 0);
  }
  props.dispose();
}
console.log('OK · accesos, 20 montajes GLB, límites, cancelación y descarga');
