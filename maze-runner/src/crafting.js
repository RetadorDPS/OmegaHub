/* =============================================================
   Maze Runner — Fabricación, herrería, reparación, mejoras y fusión
   (M6B-2, bloque IV §24–34)

   Todas las operaciones trabajan sobre el inventario de siempre:
     p.mats (materiales y recursos) · p.inv (objetos de la mochila) ·
     p.arrows / p.ammo (flechas) · p.coins · ejemplares de equipo
     (ensureGear(p).on / .bag, src/inventory.js).

   Preparado para el online (§37):
     · cada operación es una función de (estado, petición) → resultado,
       sin tocar la red ni el DOM: un servidor autoritativo puede ejecutar
       el mismo código y el cliente sólo propone;
     · cada petición lleva un `op` (identificador único) y se apunta en
       G.ops: repetir la misma petición (doble toque, reintento de red,
       guardado a medias) no fabrica dos veces;
     · primero se comprueba TODO, después se descuenta y por último se
       entrega: no hay estados intermedios que puedan duplicar o perder.
   ============================================================= */

import { RECIPES, RECIPE_BY_ID, STATIONS, CRAFT_MATS, UPGRADE, FUSION, REPAIR } from './data/recipes.js';
import { MATS } from './explore.js';
import { RESOURCES } from './data/exploration.js';
import { ensureGear, makeInstance, give, defOf, slotOf } from './inventory.js';
import { RARITIES, RARITY_ORDER, WEAPON_DEFS } from './data/items.js';
import { ARMOR } from './camp.js';
import { ARROWS } from './gearstats.js';
import { LIGHT_DEFS } from './data/lights.js';
import { maxRarFor } from './loot.js';

const OPS_KEEP = 80;            // operaciones recordadas (anti-duplicado)
const FORGE_R = 4.5, BENCH_R = 4.5;

/* ---------------------------------------------------------------- materiales */

export function matInfo(id) {
  const m = MATS[id] || CRAFT_MATS[id] || RESOURCES[id];
  return m ? { id, name: m.name, icon: m.icon || '•' } : { id, name: id, icon: '•' };
}
const have = (p, id) => Math.max(0, p.mats?.[id] | 0);
// las bengalas tienen su propio contador (p.flares, tope 8); el resto va en la mochila (p.inv)
const FLARE_MAX = 8;
const invCount = (p, type) => (type === 'flare' ? p.flares | 0 : (p.inv || []).filter((s) => s.type === type).reduce((a, s) => a + (s.n | 0), 0));
const ammoCount = (p, id) => (id === 'flecha_comun' ? p.arrows | 0 : p.ammo?.[id] | 0);

/** Materiales que te faltan para un coste { mats, items, ammo, coins }. */
export function missingFor(p, cost) {
  const out = [];
  for (const [id, n] of Object.entries(cost.mats || {})) if (n > 0 && have(p, id) < n) out.push({ k: 'mat', id, need: n, have: have(p, id), ...matInfo(id) });
  for (const [id, n] of Object.entries(cost.items || {})) if (invCount(p, id) < n) out.push({ k: 'item', id, need: n, have: invCount(p, id), name: id, icon: '•' });
  for (const [id, n] of Object.entries(cost.ammo || {})) if (ammoCount(p, id) < n) out.push({ k: 'ammo', id, need: n, have: ammoCount(p, id), name: ARROWS[id]?.name || id, icon: '➶' });
  if ((cost.coins | 0) > (p.coins | 0)) out.push({ k: 'coins', id: 'coins', need: cost.coins | 0, have: p.coins | 0, name: 'Monedas', icon: '⚙' });
  return out;
}

function takeItems(p, type, n) { pay(p, { items: { [type]: n } }); }

function pay(p, cost) {
  for (const [id, n] of Object.entries(cost.mats || {})) if (n > 0) p.mats[id] = have(p, id) - n;
  for (const [id, n] of Object.entries(cost.items || {})) {
    if (id === 'flare') { p.flares = Math.max(0, (p.flares | 0) - n); continue; }
    let left = n;
    for (let i = p.inv.length - 1; i >= 0 && left > 0; i--) {
      const s = p.inv[i]; if (s.type !== id) continue;
      const k = Math.min(left, s.n); s.n -= k; left -= k;
      if (s.n <= 0) p.inv.splice(i, 1);
    }
  }
  for (const [id, n] of Object.entries(cost.ammo || {})) {
    if (id === 'flecha_comun') p.arrows = (p.arrows | 0) - n; else p.ammo[id] = (p.ammo[id] | 0) - n;
  }
  if (cost.coins) p.coins = (p.coins | 0) - cost.coins;
}

/* ---------------------------------------------------------------- estaciones */

/** Yunques del Laberinto: la antesala de la Cámara del Custodio y los campamentos de exploradores. */
export function anvils(game) {
  const layer = game.disc?.layer || null;
  if (game._anvils && game._anvilsKey === game.world && game._anvilsLayer === layer) return game._anvils;
  game._anvilsKey = game.world; game._anvilsLayer = layer;
  const out = [];
  const ch = game.world?.chamber;
  // la antesala es un rectángulo {x0,y0,x1,y1}: los restos del explorador
  // están en la esquina oeste y el mural en la pared y0; el yunque va en la
  // esquina este del lado y1
  if (ch?.ante) out.push({ id: 'yunque_camara', x: ch.ante.x1 - 3, y: ch.ante.y1 - 1.6, floor: ch.floor, name: 'Yunque de los exploradores' });
  // campamentos: el primer hueco libre alrededor (si ninguno lo está, no hay yunque)
  const w = game.world, free = (f, x, y) => !w?.circleBlocked || !w.circleBlocked(f, x, y, 0.55);
  const OFF = [[1.6, 0.4], [-1.6, 0.4], [0.4, 1.6], [0.4, -1.6], [1.3, 1.3], [-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [2.4, 0], [0, 2.4], [-2.4, 0], [0, -2.4]];
  for (const q of game.disc?.layer?.pois || []) {
    if (q.kind !== 'camp') continue;
    const o = OFF.find(([dx, dy]) => free(q.floor, q.x + dx, q.y + dy));
    if (o) out.push({ id: 'yunque_' + q.id, x: q.x + o[0], y: q.y + o[1], floor: q.floor, name: 'Yunque del campamento' });
  }
  return (game._anvils = out.filter((a) => Number.isFinite(a.x) && Number.isFinite(a.y)));
}

/** Estaciones que tienes a mano ahora. */
export function stationsHere(game) {
  const p = game.player, w = game.world, out = { portatil: true, banco: null, forja: null };
  if (p.floor === 0 && w?.regionAt?.(0, p.x, p.y) === 0) out.forja = { kind: 'area', name: 'Forja de Brann' };
  if (!out.forja) for (const a of anvils(game)) if (a.floor === p.floor && Math.hypot(a.x - p.x, a.y - p.y) < FORGE_R) { out.forja = { kind: 'yunque', name: a.name }; break; }
  const fire = game.pk?.fireNear?.(p, BENCH_R);
  out.banco = fire ? { kind: fire.kind, name: fire.kind === 'area' ? 'Hoguera del Área' : 'Hoguera del refugio' } : out.forja ? { kind: 'forja', name: out.forja.name } : null;
  return out;
}
const stationOk = (st, need) => need === 'portatil' || !!st[need];

/* ---------------------------------------------------------------- recetas */

function unlocked(game, r) {
  const u = r.unlock, p = game.player;
  if (r.only && r.only !== game.difficulty) return false;
  if (!u) return true;
  if (u.found) return have(p, u.found) > 0 || !!ensureGear(p).seenMats?.[u.found];
  if (u.stage != null) return (game.legacy?.stage | 0) >= u.stage;
  if (u.flag) return !!game.progress?.flags?.[u.flag];
  return true;
}
const doneCount = (p, id) => ensureGear(p).made?.[id] | 0;

/** Estado de una receta para la interfaz: visible, posible y qué falta. */
export function recipeState(game, r, st = stationsHere(game)) {
  const p = game.player;
  if (!unlocked(game, r)) return { visible: false };
  const reasons = [];
  if ((p.level || 1) < r.level) reasons.push(`Nivel ${r.level}`);
  if (!stationOk(st, r.station)) reasons.push(STATIONS[r.station].name);
  if (r.limit && doneCount(p, r.id) >= r.limit.max) reasons.push('Ya lo tienes');
  if (r.out.k === 'light' && (p.lights || ['linterna', 'farol']).includes(r.out.id)) reasons.push('Ya lo tienes');
  const missing = missingFor(p, r);
  return { visible: true, ok: !reasons.length && !missing.length, reasons, missing };
}

/** Lista para la interfaz, agrupada por estación. */
export function recipeList(game) {
  const st = stationsHere(game);
  return RECIPES.map((r) => ({ r, s: recipeState(game, r, st) })).filter((x) => x.s.visible);
}

function opSeen(G, op) {
  if (!op) return false;
  G.ops = Array.isArray(G.ops) ? G.ops : [];
  if (G.ops.includes(op)) return true;
  G.ops.push(op); if (G.ops.length > OPS_KEEP) G.ops.splice(0, G.ops.length - OPS_KEEP);
  return false;
}
let _opN = 0;
/** Identificador nuevo para una petición (la interfaz lo genera al pulsar). */
export function newOp(tag = 'op') { return `${tag}-${Date.now().toString(36)}-${(++_opN).toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }

/** Fabrica una receta. Devuelve { ok, msg, out? }. */
export function craft(game, id, op = newOp('craft')) {
  const p = game.player, G = ensureGear(p), r = RECIPE_BY_ID[id];
  if (!r) return { ok: false, msg: 'Receta desconocida' };
  const s = recipeState(game, r);
  if (!s.visible || !s.ok) return { ok: false, msg: s.reasons?.[0] || (s.missing?.length ? `Te falta: ${s.missing.map((m) => `${m.icon}${m.need - m.have} ${m.name}`).join(', ')}` : 'No se puede') };
  const o = r.out;
  // lo que va a la mochila tiene que caber: se mete primero y, si no cabe, se deshace
  if (o.k === 'item' && o.id === 'flare') {
    if ((p.flares | 0) + o.n > FLARE_MAX) return { ok: false, msg: `🎇 Ya llevas ${p.flares} bengalas (máximo ${FLARE_MAX})` };
  } else if (o.k === 'item') {
    let n = 0;
    while (n < o.n && game.addToBag?.(o.id, true)) n++;
    if (n < o.n) { takeItems(p, o.id, n); return { ok: false, msg: '🎒 No te cabe en la mochila' }; }
    takeItems(p, o.id, n);
  }
  if (opSeen(G, op)) return { ok: false, dup: true, msg: 'Ya está hecho' };
  pay(p, r);
  let label = r.name;
  if (o.k === 'arrows') {
    if (o.id === 'flecha_comun') p.arrows = Math.min(99, (p.arrows | 0) + o.n);
    else { p.ammo = p.ammo || {}; p.ammo[o.id] = (p.ammo[o.id] | 0) + o.n; }
  } else if (o.k === 'item' && o.id === 'flare') {
    p.flares = (p.flares | 0) + o.n;
  } else if (o.k === 'item') {
    for (let n = 0; n < o.n; n++) game.addToBag?.(o.id, true);   // ya comprobado que cabe
  } else if (o.k === 'inst') {
    const rar = RARITY_ORDER.indexOf(o.rar) > RARITY_ORDER.indexOf(maxRarFor(game)) ? maxRarFor(game) : o.rar;
    const inst = makeInstance(p, o.def, { rar, from: 'forja', mode: game.difficulty });
    if (inst) give(game, inst);
  } else if (o.k === 'light') {
    p.lights = Array.from(new Set([...(p.lights || ['linterna', 'farol']), o.id]));
    if (LIGHT_DEFS[o.id]?.kind === 'area') p.lampId = o.id;
  } else if (o.k === 'upgrade') {
    p.upgrades = p.upgrades || {};
    p.upgrades[o.id] = (p.upgrades[o.id] | 0) + 1;
  } else if (o.k === 'mat') {
    p.mats[o.id] = have(p, o.id) + o.n;
  }
  G.made = G.made || {}; G.made[id] = (G.made[id] | 0) + 1;
  G.ver = (G.ver || 0) + 1;
  game.audio?.pickup?.();
  return { ok: true, msg: `${r.icon} ${label}`, out: o };
}

/* ---------------------------------------------------------------- equipo: buscar un ejemplar */

export function findInst(game, uid) {
  const G = ensureGear(game.player);
  for (const [slot, inst] of Object.entries(G.on)) if (inst?.uid === uid) return { inst, where: 'on', slot };
  const inst = G.bag.find((x) => x.uid === uid);
  return inst ? { inst, where: 'bag', slot: slotOf(inst.def) } : null;
}
const isWeapon = (def) => !!WEAPON_DEFS[def];
const matFor = (def) => {
  if (isWeapon(def)) return /hueso/.test(def) ? 'hueso' : 'hierro';
  const a = ARMOR[def];
  return a && /saco|cuero|cazador|explorador|hueso/.test(`${def} ${a.set || ''}`) ? 'cuero' : 'hierro';
};

/* ---------------------------------------------------------------- reparación (§28) */

/** Precio de reparar un ejemplar. En el banco sólo se deja al 60 %; en la forja, entero. */
export function repairQuote(game, uid, st = stationsHere(game)) {
  const f = findInst(game, uid); if (!f) return null;
  const { inst } = f, d = defOf(inst.def) || {};
  if (!(inst.durMax > 0)) return { ok: false, msg: 'No se gasta' };
  const target = st.forja ? 1 : st.banco ? 0.6 : 0;
  if (!target) return { ok: false, msg: 'Necesitas una hoguera (hasta el 60 %) o una forja' };
  const worn = Math.max(0, target - inst.dur / inst.durMax);
  if (worn <= 0.001) return { ok: false, msg: target < 1 ? 'Más allá del 60 % hace falta una forja' : 'Está como nueva' };
  const k = (d.tier || 1) + (RARITIES[inst.rar]?.order || 0);
  const mats = { [matFor(inst.def)]: Math.max(1, Math.round(worn * k * REPAIR.matPer * 4)) };
  const coins = st.forja?.kind === 'area' ? Math.max(1, Math.round(worn * k * 6 * REPAIR.coinsPer)) : 0;
  const missing = missingFor(game.player, { mats, coins });
  return { ok: !missing.length, inst, target, mats, coins, missing, from: Math.round(100 * inst.dur / inst.durMax), to: Math.round(100 * target) };
}

export function repair(game, uid, op = newOp('rep')) {
  const q = repairQuote(game, uid);
  if (!q?.ok) return { ok: false, msg: q?.msg || (q?.missing?.length ? `Te falta: ${q.missing.map((m) => `${m.icon}${m.need - m.have} ${m.name}`).join(', ')}` : 'No se puede') };
  const G = ensureGear(game.player);
  if (opSeen(G, op)) return { ok: false, dup: true, msg: 'Ya está hecho' };
  pay(game.player, q);
  q.inst.dur = Math.max(q.inst.dur, Math.round(q.inst.durMax * q.target));
  G.ver = (G.ver || 0) + 1;
  game.audio?.play?.('ui.forge', null);
  return { ok: true, msg: `🔧 ${defOf(q.inst.def)?.name}: ${q.from} % → ${q.to} %` };
}

/** Reparación de campo con un kit (piedra de afilar / remiendos). */
export function fieldRepair(game, kind) {
  const G = ensureGear(game.player);
  const slots = kind === 'kit_afilar' ? ['blade', 'spear', 'bow'].filter((s) => G.on[s] && s === (game.player.weapon === 'bow' ? 'bow' : game.player.weapon === 'spear' ? 'spear' : 'blade')) : ['head', 'torso', 'hands', 'legs', 'feet', 'shield'];
  const amt = kind === 'kit_afilar' ? 0.35 : 0.3;
  let any = false;
  for (const s of slots) {
    const inst = G.on[s];
    if (!inst || !(inst.durMax > 0) || inst.dur >= inst.durMax) continue;
    inst.dur = Math.min(inst.durMax, inst.dur + Math.round(inst.durMax * amt)); any = true;
  }
  if (any) G.ver = (G.ver || 0) + 1;
  return any;
}

/* ---------------------------------------------------------------- mejoras (§29) */

const upgMax = (inst) => UPGRADE.max[inst.rar] ?? 1;

/** Qué cambia al mejorar (antes → después), sin tocar nada. */
export function upgradeQuote(game, uid, st = stationsHere(game)) {
  const f = findInst(game, uid); if (!f) return null;
  const { inst } = f, n = (inst.upg | 0) + 1, max = upgMax(inst);
  const kind = isWeapon(inst.def) ? 'weapon' : 'armor';
  if (n > max) return { ok: false, msg: `Mejora máxima para ${RARITIES[inst.rar]?.name?.toLowerCase() || 'su rareza'} (+${max})`, inst, max };
  if (!st.forja) return { ok: false, msg: 'Las mejoras se hacen en una forja', inst, max };
  const cost = UPGRADE.cost(kind, n);
  const stat = kind === 'weapon' ? 'dmg' : 'red';
  const before = 1 + UPGRADE.per[stat] * (n - 1), after = 1 + UPGRADE.per[stat] * n;
  const missing = missingFor(game.player, cost);
  return { ok: !missing.length, inst, n, max, kind, cost, mats: cost.mats, coins: cost.coins, missing,
    preview: { stat: stat === 'dmg' ? 'daño' : 'protección', before: Math.round((before - 1) * 100), after: Math.round((after - 1) * 100), dur: Math.round(UPGRADE.per.dur * 100) } };
}

export function upgrade(game, uid, op = newOp('upg')) {
  const q = upgradeQuote(game, uid);
  if (!q?.ok) return { ok: false, msg: q?.msg || (q?.missing?.length ? `Te falta: ${q.missing.map((m) => `${m.icon}${m.need - m.have} ${m.name}`).join(', ')}` : 'No se puede') };
  const G = ensureGear(game.player);
  if (opSeen(G, op)) return { ok: false, dup: true, msg: 'Ya está hecho' };
  pay(game.player, q.cost);
  const inst = q.inst;
  inst.upg = q.n;
  const base = inst.durBase || inst.durMax; inst.durBase = base;
  inst.durMax = Math.round(base * (1 + UPGRADE.per.dur * inst.upg));
  inst.dur = inst.durMax;
  G.ver = (G.ver || 0) + 1;
  return { ok: true, msg: `⚒ ${defOf(inst.def)?.name} +${inst.upg}: ${q.preview.stat} +${q.preview.after} %` };
}

/** Bonificación de mejora de un ejemplar (la usa src/gearcalc.js). */
export function upgBonus(inst, stat) {
  const n = Math.min(inst?.upg | 0, upgMax(inst || {}));
  return n > 0 ? UPGRADE.per[stat] * n : 0;
}

/* ---------------------------------------------------------------- fusión (§30) */

const nextRar = (r) => RARITY_ORDER[RARITY_ORDER.indexOf(r) + 1] || null;

/** Parejas que se pueden fundir (misma pieza y misma rareza; en la reserva o puestas). */
export function fusionPairs(game) {
  const G = ensureGear(game.player);
  const all = [...Object.values(G.on).filter(Boolean), ...G.bag];
  const by = {};
  for (const i of all) { if (defOf(i.def)?.unique || i.only || i.var) continue; (by[`${i.def}|${i.rar}`] ||= []).push(i); }
  return Object.values(by).filter((l) => l.length >= 2).map((l) => [l[0], l[1]]);
}

export function fusionQuote(game, uidA, uidB, st = stationsHere(game)) {
  const A = findInst(game, uidA), B = findInst(game, uidB);
  if (!A || !B || uidA === uidB) return { ok: false, msg: 'Elige dos piezas distintas' };
  if (A.inst.def !== B.inst.def || A.inst.rar !== B.inst.rar) return { ok: false, msg: 'Tienen que ser la misma pieza y de la misma rareza' };
  if (defOf(A.inst.def)?.unique || A.inst.only || B.inst.only) return { ok: false, msg: 'Las piezas únicas o exclusivas no se funden' };
  if (A.inst.var || B.inst.var) return { ok: false, msg: 'Las piezas templadas o de Pesadilla no se funden (perderían su temple)' };
  const to = nextRar(A.inst.rar);
  const cap = Math.min(RARITY_ORDER.indexOf(FUSION.maxResult), RARITY_ORDER.indexOf(maxRarFor(game)));
  if (!to || RARITY_ORDER.indexOf(to) > cap) return { ok: false, msg: 'Lo legendario no se fabrica: se encuentra' };
  if (!st.forja) return { ok: false, msg: 'La fusión se hace en una forja' };
  const cost = FUSION.cost[to] || { mats: {}, coins: 0 };
  const missing = missingFor(game.player, cost);
  return { ok: !missing.length, a: A, b: B, to, cost, mats: cost.mats, coins: cost.coins, missing, keepUpg: Math.min(Math.max(A.inst.upg | 0, B.inst.upg | 0), UPGRADE.max[to]) };
}

/** Funde dos ejemplares en uno de la rareza siguiente. `confirmed` es obligatorio: destruye los originales. */
export function fuse(game, uidA, uidB, confirmed, op = newOp('fus')) {
  if (!confirmed) return { ok: false, msg: 'Confirma la fusión: las dos piezas se consumen' };
  const q = fusionQuote(game, uidA, uidB);
  if (!q.ok) return { ok: false, msg: q.msg || `Te falta: ${q.missing.map((m) => `${m.icon}${m.need - m.have} ${m.name}`).join(', ')}` };
  const p = game.player, G = ensureGear(p);
  if (opSeen(G, op)) return { ok: false, dup: true, msg: 'Ya está hecho' };
  // 1) el resultado se crea ANTES de quitar nada (si algo falla, no se pierde)
  const res = makeInstance(p, q.a.inst.def, { rar: q.to, from: 'fusion', mode: game.difficulty });
  if (!res) return { ok: false, msg: 'No se pudo forjar' };
  if (q.keepUpg) { res.upg = q.keepUpg; res.durBase = res.durMax; res.durMax = Math.round(res.durMax * (1 + UPGRADE.per.dur * res.upg)); res.dur = res.durMax; }
  pay(p, q.cost);
  // 2) se quitan los dos originales (si uno estaba puesto, el resultado ocupa su hueco)
  let slotOn = null;
  for (const f of [q.a, q.b]) {
    if (f.where === 'on') { slotOn = f.slot; delete G.on[f.slot]; }
    else { const i = G.bag.findIndex((x) => x.uid === f.inst.uid); if (i >= 0) G.bag.splice(i, 1); }
  }
  if (slotOn) { G.on[slotOn] = res; } else G.bag.push(res);
  G.ver = (G.ver || 0) + 1;
  return { ok: true, msg: `✦ ${defOf(res.def)?.name} ${RARITIES[q.to]?.name?.toLowerCase()}${res.upg ? ` +${res.upg}` : ''}`, inst: res };
}

/* ---------------------------------------------------------------- resumen para el catálogo */
export function craftingSummary() {
  const by = {};
  for (const r of RECIPES) by[r.station] = (by[r.station] || 0) + 1;
  return { recipes: RECIPES.length, byStation: by, arrows: RECIPES.filter((r) => r.out.k === 'arrows').length };
}
