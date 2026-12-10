/* =============================================================
   Maze Runner — Herramientas de luz del jugador y de los compañeros
   (M6A, complemento). La parte de dibujo está en src/lightrig.js.

   · Linterna (haz): la de siempre (`p.flashOn`, botón 🔦 LUZ, tecla F).
   · Farol de cintura (área): `p.lampOn` (acceso rápido 🏮 FAROL, tecla V).
     No ocupa ninguna mano: se puede pelear, tensar el arco, trepar o
     agacharse con él encendido. Las dos herramientas son independientes:
     se pueden llevar las dos, una o ninguna.
   · `p.lampId` dice qué farol llevas (catálogo src/data/lights.js); la 6B
     podrá cambiarlo por uno mejorado sin tocar este archivo.
   · Los compañeros (expedición asistida y cooperativo) encienden su farol
     cuando oscurece o bajo tierra; no gastan nada.
   Las partidas antiguas no tienen `lampOn`: empiezan con el farol apagado.
   ============================================================= */

import { FL } from './world.js';
import { LIGHT_DEFS, LAMP_RANGE } from './data/lights.js';

export const DEFAULT_LAMP = 'farol';

export function lampDef(p) {
  const d = LIGHT_DEFS[p?.lampId] || LIGHT_DEFS[DEFAULT_LAMP];
  return d;
}

/** ¿Está oscuro alrededor de alguien? (noche, atardecer cerrado o bajo tierra). */
export function isDark(game, floor) {
  if (floor === FL.UNDER) return true;
  if (game.isNight) return true;
  return (game.warnStage || 0) >= 2;
}

/** Enciende o apaga el farol del jugador. */
export function toggleLamp(game) {
  const p = game.player;
  if (!p) return false;
  if (!p.lampOn && !(p.battery > 0)) { game.toast?.('🏮 El farol no enciende: sin batería (usa una de la mochila)', 2.4); return false; }
  p.lampOn = !p.lampOn;
  game.audio?.click?.();
  if (p.lampOn && !game._lampTip) {
    game._lampTip = true;
    game.toast?.('🏮 Farol encendido: luz cálida alrededor, con las manos libres', 2.2);
  }
  return p.lampOn;
}

/** Consumo del farol (comparte la batería con la linterna). */
export function lampTick(game, dt) {
  const p = game.player;
  if (!p?.lampOn) return;
  const d = lampDef(p);
  if (d.fuel !== 'battery' || !(p.battery > 0)) {
    if (d.fuel === 'battery') { p.lampOn = false; game.toast?.('⚠ El farol se apaga: sin batería — usa una de la mochila', 2.6); }
    return;
  }
  const drain = d.drain * (p.floor === FL.UNDER ? d.underMul : 1);
  p.battery = Math.max(0, p.battery - drain * dt);
}

/** Multiplicador del alcance elegido en Opciones. */
export function lampRangeMul(game) {
  const v = game.lampRange;
  return typeof v === 'number' && isFinite(v) ? Math.max(LAMP_RANGE.min, Math.min(LAMP_RANGE.max, v)) : 1;
}
