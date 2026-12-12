/* =============================================================
   Maze Runner — Progresión del personaje (Misión 7B)

   Estado que se guarda (un solo campo nuevo y opcional, p.cls):
     { v, id, spec, attrs{fue,des,vit,res,int,pre}, ap, sp,
       skills{id:rango}, slots[4], mastery{familia:xp}, peak }
   · id null + pending: partida de antes de la 7B; el jugador elige
     clase UNA vez (los puntos de sus niveles se le dan entonces).
   · La clase y la especialización no se cambian nunca: no se puede
     esquivar una penalización cambiando de clase.
   · Puntos sólo al superar el nivel más alto alcanzado (peak): perder
     un nivel al morir (Difícil) no quita puntos ni los duplica al volver.

   Lo demás se recalcula (apply): fuentes del kit de combate 'attr',
   'afin', 'spec', 'pas', 'dominio', la vida y el aguante extra
   (p.clsHp, p.clsStam) y el maná máximo. Nada de esto se guarda.
   ============================================================= */

import { CLASSES, CLASS_IDS, SPECS, SKILL_DEFS, ATTRS, ATTR_IDS, ATTR_FLOORS, PROG, PASSIVE_CAPS, attrEff, maxRankOf, MASTERY_FAMILIES } from './data/classes.js';
import { addMod, removeMod, mod, bonus } from './combatkit.js';
import { refreshPlayerStats } from './rules.js';
import { defOf, makeInstance, equipNew } from './inventory.js';
import { familyOf } from './data/items.js';
import { armorReduction } from './gearcalc.js';

const ADD_KEYS = new Set(['crit', 'arrowKeep', 'killStam', 'aplomo', 'remate']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------------------------------------------------- estado */

export function ensureCls(p) {
  if (!p) return null;
  let c = p.cls;
  if (!c || typeof c !== 'object') c = p.cls = { v: 1, id: null, pending: true };
  if (c.id && !CLASSES[c.id]) { c.id = null; c.pending = true; }
  if (c.spec && (!SPECS[c.spec] || SPECS[c.spec].cls !== c.id)) c.spec = null;
  if (!c.attrs || typeof c.attrs !== 'object') c.attrs = {};
  for (const k of ATTR_IDS) if (!(c.attrs[k] >= 0)) c.attrs[k] = 0;
  if (!(c.ap >= 0)) c.ap = 0;
  if (!(c.sp >= 0)) c.sp = 0;
  if (!c.skills || typeof c.skills !== 'object') c.skills = {};
  for (const k of Object.keys(c.skills)) {
    const d = SKILL_DEFS[k];
    if (!d || d.cls !== c.id) { delete c.skills[k]; continue; }
    c.skills[k] = clamp(c.skills[k] | 0, 0, maxRankOf(d));
    if (!c.skills[k]) delete c.skills[k];
  }
  if (!Array.isArray(c.slots)) c.slots = [];
  c.slots = Array.from({ length: PROG.slots }, (_, i) => {
    const s = c.slots[i];
    return s && c.skills[s] && SKILL_DEFS[s]?.kind === 'active' ? s : null;
  });
  if (!c.mastery || typeof c.mastery !== 'object') c.mastery = {};
  for (const k of Object.keys(c.mastery)) if (!MASTERY_FAMILIES[k] || !(c.mastery[k] >= 0)) delete c.mastery[k];
  if (!(c.peak >= 1)) c.peak = p.level || 1;
  return c;
}

export const clsOf = (p) => (p?.cls?.id ? CLASSES[p.cls.id] : null);
export const rankOf = (p, id) => p?.cls?.skills?.[id] || 0;
export const hasSpec = (p, id) => p?.cls?.spec === id;

/* ---------------------------------------------------------- elegir clase */

/** Elige la clase (una sola vez). fresh = partida nueva: da el equipo inicial. */
export function chooseClass(game, id, fresh = false) {
  const p = game.player, C = CLASSES[id];
  if (!p || !C) return false;
  const c = ensureCls(p);
  if (c.id) return false;   // la clase no se cambia
  c.id = id; c.pending = false; c.spec = null;
  c.attrs = { ...C.base };
  // los niveles que ya tenías (partidas de antes de la 7B) dan sus puntos ahora
  const L = p.level || 1;
  c.peak = L;
  c.sp = (L - 1) * PROG.spPerLevel;
  c.ap = (L - 1) * PROG.apPerLevel;
  c.skills = {};
  for (const s of C.start.skills) c.skills[s] = 1;
  c.slots = Array.from({ length: PROG.slots }, (_, i) => C.start.skills[i] || null);
  if (fresh) grantStart(game, C);
  apply(game);
  if (C.resource === 'mana') p.mana = p.maxMana;
  game.events?.emit?.('class.chosen', { id, fresh });
  return true;
}

function grantStart(game, C) {
  const p = game.player;
  for (const [def, rar] of C.start.gear) {
    if (!defOf(def)) continue;
    const inst = makeInstance(p, def, { rar, from: 'clase', mode: game.difficulty });
    if (inst) equipNew(game, inst);   // el arma de la clase sustituye al machete de serie (sin ejemplar)
  }
  if (C.start.arrows) p.arrows = (p.arrows || 0) + C.start.arrows;
  for (const [k, n] of Object.entries(C.start.items || {})) for (let i = 0; i < n; i++) game.addToBag?.(k);
  // en la mano, el arma de la clase
  if (C.id === 'arquero' && p.weapons.includes('bow')) p.weapon = 'bow';
  else if (p.weapons.includes('machete')) p.weapon = 'machete';
  game.syncGear?.(true);
}

/** El jugador elige especialización (una vez, al nivel PROG.specLevel). */
export function chooseSpec(game, id) {
  const p = game.player, c = ensureCls(p), S = SPECS[id];
  if (!S || !c.id || c.spec || S.cls !== c.id || (p.level || 1) < PROG.specLevel) return false;
  c.spec = id;
  if (S.skill) { c.skills[S.skill] = 1; const free = c.slots.indexOf(null); if (free >= 0) c.slots[free] = S.skill; }
  apply(game);
  game.events?.emit?.('class.spec', { id });
  return true;
}

/* ---------------------------------------------------------- puntos */

/** Llamado al subir de nivel: puntos sólo por niveles nuevos (por encima del pico). */
export function onLevel(game, L) {
  const p = game.player, c = ensureCls(p);
  if (!c.id) { c.peak = Math.max(c.peak || 1, L); return 0; }
  const gained = Math.max(0, L - (c.peak || 1));
  if (!gained) return 0;
  c.peak = L;
  c.sp += gained * PROG.spPerLevel;
  c.ap += gained * PROG.apPerLevel;
  apply(game);
  return gained;
}

/** ¿Se puede aprender o subir de rango? Devuelve null o el motivo. */
export function learnBlock(p, id) {
  const c = p?.cls, d = SKILL_DEFS[id];
  if (!c?.id || !d) return 'no disponible';
  if (d.cls !== c.id) return 'de otra clase';
  if (d.spec && d.spec !== c.spec) return `de la especialización ${SPECS[d.spec]?.name}`;
  const r = c.skills[id] || 0;
  if (r >= maxRankOf(d)) return 'al máximo';
  const need = (d.lvl || 1) + (PROG.rankLevel[r] || 0);
  if ((p.level || 1) < need) return `nivel ${need}`;
  if (c.sp < 1) return 'sin puntos';
  return null;
}
export function learn(game, id) {
  const p = game.player, c = ensureCls(p);
  if (learnBlock(p, id)) return false;
  c.sp -= 1;
  c.skills[id] = (c.skills[id] || 0) + 1;
  const d = SKILL_DEFS[id];
  if (d.kind === 'active' && c.skills[id] === 1 && !c.slots.includes(id)) { const free = c.slots.indexOf(null); if (free >= 0) c.slots[free] = id; }
  apply(game);
  game.events?.emit?.('skill.learned', { id, rank: c.skills[id] });
  return true;
}
export function spendAttr(game, k) {
  const p = game.player, c = ensureCls(p);
  if (!c.id || !ATTRS[k] || c.ap < 1) return false;
  c.ap -= 1; c.attrs[k] += 1;
  apply(game);
  return true;
}

/** Ranuras: sólo fuera de combate (con una criatura encima no se cambia). */
export function inCombat(game) {
  const p = game.player;
  if (!p) return false;
  if (p.hurtT > 5) return true;
  for (const g of game.grievers || []) if (g.active && !g.dead && g.state === 1 && g.floor === p.floor && Math.hypot(g.x - p.x, g.y - p.y) < 18) return true;
  return false;
}
export function setSlot(game, i, id) {
  const p = game.player, c = ensureCls(p);
  if (i < 0 || i >= PROG.slots) return false;
  if (id && (!c.skills[id] || SKILL_DEFS[id]?.kind !== 'active')) return false;
  if (inCombat(game)) return false;
  if (id) { const j = c.slots.indexOf(id); if (j >= 0) c.slots[j] = c.slots[i]; }
  c.slots[i] = id || null;
  return true;
}

/* ---------------------------------------------------------- familia del arma */

export function familyKey(p) {
  if (!p) return 'puños';
  if (p.weapon === 'bow') return 'arco';
  if (p.weapon === 'spear') return defOf(p.spearId)?.family || 'lanza';
  if (p.weapon === 'machete') return defOf(p.bladeId)?.family || 'machete';
  return 'puños';
}
/** Bastón arcano en la mano (bonus de los hechizos). */
export function arcaneOf(p) {
  if (p?.weapon !== 'machete') return null;
  return defOf(p.bladeId)?.arcane || (familyOf(p.bladeId)?.moves === 'baston' ? { spell: 1.05, mana: 1.05 } : null);
}

/* ---------------------------------------------------------- dominio de armas */

export function masteryGrade(xp) {
  const G = PROG.mastery.grades;
  let g = 0;
  while (g + 1 < G.length && xp >= G[g + 1]) g++;
  return g;
}
export function masteryInfo(p, fam) {
  const xp = p?.cls?.mastery?.[fam] || 0, G = PROG.mastery.grades, g = masteryGrade(xp);
  return { fam, name: MASTERY_FAMILIES[fam] || fam, xp, grade: g, next: G[g + 1] ?? null, prev: G[g] };
}
function gainMastery(game, fam, n) {
  const p = game.player, c = p?.cls;
  if (!c?.id || !MASTERY_FAMILIES[fam] || !(n > 0)) return;
  const k = c.spec ? (SPECS[c.spec].masteryK || 1) : 1;
  const before = masteryGrade(c.mastery[fam] || 0);
  c.mastery[fam] = Math.round(((c.mastery[fam] || 0) + n * k) * 10) / 10;
  const after = masteryGrade(c.mastery[fam]);
  if (after > before) {
    game.toast?.(`⚔ Dominio de ${MASTERY_FAMILIES[fam].toLowerCase()}: grado ${after}`, 2.2);
    applyMastery(p);
  }
}
function applyMastery(p) {
  const fam = familyKey(p), g = masteryGrade(p.cls?.mastery?.[fam] || 0), M = PROG.mastery.perGrade;
  if (!g) { removeMod(p, 'dominio'); p._domFam = fam; return; }
  const k = fam === 'arco' ? { bowDmg: 1 + M.dmg * g, drawSpeed: 1 + M.speed * g } : { dmg: 1 + M.dmg * g, atkSpeed: 1 + M.speed * g };
  addMod(p, 'dominio', k);
  p._domFam = fam;
}

/** Golpe que llega a una criatura de verdad (no muñecos, no muertas): dominio limitado por criatura. */
export function onDamage(game, gr, dmg, killed, opts) {
  const p = game.player, c = p?.cls;
  if (!c?.id || !gr || gr.dummy) return;
  const fam = opts?.spell ? 'magia' : familyKey(p);
  const M = PROG.mastery;
  const n = (gr._domHits || 0);
  if (n < M.hitsPerFoe) { gr._domHits = n + 1; gainMastery(game, fam, M.perHit); }
  if (killed) {
    gainMastery(game, fam, M.perKill);
    const ks = bonus(p, 'killStam');
    if (ks > 0) p.stamina = Math.min(p.maxStamina || 100, p.stamina + ks);
  }
  // Furia (berserker): cada golpe cura un poco
  if (p.fx?.some((e) => e.id === 'furia' && e.t > 0) && dmg > 0) p.health = Math.min(p.maxHealth, p.health + dmg * 0.06);
}

/* ---------------------------------------------------------- experiencia */

/** XP de una baja según la diferencia de nivel: no se puede subir matando lo flojo. */
export function killXpFactor(p, gr) {
  const d = (p?.level || 1) - (gr?.level || 1);
  if (d <= 4) return 1;
  return Math.max(0.1, 1 - 0.15 * (d - 4));
}

/* ---------------------------------------------------------- aplicar */

/** Recalcula todo lo derivado de la clase: fuentes del kit, vida, aguante, maná. */
export function apply(game) {
  const p = game.player;
  if (!p) return;
  const c = ensureCls(p), C = clsOf(p);
  for (const s of ['attr', 'innato', 'afin', 'spec', 'pas', 'dominio']) removeMod(p, s);
  p.clsHp = 0; p.clsStam = 0;
  if (!C) {
    p.maxMana = 0; p.mana = 0;
    refreshPlayerStats(game);
    return;
  }
  // atributos (rendimientos decrecientes, con suelos en los costes)
  const k = {}, add = {};
  let mana = 0;
  for (const id of ATTR_IDS) {
    const e = attrEff(c.attrs[id]);
    for (const [key, per, , type] of ATTRS[id].per) {
      if (type === 'flat') { if (key === 'hp') p.clsHp += per * e; else if (key === 'stam') p.clsStam += per * e; else if (key === 'mana') mana += per * e; }
      else if (type === 'add') add[key] = (add[key] || 0) + per * e;
      else k[key] = Math.max(ATTR_FLOORS[key] || 0.5, (k[key] ?? 1) * (1 + per * e));
    }
  }
  addMod(p, 'attr', k, 0, add);
  // rasgo innato de la clase (el guerrero: más vida por nivel y piel curtida)
  const I = C.innate;
  if (I?.hpLvl) p.clsHp += I.hpLvl * Math.max(0, (p.level || 1) - 1);
  if (I?.mods || I?.add) addMod(p, 'innato', I.mods || {}, 0, I.add || {});
  // pasivas aprendidas + especialización (con topes)
  const pk = {}, pa = {};
  for (const [id, r] of Object.entries(c.skills)) {
    const d = SKILL_DEFS[id];
    if (d?.kind !== 'passive' || !r) continue;
    for (const [key, per] of Object.entries(d.per)) {
      if (ADD_KEYS.has(key)) pa[key] = (pa[key] || 0) + per * r;
      else pk[key] = (pk[key] ?? 1) + per * r;
    }
  }
  for (const key of Object.keys(pk)) { const cap = PASSIVE_CAPS[key]; if (cap) pk[key] = clamp(pk[key], cap[0], cap[1]); }
  for (const key of Object.keys(pa)) { const cap = PASSIVE_CAPS[key]; if (cap) pa[key] = clamp(pa[key], cap[0], cap[1]); }
  addMod(p, 'pas', pk, 0, pa);
  if (c.spec) { const S = SPECS[c.spec]; addMod(p, 'spec', S.mods || {}, 0, S.add || {}); }
  applyAffinity(p);
  applyMastery(p);
  // maná: sólo quien lo usa (el mago)
  if (C.resource === 'mana') {
    p.maxMana = Math.round((40 + mana) * mod(p, 'manaMax'));
    if (!(p.mana >= 0)) p.mana = p.maxMana;
    p.mana = Math.min(p.mana, p.maxMana);
  } else { p.maxMana = 0; p.mana = 0; }
  refreshPlayerStats(game);
}

function applyAffinity(p) {
  const C = clsOf(p);
  const fam = familyKey(p);
  const famId = fam === 'arco' ? (defOf(p.bowId)?.family || 'arco') : fam;
  if (C && (C.affinity.includes(famId) || (fam === 'arco' && C.affinity.includes('arco')))) addMod(p, 'afin', C.affinityMods);
  else removeMod(p, 'afin');
  p._afinFam = fam;
}

/* ---------------------------------------------------------- cada frame */

export function tick(game, dt) {
  const p = game.player, c = p?.cls;
  if (!c?.id) return;
  // cambio de arma: afinidad y dominio
  const fam = familyKey(p);
  if (fam !== p._afinFam) applyAffinity(p);
  if (fam !== p._domFam) applyMastery(p);
  // maná
  if (p.maxMana > 0) {
    if (p.manaPause > 0) p.manaPause -= dt;
    else if (p.mana < p.maxMana) {
      const ar = arcaneOf(p);
      p.mana = Math.min(p.maxMana, p.mana + 3.2 * mod(p, 'manaRegen') * (ar?.mana || 1) * (p.resting ? 2 : 1) * dt);
    }
  }
  // berserker: con poca vida, pega más
  if (c.spec === 'berserker') {
    const low = p.health < p.maxHealth * 0.4;
    if (low !== !!p._bersLow) { p._bersLow = low; if (low) addMod(p, 'bers', { dmg: 1.2 }); else removeMod(p, 'bers'); }
  }
}

/** Fachada que usan el combate y la progresión (game.cls). */
export function api(game) {
  return {
    onDamage: (gr, dmg, killed, opts) => onDamage(game, gr, dmg, killed, opts),
    tick: (dt) => tick(game, dt),
    onLevel: (L) => onLevel(game, L),
  };
}

/* ---------------------------------------------------------- estadísticas finales (UI) */

/** Lo que el jugador ve: cómo el nivel, el equipo y la clase dan la cifra final. */
export function finalStats(game) {
  const p = game.player;
  const pct = (v) => Math.round((v - 1) * 100);
  return {
    level: p.level || 1, maxHealth: p.maxHealth, maxStamina: Math.round(p.maxStamina), maxMana: p.maxMana || 0,
    dmg: pct((p.lvlDmg || 1) * mod(p, 'dmg')), bowDmg: pct((p.lvlDmg || 1) * mod(p, 'bowDmg')), spell: pct((p.lvlDmg || 1) * mod(p, 'spellDmg') * (arcaneOf(p)?.spell || 1)),
    atkSpeed: pct(mod(p, 'atkSpeed')), drawSpeed: pct(mod(p, 'drawSpeed')), crit: Math.round(bonus(p, 'crit') * 1000) / 10,
    taken: pct(mod(p, 'dmgTaken')), dodgeCost: pct(mod(p, 'dodgeCost')), guardCost: pct(mod(p, 'guardCost')),
    armor: Math.round(armorReduction(p) * 100),
  };
}
