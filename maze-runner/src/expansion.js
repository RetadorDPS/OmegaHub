import { populate, forms, attachExecutioner } from './expedition.js';
/* =============================================================
   Misión 3 — Las Ruinas Exteriores en el juego.

   Todo lo que la expansión añade a la partida vive aquí, con su propio
   estado guardado (`game.wx.save()` → `snapshot.wx`), separado del de la
   Región 1 y de las tres ranuras (lo guarda la misma ranura de la partida):

   · Descubrimiento de sectores (nombre en pantalla, XP, mapa).
   · Criaturas por sector: se crean UNA vez al empezar (o al cargar una
     partida antigua) y se añaden al final de la lista de Grievers, así los
     índices de siempre (pareja de los Pálidos, cooperativo) no cambian.
     Duermen "aparcadas" (no piensan, no cuestan) hasta que alguien se
     acerca a su sector; se aparcan otra vez al alejarse; no salen de su
     sector más de LEASH u (la correa) y hay un tope de activas a la vez.
     Los sistemas de la Región 1 (despertar de noche, retirada al amanecer,
     Griever de día, Acorazado) no las tocan: su azar queda intacto.
   · Mecanismos de los enlaces: portón con palanca, atajo que se abre desde
     un lado, puerta de un solo sentido, reja con nivel mínimo, pasaje
     secreto tras una grieta y puertas selladas (misiones futuras).
   · Cofres y restos (permanentes: una vez abiertos, abiertos para siempre),
     vetas de material (vuelven a crecer en MAT_REGEN días) y criaturas
     (vuelven en FAUNA_REGEN días; el guardián, nunca).
   · Refugios: se recupera vida despacio y las criaturas no entran.
   ============================================================= */
import { rollLoot, rollLootAt } from './loot.js';
import { FL, DIL } from './world.js';
import { Griever, VARIANTS } from './entities.js';
import { scaleGriever } from './rpg.js';
import { applyAlpha } from './creatures.js';
import { coinGain, zoneRequirement } from './rules.js';
import { MATS } from './explore.js';
import { sectorByN, NO_SECTOR } from './sectors.js';
import { BIOMES } from './data/regions.js';
import { SPECIES, profileOf } from './data/species.js';

export const WX_FORMAT = 1;
const ACT_R = 60;          // a esta distancia del sector, sus criaturas despiertan
const PARK_R = 140;        // más allá, se aparcan (si no persiguen a nadie)
const LEASH = 36;          // correa: cuánto pueden salir de su sector
const MAX_ACTIVE = 16;     // tope de criaturas de la expansión activas a la vez (M6B-1: las pequeñas, dormidas o de piedra cuentan media)
const MAT_REGEN = 3;       // días para que vuelva a crecer una veta
const FAUNA_REGEN = 2;     // días para que vuelva una criatura abatida
const USE_R = 2.2;         // alcance de interacción

const fresh = () => ({ f: WX_FORMAT, disc: {}, gates: {}, chests: {}, remains: {}, mats: {}, kills: {}, secrets: {}, marks: {}, ex: null });

export class Expansion {
  constructor(game) {
    this.game = game;
    this.state = fresh();
    if(this.world?.art053)this.state.art053=true;
    if(this.world?.courtVersion)this.state.courts=this.world.courtVersion;
    this.t = 0;
    this.active = 0;
  }

  get world() { return this.game.world; }
  get enabled() { return !!this.world?.sectors?.length; }
  // vistas del estado (las usa el renderer)
  get chests() { return this.state.chests; }
  get remains() { return this.state.remains; }
  isMatTaken(p) { const d = this.state.mats[p.id]; return d != null && (this.game.dayCount || 0) - d < MAT_REGEN; }

  /* ---------------------------------------------------------- guardar */

  save() { return JSON.parse(JSON.stringify(this.state)); }

  /** Carga tolerante: claves desconocidas o de otro mundo se ignoran. */
  load(d) {
    const s = fresh();
    if(this.world?.art053)s.art053=true;   // Integración: también al migrar una partida anterior (game.js)
    if(this.world?.courtVersion && d?.courts===1)s.courts=1;
    if (d && typeof d === 'object') {
      for (const k of ['disc', 'gates', 'chests', 'remains', 'mats', 'kills', 'secrets', 'marks', 'lairs', 'stash', 'enc', 'best', 'eco', 'know']) {   // M6B-1: guaridas, alijos, encuentros, bestiario · M6C: presas del día por sector y lo que sabes de cada especie
        if (d[k] && typeof d[k] === 'object') s[k] = { ...d[k] };
      }
      // M4B: estado de la exploración (lo valida Discovery.applyState)
      if (d.ex && typeof d.ex === 'object') s.ex = JSON.parse(JSON.stringify(d.ex));
      if (d.irion && typeof d.irion === 'object') s.irion = { ...d.irion };   // URG E2: Santuario de Irión (visto, vencido, recompensa)
      if (d.ref && typeof d.ref === 'object') s.ref = JSON.parse(JSON.stringify(d.ref));   // EXP-01B §7: refugios vistos y reparados
    }
    this.state = s;
    this.applyGates();
    this.game.disc?.applyState?.(); // M4B: salas secretas tal como quedaron
    this.game.refugios?.applyState?.();   // EXP-01B §7: refugios reparados
  }

  /** Portones tal como quedaron (abiertos/cerrados), de golpe. */
  applyGates() {
    for (const g of this.world?.gates || []) {
      const v = this.state.gates[g.id];
      const open = v ? 1 : 0;
      g.target = open; g.open = open;
      if (g.kind === 'secret' && this.state.secrets[g.link]) { g.hidden = false; g.target = g.open = 1; }
    }
  }

  /** Cambia un portón (y lo cuenta al grupo en cooperativo). */
  setGate(g, open) {
    g.target = open; this.state.gates[g.id] = open;
    if (g.kind === 'secret' && open) { g.hidden = false; this.state.secrets[g.link] = 1; }
    this.game.coop?.sendGate?.(g.id, open);
  }

  /** Otro corredor del grupo movió un portón (por su id estable de enlace). */
  remoteGate(id, open) {
    const g = (this.world?.gates || []).find((x) => x.id === id);
    if (!g || g.kind === 'oneway') return;
    g.target = open; this.state.gates[g.id] = open;
    if (g.kind === 'secret' && open) { g.hidden = false; this.state.secrets[g.link] = 1; }
    if (g.ex && open) this.game.disc?.remoteSecret?.(g); // M4B: sala secreta abierta por otro corredor
  }

  /* ---------------------------------------------------------- criaturas */

  /** Añade (una sola vez) las criaturas de la expansión al final de la lista. */
  spawnCreatures() {
    if (!this.enabled) return 0;
    const game = this.game, w = this.world;
    const have = new Set(game.grievers.filter((g) => g.cid).map((g) => g.cid));
    let n = 0;
    for (const s of w.sectors) {
      const def = s.def, bio = BIOMES[def.legacyBiome || def.biome] || {}; // M4A: variedad de la M3
      const pool = (bio.creatures || ['comun']).filter((v) => VARIANTS[v]);
      for (const sp of w.xspawns[s.id] || []) {
        if (have.has(sp.id)) continue;
        const g = new Griever(sp.x, sp.y, sp.floor, game.grievers.length);
        // variante: la del punto, o del bioma (más peligro = más brutos y escupidores)
        let v = sp.variant;
        if (!v) { const h = hashId(sp.id); v = pool.length ? pool[(h + def.danger) % pool.length] : 'comun'; }
        g.variant = v;
        g.cid = sp.id; g.sid = s.id; g.danger = def.danger;
        g.home = { x: sp.x, y: sp.y };
        g.dayActive = !!sp.day; g.guardian = !!sp.guardian;
        if (sp.guardian) { g.elite = false; g.gName = sp.name; }
        if (sp.guards) { g.guards = sp.guards; g.gx = sp.gx; g.gy = sp.gy; } // M4B: guardián de cámara o de raro
        g.parked = true; g.dormant = true;
        scaleGriever(game, g);
        if (g.guardian) { g.maxHp = g.hp = Math.round(g.maxHp * 2.4); g.xpVal = Math.round(g.xpVal * 3); }
        game.grievers.push(g);
        n++;
      }
    }
    // M6B-1: especies de la población (src/population.js), al final de la lista
    for (const sp of w.pop?.allSpawns?.() || []) {
      if (have.has(sp.id)) continue;
      const S = SPECIES[sp.spec]; if (!S) continue;
      const g = new Griever(sp.x, sp.y, sp.floor, game.grievers.length);
      g.variant = S.base; g.spec = sp.spec;
      g.cid = sp.id; g.sid = sp.sid; g.danger = w.sectorById.get(sp.sid)?.def?.danger || 1;
      g.home = { x: sp.x, y: sp.y };
      g.spawnAct = sp.act || null; g.act = sp.act || profileOf(sp.spec, !!game.isNight).act;
      g.pack = sp.pack || null; g.leader = !!sp.leader; g.lair = sp.lair || null;
      if (sp.guardPt) g.guardPt = { ...sp.guardPt };
      if (sp.feedAt) g.feedAt = { ...sp.feedAt };
      g.dayActive = S.day.hidden !== 'park';
      g.parked = true; g.dormant = true;
      scaleGriever(game, g);
      applyAlpha(g, w.pop.alphas?.[sp.id]);   // M6C (E2): excepcional
      game.grievers.push(g);
      n++;
    }
    populate(game);
    attachExecutioner(game,Griever,scaleGriever);
    return n;
  }

  _park(g) {
    g.sleep(); g.parked = true;
    g.x = g.home.x; g.y = g.home.y;
  }

  _unpark(g) {
    const game = this.game;
    const k = this.state.kills[g.cid];
    if (k != null && (g.guardian || g.watch || this.world.pop?.alphas?.[g.cid] || (game.dayCount || 0) - k < FAUNA_REGEN)) return false;   // M6C (E2): un alfa abatido no vuelve
    if (game.disc?.guardSleeps?.(g)) return false; // M4B: en Fácil los guardianes duermen
    // M6C (§24): una criatura que vuelve (regeneración) no aparece delante de ti
    if (k != null) {
      const p = game.player, h = g.home;
      const d = p && g.floor === p.floor ? Math.hypot(h.x - p.x, h.y - p.y) : 1e9;
      if (d < 50 && game.world.hasLineOfSight(p.floor, p.x, p.y, h.x, h.y, d + 1)) return false;
    }
    if (forms[g.form]) g.variant = forms[g.form][1];
    g.wake(g.home.x, g.home.y, 110);
    scaleGriever(game, g);
    if (g.guardian) { g.maxHp = g.hp = Math.round(g.maxHp * 2.4); g.xpVal = Math.round(g.xpVal * 3); }
    // M4B: en Pesadilla los guardianes de cámaras y raros aguantan más
    if (g.guards && (game.disc?.diff?.guard ?? 1) >= 2) { g.maxHp = g.hp = Math.round(g.maxHp * 1.5); g.xpVal = Math.round(g.xpVal * 1.5); }
    if (g.watch) {
      g.hp=g.maxHp=Math.round(g.maxHp*1.55);
      g.xpVal=Math.round(g.xpVal*1.7);
      g.spdMul*=.93;
    }
    if (g.spec) applyAlpha(g, this.world.pop?.alphas?.[g.cid]);   // M6C (E2): el alfa vuelve a ser alfa (también en partidas viejas)
    g.parked = false;
    if (g.spec) { g.sleeping = false; g.retreatT = 0; g.warnT = 0; g.stone = false; g.wakeT = 0; g.act = g.spawnAct && !game.isNight ? g.spawnAct : profileOf(g.spec, !!game.isNight).act;
      g.foe = null; g.ecoFlee = null; g.ecoEat = null; g.ecoWarn = null; g.ecoAfterFreeze = null; g.freezeT = 0; g.carcass = null; g.fatigue = 0; g.fear = 0; g._tx = null; g.wound = null; g.curlT = 0; g.burstT = 0; g.dirGoal = null; }   // M6C: vuelve sin el estado del ecosistema (ni las heridas) de antes
    return true;
  }

  /** Despierta las de los sectores cercanos, aparca las lejanas, correa y tope. */
  _creatures() {
    const game = this.game, w = this.world, p = game.player;
    const night = !!game.isNight;
    const near = new Set();
    for (const s of w.sectors) {
      if (s.floor !== p.floor) continue;
      const r = s.rect;
      const d = Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x0 - r.w), Math.max(r.y0 - p.y, 0, p.y - r.y0 - r.h));
      if (d < ACT_R * (game.disc?.actMul ?? 1)) near.add(s.id); // M4B: actividad de día/noche por bioma
    }
    let active = 0;
    const cand = [], live = [];
    for (const g of game.grievers) {
      if (!g.sid || g.verdugo || g.g2) continue;   // G2·S03: las de la Ciudadela las gobierna su director
      const s = w.sectorById.get(g.sid);
      const dp = g.floor === p.floor ? Math.hypot(g.x - p.x, g.y - p.y) : 1e9;
      if (g.dead) {
        // abatida: se recuerda el día (para que vuelva más tarde) y se aparca
        if (this.state.kills[g.cid] == null) this.state.kills[g.cid] = game.dayCount || 0;
        if (dp > PARK_R && g.deadT > 5) { g.dead = false; this._park(g); }
        continue;
      }
      if (!g.parked) {
        const chasing = g.state === 1 && dp < 60;
        if (!chasing && (dp > PARK_R || !near.has(g.sid) && dp > ACT_R * 1.5)) { this._park(g); continue; }
        // de día, las nocturnas vuelven a su guarida (salvo en plena caza)
        if (!night && !g.dayActive && !chasing && dp > 30) { this._park(g); continue; }
        // correa: no salen de su sector más de LEASH u
        const r = s.rect;
        const out = Math.hypot(Math.max(r.x0 - g.x, 0, g.x - r.x0 - r.w), Math.max(r.y0 - g.y, 0, g.y - r.y0 - r.h));
        // M4B: los guardianes atan la correa a lo que guardan; algunos biomas la acortan
        const lim = g.watch ? 25 : g.leash ?? LEASH;
        const outG = g.guards || g.watch ? Math.hypot(g.x - g.home.x, g.y - g.home.y) : out;
        if (outG > lim) { g.state = 0; g.target = { x: g.home.x, y: g.home.y }; g.alertTimer = 0; g.leashed = true; }
        if (g.leashed && outG > lim + 30) { this._park(g); continue; }
        if ((g.guards || g.watch ? outG < 3 : out < 2)) g.leashed = false;
        // refugio: no entran
        if (this.refugeAt(g.floor, g.x, g.y, 1.5)) { g.state = 0; g.target = { x: g.home.x, y: g.home.y }; }
        const wgt = g.spec && (SPECIES[g.spec].critter || g.sleeping || g.stone) ? 0.5 : 1;
        active += wgt; live.push([dp, g, wgt]);
        continue;
      }
      // M4A: solo si está claramente dentro del radio de aparcamiento; si no, en un
      // sector muy grande (Las Criptas) se despertaba y aparcaba cada 0,5 s sin
      // llegar a moverse y ocupaba una plaza de MAX_ACTIVE
      if (near.has(g.sid) && dp < PARK_R * 0.85 && (night || g.dayActive || g.guardian)) cand.push([dp, g]);
    }
    // M6B-1: una dormida o de piedra entra con media plaza y, al despertar, ocupa
    // una entera: si así se pasa del tope, se aparcan las más lejanas que no cazan
    if (active > MAX_ACTIVE) {
      live.sort((a, b) => b[0] - a[0]);
      for (const [dp, g, wgt] of live) {
        if (active <= MAX_ACTIVE) break;
        if (g.state === 1 && dp < 60) continue;
        this._park(g); active -= wgt;
      }
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, g] of cand) {
      if (active >= MAX_ACTIVE) break;
      // M6B-1: el peso (media plaza las pequeñas) no puede pasar del tope
      const wgt = g.spec && SPECIES[g.spec].critter ? 0.5 : 1;
      if (active + wgt > MAX_ACTIVE) continue;
      if (this._unpark(g)) active += wgt;
    }
    this.active = active;
  }

  /** La criatura cayó: se apunta (las de la expansión vuelven otro día). */
  onKill(g) {
    if (!g?.cid) return;
    this.state.kills[g.cid] = this.game.dayCount || 0;
    if (g.guardian) {
      this.game.toast?.(`⚜ ${g.gName || 'El guardián'} ha caído. Busca el escudo junto al cuerpo.`, 4);
      this.game.progress?.discover('guard_' + g.sid, `⚜ Has abatido a ${g.gName || 'un guardián'} en las Ruinas Exteriores.`, 80);
    }
  }

  /* ---------------------------------------------------------- portones */

  _gates(dt) {
    const game = this.game, p = game.player, w = this.world;
    for (const g of w.gates || []) {
      // oneway: se abre al llegar por su lado y se cierra al pasar
      if (g.kind === 'oneway' && p.floor === FL.SURFACE) {
        const d = Math.hypot(g.x + DIL / 2 - p.x, g.y + DIL / 2 - p.y);
        const side = this._sideOf(g, p.x, p.y);
        const from = g.fromSide === 'a' ? 'a' : 'b';
        if (d < 7 && side === from) g.target = 1;
        else if (d > 9 || side !== from && d > 4) g.target = 0;
        if (side === from && d < 5 && !this.state.marks['ow_' + g.id]) { this.state.marks['ow_' + g.id] = 1; game.toast?.('↦ La reja cede hacia dentro… y no tiene tirador por el otro lado.', 3.2); }
      }
      // reja con nivel mínimo: se abre sola si tienes el nivel
      if (g.kind === 'locked' && p.floor === FL.SURFACE && !this.state.gates[g.id]) {
        const d = Math.hypot(g.x + DIL / 2 - p.x, g.y + DIL / 2 - p.y);
        if (d < 6) {
          const need = g.req?.level || 1;
          if ((p.level || 1) >= need) { this.setGate(g, 1); game.audio?.door?.(false); game.toast?.(`🔓 La reja oxidada cede bajo tu peso (nivel ${need}).`, 3); }
          else if (!this._lockT || game.time - this._lockT > 6) { this._lockT = game.time; game.toast?.(`🔒 Una reja oxidada. Hace falta más fuerza para forzarla (nivel ${need}; tienes ${p.level || 1}).`, 3.2); }
        }
      }
      const sp = g.kind === 'oneway' ? 1.4 : 0.55;
      if (g.open !== g.target) g.open = g.open < g.target ? Math.min(g.target, g.open + dt * sp) : Math.max(g.target, g.open - dt * sp);
    }
  }

  /** ¿De qué lado del portón está (x, y)? 'a' o 'b'. */
  _sideOf(g, x, y) {
    const c = g.horiz ? x - (g.x + DIL / 2) : y - (g.y + DIL / 2);
    // aDir: −1 si A está a la izquierda/arriba
    return (c < 0) === (g.aDir < 0) ? 'a' : 'b';
  }

  /* ---------------------------------------------------------- puntos de interés */

  _nearPoi(kinds, r = USE_R) {
    const p = this.game.player;
    let best = null, bd = r;
    for (const q of this.world.pois || []) {
      if (q.floor !== p.floor || !kinds.includes(q.kind)) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  refugeAt(f, x, y, extra = 0) {
    for (const q of this.world.pois || []) {
      if (q.kind !== 'refuge' || q.floor !== f || Math.hypot(q.x - x, q.y - y) >= (q.r || 5) + extra) continue;
      // EXP-01B §7: un escondite sólo cubre a quien se agacha dentro
      if (q.exposed) { const p = this.game.player; if (!p?.crouch || p.floor !== f || Math.hypot(q.x - p.x, q.y - p.y) >= (q.r || 3)) continue; }
      return q;
    }
    return this.world.pk?.refugeAt(f, x, y, extra) || null;   // M5B: fogatas de corredores de la capa de parkour
  }

  /** Texto de ayuda para el botón de acción (o ''). */
  hint() {
    if (!this.enabled) return '';
    const q = this._nearPoi(['chest', 'remains', 'mat', 'lever', 'crack', 'sealed', 'gatesign', 'landmark'], USE_R + 0.6);
    if (!q) return '';
    const st = this.state, g = q.gate != null ? this.world.gates[q.gate] : null;
    switch (q.kind) {
      case 'chest': return st.chests[q.id] ? '' : 'Pulsa ⚡ para abrir el cofre';
      case 'remains': return st.remains[q.id] ? '' : 'Pulsa ⚡ para registrar los restos';
      case 'mat': return this.isMatTaken(q) ? '' : `Pulsa ⚡ para arrancar ${MATS[q.mat]?.name || q.mat}`;
      case 'lever': return `Pulsa ⚡ para ${g?.target ? 'cerrar' : 'abrir'} ${g?.name || 'el portón'}`;
      case 'crack': return st.secrets[q.link] ? '' : 'Pulsa ⚡ para examinar la grieta del muro';
      case 'sealed': return 'Pulsa ⚡ para examinar la puerta sellada';
      case 'gatesign': return 'Pulsa ⚡ para leer el cartel';
      case 'landmark': return st.marks['lm_' + q.id] ? '' : `Pulsa ⚡ para examinar ${q.name}`;
      default: return '';
    }
  }

  /** Acción del jugador. Devuelve true si la consumió. */
  interact() {
    if (!this.enabled) return false;
    const game = this.game, p = game.player, st = this.state, w = this.world;
    const q = this._nearPoi(['chest', 'remains', 'mat', 'lever', 'crack', 'sealed', 'gatesign', 'landmark'], USE_R + 0.6);
    if (!q) return false;
    const g = q.gate != null ? w.gates[q.gate] : null;
    if (q.kind === 'chest') {
      if (st.chests[q.id]) return false;
      st.chests[q.id] = 1;
      this._loot(q.tier || 1, 'cofre');
      { const gt = rollLootAt(game, 'chest', q.floor, q.x, q.y, { bonus: 1, biome: q.biome || 'ruinas' }); if (gt) game.toast?.(`🗡 ${gt}`, 3); }   // M6B-2: etapa territorial
      game.progress?.discover('chest1', '📦 Tu primer cofre de las Ruinas Exteriores. Los corredores de antes escondían lo que podían.', 20);
      return true;
    }
    if (q.kind === 'remains') {
      if (st.remains[q.id]) return false;
      st.remains[q.id] = 1;
      this._loot(1, 'restos');
      { const gt = rollLootAt(game, 'remains', q.floor, q.x, q.y, { biome: q.biome || 'ruinas' }); if (gt) game.toast?.(`🗡 ${gt}`, 3); }
      return true;
    }
    if (q.kind === 'mat') {
      if (this.isMatTaken(q)) return false;
      st.mats[q.id] = game.dayCount || 0;
      const n = q.amount || 1;
      p.mats[q.mat] = (p.mats[q.mat] || 0) + n;
      game.audio?.clank?.();
      game.toast?.(`⛏ +${n} ${MATS[q.mat]?.icon || ''} ${MATS[q.mat]?.name || q.mat} (vuelve a crecer en unos días)`, 2.4);
      return true;
    }
    if (q.kind === 'lever' && g) {
      const open = g.target ? 0 : 1;
      this.setGate(g, open);
      game.audio?.door?.(!open);
      game.toast?.(open ? `⚙ Tiras de la palanca: ${g.name || 'el portón'} se abre con un quejido de piedra.` : `⚙ ${g.name || 'El portón'} se cierra.`, 3);
      if (open && g.kind === 'shortcut') game.progress?.discover('short_' + g.link, '↯ Has abierto un atajo: ahora la vuelta al Área es más corta.', 30);
      return true;
    }
    if (q.kind === 'crack' && g) {
      if (st.secrets[q.link]) return false;
      this.setGate(g, 1);
      game.audio?.rumble?.();
      game.toast?.('🕳 Empujas la piedra agrietada… cede. Detrás hay un pasaje que nadie había visto.', 3.6);
      game.progress?.discover('secret_' + q.link, '🕳 Has encontrado un pasaje secreto.', 40);
      return true;
    }
    if (q.kind === 'sealed') {
      game.toast?.(`🔒 Una puerta de hierro sellada desde el otro lado. ${g?.name ? `«${g.name}». ` : ''}Algún día se abrirá… pero no hoy.`, 3.6);
      return true;
    }
    if (q.kind === 'gatesign' && g) {
      if (g.kind === 'locked') game.toast?.(`🪧 «Reja atascada. Sólo un corredor curtido la fuerza» (nivel ${g.req?.level || 1}).`, 3.4);
      else game.toast?.('🪧 «Sólo se abre desde este lado. No vuelvas por aquí».', 3.2);
      return true;
    }
    if (q.kind === 'landmark') {
      if (st.marks['lm_' + q.id]) return false;
      st.marks['lm_' + q.id] = 1;
      game.toast?.(`🗿 ${q.name}. Lo apuntas en el mapa: desde aquí sabrás volver.`, 3);
      game.progress?.gainXp?.(15, q.name);
      return true;
    }
    return false;
  }

  _loot(tier, what) {
    const game = this.game, p = game.player, got = [];
    const add = (k, n) => { if (n > 0) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${MATS[k]?.icon || ''}${n}`); } };
    const R = Math.random;
    add('hierro', tier + (R() < 0.5 ? 1 : 0));
    add('cuero', R() < 0.6 ? tier : 0);
    if (tier >= 2) add('circuito', R() < 0.5 ? 1 : 0);
    if (tier >= 3) add('aguijon', 1 + (R() < 0.5 ? 1 : 0));
    const coins = coinGain(game, 6 * tier + ((R() * 8) | 0));
    p.coins = (p.coins || 0) + coins; got.push(`⚙${coins}`);
    if (R() < 0.35 + tier * 0.1 && game.addToBag('medkit')) got.push('✚');
    if (R() < 0.4 && game.addToBag('food')) got.push('●');
    if (p.weapons?.includes('bow') && R() < 0.6) { const n = 3 + ((R() * 4) | 0); p.arrows = Math.min(60, p.arrows + n); got.push(`➶${n}`); }
    game.audio?.pickup?.();
    game.toast?.(`${what === 'cofre' ? '📦 Cofre' : '💀 Restos'}: ${got.join(' · ')}`, 2.8);
    game.progress?.gainXp?.(8 + tier * 6, what);
  }

  /* ---------------------------------------------------------- bucle */

  update(dt) {
    if (!this.enabled) return;
    const game = this.game, p = game.player, w = this.world;
    this._gates(dt);
    // refugio: vida despacio
    const ref = this.refugeAt(p.floor, p.x, p.y);
    if (ref) {
      p.health = Math.min(p.maxHealth, p.health + 1.6 * dt);
      if (!this._inRef) game.toast?.(ref.exposed ? '⌂ Agachado en el escondite: desde fuera no te ven.' : ref.rtype ? `⌂ ${ref.name}. Aquí no entran: respira.` : '🔥 Un refugio de corredores. Aquí no entran: respira.', 2.6);
    }
    this._inRef = !!ref;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    // descubrimiento de sectores
    const r = w.regionAt(p.floor, p.x, p.y);
    if (r > 8 && r !== NO_SECTOR) {
      const s = sectorByN(r);
      if (s && !this.state.disc[s.id]) {
        this.state.disc[s.id] = game.dayCount || 0;
        const n = Object.keys(this.state.disc).length, tot = w.sectors.length;
        const need = zoneRequirement(game, p.x, p.y, p.floor);
        game.progress?.discover('x_' + s.id, `🧭 NUEVO LUGAR: ${s.name} · Ruinas Exteriores (${n}/${tot})${n === 1 ? ' — más allá del muro hay más mundo' : ''}`, 20 + s.danger * 5);
        if (need && (p.level || 1) < need) game.toast?.(`⚠ Peligro ${'◆'.repeat(s.danger)} — zona de nivel ${need}.`, 3);
      }
    }
    if (!game.coop?.guest) this._creatures();
  }

  /* ---------------------------------------------------------- mapa */

  /** Capa del mapa: contornos y nombres de lo DESCUBIERTO, portones, cofres y
      refugios vistos. Nada de lo que no has pisado ni visto (ni los secretos). */
  drawMap(ctx, game, toX, toY, cell, seen, f, full, WW) {
    if (!this.enabled) return;
    const w = this.world, st = this.state;
    ctx.save();
    ctx.lineWidth = Math.max(1, cell * 0.12);
    ctx.setLineDash([Math.max(3, cell * 1.4), Math.max(3, cell * 1.1)]);
    for (const s of w.sectors) {
      if (s.floor !== f || st.disc[s.id] == null) continue;
      const r = s.rect, x0 = toX(r.x0), y0 = toY(r.y0), ww = r.w * cell, hh = r.h * cell;
      ctx.strokeStyle = 'rgba(70,80,40,0.45)'; ctx.strokeRect(x0, y0, ww, hh);
      if (full) {
        ctx.fillStyle = 'rgba(60,60,20,0.78)';
        ctx.font = `italic 700 ${Math.max(14, cell * 2.4)}px 'Cinzel', Georgia, serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.def.name, x0 + ww / 2, y0 + hh / 2);
        ctx.font = `700 ${Math.max(10, cell * 1.5)}px Georgia, serif`;
        ctx.fillText('◆'.repeat(s.def.danger), x0 + ww / 2, y0 + hh / 2 + Math.max(14, cell * 2.4));
      }
    }
    ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const seenAt = (x, y) => seen[Math.floor(y) * WW + Math.floor(x)];
    const glyph = (x, y, t, col) => {
      ctx.font = `700 ${Math.max(9, cell * 2.2)}px Georgia, serif`;
      ctx.fillStyle = 'rgba(255,245,220,0.7)'; ctx.fillText(t, toX(x) + 0.6, toY(y) + 0.6);
      ctx.fillStyle = col; ctx.fillText(t, toX(x), toY(y));
    };
    for (const q of w.pois || []) {
      if (q.floor !== f || !seenAt(q.x, q.y)) continue;
      if (q.kind === 'chest') glyph(q.x, q.y, st.chests[q.id] ? '□' : '▣', st.chests[q.id] ? '#7a6a50' : '#8a5a10');
      else if (q.kind === 'refuge') glyph(q.x, q.y, '⌂', q.exposed ? '#8a6a1a' : '#2f6a34');
      else if (q.kind === 'shelter') glyph(q.x, q.y, '⌂', '#7a6a5a');   // EXP-01B: refugio por reparar
      else if (q.kind === 'landmark') glyph(q.x, q.y, '♜', '#3a3a5a');
      else if (q.kind === 'sealed') glyph(q.x, q.y, '⊘', '#5a2a2a');
      else if (q.kind === 'mat' && !this.isMatTaken(q)) glyph(q.x, q.y, '⛏', '#4a4a4a');
    }
    // el guardián, si lo has visto y sigue en pie
    for (const g of game.grievers) {
      if (!g.guardian || g.dead || g.parked || g.floor !== f || !seenAt(g.x, g.y)) continue;
      glyph(g.x, g.y, '☠', '#8a1a0a');
    }
    game.fauna?.drawMap(ctx, toX, toY, cell, seenAt, f);   // M6B-1: guaridas y alijos vistos
    ctx.restore();
  }

  /** Celdas de puertas secretas aún no descubiertas: el mapa las pinta como muro. */
  hiddenDoorAt(f, i) {
    const w = this.world;
    const di = w.doorIdx[f][i];
    if (di < 1000) return false;
    const g = w.gates[di - 1000];
    return !!g?.hidden;
  }
}

function hashId(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
