/* =============================================================
   Maze Runner — Fase 2 (E2): variantes de objetos por dificultad

   Una variante (Templado, de Pesadilla…) se aplica SOBRE la pieza que
   llevas en un hueco (arma, arco, cabeza, torso…). No crea ids nuevos de
   objeto: el modelo 3D, la tienda y el guardado siguen usando los mismos
   ids de siempre, y la variante vive aparte en `player.gearVar`:

     gearVar.blade = { v: 'pesadilla', base: 'espada_brann', origin: 'pesadilla', day: 4 }

   · `base`: la pieza exacta mejorada. Si cambias de pieza, la variante deja
     de aplicarse (se queda con la pieza vieja, que ya no llevas).
   · `origin`: la dificultad de la partida en que se consiguió. Una variante
     exclusiva sólo funciona en su dificultad: no se puede pasar a otra
     partida o modo para romper su equilibrio (ver sanitizeGear).
   ============================================================= */

import { VARIANTS, VARIANT_SLOTS, DIFFICULTY_TABLE } from './data/difficulty.js';

const ARMOR_SLOTS = ['head', 'torso', 'arms', 'hands', 'legs', 'feet'];

/** Id de la pieza equipada en un hueco (o null). */
export function slotBase(p, slot) {
  if (slot === 'blade') return p.weapons?.includes('machete') ? (p.bladeId || null) : null;
  if (slot === 'bow') return p.weapons?.includes('bow') ? (p.bowId || null) : null;
  return p.armor?.[slot] || null;
}

/** Variante activa de un hueco (definición) o null. */
export function variantOf(p, slot, runDiff) {
  const e = p.gearVar?.[slot];
  if (!e) return null;
  const V = VARIANTS[e.v];
  if (!V || e.base !== slotBase(p, slot)) return null;
  if (V.exclusive && (e.origin !== V.exclusive || (runDiff && runDiff !== V.exclusive))) return null;
  return V;
}

export function dmgMul(p, slot, runDiff) { return variantOf(p, slot, runDiff)?.dmg || 1; }
export function armorMul(p, slot, runDiff) { return variantOf(p, slot, runDiff)?.armor || 1; }

/** ¿Se puede aplicar la variante `vid` al hueco? Devuelve '' o el motivo. */
export function canApply(game, slot, vid) {
  const p = game.player, V = VARIANTS[vid];
  if (!V || !VARIANT_SLOTS.includes(slot)) return 'No existe';
  if (V.exclusive && game.difficulty !== V.exclusive) return `Sólo en ${V.exclusive === 'pesadilla' ? 'Pesadilla' : V.exclusive}`;
  const base = slotBase(p, slot);
  if (!base) return slot === 'blade' ? 'Necesitas un arma de filo' : slot === 'bow' ? 'Necesitas un arco' : 'No llevas nada en ese hueco';
  const cur = variantOf(p, slot, game.difficulty);
  if (cur && cur.id === vid) return 'Ya lo está';
  if (cur && VARIANTS[vid].dmg <= cur.dmg) return `Ya es ${cur.name}`;
  for (const [k, n] of Object.entries(V.cost || {})) if ((p.mats?.[k] || 0) < n) return k === 'corazon' ? 'Necesitas un Corazón de Pesadilla (abate al Acorazado)' : 'Necesitas una Esquirla de CRUEL (cajas del subsuelo)';
  return '';
}

/** Aplica la variante (cobra su coste). Devuelve true si se aplicó. */
export function applyVariant(game, slot, vid) {
  if (canApply(game, slot, vid)) return false;
  const p = game.player, V = VARIANTS[vid];
  for (const [k, n] of Object.entries(V.cost || {})) p.mats[k] -= n;
  p.gearVar = p.gearVar || {};
  p.gearVar[slot] = { v: vid, base: slotBase(p, slot), origin: game.difficulty, day: game.dayCount || 0 };
  return true;
}

/** Al cargar: quita variantes que no pertenecen a esta partida (exclusivas
    de otra dificultad o con datos imposibles). Devuelve cuántas quitó. */
export function sanitizeGear(game) {
  const p = game.player; if (!p) return 0;
  let n = 0;
  if (!p.gearVar || typeof p.gearVar !== 'object' || Array.isArray(p.gearVar)) { p.gearVar = {}; return 0; }
  for (const slot of Object.keys(p.gearVar)) {
    const e = p.gearVar[slot], V = e && VARIANTS[e.v];
    const bad = !VARIANT_SLOTS.includes(slot) || !V || typeof e.base !== 'string'
      || (V.exclusive && (e.origin !== V.exclusive || game.difficulty !== V.exclusive))
      || (e.origin && e.origin !== game.difficulty);
    if (bad) { delete p.gearVar[slot]; n++; }
  }
  if (p.mats && game.difficulty !== 'pesadilla' && p.mats.corazon) { p.mats.corazon = 0; n++; }
  if (p.mats && game.difficulty !== 'pesadilla' && p.mats.sello) { p.mats.sello = 0; n++; } // M4B
  return n;
}

/** Etiqueta para la interfaz: { name, color, icon, rarity, origin } o null. */
export function variantTag(p, slot, runDiff) {
  const V = variantOf(p, slot, runDiff);
  if (!V) return null;
  const o = DIFFICULTY_TABLE[p.gearVar?.[slot]?.origin];
  return { name: V.name, color: V.color, icon: V.icon, rarity: V.rarity, origin: o ? `forjada en ${o.name}` : '' };
}

export { ARMOR_SLOTS };
