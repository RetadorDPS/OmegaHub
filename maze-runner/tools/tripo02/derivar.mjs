// M13 · Copias derivadas de juego para el lote Tripo 02 (los originales de Codex no se tocan).
//   node tools/tripo02/derivar.mjs [lobo,cofre,mochila,brasa]   (desde maze-runner/, con @gltf-transform, meshoptimizer y sharp)
// Salida: models/tripo02/juego/<id>.glb  ·  un informe por consola (triángulos, KB, mapas).
//
// lobo → sustituye la malla del lobo de corteza (antes models/lobo05.glb). Usa el mismo
// esqueleto de 12 huesos y la misma marcha de src/faunaOrganica.js (patas que pisan sin
// patinar). Aquí se fijan orientación (+Z hocico), metros de autor, centro entre patas,
// pesos por vértice (JOINTS_0/WEIGHTS_0) y un nivel de detalle lejano («Distancia»).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, dedup, prune, textureCompress, quantize, reorder, simplifyPrimitive, compactPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const SRC = 'models/tripo02', OUT = 'models/tripo02/juego';
fs.mkdirSync(OUT, { recursive: true });
const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* Anatomía medida en la malla girada y escalada (tools/tripo02/README.md, §lobo).
   neck/hip/knee/height/leg/amplitude/scale: mismo orden que anatomy05 de faunaOrganica. */
export const LOBO = {
  escala: 2.16,      // 1 unidad de Tripo → 2,16 m de autor; con la talla 1,08 del juego, orejas a 1,20 m
  dz: 0.06,          // centra el apoyo: manos en +0,54 y pies en −0,54
  anat: [0.70, 0.72, 0.22, 0.78, 0.54, 0.33, 1.08],
};

/** Pesos para el esqueleto de faunaOrganica: 0 tronco, 1 cabeza, 2 cola, 3 punta, 4..11 patas (muslo, caña). */
function pesosLobo(prim, doc) {
  const [neck, hip, knee, height, leg] = LOBO.anat;
  const p = prim.getAttribute('POSITION'), n = p.getCount(), v = [];
  const J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p.getElement(i, v); const [x, y, z] = v;
    // cola: detrás de la grupa y por encima de los corvejones
    const tail = smooth(-z, hip - 0.06, hip + 0.08) * smooth(y, 0.42, 0.54);
    const tip = tail * smooth(-z, hip + 0.16, hip + 0.3);
    // cabeza: delante del pecho y por encima de la papada
    const head = smooth(z, neck - 0.08, neck + 0.16) * smooth(y, 0.6, 0.78);
    // pata: bajo el vientre, fuera de la línea media; se funde con el tronco en hombro y cadera
    const kLeg = (1 - smooth(y, 0.5, 0.68)) * smooth(Math.abs(x), 0.05, 0.11) * (1 - tail) * (1 - head);
    // caña: la mano entera en el hueso bajo (así pisa sin patinar); degradado hasta el codo
    const ankle = 1 - smooth(y, knee * 0.55, knee * 2.3);
    const j = (x > 0 ? 2 : 0) + (z > 0 ? 1 : 0), up = 4 + 2 * j;
    const o = i * 4;
    if (tail > 0.001 && kLeg < 0.001) {
      J.set([0, 2, 3, 0], o); W.set([1 - tail, tail - tip, tip, 0], o);
    } else {
      J.set([0, 1, up, up + 1], o);
      W.set([Math.max(0, 1 - head - kLeg), head, kLeg * (1 - ankle), kLeg * ankle], o);
    }
    let s = W[o] + W[o + 1] + W[o + 2] + W[o + 3]; if (s <= 0) { W[o] = 1; s = 1; }
    for (let k = 0; k < 4; k++) W[o + k] /= s;
  }
  const buf = doc.getRoot().listBuffers()[0];
  prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(J).setBuffer(buf));
  prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(W).setBuffer(buf));
}

function orientar(prim, S, dz) {   // +X de Tripo → +Z de autor; escala a metros; centra el apoyo
  for (const [attr, isPos] of [['POSITION', true], ['NORMAL', false]]) {
    const a = prim.getAttribute(attr); if (!a) continue;
    const s = a.getArray().slice();
    for (let i = 0; i < s.length; i += 3) {
      const x = s[i], y = s[i + 1], z = s[i + 2];
      if (isPos) { s[i] = -z * S; s[i + 1] = y * S; s[i + 2] = x * S + dz; }
      else { s[i] = -z; s[i + 1] = y; s[i + 2] = x; }
    }
    a.setArray(s);
  }
}

async function lobo() {
  const doc = await io.read(path.join(SRC, 'lobo.glb'));
  const root = doc.getRoot(), scene = root.listScenes()[0];
  const node = root.listNodes().find((n) => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  orientar(prim, LOBO.escala, LOBO.dz);
  prim.setAttribute('TANGENT', null);
  await doc.transform(weld(), dedup());
  // cerca: ~10 000 triángulos, borde de silueta intacto; lejos (> 8 m): ~2 600
  const far = prim.clone();
  await simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.62, error: 0.004 });
  await simplifyPrimitive(far, { simplifier: MeshoptSimplifier, ratio: 0.14, error: 0.06 });
  pesosLobo(prim, doc); pesosLobo(far, doc);
  node.setName('Cuerpo').getMesh().setName('Cuerpo');
  const nfar = doc.createNode('Distancia').setMesh(doc.createMesh('Distancia').addPrimitive(far));
  scene.addChild(nfar);
  // pelo sin metal; rugosidad del mapa original
  const mat = prim.getMaterial().setName('lobo-t2').setMetallicFactor(0).setDoubleSided(false);
  far.setMaterial(mat);
  node.setExtras({ tripo02: { id: 't2.fauna.lobo', fuente: 'models/tripo02/lobo.glb (Codex, rama codex/laberinto-tripo-02, 88617fa)', anat: LOBO.anat, escala: LOBO.escala, dz: LOBO.dz } });
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^baseColorTexture$/, quality: 86 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^normalTexture$/, quality: 90 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], slots: /^metallicRoughnessTexture$/, quality: 88 }),
  );
  // Posiciones en float (faunaOrganica toma sólo la geometría, sin la escala de nodo que añadiría
  // KHR_mesh_quantization); normales, UV y pesos sí se cuantizan. Compresión meshopt sobre todo.
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, 'lobo.glb');
  await io.write(file, doc);
  return ['lobo', prim.getIndices().getCount() / 3, far.getIndices().getCount() / 3, (fs.statSync(file).size / 1024).toFixed(0) + ' KB', root.listTextures().map((t) => t.getSize().join('×')).join(' ')];
}

// cofre → tapa separada con bisagra (Blender: tools/tripo02/py/cofre.py). BPY = python con el módulo bpy.
const JUNTA = 0.415;   // altura de la junta (m del original): banda de hierro bajo el arranque de la tapa
async function cofre() {
  const corte = path.join(os.tmpdir(), 'cofre-corte.glb');
  if (process.env.BPY) execFileSync(process.env.BPY, ['tools/tripo02/py/cofre.py', path.join(SRC, 'cofre.glb'), corte, String(JUNTA)], { stdio: 'ignore' });
  if (!fs.existsSync(corte)) { console.warn('cofre: falta', corte, '(ejecuta con BPY=<python con bpy>)'); return null; }
  const doc = await io.read(corte);
  const root = doc.getRoot();
  for (const m of root.listMaterials()) if (m.getName() !== 'Interior') m.setName('cofre-t2').setMetallicFactor(Math.min(1, m.getMetallicFactor()));
  for (const n of root.listNodes()) n.setExtras({ tripo02: { id: 't2.prop.cofre', fuente: 'models/tripo02/cofre.glb (Codex, 88617fa)', junta: JUNTA } });
  const node = root.listNodes();
  for (const n of node) for (const p of n.getMesh().listPrimitives()) p.setAttribute('TANGENT', null);
  await doc.transform(weld(), dedup());
  for (const n of node) for (const p of n.getMesh().listPrimitives()) if (p.getIndices().getCount() > 3000) await simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.3, error: 0.012 });
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^(baseColorTexture|normalTexture)$/, quality: 86 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], slots: /^metallicRoughnessTexture$/, quality: 88 }),
  );
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, quantizeNormal: 10, quantizeTexcoord: 12 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, 'cofre.glb');
  await io.write(file, doc);
  const tris = node.reduce((a, n) => a + n.getMesh().listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0), 0);
  return ['cofre', tris, 0, (fs.statSync(file).size / 1024).toFixed(0) + ' KB', root.listTextures().map((t) => t.getSize().join('×')).join(' ')];
}

// mochila → la del explorador (actor3d buildBackpack) para Mateo e Iria. Origen: centro del panel que apoya
// en la espalda, al pie de la mochila; +Z hacia el cuerpo, la cara con la calavera hacia −Z. Las asas que
// cuelgan por delante del panel (las del original rodean el aire: en el juego, las tiras de cuero
// procedurales pasan por los hombros) se recortan: si no, atraviesan el pecho.
export const MOCHILA = { escala: 0.46, panel: -0.18, corte: -0.205, diezmar: 0.35 };
async function mochila() {
  // versión ligera horneada en Blender (tools/tripo02/py/hornear.py): malla diezmada con UV nuevas y el color de
  // la alta proyectado en una imagen. Diezmar sobre las UV de Tripo (cientos de islas) las revolvía.
  const diez = path.join(os.tmpdir(), 'mochila-horneada.glb');
  if (process.env.BPY) execFileSync(process.env.BPY, ['tools/tripo02/py/hornear.py', path.join(SRC, 'mochila.glb'), diez, String(MOCHILA.diezmar), '1024'], { stdio: 'ignore' });
  if (!fs.existsSync(diez)) { console.warn('mochila: falta', diez, '(ejecuta con BPY=<python con bpy>)'); return null; }
  const doc = await io.read(diez);
  const root = doc.getRoot();
  const node = root.listNodes().find((n) => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  const S = MOCHILA.escala;
  // recorte: fuera los triángulos con los tres vértices por delante del panel
  const P = prim.getAttribute('POSITION'), I = prim.getIndices(), ia = I.getArray(), keep = [];
  for (let t = 0; t < ia.length; t += 3) if (!(P.getElement(ia[t], [])[0] < MOCHILA.corte && P.getElement(ia[t + 1], [])[0] < MOCHILA.corte && P.getElement(ia[t + 2], [])[0] < MOCHILA.corte)) keep.push(ia[t], ia[t + 1], ia[t + 2]);
  I.setArray(new Uint32Array(keep));
  compactPrimitive(prim);
  for (const [attr, isPos] of [['POSITION', true], ['NORMAL', false]]) {
    const a = prim.getAttribute(attr); if (!a) continue;
    const s = a.getArray().slice();
    for (let i = 0; i < s.length; i += 3) {
      const x = s[i], y = s[i + 1], z = s[i + 2];
      if (isPos) { s[i] = z * S; s[i + 1] = y * S; s[i + 2] = (-x + MOCHILA.panel) * S; }
      else { s[i] = z; s[i + 1] = y; s[i + 2] = -x; }
    }
    a.setArray(s);
  }
  prim.setAttribute('TANGENT', null);
  await doc.transform(weld(), dedup());
  node.setName('mochila-t2').getMesh().setName('mochila-t2');
  prim.getMaterial().setName('mochila-t2').setMetallicFactor(0);
  node.setExtras({ tripo02: { id: 't2.equipo.mochila', fuente: 'models/tripo02/mochila.glb (Codex, 88617fa)', ...MOCHILA } });
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 86 }));
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, quantizeNormal: 10, quantizeTexcoord: 12 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, 'mochila.glb');
  await io.write(file, doc);
  return ['mochila', prim.getIndices().getCount() / 3, 0, (fs.statSync(file).size / 1024).toFixed(0) + ' KB', root.listTextures().map((t) => t.getSize().join('×')).join(' ')];
}

// espada-brasa → hoja del catálogo con el convenio de Fragua (hoja +Y, filo +Z, agarre en el origen).
// En el original: punta abajo (y 0), guarda y 0,64–0,74 (ancha en Z), puño 0,76–0,91, pomo arriba.
// Girar 180° en X: la punta sube y el filo sigue en Z. Dos calidades: <file>.glb y <file>-m.glb.
export const BRASA = { puno: 0.835, largo: 1.0, alto: 0.981 };
async function brasa() {
  const filas = [];
  for (const [suf, ratio, err, tex] of [['', 0.22, 0.006, 512], ['-m', 0.12, 0.007, 256]]) {
    const doc = await io.read(path.join(SRC, 'espada-brasa.glb'));
    const root = doc.getRoot();
    const node = root.listNodes().find((n) => n.getMesh());
    const prim = node.getMesh().listPrimitives()[0];
    const s = BRASA.largo / BRASA.alto;
    for (const [attr, isPos] of [['POSITION', true], ['NORMAL', false]]) {
      const a = prim.getAttribute(attr); if (!a) continue;
      const v = a.getArray().slice();
      for (let i = 0; i < v.length; i += 3) {
        if (isPos) { v[i] *= s; v[i + 1] = (BRASA.puno - v[i + 1]) * s; v[i + 2] = -v[i + 2] * s; }
        else { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
      }
      a.setArray(v);
    }
    prim.setAttribute('TANGENT', null);
    await doc.transform(weld(), dedup());
    await simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: err });
    node.setName('espada_brasa__propio');
    prim.getMaterial().setName('espada-brasa-t2');
    node.setExtras({ tripo02: { id: 't2.arma.espada-brasa', fuente: 'models/tripo02/espada-brasa.glb (Codex, 88617fa)', ...BRASA } });
    // 640 → potencia de dos (512 / 256): el original de Codex es NPOT y three no genera mipmaps fiables en WebGL1
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 88 }));
    // las armas se cargan con su escena entera (elite/equipo.js): aquí sí vale la cuantización con escala de nodo
    await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = path.join(OUT, 'espada-brasa' + suf + '.glb');
    await io.write(file, doc);
    filas.push(['espada-brasa' + suf, prim.getIndices().getCount() / 3, 0, (fs.statSync(file).size / 1024).toFixed(0) + ' KB', root.listTextures().map((t) => t.getSize().join('×')).join(' ')]);
  }
  return filas;
}

const solo = process.argv[2] ? process.argv[2].split(',') : null;
const tareas = { lobo, cofre, mochila, brasa };
const filas = [];
for (const [k, f] of Object.entries(tareas)) if (!solo || solo.includes(k)) { const r = await f(); if (r) filas.push(...(Array.isArray(r[0]) ? r : [r])); }
console.table(filas.map(([id, cerca, lejos, kb, mapas]) => ({ id, cerca, lejos, kb, mapas })));
