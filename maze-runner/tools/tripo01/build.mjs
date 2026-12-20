// Ensambla los GLB de juego de Tripo 01: piel sobre el esqueleto del protagonista, dos calidades.
// node build.mjs <entrada tripo01> <salida> <trabajo t01>
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, textureCompress, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [SRC, OUT, WORK] = process.argv.slice(2);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(OUT, { recursive: true });

const quat = (m) => {   // matriz 3x3 (filas) → cuaternión [x,y,z,w]
  const [[a, b, c], [d, e, f], [g, h, i]] = m; const t = a + e + i; let x, y, z, w;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (h - f) / s; y = (c - g) / s; z = (d - b) / s; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; w = (h - f) / s; x = s / 4; y = (b + d) / s; z = (c + g) / s; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; w = (c - g) / s; x = (b + d) / s; y = s / 4; z = (f + h) / s; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; w = (d - b) / s; x = (c + g) / s; y = (f + h) / s; z = s / 4; }
  const n = Math.hypot(x, y, z, w); return [x / n, y / n, z / n, w / n];
};
function inv4(m) {   // inversa de una matriz rígida 4x4 (filas) → columna mayor para glTF
  const R = [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
  const t = [m[0][3], m[1][3], m[2][3]]; const ti = R.map((r) => -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2]));
  return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, ti[0], ti[1], ti[2], 1];
}

// M13-B.6: TRIPO01_CUERPOS=a,b,c monta otros cuerpos (tools/m13b/cuerpos) con mapas más pequeños y sin Fragua
const OTROS = process.env.TRIPO01_CUERPOS ? process.env.TRIPO01_CUERPOS.split(',') : null;
const BODIES = OTROS ? Object.fromEntries(OTROS.map((n) => [n, {}])) : { Mateo: {}, Iria: {}, Marea: {} };
const Q = OTROS ? {
  // una sola calidad: sin simplificar (las UV de Tripo 02 tienen cientos de islas y se revuelven) y el color a su
  // tamaño de origen (640 px); una versión «-m» sólo ahorraba los mapas pequeños
  alta: { ratio: 1, base: 1024, other: 512, suffix: '' },
} : {   // calidad: [proporción de triángulos, lado de color, lado de normal y metal/rugosidad]
  alta: { ratio: 1, base: 2048, other: 1024, suffix: '' },
  ligera: { ratio: 0.42, base: 1024, other: 512, suffix: '-m' },
};
const report = [];
for (const name of Object.keys(BODIES)) {
  const SK = JSON.parse(fs.readFileSync(path.join(WORK, name + '.skel.json'), 'utf8'));
  const rd = (f) => { const b = fs.readFileSync(path.join(WORK, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const W = { j: new Uint8Array(rd(name + '.j.bin')), w: new Float32Array(rd(name + '.w.bin')) };
  for (const [qn, q] of Object.entries(Q)) {
    const doc = await io.read(path.join(SRC, name + '.glb'));
    const root = doc.getRoot(), buf = root.listBuffers()[0];
    const meshNode = root.listNodes().find((n) => n.getMesh());
    const prim = meshNode.getMesh().listPrimitives()[0];
    const pos = prim.getAttribute('POSITION'), arr = pos.getArray().slice();
    for (let i = 0; i < arr.length; i++) arr[i] *= SK.K;
    pos.setArray(arr);
    const n = pos.getCount(), jt = new Uint8Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) { jt[i] = W.j[i]; wt[i] = W.w[i]; }
    prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(jt).setBuffer(buf));
    prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(wt).setBuffer(buf));
    if (qn !== 'alta') prim.setAttribute('TANGENT', null);
    // huesos: misma jerarquía y nombres que el protagonista; TRS en pose A
    const nodes = {}, scene = root.listScenes()[0];
    const actor = doc.createNode('Actor'); scene.addChild(actor);
    for (const bn of SK.order) {
      const b = SK.bones[bn];
      const nd = doc.createNode(bn).setTranslation(b.pos).setRotation(quat(b.rot));
      nodes[bn] = nd; (b.parent ? nodes[b.parent] : actor).addChild(nd);
    }
    const ibm = new Float32Array(SK.order.length * 16);
    SK.order.forEach((bn, k) => ibm.set(inv4(SK.bones[bn].world), k * 16));
    const skin = doc.createSkin('esqueleto').setSkeleton(nodes.root)
      .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf));
    for (const bn of SK.order) skin.addJoint(nodes[bn]);
    meshNode.setSkin(skin).setExtras({ tripo01: { K: SK.K, fuente: (OTROS ? 'models/tripo02/' : 'models/tripo01/') + name + '.glb (Codex)', esqueleto: 'actor del protagonista (src/actor3d.js)' } });
    await doc.transform(weld(), dedup());
    if (q.ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: q.ratio, error: 0.002, lockBorder: false }));
    // texturas: color a q.base, normal y metal/rugosidad a q.other, todas en WebP
    const mat = prim.getMaterial();
    // M13-B.6: el mapa de metal de Tripo 02 marca piel y tela como metal (reflejos naranjas): sin metal salvo armaduras
    if (OTROS && !name.startsWith('armadura')) mat.setMetallicFactor(0);
    const size = (t, s) => t && textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], slots: new RegExp('^' + t + '$'), quality: t === 'baseColorTexture' ? 86 : 90 });
    await doc.transform(size('baseColorTexture', q.base), size('normalTexture', q.other), size('metallicRoughnessTexture', q.other));
    await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = path.join(OUT, name + q.suffix + '.glb');
    await io.write(file, doc);
    const tris = prim.getIndices().getCount() / 3;
    report.push([name + q.suffix, Math.round(tris), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', ...root.listTextures().map((t) => t.getSize().join('×'))]);
  }
}
console.table(report);

// ── Fragua: hoja del catálogo (hoja +Y, filo +Z, agarre en el origen), ≤ 4000 triángulos
if (!OTROS) {
  const GRIP = 0.862, LEN = 1.0;   // centro del puño en el GLB de Codex (punta abajo, pomo arriba); largo final 1 m
  for (const [qn, ratio, tex, suffix, err] of [['alta', 0.6, 1024, '', 0.001], ['ligera', 0.3, 512, '-m', 0.006]]) {
    const doc = await io.read(path.join(SRC, 'Fragua.glb'));
    const root = doc.getRoot();
    const node = root.listNodes().find((n) => n.getMesh());
    const prim = node.getMesh().listPrimitives()[0];
    const s = LEN / 0.981;
    for (const [attr, isPos] of [['POSITION', true], ['NORMAL', false], ['TANGENT', false]]) {
      const a = prim.getAttribute(attr); if (!a) continue;
      const v = a.getArray().slice(), st = a.getElementSize();
      for (let i = 0; i < v.length; i += st) {
        // girar 180° en Z (punta arriba), luego 90° en Y (filo a +Z): (x,y,z) → (−x,−y,z) → (z, −y, x)
        let x = -v[i], y = -v[i + 1], z = v[i + 2];
        if (isPos) { y += GRIP; x *= s; y *= s; z *= s; }
        v[i] = z; v[i + 1] = y; v[i + 2] = -x;   // rotación de +90° en Y: x' = z, z' = −x
      }
      a.setArray(v);
    }
    node.setName('fragua__propio');
    await doc.transform(weld(), dedup(), simplify({ simplifier: MeshoptSimplifier, ratio, error: err }));
    if (qn !== 'alta') prim.setAttribute('TANGENT', null);
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 88 }));
    await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = path.join(OUT, 'Fragua' + suffix + '.glb'); await io.write(file, doc);
    console.log('Fragua' + suffix, prim.getIndices().getCount() / 3, 'triángulos', (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
  }
}
