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
import { LANTERN_HIP } from './designs/lantern.js';

const DIR = 'models/tripo01/juego/';
/* M14 §8: el explorador procedural ya no es protagonista. Ni la armería de ensayo lo ofrece ni se ve mientras
   cargan Mateo o Iria (despuesTripo oculta el actor hasta que su cuerpo está listo). Sigue siendo el esqueleto y
   la ropa base sobre la que se montan los cuerpos, y el último recurso si ningún archivo de cuerpo llega a cargar. */
export const IDENTIDADES = [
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
/* M13-B.6 · Cuerpos del lote Tripo 02 con piel sobre el mismo esqueleto (tools/m13b/cuerpos): personas, criaturas
   bípedas y armaduras de cuerpo entero. Plantilla «t2/<archivo>» → models/tripo02/juego/cuerpos/<archivo>.glb.
   No se guardan en la partida: los pide el laboratorio de modelos (p.cuerpoT2) y, cuando se conecten, los PNJ y las
   criaturas del otro equipo. */
export const CUERPOS_T2 = [
  'explorador', 'exploradora', 'cazador', 'viajero-calavera',
  'armadura-acero', 'armadura-azul', 'armadura-carmesi', 'armadura-nocturna', 'armadura-verde', 'traje-viajero',
  'esqueleto-asta', 'esqueleto-pesado', 'demonio-guardia', 'demonio-alado', 'golem', 'gigante-glacial', 'aleta-glacial',
  'entidad-hielo', 'licantropo-guerrero', 'minotauro', 'minotauro-martillo', 'bosque', 'campana', 'corona-nocturna',
  'oyente', 'espectro', 'licantropo',
];
const DIR_T2 = 'models/tripo02/juego/cuerpos/';
const rutaPlantilla = (k) => (k.startsWith('t2/') ? DIR_T2 + k.slice(3) : DIR + k) + '.glb';
const base = (k) => k.replace(/-m$/, '');
const CLAVE = 'mazerunner.tripo01';

/* ------------------------------------------------ elección (sólo ensayo) */
export function leerEleccion() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return { identidad: PERSONAJES.some((x) => x.id === v.identidad) ? v.identidad : 'mateo', marea: !!v.marea };   // «explorador» guardado → Mateo
  } catch { return { identidad: 'mateo', marea: false }; }
}
function guardarEleccion(e) { try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { /* sin almacenamiento */ } }
/** Al empezar la partida de ensayo: la última elección (por defecto, Mateo). */
export function prepararEnsayo(game) { if (game._trialRun && game.player) game.player.tripo = leerEleccion(); }
/** Cambia la identidad o Marea (botones de la armería de pruebas). */
export function elegir(game, cambio) {
  const p = game.player;
  if (!game._trialRun || !p) return null;
  p.tripo = { ...(p.tripo || leerEleccion()), ...cambio };
  guardarEleccion(p.tripo);
  return p.tripo;
}
/** Archivo del cuerpo que toca. M14 §8: siempre hay uno (Mateo si la partida no dice otro). */
function quien(p) {
  if (!p) return null;
  if (p.cuerpoT2 && CUERPOS_T2.includes(p.cuerpoT2)) return 't2/' + p.cuerpoT2;   // M13-B.6 (laboratorio, PNJ)
  const arm = CUERPOS_ARMADURA[p.armor?.torso];   // Marea puesta (inventario real)
  if (arm) return arm;
  const e = p.tripo;                               // partida de ensayo
  if (e) return e.marea ? 'Marea' : ARCHIVO[e.identidad] || ARCHIVO[p.personaje] || 'Mateo';
  return ARCHIVO[p.personaje] || 'Mateo';          // Mateo o Iria (partidas antiguas sin personaje: Mateo)
}
export const personajeDe = (p) => PERSONAJES.find((x) => x.id === p?.personaje) || null;

/* ------------------------------------------------ calidad y carga */
let alta = false;
/** «alto» usa los mapas de 2048 y la malla entera; el resto, la versión ligera (-m). */
export function calidadTripo(profileName) { alta = profileName === 'alto'; }
const listas = new Set();   // plantillas ya cargadas (para saber si la versión ligera puede adelantarse)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const plantillas = new Map();   // 'Mateo' / 'Mateo-m' → promesa de { geometry, material, pos, inv }
function plantilla(k) {
  if (!plantillas.has(k))
    plantillas.set(k, loader.loadAsync(rutaPlantilla(k)).then((gl) => {
      let sm = null;
      gl.scene.traverse((o) => { if (o.isSkinnedMesh) sm = o; });
      if (!sm) throw new Error('sin malla con piel: ' + k);
      const pos = new Map(), inv = new Map();
      sm.skeleton.bones.forEach((b, i) => { pos.set(b.name, b.position.clone()); inv.set(b.name, sm.skeleton.boneInverses[i].clone()); });
      const m = sm.material;
      // los metales de Marea reflejan el entorno como el resto de armaduras del juego original
      if (k.startsWith('Marea') || k.startsWith('t2/armadura')) metalEnv(m, 0.55);
      m.userData.tripo01 = k;
      sm.skeleton.dispose();
      listas.add(k);
      return { k, geometry: sm.geometry, material: m, pos, inv };
    }).catch((e) => { plantillas.delete(k); throw e; }));
  return plantillas.get(k);
}
function liberar(k) {
  if (vivosT2.has(k)) return;
  const pr = plantillas.get(k);
  if (!pr) return;
  plantillas.delete(k);
  listas.delete(k);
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
/** M13: el morph «cuello bajo» de las corazas élite (elite/equipo.js) sobre Mateo e Iria; 0 con el explorador. */
function cuelloBajo(g, v) {
  for (const c of g.children) if (c.morphTargetInfluences && c.name?.startsWith('élite_')) c.morphTargetInfluences[0] = v;
}
/* M13 · El farol de cintura (src/designs/lantern.js) cuelga de la cadera a 20 cm del eje, a la altura del muslo.
   Sobre Mateo e Iria, de caderas y muslos más anchos que el explorador (medido en reposo: muslo a 22–29 cm del
   eje entre 0,65 y 0,75 m), quedaba dentro de la pierna y sólo asomaba la correa. Se cuelga del cinturón,
   más arriba y por fuera; con el explorador vuelve a su sitio de siempre. */
const FAROL_TRIPO = { x: -0.053, y: 0.066, z: 0.108 };
function farolCinturon(g, tripo) {
  const lt = g.userData.lanternObj;
  if (!lt) return;
  lt.position.set(LANTERN_HIP.x, LANTERN_HIP.y, LANTERN_HIP.z);
  if (tripo) lt.position.add(FAROL_TRIPO);
}
function quitar(g, S) {
  if (S.cuerpo) {
    const f = S.cuerpo.userData.fundido;
    if (f) { S.cuerpo.material = f.orig; f.m.dispose(); }
    g.remove(S.cuerpo);
    S.cuerpo.skeleton.dispose();
    S.cuerpo = null;
  }
  for (const [b, v] of S.orig) b.position.copy(v);
  S.orig.clear();
  cuelloBajo(g, 0);
  farolCinturon(g, false);
  if (S.k) liberar(S.k);
  S.k = null; S.raw = null; S.r = 1;
}
/* M13 · Cuello y cabeza a plomo con el pecho. Al vestir el cuerpo sólo se copian las POSICIONES de sus huesos:
   las rotaciones son las del explorador. Donde el reposo del modelo Tripo gira distinto que el del explorador, la
   malla de ese hueso queda girada esa diferencia. Medido (tools/tripo02, sonda de reposo): pecho / cuello y cabeza
   Mateo −12,7° / −12,3°, Iria −19,2° / +31° (50° de quiebro: cabeza caída y rasgos estirados donde se mezclan los
   pesos del cuello), Marea −11,8° / −0,4°. Aquí el reposo de cuello y cabeza se rehace para que giren lo mismo que
   su pecho: sin quiebro, la cara queda como se modeló y la cabeza a la altura de la mirada. Vale para todo cuerpo. */
const CADENA = ['neck_01', 'Head', 'head'];
const _qa = new T.Quaternion(), _qb = new T.Quaternion(), _qc = new T.Quaternion(), _pa = new T.Vector3(), _sa = new T.Vector3();
function reposoExplorador(u) {
  if (u._reposoExp) return u._reposoExp;
  let sk = null;
  u.root.traverse((o) => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.some((b) => b.name === 'spine_03')) sk = o.skeleton; });
  if (!sk) return null;
  const r = new Map();
  sk.bones.forEach((b, i) => { sk.boneInverses[i].clone().invert().decompose(_pa, _qa, _sa); r.set(b.name, _qa.clone()); });
  return (u._reposoExp = r);
}
function cuelloAPlomo(u, t) {
  if (t.invFix) return t.invFix;
  const exp = reposoExplorador(u), fix = new Map();
  const giro = (n) => {   // giro que sufre la malla del hueso n en reposo: R_explorador · R_cuerpo⁻¹
    const ie = exp?.get(n), ib = t.inv.get(n);
    if (!ie || !ib) return null;
    ib.clone().invert().decompose(_pa, _qb, _sa);
    return ie.clone().multiply(_qb.clone().invert());
  };
  const pecho = giro('spine_03');
  if (pecho) for (const n of CADENA) {
    const ib = t.inv.get(n), ie = exp.get(n);
    if (!ib || !ie) continue;
    const M = ib.clone().invert(); M.decompose(_pa, _qc, _sa);
    // nuevo reposo del cuerpo: el que, con las rotaciones del explorador, gira la malla lo mismo que el pecho
    const q = pecho.clone().invert().multiply(ie);
    fix.set(n, new T.Matrix4().compose(_pa, q, _sa).invert());
  }
  return (t.invFix = fix);
}
function poner(g, S, t) {
  const u = g.userData, root = u.root;
  quitar(g, S);
  const bones = [], inverses = [];
  const fix = cuelloAPlomo(u, t);
  for (const [name, p] of t.pos) {
    const b = root.getObjectByName(name);
    if (!b) continue;
    S.orig.set(b, b.position.clone());
    if (name !== 'root') b.position.copy(p);
    bones.push(b);
    inverses.push(fix.get(name) || t.inv.get(name));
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
/* M14 §8 · Carga sin protagonista ajeno:
   · la versión ligera (-m, ~430 kB) se pone primero si la buena (2048, malla entera) aún no está, y se cambia
     por la buena al llegar;
   · si la buena falla, se queda (o se carga) la ligera; sólo si fallan las dos se marca S.falla y se ve el
     explorador, último recurso para no dejar al jugador invisible. */
function cambiar(g, S, k) {
  const ver = ++S.ver;
  S.falla = null;
  if (!k) { quitar(g, S); return; }
  if (k === S.k) return;
  const ligera = !k.startsWith('t2/') && !k.endsWith('-m') ? k + '-m' : null;
  const vale = () => ver === S.ver;
  let buena = false;
  const ponerLigera = () => plantilla(ligera).then((t) => {
    if (!vale() || buena) { if (t.k !== S.k) liberar(t.k); return; }
    poner(g, S, t);
  });
  if (ligera && !listas.has(k) && S.k !== ligera) ponerLigera().catch(() => {});
  plantilla(k).then((t) => {
    if (!vale()) { if (t.k !== S.k && t.k !== S.pend) liberar(t.k); return; }   // otra elección por medio: no se queda en memoria
    buena = true;
    poner(g, S, t);
  }).catch((e) => {
    if (!vale()) return;
    console.warn('Tripo 01: no carga', k, e);
    if (ligera && S.k !== ligera) ponerLigera().catch(() => { if (vale() && !S.cuerpo) S.falla = k; });
    else if (!S.cuerpo) S.falla = k;
  });
}
/** Precarga el cuerpo del personaje (menú y selector) para que la partida empiece ya con él puesto. */
export function precargarTripo(personaje) {
  const f = ARCHIVO[personaje] || 'Mateo';
  const ligera = plantilla(f + '-m');
  ligera.catch(() => {});
  if (alta) plantilla(f).catch(() => {});
  return ligera;
}
/** ¿Está ya en memoria el cuerpo ligero del personaje? (para no enseñar la espera si no hace falta) */
export const tripoListo = (personaje) => listas.has((ARCHIVO[personaje] || 'Mateo') + '-m');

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
  const k = want ? want + (alta || want.startsWith('t2/') ? '' : '-m') : null;   // Tripo 02: una sola calidad
  if (k !== S.pend) {   // otra identidad, Marea puesta o quitada, u otra calidad
    S.pend = k;
    cambiar(g, S, k);
  }
  if (!S.cuerpo) {   // M14 §8: mientras carga no se ve a nadie (antes, el explorador durante segundos)
    if (S.falla !== k) {
      S.oculto ??= performance.now();
      g.traverse((o) => { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && !S.hidden.has(o)) { S.hidden.set(o, o.visible); o.visible = false; } });
    }
    return;
  }
  aparecer(S);
  S.raw ??= new T.Vector3();
  S.raw.copy(S.pelvis.position);
  S.pelvis.position.multiplyScalar(S.r);
  // M12: las suelas de Tripo bajan más que el calzado del explorador (medido en reposo: Mateo 3,3 cm,
  // Iria 3,1, Marea 4,1). Se sube el cuerpo entero (y lo que lleva) para que pise el suelo sin hundirse.
  const sube = SUELA[base(S.k)] || 0;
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
  const armadura = S.k?.startsWith('Marea') || S.k?.startsWith('t2/') || !ARMADURA_VISIBLE.on;   // cuerpos enteros
  // de la cabeza cuelgan el retrato del explorador, su pelo, gafas y sombreros (fuera siempre) y los yelmos
  // del juego original (se quedan sobre Mateo e Iria)
  const piezas = new Set(Object.values(u.armor?.built || {}).flat());
  const hide = [
    ...u._tripoPiel, ...Object.values(u.meshes?.parts || {}), ...(u.meshes?.hair || []), u.meshes?.shoes,
    ...(u.head ? u.head.children.filter((c) => armadura || !piezas.has(c)) : []),
    (u._manto ??= g.getObjectByName('Manto')),   // la bufanda del explorador (retratos.js viajero07): no es armadura
    // M13: la gola de las piezas élite (elite/equipo.js, «#cuello»): medida para el cuello del explorador, sobre
    // Mateo e Iria tapaba la barbilla (Iria: la cara entera). El cuello del cuerpo Tripo queda a la vista
    ...g.children.filter((c) => c.name?.startsWith('élite_') && c.name.endsWith('#cuello')),
    ...(armadura ? [
      ...Object.values(u.armor?.built || {}).flat(),
      ...g.children.filter((c) => c.name?.startsWith('élite_')),
    ] : []),
  ];
  cuelloBajo(g, armadura ? 0 : 1);
  farolCinturon(g, true);
  for (const o of hide) {
    if (!o || o === S.cuerpo || S.hidden.has(o)) continue;
    S.hidden.set(o, o.visible);
    o.visible = false;
  }
  g.updateMatrixWorld(true);
}
/* M14 §8 · Aparición: si el actor estuvo oculto esperando el cuerpo más de un instante (ya se le veía en
   escena), el cuerpo entra con un fundido de 0,35 s sobre una copia transparente del material; al terminar
   vuelve el material de siempre (opaco, con su sombra). Con el cuerpo listo antes de empezar, no hay fundido. */
const FUNDIDO = 350;
function aparecer(S) {
  const sm = S.cuerpo;
  if (S.oculto != null) {
    const esperado = performance.now() - S.oculto;
    S.oculto = null;
    if (esperado > 150 && !sm.userData.fundido) {
      const m = sm.material.clone();
      m.transparent = true; m.opacity = 0; m.depthWrite = true;
      sm.userData.fundido = { orig: sm.material, m, t0: performance.now() };
      sm.material = m;
    }
  }
  const f = sm.userData.fundido;
  if (!f) return;
  const a = Math.min(1, (performance.now() - f.t0) / FUNDIDO);
  f.m.opacity = a * a * (3 - 2 * a);
  if (a >= 1) { sm.material = f.orig; f.m.dispose(); sm.userData.fundido = null; }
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

// Enemigos cercanos comparten malla y texturas, pero nunca huesos ni animación.
const vivosT2 = new Map();
export async function vestirEnemigo(actor, id) {
  if (!CUERPOS_T2.includes(id)) throw Error(id);
  const k = 't2/'+id;
  vivosT2.set(k,(vivosT2.get(k)||0)+1);
  const release = () => {
    const n = vivosT2.get(k)-1;
    if (n) vivosT2.set(k,n);
    else { vivosT2.delete(k); liberar(k); }
  };
  const S = estado(actor);
  try { poner(actor,S,await plantilla(k)); }
  catch(e) { release(); throw e; }
  const mesh = S.cuerpo;
  mesh.material = mesh.material.clone();
  return { mesh, ratio:S.r, dispose() {
    mesh.material.dispose(); mesh.skeleton.dispose(); mesh.removeFromParent(); release();
  }};
}
