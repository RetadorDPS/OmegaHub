// M13-B.6 · Copia de trabajo de un modelo de Tripo 02 en el convenio de tools/tripo01:
// una sola malla, transformaciones de nodo aplicadas, +Z delante, +X a la izquierda del personaje, pies en y = 0.
// Los GLB de Tripo 02 miran a +X (como el lobo): (x, y, z) → (−z, y, x). Con «giro=-1» se usa el contrario.
//   node tools/m13b/cuerpos/prep.mjs <entrada.glb> <salida.glb> [giro] [corte] [objetivo]
// objetivo: triángulos máximos; si el modelo trae más (o varias mallas), se juntan y se simplifican (meshopt,
// respetando las costuras de UV para no mezclar islas de la textura).
// corte: quita los triángulos que quedan enteros por debajo de esa altura (peanas) y baja el modelo hasta el suelo.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { dequantize, join, weld, simplify, prune } from '@gltf-transform/functions';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [src, out, giro = '1', corte = '0', objetivo = '0'] = process.argv.slice(2);
const doc = await io.read(src);
await doc.transform(dequantize());
const root = doc.getRoot(), s = +giro;
for (const ext of root.listExtensionsUsed()) if (/meshopt|quantization/i.test(ext.extensionName)) ext.dispose();
let minY = Infinity;
const nodes = root.listNodes().filter((n) => n.getMesh());
const hechas = new Set();
for (const n of nodes) {
  const M = n.getWorldMatrix();
  for (const p of n.getMesh().listPrimitives()) {
    if (hechas.has(p)) continue; hechas.add(p);
    for (const [attr, w] of [['POSITION', 1], ['NORMAL', 0], ['TANGENT', 0]]) {
      const a = p.getAttribute(attr); if (!a) continue;
      const v = a.getArray().slice(), st = a.getElementSize();
      for (let i = 0; i < v.length; i += st) {
        const x = v[i], y = v[i + 1], z = v[i + 2];
        let X = M[0] * x + M[4] * y + M[8] * z + w * M[12], Y = M[1] * x + M[5] * y + M[9] * z + w * M[13], Z = M[2] * x + M[6] * y + M[10] * z + w * M[14];
        v[i] = -Z * s; v[i + 1] = Y; v[i + 2] = X * s;
        if (attr === 'POSITION') minY = Math.min(minY, Y);
      }
      a.setArray(v);
    }
  }
}
for (const n of root.listNodes()) { n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]); }
if (+corte > 0) {
  let nuevo = Infinity;
  for (const p of hechas) {
    const P = p.getAttribute('POSITION').getArray(), I = p.getIndices(), ia = I.getArray(), keep = [];
    const lim = minY + +corte;
    for (let t = 0; t < ia.length; t += 3) {
      const a = ia[t], b = ia[t + 1], c = ia[t + 2];
      if (P[a * 3 + 1] < lim && P[b * 3 + 1] < lim && P[c * 3 + 1] < lim) continue;
      keep.push(a, b, c); for (const k of [a, b, c]) nuevo = Math.min(nuevo, P[k * 3 + 1]);
    }
    I.setArray(new Uint32Array(keep));
  }
  console.log('peana fuera: suelo', minY.toFixed(4), '→', nuevo.toFixed(4)); minY = nuevo;
}
for (const p of hechas) { const a = p.getAttribute('POSITION'), v = a.getArray().slice(); for (let i = 1; i < v.length; i += 3) v[i] -= minY; a.setArray(v); }
const tris = () => root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0), 0);
if (+objetivo > 0 && (tris() > +objetivo || nodes.length > 1)) {
  // las mallas ya están en coordenadas del mundo y los nodos en identidad: se pueden juntar en una
  const antes = tris();
  const malla = nodes[0].getMesh();
  for (const n of nodes.slice(1)) { for (const p of n.getMesh().listPrimitives()) malla.addPrimitive(p); n.getMesh().dispose(); n.dispose(); }
  await doc.transform(join({ keepNamed: false }), weld(), prune());
  const t0 = tris();
  if (t0 > +objetivo) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: +objetivo / t0, error: 0.004, lockBorder: false }), prune());
  console.log('juntado y simplificado:', antes, '→', tris(), 'triángulos,', root.listMeshes().length, 'malla');
}
await io.write(out, doc);
console.log(out, 'mallas', nodes.length, 'suelo', minY.toFixed(4));
