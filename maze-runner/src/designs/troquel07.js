import { inlay07 } from './buril07.js';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';

// Solamente al crear la plantilla. Nunca fusionar una cuerda, una mano
// o una pieza nombrada por el animador con el cuerpo rígido del equipo.
export function stamp07(T, group) {
  inlay07(group);
  const buckets = new Map();
  for (const mesh of group.children) {
    const g = mesh.geometry;
    if (
      !mesh.isMesh ||
      mesh.name ||
      mesh.children.length ||
      mesh.material.transparent ||
      Array.isArray(mesh.material) ||
      !g.index ||
      g.attributes.color ||
      !g.attributes.uv ||
      !g.attributes.normal
    )
      continue;
    if (!buckets.has(mesh.material)) buckets.set(mesh.material, []);
    buckets.get(mesh.material).push(mesh);
  }
  for (const [mat, parts] of buckets) {
    if (parts.length < 2) continue;
    const geos = parts.map((m) => {
      m.updateMatrix();
      return m.geometry.clone().applyMatrix4(m.matrix);
    });
    const packed = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!packed) continue;
    group.remove(...parts);
    const result = new T.Mesh(packed, mat);
    result.castShadow = parts[0].castShadow;
    group.add(result);
  }
}

// Una familia de guardas con sección romboidal, gavilanes de retorno y hombro central.
// Sólo cambia la silueta visual del inventario.
export function crest07(T, w, h, style) {
  const vs = [],
    ix = [];
  const high = style === 'archaic',
    thin = style === 'knife';
  for (let i = 0; i <= 12; i++) {
    const t = i / 6 - 1,
      a = Math.abs(t),
      pinch = 1 - 0.56 * a + 0.61 * Math.max(0, 5 * a - 4);
    const mid = (high ? -0.018 : thin ? 0.008 : 0.015) * (t * t) * (thin ? Math.sign(t) : 1);
    const depth = 0.013 * pinch,
      thick = h * (0.41 + 0.34 * (1 - a) ** 6) * pinch;
    for (const [x, y] of [
      [depth, 0],
      [0.68 * depth, thick],
      [-0.68 * depth, thick],
      [-depth, 0],
      [-0.68 * depth, -thick],
      [0.68 * depth, -thick],
    ]) {
      vs.push(x, mid + y, t * w * 0.5);
    }
    if (i)
      for (let k = 0; k < 6; k++) {
        const a = (i - 1) * 6 + k,
          b = (i - 1) * 6 + ((k + 1) % 6);
        ix.push(a, b, b + 6, a, b + 6, a + 6);
      }
  }
  for (let j = 1; j < 5; j++) ix.push(0, j + 1, j, 72, 72 + j, 73 + j);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
  geo.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      Array.from({ length: 78 }, (_, i) => [(i % 6) / 6, Math.floor(i / 6) / 12]).flat(),
      2,
    ),
  );
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}
