// Cada pieza estática se hornea en una malla y un material. Ejes locales Y arriba, Z al frente.
import * as T from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
export const { PI, sin, cos } = Math,
  tau = 2 * PI,
  V = T.Vector3;
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const tiles = [
  'acero',
  'latón',
  'cuero',
  'tejido',
  'madera',
  'hueso',
  'piedra',
  'cristal',
  'escamas',
  'piel',
  'pelo',
  'óxido',
  'tierra',
  'barro',
  'arena',
  'ceniza',
];
export const iron = [0, 0x596875],
  edge = [0, 0xc0caca],
  gold = [1, 0xdbac61],
  dark = [0, 0x263542],
  oak = [4, 0x78472a],
  strap = [2, 0x542a20],
  bone = [5, 0xe5cf9e],
  gem = [7, 0x65ece0],
  rust = [11, 0x985032];
let pbr;
export function finish() {
  if (!pbr) {
    const loader = new T.TextureLoader();
    const normalMap = loader.load('art04/relieve.webp'),
      mask = loader.load('art04/orm.webp');
    for (const t of [normalMap, mask]) {
      t.flipY = false;
      t.anisotropy = 4;
    }
    pbr = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 1,
      roughness: 1,
      aoMap: mask,
      normalMap,
      metalnessMap: mask,
      roughnessMap: mask,
      side: T.DoubleSide,
    });
    pbr.normalScale.set(0.66, 0.66);
    pbr.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
 if(vNormalMapUv.x>.75&&vNormalMapUv.y>.25&&vNormalMapUv.y<.5)totalEmissiveRadiance+=diffuseColor.rgb*.53;
 `,
      );
    };
    pbr.userData.shared = true;
  }
  return pbr;
}
export class Kit {
  constructor(q = 1) {
    this.q = q;
    this.parts = [];
    this.n = [6, 9, 13][q];
  }
  put(g, m = iron) {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position,
      uv = g.attributes.uv,
      c = new T.Color(m[1]),
      a = [],
      k = m[0];
    if (!g.attributes.normal) g.computeVertexNormals();
    let lo = Infinity,
      hi = -Infinity,
      bot = Infinity,
      top = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      lo = Math.min(lo, uv.getX(i));
      hi = Math.max(hi, uv.getX(i));
      bot = Math.min(bot, uv.getY(i));
      top = Math.max(top, uv.getY(i));
    }
    for (let i = 0; i < p.count; i++) {
      let u = (uv.getX(i) - lo) / (hi - lo || 1),
        v = (uv.getY(i) - bot) / (top - bot || 1);
      uv.setXY(i, ((k % 4) + 0.04 + 0.92 * u) / 4, (Math.floor(k / 4) + 0.04 + 0.92 * v) / 4);
      const patina = 0.925 + 0.045 * sin(p.getX(i) * 47 + p.getZ(i) * 18) + 0.03 * cos(p.getY(i) * 81);
      a.push(c.r * patina, c.g * patina, c.b * patina);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(a, 3));
    this.parts.push(g);
    return g;
  }
  grid(cols, rows, fn, m, flat = false) {
    const v = [],
      uv = [],
      ix = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = i / cols,
          b = j / rows;
        v.push(...fn(a, b, i, j));
        uv.push(a, b);
        if (j && i) {
          let k = j * (cols + 1) + i;
          ix.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    if (!flat) g.computeVertexNormals();
    return this.put(g, m);
  }
  // Secciones elípticas continuas con marcos transportados a lo largo del eje.
  flow(path, m = iron, n = this.n, flat = false) {
    const P = path.map((a) => new V(...a)),
      basis = [];
    for (let i = 0; i < P.length; i++) {
      const t = P[Math.min(P.length - 1, i + 1)]
        .clone()
        .sub(P[Math.max(0, i - 1)])
        .normalize();
      let u = basis[i - 1]?.[0].clone() || new V(1, 0, 0);
      u.addScaledVector(t, -t.dot(u));
      if (u.lengthSq() < 0.0001) u = new V(0, 0, 1).cross(t);
      if (u.lengthSq() < 0.0001) u = new V(0, 1, 0).cross(t);
      u.normalize();
      basis.push([u, t.clone().cross(u)]);
    }
    return this.grid(
      n,
      path.length - 1,
      (a, b, i, j) =>
        P[j]
          .clone()
          .addScaledVector(basis[j][0], cos(a * tau) * path[j][3])
          .addScaledVector(basis[j][1], sin(a * tau) * (path[j][4] ?? path[j][3]))
          .toArray(),
      m,
      flat,
    );
  }
  cord(path, r, m = gold, n = this.q ? 6 : 4) {
    return this.flow(
      path.map((p) => [...p, r]),
      m,
      n,
    );
  }
  stone(p, r, m = gem, n = 1) {
    return this.put(new T.IcosahedronGeometry(1, n).scale(...r).translate(...p), m);
  }
  ring(p, r, w, m = gold, axis = 'z', arc = tau) {
    const g = new T.TorusGeometry(r, w, this.q ? 6 : 4, 12 + this.q * 10, arc);
    if (axis === 'x') g.rotateY(PI / 2);
    if (axis === 'y') g.rotateX(PI / 2);
    return this.put(g.translate(...p), m);
  }
  plate(points, z, d, m = iron, b = 0.003) {
    const sh = new T.Shape(points.map((p) => new T.Vector2(...p)));
    const g = new T.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: b > 0,
      bevelSegments: this.q === 2 ? 2 : 1,
      bevelThickness: b,
      bevelSize: b,
      curveSegments: 2,
    });
    return this.put(g.translate(0, 0, z - d / 2), m);
  }
  clasp(x, y, z, r, m = gem) {
    this.ring([x, y, z], r, 0.13 * r, gold);
    this.stone([x, y, z], [r * 0.89, r * 0.89, r * 0.57], m, 0);
  }
  buckle(x, y, z, r) {
    this.cord(
      [
        [-1, -0.77],
        [1, -0.77],
        [1, 0.77],
        [-1, 0.77],
        [-1, -0.77],
      ].map(([a, b]) => [x + a * r, y + b * r, z]),
      r * 0.13,
    );
    this.cord(
      [
        [x - r, y, z],
        [x + 0.25 * r, y, z + 0.004],
      ],
      r * 0.085,
    );
  }
  bake() {
    const g = mergeGeometries(this.parts);
    this.parts = [];
    g.computeBoundingBox();
    return g;
  }
  mesh() {
    const o = new T.Mesh(this.bake(), finish());
    o.castShadow = o.receiveShadow = true;
    o.userData.art04 = true;
    return o;
  }
}
export function dispose(root) {
  const drop = new Set();
  root.traverse((o) => {
    if (o.userData.keep04) return;
    if (o.isInstancedMesh) drop.add(o);
    if (o.skeleton) drop.add(o.skeleton);
    if (o.geometry && !o.geometry.userData.shared) drop.add(o.geometry);
    if (o.material)
      for (const m of [].concat(o.material)) {
        if (m.userData.shared) continue;
        drop.add(m);
        for (const t of Object.values(m)) if (t?.isTexture && !t.userData.shared) drop.add(t);
      }
  });
  for (const x of drop) x.dispose();
  root.removeFromParent();
}
