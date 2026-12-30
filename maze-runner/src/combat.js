/* =============================================================
   Maze Runner Mobile — Sistema de combate (v12)

   Cada arma tiene una cadena de golpes (combo). Cada golpe tiene tres
   fases como en los juegos de acción buenos:
     · preparación (windup): el arma se carga, se ve venir
     · impacto (active): el golpe sale rápido, aquí se aplica el daño
     · recuperación (recovery): el cuerpo vuelve; si pulsas atacar
       durante el golpe, se encadena el siguiente del combo
   Al acertar: micro-pausa (hitstop), sacudida de cámara, salpicadura de
   sangre y retroceso del Griever proporcional al golpe. El último golpe
   del combo es más lento pero derriba (aturdimiento largo).

   Arco: mantener ATACAR tensa la cuerda (más daño y alcance cuanto más
   tensa); al soltar sale la flecha con física real (caída por gravedad).
   Las flechas se clavan en muros y Grievers; las del suelo se recogen.

   Esquiva: impulso corto con invulnerabilidad al principio. Cuesta
   resistencia. Es la respuesta a la embestida telegrafiada del Griever.
   ============================================================= */

import { dmgMul } from './variants.js';
import { G_RADIUS, Flare } from './entities.js';
import { BOWS, ARROWS } from './gearstats.js';
import { handsBusy, isAir } from './moveset.js';
import { weaponStats, bowMods, shieldStats } from './gearcalc.js';
import { wear } from './inventory.js';
import { WEAPON_DEFS } from './data/items.js';
import { hitTypeOfMoves, familyOf, afterHit, alphaTitle } from './creatures.js';
import { gripFor } from './data/grips.js';
import { strikeOf, bladeAt, tipLength, strikeReach } from './strikes.js';
import { creatureBodyR } from './bodies.js';
import { ATTACKS } from './entities.js';
import { spaceWidth } from './rules.js';
import { mod, bonus, tickKit, hasEffect } from './combatkit.js';

// M6A: arcos únicos hechos sobre un diseño de siempre (Arco del Vigía…)
const WEAPON_BOWS = Object.fromEntries(Object.values(WEAPON_DEFS).filter((d) => d.bowBase).map((d) => [d.id, { base: d.bowBase, stats: d.stats }]));

/** v15: características del arco equipado (diseños del otro Claude).
    stats.dmg (35..70) → daño a tensión máxima ×1,5; drawTime; range → velocidad. */
/** v15: multiplicadores de la hoja equipada (el Machete del Área = ×1). */
// M6A: el cálculo vive en src/gearcalc.js (rareza, afijos, variante,
// desgaste y familia); esto queda por compatibilidad
export function bladeStats(p) {
  const w = weaponStats(p, 'blade');
  return { dmg: w.dmg, speed: w.speed, reach: w.reach };
}

/** M6A: estadísticas del arma del tipo que se empuña ('machete' | 'spear'), o null. */
export function heldStats(p, weapon = p.weapon) {
  return weapon === 'machete' ? weaponStats(p, 'blade') : weapon === 'spear' ? weaponStats(p, 'spear') : null;
}

/** M6A: juego de golpes del arma empuñada (las hojas, el de su familia). */
export function movesFor(p, weapon = p.weapon) {
  if (weapon === 'machete') return MOVES[weaponStats(p, 'blade').moves] || MOVES.machete;
  return MOVES[weapon] || MOVES.fists;
}

// M13-B.2: arcos del catálogo sin bowBase (los GLB de Tripo 02, registrados después de cargar este módulo):
// sus estadísticas salen de su ficha (WEAPON_DEFS) en lugar de las de un arco por defecto
function catalogBow(id) {
  if (WEAPON_BOWS[id] || BOWS[id]) return WEAPON_BOWS[id] || null;
  const d = WEAPON_DEFS[id];
  return d?.stats?.drawTime ? { stats: d.stats } : null;
}
export function bowStats(p) {
  const W = catalogBow(p.bowId);
  const d = BOWS[p.bowId] || (W && (BOWS[W.base] || W));
  if (!d) return { drawTime: BOW.drawTime, dmgMax: BOW.dmgMax, speedMax: BOW.speedMax };
  const st = W?.stats || d.stats, M = bowMods(p);
  return { drawTime: st.drawTime * M.draw, dmgMax: st.dmg * 1.5 * dmgMul(p, 'bow', p.runDiff) * M.dmg, speedMax: BOW.speedMax * Math.sqrt(st.range / 52), crit: M.crit, critMul: M.critMul, assist: M.assist };
}

export const MOVES = {
  fists: [
    { anim: 'jab', wind: 0.07, act: 0.08, rec: 0.2, dmg: 9, reach: 2.0, arc: 0.6, lunge: 0.25, stagger: 0.12, cost: 4 },
    { anim: 'cross', wind: 0.09, act: 0.08, rec: 0.24, dmg: 12, reach: 2.1, arc: 0.6, lunge: 0.35, stagger: 0.2, cost: 5 },
    { anim: 'hook', wind: 0.15, act: 0.1, rec: 0.36, dmg: 19, reach: 2.0, arc: 1.0, lunge: 0.3, stagger: 0.5, cost: 7 },
  ],
  machete: [
    { anim: 'slashR', wind: 0.13, act: 0.11, rec: 0.26, dmg: 30, reach: 2.8, arc: 1.15, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'rise', wind: 0.11, act: 0.11, rec: 0.28, dmg: 32, reach: 2.8, arc: 1.15, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'chop', wind: 0.24, act: 0.1, rec: 0.42, dmg: 55, reach: 2.9, arc: 0.6, lunge: 0.6, stagger: 0.75, cost: 11 },
  ],
  /* M6A: identidad por familia (data/items.js FAMILIES.moves). Mismas
     animaciones (nombres de actor3d/viewmodel), otro ritmo, alcance y arco. */
  // daga y cuchillo: rapidísima, corta, barata; remata con una puñalada
  daga: [
    { anim: 'slashR', wind: 0.08, act: 0.08, rec: 0.17, dmg: 26, reach: 1.95, arc: 0.95, lunge: 0.3, stagger: 0.1, cost: 4 },
    { anim: 'rise', wind: 0.07, act: 0.08, rec: 0.18, dmg: 26, reach: 1.95, arc: 0.95, lunge: 0.3, stagger: 0.1, cost: 4 },
    { anim: 'slashR', wind: 0.09, act: 0.08, rec: 0.2, dmg: 30, reach: 2.0, arc: 0.9, lunge: 0.35, stagger: 0.15, cost: 4 },
    { anim: 'thrust', wind: 0.12, act: 0.09, rec: 0.3, dmg: 44, reach: 2.1, arc: 0.4, lunge: 0.55, stagger: 0.4, cost: 6 },
  ],
  // espadas: equilibradas; el remate es una estocada con alcance
  espada: [
    { anim: 'slashR', wind: 0.12, act: 0.11, rec: 0.25, dmg: 31, reach: 2.6, arc: 1.1, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'rise', wind: 0.11, act: 0.11, rec: 0.27, dmg: 33, reach: 2.6, arc: 1.1, lunge: 0.4, stagger: 0.28, cost: 7 },
    { anim: 'thrust', wind: 0.18, act: 0.1, rec: 0.36, dmg: 52, reach: 3.0, arc: 0.45, lunge: 0.75, stagger: 0.65, cost: 10 },
  ],
  // espada pesada: barridos anchos y lentos, golpea a varios
  pesada: [
    { anim: 'sweep', wind: 0.28, act: 0.14, rec: 0.42, dmg: 40, reach: 2.9, arc: 1.5, lunge: 0.3, stagger: 0.55, cost: 11 },
    { anim: 'rise', wind: 0.24, act: 0.13, rec: 0.44, dmg: 42, reach: 2.9, arc: 1.3, lunge: 0.35, stagger: 0.6, cost: 11 },
    { anim: 'chop', wind: 0.38, act: 0.12, rec: 0.58, dmg: 72, reach: 3.0, arc: 0.7, lunge: 0.6, stagger: 1.2, cost: 15 },
  ],
  // hacha ligera: golpes secos, recuperación lenta, remate devastador
  hacha: [
    { anim: 'slashR', wind: 0.17, act: 0.1, rec: 0.36, dmg: 34, reach: 2.3, arc: 0.95, lunge: 0.4, stagger: 0.4, cost: 8 },
    { anim: 'chop', wind: 0.2, act: 0.1, rec: 0.42, dmg: 38, reach: 2.3, arc: 0.6, lunge: 0.45, stagger: 0.5, cost: 8 },
    { anim: 'chop', wind: 0.3, act: 0.1, rec: 0.55, dmg: 64, reach: 2.4, arc: 0.6, lunge: 0.6, stagger: 0.95, cost: 12 },
  ],
  // hacha de guerra (dos manos): sólo dos golpes, enormes
  hacha_guerra: [
    { anim: 'sweep', wind: 0.3, act: 0.14, rec: 0.48, dmg: 50, reach: 2.85, arc: 1.45, lunge: 0.3, stagger: 0.7, cost: 13 },
    { anim: 'chop', wind: 0.42, act: 0.12, rec: 0.62, dmg: 84, reach: 2.95, arc: 0.6, lunge: 0.6, stagger: 1.3, cost: 17 },
  ],
  // maza: golpes cortos y pesados que atraviesan corazas (pen/crack en la familia)
  maza: [
    { anim: 'chop', wind: 0.19, act: 0.1, rec: 0.34, dmg: 34, reach: 2.3, arc: 0.7, lunge: 0.4, stagger: 0.5, cost: 8 },
    { anim: 'rise', wind: 0.17, act: 0.1, rec: 0.36, dmg: 34, reach: 2.3, arc: 0.8, lunge: 0.4, stagger: 0.5, cost: 8 },
    { anim: 'chop', wind: 0.28, act: 0.1, rec: 0.5, dmg: 58, reach: 2.35, arc: 0.6, lunge: 0.55, stagger: 1.0, cost: 12 },
  ],
  // martillo: dos golpes lentísimos que derriban
  martillo: [
    { anim: 'chop', wind: 0.3, act: 0.11, rec: 0.46, dmg: 46, reach: 2.4, arc: 0.7, lunge: 0.45, stagger: 0.9, cost: 12 },
    { anim: 'chop', wind: 0.44, act: 0.12, rec: 0.62, dmg: 80, reach: 2.45, arc: 0.6, lunge: 0.6, stagger: 1.5, cost: 17 },
  ],
  // bastón: poco daño, mucho control y alcance
  baston: [
    { anim: 'sweep', wind: 0.14, act: 0.12, rec: 0.28, dmg: 22, reach: 2.9, arc: 1.4, lunge: 0.25, stagger: 0.5, cost: 5 },
    { anim: 'thrust', wind: 0.13, act: 0.1, rec: 0.28, dmg: 24, reach: 3.2, arc: 0.4, lunge: 0.45, stagger: 0.55, cost: 5 },
    { anim: 'sweep', wind: 0.22, act: 0.14, rec: 0.4, dmg: 34, reach: 2.9, arc: 1.5, lunge: 0.3, stagger: 1.05, cost: 8 },
  ],
  spear: [
    { anim: 'thrust', wind: 0.17, act: 0.1, rec: 0.3, dmg: 42, reach: 3.9, arc: 0.34, lunge: 0.5, stagger: 0.4, cost: 8 },
    { anim: 'thrust2', wind: 0.13, act: 0.1, rec: 0.32, dmg: 44, reach: 3.9, arc: 0.34, lunge: 0.5, stagger: 0.4, cost: 8 },
    { anim: 'sweep', wind: 0.24, act: 0.15, rec: 0.42, dmg: 48, reach: 3.4, arc: 1.35, lunge: 0.25, stagger: 0.85, cost: 12 },
  ],
};

/** Fase del golpe en curso para animarlo: wind/act/rec y progreso 0..1. */
export function atkPhase(p) {
  const a = p.atk;
  if (!a) return null;
  const m = a.move;
  const low = a.low || 0;
  const pose = !!m.pose;   // M7B: postura de habilidad (lanzar, cubrirse, arrodillarse): el clip manda, no la capa de agarre
  if (a.t < m.wind) return { anim: m.anim, ph: 'wind', u: a.t / m.wind, id: a.id, low, heavy: !!a.heavy, charging: !!a.charging, pose };
  if (a.t < m.wind + m.act) return { anim: m.anim, ph: 'act', u: (a.t - m.wind) / m.act, id: a.id, low, heavy: !!a.heavy, pose };
  return { anim: m.anim, ph: 'rec', u: Math.min(1, (a.t - m.wind - m.act) / m.rec), id: a.id, low, heavy: !!a.heavy, pose };
}

/* v15: flechas más lentas (se ven volar), con estela; cada flecha aguanta 2
   disparos y puede romperse al impactar (35% en un Griever, 10% en muro o
   suelo) dejando astillas. */
export const BOW = {
  drawTime: 0.85, minDraw: 0.15,
  // M7A: rápido (poca tensión) = sale antes pero se desvía; preparado (a
  // tope ≥ readyT) = ×prepDmg y exacto; a tope más de tireT, el brazo se
  // cansa: gasta aguante y tiembla (desvío hasta tremble rad)
  readyT: 0.25, prepDmg: 1.18, quickDev: 0.11, tireT: 2.6, tireCost: 7, tremble: 0.06,
  speedMin: 15, speedMax: 33, dmgMin: 22, dmgMax: 75, gravity: 6.2,
  breakGriever: 0.35, breakWall: 0.1, maxShots: 2,
  assistCone: 0.13, assistRange: 42,
};
/** M7A: fijación de objetivo (alcance al fijar, distancia a la que se
    suelta, segundos sin verlo, pausa tras mover la cámara a mano, giro rad/s). */
export const LOCK = { range: 14, drop: 20, lostT: 1.5, manualPause: 0.45, turnMin: 1.2, turnMax: 5 };
export const DODGE = { dur: 0.32, iframes: 0.26, speed: 13, cost: 20, cd: 0.55 };

/* M7A: golpes PESADOS (mantener ATACAR): se cargan mientras se mantiene el
   botón y salen al soltarlo. Más lentos y caros, pegan y derriban más. La
   carga completa (charge, s) suma hasta un 55 % de daño. Cada familia con su
   golpe propio: la daga apuñala, la espada se lanza en estocada, el machete
   y las hachas tajan de arriba abajo, el martillo hunde, el bastón barre. */
export const HEAVY = {
  fists: { anim: 'hook', wind: 0.3, act: 0.12, rec: 0.45, dmg: 30, stagger: 0.9, cost: 10, charge: 0.6, lunge: 0.35 },
  daga: { anim: 'thrust', wind: 0.22, act: 0.1, rec: 0.34, dmg: 62, stagger: 0.6, cost: 9, charge: 0.5, lunge: 0.65 },
  machete: { anim: 'chop', wind: 0.32, act: 0.11, rec: 0.46, dmg: 74, stagger: 0.95, cost: 14, charge: 0.7, lunge: 0.5 },
  espada: { anim: 'thrust', wind: 0.3, act: 0.11, rec: 0.42, dmg: 76, stagger: 0.9, cost: 13, charge: 0.7, lunge: 0.9 },
  pesada: { anim: 'chop', wind: 0.5, act: 0.14, rec: 0.66, dmg: 118, stagger: 1.6, cost: 20, charge: 0.95, lunge: 0.6, armor: true },
  hacha: { anim: 'chop', wind: 0.42, act: 0.11, rec: 0.6, dmg: 98, stagger: 1.3, cost: 16, charge: 0.85, lunge: 0.55 },
  hacha_guerra: { anim: 'chop', wind: 0.55, act: 0.13, rec: 0.72, dmg: 132, stagger: 1.7, cost: 22, charge: 1.0, lunge: 0.6, armor: true },
  maza: { anim: 'chop', wind: 0.4, act: 0.11, rec: 0.55, dmg: 86, stagger: 1.6, cost: 15, charge: 0.8, lunge: 0.5, crack: 2 },
  martillo: { anim: 'chop', wind: 0.58, act: 0.13, rec: 0.75, dmg: 125, stagger: 2.2, cost: 22, charge: 1.05, lunge: 0.55, armor: true, crack: 3 },
  baston: { anim: 'sweep', wind: 0.34, act: 0.15, rec: 0.48, dmg: 48, stagger: 1.7, cost: 11, charge: 0.7, lunge: 0.3, knock: 2.2 },
  spear: { anim: 'thrust', wind: 0.36, act: 0.11, rec: 0.46, dmg: 86, stagger: 1.0, cost: 14, charge: 0.8, lunge: 1.0 },
};
/* M7A: guardia por familia (mantener ESQUIVA sin mover el joystick):
   block = fracción del golpe que para; cost = aguante por punto parado;
   parry = ventana (s) tras alzar la guardia en la que el golpe se PARA del
   todo y abre un contraataque. El escudo manda si lo llevas. */
export const GUARD = {
  fists: { block: 0.25, cost: 1.1, parry: 0.13 },
  daga: { block: 0.35, cost: 1.0, parry: 0.2 },
  machete: { block: 0.5, cost: 0.9, parry: 0.16 },
  espada: { block: 0.6, cost: 0.8, parry: 0.17 },
  pesada: { block: 0.68, cost: 0.75, parry: 0.14 },
  hacha: { block: 0.45, cost: 0.95, parry: 0.14 },
  hacha_guerra: { block: 0.6, cost: 0.8, parry: 0.13 },
  maza: { block: 0.5, cost: 0.9, parry: 0.14 },
  martillo: { block: 0.55, cost: 0.85, parry: 0.12 },
  baston: { block: 0.62, cost: 0.75, parry: 0.18 },
  spear: { block: 0.5, cost: 0.9, parry: 0.15 },
};
/* M7A: esquivas según la carga (kg del equipo, src/gearcalc.js armorMods):
   voltereta (adelante o de lado), paso lateral (en guardia) y paso atrás
   (sin dirección). Con poco peso, más lejos y con más invulnerabilidad. */
export const DODGES = {
  light: { roll: { dur: 0.42, speed: 11.5, iframes: 0.27, cost: 18 }, side: { dur: 0.24, speed: 12.5, iframes: 0.17, cost: 12 }, back: { dur: 0.26, speed: 12.5, iframes: 0.18, cost: 14 } },
  medium: { roll: { dur: 0.45, speed: 10, iframes: 0.23, cost: 21 }, side: { dur: 0.26, speed: 11, iframes: 0.15, cost: 14 }, back: { dur: 0.28, speed: 11, iframes: 0.16, cost: 16 } },
  heavy: { roll: { dur: 0.52, speed: 8.2, iframes: 0.17, cost: 26 }, side: { dur: 0.3, speed: 9, iframes: 0.12, cost: 17 }, back: { dur: 0.3, speed: 9, iframes: 0.12, cost: 19 } },
};
const WIDE = new Set(['slashR', 'sweep', 'rise']);
const THRUSTY = new Set(['daga', 'espada', 'baston', 'spear']);
const NARROW_W = 2.3;     // m libres a los lados por debajo de los cuales se golpea «de pasillo»
const HOLD_T = 0.2;        // s manteniendo ATACAR para pasar a un golpe pesado
const TAP_T = 0.2;         // s: tocar ESQUIVA sin dirección y soltar antes = paso atrás
const COUNTER_T = 1.1;     // s para contraatacar tras una parada o una esquiva justa
const DIFF_PARRY = { facil: 1.25, normal: 1, dificil: 0.9, pesadilla: 0.8 };
/** Juego de golpes (clave de MOVES/HEAVY/GUARD) del arma empuñada. */
export function movesKey(p, weapon = p.weapon) {
  if (weapon === 'machete') return weaponStats(p, 'blade').moves || 'machete';
  return weapon === 'spear' ? 'spear' : 'fists';
}
/** Arma (id de agarre) que se empuña: la hoja equipada, la lanza o nada. */
export function gripIdOf(p, weapon = p.weapon) { return weapon === 'machete' ? (p.bladeId || 'machete') : weapon === 'spear' ? 'spear' : null; }
/** Carga del jugador para la esquiva: 'light' | 'medium' | 'heavy'. */
export function loadTier(p) {
  const M = p.gearMods || {}, kg = M.kg ?? 0;
  if ((M.heavy || 0) >= 2 || kg > 16) return 'heavy';
  if (kg > 8.5 || (M.heavy || 0) >= 1) return 'medium';
  return 'light';
}
/** Altura y radio del cuerpo de una criatura a efectos de golpe. */
export function hurtOf(gr) {
  const s = gr.V?.scale || 1, r = creatureBodyR(gr);
  return { r: r * 1.12 + 0.08, h: Math.min(1.4 * s, (gr.rad || 0.7) * 2.6 + 0.2) + (gr.jumpH || 0) };
}

const QUEUE_OPEN = 0.5;  // fracción del impacto a partir de la cual se puede encadenar
const ARROW_LIFE = 240;
const WALL_TOP = 40;       // los muros del Laberinto son altísimos
/** Árbol del Área que ocupa la celda (x, y), si lo hay. */
function treeAt(w, cx, cy) {
  if (!w._treeMap) { w._treeMap = new Map(); for (const t of w.decor?.trees || []) w._treeMap.set(Math.floor(t.y) * w.W + Math.floor(t.x), t); }
  return w._treeMap.get(cy * w.W + cx) || null;
}   // clavadas: brillan y esperan a que las recojas

export class Arrow {
  constructor(x, y, h, vx, vy, vh, floor, power) {
    this.x = x; this.y = y; this.h = h;
    this.vx = vx; this.vy = vy; this.vh = vh;
    this.floor = floor; this.power = power;
    this.stuck = false; this.stuckTo = null; this.ox = 0; this.oy = 0; this.oh = 0;
    this.t = 0; this.dead = false;
    this.shots = 1;          // veces que esta flecha ha sido disparada
    this.trail = [];         // últimas posiciones (estela)
    this.yaw = Math.atan2(vy, vx);
    this.pitch = Math.atan2(vh, Math.hypot(vx, vy));
  }
}

export class Blood {
  constructor(x, y, h, vx, vy, vh, floor, size) {
    this.x = x; this.y = y; this.h = h; this.vx = vx; this.vy = vy; this.vh = vh;
    this.floor = floor; this.size = size; this.t = 0; this.life = 0.7 + Math.random() * 0.5; this.ground = false;
  }
}

/** Movimiento con colisión simple para impulsos (embestida, esquiva). */
// M7A: en subpasos (una esquiva rápida no atraviesa una esquina) y sin meterse
// dentro de una criatura: se desliza por su costado
export function shove(p, w, dx, dy, game = null) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.12));
  for (let i = 0; i < n; i++) {
    let sx = dx / n, sy = dy / n;
    if (game) {
      for (const o of game.grievers) {
        if (o.dead || !o.active || o.floor !== p.floor || o.parked) continue;
        const ox = p.x + sx - o.x, oy = p.y + sy - o.y, rr = (p.radius || 0.28) + creatureBodyR(o) * 0.95;
        const dd = Math.hypot(ox, oy);
        if (dd < rr && dd > 0.001) {
          const nx = ox / dd, ny = oy / dd, into = sx * nx + sy * ny;
          if (into < 0) { sx -= into * nx; sy -= into * ny; }   // sin entrar: sólo la parte tangente
        }
      }
    }
    if (!w.circleBlocked(p.floor, p.x + sx, p.y, p.radius)) p.x += sx;
    if (!w.circleBlocked(p.floor, p.x, p.y + sy, p.radius)) p.y += sy;
  }
}

export class Combat {
  constructor(game) {
    this.game = game;
    this.arrows = [];
    this.blood = [];
    this.sparks = [];      // chispas de impacto en piedra/metal
    this.splinters = [];   // astillas de flechas rotas
    this.shocks = [];      // v16: ondas del pisotón del Bruto
    this.aimTarget = null; // Griever al que atrae la ayuda al apuntar
  }

  reset() { this.arrows = []; this.blood = []; this.sparks = []; this.splinters = []; this.shocks = []; this.aimTarget = null; }

  /** v16: onda del pisotón del Bruto (anillo de polvo y piedrecillas). */
  shockwave(x, y, floor, r) {
    (this.shocks || (this.shocks = [])).push({ x, y, floor, r, t: 0 });
    this.game.audio.quake?.();
    for (let i = 0; i < 3; i++) this.sparkBurst(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 0.1, floor, 6, 0x9a8a72);
  }

  get busy() { return !!this.game.player?.atk; }

  /** Llamado cada frame desde Game.update con el dt de simulación. */
  update(dt) {
    const g = this.game, p = g.player, inp = g.input, w = g.world;
    // M5B: trepando, colgado o saltando un obstáculo el arma va guardada; sentado, también
    const busy = handsBusy(p) || !!p.resting;
    const pressed = inp.consume('attack') && !busy;
    const held = inp.attackHeld && !busy;
    if (busy) { p.atk = null; p.draw = 0; p.guard = null; }
    // M7A: ventanas de contraataque, de golpe tras esquiva y de guardia rota
    tickKit(p, dt);   // M7A: recargas, efectos y modificadores (base de la 7B, src/combatkit.js)
    g.skills?.update(dt);   // M7B: habilidades en curso (cargas, disparos, hechizos, zonas)
    g.cls?.tick(dt);        // M7B: maná, afinidad y dominio del arma en la mano
    if (p.counterT > 0) p.counterT -= dt;
    if (p.dodgeAtkT > 0) p.dodgeAtkT -= dt;
    if (p.guardBreakT > 0) p.guardBreakT -= dt;
    this.lockUpdate(dt);
    this.threat(dt);

    // ---- ESQUIVA: con dirección, esquiva; sin dirección, guardia (tocar y
    // soltar enseguida sin parar nada = paso atrás; mantener = cubrirse)
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (inp.consume('dodge') && !busy && !isAir(p)) {
      const stick = Math.hypot(inp.moveX || 0, inp.moveY || 0) > 0.2;
      if (!stick && p.weapon !== 'bow' && !p.dodge && !(p.guardBreakT > 0)) this.raiseGuard();
      else this.tryDodge();
    }
    if (p.guard) {
      const G = p.guard;
      G.t += dt;
      const keep = inp.dodgeHeld && !busy && p.weapon !== 'bow' && !p.dodge && !(p.guardBreakT > 0) && !p.atk;
      if (!keep) {
        const tap = G.t < TAP_T && !G.parried && !G.broke && !busy && !p.atk;
        p.guard = null;
        if (tap) this.tryDodge();
      }
    }
    if (p.dodge) {
      const d = p.dodge, D = d.dur || DODGE.dur;
      d.t += dt;
      const k = 1 - Math.min(1, d.t / D);
      const sp = (d.speed || DODGE.speed) * (0.35 + 0.65 * k * k);
      shove(p, w, d.dx * sp * dt, d.dy * sp * dt, g);
      if (d.t >= D) { p.dodge = null; p.dodgeAtkT = 0.3; }
      else if (d.t > D * 0.65) p.dodgeAtkT = 0.3;   // atacar al final de la esquiva: golpe de salida
    }

    // ---- arco: mantener para tensar, soltar para disparar
    if (p.weapon === 'bow' && g.skills?.acts.some((a) => a.k === 'shot')) {
      // M7B: un disparo de habilidad tensa y suelta solo (src/skills.js)
      p.atk = null; p.guard = null; inp.consume('cancelAim');
    } else if (p.weapon === 'bow') {
      p.atk = null; p.guard = null;
      // ✕ / clic derecho / Z: destensar sin disparar
      if (inp.consume('cancelAim') && p.draw > 0) { p.draw = 0; p.drawCancel = true; this.aimTarget = null; g.audio.click?.(); g.toast('✕ Disparo cancelado', 0.9); }
      if (!held) p.drawCancel = false;
      if (held && !p.drawCancel && p.arrows > 0 && !p.dodge) {
        if (p.draw === 0) { g.audio.bowDraw?.(); p.drawFullT = 0; }
        p.draw = Math.min(1, p.draw + dt * mod(p, 'drawSpeed') / bowStats(p).drawTime);
        // M7A: disparo PREPARADO: a tope y quieto un instante (aviso); si se
        // mantiene demasiado, el brazo se cansa (aguante y temblor)
        if (p.draw >= 1) {
          const was = p.drawFullT || 0;
          p.drawFullT = was + dt;
          if (was < BOW.readyT && p.drawFullT >= BOW.readyT) { g.audio.bowReady?.(); this.hint('bowready', '🏹 Arco a tope: suelta ahora para un disparo preparado (más daño y exacto)'); }
          if (p.drawFullT > BOW.tireT) { p.stamina = Math.max(0, p.stamina - BOW.tireCost * dt); p.stamPause = Math.max(p.stamPause || 0, 0.4); }
        }
        this.aimAssist(dt);
      } else if (p.draw > 0) {
        if (p.draw >= BOW.minDraw && p.arrows > 0) this.fireArrow(p.draw, p.drawFullT || 0);
        p.draw = 0; p.drawFullT = 0; this.aimTarget = null;
      }
      if (pressed && p.arrows <= 0) g.toast('🏹 No te quedan flechas — búscalas en las chozas o recoge las clavadas', 2.4);
      if (p.shotT >= 0) { p.shotT += dt; if (p.shotT > 0.35) p.shotT = -1; }
    } else {
      p.draw = 0;
      // ---- cuerpo a cuerpo (M7A): tocar = golpe ligero (combo); mantener =
      // el golpe pasa a ser PESADO y se carga hasta soltar; tras una parada o
      // una esquiva justa, contraataque; al final de una esquiva o corriendo,
      // golpes de salida y en carrera
      if (pressed) {
        if (p.guard) p.guard = null;   // atacar baja la guardia
        p.atkHold = 0;
        if (!p.atk) { if (!p.dodge) this.startMove(p.comboNext || 0, this.pressKind()); }
        else {
          const m = p.atk.move;
          if (!p.atk.heavy && p.atk.t >= m.wind + m.act * QUEUE_OPEN) p.atk.queued = true;
        }
      }
      if (held && !p.dodge) {
        p.atkHold = (p.atkHold || 0) + dt;
        const a = p.atk;
        if (p.atkHold >= HOLD_T && !(a && a.heavy)) {
          if (!a) this.startHeavy();
          else if (!a.hitDone && a.t < a.move.wind * 0.97 && !a.special) this.startHeavy(a);   // el ligero se convierte
          else a.queuedHeavy = true;                                                       // tras el ligero, uno pesado
        }
      } else p.atkHold = 0;
      if (p.atk?.charging && !held) { p.atk.charging = false; p.atk.released = true; }
      if (p.comboWin > 0) { p.comboWin -= dt; if (p.comboWin <= 0) p.comboNext = 0; }
      if (p.atk) this.stepMove(dt);
    }

    if (p.weapon !== 'bow') inp.consume('cancelAim');
    this.updateArrows(dt);
    this.updateBlood(dt);
    this.updateDebris(dt);
    if (this.shocks?.length) { for (const s of this.shocks) s.t += dt; this.shocks = this.shocks.filter((s) => s.t < 0.6); }
  }

  /* ---------------------------------------------------------- M7A: amenaza y guardia */

  /** Criatura más amenazante cerca (para la postura de combate y la orientación). */
  threat(dt) {
    const g = this.game, p = g.player, w = g.world;
    this._thT = (this._thT || 0) - dt;
    if (this._thT > 0) return this.threatG;
    this._thT = 0.2;
    let best = null, bs = Infinity;
    const lock = p.lockOn && !p.lockOn.dead && p.lockOn.active !== false ? p.lockOn : null;
    if (lock) best = lock;
    else for (const o of g.grievers) {
      if (o.dead || !o.active || o.parked || o.floor !== p.floor || o.state !== 1) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d > 7 || d >= bs) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, o.x, o.y, d + 1)) continue;
      best = o; bs = d;
    }
    this.threatG = best;
    p.threat = best;
    // pistas la primera vez (sin botones nuevos: lo dicen los avisos)
    if (best && p.weapon !== 'bow' && !g.intro) {
      this.hint('melee', '⚔ Toca ATACAR para golpear; mantenlo para un golpe pesado. 💨 sin joystick = guardia', 4);
      this._fightT = (this._fightT || 0) + 0.2;
      if (this._fightT > 8 && !p.lockOn) this.hint('lock', '◎ Doble toque en la zona de la cámara (o L) fija a la criatura; repítelo para soltarla', 3.6);
      const a = best.atk;
      if (a && a.phase === 'wind' && !a.foe) {
        const K = ATTACKS[a.kind];
        if (K?.unblock || (K?.shieldOnly && !p.gear?.on?.shield)) this.hint('red', '⚠ Rombo ROJO: ese ataque no se para. ¡Esquívalo con dirección!', 3.4);
        else this.hint('amber', '◆ Rombo ámbar: mantén 💨 sin joystick justo antes del golpe para PARARLO', 3.4);
      }
    }
    return best;
  }

  /** M7A: fijación OPCIONAL del objetivo (doble toque en la zona de cámara,
      L o rueda del ratón). La cámara se va girando hacia la criatura, pero
      mover la cámara a mano manda (el giro se pausa un instante); se suelta
      sola si muere, se aleja o se pierde de vista. */
  lockUpdate(dt) {
    const g = this.game, p = g.player, inp = g.input, w = g.world;
    if (inp.consume('lockOn')) {
      if (p.lockOn) { p.lockOn = null; g.toast('◎ Objetivo libre', 0.9); }
      else {
        const t = this.lockPick();
        if (t) { p.lockOn = t; p.lockLosT = 0; g.audio.click?.(); g.toast('◎ Objetivo fijado · doble toque (L) para soltar', 1.4); }
        else g.toast('◎ No hay nada que fijar delante', 1);
      }
    }
    let L = p.lockOn;
    if (!L) { this._flick = 0; return; }
    // M14 §6: cambiar de objetivo: con uno fijado, un barrido rápido de la cámara hacia un lado (≥ 0,35 rad en
    // menos de 0,3 s) pasa a la criatura más cercana por ese lado (a la vista y en alcance)
    this._flickT = (this._flickT || 0) - dt;
    if (this._flickT <= 0) this._flick = 0;
    if (Math.abs(p.lookD || 0) > 1e-4) { if (this._flickT <= 0) this._flickT = 0.3; this._flick = (this._flick || 0) + p.lookD; }
    if (Math.abs(this._flick || 0) >= 0.35) {
      const t = this.lockSwitch(L, Math.sign(this._flick));
      this._flick = 0; this._flickT = 0.35;
      if (t) { p.lockOn = L = t; p.lockLosT = 0; g.audio.click?.(); g.toast('◎ Cambio de objetivo', 0.9); }
    }
    const dx = L.x - p.x, dy = L.y - p.y, d = Math.hypot(dx, dy);
    if (L.dead || L.active === false || L.parked || L.floor !== p.floor || d > LOCK.drop) { p.lockOn = null; return; }
    this._lockLosT = (this._lockLosT || 0) - dt;
    if (this._lockLosT <= 0) {
      this._lockLosT = 0.25;
      p.lockLosT = w.hasLineOfSight(p.floor, p.x, p.y, L.x, L.y, d + 1) ? 0 : (p.lockLosT || 0) + 0.25;
      if (p.lockLosT > LOCK.lostT) { p.lockOn = null; g.toast('◎ Objetivo perdido de vista', 0.9); return; }
    }
    if ((p.lookT || 0) < LOCK.manualPause || p.dodge || d < 0.6) return;
    let da = Math.atan2(dy, dx) - p.dir;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    p.dir += Math.sign(da) * Math.min(Math.abs(da), dt * (LOCK.turnMin + LOCK.turnMax * Math.min(1, Math.abs(da))));
  }

  /** La criatura que se fijaría ahora: delante (±70° de la cámara), a la
      vista y cerca; puntúa distancia y desvío. */
  lockPick() {
    const g = this.game, p = g.player, w = g.world;
    let best = null, bs = Infinity;
    for (const o of g.grievers) {
      if (o.dead || !o.active || o.parked || o.floor !== p.floor) continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d > LOCK.range) continue;
      let da = Math.atan2(dy, dx) - p.dir; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      if (da > 1.22) continue;
      const sc = d + da * 6;
      if (sc >= bs || !w.hasLineOfSight(p.floor, p.x, p.y, o.x, o.y, d + 1)) continue;
      best = o; bs = sc;
    }
    return best;
  }

  /** M14 §6: la criatura más cercana al lado `sg` (+1: sentido de giro positivo de la cámara) del objetivo actual. */
  lockSwitch(cur, sg) {
    const g = this.game, p = g.player, w = g.world;
    const a0 = Math.atan2(cur.y - p.y, cur.x - p.x);
    let best = null, bs = Infinity;
    for (const o of g.grievers) {
      if (o === cur || o.dead || !o.active || o.parked || o.floor !== p.floor) continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d > LOCK.range) continue;
      let da = Math.atan2(dy, dx) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.sign(da) !== sg || Math.abs(da) > 2.4) continue;
      const sc = Math.abs(da) * 4 + d * 0.15;
      if (sc >= bs || !w.hasLineOfSight(p.floor, p.x, p.y, o.x, o.y, d + 1)) continue;
      best = o; bs = sc;
    }
    return best;
  }

  /** M7A: una pista la primera vez que surge cada situación (sin XP ni diario). */
  hint(key, msg, dur = 3.2) {
    const pr = this.game.progress;
    if (!pr?.flags || pr.flags.has('h7a_' + key)) return;
    pr.flags.add('h7a_' + key);
    this.game.toast(msg, dur);
  }

  /** Datos de la guardia que tienes ahora (escudo o arma). */
  guardStats(p = this.game.player) {
    const sh = shieldStats(p);
    const diff = DIFF_PARRY[this.game.difficulty] || 1;
    const mb = mod(p, 'guardBlock'), mc = mod(p, 'guardCost'), mp = mod(p, 'parryWin');
    if (sh?.usable) return { shield: true, block: Math.min(0.95, sh.block * 1.15 * mb), cost: sh.cost * 0.75 * mc, parry: 0.22 * diff * mp, front: 0.15 };
    const G = GUARD[movesKey(p)] || GUARD.fists;
    const S = heldStats(p);
    return { shield: false, block: Math.min(0.95, G.block * mb), cost: G.cost * (S?.stamina ?? 1) * mc, parry: G.parry * diff * mp, front: 0.35 };
  }

  raiseGuard() {
    const g = this.game, p = g.player;
    if (p.atk && p.atk.t < p.atk.move.wind) p.atk = null;   // en la carga aún se puede cubrir
    if (p.atk) return;
    p.guard = { t: 0, parried: false, broke: false };
    p.stanceT = Math.max(p.stanceT || 0, 0.9);
  }

  /**
   * M7A: el jugador recibe un golpe de `src` (criatura u objeto con x, y).
   * Guardia alzada: parada a tiempo (sin daño, la criatura queda expuesta y
   * se abre un contraataque), bloqueo (gasta aguante; sin aguante, la guardia
   * se rompe) o, si el ataque no se puede parar, guardia rota. Sin guardia,
   * el escudo colgado del brazo cubre algo de frente estando quieto.
   * Devuelve { n, force } (lo que queda del golpe) o null si no hay defensa.
   */
  defend(n, force, src) {
    const g = this.game, p = g.player;
    if (!src || typeof src !== 'object' || src.x === undefined) return null;
    const K = src.atk ? ATTACKS[src.atk.kind] : null;
    const big = (src.V?.scale || 1) >= 1.25 || src.alpha || src.bossId;
    const unblock = !!(K?.unblock);
    const ax = src.x - p.x, ay = src.y - p.y, al = Math.hypot(ax, ay) || 1, face = p.body ?? p.dir;
    const front = (ax * Math.cos(face) + ay * Math.sin(face)) / al;
    const G = this.guardStats(p);
    const fx = p.x + ax / al * 0.6, fy = p.y + ay / al * 0.6;
    // M7B: guardia de réplica (habilidad Contraataque): el golpe de frente se para solo y se responde
    if (hasEffect(p, 'riposte') && front > 0.2 && !unblock && !(K?.shieldOnly && !G.shield) && !p.dodge) {
      const R = p.fx.find((e) => e.id === 'riposte').data;
      p.fx = p.fx.filter((e) => e.id !== 'riposte');
      src.stun = Math.max(src.stun || 0, big ? 0.8 : 1.3);
      if (src.atk) { src.atk = null; src.attackCd = Math.max(src.attackCd || 0, 1.4); }
      src.exposedT = Math.max(src.exposedT || 0, 1.6);
      this.sparkBurst(fx, fy, 1.25, p.floor, 26, 0xfff4c0);
      g.audio.clank?.(); g.audio.parry?.();
      g.hitStop = Math.max(g.hitStop || 0, 0.12); g.slowMo = Math.max(g.slowMo || 0, 0.25);
      p.parries = (p.parries || 0) + 1;
      g.events?.emit?.('combat.parry', { shield: G.shield, skill: true });
      p.counterT = COUNTER_T; p.guard = null; p.atk = null;
      p.atkDir = Math.atan2(ay, ax);
      this.startMove(0, 'counter');
      if (p.atk) { p.atk.skill = { id: 'contraataque', dmg: R.mul || 1 }; }
      if (R.heal) p.health = Math.min(p.maxHealth, p.health + R.heal);
      g.toast('⚔ ¡Réplica!', 1);
      return { n: 0, force: 0 };
    }
    if (p.guard && front > G.front && !p.dodge) {
      const Gd = p.guard;
      if (unblock || (K?.shieldOnly && !G.shield)) {
        // no se para: rompe la guardia (el aviso rojo lo decía)
        Gd.broke = true; p.guard = null; p.guardBreakT = 0.7; p.stanceT = 0;
        g.audio.clank?.(); this.sparkBurst(fx, fy, 1.1, p.floor, 8, 0xff7050);
        if (!(this._unblockMsgT > g.time)) { this._unblockMsgT = g.time + 6; g.toast('⚠ Ese ataque no se para: ¡esquívalo!', 1.8); }
        return { n: n * 1.1, force: force * 1.1 };
      }
      if (Gd.t <= G.parry) {
        // ---- PARADA: ni daño ni empuje; la criatura queda aturdida y expuesta
        Gd.parried = true;
        src.stun = Math.max(src.stun || 0, big ? 0.7 : 1.15);
        if (src.atk) { src.atk = null; src.attackCd = Math.max(src.attackCd || 0, 1.2); }
        src.exposedT = 1.4;
        p.counterT = COUNTER_T;
        p.stamina = Math.min(p.maxStamina || 100, p.stamina + 4);
        this.sparkBurst(fx, fy, 1.25, p.floor, 22, 0xfff0b0);
        g.audio.clank?.(); g.audio.parry?.();
        g.hitStop = Math.max(g.hitStop || 0, 0.11); g.slowMo = Math.max(g.slowMo || 0, 0.22);
        p.shieldUpT = 0.45; p.parries = (p.parries || 0) + 1;
        if (G.shield) g.cls?.onBlock?.(src, true);   // M12: dominio del escudo (parando a criaturas de verdad)
        if (g.stats) g.stats.parries = (g.stats.parries || 0) + 1;
        g.events?.emit?.('combat.parry', { shield: G.shield });
        if (!(this._parryMsgT > g.time)) { this._parryMsgT = g.time + 5; g.toast('⚔ ¡Parada! Contraataca ahora', 1.2); }
        return { n: 0, force: 0 };
      }
      // ---- BLOQUEO: para una parte a cambio de aguante
      const cost = n * G.cost * (big ? 1.45 : 1);
      const k = Math.min(1, p.stamina / Math.max(0.01, cost));
      const stop = n * G.block * k;
      p.stamina = Math.max(0, p.stamina - cost);
      p.stamPause = Math.max(p.stamPause || 0, 0.6);
      wear(g, G.shield ? 'shield' : p.weapon === 'spear' ? 'spear' : 'blade', 0.6 + stop / 20);
      g.audio.clank?.();
      this.sparkBurst(fx, fy, 1.2, p.floor, 10, 0xffe0a0);
      p.shieldUpT = 0.4; p.blocks = (p.blocks || 0) + 1;
      if (g.stats) g.stats.blocks = (g.stats.blocks || 0) + 1;
      if (G.shield && k >= 1) g.cls?.onBlock?.(src, false);   // M12: dominio del escudo
      if (k < 1) {
        Gd.broke = true; p.guard = null; p.guardBreakT = 0.9; p.hitT = 0.6;
        g.toast('🛡 ¡Guardia rota! Te has quedado sin aguante', 1.4);
      } else if (!(this._blockMsgT > g.time)) { this._blockMsgT = g.time + 8; g.toast(G.shield ? '🛡 Bloqueado' : '⚔ Bloqueado con el arma', 0.8); }
      return { n: n - stop, force: force * (1 - 0.7 * k) * (big ? 1.3 : 1) };
    }
    // sin guardia: el escudo colgado cubre a medias de frente, quieto y sin golpear
    const sh = shieldStats(p);
    if (sh?.usable && !unblock && !p.atk && !p.dodge && !(p.draw > 0) && !p.moving && p.stamina > 1 && front > 0.3) {
      const cost = n * sh.cost;
      const k = Math.min(1, p.stamina / cost);
      const stop = n * Math.min(0.92, sh.block) * 0.5 * k;
      p.stamina = Math.max(0, p.stamina - cost);
      wear(g, 'shield', 0.6 + stop / 20);
      g.audio.clank?.();
      this.sparkBurst(fx, fy, 1.2, p.floor, 8, 0xffe0a0);
      p.blocks = (p.blocks || 0) + 1; p.shieldUpT = 0.4;
      if (g.stats) g.stats.blocks = (g.stats.blocks || 0) + 1;
      if (k < 1) { p.hitT = 0.6; g.toast('🛡 ¡Guardia rota! Te has quedado sin aguante', 1.4); }
      else if (!(this._blockMsgT > g.time)) { this._blockMsgT = g.time + 8; g.toast('🛡 El escudo para a medias: mantén ESQUIVA para cubrirte del todo', 1.6); }
      return { n: n - stop, force: force * (1 - 0.5 * k) };
    }
    return null;
  }

  /** M7A: un ataque te iba a dar durante la esquiva: esquiva justa. */
  perfectDodge(src) {
    const g = this.game, p = g.player, d = p.dodge;
    if (!d || d.perfect) return;
    d.perfect = true;
    p.counterT = COUNTER_T;
    p.stamina = Math.min(p.maxStamina || 100, p.stamina + (d.cost || 18) * 0.5);
    if (src && typeof src === 'object') src.exposedT = Math.max(src.exposedT || 0, 1.0);
    if (g.stats) g.stats.perfectDodges = (g.stats.perfectDodges || 0) + 1;
    g.events?.emit?.('combat.perfectDodge', {});
    if (!(this._pdMsgT > g.time)) { this._pdMsgT = g.time + 6; g.toast('💨 ¡Esquiva justa! Contraataca', 1.1); }
  }

  /** Ayuda suave al apuntar: si un Griever está casi en la mira, la mirada se
      desliza hacia él (no lo fija: si apartas el dedo, se suelta). */
  aimAssist(dt) {
    const g = this.game, p = g.player, w = g.world;
    this.aimTarget = null;
    if (p.assist === false) return;
    let best = null, bestA = BOW.assistCone * (p.weapon === 'bow' ? (bowStats(p).assist || 1) : 1);
    for (const gr of g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy);
      if (d < 2 || d > BOW.assistRange) continue;
      let da = Math.atan2(dy, dx) - p.dir;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      // el cono se ensancha un poco de cerca (el Griever ocupa más)
      const cone = bestA * (d < 10 ? 1.6 : 1);
      if (Math.abs(da) > cone) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, d + 1)) continue;
      best = { gr, da, d }; bestA = Math.abs(da);
    }
    if (!best) return;
    this.aimTarget = best.gr;
    const pull = Math.min(Math.abs(best.da), dt * 0.55 * (1 - Math.abs(best.da) / (BOW.assistCone * 1.6)));
    p.dir += Math.sign(best.da) * Math.max(0, pull);
  }

  /** Posición y velocidad de salida de la flecha con la tensión dada. */
  launch(draw) {
    const g = this.game, p = g.player, w = g.world;
    const sp = BOW.speedMin + (bowStats(p).speedMax - BOW.speedMin) * draw;
    const cp = Math.cos(p.pitch), sp2 = Math.sin(p.pitch);
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    // G2-S03: desde un adarve o un puente la flecha sale a la altura del arquero (antes, siempre a 1,45 m del suelo)
    const z = p.z || 0, x0 = p.x + fx * 0.5, y0 = p.y + fy * 0.5, h0 = 1.45 + z;
    // v15.2: la flecha va a donde marca la mira: punto que ve la mirada
    // (muro, suelo o Griever, hasta 70 m) y compensación de la caída
    const ex = p.x, ey = p.y, eh = 1.6 + z;
    let tx = ex + fx * cp * 70, ty = ey + fy * cp * 70, th = eh + sp2 * 70;
    for (let d = 1; d <= 70; d += 0.35) {
      const x = ex + fx * cp * d, y = ey + fy * cp * d, h = eh + sp2 * d;
      const tr = p.floor === 0 ? treeAt(w, Math.floor(x), Math.floor(y)) : null;
      let hit = h <= 0.05 || (tr ? Math.hypot(x - tr.x, y - tr.y) < 0.3 * tr.s && h < 6 : (h < WALL_TOP && w.isBlocked(p.floor, Math.floor(x), Math.floor(y))));
      if (!hit) for (const gr of g.grievers) {
        if (gr.active && gr.floor === p.floor && h > 0.2 && h < 2.4 && Math.hypot(gr.x - x, gr.y - y) < 1.1) { hit = true; break; }
      }
      if (hit) { tx = x; ty = y; th = Math.max(0.05, h); break; }
    }
    let dx = tx - x0, dy = ty - y0, dh = th - h0;
    const horiz = Math.hypot(dx, dy) || 0.001, dist = Math.hypot(horiz, dh);
    const t = dist / sp;
    dh += 0.5 * BOW.gravity * t * t;                   // apunta un poco más alto
    const l = Math.hypot(dx, dy, dh) || 1;
    return { x: x0, y: y0, h: h0, vx: dx / l * sp, vy: dy / l * sp, vh: dh / l * sp };
  }

  /** Trayectoria prevista (línea punteada mientras tensas): puntos cada
      ~0.06 s hasta que choca con muro, suelo o Griever. */
  trajectory(draw, out = []) {
    const g = this.game, w = g.world, p = g.player;
    const L = this.launch(Math.max(BOW.minDraw, draw));
    let { x, y, h, vx, vy, vh } = L;
    out.length = 0;
    let hit = null;
    const step = 1 / 60;
    for (let i = 0; i < 360 && !hit; i++) {
      vh -= BOW.gravity * step;
      x += vx * step; y += vy * step; h += vh * step;
      if (h <= 0.03) { hit = { x, y, h: 0.03, kind: 'ground' }; break; }
      const tr = p.floor === 0 ? treeAt(w, Math.floor(x), Math.floor(y)) : null;
      if (tr) { if (Math.hypot(x - tr.x, y - tr.y) < 0.3 * tr.s && h < 6) { hit = { x, y, h, kind: 'wall' }; break; } }
      else if (h < WALL_TOP && w.isBlocked(p.floor, Math.floor(x), Math.floor(y))) { hit = { x, y, h, kind: 'wall' }; break; }
      for (const gr of g.grievers) {
        if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
        if (Math.hypot(gr.x - x, gr.y - y) < 1.25 && h > 0.2 && h < 2.5) { hit = { x, y, h, kind: 'griever' }; break; }
      }
      if (i % 4 === 3) out.push({ x, y, h });
    }
    return { pts: out, hit };
  }

  /** M7A: esquiva según la dirección, la postura y la carga. */
  tryDodge() {
    const g = this.game, p = g.player, inp = g.input;
    if (p.dodge || p.dodgeCd > 0) return;
    // dirección: la del joystick; quieto = hacia atrás
    let fwd = -inp.moveY, str = inp.moveX;
    const neutral = Math.hypot(fwd, str) < 0.2;
    if (neutral) { fwd = -1; str = 0; }
    const l = Math.hypot(fwd, str);
    fwd /= l; str /= l;
    const T = DODGES[loadTier(p)];
    // de lado en guardia: paso lateral; hacia atrás: paso atrás; si no, voltereta
    const kind = neutral || fwd < -0.6 ? 'back' : p.stance && Math.abs(str) > Math.abs(fwd) ? 'side' : 'roll';
    const D = T[kind];
    const cost = D.cost * (p.gearMods?.dodge ?? 1) * mod(p, 'dodgeCost');
    if (p.stamina < cost * 0.6) { g.toast('Sin resistencia para esquivar', 1.2); return; }
    // en tercera persona el joystick es relativo a la cámara (dir), como al andar
    const ref = p.inRef ?? p.dir;
    const base = p.stance && p.body != null ? p.dir : ref;
    const fx = Math.cos(base), fy = Math.sin(base);
    const dx = fx * fwd - fy * str, dy = fy * fwd + fx * str;
    p.dodge = { t: 0, dx, dy, side: str, kind, dur: D.dur, speed: D.speed, iframes: D.iframes * mod(p, 'dodgeIframes'), cost };
    p.dodgeCd = DODGE.cd;
    p.stamina = Math.max(0, p.stamina - cost);   // M6A: peso del equipo
    p.stamPause = Math.max(p.stamPause || 0, 0.6);
    p.atk = null; p.draw = 0; p.guard = null;
    g.audio.dodge?.();
  }

  get invulnerable() {
    const p = this.game.player;
    return !!(p.dodge && p.dodge.t < (p.dodge.iframes ?? DODGE.iframes)) || p.graceT > 0 || p.skillIfr > 0;
  }

  /** Qué golpe sale al tocar ATACAR ahora mismo. */
  pressKind() {
    const p = this.game.player;
    if (p.counterT > 0) return 'counter';
    if (p.dodgeAtkT > 0) return 'dodge';
    if ((p.speedNow || 0) > 4.2 && p.running) return 'run';
    return 'light';
  }

  /** Golpe pesado: nuevo, o convertido desde el ligero que estaba cargando. */
  startHeavy(from = null) {
    const p = this.game.player;
    const combo = !!(from ? from.i > 0 : p.comboNext > 0);
    this.startMove(0, 'heavy', combo);
    if (p.atk) p.atk.charging = true;
  }

  startMove(i, kind = 'light', combo = false) {
    const g = this.game, p = g.player;
    const list = movesFor(p);
    const key = movesKey(p);
    const H = HEAVY[key] || HEAVY.fists;
    i = Math.min(i, list.length - 1);
    let m = list[i], heavy = false, special = null;
    if (kind === 'heavy') {
      // tras un ligero, el pesado sale antes (combo ligero → pesado)
      m = combo ? { ...H, wind: H.wind * 0.85, dmg: H.dmg * 1.1 } : H; heavy = true; i = 0;
    } else if (kind === 'counter') {
      m = { ...H, wind: H.wind * 0.5, rec: H.rec * 0.8, dmg: H.dmg * 1.25, stagger: Math.max(1.1, H.stagger), cost: H.cost * 0.5 }; heavy = true; special = 'counter'; i = 0;
      p.counterT = 0;
    } else if (kind === 'dodge') {
      m = { ...list[0], wind: list[0].wind * 0.7, lunge: list[0].lunge + 0.5, dmg: list[0].dmg * 1.15 }; special = 'dodge'; i = 0; p.dodgeAtkT = 0;
    } else if (kind === 'run') {
      m = { ...list[0], lunge: list[0].lunge * 2 + 0.4, dmg: list[0].dmg * 1.2, cost: list[0].cost * 1.3, stagger: list[0].stagger + 0.2 }; special = 'run'; i = 0;
    }
    // M7A: en un sitio estrecho los tajos anchos se convierten solos en
    // estocada (hojas, bastón) o tajo vertical (hachas, mazas, martillos):
    // el arma no se queda enganchada en la pared a cada golpe
    if (WIDE.has(m.anim) && key !== 'fists' && spaceWidth(g) < NARROW_W) {
      const anim = THRUSTY.has(key) ? 'thrust' : 'chop';
      m = { ...m, anim, arc: Math.min(m.arc ?? 0.6, 0.55), narrow: true };
    }
    // M6A: el coste depende de la familia (daga barata, martillo caro) y de los afijos
    const cost = m.cost * (heldStats(p)?.stamina ?? 1) * mod(p, 'atkCost');
    // M7A: sin aguante no te quedas indefenso: sale un golpe cansado (lento y flojo)
    const tired = p.stamina < cost * 0.5;
    p.stamina = Math.max(0, p.stamina - cost);
    p.stamPause = Math.max(p.stamPause || 0, heavy ? 0.9 : 0.75);
    // M4.1: el golpe va hacia donde empujas el joystick o, si no, hacia donde
    // mira el cuerpo. M7A: con una criatura delante (o fijada), hacia ella
    let ad = p.body == null ? p.dir : p.moving && p.moveAng != null ? p.moveAng : p.body;
    const tg = this.aimMelee(ad);
    let low = 0;
    if (tg) {
      ad = tg.ang;
      const h = hurtOf(tg.gr).h;
      low = h < 1.1 ? Math.min(1, (1.1 - h) / 0.55) : 0;
    }
    p.atkDir = ad;
    p.atk = { move: m, i, t: 0, hitDone: false, queued: false, weapon: p.weapon, list, id: (p.atkId = (p.atkId || 0) + 1),
      heavy, special, tired, low, hits: new Set(), cleave: 0, charge: 0, chargeK: 0, lastT: null, step: m.lunge, tgt: tg?.gr || null };
    p.atk.step = this.stepFor(p.atk, tg);
    p.attackT = 0;
    if (special === 'counter' && !(this._ctrMsgT > g.time)) { this._ctrMsgT = g.time + 4; g.toast('⚔ ¡Contraataque!', 0.9); }
  }

  /** M7B: golpe de habilidad con el MISMO barrido real de la hoja (sweep):
      sólo daña lo que el arma toca. sk: { id, dmg, stagger, crack, speed,
      spin, onHit(gr), onEnd(a), next(a) }. Devuelve false si no se puede. */
  skillStrike(m, sk) {
    const g = this.game, p = g.player;
    if (handsBusy(p) || p.resting || p.weapon === 'bow' || p.dodge) return false;
    let ad = p.body == null ? p.dir : p.moving && p.moveAng != null ? p.moveAng : p.body;
    const tg = sk.spin ? null : this.aimMelee(ad);
    let low = 0;
    if (tg) { ad = tg.ang; const h = hurtOf(tg.gr).h; low = h < 1.1 ? Math.min(1, (1.1 - h) / 0.55) : 0; }
    p.atkDir = ad; p.guard = null; p.draw = 0;
    p.atk = { move: m, i: 0, t: 0, hitDone: false, queued: false, weapon: p.weapon, list: movesFor(p), id: (p.atkId = (p.atkId || 0) + 1),
      heavy: !!sk.heavy, special: 'skill', skill: sk, tired: false, low, hits: new Set(), cleave: 0, charge: 0, chargeK: 0, lastT: null, step: m.lunge, tgt: tg?.gr || null, dir0: ad };
    p.atk.step = sk.spin ? 0 : this.stepFor(p.atk, tg);
    p.attackT = 0; p.comboNext = 0; p.comboWin = 0;
    p.stamPause = Math.max(p.stamPause || 0, 0.9);
    return true;
  }

  /** M7B: barrido circular: el cuerpo gira (atkDir) y golpea a cada criatura
      cuando el arma pasa por su lado, si no hay piedra en medio. */
  spinSweep(a, tA, tB) {
    const g = this.game, p = g.player, m = a.move;
    const turn = (t) => { const u = Math.min(1, Math.max(0, (t - m.wind) / m.act)); return a.dir0 + (a.skill.spin || 0) * u * u * (3 - 2 * u); };
    const A0 = turn(tA), A1 = turn(tB);
    p.atkDir = A1; p.body = A1;
    const S2 = heldStats(p);
    const reach = (m.reach || 2.6) * Math.min(1.2, Math.max(0.85, S2?.reach ?? 1));
    for (const gr of g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor || a.hits.has(gr)) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy), H = hurtOf(gr);
      if (d > reach + H.r * 0.8) continue;
      // ¿el ángulo de la criatura está entre el de antes y el de ahora?
      const ang = Math.atan2(dy, dx);
      const span = A1 - A0, rel = ang - A0;
      const k = ((rel % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) * Math.sign(span || 1);
      if (Math.abs(span) < 1e-4 || k > Math.abs(span) + 0.05) continue;
      if (this.stoneBetween(p.x, p.y, 1.1, gr)) continue;
      a.hits.add(gr);
      this.applyHit(a, gr, gr.x - dx / (d || 1) * H.r, gr.y - dy / (d || 1) * H.r, 1.1, null);
    }
  }

  /** M7A: cuánto avanza el cuerpo con el golpe. Con una criatura apuntada, el
      paso se ajusta para que la punta llegue a su cuerpo (ni se queda corto
      ni la atraviesa), dentro de lo que da de sí ese golpe. Sin objetivo, el
      paso de siempre. Así el arma llega de verdad, sin alcances mágicos. */
  stepFor(a, tg) {
    const p = this.game.player, m = a.move;
    if (!tg) return m.lunge;
    const gid = gripIdOf(p, a.weapon), cfg = gid ? gripFor(gid) : null;
    const L = (cfg ? tipLength(cfg) : 0.1) * Math.min(1.2, Math.max(0.85, heldStats(p)?.reach ?? 1));
    const fwd = strikeReach(strikeOf(cfg, m.anim), L) + 0.04;   // del hombro (≈ centro del cuerpo) a la punta
    const r = hurtOf(tg.gr).r;
    const need = tg.d - (fwd + r * 0.55);
    return Math.max(Math.min(m.lunge, 0.15), Math.min(need, m.lunge + 0.75));
  }

  /** Hacia dónde sale el golpe: la criatura fijada o la más cercana en un
      cono de ±50° delante (se corrige hasta 35°, no da la vuelta sola). */
  aimMelee(ad) {
    const g = this.game, p = g.player, w = g.world;
    const lock = p.lockOn && !p.lockOn.dead ? p.lockOn : null;
    let best = null, bs = Infinity;
    for (const gr of lock ? [lock] : g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor || gr.parked) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy);
      if (d > 4.6) continue;
      const a = Math.atan2(dy, dx);
      let da = a - ad; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (!lock && Math.abs(da) > 0.87) continue;
      const sc = d + Math.abs(da) * 1.5;
      if (sc >= bs) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, d + 1)) continue;
      best = { gr, ang: lock ? a : ad + Math.max(-0.61, Math.min(0.61, da)), d }; bs = sc;
    }
    return best;
  }

  stepMove(dt) {
    const g = this.game, p = g.player, w = g.world;
    const a = p.atk, m = a.move;
    if (a.weapon !== p.weapon) { p.atk = null; return; }
    let rate = (heldStats(p, a.weapon)?.speed ?? 1) * mod(p, 'atkSpeed') * (a.tired ? 0.8 : 1) * (a.recoil && a.t > m.wind + m.act ? 0.7 : 1) * (a.skill?.speed || 1);
    // M7A: cargando un pesado, el arma se queda arriba (tiembla un poco al tope)
    if (a.charging) {
      const H = m.charge || 0.8;
      a.charge += dt; a.chargeK = Math.min(1, a.charge / H);
      if (a.t >= m.wind * 0.92) { a.t = m.wind * 0.92; rate = 0; }
      if (a.charge > H + 1.2) { a.charging = false; a.released = true; }   // no se aguanta eternamente
      if (a.chargeK >= 1 && !a.fullFx) { a.fullFx = true; g.audio.click?.(); g.events?.emit?.('combat.charged', {}); }
      // girar mientras carga: el cuerpo sigue a la criatura
      const tg = this.aimMelee(p.atkDir ?? p.body ?? p.dir);
      if (tg) { p.atkDir = tg.ang; a.step = this.stepFor(a, tg); }
    }
    // M7A: un ligero que sigue pulsado se queda arriba al final de la
    // preparación hasta saber si es un toque o el principio de un pesado
    // (un toque normal no lo nota: dura menos que la preparación)
    if (!a.heavy && !a.special && !a.hitDone && g.input.attackHeld && (p.atkHold || 0) < HOLD_T && a.t + dt * rate > a.move.wind * 0.95) {
      rate = Math.max(0, (a.move.wind * 0.95 - a.t) / dt);
    }
    const t0 = a.t;
    a.t += dt * rate;
    // embestida durante el impacto: el cuerpo acompaña al arma
    // (el paso empieza al final de la preparación y acaba a mitad del impacto,
    // que es cuando la hoja pasa por delante)
    if (a.t > m.wind * 0.6 && t0 < m.wind + m.act * 0.55) {
      const prog = (t) => { const x = Math.min(1, Math.max(0, (t - m.wind * 0.6) / (m.wind * 0.4 + m.act * 0.55))); return x * x * (3 - 2 * x); };
      const dd = (a.step ?? m.lunge) * (prog(a.t) - prog(t0));
      const ad = p.atkDir ?? p.dir;
      if (dd > 0) shove(p, w, Math.cos(ad) * dd, Math.sin(ad) * dd, g);
    }
    if (t0 < m.wind && a.t >= m.wind && a.skill?.onAct) a.skill.onAct(a);   // M7B: el momento de la habilidad (lanzar, rugir…)
    if (t0 < m.wind && a.t >= m.wind && !m.pose) {
      g.audio.swing();
      g.explore?.meleeHit(m.reach, m.arc); // v17: escarabajos de CRUEL en los muros
      a.cleave = a.heavy ? 3 : (m.arc > 0.9 ? 2 : 1);
    }
    // M7A: la hoja barre de verdad: daña al cruzar a la criatura (y no antes)
    // M7B: el giro (ataque circular) barre en círculo: el cuerpo gira con el arma
    if (a.skill?.spin) {
      if (a.t > m.wind && t0 < m.wind + m.act && !a.hitDone) this.spinSweep(a, Math.max(t0, m.wind), Math.min(a.t, m.wind + m.act));
    } else if (!m.pose && a.t > m.wind && t0 < m.wind + m.act * 1.12 && !a.hitDone) this.sweep(a, Math.max(t0, m.wind), Math.min(a.t, m.wind + m.act * 1.12));
    if (a.t >= m.wind + m.act * 1.12) { if (!a.hitDone && a.skill?.onEnd) a.skill.onEnd(a); a.hitDone = true; }
    const list = a.list || movesFor(p, a.weapon);
    const end = m.wind + m.act + m.rec;
    // encadenar: el siguiente golpe arranca durante la recuperación
    if (!a.heavy && a.t >= m.wind + m.act + m.rec * 0.3) {
      if (a.queuedHeavy) { this.startHeavy(a); if (!g.input.attackHeld && p.atk) { p.atk.charging = false; p.atk.released = true; } return; }
      if (a.queued && a.i < list.length - 1) { this.startMove(a.i + 1); return; }
    }
    if (a.t >= end) {
      p.atk = null;
      if (a.skill?.next) { const nx = a.skill.next(a); if (nx) return; }   // M7B: encadenados (giro doble, danza de acero)
      const fin = a.heavy || a.i >= list.length - 1;
      p.comboNext = fin ? 0 : a.i + 1;
      p.comboWin = fin ? 0 : 0.35;
    }
  }

  /** M7A: recorre la hoja entre dos instantes del golpe (subpasos) y aplica
      los impactos. Un muro detiene la hoja: lo de detrás no se toca. */
  sweep(a, tA, tB) {
    const g = this.game, p = g.player, w = g.world, m = a.move;
    const gid = gripIdOf(p, a.weapon);
    const cfg = gid ? gripFor(gid) : null;
    const S = strikeOf(cfg, m.anim);
    const S2 = heldStats(p);
    const L = (cfg ? tipLength(cfg) : 0.1) * Math.min(1.2, Math.max(0.85, S2?.reach ?? 1));
    const hand = cfg?.hand || 'r';
    const body = p.atkDir ?? p.body ?? p.dir;
    const ready = cfg?.poses?.ready || null;
    // candidatas: cerca (prefiltro barato)
    const cand = this._cand || (this._cand = []);
    cand.length = 0;
    for (const gr of g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor || a.hits.has(gr)) continue;
      if (Math.hypot(gr.x - p.x, gr.y - p.y) < L + 2.6) cand.push(gr);
    }
    const n = Math.max(1, Math.ceil((tB - tA) / (m.act / 8)));
    const B = this._blade || (this._blade = {});
    // (los muros se miran en stoneSeg, con la altura de cada punto)
    for (let k = 1; k <= n && a.cleave > 0 && !a.bladeStopped; k++) {
      const tau = tA + (tB - tA) * (k / n);
      const ph = tau <= m.wind + m.act ? 'act' : 'rec';
      const u = ph === 'act' ? (tau - m.wind) / m.act : Math.min(1, (tau - m.wind - m.act) / m.rec);
      bladeAt(p, body, S, ph, u, ready, hand, 1, B, a.low || 0);
      // puntos de la hoja, del cuerpo a la mano y de la mano a la punta: el
      // primer tramo que cruza piedra (aunque el muro sea fino) para la hoja
      // ahí, y ya no sigue barriendo
      let lx = p.x, ly = p.y, lh = B.hh;
      for (const f of [0.15, 0.4, 0.65, 0.85, 1]) {
        const x = B.hx + B.dx * L * f, y = B.hy + B.dy * L * f, h = B.hh + B.dh * L * f;
        if (h < -0.05) break;   // el suelo
        if (this.stoneSeg(lx, ly, lh, x, y, h, 0.04)) { this.wallStrike(a, x, y, h, f, cfg); a.bladeStopped = true; break; }
        lx = x; ly = y; lh = h;
        for (const gr of cand) {
          if (a.hits.has(gr) || a.cleave <= 0) continue;
          const H = hurtOf(gr);
          if (h > H.h + 0.15) continue;
          if (Math.hypot(gr.x - x, gr.y - y) > H.r) continue;
          // el cuerpo de la criatura asoma tras un muro fino: si entre la hoja
          // y su centro hay piedra, no hay golpe
          if (this.stoneBetween(x, y, h, gr)) continue;
          a.hits.add(gr); a.cleave--;
          this.applyHit(a, gr, x, y, h, cfg);
        }
      }
    }
  }

  /** ¿Hay piedra entre un punto de la hoja y el centro de la criatura? */
  stoneBetween(x, y, h, gr) {
    return this.stoneSeg(x, y, h, gr.x, gr.y, h, 0.02, true);
  }

  /** ¿Cruza piedra el tramo (x0,y0,h0)→(x1,y1,h1)? Muestras cada 0,1 m, con la
      altura de cada muestra (los cajones bajos no frenan un golpe alto). */
  stoneSeg(x0, y0, h0, x1, y1, h1, r, skipEnd = false) {
    const w = this.game.world, p = this.game.player;
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(l / 0.1)), pk0 = w.pkCtx;
    const ctx = this._pkCtx || (this._pkCtx = { who: 'player', z: 0, crouch: false });
    w.pkCtx = ctx;
    let hit = false;
    for (let k = 1; k <= (skipEnd ? n - 1 : n) && !hit; k++) {
      const q = k / n;
      ctx.z = Math.max(0, h0 + (h1 - h0) * q);
      hit = w.circleBlocked(p.floor, x0 + dx * q, y0 + dy * q, r);
    }
    w.pkCtx = pk0;
    return hit;
  }

  /** La hoja da en un muro: chispas y ruido; las armas pesadas rebotan si el
      barrido aún no había dado a nadie (los pasillos castigan los barridos). */
  wallStrike(a, x, y, h, f, cfg) {
    const g = this.game, p = g.player, m = a.move;
    if (a.wallHit || f < 0.4) return;
    a.wallHit = true;
    this.sparkBurst(x, y, Math.max(0.1, h), p.floor, 9, 0xffd890);
    g.audio.thunk?.(x, y, 'stone');
    g.events?.emit?.('combat.wall', {});
    const wide = m.anim === 'slashR' || m.anim === 'sweep' || m.anim === 'rise';
    if (wide && (cfg?.weight || 0) >= 0.55 && a.hits.size === 0) {
      a.recoil = true; a.cleave = 0;
      a.t = Math.max(a.t, m.wind + m.act);
      p.stamina = Math.max(0, p.stamina - 4);
      g.hitStop = Math.max(g.hitStop || 0, 0.06);
      if (!(this._wallMsgT > g.time)) { this._wallMsgT = g.time + 10; g.toast('↔ ¡El arma rebota en el muro! En un pasillo, golpea de punta o de arriba abajo', 2); }
    }
  }

  /** Aplica un impacto de la hoja a una criatura. */
  applyHit(a, gr, x, y, h, cfg) {
    const g = this.game, p = g.player, m = a.move;
    const S = heldStats(p);
    const list0 = a.list || movesFor(p);
    const finisher = !a.heavy && !a.skill && a.i === list0.length - 1;
    const up = (S ? S.dmg : 1) * (p.weapon === 'machete' && p.upgrades?.edge ? 1.3 : 1) * (p.weapon === 'spear' && p.upgrades?.tip ? 1.35 : 1);
    let dmg = m.dmg * up * (p.upgrades?.temper ? 1.15 : 1) * (0.92 + Math.random() * 0.16);
    if (finisher && S) dmg *= S.finisher;
    if (a.heavy) dmg *= (1 + 0.55 * (a.chargeK || 0)) * mod(p, 'heavyDmg');
    dmg *= mod(p, 'dmg') * (a.special === 'counter' ? mod(p, 'counterDmg') : 1);
    if (a.tired) dmg *= 0.7;
    if (a.skill) dmg *= a.skill.dmg || 1;   // M7B: golpe de habilidad
    // (M7B: la exposición, tras una parada o una ruptura, se aplica en damageGriever)
    let crit = false;
    const cc = (S?.crit || 0) + (a.special === 'counter' ? 0.35 : 0) + bonus(p, 'crit');
    if (Math.random() < cc) { dmg *= S?.critMul || 1.5; crit = true; }
    // M7B: remate del guerrero (rasgo innato): al cuerpo a cuerpo remata lo que ya está herido de muerte, antes de que huya
    const rem = bonus(p, 'remate');
    if (rem > 0 && !gr._brain && gr.hp < gr.maxHp * 0.3) dmg *= 1 + rem;
    const wgt = cfg?.weight ?? 0.15;
    const mass = Math.max(0.6, gr.V?.scale || 1) * (gr.V?.rad || 1);
    let stagger = (m.stagger * (S?.stagger ?? 1) * mod(p, 'stagger') * (a.heavy ? 1 + 0.5 * (a.chargeK || 0) : 1)) * (a.skill?.stagger || 1);
    let knock = ((finisher ? 1.6 : 1) * (0.6 + wgt * 0.9) * (a.heavy ? 1.4 : 1) * (m.knock || 1)) / mass;
    const htype = hitTypeOfMoves(movesKey(p));   // M6C (E2)
    const crack = (S?.crack || 1) + (m.crack || 0) + (a.skill?.crack || 0);
    if (a.skill?.knock) knock *= a.skill.knock;
    this.damageGriever(gr, dmg, stagger, knock, S ? { pen: S.pen, crack, back: S.back, type: htype } : { type: htype });
    if (a.skill?.onHit) a.skill.onHit(gr, x, y, h);
    // M6B-2: armas que hacen sangrar (dentadas, ganchos) o queman (brasas del guardián)
    if (S?.bleed && !gr.dead && Math.random() < S.bleed) gr.bleedT = Math.max(gr.bleedT || 0, 3.5);
    if (S?.burn && !gr.dead && Math.random() < S.burn) gr.burnT = Math.max(gr.burnT || 0, 3);
    // M6A: el arma se gasta con cada golpe que acierta
    if (S) wear(g, p.weapon === 'spear' ? 'spear' : 'blade', 0.5);
    if (crit) { g.hitMarker = 0.32; this.sparkBurst(gr.x, gr.y, 1.4, p.floor, 10, 0xfff0a0); if (!(this._critMsgT > g.time)) { this._critMsgT = g.time + 5; g.toast('✦ ¡Golpe crítico!', 1); } }
    // M7A: el peso se nota: pausa de impacto y retroceso según el arma
    const heavyHit = a.heavy || finisher || crit || wgt >= 0.6;
    const stop = Math.min(0.12, 0.03 + 0.055 * wgt + (a.heavy ? 0.03 : 0) + (finisher || crit ? 0.02 : 0) + (a.special === 'counter' ? 0.03 : 0));
    g.hitStop = Math.max(g.hitStop || 0, stop);
    g.camKick = { x: (Math.random() - 0.5) * 0.015 * (1 + wgt), y: -(0.012 + 0.025 * wgt + (a.heavy ? 0.012 : 0)), t: 0.12 + 0.08 * wgt };
    g.events?.emit?.('combat.hit', { heavy: heavyHit, w: wgt });
    if (p.atk === a) a.landed = true;
  }

  damageGriever(gr, dmg, stagger, knock = 1, hitOpts = null) {
    const g = this.game, p = g.player;
    // v15.2: el nivel del corredor sube el daño; por la espalda (o mientras
    // huye herido) el Griever no se protege: ×1.5 y se tambalea más
    dmg *= p.lvlDmg || 1;
    // M7B: expuesta (parada, esquiva justa, ruptura de armadura): recibe más de todo
    if (gr.sunderT > 0) dmg *= gr.sunderK || 1.25;   // ruptura de armadura
    else if (gr.exposedT > 0) dmg *= 1.25;
    if (gr.frozenT > 0 && !hitOpts?.dot) { dmg *= 1.3; gr.frozenT = 0; }   // prisión de hielo: el primer golpe
    if (hitOpts?.beast && gr.spec) dmg *= hitOpts.beast;                    // cazador: especies de las Ruinas
    if (gr.fx !== undefined && !hitOpts?.noBack) {
      const bx = p.x - gr.x, by = p.y - gr.y, bl = Math.hypot(bx, by) || 1;
      if ((bx * gr.fx + by * gr.fy) / bl < -0.25 || gr.fleeT > 0) {
        const bk = hitOpts?.back || 1.5;
        dmg *= bk; stagger += 0.25;
        if (!(this._backMsgT > g.time)) { this._backMsgT = g.time + 6; g.toast(`🎯 ¡Por la espalda! ×${String(Math.round(bk * 10) / 10).replace('.', ',')}`, 1.2); }
      }
    }
    const killed = gr.takeHit(dmg, hitOpts?.fromX ?? p.x, hitOpts?.fromY ?? p.y, g.world, stagger, knock, hitOpts);
    g.cls?.onDamage(gr, dmg, killed, hitOpts);   // M7B: dominio de armas, furia, aguante por baja
    // M6C (E2): punto débil (aviso la primera vez; el diario lo apunta) y reacción al quedar malherida
    if (gr.spec && hitOpts?.type !== 'dot') {
      if (gr.lastWeak) {
        g.hitMarker = 0.3;
        g.eco?.know?.(gr.spec, 'weak');
        if (!(this._weakMsgT > g.time)) { this._weakMsgT = g.time + 8; const F = familyOf(gr); g.toast(`🎯 ¡Punto débil! ${F ? F.weak.text[0].toUpperCase() + F.weak.text.slice(1) : ''}`, 1.8); }
      }
      if (!killed) afterHit(gr, g, p.x, p.y);
    }
    if (gr.cracked) {
      // M5B: la coraza cede tras varios golpes: unos segundos para golpear de frente
      g.audio.clank?.(); g.hitStop = Math.max(g.hitStop, 0.09);
      this.sparkBurst(gr.x, gr.y, 1.8, gr.floor, 22, 0xffb060);
      g.toast('💥 ¡La coraza se agrieta! Ahora, de frente', 1.6);
    }
    // M6B-2 (corrección): un golpe que remata contra la coraza también cuenta como baja y suelta su botín
    if (gr.lastBlock && !killed) {
      // v16: la coraza del Bruto desvía el golpe (chispas, sin sangre)
      g.audio.clank?.();
      this.sparkBurst(gr.x - (gr.x - p.x) * 0.35, gr.y - (gr.y - p.y) * 0.35, 1.6, gr.floor, 12, 0xffd890);
      g.hitMarker = 0.12;
      if (!(this._blockMsgT > g.time)) { this._blockMsgT = g.time + 7; g.toast('🛡 ¡La coraza lo desvía! Rodéalo: golpea costados o espalda', 2); }
      g.lastHitGriever = gr; g.lastHitT = 4;
      return killed;
    }
    g.audio.hit(stagger >= 0.6 || knock > 1.2, gr.x, gr.y);
    g.hitMarker = 0.22;
    this.splatter(gr.x, gr.y, 1.25, p.x, p.y, killed ? 26 : 12);
    g.lastHitGriever = gr; g.lastHitT = 4;
    if (killed) {
      g.kills++;
      g.audio.gdie();
      g.slowMo = 0.35;
      g.toast(`☠ ${gr.alpha ? alphaTitle(gr, gr.V) : gr.V?.name || "Griever"} abatido (${g.kills})`, 2.2);
      g.onKill?.(gr);
    }
    return killed;
  }

  splatter(x, y, h, fromX, fromY, n) {
    const g = this.game;
    const dx = x - fromX, dy = y - fromY, d = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < n; i++) {
      const sp = 2 + Math.random() * 5;
      const a = (Math.random() - 0.5) * 1.6;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ux = (dx / d) * ca - (dy / d) * sa, uy = (dx / d) * sa + (dy / d) * ca;
      this.blood.push(new Blood(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, h + (Math.random() - 0.5) * 0.6,
        ux * sp, uy * sp, 1 + Math.random() * 3.5, g.player.floor, 0.06 + Math.random() * 0.12));
    }
    if (this.blood.length > 260) this.blood.splice(0, this.blood.length - 260);
  }

  /** o (M7B, disparos de habilidad): { L (salida), exact, crit, dmg (×), yaw
      (desvío en abanico), pierce, knock (×), stun, pen, onImpact(a, gr),
      trailCol, quiet }. Devuelve la flecha. */
  fireArrow(draw, fullT = 0, o = null) {
    const g = this.game, p = g.player;
    // flecha especial seleccionada (si quedan); si no, común
    let type = p.arrowType || 'flecha_comun';
    if (type !== 'flecha_comun' && !(p.ammo?.[type] > 0)) type = p.arrowType = 'flecha_comun';
    let worn = false;
    if (type === 'flecha_comun') {
      p.arrows--;
      // primero se gastan las flechas ya usadas (las nuevas, para luego)
      worn = p.arrowsWorn > 0;
      if (worn) p.arrowsWorn--;
      p.arrowsWorn = Math.min(p.arrowsWorn, p.arrows);
    } else p.ammo[type]--;
    const L = o?.L ? { ...o.L } : this.launch(draw);
    // M7A: rápido = desvío (cuanto menos tensado, más); preparado = exacto;
    // mantenido de más = temblor. M7B: disparo en movimiento = sin desvío
    const prepared = !!o?.exact || (draw >= 1 && fullT >= BOW.readyT && fullT <= BOW.tireT);
    const tire = fullT > BOW.tireT ? Math.min(1, (fullT - BOW.tireT) / 2) : 0;
    const steady = hasEffect(p, 'disparo_en_movimiento');
    let dev = (prepared || steady ? 0 : BOW.quickDev * Math.max(0, 0.6 - draw) / 0.45 + BOW.tremble * tire) * (Math.random() * 2 - 1);
    if (o?.yaw) dev += o.yaw;
    if (dev) {
      const c = Math.cos(dev), s = Math.sin(dev), vx = L.vx;
      L.vx = vx * c - L.vy * s; L.vy = vx * s + L.vy * c;
      L.vh += BOW.tremble * tire * (Math.random() - 0.5) * Math.hypot(L.vx, L.vy) * 0.5;
    }
    const a = new Arrow(L.x, L.y, L.h, L.vx, L.vy, L.vh, p.floor, draw);
    a.prepared = prepared;
    a.shots = worn ? 2 : 1;
    a.type = type;
    const BS = bowStats(p);
    a.dmgMax = (BS.dmgMax + (ARROWS[type]?.stats.dmg || 0)) * (prepared ? BOW.prepDmg : 1) * mod(p, 'bowDmg') * (o?.dmg || 1);
    // M6A: crítico del arco (se decide al soltar) y desgaste por disparo. M7B: + precisión (bonus 'crit')
    const cc = (BS.crit || 0) + bonus(p, 'crit');
    a.crit = o?.crit ? Math.max(1.5, BS.critMul || 1.6) : cc && Math.random() < cc ? (BS.critMul || 1.5) : 0;
    if (o) {
      a.skill = o.skill || null; a.pierce = o.pierce || 0; a.knockMul = o.knock || 1; a.stunT = o.stun || 0;
      a.pen = o.pen || 0; a.onImpact = o.onImpact || null; a.trailCol = o.trailCol || null;
    }
    wear(g, 'bow', 0.5);
    this.arrows.push(a);
    if (type === 'flecha_silbadora') g.audio.whistle?.();
    p.shotT = 0;
    if (!o?.quiet) g.audio.bowShot?.(draw);
    g.camKick = { x: 0, y: -0.012 * draw * (o?.kick || 1), t: 0.12 };
    return a;
  }

  /** M7B: salida de una flecha hacia un punto (compensa la caída). */
  launchAt(tx, ty, th, draw = 1) {
    const p = this.game.player;
    const sp = BOW.speedMin + (bowStats(p).speedMax - BOW.speedMin) * draw;
    const ang = Math.atan2(ty - p.y, tx - p.x);
    const x0 = p.x + Math.cos(ang) * 0.5, y0 = p.y + Math.sin(ang) * 0.5, h0 = 1.45 + (p.z || 0);   // G2-S03: a la altura del arquero
    let dx = tx - x0, dy = ty - y0, dh = th - h0;
    const dist = Math.hypot(dx, dy, dh);
    const t = dist / sp;
    dh += 0.5 * BOW.gravity * t * t;
    const l = Math.hypot(dx, dy, dh) || 1;
    return { x: x0, y: y0, h: h0, vx: dx / l * sp, vy: dy / l * sp, vh: dh / l * sp };
  }

  updateArrows(dt) {
    const g = this.game, w = g.world, p = g.player;
    for (const a of this.arrows) {
      a.t += dt;
      if (a.stuckTo) {
        const gr = a.stuckTo;
        if (gr.dead && gr.deadT > 2.2) a.dead = true;
        a.x = gr.x + a.ox; a.y = gr.y + a.oy;
        continue;
      }
      if (a.stuck) {
        if (a.t > ARROW_LIFE) a.dead = true;
        // recoger flechas clavadas en el suelo/muro cercano
        if (a.wobble > 0) a.wobble = Math.max(0, a.wobble - dt * 2.2);
        if (a.floor === p.floor && a.h < 3.1 && Math.hypot(a.x - p.x, a.y - p.y) < 1.4 && p.weapons.includes('bow')) {
          a.dead = true; g.audio.pickup();
          if (a.type && a.type !== 'flecha_comun') {
            p.ammo[a.type] = (p.ammo[a.type] || 0) + 1;
            g.toast(`🏹 ${ARROWS[a.type].name} recuperada (${p.ammo[a.type]})`, 1.5);
          } else {
            p.arrows++; p.arrowsWorn++;
            g.toast(`🏹 Flecha recuperada — gastada, aguanta 1 disparo más (${p.arrows})`, 1.5);
          }
        }
        continue;
      }
      // integración en sub-pasos (rápidas: evitar atravesar muros)
      const steps = 3;
      for (let s = 0; s < steps && !a.stuck && !a.stuckTo; s++) {
        const h = dt / steps;
        a.vh -= BOW.gravity * h;
        a.x += a.vx * h; a.y += a.vy * h; a.h += a.vh * h;
        a.yaw = Math.atan2(a.vy, a.vx);
        a.pitch = Math.atan2(a.vh, Math.hypot(a.vx, a.vy));
        if (a.bounced) { a.tumble = (a.tumble || 0) + a.spin * h; a.pitch += a.tumble; a.yaw += a.tumble * 0.4; }
        if (a.h <= 0.03) {
          a.h = 0.03; a.stuck = true; a.t = 0;
          // de rebote o casi plana: queda tumbada en el suelo, no clavada
          if (a.bounced || a.pitch > -0.35) { a.lying = true; a.pitch = 0.04; a.yaw += a.bounced ? (Math.random() - 0.5) * 1.2 : 0; }
          else a.wobble = 0.7;
          this.sparkBurst(a.x, a.y, 0.05, a.floor, 5, 0x9a8a6a);
          this.arrowEffect(a, null);
          this.maybeBreak(a, (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          break;
        }
        // v15.2: los árboles del Área chocan con su tronco (no con la celda)
        const tree = a.floor === 0 ? treeAt(w, Math.floor(a.x), Math.floor(a.y)) : null;
        if (tree) {
          const r = 0.3 * tree.s, dx = a.x - tree.x, dy = a.y - tree.y;
          if (Math.hypot(dx, dy) < r && a.h < 6) {
            const l = Math.hypot(dx, dy) || 1;
            const sp = Math.hypot(a.vx, a.vy) || 1;
            a.x = tree.x + dx / l * (r - 0.05); a.y = tree.y + dy / l * (r - 0.05);
            a.stuck = true; a.t = 0; a.wobble = 1; a.inWall = true; g.audio.thunk?.(a.x, a.y, 'wood');
            this.sparkBurst(a.x - a.vx / sp * 0.1, a.y - a.vy / sp * 0.1, a.h, a.floor, 5, 0xb08a5a);
            this.arrowEffect(a, null);
            this.maybeBreak(a, 0.03);
            break;
          }
        } else if (a.h < WALL_TOP && w.isBlocked(a.floor, Math.floor(a.x), Math.floor(a.y))) {
          // v15.2: ¿de qué cara del bloque venía? (normal del impacto)
          const px = a.x - a.vx * h, py = a.y - a.vy * h;
          const hitX = w.isBlocked(a.floor, Math.floor(a.x), Math.floor(py));
          const hitY = w.isBlocked(a.floor, Math.floor(px), Math.floor(a.y));
          let nx = 0, ny = 0;
          if (hitX && !hitY) nx = -Math.sign(a.vx); else if (hitY && !hitX) ny = -Math.sign(a.vy);
          else { nx = -Math.sign(a.vx); ny = -Math.sign(a.vy); const l = Math.SQRT2; nx /= l; ny /= l; }
          const sp = Math.hypot(a.vx, a.vy, a.vh) || 1;
          const cosI = -(a.vx * nx + a.vy * ny) / sp;          // 1 = de frente
          const prop = w.typeAt(a.floor, Math.floor(a.x), Math.floor(a.y)) === 6; // árbol/choza: madera
          a.x = px; a.y = py;
          // madera o de frente con fuerza → se clava; de refilón o floja → rebota
          if (prop || (cosI > 0.55 && a.power > 0.45) || (cosI > 0.8 && a.power > 0.25)) {
            // la punta entra unos centímetros en el muro
            const step = 0.02;
            for (let k = 0; k < 30 && !w.isBlocked(a.floor, Math.floor(a.x + a.vx / sp * step), Math.floor(a.y + a.vy / sp * step)); k++) { a.x += a.vx / sp * step; a.y += a.vy / sp * step; }
            a.x += a.vx / sp * 0.04; a.y += a.vy / sp * 0.04;
            a.stuck = true; a.t = 0; a.wobble = 1; a.inWall = true; g.audio.thunk?.(a.x, a.y, prop ? 'wood' : 'stone');
            this.sparkBurst(a.x, a.y, a.h, a.floor, prop ? 5 : 9, prop ? 0xb08a5a : 0xffd08a);
            this.arrowEffect(a, null);
            this.maybeBreak(a, prop ? 0.03 : (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          } else {
            // rebote: refleja la componente normal (amortiguada) y pierde fuerza
            const vn = a.vx * nx + a.vy * ny;
            a.vx = (a.vx - 1.6 * vn * nx) * 0.35; a.vy = (a.vy - 1.6 * vn * ny) * 0.35; a.vh *= 0.35;
            a.vx += (Math.random() - 0.5) * 1.2; a.vy += (Math.random() - 0.5) * 1.2;
            a.bounced = (a.bounced || 0) + 1; a.spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10);
            a.power *= 0.3;
            g.audio.thunk?.(a.x, a.y, 'stone');
            this.sparkBurst(a.x, a.y, a.h, a.floor, 7, 0xffe0a0);
            if (Math.random() < (a.shots >= BOW.maxShots ? 0.25 : 0.04)) { this.maybeBreak(a, 1); }
          }
          break;
        }
        if (g.explore?.arrowHit(a)) { a.vx *= 0.75; a.vy *= 0.75; }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== a.floor) continue;
          if (a.hitSet?.has(gr)) continue;   // M7B: la perforante no golpea dos veces a la misma
          const sc = gr.V?.scale || 1, jh = gr.jumpH || 0;
          if (Math.hypot(gr.x - a.x, gr.y - a.y) < 1.25 * sc && a.h > 0.2 * sc + jh && a.h < 2.5 * sc + jh) {
            const dmg = Math.max(5, (BOW.dmgMin + ((a.dmgMax ?? BOW.dmgMax) - BOW.dmgMin) * a.power)) * (g.player.upgrades?.bone ? 1.25 : 1) * (a.crit || 1);
            if (a.crit) { g.hitMarker = 0.32; if (!(this._critMsgT > g.time)) { this._critMsgT = g.time + 5; g.toast('✦ ¡Flecha crítica!', 1); } }
            const eff = ARROWS[a.type]?.stats.effect;
            // M6B-2: la reforzada empuja (más retroceso y aturdimiento)
            const big = (gr.V?.scale || 1) >= 1.25 || gr.bossId;
            const hopt = { type: 'perfora' };
            if (a.pen) hopt.pen = a.pen;
            this.damageGriever(gr, dmg, (a.power > 0.8 ? 0.6 : 0.25) + (eff === 'perfora' ? 0.3 : 0) + (eff === 'empuje' ? 0.4 : 0) + (a.knockMul > 1 ? 0.4 : 0), (eff === 'empuje' ? 2.2 : 0.6) * (a.knockMul || 1), hopt);
            if (a.stunT && !gr.dead) gr.stun = Math.max(gr.stun || 0, a.stunT * (big ? 0.5 : 1));
            g.audio.arrowFlesh?.(a.x, a.y);
            this.sparkBurst(a.x, a.y, a.h, a.floor, 6, 0xff9a5a);
            this.arrowEffect(a, gr);
            if (a.pierce > 0) {
              // M7B: atraviesa y sigue volando (pierde algo de fuerza)
              a.pierce--; (a.hitSet || (a.hitSet = new Set())).add(gr);
              a.dmgMax = (a.dmgMax ?? BOW.dmgMax) * 0.85;
              this.sparkBurst(a.x, a.y, a.h, a.floor, 8, 0xffe0b0);
              continue;
            }
            a.stuckTo = gr; a.ox = a.x - gr.x; a.oy = a.y - gr.y; a.oh = a.h;
            g.hitStop = 0.04;
            this.maybeBreak(a, ARROWS[a.type]?.stats.breakChance ?? BOW.breakGriever);
            break;
          }
        }
        if (!a.stuck && !a.stuckTo) {
          // estela: una muestra por sub-paso
          a.trail.push(a.x, a.h, a.y);
          if (a.trail.length > 42) a.trail.splice(0, 3);
        }
      }
      if (a.t > 6 && !a.stuck && !a.stuckTo) a.dead = true;
    }
    // flechas clavadas en Grievers muertos: caen al suelo y se recogen
    for (const a of this.arrows) {
      if (a.stuckTo && a.stuckTo.dead && !a.dead) {
        a.x = a.stuckTo.x + a.ox * 0.6; a.y = a.stuckTo.y + a.oy * 0.6; a.h = 0.03;
        a.pitch = -0.25; a.stuckTo = null; a.stuck = true; a.t = 0;
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
    if (this.arrows.length > 60) this.arrows.splice(0, this.arrows.length - 60);
  }

  /** Al impactar, la flecha puede romperse: siempre en su 2º disparo; si no,
      con la probabilidad dada. Rota, deja astillas y no se recoge. */
  maybeBreak(a, chance) {
    chance *= 1 - Math.min(0.5, bonus(this.game.player, 'arrowKeep'));   // M7B: flechas cuidadas (arquero)
    if (Math.random() >= (a.shots >= BOW.maxShots ? Math.max(chance, 0.55) : chance)) return false;
    a.dead = true;
    if (a.stuckTo) a.stuckTo = null;
    const n = 5 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.6;
      this.splinters.push({ x: a.x, y: a.y, h: Math.max(0.05, a.h), vx: Math.cos(ang) * sp - a.vx * 0.05, vy: Math.sin(ang) * sp - a.vy * 0.05,
        vh: 1 + Math.random() * 2.5, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 22, len: 0.08 + Math.random() * 0.16,
        floor: a.floor, t: 0, life: 25 + Math.random() * 10, ground: false, head: i === 0 });
    }
    if (this.splinters.length > 160) this.splinters.splice(0, this.splinters.length - 160);
    this.game.audio.snap?.();
    return true;
  }

  /** Efecto especial de cada flecha al impactar (gr = Griever o null). */
  arrowEffect(a, gr) {
    const g = this.game;
    if (a.onImpact) { const f = a.onImpact; if (!a.multiFx || !gr) a.onImpact = null; f(a, gr); }   // M7B: efecto de la habilidad (una vez, o en cada criatura si multiFx)
    const eff = ARROWS[a.type]?.stats.effect;
    if (!eff || eff === 'ninguno') return;
    if (eff === 'veneno' && gr) { gr.slowT = 7; g.toast('☣ Veneno: el Griever se mueve más lento', 1.6); }
    if (eff === 'perfora' && gr) { gr.bleedT = 4; }
    if (eff === 'fuego') {
      if (gr) gr.burnT = 4.5;
      this.sparkBurst(a.x, a.y, Math.max(0.2, a.h), a.floor, 18, 0xff7a20);
      // arde en el suelo/muro un rato: los Grievers no cruzan el fuego
      if (g.flares) { const fl = new Flare(a.x - a.vx * 0.01, a.y - a.vy * 0.01, a.floor, 0, 0); fl.life = 6; fl.fire = true; g.flares.push(fl); }
    }
    if (eff === 'luz') {
      // M6B-2: deja una luz verdosa donde se clava (45 s). Asusta poco: es un
      // cristal, no una llama. Como mucho 4 a la vez (se apaga la más vieja).
      if (g.flares) {
        const lum = g.flares.filter((f) => f.kind === 'luz');
        if (lum.length >= 4) lum[0].life = Math.min(lum[0].life, 0.5);
        const fl = new Flare(a.x - a.vx * 0.01, a.y - a.vy * 0.01, a.floor, 0, 0);
        Object.assign(fl, { life: 45, kind: 'luz', color: 0xd8f0a0, repel: 0.25, lightK: 7, range: 9 });
        g.flares.push(fl);
      }
    }
    if (eff === 'ruido') {
      // el silbido atrae a todos los Grievers cercanos al punto de impacto
      let n = 0;
      for (const o of g.grievers) {
        if (!o.active || o.dead || o.floor !== a.floor) continue;
        if (Math.hypot(o.x - a.x, o.y - a.y) > 50) continue;
        o.state = 2; o.lastX = a.x; o.lastY = a.y; o.alertTimer = 0; n++;
      }
      g.audio.whistle?.();
      if (n) g.toast(`📯 El silbato atrae a ${n} Griever${n > 1 ? 's' : ''} hacia allí`, 2.2);
    }
  }

  sparkBurst(x, y, h, floor, n, color) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      this.sparks.push({ x, y, h, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, vh: 1 + Math.random() * 3.5, floor, t: 0, life: 0.25 + Math.random() * 0.3, color });
    }
    if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120);
  }

  updateDebris(dt) {
    for (const s of this.sparks) {
      s.t += dt; s.vh -= 12 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.h = Math.max(0.02, s.h + s.vh * dt);
    }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const s of this.splinters) {
      s.t += dt;
      if (!s.ground) {
        s.vh -= 11 * dt; s.rot += s.spin * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt;
        if (s.h <= 0.015) { s.h = 0.015; s.ground = true; }
      }
    }
    this.splinters = this.splinters.filter((s) => s.t < s.life);
  }

  updateBlood(dt) {
    for (const b of this.blood) {
      b.t += dt;
      if (!b.ground) {
        b.vh -= 14 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt;
        if (b.h <= 0.02) { b.h = 0.02; b.ground = true; b.life = 6 + Math.random() * 4; b.t = 0; }
      }
    }
    this.blood = this.blood.filter((b) => b.t < b.life);
  }
}
