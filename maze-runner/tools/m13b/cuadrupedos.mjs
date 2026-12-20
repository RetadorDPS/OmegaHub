// M13-B.6 · Cuadrúpedos de Tripo 02 sobre el esqueleto de 12 huesos de src/faunaOrganica.js (el del lobo de M13):
// patas que pisan sin patinar, galope, salto, mordisco, comer, descansar, golpe y muerte. Sin Tripo ni créditos.
//   node tools/m13b/cuadrupedos.mjs [id,id…] [--medir]     (desde maze-runner/, con @gltf-transform, meshoptimizer y sharp)
// Medida automática en la malla girada (+Z hocico): las patas son los dos racimos de vértices junto al suelo (manos
// delante, pies detrás), el lomo la altura entre ambos. Todo se lleva a «metros de autor» con el lomo del lobo
// (torso a 0,78), así las constantes de la marcha valen igual; la talla real la pone el registro (src/tripo02.js).
// Salida: models/tripo02/juego/<id>.glb (Cuerpo + Distancia, pesos JOINTS_0/WEIGHTS_0) y la fila del registro.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, dedup, prune, textureCompress, quantize, reorder, simplifyPrimitive, dequantize } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const SRC = 'models/tripo02', OUT = 'models/tripo02/juego';
const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// giro: 1 si el original mira a +X (como el lobo), −1 si mira a −X. cruz: altura real del lomo (m).
// patas: [manos, pies] en z (unidades del original girado) cuando la medida automática se confunde (pose de paso,
// cola que toca el suelo); se leen del histograma de vértices bajos y de la silueta (tools/m13b/cuerpos/vistas.py).
// pasos: apoyo, desfase, elevación de la mano, balanceo (como tracks05 de faunaOrganica).
export const CUADRUPEDOS = {
  lobo:            { giro: 1,  cruz: 0.84, pasos: [0.6, 0.42, 0.15, 0.018], salto: 0.62, solo: 'medir' },
  depredador:      { giro: -1, cruz: 0.95, patas: [0.17, -0.02], pasos: [0.6, 0.42, 0.15, 0.018], salto: 0.7, nombre: 'Depredador' },
  leopardo:        { giro: -1, cruz: 0.72, patas: [0.12, -0.1], pasos: [0.606, 0.38, 0.13, 0.018], salto: 0.75, nombre: 'Leopardo' },
  jabali:          { giro: -1, cruz: 0.9,  pasos: [0.628, 0.33, 0.09, 0.027], salto: 0.3, nombre: 'Jabalí' },
  ciervo:          { giro: 1,  cruz: 1.35, pasos: [0.6, 0.4, 0.16, 0.016], salto: 0.5, nombre: 'Ciervo' },
  'toro-yeti':     { giro: 1,  cruz: 1.7,  pasos: [0.664, 0.25, 0.12, 0.035], salto: 0.2, nombre: 'Toro yeti' },
  castor:          { giro: 1,  cruz: 0.38, pasos: [0.66, 0.3, 0.07, 0.03], salto: 0.15, nombre: 'Castor' },
  ignarion:        { giro: 1,  cruz: 1.6,  pasos: [0.6, 0.4, 0.15, 0.02], salto: 0.6, nombre: 'Ignarion' },
  'coloso-glacial': { giro: 1, cruz: 2.6,  pasos: [0.68, 0.22, 0.12, 0.04], salto: 0, nombre: 'Coloso glacial' },
};
const LOBO_X = [0.05, 0.11];   // umbral de pata del lobo de M13 (metros de autor), calibrado con su medida de |x|

function girar(prim, giro, minY) {   // (x, y, z) → (−z, y, x)·giro, pies en 0
  for (const [attr, isPos] of [['POSITION', true], ['NORMAL', false]]) {
    const a = prim.getAttribute(attr); if (!a) continue;
    const s = a.getArray().slice();
    for (let i = 0; i < s.length; i += 3) {
      const x = s[i], y = s[i + 1], z = s[i + 2];
      s[i] = -z * giro; s[i + 1] = y - (isPos ? minY : 0); s[i + 2] = x * giro;
    }
    a.setArray(s);
  }
}
const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]; };
function medir(prim) {
  const P = prim.getAttribute('POSITION'), n = P.getCount(), v = [];
  let top = 0, zmin = 1e9, zmax = -1e9;
  const pts = [];
  for (let i = 0; i < n; i++) { P.getElement(i, v); pts.push([...v]); top = Math.max(top, v[1]); zmin = Math.min(zmin, v[2]); zmax = Math.max(zmax, v[2]); }
  const len = zmax - zmin;
  // patas: vértices a menos del 7 % de la altura, agrupados por z (huecos > 4 % del largo)
  const low = pts.filter((p) => p[1] < 0.07 * top).sort((a, b) => a[2] - b[2]);
  const grupos = []; let g = [low[0]];
  for (let i = 1; i < low.length; i++) { if (low[i][2] - low[i - 1][2] > 0.04 * len) { grupos.push(g); g = []; } g.push(low[i]); }
  grupos.push(g);
  // manos y pies: mitad delantera y trasera de lo que toca el suelo (en pose de paso cada par se separa en dos
  // racimos; la mediana de cada mitad es el punto medio del par). La cola que roza el suelo va por el eje: fuera.
  const xs = pct(low.map((p) => Math.abs(p[0])), 0.5);
  const pies = low.filter((p) => Math.abs(p[0]) > 0.35 * xs);
  const zm = pct(pies.map((p) => p[2]), 0.5);
  const zF = pct(pies.filter((p) => p[2] >= zm).map((p) => p[2]), 0.5), zH = pct(pies.filter((p) => p[2] < zm).map((p) => p[2]), 0.5);
  const xLeg = pct(low.map((p) => Math.abs(p[0])), 0.5);
  const zc = (zF + zH) / 2;
  const lomo = pct(pts.filter((p) => Math.abs(p[2] - zc) < 0.05 * len && Math.abs(p[0]) < Math.max(0.05, xLeg)).map((p) => p[1]), 0.92);
  return { top, len, zF, zH, zc, xLeg, lomo, grupos: grupos.length };
}

function pesos(prim, doc, anat, xl) {
  const [neck, hip, knee, height] = anat;
  const k = height / 0.78;   // todo en proporción al lomo del lobo (que es 0,78)
  const [x0, x1] = [LOBO_X[0] * xl / 0.282, LOBO_X[1] * xl / 0.282];   // 0,282: |x| de pata medido en el lobo
  const p = prim.getAttribute('POSITION'), n = p.getCount(), v = [];
  const J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p.getElement(i, v); const [x, y, z] = v;
    const tail = smooth(-z, hip - 0.06, hip + 0.08) * smooth(y, 0.42 * k, 0.54 * k);
    const tip = tail * smooth(-z, hip + 0.16, hip + 0.3);
    const head = smooth(z, neck - 0.08, neck + 0.16) * smooth(y, 0.6 * k, 0.78 * k);
    const kLeg = (1 - smooth(y, 0.5 * k, 0.68 * k)) * smooth(Math.abs(x), x0, x1) * (1 - tail) * (1 - head);
    const ankle = 1 - smooth(y, knee * 0.55, knee * 2.3);
    const j = (x > 0 ? 2 : 0) + (z > 0 ? 1 : 0), up = 4 + 2 * j, o = i * 4;
    if (tail > 0.001 && kLeg < 0.001) { J.set([0, 2, 3, 0], o); W.set([1 - tail, tail - tip, tip, 0], o); }
    else { J.set([0, 1, up, up + 1], o); W.set([Math.max(0, 1 - head - kLeg), head, kLeg * (1 - ankle), kLeg * ankle], o); }
    let s = W[o] + W[o + 1] + W[o + 2] + W[o + 3]; if (s <= 0) { W[o] = 1; s = 1; }
    for (let q = 0; q < 4; q++) W[o + q] /= s;
  }
  const buf = doc.getRoot().listBuffers()[0];
  prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(J).setBuffer(buf));
  prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(W).setBuffer(buf));
}

async function uno(id, soloMedir) {
  const C = CUADRUPEDOS[id];
  const doc = await io.read(path.join(SRC, id + '.glb'));
  await doc.transform(dequantize());
  const root = doc.getRoot(), scene = root.listScenes()[0];
  for (const ext of root.listExtensionsUsed()) if (/meshopt|quantization/i.test(ext.extensionName)) ext.dispose();
  const node = root.listNodes().find((x) => x.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  let minY = Infinity; { const a = prim.getAttribute('POSITION'), v = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); minY = Math.min(minY, v[1]); } }
  girar(prim, C.giro, minY);
  const M = medir(prim);
  if (C.patas) { [M.zF, M.zH] = C.patas; M.zc = (M.zF + M.zH) / 2; }
  const torso = 0.86 * M.lomo, S = 0.78 / torso;   // tripo → metros de autor (torso del lobo a 0,78)
  const leg = (M.zF - M.zH) / 2 * S, dz = -M.zc * S, xl = M.xLeg * S;
  const anat = [1.3 * leg, 1.33 * leg, 0.22, 0.78, leg, 0.61 * leg, +(C.cruz / (M.lomo * S)).toFixed(3)].map((x) => +x.toFixed(3));
  const fila = { id, grupos: M.grupos, zF: +M.zF.toFixed(3), zH: +M.zH.toFixed(3), lomo: +M.lomo.toFixed(3), escala: +S.toFixed(3), dz: +dz.toFixed(3), xl: +xl.toFixed(3), anat };
  if (soloMedir || C.solo) return fila;
  // a metros de autor y centrado entre patas
  for (const [attr, isPos] of [['POSITION', true]]) {
    const a = prim.getAttribute(attr), s = a.getArray().slice();
    for (let i = 0; i < s.length; i += 3) { s[i] *= S; s[i + 1] *= S; s[i + 2] = s[i + 2] * S + dz; }
    a.setArray(s);
  }
  prim.setAttribute('TANGENT', null);
  for (const nd of root.listNodes()) nd.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  await doc.transform(weld(), dedup());
  const far = prim.clone();
  await simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.62, error: 0.004 });
  await simplifyPrimitive(far, { simplifier: MeshoptSimplifier, ratio: 0.14, error: 0.06 });
  pesos(prim, doc, anat, xl); pesos(far, doc, anat, xl);
  node.setName('Cuerpo').getMesh().setName('Cuerpo');
  for (const nd of root.listNodes()) if (nd !== node && nd.getMesh()) nd.dispose();
  const nfar = doc.createNode('Distancia').setMesh(doc.createMesh('Distancia').addPrimitive(far));
  scene.addChild(nfar);
  const mat = prim.getMaterial().setName(id + '-t2').setDoubleSided(false);
  far.setMaterial(mat);
  node.setExtras({ tripo02: { id: 't2.fauna.' + id, fuente: `models/tripo02/${id}.glb (Codex, 88617fa)`, ...fila } });
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^baseColorTexture$/, quality: 86 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^normalTexture$/, quality: 90 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], slots: /^metallicRoughnessTexture$/, quality: 88 }),
  );
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, id + '.glb');
  await io.write(file, doc);
  return { ...fila, cerca: prim.getIndices().getCount() / 3, lejos: far.getIndices().getCount() / 3, kb: Math.round(fs.statSync(file).size / 1024) };
}

const args = process.argv.slice(2), soloMedir = args.includes('--medir');
const lista = (args.find((a) => !a.startsWith('--')) || Object.keys(CUADRUPEDOS).join(',')).split(',');
for (const id of lista) console.log(JSON.stringify(await uno(id, soloMedir)));
