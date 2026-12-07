// Vegetación y piedras al pie de los muros (v18): piezas pequeñas del
// "Stylized Nature MegaKit" de Quaternius (CC0) juntas en models/foliage.glb.
//
//   node tools/make-foliage.mjs [carpeta-de-originales]
//
// - Un nodo por pieza (el juego las instancia por nombre).
// - Texturas a 512 px en WebP (con alfa para las hojas), geometría meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, dedup, unpartition, textureCompress, meshopt, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXT = process.argv[2] || '/home/user/ext';
const SRC = path.join(EXT, 'FreeModels/Stylized Nature MegaKit[Standard]/glTF');
const PIECES = ['Fern_1', 'Plant_1', 'Plant_7', 'Grass_Common_Short', 'Grass_Wispy_Short', 'Clover_1',
  'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3', 'Pebble_Round_1', 'Pebble_Round_3', 'Mushroom_Common'];

await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
let out = null;
for (const name of PIECES) {
  const doc = await io.read(path.join(SRC, name + '.gltf'));
  const scene = doc.getRoot().listScenes()[0];
  // un nodo raíz con el nombre de la pieza
  const roots = scene.listChildren();
  const holder = doc.createNode(name);
  for (const r of roots) { scene.removeChild(r); holder.addChild(r); }
  scene.addChild(holder);
  if (!out) out = doc; else {
    const map = mergeDocuments(out, doc);
    const s0 = out.getRoot().listScenes()[0];
    for (const sc of out.getRoot().listScenes()) if (sc !== s0) { for (const c of sc.listChildren()) s0.addChild(c); sc.dispose(); }
  }
}
await out.transform(
  unpartition(), dedup(), weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.002 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }),
  prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
const dst = path.join(HERE, '..', 'models', 'foliage.glb');
await io.write(dst, out);
const { size } = (await import('node:fs')).statSync(dst);
let tris = {};
for (const n of out.getRoot().listScenes()[0].listChildren()) { let t = 0; n.traverse((x) => { const m = x.getMesh(); if (m) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3; }); tris[n.getName()] = t; }
console.log(`foliage.glb ${(size / 1024).toFixed(0)} KB`, JSON.stringify(tris));
