// Probar los GLB entregados sin necesitar un contexto gráfico.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as T from '../../vendor/three.module.js';
import { guardian } from '../../art05/colosos.js';
import { wild05, anatomy05 } from '../../src/faunaOrganica.js';
import { prototypes } from '../../art05/contratos.js';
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
const rows = [];
function check(id, model, update) {
  const mesh = model.obj.children.find((m) => m.isSkinnedMesh);
  const g = mesh.geometry,
    { skinIndex: ix, skinWeight: w } = g.attributes;
  for (let j = 0; j < w.count; j++) {
    let total = 0;
    for (let c = 0; c < 4; c++) {
      assert.ok(ix.getComponent(j, c) < mesh.skeleton.bones.length);
      const a = w.getComponent(j, c);
      assert.ok(a >= -1e-5 && a <= 1.00001);
      total += a;
    }
    assert.ok(Math.abs(total - 1) < 1e-5);
  }
  const extent = new T.Box3();
  let radius = 0;
  const v = new T.Vector3();
  for (let n = 0; n < 64; n++) {
    update(n / 16, Math.floor(n / 16));
    model.obj.updateMatrixWorld(true);
    for (let j = 0; j < w.count; j++) {
      mesh.getVertexPosition(j, v).applyMatrix4(mesh.matrixWorld);
      assert.ok(Number.isFinite(v.lengthSq()));
      extent.expandByPoint(v);
      radius = Math.max(radius, Math.hypot(v.x, v.z));
    }
  }
  const row = {
    id,
    triangles: g.index.count / 3,
    bones: mesh.skeleton.bones.length,
    radius,
    min: extent.min.toArray(),
    max: extent.max.toArray(),
  };
  rows.push(row);
  console.log(id, row.triangles, ...row.min.map((x) => +x.toFixed(3)));
}
for (const id in anatomy05) {
  const model = await wild05(id);
  for (const dist of [1, 22]) {
    function sample(t, p) {
      model.update({}, t, [0, 0.04, 0.08, 0][p], 0, p === 3 ? Math.sin(3 * t) ** 2 : 0, 0, new T.Color(), dist);
    }
    sample(0, 0);
    check(id + '-' + dist, model, sample);
  }
  model.dispose();
}
for (let j = 0; j < 4; j++)
  for (const q of [0, 2]) {
    const model = await guardian(j, q);
    const def = prototypes['a04.guardian.0' + (j + 1)];
    assert.ok(model.obj.getObjectByName(def[2]));
    check(def[q === 0 ? 1 : 0], model, model.tick);
    assert.ok(rows.at(-1).radius < def[3], 'Radio de giro ' + def[0]);
    model.dispose();
  }
await fs.writeFile(process.env.SALIDA_DEFORMACION || 'docs/codex/arte-05/lote4/deformacion.json', JSON.stringify(rows, null, 2));
const { staging, rehearse } = await import('../../art05/encuentros.js');
for (const d of staging.filter((a) => a.chamber)) {
  const v = await rehearse(d.id, { chamber: d.chamber, height: d.height, radius: d.radius + 3 });
  v.sample({ time: 1, x: 1, y: 0, z: 0, speed: 1, heading: 0.5, atk: { phase: 'wind' } });
  for(const phase of ['wind','strike','recover']){
    for(let i=0;i<=10;i++){
      v.sample({time:i*.03,x:0,y:0,z:0,speed:0,heading:0,atk:{phase,progress:i/10}});
      assert.ok(Number.isFinite(v.anchorWorld(new T.Vector3()).length()));
    }
  }
  const pt = v.anchorWorld(new T.Vector3());
  assert.ok(Number.isFinite(pt.length()) && pt.y > 0);
  v.release();
  console.log('Anclaje comprobado', d.focus);
}
