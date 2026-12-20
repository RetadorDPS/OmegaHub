// M13-B.6 · Copias de juego de las piezas de Tripo 02 que no van sobre el esqueleto del actor ni sobre el del lobo:
// aves, libélula y serpiente (su esqueleto se crea al cargarlas: src/criaturasT2.js), la estatua del arquero y las
// cuatro piezas del «conjunto» (separadas por los huecos entre ellas). Orientadas a +Z, en metros, pies en y = 0,
// sin metal salvo lo forjado, mapas WebP y compresión meshopt. Sin Tripo ni créditos.
//   node tools/m13b/estaticos.mjs [id,id…]          (desde maze-runner/, con @gltf-transform, meshoptimizer y sharp)
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, dedup, prune, textureCompress, quantize, reorder, simplifyPrimitive, dequantize, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const SRC = 'models/tripo02', OUT = 'models/tripo02/juego';

// giro: 1 si el original mira a +X de Tripo, −1 si a −X. medida: 'alto' (y) o 'ancho' (x tras girar) → metros.
// trozo: [xmin, xmax] en el original girado (unidades de Tripo) para separar una pieza del conjunto. metal: deja el metal.
export const ESTATICOS = {
  'ave-azul':   { giro: 1, medida: 'alto', m: 1.4 },
  ciguena:      { giro: 1, medida: 'alto', m: 1.6 },
  libelula:     { giro: -1, medida: 'ancho', m: 1.5 },
  abismo:       { giro: 1, medida: 'alto', m: 3.0 },
  arquero:      { giro: 1, medida: 'alto', m: 3.2, metal: true },
  'conjunto-armadura': { fuente: 'conjunto', giro: 1, medida: 'alto', m: 1.8, trozo: [-0.5, -0.135], metal: true },
  'conjunto-espada':   { fuente: 'conjunto', giro: 1, medida: 'alto', m: 1.05, trozo: [-0.135, -0.04], metal: true },
  'conjunto-escudo':   { fuente: 'conjunto', giro: 1, medida: 'alto', m: 0.8, trozo: [-0.04, 0.17], metal: true },
  'conjunto-capa':     { fuente: 'conjunto', giro: 1, medida: 'alto', m: 1.3, trozo: [0.17, 0.5] },
};

async function uno(id) {
  const C = ESTATICOS[id];
  const doc = await io.read(path.join(SRC, (C.fuente || id) + '.glb'));
  await doc.transform(dequantize());
  const root = doc.getRoot();
  for (const ext of root.listExtensionsUsed()) if (/meshopt|quantization/i.test(ext.extensionName)) ext.dispose();
  const node = root.listNodes().find((n) => n.getMesh());
  for (const n of root.listNodes()) if (n !== node && n.getMesh()) n.dispose();
  const prim = node.getMesh().listPrimitives()[0];
  const M = node.getWorldMatrix(), g = C.giro;
  for (const [attr, w] of [['POSITION', 1], ['NORMAL', 0]]) {
    const a = prim.getAttribute(attr); if (!a) continue;
    const v = a.getArray().slice();
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i], y = v[i + 1], z = v[i + 2];
      const X = M[0] * x + M[4] * y + M[8] * z + w * M[12], Y = M[1] * x + M[5] * y + M[9] * z + w * M[13], Z = M[2] * x + M[6] * y + M[10] * z + w * M[14];
      v[i] = -Z * g; v[i + 1] = Y; v[i + 2] = X * g;
    }
    a.setArray(v);
  }
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  prim.setAttribute('TANGENT', null);
  if (C.trozo) {   // sólo los triángulos con los tres vértices dentro de la franja en x
    const P = prim.getAttribute('POSITION').getArray(), I = prim.getIndices(), ia = I.getArray(), keep = [];
    const [a, b] = C.trozo, dentro = (k) => P[k * 3] >= a && P[k * 3] < b;
    for (let t = 0; t < ia.length; t += 3) if (dentro(ia[t]) && dentro(ia[t + 1]) && dentro(ia[t + 2])) keep.push(ia[t], ia[t + 1], ia[t + 2]);
    I.setArray(new Uint32Array(keep));
    compactPrimitive(prim);
  }
  // a metros, centrado en x/z y apoyado en y = 0
  const P = prim.getAttribute('POSITION'), v = P.getArray().slice();
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[i + k]); mx[k] = Math.max(mx[k], v[i + k]); }
  const S = C.m / (C.medida === 'ancho' ? mx[0] - mn[0] : mx[1] - mn[1]);
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  for (let i = 0; i < v.length; i += 3) { v[i] = (v[i] - cx) * S; v[i + 1] = (v[i + 1] - mn[1]) * S; v[i + 2] = (v[i + 2] - cz) * S; }
  P.setArray(v);
  await doc.transform(weld(), dedup());
  const n0 = prim.getIndices().getCount() / 3;
  if (n0 > 12000) await simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.7, error: 0.002 });
  node.setName('Cuerpo').getMesh().setName('Cuerpo');
  const mat = prim.getMaterial().setName(id + '-t2');
  if (!C.metal) mat.setMetallicFactor(0);
  const caja = [(mx[0] - mn[0]) * S, (mx[1] - mn[1]) * S, (mx[2] - mn[2]) * S].map((x) => +x.toFixed(3));
  node.setExtras({ tripo02: { id: 't2.' + id, fuente: `models/tripo02/${C.fuente || id}.glb (Codex, 88617fa)`, escala: +S.toFixed(4), caja } });
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], slots: /^baseColorTexture$/, quality: 86 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], slots: /^(normalTexture|metallicRoughnessTexture)$/, quality: 88 }),
  );
  // posiciones en float (el esqueleto de src/criaturasT2.js se calcula sobre la geometría cruda)
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, quantizeNormal: 10, quantizeTexcoord: 12 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, id + '.glb');
  await io.write(file, doc);
  return { id, tris: prim.getIndices().getCount() / 3, caja, kb: Math.round(fs.statSync(file).size / 1024) };
}
const lista = (process.argv[2] || Object.keys(ESTATICOS).join(',')).split(',');
for (const id of lista) console.log(JSON.stringify(await uno(id)));
