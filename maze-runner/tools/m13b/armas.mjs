// M13-B.2 · Las 14 armas y escudos de Tripo 02 (Codex, 88617fa) como armas del juego.
//   node tools/m13b/armas.mjs [id,id…]      (desde maze-runner/, con @gltf-transform, meshoptimizer y sharp)
// Los originales de models/tripo02/ no se tocan. Salida: models/tripo02/juego/<archivo>.glb y <archivo>-m.glb
// y tools/m13b/datos/armas.json (medidas: empuñadura, guarda, punta, cuerda del arco…).
//
// Todas llegan de pie en Y (0,981 de alto). El perfil de anchuras a lo largo de Y (tools/m13b/perfil.py) da:
//   espadas: punta abajo y guarda (la sección más ancha) cerca del pomo → puño entre guarda y pomo;
//   hachas, bastón y lanzas: cabeza arriba → empuñadura cerca del regatón;
//   arcos: palas en Y, puntas en +Z y empuñadura (centro) en −Z: ya disparan hacia −Z como los del juego;
//   escudos: cara en el plano YZ (canto en X).
// Convenios del juego (src/data/grips.js, src/weaponmodels.js, elite/equipo.js):
//   hoja (espadas, hachas, bastón): hoja +Y, filo +Z, empuñadura en el origen;
//   lanza: asta en Z, punta −Z, mano trasera en el origen, regatón +0,6;
//   arco: palas en Y, dispara a −Z, cuerda +Z, empuñadura en el origen;
//   escudo: cara en XY, frente +Z, centro en el origen.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, dedup, prune, textureCompress, quantize, simplifyPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const SRC = 'models/tripo02', OUT = 'models/tripo02/juego', DAT = 'tools/m13b/datos';
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(DAT, { recursive: true });

/** archivo → id del catálogo, tipo y largo real (m). */
export const ARMAS2 = {
  'espada-acero':    { id: 'espada_acero',   tipo: 'espada', largo: 1.05 },
  'espada-clara':    { id: 'espada_clara',   tipo: 'espada', largo: 1.10 },
  'espada-marfil':   { id: 'espada_marfil',  tipo: 'espada', largo: 1.30 },
  'hacha-doble':     { id: 'hacha_gemela',   tipo: 'hacha',  largo: 1.12 },
  'hacha-lava':      { id: 'hacha_lava',     tipo: 'hacha',  largo: 1.05 },
  'hacha-ornada':    { id: 'hacha_ornada',   tipo: 'hacha',  largo: 1.15 },
  'baston':          { id: 'baston_vigia',   tipo: 'baston', largo: 1.75 },
  'lanza-hueso':     { id: 'lanza_hueso',    tipo: 'lanza',  largo: 2.35 },
  'lanza-ornada':    { id: 'lanza_ornada',   tipo: 'lanza',  largo: 2.35 },
  'lanza-roja':      { id: 'lanza_roja',     tipo: 'lanza',  largo: 2.35 },
  'arco-de-marfil':  { id: 'arco_marfil',    tipo: 'arco',   largo: 1.45 },
  'arco-oscuro':     { id: 'arco_oscuro',    tipo: 'arco',   largo: 1.45 },
  'escudo-facetado': { id: 'escudo_facetado', tipo: 'escudo', largo: 0.78 },
  'escudo-punta':    { id: 'escudo_punta',   tipo: 'escudo', largo: 0.95 },
};

/** Perfil a lo largo de Y: por tramo, anchura en X y en Z y centro en Z. */
function perfil(P, n = 48) {
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < P.length; i += 3) { y0 = Math.min(y0, P[i]); y1 = Math.max(y1, P[i]); }
  const B = Array.from({ length: n }, () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, zs: 0, c: 0 }));
  for (let i = 0; i < P.length; i += 3) {
    const k = Math.min(n - 1, Math.floor((P[i + 1] - y0) / (y1 - y0) * n)), b = B[k];
    b.x0 = Math.min(b.x0, P[i]); b.x1 = Math.max(b.x1, P[i]); b.z0 = Math.min(b.z0, P[i + 2]); b.z1 = Math.max(b.z1, P[i + 2]); b.zs += P[i + 2]; b.c++;
  }
  return { y0, y1, n, B: B.map((b) => ({ wx: b.c ? b.x1 - b.x0 : 0, wz: b.c ? b.z1 - b.z0 : 0, zc: b.c ? b.zs / b.c : 0, c: b.c })) };
}
const yDe = (pf, k) => pf.y0 + (pf.y1 - pf.y0) * k / pf.n;

/** Medidas y transformación (función de vértice y de normal) según el tipo. */
function medir(tipo, P, largo) {
  const pf = perfil(P), H = pf.y1 - pf.y0, s = largo / H, w = pf.B.map((b) => Math.max(b.wx, b.wz));
  const m = { tipo, alto: +H.toFixed(4), escala: +s.toFixed(4) };
  let pos, nor;
  if (tipo === 'espada') {
    // guarda: el tramo más ancho fuera de los extremos
    let g = 2; for (let k = 2; k < pf.n - 2; k++) if (w[k] > w[g]) g = k;
    const arriba = g > pf.n / 2;                       // guarda en la mitad alta → punta abajo
    let ge = g; while (ge + (arriba ? 1 : -1) >= 0 && ge + (arriba ? 1 : -1) < pf.n && w[ge + (arriba ? 1 : -1)] > w[g] * 0.45) ge += arriba ? 1 : -1;
    const yG = yDe(pf, arriba ? ge + 1 : ge), yFin = arriba ? pf.y1 : pf.y0;
    const yP = yG + (yFin - yG) * 0.4;                 // puño: 40 % de la guarda al pomo (Brasa: 0,39)
    const filoX = pf.B[Math.round(arriba ? g / 2 : (g + pf.n) / 2)].wx > pf.B[Math.round(arriba ? g / 2 : (g + pf.n) / 2)].wz;
    Object.assign(m, { guarda: +yDe(pf, g).toFixed(4), puno: +yP.toFixed(4), puntaAbajo: arriba, filoX });
    // punta abajo: giro de 180° en X (y→−y, z→−z); filo en X: antes, 90° en Y para llevarlo a Z
    const rot = (x, z) => (filoX ? [-z, x] : [x, z]);
    pos = (x, y, z) => { const [X, Z] = rot(x, z); return arriba ? [X * s, -(y - yP) * s, -Z * s] : [X * s, (y - yP) * s, Z * s]; };
    nor = (x, y, z) => { const [X, Z] = rot(x, z); return arriba ? [X, -y, -Z] : [X, y, Z]; };
    m.punta = +((arriba ? (pf.y0 - yP) * -s : (pf.y1 - yP) * s)).toFixed(4);
  } else if (tipo === 'hacha' || tipo === 'baston') {
    // cabeza arriba: empuñadura principal cerca del regatón (hacha: sobre el pomo; bastón: en el tercio bajo)
    let base = 0; while (base < pf.n / 3 && w[base + 1] >= w[base] * 0.9 && w[base] > w[Math.round(pf.n / 3)] * 1.15) base++;
    const yP = tipo === 'hacha' ? pf.y0 + H * 0.16 : pf.y0 + H * 0.42;
    let c = Math.round(pf.n * 0.6); for (let k = c; k < pf.n; k++) if (w[k] > w[c]) c = k;
    const filoX = pf.B[c].wx > pf.B[c].wz;
    Object.assign(m, { puno: +yP.toFixed(4), cabeza: +yDe(pf, c).toFixed(4), filoX, punta: +((pf.y1 - yP) * s).toFixed(4), regaton: +((pf.y0 - yP) * s).toFixed(4) });
    pos = (x, y, z) => [(filoX ? -z : x) * s, (y - yP) * s, (filoX ? x : z) * s];
    nor = (x, y, z) => [filoX ? -z : x, y, filoX ? x : z];
  } else if (tipo === 'lanza') {
    // punta arriba → −Z; mano trasera al 25,5 % desde el regatón (la del juego: regatón +0,6 de 2,35 m)
    const yP = pf.y0 + H * 0.255;
    Object.assign(m, { puno: +yP.toFixed(4), punta: +(-(pf.y1 - yP) * s).toFixed(4), regaton: +((yP - pf.y0) * s).toFixed(4) });
    pos = (x, y, z) => [x * s, z * s, -(y - yP) * s];
    nor = (x, y, z) => [x, z, -y];
  } else if (tipo === 'arco') {
    // empuñadura en el centro; la cuerda une las puntas (por el lado +Z)
    const ym = (pf.y0 + pf.y1) / 2, top = pf.B[pf.n - 1], bot = pf.B[0];
    let zMid = 0, cm = 0; for (let k = Math.round(pf.n * 0.45); k <= Math.round(pf.n * 0.55); k++) { zMid += pf.B[k].zc * pf.B[k].c; cm += pf.B[k].c; }
    zMid /= cm;
    const zTip = (top.zc + bot.zc) / 2;
    const sg = zTip > zMid ? 1 : -1;                   // cuerda a +Z: si no, girar 180° en Y
    Object.assign(m, { puno: +ym.toFixed(4), cuerdaArriba: [0, +((pf.y1 - ym) * s * 0.985).toFixed(4), +((top.zc - zMid) * s * sg).toFixed(4)], cuerdaAbajo: [0, +((pf.y0 - ym) * s * 0.985).toFixed(4), +((bot.zc - zMid) * s * sg).toFixed(4)] });
    pos = (x, y, z) => [x * s * sg, (y - ym) * s, (z - zMid) * s * sg];
    nor = (x, y, z) => [x * sg, y, z * sg];
  } else if (tipo === 'escudo') {
    // cara en YZ → XY; frente: el lado hacia el que se reparte la masa (umbo y relieve), comprobado a ojo en el laboratorio
    let sx = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < P.length; i += 3) { sx += P[i]; x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
    const xm = sx / (P.length / 3), xc = (x0 + x1) / 2, ym = (pf.y0 + pf.y1) / 2, zc = (z0 + z1) / 2;
    const fr = xm > xc ? 1 : -1;                       // frente +X → +Z
    Object.assign(m, { frente: fr > 0 ? '+X' : '-X', ancho: +((z1 - z0) * s).toFixed(4), grosor: +((x1 - x0) * s).toFixed(4) });
    pos = (x, y, z) => [-(z - zc) * s * fr, (y - ym) * s, (x - xc) * s * fr];
    nor = (x, y, z) => [-z * fr, y, x * fr];
  }
  return { m, pos, nor };
}

async function derivar(archivo) {
  const A = ARMAS2[archivo], filas = [];
  let medidas = null;
  for (const [suf, ratio, err, tex] of [['', 0.22, 0.006, 512], ['-m', 0.12, 0.007, 256]]) {
    const doc = await io.read(path.join(SRC, archivo + '.glb'));
    const root = doc.getRoot();
    const node = root.listNodes().find((n) => n.getMesh());
    const prim = node.getMesh().listPrimitives()[0];
    const pa = prim.getAttribute('POSITION');
    const { m, pos, nor } = medir(A.tipo, pa.getArray(), A.largo);
    medidas = m;
    for (const [attr, f] of [['POSITION', pos], ['NORMAL', nor]]) {
      const a = prim.getAttribute(attr); if (!a) continue;
      const v = a.getArray().slice();
      for (let i = 0; i < v.length; i += 3) {
        const r = f(v[i], v[i + 1], v[i + 2]);
        if (attr === 'NORMAL') { const l = Math.hypot(...r) || 1; v[i] = r[0] / l; v[i + 1] = r[1] / l; v[i + 2] = r[2] / l; }
        else { v[i] = r[0]; v[i + 1] = r[1]; v[i + 2] = r[2]; }
      }
      a.setArray(v);
    }
    // orientación: si la transformación invierte (det < 0) se dan la vuelta los triángulos
    const det = detDe(pos);
    if (det < 0) { const ix = prim.getIndices(), a = ix.getArray().slice(); for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } ix.setArray(a); }
    node.setTranslation([0, 0, 0]); node.setRotation([0, 0, 0, 1]); node.setScale([1, 1, 1]);
    prim.setAttribute('TANGENT', null);
    await doc.transform(weld(), dedup());
    await simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: err });
    node.setName(A.id + '__propio');
    prim.getMaterial().setName(archivo + '-t2');
    node.setExtras({ tripo02: { id: 't2.arma.' + archivo, fuente: `models/tripo02/${archivo}.glb (Codex, 88617fa)`, ...m } });
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 88 }));
    await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const file = path.join(OUT, archivo + suf + '.glb');
    await io.write(file, doc);
    filas.push({ archivo: archivo + suf, tri: prim.getIndices().getCount() / 3, kb: +(fs.statSync(file).size / 1024).toFixed(0) });
  }
  return { filas, medidas };
}
function detDe(f) {
  const a = f(1, 0, 0), b = f(0, 1, 0), c = f(0, 0, 1), o = f(0, 0, 0);
  const u = a.map((x, i) => x - o[i]), v = b.map((x, i) => x - o[i]), w = c.map((x, i) => x - o[i]);
  return u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const solo = process.argv[2] ? process.argv[2].split(',') : Object.keys(ARMAS2);
  const datos = fs.existsSync(path.join(DAT, 'armas.json')) ? JSON.parse(fs.readFileSync(path.join(DAT, 'armas.json'), 'utf8')) : {};
  const tabla = [];
  for (const a of solo) {
    const { filas, medidas } = await derivar(a);
    datos[a] = { ...ARMAS2[a], ...medidas, archivos: filas };
    tabla.push(...filas.map((f) => ({ ...f, tipo: ARMAS2[a].tipo })));
  }
  fs.writeFileSync(path.join(DAT, 'armas.json'), JSON.stringify(datos, null, 1));
  console.table(tabla);
}
