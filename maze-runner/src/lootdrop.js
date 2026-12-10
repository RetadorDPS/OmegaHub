/* =============================================================
   Maze Runner — Botín físico (M6B-2 §3)

   Lo que suelta una criatura abatida ya no salta a la mochila: queda en
   el suelo, junto al cuerpo, en una bolsa ('lootbag') que se recoge al
   pasar por encima (como la mochila perdida o la bolsa de un compañero).

   · Lo valioso se distingue: la bolsa lleva la rareza de su mejor pieza
     (aro de color en el suelo; desde raro, una columna de luz tenue que
     se ve de lejos; ver render3d.js). Si la bolsa lleva una sola pieza de
     equipo, se ve el arma o la pieza misma sobre el suelo.
   · No desaparece antes de tiempo: lo común aguanta LOOT_DAYS días; lo
     raro o mejor no caduca nunca.
   · Tope de objetos persistentes: como mucho MAX_BAGS bolsas. Una bolsa
     nueva junto a otra (MERGE_R) se mete en ella. Si aun así se pasa del
     tope, se va la bolsa común más antigua (nunca una valiosa si hay
     comunes).
   · Sin duplicados: cada entrada sale de la bolsa al recogerla y la bolsa
     se guarda con la partida (save.js guarda game.items tal cual). Si no
     cabe todo, lo que sobra se queda en la bolsa.
   · Cooperativo: el botín de equipo sigue entregándose como antes (el
     anfitrión manda; ver coop.js). Las bolsas son de la partida individual.
   ============================================================= */

import { Item } from './entities.js';
import { RARITIES } from './data/items.js';
import { give, defOf, ensureGear } from './inventory.js';
import { MATS } from './explore.js';

export const MAX_BAGS = 36;
export const MERGE_R = 2.2;
export const LOOT_DAYS = 4;
const VALUABLE = 2;   // orden de rareza desde el que una bolsa es «valiosa» (raro)

const rarOrder = (r) => RARITIES[r]?.order ?? 0;

/** Mejor rareza de las piezas de una bolsa. */
function bestRar(pack) {
  let best = null;
  for (const e of pack) if (e.k === 'inst' && e.inst && (!best || rarOrder(e.inst.rar) > rarOrder(best))) best = e.inst.rar;
  return best;
}
function refresh(it) {
  it.rar = bestRar(it.pack) || 'comun';
  const insts = it.pack.filter((e) => e.k === 'inst');
  it.show = insts.length === 1 && it.pack.length <= 3 ? insts[0].inst.def : null;   // la pieza misma, en el suelo
  it.ver = (it.ver || 0) + 1;
}

/** ¿Hay que usar bolsas físicas en esta partida? */
export function physicalLoot(game) { return !game.coop?.active && !game._coopRun; }

/** Recoge las entradas de botín en una lista (para rollLoot … to:). */
export function collector(list) { return (inst) => { list.push({ k: 'inst', inst }); return true; }; }

/**
 * Deja una bolsa con `entries` ({k:'inst',inst} | {k:'mat',id,n} | {k:'coins',n} | {k:'item',id,n} | {k:'arrows',n})
 * en (x, y). Devuelve la bolsa (o la existente donde se metió), o null si no había nada.
 */
export function dropLoot(game, x, y, floor, entries, opts = {}) {
  entries = (entries || []).filter((e) => e && (e.k === 'inst' ? e.inst : (e.n | 0) > 0));
  if (!entries.length) return null;
  const w = game.world;
  const items = game.items || (game.items = []);
  // ¿hay una bolsa al lado? se mete en ella (menos objetos en el mundo)
  let bag = null, bd = MERGE_R;
  for (const it of items) {
    if (it.taken || it.type !== 'lootbag' || it.floor !== floor) continue;
    const d = Math.hypot(it.x - x, it.y - y);
    if (d < bd) { bd = d; bag = it; }
  }
  if (!bag) {
    const s = w?.nearestFloor?.(floor, x, y, 3) || { x, y };
    bag = new Item(s.x, s.y, floor, 'lootbag');
    bag.pack = [];
    bag.day = game.dayCount || 1;
    bag.src = opts.src || 'kill';
    items.push(bag);
  }
  for (const e of entries) bag.pack.push(e.k === 'inst' ? { k: 'inst', inst: e.inst } : { ...e });
  if (opts.name) bag.owner = opts.name;
  refresh(bag);
  enforceCap(game);
  if (rarOrder(bag.rar) >= VALUABLE) game.progress?.discover?.('lootbag_rar', '✦ Algo brilla en el suelo: lo valioso deja una columna de luz. Las bolsas no se van; lo raro, nunca.', 10);
  else game.progress?.discover?.('lootbag1', '👝 Lo que sueltan las criaturas queda en el suelo, junto al cuerpo. Pasa por encima para recogerlo.', 8);
  return bag;
}

/** Tope de bolsas y caducidad de lo común. */
export function enforceCap(game) {
  const day = game.dayCount || 1;
  const bags = (game.items || []).filter((it) => !it.taken && it.type === 'lootbag');
  for (const b of bags) if (rarOrder(b.rar) < VALUABLE && day - (b.day || day) >= LOOT_DAYS) b.taken = true;
  let alive = bags.filter((b) => !b.taken);
  while (alive.length > MAX_BAGS) {
    const common = alive.filter((b) => rarOrder(b.rar) < VALUABLE);
    const pool = common.length ? common : alive;
    pool.sort((a, b) => (a.day || 0) - (b.day || 0));
    pool[0].taken = true;
    alive = alive.filter((b) => !b.taken);
  }
  if ((game.items || []).length > 600) game.items = game.items.filter((it) => !it.taken);
}

/** Recoge una bolsa (game.pickup). true si quedó vacía. */
export function takeBag(game, item) {
  const p = game.player;
  const left = [], got = [];
  for (const e of item.pack || []) {
    if (e.k === 'inst' && e.inst) {
      give(game, e.inst);
      const R = RARITIES[e.inst.rar];
      got.push(`${R && R.order ? ['', '◇ ', '◆ ', '❖ ', '★ ', '✸ '][R.order] : ''}${defOf(e.inst.def)?.name || e.inst.def}`);
      if (R?.order >= 3) game.progress?.addDiary?.(`❖ Equipo ${R.name.toLowerCase()}: ${defOf(e.inst.def)?.name}.`);
    } else if (e.k === 'mat') { p.mats[e.id] = (p.mats[e.id] || 0) + (e.n | 0); got.push(`${MATS[e.id]?.icon || ''}${e.n}`); }
    else if (e.k === 'coins') { p.coins = (p.coins || 0) + (e.n | 0); got.push(`⚙${e.n}`); }
    else if (e.k === 'arrows') { p.arrows = Math.min(60, (p.arrows || 0) + (e.n | 0)); got.push(`➶${e.n}`); }
    else if (e.k === 'item') { let n = e.n | 0; while (n > 0 && game.addToBag(e.id, true)) n--; if (n > 0) left.push({ ...e, n }); if (n < e.n) got.push(`${e.n - n} ${e.id}`); }
  }
  item.pack = left;
  refresh(item);
  ensureGear(p).ver = (ensureGear(p).ver || 0) + 1;
  if (got.length) {
    game.audio?.pickup?.();
    game.toast?.(`👝 Recoges: ${got.slice(0, 4).join(', ')}${got.length > 4 ? '…' : ''}${left.length ? ' (no te cabe todo)' : ''}`, 3);
  } else if (game.time - (item._fullT ?? -9) > 5) { item._fullT = game.time; game.toast?.('👝 No te cabe nada de esta bolsa', 2); }
  return left.length === 0;
}

/** Bolsas vivas (para pruebas y el catálogo). */
export function bagStats(game) {
  const bags = (game.items || []).filter((it) => !it.taken && it.type === 'lootbag');
  const byRar = {};
  for (const b of bags) byRar[b.rar] = (byRar[b.rar] || 0) + 1;
  return { n: bags.length, byRar, entries: bags.reduce((a, b) => a + b.pack.length, 0) };
}
