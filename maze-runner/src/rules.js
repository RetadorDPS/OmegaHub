/* =============================================================
   Maze Runner — Fase 2 (E2): reglas de la dificultad en juego

   Traduce la tabla (src/data/difficulty.js) a efectos concretos. Es el
   ÚNICO sitio donde el código de juego consulta la dificultad:
   · estadísticas del jugador (vida, daño, armadura, aguante, regeneración)
     con penalizaciones temporales (Convaleciente);
   · límite de Grievers atacándote a la vez;
   · zonas que exigen nivel (presión) y cajas de CRUEL bloqueadas;
   · recompensas: piezas, materiales, esquirlas, élites;
   · «Último aliento» de Pesadilla.
   ============================================================= */

import { diffDef, VARIANTS } from './data/difficulty.js';
import { DANGER_GATES } from './data/regions.js';
import { sectorByN, NO_SECTOR } from './sectors.js';
import { applyLevel, setXpCurve } from './rpg.js';
import { FL } from './world.js';

export const D_OF = (game) => diffDef(game?.difficulty);

/* ------------------------------------------------ jugador */

/** Modificadores actuales del jugador: dificultad × penalización temporal. */
export function playerMods(game) {
  const P = D_OF(game).player, inj = game.player?.injury;
  const m = { maxHealth: P.maxHealth, damage: P.damage, armor: P.armor, staminaMax: P.staminaMax, staminaRegen: P.staminaRegen, healthRegen: P.healthRegen };
  if (inj && inj.mods) for (const k of Object.keys(inj.mods)) if (m[k] != null) m[k] *= inj.mods[k];
  return m;
}

/** Recalcula las estadísticas del jugador (al empezar, cargar, morir o
    curarse de una penalización). Conserva la proporción de vida. */
export function refreshPlayerStats(game) {
  const p = game.player; if (!p) return;
  setXpCurve(D_OF(game).progression.xpCurve);
  p.dMods = playerMods(game);
  applyLevel(p, p.level || 1);
}

/** Al amanecer: se cura la penalización temporal y vuelve el Último aliento. */
export function onDawnRules(game) {
  const p = game.player; if (!p) return;
  if (p.injury && p.injury.until === 'dawn') {
    p.injury = null;
    refreshPlayerStats(game);
    game.toast?.('🌅 Amanece: ya no estás convaleciente', 2.6);
  }
}

/** Pesadilla: un golpe mortal al día te deja con 1 de vida y un instante de
    invulnerabilidad. Devuelve true si salvó al jugador. */
export function tryLastBreath(game, dmg) {
  const p = game.player, S = D_OF(game).special?.lastBreath;
  if (!S || p.health - dmg > 0) return false;
  const day = game.dayCount || 0;
  if ((p.lastBreathDay ?? -1) === day) return false;
  p.lastBreathDay = day;
  p.health = 1; p.graceT = S.invuln;
  game.slowMo = Math.max(game.slowMo || 0, 0.6);
  game.toast?.('🩸 ÚLTIMO ALIENTO — un golpe más y se acabó. ¡Huye!', 3.2);
  game.events?.emit?.('player.lastbreath', {});
  return true;
}

/* ------------------------------------------------ enemigos */

/** M7A: respiro mínimo entre dos ataques que empiezan contra ti (s). */
export const ATK_GAP = { facil: 0.8, normal: 0.5, dificil: 0.35, pesadilla: 0.22 };

/** ¿Puede este Griever empezar un ataque? (límite de atacantes a la vez) */
export function attackSlotFree(game, g) {
  let max = D_OF(game).enemy.maxAttackers || 99;
  // C0: en un sitio estrecho no caben varios atacando a la vez: uno (dos en
  // un pasillo medio) y los demás esperan su turno detrás, sin amontonarse
  // ni encerrarte de forma injusta. Pesadilla deja uno más.
  const p = game.player;
  // (vale para cualquier ataque contra el jugador: también la embestida o
  // el salto que empiezan a varios metros)
  if (p && g.floor === p.floor) {
    const wd = spaceWidth(game);
    const bonus = game.difficulty === 'pesadilla' ? 1 : 0;
    if (wd < 2.3) max = Math.min(max, 1 + bonus);
    else if (wd < 3.4) max = Math.min(max, 2 + bonus);
  }
  // M7A: aunque haya sitio para varios, no arrancan a la vez: entre un ataque
  // y el siguiente pasa un respiro (más corto cuanto más difícil) para que se
  // puedan leer, parar o esquivar de uno en uno
  if (p && g.floor === p.floor && game.atkStartT != null) {
    const gap = ATK_GAP[game.difficulty] ?? 0.45;
    if (game.time - game.atkStartT < gap && game.time >= game.atkStartT) return false;
  }
  let n = 0;
  for (const o of game.grievers || []) {
    if (o === g || !o.atk || o.dead || o.floor !== g.floor || o.atk.foe) continue;
    if (++n >= max) return false;
  }
  return true;
}

/** C0: anchura libre del sitio donde está el jugador (m), medida a sus dos
    lados en la rejilla y en las dos diagonales; se recalcula 4 veces por segundo. */
export function spaceWidth(game) {
  const p = game.player, w = game.world;
  const c = game._spaceW || (game._spaceW = { t: -1, w: 9, x: 0, y: 0 });
  // se rehace cada 0,25 s o en cuanto el jugador se mueve medio metro (un
  // empujón lo saca del pasillo, o lo mete en él)
  if (game.time != null && Math.abs(game.time - c.t) < 0.25 && Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 0.5) return c.w;
  c.t = game.time ?? 0; c.x = p.x; c.y = p.y;
  if (!w?.circleBlocked) return (c.w = 9);
  const free = (sx, sy) => { let d = 0; for (let k = 0.3; k <= 3.5; k += 0.3) { if (w.circleBlocked(p.floor, p.x + sx * k, p.y + sy * k, 0.12)) break; d = k; } return d; };
  let best = 99;
  for (let a = 0; a < Math.PI; a += Math.PI / 4) { const cx = Math.cos(a), cy = Math.sin(a); best = Math.min(best, free(cx, cy) + free(-cx, -cy) + 0.3); }
  return (c.w = best);
}

/** M5B: ¿puede este Griever lanzarse a perseguirte? Como mucho maxAttackers + 2
    persiguiéndote a la vez (4/5/5/6 según la dificultad); el resto te sigue
    el rastro (búsqueda) a su ritmo. Así un tercer día no es un tren de
    Grievers detrás de ti sin escapatoria. */
export function chaseSlotFree(game, g) {
  const max = (D_OF(game).enemy.maxAttackers || 3) + 2;
  let n = 0;
  for (const o of game.grievers || []) {
    if (o === g || o.dead || !o.active || o.floor !== g.floor || o.state !== 1) continue;
    if (++n >= max) return false;
  }
  return true;
}

/** M5B: cazadores nocturnos (te huelen desde lejos): como mucho 2 + maxAttackers/2 a la vez. */
export function huntSlotFree(game, g) {
  const max = 2 + Math.floor((D_OF(game).enemy.maxAttackers || 3) / 2);
  let n = 0;
  for (const o of game.grievers || []) {
    if (o === g || o.dead || !o.active || o.floor !== g.floor || !(o.hunting > game.time)) continue;
    if (++n >= max) return false;
  }
  return true;
}

/** Nivel mínimo de la zona donde está (x, y, floor) en esta dificultad, o 0. */
export function zoneRequirement(game, x, y, floor) {
  const G = D_OF(game).gates; if (!G || !game.world) return 0;
  // M3: las Ruinas Exteriores exigen nivel según el peligro de cada sector
  const r = game.world.regionAt?.(floor, x, y) || 0;
  if (r > 8 && r !== NO_SECTOR) {
    const need = DANGER_GATES[game.difficulty]?.[sectorByN(r)?.danger || 1] || 0;
    return floor === FL.UNDER ? Math.max(need, G.under || 0) : need;
  }
  if (floor === FL.UNDER) return G.under || 0;
  const s = game.world.regionAt?.(FL.SURFACE, x, y) || 0;
  return (G.sectors && G.sectors[s]) || 0;
}

/** Niveles extra de un Griever si el jugador entra por debajo del nivel
    exigido en la zona del Griever (preparación insuficiente). */
export function zonePressure(game, g) {
  const G = D_OF(game).gates; if (!G) return 0;
  const need = zoneRequirement(game, g.x, g.y, g.floor);
  return need && (game.player?.level || 1) < need ? (G.pressure || 0) : 0;
}

/** Aviso al entrar en una zona por encima del nivel (una vez por zona y día). */
export function checkZoneWarning(game) {
  const p = game.player; if (!p) return;
  const need = zoneRequirement(game, p.x, p.y, p.floor);
  const key = `${p.floor}:${game.world.regionAt?.(p.floor, p.x, p.y) || 0}:${game.dayCount || 0}`;
  if (!need || (p.level || 1) >= need) return;
  game._zoneWarned = game._zoneWarned || new Set();
  if (game._zoneWarned.has(key)) return;
  game._zoneWarned.add(key);
  game.toast?.(`⚠ Zona de nivel ${need} (tienes ${p.level || 1}): aquí los Grievers te superan. Prepárate o retírate.`, 4.2);
}

/** Nivel exigido para forzar una caja de CRUEL (0 = sin exigencia). */
export function crateRequirement(game) { return D_OF(game).gates?.cruelcrate || 0; }

/* ------------------------------------------------ recompensas */

export function coinGain(game, n) { return Math.max(0, Math.round(n * D_OF(game).progression.coins)); }
export function lootRoll(game, chance) { return Math.random() < Math.min(1, chance * D_OF(game).progression.lootChance); }
export function bossReward(game) { return D_OF(game).progression.bossReward || 1; }

/** Reliquias por dificultad: esquirla (cajas de CRUEL) y corazón (élites de
    Pesadilla). Se apuntan con su procedencia para no poder mezclarlas. */
export function grantRelic(game, kind, n = 1) {
  const p = game.player; if (!p) return false;
  if (kind === 'corazon' && game.difficulty !== 'pesadilla') return false;
  p.mats[kind] = (p.mats[kind] || 0) + n;
  p.relicOrigin = game.difficulty;
  return true;
}
export function crateRelic(game) {
  return Math.random() < D_OF(game).progression.relicChance ? grantRelic(game, 'esquirla', 1) : false;
}

export { VARIANTS };
