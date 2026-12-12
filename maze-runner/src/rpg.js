/* =============================================================
   Maze Runner — Dificultad, niveles del corredor y fuerza de los
   Grievers (v15.2)

   · Dificultad elegida al empezar: multiplica vida, daño, velocidad y
     sentidos de los Grievers, la experiencia y las veces que puedes
     revivir.
   · Niveles: la experiencia (kills, noches, códigos, encargos…) sube de
     nivel; cada nivel da vida, resistencia, daño y regeneración.
   · Los Grievers tienen nivel: más lejos del Área, en el subsuelo, con
     el paso de los días y de noche, más duros. Un Griever de nivel alto
     es un combate largo que pide estrategia (esquivar, golpear por la
     espalda, rematarlo cuando huye herido…).
   ============================================================= */

import { FL } from './world.js';
import { staminaMax } from './locomotion.js';

import { DIFFICULTY_TABLE, DIFF_ORDER as ORDER, diffSummary } from './data/difficulty.js';

/* E2: la tabla vive en src/data/difficulty.js. Aquí se mantiene la forma
   antigua (hp, dmg, speed, sense, revives, xp, stamRegen, desc) para el
   código que ya la leía, derivada de la tabla: no hay dos fuentes. */
export const DIFFICULTY = Object.fromEntries(Object.values(DIFFICULTY_TABLE).map((D) => [D.id, {
  ...D, desc: `${D.tagline} ${diffSummary(D)}`,
  hp: D.enemy.hp, dmg: D.enemy.dmg, speed: D.enemy.speed, sense: D.enemy.sense,
  xp: D.progression.xpGain, stamRegen: D.player.staminaRegen,
  revives: D.death.permadeath ? 0 : Infinity,
}]));
export const DIFF_ORDER = ORDER;
export const diffOf = (id) => DIFFICULTY[id] || DIFFICULTY.normal;

/* ---------------------------------------------------- niveles del corredor */

export const MAX_LEVEL = 30;          // tope de nivel de las CRIATURAS (y referencia de la curva)
/* M7B: el corredor no tiene un tope artificial: más allá del 30 sigue
   subiendo con rendimientos decrecientes (cada nivel da menos). */
const PLAYER_LEVEL_GUARD = 400;
/** Experiencia total necesaria para alcanzar el nivel L (N1 = 0, N2 = 45,
    N3 ≈ 123, N5 ≈ 336, N10 ≈ 1090, N20 ≈ 3220). */
let XP_CURVE = 1; // E2: experiencia necesaria por nivel según la dificultad de la partida
export function setXpCurve(k) { XP_CURVE = Number.isFinite(k) && k > 0 ? k : 1; }
export function xpForLevel(L) {
  return L <= 1 ? 0 : Math.round(45 * XP_CURVE * Math.pow(L - 1, 1.45));
}
export function levelFromXp(xp) {
  let L = 1;
  while (L < PLAYER_LEVEL_GUARD && xp >= xpForLevel(L + 1)) L++;
  return L;
}
/** Lo que da cada nivel (acumulado). */
export function levelStats(L) {
  // M7B: hasta el 30, como siempre; después, cada nivel cuenta un 40 %
  const k0 = Math.max(0, L - 1), k = Math.min(k0, MAX_LEVEL - 1) + 0.4 * Math.max(0, k0 - (MAX_LEVEL - 1));
  return {
    maxHealth: 100 + 7 * k,          // N10: 163
    // M4.1: resistencia con rendimientos decrecientes (src/locomotion.js):
    // N10 129 · N20 143 · N30 152 (antes 100 + 4 por nivel y, además, un
    // 2 % menos de gasto por nivel: a N30, 216 y −37 % → 44 s corriendo)
    maxStamina: staminaMax(Math.min(L, MAX_LEVEL)) + 0.6 * Math.max(0, L - MAX_LEVEL),
    dmg: 1 + 0.045 * k,              // N10: +40 % de daño
    regen: 1 + 0.05 * k,             // regeneración de vida
    stamEff: 1,                      // M4.1: el gasto ya no baja con el nivel
  };
}

/** Aplica el nivel al corredor (mantiene la proporción de vida; la
    resistencia ACTUAL no cambia: subir de nivel no te quita el cansancio). */
export function applyLevel(p, L) {
  const s = levelStats(L);
  // E2: modificadores de la dificultad y de penalizaciones temporales
  // (p.dMods lo calcula src/rules.js → playerMods: dificultad × herida; no se guarda)
  const M = p.dMods || { maxHealth: 1, damage: 1, staminaMax: 1, healthRegen: 1 };
  const hk = p.maxHealth > 0 ? p.health / p.maxHealth : 1;
  const bonusHp = (p.upgrades && p.upgrades.tonic) ? 20 : 0;
  p.level = L;
  // M7B: Vitalidad y Resistencia de la clase (p.clsHp, p.clsStam: src/classes.js)
  p.maxHealth = Math.round((s.maxHealth + bonusHp + (p.clsHp || 0)) * M.maxHealth);
  p.maxStamina = (s.maxStamina + (p.clsStam || 0)) * M.staminaMax;
  p.health = Math.min(p.maxHealth, Math.max(1, hk * p.maxHealth));
  p.stamina = Math.max(0, Math.min(p.maxStamina, p.stamina ?? p.maxStamina));
  p.lvlDmg = s.dmg * M.damage; p.lvlRegen = s.regen * M.healthRegen; p.lvlStam = s.stamEff;
}

/* ---------------------------------------------------- Grievers con nivel */

/** Nivel de un Griever según dónde está y cuándo. */
export function grieverLevel(game, g) {
  const press = game.zonePressure?.(g) || 0; // E2: zonas por encima de tu nivel (Difícil, Pesadilla)
  const w = game.world;
  const cx = w.spawn ? w.spawn.x : w.W / 2, cy = w.spawn ? w.spawn.y : w.H / 2;
  // M3: la escala de distancia es la de la Región 1 (el mundo creció; los
  // niveles de siempre no cambian). En las Ruinas Exteriores manda el
  // peligro del sector: 1 = como el borde de la Región 1 … 5 = mucho más.
  const r1 = w.r1 || w;
  let far = Math.min(1.5, Math.hypot(g.x - cx, g.y - cy) / (Math.max(r1.W, r1.H) * 0.5));
  if (g.danger) far = 0.9 + g.danger * 0.22;
  let L = 1 + far * 7
    + (g.floor === FL.UNDER ? 3 : 0)
    + Math.min(8, (game.dayCount || 0) * 0.6)
    + (game.isNight ? 1 : 0)
    + (g.elite ? 4 : 0) + press;
  return Math.max(1, Math.min(MAX_LEVEL, Math.round(L)));
}

/** Vida/daño/velocidad de un Griever de nivel L con la dificultad D. */
export function grieverStats(L, D) {
  const k = L - 1;
  return {
    hp: Math.round(190 * (1 + 0.16 * k) * D.hp),       // N1 190 · N5 312 · N10 464
    dmg: (1 + 0.08 * k) * D.dmg,
    speed: Math.min(1.16, 1 + 0.011 * k) * D.speed,
    sense: D.sense,
    // E2: valor propio del Griever; la dificultad lo vuelve a multiplicar al
    // ganarla (progression.xpGain). Antes se multiplicaba dos veces por D.xp.
    xp: Math.round((16 + 7 * L) * (D.enemy?.xpValue ?? 1)),
  };
}

/** Pone nivel y estadísticas a un Griever (al nacer o despertar). */
export function scaleGriever(game, g) {
  const D = diffOf(game.difficulty);
  const L = grieverLevel(game, g);
  const S = grieverStats(L, D);
  g.level = L;
  // v16: cada tipo (Acechador, Bruto, Escupidor) modifica la base
  const V = g.V || { hp: 1, dmg: 1, spd: 1, sense: 1, xp: 1 };
  g.maxHp = Math.round(S.hp * V.hp * (g.elite ? 2.2 : 1));
  g.hp = g.maxHp;
  g.dmgMul = S.dmg * V.dmg; g.spdMul = S.speed * V.spd; g.senseMul = S.sense * V.sense;
  g.xpVal = Math.round(S.xp * V.xp * (g.elite ? 3 * (D.progression?.bossReward || 1) : 1));
  // E2: defensa, ritmo de ataque y aguante al dolor de la dificultad
  const E = D.enemy || {};
  g.defMul = E.defense || 1; g.aggr = E.aggression || 1; g.resil = E.resilience || 1;
  g.fled = false; g.fleeT = 0; g.enraged = false;
}
