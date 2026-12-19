/* =============================================================
   Maze Runner — Progresión universal del personaje (Misión 12)

   Sustituye a las clases de la 7B. Estado que se guarda (p.cls, el mismo
   campo de siempre para que las partidas sigan cargando):
     { v:2, attrs{vit,res,fue,des,agi,con}, ap, sp, skills{id:rango},
       slots[4], mastery{familia:xp}, peak, ecos, ecoSrc{fuente:1} }
   · Sin clase: cualquier arma, armadura, técnica o misterio sirve a
     cualquiera en cuanto lo desbloquea.
   · Técnicas de armas y de arco: se aprenden PRACTICANDO (grado de
     dominio del grupo de armas, golpeando o parando a criaturas reales;
     unos pocos golpes por criatura: no se puede exprimir a una sola ni a
     un muñeco). Lo aprendido no se pierde al cambiar de arma.
   · Habilidades del cuerpo: con puntos, al llegar al nivel.
   · Misterios: aparecen al reunir ecos (fuentes únicas: noches, códigos,
     secretos, guardianes…). El eco (antes maná) sólo existe desde el
     primer eco.
   · Puntos sólo al superar el nivel más alto alcanzado (peak).

   Migración de las partidas de la 7B (v1, con clase): se conservan nivel,
   experiencia, objetos, habilidades aprendidas con sus rangos, ranuras,
   puntos de habilidad y dominio; los atributos se reparten de nuevo (base
   común + todos los puntos de sus niveles para asignar) y, si eran magos,
   reciben los ecos que piden los hechizos que ya sabían.

   Lo demás se recalcula (apply): fuentes del kit de combate 'attr', 'pas',
   'dominio', 'domEsc', la vida y el aguante extra (p.clsHp, p.clsStam),
   la carga (p.carryBonus) y el eco máximo (p.maxMana). Nada se guarda.
   ============================================================= */

import { SKILL_DEFS, ATTRS, ATTR_IDS, ATTR_FLOORS, ATTR_CAPS, BASE_ATTRS, PROG, PASSIVE_CAPS, attrEff, maxRankOf, MASTERY_FAMILIES, WEAPON_GROUPS, ECO_SOURCES, START_SKILLS, autoLearned } from './data/classes.js';
import { addMod, removeMod, mod, bonus } from './combatkit.js';
import { refreshPlayerStats } from './rules.js';
import { defOf } from './inventory.js';
import { familyOf } from './data/items.js';
import { armorReduction } from './gearcalc.js';
import { implemented } from './skills.js';

const ADD_KEYS = new Set(['crit', 'arrowKeep', 'killStam', 'killMana', 'aplomo', 'remate']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------------------------------------------------- estado */

export function ensureCls(p) {
  if (!p) return null;
  let c = p.cls;
  if (!c || typeof c !== 'object') c = p.cls = { v: 1, id: null, pending: true };
  if (!(c.v >= 2)) migrate(p, c);
  if (!c.attrs || typeof c.attrs !== 'object') c.attrs = { ...BASE_ATTRS };
  for (const k of ATTR_IDS) if (!(c.attrs[k] >= 0)) c.attrs[k] = BASE_ATTRS[k];
  for (const k of Object.keys(c.attrs)) if (!ATTRS[k]) delete c.attrs[k];
  if (!(c.ap >= 0)) c.ap = 0;
  if (!(c.sp >= 0)) c.sp = 0;
  if (!(c.ecos >= 0)) c.ecos = 0;
  c.ecos = Math.min(PROG.ecoMax, c.ecos | 0);
  if (!c.ecoSrc || typeof c.ecoSrc !== 'object') c.ecoSrc = {};
  if (!c.skills || typeof c.skills !== 'object') c.skills = {};
  for (const k of Object.keys(c.skills)) {
    const d = SKILL_DEFS[k];
    if (!d) { delete c.skills[k]; continue; }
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

/** De la 7B (clases) a la progresión universal, sin perder nada de lo ganado. */
function migrate(p, c) {
  const L = Math.max(c.peak || 1, p.level || 1);
  const chose = !!c.id;
  c.attrs = { ...BASE_ATTRS };
  c.ap = (L - 1) * PROG.apPerLevel;           // todos los puntos de sus niveles, para repartir de nuevo
  if (!chose) { c.sp = (L - 1) * PROG.spPerLevel; c.skills = {}; }   // nunca eligió clase: sus puntos de habilidad
  // magos de la 7B: los ecos que piden los hechizos que ya sabían
  let eco = 0;
  for (const k of Object.keys(c.skills || {})) { const d = SKILL_DEFS[k]; if (d?.req?.eco) eco = Math.max(eco, d.req.eco); }
  c.ecos = Math.max(c.ecos || 0, eco);
  if (eco) c.ecoSrc = { ...(c.ecoSrc || {}), clase_mago: 1 };
  c.skills = c.skills || {};
  for (const s of START_SKILLS) if (!c.skills[s]) c.skills[s] = 1;
  c.migrated = L > 1 || chose ? (c.id || 'sin_clase') : null;
  c.peak = L;
  delete c.id; delete c.spec; delete c.pending;
  c.v = 2;
}

/** Partida nueva: base común y técnicas de partida en las ranuras. */
export function startFresh(game) {
  const p = game.player;
  p.cls = { v: 2, attrs: { ...BASE_ATTRS }, ap: 0, sp: 0, skills: {}, slots: [], mastery: {}, peak: p.level || 1, ecos: 0, ecoSrc: {} };
  for (const s of START_SKILLS) p.cls.skills[s] = 1;
  ensureCls(p);
  p.cls.slots = Array.from({ length: PROG.slots }, (_, i) => START_SKILLS[i] || null);
  apply(game);
}

export const rankOf = (p, id) => p?.cls?.skills?.[id] || 0;

/* ---------------------------------------------------------- requisitos */

export function groupGrade(p, grp) {
  const G = WEAPON_GROUPS[grp];
  if (!G) return 0;
  let g = 0;
  for (const f of G.fams) g = Math.max(g, masteryGrade(p?.cls?.mastery?.[f] || 0));
  return g;
}
/** Grado de dominio que pide el rango r+1 de una técnica (cada rango, un grado más de práctica). */
const domNeed = (d, r) => d.req.g + r;
export function reqMet(p, d, r = 0) {
  const q = d?.req, c = p?.cls;
  if (!q || !c) return false;
  if (q.lvl) return (p.level || 1) >= q.lvl;
  if (q.dom) return groupGrade(p, q.dom) >= domNeed(d, r);
  if (q.eco) return (c.ecos || 0) >= q.eco;
  return false;
}
export function reqText(d, r = 0) {
  const q = d.req;
  if (q.lvl) return `nivel ${q.lvl}`;
  if (q.dom) return `dominio de ${WEAPON_GROUPS[q.dom].name.toLowerCase()} grado ${domNeed(d, r)}`;
  if (q.eco) return 'un misterio por descubrir';
  return 'no disponible';
}
/** ¿Lo ve el jugador? Los misterios no se enseñan hasta que se descubren. */
export const visibleTo = (p, d) => d.rama !== 'misterio' || rankOf(p, d.id) > 0 || reqMet(p, d);

/* ---------------------------------------------------------- puntos */

/** Llamado al subir de nivel: puntos sólo por niveles nuevos (por encima del pico). */
export function onLevel(game, L) {
  const p = game.player, c = ensureCls(p);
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
  if (!c || !d) return 'no disponible';
  const r = c.skills[id] || 0;
  if (r >= maxRankOf(d)) return 'al máximo';
  if (!reqMet(p, d, d.req.dom ? r : 0)) return reqText(d, r);
  const need = (d.lvl || 1) + (PROG.rankLevel[r] || 0);
  if ((p.level || 1) < need) return `nivel ${need}`;
  if (c.sp < 1) return 'sin puntos';
  return null;
}
function learnRank(game, id) {
  const c = game.player.cls, d = SKILL_DEFS[id];
  c.skills[id] = (c.skills[id] || 0) + 1;
  if (d.kind === 'active' && c.skills[id] === 1 && !c.slots.includes(id)) { const free = c.slots.indexOf(null); if (free >= 0) c.slots[free] = id; }
}
export function learn(game, id) {
  const p = game.player, c = ensureCls(p);
  if (learnBlock(p, id)) return false;
  c.sp -= 1;
  learnRank(game, id);
  apply(game);
  game.events?.emit?.('skill.learned', { id, rank: c.skills[id] });
  return true;
}

/**
 * Lo que se aprende solo: técnicas cuyo grado de dominio ya se alcanzó y
 * misterios cuyos ecos ya se reunieron (rango 1, gratis). Devuelve los ids.
 */
export function autoLearn(game, quiet = false) {
  const p = game.player, c = p?.cls;
  if (!c) return [];
  const got = [];
  for (const d of Object.values(SKILL_DEFS)) {
    if (!autoLearned(d) || c.skills[d.id] || !reqMet(p, d)) continue;
    if (d.kind === 'active' && !implemented(d.id)) continue;
    learnRank(game, d.id);
    got.push(d.id);
  }
  if (got.length) {
    apply(game);
    for (const id of got) game.events?.emit?.('skill.learned', { id, rank: 1, auto: true });
    if (!quiet) {
      const names = got.map((id) => SKILL_DEFS[id].name).join(', ');
      const mys = got.some((id) => SKILL_DEFS[id].rama === 'misterio');
      game.toast?.(mys ? `✧ Algo ha despertado en ti: ${names} (P)` : `⚔ La práctica da sus frutos: has aprendido ${names} (P)`, 4);
      game.audio?.reward?.();
    }
  }
  return got;
}

export function spendAttr(game, k) {
  const p = game.player, c = ensureCls(p);
  if (!ATTRS[k] || c.ap < 1) return false;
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

/* ---------------------------------------------------------- ecos */

/** Un eco de una fuente única. Devuelve true si era nuevo. */
export function gainEco(game, src, msg) {
  const p = game.player, c = p?.cls;
  if (!c || c.ecoSrc[src] || c.ecos >= PROG.ecoMax) return false;
  c.ecoSrc[src] = 1;
  const first = !c.ecos;
  c.ecos += 1;
  apply(game);
  if (first) p.mana = p.maxMana;
  game.events?.emit?.('eco.gained', { src, ecos: c.ecos });
  game.toast?.(`✧ ${msg || 'Un eco del Laberinto se queda contigo.'}${first ? ' Notas una energía nueva (eco).' : ''}`, 4.2);
  setTimeout(() => autoLearn(game), 1600);
  return true;
}
/** Descubrimientos (src/progress.js discover): ¿alguno es fuente de eco? */
export function onDiscover(game, key) {
  for (const [re, msg] of ECO_SOURCES) if (re.test(key)) return gainEco(game, key, msg);
  return false;
}

/* ---------------------------------------------------------- familia del arma */

export function familyKey(p) {
  if (!p) return 'puños';
  if (p.weapon === 'bow') return 'arco';
  if (p.weapon === 'spear') return defOf(p.spearId)?.family || 'lanza';
  if (p.weapon === 'machete') return defOf(p.bladeId)?.family || 'machete';
  return 'puños';
}
/** Bastón arcano en la mano (bonus de los misterios). */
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
  if (!c || !MASTERY_FAMILIES[fam] || !(n > 0)) return;
  const before = masteryGrade(c.mastery[fam] || 0);
  c.mastery[fam] = Math.round(((c.mastery[fam] || 0) + n) * 10) / 10;
  const after = masteryGrade(c.mastery[fam]);
  if (after > before) {
    game.toast?.(`⚔ Dominio de ${MASTERY_FAMILIES[fam].toLowerCase()}: grado ${after}`, 2.2);
    applyMastery(p);
    autoLearn(game);
  }
}
function applyMastery(p) {
  const fam = familyKey(p), g = masteryGrade(p.cls?.mastery?.[fam] || 0), M = PROG.mastery.perGrade;
  if (!g) removeMod(p, 'dominio');
  else addMod(p, 'dominio', fam === 'arco' ? { bowDmg: 1 + M.dmg * g, drawSpeed: 1 + M.speed * g } : { dmg: 1 + M.dmg * g, atkSpeed: 1 + M.speed * g });
  p._domFam = fam;
  // escudo: guardia más firme y barata con el escudo puesto
  const gs = p.shieldId ? masteryGrade(p.cls?.mastery?.escudo || 0) : 0;
  if (gs) addMod(p, 'domEsc', { guardBlock: 1 + M.guard * gs, guardCost: 1 - M.guard * gs });
  else removeMod(p, 'domEsc');
  p._domSh = p.shieldId || null;
}

/** Golpe que llega a una criatura de verdad (no muñecos, no muertas): dominio limitado por criatura. */
export function onDamage(game, gr, dmg, killed, opts) {
  const p = game.player, c = p?.cls;
  if (!c || !gr || gr.dummy) return;
  const fam = opts?.spell ? 'magia' : familyKey(p);
  const M = PROG.mastery;
  const n = (gr._domHits || 0);
  if (n < M.hitsPerFoe && dmg > 0) { gr._domHits = n + 1; gainMastery(game, fam, M.perHit); }
  if (killed) {
    gainMastery(game, fam, M.perKill);
    const ks = bonus(p, 'killStam');
    if (ks > 0) p.stamina = Math.min(p.maxStamina || 100, p.stamina + ks);
    const km = bonus(p, 'killMana');
    if (km > 0 && p.maxMana > 0) p.mana = Math.min(p.maxMana, (p.mana || 0) + km);
    if (gr.alpha) onDiscover(game, 'alpha_' + (gr.variant || gr.kind || 'x'));
    if (gr.bossId) onDiscover(game, 'boss_' + gr.bossId);
  }
  // Furia: cada golpe cura un poco
  if (p.fx?.some((e) => e.id === 'furia' && e.t > 0) && dmg > 0) p.health = Math.min(p.maxHealth, p.health + dmg * 0.06);
}
/** Parada o bloqueo con escudo de un ataque de una criatura de verdad. */
export function onBlock(game, src, parry) {
  const p = game.player, c = p?.cls;
  if (!c || !src || src.dummy || !p.shieldId || src.x === undefined) return;
  const n = src._domBlk || 0;
  if (n >= PROG.mastery.blocksPerFoe) return;
  src._domBlk = n + 1;
  gainMastery(game, 'escudo', PROG.mastery.perBlock * (parry ? 1.5 : 1));
}

/* ---------------------------------------------------------- experiencia */

/** XP de una baja según la diferencia de nivel: no se puede subir matando lo flojo. */
export function killXpFactor(p, gr) {
  const d = (p?.level || 1) - (gr?.level || 1);
  if (d <= 4) return 1;
  return Math.max(0.1, 1 - 0.15 * (d - 4));
}

/* ---------------------------------------------------------- aplicar */

/** Recalcula todo lo derivado de la progresión: fuentes del kit, vida, aguante, carga, eco. */
export function apply(game) {
  const p = game.player;
  if (!p) return;
  const c = ensureCls(p);
  for (const s of ['attr', 'innato', 'afin', 'spec', 'pas', 'dominio', 'domEsc', 'bers']) removeMod(p, s);
  p.clsHp = 0; p.clsStam = 0;
  // atributos (rendimientos decrecientes, con suelos y techos)
  const k = {}, add = {};
  let mana = 0, carry = 0;
  for (const id of ATTR_IDS) {
    const e = attrEff(c.attrs[id]);
    for (const [key, per, , type] of ATTRS[id].per) {
      if (type === 'flat') {
        if (key === 'hp') p.clsHp += per * e; else if (key === 'stam') p.clsStam += per * e;
        else if (key === 'mana') mana += per * e; else if (key === 'carry') carry += per * e;
      } else if (type === 'add') add[key] = (add[key] || 0) + per * e;
      else k[key] = Math.min(ATTR_CAPS[key] || 10, Math.max(ATTR_FLOORS[key] || 0.5, (k[key] ?? 1) * (1 + per * e)));
    }
  }
  addMod(p, 'attr', k, 0, add);
  // pasivas aprendidas (con topes)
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
  applyMastery(p);
  // carga: la Fuerza retrasa la penalización por peso (src/gearcalc.js armorMods)
  const cb = Math.round(carry * 10) / 10;
  if (cb !== p.carryBonus) { p.carryBonus = cb; game.syncGear?.(true); }
  // eco (el recurso de los misterios): sólo desde el primer eco
  if (c.ecos > 0) {
    p.maxMana = Math.round((PROG.manaBase + mana) * mod(p, 'manaMax'));
    if (!(p.mana >= 0)) p.mana = p.maxMana;
    p.mana = Math.min(p.mana, p.maxMana);
  } else { p.maxMana = 0; p.mana = 0; }
  refreshPlayerStats(game);
}

/* ---------------------------------------------------------- cada frame */

export function tick(game, dt) {
  const p = game.player, c = p?.cls;
  if (!c) return;
  // cambio de arma o de escudo: dominio
  if (familyKey(p) !== p._domFam || (p.shieldId || null) !== p._domSh) applyMastery(p);
  // eco
  if (p.maxMana > 0) {
    if (p.manaPause > 0) p.manaPause -= dt;
    else if (p.mana < p.maxMana) {
      const ar = arcaneOf(p);
      p.mana = Math.min(p.maxMana, p.mana + 3.2 * mod(p, 'manaRegen') * (ar?.mana || 1) * (p.resting ? 2 : 1) * dt);
    }
  }
}

/** Fachada que usan el combate y la progresión (game.cls). */
export function api(game) {
  return {
    onDamage: (gr, dmg, killed, opts) => onDamage(game, gr, dmg, killed, opts),
    onBlock: (src, parry) => onBlock(game, src, parry),
    onDiscover: (key) => onDiscover(game, key),
    eco: (src, msg) => gainEco(game, src, msg),
    tick: (dt) => tick(game, dt),
    onLevel: (L) => onLevel(game, L),
  };
}

/* ---------------------------------------------------------- estadísticas finales (UI) */

/** Lo que el jugador ve: cómo el nivel, el equipo, los atributos y el dominio dan la cifra final. */
export function finalStats(game) {
  const p = game.player;
  const pct = (v) => Math.round((v - 1) * 100);
  return {
    level: p.level || 1, maxHealth: p.maxHealth, maxStamina: Math.round(p.maxStamina), maxMana: p.maxMana || 0,
    dmg: pct((p.lvlDmg || 1) * mod(p, 'dmg')), bowDmg: pct((p.lvlDmg || 1) * mod(p, 'bowDmg')), spell: pct((p.lvlDmg || 1) * mod(p, 'spellDmg') * (arcaneOf(p)?.spell || 1)),
    atkSpeed: pct(mod(p, 'atkSpeed')), drawSpeed: pct(mod(p, 'drawSpeed')), crit: Math.round(bonus(p, 'crit') * 1000) / 10,
    taken: pct(mod(p, 'dmgTaken')), dodgeCost: pct(mod(p, 'dodgeCost')), guardCost: pct(mod(p, 'guardCost')),
    moveSpeed: pct(mod(p, 'moveSpeed')), carry: 7 + (p.carryBonus || 0), kg: p.gearMods?.kg || 0,
    armor: Math.round(armorReduction(p) * 100),
  };
}
