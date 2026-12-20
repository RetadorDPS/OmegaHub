/* M13 · Objetos del escenario del lote Tripo 02 (registro en src/tripo02.js).

   Cofre: la caja procedural se queda como reserva (y como lo que se ve
   mientras baja el modelo). Cuando llega, sus mallas se ocultan y se añade
   el cofre de Tripo con la MISMA bisagra: `userData.lid` pasa a ser el
   pivote de la tapa nueva, así el código que la abre (parkour3d, stream3d)
   no cambia. Geometría y materiales compartidos entre todos los cofres.

   Mochila: la del protagonista. Igual: la procedural se queda de reserva y
   mientras baja; al llegar se ocultan sus piezas salvo las tiras de los
   hombros (userData.correa) y se cuelga la de Tripo en el mismo grupo. */
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { sustitutoProp, marcarCaido, tomar, soltar } from './tripo02.js';

function cargarCofre(ruta) {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ruta).then(({ scene }) => {
    const caja = scene.getObjectByName('Caja'), tapa = scene.getObjectByName('Tapa');
    if (!caja || !tapa) throw new Error('cofre sin Caja/Tapa');
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(caja);
    for (const o of [caja, tapa]) o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return { caja, tapa, ancho: box.max.x - box.min.x, alto: box.max.y };
  });
}
function liberarCofre(T) {
  const seen = new Set();
  for (const o of [T.caja, T.tapa]) o.traverse((m) => {
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      if (seen.has(mt)) continue; seen.add(mt);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) mt[k]?.dispose();
      mt.dispose();
    }
  });
}

/** Viste un cofre procedural (grupo con userData.lid) con el de Tripo. ancho: el de la caja procedural (m). */
export function vestirCofre(g, ancho) {
  const alt = sustitutoProp('cofre');
  if (!alt || g.userData.t2cofre !== undefined) return;
  g.userData.t2cofre = null;   // pedido
  tomar(alt.id, () => cargarCofre(alt.ruta), liberarCofre).then((T) => {
    if (g.userData.t2cofre !== null) { soltar(alt.id); return; }   // ya soltado
    const s = ancho / T.ancho;
    const holder = new THREE.Group();
    holder.name = 't2cofre';
    holder.scale.setScalar(s);
    const caja = T.caja.clone();
    const pivot = new THREE.Group();
    pivot.position.copy(T.tapa.position);
    const tapa = T.tapa.clone(); tapa.position.set(0, 0, 0);
    pivot.add(tapa);
    // la tapa sigue en el ángulo que tenía la procedural (abierta o cerrada)
    pivot.rotation.x = g.userData.lid?.rotation.x || 0;
    holder.add(caja, pivot);
    for (const c of g.children) c.visible = false;
    g.add(holder);
    g.userData.lid = pivot;
    g.userData.t2cofre = { holder, id: alt.id };
  }).catch((e) => { marcarCaido(alt.id, e); });
}
/** Antes de liberar las geometrías de un bloque: retira el cofre compartido (no se destruye) y suelta su uso. */
export function soltarCofre(g) {
  const st = g.userData.t2cofre;
  if (st === undefined) return;
  if (st) { st.holder.removeFromParent(); soltar(st.id); }
  g.userData.t2cofre = false;
}

/* ---------- mochila ---------- */
function cargarMalla(ruta) {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ruta).then(({ scene }) => {
    let m = null; scene.traverse((o) => { if (o.isMesh && !m) m = o; });
    if (!m) throw new Error('sin malla: ' + ruta);
    m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
    m.castShadow = true;
    return m;
  });
}
function liberarMalla(m) {
  m.geometry.dispose();
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) m.material[k]?.dispose();
  m.material.dispose();
}
/** Cuelga la mochila de Tripo en el grupo de la procedural (actor3d). Sólo se llama cuando se lleva. */
export function vestirMochila(bag) {
  if (bag.userData.t2 !== undefined) return;
  const alt = sustitutoProp('mochila');
  if (!alt) { bag.userData.t2 = false; return; }
  bag.userData.t2 = null;
  tomar(alt.id, () => cargarMalla(alt.ruta), liberarMalla).then((T) => {
    if (bag.userData.t2 !== null) { soltar(alt.id); return; }
    const m = T.clone();
    m.name = 't2mochila';
    m.position.fromArray(alt.ancla);
    for (const c of bag.children) if (!c.userData.correa) c.visible = false;
    bag.add(m);
    bag.userData.t2 = { m, id: alt.id, fondo: alt.fondo };
  }).catch((e) => { marcarCaido(alt.id, e); bag.userData.t2 = false; });
}
/** Vuelve a la procedural (al desmontar el personaje). */
export function soltarMochila(bag) {
  const st = bag?.userData.t2;
  if (st === undefined) return;
  if (st) { st.m.removeFromParent(); soltar(st.id); for (const c of bag.children) c.visible = true; }
  bag.userData.t2 = false;
}
