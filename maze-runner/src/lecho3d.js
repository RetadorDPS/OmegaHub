import * as T from '../vendor/three.module.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const shade = [0x243b2b, 0x354527, 0x4f6339, 0x6a7642, 0x968240];
export function* wildGround(kit, r) {
  const { body, detail, light, water, petals, bark, near, rand, block, drum, ribbon, arch, shadow, lamp } = kit;
  const s = r.sid;
  function rock(m, x, y, z, w, h, d, c, n = 0) {
    const g = new T.IcosahedronGeometry(1, n),
      a = g.attributes.position,
      q = rand() * 6;
    for (let i = 0; i < a.count; i++) {
      const X = a.getX(i),
        Y = a.getY(i),
        Z = a.getZ(i),
        k = 1 + 0.14 * sin(X * 4 + Y * 2 + q) * cos(Z * 7 + Y * 4) + 0.07 * sin(Z * 13 + X * 6 + q);
      a.setXYZ(i, (X * k + Y * 0.12) * w, Y * h * (0.98 + 0.07 * cos(q + X * 5)), Z * d * k);
    }
    g.computeVertexNormals();
    m.add(g, c, x, y, z);
  }
  function frond(x, z, h, n, marsh = false) {
    const phi = rand() * 6.2;
    for (let k = 0; k < n; k++) {
      const a = phi + 2.39 * k + .19 * sin(13*k+phi),
        co = cos(a),
        si = sin(a),
        tilt = (0.48 + rand() * 0.63) * (marsh ? 0.32 : 0.93),
        L = h * (0.5 + 0.54 * rand()),
        w = L * (marsh ? 0.044 : 0.13);
      detail.cloth(
        (u, v) => {
          const d = tilt * L * v ** 1.5,
            b = w * (2 * u - 1) * sin(PI * v);
          return [x + co * d + si * b, L * (v - 0.58 * tilt * v * v) + Math.abs(b) * 0.36, z + si * d - co * b];
        },
        1,
        4,
        shade[1 + Math.floor(rand() * 4)],
      );
    }
  }
  function vine(x, y, z, len, density) {
    const q = rand() * tau;
    const stem = (v) => [x + sin(v * 5 + q) * 0.12 * v, y - len * v, z + 0.1 * cos(v * 3 + q) * v];
    ribbon(detail, [stem(0), stem(0.33), stem(0.66), stem(1)], 0.038, 0.006, 0x604935, 5);
    if (!near) return;
    for (let k = 0; k < density; k++) {
      const [u, v, w] = stem(k / density),
        dx = (k % 2 ? 1 : -1) * (0.12 + rand() * 0.17),
        dz = rand() * 0.25;
      detail.cloth(
        (t, s) => [
          u + dx * s,
          v - 0.24 * s + 0.19 * (t - 0.5) * sin(s * PI),
          w + dz * s + (t - 0.5) * 0.11 * sin(s * PI),
        ],
        1,
        2,
        shade[k % 4],
      );
    }
  }
  function leafCard(x, y, z, angle, size, lean) {
    const g = new T.PlaneGeometry(size, size * 0.85, 3, 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / size,
        v = p.getY(i) / size;
      p.setZ(i, size * (0.18 * cos(u * 3.14) + 0.13 * sin(v * 4) + 0.04 * rand()));
    }
    g.rotateX(lean).rotateY(angle);
    const a = g.attributes.position,
      uv = g.attributes.uv,
      start = petals.xyz.length / 3;
    for (let i = 0; i < a.count; i++) {
      petals.xyz.push(x + a.getX(i), y + a.getY(i), z + a.getZ(i));
      petals.st.push(uv.getX(i), uv.getY(i));
    }
    for (const i of g.index.array) petals.ix.push(i + start);
    g.dispose();
  }
  function tree(x, z, h, R) {
    const moss = 0x627143,
      wood = 0xb49675;
    const sign = x < 0 ? -1 : 1;
    shadow(x, z, 3.8, 3.6);
    const knots = [
      [x, 0, z],
      [x + 0.09, 1, z - 0.15],
      [x + sign * 0.25, 3.41, z + 0.2],
      [x - sign * 0.41, 5.3, z - 0.13],
      [x + sign * 0.49, h * 0.7, z + 0.6],
      [x - sign * 1.17, h, z + 1],
    ];
    ribbon(bark, knots, R * 0.94, 0.18, wood, 24);
    for (let a = 0; a < 11; a++) {
      const q = (tau * a) / 11 + .16*sin(7*a+x),
        u = cos(q),
        v = sin(q);
      const d = R * (1.35 + rand() * 1.23);
      ribbon(
        bark,
        [
          [x + u * 0.36, 4.48, z + 0.24 * v],
          [x + 0.68 * u * R, 2.41, z + 0.64 * v * R],
          [x + u * R * 0.85, 0.68, z + v * R * 0.8],
          [x + u * d * 0.67, 0.21, z + v * d * 0.6],
          [x + u * d, -0.04, z + v * d],
        ],
        0.158 + 0.12 * rand(),
        0.045,
        a % 3 ? wood : moss,
        8,
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = j * 2.39,
        u = cos(a),
        v = sin(a),
        reach = 2.6 + rand() * 2.9,
        y = 4.18 + j * h * 0.046;
      const limb = new T.CatmullRomCurve3(knots.map((p) => new T.Vector3(...p)));
      const origin = limb.getPointAt(Math.min(0.96, y / h)).toArray();
      const b = [x + u * reach * 0.59, y + 1, z + v * reach * 0.59],
        end = [x + u * reach, y + 2.56, z + v * reach];
      ribbon(bark, [origin, [x + u, y + 0.59, z + v], b, end], 0.37, 0.071, wood);
      const count = near ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const px = end[0] + sin(i * 4) * 1.12,
          pz = end[2] + cos(i * 4) * 1.03,
          py = end[1] - 0.82 + rand() * 1.42;
        bark.beam(b, [px, py, pz], 0.113, wood, 0.026, 4);
        leafCard(px, py, pz, a, 4 + rand(), 0.4 + rand() * 0.5);
        leafCard(px, py + 0.13, pz, a + 1.58, 3.8 + rand(), 1.15);
        if (near) leafCard(px, py - 0.38, pz, a + 0.62, 3.7 + rand(), 0.16);
      }
      if (j % 2 === 0) vine(...b, y * 0.79, near ? 24 : 6);
    }
  }
  function crystal(x, y, z, d, h, c) {
    const q = rand() * 6.28,
      dir = [0.24 * h * cos(q), h, 0.24 * h * sin(q)];
    const point = (u, v) => {
      const a = tau * u + q,
        rad = d * (v === 1 ? 0.018 : 1 - 0.26 * v);
      return [x + dir[0] * v + cos(a) * rad, y + dir[1] * v, z + dir[2] * v + sin(a) * rad];
    };
    for (let i = 0; i < 5; i++) {
      const m = i === 2 ? light : detail;
      m.cloth((u, v) => point((u + i) / 5, v), 1, 4, i === 2 ? 0x84e7dd : i % 2 ? c : 0x366680);
    }
  }
  for (const a of r.parts) {
    yield;
    const w = a.x1 - a.x0,
      d = a.y1 - a.y0,
      x = (a.x1 + a.x0) * 0.5 - r.x,
      z = (a.y1 + a.y0) * 0.5 - r.z,
      h = a.h;
    if (['tejo', 'tocón', 'mangle'].includes(a.style)) tree(x, z, h, w * 0.51);
    if (a.style === 'caido') {
      ribbon(
        body,
        [
          [x - w / 2, 0.36, z],
          [x - 0.4, 0.46, z + 0.06],
          [x + w / 2, 0.43, z],
        ],
        0.53,
        0.39,
        0x5e4129,
        9,
      );
      for (let j = 0; j < 4; j++) rock(detail, x + 1 - j * 0.7, 0.78, z, 0.6, 0.18, 0.42, shade[j], 1);
    }
    if (a.style === 'poste') {
      body.beam([x, 0, z], [x, h, z], 0.18, 0x5d4834, 0.142, 8);
      for (let j = 0; j < 4; j++) drum(detail, x, 1.03 + j * 0.059, z, 0.19, 0.055, 0xad875c);
    }
    if (a.style === 'tarima') {
      for (let j = 0; j < 13; j++)
        block(
          body,
          x,
          h * 0.5,
          z + ((j - 6) * d) / 13,
          w - rand() * 0.08,
          h,
          d / 13 - 0.022,
          j % 3 ? 0x76513b : 0x94613a,
        );
      for (let j = 0; j < 9; j++) {
        const y = 4.17 + 0.75 * (1 - Math.abs(j - 4) * 0.25);
        for (const sign of [-1, 1])
          block(body, x + sign * 0.96, y, z + 0.48 * (j - 4), 2.34, 0.13, 0.53, j % 2 ? 0x91694c : 0x754630);
        block(detail, x + (j - 4) * 0.46, 4.14, z + 1.96, 0.122, 0.17, 0.43, 0x915e33);
      }
      for (const a of [-1, 1]) {
        body.beam([x + a * 1.54, 4.19, z - 2.12], [x + a * 1.54, 4.19, z + 2.12], 0.138, 0x573a28);
        body.beam([x - 2.09, 4.12, z + a * 1.84], [x + 2.09, 4.12, z + a * 1.84], 0.138, 0x573a28);
        detail.beam([x + a * 1.54, 4.19, z + 1.56], [x + a * 1.54, 3.19, z + 1.56], 0.024, 0x8e704c);
        lamp(x + a * 1.54, 2.77, z + 1.56, 0.63);
      }
      for (let i of [-1, 1])
        for (let j of [-1, 1]) {
          detail.beam([x + 1.55 * i, 4.22, z + j * 1.55], [x, 4.92, z], 0.151, 0x5b4129);
          vine(x + i * 1.47, 4.32, z + j * 1.59, 1.31 + rand() * 1.59, 13);
        }
      for (let j = 0; j < 7; j++)
        block(body, x + (j - 3) * 0.51, 2.64, z - 1.6, 0.47, 2.67 + rand(), 0.085, 0x6b513d);
      lamp(x, h, z, 0.91);
    }
    if (a.style === 'aguja' || a.style === 'cornisa') {
      shadow(x, z, w, d);
      for (let j = 0; j < 7; j++) {
        const R = w * 0.53 * (1 - (a.style === 'cornisa' ? 0.003 : 0.079) * j);
        rock(body, x + 0.23 * sin(j * 4), (h * (j + 0.45)) / 7, z, R, h * 0.18, R, j % 2 ? 0x495258 : 0x65696b, 1);
      }
      if (a.style === 'cornisa') {
        for (let j = 0; j < 4; j++)
          rock(body, x, h * 0.45, z + (j - 1.5) * 0.51, w * 0.51, h * 0.58, d * 0.25, 0x696b69, 1);
        block(body, x, h - 0.135, z, w * 0.98, 0.27, d * 0.97, 0x696b69);
      }
      for (let j = 0; j < 6; j++) {
        const q = rand() * tau;
        crystal(
          x + 0.44 * w * cos(q),
          0.09,
          z + 0.44 * w * sin(q),
          0.14 + rand() * 0.19,
          0.49 + rand() * (a.style === "cornisa" ? .68 : 2.33),
          0x4babab,
        );
      }
    }
    if (near && (a.style === 'pilar' || a.style === 'nicho') && rand() < 0.55)
      vine(x + 0.3, h, z + 0.46 * w, h * 0.5, 18);
    if (near && !['grada', 'tarima', 'poste'].includes(a.style)) {
      const plants = [1, 3, 5, 7].includes(s);
      for (let j = 0; j < (plants ? 14 : 6); j++) {
        const a = rand() * tau,
          d = w * 0.48 + 0.26 + rand() * 0.74,
          px = x + cos(a) * d,
          pz = z + sin(a) * d;
        if (Math.abs(px) < 0.74 || Math.abs(pz) < 0.74) continue;
        rock(
          detail,
          px,
          0.056,
          pz,
          0.06 + rand() * 0.18,
          0.069 + rand() * 0.11,
          0.11 + rand() * 0.16,
          s === 6 ? 0x652e1c : 0x787263,
        );
        if (plants && s !== 7) frond(px, pz, s === 5 ? 1.15 : 0.66, 6, s === 5);
      }
    }
  }
  if (s === 3 || s === 5) {
    for (let i = 0; i < (near ? 100 : 23); i++) {
      const x = (rand() - 0.5) * 16,
        z = (rand() - 0.5) * 16;
      if (Math.abs(x) < 1.17 || Math.abs(z) < 0.89) continue;
      if (s === 3) {
        frond(x, z, 0.43 + rand() * 0.65, 5);
        if (i % 4 === 0) rock(detail, x, 0.018, z, 0.56, 0.27, 0.39, shade[i % 3], 1);
      } else if (z > 1.26) {
        drum(detail, x, 0.162, z, 0.052 + rand() * 0.19, 0.016, shade[i % 5], 0.115, 8);
        if (i % 7 === 0) drum(detail, x, 0.175, z, 0.074, 0.074, 0xd4bea0, 0.024, 6);
      }
    }
  }
  if (s === 7) {
    // Puente mineral irregular, con una grieta de luz entre dos estratos.
    for (let k = 0; k < 2; k++) {
      const z0 = k === 0 ? -8.96 : 0.49;
      body.cloth(
        (u, v) => {
          const a = PI * u;
          return [
            9.4 * cos(a),
            3.25 +
              sin(a) * 7.19 +
              0.57 * cos(u * 18 + v * 11) +
              0.69 * sin(tau * v * 4 + u * 3) +
              0.33 * sin(u * 88),
            z0 + v * 8.46,
          ];
        },
        near ? 35 : 18,
        near ? 15 : 8,
        k ? 0x676262 : 0x535466,
      );
      for (let i = 0; i < 34; i++) {
        const x = (rand() - 0.5) * 14,
          z = z0 + rand() * 8;
        const y = 3.25 + 7.19 * Math.sqrt(1 - (x * x) / (9.4 * 9.4));
        const h = 2 + rand() * 3.43;
        body.beam([x, y + 1.76, z], [x + rand() * 0.5, y + 1.76 - h, z], 0.45 + rand() * 0.63, 0x5a5554, 0.014, 5);
      }
    }
  }
  if (s === 3) {
    for (let j = 0; j < 3; j++) {
      const u = 3.56 + j * 0.19;
      arch(-7.49, -u, 3.15, -3.19, 4.6 + j * 0.37, 0.47, 0.74, 0x64705a, 0.72);
    }
  }
  if (s === 5 || s === 7 || s === 3) {
    const R = s === 5 ? 8.21 : s === 7 ? 4.75 : 2.56;
    water.cloth(
      (u, v) => {
        const q = u * tau,
          a = v * R * (1 + 0.07 * sin(8 * q) + 0.044 * cos(5 * q));
        return [
          (s === 3 ? 4.67 : 0) + cos(q) * a,
          s === 5 ? 0.165 : 0.063,
          (s === 3 ? 4.86 : 0) + sin(q) * a * (s === 7 ? 0.64 : 1),
        ];
      },
      54,
      3,
      s === 5 ? 0x526755 : s === 7 ? 0x255765 : 0x447670,
    );
    if (near)
      for (let j = 0; j < 59; j++) {
        const a = rand() * tau,
          d = R * (0.83 + 0.18 * rand()),
          x = (s === 3 ? 4.67 : 0) + d * cos(a),
          z = (s === 3 ? 4.86 : 0) + d * sin(a) * (s === 7 ? 0.64 : 1);
        if (s === 5 && Math.abs(z) > 1 && Math.abs(x) > 1) frond(x, z, 1.2 + rand() * 0.86, 7, true);
        else rock(detail, x, 0.066, z, 0.31, 0.16, 0.28, 0x535846);
      }
  }
}
