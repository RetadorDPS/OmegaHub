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

export const DIFFICULTY = {
  facil: { id: 'facil', name: 'Fácil', icon: '🌿', desc: 'Grievers más lentos y blandos. 3 resurrecciones.',
    hp: 0.75, dmg: 0.6, speed: 0.92, sense: 0.85, revives: 3, xp: 0.85, stamRegen: 1.25 },
  normal: { id: 'normal', name: 'Normal', icon: '⚔', desc: 'Como en la película: la noche mata. 1 resurrección.',
    hp: 1, dmg: 1, speed: 1, sense: 1, revives: 1, xp: 1, stamRegen: 1 },
  dificil: { id: 'dificil', name: 'Difícil', icon: '☠', desc: 'Más vida, más daño, te oyen antes. 1 resurrección.',
    hp: 1.3, dmg: 1.35, speed: 1.05, sense: 1.15, revives: 1, xp: 1.3, stamRegen: 0.9 },
  pesadilla: { id: 'pesadilla', name: 'Pesadilla', icon: '🩸', desc: 'Un error y se acabó. Sin resurrecciones.',
    hp: 1.6, dmg: 1.8, speed: 1.1, sense: 1.3, revives: 0, xp: 1.6, stamRegen: 0.8 },
};
export const DIFF_ORDER = ['facil', 'normal', 'dificil', 'pesadilla'];
export const diffOf = (id) => DIFFICULTY[id] || DIFFICULTY.normal;

/* ---------------------------------------------------- niveles del corredor */

export const MAX_LEVEL = 30;
/** Experiencia total necesaria para alcanzar el nivel L (N1 = 0, N2 = 45,
    N3 ≈ 123, N5 ≈ 336, N10 ≈ 1090, N20 ≈ 3220). */
export function xpForLevel(L) {
  return L <= 1 ? 0 : Math.round(45 * Math.pow(L - 1, 1.45));
}
export function levelFromXp(xp) {
  let L = 1;
  while (L < MAX_LEVEL && xp >= xpForLevel(L + 1)) L++;
  return L;
}
/** Lo que da cada nivel (acumulado). */
export function levelStats(L) {
  const k = Math.max(0, L - 1);
  return {
    maxHealth: 100 + 7 * k,          // N10: 163
    // M4.1: resistencia con rendimientos decrecientes (src/locomotion.js):
    // N10 129 · N20 143 · N30 152 (antes 100 + 4 por nivel y, además, un
    // 2 % menos de gasto por nivel: a N30, 216 y −37 % → 44 s corriendo)
    maxStamina: staminaMax(L),
    dmg: 1 + 0.045 * k,              // N10: +40 % de daño
    regen: 1 + 0.05 * k,             // regeneración de vida
    stamEff: 1,                      // M4.1: el gasto ya no baja con el nivel
  };
}

/** Aplica el nivel al corredor (mantiene la proporción de vida; la
    resistencia ACTUAL no cambia: subir de nivel no te quita el cansancio). */
export function applyLevel(p, L) {
  const s = levelStats(L);
  const hk = p.maxHealth > 0 ? p.health / p.maxHealth : 1;
  const bonusHp = (p.upgrades && p.upgrades.tonic) ? 20 : 0;
  p.level = L;
  p.maxHealth = s.maxHealth + bonusHp;
  p.maxStamina = s.maxStamina;
  p.health = Math.min(p.maxHealth, Math.max(1, hk * p.maxHealth));
  p.stamina = Math.max(0, Math.min(p.maxStamina, p.stamina ?? p.maxStamina));
  p.lvlDmg = s.dmg; p.lvlRegen = s.regen; p.lvlStam = s.stamEff;
}

/* ---------------------------------------------------- Grievers con nivel */

/** Nivel de un Griever según dónde está y cuándo. */
export function grieverLevel(game, g) {
  const w = game.world;
  const cx = w.spawn ? w.spawn.x : w.W / 2, cy = w.spawn ? w.spawn.y : w.H / 2;
  const far = Math.min(1.5, Math.hypot(g.x - cx, g.y - cy) / (Math.max(w.W, w.H) * 0.5));
  let L = 1 + far * 7
    + (g.floor === FL.UNDER ? 3 : 0)
    + Math.min(8, (game.dayCount || 0) * 0.6)
    + (game.isNight ? 1 : 0)
    + (g.elite ? 4 : 0);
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
    xp: Math.round((16 + 7 * L) * D.xp),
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
  g.xpVal = Math.round(S.xp * V.xp * (g.elite ? 3 : 1));
  g.fled = false; g.fleeT = 0; g.enraged = false;
}
