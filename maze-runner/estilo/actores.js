// Maze Runner · Experiencia estilizada — personajes y criaturas.
// Reutiliza el esqueleto, las animaciones, el arsenal y las armaduras del juego original
// (src/) y las piezas de Codex (Viajero 07, Arte 05 y Umbría). Lo nuevo se registra en
// tiempo de ejecución desde aquí, sin modificar src/: la armadura y la espada del Alba,
// el esqueleto, la viuda del coro y los muñecos de la armería de pruebas.
import * as T from '../vendor/three.module.js';
import { loadActors, buildActor, animateActor } from '../src/actor3d.js';
import { makeWeapon, bowDraw, makeArrow } from '../src/weaponmodels.js';
import { setCharacterBlade, setCharacterBow, setCharacterShield } from '../src/character3d.js';
import { WEAPON_DEFS } from '../src/data/items.js';
import { ARMOR } from '../src/camp.js';
import { ARMOR_SETS } from '../src/data/armorsets.js';
import { HELMET_MODELS, CHEST_MODELS, GLOVE_MODELS, PANTS_MODELS, BOOT_MODELS, SWORD_MODELS } from '../src/designs.js';
import { kit07 } from '../src/designs/buril07.js';
import { buildArsenal } from '../src/designs/arsenal.js';
import { inlay07 } from '../src/designs/buril07.js';
import { BeastModel } from '../src/beast3d.js';
import { GrieverModel } from '../src/griever3d.js';
import { guardian } from '../art05/colosos.js';
import { scorpion } from '../art05/alacran.js';
import { dressFirst } from '../src/retratos.js';
import { Batch } from './obra.js';
import { registrarElite, precargarArmas, calidad, vestidor, escudo, espadaLigera, cargar, ESTUARIO, ELITE_SHIELD, ELITE_SWORD } from './elite.js';
export { cargar as cargarElite };

const PI = Math.PI;

// ─────────────── El Alba: armadura y espada iniciales ───────────────
// Acero oscuro, acero claro y oro, con un brillo de alba muy contenido en las runas.
const ALBA = {};
function albaMats() {
  if (ALBA.dark) return ALBA;
  ALBA.dark = new T.MeshStandardMaterial({ name: 'albaOscuro', color: 0x2f343c, metalness: 0.85, roughness: 0.36 });
  ALBA.light = new T.MeshStandardMaterial({ name: 'albaClaro', color: 0xb9c3cd, metalness: 0.9, roughness: 0.26 });
  ALBA.gold = new T.MeshStandardMaterial({ name: 'albaOro', color: 0xd6a548, metalness: 0.92, roughness: 0.3 });
  ALBA.rune = new T.MeshStandardMaterial({ name: 'albaRuna', color: 0x9fd6ff, emissive: 0x7fc8ff, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.4 });
  ALBA.cloth = new T.MeshStandardMaterial({ name: 'albaTela', color: 0x3c1a22, roughness: 0.85 });
  ALBA.leather = new T.MeshStandardMaterial({ name: 'albaCuero', color: 0x3a2a1f, roughness: 0.75 });
  return ALBA;
}
// Material de origen (por nombre) → material del Alba.
function albaRemap(name, light = false) {
  const M = albaMats();
  if (/rune|visor|Blue/i.test(name)) return M.rune;
  if (/gold|brass|bronze/i.test(name)) return M.gold;
  if (/cloth|Red|rubber/i.test(name)) return M.cloth;
  if (/leather|seam|strap|rope/i.test(name)) return M.leather;
  if (/Eng|engraved|Bright|steelBright|pale/i.test(name)) return light ? M.dark : M.light;
  if (/steel|black|iron|cruel|chitin|tin/i.test(name)) return light ? M.light : M.dark;
  return null;
}
function albaSkin(g, light = false) {
  if (!g) return g;
  g.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = albaRemap(o.material.name || '', light);
    if (m) o.material = m;
  });
  return g;
}
function albaDesign(id, base, extra) {
  const fns = {};
  for (const fn of ['build', 'buildPauldron', 'buildBelt', 'buildThigh', 'buildShin'])
    if (typeof base[fn] === 'function')
      fns[fn] = (THREE, kit, ...a) => {
        const g = albaSkin(base[fn](THREE, kit || kit07, ...a));
        if (extra?.[fn] && g) extra[fn](g, ...a);
        return g;
      };
  return { id, name: id, tier: 5, ...fns };
}
let registered = false;
export function registrarAlba() {
  if (registered) return;
  registered = true;
  const M = albaMats();
  // Yelmo abierto (base: casco de Brann): cara visible, nasal, cresta y diadema de oro.
  HELMET_MODELS.casco_alba = albaDesign('casco_alba', HELMET_MODELS.casco_brann, {
    build(g) {
      const band = new T.Mesh(new T.TorusGeometry(0.132, 0.007, 5, 28), M.gold);
      band.rotation.x = PI / 2;
      band.position.y = 0.175;
      g.add(band);
      const crest = new T.Mesh(new T.BoxGeometry(0.014, 0.05, 0.24), M.light);
      crest.position.set(0, 0.272, -0.02);
      g.add(crest);
      for (let i = 0; i < 5; i++) {
        const f = new T.Mesh(new T.ConeGeometry(0.012, 0.07, 4), M.gold);
        f.position.set(0, 0.3, 0.08 - i * 0.045);
        f.rotation.x = -0.5 - i * 0.12;
        g.add(f);
      }
      // Sol naciente en la frente: la runa del Alba.
      const sun = new T.Mesh(new T.CircleGeometry(0.018, 10, 0, PI), M.rune);
      sun.position.set(0, 0.19, 0.133);
      g.add(sun);
    },
  });
  // Coraza: base del Custodio (acero negro y oro), hombreras amplias y sobreveste.
  CHEST_MODELS.peto_alba = albaDesign('peto_alba', CHEST_MODELS.peto_custodio, {
    buildPauldron(g, side) {
      g.scale.setScalar(1.32);
      g.position.y += 0.012;
      const rim = new T.Mesh(new T.TorusGeometry(0.075, 0.006, 4, 18, PI), M.gold);
      rim.rotation.set(0, side > 0 ? 0 : PI, 0);
      rim.position.set(0, 0.02, 0);
      g.add(rim);
    },
    build(g) {
      const tab = new T.Mesh(new T.PlaneGeometry(0.17, 0.32), M.cloth);
      tab.position.set(0, -0.36, 0.125);
      tab.material.side = T.DoubleSide;
      g.add(tab);
      const emb = new T.Mesh(new T.CircleGeometry(0.028, 12), M.gold);
      emb.position.set(0, -0.3, 0.127);
      g.add(emb);
    },
  });
  GLOVE_MODELS.guantes_alba = albaDesign('guantes_alba', GLOVE_MODELS.guantes_custodio);
  PANTS_MODELS.pantalon_alba = albaDesign('pantalon_alba', PANTS_MODELS.pantalon_custodio);
  BOOT_MODELS.botas_alba = albaDesign('botas_alba', BOOT_MODELS.botas_custodio);
  const pieces = {
    casco_alba: ['head', 'Yelmo del Alba', 0.14, 'casco_alba'],
    peto_alba: ['torso', 'Coraza del Alba', 0.34, 'peto_alba'],
    guantes_alba: ['hands', 'Guanteletes del Alba', 0.08, 'guantes_alba'],
    pantalon_alba: ['legs', 'Quijotes del Alba', 0.14, 'pantalon_alba'],
    botas_alba: ['feet', 'Escarpes del Alba', 0.08, 'botas_alba'],
  };
  for (const [id, [slot, name, red, design]] of Object.entries(pieces))
    if (!ARMOR[id]) ARMOR[id] = { slot, name, icon: '⚜', red, design, tier: 4, set: 'alba', desc: 'Forjada para quien sale primero al laberinto.' };
  // La Promesa del Alba: hoja clara, oro y una runa que respira.
  SWORD_MODELS.promesa_alba = {
    id: 'promesa_alba',
    name: 'Promesa del Alba',
    build(THREE) {
      const b = buildArsenal(THREE, 'la_paciente');
      if (!b) return null;
      b.traverse((o) => {
        if (!o.isMesh) return;
        const n = o.material?.name || '';
        if (/gold|metal/i.test(n) || o.material?.color?.getHex?.() === 0xd9a640) o.material = M.gold;
      });
      // Filo de runas: una tira emisiva a lo largo de la hoja (+Y en el diseño).
      const rune = new T.Mesh(new T.BoxGeometry(0.006, 0.5, 0.004), M.rune);
      rune.position.set(0, 0.42, 0.006);
      rune.name = 'runa_alba';
      b.add(rune);
      const rune2 = rune.clone();
      rune2.position.z = -0.006;
      b.add(rune2);
      return b;
    },
  };
  if (!WEAPON_DEFS.promesa_alba)
    WEAPON_DEFS.promesa_alba = { ...WEAPON_DEFS.la_paciente, id: 'promesa_alba', name: 'Promesa del Alba', model: 'promesa_alba', cat: 'excepcional', tier: 4, stats: { dmg: 46, speed: 1.08, reach: 2.6 }, desc: 'Hoja clara con una runa del alba. Su luz se aviva cuando hay algo que cortar.' };
}
export const ALBA_SET = { head: 'casco_alba', torso: 'peto_alba', hands: 'guantes_alba', legs: 'pantalon_alba', feet: 'botas_alba' };
export const runaAlba = () => albaMats().rune;

// Conjuntos de armadura disponibles en la armería (ids del juego original).
export function suit(id) {
  if (id === 'alba') return { ...ALBA_SET };
  if (id === 'estuario') return { ...ESTUARIO };
  const S = ARMOR_SETS.find((s) => s.id === id);
  return S ? { ...S.pieces } : {};
}
export const SET_NAME = (id) => (id === 'alba' ? 'Alba' : id === 'estuario' ? 'Estuario (Élite)' : ARMOR_SETS.find((s) => s.id === id)?.name || id);
// Familia → montura del personaje.
const BOWS = new Set(['arco', 'arco_pesado']),
  SPEARS = new Set(['lanza']),
  STAVES = new Set(['baston']);
export function mount(id) {
  const d = WEAPON_DEFS[id];
  const fam = d?.family || 'espada_larga';
  return { weapon: BOWS.has(fam) ? 'bow' : SPEARS.has(fam) ? 'spear' : 'machete', magic: STAVES.has(fam), ranged: BOWS.has(fam) || STAVES.has(fam), fam };
}

// ─────────────── Humano: protagonista, forajidos, capitán y oficios ───────────────
export async function preparar(quality = 'alta') {
  await loadActors();
  registrarAlba();
  registrarElite();
  calidad(quality !== 'baja');
  await precargarArmas();
}
export async function humano(kind = 'player', opts = {}) {
  await loadActors();
  const main = kind === 'player' && opts.main !== false;
  const obj = buildActor(kind === 'player' ? 'player' : kind, { main07: main, makeWeapon }),
    u = obj.userData;
  // Proporciones estilizadas de Umbría: tronco ancho, cabeza algo mayor.
  obj.scale.set(1.12, 0.94, 1.1);
  if (u.head) u.head.scale.multiplyScalar(opts.head ?? 1.18);
  if (u.bag) u.bag.scale.multiplyScalar(0.78);
  if (u.bag) inlay07(u.bag);
  if (opts.role) await dressFirst(u, opts.role).catch((e) => console.warn('oficio', opts.role, e));
  const hand = new T.Vector3(),
    arrow = makeArrow(0.91),
    cache = new Map();
  function item(k, o) {
    const key = k + JSON.stringify(o);
    if (!cache.has(key))
      cache.set(
        key,
        (k === 'shield' && o?.shieldId === ELITE_SHIELD && escudo(o.shieldId, main)) ||
          (!main && k === 'machete' && o?.bladeId === ELITE_SWORD && espadaLigera()) ||
          makeWeapon(k, o),
      );
    return cache.get(key);
  }
  // Piezas élite (Codex · Élite 03 y Arte 10): se dibujan aparte y tapan el cuerpo base.
  const vestir = vestidor(obj, main);
  let prevId, prevShield, rune;
  function arm(p) {
    if (p.wid === prevId) return;
    prevId = p.wid;
    const m = mount(p.wid);
    if (m.weapon === 'machete') {
      setCharacterBlade(obj, item, p.wid);
      rune = null;
      obj.traverse((o) => {
        if (o.name === 'runa_alba') rune = o;
      });
    } else if (m.weapon === 'bow') {
      const inner = setCharacterBow(obj, item, p.wid);
      inner?.userData?.bowGroup?.add(arrow);
    } else if (m.weapon === 'spear') {
      const outer = u.weapons?.spear;
      if (outer) {
        outer.clear();
        outer.add(item('spear', { spearId: p.wid }));
      }
    }
  }
  function pose(p, t, camera) {
    arm(p);
    if (prevShield !== p.shield) {
      prevShield = p.shield;
      setCharacterShield(obj, item, p.shield || null);
    }
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.y = p.angle;
    p.dir = p.body = PI / 2 - p.angle;
    const m = mount(p.wid);
    p.weapon = m.weapon;
    p.bladeId = m.weapon === 'machete' ? p.wid : null;
    p.bowId = m.weapon === 'bow' ? p.wid : null;
    p.spearId = m.weapon === 'spear' ? p.wid : null;
    // El actor sólo muestra el escudo si recibe su id (faltaba desde la M09: el escudo no se veía).
    p.shieldId = p.shield || null;
    p.weapons = [p.weapon];
    p.hasBackpack = false;
    p.running = p.speedNow > 3.1;
    p.moving = p.speedNow > 0.05;
    p.stance = !!(p.guard || p.atk || p.draw);
    const action = p.atk,
      armor = p.armor;
    if (p.bowId) p.atk = null;
    p.armor = vestir(armor);
    animateActor(obj, p, t);
    p.atk = action;
    p.armor = armor;
    if (camera) u.gaze07?.(camera);
    vestir.tapar();
    // La runa del Alba respira y se aviva en combate.
    if (rune) {
      const k = 0.45 + 0.15 * Math.sin(t * 2.1) + (p.atk ? 0.6 : 0) + (p.combat ? 0.25 : 0);
      rune.material.emissiveIntensity = k;
    }
    if (p.bowId && u.weapons?.bow) {
      obj.updateMatrixWorld(true);
      u.armR.hand.localToWorld(hand.set(0, -0.085, 0.015));
      const pos = bowDraw(u.weapons.bow.userData.inner, p.draw || 0, hand);
      arrow.visible = p.draw > 0.04;
      if (pos) arrow.position.copy(pos);
    }
  }
  return { obj, pose, u };
}

// Muñeco de la armería: un cuerpo sin rostro que lleva un conjunto completo.
export async function maniqui(set) {
  const h = await humano('player', { main: false, head: 1 });
  const p = { x: 0, y: 0, z: 0, angle: 0, speedNow: 0, armor: suit(set), wid: set === 'alba' ? 'promesa_alba' : set === 'estuario' ? 'velaria' : 'espada_brann', shield: set === 'estuario' ? ELITE_SHIELD : null };
  h.obj.traverse((o) => {
    if (o.isMesh && /Head|Eyes|Eyebrows|Hair/.test(o.name)) o.visible = false;
  });
  await cargar(p.armor, false);
  h.pose(p, 0, null);
  return { obj: h.obj, p, pose: h.pose };
}

// ─────────────── Esqueleto: el armazón del actor con huesos en lugar de cuerpo ───────────────
let boneMat;
export async function esqueleto(weapon = 'espada_chapa', armor = {}) {
  const h = await humano('player', { main: false, head: 1 });
  const u = h.u;
  boneMat ??= new T.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.82, metalness: 0 });
  const eyeMat = new T.MeshBasicMaterial({ color: 0x8fe8ff });
  // Se oculta todo el cuerpo y la ropa; quedan las anclas del esqueleto.
  h.obj.traverse((o) => {
    if (o.isMesh) o.visible = false;
  });
  const v = new T.Vector3();
  const bone = (a, b, r = 0.025) => {
    if (!a || !b) return;
    a.updateWorldMatrix(true, false);
    b.getWorldPosition(v);
    a.worldToLocal(v);
    const len = v.length();
    if (len < 0.01) return;
    const m = new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 3, 6), boneMat);
    m.position.copy(v).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize());
    a.add(m);
    const knob = new T.Mesh(new T.SphereGeometry(r * 1.5, 6, 5), boneMat);
    a.add(knob);
  };
  for (const [arm] of [[u.armL], [u.armR]]) {
    bone(arm?.sh, arm?.elbow, 0.024);
    bone(arm?.elbow, arm?.hand, 0.02);
  }
  for (const leg of [u.legL, u.legR]) {
    bone(leg?.hip, leg?.knee, 0.03);
    bone(leg?.knee, leg?.ankle, 0.025);
    if (leg?.ankle) {
      const f = new T.Mesh(new T.BoxGeometry(0.06, 0.03, 0.16), boneMat);
      f.position.set(0, -0.04, 0.04);
      leg.ankle.add(f);
    }
  }
  if (u.spine) {
    // Columna y costillas.
    const sp = new T.Mesh(new T.CylinderGeometry(0.022, 0.026, 0.42, 6), boneMat);
    sp.position.y = 0.05;
    u.spine.add(sp);
    for (let i = 0; i < 5; i++) {
      const rib = new T.Mesh(new T.TorusGeometry(0.11 - i * 0.008, 0.012, 4, 14, PI * 1.5), boneMat);
      rib.rotation.set(PI / 2, 0, PI * 0.25);
      rib.position.set(0, 0.2 - i * 0.055, 0.0);
      rib.scale.set(1, 0.8, 1);
      u.spine.add(rib);
    }
    const clav = new T.Mesh(new T.CapsuleGeometry(0.014, 0.3, 3, 6), boneMat);
    clav.rotation.z = PI / 2;
    clav.position.y = 0.27;
    u.spine.add(clav);
  }
  if (u.hips) {
    const pel = new T.Mesh(new T.TorusGeometry(0.1, 0.028, 5, 12), boneMat);
    pel.rotation.x = PI / 2;
    pel.scale.set(1, 0.7, 1);
    u.hips.add(pel);
  }
  if (u.head) {
    const sk = new T.Mesh(new T.SphereGeometry(0.105, 10, 8), boneMat);
    sk.scale.set(0.95, 1.05, 1.08);
    sk.position.set(0, 0.12, 0.005);
    u.head.add(sk);
    const jaw = new T.Mesh(new T.BoxGeometry(0.1, 0.04, 0.09), boneMat);
    jaw.position.set(0, 0.035, 0.04);
    u.head.add(jaw);
    for (const s of [-1, 1]) {
      const socket = new T.Mesh(new T.SphereGeometry(0.026, 6, 5), new T.MeshBasicMaterial({ color: 0x050403 }));
      socket.position.set(s * 0.038, 0.125, 0.09);
      u.head.add(socket);
      const eye = new T.Mesh(new T.SphereGeometry(0.009, 5, 4), eyeMat);
      eye.position.set(s * 0.038, 0.125, 0.105);
      u.head.add(eye);
    }
  }
  // Armas y restos de armadura siguen siendo visibles.
  h.obj.traverse((o) => {
    if (o.isMesh && o.material === boneMat) o.visible = true;
  });
  return { ...h, armor, weapon, eyeMat };
}

// ─────────────── La viuda del coro (pieza de Umbría, rehecha con el material propio) ───────────────
function viuda(mat) {
  const k = new Batch(),
    obj = new T.Group();
  for (let j = 0; j < 20; j++) {
    const a = (j * PI) / 10,
      c = [0.18, 0.24, 0.31],
      pt = (uu, vv, r) => [Math.cos(uu) * r, vv, Math.sin(uu) * r];
    for (const [hh, y, r, d] of [
      [0.28 + 0.18 * Math.cos(8 * a), 1.34, 0.53, 0.27],
      [1.34, 1.62, 0.27, 0.39],
      [1.62, 2.1, 0.39, 0.29],
      [2.1, 2.41, 0.29, 0.02],
    ])
      k.quad(pt(a, hh, r), pt(a + 0.327, hh, r), pt(a + 0.28, y, d), pt(a - 0.047, y, d), j % 2 ? c : [0.115, 0.18, 0.21], 3);
  }
  for (const s of [-1, 1]) {
    const face = [0.84, 0.77, 0.57];
    k.quad([0, 1.59, 0.45], [0.22 * s, 1.87, 0.31], [0.24 * s, 2.16, 0.32], [0, 2.19, 0.47], face, 3);
    k.beam([s * 0.06, 1.94, 0.472], [s * 0.17, 1.985, 0.39], 0.035, 0.007, [0.34, 0.98, 1], 4);
    for (let i = 0; i < 3; i++) {
      const a = [s * 0.28, 1.67, 0.02],
        b = [s * (0.55 + i * 0.1), 1.07 + i * 0.21, 0.19];
      k.beam(a, b, 0.083, 0.051, face);
      k.beam(b, [s * 0.46, 0.94 + i * 0.19, 0.68], 0.05, 0.001, face);
    }
  }
  const shroud = k.mesh(mat);
  shroud.matrixAutoUpdate = true;
  obj.add(shroud);
  return {
    obj,
    shroud,
    update(e, t) {
      shroud.position.y = 0.12 * Math.sin(t * 2.7) + (e.warn ? 0.1 : 0);
      shroud.rotation.x = e.warn ? 0.24 : 0.045 * Math.cos(t * 2);
    },
  };
}

// ─────────────── Adaptador común para criaturas ───────────────
// Cada vista recibe el estado de la criatura (x, z, y, angle, warn…) y lo traduce al
// formato de los modelos originales (gv: x = este, y = sur).
const BEAST = { liebre: 1, murcielago: 1, arana: 1, rata: 1, sapo: 1, serpiente: 1, escarabajo: 1, centinela: 1, lobo: 1, jabali: 1, lince: 1, oso: 1, zorro: 1, caiman: 1 };
const SCALE = { verraco: 1.55, coloso: 1.9, centinela: 1.05, oso: 1, nhal: 0.55, ossia: 0.5, urd: 0.8, veyra: 0.5 };
const GUARD = { nhal: 0, ossia: 1, urd: 2, veyra: 3 };
const HUMAN = { forajido: 1, capitan: 1 };
export async function criatura(e, mat) {
  const type = e.type;
  const gv = { x: e.x, y: e.z, atk: null, hitT: 0, dead: false, deadT: 0, posture: 'idle', state: 0, V: { scale: SCALE[type] || 1 }, fx: 1, fy: 0, id: e.id };
  let view;
  if (BEAST[type] || type === 'verraco' || type === 'coloso') {
    const spec = type === 'verraco' ? 'jabali' : type === 'coloso' ? 'centinela' : type;
    const b = new BeastModel(spec, gv);
    view = {
      obj: b.root,
      update(e, t, dt, ctx) {
        sync(gv, e, t);
        b.update(gv, t, dt, { night: ctx.night, distance05: ctx.d });
        b.root.position.y += e.y;
        if (type === 'coloso') b.skin.color?.setRGB?.(0.75, 0.72, 0.66);
      },
      dispose: () => b.dispose(),
    };
  } else if (type === 'griever') {
    const g = new GrieverModel('comun');
    view = {
      obj: g.root,
      update(e, t, dt) {
        sync(gv, e, t);
        g.root.position.set(e.x, e.y, e.z);
        g.root.rotation.y = e.angle;
        g.update(gv, t, dt);
      },
    };
  } else if (type === 'alacran') {
    const a = scorpion(0);
    a.obj.scale.setScalar(0.79);
    view = {
      obj: a.obj,
      update(e, t) {
        a.obj.position.set(e.x, e.y, e.z);
        a.obj.rotation.y = e.angle;
        a.tick?.(t, e.warn ? 3 : e.speedNow > 0.05 ? 2 : 0, e.warn ? { phase: e.warn.hit ? 'strike' : 'wind', progress: e.warnK || 0 } : null);
        a.obj.rotation.x = e.hitT * 0.5;
      },
    };
  } else if (GUARD[type] !== undefined) {
    const a = await guardian(GUARD[type], false);
    a.obj.scale.setScalar(SCALE[type]);
    view = {
      obj: a.obj,
      update(e, t) {
        a.obj.position.set(e.x, e.y, e.z);
        a.obj.rotation.y = e.angle;
        a.tick?.(t, e.warn ? 3 : e.speedNow > 0.05 ? 2 : 0, e.warn ? { phase: e.warn.hit ? 'strike' : 'wind', progress: e.warnK || 0 } : null);
        a.obj.rotation.x = e.hitT * 0.3;
      },
    };
  } else if (type === 'viuda') {
    const w = viuda(mat);
    view = {
      obj: w.obj,
      update(e, t) {
        w.obj.position.set(e.x, e.y, e.z);
        w.obj.rotation.y = e.angle;
        w.update(e, t);
      },
    };
  } else if (type === 'esqueleto') {
    const s = await esqueleto();
    view = humanView(s, e, 'espada_chapa', {});
  } else if (HUMAN[type]) {
    const h = await humano('player', { main: false, head: 1.1 });
    const capt = type === 'capitan';
    if (capt) h.obj.scale.multiplyScalar(1.12);
    view = humanView(h, e, capt ? 'hacha_verdugo' : e.weapon || 'hacha_barbada', capt ? suit('cruel') : { head: 'casco_hueso', torso: 'peto_cazador', legs: 'pantalon_cuero' });
  } else {
    const b = new BeastModel('rata', gv);
    view = { obj: b.root, update: (e, t, dt, ctx) => (sync(gv, e, t), b.update(gv, t, dt, ctx), (b.root.position.y += e.y)) };
  }
  view.obj.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  return view;
}
function sync(gv, e, t) {
  gv.x = e.x;
  gv.y = e.z;
  gv.hitT = e.hitT;
  gv.dead = e.hp <= 0;
  gv.deadT = gv.dead ? t - (e.death || t) : 0;
  gv.fx = Math.sin(e.angle);
  gv.fy = Math.cos(e.angle);
  gv.state = e.state === 'chase' || e.state === 'fight' ? 1 : 0;
  gv.posture = e.warn ? 'warn' : e.state === 'chase' ? 'hunt' : 'idle';
  gv.sleeping = e.state === 'sleep';
  const w = e.warn;
  gv.atk = w ? (w.hit ? { phase: 'strike', t: t - w.end, dur: 0.22, kind: w.kind || 'bite', dx: gv.fx, dy: gv.fy } : { phase: 'wind', t: w.wind - (w.end - t), wind: w.wind, kind: w.kind || 'bite', dx: gv.fx, dy: gv.fy }) : null;
}
// Humanoides con el esqueleto animado del juego: golpe con MOVES, muerte con caída.
function humanView(h, e, wid, armor) {
  const p = { x: e.x, y: e.y, z: e.z, angle: e.angle, speedNow: 0, armor, wid, shield: null, atk: null, hitT: 0 };
  return {
    obj: h.obj,
    update(e, t, dt) {
      p.x = e.x;
      p.y = e.y;
      p.z = e.z;
      p.angle = e.angle;
      p.speedNow = e.speedNow;
      p.hitT = e.hitT;
      p.atk = e.atkMove;
      p.combat = !!e.warn;
      h.pose(p, t, null);
      if (e.hp <= 0) {
        const k = Math.min(1, (t - e.death) / 0.7);
        h.obj.rotation.x = -k * 1.45;
        h.obj.position.y -= Math.max(0, t - e.death - 1.4) * 0.7;
      } else h.obj.rotation.x = 0;
    },
  };
}

// Los oficios del Área: Brann, Mara, Teo y Silas en sus talleres.
export async function oficio(role) {
  const h = await humano(role === 'mara' ? 'doctor' : role, { main: false, role, head: 1.12 });
  const p = { x: 0, y: 0, z: 0, angle: 0, speedNow: 0, armor: {}, wid: role === 'brann' ? 'martillo_forja' : 'cuchillo_monte', shield: null };
  return { ...h, p };
}
