/* =============================================================
   Maze Runner — Tripo 01 (Codex): Mateo, Iria, Marea y Fragua
   en la partida de ensayo del juego original.

   Origen: models/tripo01/ (Codex, rama codex/tripo-laberinto-01, 64fcc94):
   cuatro GLB estáticos de Tripo, en pose A. Claude les puso piel sobre el
   ESQUELETO DEL PROTAGONISTA (tools/tripo01/: medida de articulaciones,
   pose A en los marcos de los huesos del juego, pesos por difusión de
   calor en Blender, dos calidades): models/tripo01/juego/*.glb.

   · Mateo e Iria son IDENTIDADES: sustituyen el cuerpo del explorador.
   · Marea es un CUERPO COMPLETO con casco: sustituye a la identidad
     mientras se lleva; al quitarla vuelve la elegida (README de Codex:
     no se reparte en piezas hasta separar las mallas).
   · Fragua es una espada larga del catálogo de hojas (elite/equipo.js).

   Animación: NO hay clips nuevos. El cuerpo nuevo se ata a los MISMOS
   huesos del protagonista (clips, capa de agarre, golpes, parkour,
   mirada…). Mientras lo lleva, los huesos toman las longitudes del
   modelo (brazos, piernas, hombros) y la pelvis se escala a su altura de
   cadera; al quitarlo vuelven las del explorador. Las armas cuelgan de
   las manos, así que siguen a las manos nuevas.

   M12: Mateo e Iria son LOS personajes del juego (se eligen en «Nueva
   partida» y se guardan en la partida: p.personaje). Marea es una
   armadura del inventario (ARMOR.marea, src/arsenal11.js): llevarla en el
   torso pone su cuerpo. La partida de ensayo (oculta) conserva su
   elección aparte (localStorage 'mazerunner.tripo01').
   ============================================================= */
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { metalEnv } from './matlib.js';

const DIR = 'models/tripo01/juego/';
export const IDENTIDADES = [
  ['explorador', 'Explorador', 'El protagonista de siempre: su ropa y sus armaduras se ven como hasta ahora.'],
  ['mateo', 'Mateo', 'Camiseta, pantalón de faena y botas. La armadura que lleves protege, pero no se dibuja encima.'],
  ['iria', 'Iria', 'Polo, pantalón de faena y botas. La armadura que lleves protege, pero no se dibuja encima.'],
];
/** Personajes jugables (M12). Para añadir uno: su GLB con piel en models/tripo01/juego/ (tools/tripo01/) y una fila aquí. */
export const PERSONAJES = [
  { id: 'mateo', name: 'Mateo', file: 'Mateo', tag: 'Corredor', desc: 'Camiseta, pantalón de faena y botas. Una persona de hoy, sin poderes, que despertó en el Área sin saber cómo llegó.' },
  { id: 'iria', name: 'Iria', file: 'Iria', tag: 'Corredora', desc: 'Polo, pantalón de faena y botas. Una persona de hoy, sin poderes, que despertó en el Área sin saber cómo llegó.' },
];
/** ¿Se dibujan las armaduras sobre Mateo e Iria? (diagnóstico y pruebas: ARMADURA_VISIBLE.on = false las oculta). */
export const ARMADURA_VISIBLE = { on: true };
/** Armaduras que ponen un cuerpo entero (id del catálogo → archivo). */
export const CUERPOS_ARMADURA = { marea: 'Marea' };
const ARCHIVO = { ...Object.fromEntries(PERSONAJES.map((x) => [x.id, x.file])), marea: 'Marea' };
const CLAVE = 'mazerunner.tripo01';

/* ------------------------------------------------ elección (sólo ensayo) */
export function leerEleccion() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return { identidad: ARCHIVO[v.identidad] ? v.identidad : 'explorador', marea: !!v.marea };
  } catch { return { identidad: 'explorador', marea: false }; }
}
function guardarEleccion(e) { try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { /* sin almacenamiento */ } }
/** Al empezar la partida de ensayo: la última elección (por defecto, el explorador). */
export function prepararEnsayo(game) { if (game._trialRun && game.player) game.player.tripo = leerEleccion(); }
/** Cambia la identidad o Marea (botones de la armería de pruebas). */
export function elegir(game, cambio) {
  const p = game.player;
  if (!game._trialRun || !p) return null;
  p.tripo = { ...(p.tripo || leerEleccion()), ...cambio };
  guardarEleccion(p.tripo);
  return p.tripo;
}
/** Archivo del cuerpo que toca (null: el del explorador). */
function quien(p) {
  if (!p) return null;
  const arm = CUERPOS_ARMADURA[p.armor?.torso];   // Marea puesta (inventario real)
  if (arm) return arm;
  const e = p.tripo;                               // partida de ensayo
  if (e) return e.marea ? 'Marea' : ARCHIVO[e.identidad] || null;
  return ARCHIVO[p.personaje] || null;             // Mateo o Iria
}
export const personajeDe = (p) => PERSONAJES.find((x) => x.id === p?.personaje) || null;

/* ------------------------------------------------ calidad y carga */
let alta = false;
/** «alto» usa los mapas de 2048 y la malla entera; el resto, la versión ligera (-m). */
export function calidadTripo(profileName) { alta = profileName === 'alto'; }
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const plantillas = new Map();   // 'Mateo' / 'Mateo-m' → promesa de { geometry, material, pos, inv }
function plantilla(k) {
  if (!plantillas.has(k))
    plantillas.set(k, loader.loadAsync(DIR + k + '.glb').then((gl) => {
      let sm = null;
      gl.scene.traverse((o) => { if (o.isSkinnedMesh) sm = o; });
      if (!sm) throw new Error('sin malla con piel: ' + k);
      const pos = new Map(), inv = new Map();
      sm.skeleton.bones.forEach((b, i) => { pos.set(b.name, b.position.clone()); inv.set(b.name, sm.skeleton.boneInverses[i].clone()); });
      const m = sm.material;
      // los metales de Marea reflejan el entorno como el resto de armaduras del juego original
      if (k.startsWith('Marea')) metalEnv(m, 0.55);
      m.userData.tripo01 = k;
      sm.skeleton.dispose();
      return { k, geometry: sm.geometry, material: m, pos, inv };
    }).catch((e) => { plantillas.delete(k); throw e; }));
  return plantillas.get(k);
}
function liberar(k) {
  const pr = plantillas.get(k);
  if (!pr) return;
  plantillas.delete(k);
  pr.then((t) => {
    t.geometry.dispose();
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) t.material[key]?.dispose();
    t.material.dispose();
  }).catch(() => {});
}

/* ------------------------------------------------ vestir al protagonista */
// Estado por personaje (g.userData.tripo):
//   pend: plantilla pedida · k: plantilla puesta · cuerpo: SkinnedMesh · orig: hueso → posición del explorador
//   r: escala de la pelvis · raw: pelvis sin escalar · hidden: objeto → visibilidad antes de ocultarlo
function estado(g) {
  return (g.userData.tripo ??= { pend: null, k: null, cuerpo: null, orig: new Map(), r: 1, raw: null, hidden: new Map(), ver: 0 });
}
function quitar(g, S) {
  if (S.cuerpo) {
    g.remove(S.cuerpo);
    S.cuerpo.skeleton.dispose();
    S.cuerpo = null;
  }
  for (const [b, v] of S.orig) b.position.copy(v);
  S.orig.clear();
  if (S.k) liberar(S.k);
  S.k = null; S.raw = null; S.r = 1;
}
function poner(g, S, t) {
  const u = g.userData, root = u.root;
  quitar(g, S);
  const bones = [], inverses = [];
  for (const [name, p] of t.pos) {
    const b = root.getObjectByName(name);
    if (!b) continue;
    S.orig.set(b, b.position.clone());
    if (name !== 'root') b.position.copy(p);
    bones.push(b);
    inverses.push(t.inv.get(name));
  }
  const pel = root.getObjectByName('pelvis');
  S.pelvis = pel;
  S.r = t.pos.get('pelvis').length() / Math.max(1e-6, (u.pelvisRest || S.orig.get(pel)).length());   // de reposo a reposo
  const sm = new T.SkinnedMesh(t.geometry, t.material);
  sm.name = 'tripo01_' + t.k;
  sm.frustumCulled = false;
  sm.castShadow = true;
  g.add(sm);
  g.updateMatrixWorld(true);
  sm.bind(new T.Skeleton(bones, inverses), new T.Matrix4());
  S.cuerpo = sm; S.k = t.k;
}
function cambiar(g, S, k) {
  const ver = ++S.ver;
  if (!k) { quitar(g, S); return; }
  if (k === S.k) return;
  plantilla(k).then((t) => {
    if (ver !== S.ver) { if (t.k !== S.k && t.k !== S.pend) liberar(t.k); return; }   // otra elección por medio: no se queda en memoria
    poner(g, S, t);
  }).catch((e) => console.warn('Tripo 01: se queda el explorador', e));
}

const SUELA = { Mateo: 0.030, Iria: 0.028, Marea: 0.038 };   // metros que se sube cada cuerpo (3 mm de apoyo)
const _q = new T.Quaternion(), _m = new T.Matrix4(), _s = new T.Vector3(), _v = new T.Vector3();
/** Al principio del fotograma (antes de animar): deshace lo del fotograma anterior. */
export function antesTripo(g) {
  const S = g.userData.tripo;
  if (!S) return;
  for (const [o, v] of S.hidden) o.visible = v;
  S.hidden.clear();
  if (S.raw && S.pelvis) S.pelvis.position.copy(S.raw);
}
/** Al final del fotograma (después de animar y vestir): cuerpo nuevo, pelvis a su altura y el explorador oculto. */
export function despuesTripo(g, p) {
  const want = quien(p);
  if (!want && !g.userData.tripo?.pend) return;
  const S = estado(g);
  const k = want ? want + (alta ? '' : '-m') : null;
  if (k !== S.pend) {   // otra identidad, Marea puesta o quitada, u otra calidad
    S.pend = k;
    cambiar(g, S, k);
  }
  if (!S.cuerpo) return;   // mientras carga, el explorador de siempre
  S.raw ??= new T.Vector3();
  S.raw.copy(S.pelvis.position);
  S.pelvis.position.multiplyScalar(S.r);
  // M12: las suelas de Tripo bajan más que el calzado del explorador (medido en reposo: Mateo 3,3 cm,
  // Iria 3,1, Marea 4,1). Se sube el cuerpo entero (y lo que lleva) para que pise el suelo sin hundirse.
  const sube = SUELA[S.k.split('-')[0]] || 0;
  if (sube) {
    const par = S.pelvis.parent;
    par.updateWorldMatrix(true, false);
    _q.setFromRotationMatrix(_m.extractRotation(par.matrixWorld)).invert();
    par.getWorldScale(_s);
    S.pelvis.position.add(_v.set(0, sube, 0).applyQuaternion(_q).divide(_s));
  }
  const u = g.userData;
  // todo lo que viste el cuerpo del explorador: sus mallas con piel (ropa, piel, pelo; algunas vienen en varias
  // submallas con el mismo nombre), el calzado, lo que cuelga de la cabeza (retrato, yelmos), la armadura del
  // juego original, las piezas élite y el manto
  if (!u._tripoPiel) { u._tripoPiel = []; u.root.traverse((o) => { if (o.isSkinnedMesh) u._tripoPiel.push(o); }); }
  // M12: sobre Mateo e Iria se ven las armaduras de siempre (juego original, Blender y élite: van atadas a los
  // mismos huesos, que ya tienen sus medidas); Marea, que es un cuerpo entero, las tapa todas
  const armadura = S.k?.startsWith('Marea') || !ARMADURA_VISIBLE.on;
  // de la cabeza cuelgan el retrato del explorador, su pelo, gafas y sombreros (fuera siempre) y los yelmos
  // del juego original (se quedan sobre Mateo e Iria)
  const piezas = new Set(Object.values(u.armor?.built || {}).flat());
  const hide = [
    ...u._tripoPiel, ...Object.values(u.meshes?.parts || {}), ...(u.meshes?.hair || []), u.meshes?.shoes,
    ...(u.head ? u.head.children.filter((c) => armadura || !piezas.has(c)) : []),
    (u._manto ??= g.getObjectByName('Manto')),   // la bufanda del explorador (retratos.js viajero07): no es armadura
    ...(armadura ? [
      ...Object.values(u.armor?.built || {}).flat(),
      ...g.children.filter((c) => c.name?.startsWith('élite_')),
    ] : []),
  ];
  for (const o of hide) {
    if (!o || o === S.cuerpo || S.hidden.has(o)) continue;
    S.hidden.set(o, o.visible);
    o.visible = false;
  }
  g.updateMatrixWorld(true);
}
/** Quita el cuerpo y suelta su plantilla (visor de «Nueva partida» al cerrarse). */
export function soltarTripo(g) {
  const S = g?.userData?.tripo;
  if (!S) return;
  S.ver++; S.pend = null;
  for (const [o, v] of S.hidden) o.visible = v;
  S.hidden.clear();
  if (S.raw && S.pelvis) S.pelvis.position.copy(S.raw);
  quitar(g, S);
}
/** ¿Qué lleva puesto ahora? (diagnóstico y pruebas) */
export function cuerpoTripo(g) { const S = g?.userData?.tripo; return S?.cuerpo ? { k: S.k, tris: S.cuerpo.geometry.index.count / 3, r: S.r } : null; }
