/* =============================================================
   Misión 6B-1 — Plantel de compañeros de la partida normal.

   Lo que es PERSISTENTE de cada compañero (se guarda en la ranura de la
   partida, campo opcional `crew`; las partidas de antes no lo traen y
   empiezan sin plantel). Lo que hace en el mundo (moverse, combatir,
   explorar) es de src/squad.js: un único sistema para la expedición
   asistida y para la partida normal (reglas distintas).

   · Candidatos: esperan en el Área. Se eligen con la semilla de la
     partida y el día (misma partida, mismos candidatos) y se renuevan al
     amanecer. Reclutar es gratis; el límite es CREW_MAX a la vez.
   · Cada compañero: nombre, aspecto, rol, nivel, experiencia, vida,
     equipo (ejemplares del catálogo de la M6A: los mismos objetos que
     los tuyos, con rareza, afijos y desgaste), bolsa, estado y
     estadísticas (abatidos, días, cofres).
   · Equipo: se lo das desde tu reserva y lo que llevaba vuelve a tu
     reserva. Un ejemplar está en un solo sitio (sin duplicados).
   · Bolsa: lo que encuentra en sus expediciones (equipo, materiales,
     piezas ⚙, botiquines, raciones, flechas). Te la entrega cuando estás
     a su lado o en el Área.
   · Muerte: si muere (reglas de src/data/crew.js), deja su bolsa y su
     equipo en el suelo (objeto 'crewpack'): se puede recuperar.
   ============================================================= */
import { ROLES, ROLE_ORDER, CREW_MAX, CANDIDATES, LEVEL_LEAD, CREW_BAG, CREW_XP,
  crewLevelFromXp, crewStats, crewXpFor, NAMES_F, NAMES_M, HAIR_F, HAIR_M, HAIR_COLORS, SKINS } from './data/crew.js';
import { WEAPON_DEFS, oneHanded } from './data/items.js';
import { ARMOR } from './camp.js';
import { makeInstance, defOf, slotOf, ensureGear, stash, instValue } from './inventory.js';
import { weaponStats, bowMods, armorReduction } from './gearcalc.js';
import { BOWS } from './gearstats.js';

export const CREW_FORMAT = 1;
const ARMOR_SLOTS = ['head', 'torso', 'arms', 'hands', 'legs', 'feet'];
const WEAPON_SLOTS = ['blade', 'spear', 'bow', 'shield'];

/** Generador determinista pequeño (mulberry32). */
function rng32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

/** Arma principal que usa un compañero (según su rol y lo que lleva). */
export function mainWeapon(rec) {
  const g = rec.gear || {};
  if (rec.role === 'arquero' && g.bow) return 'bow';
  if (rec.role === 'capitan' && g.spear) return 'spear';
  if (g.blade) return 'machete';
  if (g.spear) return 'spear';
  if (g.bow) return 'bow';
  return 'fists';
}

/** «Jugador» de mentira para reutilizar los cálculos de equipo (src/gearcalc.js). */
export function gearProxy(rec, diff) {
  const g = rec.gear || {}, armor = {};
  for (const s of ARMOR_SLOTS) if (g[s]) armor[s] = g[s].def;
  return {
    gear: { on: g }, armor, runDiff: diff, upgrades: {}, dMods: { armor: 1 },
    bladeId: g.blade?.def || null, spearId: g.spear?.def || null, bowId: g.bow?.def || null, shieldId: g.shield?.def || null,
  };
}

/** Lo que el combate necesita de un compañero, calculado de su equipo y nivel. */
export function combatStats(rec, diff) {
  const R = ROLES[rec.role] || ROLES.explorador;
  const S = crewStats(rec.role, rec.lvl || 1);
  const P = gearProxy(rec, diff);
  const w = mainWeapon(rec);
  let dmg = 14, reach = 1.9, range = 0, cd = R.cd;
  if (w === 'machete') { const s = weaponStats(P, 'blade'); dmg = 36 * s.dmg; reach = 2.35 * s.reach + 0.3; cd = R.cd / s.speed; }
  else if (w === 'spear') { const s = weaponStats(P, 'spear'); dmg = 42 * s.dmg; reach = Math.max(3, s.reach + 1.4); cd = R.cd / s.speed; }
  else if (w === 'bow') { const b = BOWS[P.bowId] || BOWS.arco_rama; const m = bowMods(P); dmg = (b.stats.dmg || 35) * m.dmg * 1.4; range = Math.min(40, (b.stats.range || 40) * 0.6); cd = R.cd * (b.stats.drawTime || 0.7) / 0.7; reach = 2; }
  return {
    maxHp: S.maxHp, dmg: Math.round(dmg * S.dmg), reach, range, cd: Math.max(0.35, cd), run: R.run, weapon: w,
    armor: armorReduction(P), sight: R.sight,
  };
}

/** Nombre y aspecto de un candidato (sin estadísticas: se calculan). */
function makeCandidate(seed, day, i, uid) {
  const r = rng32((seed ^ Math.imul(day + 1, 2654435761) ^ Math.imul(i + 1, 40503)) >>> 0);
  const role = i < ROLE_ORDER.length ? ROLE_ORDER[(i + day) % ROLE_ORDER.length] : ROLE_ORDER[Math.floor(r() * ROLE_ORDER.length) % ROLE_ORDER.length];
  const female = r() < 0.5;
  const name = pick(r, female ? NAMES_F : NAMES_M);
  const look = { hairStyle: pick(r, female ? HAIR_F : HAIR_M), hair: pick(r, HAIR_COLORS), skin: pick(r, SKINS) };
  return { id: 'c' + uid, name, role, female, look, xp: 0, lvl: 1, hp: null, state: 'cand', gear: {}, bag: [], kills: 0, chests: 0, days: 0, joined: day, team: 0 };
}

export class Crew {
  constructor(game) {
    this.game = game;
    this.list = [];        // reclutados (en la escuadra, en el Área o caídos)
    this.cands = [];       // candidatos del día en el Área
    this.candDay = -1;
    this.n = 0;            // contador de ids (nunca se repiten)
    this.fallen = [];      // memoria de los muertos (nombre, rol, día)
  }

  get p() { return this.game.player; }
  get diff() { return this.game.difficulty || 'normal'; }
  get active() { return this.list.filter((c) => c.state === 'squad' || c.state === 'down'); }
  get alive() { return this.list.filter((c) => c.state !== 'dead'); }
  byId(id) { return this.list.find((c) => c.id === id) || null; }

  /** Candidatos del día (se renuevan al amanecer; los reclutados no vuelven a salir). */
  candidates() {
    const day = this.game.dayCount || 0;
    if (this.candDay !== day || !this.cands.length) {
      this.candDay = day;
      this.cands = [];
      const names = new Set(this.list.map((c) => c.name));
      for (let i = 0; this.cands.length < CANDIDATES && i < CANDIDATES * 3; i++) {
        const c = makeCandidate(this.game.seed >>> 0, day, i, this.n + 1 + i);
        if (names.has(c.name)) continue;
        names.add(c.name);
        this.cands.push(c);
      }
      // al menos uno de cada rol
      for (const role of ROLE_ORDER) if (!this.cands.some((c) => c.role === role) && this.cands.length) {
        const c = this.cands.find((x) => this.cands.filter((y) => y.role === x.role).length > 1);
        if (c) c.role = role;
      }
    }
    return this.cands;
  }

  /** ¿Se puede reclutar aquí? (en el Área o en un refugio) */
  canRecruitHere() {
    const g = this.game, p = this.p, w = g.world;
    if (!p || !w) return false;
    if (p.floor === 0 && w.regionAt(0, p.x, p.y) === 0) return true;
    return !!g.wx?.refugeAt?.(p.floor, p.x, p.y, 1);
  }

  /** Recluta un candidato: llega con el equipo básico de su rol (común, nivel 1). */
  recruit(candId) {
    if (this.active.length >= CREW_MAX) return { ok: false, why: `Como mucho ${CREW_MAX} compañeros a la vez.` };
    const i = this.cands.findIndex((c) => c.id === candId);
    if (i < 0) return { ok: false, why: 'Ese candidato ya no está.' };
    const c = this.cands.splice(i, 1)[0];
    const num = parseInt(c.id.slice(1), 10) || 0;
    this.n = Math.max(this.n + 1, num);
    c.id = 'c' + this.n;
    c.state = 'squad';
    c.joined = this.game.dayCount || 0;
    const R = ROLES[c.role];
    for (const [slot, id] of Object.entries(R.start || {})) {
      const inst = makeInstance(this.p, id, { rar: 'comun', from: 'recluta', mode: this.diff });
      if (inst && (slotOf(id) === slot || ARMOR_SLOTS.includes(slot))) c.gear[slotOf(id)] = inst;
    }
    c.hp = combatStats(c, this.diff).maxHp;
    // entra en la escuadra principal (A) salvo que estéis divididos
    c.team = 0;
    this.list.push(c);
    this.game.squad?.syncFromCrew?.();
    return { ok: true, rec: c };
  }

  /** Lo deja en el Área (sigue en el plantel; se puede volver a llevar). */
  leave(id) {
    const c = this.byId(id); if (!c || c.state === 'dead') return false;
    c.state = 'base'; c.pos = null; this.game.squad?.syncFromCrew?.(); return true;
  }
  /** Vuelve a la escuadra desde el Área. */
  rejoin(id) {
    const c = this.byId(id); if (!c || c.state !== 'base') return { ok: false, why: '' };
    if (this.active.length >= CREW_MAX) return { ok: false, why: `Como mucho ${CREW_MAX} compañeros a la vez.` };
    c.state = 'squad'; c.team = 0; c.pos = null; this.game.squad?.syncFromCrew?.(); return { ok: true };
  }

  /* ---------------------------------------------------------- equipo */

  /** Le das un ejemplar de tu reserva (por uid). Lo que llevaba en ese hueco va a tu reserva. */
  equip(id, uid) {
    const c = this.byId(id), g = ensureGear(this.p);
    if (!c || c.state === 'dead') return { ok: false, why: 'No está disponible.' };
    const i = g.bag.findIndex((x) => x.uid === uid);
    if (i < 0) return { ok: false, why: 'Ese objeto ya no está en tu reserva.' };
    const inst = g.bag[i], slot = slotOf(inst.def);
    if (!slot) return { ok: false, why: 'No se puede equipar.' };
    if (slot === 'shield' && c.gear.blade && !oneHanded(c.gear.blade.def)) return { ok: false, why: 'Con un arma de dos manos no puede llevar escudo.' };
    g.bag.splice(i, 1);
    const old = c.gear[slot];
    c.gear[slot] = inst;
    // un arma de dos manos no deja llevar escudo: el escudo vuelve a tu reserva
    if (slot === 'blade' && c.gear.shield && !oneHanded(inst.def)) { stash(this.game, c.gear.shield); c.gear.shield = null; }
    if (old) stash(this.game, old);
    g.ver = (g.ver || 0) + 1;
    this._refit(c);
    return { ok: true };
  }

  /** Le quitas una pieza: vuelve a tu reserva. */
  unequip(id, slot) {
    const c = this.byId(id), g = ensureGear(this.p);
    if (!c || !c.gear[slot]) return false;
    stash(this.game, c.gear[slot]);
    c.gear[slot] = null;
    g.ver = (g.ver || 0) + 1;
    this._refit(c);
    return true;
  }

  /** Tras cambiar el equipo: la vida máxima no cambia, pero el modelo sí. */
  _refit(c) { c.gv = (c.gv || 0) + 1; this.game.squad?.syncFromCrew?.(); }

  /* ---------------------------------------------------------- bolsa */

  /** Mete algo en la bolsa de un compañero. kind: 'inst' | 'item' | 'mat' | 'coins' | 'arrows'. */
  addToBag(c, kind, a, n = 1) {
    if (!c) return false;
    if (kind === 'inst') { if (c.bag.length >= CREW_BAG) return false; c.bag.push({ k: 'inst', inst: a }); return true; }
    const key = kind === 'item' || kind === 'mat' ? a : kind;
    const e = c.bag.find((x) => x.k === kind && (x.id === key));
    if (e) { e.n += n; return true; }
    if (c.bag.length >= CREW_BAG) return false;
    c.bag.push({ k: kind, id: key, n });
    return true;
  }

  /** M6B-2 §22: le das una pieza de tu reserva para que la lleve en su bolsa (no la equipa). */
  giveInst(id, uid) {
    const c = this.byId(id), g = ensureGear(this.p);
    if (!c || c.state === 'dead') return false;
    const i = g.bag.findIndex((x) => x.uid === uid);
    if (i < 0) return false;                              // ya no la tienes: nada que duplicar
    if (!this.addToBag(c, 'inst', g.bag[i])) return false;   // su bolsa está llena
    g.bag.splice(i, 1);
    g.ver = (g.ver || 0) + 1;
    return true;
  }

  /** M6B-2 §22: recoges UNA entrada de su bolsa (la pieza vuelve a tu reserva). */
  takeEntry(id, idx) {
    const c = this.byId(id), g = this.game, p = this.p;
    const e = c?.bag?.[idx];
    if (!e) return false;
    if (e.k === 'inst') { if (!stash(g, e.inst)) return false; }
    else if (e.k === 'mat') p.mats[e.id] = (p.mats[e.id] || 0) + e.n;
    else if (e.k === 'coins') p.coins = (p.coins || 0) + e.n;
    else if (e.k === 'arrows') p.arrows = Math.min(60, (p.arrows || 0) + e.n);
    else if (e.k === 'item') { let left = e.n; while (left > 0 && g.addToBag?.(e.id, true)) left--; if (left === e.n) return false; if (left > 0) { e.n = left; return true; } }
    c.bag.splice(idx, 1);
    ensureGear(p).ver = (ensureGear(p).ver || 0) + 1;
    return true;
  }

  /** Te entrega su bolsa. Devuelve el texto de lo recibido. */
  handOver(id) {
    const c = this.byId(id), g = this.game, p = this.p;
    if (!c || !c.bag.length) return '';
    const got = [];
    const keep = [];
    for (const e of c.bag) {
      if (e.k === 'inst') { stash(g, e.inst); got.push(defOf(e.inst.def)?.name || e.inst.def); continue; }
      if (e.k === 'mat') { p.mats[e.id] = (p.mats[e.id] || 0) + e.n; got.push(`${e.n} ${e.id}`); continue; }
      if (e.k === 'coins') { p.coins = (p.coins || 0) + e.n; got.push(`⚙${e.n}`); continue; }
      if (e.k === 'arrows') { p.arrows = Math.min(60, (p.arrows || 0) + e.n); got.push(`➶${e.n}`); continue; }
      if (e.k === 'item') {
        let left = e.n;
        while (left > 0 && g.addToBag?.(e.id, true)) left--;
        if (e.n - left) got.push(`${e.n - left} ${e.id}`);
        if (left > 0) keep.push({ ...e, n: left });
        continue;
      }
    }
    c.bag = keep;
    ensureGear(p).ver = (ensureGear(p).ver || 0) + 1;
    return got.join(', ');
  }

  /** Le das un consumible de tu mochila (botiquín o ración). */
  giveItem(id, type) {
    const c = this.byId(id), g = this.game, p = this.p;
    if (!c || c.state === 'dead') return false;
    const s = p.inv?.find((x) => x.type === type && x.n > 0);
    if (!s) return false;
    if (!this.addToBag(c, 'item', type, 1)) return false;
    s.n--; if (s.n <= 0) p.inv.splice(p.inv.indexOf(s), 1);
    g.on?.inv?.();
    return true;
  }

  /** Usa un consumible de su bolsa (devuelve true si lo tenía). */
  useItem(c, type) {
    const e = c.bag.find((x) => x.k === 'item' && x.id === type && x.n > 0);
    if (!e) return false;
    e.n--; if (e.n <= 0) c.bag.splice(c.bag.indexOf(e), 1);
    return true;
  }
  count(c, type) { return c.bag.filter((x) => x.k === 'item' && x.id === type).reduce((s, x) => s + x.n, 0); }

  /* ---------------------------------------------------------- progresión */

  /** Experiencia para un compañero (con el tope territorial: tu nivel + LEVEL_LEAD). */
  gainXp(c, n) {
    if (!c || c.state === 'dead' || !(n > 0)) return false;
    c.xp = (c.xp || 0) + Math.round(n);
    const cap = Math.max(1, (this.p?.level || 1) + LEVEL_LEAD);
    const L = Math.min(cap, crewLevelFromXp(c.xp));
    if (L > (c.lvl || 1)) {
      const before = combatStats(c, this.diff).maxHp;
      c.lvl = L;
      const after = combatStats(c, this.diff).maxHp;
      c.hp = Math.min(after, (c.hp ?? before) + (after - before));
      return true;
    }
    return false;
  }
  xpNext(c) { return crewXpFor((c.lvl || 1) + 1); }

  /** Muerte definitiva: deja su bolsa y su equipo en el suelo. */
  die(c, x, y, floor) {
    c.state = 'dead';
    c.diedDay = this.game.dayCount || 0;
    const items = [...c.bag];
    for (const s of [...WEAPON_SLOTS, ...ARMOR_SLOTS]) if (c.gear[s]) items.push({ k: 'inst', inst: c.gear[s] });
    c.bag = []; c.gear = {};
    this.fallen.push({ name: c.name, role: c.role, day: c.diedDay + 1, lvl: c.lvl });
    if (items.length) this.game.dropCrewPack?.(c, items, x, y, floor);
    this.list = this.list.filter((o) => o !== c);
  }

  /* ---------------------------------------------------------- guardado */
  save() {
    const inst = (i) => (i ? { ...i } : null);
    return {
      f: CREW_FORMAT, n: this.n, candDay: this.candDay,
      cands: this.cands.map((c) => ({ ...c, gear: {}, bag: [] })),
      fallen: this.fallen.slice(-20),
      list: this.list.map((c) => ({
        id: c.id, name: c.name, role: c.role, female: !!c.female, look: c.look, xp: c.xp | 0, lvl: c.lvl | 0 || 1,
        hp: Math.round(c.hp ?? 0), state: c.state, team: c.team | 0, kills: c.kills | 0, chests: c.chests | 0, days: c.days | 0, joined: c.joined | 0,
        gear: Object.fromEntries(Object.entries(c.gear).filter(([, v]) => v).map(([k, v]) => [k, inst(v)])),
        bag: c.bag.map((e) => (e.k === 'inst' ? { k: 'inst', inst: inst(e.inst) } : { ...e })),
        pos: c.pos || null,
      })),
    };
  }

  load(d) {
    if (!d || typeof d !== 'object') return;
    const okRole = (r) => (ROLES[r] && !ROLES[r].locked ? r : 'explorador');
    const okInst = (i) => (i && typeof i === 'object' && defOf(i.def) && Number.isFinite(i.uid) ? i : null);
    this.n = Number.isFinite(d.n) ? d.n : 0;
    this.candDay = Number.isFinite(d.candDay) ? d.candDay : -1;
    this.fallen = Array.isArray(d.fallen) ? d.fallen.slice(-20) : [];
    this.cands = Array.isArray(d.cands) ? d.cands.filter((c) => c && c.name).map((c) => ({ ...c, role: okRole(c.role), gear: {}, bag: [], state: 'cand' })) : [];
    this.list = [];
    for (const c of Array.isArray(d.list) ? d.list : []) {
      if (!c || !c.id || !c.name) continue;
      const rec = {
        id: String(c.id).slice(0, 12), name: String(c.name).slice(0, 16), role: okRole(c.role), female: !!c.female,
        look: c.look && typeof c.look === 'object' ? c.look : { hairStyle: ['Hair_Buzzed'], hair: 0x2a1a10, skin: 0xa87250 },
        xp: Math.max(0, c.xp | 0), lvl: Math.max(1, Math.min(30, c.lvl | 0 || 1)), hp: Number(c.hp) || 0,
        state: ['squad', 'base', 'down'].includes(c.state) ? (c.state === 'down' ? 'squad' : c.state) : 'base',
        team: Math.max(0, Math.min(3, c.team | 0)), kills: c.kills | 0, chests: c.chests | 0, days: c.days | 0, joined: c.joined | 0,
        gear: {}, bag: [], pos: c.pos && Number.isFinite(c.pos.x) ? c.pos : null,
      };
      for (const [k, v] of Object.entries(c.gear || {})) { const i = okInst(v); if (i && [...WEAPON_SLOTS, ...ARMOR_SLOTS].includes(k)) rec.gear[k] = i; }
      for (const e of Array.isArray(c.bag) ? c.bag : []) {
        if (e?.k === 'inst') { const i = okInst(e.inst); if (i) rec.bag.push({ k: 'inst', inst: i }); }
        else if (['item', 'mat', 'coins', 'arrows'].includes(e?.k) && e.n > 0) rec.bag.push({ k: e.k, id: e.id, n: e.n | 0 });
      }
      const mx = combatStats(rec, this.diff).maxHp;
      rec.hp = Math.max(1, Math.min(mx, rec.hp || mx));
      this.list.push(rec);
    }
    // los uid de los ejemplares de los compañeros salen del mismo contador que los tuyos
    const g = ensureGear(this.p);
    for (const c of this.list) {
      for (const v of Object.values(c.gear)) if (v?.uid > g.n) g.n = v.uid;
      for (const e of c.bag) if (e.inst?.uid > g.n) g.n = e.inst.uid;
    }
  }
}

/** Valor orientativo del botín de una bolsa (para ordenar la interfaz). */
export function bagValue(c) { return c.bag.reduce((s, e) => s + (e.k === 'inst' ? instValue(e.inst) : e.k === 'coins' ? e.n / 3 : e.n), 0); }
export { ROLES, ROLE_ORDER, CREW_MAX, CREW_XP };
export const crewArmorIds = (rec) => Object.fromEntries(ARMOR_SLOTS.map((s) => [s, rec.gear?.[s]?.def && ARMOR[rec.gear[s].def] ? rec.gear[s].def : null]));
export const crewWeaponIds = (rec) => ({
  bladeId: rec.gear?.blade?.def && WEAPON_DEFS[rec.gear.blade.def] ? rec.gear.blade.def : null,
  spearId: rec.gear?.spear?.def || null, bowId: rec.gear?.bow?.def || null,
  shieldId: rec.gear?.shield?.def && oneHanded(rec.gear?.blade?.def) ? rec.gear.shield.def : null,
});
