import { ARMOR_SETS, SET_BY_PIECE } from '../src/data/armorsets.js';
import { RARITY_ORDER } from '../src/data/items.js';
import { CLASSES } from '../src/data/classes.js';
import { registry, suits, slots, helms, fauna, treasures, fromInventory } from './registro.js';

// Proyección de sólo lectura. Los huecos ausentes no conceden piezas.
const bySet = {
  saco: 0,
  cuero: 2,
  caparazon: 13,
  brann: 14,
  cruel: 15,
  explorador: 3,
  cazador: 4,
  hueso: 6,
  guerrero: 12,
  antiguo: 17,
  custodio: 19,
};
export const pieces = new Map();
for (const suit of suits)
  for (const [i, id] of suit.pieces.entries())
    pieces.set(id, { ...suit, id, parent: suit.id, slot: slots[i + 1] });
export function equipment(p) {
  const on = p.gear?.on || {},
    gear = {};
  for (const [slot, inst] of Object.entries(on)) {
    if (!inst) continue;
    if (slots.includes(slot)) {
      const id = SET_BY_PIECE[inst.def],
        suit = suits[bySet[id]];
      if (!suit || ARMOR_SETS.find((s) => s.id === id)?.pieces[slot] !== inst.def) continue;
      gear[slot] = slot === 'head' ? helms[suit.i].id : suit.id + '.' + slot;
    } else {
      const item = fromInventory(inst);
      if (item && item.slot === slot) gear[slot] = item.id;
    }
  }
  return gear;
}
export function classPreview(id) {
  if (!Object.hasOwn(CLASSES, id)) return null;
  const [i, held] = { guerrero: [14, 'espada'], arquero: [7, 'arco'], mago: [9, 'baston'] }[id] || [];
  return suits[i] ? { suit: suits[i].id, item: 'a04.' + held + '.01' } : null;
}
export function enemyVisual(gv, proposal) {
  if (proposal) {
    const row = registry.get(proposal);
    if (['alfa', 'guardian', 'salvaje'].includes(row?.category)) return row;
  }
  return fauna.find((f) => f.base && f.base === gv?.spec) || null;
}
export function dropVisual(inst) {
  const data = fromInventory(inst);
  if (data) return { item: data.id };
  const n = {
    cofre: 0,
    bolsa: 1,
    coins: 2,
    gema: 3,
    pocion: 4,
    hierro: 5,
    hongo: 6,
    reliquia: 7,
    pico: 8,
    tela: 9,
    food: 10,
  }[inst?.type];
  return treasures[n]
    ? { item: treasures[n].id, rarity: Math.max(0, Math.floor(RARITY_ORDER.indexOf(inst.rar) / 2)) }
    : null;
}
