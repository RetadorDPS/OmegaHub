/* =============================================================
   Misión 6B (parte 1, §18–31) — Fauna de las Ruinas Exteriores en juego.

   El «director» de las especies (src/data/species.js) mientras se juega:
     · aplica el perfil de día o de noche a cada criatura con especie
       (actividad, emboscada, sumergida, pegada al muro, estatua, brillo);
     · manadas: jefe (si cae, otro ocupa su sitio), alarma común, retirada
       cuando pierden a la mitad o el jefe flaquea y reagrupamiento (§22);
     · botín por especie, región, nivel y dificultad; en los ocho primeros
       sectores, sólo equipo básico (§26);
     · guaridas y alijos de los callejones (src/population.js): abrir,
       guardar el estado (wx.state.lairs / wx.state.stash) y el mapa (§24–25);
     · bestiario: la primera vez que ves cada especie, una entrada en el
       diario con cómo reconocer el peligro;
     · métricas (§30): activas, por actividad, encuentros de día y de noche.
   ============================================================= */
import { CRAFT_MATS } from './data/recipes.js';
import { SPECIES, profileOf } from './data/species.js';
import { Item } from './entities.js';
import { rollLoot, rollLootAt } from './loot.js';
import { physicalLoot, collector, dropLoot } from './lootdrop.js';
import { stageAt } from './data/territory.js';
import { lootRoll, coinGain } from './rules.js';
import { MATS } from './explore.js';
import { sectorByN, NO_SECTOR } from './sectors.js';
import { Ecology } from './ecology.js';
import { Encounters } from './encounters.js';
import { alphaTitle } from './creatures.js';

const TICK = 0.25;
const USE_R = 2.4;

/** M6C (E2): lo propio de cada cubil, además de lo de siempre: [material, probabilidad, cantidad]. */
const LAIR_EXTRA = {
  telar: [['seda', 1, 2], ['seda', 0.5, 1]],
  basurero: [['chatarra', 0.8, 2], ['hierro', 0.4, 1], ['food', 0.4, 1]],
  madriguera: [['hueso', 0.6, 1]],
  osario: [['hueso', 0.9, 2]],
  nido: [['food', 0.7, 1]],
  charca: [['hongo', 0.5, 1]],
  grieta: [['aguijon', 0.5, 1]],
  guano: [['mineral', 0.5, 1]],
  armeria: [['hierro', 0.8, 1], ['chatarra', 0.6, 2]],
};

export class Fauna {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.packs = new Map();       // id → { members: [], n0, retreated, regroupT }
    this.metrics = { active: 0, sleeping: 0, bySpec: {}, byAct: {}, encDay: 0, encNight: 0, kills: {}, ms: 0 };
    this._told = {};
    this.eco = new Ecology(game, this);   // M6C: el ecosistema (caza entre especies, cadáveres, luz, olfato, rastros)
    game.eco = this.eco;
    this.enc = new Encounters(game, this);   // M6C (E2): encuentros dinámicos con criaturas reales
    game.encounters = this.enc;
  }

  get world() { return this.game.world; }
  get pop() { return this.world?.pop || null; }
  get st() {
    const s = this.game.wx?.state; if (!s) return { lairs: {}, stash: {}, enc: {}, best: {} };
    for (const k of ['lairs', 'stash', 'enc', 'best']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    return s;
  }

  /* ---------------------------------------------------------- manadas */

  pack(id) { return this.packs.get(id)?.alive || null; }
  leaderOf(g) { const P = this.packs.get(g.pack); return P?.alive.find((m) => m.leader) || P?.alive[0] || null; }

  _packs() {
    const game = this.game;
    for (const P of this.packs.values()) { P.alive = []; P.all = 0; }
    for (const g of game.grievers) {
      if (!g?.spec || !g.pack) continue;
      let P = this.packs.get(g.pack);
      if (!P) { P = { alive: [], all: 0, n0: 0, retreated: false, regroupT: 0 }; this.packs.set(g.pack, P); }
      P.all++;
      if (!g.dead && !g.parked && !g.dormant) P.alive.push(g);
    }
    for (const [id, P] of this.packs) {
      if (!P.alive.length) { P.n0 = 0; P.retreated = false; continue; }
      P.n0 = Math.max(P.n0, P.alive.length);
      // jefe: si cae (o no está), el más fuerte toma el mando
      if (!P.alive.some((m) => m.leader)) {
        const best = P.alive.reduce((a, b) => (b.maxHp > a.maxHp ? b : a));
        best.leader = true;
        if (P.n0 > 1 && this._near(best, 40)) this._tell('newleader', `🐺 Otro ${SPECIES[best.spec].name.toLowerCase()} toma el mando de la manada.`, 2.6);
      }
      P.alive.forEach((m, i) => { m.packIdx = m.leader ? 0 : i + (P.alive[0].leader ? 0 : 1); });
      // retirada: perdieron a la mitad, o el jefe está malherido
      const L = P.alive.find((m) => m.leader);
      const hunting = P.alive.some((m) => m.state === 1);
      if (hunting && !P.retreated && P.n0 >= 2 && (P.alive.length <= Math.floor(P.n0 / 2) || (L && L.hp < L.maxHp * 0.3))) {
        P.retreated = true; P.regroupT = 30;
        for (const m of P.alive) { m.retreatT = 5 + Math.random() * 2; m.atk = null; }
        if (this._near(P.alive[0], 45)) this._tell('retreat', `↩ La manada de ${SPECIES[P.alive[0].spec].plural.toLowerCase()} se retira a su guarida… volverán a juntarse.`, 3);
      }
      if (P.retreated && !hunting) {
        P.regroupT -= TICK;
        if (P.regroupT <= 0) { P.retreated = false; P.n0 = P.alive.length; }
      }
      void id;
    }
  }

  /** Un miembro descubrió al jugador: el resto de la manada acude (o se alerta). */
  alarmPack(g, p, warnOnly = false) {
    const P = this.packs.get(g.pack); if (!P) return;
    for (const m of P.alive) {
      if (m === g || m.state === 1 || m.retreatT > 0) continue;
      if (m.sleeping) { m.sleeping = false; m.act = 'roam'; m.actHold = this.game.time + 40; }
      if (warnOnly) { m.state = 3; m.invX = p.x; m.invY = p.y; m.stT = 0; }
      else { m.state = 2; m.lastX = p.x; m.lastY = p.y; m.alertTimer = 0; m.stT = 0; }
    }
  }
  alarmed(g) { return !!g.pack && this.packs.get(g.pack)?.alive.some((m) => m !== g && (m.state === 1 || m.state === 3) && !m.sleeping); }

  /* ---------------------------------------------------------- perfil día/noche */

  _profile(g) {
    const game = this.game, S = SPECIES[g.spec], night = !!game.isNight;
    const P = profileOf(g.spec, night);
    // actividad: la del punto de aparición (pasto, cofre, durmiente) de día; de noche, la del perfil
    if (!(g.actHold > game.time) && g.state !== 1 && !(g.retreatT > 0)) {
      let a = g.spawnAct && (!night || g.spawnAct === 'guard') ? g.spawnAct : P.act;
      if (P.hidden === 'stone') a = 'guard';
      if (g.pack && !g.leader && a === 'roam') a = 'roam';
      if (g.act !== a) { g.act = a; g.sleeping = false; }
    }
    // emboscada / escondite según el perfil (sólo tranquila y en su sitio)
    const home = g.home || { x: g.spawnX, y: g.spawnY };
    const atHome = Math.hypot(g.x - home.x, g.y - home.y) < 3;
    const calm = g.state === 0 && !(g.retreatT > 0);
    const amb = P.beh.includes('emboscador') && calm && atHome;
    g.ambush = amb; g.ambushR = P.ambushR || 6;
    g.submerged = amb && P.hidden === 'sub';
    g.onWall = amb && P.hidden === 'wall';
    g.glow = P.glow || null;
    g.fly = P.fly || 0;
    g.dayActive = S.day.hidden !== 'park';
  }

  /* ---------------------------------------------------------- bucle */

  update(dt) {
    const game = this.game;
    if (!this.pop || game.coop?.guest) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = TICK;
    const t0 = performance.now();
    this._packs();
    const M = this.metrics;
    M.active = 0; M.sleeping = 0; M.bySpec = {}; M.byAct = {};
    const p = game.player;
    for (const g of game.grievers) {
      if (!g?.spec || g.parked || g.dormant || g.dead) continue;
      this._profile(g);
      M.active++; if (g.sleeping) M.sleeping++;
      M.bySpec[g.spec] = (M.bySpec[g.spec] || 0) + 1;
      const a = g.state === 1 ? 'caza' : g.posture || g.act || 'roam';
      M.byAct[a] = (M.byAct[a] || 0) + 1;
      // bestiario: primera vez que la ves de cerca
      if (g.floor === p.floor && !this.st.best[g.spec] && Math.hypot(g.x - p.x, g.y - p.y) < 18 && game.world.hasLineOfSight(g.floor, p.x, p.y, g.x, g.y, 18)) this._bestiary(g);
    }
    // encuentros vistos (de día / de noche)
    const st = this.st;
    for (const e of this.pop.encounters) {
      if (st.enc[e.id] || e.floor !== p.floor) continue;
      if (Math.abs(e.x - p.x) > 22 || Math.abs(e.y - p.y) > 22 || Math.hypot(e.x - p.x, e.y - p.y) > 22) continue;
      st.enc[e.id] = game.isNight ? 2 : 1;
    }
    M.encDay = 0; M.encNight = 0;
    for (const v of Object.values(st.enc)) { if (v === 2) M.encNight++; else M.encDay++; }
    M.encTotal = this.pop.encounters.length;
    try { this.eco.update(TICK); } catch (e) { if (!this._ecoErr) { this._ecoErr = 1; console.warn('ecosistema:', e); } }
    try { this._lairNotes(); this._alphaNotes(); } catch (e) { void e; }
    try { this.enc.update(TICK); } catch (e) { if (!this._encErr) { this._encErr = 1; console.warn('encuentros:', e); } }
    M.ms = Math.round((performance.now() - t0) * 100) / 100;
  }

  _near(g, r) { const p = this.game.player; return g && g.floor === p.floor && Math.hypot(g.x - p.x, g.y - p.y) < r; }
  _tell(key, msg, dur = 3) { if (this._told[key]) return; this._told[key] = 1; this.game.toast?.(msg, dur); }

  _bestiary(g) {
    const S = SPECIES[g.spec], st = this.st;
    st.best[g.spec] = this.game.dayCount || 1;
    const n = Object.keys(st.best).length;
    this.game.progress?.discover?.('sp_' + g.spec, `📖 BESTIARIO (${n}/${Object.keys(SPECIES).length}) · ${S.name}: ${S.desc} ${S.tell}`, 15);
  }

  /* ---------------------------------------------------------- avisos de conducta */

  onWake(g, why) {
    if (why === 'stone') this._tell('stone', `🗿 ¡La estatua se mueve! El ${SPECIES[g.spec].name.toLowerCase()} despierta: de piedra apenas le harás nada hasta que se le abran las grietas.`, 3.6);
    else if (this._near(g, 20)) this._tell('wake', '💤 La has despertado. Las criaturas dormidas oyen correr: pasa andando o agachado.', 3);
  }
  onAmbush(g) { if (this._near(g, 14)) this._tell('amb_' + g.spec, g.submerged || SPECIES[g.spec].night.hidden === 'sub' ? '🐊 ¡Algo salta del agua!' : '🐛 ¡Algo cae del muro!', 2.2); }
  onWarn(g) { if (this._near(g, 22)) this._tell('warn', `⚠ El ${SPECIES[g.spec].name.toLowerCase()} se planta y gruñe: estás en su territorio. Retrocede despacio o prepárate.`, 3); }
  onStalk(g) { if (this._near(g, 34)) this._tell('stalk', '🦴 Un carroñero te sigue a distancia: huele tu sangre. Cúrate o plántale cara.', 3.4); }
  onSurround() { this._tell('surround', '🐺 La manada se abre para rodearte: pégate a un muro o a una esquina.', 3); }
  onChase(g) { if (g.pack) this.alarmPack(g, this.game.player); }
  onWallStun(g) { if (this._near(g, 20)) this._tell('wallstun', '💥 ¡Se ha estampado contra el muro! Está aturdido: ahora.', 2.4); }
  scare(g) {
    // una presa asustada espanta a las de su grupo
    for (const o of this.game.grievers) {
      if (o === g || o?.spec !== g.spec || o.dormant || o.dead || o.floor !== g.floor) continue;
      if (Math.hypot(o.x - g.x, o.y - g.y) < 12) o.fleeAll = this.game.time + 2;
    }
  }

  /* ---------------------------------------------------------- botín (§26) */

  /** Nivel de botín de una criatura: peligro del sector + nivel del corredor; en los 8 primeros sectores, básico. */
  lootTier(g) {
    // M6B-2: sale de la tabla de etapas territoriales (src/data/territory.js)
    const st = stageAt(this.game, g.floor, g.x, g.y);
    return { tier: st.tier, basic: st.basic, danger: st.danger || g.danger || 1, stage: st };
  }

  onKill(g) {
    const game = this.game, S = SPECIES[g.spec], p = game.player;
    if (!S || !p) return;
    const L = S.loot || {}, got = [];
    const { tier, basic, danger } = this.lootTier(g);
    const m = p.mats;
    if (m) for (const [mat, pr, a, b] of L.mats || []) {
      if (!lootRoll(game, pr)) continue;
      const k = a + Math.floor(Math.random() * (b - a + 1)) + (danger >= 4 && Math.random() < 0.3 ? 1 : 0);
      const info = MATS[mat] || CRAFT_MATS[mat];
      m[mat] = (m[mat] || 0) + k; got.push(`${info?.icon || ''} ${k} ${info?.name || mat}`);
    }
    if (L.food && lootRoll(game, L.food) && game.addToBag?.('food')) got.push('● carne');
    if (L.meds && lootRoll(game, L.meds) && game.addToBag?.('medkit')) got.push('✚ setas curativas');
    if (L.scrap && L.scrap[1] > 0) {
      const it = new Item(g.x, g.y, g.floor, 'scrap');
      it.value = Math.max(1, Math.round((L.scrap[0] + Math.random() * (L.scrap[1] - L.scrap[0])) * (1 + 0.15 * (danger - 1))));
      game.items.push(it);
    }
    if (got.length) game.toast?.(`Arrancas ${got.join(' · ')}`, 2.2);
    // equipo: raro, según la especie; en los ocho primeros sectores, sólo básico
    if (L.gear > 0) {
      // M6B-2: el equipo queda junto al cuerpo, en una bolsa (src/lootdrop.js)
      const phys = physicalLoot(game), drop = [];
      const gt = rollLootAt(game, 'beast', g.floor, g.x, g.y, { biome: g.sid ? sectorByN(game.world.regionAt(g.floor, g.x, g.y))?.biome : 'ruinas', variant: g.spec, chanceMul: L.gear * (g.alpha ? 3 : 1), bonus: (g.pack && g.leader ? 1 : 0) + (g.alpha ? 2 : 0), ...(phys ? { to: collector(drop) } : {}) });
      if (phys && drop.length) dropLoot(game, g.x, g.y, g.floor, drop, { src: 'beast' });
      else if (gt) setTimeout(() => game.toast?.(`🗡 Botín: ${gt}`, 3.2), 1200);
    }
    // M6C (E2, §16): el alfa deja un trofeo con uso (vestigio para la herrería) y cuenta en el diario
    if (g.alpha && m) {
      m.vestigio = (m.vestigio || 0) + 1;
      const main = (L.mats || [])[0]?.[0];
      if (main) m[main] = (m[main] || 0) + 2;
      game.progress?.discover?.('alpha_' + g.cid, `👑 Has abatido a ${alphaTitle(g, S)}. Su trofeo (✧ vestigio) sirve en la herrería.`, 40);
      this.eco?.know?.(g.spec, 'alfa');
    }
    this.metrics.kills[g.spec] = (this.metrics.kills[g.spec] || 0) + 1;
    this.eco?.onKinDeath(g);   // M6C: las de su especie que lo ven se asustan
    if (g.pack) this.alarmPack(g, p);
  }

  /* ---------------------------------------------------------- guaridas y alijos */

  _nearPoi(r = USE_R) {
    const P = this.pop, p = this.game.player; if (!P) return null;
    let best = null, bd = r;
    for (const q of P.lairs) { if (q.floor !== p.floor) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
    for (const q of P.stashes) { if (q.floor !== p.floor) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  isLooted(q) { const st = this.st; return q.kind === 'lair' ? !!st.lairs[q.id] : !!st.stash[q.id]; }

  hint() {
    const ec = this.eco?.hint(); if (ec) return ec;   // M6C: despiezar un cadáver
    const q = this._nearPoi(); if (!q || this.isLooted(q)) return '';
    return q.kind === 'lair' ? `Pulsa ⚡ para registrar la guarida (${SPECIES[q.spec]?.plural.toLowerCase() || 'criaturas'})` : 'Pulsa ⚡ para abrir el alijo escondido';
  }

  interact() {
    if (this.eco?.interact()) return true;   // M6C
    const q = this._nearPoi(); if (!q || this.isLooted(q)) return false;
    const game = this.game, p = game.player, st = this.st;
    // la guarida con sus dueños dentro: no se registra con ellos mirando
    if (q.kind === 'lair') {
      const owner = game.grievers.find((g) => g?.spec && g.lair === q.id && !g.dead && !g.parked && !g.dormant && Math.hypot(g.x - q.x, g.y - q.y) < 9 && !g.sleeping);
      if (owner) { game.toast?.(`⚠ Sus dueños están aquí. Échalos o espera a que salgan.`, 2.6); return true; }
      st.lairs[q.id] = game.dayCount || 1;
    } else st.stash[q.id] = 1;
    const got = [];
    const add = (k, n) => { if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${MATS[k]?.icon || CRAFT_MATS[k]?.icon || ''}${n}`); } };
    const R = Math.random, tier = q.tier || 1;
    if (q.kind === 'lair') {
      // lo que arrastraron hasta su cubil: restos de corredores y de presas
      add('cuero', 1 + (R() < 0.5 ? 1 : 0)); add('hierro', tier > 1 && R() < 0.6 ? 1 : 0); add('aguijon', tier > 2 && R() < 0.5 ? 1 : 0);
      if (R() < 0.5 && game.addToBag('medkit')) got.push('✚');
      const coins = coinGain(game, 8 * tier + ((R() * 10) | 0)); p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`);
      // M6B-2: nivel y techo por la etapa territorial; en las etapas altas, vestigios de los exploradores
      const gt = rollLootAt(game, 'chest', q.floor, q.x, q.y, { biome: q.biome, bonus: 1, force: R() < 0.55 });
      if (gt) got.push(`🗡 ${gt}`);
      if (R() < stageAt(game, q.floor, q.x, q.y).frag) add('vestigio', 1);
      add('hueso', 1 + (R() < 0.5 ? 1 : 0));   // M6B-2: huesos para flechas, cepos y armas de hueso
      // M6C (E2): cada cubil guarda lo suyo (seda en el telar, chatarra en el basurero, carne en el nido…)
      const X = LAIR_EXTRA[q.look];
      if (X) for (const [k, pr, n] of X) { if (R() < pr) { if (k === 'food') { if (game.addToBag('food')) got.push('●'); } else add(k, n); } }
      // si sus dueños siguen vivos, vuelven al notar el destrozo
      const back = game.grievers.filter((g) => g?.spec && g.lair === q.id && !g.dead && !g.parked && !g.dormant && Math.hypot(g.x - q.x, g.y - q.y) < 70);
      for (const g of back) { g.sleeping = false; g.state = 4; g.invX = q.x; g.invY = q.y; g.stT = 0; g.sub = 0; g.alertTimer = 6; }
      if (back.length) setTimeout(() => game.toast?.(`⚠ Algo viene hacia la guarida: sus dueños han notado el destrozo.`, 2.6), 900);
      game.progress?.discover?.('lair1', '🦴 Has registrado una guarida. Los huesos, los arañazos y el olor la delatan: lo que arrastran hasta aquí suele valer la pena.', 25);
      game.progress?.gainXp?.(12 + tier * 6, 'guarida');
    } else {
      if (R() < 0.6 && game.addToBag('food')) got.push('●');
      if (p.weapons?.includes('bow') && R() < 0.7) { const n = 3 + ((R() * 5) | 0); p.arrows = Math.min(60, p.arrows + n); got.push(`➶${n}`); }
      if (R() < 0.4) add(['hierro', 'cuero', 'circuito'][(R() * 3) | 0], 1);
      // M6B-2: las bengalas van a su contador (p.flares, tope 8), no a la mochila
      // (antes caían en la mochila como un objeto «?» que no se podía usar)
      if (R() < 0.25 && (p.flares | 0) < 8) { p.flares = (p.flares | 0) + 1; got.push('🎇'); }
      const coins = coinGain(game, 4 * tier + ((R() * 6) | 0)); p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`);
      const gt = rollLootAt(game, 'remains', q.floor, q.x, q.y, { biome: q.biome });
      if (gt) got.push(`🗡 ${gt}`);
      game.progress?.discover?.('stash1', '🎒 Un alijo al fondo de un callejón. Los corredores de antes escondían cosas donde nadie mira: los callejones sin salida casi nunca están vacíos.', 15);
      game.progress?.gainXp?.(6 + tier * 3, 'alijo');
    }
    game.audio?.pickup?.();
    game.toast?.(`${q.kind === 'lair' ? '🦴 Guarida' : '🎒 Alijo'}: ${got.join(' · ')}`, 3);
    return true;
  }

  /** M6C (E2): al acercarte a una guarida la «lees»: ocupada, vacía (han salido) o abandonada. */
  _lairNotes() {
    const P = this.pop, game = this.game, p = game.player; if (!P || !p) return;
    const seen = this.st.lairSeen || (this.st.lairSeen = {});
    for (const q of P.lairs) {
      if (q.floor !== p.floor || Math.abs(q.x - p.x) > 11 || Math.abs(q.y - p.y) > 11) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > 10) continue;
      const own = game.grievers.filter((g) => g?.spec && g.lair === q.id);
      const alive = own.filter((g) => !g.dead && !(this.game.wx?.state?.kills?.[g.cid] != null && g.parked));
      const home = alive.filter((g) => !g.parked && !g.dormant && Math.hypot(g.x - q.x, g.y - q.y) < 9);
      const state = !alive.length ? 'abandonada' : home.length ? (home.every((g) => g.sleeping) ? 'dormidos' : 'ocupada') : 'vacia';
      if (seen[q.id] === state) continue;
      seen[q.id] = state;
      const name = SPECIES[q.spec]?.plural.toLowerCase() || 'criaturas';
      const txt = {
        abandonada: `☗ Guarida de ${name} abandonada: no queda ninguno. Puedes registrarla tranquilo.`,
        dormidos: `☗ Guarida de ${name}: duermen dentro. Agáchate y no hagas ruido… o vuelve más tarde.`,
        ocupada: `☗ Guarida de ${name} ocupada. Échalos o espera a que salgan.`,
        vacia: `☗ Guarida de ${name} vacía: han salido. Si la registras, volverán al notarlo.`,
      }[state];
      if (!this.isLooted(q)) game.toast?.(txt, 2.8);
      this.eco?.know?.(q.spec, 'guarida');
    }
  }

  /** M6C (E2, §16): la primera vez que ves a un alfa, te avisa (no es obligatorio pelear). */
  _alphaNotes() {
    const game = this.game, p = game.player, w = game.world;
    const told = this._alphaTold || (this._alphaTold = {});
    for (const g of game.grievers) {
      if (!g.alpha || g.dead || g.parked || g.dormant || g.floor !== p.floor || told[g.cid]) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d > 26 || !w.hasLineOfSight(p.floor, p.x, p.y, g.x, g.y, d + 1)) continue;
      told[g.cid] = 1;
      game.toast?.(`👑 ${alphaTitle(g, SPECIES[g.spec])}: un ALFA, más grande y más fuerte que los suyos. No tienes por qué enfrentarte a él.`, 3.6);
      this.eco?.know?.(g.spec, 'alfa');
    }
  }

  /** Mapa: guaridas y alijos que has visto. */
  drawMap(ctx, toX, toY, cell, seenAt, f) {
    const P = this.pop; if (!P) return;
    const glyph = (x, y, t, col) => {
      ctx.font = `700 ${Math.max(9, cell * 2.1)}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255,245,220,0.7)'; ctx.fillText(t, toX(x) + 0.6, toY(y) + 0.6);
      ctx.fillStyle = col; ctx.fillText(t, toX(x), toY(y));
    };
    for (const q of P.lairs) if (q.floor === f && seenAt(q.x, q.y)) glyph(q.x, q.y, '☗', this.isLooted(q) ? '#7a6a5a' : '#8a2a10');
    for (const q of P.stashes) if (q.floor === f && seenAt(q.x, q.y) && !this.isLooted(q)) glyph(q.x, q.y, '◈', '#6a5a20');
  }

  /** Resumen para el panel de diagnóstico y las pruebas (§30). */
  report() {
    const M = this.metrics, P = this.pop;
    return {
      species: Object.keys(SPECIES).length, spawns: P ? P.allSpawns().length : 0, lairs: P?.lairs.length || 0, stashes: P?.stashes.length || 0,
      encounters: P?.encounters.length || 0, deadEnds: P ? `${P.dead.filled}/${P.dead.total}` : '0/0',
      active: M.active, sleeping: M.sleeping, bySpec: M.bySpec, byAct: M.byAct, encDay: M.encDay, encNight: M.encNight, ms: M.ms,
      packs: [...this.packs.values()].filter((x) => x.alive.length).length, kills: M.kills,
      eco: this.eco?.report(), director: this.enc?.report(), alphas: P?.alphas ? Object.keys(P.alphas).length : 0,
    };
  }
}
