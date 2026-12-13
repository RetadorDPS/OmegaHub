import * as T from '../vendor/three.module.js';
import { loadActors, buildActor, animateActor } from '../src/actor3d.js';
import { MOVES } from '../src/combat.js';
import { movesKey, oneHanded } from '../src/data/items.js';
import { Kit, PI, tau, sin, cos, V, iron, gold, bone, oak, strap, dark, edge, gem, random } from './taller.js';
import { fit, load, faceSetup, helmSetup } from './actors.js';
import { forge, previous, stretch, arrowFor } from './forja.js';
import { suits, people, helms, slots, arsenal } from './registro.js';

const palette = [
  0x683c29, 0x775037, 0x866641, 0x334939, 0x235849, 0x9b5931, 0x41586b, 0x285275, 0x932c23, 0x33738c, 0x65405f,
  0x233d58, 0x733e34, 0x855228, 0x314463, 0x374448, 0x753038, 0x1e5869, 0x594476, 0x172b36,
];
export const outfit = (i) => Object.fromEntries(slots.map((s) => [s, i]));
// Las hombreras de gran vuelo necesitan espacio libre alrededor de un tocado alto.
export function compatible(a) {
  return !(a.arms >= 16 && [20, 23, 26, 29].includes(a.head));
}
export function normalize(a, changed) {
  if (!compatible(a)) changed === 'arms' ? (a.head = 17) : (a.arms = 13);
  return a;
}
export function partOf(bone) {
  if (/^hand|^thumb|^index|^middle|^ring|^pinky/.test(bone)) return 'hands';
  if (/arm/.test(bone)) return 'arms';
  if (/foot/.test(bone)) return 'feet';
  if (/thigh|calf/.test(bone)) return 'legs';
  return 'torso';
}
function trimArmor(armor, a, q) {
  for (const o of [...armor.children]) {
    const [bone, m] = o.name.split('__'),
      slot = partOf(bone),
      i = a[slot],
      f = i >> 2;
    const p = o.geometry.attributes.position,
      col = o.geometry.attributes.color;
    const dye = new T.Color(palette[i]),
      bronze = new T.Color([0x998267, 0xc0ad83, 0xcdb27a, 0xe3bb75, 0xe7bd65][f]);
    if (
      (slot === 'arms' && bone.startsWith('upper') && f < 3 && (m === 'steel' || m === 'gold')) ||
      (slot === 'legs' && bone.startsWith('thigh') && f < 3 && m !== 'cloth')
    ) {
      o.removeFromParent();
      continue;
    }
    if (m === 'steel' && f < 3) o.name = bone + '__' + (f === 2 ? 'cloth' : 'leather');
    for (let j = 0; j < p.count; j++) {
      let x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j);
      const cape = bone === 'spine_03' && y < 1.46 && z < -0.153;
      if (cape && i !== 17) {
        const fold = 1.46 - y;
        p.setY(j, y + fold * [0.75, 0.41, 0.035, 0.68, 0.19][f] + Math.abs(x) * (0.14 + 0.06 * (i % 4)));
        p.setX(j, x * [0.61, 0.94, 1.31, 0.87, 1.22][f]);
      }
      const tint =
        m === 'gold'
          ? bronze
          : m === 'steel'
            ? f < 3
              ? dye
              : new T.Color([0x546474, 0x93623b, 0x465269, 0x273b4b][i % 4])
            : m === 'cloth'
              ? dye
              : null;
      if (tint) {
        const k =
          m === 'cloth'
            ? 0.32 + Math.min(0.85, col.getY(j) * 11)
            : m === 'gold'
              ? 0.65 + col.getX(j) * 0.41
              : 0.71 + col.getZ(j) * 1.92;
        col.setXYZ(j, tint.r * k, tint.g * k, tint.b * k);
      }
    }
  }
  const add = (bone, k) => {
    const o = k.mesh();
    o.name = bone + '__atlas';
    // Los GLB salen indexados, el resto de accesorios usa triángulos expandidos.
    armor.add(o);
  };
  const i = a.torso,
    f = i >> 2,
    j = i % 4,
    k = new Kit(q),
    cloth = [3, palette[i]],
    metal = f < 2 ? strap : f === 2 ? cloth : dark,
    t = f === 0 ? iron : gold;
  const sides = [-1, 1];
  // El cuello, la esclavina y el faldón pertenecen a la pechera. No se apilan capas.
  if (f === 2 || f === 4 || i === 5) {
    const n = 7 + j * 2;
    for (let b = 0; b < n; b++) {
      const ang = (tau * b) / n;
      k.grid(
        4,
        4,
        (u, v) => {
          const arc = ang + ((u - 0.5) * tau) / n;
          return [
            (0.19 + 0.118 * v) * sin(arc),
            1.01 - v * ((f === 2 ? 0.625 : 0.33) + 0.052 * sin(3 * ang) + 0.077 * sin(u * PI)),
            (0.156 + 0.1 * v) * cos(arc) - 0.027,
          ];
        },
        b % 2 ? cloth : metal,
      );
      k.cord(
        [
          [0.19 * sin(ang), 1, -0.027 + 0.156 * cos(ang)],
          [0.31 * sin(ang), 0.93 - (f === 2 ? 0.625 : 0.33) - 0.052 * sin(3 * ang), -0.027 + 0.258 * cos(ang)],
        ],
        0.004,
        t,
      );
    }
  }
  for (const s of sides) {
    if (f <= 1) {
      k.flow(
        [
          [s * 0.149, 1.471, 0.079, 0.031, 0.013],
          [s * 0.115, 1.385, 0.145, 0.034, 0.013],
          [s * 0.027, 1.238, 0.174, 0.031, 0.013],
          [-s * 0.144, 1.057, 0.091, 0.023, 0.013],
        ],
        s === 1 ? strap : oak,
        6,
        true,
      );
      k.buckle(s * 0.108, 1.375, 0.165, 0.027);
      if (i === 1 || i === 4 || i === 6)
        k.plate(
          [
            [-0.055, 0],
            [0.055, 0],
            [0.052, -0.09],
            [0, -0.116],
            [-0.05, -0.09],
          ].map(([x, y]) => [x + s * 0.14, 1.014 + y]),
          0.107,
          0.046,
          strap,
        );
    } else {
      const n = f === 2 ? 3 + j : 2 + j;
      for (let a = 0; a < n; a++) {
        const x = 0.058 + 0.019 * a,
          y = 1.33 + 0.015 * a;
        k.flow(
          [
            [s * 0.015, 1.277, 0.18, 0.01],
            [s * x, y, 0.178, 0.018],
            [s * (x + 0.07), y + 0.072, 0.126, 0.002],
          ],
          a % 2 ? metal : t,
          5,
          true,
        );
      }
    }
  }
  k.clasp(0, 1.38, 0.198, 0.032 + 0.006 * j, f < 2 ? oak : gem);
  add('spine_03', k);
  for (let s of sides) {
    const b = s > 0 ? 'l' : 'r',
      i = a.arms,
      f = i >> 2,
      j = i % 4,
      arm = new Kit(q);
    const main = f < 2 ? strap : f === 2 ? [3, palette[i]] : iron;
    const layers = [1, 2, 1, 2, 3][f] + (j % 2);
    for (let u = 0; u < layers; u++) {
      const x = 0.167 + u * 0.046,
        r = [0.096, 0.112, 0.127, 0.144, 0.158][f] + j * 0.005 - u * 0.009;
      if (f === 1 && s === -1 && u > 0) continue;
      arm.grid(
        10,
        4,
        (v, w) => {
          const a = (v - 0.5) * 3.94;
          return [
            s * (x + w * (0.095 + 0.013 * j)),
            1.456 + cos(a) * (r - 0.025 * w * w),
            -0.066 + sin(a) * (r - 0.026 * w * w),
          ];
        },
        main,
      );
      arm.cord(
        Array.from({ length: 11 }, (_, l) => [
          s * (x + 0.095 + 0.013 * j),
          1.456 + cos((l / 10 - 0.5) * 3.94) * (r - 0.025),
          -0.066 + sin((l / 10 - 0.5) * 3.94) * (r - 0.026),
        ]),
        0.005,
        f < 1 ? oak : gold,
      );
    }
    if (f === 4 || i === 7)
      for (let l = 0; l <= j; l++)
        arm.flow(
          [
            [s * (0.158 + l * 0.043), 1.535, -0.063, 0.043],
            [s * (0.178 + l * 0.052), 1.608, -0.075, 0.031],
            [s * (0.2 + l * 0.057), 1.69 - l * 0.018, -0.133, 0.001],
          ],
          i === 16 ? bone : gold,
          5,
          true,
        );
    add('upperarm_' + b, arm);
    const glove = new Kit(q);
    const g = a.hands;
    glove.flow(
      [
        [s * 0.678, 1.48, -0.062, 0.025],
        [s * 0.734, 1.493, -0.062, 0.037],
        [s * (0.76 + 0.006 * (g % 4)), 1.483, -0.062, 0.019],
      ],
      g < 8 ? strap : g < 12 ? bone : iron,
      6,
      true,
    );
    for (let l = 0; l <= g % 3; l++)
      glove.stone([s * (0.701 + 0.026 * l), 1.516, -0.06], [0.01, 0.012, 0.012], g >= 16 ? gem : gold, 0);
    add('hand_' + b, glove);
    const boot = new Kit(q),
      h = a.feet;
    boot.flow(
      [
        [s * 0.092, 0.067, 0.041, 0.045],
        [s * 0.092, 0.062, 0.105, 0.054],
        [s * 0.092, 0.045 + 0.009 * (h % 4), 0.178 + 0.019 * (h % 4), 0.006],
      ],
      h < 12 ? strap : iron,
      6,
      true,
    );
    add('foot_' + b, boot);
    const legs = new Kit(q),
      l = a.legs;
    for (let n = 0; n < 1 + (l % 4); n++) {
      const y = 0.224 + n * 0.052;
      legs.cord(
        [
          [s * 0.03, y, -0.04],
          [s * 0.092, y + 0.032, 0.045],
          [s * 0.16, y, -0.04],
        ],
        0.009,
        l < 8 ? strap : gold,
      );
    }
    add('calf_' + b, legs);
  }
}
function headpiece(i, q) {
  const k = new Kit(q),
    closed = i >= 15,
    hood = [0, 3, 6, 8].includes(i),
    style = i % 5;
  const a = i % 4 === 0 ? gold : i % 4 === 1 ? edge : bone;
  const outer = hood
    ? [3, palette[i]]
    : i < 4
      ? strap
      : [0, [0x445667, 0x603e2a, 0x253e47, 0x464354, 0x293446][style]];
  const high = [0.04, 0.02, 0.005, 0.023, 0.052][style] + (i > 21 ? 0.036 : 0);
  const n = 18 + q * 9,
    point = (u, t) => {
      const b = u * tau,
        w = cos(t * 1.562),
        l = sin((t * PI) / 2);
      const rim = hood
        ? -0.059 + 0.17 * Math.max(0, cos(b)) ** 2
        : 0.049 + 0.023 * Math.abs(sin(b)) + 0.01 * cos(b * 3 + style);
      return [
        sin(b) * (0.107 + 0.007 * (i % 3)) * w,
        rim * (1 - l) + (0.178 + high) * l + 0.014 * w * cos(b * 4),
        (0.126 + 0.012 * style) * cos(b) * w - 0.017 - 0.034 * t + 0.017 * Math.max(0, cos(b)) ** 18 * w,
      ];
    };
  k.grid(n, 8, point, outer);
  for (let j of [0, 0.064])
    k.cord(
      Array.from({ length: n + 1 }, (_, l) => point(l / n, j)),
      j ? 0.0018 : 0.0047,
      hood ? strap : a,
    );
  if (hood) {
    k.grid(
      n,
      5,
      (u, t) => {
        const [x, y, z] = point(u, 0);
        const v = cos(u * tau);
        return [
          x * (1 + 0.35 * t),
          y - t * (0.053 + 0.131 * Math.max(0, v) ** 2),
          z - 0.041 * t - 0.08 * t * Math.max(v, 0),
        ];
      },
      outer,
    );
  } else {
    for (let side of [-1, 1]) {
      const h = i >= 9 ? 0.082 : 0.045;
      if (i !== 7)
        k.plate(
          [
            [0.056, 0.081],
            [0.102, 0.078],
            [0.118, 0.014],
            [0.086, -h],
            [0.055, -h * 0.45],
          ].map(([x, y]) => [side * x, y]),
          0.055,
          0.046,
          outer,
          0.005,
        );
      if (i >= 10) {
        const wings = 1 + (style % 3);
        for (let p = 0; p < wings; p++)
          k.flow(
            [
              [side * 0.093, 0.027, 0.049, 0.021],
              [side * (0.124 + 0.013 * p), 0.092, -0.002, 0.03],
              [
                side * (0.12 + 0.017 * style + 0.019 * p),
                0.154 + 0.018 * (i % 4) - 0.023 * p,
                -0.116 - 0.016 * style,
                0.001,
              ],
            ],
            p % 2 ? outer : a,
            6,
            true,
          );
      }
      k.stone([side * 0.105, 0.042, 0.049], [0.014, 0.023, 0.024], a);
    }
    if ([5, 9, 10, 12, 13].includes(i))
      k.flow(
        [
          [0, 0.103, 0.119, 0.018],
          [0, 0.044, 0.135, 0.012],
          [0, -0.022, 0.146, 0.008],
        ],
        a,
        5,
        true,
      );
    if (closed || i === 11 || i === 14) {
      const mask = (u, t) => {
        const b = (u - 0.5) * tau,
          v = cos(b);
        return [
          0.11 * sin(b) * (1 - 0.26 * t),
          0.023 +
            0.034 * Math.abs(sin(b)) -
            0.023 * Math.max(0, -v) -
            t * (0.078 + 0.029 * Math.max(0, v) ** 4 + 0.009 * style),
          (0.122 - 0.026 * t) * v + 0.02 * v ** 13 + 0.032 * (style === 1 ? 1 : 0) * t - 0.009,
        ];
      };
      k.grid(n, 5, mask, outer);
      for (let p = 0; p < 1 + style; p++)
        k.cord(
          Array.from({ length: n + 1 }, (_, l) => mask(l / n, 0.15 + 0.17 * p)),
          0.0027,
          a,
        );
      if (closed) {
        k.grid(
          n,
          5,
          (u, t) => [0.099 * sin(u * tau), -0.074 + t * 0.216, 0.113 * cos(u * tau) - 0.009],
          [3, 0x080f13],
        );
        for (let s of [-1, 1])
          k.cord(
            [
              [s * 0.017, 0.038, 0.108],
              [s * 0.057, 0.052, 0.095],
              [s * 0.072, 0.057, 0.078],
            ],
            0.0023,
            gem,
          );
      }
    }
  }
  if (!hood) {
    for (let j = 0; j <= style; j++) {
      const u = (j - style * 0.5) * 0.084;
      k.cord(
        Array.from({ length: 11 }, (_, l) => point(u, l / 10)),
        0.0038,
        a,
      );
    }
    k.clasp(0, 0.089, 0.111 + style * 0.011, 0.016, i > 8 ? gem : iron);
    if (i > 19)
      for (let j = 0; j < 3 + style; j++) {
        const b = (j * tau) / (3 + style);
        k.flow(
          [
            [0.075 * sin(b), 0.125, 0.09 * cos(b) - 0.017, 0.026],
            [0.099 * sin(b), 0.188, 0.114 * cos(b) - 0.022, 0.017],
            [0.12 * sin(b), 0.216 + 0.07 * cos(2 * b) ** 2, 0.134 * cos(b) - 0.028, 0],
          ],
          j % 2 ? outer : a,
          6,
          true,
        );
      }
  }
  return k.mesh();
}
let fibers;
function hair(person, q) {
  const i = person.i,
    r = random(i + 2),
    g = new T.BufferGeometry(),
    verts = [],
    uv = [],
    ix = [];
  const n = (q + 2) * 32;
  for (let a = 0; a < n; a++) {
    let angle = a * 2.399,
      stage = r() * 0.94,
      base = verts.length / 3;
    for (let j = 0; j <= 6; j++) {
      const t = j / 6,
        b = angle + 0.41 * t,
        s = Math.min(1.09, stage + 0.48 * t);
      const w = sin(s * 1.43),
        fall = Math.max(0, t + stage - 1.11);
      const y =
        0.051 +
        0.123 * cos(s * 1.43) -
        fall * (0.11 + 0.085 * (i % 2)) * Math.max(0, -cos(b)) +
        0.008 * sin(angle * 4);
      for (let d of [-1, 1]) {
        const ang = b + 0.24 * d;
        verts.push(0.092 * w * sin(ang), y, 0.123 * w * cos(ang) - 0.012 - 0.024 * fall);
        uv.push((d + 1) / 2, 1 - t);
      }
      if (j) {
        let l = base + 2 * j;
        ix.push(l - 2, l, l - 1, l - 1, l, l + 1);
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  if (!fibers) {
    fibers = new T.TextureLoader().load('art04/fibras.png');
    fibers.userData.shared = true;
  }
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      alphaMap: fibers,
      alphaTest: 0.33,
      color: [0x351b14, 0x371e18, 0x857a66, 0x6a5650, 0x1e1713, 0x672c15][i],
      side: T.DoubleSide,
      roughness: 0.84,
    }),
  );
}
export async function actor(q, a = outfit(17), person = people[0], item = arsenal[0], old = false) {
  const cap = helms[a.head],
    covered = cap?.closed;
  if (!compatible(a)) throw Error('Hombreras incompatibles con el tocado');
  const [head, armor, pleamar] = await Promise.all([
    old || covered ? null : load(person.face, q === 2 ? 2 : 0),
    old ? null : load('harness', q === 0 ? 0 : 2),
    !old && a.head === 17 ? load('helm', q) : null,
    loadActors(),
  ]);
  const model = old ? previous(item) : forge(item, q, true),
    slot = item.slot === 'shield' ? 'machete' : item.anchor;
  const obj = buildActor('player', {
    runner: true,
    look: { hairStyle: [] },
    makeWeapon: (k) => (k === item.anchor ? model : previous(arsenal[k === 'bow' ? 64 : k === 'spear' ? 52 : 1])),
  });
  const u = obj.userData;
  if (item.slot === 'shield') u.shield.add(model);
  if (slot === 'machete') u.weapons.machete.userData.onBlade(item.slot === 'shield' ? 'espada_bronce' : item.base);
  const arrow = slot === 'bow' ? arrowFor(model) : null;
  let blink;
  if (!old) {
    u.root.traverse((o) => {
      if (o.isSkinnedMesh) o.visible = false;
    });
    u.meshes.parts = {};
    u.meshes.hair = [];
    u.meshes.shoes = null;
    if (head) {
      blink = faceSetup(head, q);
      const skin = head.getObjectByName('skin'),
        locks = head.getObjectByName('locks');
      skin.material.color.set([0xfff6ea, 0xffe6ce, 0xeac09b, 0xcea488, 0x965c44, 0xd18c60][person.i]);
      if (person.age >= 50) locks.material.color.setScalar(2.4);
      if (!cap) head.add(hair(person, q));
      u.head.add(head);
    }
    if (pleamar) {
      helmSetup(pleamar);
      u.head.add(pleamar);
    } else if (cap) u.head.add(headpiece(cap.i, q));
    trimArmor(armor, a, q);
    fit(obj, armor);
    obj.scale.set([1, 0.93, 1.09, 0.98, 1.04, 0.94][person.i], [1, 0.977, 1.027, 1, 0.987, 1.033][person.i], 1);
  }
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
    }
  });
  const p = {
    health: 100,
    stamina: 100,
    weapon: slot,
    weapons: [slot],
    armor: {},
    bladeId: item.slot === 'shield' ? 'espada_bronce' : item.base,
    shieldId: item.slot === 'shield' ? item.base : null,
    x: 0,
    y: 0,
    dir: PI / 2,
    body: PI / 2,
    pitch: 0,
  };
  const move = (MOVES[movesKey(item.base)] || MOVES.espada)[0];
  function tick(t, pose = 0, speed = null, air = null) {
    const f = t % 1.85,
      dur = move.wind + move.act + move.rec;
    const draw = pose === 3 && slot === 'bow' ? Math.min(1, f * 1.25) * Math.min(1, (1.85 - f) * 10) : 0;
    const v = speed ?? (pose === 1 ? 1.56 : pose === 2 ? 4.7 : 0);
    Object.assign(p, {
      moving: v > 0.01,
      running: v > 3,
      speedNow: v,
      crouch: pose === 6,
      guard: pose === 4,
      stance: pose === 3 || pose === 4,
      draw,
      atk:
        pose === 3 && slot !== 'bow' && f < dur
          ? { move, t: f, id: Math.floor(t / 1.85) + 1, weapon: slot }
          : null,
      mv: air ?? (pose === 5 && f < 0.78 ? { st: 'air', t: f, jumped: true } : null),
      vz: 4 - 10 * f,
    });
    animateActor(obj, p, t);
    blink?.(t, p.guard || !!p.atk);
    if (arrow) {
      obj.updateMatrixWorld(true);
      const hand = u.armR.hand.localToWorld(new V(0, -0.085, 0.015));
      const pos = stretch(model, draw, hand);
      if (pos) {
        arrow.visible = draw > 0.06;
        arrow.position.copy(pos);
        arrow.quaternion.setFromUnitVectors(new V(0, 0, -1), new V(0, 0, -0.04).sub(pos).normalize());
      }
    }
  }
  return { obj, head: u.head, model, tick };
}
