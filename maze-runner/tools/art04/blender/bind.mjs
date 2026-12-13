import * as T from '../../../vendor/three.module.js';
import fs from 'fs';
const f = fs.readFileSync('models/actor_m.glb'),
  g = JSON.parse(f.subarray(20, 20 + f.readInt32LE(12))),
  bones = {};
function scan(i, parent) {
  const o = g.nodes[i],
    m = new T.Matrix4()
      .compose(
        new T.Vector3(...(o.translation || [])),
        new T.Quaternion(...(o.rotation || [])),
        new T.Vector3(...(o.scale || [1, 1, 1])),
      )
      .premultiply(parent);
  if (i < 65) bones[o.name] = m.elements.slice(12, 15);
  for (const j of o.children || []) scan(j, m);
}
g.scenes[0].nodes.forEach((i) => scan(i, new T.Matrix4()));
console.log(JSON.stringify(bones));
