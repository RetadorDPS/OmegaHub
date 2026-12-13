import {foliage,crown as fan} from '../src/ramaje.js';
import * as T from '../vendor/three.module.js';
import { Kit, random, tau, cos, sin, PI, V, oak, finish } from './taller.js';
import { habitats } from './territorios.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export function masonry(q, b, seed) {
  const [rock, ground, green] = habitats[b],
    rng = random(seed),
    parts = {},
    stone = [6, rock];
  const add = (g, name, c) => {
    const p = g.attributes.position,
      arr = [],
      base = new T.Color(c);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = p.getY(i);
      const tint = base
        .clone()
        .multiplyScalar(0.83 + 0.12 * cos(x * 2 + z) + 0.11 * sin(z * 0.55 - y) + 0.12 * sin(x * 0.53 + z * 2.7));
      if (b <= 2 && y < 0.45) tint.lerp(new T.Color(green), 0.42 * Math.max(0, cos(x + z * 0.65)));
      arr.push(tint.r, tint.g, tint.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(arr, 3));
    (parts[name] ??= []).push(g.index ? g.toNonIndexed() : g);
  };
  function block(x, y, z, w, h, d, m = rock, a = 0) {
    const g = new T.BoxGeometry(w, h, d);
    const uv = g.attributes.uv,
      n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (uv.getX(i) * (n.getX(i) ? d : w)) / 3.2 + rng() * 0.024,
        (uv.getY(i) * (n.getY(i) ? d : h)) / 3.2,
      );
    g.rotateY(a).translate(x, y + h / 2, z);
    add(g, 'wall_stone', m);
  }
  function crag(x, y, z, w, h, d) {
    const g = new T.IcosahedronGeometry(1, q ? 2 : 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i),
        m = 0.92 + 0.085 * sin(6 * a + b * 2) * cos(8 * c) + 0.092 * sin(b * 6 - a);
      p.setXYZ(i, x + a * w * m + b * w * 0.18, y + b * h * m, z + c * d * m);
    }
    g.computeVertexNormals();
    add(g, 'rock', rock);
  }
  function floor() {
    const g = new T.PlaneGeometry(32, 40, q ? 65 : 32, q ? 84 : 42).rotateX(-PI / 2).translate(0, -0.013, -3),
      uv = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      uv.setXY(i, (x + 0.17 * sin(z * 0.68)) / 4, (z + 0.17 * cos(x * 0.72)) / 4);
      if (Math.abs(x) > 10) p.setY(i, 0.16 * sin(x * 2 + z) - 0.19);
    }
    g.computeVertexNormals();
    add(g, [0, 2, 3, 5, 6, 7].includes(b) ? 'rock' : 'floor_stone', ground);
  }
  function bake(root) {
    for (let [id, list] of Object.entries(parts)) {
      function tex(s) {
        const t = new T.TextureLoader().load('textures/' + id + s + '.jpg');
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = 4;
        return t;
      }
      const map = tex((b <= 2 && id !== 'floor_stone' ? '_moss' : '') + '_diff');
      map.colorSpace = T.SRGBColorSpace;
      const mat = new T.MeshStandardMaterial({
        map,
        normalMap: tex('_nor'),
        vertexColors: true,
        roughness: b === 2 ? 0.51 : 0.89,
      });
      mat.color.setScalar(b === 6 ? 3.5 : 2.06);
      mat.normalScale.setScalar(0.78);
      // Segunda escala sesgada en albedo para romper el mosaico sobre las superficies extensas.
      if(q>0)mat.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          vec2 offset=mat2(.48,.37,-.37,.48)*vMapUv;
          vec4 grain=texture2D(map,offset);
          vec4 pigment=texture2D(map,vMapUv);
          diffuseColor*=mix(pigment,grain,.17+grain.g*.38);
        `)
      };
      const mesh = new T.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
  }
  return { block, crag, floor, bake, stone };
}
export function arch(k, x, y, z, r, w, stone, trim, broken = 0) {
  const n = 19;
  for (let j = broken; j < n; j++) {
    const a = ((j + 0.017) * PI) / n,
      b = ((j + 0.983) * PI) / n;
    const co = (a, h) => [x + h * cos(a), y + h * sin(a)];
    const e = r + w * (j === 9 ? 1.39 : 1 + 0.05 * sin(j * 6));
    k.plate([co(a, r), co(a, e), co(b, e), co(b, r)], z, w * 1.14, j === 9 ? trim : stone, 0.019);
  }
  if (!broken) k.ring([x, y, z + w * 0.59], r + 0.045, 0.043, trim, 'z', PI);
}
export function stump(k, x, z, width, depth, h) {
  const long = width > depth,
    w = Math.max(width, depth),
    r = h * 0.494;
  const pt = (a, y, d) => [x + (long ? a : d), y, z + (long ? d : a)];
  const edge = 0.5 * w;
  k.flow(
    [
      [-edge, 0.01],
      [-edge + 0.014, 0.94],
      [-0.26 * w, 0.99],
      [0.08 * w, 0.94],
      [0.34 * w, 0.98],
      [edge - 0.02, 0.93],
      [edge, 0.01],
    ].map(([u, s]) => [...pt(u, r, 0), s * r, s * r]),
    oak,
    13,
  );
  for (let i = 0; i < 11; i++) {
    const a = i * 0.557;
    k.cord(
      Array.from({ length: 6 }, (_, l) =>
        pt(
          -edge + 0.05 + (l * (w - 0.12)) / 5,
          r * (1 + 0.956 * cos(a + 0.15 * sin(i + l))),
          r * sin(a + 0.15 * sin(i + l)),
        ),
      ),
      0.018,
      [4, i % 2 ? 0x48322a : 0x90663c],
    );
  }
}
export function tree(k, x, z, h, b, rng, canopy) {
  const bark = [4, b === 6 ? 0x807d72 : 0x59402d];
  const a = rng() * tau;
  const line = (t, off) => [x + cos(a + off) * t * 0.63, t * h, z + sin(a + off) * t * 0.63];
  k.flow(
    [
      [x, -0.34, z, 0.81],
      [x, 0.29, z, 0.63],
      [...line(0.26, 0.26), 0.416],
      [...line(0.61, -0.3), 0.31],
      [...line(0.82, 0.09), 0.196],
      [...line(1, 0.34), 0.043],
    ],
    bark,
  );
  for (let i = 0; i < 8; i++) {
    const f = a + i * 2.39;
    const pt = (l, y, d) => [x + cos(f + d) * l, y, z + sin(f + d) * l];
    k.flow(
      [
        [x, 0.9, z, 0.276],
        [...pt(0.52, 0.28, 0), 0.253],
        [...pt(1.05, 0.072, 0.16), 0.14],
        [...pt(1.83, -0.034, -0.01), 0.087],
        [...pt(2.4, -0.17, 0.23), 0.002],
      ],
      bark,
      6,
    );
    let u = 0.34 + i * 0.074,
      start = line(u, -0.19),
      end = pt(2.25 - rng(), h * u + 1.62, 0.31);
    k.flow(
      [
        [...start, 0.207],
        [...pt(1, h * u + 0.53, 0.12), 0.132],
        [...end, 0.059],
        [...pt(2.46, end[1] + 0.65, 0.43), 0.005],
      ],
      bark,
      7,
    );
    for (let j = 0; j < 4; j++) {
      const tip = pt(1.4 + rng() * 1.7, end[1] + rng() * 1.5, rng() - 0.27);
      k.flow(
        [
          [...end, 0.061],
          [...tip, 0.008],
        ],
        bark,
        k.q ? 5 : 3,
      );
      if (b !== 2 || i % 3) canopy.push(tip);
      if (b <= 2 && j === 0) {
        const [X, Y, Z] = tip;
        k.cord(
          [
            tip,
            [X + 0.13, Y - 0.94, Z],
            [X - 0.14, Y - 1.6, Z - 0.03],
            [X + 0.11, Y - 1.72 - rng() * 1.76, Z + 0.1],
          ],
          0.017,
          [4, 0x434d21],
        );
      }
    }
  }
}
export function planting(root, b, q, points, crown, seed) {
  const rand = random(seed),
    grass = new Kit(q),
    [, , green] = habitats[b];
  const cold = b === 3 || b >= 6,
    reed = b === 2;
  for (let n = 0; n < 7 + q * 3; n++) {
    const a = n * 2.399,
      r = 0.19 + rand() * 0.35,
      h = (0.26 + rand() * 0.41) * (reed ? 1.57 : 1),
      m = [cold ? 7 : 3, new T.Color(green).multiplyScalar(0.44 + rand() * 0.76).getHex()];
    if (cold)
      grass.flow(
        [
          [cos(a) * r, -0.06, sin(a) * r, 0.062],
          [cos(a) * r * 1.4, h * 0.76, sin(a) * r * 1.4, 0.066],
          [cos(a) * r * 1.5, h, sin(a) * r * 1.5, 0.001],
        ],
        m,
        q ? 5 : 3,
        true,
      );
    else
      grass.grid(
        2,
        q ? 5 : 3,
        (u, v) => {
          const w = (u - 0.5) * (0.02 + (b === 1 ? 0.26 : b === 5 ? 0.15 : 0.086)) * sin(PI * v) ** 0.64,
            l = v * r;
          return [
            cos(a) * l + sin(a) * w,
            v * h - 0.045 + 0.014 * cos(PI * u * 2) - v ** 3 * (b === 5 ? 0.034 : h * 0.41),
            sin(a) * l - cos(a) * w,
          ];
        },
        m,
      );
  }
  function plant(k, sites, scale,mat=finish()) {
    if (!sites.length) return;
    const m = new T.InstancedMesh(k.bake(), mat, sites.length),
      o = new T.Object3D();
    sites.forEach((v, i) => {
      o.position.set(...v);
      o.rotation.y = rand() * tau;
      o.scale.setScalar(scale * (0.45 + rand()));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.receiveShadow = true;
    m.castShadow = k !== grass || q === 2;
    root.add(m);
  }
  plant(grass, points, 1);
  if (crown.length) {
    const canopy=foliage()
    canopy.vertexColors=true
    plant({bake:()=>fan(false,[5,8,14][q])},crown,q?1.14:1.28,canopy)
  }
}
