// Maze Runner · Experiencia estilizada — el arsenal de alta gama de Codex (Élite 03) y lo que
// Claude añade en Arte 10, como piezas que se equipan por ranuras.
//
// · Yelmo de Pleamar, arnés, guanteletes, quijotes y escarpes del Estuario: el arnés de Codex
//   (elite/harness.glb) se reparte por huesos en cinco ranuras: cabeza, torso, manos, piernas y pies.
//   Las piezas son rígidas por hueso (como las ensambló Codex) y se atan al esqueleto del actor.
// · Velaria (elite/sword.glb) entra como hoja del catálogo de espadas.
// · Égida de Pleamar (elite/shield.glb, tools/elite/shield.py) es el escudo a juego.
//
// Los GLB se cargan bajo demanda (la primera vez que alguien lleva la pieza) y se comparten:
// una geometría por ranura y material, un material por acabado, un esqueleto por personaje.
// La calidad baja usa los -m.glb de Codex (≈ 1/6 de vértices).
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { buildActor } from '../src/actor3d.js';
import { makeWeapon } from '../src/weaponmodels.js';
import { WEAPON_DEFS, ARMOR_KG } from '../src/data/items.js';
import { ARMOR } from '../src/camp.js';
import { SWORD_MODELS } from '../src/designs.js';
import { EXTERNOS, avisarExterno } from '../src/externos.js';
import { load, surface, helmSetup, texture } from './actors.js';

export const ESTUARIO = { head: 'yelmo_pleamar', torso: 'arnes_estuario', hands: 'guanteletes_estuario', legs: 'quijotes_estuario', feet: 'escarpes_estuario' };
export const ELITE_SHIELD = 'egida_pleamar';
export const ELITE_SWORD = 'velaria';
export const LOBO = { head: 'yelmo_lobo', torso: 'coraza_lobo', hands: 'guanteletes_lobo', legs: 'quijotes_lobo', feet: 'escarpes_lobo' };
// Conjuntos de placas. `file`: GLB con las piezas atadas a huesos («hueso__material», tools/elite/harness.py
// o lobo.py); `helm`: GLB aparte para el yelmo (el de Pleamar va atado a la cabeza, no al esqueleto).
// Piezas: [ranura, nombre, reducción, descripción, kg]. Entre las cinco suman lo mismo que el conjunto de
// nivel 5 del juego original (CRUEL: 0,83): mejor acabado, no más ventaja.
const CONJUNTOS = {
  estuario: {
    file: 'harness',
    helm: 'helm',
    piezas: {
      yelmo_pleamar: ['head', 'Yelmo de Pleamar', 0.16, 'Yelmo cerrado de visera calada y cresta de oleaje. Esmalte de marea en las placas.', 1.6],
      arnes_estuario: ['torso', 'Arnés del Estuario', 0.36, 'Coraza de placas pavonadas con hombreras escalonadas, filetes de latón y capa de lana teñida.', 3.6],
      guanteletes_estuario: ['hands', 'Guanteletes del Estuario', 0.08, 'Dedos articulados y codales de acero; latón en los nudillos.', 0.8],
      quijotes_estuario: ['legs', 'Quijotes del Estuario', 0.15, 'Muslos y rodilleras de placas, con grebas de acero grabado.', 2.2],
      escarpes_estuario: ['feet', 'Escarpes del Estuario', 0.08, 'Escarpes de láminas sobre bota de cuero.', 1.1],
    },
  },
  // Misión 11 · diseño del propietario (docs/m11/lobo.md), modelado a mano en Blender (tools/elite/lobo.py)
  lobo: {
    file: 'lobo',
    piezas: {
      yelmo_lobo: ['head', 'Yelmo del Lobo Áureo', 0.16, 'Yelmo cerrado de acero negro con cresta y cuernos de oro, y un zafiro en la frente.', 1.8],
      coraza_lobo: ['torso', 'Coraza del Lobo Áureo', 0.36, 'Peto de filigrana dorada, hombreras de tres capas con púas y cabezas de lobo, y capa azul de bordes en llama.', 4.0],
      guanteletes_lobo: ['hands', 'Guanteletes del Lobo Áureo', 0.08, 'Codales con púa, avambrazos acampanados con zafiro y dedos en punta.', 0.9],
      quijotes_lobo: ['legs', 'Quijotes del Lobo Áureo', 0.15, 'Escarcelas dentadas, quijotes en lamas, rodilleras en rombo y faldón largo de paño azul.', 2.4],
      escarpes_lobo: ['feet', 'Escarpes del Lobo Áureo', 0.08, 'Escarpes puntiagudos de láminas con filo de oro.', 1.2],
    },
  },
};
const slotOf = (bone) =>
  /^Head/.test(bone) ? 'head' : /^(thigh|calf)/.test(bone) ? 'legs' : /^(foot|ball)/.test(bone) ? 'feet' : /^(lowerarm|hand|thumb|index|middle|ring|pinky)/.test(bone) ? 'hands' : 'torso';
const SLOTS = ['head', 'torso', 'hands', 'legs', 'feet'];
const esYelmo = (a) => a?.elite === 'helm';
const PALS = ['steel', 'gold', 'leather', 'cloth', 'light', 'scales', 'skin'];

// Armas con modelo GLB (elite/<file>.glb y <file>-m.glb, o <dir><file>…). kind: 'blade' (catálogo de hojas: hoja +Y,
// filo +Z, agarre en el origen) o 'shield' (cara en XY, frente +Z). turn: giro en Y para llevar el filo a +Z.
// pal: 'forja' (materiales de tools/elite/forja.py), 'propio' (el del GLB) o nada (los de Codex por nombre).
export const ARMAS = {
  velaria: { file: 'sword', kind: 'blade', turn: Math.PI },
  egida_pleamar: { file: 'shield', kind: 'shield' },
};
/** Añade un arma con modelo GLB (las del Lote B de la Misión 11 entran por aquí). */
export function registrarArma(id, spec) {
  ARMAS[id] = spec;
  if (registered) enchufar(id);
}
function enchufar(id) {
  const A = ARMAS[id];
  if (A.kind === 'blade')
    SWORD_MODELS[id] = {
      id,
      name: WEAPON_DEFS[id]?.name || id,
      build() {
        const t = plantilla(id, cache.q);
        if (!t) return null;
        const g = new T.Group(),
          c = t.clone();
        c.rotation.y = A.turn || 0;
        g.add(c);
        return g;
      },
    };
  else if (A.kind === 'spear') EXTERNOS.spear[id] = () => copia(id);
  else if (A.kind === 'bow')
    EXTERNOS.bow[id] = () => {
      const model = copia(id);
      if (!model) return null;
      const [t, b] = A.cuerda || [[0, 0.7, 0.3], [0, -0.7, 0.3]];
      return { model, top: new T.Vector3(...t), bot: new T.Vector3(...b) };
    };
  else EXTERNOS.shield[id] = () => escudo(id);
}
// M13-B.2: lanzas y arcos GLB (Tripo 02). Una copia de la plantilla (la geometría se comparte).
function copia(id) {
  const t = plantilla(id, cache.q);
  if (!t) return null;
  const g = new T.Group();
  g.add(t.clone());
  return g;
}

let registered = false;
export function registrarElite() {
  if (registered) return;
  registered = true;
  for (const [set, c] of Object.entries(CONJUNTOS))
    for (const [id, [slot, name, red, desc, kg]] of Object.entries(c.piezas)) {
      if (!ARMOR[id]) ARMOR[id] = { slot, name, icon: '⚜', red, tier: 5, set, elite: slot === 'head' && c.helm ? c.helm : c.file, desc };
      ARMOR_KG[id] ??= kg;
      EXTERNOS.showcase[id] = () => vitrina(id);
    }
  if (!WEAPON_DEFS.velaria)
    WEAPON_DEFS.velaria = {
      ...WEAPON_DEFS.la_paciente,
      id: 'velaria', name: 'Velaria', family: 'espada_larga', model: 'velaria', cat: 'excepcional', tier: 5, weight: 1.35, price: 0,
      unique: undefined, stats: { dmg: 54, speed: 1.08, reach: 2.75 }, props: { crit: 0.05 },
      desc: 'Hoja de canales gemelos con gavilanes de latón. La gema de marea del recazo brilla cuando hay algo que cortar.',
    };
  if (!WEAPON_DEFS.egida_pleamar)
    WEAPON_DEFS.egida_pleamar = {
      ...WEAPON_DEFS.egida_custodio,
      id: 'egida_pleamar', name: 'Égida de Pleamar', family: 'escudo', cat: 'excepcional', tier: 5, weight: 3.0, price: 0, reward: undefined,
      stats: { block: 0.84, cost: 0.48 },
      desc: 'Escudo de heráldica angulosa a juego con el yelmo: campo pavonado, cheurón de acero y olas de latón.',
    };
  for (const id of Object.keys(ARMAS)) enchufar(id);
  const prev = EXTERNOS.pending;
  EXTERNOS.pending = (id) => pendiente(id) || prev(id);
}
export const isElite = (id) => !!ARMOR[id]?.elite;

// ─────────── carga bajo demanda y caché compartida ───────────
// Por calidad (1 = alta, 0 = -m.glb): por archivo de conjunto, piezas repartidas por ranura, nombres de
// hueso e inversas de reposo (L.sets[file]); y el yelmo de Pleamar (L.helm).
const cache = { q: 1, L: [{}, {}], w: {}, mats: {}, loading: {}, finish: null };
const mat = (k) => {
  if (!cache.mats[k]) {
    const m = k.startsWith('f_') ? forjaSurface(k.slice(2)) : surface(k);
    cache.finish?.(m, k);
    cache.mats[k] = m;
  }
  return cache.mats[k];
};
/** El juego que aloja las piezas puede retocar cada material al crearlo (el original: reflejo del entorno). */
export function acabado(fn) {
  cache.finish = fn;
}
// Plantilla de un arma por calidad: la primera petición la carga; mientras tanto, null.
function plantilla(id, q) {
  const k = id + '|' + q;
  if (cache.w[k]) return cache.w[k];
  if (ARMAS[id])
    once('w' + k, async () => {
      cache.w[k] = skinned(await cargarGLB(ARMAS[id], q), ARMAS[id].pal);
      avisarExterno(id);
    });
  return null;
}
const cargarArma = (id, q) => (plantilla(id, q), cache.loading['w' + id + '|' + q] || Promise.resolve());
/** ¿El modelo de esta pieza aún no está? (y encarga la carga). Lo usan las miniaturas. */
function pendiente(id) {
  if (ARMAS[id]) return !plantilla(id, cache.q);
  const a = ARMOR[id];
  if (!a?.elite) return false;
  const L = cache.L[cache.q];
  if (esYelmo(a)) return !L.helm && (helm(cache.q), true);
  return !L.sets?.[a.elite] && (conjunto(a.elite, cache.q), true);
}
// La pieza suelta (sin esqueleto) para las miniaturas: el yelmo, o las placas de su ranura en reposo.
function vitrina(id) {
  const a = ARMOR[id],
    L = cache.L[cache.q];
  if (esYelmo(a)) {
    if (!L.helm) return null;
    const g = new T.Group(),
      h = L.helm.clone();
    h.position.set(0, 0, 0);
    h.rotation.set(0, 0, 0);
    g.add(h);
    return g;
  }
  const parts = L.sets?.[a.elite]?.parts[a.slot];
  if (!parts) return null;
  const g = new T.Group();
  for (const [m, geo] of Object.entries(parts)) g.add(new T.Mesh(geo, mat(m.split('#')[0])));
  return g;
}
function once(key, fn) {
  return (cache.loading[key] ??= fn().catch((e) => {
    console.warn('élite', key, e);
    delete cache.loading[key];
  }));
}
// Armas de otra carpeta (`dir`, GLB comprimidos con meshopt; p. ej. Fragua de Tripo 01): mismo convenio de
// archivos (<file>.glb y <file>-m.glb). Las demás, las de elite/ (actors.js).
const propios = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cargarGLB = async (A, q) => (A.dir ? (await propios.loadAsync(A.dir + A.file + (q === 0 ? '-m' : '') + '.glb')).scene : load(A.file, q));
function skinned(root, pal = null) {
  root.traverse((o) => {
    // pal 'propio': el GLB trae su material PBR con mapas (Tripo); sólo el acabado del juego que lo aloja
    if (o.isMesh && pal === 'propio') {
      cache.finish?.(o.material, 'propio');
      o.castShadow = true;
    } else if (o.isMesh) {
      const m = o.name.split('__')[1];
      o.material = pal === 'forja' ? mat('f_' + (FORJA[m] ? m : 'steel')) : mat(PALS.includes(m) ? m : 'steel');
      o.castShadow = true;
    }
  });
  return root;
}
/** Materiales de las armas de la Misión 11 (tools/elite/forja.py): acero liso sin los abanicos de nácar de
    Codex, oro, cuero, tela, esmalte, cristal, gema, runa, laca (astas pintadas) y zafiro (Lobo Áureo). El color va en los vértices; aquí sólo el acabado.
    [metal, rugosidad, mapa de rugosidad, mapa de relieve, fuerza del relieve, emisión, intensidad]
    Las caras planas de hojas y cabezas no llevan mapa de relieve: con sombreado plano lo convertía en un
    reflejo blanquecino uniforme. Su textura de forja va en el color de los vértices y en la rugosidad. */
const FORJA = {
  steel: [0.72, 0.52, 'alloy'],
  gold: [0.86, 0.42, 'alloy'],
  leather: [0.02, 0.86, 'leather', 'leather', 0.8],
  cloth: [0, 0.92, 'weave', 'weave', 0.7],
  enamel: [0.1, 0.34, null, null, 0, 0x120a38, 0.45],
  crystal: [0.12, 0.2, null, null, 0, 0x0a2c52, 0.5],
  gem: [0.1, 0.12, null, null, 0, 0x300808, 0.6],
  rune: [0.2, 0.3, null, null, 0, 0x2ad6c4, 0.55],
  lacquer: [0.15, 0.42, 'alloy'],
  zafiro: [0.1, 0.14, null, null, 0, 0x0b2a8a, 0.5],
};
function forjaSurface(k) {
  const [metal, rough, rmap, nmap, ns, em, ei] = FORJA[k];
  const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: metal, roughness: rough });
  // canal verde: rugosidad (el azul de los abanicos de Codex no se usa aquí)
  if (rmap) m.roughnessMap = texture(rmap + '-r');
  if (nmap) {
    m.normalMap = texture(nmap + '-n');
    m.normalScale.setScalar(ns);
  }
  if (em) {
    m.emissive.set(em);
    m.emissiveIntensity = ei;
  }
  m.userData.forja = k;
  return m;
}
export function materialesForja(root) {
  return skinned(root, 'forja');
}
export function calidad(q) {
  cache.q = q ? 1 : 0;
}
// Conjunto de placas: geometría por ranura y material, con índices de hueso fijos (los de `bones`).
/* M13 · Cuello bajo para los cuerpos Tripo. El cuello alto de las corazas (lo atado a spine_03) se modeló para el
   explorador; Mateo e Iria tienen la barbilla más baja (medido en partida: barbilla 1,52 m, borde del acolchado
   del Estuario 1,58) y el cuello de la pieza les tapaba la boca. Este morph aplasta hacia abajo sólo la franja del
   cuello (|x| < 12 cm, por encima de 1,45 m); src/tripo01.js lo enciende sobre esos cuerpos y el explorador
   sigue con la pieza tal cual. Devuelve null si la pieza no llega a esa altura. */
const CUELLO = { y0: 1.45, queda: 0.38, x0: 0.07, x1: 0.12 };
function cuelloBajo(p) {
  const d = new Float32Array(p.count * 3);
  let hay = false;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), ax = Math.abs(p.getX(i));
    if (y <= CUELLO.y0 || ax >= CUELLO.x1) continue;
    const t = ax <= CUELLO.x0 ? 1 : (CUELLO.x1 - ax) / (CUELLO.x1 - CUELLO.x0),
      f = t * t * (3 - 2 * t);
    d[i * 3 + 1] = -(y - CUELLO.y0) * (1 - CUELLO.queda) * f;
    hay = true;
  }
  return hay ? d : null;
}
function conjunto(file, q) {
  const L = cache.L[q];
  return once(file + q, async () => {
    const g = await load(file, q);
    const names = [],
      out = {};
    const id = (n) => (names.includes(n) ? names.indexOf(n) : names.push(n) - 1);
    g.traverse((o) => {
      if (!o.isMesh) return;
      const [bone, m] = o.name.split('__'),
        b = id(bone),
        geo = o.geometry,
        p = geo.attributes.position;
      const ids = new Uint16Array(p.count * 4),
        w = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) {
        const k = i * 4,
          y = p.getY(i);
        ids[k] = b;
        w[k] = 1;
        // Igual que Codex: el faldón trasero del torso se reparte con la pelvis para que no se despegue al andar.
        if (bone === 'spine_03' && p.getZ(i) < -0.152 && y < 1.38) {
          ids[k + 1] = id('pelvis');
          w[k + 1] = Math.min(0.83, (1.38 - y) * 1.76);
          w[k] -= w[k + 1];
        }
      }
      geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
      geo.setAttribute('skinWeight', new T.BufferAttribute(w, 4));
      if (bone === 'spine_03') geo.userData.cuello = cuelloBajo(p);
      const s = slotOf(bone);
      // M13: la gola (lo atado al cuello) va en su propia malla: sobre Mateo e Iria, de cuello más corto que el
      // explorador, la cabeza se hundía en ella (src/tripo01.js la oculta en esos cuerpos)
      ((out[s] ??= {})[bone === 'neck_01' ? m + '#cuello' : m] ??= []).push(geo);
    });
    for (const s in out)
      for (const m in out[s]) {
        const gs = out[s][m];
        // morph «cuello bajo» (ver cuelloBajo): en el grupo entero o en ninguna, que mergeGeometries lo exige
        if (gs.some((q) => q.userData.cuello))
          for (const q of gs) {
            q.morphAttributes.position = [new T.BufferAttribute(q.userData.cuello || new Float32Array(q.attributes.position.count * 3), 3)];
            q.morphTargetsRelative = true;
          }
        for (const q of gs) delete q.userData.cuello;
        out[s][m] = mergeGeometries(gs);
        // mergeGeometries no copia morphTargetsRelative: sin esto el morph se lee como posiciones absolutas
        if (out[s][m]?.morphAttributes.position) out[s][m].morphTargetsRelative = true;
      }
    // Matrices inversas de reposo: las de un actor recién construido, en el origen y sin animar.
    const fresh = buildActor('player', { main07: true, makeWeapon });
    fresh.updateMatrixWorld(true);
    const inv = names.map((n) => fresh.userData.root.getObjectByName(n).matrixWorld.clone().invert());
    (L.sets ??= {})[file] = { bones: names, inv, parts: out };
    for (const [id, a] of Object.entries(ARMOR)) if (a.elite === file) avisarExterno(id);
  });
}
function helm(q) {
  return once('helm' + q, async () => {
    const h = await load('helm', q);
    helmSetup(h);
    h.traverse((o) => (o.castShadow = !!o.isMesh));
    cache.L[q].helm = h;
    for (const [id, a] of Object.entries(ARMOR)) if (esYelmo(a)) avisarExterno(id);
  });
}
// Velaria y la Égida se precargan (son el equipo inicial): las de la calidad elegida y las -m para los demás.
export function precargarArmas() {
  const qs = [...new Set([cache.q, 0])];
  return Promise.all(
    qs.flatMap((q) => [
      cargarArma(ELITE_SWORD, q),
      cargarArma(ELITE_SHIELD, q),
    ]),
  );
}
// Velaria con el detalle de un figurante: mismo montaje que makeWeapon('machete', {bladeId}).
export function espadaLigera() {
  const t = plantilla(ELITE_SWORD, 0);
  if (!t) return null;
  const g = new T.Group(),
    b = new T.Group(),
    c = t.clone();
  c.rotation.y = Math.PI;
  b.add(c);
  b.rotation.order = 'ZYX';
  b.rotation.set(-Math.PI / 2, 0, Math.PI);
  g.add(b);
  g.userData.bladeId = ELITE_SWORD;
  return g;
}
// Espera a que estén cargadas las piezas élite de una armadura (para no verlas aparecer de golpe).
export async function cargar(armor = {}, detalle = true) {
  const q = detalle ? cache.q : 0;
  const files = new Set(Object.values(armor).filter(isElite).map((id) => ARMOR[id].elite));
  await Promise.all([...files].map((f) => (f === 'helm' ? helm(q) : conjunto(f, q))));
}
// El escudo se monta en el mismo encaje que los de src/designs/arsenal.js (cara en XY, frente +Z).
export function escudo(id, detalle = true) {
  if (ARMAS[id]?.kind !== 'shield') return null;
  const t = plantilla(id, detalle ? cache.q : 0);
  if (!t) return null;
  const g = new T.Group();
  g.add(t.clone());
  g.userData.shieldId = id;
  return g;
}

// ─────────── vestir a un personaje ───────────
// Devuelve `aplicar(armor)`: se llama cada fotograma DESPUÉS de animateActor (que vuelve a mostrar
// pelo, botas, etc. según la armadura del juego original). Devuelve la armadura sin las piezas élite,
// que es la que debe recibir animateActor.
// `detalle`: el protagonista usa la calidad elegida; el resto (maniquíes, figurantes) siempre el -m.glb.
export function vestidor(obj, detalle = true) {
  const q = detalle ? cache.q : 0,
    L = cache.L[q];
  const u = obj.userData,
    P = u.meshes?.parts || {};
  let helmObj = null;
  const skels = {}; // archivo → THREE.Skeleton de este personaje
  const meshes = {}; // 'archivo|ranura' → [SkinnedMesh]
  const pick = (re) => Object.entries(P).filter(([k]) => re.test(k)).map(([, v]) => v);
  const HIDE = {
    head: [...pick(/Head|Eyes|Eyebrows|Hair|Hood/), ...(u.meshes?.hair || [])],
    torso: pick(/Body|Belt|Pauldron/),
    arms: pick(/Arms/),
    legs: pick(/Legs/),
    feet: [...pick(/Feet|Boots/), u.meshes?.shoes].filter(Boolean),
  };
  function build(file, slot) {
    const S = L.sets?.[file],
      k = file + '|' + slot;
    if (meshes[k] || !S?.parts[slot]) return;
    const skeleton = (skels[file] ??= new T.Skeleton(
      S.bones.map((n) => u.root.getObjectByName(n)),
      S.inv,
    ));
    meshes[k] = Object.entries(S.parts[slot]).map(([m, geo]) => {
      const sm = new T.SkinnedMesh(geo, mat(m.split('#')[0]));
      sm.name = 'élite_' + slot + '_' + m;
      sm.frustumCulled = false;
      sm.castShadow = true;
      obj.add(sm);
      sm.bind(skeleton, new T.Matrix4());
      return sm;
    });
  }
  const base = {},
    on = {};
  const hidden = new Map(); // objeto → visibilidad que tenía antes de ocultarlo
  function aplicar(armor = {}) {
    for (const k in base) delete base[k];
    for (const k in on) delete on[k];
    for (const [slot, id] of Object.entries(armor)) {
      if (isElite(id)) on[slot] = id;
      else base[slot] = id;
    }
    const fileOn = {}; // ranura → archivo que la viste ahora
    for (const s of SLOTS) {
      const a = on[s] && ARMOR[on[s]];
      if (!a) continue;
      fileOn[s] = a.elite;
      if (esYelmo(a)) {
        if (helmObj) continue;
        if (!L.helm) helm(q);
        else {
          helmObj = L.helm.clone();
          u.head.add(helmObj);
        }
      } else if (!L.sets?.[a.elite]) conjunto(a.elite, q);
      else build(a.elite, s);
    }
    for (const [k, list] of Object.entries(meshes)) {
      const [file, s] = k.split('|');
      for (const m of list) m.visible = fileOn[s] === file;
    }
    if (helmObj) helmObj.visible = fileOn.head === 'helm';
    return base;
  }
  aplicar.tapar = function tapar() {
    // Lo que tapa cada pieza, sólo cuando la pieza ya está cargada y visible. Lo que se ocultó y ya no
    // hace falta ocultar se vuelve a mostrar (nadie más lo haría: el cuerpo base no se toca en src/).
    const shown = (s) => (s === 'head' && helmObj?.visible) || !!meshes[ARMOR[on[s]]?.elite + '|' + s]?.[0]?.visible;
    const hide = new Set();
    if (shown('head')) {
      for (const m of HIDE.head) hide.add(m);
      for (const c of u.head.children) if (c !== helmObj && (c.isMesh || c.isGroup)) hide.add(c);
    }
    if (shown('torso')) {
      for (const m of HIDE.torso) hide.add(m);
      // el manto del viajero (retratos.js) sólo se oculta con armadura del juego original: bajo una coraza
      // élite asomaba por encima de las hombreras
      hide.add(obj.getObjectByName('Manto'));
    }
    if (shown('torso') && shown('hands')) for (const m of HIDE.arms) hide.add(m);
    if (shown('legs')) for (const m of HIDE.legs) hide.add(m);
    if (shown('feet')) for (const m of HIDE.feet) hide.add(m);
    for (const [m, v] of hidden) if (!hide.has(m)) (m.visible = v), hidden.delete(m);
    for (const m of hide)
      if (m) {
        if (!hidden.has(m)) hidden.set(m, m.visible);
        m.visible = false;
      }
  };
  return aplicar;
}
