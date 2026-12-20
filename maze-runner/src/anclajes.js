/* =============================================================
   Maze Runner — Puntos de sujeción del personaje (M13-B.1)

   Registro ÚNICO, por nombre, de dónde va cada cosa que lleva encima el
   personaje con esqueleto (src/actor3d.js). No crea anclajes nuevos: da
   nombre estable a los que ya montan actor3d.js (encajes de las manos,
   vainas y espalda de src/grips.js), designs/lantern.js (farol de cintura)
   y tripo02props.js (mochila de Tripo), y dice en qué estado está cada uno.

   Para qué sirve
     · inventario 3D y pruebas: saber qué hay colgado y dónde (sin
       recorrer el grafo de escena a mano);
     · el otro desarrollador (sonido, IA): posición en el mundo de cada
       punto para sus eventos (pisada de la mochila, roce de la vaina…).

   Nombres (los mismos que en docs/m13b/README.md §anclajes)
     mano_der, mano_izq         encaje del arma empuñada / de la 2.ª mano
     arma_<tipo>                donde va guardada cada arma: machete (hoja),
                                spear (lanza), bow (arco)
     escudo_brazo, escudo_espalda
     mochila                    la mochila (procedural o la de Tripo 02)
     carcaj                     carcaj (cadera)
     farol                      farol de cintura (cinturón con Mateo/Iria)
     cabeza, cadera, pecho      huesos de referencia (yelmos, cinturón, coraza)
   Cada entrada: { obj, ocupado, visible, hueso }.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

const _v = new THREE.Vector3();

/** Mapa nombre → anclaje de un actor (g = grupo devuelto por buildActor). */
export function puntosDeSujecion(g) {
  const u = g?.userData;
  if (!u?.bones && !u?.sockets) return {};
  const out = {};
  const put = (k, obj, ocupado) => { if (obj) out[k] = { obj, ocupado: !!ocupado, visible: visibleEnMundo(obj), hueso: huesoDe(obj) }; };
  const S = u.sockets || {}, W = u.weapons || {}, ST = u.stows || {};
  const enMano = (k) => !!(W[k] && W[k].parent === S[k] && W[k].visible);
  // manos: el arma activa cuelga del encaje de su tipo; la 2.ª mano, de su encaje secundario
  const activo = Object.keys(W).find(enMano);
  put('mano_der', activo ? S[activo] : S.machete, !!activo);
  put('mano_izq', u.offSockets?.[activo || 'machete'] || S.shield, false);
  for (const k of ['machete', 'spear', 'bow']) if (ST[k]) put('arma_' + k, ST[k], !!(W[k] && W[k].parent === ST[k] && W[k].visible));
  if (S.shield) put('escudo_brazo', S.shield, !!(u.shield && u.shield.parent === S.shield && u.shield.visible));
  if (ST.shield) put('escudo_espalda', ST.shield, !!(u.shield && u.shield.parent === ST.shield && u.shield.visible));
  put('mochila', u.bag, !!u.bag?.visible);
  put('carcaj', u.quiver, !!u.quiver?.visible);
  put('farol', u.lanternObj, !!u.lanternObj?.visible);
  put('cabeza', u.bones?.head || u.head, true);
  put('cadera', u.hips || u.bones?.pelvis, true);
  put('pecho', u.bones?.sp3 || u.chest, true);
  return out;
}

/** Posición en el mundo de un punto (o null): para eventos de sonido o efectos. */
export function posicionDe(g, nombre, out = new THREE.Vector3()) {
  const e = puntosDeSujecion(g)[nombre];
  if (!e) return null;
  e.obj.updateWorldMatrix(true, false);
  return out.setFromMatrixPosition(e.obj.matrixWorld);
}

/** Resumen legible (diagnóstico y pruebas): nombre → «ocupado · hueso · x,y,z». */
export function resumenSujeciones(g) {
  const r = {};
  for (const [k, e] of Object.entries(puntosDeSujecion(g))) {
    e.obj.updateWorldMatrix(true, false);
    _v.setFromMatrixPosition(e.obj.matrixWorld);
    r[k] = `${e.ocupado ? 'ocupado' : 'libre'} · ${e.hueso || '—'} · ${_v.x.toFixed(2)},${_v.y.toFixed(2)},${_v.z.toFixed(2)}`;
  }
  return r;
}

function visibleEnMundo(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }
function huesoDe(o) { for (let x = o; x; x = x.parent) if (x.isBone) return x.name; return null; }
