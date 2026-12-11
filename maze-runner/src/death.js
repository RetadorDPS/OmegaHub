/* =============================================================
   Maze Runner — Fase 2 (E2): la muerte como transacción

   Antes (v15.2): al morir se marcaba la partida («resurrección gastada»)
   y la pérdida de monedas se aplicaba DESPUÉS, al pulsar «Revivir». Si
   cerrabas el juego en la pantalla de muerte, la pérdida no ocurría: la
   muerte quedaba registrada a medias.

   Ahora, en el mismo instante de morir y en un solo paso:
     1. se calculan TODAS las penalizaciones de la dificultad (tabla en
        src/data/difficulty.js) con los penalizadores registrados aquí;
     2. se aplican al estado de la partida (piezas, mochila, experiencia…);
     3. el corredor queda ya en la fogata del Área;
     4. el llamador guarda la partida con UNA sola escritura.
   Cerrar el juego en la pantalla de muerte ya no evita nada: al volver,
   estás en el Área con las pérdidas aplicadas.

   Penalizadores: cada sistema registra qué le pasa al morir. Los sistemas
   futuros (durabilidad, clases, habilidades…) añaden el suyo con
   `registerPenalty` sin tocar este archivo (ADR-006).
   ============================================================= */

import { D_OF, refreshPlayerStats } from './rules.js';
import { xpForLevel, levelFromXp, applyLevel } from './rpg.js';
import { Item, ITEM_DEFS } from './entities.js';
import { MATS } from './explore.js';
import { ARMOR } from './camp.js';
import { stash, ensureGear } from './inventory.js';

const PENALTIES = [];

/** Registra un penalizador: fn(ctx) con ctx = { game, p, policy, report, pack }. */
export function registerPenalty(id, fn, order = 50) {
  const i = PENALTIES.findIndex((x) => x.id === id);
  if (i >= 0) PENALTIES.splice(i, 1);
  PENALTIES.push({ id, fn, order });
  PENALTIES.sort((a, b) => a.order - b.order);
}

/** Pruebas (tools/test-arsenal.mjs): aplica una sola penalización registrada. */
export function __penaltyForTest(id, ctx) { PENALTIES.find((x) => x.id === id)?.fn(ctx); }

const lossOf = (n, k) => Math.max(0, Math.min(n, Math.round(n * k)));

/* ------------------------------------------------ penalizadores de serie */

// piezas ⚙: se pierden (no van a la mochila)
registerPenalty('coins', ({ p, policy, report }) => {
  const lost = lossOf(p.coins || 0, policy.coinLoss || 0);
  p.coins = (p.coins || 0) - lost;
  if (lost) report.lost.push(`${lost} piezas ⚙`);
}, 10);

// consumibles de la mochila (botiquines, raciones, baterías…)
registerPenalty('consumables', ({ p, policy, report, pack }) => {
  const k = policy.consumableLoss || 0; if (!k) return;
  for (const s of p.inv || []) {
    const n = pack ? s.n : lossOf(s.n, k);
    if (!n) continue;
    s.n -= n;
    if (pack) pack.inv.push({ type: s.type, n });
    else report.lost.push(`${n}× ${(ITEM_DEFS[s.type]?.label || s.type).toLowerCase()}`);
  }
  p.inv = (p.inv || []).filter((s) => s.n > 0);
}, 20);

// materiales de la forja (no las reliquias: se ganan con mucho riesgo)
registerPenalty('mats', ({ p, policy, report, pack }) => {
  const k = policy.matLoss || 0; if (!k || !p.mats) return;
  for (const key of ['hierro', 'cuero', 'aguijon', 'circuito']) {
    const n = pack ? (p.mats[key] || 0) : lossOf(p.mats[key] || 0, k);
    if (!n) continue;
    p.mats[key] -= n;
    if (pack) pack.mats[key] = n; else report.lost.push(`${n} ${MATS[key]?.icon || ''} ${(MATS[key]?.name || key).toLowerCase()}`);
  }
}, 30);

// flechas y bengalas
registerPenalty('ammo', ({ p, policy, report, pack }) => {
  const k = policy.ammoLoss || 0; if (!k) return;
  const a = pack ? (p.arrows || 0) : lossOf(p.arrows || 0, k);
  if (a) { p.arrows -= a; if (pack) pack.arrows = a; else report.lost.push(`${a} flechas`); }
  for (const t of Object.keys(p.ammo || {})) {
    const n = pack ? (p.ammo[t] || 0) : lossOf(p.ammo[t] || 0, k);
    if (!n) continue;
    p.ammo[t] -= n;
    if (pack) pack.ammo[t] = n; else report.lost.push(`${n} ${t.replace('flecha_', 'flechas de ')}`);
  }
  const f = pack ? (p.flares || 0) : lossOf(p.flares || 0, k);
  if (f) { p.flares -= f; if (pack) pack.flares = f; else report.lost.push(`${f} bengalas`); }
}, 40);

// armadura: una pieza (la de menos protección, para que la muerte duela
// sin dejarte desnudo) cae con la mochila — con su variante
registerPenalty('armor', ({ p, policy, pack }) => {
  if (!pack || !(policy.armorLoss > 0)) return;
  const worn = Object.entries(p.armor || {}).filter(([, id]) => id && ARMOR[id]);
  if (!worn.length) return;
  worn.sort((a, b) => ARMOR[a[1]].red - ARMOR[b[1]].red);
  for (const [slot, id] of worn.slice(0, policy.armorLoss)) {
    pack.armor[slot] = id;
    if (p.gearVar?.[slot]) { pack.gearVar[slot] = p.gearVar[slot]; delete p.gearVar[slot]; }
    // M6A: el ejemplar (rareza, afijos, desgaste) viaja con la mochila; si se
    // quedara en p.gear la reconciliación lo guardaría en la reserva y la pieza
    // existiría dos veces
    const inst = p.gear?.on?.[slot];
    if (inst) { (pack.gearInst ||= {})[slot] = inst; delete p.gear.on[slot]; p.gear.ver = (p.gear.ver || 0) + 1; }
    p.armor[slot] = null;
  }
}, 45);

// experiencia: parte de la del nivel actual; como mucho `maxLevelLoss` niveles
registerPenalty('xp', ({ game, p, policy, report }) => {
  if (!(policy.xpLoss > 0) || !game.progress) return;
  const L = p.level || 1, xp = game.progress.xp || 0;
  const band = xpForLevel(L + 1) - xpForLevel(L);
  const floor = xpForLevel(Math.max(1, L - (policy.maxLevelLoss || 0)));
  const nx = Math.max(floor, xp - Math.round(band * policy.xpLoss));
  if (nx >= xp) return;
  game.progress.xp = nx;
  const NL = levelFromXp(nx);
  report.lost.push(`${xp - nx} de experiencia`);
  if (NL < L) { applyLevel(p, NL); report.levelLost = L - NL; report.lost.push(`nivel ${L} → ${NL}`); }
}, 60);

// penalización temporal de estadísticas (hasta el amanecer)
registerPenalty('injury', ({ p, policy, report, game }) => {
  const I = policy.injury; if (!I) return;
  const mods = {};
  for (const k of ['maxHealth', 'damage', 'staminaRegen', 'healthRegen', 'armor', 'staminaMax']) if (I[k] != null) mods[k] = I[k];
  p.injury = { name: I.name, icon: I.icon, until: I.until, day: game.dayCount || 0, mods };
  report.injury = `${I.icon} ${I.name} hasta el amanecer`;
}, 70);

/* ------------------------------------------------ transacción */

/** Aplica la muerte según la dificultad. Devuelve el informe:
    { permadeath, lost[], kept[], pack?, packLost?, levelLost?, injury? }.
    Si no es muerte permanente, deja al corredor ya en la fogata. */
export function applyDeath(game) {
  const D = D_OF(game), policy = D.death, p = game.player;
  const report = { difficulty: D.id, permadeath: !!policy.permadeath, lost: [], kept: [], day: (game.dayCount || 0) + 1, level: p.level || 1 };
  if (policy.permadeath) return report;

  // la mochila anterior, si no la recuperaste, se pierde para siempre
  const old = (game.items || []).filter((it) => it.type === 'lostpack' && !it.taken);
  if (old.length) { for (const it of old) it.taken = true; report.packLost = true; }

  const pack = policy.dropBackpack
    ? { inv: [], mats: {}, ammo: {}, arrows: 0, flares: 0, armor: {}, gearVar: {}, day: report.day, x: p.x, y: p.y, floor: p.floor }
    : null;
  const ctx = { game, p, policy, report, pack, D };
  for (const pen of PENALTIES) {
    try { pen.fn(ctx); } catch (e) { console.warn('penalizador', pen.id, e); }
  }
  if (pack && packHasSomething(pack)) {
    const it = new Item(p.x, p.y, p.floor, 'lostpack');
    it.contents = pack;
    game.items.push(it);
    report.pack = describePack(pack);
  }

  // conservado (para que el jugador sepa qué NO ha perdido)
  report.kept.push(`nivel ${p.level || 1}`);
  if (p.weapons?.length > 1) report.kept.push('tus armas');
  if (Object.values(p.armor || {}).some(Boolean)) report.kept.push('tu armadura puesta');

  refreshPlayerStats(game);
  respawnAtCamp(game, policy.respawnHealth ?? 0.55);
  game.progress?.addDiary?.(`✚ Los Medicuras te sacaron del Laberinto medio muerto (día ${report.day}).`);
  p.deaths = (p.deaths || 0) + 1;
  return report;
}

function packHasSomething(k) {
  return k.inv.length || Object.values(k.mats).some((n) => n > 0) || Object.values(k.ammo).some((n) => n > 0) || k.arrows || k.flares || Object.keys(k.armor).length;
}

export function describePack(k) {
  const out = [];
  for (const s of k.inv || []) out.push(`${s.n}× ${(ITEM_DEFS[s.type]?.label || s.type).toLowerCase()}`);
  for (const [m, n] of Object.entries(k.mats || {})) if (n) out.push(`${n} ${(MATS[m]?.name || m).toLowerCase()}`);
  if (k.arrows) out.push(`${k.arrows} flechas`);
  for (const [t, n] of Object.entries(k.ammo || {})) if (n) out.push(`${n} ${t.replace('flecha_', 'flechas de ')}`);
  if (k.flares) out.push(`${k.flares} bengalas`);
  for (const id of Object.values(k.armor || {})) if (id) out.push(ARMOR[id]?.name || id);
  return out;
}

/** El corredor despierta junto a la fogata. */
export function respawnAtCamp(game, healthK) {
  const p = game.player, w = game.world, c = game.camp;
  const spot = c ? { x: c.fire.x + 1.5, y: c.fire.y + 1.5 } : { x: w.spawn.x, y: w.spawn.y };
  const f = w.nearestFloor(0, spot.x, spot.y) || spot;
  p.floor = 0; p.x = f.x; p.y = f.y;
  p.health = Math.max(1, Math.round(p.maxHealth * healthK)); p.stamina = p.maxStamina;
  p.atk = null; p.draw = 0; p.dodge = null; p.hitT = 0; p.hurtT = 0; p.acidT = 0; p.poisonT = 0; p.webT = 0;
  p.fall = null; p.fallY = 0; p.vx = 0; p.vy = 0;
  for (const g of game.grievers || []) { if (g.state === 1) { g.state = 2; g.alertTimer = 0; } g.atk = null; }
}

/** Recoger la mochila perdida: vuelve todo lo que cabe; lo que no, se
    queda en ella (nada se duplica ni desaparece). Devuelve true si quedó vacía. */
export function recoverPack(game, item) {
  const p = game.player, k = item.contents || {};
  const got = [];
  for (const s of k.inv || []) {
    let moved = 0;
    while (s.n > 0 && game.addToBag(s.type)) { s.n--; moved++; }
    if (moved) got.push(`${moved}× ${s.type}`);
  }
  k.inv = (k.inv || []).filter((s) => s.n > 0);
  for (const [m, n] of Object.entries(k.mats || {})) if (n) { p.mats[m] = (p.mats[m] || 0) + n; got.push(`${n} ${m}`); k.mats[m] = 0; }
  if (k.arrows) { p.arrows = (p.arrows || 0) + k.arrows; got.push(`${k.arrows} flechas`); k.arrows = 0; }
  for (const [t, n] of Object.entries(k.ammo || {})) if (n) { p.ammo[t] = (p.ammo[t] || 0) + n; k.ammo[t] = 0; }
  if (k.flares) { const room = Math.max(0, 8 - (p.flares || 0)), n = Math.min(room, k.flares); p.flares = (p.flares || 0) + n; k.flares -= n; if (n) got.push(`${n} bengalas`); }
  for (const [slot, id] of Object.entries(k.armor || {})) {
    const cur = p.armor[slot];
    const inst = k.gearInst?.[slot];
    if (!cur || (ARMOR[id]?.red || 0) > (ARMOR[cur]?.red || 0)) {
      if (inst) {                          // M6A: vuelve el mismo ejemplar
        const g = ensureGear(p), old = g.on[slot];
        if (old) stash(game, old);
        g.on[slot] = inst; g.ver = (g.ver || 0) + 1;
      }
      p.armor[slot] = id;
      if (k.gearVar?.[slot]) { p.gearVar = p.gearVar || {}; p.gearVar[slot] = k.gearVar[slot]; }
      got.push(ARMOR[id]?.name || id);
    } else if (inst) {                     // ya llevas algo mejor: a la reserva
      stash(game, inst);
      got.push(`${ARMOR[id]?.name || id} (a la reserva)`);
    }
    if (k.gearInst) delete k.gearInst[slot];
    delete k.armor[slot];
  }
  const empty = !packHasSomething(k);
  return { empty, got };
}
