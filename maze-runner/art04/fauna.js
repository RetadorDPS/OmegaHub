import * as T from '../vendor/three.module.js';
import { BeastModel, hasBeast } from '../src/beast3d.js';
import { speciesV } from '../src/data/species.js';
import { Kit, V, cos, sin, tau, PI, iron, gold, bone, dark, oak, gem, rust, random } from './taller.js';

function native(d) {
  if (!hasBeast(d.base)) throw Error('Sin plantilla ' + d.base);
  const g = { id: 7, x: 0, y: 0, fx: 0, fy: 1, posture: 'warn', state: 1, V: speciesV(d.base) },
    m = new BeastModel(d.base, g);
  m.heading = PI / 2;
  m.walk = 0;
  m.root.traverse((o) => (o.userData.keep04 = true));
  let last = 0;
  return {
    obj: m.root,
    dispose: () => m.dispose(),
    tick(t, p) {
      const dt = Math.max(0.001, Math.min(0.1, t - last));
      last = t;
      g.y += dt * (p === 2 ? 4 : p === 1 ? 2 : 0);
      const f = t % 1.6;
      g.atk =
        p === 3 && f < 1.2
          ? {
              kind: 'bite',
              phase: f < 0.5 ? 'wind' : f < 0.7 ? 'strike' : 'recover',
              t: f < 0.5 ? f : f < 0.7 ? f - 0.5 : f - 0.7,
            }
          : null;
      m.update(g, t, dt, { night: false });
      m.root.position.set(0, 0, 0);
    },
  };
}
// Altura de cadera, semiancho, fondo, pares de patas, revestimiento, pigmento y familias anatómicas.
const forms = [
  [0.68, 0.216, 0.56, 2, 10, 0x96623e, 'cat tuft'],
  [0.21, 0.27, 0.68, 2, 8, 0x416155, 'tail sail'],
  [1.01, 0.19, 0.39, 1, 10, 0x879a91, 'bird'],
  [0.24, 0.29, 0.4, 2, 10, 0x49332b, 'dig'],
  [0.54, 0.13, 0.47, 2, 8, 0x4c7039, 'bug praying'],
  [0.12, 0.24, 0.53, 0, 9, 0x97805e, 'snail'],
  [0.78, 0.18, 0.42, 1, 8, 0xad7241, 'runner tail'],
  [0.205, 0.167, 0.89, 0, 8, 0x255265, 'tail fin'],
  [0.34, 0.54, 0.39, 4, 8, 0x456479, 'bug crab'],
  [0.93, 0.43, 0.88, 2, 10, 0x482f24, 'ox mane'],
  [0.59, 0.14, 0.4, 3, 8, 0x722d20, 'bug wings fire'],
  [0.86, 0.204, 0.175, 1, 9, 0x71503f, 'man'],
  [1.12, 0.21, 0.6, 3, 10, 0x5c4232, 'tuft antler'],
  [0.37, 0.52, 0.52, 2, 9, 0x395036, 'frog'],
  [0.77, 0.36, 0.25, 1, 6, 0x775940, 'man hood'],
  [0.93, 0.28, 0.53, 1, 10, 0x314454, 'bird triple'],
  [0.42, 0.43, 0.8, 2, 8, 0x45535e, 'dig crystal'],
  [0.34, 0.31, 0.57, 4, 8, 0x582e22, 'bug crab sting'],
  [0.62, 0.34, 0.62, 4, 8, 0x313947, 'bug crystal'],
  [0.64, 0.42, 0.71, 2, 10, 0x552f22, 'mane pig fire'],
  [0.94, 0.21, 0.41, 1, 8, 0x497885, 'runner wings fin'],
  [0.64, 0.22, 0.21, 1, 9, 0x805337, 'man axe hood'],
  [0.32, 0.32, 0.5, 0, 9, 0x435546, 'squid'],
  [0.3, 0.26, 0.95, 6, 8, 0x84472e, 'bug drill fire'],
  [1, 0.38, 0.55, 3, 4, 0x58432a, 'antler tree mane'],
  [0.65, 0.51, 0.73, 0, 8, 0x155454, 'squid coral'],
  [0.98, 0.32, 0.19, 1, 0, 0x3e4a4b, 'man bell'],
  [0.92, 0.44, 0.82, 0, 8, 0x272645, 'fin wings tail fire star'],
];
const sides = [-1, 1];
export function creature(d, q) {
  if (d.category === 'nativa') return native(d);
  const idx = d.i + { salvaje: 0, alfa: 12, guardian: 24 }[d.category],
    [h, w, l, pairs, tile, col, flags] = forms[idx];
  const flag = (x) => flags.split(' ').includes(x),
    scale = idx >= 24 ? 2.45 : idx >= 12 ? 1.38 : 1;
  const skin = [tile, col],
    hide = [tile, new T.Color(col).multiplyScalar(0.42).getHex()],
    pale = [tile, new T.Color(col).lerp(new T.Color(0xdcb783), 0.33).getHex()],
    light = flag('fire') ? [7, 0xff6821] : gem;
  const obj = new T.Group(),
    body = new T.Bone(),
    k = new Kit(q),
    bones = [],
    rnd = random(idx + 345),
    bug = flag('bug');
  obj.name = d.id;
  obj.scale.setScalar(scale);
  obj.add(body);
  body.name = 'tórax';
  body.position.y = h;
  function joint(parent, name, x, y, z, make, move) {
    const b = new T.Bone(),
      g = new Kit(q);
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    make(g, b);
    b.add(g.mesh());
    bones.push((...args) => move(b, ...args));
    return b;
  }
  function thorn(g, a, b, c, r, m = bone) {
    g.flow(
      [
        [...a, r],
        [...b, r * 0.62],
        [...c, 0.0005],
      ],
      m,
      6,
    );
  }
  const depth = Math.min(w * 1.12, h * 0.88);
  k.flow(
    [
      [-0.01, 0, -l, 0.01],
      [0, 0.054, -l * 0.8, w * 0.81, depth * 0.83],
      [0, 0, -l * 0.4, w * 0.94, depth * 0.94],
      [0, 0.018, 0, w * 0.85, depth * 0.92],
      [0, 0.034, l * 0.41, w * 1.07, depth * 1.13],
      [0, 0.017, l * 0.78, w * 0.88, depth * 0.87],
      [0, 0, l, 0.01],
    ],
    skin,
    14 + q * 4,
  );
  const man = flag('man'),
    bird = flag('bird'),
    neck = man ? 0.7 : bird ? 0.54 : flag('praying') ? 0.47 : flag('tree') ? 0.32 : flag('ox') ? -0.14 : 0.05;
  const r = man ? 0.142 : bird ? 0.095 : flag('dig') ? 0.176 : Math.min(0.34, w * 0.76);
  if (man) {
    k.flow(
      [
        [0, -0.08, 0, w, 0.17],
        [0, 0.19, 0, w * 0.73, 0.125],
        [0, 0.42, 0, w * 1.22, 0.174],
        [0, 0.5, 0, w * 1.29, 0.156],
        [0, 0.64, 0, 0.087],
      ],
      skin,
    );
    if (flag('bell')) {
      for (let i = 0; i < 4; i++) {
        let y = 0.1 + i * 0.127;
        k.flow(
          [
            [0, y, 0, 0.54 - i * 0.056, 0.36 - i * 0.038],
            [0, y + 0.024, 0, 0.544 - i * 0.056, 0.36 - i * 0.038],
            [0, y + 0.115, 0, 0.437 - i * 0.056, 0.304 - i * 0.038],
          ],
          i % 2 ? dark : skin,
          16,
          true,
        );
        k.ring([0, y, 0], 0.54 - i * 0.056, 0.015, gold, 'y').scale(1, 1, 0.67);
      }
      k.clasp(0, 0.35, 0.32, 0.106, light);
    } else
      for (let i = 0; i < 12; i++) {
        let a = (tau * i) / 12;
        thorn(
          k,
          [0.21 * sin(a), 0.21, 0.15 * cos(a)],
          [0.25 * sin(a), 0, 0.19 * cos(a)],
          [0.3 * sin(a), -0.28 - 0.16 * rnd(), 0.24 * cos(a)],
          0.074,
          i % 2 ? hide : [3, 0x592c27],
        );
      }
  }
  if (flag('squid'))
    k.flow(
      [
        [0, 0, 0, w],
        [0, 0.37, 0, w * 0.92],
        [0, 0.82, -0.15, w * 0.66],
        [0, 0.99, -0.35, 0.025],
      ],
      skin,
      16,
    );
  if (flag('snail')) {
    let spiral = Array.from({ length: 57 }, (_, i) => {
      let a = i * 0.257,
        s = 0.019 * Math.exp(a * 0.209);
      return [0, 0.38 + cos(a) * s, -0.11 + sin(a) * s, s * 0.55 + 0.03, s * 0.49 + 0.024];
    });
    k.flow(spiral, [5, 0xac6e3b], 14);
    for (let i = 31; i < 56; i += 2) k.stone(spiral[i].slice(0, 3), [spiral[i][3] * 1.12, 0.045, 0.045], bone);
  }
  if (bug || flag('sail') || flag('crystal') || flag('fin') || flag('tree')) {
    for (let j = 0; j < 8; j++) {
      const z = (j - 4) * l * 0.217,
        a = Math.sin((j + 1) * 0.349);
      k.flow(
        [
          [0, 0.032, z, w * (0.72 + 0.28 * a), depth * a],
          [0, 0.052, z + l * 0.15, w * (0.74 + 0.28 * a), depth * a + 0.03],
          [0, 0, z + l * 0.23, w * 0.68, depth * 0.67],
        ],
        j % 3 === 0 ? hide : skin,
        12,
        true,
      );
      if (!bug || flag('crystal'))
        thorn(
          k,
          [0, depth * 0.7, z],
          [0, depth + 0.093 * a, z - 0.035],
          [0, depth + 0.36 * a, z - 0.16],
          0.062,
          flag('crystal') ? light : pale,
        );
    }
  }
  const muzzle = bird ? 0.46 : flag('frog') ? 0.13 : flag('drill') ? 0.59 : r * 1.34;
  const hz = man ? 0 : l * 1.06,
    hy = neck;
  for (const a of flag('triple') ? [-1, 0, 1] : [0]) {
    const x = a * 0.32,
      yy = hy - 0.175 * Math.abs(a);
    if (!man)
      k.flow(
        [
          [0, 0.01, l * 0.51, w * 0.72],
          [x * 0.5, yy * 0.5, l * 0.66, w * 0.53],
          [x, yy * 0.86, l * 0.79, r * 0.76],
          [x, yy, hz, r * 0.79],
        ],
        skin,
      );
    joint(
      body,
      'cráneo' + a,
      x,
      yy,
      hz,
      (g, b) => {
        if (flag('squid') || flag('star') || bug) {
          // Máscaras de placas superpuestas y mandíbulas laterales.
          const inside = flag('star') ? light : hide;
          g.flow(
            [
              [0, 0, -r, r],
              [0, 0.03, 0, r * 1.3, r * 0.94],
              [0, 0.03, r, r * 0.75, r * 0.57],
              [0, -0.02, r * 1.36, 0.002],
            ],
            inside,
            10,
            true,
          );
          for (let s of sides) {
            for (let j = 0; j < 4; j++) {
              const u = r * (1.12 - 0.116 * j);
              thorn(
                g,
                [s * u * 0.73, r * 0.23, r * 0.59 - j * 0.07],
                [s * u * 1.18, r * 0.56, r * 0.56 - j * 0.09],
                [s * u * 1.6, r * (1.12 + j * 0.21), -r * 0.31 - j * 0.125],
                r * 0.37,
                flag('squid') ? pale : gold,
              );
              g.stone(
                [s * u * 0.66, r * (0.27 - j * 0.112), r * (0.88 + 0.12 * j)],
                [r * 0.14, r * 0.088, r * 0.178],
                light,
              );
            }
            joint(
              b,
              'pinza' + s,
              s * r * 0.67,
              -r * 0.23,
              r * 0.54,
              (g) => {
                thorn(
                  g,
                  [0, 0, 0],
                  [s * r * 0.45, -r * 0.28, r * 0.83],
                  [-s * r * 0.49, -r * 0.09, r * 1.63],
                  r * 0.41,
                  bug ? bone : gold,
                );
              },
              (b, t, v, p) => (b.rotation.y = s * (0.12 * sin(t * 4) + 0.48 * p)),
            );
          }
        } else if (flag('bell') || flag('hood')) {
          g.flow(
            [
              [0, -r, 0, r * 1.55],
              [0, r * 0.1, 0, r * 1.18],
              [0, r, -0.024, r],
              [0, r * 1.58, -0.05, 0.001],
            ],
            flag('bell') ? gold : hide,
            12,
          );
          g.ring([0, 0, 0.162], 0.092, 0.014, gold);
          g.stone([0, 0, 0.161], [0.088, 0.09, 0.024], dark);
          g.clasp(0, 0, 0.19, 0.035, light);
        } else {
          g.flow(
            [
              [0, 0, -r, 0.01],
              [0, 0, -r * 0.51, r * 0.91, r],
              [0, 0, 0.014, r * 1.05, r * 0.87],
              [0, -0.01, r * 0.63, r * 0.82, r * 0.63],
              [0, -r * 0.18, r * 0.96, r * 0.49, r * 0.38],
              [0, -r * 0.18, muzzle, r * (bird || flag('drill') ? 0.01 : 0.38), r * 0.19],
              [0, -r * 0.27, muzzle + 0.012, 0.001],
            ],
            skin,
            16,
          );
          g.stone([0, -r * 0.14, muzzle], [r * 0.34, r * 0.19, 0.027], hide);
          joint(
            b,
            'mandíbula',
            0,
            -r * 0.38,
            0.01,
            (g) =>
              g.flow(
                [
                  [0, 0, 0, r * 0.78, r * 0.4],
                  [0, -0.015, muzzle * 0.78, r * 0.47, r * 0.21],
                  [0, 0, muzzle * 0.975, 0.004],
                ],
                pale,
              ),
            (b, t, v, s) => (b.rotation.x = 0.04 + s * 0.62),
          );
          for (let s of sides) {
            let u = s * r * 0.707;
            g.stone([u, r * 0.19, r * 0.72], [r * 0.129, r * 0.112, r * 0.133], dark);
            g.stone(
              [u, r * 0.195, r * 0.823],
              [r * 0.072, r * 0.059, r * 0.061],
              idx >= 12 ? light : [7, 0xe68c37],
            );
            g.cord(
              [
                [s * r * 0.96, r * 0.32, r * 0.23],
                [u, r * 0.37, r * 0.735],
                [s * r * 0.36, r * 0.253, r * 0.884],
              ],
              r * 0.106,
              hide,
            );
            if (flag('cat') || flag('tuft')) {
              for (let j = 0; j < 22; j++) {
                const y = r * (0.44 - rnd() * 0.82),
                  z = r * (0.16 + rnd() * 0.46);
                thorn(
                  g,
                  [u, y, z],
                  [u * 1.38, y - 0.02, z],
                  [u * (1.55 + rnd() * 0.41), y - 0.053 - rnd() * 0.055, z - 0.049],
                  0.023,
                  j % 3 ? pale : hide,
                );
              }
            }
            if (flag('cat') || flag('tuft'))
              thorn(g, [u, r * 0.53, 0], [u * 1.34, r * 1.53, -0.01], [u * 1.59, r * 2.08, -0.059], 0.064, hide);
            if (flag('pig') || flag('ox'))
              thorn(
                g,
                [u, -r * 0.41, muzzle * 0.7],
                [s * r * 1.29, -0.016, muzzle],
                [s * r * 1.14, r * 0.48, muzzle + 0.055],
                0.055,
              );
            if (flag('snail') || bug)
              thorn(g, [u, 0.03, 0], [u * 1.42, 0.16, 0.08], [u * 2, 0.24, 0.17], 0.016, hide);
            if (!bird && !bug && !man)
              for (let i = 0; i < 3; i++)
                thorn(
                  g,
                  [s * r * 0.385, -r * 0.23, muzzle * 0.85 - i * 0.029],
                  [s * r * 0.366, -r * 0.37, muzzle * 0.87 - i * 0.029],
                  [s * r * 0.344, -r * (0.69 - i * 0.09), muzzle * 0.88 - i * 0.029],
                  r * 0.068,
                );
          }
        }
      },
      (b, t, v, s) => {
        b.rotation.x = 0.037 * sin(t * 2) + 0.32 * s;
        b.rotation.y = 0.095 * sin(t) + a * 0.35;
      },
    );
  }
  const strike = new T.Object3D();
  strike.name = 'ataque';
  strike.position.set(0, hy, hz + muzzle);
  body.add(strike);
  for (let s of sides) {
    if (flag('mane') || flag('tree') || flag('cat'))
      for (let j = 0; j < 43; j++) {
        let a = rnd(),
          x = s * w * (a * 0.96),
          y = depth * (1 - a * 0.64),
          z = l * (0.25 + rnd() * 0.6);
        thorn(
          k,
          [x, y * 0.66, z],
          [x * 1.09, y + 0.038, z - 0.046],
          [x * 1.34, y + (flag('cat') ? 0.073 : 0.195) - 0.24 * a, z - 0.18],
          0.047,
          j % 3 ? hide : skin,
        );
      }
    if (flag('tree') || flag('antler') || flag('coral'))
      for (let u = 0; u < 3; u++) {
        const m = flag('coral') ? [5, 0xb9553e] : oak,
          y = flag('tree') ? 1.49 : 1;
        let last = [s * 0.13, 0.09, l * 0.47];
        for (let j = 0; j < 6; j++) {
          const x = s * (0.23 + 0.082 * j + 0.12 * u + 0.09 * sin(j * 2)),
            b = y * (0.25 + j * 0.135) - 0.18 * u,
            z = l * 0.51 - 0.26 * u + rnd() * 0.12;
          thorn(k, last, [(last[0] + x) / 2, b - 0.13, z], [x, b, z], 0.112 - 0.013 * j, m);
          k.cord([last, [x, b, z]], 0.066 - j * 0.008, m);
          thorn(
            k,
            [x, b, z],
            [x * 1.21, b + 0.132, z - 0.06],
            [x * 1.19, b + 0.31, z - 0.09],
            0.041,
            j === 5 ? light : m,
          );
          last = [x, b, z];
        }
      }
    if (man || flag('crab') || flag('praying') || flag('dig')) {
      let arm = man ? 0.49 : 0.08,
        length = man ? -0.63 : flag('praying') ? 0.47 : 0.19;
      joint(
        body,
        'brazo' + s,
        s * w * 0.86,
        arm,
        man ? 0 : l * 0.66,
        (g) => {
          const x = s * (man ? 0.22 : 0.29),
            m = flag('bell') ? gold : skin;
          g.flow(
            [
              [0, 0, 0, 0.095],
              [x * 0.43, -0.028, 0.013, 0.124],
              [x, length * 0.48, 0.09, 0.067],
              [x, length * 0.66, 0.17, 0.099],
              [x * 0.89, length, 0.29, 0.063],
              [x * 0.84, length, 0.39, 0.001],
            ],
            m,
          );
          if (flag('bell'))
            for (let i = 0; i < 3; i++) g.ring([x, length * 0.48 - i * 0.083, 0.146], 0.139, 0.035, gold, 'y');
          if (flag('crab') || flag('praying'))
            for (let a of sides)
              thorn(
                g,
                [x, length, 0.25],
                [x, length + 0.1 * a, 0.493],
                [x * 0.61, length + (flag('praying') ? -0.4 : 0.044 * a), 0.71],
                0.087,
                hide,
              );
          else
            for (let j = 0; j < 4; j++)
              thorn(
                g,
                [x * 0.8 + 0.028 * j - 0.044, length, 0.29],
                [x * 0.84 + 0.026 * j - 0.044, length - 0.039, 0.39],
                [x * 0.76 + 0.024 * j - 0.044, length - 0.105, 0.47 - j * 0.016],
                0.018,
                bone,
              );
          if (flag('axe')) {
            g.cord(
              [
                [x, -0.84, 0.086],
                [x, -0.37, 0.91],
              ],
              0.027,
              oak,
            );
            g.plate(
              [
                [-0.47, 0.69],
                [-0.65, 0.85],
                [-0.18, 0.93],
              ],
              x,
              0.03,
              iron,
            ).rotateY(PI / 2);
          }
        },
        (b, t, v, p) => (b.rotation.x = 0.28 * s * v * sin(t * 6) - p * (man ? 1 : -0.77)),
      );
    }
    if (bird || flag('wings')) {
      joint(
        body,
        'ala' + s,
        w * 0.74 * s,
        depth * 0.38,
        0,
        (g) => {
          const span = flag('star') ? 1.75 : bird ? 0.84 : 0.68;
          g.grid(
            12,
            6,
            (a, b) => [
              s * span * a,
              0.17 * sin(PI * a) - 0.09 * b,
              0.31 * (1 - b) - b * (l + 0.07) * (1 - a) - a * 0.27,
            ],
            skin,
          );
          for (let j = 0; j < 14; j++) {
            const x = s * (0.025 + (span * j) / 14);
            thorn(
              g,
              [x, 0.14 * sin(j * 0.224), 0.17 - (0.26 * j) / 14],
              [x * 1.16, 0.11, -0.26],
              [x * 1.31, -0.158, -l * (1 - j / 27) - 0.27],
              span * 0.062,
              j % 4 ? hide : flag('star') ? light : pale,
            );
          }
        },
        (b, t, v, p) =>
          (b.rotation.z = s * ((bird ? -0.29 : 0.24) + (0.113 + 0.53 * v) * sin(t * (bug ? 18 : 4)) + 0.37 * p)),
      );
    }
    for (let j = 0; j < pairs; j++) {
      const f = pairs === 1 ? 0.5 : j / (pairs - 1),
        leg = h - (man ? 0.02 : 0),
        dx = s * (bug ? 0.48 : flag('frog') ? 0.29 : 0.054),
        bend = bug ? 0.34 : -leg * 0.37;
      joint(
        obj,
        'pata' + s + '_' + j,
        s * w * (man ? 0.51 : 0.68),
        leg,
        (0.52 - f) * l * 1.24,
        (g) => {
          let b = bug ? 0.049 : Math.min(0.175, w * 0.62),
            dz = bug ? (0.47 - f) * 0.69 : 0;
          g.flow(
            [
              [0, 0.065, 0, b * 0.43],
              [dx * 0.29, 0.01, 0, b],
              [dx * 0.69, bend * 0.58, 0.048 + dz * 0.4, b * 0.91],
              [dx, bend, 0.116 + dz, b * 0.62],
              [dx * 1.15, bend - 0.077, 0.088 + dz, b * 0.69],
              [dx * 1.28, -leg * 0.74, -0.05 + dz, b * 0.397],
              [dx * 1.31, -leg + 0.052, dz, b * 0.39],
              [dx * 1.31, -leg + 0.037, dz + 0.069, b * 0.54, 0.037],
              [dx * 1.31, -leg + 0.023, dz + 0.14, 0.002],
            ],
            bug ? hide : skin,
          );
          if (!bug) {
            g.stone([dx * 1.3, -leg + 0.046, dz + 0.05], [b * 0.592, 0.051, b * 0.64], hide, 2);
            if (flag('bell'))
              for (let j = 0; j < 4; j++)
                g.flow(
                  [
                    [dx, -0.31 - j * 0.13, 0.09, 0.157],
                    [dx, -0.414 - j * 0.13, 0.046, 0.128],
                    [dx, -0.44 - j * 0.13, 0.043, 0.144],
                  ],
                  j % 2 ? dark : gold,
                  8,
                  true,
                );
          }
          for (let u = -1; u < 2; u++)
            thorn(
              g,
              [dx * 1.3 + u * 0.026, -leg + 0.05, dz + 0.062],
              [dx * 1.3 + u * 0.027, -leg + 0.03, dz + 0.112],
              [dx * 1.3 + u * 0.032, -leg + 0.006, dz + 0.165 - 0.018 * Math.abs(u)],
              0.016,
              flag('tree') ? oak : bone,
            );
        },
        (b, t, v, p, phase) => {
          const a = phase + j * 2.77 + (s * PI) / 2;
          b.position.y = leg + 0.1 * v * Math.max(0, sin(a));
          b.position.z = (0.52 - f) * l * 1.24 + 0.19 * v * cos(a);
          b.rotation.x = 0.065 * v * sin(a);
        },
      );
    }
  }
  if (flag('tail') || flag('cat') || flag('squid') || flag('sting')) {
    for (let n = 0; n < (flag('squid') ? 9 : 1); n++) {
      const a = (tau * n) / 9;
      joint(
        body,
        'apéndice' + n,
        0,
        0,
        flag('squid') ? 0 : -l * 0.77,
        (g) => {
          const path = Array.from({ length: 17 }, (_, j) => {
            const f = j / 16;
            if (flag('squid'))
              return [
                sin(a) * f * 1.44,
                0.067 - h * Math.sin(f * 2.27) + 0.14 * sin(f * 6 + n) * f,
                cos(a) * f * 1.44 + 0.25 * sin(f * 7),
                0.136 * (1 - f) + 0.008,
              ];
            if (flag('sting')) return [0, 0.47 - 0.51 * cos(f * 3.59), -0.49 * sin(f * 3.59), 0.097 - f * 0.073];
            return [
              0.22 * sin(f * 4),
              (0.05 - h * 0.53) * sin(f * 3) + 0.024,
              -f * (0.65 + l * 0.57),
              w * 0.55 * (1 - f) + 0.005,
            ];
          });
          g.flow(path, skin);
          if (flag('sting')) thorn(g, path[16].slice(0, 3), [0, 0.87, 0.41], [0, 0.69, 0.52], 0.093, light);
          if (flag('squid'))
            for (let i = 4; i < 16; i += 2) g.stone(path[i].slice(0, 3), [0.055, 0.084, 0.045], pale, 0);
        },
        (b, t, v, p) => {
          b.rotation.y = 0.22 * sin(t * 2 + n);
          b.rotation.x = 0.084 * sin(t * 2 + n) + p * (flag('sting') ? 0.79 : 0.17);
        },
      );
    }
  }
  body.add(k.mesh());
  const size = new T.Box3().setFromObject(obj).getSize(new V()).toArray();
  obj.userData.profile = { size, attack: 'ataque', joints: bones.length + 1, source: d.id };
  return {
    obj,
    strike,
    tick(t, pose = 0) {
      const v = pose === 1 ? 0.58 : pose === 2 ? 1 : 0,
        s = pose === 3 ? Math.max(0, sin(4 * t)) ** 4 : 0,
        phase = t * (pose === 2 ? 9 : 5);
      body.position.y =
        h +
        0.011 * sin(2 * t) +
        v * 0.026 * sin(phase * 2) +
        (flag('star') || flag('wings') ? 0.075 * sin(t * 3) : 0);
      body.rotation.x = 0.12 * s;
      body.position.z = 0.19 * s;
      body.scale.x = 1 + 0.016 * sin(t * 2.8);
      for (let fn of bones) fn(t, v, s, phase);
    },
  };
}
