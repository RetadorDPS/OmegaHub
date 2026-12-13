import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as T from '../../vendor/three.module.js';
import { Griever } from '../../src/entities.js';
import { bindGuardian } from '../../art05/guardia07.js';
import { staging } from '../../art05/encuentros.js';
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
for (const plan of staging.filter((p) => p.chamber)) {
  const { chamber, radius, height, id, attack } = plan;
  const arena = { chamber, radius: radius + 3, height };
  await assert.rejects(bindGuardian(id, { ...arena, height: height - 0.01 }), /gálibo/);
  for (const quality of [0, 1]) {
    const control = new AbortController();
    const v = await bindGuardian(id, arena, { quality, signal: control.signal });
    const actor = new Griever(1, 3, 0, id);
    const scene = new T.Scene();
    scene.add(v.root);
    const box = new T.Box3(),
      pt = new T.Vector3(),
      eye = new T.Vector3();
    const mesh = v.root.getObjectByProperty('isSkinnedMesh', true);
    let r = 0,
      voices = 0,
      disposed = 0;
    mesh.geometry.addEventListener('dispose', () => disposed++);
    mesh.material.addEventListener('dispose', () => disposed++);
    actor.startAttack(attack, {
      player: { x: 1, y: 7, floor: 0 },
      time: 0,
      difficulty: 'normal',
      audio: {
        creature: (a, event) => {
          assert.equal(v.cue(event), plan.cue.src);
          voices++;
        },
      },
    });
    assert.equal(v.cue('strike'), null);
    assert.equal(voices, 1);
    const file = await fs.readFile(new URL(plan.cue.src, base));
    assert.equal(file.subarray(0, 4).toString(), 'OggS');
    const a = actor.atk;
    for (const [phase, dur] of [
      ['wind', a.wind],
      ['strike', a.dur],
      ['recover', a.rec],
    ]) {
      for (let j = 0; j <= 16; j++) {
        a.phase = phase;
        a.t = (dur * j) / 16;
        const before = JSON.stringify(a);
        v.sync(actor, j / 16, 0);
        assert.equal(JSON.stringify(a), before);
        scene.updateMatrixWorld(true);
        assert.ok(Number.isFinite(v.anchorWorld(eye).lengthSq()));
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, pt);
          r = Math.max(r, Math.hypot(pt.x, pt.z));
          box.expandByPoint(pt);
        }
      }
    }
    assert.ok(
      r <= radius && box.max.y <= height && box.min.y >= -0.01,
      id + ' ' + r + ' ' + box.min.y + ' ' + box.max.y,
    );
    rows.push({
      id,
      quality,
      radius,
      height,
      measured: r,
      min: box.min.toArray(),
      max: box.max.toArray(),
      cue: plan.cue.src,
      bytes: file.length,
      anchor: plan.focus,
      triangles: mesh.geometry.index.count / 3,
    });
    control.abort();
    v.release();
    assert.equal(v.root.parent, null);
    assert.equal(disposed, 2);
    console.log(id, quality, r, box.max.y);
  }
}
await fs.writeFile(process.env.GUARDIA07 || '/tmp/guardia07.json', JSON.stringify(rows, null, 2));
