import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = process.argv[2];
await MeshoptDecoder.ready;
// El importador glTF de Blender 4.3 no lee EXT_meshopt_compression.
const titanes = ['nhal', 'ossia', 'urd', 'veyra'].flatMap((id) => [id + '-h', id + '-m']);
for (const key of ['lobo', 'jabali', 'oso', 'lince', 'zorro', 'caiman', 'brann', 'silas', ...titanes]) {
  const s = execFileSync('git', [
    'show',
    '6e31d99:maze-runner/' + (titanes.includes(key) ? 'art05/' + key + '.glb' : 'models/' + key + '05.glb'),
  ]);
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
