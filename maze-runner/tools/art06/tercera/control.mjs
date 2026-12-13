import { wild05, anatomy05 } from '../../../src/faunaOrganica.js';
import { Color } from '../../../vendor/three.module.js';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = process.env.BASE07 || '9b60b5b',
  report = { base, oficios: {}, fauna: {}, reservas: {} };
function geometry(b) {
  const d = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  return {
    bytes: b.length,
    buffer: d.buffers.at(-1).byteLength,
    tri: d.meshes.map((m) => m.primitives.reduce((t, p) => t + d.accessors[p.indices].count / 3, 0)),
  };
}
for (const k of ['mara', 'teo', 'teo-ew', 'lonja', 'lonja-ew', 'silas', 'silas-ew', 'brann']) {
  const m = (report.oficios[k] = geometry(readFileSync('models/oficios/' + k + '.glb')));
  assert.ok(m.bytes <= 150000 && m.tri.length === 1 && m.tri[0] <= 12000);
}
for (const id of ['nhal', 'ossia', 'urd', 'veyra']) {
  for (const [suffix, limit] of [
    ['m', 8000],
    ['h', 30000],
  ]) {
    const k = id + '-' + suffix;
    const m = (report.reservas[k] = geometry(readFileSync('art05/' + k + '.glb')));
    assert.ok(m.bytes <= 1000000 && m.tri.length === 1 && m.tri[0] <= limit);
  }
}
globalThis.Request = class extends Request {
  constructor(url, o) {
    super(new URL(url, 'https://prueba.invalid/'), o);
  }
};
globalThis.ProgressEvent = class extends Event {};
globalThis.fetch = async (req) => {
  let u = new URL(req.url);
  assert.equal(u.host, 'prueba.invalid');
  return new Response(readFileSync(u.pathname.slice(1)));
};
const empty = new Color(0);
for (const id in anatomy05) {
  const path = 'models/' + id + '05.glb',
    m = geometry(readFileSync(path));
  const before = geometry(execFileSync('git', ['show', base + ':maze-runner/' + path]));
  const t = performance.now(),
    herd = await Promise.all(Array.from({ length: 5 }, () => wild05(id)));
  const ms = performance.now() - t;
  const g = herd[0].body.geometry;
  const near = g.index.count / 3;
  assert.ok(herd.every((a) => a.body.geometry === g));
  const packet = [];
  for (const distance of [2, 7, 9, 7, 6]) {
    let total = 0;
    for (const a of herd) {
      a.update({}, 0, 0.03, 0, 0, 0, empty, distance);
      total += a.body.geometry.index.count / 3;
    }
    packet.push(total);
  }
  const far = packet[2] / 5;
  assert.deepEqual(packet, [5 * near, 5 * near, 5 * far, 5 * far, 5 * near]);
  assert.ok(near <= 12000 && far <= 3000 && m.bytes <= 350000);
  const timing = [];
  const state = {};
  for (let j = 0; j < 21; j++) {
    const start = performance.now();
    for (let n = 0; n < 200; n++) for (const a of herd) a.update(state, n / 30, 0.04, 0, 0, 0, empty, 4);
    timing.push((performance.now() - start) * 5);
  }
  report.fauna[id] = {
    before,
    ...m,
    near,
    far,
    packet,
    localLoadMs: ms,
    updateFiveMedianUs: timing.sort((a, b) => a - b)[10],
  };
  for (const a of herd) a.dispose();
}
const path = 'docs/codex/arte-06/tercera/';
let views = ['antes-', ''].map((p) => JSON.parse(readFileSync(path + p + 'vistas.json')));
for (const [k, v] of Object.entries(views[0])) {
  const m = views[1][k];
  assert.deepEqual(m.pose, v.pose);
  // Admitir hasta 5 mm de ajuste de cámara con la misma pose exacta del jugador.
  const offset = Math.hypot(...m.camera.map((x, i) => x - v.camera[i]));
  assert.ok(offset < 0.005, k + ' · cámara desplazada ' + offset);
}
if (process.env.PRESUPUESTO06) writeFileSync(process.env.PRESUPUESTO06, JSON.stringify(report, null, 2));
console.log(
  'OK · seis especies × cinco individuos, histéresis y geometría compartida, interiores, reservas y cámaras',
);
