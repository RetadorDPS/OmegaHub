// Animales del Área (v18): vacas y burro del "Ultimate Animated Animals" de
// Quaternius (CC0) con sus animaciones, juntos en models/animals.glb.
//
//   node tools/make-animals.mjs [carpeta-de-originales]
//
// - Un nodo raíz por animal (Cow, Donkey); clips renombrados "Cow_Walk"…
// - Sólo los clips que se usan (pastar, comer, andar, trotar, sobresalto).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, dedup, unpartition, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXT = process.argv[2] || '/home/user/ext';
const SRC = path.join(EXT, 'FreeModels/Ultimate Animated Animals - July 2021/glTF');
const KEEP = ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating', 'Walk', 'Gallop', 'Idle_HitReact1'];

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
let out = null;
for (const name of ['Cow', 'Donkey']) {
  const doc = await io.read(path.join(SRC, name + '.gltf'));
  const root = doc.getRoot();
  for (const a of root.listAnimations()) {
    if (!KEEP.includes(a.getName())) { a.dispose(); continue; }
    a.setName(name + '_' + a.getName());
  }
  const scene = root.listScenes()[0];
  const holder = doc.createNode(name);
  for (const c of scene.listChildren()) { scene.removeChild(c); holder.addChild(c); }
  scene.addChild(holder);
  if (!out) out = doc; else {
    mergeDocuments(out, doc);
    const s0 = out.getRoot().listScenes()[0];
    for (const sc of out.getRoot().listScenes()) if (sc !== s0) { for (const c of sc.listChildren()) s0.addChild(c); sc.dispose(); }
  }
}
await out.transform(unpartition(), resample({ tolerance: 0.0005 }), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const dst = path.join(HERE, '..', 'models', 'animals.glb');
const tmp = dst.replace(/\.glb$/, '.raw.glb');
await io.write(tmp, out);
// gltfpack (meshoptimizer) comprime las curvas de animación (~5 veces menos)
const { execFileSync } = await import('node:child_process');
execFileSync('npx', ['--yes', 'gltfpack@0.25', '-i', tmp, '-o', dst, '-c', '-kn', '-at', '14', '-ar', '12', '-af', '24'], { stdio: 'inherit' });
fs.unlinkSync(tmp);
console.log(`animals.glb ${(fs.statSync(dst).size / 1024).toFixed(0)} KB:`, out.getRoot().listAnimations().map((a) => a.getName()).join(' '));
