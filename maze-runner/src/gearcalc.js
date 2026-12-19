/* =============================================================
   Maze Runner — Calculadora central de estadísticas del equipo (M6A §11)

   Todo lo que el equipo cambia sale de aquí (y sólo de aquí):
     weaponStats(p, slot)  arma de un hueco: daño, velocidad, alcance,
                           crítico, penetración, aguante, aturdimiento…
     armorReduction(p)     protección total (tope 70 %, como siempre)
     armorMods(p)          peso: velocidad, aguante, esquiva, ruido, aplomo
     shieldStats(p)        bloqueo del escudo (si se puede usar)

   Con rareza común, sin afijos y durabilidad completa, los números son
   EXACTAMENTE los de antes de la M6A (combat.bladeStats y
   camp.armorReduction de la v15–M5B), así que el equilibrio no cambia.

   Topes (no se apilan multiplicadores sin límite):
     daño ≤ ×2 sobre la base del arma · velocidad 0,6–1,6 · crítico ≤ 35 %
     penetración ≤ 60 % · aguante ≥ ×0,5 · protección ≤ 70 %
   Atributos preparados para el futuro (sin efecto aún): resistencias
   elementales (veneno, ácido) — se documentan en INFORME_M6A.
   ============================================================= */

import { WEAPON_DEFS, FAMILIES, RARITIES, AFFIXES, armorWeight, oneHanded } from './data/items.js';
import { ARMOR } from './camp.js';
import { dmgMul, armorMul } from './variants.js';
import { DEFAULT_BLADE, BLADE_BASE_DMG } from './gearstats.js';
import { UPGRADE } from './data/recipes.js';

/** M6B-2 §29: bono de las mejoras de la forja (+1…+5, tope por rareza). Va
    DENTRO de los topes de siempre: no se apila sin límite. */
function upg(inst, stat) {
  const n = Math.min(inst?.upg | 0, UPGRADE.max[inst?.rar] ?? 1);
  return n > 0 ? (UPGRADE.per[stat] || 0) * n : 0;
}

export const CAPS = { dmg: 2, speedMin: 0.6, speedMax: 1.6, crit: 0.35, pen: 0.6, stamina: 0.5, red: 0.7 };
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

/** Multiplicador por desgaste: rota ×0,6 (armas) / ×0,4 (armadura); muy gastada ×0,9. */
export function wearMul(inst, broken = 0.6) {
  if (!inst || !(inst.durMax > 0)) return 1;
  if (inst.dur <= 0) return broken;
  return inst.dur / inst.durMax < 0.25 ? 0.9 : 1;
}

function affSum(inst, key) {
  let s = 0;
  for (const a of inst?.aff || []) s += AFFIXES[a]?.[key] || 0;
  return s;
}
function traitOf(id) { return WEAPON_DEFS[id]?.unique?.trait || null; }

const DEFAULT_OF = { blade: DEFAULT_BLADE, spear: 'lanza_tosca', bow: 'arco_rama' };
function equippedId(p, slot) {
  if (slot === 'blade') return p.bladeId || DEFAULT_BLADE;
  if (slot === 'spear') return p.spearId || 'lanza_tosca';
  if (slot === 'bow') return p.bowId || null;
  if (slot === 'shield') return p.shieldId || null;
  return null;
}

/**
 * Estadísticas del arma de un hueco ('blade' | 'spear').
 * dmg / speed / reach son RELATIVOS al juego de golpes de su familia
 * (combat.MOVES[familia.moves]); el resto, absolutos.
 */
export function weaponStats(p, slot = 'blade') {
  const id = equippedId(p, slot) || DEFAULT_OF[slot];
  const d = WEAPON_DEFS[id] || WEAPON_DEFS[DEFAULT_OF[slot]];
  const fam = FAMILIES[d?.family] || FAMILIES.machete;
  const inst = p.gear?.on?.[slot];
  const R = RARITIES[inst?.rar] || RARITIES.comun;
  // M6B-2: rasgos de la única + propiedades propias del arma (d.props), sumados
  const T = { ...(d?.props || {}) };
  for (const [k, v] of Object.entries(traitOf(id) || {})) T[k] = (typeof v === 'number' && typeof T[k] === 'number') ? T[k] + v : v;
  const s = d?.stats || { dmg: 36, speed: 1.15, reach: 2.35 };
  // base: como siempre (Machete del Área = 1) — la lanza, relativa a la tosca
  const base = slot === 'spear' ? s.dmg / 42 : s.dmg / BLADE_BASE_DMG;
  const vari = slot === 'blade' ? dmgMul(p, 'blade', p.runDiff) : 1;
  const extra = cl(R.mul * (1 + affSum(inst, 'dmg') + upg(inst, 'dmg')) * vari, 0, CAPS.dmg);
  const dmg = base * extra * wearMul(inst);
  const speed = cl((s.speed / (fam.refSpeed || 1)) * (1 + affSum(inst, 'speed')), CAPS.speedMin, CAPS.speedMax);
  const reach = slot === 'spear' ? s.reach : s.reach / (fam.refReach || 2.35);
  return {
    id, family: d?.family || 'machete', fam, moves: d?.moves || fam.moves || 'machete',
    dmg, speed, reach,
    crit: cl((fam.crit || 0) + affSum(inst, 'crit') + (T.crit || 0), 0, CAPS.crit),
    critMul: fam.critMul || 1.5,
    pen: cl((fam.pen || 0) + affSum(inst, 'pen') + (T.pen || 0), 0, CAPS.pen),
    crack: T.crack || fam.crack || 1,
    stamina: Math.max(CAPS.stamina, (fam.stamina || 1) * (1 + affSum(inst, 'stamina'))),
    stagger: 1 + affSum(inst, 'stagger') + (T.stagger || 0),
    back: (fam.back || 1.5) + (T.back || 0),
    finisher: 1 + (T.finisher || 0),
    narrow: T.narrow ?? fam.narrow ?? 1,
    noise: Math.max(0.2, (fam.noise || 1) + (T.noise || 0)),
    rar: inst?.rar || 'comun', broken: !!inst && inst.dur <= 0,
    bleed: cl(T.bleed || 0, 0, 0.6), burn: cl(T.burn || 0, 0, 0.6),   // M6B-2: probabilidad por golpe
  };
}

/** Compatibilidad: la forma que devolvía combat.bladeStats. */
export function bladeMuls(p) { const w = weaponStats(p, 'blade'); return { dmg: w.dmg, speed: w.speed, reach: w.reach }; }

/** Arco: multiplicadores sobre lo que da combat.bowStats. */
export function bowMods(p) {
  const inst = p.gear?.on?.bow;
  const R = RARITIES[inst?.rar] || RARITIES.comun;
  const T = traitOf(p.bowId) || {};
  const fam = FAMILIES[WEAPON_DEFS[p.bowId]?.family] || FAMILIES.arco;
  return {
    dmg: cl(R.mul * (1 + affSum(inst, 'dmg') + upg(inst, 'dmg')), 0, CAPS.dmg) * wearMul(inst),
    draw: Math.max(0.6, 1 + affSum(inst, 'draw')),
    crit: cl((fam.crit || 0) + affSum(inst, 'crit') + (T.crit || 0), 0, CAPS.crit), critMul: fam.critMul || 1.6,
    pen: cl((fam.pen || 0) + (T.pen || 0), 0, CAPS.pen),
    assist: 1 + (T.assist || 0),
  };
}

/** Protección de una pieza de armadura equipada (con rareza, afijos, variante y desgaste). */
export function pieceReduction(p, slot) {
  const id = p.armor?.[slot];
  const a = id && ARMOR[id];
  if (!a) return 0;
  const inst = p.gear?.on?.[slot];
  const R = RARITIES[inst?.rar] || RARITIES.comun;
  return a.red * R.mul * (1 + affSum(inst, 'red') + upg(inst, 'red')) * armorMul(p, slot, p.runDiff) * wearMul(inst, 0.4);
}

/** Reducción total de daño de lo que lleva puesto (tope 70 %). */
export function armorReduction(p) {
  let r = 0;
  for (const slot of Object.keys(p.armor || {})) r += pieceReduction(p, slot);
  if (p.upgrades?.rivets) r += 0.05; // v17: remaches de la forja de Brann
  r *= p.dMods?.armor ?? 1;          // E2: dificultad y penalizaciones
  return Math.min(CAPS.red, r);
}

/** Peso de una pieza puesta (kg), con el afijo «ligera». */
export function pieceWeight(p, slot) {
  const id = p.armor?.[slot];
  const a = id && ARMOR[id];
  if (!a) return 0;
  return armorWeight(id, a.design) * (1 + affSum(p.gear?.on?.[slot], 'weight'));
}

/**
 * Peso total y lo que supone (M6A §7). Hasta 7 kg no cuesta nada (la ropa
 * de serie y la ligera); a partir de ahí, poco a poco. La pesada da aplomo
 * (te empujan menos) y para más; la ligera, esquiva más barata.
 */
export function armorMods(p) {
  let kg = 0, heavy = 0, light = 0, noise = 0, poise = 0, regen = 0;
  for (const slot of Object.keys(p.armor || {})) {
    const w = pieceWeight(p, slot);
    if (!w) continue;
    kg += w;
    if (w > 3) heavy++; else if (w < 1.6) light++;
    const inst = p.gear?.on?.[slot];
    noise += (w > 3 ? 0.06 : w < 1.6 ? -0.02 : 0) + affSum(inst, 'noise');   // pesada +6 %, ligera −2 %; «silenciosa» −8 %
    poise += affSum(inst, 'poise');
    regen += affSum(inst, 'regen');
  }
  // el escudo también pesa
  const sh = p.shieldId && WEAPON_DEFS[p.shieldId];
  if (sh) kg += sh.weight || 0;
  const over = Math.max(0, kg - 7 - (p.carryBonus || 0));   // M12: la Fuerza deja cargar más sin penalización
  return {
    kg: Math.round(kg * 10) / 10, heavy, light,
    speed: cl(1 - over * 0.006, 0.9, 1),
    regen: cl((1 - over * 0.012) * (1 + regen), 0.8, 1.1),
    drain: cl(1 + over * 0.01, 1, 1.15),
    dodge: kg > 0 && kg <= 6.5 && heavy === 0 ? 0.88 : cl(1 + Math.max(0, kg - 10) * 0.02, 1, 1.3),
    noise: cl(1 + noise, 0.75, 1.4),   // radio en el que te oyen (src/entities.js)
    poise: cl(heavy * 0.07 + poise, 0, 0.4),
  };
}

/** Escudo utilizable ahora (con un arma de una mano en la mano, o con los puños). */
export function shieldStats(p) {
  const id = p.shieldId;
  const d = id && WEAPON_DEFS[id];
  if (!d) return null;
  const usable = p.weapon === 'fists' || (p.weapon === 'machete' && oneHanded(p.bladeId));
  const inst = p.gear?.on?.shield;
  const R = RARITIES[inst?.rar] || RARITIES.comun;
  const T = traitOf(id) || {};
  return {
    id, usable,
    block: cl((d.stats.block || 0.5) * (1 + (R.mul - 1) * 0.6) + affSum(inst, 'block'), 0, 0.85) * wearMul(inst, 0.5),
    cost: Math.max(0.2, (d.stats.cost || 0.6) * (1 + (T.blockCost || 0))),
  };
}


/* ---------------------------------------------------------- comparación (M6A §14)
   Filas de estadísticas de un ejemplar tal como rendiría si lo llevaras
   puesto, para compararlo con lo que llevas en ese hueco. */
const ARMOR_SLOTS_SET = new Set(['head', 'torso', 'arms', 'hands', 'legs', 'feet']);
function withInst(p, slot, inst) {
  const q = { ...p, gear: { ...(p.gear || {}), on: { ...(p.gear?.on || {}) } }, armor: { ...(p.armor || {}) }, gearVar: { ...(p.gearVar || {}) } };
  if (inst) q.gear.on[slot] = inst; else delete q.gear.on[slot];
  const id = inst?.def || null;
  if (slot === 'blade') q.bladeId = id; else if (slot === 'spear') q.spearId = id; else if (slot === 'bow') q.bowId = id;
  else if (slot === 'shield') q.shieldId = id; else if (ARMOR_SLOTS_SET.has(slot)) q.armor[slot] = id;
  const vs = slot === 'spear' || slot === 'shield' ? null : slot;
  if (vs) { if (inst?.var && inst.var.base === id) q.gearVar[vs] = inst.var; else if (q.gearVar[vs]?.base !== id) delete q.gearVar[vs]; }
  return q;
}
const pct = (v) => `${Math.round(v * 100)} %`;
const num1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Filas [{k, v (número), t (texto), hi (true = más es mejor)}] de un ejemplar en su hueco. */
export function statRows(p, slot, inst) {
  if (!inst) return [];
  const q = withInst(p, slot, inst);
  const rows = [];
  const dur = { k: 'Durabilidad', v: inst.durMax ? inst.dur / inst.durMax : 1, t: `${Math.ceil(inst.dur)}/${inst.durMax}`, hi: true };
  if (slot === 'blade' || slot === 'spear') {
    const w = weaponStats(q, slot), base = slot === 'spear' ? 42 : BLADE_BASE_DMG;
    rows.push({ k: 'Daño', v: w.dmg * base, t: String(Math.round(w.dmg * base)), hi: true });
    rows.push({ k: 'Velocidad', v: w.speed * (w.fam.refSpeed || 1), t: num1(w.speed * (w.fam.refSpeed || 1)), hi: true });
    rows.push({ k: 'Alcance', v: w.reach * (slot === 'spear' ? 3.9 : (w.fam.refReach || 2.35)), t: num1(w.reach * (slot === 'spear' ? 3.9 : (w.fam.refReach || 2.35))) + ' m', hi: true });
    rows.push({ k: 'Crítico', v: w.crit, t: pct(w.crit), hi: true });
    rows.push({ k: 'Penetración', v: w.pen, t: pct(w.pen), hi: true });
    rows.push({ k: 'Aguante/golpe', v: w.stamina, t: '×' + num1(w.stamina), hi: false });
  } else if (slot === 'bow') {
    const d = WEAPON_DEFS[inst.def]?.stats || {}, M = bowMods(q);
    rows.push({ k: 'Daño', v: (d.dmg || 0) * M.dmg * dmgMul(q, 'bow', q.runDiff), t: String(Math.round((d.dmg || 0) * M.dmg * dmgMul(q, 'bow', q.runDiff))), hi: true });
    rows.push({ k: 'Tensado', v: (d.drawTime || 1) * M.draw, t: num1((d.drawTime || 1) * M.draw) + ' s', hi: false });
    rows.push({ k: 'Alcance', v: d.range || 0, t: String(d.range || 0), hi: true });
    rows.push({ k: 'Crítico', v: M.crit, t: pct(M.crit), hi: true });
  } else if (slot === 'shield') {
    const S = shieldStats({ ...q, weapon: 'fists' });
    rows.push({ k: 'Bloqueo', v: S?.block || 0, t: pct(S?.block || 0), hi: true });
    rows.push({ k: 'Aguante/golpe', v: S?.cost || 0, t: '×' + num1(S?.cost || 0), hi: false });
    rows.push({ k: 'Peso', v: WEAPON_DEFS[inst.def]?.weight || 0, t: num1(WEAPON_DEFS[inst.def]?.weight || 0) + ' kg', hi: false });
  } else if (ARMOR_SLOTS_SET.has(slot)) {
    const r = pieceReduction(q, slot), kg = pieceWeight(q, slot);
    rows.push({ k: 'Protección', v: r, t: pct(r), hi: true });
    rows.push({ k: 'Peso', v: kg, t: `${num1(kg)} kg · ${kg < 1.6 ? 'ligera' : kg <= 3 ? 'media' : 'pesada'}`, hi: false });
  }
  rows.push(dur);
  return rows;
}
