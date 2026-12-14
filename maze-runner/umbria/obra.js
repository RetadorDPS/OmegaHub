import * as T from '../vendor/three.module.js';
import { floor, ground, arches, lights, props, inside, clamp, N, X, Z, line } from './plan.js';
import { stone } from './lumbre.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const iron = [0.26, 0.235, 0.21],
  brass = [0.87, 0.6, 0.28],
  wood = [0.45, 0.28, 0.155],
  ash = [0.8, 0.78, 0.7],
  ivory = [1.11, 1.08, 1.02],
  black = [0.12, 0.105, 0.094];
const V = T.Vector3;
// Geometría consolidada por tramos. Caras exteriores y base enterrada se omiten.
export class Batch {
  constructor() {
    this.pos = [];
    this.n = [];
    this.c = [];
    this.k = [];
    this.off = [];
    this.faces = [];
  }
  quad(a, b, c, d, ink = ash, k = 1, shift = [0, 0], grad = null) {
    const u = new V().fromArray(b).sub(new V().fromArray(a)),
      v = new V().fromArray(d).sub(new V().fromArray(a));
    u.cross(v).normalize();
    if (k === 0 && u.y < 0) u.negate();
    let j = this.pos.length / 3;
    for (const [i, p] of [a, b, c, d].entries()) {
      this.pos.push(...p);
      this.n.push(u.x, u.y, u.z);
      this.k.push(k);
      this.off.push(...shift);
      this.c.push(...(grad?.[i] || ink));
    }
    this.faces.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  box(x, y, z, w, h, d, c = ash, k = 1, rot = 0) {
    const ring = (Y) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) => [
        x + (i * w * cos(rot) + j * d * sin(rot)) * 0.5,
        Y,
        z + (j * d * cos(rot) - i * w * sin(rot)) * 0.5,
      ]);
    const a = ring(y),
      b = ring(y + h);
    this.quad(...b, c, k);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(a[i], a[j], b[j], b[i], c, k);
    }
    if (y > 0.1) this.quad(...a.reverse(), c, k);
  }
  turn(x, y, z, profile, c = ash, k = 1, n = 10) {
    let r;
    for (const [h, w] of profile) {
      const b = Array.from({ length: n }, (_, i) => [
        x + w * sin((tau * i) / n),
        y + h,
        z + w * cos((tau * i) / n),
      ]);
      if (r)
        for (let i = 0; i < n; i++) {
          let j = (i + 1) % n;
          this.quad(r[i], r[j], b[j], b[i], c, k);
        }
      r = b;
    }
  }
  beam(a, b, r, s, c, k = 3, n = 6) {
    const A = new V(...a),
      B = new V(...b),
      dir = B.clone().sub(A).normalize();
    const u = new V(0, 1, 0);
    if (Math.abs(dir.y) > 0.94) u.set(1, 0, 0);
    u.cross(dir).normalize();
    const v = dir.clone().cross(u);
    function pt(p, t, r) {
      return p
        .clone()
        .addScaledVector(u, r * cos(t))
        .addScaledVector(v, r * sin(t))
        .toArray();
    }
    for (let j = 0; j < n; j++) {
      let l = (tau * j) / n,
        h = (tau * (j + 1)) / n;
      this.quad(pt(A, l, r), pt(A, h, r), pt(B, h, s), pt(B, l, s), c, k);
    }
  }
  mesh(material) {
    const g = new T.BufferGeometry();
    for (const [id, a, count] of [
      ['position', this.pos, 3],
      ['normal', this.n, 3],
      ['ink', this.c, 3],
      ['kind', this.k, 1],
      ['shift', this.off, 2],
    ])
      g.setAttribute(id, new T.Float32BufferAttribute(a, count));
    g.setIndex(this.faces);
    g.computeBoundingSphere();
    return new T.Mesh(g, material);
  }
}
export async function build(scene) {
  const env = await stone(),
    sectors = new Map(),
    moving = [],
    fires = [],
    chunks = [];
  let seed = 414;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function cell(x, z) {
    const i = Math.floor(x / 5),
      j = Math.floor(z / 5),
      id = i + 32 * j;
    if (!sectors.has(id)) sectors.set(id, { b: new Batch(), x: 5 * i + 2.5, z: 5 * j + 2.5 });
    return sectors.get(id).b;
  }
  function dynamic(b, x, y, z, id) {
    const m = b.mesh(env.mat);
    m.position.set(x, y, z);
    m.name = id;
    scene.add(m);
    moving.push(m);
    return m;
  }
  function fern(b, x, y, z, h, wet = false) {
    const a = rnd() * tau;
    for (let i = 0; i < 7; i++) {
      const t = a + 2.4 * i,
        r = h * (0.34 + 0.57 * rnd()),
        l = h * (0.52 + rnd() * 0.66),
        w = 0.082 * l;
      const c = wet
        ? [0.21 + rnd() * 0.2, 0.36 + rnd() * 0.28, 0.14]
        : [0.22 + rnd() * 0.17, 0.26 + rnd() * 0.17, 0.085];
      const p = (u, v, Y) => [
        x + r * u * sin(t) + w * v * cos(t),
        y + l * Y,
        z + r * u * cos(t) - w * v * sin(t),
      ];
      const start = p(0, 0, -0.045),
        tip = p(1, 0, 0.54 + rnd() * 0.58),
        mid = p(0.4, 0, 0.69);
      for (let s of [-1, 1]) b.quad(start, p(0.47, s, 0.59), tip, mid, c, 3);
    }
  }
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  // Desgaste y oclusión de contacto continuos, incluidos los encuentros de esquina.
  function tint(x, z) {
    let a = 0;
    for (const [i, j] of dirs)
      if (!floor(x + i * 0.46, z + j * 0.46) || !floor(x + i * 0.46 - 0.03, z + j * 0.46 - 0.03)) a++;
    const wet = x > 10 && z > -24 && z < 0;
    let k = (0.9 + 0.08 * cos(x * 2 + z) * sin(z * 0.95)) * (a ? 0.54 : 1);
    for (const o of props) if (inside(o, x, z, 0.57)) k *= 0.7;
    return [k * (wet ? 0.77 : 1), k * (wet ? 1.18 : 1), k * (a ? 0.61 : 0.97)];
  }
  function pt(x, z) {
    return [x, ground(x, z), z];
  }
  for (let z = -52; z < 12; z++)
    for (let x = -28; x < 21; x++) {
      if (!floor(x, z)) continue;
      let b = cell(x + 0.5, z + 0.5);
      const corners = [pt(x, z), pt(x, z + 1), pt(x + 1, z + 1), pt(x + 1, z)];
      b.quad(
        ...corners,
        ash,
        0,
        [0, 0],
        corners.map(([u, , v]) => tint(u, v)),
      );
      for (const [i, j] of dirs) {
        if (floor(x + i, z + j)) continue;
        const cx = x + 0.5 + i * 0.5,
          cz = z + 0.5 + j * 0.5,
          span = (z < -34 ? 6.4 : 3.47) + 0.13 * sin(cx + cz * 0.82);
        const f = (t, y, l = 0) => {
          let u = cx + t * j + l * i,
            v = cz - t * i + l * j;
          return [u, ground(cx + t * j, cz - t * i) + y, v];
        };
        let shift = [-i * 0.34, -j * 0.34];
        for (const [h, v, low, high] of [
          [-0.08, 0.49, [0.35, 0.37, 0.22], [0.84, 0.85, 0.66]],
          [0.49, span, ivory, [0.73, 0.69, 0.65]],
        ]) {
          b.quad(f(-0.5, h), f(0.5, h), f(0.5, v), f(-0.5, v), ash, 1, shift, [low, low, high, high]);
        }
        const y = ground(cx, cz);
        // Remate con canto roto y junta retraída.
        const H = span + rnd() * 0.09;
        for (const [l, h, a, d] of [
          [-0.08, H + 0.14, -0.098, H + 0.05],
          [-0.098, H + 0.05, -0.05, span - 0.16],
        ]) {
          b.quad(f(-0.492, d, a), f(0.492, d, a), f(0.492, h, l), f(-0.492, h, l), ash, 1, shift);
        }
        b.quad(
          f(-0.49, H + 0.14, -0.08),
          f(0.49, H + 0.14, -0.08),
          f(0.49, H + 0.11, 0.41),
          f(-0.49, H + 0.11, 0.41),
          [0.55, 0.54, 0.49],
          1,
          [-i * 0.61, -j * 0.61],
        );
        if ((i ? z : x) % 5 === 0) {
          // Contrafuerte somero, sin ocupar el eje de paso.
          for (let n = 0; n < 5; n++) {
            let h = span / 5;
            b.box(
              cx - i * 0.074,
              y + h * n,
              cz - j * 0.074,
              i ? 0.14 : 0.64,
              h - 0.015,
              i ? 0.64 : 0.14,
              [0.73, 0.71, 0.67],
            );
          }
          b.box(cx - i * 0.1, y + 0.27, cz - j * 0.1, i ? 0.24 : 0.74, 0.15, i ? 0.74 : 0.24, ivory);
        }
        const wet = cx > 10 && z > -22;
        for (let m = 0; m < (wet ? 7 : 4); m++) {
          const [u, h, v] = f(rnd() - 0.5, 0.015, -0.09 - rnd() * 0.37);
          let r = 0.045 + rnd() ** 3 * 0.17;
          if (rnd() < 0.42)
            b.turn(
              u,
              h - 0.065,
              v,
              [
                [0, r],
                [0.047, r * 1.1],
                [r * 0.63 + 0.04, r * 0.34],
                [r * 0.72 + 0.04, 0.001],
              ],
              [0.29, 0.29, 0.2],
              3,
              4,
            );
          else if (rnd() < (wet ? 0.93 : 0.67))
            fern(b, u, h - 0.011, v, (0.11 + rnd() ** 2 * 0.328) * (wet ? 1.8 : 1), wet);
        }
        // Fragmentos de esquisto, liquen y trébol en las juntas húmedas.
        if (wet || rnd() < 0.59) {
          const t = rnd() - 0.5;
          for (let n = 0; n < (wet ? 18 : 10); n++) {
            const [u, h, v] = f(t + rnd() * 0.44 - 0.22, 0.012, -0.115 - rnd() ** 2 * 0.46);
            const r = 0.021 + rnd() * 0.053;
            b.quad(
              [u - r, h, v],
              [u - r * 0.32, h + r * 0.86, v + r * 0.47],
              [u + r, h + r * 0.38, v],
              [u + r * 0.34, h + 0.012, v - r * 0.84],
              n % 5 ? [0.23, 0.31 + rnd() * 0.17, 0.084] : [0.47, 0.36, 0.19],
              3,
            );
          }
        }
        if ((rnd() < 0.15 || wet) && z > -35) {
          let u = f(0.08, span, -0.125);
          const len = 2 + Math.floor(rnd() * 8);
          for (let k = 1; k <= len; k++) {
            const v = f(0.14 * sin(k * 0.82), span - k * 0.31, -0.15);
            b.beam(u, v, 0.023, 0.021, [0.23, 0.25, 0.085], 3, 3);
            for (const s of [-1, 1]) {
              const leaf = f(0.14 * sin(k * 0.82) + s * 0.096, span - k * 0.31 - 0.12, -0.23);
              b.quad(u, [leaf[0], leaf[1] + 0.14, leaf[2]], leaf, v, [0.22, 0.31 + rnd() * 0.08, 0.14], 3);
            }
            u = v;
          }
        }
      }
    }
  for (const [x, z, width, rot] of arches) {
    const b = cell(x, z),
      y = ground(x, z),
      r = width * 0.5 - 0.13;
    const p = (a, w, h) => [x + (rot ? h : w * cos(a)), y + 2.56 + w * sin(a), z + (rot ? w * cos(a) : h)];
    for (let j = 0; j < 13; j++) {
      const a = (j * PI) / 13,
        l = a + 0.237,
        t = r + (j === 6 ? 0.64 : 0.43);
      for (let s of [-0.38, 0.38])
        b.quad(p(a, r, s), p(l, r, s), p(l, t, s), p(a, t, s), j === 6 ? [1.24, 1.05, 0.74] : ivory, 1);
      for (let q of [r, t]) b.quad(p(a, q, -0.38), p(l, q, -0.38), p(l, q, 0.38), p(a, q, 0.38), ash, 1);
    }
    for (const s of [-1, 1]) {
      const [u, , v] = p(0, s * r, 0);
      b.turn(
        u,
        y,
        v,
        [
          [0, 0.27],
          [0.25, 0.25],
          [0.39, 0.19],
          [2.28, 0.19],
          [2.44, 0.32],
          [2.59, 0.31],
        ],
        ivory,
        1,
        8,
      );
    }
  }
  for (const [k, x, z, w, d, h] of props) {
    const b = cell(x, z),
      y = ground(x, z);
    if (k === 'pilar') {
      b.box(x, y, z, 1.19, 0.25, 1.19, ash);
      b.turn(
        x,
        y,
        z,
        [
          [0.25, 0.59],
          [0.48, 0.57],
          [0.54, 0.43],
          [h - 0.5, 0.41],
          [h - 0.42, 0.48],
          [h - 0.34, 0.5],
          [h - 0.3, 0.445],
          [h - 0.16, 0.64],
          [h, 0.63],
          [h, 0.001],
        ],
        ivory,
        1,
        10,
      );
      for (let t of [0.6, h - 0.48])
        b.turn(
          x,
          y,
          z,
          [
            [t, 0.45],
            [t + 0.079, 0.46],
          ],
          brass,
          3,
        );
    } else if (k === 'tinaja') {
      b.turn(
        x,
        y,
        z,
        [
          [0, 0.21],
          [h * 0.62, w * 0.45],
          [h * 0.89, 0.158],
          [h, 0.171],
          [h, 0.123],
          [h * 0.72, 0.125],
          [h * 0.69, 0],
        ],
        wood,
        3,
        11,
      );
      b.turn(
        x,
        y,
        z,
        [
          [h * 0.68, w * 0.435],
          [h * 0.72, w * 0.41],
        ],
        brass,
        3,
        11,
      );
    } else if (k === 'tumba' || k === 'terraza' || k === 'tocón' || k === 'trepa') {
      b.box(x, y, z, w, h - 0.14, d, ash);
      b.box(x, y + h - 0.14, z, w + 0.055, 0.14, d + 0.06, ivory);
      if (k === 'tumba') {
        b.box(x, y + h, z, 0.12, 0.038, 1.84, brass, 3);
        b.box(x, y + h, z - 0.35, 0.73, 0.038, 0.12, brass, 3);
        b.turn(
          x,
          y + h,
          z - 0.65,
          [
            [0, 0.21],
            [0.16, 0.122],
            [0.26, 0.001],
          ],
          [0.21, 0.65, 0.95],
          4,
          6,
        );
      }
    } else if (k === 'sello' || k === 'tapiz') {
      const m = new Batch();
      if (k === 'sello') {
        for (let i = -6; i <= 6; i++) {
          m.box(i * 0.31, 0, 0, 0.102, h, 0.11, iron, 3);
          m.turn(
            i * 0.31,
            0,
            0,
            [
              [0, 0.004],
              [0.28, 0.136],
              [0.32, 0.04],
            ],
            brass,
            3,
            5,
          );
        }
        for (let t of [0.42, 1.96, 2.1, 3.8]) m.box(0, t, 0, w, 0.121, 0.19, iron, 3);
        m.box(0, 1.25, 0, 0.64, 0.78, 0.26, brass, 3);
        m.box(0, 1.44, 0.14, 0.08, 0.28, 0.06, black, 3);
      } else {
        m.box(0, 0, 0, 0.32, 3.8, 2.25, ash);
        for (let t of [-1, 1])
          m.beam([0.19, 1, t * 0.27], [0.19, 1.84, -t * 0.27], 0.034, 0.03, [0.36, 0.74, 0.72], 4);
      }
      dynamic(m, x, y, z, k);
    } else if (k === 'bajo' || k === 'salto' || k === 'raíz') {
      const a = k === 'bajo',
        v = k === 'raíz',
        l = y + (a ? h + 0.42 : 0.31);
      b.beam(
        [x - 0.056, l, z - d * 0.52].map((e, i) => (v ? [x - w * 0.51, l, z][i] : e)),
        v ? [x + w * 0.51, l, z] : [x + 0.05, l, z + d * 0.52],
        a ? 0.46 : 0.34,
        a ? 0.46 : 0.285,
        v ? wood : ivory,
        v ? 3 : 1,
        10,
      );
      if (v)
        for (let s of [-1, 1])
          b.beam([x + s * 0.79, l, z], [x + s * 1.2, l + 0.05, z + s * 0.6], 0.14, 0.046, wood);
      else
        for (let s of [-1, 1])
          b.beam(
            [x + s * 0.035, l, z + s * d * 0.38],
            [x + s * 0.04, l, z + s * d * 0.46],
            a ? 0.51 : 0.37,
            a ? 0.51 : 0.37,
            brass,
          );
    } else if (k === 'árbol') {
      let q = [x, y, z];
      for (let i = 0; i < 6; i++) {
        const a = [x + 0.57 * sin(i * 1.15), y + i * 0.83 + 0.86, z + 0.36 * cos(i)];
        b.beam(q, a, 0.69 - i * 0.091, 0.66 - i * 0.09, [0.24, 0.19, 0.119], 3, 9);
        for (let n = 0; n < 6; n++) {
          const lip = (p, w) => [p[0] + sin(n * 1.05) * w, p[1], p[2] + cos(n * 1.05) * w];
          b.beam(lip(q, 0.625 - i * 0.09), lip(a, 0.535 - i * 0.09), 0.088, 0.05, [0.32, 0.205, 0.135], 3, 4);
        }
        if (i > 1) {
          let tip = [a[0] + sin(i * 4.2) * 2.1, a[1] + 1.7, a[2] + 2 * cos(i * 4.2)];
          b.beam(a, tip, 0.29, 0.047, wood);
          for (let j = 0; j < 11; j++)
            fern(b, tip[0] + 0.4 * cos(j), tip[1] - 0.3, tip[2] + 0.4 * sin(j), 1.2, true);
        }
        q = a;
      }
      for (let j = 0; j < 13; j++) {
        const t = j * 2.39;
        b.beam([x, 0.87, z], [x + 1.86 * cos(t), -0.036, z + 1.96 * sin(t)], 0.4, 0.046, [0.31, 0.24, 0.13]);
        fern(b, x + 1.31 * cos(t), 0, z + 1.32 * sin(t), 0.84, true);
      }
    } else if (k === 'cofre' || k === 'caja' || k === 'banco') {
      b.box(x, y, z, w - 0.054, h * 0.79, d - 0.054, iron, 3);
      for (let j = 0; j < 6; j++) {
        const c = j % 2 ? wood : [0.51, 0.34, 0.19];
        b.box(x + (w * (j - 2.5)) / 6, y + 0.008, z, w / 6 - 0.014, h * 0.78, d, c, 3);
      }
      for (let s of [-1, 1]) {
        b.box(x + s * w * 0.34, y, z, 0.089, h * 0.8, d + 0.035, iron, 3);
        for (const l of [0.13, 0.71])
          b.beam(
            [x + s * w * 0.34, y + l * h, z + d / 2 + 0.011],
            [x + s * w * 0.34, y + l * h, z + d / 2 + 0.045],
            0.027,
            0.023,
            brass,
          );
      }
      if (k === 'cofre') {
        const lid = new Batch();
        for (let j = 0; j < 5; j++) lid.box(0, j * 0.042, 0.39, w, 0.049, 0.84 - j * j * 0.028, wood, 3);
        for (let s of [-1, 1]) lid.box(0.41 * s, 0, 0.39, 0.083, 0.234, 0.813, brass, 3);
        lid.box(0, -0.111, 0.84, 0.16, 0.22, 0.059, [1, 0.72, 0.26], 4);
        dynamic(lid, x, y + h * 0.8, z - 0.39, 'lid');
      } else {
        for (let i = 0; i < 5; i++)
          b.box(
            x,
            y + h * 0.77,
            z + ((i - 2) * (d + 0.12)) / 5,
            w + 0.12,
            0.14,
            (d + 0.12) / 5 - 0.013,
            wood,
            3,
          );
        for (let j = 0; j < 6; j++)
          b.turn(
            x + sin(j * 3.78) * 0.55,
            y + h * 0.77 + 0.14,
            z + cos(j * 3.78) * 0.28,
            [
              [0, 0.11],
              [0.19, 0.12],
              [0.25, 0.047],
              [0.36, 0.052],
              [0.36, 0],
            ],
            j % 2 ? brass : [0.16, 0.59, 0.52],
            3,
            7,
          );
      }
    }
  }
  for (const [x, z, h, dx, dz] of lights) {
    const b = cell(x, z),
      y = h + ground(x, z);
    b.beam([x - dx * 0.29, y - 0.63, z - dz * 0.29], [x, y - 0.45, z], 0.085, 0.054, iron);
    b.turn(
      x,
      y,
      z,
      [
        [-0.7, 0.038],
        [-0.08, 0.105],
        [0, 0.001],
      ],
      wood,
      3,
      8,
    );
    for (let j of [-0.51, -0.22, -0.13])
      b.turn(
        x,
        y,
        z,
        [
          [j, 0.092],
          [j + 0.062, 0.128],
        ],
        j === -0.13 ? brass : iron,
        3,
        8,
      );
    fires.push([x, y, z]);
  }
  // Bronce labrado y pequeñas hornacinas. Se funden con el tramo al construir.
  function relic(x, y, z, r) {
    const k = cell(x, z);
    k.turn(
      x,
      y,
      z,
      [
        [0, 0.44 * r],
        [0.19 * r, 0.38 * r],
        [0.26 * r, 0.26 * r],
        [0.31 * r, 0.37 * r],
        [0.39 * r, 0.083 * r],
        [0.45 * r, 0],
      ],
      brass,
      3,
    );
    for (const s of [-1, 1]) {
      k.beam([x, y + 0.38 * r, z], [x + s * 0.43 * r, y + 0.96 * r, z], 0.086 * r, 0.039 * r, brass);
      k.beam(
        [x + s * 0.43 * r, y + 0.96 * r, z],
        [x + s * 0.22 * r, y + 1.23 * r, z],
        0.04 * r,
        0.003,
        brass,
      );
    }
    k.turn(
      x,
      y,
      z,
      [
        [0.5 * r, 0],
        [0.82 * r, 0.175 * r],
        [1.16 * r, 0],
      ],
      [0.44, 0.85, 0.98],
      4,
      6,
    );
  }
  relic(-26, 0.06, -20, 0.9);
  relic(3.2, 1.023, 5.55, 0.56);
  function votives(x, y, z, n) {
    const k = cell(x, z);
    for (let i = 0; i < n; i++) {
      const u = x + rnd() * 0.69 - 0.34,
        v = z + rnd() * 0.53 - 0.25,
        h = 0.091 + 0.25 * rnd();
      k.turn(
        u,
        y,
        v,
        [
          [0, 0.053],
          [h, 0.044],
          [h, 0.004],
        ],
        [0.93, 0.75, 0.49],
        3,
        6,
      );
      k.turn(
        u,
        y + h,
        v,
        [
          [0.013, 0.018],
          [0.044, 0.034],
          [0.139, 0],
        ],
        [1, 0.68, 0.23],
        4,
        4,
      );
    }
  }
  for (const s of [-1, 1]) {
    votives(-15.65 + s * 2.7, 0.01, -33.16, 9);
    votives(s * 3, 1.61, -49.7, 12);
    votives(-26 + s * 1.14, 0, -20, 8);
    const k = cell(s * 4, -50);
    for (let j = 0; j < 4; j++) {
      const x = s * (2.88 + j * 1.41),
        z = -51.57;
      k.turn(
        x,
        1.58,
        z,
        [
          [0, 0.61],
          [0.64, 0.52],
          [0.82, 0.38],
          [4 + j * 0.48, 0.31],
          [4.2 + j * 0.48, 0.53],
          [4.7 + j * 0.48, 0.46],
          [4.7 + j * 0.48, 0.01],
        ],
        ash,
      );
      k.turn(
        x,
        1.58,
        z,
        [
          [1.04, 0.39],
          [1.18, 0.39],
        ],
        brass,
        3,
      );
    }
    // Fragmentos de estandartes de lino desgarrado.
    for (const [x, z, height] of [
      [s * 4.82, -48.9, 6.6],
      [-15 + s * 3.62, -33.74, 3.54],
      [s * 1.55, -22.08, 3.53],
    ]) {
      const b = cell(x, z);
      b.beam([x - 0.63, height, z], [x + 0.63, height, z], 0.06, 0.06, brass);
      for (let j = -4; j <= 4; j++) {
        const dx = j * 0.108,
          u = x + dx,
          v = z + 0.052 * cos(j * 2.07);
        const h = height - 1.6 - 0.42 * rnd() - 0.38 * (1 - Math.abs(j) * 0.25);
        b.quad(
          [u - 0.055, h, v],
          [u + 0.056, h + 0.17 * rnd(), v],
          [u + 0.056, height, z],
          [u - 0.055, height, z],
          j % 2 ? [0.48, 0.088, 0.034] : [0.39, 0.057, 0.032],
          3,
        );
        b.quad(
          [u - 0.055, h + 0.135, v + 0.012],
          [u + 0.055, h + 0.164, v + 0.012],
          [u + 0.055, h + 0.21, v + 0.013],
          [u - 0.055, h + 0.2, v + 0.013],
          brass,
          3,
        );
      }
      for (const i of [-1, 1])
        b.beam([x + i * 0.22, height - 0.53, z + 0.082], [x, height - 1.2, z + 0.082], 0.033, 0.009, brass);
    }
  }
  // Estantería y bastidor del refugio.
  const bench = cell(4, 5);
  for (let n = 0; n < 3; n++) bench.box(3.66, 1.22 + n * 0.51, 4.27, 2.38, 0.092, 0.44, wood, 3);
  for (let i = 0; i < 4; i++) {
    const x = 2.98 + i * 0.45;
    bench.turn(
      x,
      1.32,
      4.28,
      [
        [0, 0.117],
        [0.19, 0.13],
        [0.24, 0.056],
        [0.31, 0.04],
        [0.324, 0],
      ],
      i % 2 ? brass : [0.08, 0.41, 0.42],
      3,
      7,
    );
  }
  for (let s of [-1, 1]) {
    bench.box(3.66 + s * 1.14, 0.02, 4.28, 0.116, 2.41, 0.116, wood, 3);
    const k = cell(s * 3, 11);
    for (let i = 0; i < 6; i++) k.box(s * 3, 0.019, 10.94 + i * 0.136, 1.91, 0.094, 0.132, wood, 3);
    k.box(s * 3, 0.13, 11.31, 1.83, 0.13, 0.73, [0.36, 0.205, 0.115], 3);
    k.box(s * 3.61, 0.26, 11.31, 0.47, 0.14, 0.67, [0.69, 0.62, 0.49], 3);
  }
  // Rueda votiva del fondo de la basílica.
  const apse = cell(0, -51);
  for (let j = 0; j < 36; j++) {
    const p = (i, r) => [r * cos((i * tau) / 36), 5.24 + r * sin((i * tau) / 36), -51.2];
    for (let r of [2.28, 2.56, 3.37]) apse.beam(p(j, r), p(j + 1, r), 0.058, 0.058, brass);
    apse.beam(p(j, 2.31), p(j + 0.38, j % 3 ? 2.89 : 3.39), 0.057, 0.04, [1, 0.59, 0.21], 4, 4);
  }
  for (const { b, x, z } of sectors.values()) {
    const m = b.mesh(env.mat);
    scene.add(m);
    chunks.push({ x, z, m });
  }
  const fire = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { time: env.u.time },
      vertexShader: `varying vec2 v;varying float seed;
 void main(){v=uv-.5;vec4 o=instanceMatrix[3];seed=o.x*8.+o.z;vec4 p=modelViewMatrix*o;p.xy+=position.xy*2.08;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 v;varying float seed;uniform float time;
 void main(){float a=time*7.+seed; vec2 p=v;
 p.x+=.014*sin(a+p.y*28.)+.008*cos(a*1.7-p.y*62.);
 float h=length(vec2(p.x*2.37,p.y*(1.16+.2*cos(a))));
 float t=1.-smoothstep(.032,.077,h+max(0.,p.y*.35));
 float g=exp(-length(v)*10.)*(.46+.085*sin(a));
 gl_FragColor=vec4(vec3(1.,.51,.115)*g+vec3(1.,.76,.22)*t+vec3(1.,.89,.63)*(1.-smoothstep(.006,.045,h)),1.);}`,
    }),
    fires.length,
  );
  fire.frustumCulled = false;
  scene.add(fire);
  const M = new T.Matrix4();
  function update(p, t, yaw, range, delta) {
    env.reveal(p, range);
    const u = env.u;
    u.hero.value.set(p.x, p.y, p.z);
    u.rear.value.set(sin(yaw), cos(yaw));
    u.time.value = t;
    u.range.value = range;
    let closest = Infinity,
      count = 0;
    for (const [x, y, z] of fires) {
      const dist = (x - p.x) ** 2 + (z - p.z) ** 2;
      const behind = (x - p.x) * sin(yaw) + (z - p.z) * cos(yaw);
      const side = Math.abs((x - p.x) * cos(yaw) - (z - p.z) * sin(yaw));
      if (
        behind > 2.15 ||
        (side < 1.47 && behind > 0.17) ||
        dist > range * range ||
        !line(p.x, p.z, x, z, p.gate, p.secret)
      )
        continue;
      if (closest > dist) {
        closest = dist;
        u.torch.value.set(x, y, z);
      }
      fire.setMatrixAt(count++, M.makeTranslation(x, y + 0.045, z));
    }
    if (closest === Infinity) u.torch.value.set(p.x + 5, p.y + 5, p.z + 3);
    fire.count = count;
    fire.instanceMatrix.needsUpdate = true;
    u.flick.value = 0.98 + 0.034 * sin(t * 8) + 0.026 * sin(14 * t);
    for (const { m, x, z } of chunks) {
      m.visible = false;
      if (Math.hypot(p.x - x, p.z - z) > range + 4) continue;
      for (let i = -2; !m.visible && i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          if (
            env.pixels[(z + j + Z - 0.5) * 4 * N * 1 + (x + i + X - 0.5) * 2] ||
            env.pixels[((z + j + Z - 0.5) * 2 + 1) * 2 * N + (x + i + X - 0.5) * 2 + 1]
          ) {
            m.visible = true;
            break;
          }
        }
    }
    for (const m of moving) {
      const a = m.position;
      if (m.name === 'sello') a.y = Math.min(5, a.y + (p.gate ? delta * 2.9 : 0));
      if (m.name === 'tapiz') a.y = Math.max(-4, a.y - (p.secret ? delta * 2.5 : 0));
      if (m.name === 'lid' && p.opened.has(a.x)) m.rotation.x = Math.max(-1.68, m.rotation.x - delta * 3.9);
    }
    return closest;
  }
  return { update, env, chunks, moving };
}
