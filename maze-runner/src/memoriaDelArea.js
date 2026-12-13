import * as T from '../vendor/three.module.js';

// R: desgaste. G: sombra de contacto distribuida por mancha, independiente de la hora.
// Se genera una vez por trazado. Los movimientos nocturnos no cambian El Área.
export function footpaths(w) {
  const b = w.blocks[4],
    d = w.decor,
    cf = d.campfire,
    c = document.createElement('canvas');
  c.width = c.height = 640;
  const g = c.getContext('2d');
  g.scale(640 / b.w, 640 / b.h);
  g.translate(-b.x0, -b.y0);
  g.fillStyle = 'black';
  g.fillRect(b.x0, b.y0, b.w, b.h);
  g.globalCompositeOperation = 'lighter';
  function patch(x, z, r, channel, weight) {
    const l = g.createRadialGradient(x, z, 0, x, z, r);
    l.addColorStop(0, 'rgba(' + channel + ',' + weight + ')');
    l.addColorStop(0.4, 'rgba(' + channel + ',' + weight * 0.64 + ')');
    l.addColorStop(1, 'rgba(' + channel + ',0)');
    g.fillStyle = l;
    g.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  const worn = (x, z, r, a) => patch(x, z, r, '255,0,0', a);
  const shade = (x, z, r, a) => patch(x, z, r, '0,255,0', a);
  function road(x, z, width) {
    const dx = x - cf.x,
      dz = z - cf.y,
      d = Math.hypot(dx, dz),
      offset = Math.sin(x + z) * Math.min(d * 0.1, 5);
    for (let j = 0; j <= d; j += 0.63) {
      const u = j / d,
        k = (offset * Math.sin(Math.PI * u)) / d;
      worn(cf.x + dx * u + dz * k, cf.y + dz * u - dx * k, width * (1 + 0.1 * Math.sin(0.63 * j)), 0.66 / width);
    }
  }
  worn(cf.x, cf.y, 5.7, 1);
  shade(cf.x, cf.y, 1.81, 1);
  for (let n = 0; n < 4; n++) {
    const a = (n * Math.PI) / 2 + 0.4;
    shade(cf.x + 2.35 * Math.cos(a), cf.y + 2.35 * Math.sin(a), 1.31, 0.86);
  }
  for (const s of d.stalls || []) {
    road(s.x, s.y, 2.1);
    shade(s.x, s.y, 2.76, 0.97);
  }
  for (const door of w.doors) {
    const x = door.x + 3,
      z = door.y + 3;
    if (x >= b.x0 - 6 && x <= b.x0 + b.w + 6 && z >= b.y0 - 6 && z <= b.y0 + b.h + 6) road(x, z, 2.84);
  }
  for (const h of d.huts) {
    const x = h.x0 + h.w / 2,
      z = h.y0 + h.h / 2;
    road(
      x + (h.door === 'w' ? -1 : h.door === 'e' ? 1 : 0) * h.w * 0.5,
      z + (h.door === 'n' ? -1 : h.door === 's' ? 1 : 0) * h.h * 0.5,
      1.62,
    );
    shade(x, z, Math.max(h.w, h.h) * 0.92, 1);
  }
  for (const { x, y, s } of d.trees) {
    shade(x, y, 1.8 * s, 1);
    shade(x + s, y - s * 0.61, 4.42 * s, 0.42);
    worn(x, y, 0.86 * s, 0.82);
  }
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  return tex;
}
export function batch(name) {
  const coords = [],
    colors = [],
    ix = [],
    uv = [];
  const c = new T.Color(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3();
  function add(geo, tint, x = 0, y = 0, z = 0) {
    const pos = geo.attributes.position,
      j = coords.length / 3,
      idx = geo.index;
    c.set(tint);
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) + x,
        b = pos.getY(i) + y,
        d = pos.getZ(i) + z;
      coords.push(a, b, d);
      const k = (0.9 + 0.11 * Math.sin(a * 21 + b * 14 + d * 53)) * Math.min(1, 0.54 + b * 0.86);
      colors.push(c.r * k, c.g * k, c.b * k);
      uv.push((a + d) * 0.81, b * 0.94 + d * 0.16);
    }
    for (let i = 0; i < (idx ? idx.count : pos.count); i++) ix.push(j + (idx ? idx.getX(i) : i));
    geo.dispose();
  }
  function beam(a, b, r, color, r2 = r, n = 6) {
    v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = v.length();
    const g = new T.CylinderGeometry(r2, r, length, n, 1, name === 'Tronco');
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize()));
    add(g, color, ...a.map((k, i) => (k + b[i]) * 0.5));
  }
  function cloth(fn, n, m, color) {
    const g = new T.PlaneGeometry(1, 1, n, m);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn((i % (n + 1)) / n, Math.floor(i / (n + 1)) / m));
    add(g, color);
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    m.name = name;
    m.receiveShadow = m.castShadow = true;
    return m;
  }
  return { beam, cloth, add, finish };
}
const { sin, cos, PI } = Math;
export function carpentry(d) {
  const { add, beam, cloth, finish } = batch('Los Primeros · entramados');
  const wood = 0x5a3725,
    bark = 0x3e291e,
    rope = 0xb88b51;
  for (const { x0, y0, w, h, kind } of d.huts) {
    const x = x0 + w / 2,
      z = y0 + h / 2,
      H = kind === 'main' ? 3.6 : 2.9,
      R = kind === 'main' ? 3.4 : 2.7;
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const a = x + s * (w / 2 - 0.49),
          b = z + t * (h / 2 - 0.49);
        beam([a, 0, b], [a, H + 0.13, b], 0.39, wood, 0.33, 9);
        add(new T.DodecahedronGeometry(0.53).scale(1, 1.38, 1), 0x6a6557, a+s*.16, 0.19, b+t*.16);
        for (let l = 0; l < 3; l++)
          beam([a, H - 0.48 + l * 0.09, b], [a, H - 0.41 + l * 0.09, b], 0.361, rope, 0.361, 9);
        beam([a, H - 0.09, b], [x, H + R + 0.16, z], 0.17, bark, 0.082);
      }
      // Jácenas y diagonales por encima del vano real de la puerta.
      for (const parallel of [true, false]) {
        const length = parallel ? w : h;
        const at = (u, y, v = 0.213) =>
          parallel ? [x + u, y, z + s * (h / 2 - v)] : [x + s * (w / 2 - v), y, z + u];
        beam(at(-length * 0.5, H - 0.18), at(length * 0.5, H - 0.18), 0.184, bark);
        for (let j of [-1, 1]) {
          beam(at(j * (length / 2 - 0.58), H - 1.42), at(j * (length / 2 - 1.73), H - 0.23), 0.108, wood);
          beam(at(j * (length / 2 - 1.82), 0), at(j * (length / 2 - 1.82), H), 0.101, wood);
        }
        // Dos faldones solapados con borde deshilachado.
        for (let band = 0; band < 3; band++)
          cloth(
            (u, v) => {
              const q = band * 0.222 + v * 0.268,
                r = 1 - q;
              return at(
                (u - 0.5) * (length + 1.94) * r,
                H + R * q + 0.13 + 0.04 * sin(u * 109) - 0.15 * (1 - v) * (0.6 + 0.4 * sin(u * 86 + band)),
                (parallel ? h : w) * 0.5 * (1 - r) - 1.04 * r,
              );
            },
            18,
            1,
            [0x795131, 0x936a3e, 0xb18a54][band],
          );
      }
    }
    const a = x + w * 0.21,
      b = z + h * 0.18;
    for (let i = 0; i < 8; i++)
      add(
        new T.BoxGeometry(0.83, 0.268, 0.87).rotateY(0.052 * sin(i)),
        i % 2 ? 0x655a4d : 0x877363,
        a,
        H + R * 0.53 + i * 0.268,
        b,
      );
    add(new T.BoxGeometry(1.05, 0.164, 1.04), bark, a, H + R * 0.53 + 2.25, b);
  }
  const { x, y: z } = d.campfire;
  // Corte de cada asiento y hendiduras radiales.
  for (let i = 0; i < 4; i++) {
    const a = PI * 0.5 * i + 0.4;
    const at = (u, v, h) => [x + cos(a) * (2.35 + u) - sin(a) * v, h, z + sin(a) * (2.35 + u) + cos(a) * v];
    for (const s of [-1, 1]) {
      beam(at(0, 0.6 * s, 0.2), at(0, 0.607 * s, 0.2), 0.182, 0x95623c, 0.179, 11);
      beam(at(0, 0.607 * s, 0.2), at(0, 0.61 * s, 0.2), 0.107, 0x784929, 0.113, 11);
      beam(at(0.091, 0.612 * s, 0.032), at(0.02, 0.612 * s, 0.204), 0.007, bark, 0.003, 4);
    }
    for (let j = 0; j < 9; j++) {
      const t = 0.29 * j - 1.22;
      beam(
        at(sin(t) * 0.205, -0.536, 0.2 + cos(t) * 0.205),
        at(sin(t) * 0.198, 0.546, 0.2 + cos(t) * 0.198),
        0.016,
        j % 2 ? bark : wood,
        0.009,
        4,
      );
    }
  }
  // Caldero colgado de tres ramas, cuerdas, rescoldos y restos de leña.
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3 + 0.3;
    beam(
      [x + 1.15 * cos(a), 0, z + 1.15 * sin(a)],
      [x - 0.15 * cos(a), 2.52, z - 0.15 * sin(a)],
      0.074,
      wood,
      0.038,
    );
  }
  for (let i = 0; i < 5; i++) beam([x, 2.12 + i * 0.042, z], [x, 2.16 + i * 0.042, z], 0.123, rope, 0.123, 9);
  beam([x, 2.17, z], [x, 1.52, z], 0.015, bark);
  add(new T.TorusGeometry(0.318, 0.014, 5, 21, PI), 0x2d2925, x, 1.161, z);
  add(
    new T.LatheGeometry(
      [
        [0, 0.693],
        [0.27, 0.733],
        [0.371, 0.853],
        [0.368, 0.981],
        [0.299, 1.139],
        [0.34, 1.172],
        [0.309, 1.192],
      ].map((p) => new T.Vector2(...p)),
      16,
    ),
    0x302b26,
    x,
    0,
    z,
  );
  for (let j = 0; j < 68; j++) {
    const a = j * 2.39,
      r = 1.26 + 0.26 * sin(j * 77);
    add(
      new T.IcosahedronGeometry(0.034 + 0.023 * cos(a * 7)),
      j % 3 ? bark : 0x91816a,
      x + cos(a) * r,
      0.015,
      z + r * sin(a),
    );
  }
  // Los puestos se ajustan a su orientación y conservan sus objetos y cajas de interacción.
  for (const s of d.stalls || []) {
    if (s.mat) continue;
    const a = -s.face - PI / 2;
    const at = (u, y, v) => [s.x + cos(a) * u + sin(a) * v, y, s.y - sin(a) * u + cos(a) * v];
    const dye = { silas: 0x426064, teo: 0xc2924a, mara: 0x417469, brann: 0x883f2c }[s.id] || rope;
    for (const t of [-1, 1]) {
      beam(at(t, 0, 0.76), at(t, 3.54, 0.76), 0.066, bark, 0.042);
      beam(at(t, 0, -0.52), at(t, 2.49, -0.52), 0.067, bark, 0.043);
      beam(at(t, 2.22, -0.78), at(t, 3.22, 0.78), 0.049, wood);
      for (let j = 0; j < 4; j++) beam(at(t, 1.6 + j * 0.05, -0.52), at(t, 1.64 + j * 0.05, -0.52), 0.077, rope);
    }
    beam(at(-1.22, 3.22, 0.76), at(1.22, 3.22, 0.76), 0.055, wood);
    beam(at(-1.22, 2.22, -0.78), at(1.22, 2.22, -0.78), 0.063, wood);
    for (let j = 0; j < 7; j++) {
      const col = j === 1 || j === 5 ? 0xd4ba81 : dye;
      cloth(
        (u, v) =>
          at(-1.16 + (u + j) * 0.331, 2.26 + v - 0.162 * sin(PI * v) + 0.02 * cos(PI * 2 * u), -0.82 + v * 1.63),
        3,
        4,
        col,
      );
      cloth(
        (u, v) => at(-1.16 + (u + j) * 0.331, 2.26 - v * (0.17 + 0.115 * sin(u * PI)), -0.82 - 0.05 * v),
        5,
        1,
        col,
      );
    }
    cloth(
      (u, v) => at(0.98 - u * 0.389, 3.24 - v * (0.97 - 0.4 * u), 0.759 + 0.069 * sin(u * 7.7 + v * 3)),
      5,
      5,
      dye,
    );
  }
  return finish();
}

// El tronco conserva la matriz de instancia de los árboles de la partida.
export function bole() {
  const { beam, finish } = batch('Tronco');
  const trunk = (t) => [0.105 * sin(t * 4.83), t, 0.071 * sin(t * 6.28)];
  // Crear en metros, normalizar la altura sólo al terminar.
  const at = (t) => {
    const [x, y, z] = trunk(t);
    return [x, y * 6, z];
  };
  for (let j = 0; j < 6; j++) {
    const r = (t) => 0.31 - 0.179 * t + 0.126 * Math.exp(-t * 26);
    beam(at(j / 6), at((j + 1) / 6), r(j / 6), 0x99745c, r((j + 1) / 6) + 0.012, 8);
  }
  for (let a = 0; a < 5; a++) {
    const t = a * 2.39,
      h = 0.41 + 0.088 * a;
    const v = (r, y) => [cos(t) * r, y, sin(t) * r];
    const end = v(1.37 - 0.067 * a, h * 6 + 0.645);
    beam(at(h), end, 0.098, 0xffffff, 0.012, 5);
    beam(v(0.09, 0.82), v(0.52, 0.17), 0.16, 0xffffff, 0.113, 5);
    beam(v(0.5, 0.18), v(1.12 + 0.32 * sin(t), -0.038), 0.114, 0xffffff, 0.024, 5);
  }
  const mesh = finish(),
    g = mesh.geometry;
  mesh.material.dispose();
  g.scale(1, 1 / 6, 1);
  return g;
}

export function verge(w) {
  const d = w.decor,
    { cloth, finish } = batch('Ribera y sotobosque');
  let seed = w.seed || 7;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Rozas alrededor de árboles y de los zócalos. La altura de cada brizna
  // depende del grupo y disminuye en el borde.
  function patch(x, z, r) {
    const clr = [0x747239, 0x697737, 0x596331, 0x889046, 0xac8f4e][Math.floor(rand() * 5)];
    for (let j = 0; j < 6; j++) {
      const a = rand() * 6.28,
        k = rand(),
        u = x + cos(a) * r * k,
        b = z + sin(a) * r * k;
      if (w.grid[0][Math.floor(b) * w.W + Math.floor(u)] !== 0) continue;
      const h = (0.19 + 0.23 * rand()) * (1 - 0.38 * k);
      const box = d.box;
      if (box && Math.abs(u - box.x0 - box.size/2) < box.size/2 + 0.95 &&
          Math.abs(b - box.y0 - box.size/2) < box.size/2 + 0.95) continue;
      for (let f = 0; f < 3; f++) {
        const t = a + 2.39 * f,
          s = sin(t),
          c = cos(t);
        cloth(
          (l, v) => {
            const bend = h * (0.84 * v * v + 0.166 * v),
              width = (l - 0.5) * 0.084 * (1 - 0.938 * v);
            return [u + s * bend + c * width, h * v - 0.018, b + c * bend - s * width];
          },
          1,
          1,
          clr,
        );
      }
    }
  }
  for (const t of d.trees) {
    for (let j = 0; j < 4; j++) patch(t.x + cos(j * 2.39) * t.s, t.y + sin(j * 2.39) * t.s, 0.76);
  }
  for (const h of d.huts)
    for (let j = 0; j < h.w; j += 1.3)
      for (const s of [-1, 1])
        if (Math.abs(j - h.w / 2) > 1.3) patch(h.x0 + j, h.y0 + (s > 0 ? h.h + 0.1 : -0.1), 0.58);
  for (let j = 0; j < 33; j++) {
    const a = j * 2.39,
      r = 5.8 + rand() * 5;
    patch(d.campfire.x + cos(a) * r, d.campfire.y + sin(a) * r, 1.14);
  }
  const mesh = finish();
  mesh.castShadow = false;
  return mesh;
}

// Mobiliario fijo. Las cajas originales siguen en el índice de cámara.
// Evitar combinar vidrio, luces y mapas que deban conservar su propia respuesta.
export function joinMarket(group) {
  group.updateMatrixWorld(true);
  const wood = batch('Tablones y utensilios'),
    iron = batch('Herrajes');
  let n = 0,
    k = 0;
  group.traverseVisible((o) => {
    const m = o.material;
    if (
      !o.isMesh ||
      o.isSkinnedMesh ||
      Array.isArray(m) ||
      !m?.color ||
      m.transparent ||
      m.map ||
      m.emissive?.getHex() ||
      m.vertexColors
    )
      return;
    const metal = m.metalness > 0.38;
    const bucket = metal ? iron : wood;
    if (metal) k++;
    else n++;
    bucket.add(o.geometry.clone().applyMatrix4(o.matrixWorld), m.color);
    o.visible = false;
  });
  if (n) group.add(wood.finish());
  if (k) {
    const bolts = iron.finish();
    bolts.material.dispose();
    bolts.material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.48, roughness: 0.56 });
    group.add(bolts);
  }
}

// Se conservan las matrices de autor. Compactar sólo al pasar a otra banda.
export function woodLine(group, trees, bark, leaf, near, broad, pine) {
  const limit = trees.length;
  const far = new T.InstancedMesh(new T.CylinderGeometry(0.131, 0.345, 1, 6, 1, true), bark, limit);
  const tops = [broad, pine].map((o, i) => {
    const g = o.geometry.clone();
    // 12 tarjetas distribuidas por toda la copa, no sólo las inferiores.
    const ix = g.index.array,
      indices = [];
    for (let n = 0; n < 12; n++) {
      const start = Math.floor((n * ix.length) / 144) * 12;
      indices.push(...ix.slice(start, start + 12));
    }
    g.setIndex(indices);
    return new T.InstancedMesh(g, leaf, limit * 2);
  });
  group.add(far, ...tops);
  const matrices = near.instanceMatrix.array.slice();
  const src = [broad, pine].map((o) => [o.instanceMatrix.array.slice(), o.instanceColor?.array.slice()]);
  const active = new Uint8Array(limit);
  const mat = new T.Matrix4(),
    color = new T.Color();
  let cx = Infinity,
    cz = Infinity;
  group.userData.refresh = (x, z) => {
    if (Math.abs(x - cx) + Math.abs(z - cz) < 3) return;
    cx = x;
    cz = z;
    const cursors = [0, 0];
    for (const o of group.children) o.count = 0;
    for (let i = 0; i < limit; i++) {
      const t = trees[i],
        d = Math.hypot(t.x - x, t.y - z);
      const close = (active[i] = +(d < (active[i] ? 30 : 26)));
      const q = t.kind === 1 ? 0 : 1,
        offset = cursors[q];
      cursors[q] += 3;
      const stem = close ? near : far;
      stem.setMatrixAt(stem.count++, mat.fromArray(matrices, 16 * i));
      const crown = close ? (q ? pine : broad) : tops[q];
      for (let j = 0; j < (close ? 3 : 2); j++) {
        const a = offset + j;
        mat.fromArray(src[q][0], a * 16);
        if (!close) mat.scale(new T.Vector3(1.09, 1.14, 1.09));
        crown.setMatrixAt(crown.count, mat);
        crown.setColorAt(crown.count++, color.fromArray(src[q][1], a * 3));
      }
    }
    for (const o of group.children) {
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
      o.boundingSphere = null;
    }
  };
  group.userData.refresh(0, 0);
}
