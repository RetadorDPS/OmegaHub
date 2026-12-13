import { MeshoptDecoder } from '../../../vendor/meshopt_decoder.module.js';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as T from '../../../vendor/three.module.js';
import { buildShield } from '../../../src/designs/arsenal.js';
import { SWORD_MODELS, buildDesign } from '../../../src/designs.js';
import { armorShowcase } from '../../../src/gear3d.js';
const out = process.argv[2];
await MeshoptDecoder.ready;
// El importador glTF de Blender 4.3 no lee EXT_meshopt_compression.
for (const key of ['lobo', 'jabali', 'oso', 'lince', 'zorro', 'caiman', 'brann', 'silas', 'mara', 'teo']) {
  const s = execFileSync('git', ['show', '64b098a:maze-runner/models/' + key + '05.glb']);
  const end = s.readUInt32LE(12) + 20,
    d = JSON.parse(s.subarray(20, end)),
    b = Buffer.alloc(d.buffers[1].byteLength);
  for (const v of d.bufferViews) {
    const e = v.extensions.EXT_meshopt_compression;
    MeshoptDecoder.decodeGltfBuffer(
      b.subarray(v.byteOffset, v.byteOffset + v.byteLength),
      e.count,
      e.byteStride,
      s.subarray(end + 8 + e.byteOffset, end + 8 + e.byteOffset + e.byteLength),
      e.mode,
      e.filter,
    );
    delete v.extensions;
    v.buffer = 0;
  }
  delete d.extensionsRequired;
  delete d.extensionsUsed;
  d.buffers = [{ byteLength: b.length }];
  const j = JSON.stringify(d),
    json = Buffer.from(j.padEnd(Math.ceil(j.length / 4) * 4));
  const head = Buffer.from(s.subarray(0, 20)),
    chunk = Buffer.from(s.subarray(end, end + 8));
  head.writeUInt32LE(28 + b.length + json.length, 8);
  head.writeUInt32LE(json.length, 12);
  chunk.writeUInt32LE(b.length);
  fs.writeFileSync(out + '/' + key + '.glb', Buffer.concat([head, json, chunk, b]));
}
const catalogue = {};
for (const id of [
  'espada_brann',
  'espada_peregrino',
  'escudo_cometa',
  'escudo_tablas',
  'alpha',
  'casco_brann',
  'casco_cuero',
  'martillo_forja',
]) {
  const g = SWORD_MODELS[id]
    ? buildDesign(T, SWORD_MODELS[id])
    : id.startsWith('escudo')
      ? buildShield(T, id)
      : armorShowcase(id);
  if (!g) throw Error(id);
  const rows = (catalogue[id] = []);
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let geom = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geom.applyMatrix4(o.matrixWorld);
    const c = o.material.color?.getHex() ?? 0x777777;
    rows.push([c, Array.from(geom.attributes.position.array)]);
  });
  console.log(
    id,
    rows.reduce((n, r) => n + r[1].length / 9, 0),
    new T.Box3().setFromObject(g).getSize(new T.Vector3()).toArray(),
  );
}
fs.writeFileSync(out + '/silas.json', JSON.stringify(catalogue));
