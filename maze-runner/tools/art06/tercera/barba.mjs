// Pigmento de raíz siguiendo la implantación de primeros.py, sin una capa
// adicional. Los dos accesorios conservan sus posiciones y normales de enlace.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MathUtils } from '../../../vendor/three.module.js';
import assert from 'node:assert/strict';
const dir = process.argv[2];
const S = MathUtils.smoothstep;
for (const role of ['brann', 'silas']) {
  const path = dir + '/' + role + '.glb',
    data = fs.readFileSync(path);
  const end = data.readUInt32LE(12) + 20,
    d = JSON.parse(data.subarray(20, end)),
    base = end + 8;
  for (const node of d.nodes) {
    const a = d.meshes[node.mesh].primitives[0].attributes;
    const pos = d.accessors[a.POSITION],
      pig = d.accessors[a.COLOR_0];
    assert.equal(pos.componentType, 5126);
    assert.equal(pig.componentType, 5121);
    const address = (attr, i) =>
      base +
      d.bufferViews[attr.bufferView].byteOffset +
      attr.byteOffset +
      i * d.bufferViews[attr.bufferView].byteStride;
    for (let j = 0; j < pos.count; j++) {
      const k = address(pos, j),
        c = address(pig, j);
      const x = data.readFloatLE(k),
        u = Math.abs(x),
        y = data.readFloatLE(k + 4),
        z = data.readFloatLE(k + 8);
      assert.ok(Number.isFinite(u + y + z));
      const root = role === 'silas' ? [0.094, 0.071, 0.047] : [0.022, 0.013, 0.01];
      const grain = Math.sin(x * 2716 + Math.sin(y * 237) * 2 + y * 81);
      if (node.name === 'locks') {
        if (y < 0.016) {
          // Romper grupos de puntas rígidas y dar dirección a los laterales.
          const w = S(-y, 0.025, 0.096);
          data.writeFloatLE(x * (1 - 0.073 * w) + 0.0014 * w * Math.sin(x * 258 + y * 110), k);
          data.writeFloatLE(z + 0.002 * w * Math.cos(y * 177 + x * 135), k + 8);
        }
        continue;
      }
      const edge = -0.044 + Math.max(0, u - 0.021) * 1.44 + 0.0015 * grain;
      const jaw = S(edge - y, -0.009, 0.008) * S(z, 0.01, 0.062);
      const lip =
        (1 - S(Math.abs(y + 0.019 + 0.005 * S(u, 0.011, 0.029)), 0.004, 0.011)) *
        (1 - S(u, 0.022, 0.035)) *
        S(z, 0.087, 0.102);
      const a = Math.max(jaw, lip) * (0.889 + 0.062 * grain);
      for (let j = 0; j < 3; j++) {
        const old = data[c + j] / 255;
        data[c + j] = Math.round(255 * (old * (1 - a) + root[j] * (1 + 0.31 * grain) * a));
      }
    }
  }
  fs.writeFileSync(path, data);
  execFileSync(process.env.GLTFPACK || 'gltfpack', [
    '-i',
    path,
    '-o',
    'models/' + role + '05.glb',
    '-cc',
    '-kn',
    '-noq',
  ]);
}
