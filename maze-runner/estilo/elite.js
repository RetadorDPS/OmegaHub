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
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { buildActor } from '../src/actor3d.js';
import { makeWeapon } from '../src/weaponmodels.js';
import { WEAPON_DEFS } from '../src/data/items.js';
import { ARMOR } from '../src/camp.js';
import { SWORD_MODELS } from '../src/designs.js';
import { load, surface, helmSetup } from '../elite/actors.js';

export const ESTUARIO = { head: 'yelmo_pleamar', torso: 'arnes_estuario', hands: 'guanteletes_estuario', legs: 'quijotes_estuario', feet: 'escarpes_estuario' };
export const ELITE_SHIELD = 'egida_pleamar';
export const ELITE_SWORD = 'velaria';
const PIEZAS = {
  yelmo_pleamar: ['head', 'Yelmo de Pleamar', 0.16, 'Yelmo cerrado de visera calada y cresta de oleaje. Esmalte de marea en las placas.'],
  arnes_estuario: ['torso', 'Arnés del Estuario', 0.36, 'Coraza de placas pavonadas con hombreras escalonadas, filetes de latón y capa de lana teñida.'],
  guanteletes_estuario: ['hands', 'Guanteletes del Estuario', 0.08, 'Dedos articulados y codales de acero; latón en los nudillos.'],
  quijotes_estuario: ['legs', 'Quijotes del Estuario', 0.15, 'Muslos y rodilleras de placas, con grebas de acero grabado.'],
  escarpes_estuario: ['feet', 'Escarpes del Estuario', 0.08, 'Escarpes de láminas sobre bota de cuero.'],
};
const slotOf = (bone) =>
  /^(thigh|calf)/.test(bone) ? 'legs' : /^(foot|ball)/.test(bone) ? 'feet' : /^(lowerarm|hand|thumb|index|middle|ring|pinky)/.test(bone) ? 'hands' : 'torso';
const PALS = ['steel', 'gold', 'leather', 'cloth', 'light', 'scales', 'skin'];

let registered = false;
export function registrarElite() {
  if (registered) return;
  registered = true;
  for (const [id, [slot, name, red, desc]] of Object.entries(PIEZAS))
    if (!ARMOR[id]) ARMOR[id] = { slot, name, icon: '⚜', red, tier: 5, set: 'estuario', elite: 'harness', desc };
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
  SWORD_MODELS.velaria = {
    id: 'velaria',
    name: 'Velaria',
    // El GLB de Codex tiene la hoja en +Y y el filo en X; el catálogo espera el filo en +Z.
    build() {
      const t = cache.sword[cache.q];
      if (!t) return null;
      const g = new T.Group(),
        c = t.clone();
      c.rotation.y = Math.PI;
      g.add(c);
      return g;
    },
  };
}
export const isElite = (id) => !!ARMOR[id]?.elite;

// ─────────── carga bajo demanda y caché compartida ───────────
// Por calidad (1 = alta, 0 = -m.glb): arnés repartido, nombres de hueso, inversas de reposo y yelmo.
const cache = { q: 1, L: [{}, {}], sword: [], shield: [], mats: {}, loading: {} };
const mat = (k) => (cache.mats[k] ??= surface(k));
function once(key, fn) {
  return (cache.loading[key] ??= fn().catch((e) => {
    console.warn('élite', key, e);
    delete cache.loading[key];
  }));
}
function skinned(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      const m = o.name.split('__')[1];
      o.material = mat(PALS.includes(m) ? m : 'steel');
      o.castShadow = true;
    }
  });
  return root;
}
export function calidad(q) {
  cache.q = q ? 1 : 0;
}
// Arnés: geometría por ranura y material, con índices de hueso fijos (los de `L.bones`).
function harness(q) {
  const L = cache.L[q];
  return once('harness' + q, async () => {
    const g = await load('harness', q);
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
      const s = slotOf(bone);
      ((out[s] ??= {})[m] ??= []).push(geo);
    });
    for (const s in out) for (const m in out[s]) out[s][m] = mergeGeometries(out[s][m]);
    L.bones = names;
    // Matrices inversas de reposo: las de un actor recién construido, en el origen y sin animar.
    const fresh = buildActor('player', { main07: true, makeWeapon });
    fresh.updateMatrixWorld(true);
    L.inv = names.map((n) => fresh.userData.root.getObjectByName(n).matrixWorld.clone().invert());
    L.harness = out;
  });
}
function helm(q) {
  return once('helm' + q, async () => {
    const h = await load('helm', q);
    helmSetup(h);
    h.traverse((o) => (o.castShadow = !!o.isMesh));
    cache.L[q].helm = h;
  });
}
// Velaria y la Égida se precargan (son el equipo inicial): las de la calidad elegida y las -m para los demás.
export function precargarArmas() {
  const qs = [...new Set([cache.q, 0])];
  return Promise.all(
    qs.flatMap((q) => [
      once('sword' + q, async () => (cache.sword[q] = skinned(await load('sword', q)))),
      once('shield' + q, async () => (cache.shield[q] = skinned(await load('shield', q)))),
    ]),
  );
}
// Velaria con el detalle de un figurante: mismo montaje que makeWeapon('machete', {bladeId}).
export function espadaLigera() {
  const t = cache.sword[0];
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
  const ids = Object.values(armor).filter(isElite);
  const job = [];
  if (ids.some((id) => ARMOR[id].slot !== 'head')) job.push(harness(q));
  if (ids.some((id) => ARMOR[id].slot === 'head')) job.push(helm(q));
  await Promise.all(job);
}
// El escudo se monta en el mismo encaje que los de src/designs/arsenal.js (cara en XY, frente +Z).
export function escudo(id, detalle = true) {
  const t = cache.shield[detalle ? cache.q : 0];
  if (id !== ELITE_SHIELD || !t) return null;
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
  let skeleton = null,
    helmObj = null;
  const meshes = {}; // ranura → [SkinnedMesh]
  const pick = (re) => Object.entries(P).filter(([k]) => re.test(k)).map(([, v]) => v);
  const HIDE = {
    head: [...pick(/Head|Eyes|Eyebrows|Hair|Hood/), ...(u.meshes?.hair || [])],
    torso: pick(/Body|Belt|Pauldron/),
    arms: pick(/Arms/),
    legs: pick(/Legs/),
    feet: [...pick(/Feet|Boots/), u.meshes?.shoes].filter(Boolean),
  };
  function build(slot) {
    if (meshes[slot] || !L.harness?.[slot]) return;
    skeleton ??= new T.Skeleton(
      L.bones.map((n) => u.root.getObjectByName(n)),
      L.inv,
    );
    meshes[slot] = Object.entries(L.harness[slot]).map(([m, geo]) => {
      const sm = new T.SkinnedMesh(geo, mat(m));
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
    const want = ['torso', 'hands', 'legs', 'feet'].filter((s) => on[s]);
    if (want.length) {
      if (!L.harness) harness(q);
      else for (const s of want) build(s);
    }
    if (on.head && !helmObj) {
      if (!L.helm) helm(q);
      else {
        helmObj = L.helm.clone();
        u.head.add(helmObj);
      }
    }
    for (const s of ['torso', 'hands', 'legs', 'feet']) for (const m of meshes[s] || []) m.visible = !!on[s];
    if (helmObj) helmObj.visible = !!on.head;
    return base;
  }
  aplicar.tapar = function tapar() {
    // Lo que tapa cada pieza, sólo cuando la pieza ya está cargada y visible. Lo que se ocultó y ya no
    // hace falta ocultar se vuelve a mostrar (nadie más lo haría: el cuerpo base no se toca en src/).
    const shown = (s) => (s === 'head' ? !!(helmObj && on.head) : !!(meshes[s] && on[s]));
    const hide = new Set();
    if (shown('head')) {
      for (const m of HIDE.head) hide.add(m);
      for (const c of u.head.children) if (c !== helmObj && (c.isMesh || c.isGroup)) hide.add(c);
    }
    if (shown('torso')) for (const m of HIDE.torso) hide.add(m);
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
