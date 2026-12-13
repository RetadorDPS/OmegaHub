import * as T from '../vendor/three.module.js';
import { BeastModel } from '../src/beast3d.js';
import { PalidoModel, loadPalido } from '../src/palido3d.js';
import { guardian, studio } from '../src/sanctuary/art.js';
import { human } from './people.js';
import {
  metal,
  blue,
  brass,
  bone,
  dark,
  gold,
  gem,
  group,
  thorn,
  line,
  cut,
  wheel,
  mesh,
  plate,
  pi,
  relic,
  shell,
} from './forge.js';
export const creatures = [
  'Zorro de los juncos',
  'Caimán de sal',
  'Desollado',
  'Tejedora de ámbar',
  'Manto nocturno',
  'Escarabajo torre',
  'Gusano de cal',
  'Oráculo de esporas',
];
export const bosses = ['Aster · Rey sin alba', 'Uro · El monte errante', 'Nadir · Ojo de la sima'];
const amber = metal(0xff8234, 0.32, 0.28),
  jade = metal(0x216263, 0.36, 0.38);
amber.emissive.set(0xae2508);
function antlers(head, size, mat) {
  const g = group(head);
  g.scale.setScalar(size);
  for (const s of [-1, 1]) {
    const h = group(g);
    h.scale.x = s;
    thorn(
      h,
      mat,
      [
        [0.089, 0.09, 0.017],
        [0.23, 0.33, 0.09],
        [0.53, 0.52, 0.057],
        [0.79, 0.92, 0.19],
        [0.77, 1.22, 0.1],
      ],
      0.096,
    );
    for (const [x, y, z] of [
      [0.23, 0.33, 0.09],
      [0.49, 0.5, 0.065],
      [0.68, 0.7, 0.13],
    ]) {
      thorn(
        h,
        mat,
        [
          [x, y, z],
          [x + 0.03, y + 0.19, z - 0.07],
          [x - 0.036, y + 0.4, z - 0.14],
        ],
        0.054,
      );
      thorn(
        h,
        mat,
        [
          [x, y, z],
          [x + 0.2, y + 0.04, z + 0.04],
          [x + 0.38, y + 0.24, z + 0.15],
        ],
        0.042,
      );
    }
  }
}
function adapt(b, i, q) {
  const h = b.p.head,
    m = b.p.body;
  b.skin.color.set([0x795442, 0x446349, 0x9d6652, 0x412644, 0x45406e, 0x16645a, 0x725964, 0xaa4946][i]);
  if (i === 5 || i === 3) {
    b.skin.metalness = 0.42;
    b.skin.roughness = 0.28;
  }
  if (i === 7) {
    const f = b.p.cap || b.p.stalk;
    for (let j = 0; j < 12; j++) {
      const d = group(f);
      d.rotation.y = (j * pi) / 6;
      thorn(
        d,
        j % 2 ? bone : jade,
        [
          [0, 0, 0.26],
          [0, 0.32, 0.66],
          [0, 0.9, 0.82],
          [0, 1.15, 0.59],
        ],
        0.086,
      );
      cut(d, amber, 0, 0.79, 0.78, 0.049, 0.112, 0.049);
    }
    return;
  }
  for (let s of [-1, 1]) {
    const f = group(h);
    f.scale.x = s;
    if (i === 0) {
      for (let k = 0; k < (q ? 32 : 15); k++) {
        const a = k * 2.39,
          y = Math.cos(a) * 0.12,
          z = Math.sin(a) * 0.14;
        thorn(
          f,
          k % 3 ? bone : dark,
          [
            [0.115, y, z],
            [0.2, y - 0.042, z + 0.084],
            [0.22 + 0.054 * Math.sin(k * 14), y - 0.12, z + 0.174],
          ],
          0.036,
        );
      }
      thorn(
        f,
        bone,
        [
          [0.093, -0.055, -0.26],
          [0.092, -0.105, -0.275],
          [0.07, -0.184, -0.264],
        ],
        0.022,
      );
    } else if (i === 1) {
      for (let k = 0; k < 13; k++) {
        const j = k / 13;
        thorn(
          m,
          k % 3 ? jade : bone,
          [
            [0.21, 0.257, j * 1.72 - 0.88],
            [0.267, 0.373, j * 1.72 - 0.83],
            [0.27, 0.41 + 0.21 * Math.sin(pi * j), j * 1.72 - 0.714],
          ],
          0.079,
        ).scale.x = s;
      }
      thorn(
        f,
        bone,
        [
          [0.148, 0.09, -0.09],
          [0.24, 0.22, 0.11],
          [0.35, 0.24, 0.46],
        ],
        0.068,
      );
      for (let j = 0; j < 12; j++) {
        const z = -0.12 - j * 0.064;
        thorn(
          f,
          bone,
          [
            [0.196, -0.016, z],
            [0.212, -0.073, z],
            [0.192, -0.12 - 0.027 * Math.cos(j * 2), z - 0.01],
          ],
          0.018,
        );
      }
      line(
        f,
        jade,
        [
          [0.198, 0.083, -0.132],
          [0.19, 0.079, -0.47],
          [0.188, 0.086, -0.834],
          [0.117, 0.106, -0.871],
        ],
        0.036,
      );
    } else if (i === 3) {
      thorn(
        f,
        amber,
        [
          [0.08, 0, -0.071],
          [0.165, -0.094, -0.19],
          [0.062, -0.14, -0.27],
        ],
        0.041,
      );
      for (let k = 0; k < 5; k++)
        thorn(
          m,
          k % 2 ? dark : amber,
          [
            [0.15 * s, 0.14, 0.12 + k * 0.074],
            [0.23 * s, 0.29, 0.12 + k * 0.074],
            [0.32 * s, 0.41, 0.29 + k * 0.074],
          ],
          0.057,
        );
    } else if (i === 4) {
      const w = b.p[s === 1 ? 'wr' : 'wl'];
      for (let k = 0; k < 6; k++)
        thorn(
          w,
          k % 2 ? jade : dark,
          [
            [s * k * 0.07, 0, 0.1],
            [s * (k * 0.071 + 0.06), -0.028, 0.27],
            [s * (k * 0.1 + 0.12), -0.059, 0.63 - k * 0.042],
          ],
          0.052,
        );
      thorn(
        f,
        bone,
        [
          [0.061, 0.064, 0],
          [0.115, 0.212, 0.04],
          [0.088, 0.36, 0.12],
        ],
        0.036,
      );
    } else if (i === 5) {
      thorn(
        f,
        gold,
        [
          [0.11, 0, 0],
          [0.39, 0.045, -0.47],
          [0.31, 0.45, -0.79],
          [0.18, 0.66, -0.81],
        ],
        0.14,
      );
      for (let j = 0; j < 7; j++) {
        let a = j * 0.239 - 0.72,
          r = Math.sqrt(1 - a * a);
        line(
          m,
          j % 2 ? brass : gold,
          [
            [0, 0.735 * r, a + 0.11],
            [s * 0.55 * r, 0.57 * r, a + 0.11],
            [s * 0.835 * r, 0.226 * r, a + 0.11],
          ],
          0.03,
        );
      }
    } else if (i === 6) {
      for (let k = 0; k < 6; k++) {
        const a = k * 0.52;
        thorn(
          f,
          k % 2 ? bone : brass,
          [
            [0.17 * Math.sin(a), 0.18 * Math.cos(a), -0.07],
            [0.265 * Math.sin(a), 0.27 * Math.cos(a), -0.26],
            [0.09 * Math.sin(a), 0.11 * Math.cos(a), -0.56],
          ],
          0.047,
        );
      }
    }
  }
}
export async function animal(i, { old = false, quality = 1 } = {}) {
  if (i === 0 && !old) return fox(false);
  const obj = new T.Group(),
    spec = ['lobo', 'caiman', '', 'arana', 'murcielago', 'escarabajo', 'reptador', 'hongo'][i];
  if (i === 2) await loadPalido();
  const b = i === 2 ? new PalidoModel() : new BeastModel(spec, {});
  if (i === 2) b._build();
  obj.add(b.root);
  if (!old) {
    if (i === 2) {
      const head = b.meshes[0].skeleton.bones.find((x) => /head/i.test(x.name));
      if (head) {
        b.root.updateMatrixWorld(true);
        const a = group(head);
        a.quaternion.copy(head.getWorldQuaternion(new T.Quaternion()).invert());
        a.scale.copy(head.getWorldScale(new T.Vector3())).set(1, 1, 1).divide(head.getWorldScale(new T.Vector3()));
        antlers(a, 0.56, bone);
      }
      b.meshes[0].material = b.meshes[0].material.clone();
      b.meshes[0].material.color.set(0x765251);
    } else adapt(b, i, quality);
  }
  let y = 0;
  function tick(t, action, dt = 0.016) {
    const k = t % 2;
    y += dt * (action === 1 ? 1.5 : action === 2 ? 4 : 0);
    const gv = {
      id: 7,
      fly: i === 4 ? 0.85 : 0,
      x: 0,
      y,
      state: 1,
      posture: action === 4 ? 'sleep' : 'warn',
      fx: 0,
      fy: 1,
      atk:
        action === 8 && k < 1.38
          ? {
              phase: k < 0.62 ? 'wind' : k < 0.99 ? 'strike' : 'recover',
              t: k < 0.62 ? k : k < 0.99 ? k - 0.62 : k - 0.99,
              dx: 0,
              dy: 1,
              kind: i === 7 ? 'spore' : 'lunge',
              wind: 0.62,
              dur: 0.37,
              rec: 0.39,
            }
          : null,
    };
    b.heading = pi / 2;
    b.update(gv, t, dt);
    b.root.position.z = 0;
    if (i === 4) b.root.position.y = action === 4 ? -1.5 : 0;
  }
  const wh = [
    [2.6, 1.65],
    [4.4, 1.47],
    [2.25, 2.77],
    [2.5, 1.15],
    [2.2, 1.76],
    [3.3, 1.63],
    [3.75, 1.44],
    [2.8, 2.65],
  ][i];
  return {
    obj,
    tick,
    center: new T.Vector3(0, wh[1] * 0.45, 0),
    size: new T.Vector3(wh[0], wh[1], wh[0]),
    radius: wh[0] * 0.63,
  };
}
export async function boss(i, s) {
  const obj = new T.Group(),
    witness = await human(4, { suit: -1, arm: -1 });
  obj.add(witness.obj);
  witness.obj.position.set(-3.32, 0, 1.32);
  witness.obj.rotation.y = 2.2;
  let run;
  if (s.old) {
    const a = guardian(studio(), obj);
    run = (t, m) => a.pose(t, 0, 0.36 + 0.34 * Math.sin(2 * t), 1, 0, false);
  } else if (i === 0) {
    const a = await human(5, { suit: 4, arm: 9, style: 1 });
    obj.add(a.obj);
    a.obj.scale.set(3.38, 3.04, 3.04);
    const u = a.obj.userData;
    const crown = group(u.head, 0, 0.182, -0.056);
    for (let j = -5; j <= 5; j++) {
      const h = group(crown);
      h.rotation.z = j * 0.284;
      cut(h, j % 2 ? gold : brass, 0, 0.256, 0, 0.039, j % 2 ? 0.18 : 0.245, 0.028);
    }
    wheel(crown, gold, 0, 0, 0, 0.32, 0.009);
    for (const side of [-1, 1]) {
      const f = group(u.spine);
      f.scale.x = side;
      for (let j = 0; j < 6; j++) {
        const spike = group(f, 0.16, 0.35, -0.163);
        spike.rotation.z = -0.42 - j * 0.32;
        plate(
          spike,
          j % 2 ? dark : brass,
          0,
          0,
          0,
          [
            [-0.024, 0],
            [-0.061, 0.28],
            [-0.011, 0.68 - 0.04 * j],
            [0.054, 0.325],
            [0.016, 0.03],
          ],
          0.026,
        );
        cut(spike, amber, 0, 0.274, 0.03, 0.008, 0.112, 0.006);
      }
    }
    run = (t, m) => a.tick(t, m);
  } else if (i === 1) {
    const stag = await fox(true);
    obj.add(stag.obj);
    stag.obj.rotation.y = 0.72;
    run = stag.tick;
  } else {
    const eye = group(obj, 0, 3.6, 0),
      orbits = [];
    mesh(eye, new T.SphereGeometry(1.09, 48, 32), dark);
    for (let j = 0; j < 5; j++)
      orbits.push(wheel(eye, j % 2 ? gold : jade, 0, 0, 0, 1.29 + j * 0.207, j % 2 ? 0.043 : 0.089));
    for (let k = 0; k < 18; k++) {
      const d = group(eye);
      d.rotation.z = (k * pi) / 9;
      thorn(
        d,
        k % 2 ? bone : brass,
        [
          [0, 1.02, 0],
          [0.32, 1.65, -0.28],
          [0.15, 2.16, -0.39],
          [-0.28, 2.98 + 0.39 * Math.cos(k * pi), -0.18],
        ],
        0.23,
      );
      cut(d, gem, 0, 2.49, 0.1, 0.104, 0.294, 0.1);
      cut(d, gold, 0, 0.87, 0.79, 0.119, 0.44, 0.183);
    }
    relic(eye, 0, 1.121, 0.697, amber);
    cut(eye, dark, 0, 0, 1.39, 0.094, 0.355, 0.053);
    run = (t, m) => {
      eye.position.y = 3.62 + 0.23 * Math.sin(t);
      eye.rotation.y = 0.27 * Math.sin(t * 0.74);
      eye.position.z = m === 8 ? Math.sin(t * 3) : 0;
      orbits.forEach((o, j) => o.rotation.set(t * 0.43 + j, 0.42 * t + j * 1.3, 0));
    };
  }
  return {
    obj,
    tick(t, m, d) {
      witness.tick(t, 0);
      run(t, m, d);
    },
    center: new T.Vector3(0, 3.23, 0),
    size: new T.Vector3(9, 7.26, 8),
    radius: 4.85,
  };
}

import { GLTFLoader } from '../vendor/GLTFLoader.js';
// PixelMannen CC0, rig tomkranis and glTF conversion AsoboStudio/scurest CC BY 4.0.
async function fox(ancient) {
  const { scene, animations } = await new GLTFLoader().loadAsync('visual-lab/Fox.glb');
  const g = new T.Group(),
    body = group(g);
  body.add(scene);
  const mixer = new T.AnimationMixer(scene);
  const clips = animations.map((c) => mixer.clipAction(c));
  let cur = clips[0];
  cur.play();
  mixer.update(0.01);
  body.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(scene, true),
    k = (ancient ? 3.96 : 1.04) / (box.max.y - box.min.y);
  scene.scale.multiplyScalar(k);
  scene.position.y = -box.min.y * k;
  body.updateMatrixWorld(true);
  const head = scene.getObjectByName('b_Head_05'),
    dec = group(head);
  dec.quaternion.copy(head.getWorldQuaternion(new T.Quaternion()).invert());
  dec.scale.divide(head.getWorldScale(new T.Vector3()));
  const h = head.getWorldPosition(new T.Vector3());

  body.rotation.y = Math.atan2(-h.x, h.z);
  const sz = ancient ? 3.2 : 0.81;
  dec.scale.multiplyScalar(sz);
  if (ancient) antlers(dec, 0.85, bone);
  for (let s of [-1, 1]) {
    const side = group(dec);
    side.scale.x = s;
    for (let i = 0; i < 8; i++) {
      let f = group(side, 0.098, 0.064 - i * 0.028, 0.011);
      thorn(
        f,
        i % 2 ? jade : dark,
        [
          [0, 0, 0],
          [0.093, -0.035, -0.08],
          [0.18 + i * 0.006, -0.09, -0.093 - i * 0.038],
        ],
        0.047,
      );
    }
    if (ancient)
      thorn(
        side,
        gold,
        [
          [0.072, 0, 0.187],
          [0.132, -0.13, 0.263],
          [0.169, -0.12, 0.411],
          [0.172, -0.016, 0.46],
        ],
        0.046,
      );
  }
  scene.traverse((o) => {
    if (o.isMesh) {
      o.material.color.set(ancient ? 0x70c9d4 : 0xcb9870);
      o.material.roughness = 0.83;
    }
  });
  return {
    obj: g,
    tick(t, m, dt) {
      const next = clips[m === 2 ? 2 : m === 1 || m === 8 ? 1 : 0];
      if (next !== cur) {
        cur.fadeOut(0.22);
        cur = next;
        cur.reset().fadeIn(0.22).play();
      }
      mixer.update(dt);
      const leap = m === 8 ? Math.max(0, Math.sin(t * 4)) : 0;
      body.position.y = leap * sz * 0.4;
      body.rotation.x = -leap * 0.26;
    },
    size: new T.Vector3(2.6, 1.65, 2.6),
    center: new T.Vector3(0, 0.7425, 0),
    radius: 1.51,
  };
}
