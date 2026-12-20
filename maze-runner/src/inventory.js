/* =============================================================
   Maze Runner — Ejemplares de equipo (M6A)

   Un EJEMPLAR es una pieza concreta que tiene el jugador:
     { uid, def, rar, dur, durMax, aff: [ids], var?, mode, from, only? }
   (la DEFINICIÓN está en src/data/items.js o en camp.ARMOR).

   Estado en el jugador (se guarda solo con la partida: save.js serializa
   el jugador entero; las partidas de antes no lo traen y no pasa nada):
     p.gear = { n, on: { hueco: ejemplar }, bag: [ejemplares], uniq: {id:1} }

   Compatibilidad: el resto del juego sigue leyendo y escribiendo los campos
   de siempre (p.bladeId, p.bowId, p.armor[hueco]) y los nuevos p.spearId y
   p.shieldId. `reconcile(p)` concilia cada fotograma: si el campo de siempre
   cambió (tienda, caja de CRUEL, regalo de un Primero, partida antigua…),
   la pieza que llevabas pasa a la reserva y la nueva se convierte en un
   ejemplar común (o se recupera de la reserva si ya la tenías). Así no hay
   que tocar cada sitio que da equipo, y nada se pierde ni se duplica.
   ============================================================= */

import { WEAPON_DEFS, FAMILIES, RARITIES, RARITY_ORDER, AFFIXES, GEAR_SLOTS, armorWeight } from './data/items.js';
import { ARMOR } from './camp.js';
import { DEFAULT_BLADE } from './gearstats.js';

export const BAG_CAP = 12;
/** La expedición asistida (guardado aparte) lleva el arsenal de prueba: reserva mayor. */
export const bagCap = (game) => (game?._trialRun || game?._devOn ? 200 : game?._expRun ? 24 : BAG_CAP);

/** M6A §17: un ejemplar de cada familia para probarlas en la expedición asistida.
    Solo se llama en una expedición nueva; su guardado nunca toca las ranuras. */
export const TEST_ARSENAL = [
  ['daga_hueso', 'poco_comun'], ['cuchillo_curvo', 'comun'], ['espada_bronce', 'raro'], ['espada_peregrino', 'epico'],
  ['mandoble_ruinas', 'raro'], ['hachuela', 'poco_comun'], ['hacha_barbada', 'raro'], ['maza_rebordes', 'epico'],
  ['martillo_asedio', 'raro'], ['baston_viajero', 'comun'], ['tuberia', 'comun'], ['garrote', 'comun'],
  ['pica_ruinas', 'raro'], ['lanza_hoja', 'poco_comun'], ['arco_brann', 'raro'], ['escudo_cometa', 'epico'],
  ['rodela_cuero', 'poco_comun'], ['la_paciente', 'legendario'], ['quiebramuros', 'legendario'],
];
export function grantTestArsenal(game) {
  const p = game.player, g = ensureGear(p);
  let n = 0;
  for (const [id, rar] of TEST_ARSENAL) {
    if (!defOf(id)) continue;
    g.bag.push(makeInstance(p, id, { rar, from: 'prueba', mode: game.difficulty }));
    n++;
  }
  g.ver = (g.ver || 0) + 1;
  return n;
}
/** URG E1: partida de ensayo (armería): un ejemplar de CADA arma, escudo, bastón y pieza
    de armadura del catálogo. Esa partida no se guarda nunca (game.saveNow), así que nada
    de esto llega a las ranuras, a la clasificación ni a la economía. */
export function grantFullArmory(game) {
  const p = game.player, g = ensureGear(p);
  let n = 0;
  for (const id of [...Object.keys(WEAPON_DEFS), ...Object.keys(ARMOR)]) {
    const d = defOf(id);
    if (!d || !slotOf(id)) continue;
    const inst = makeInstance(p, id, { rar: d.unique?.rar || (d.cat === 'excepcional' ? 'epico' : 'raro'), from: 'ensayo', mode: game.difficulty });
    if (!inst) continue;
    delete inst.only;   // p. ej. el Eco del Laberinto (sólo Pesadilla): aquí se puede examinar
    g.bag.push(inst); n++;
  }
  g.ver = (g.ver || 0) + 1;
  return n;
}
/* ------------------------------------------------ modo desarrollador
   Ajustes → Modo desarrollador. Lo que se coge en la tienda de desarrollo
   lleva from:'dev'. Al apagarlo, devRevert devuelve el equipo de antes y
   quita esas piezas (src/game.js setDev). */
const LEGACY_KEYS = ['bladeId', 'spearId', 'bowId', 'shieldId', 'weapon'];
/** Foto del equipo puesto al encender el modo (una sola vez). */
export function devSnapshot(p) {
  const g = ensureGear(p);
  return { on: JSON.parse(JSON.stringify(g.on)), armor: { ...(p.armor || {}) }, weapons: [...(p.weapons || [])], legacy: Object.fromEntries(LEGACY_KEYS.map((k) => [k, p[k] ?? null])) };
}
/** Coge una pieza gratis: a la mano/cuerpo (equip) o a la reserva. */
export function devGrant(game, id, equip) {
  const p = game.player, d = defOf(id);
  if (!d || !slotOf(id)) return null;
  const inst = makeInstance(p, id, { rar: d.unique?.rar || (d.cat === 'excepcional' ? 'epico' : 'raro'), from: 'dev', mode: game.difficulty });
  if (!inst) return null;
  delete inst.only;
  if (equip) equipNew(game, inst); else { const g = ensureGear(p); g.bag.push(inst); g.ver = (g.ver || 0) + 1; }
  return inst;
}
/** Quita todo lo cogido en modo desarrollador y vuelve a poner lo de antes. */
export function devRevert(game, snap) {
  const p = game.player, g = ensureGear(p);
  let n = 0;
  for (const slot of GEAR_SLOTS) {
    const cur = g.on[slot];
    if (!cur || cur.from !== 'dev') continue;
    n++;
    delete g.on[slot];
    const was = snap?.on?.[slot];
    if (was) {
      // ¿lo de antes sigue en la reserva? se saca de ahí; si no, vuelve la copia
      const i = g.bag.findIndex((x) => x.uid === was.uid);
      g.on[slot] = i >= 0 ? g.bag.splice(i, 1)[0] : was;
      setLegacy(p, slot, g.on[slot].def);
    } else if (ARMOR_SLOT_SET.has(slot)) { p.armor = p.armor || {}; p.armor[slot] = null; }
    else if (slot === 'shield') p.shieldId = null;
    else if (snap) {
      // arma que no llevabas: se devuelve el id de antes (o se quita del cinto)
      const k = { blade: 'bladeId', spear: 'spearId', bow: 'bowId' }[slot];
      const w = { blade: 'machete', spear: 'spear', bow: 'bow' }[slot];
      if (k) { p[k] = snap.legacy?.[k] ?? null; if (!snap.weapons?.includes(w)) p.weapons = (p.weapons || []).filter((x) => x !== w); }
    }
  }
  const before = g.bag.length;
  g.bag = g.bag.filter((x) => x.from !== 'dev');
  n += before - g.bag.length;
  if (snap?.legacy?.weapon && (p.weapons || []).includes(snap.legacy.weapon)) p.weapon = snap.legacy.weapon;
  else if (!(p.weapons || []).includes(p.weapon)) p.weapon = p.weapons?.[0] || null;
  g.ver = (g.ver || 0) + 1;
  return n;
}
const ARMOR_SLOT_SET = new Set(['head', 'torso', 'arms', 'hands', 'legs', 'feet']);
const VAR_SLOT = { blade: 'blade', bow: 'bow', head: 'head', torso: 'torso', arms: 'arms', hands: 'hands', legs: 'legs', feet: 'feet' };

export function ensureGear(p) {
  if (!p.gear || typeof p.gear !== 'object') p.gear = {};
  const g = p.gear;
  if (!(g.n >= 0)) g.n = 0;
  if (!g.on || typeof g.on !== 'object') g.on = {};
  if (!Array.isArray(g.bag)) g.bag = [];
  if (!g.uniq || typeof g.uniq !== 'object') g.uniq = {};
  return g;
}

/** Definición (arma, escudo o armadura) de un id. */
export function defOf(id) {
  if (!id) return null;
  if (WEAPON_DEFS[id]) return { ...WEAPON_DEFS[id], kind: 'weapon' };
  const a = ARMOR[id];
  if (a) {
    const kg = armorWeight(id, a.design);
    return { id, name: a.name, icon: a.icon, slot: a.slot, red: a.red, tier: a.tier || tierOfArmor(a.red, a.slot), weight: kg, kind: 'armor', desc: a.desc || '' };
  }
  return null;
}
function tierOfArmor(red, slot) { const base = slot === 'torso' ? 0.08 : 0.03; return Math.max(1, Math.min(5, Math.round(red / base))); }

/** Hueco donde va una definición. */
export function slotOf(id) {
  const d = defOf(id);
  if (!d) return null;
  if (d.kind === 'armor') return d.slot;
  return FAMILIES[d.family]?.slot || 'blade';
}

/** Lo que dicen los campos de siempre que llevas en un hueco. */
export function legacyId(p, slot) {
  switch (slot) {
    case 'blade': return p.weapons?.includes('machete') ? (p.bladeId || DEFAULT_BLADE) : null;
    case 'spear': return p.weapons?.includes('spear') ? (p.spearId || 'lanza_tosca') : null;
    case 'bow': return p.weapons?.includes('bow') ? (p.bowId || 'arco_rama') : null;
    case 'shield': return p.shieldId || null;
    default: return ARMOR_SLOT_SET.has(slot) ? (p.armor?.[slot] || null) : null;
  }
}
function setLegacy(p, slot, id) {
  switch (slot) {
    case 'blade':
      if (id) { if (!p.weapons.includes('machete')) p.weapons.push('machete'); p.bladeId = id; }
      break;
    case 'spear':
      if (id) { if (!p.weapons.includes('spear')) p.weapons.push('spear'); p.spearId = id; }
      break;
    case 'bow':
      if (id) { if (!p.weapons.includes('bow')) p.weapons.push('bow'); p.bowId = id; }
      break;
    case 'shield': p.shieldId = id || null; break;
    default: if (ARMOR_SLOT_SET.has(slot)) { p.armor = p.armor || {}; p.armor[slot] = id || null; }
  }
}

/* ---------------------------------------------------------- ejemplares */

/** Generador determinista mínimo (para afijos), o Math.random. */
function rnd(rng) { return rng ? (rng.next ? rng.next() : rng()) : Math.random(); }

function baseDur(d) {
  if (d.kind === 'armor') return Math.round(90 + d.weight * 12);
  return FAMILIES[d.family]?.dur || 150;
}

/** Afijos al azar para una rareza (sin repetir, del tipo que toca). */
export function rollAffixes(d, rar, rng) {
  const R = RARITIES[rar] || RARITIES.comun;
  const [a, b] = R.aff;
  let n = a + Math.floor(rnd(rng) * (b - a + 1));
  const fam = FAMILIES[d.family];
  const kind = d.kind === 'armor' ? 'armor' : fam?.slot === 'bow' ? 'bow' : fam?.slot === 'shield' ? 'shield' : 'weapon';
  const pool = Object.keys(AFFIXES).filter((k) => AFFIXES[k].kind === kind || AFFIXES[k].kind === 'any');
  const out = [];
  while (n-- > 0 && pool.length) out.push(pool.splice(Math.floor(rnd(rng) * pool.length), 1)[0]);
  return out;
}

/** Crea un ejemplar (no lo da: ver give/equipNew). */
export function makeInstance(p, defId, o = {}) {
  const d = defOf(defId);
  if (!d) return null;
  const g = ensureGear(p);
  let rar = o.rar || d.unique?.rar || 'comun';
  if (!RARITIES[rar]) rar = 'comun';
  const aff = o.aff || rollAffixes(d, rar, o.rng);
  const durMax = Math.round(baseDur(d) * RARITIES[rar].dur * (aff.includes('robusta') ? 1.3 : 1));
  const inst = { uid: ++g.n, def: defId, rar, dur: durMax, durMax, aff, mode: o.mode || null, from: o.from || 'legacy' };
  const only = d.only || RARITIES[rar].only;
  if (only) inst.only = only;
  return inst;
}

/** Valor orientativo (para ordenar y para desechar). */
export function instValue(inst) {
  const d = defOf(inst?.def);
  if (!d) return 0;
  return Math.round((d.tier || 1) * 4 * (1 + (RARITIES[inst.rar]?.order || 0) * 0.6));
}

/** Mete un ejemplar en la reserva; si está llena, desecha lo de menos valor. */
export function stash(game, inst) {
  const p = game.player, g = ensureGear(p);
  if (!inst) return false;
  g.bag.push(inst);
  if (g.bag.length > bagCap(game)) {
    let worst = 0;
    for (let i = 1; i < g.bag.length; i++) if (instValue(g.bag[i]) < instValue(g.bag[worst])) worst = i;
    const [gone] = g.bag.splice(worst, 1);
    const coins = Math.max(1, Math.round(instValue(gone) / 3));
    p.coins = (p.coins || 0) + coins;
    game.toast?.(`🎒 Reserva llena: desmontas ${defOf(gone.def)?.name || gone.def} (+${coins} ⚙)`, 2.6);
  }
  return true;
}

/** Equipa un ejemplar nuevo (lo de antes va a la reserva). */
export function equipNew(game, inst) {
  const p = game.player, g = ensureGear(p);
  const slot = slotOf(inst.def);
  if (!slot) return false;
  const old = g.on[slot];
  if (old) { captureVar(p, slot, old); stash(game, old); }
  // M12: armadura de cuerpo completo (Marea): no se combina con otras piezas
  if (ARMOR_SLOT_SET.has(slot)) {
    const full = !!ARMOR[inst.def]?.full;
    for (const s of ARMOR_SLOT_SET) {
      const o = g.on[s];
      if (s === slot || !o || !(full || ARMOR[o.def]?.full)) continue;
      captureVar(p, s, o); delete g.on[s];
      p.armor = p.armor || {}; p.armor[s] = null;
      stash(game, o);
    }
  }
  g.on[slot] = inst;
  setLegacy(p, slot, inst.def);
  applyVar(p, slot, inst);
  g.ver = (g.ver || 0) + 1;
  return true;
}

/** Recibe un ejemplar del botín: si el hueco está vacío se equipa; si no, a la reserva. */
export function give(game, inst) {
  const p = game.player, g = ensureGear(p);
  if (!inst) return false;
  const slot = slotOf(inst.def);
  const d = defOf(inst.def);
  if (d?.unique) g.uniq[inst.def] = 1;
  if (!g.on[slot] && !legacyId(p, slot)) return equipNew(game, inst);
  return stash(game, inst);
}

/** Equipa un ejemplar de la reserva (por uid). */
export function equipFromBag(game, uid) {
  const p = game.player, g = ensureGear(p);
  const i = g.bag.findIndex((x) => x.uid === uid);
  if (i < 0) return false;
  const [inst] = g.bag.splice(i, 1);
  equipNew(game, inst);
  return true;
}

/** Desecha un ejemplar de la reserva: lo desmontas por unas piezas. */
export function discard(game, uid) {
  const p = game.player, g = ensureGear(p);
  const i = g.bag.findIndex((x) => x.uid === uid);
  if (i < 0) return 0;
  const [gone] = g.bag.splice(i, 1);
  const coins = Math.max(1, Math.round(instValue(gone) / 3));
  p.coins = (p.coins || 0) + coins;
  return coins;
}

/** Quita el escudo o una pieza de armadura (vuelve a la reserva). */
export function unequip(game, slot) {
  const p = game.player, g = ensureGear(p);
  const inst = g.on[slot];
  if (!inst || !(slot === 'shield' || ARMOR_SLOT_SET.has(slot))) return false;
  delete g.on[slot];
  if (slot === 'shield') p.shieldId = null;
  else { captureVar(p, slot, inst); p.armor = p.armor || {}; p.armor[slot] = null; }
  stash(game, inst);
  g.ver = (g.ver || 0) + 1;
  return true;
}

// la variante de dificultad (src/variants.js) viaja con su ejemplar: está
// atada al id de la pieza (gearVar[hueco].base), así que sólo se recoge si
// es de la pieza que sale del hueco
function captureVar(p, slot, inst) {
  const vs = VAR_SLOT[slot];
  if (!vs) return;
  const e = p.gearVar?.[vs];
  if (e && e.base === inst.def) { inst.var = e; delete p.gearVar[vs]; }
}
function applyVar(p, slot, inst) {
  const vs = VAR_SLOT[slot];
  if (!vs) return;
  if (inst.var && inst.var.base === inst.def) { p.gearVar = p.gearVar || {}; p.gearVar[vs] = inst.var; }
}

/**
 * Concilia los campos de siempre con los ejemplares. Devuelve true si cambió
 * algo. `game` hace falta para la reserva (toasts, piezas al desmontar).
 */
export function reconcile(game) {
  const p = game.player, g = ensureGear(p);
  let changed = false;
  for (const slot of GEAR_SLOTS) {
    const want = legacyId(p, slot);
    const cur = g.on[slot];
    if (!want) {
      if (cur) { captureVar(p, slot, cur); delete g.on[slot]; stash(game, cur); changed = true; }
      continue;
    }
    if (cur && cur.def === want) continue;
    if (!defOf(want)) continue;          // id desconocido (versión distinta): no se toca
    if (cur) { captureVar(p, slot, cur); stash(game, cur); }
    // ¿ya la tenías en la reserva? se recupera la mejor
    let idx = -1;
    for (let i = 0; i < g.bag.length; i++) if (g.bag[i].def === want && (idx < 0 || RARITIES[g.bag[i].rar].order > RARITIES[g.bag[idx].rar].order)) idx = i;
    const inst = idx >= 0 ? g.bag.splice(idx, 1)[0] : makeInstance(p, want, { rar: 'comun', from: 'legacy', mode: game.difficulty });
    g.on[slot] = inst;
    applyVar(p, slot, inst);
    changed = true;
  }
  if (changed) g.ver = (g.ver || 0) + 1;
  return changed;
}

/** Al cargar: retira lo que no puede existir en esta dificultad (exclusivas). */
export function sanitizeInstances(game) {
  const p = game.player, g = ensureGear(p), D = game.difficulty || 'normal';
  const bad = (x) => x && x.only && x.only !== D;
  const lost = [];
  for (const [slot, inst] of Object.entries(g.on)) if (bad(inst)) { lost.push(inst); delete g.on[slot]; setLegacy(p, slot, null); if (slot === 'blade') p.bladeId = DEFAULT_BLADE; }
  g.bag = g.bag.filter((x) => (bad(x) ? (lost.push(x), false) : true));
  // ejemplares de definiciones desconocidas: se quedan (otra versión podría conocerlas)
  if (lost.length) game.progress?.addDiary?.(`🩸 ${lost.length} pieza(s) de Pesadilla se deshicieron en polvo fuera de la Pesadilla.`);
  return lost.length;
}

/* ---------------------------------------------------------- durabilidad */

/** Gasta durabilidad del ejemplar de un hueco. Avisa al bajar del 25 % y al romperse. */
export function wear(game, slot, amount = 1) {
  const p = game.player, inst = p.gear?.on?.[slot];
  if (!inst || !(inst.durMax > 0) || inst.dur <= 0) return;
  const before = inst.dur / inst.durMax;
  inst.dur = Math.max(0, inst.dur - amount);
  const after = inst.dur / inst.durMax;
  const name = defOf(inst.def)?.name || inst.def;
  if (before > 0 && after <= 0) game.toast?.(`💔 ${name} está rota: rinde mucho menos hasta que la reparen`, 3);
  else if (before > 0.25 && after <= 0.25) game.toast?.(`⚠ ${name} está muy gastada`, 2.2);
}

/** Desgaste de la armadura al recibir un golpe: una pieza al azar. */
export function wearArmor(game, dmg) {
  const on = game.player.gear?.on;
  if (!on) return;
  const worn = Object.keys(on).filter((s) => ARMOR_SLOT_SET.has(s));
  if (!worn.length) return;
  wear(game, worn[Math.floor(Math.random() * worn.length)], 0.6 + Math.min(3, dmg / 25));
}

/** Coste de reparar todo lo equipado (reparación básica provisional; la 6B la sustituye). */
export function repairCost(p) {
  let c = 0;
  for (const inst of Object.values(p.gear?.on || {})) if (inst.durMax > 0 && inst.dur < inst.durMax) c += (1 - inst.dur / inst.durMax) * (4 + (defOf(inst.def)?.tier || 1) * 3) * (1 + RARITIES[inst.rar].order * 0.3);
  return Math.ceil(c);
}
export function repairAll(p) {
  for (const inst of Object.values(p.gear?.on || {})) if (inst.durMax > 0) inst.dur = inst.durMax;
}

/** Rareza siguiente/anterior (utilidad para el botín). */
export const rarAt = (i) => RARITY_ORDER[Math.max(0, Math.min(RARITY_ORDER.length - 1, i))];
