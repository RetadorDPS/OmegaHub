/* =============================================================
   Maze Runner — Botín de equipo (M6A §12, §15)

   rollLoot(game, source, ctx) decide si una fuente da una pieza de equipo,
   cuál y de qué rareza, y la entrega (src/inventory.js give: si el hueco
   está vacío se equipa; si no, a la reserva). Devuelve el texto para el
   aviso, o ''.

   Fuentes (ctx: tier 1..5, biome, rng?, z…):
     cache    alijo de una cámara (poco)
     vault    cámara del tesoro (siempre; el guardián ya está abatido)
     chest    cofre de las Ruinas Exteriores
     remains  restos de un corredor (Caídos, restos del exterior o de parkour)
     pk       alijo en lo alto o tras un paso bajo (parkour)
     kill     criatura abatida (sólo Brutos, élites y guardianes dan equipo)
     crate    caja sellada de CRUEL

   Reglas centralizadas (nada de multiplicadores sueltos por el código):
     · rareza: tabla por fuente, desplazada por el nivel de la fuente y por
       progression.lootChance de la dificultad (src/data/difficulty.js);
       Fácil no da legendarias; el mítico sólo existe en Pesadilla.
     · las armas únicas tienen su sitio (data/items.js unique.where) y sólo
       caen una vez por partida (p.gear.uniq).
     · las piezas exclusivas de una dificultad llevan `only` y se deshacen
       fuera de ella (inventory.sanitizeInstances).
   ============================================================= */

import { WEAPON_DEFS, RARITIES, RARITY_ORDER, UNIQUE_IDS, FAMILIES } from './data/items.js';
import { ARMOR } from './camp.js';
import { makeInstance, give, ensureGear, defOf } from './inventory.js';
import { diffDef } from './data/difficulty.js';
import { stageAt } from './data/territory.js';

// probabilidad de que la fuente dé equipo, y pesos de rareza (común → legendaria)
export const SOURCES = {
  cache:   { chance: 0.15, w: [62, 27, 9, 2, 0] },
  vault:   { chance: 1.0,  w: [26, 36, 26, 10, 2] },
  chest:   { chance: 0.3,  w: [50, 31, 14, 4, 1] },
  remains: { chance: 0.22, w: [56, 29, 12, 3, 0] },
  pk:      { chance: 0.32, w: [42, 32, 19, 6, 1] },
  kill:    { chance: 0.3,  w: [22, 36, 28, 12, 2] },
  crate:   { chance: 0.45, w: [0, 30, 45, 22, 3] },
  beast:   { chance: 0.05, w: [58, 29, 10, 3, 0] },   // M6B-1: especies (× loot.gear de la especie)
};
// por dificultad: rareza máxima y probabilidad del mítico (sólo Pesadilla)
const DIFF_RULES = {
  facil: { maxRar: 'epico', mythic: 0 },
  normal: { maxRar: 'legendario', mythic: 0 },
  dificil: { maxRar: 'legendario', mythic: 0 },
  pesadilla: { maxRar: 'mitico', mythic: 0.025 },
};

/** M6B-2: rareza máxima de la dificultad de la partida (recompensas garantizadas). */
export function maxRarFor(game) { return (DIFF_RULES[game?.difficulty] || DIFF_RULES.normal).maxRar; }

const rnd = (rng) => (rng ? (rng.next ? rng.next() : rng()) : Math.random());

/** M6B-1 (§26): en los ocho primeros sectores, «principalmente equipo básico»:
    nada por encima de raro y lo común pesa mucho más. */
export const BASIC_MAX_RAR = 'raro';

/** Rareza al azar para una fuente, su nivel y la dificultad. */
export function rollRarity(game, source, tier = 1, rng = null, basic = false, stageMax = null) {
  const S = SOURCES[source] || SOURCES.cache;
  const D = diffDef(game.difficulty);
  const rule = DIFF_RULES[game.difficulty] || DIFF_RULES.normal;
  const lc = D.progression?.lootChance || 1;
  // M6B-2: la etapa territorial (src/data/territory.js) también pone techo
  const cap = stageMax ? RARITY_ORDER.indexOf(stageMax) : basic ? RARITY_ORDER.indexOf(BASIC_MAX_RAR) : 99;
  const maxI = Math.min(RARITY_ORDER.indexOf(rule.maxRar), cap < 0 ? 99 : cap);
  // cada nivel de la fuente y el botín de la dificultad empujan hacia arriba
  const w = S.w.map((x, i) => (i > maxI ? 0 : x * Math.pow(lc, i) * Math.pow(1 + 0.18 * (tier - 1), i) * (basic && i > 0 ? Math.pow(0.35, i) : 1)));
  if (!basic && cap >= 4 && rule.mythic && (source === 'vault' || source === 'kill' || source === 'crate') && rnd(rng) < rule.mythic * tier / 5) return 'mitico';   // como mucho 2,5 % (fuente de nivel 5)
  let t = rnd(rng) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0) return RARITY_ORDER[i]; }
  return 'comun';
}

/** Definiciones candidatas (no únicas) de un nivel, para un tipo de fuente. */
function candidates(game, tier, ctx) {
  let lo = Math.max(1, tier - 1), hi = ctx.basic ? Math.min(2, tier) : Math.min(5, tier + 1);   // M6B-1: básico, niveles 1–2
  if (ctx.lo) lo = Math.max(lo, ctx.lo - 1);   // M6B-2: la etapa territorial acota el nivel de las piezas
  if (ctx.hi) hi = Math.min(hi, ctx.hi);
  const out = [], relics = [];
  const expedition = !ctx.basic && !ctx.to && !ctx.crew &&
    (ctx.guardian || ctx.elite || ctx.source === 'vault' || ctx.source === 'pk');
  for (const d of Object.values(WEAPON_DEFS)) {
    if (d.unique || d.only || d.tier < lo || d.tier > hi) continue;
    if (expedition && d.reward === 'tripo' && d.tripo02) relics.push(d.id);
    if (d.reward) continue;   // M6B-2: las recompensas de guardián no salen al azar
    // lo antiguo aparece en ruinas y fortalezas; lo improvisado, en restos
    let w = 1;
    if (d.cat === 'antigua') w = ['ruinas', 'fortaleza'].includes(ctx.biome) || ctx.source === 'vault' ? 2 : 0.4;
    if (d.cat === 'improvisada') w = ctx.source === 'remains' || ctx.source === 'cache' ? 1.6 : 0.5;
    if (d.cat === 'excepcional') w = 0.5;
    const slot = FAMILIES[d.family]?.slot;
    if (slot === 'bow' && !game.player.weapons?.includes('bow')) w *= 0.5;
    out.push([d.id, w]);
  }
  for (const [id, a] of Object.entries(ARMOR)) {
    if (a.reward) continue;   // M6B-2: la armadura del Custodio sólo es recompensa
    const t = defOf(id)?.tier || 1;
    if (t < lo || t > hi) continue;
    out.push([id, 0.8]);
  }
  // Una de cada cuatro tiradas de equipo normal aptas, en promedio. Sin
  // tiradas extra, sin tocar las únicas ni las reglas de rareza de la zona.
  if (relics.length && out.length) {
    const weight = out.reduce((sum, pair) => sum + pair[1], 0) / (3 * relics.length);
    for (const id of relics) out.push([id, weight]);
  }
  return out;
}

function pickWeighted(list, rng) {
  let t = rnd(rng) * list.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of list) { t -= w; if (t <= 0) return id; }
  return list[list.length - 1]?.[0] || null;
}

/** ¿Hay un arma única que corresponda a esta fuente ahora? */
export function uniqueFor(game, source, ctx = {}) {
  const g = ensureGear(game.player);
  for (const id of UNIQUE_IDS) {
    const d = WEAPON_DEFS[id], W = d.unique.where;
    if (g.uniq[id] || W.source !== source) continue;
    if (d.only && d.only !== game.difficulty) continue;
    if (W.biomes && !W.biomes.includes(ctx.biome)) continue;
    if (W.minTier && (ctx.tier || 1) < W.minTier) continue;
    if (W.variant && ctx.variant !== W.variant) continue;
    if (W.elite && !ctx.elite) continue;
    if (W.minKills && (g.kills?.[W.variant] || 0) < W.minKills) continue;
    // M6B-2: la etapa territorial también manda (en los 8 primeros sectores nada pasa de raro).
    // Una única es una sola vez por partida: en lugar de rebajarla, espera a un sitio de su altura.
    if (ctx.maxRar) {
      const rmax = (DIFF_RULES[game.difficulty] || DIFF_RULES.normal).maxRar;
      const ur = Math.min(RARITY_ORDER.indexOf(d.unique.rar), RARITY_ORDER.indexOf(rmax));
      if (ur > RARITY_ORDER.indexOf(ctx.maxRar)) continue;
    }
    return id;
  }
  return null;
}
// probabilidad de que la única aparezca cuando la fuente cumple su condición
const UNIQUE_CHANCE = { vault: 0.4, guardian: 0.6, kill: 0.3, pk: 0.45, remains: 0.15 };

/** Texto corto con la rareza para los avisos. */
export function rarLabel(inst) {
  const R = RARITIES[inst.rar] || RARITIES.comun;
  const mark = { comun: '', poco_comun: '◇ ', raro: '◆ ', epico: '❖ ', legendario: '★ ', mitico: '✸ ' }[R.id];
  return `${mark}${defOf(inst.def)?.name || inst.def}${R.id === 'comun' ? '' : ` (${R.name.toLowerCase()})`}`;
}

/**
 * Tira el botín de equipo de una fuente. Devuelve el texto para el aviso
 * ('' si no hubo nada). force: siempre da algo (cámaras, guardianes).
 */
export function rollLoot(game, source, ctx = {}) {
  const p = game.player; if (!p) return '';
  const g = ensureGear(p);
  const rng = ctx.rng || null, tier = Math.max(1, Math.min(5, ctx.tier || 1));
  const src = ctx.guardian ? 'guardian' : source;
  // 1) ¿un arma única?
  const uid = uniqueFor(game, src, ctx);
  if (uid && rnd(rng) < (UNIQUE_CHANCE[src] ?? 0.3)) {
    // M6B-2: la regla de la dificultad manda también sobre las únicas (Fácil: como mucho épico; el rasgo se conserva)
    const urar = WEAPON_DEFS[uid].unique.rar, rmax = (DIFF_RULES[game.difficulty] || DIFF_RULES.normal).maxRar;
    const inst = makeInstance(p, uid, { from: src, mode: game.difficulty, rng, ...(RARITY_ORDER.indexOf(urar) > RARITY_ORDER.indexOf(rmax) ? { rar: rmax } : {}) });
    if (ctx.to) { if (!ctx.to(inst)) return ''; g.uniq[uid] = 1; } else give(game, inst);   // M6B-1: botín de un compañero (va a su bolsa)
    const R = RARITIES[inst.rar];
    game.audio?.code?.();
    game.progress?.addDiary?.(`${R.id === 'mitico' ? '✸' : '★'} ${defOf(uid).name}: ${WEAPON_DEFS[uid].desc}`);
    if (!ctx.to) game.progress?.discover?.('unique_' + uid, `${R.id === 'mitico' ? '✸' : '★'} Arma única: ${defOf(uid).name}. ${WEAPON_DEFS[uid].unique.traitDesc}.`, 60);
    if (!ctx.to) game.slowMo = Math.max(game.slowMo || 0, 0.6);
    return rarLabel(inst);
  }
  // 2) ¿equipo normal?
  const S = SOURCES[source] || SOURCES.cache;
  if (!ctx.force && rnd(rng) > S.chance * (ctx.chanceMul ?? 1)) return '';
  const id = pickWeighted(candidates(game, tier, { ...ctx, source }), rng);
  if (!id) return '';
  const rar = rollRarity(game, source, tier, rng, !!ctx.basic, ctx.maxRar || null);
  const inst = makeInstance(p, id, { rar, from: source, mode: game.difficulty, rng });
  if (!inst) return '';
  if (ctx.to) { if (!ctx.to(inst)) return ''; } else give(game, inst);
  // C0: el botín de un compañero (ctx.to) no cuenta como hallazgo tuyo (antes daba +10 de experiencia al jugador)
  if (!ctx.to && RARITIES[rar].order >= 3) { game.audio?.code?.(); game.progress?.addDiary?.(`❖ Equipo ${RARITIES[rar].name.toLowerCase()}: ${defOf(id).name}.`); }
  if (!ctx.to && RARITIES[rar].order >= 1) game.progress?.discover?.('rar1', '◇ Equipo poco común: lo verás en la mochila, en la sección Equipo. Compáralo con lo que llevas.', 10);
  return rarLabel(inst);
}

/** M6B-2: lo mismo, pero el nivel, el techo de rareza y el «básico» salen de
    la etapa territorial del punto (src/data/territory.js). bonus: niveles extra
    de la fuente (élite +1, guardián +2…). */
export function rollLootAt(game, source, floor, x, y, ctx = {}) {
  const st = stageAt(game, floor, x, y);
  const tier = Math.max(st.lo, Math.min(5, st.tier + (ctx.bonus || 0)));
  // §4: la primera mejora no puede tardar horas. Hasta la primera pieza de equipo
  // encontrada en el mundo, la cuarta ocasión sin nada la garantiza (una vez por partida).
  const G = game.player ? ensureGear(game.player) : null;
  const pity = G && !G.firstGear && (G.dry | 0) >= FIRST_GEAR_AFTER;
  const out = rollLoot(game, source, { biome: st.biome || ctx.biome, ...ctx, ...(pity ? { force: true } : {}), tier, lo: st.lo, hi: Math.min(5, st.hi + (ctx.bonus > 0 ? 1 : 0)), maxRar: ctx.maxRar || st.maxRar, basic: ctx.basic ?? st.basic });
  if (G && !G.firstGear && !ctx.crew) { if (out) { G.firstGear = 1; delete G.dry; } else G.dry = (G.dry | 0) + 1; }
  return out;
}
/** Ocasiones sin equipo antes de garantizar la primera pieza de la partida. */
export const FIRST_GEAR_AFTER = 3;

/** Lleva la cuenta de criaturas abatidas por tipo (armas ligadas a criaturas). */
export function countKill(game, gr) {
  const g = ensureGear(game.player);
  if (!g.kills) g.kills = {};
  const k = gr?.spec || gr?.variant || 'comun';   // M6B-1: las especies cuentan aparte
  g.kills[k] = (g.kills[k] || 0) + 1;
}

/** Nivel de botín de una fuente sin nivel propio (restos sueltos): sale del nivel del corredor. */
export function lootTier(p) { return Math.max(1, Math.min(4, 1 + Math.floor(((p?.level) || 1) / 4))); }
