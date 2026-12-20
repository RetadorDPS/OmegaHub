/* =============================================================
   Misión 6C (E1) — El ecosistema vivo: las criaturas existen y se
   relacionan entre ellas aunque no estés en medio.

   Lo lleva Fauna (src/fauna.js), sólo en el anfitrión (el invitado del
   cooperativo recibe el resultado). Cada 0,25 s, para las criaturas con
   especie activas cerca del jugador (la IA de cerca):

     · NECESIDADES (§5, §6): hambre, cansancio y miedo. El hambre empuja a
       cazar o a buscar carroña; el cansancio, a descansar; el miedo (luz,
       golpes, muertes cercanas), a huir.
     · DEPREDADOR Y PRESA (§7): cada depredador caza las presas de su dieta
       (src/data/ecology.js) con el sistema de combate contra un rival
       (`foe` de entities.js, el mismo de la escuadra), generalizado con
       EcoFoe. La presa huye del depredador (no sólo de ti) o se defiende.
       La presa abatida deja un CADÁVER: el cazador y los suyos comen, los
       carroñeros acuden, y tú puedes despiezarlo (sin experiencia). Límite
       de presas por sector y día, y nunca la última de su especie en el
       sector: el ecosistema no vacía una zona.
     · TERRITORIO (§9): rivales que se plantan, gruñen y pelean por el sitio
       (casi nunca a muerte: el que pierde huye herido).
     · LUZ (§12): miedo, atracción, curiosidad, furia, parálisis o nada,
       según la especie; el encendido brusco cuenta más.
     · OLFATO (§10): te huelen herido o con carne; la lluvia lo tapa.
     · VEGETACIÓN (§11): agachado entre matas, juncos o helechos te ven peor.
     · RASTROS (§14): huellas, sangre de los heridos, huesos, arañazos y
       excrementos junto a las guaridas. Se leen al pasar cerca (src/signs3d.js
       los dibuja).

   Nada de esto toca la Región 1 (allí no hay especies) ni el azar del mundo.
   Estado guardado (opcional, partidas viejas sin él): wx.state.eco
   { d: día, k: { sector: presas cazadas ese día } } y wx.state.know
   { especie: { clave: día } } (lo que has visto hacer a cada especie, para
   la enciclopedia).
   ============================================================= */
import { SPECIES, profileOf } from './data/species.js';
import { DIET, SCAVENGERS, RIVALS, LIGHT, SMELL, TRACK, SIGN_TEXT, ECO_KILLS_PER_DAY, BIOME_ECO } from './data/ecology.js';
import { afterHit } from './creatures.js';
import { MATS } from './explore.js';
import { CRAFT_MATS } from './data/recipes.js';
import { lootRoll } from './rules.js';

const PATROL = 0, CHASE = 1, SEARCH = 2, ALERT = 3, INVESTIGATE = 4, RETURN = 5;
const TICK = 0.25;
const NEAR_R = 90;           // la ecología corre alrededor del jugador (IA de cerca)
const MAX_SIGNS = 200;
const SIGN_LIFE = 900;       // s de juego que duran huellas y sangre
const CARCASS_LIFE = 480;    // s que tarda en quedar sólo el hueso
const USE_R = 2.4;
const CARDINAL = ['al este', 'al sureste', 'al sur', 'al suroeste', 'al oeste', 'al noroeste', 'al norte', 'al noreste'];
const COVER_KINDS = new Set(['bush', 'fern', 'reeds']);

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const valid = (g) => g && !g.dead && !g.parked && !g.dormant && g.active !== false;

/** Rival de pelea que entiende Griever._fightFoe (como un Member de la escuadra). */
export class EcoFoe {
  constructor(eco, target, mode) { this.eco = eco; this.t = target; this.mode = mode; this.isEco = true; }
  get body() { return this.t; }
  get down() { return !valid(this.t); }
  ok(by) { return valid(this.t) && this.t.floor === by.floor; }
  hurt(dmg, src) { this.eco.hurt(this.t, dmg, src, this.mode); }
}

export class Ecology {
  constructor(game, fauna) {
    this.game = game; this.fauna = fauna;
    this.carcasses = [];
    this.signs = [];          // { k, x, y, floor, a, spec, t, read }
    this.fixed = [];          // señales fijas de guaridas (arañazos, excrementos)
    this._lairSigns = new Set();
    this.ver = 0;             // cambia cuando cambian las señales (el render las rehace)
    this._flash = { on: false, t: -9 };
    this._readT = 0;
    this._cid = 0;
    this._cover = { x: 1e9, y: 1e9, f: -1, v: 0 };
    this.metrics = { hunts: 0, kills: {}, escapes: 0, conflicts: 0, scav: 0, light: {}, smell: 0, butcher: 0, signsRead: 0 };
  }

  get st() {
    const s = this.game.wx?.state || (this._st || (this._st = {}));
    if (!s.eco || typeof s.eco !== 'object') s.eco = { d: 0, k: {} };
    if (!s.eco.k || typeof s.eco.k !== 'object') s.eco.k = {};
    if (!s.know || typeof s.know !== 'object') s.know = {};
    return s;
  }

  /** Recuerda algo que has visto hacer a una especie (para la enciclopedia, E3). */
  know(spec, key) {
    if (!spec) return;
    const K = this.st.know, k = K[spec] || (K[spec] = {});
    if (k[key] == null) k[key] = this.game.dayCount || 1;
  }

  /** Modificadores del bioma donde vive (src/data/ecology.js BIOME_ECO). */
  bio(g) {
    if (g._bio === undefined) g._bio = this.game.world?.sectorById?.get(g.sid)?.def?.biome || null;
    return g._bio ? BIOME_ECO[g._bio] || null : null;
  }

  _sector(g) { return g.sid ?? this.game.world?.regionAt?.(g.floor, g.x, g.y) ?? -1; }

  /** ¿Puede morir esta criatura a manos de otra? Límite diario por sector y nunca la última de su especie allí. */
  canKill(prey) {
    const st = this.st.eco, day = this.game.dayCount || 0;
    if (st.d !== day) { st.d = day; st.k = {}; }
    const sid = this._sector(prey);
    if ((st.k[sid] || 0) >= ECO_KILLS_PER_DAY) return false;
    if (prey.guardian || prey.bossId || prey.elite || prey.alpha) return false;
    let same = 0;
    const K = this.game.wx?.state?.kills || {};
    for (const o of this.game.grievers) if (o !== prey && o.spec === prey.spec && !o.dead && !(K[o.cid] != null && day - K[o.cid] < 2) && this._sector(o) === sid) same++;   // M6C: las cazadas lejos tampoco cuentan
    return same >= 1;
  }

  /* ---------------------------------------------------------- daño entre criaturas */

  /** Golpe de una criatura a otra (sin experiencia ni botín para nadie). */
  hurt(t, dmg, src, mode = 'hunt') {
    const game = this.game, w = game.world;
    if (!valid(t)) return;
    const lethal = mode === 'hunt' && this.canKill(t);
    dmg /= 1 + ((t.defMul || 1) - 1);
    // un bocado de un cazador grande a una presa pequeña es casi definitivo
    if (mode === 'hunt' && src.maxHp > t.maxHp) dmg *= Math.min(2.5, Math.sqrt(src.maxHp / t.maxHp) * 1.4);
    if (t.stone) dmg *= 0.22;
    t.hp -= dmg; t.hitT = 0.25;
    t.ambush = false; t.submerged = false; t.onWall = false;
    if (t.sleeping) { t.sleeping = false; t.act = 'roam'; t.actHold = game.time + 40; }
    if (t.atk && !t.atk.foe) t.atk = null;
    t.stun = Math.max(t.stun || 0, 0.12);
    const dx = t.x - src.x, dy = t.y - src.y, d = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 3; k++) {
      const nx = t.x + (dx / d) * 0.12, ny = t.y + (dy / d) * 0.12;
      if (!w.circleBlocked(t.floor, nx, t.y, t.rad)) t.x = nx;
      if (!w.circleBlocked(t.floor, t.x, ny, t.rad)) t.y = ny;
    }
    const p = game.player, dp = p.floor === t.floor ? Math.hypot(p.x - t.x, p.y - t.y) : 1e9;
    if (dp < 40) {
      game.combat?.splatter?.(t.x, t.y, 0.7, src.x, src.y, 6);
      game.audio?.creature?.(t, t.hp < t.maxHp * 0.3 ? 'shriek' : 'growl', Math.max(0.15, 1 - dp / 40));
    }
    const floorK = mode === 'fight' ? 0.35 : lethal ? 0 : 0.15;
    if (t.hp <= t.maxHp * floorK) {
      if (floorK > 0) {
        // no muere: huye malherida (y deja rastro de sangre)
        t.hp = Math.max(1, t.maxHp * floorK);
        this.endFight(t); this.endFight(src);
        this.flee(t, src, 6 + Math.random() * 2);
        this.metrics.escapes++;
        return;
      }
      t.hp = 0; t.dead = true; t.deadT = 0; t.atk = null; t.foe = null; t.ecoFlee = null;
      this.onKill(t, src);
      return;
    }
    // M6C (E2): también entre criaturas, la herida cambia la pelea (huye al agua, se enrosca…)
    const wnd = afterHit(t, game, src.x, src.y);
    if (wnd === 'huye_agua' || wnd === 'enrosca') return;
    this.react(t, src);
  }

  /**
   * M6C (§25): niveles de simulación. Cerca (≤ 90 m) todo es real; activas pero
   * lejos, sólo su IA; aparcadas, este resumen una vez al día: en cada sector
   * donde no estás, un depredador puede haber cazado una presa de su dieta (con
   * el mismo límite por sector y día, y nunca la última de su especie). La presa
   * no vuelve hasta que se regenera y deja huesos donde vivía.
   */
  _offscreen(day) {
    const game = this.game, p = game.player, X = game.wx; if (!X?.state) return;
    const kills = X.state.kills, regen = 2;
    const gone = (o) => o.dead || (kills[o.cid] != null && day - kills[o.cid] < regen);
    const bySec = new Map();
    for (const o of game.grievers) {
      if (!o.spec || !o.sid || !o.parked || gone(o)) continue;
      (bySec.get(o.sid) || bySec.set(o.sid, []).get(o.sid)).push(o);
    }
    let n = 0;
    for (const [sid, L] of bySec) {
      if (n >= 6) break;
      const s = game.world.sectorById?.get(sid);
      if (s && s.floor === p.floor && Math.hypot(s.rect.x0 + s.rect.w / 2 - p.x, s.rect.y0 + s.rect.h / 2 - p.y) < 120) continue;
      for (const pred of L) {
        const D = DIET[pred.spec]; if (!D || pred.alpha || pred.guardian) continue;
        if (Math.random() > (D.night ? 0.45 : 0.3)) continue;
        const prey = L.find((o) => o !== pred && D.prey.includes(o.spec) && !o.alpha && !o.guardian && this.canKill(o));
        if (!prey) continue;
        kills[prey.cid] = day;
        const st = this.st.eco; st.k[sid] = (st.k[sid] || 0) + 1;
        this.addSign('huesos', prey.home.x, prey.home.y, prey.floor, 0, prey.spec, 4);
        this.metrics.offscreen = (this.metrics.offscreen || 0) + 1;
        const key = `${pred.spec}>${prey.spec}`; this.metrics.kills[key] = (this.metrics.kills[key] || 0) + 1;
        n++;
        break;
      }
    }
    return n;
  }

  endFight(g) {
    if (!g) return;
    if (g.foe?.isEco) g.foe = null;
    if (g.atk?.foe?.isEco) g.atk = null;
    g.ecoHunt = null;
    if (g.state !== CHASE) g.state = PATROL;
  }

  /** La atacada decide: huir o defenderse. */
  react(t, src) {
    if (t.foe || t.state === CHASE || !valid(src)) return;
    const P = profileOf(t.spec, !!this.game.isNight);
    const presa = P?.beh?.includes('presa') || SPECIES[t.spec]?.critter;
    const strong = t.hp > t.maxHp * 0.5 && t.maxHp >= src.maxHp * 0.6;
    if (presa || !strong || SPECIES[t.spec]?.sessile) { if (!SPECIES[t.spec]?.sessile) this.flee(t, src, 5 + Math.random() * 2); return; }
    // sólo es a muerte si de verdad la estaban cazando; si no, es una pelea por el sitio
    const mode = src.foe?.isEco && src.foe.t === t && src.foe.mode === 'hunt' ? 'hunt' : 'fight';
    t.foe = new EcoFoe(this, src, mode); t.foeT = this.game.time;
  }

  flee(g, from, secs) {
    if (!g || SPECIES[g.spec]?.sessile) return;
    g.ecoFlee = { from, until: this.game.time + secs, t0: this.game.time };
    g.atk = null; if (g.foe?.isEco) g.foe = null;
  }

  /** Una presa cae ante otra criatura: cadáver, festín y aviso si lo ves. */
  onKill(prey, pred) {
    const game = this.game, st = this.st.eco;
    const sid = this._sector(prey);
    st.k[sid] = (st.k[sid] || 0) + 1;
    game.wx?.onKill?.(prey);        // vuelve otro día, como si la hubieras abatido tú (pero sin botín ni XP)
    const key = `${pred.spec}>${prey.spec}`;
    this.metrics.kills[key] = (this.metrics.kills[key] || 0) + 1;
    const c = { id: 'c' + (++this._cid), g: prey, spec: prey.spec, by: pred.spec, x: prey.x, y: prey.y, floor: prey.floor, t0: game.time, meat: 1, looted: false };
    prey.carcass = c.id;
    this.carcasses.push(c);
    this.addSign('sangre', prey.x, prey.y, prey.floor, 0, prey.spec);
    // el cazador (y su manada) comen
    const eaters = [pred, ...(pred.pack ? (this.fauna.pack(pred.pack) || []) : [])];
    for (const e of new Set(eaters)) {
      if (!valid(e) || e.state === CHASE) continue;
      this.endFight(e);
      e.ecoEat = { c, until: game.time + 26 + Math.random() * 8 };
    }
    const p = game.player;
    // §27: una caza que acaba fuera de tu vista se oye de lejos, donde ha ocurrido (sonido real, no de relleno)
    const dk = p.floor === prey.floor ? Math.hypot(p.x - prey.x, p.y - prey.y) : 1e9;
    if (dk >= 40 && dk < 110) { this.metrics.heard = (this.metrics.heard || 0) + 1; game.audio?.creature?.(prey, 'shriek', Math.max(0.12, 0.45 * (1 - (dk - 40) / 70))); }
    if (p.floor === prey.floor && Math.hypot(p.x - prey.x, p.y - prey.y) < 38 && game.world.hasLineOfSight(prey.floor, p.x, p.y, prey.x, prey.y, 38)) {
      this.know(pred.spec, 'caza'); this.know(prey.spec, 'presa');
      const A = SPECIES[pred.spec], B = SPECIES[prey.spec];
      this.fauna._tell('eco_' + key, `🩸 ${A.plural && pred.pack ? 'Los ' + A.plural.toLowerCase() : 'Un ' + A.name.toLowerCase()} ${pred.pack ? 'han cazado' : 'ha cazado'} ${B.critter ? 'una' : 'un'} ${B.name.toLowerCase()}. Mientras comen, apenas te prestan atención.`, 3.4);
    }
  }

  /** Muere una de su especie cerca (a tus manos): las demás se asustan; las débiles huyen. */
  onKinDeath(dead) {
    const game = this.game, p = game.player;
    for (const o of game.grievers) {
      if (o === dead || o.spec !== dead.spec || !valid(o) || o.floor !== dead.floor || (dead.pack && o.pack === dead.pack)) continue;
      if (Math.hypot(o.x - dead.x, o.y - dead.y) > 15) continue;
      o.fear = Math.min(1, (o.fear || 0) + 0.5);
      if (o.fear >= 0.8 && (SPECIES[o.spec]?.critter || o.hp < o.maxHp * 0.5)) this.flee(o, { x: p.x, y: p.y, floor: p.floor, light: true }, 4);
    }
  }

  /* ---------------------------------------------------------- bucle */

  update(dt) {
    const game = this.game, p = game.player, w = game.world;
    if (!w || !p) return;
    const t = game.time, night = !!game.isNight;
    const dark = night || p.floor !== 0;
    // encendido brusco de la linterna
    if (p.flashOn && !this._flash.on) this._flash.t = t;
    this._flash.on = !!p.flashOn;
    const sudden = t - this._flash.t < 0.8;
    // M6C (§25): simulación lejana: cada día nuevo, las cazas de los sectores donde no estás
    const day = game.dayCount || 0;
    if (this._day !== day) { if (this._day != null) { try { this._offscreen(day); } catch (e) { void e; } } this._day = day; }
    const list = [];
    for (const g of game.grievers) {
      if (!g?.spec || !valid(g) || g.floor !== p.floor) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d > NEAR_R) continue;
      list.push(g); g._ecoD = d;
    }
    for (const g of list) {
      this._needs(g, t, night);
      this._track(g, t);
      if (g._ecoD < 18) this._light(g, t, dark, sudden);
      this._smell(g, t);
    }
    for (const g of list) {
      this._hunt(g, list, t, night);
      this._scavenge(g, t);
      this._rivals(g, list, t);
    }
    this._carcasses(dt);
    this._lairs();
    this._read(t);
  }

  _needs(g, t, night) {
    const D = DIET[g.spec];
    if (g.hunger == null) g.hunger = (hash(String(g.cid ?? g.id)) % 1000) / 1000 * 0.75;
    if (g.fatigue == null) g.fatigue = 0;
    g.hunger = Math.min(1, g.hunger + TICK * (D?.hunger || 1 / 600) * (night && D?.night ? 1.5 : 1));
    const busy = g.state === CHASE || g.foe || g.ecoFlee;
    if (busy) g.fatigue = Math.min(1, g.fatigue + TICK / 80);
    else if (g.sleeping || g.posture === 'rest' || g.act === 'rest' || g.act === 'sleep') g.fatigue = Math.max(0, g.fatigue - TICK / 50);
    else g.fatigue = Math.max(0, g.fatigue - TICK / 400);
    g.fear = Math.max(0, (g.fear || 0) - TICK * 0.05);
    // agotada: deja de perseguir antes y se va a descansar
    if (g.fatigue > 0.92 && g.state === CHASE && g.alertTimer > 2) g.alertTimer = 2;
    if (g.fatigue > 0.85 && g.state === PATROL && !g.foe && !g.ecoEat && !(g.actHold > t)) { g.act = 'rest'; g.actHold = t + 50; }
    // el que come recupera el hambre poco a poco
    if (g.ecoEat && g.posture === 'feed') g.hunger = Math.max(0, g.hunger - TICK / 20);
  }

  _hunt(g, list, t, night) {
    // persecución en curso: la mantiene viva o la abandona
    if (g.foe?.isEco && g.foe.mode === 'hunt') {
      const prey = g.foe.t;
      if (!valid(prey) || t - (g.ecoHuntT0 || t) > 26 || g.state === CHASE) { this.endFight(g); g.ecoCd = t + 40; return; }
      g.foeT = t;
      // la presa se da cuenta y huye (o se defiende)
      const Pp = profileOf(prey.spec, night);
      const dd = Math.hypot(prey.x - g.x, prey.y - g.y);
      // se acerca agazapado: la presa lo nota más tarde que a ti
      if (!prey.ecoFlee && !prey.foe && dd < (Pp?.fearR || 10) * 0.55) {
        if (Pp?.beh?.includes('presa') || SPECIES[prey.spec]?.critter) this.flee(prey, g, 5 + Math.random() * 2);
        else this.react(prey, g);
      }
      return;
    }
    if (g.foe?.isEco) { if (!g.foe.ok(g)) this.endFight(g); else g.foeT = t; return; }
    const D = DIET[g.spec]; if (!D || g.foe || g.ecoEat || g.ecoFlee) return;
    if (D.night && !night) return;
    if (g.ecoCd > t || g.state === CHASE || g.state === SEARCH || g.sleeping || g.stone || g.retreatT > 0 || g.stalking) return;
    if (g.hunger < (night ? 0.5 : 0.6)) return;
    if (g.pack && !g.leader) return;          // decide el jefe; la manada le sigue
    const P = profileOf(g.spec, night), w = this.game.world;
    const R = Math.min(26, 20 * (P?.see ?? 1));
    const packN = g.pack ? (this.fauna.pack(g.pack)?.length || 1) : 1;
    let best = null, bd = R;
    for (const o of list) {
      if (o === g || !D.prey.includes(o.spec) || o.carcass) continue;
      if (D.pack?.includes(o.spec) && packN < 3) continue;
      const dd = Math.hypot(o.x - g.x, o.y - g.y);
      if (dd >= bd) continue;
      if (!w.hasLineOfSight(g.floor, g.x, g.y, o.x, o.y, R)) continue;
      best = o; bd = dd;
    }
    if (!best) {
      // con hambre y sin nada a la vista, sale a buscar: va hacia la presa más cercana que huele (70 u)
      g.ecoCd = t + 4;
      if (!(g.ecoSeekT > t)) {
        let seek = null, sd = 70;
        for (const o of this.game.grievers) {
          if (!valid(o) || o.floor !== g.floor || !D.prey.includes(o.spec) || o.carcass || (D.pack?.includes(o.spec) && packN < 3)) continue;
          const dd = Math.hypot(o.x - g.x, o.y - g.y);
          if (dd < sd) { sd = dd; seek = o; }
        }
        g.ecoSeek = seek; g.ecoSeekT = t + (seek ? 30 : 15);
      }
      return;
    }
    g.ecoSeek = null;
    if (g.ecoHuntT0 && t - g.ecoHuntT0 < 26 && g._ecoPrey === best) { /* sigue la misma caza */ } else g._ecoPrey = best;
    if (!this.canKill(best)) { g.ecoCd = t + 60; return; }
    const hunters = [g, ...(g.pack ? (this.fauna.pack(g.pack) || []).filter((m) => m !== g && m.state !== CHASE && !m.sleeping) : [])];
    for (const h of hunters) {
      h.foe = new EcoFoe(this, best, 'hunt'); h.foeT = t; if (!(h.ecoHuntT0 && t - h.ecoHuntT0 < 26 && h._ecoPrey === best)) h.ecoHuntT0 = t; h._ecoPrey = best; h.ecoCd = t + 8;
      h.ecoFlee = null; h.act = 'roam'; h.actHold = t + 30; h.sleeping = false;
    }
    this.metrics.hunts++;
    const p = this.game.player;
    if (g._ecoD < 34 && w.hasLineOfSight(g.floor, p.x, p.y, g.x, g.y, 34)) {
      this.know(g.spec, 'caza');
      this.fauna._tell('hunt_' + g.spec, `👁 ${g.pack ? 'La manada de ' + SPECIES[g.spec].plural.toLowerCase() + ' sale' : 'Un ' + SPECIES[g.spec].name.toLowerCase() + ' sale'} tras ${SPECIES[best.spec].critter ? 'una' : 'un'} ${SPECIES[best.spec].name.toLowerCase()}. No es a ti… de momento.`, 3);
    }
  }

  _scavenge(g, t) {
    if (g.ecoEat) {
      const c = g.ecoEat.c;
      if (!this.carcasses.includes(c) || c.meat <= 0.05 || t > g.ecoEat.until || g.state === CHASE || g.foe) { g.ecoEat = null; if (g.state !== CHASE) g.state = PATROL; }
      return;
    }
    if (!SCAVENGERS.includes(g.spec) || g.foe || g.ecoFlee || g.state === CHASE || g.sleeping || g.stone || g.ecoScavCd > t) return;
    const D = DIET[g.spec];
    if (!(D?.scav) && (g.hunger || 0) < 0.55) return;
    let best = null, bd = 40 * (this.bio(g)?.scav ?? 1);   // M6C (§17): en las ruinas acuden desde más lejos
    for (const c of this.carcasses) {
      if (c.floor !== g.floor || c.meat <= 0.1) continue;
      const d = Math.hypot(c.x - g.x, c.y - g.y);
      if (d < bd) { bd = d; best = c; }
    }
    g.ecoScavCd = t + 3;
    if (!best) return;
    g.ecoEat = { c: best, until: t + 40, scav: true };
    g.act = 'roam'; g.actHold = t + 40;
    // M7C: si andaba rastreándote a ciegas (SEARCH), el olor seguro de la carroña
    // gana: antes guardaba el cadáver como objetivo pero seguía buscándote
    if (g.state === SEARCH) { g.state = PATROL; g.stT = 0; }
    this.metrics.scav++;
    const p = this.game.player;
    if (g._ecoD < 30) { this.know(g.spec, 'carroña'); this.fauna._tell('scav_' + g.spec, `🦴 ${SPECIES[g.spec].plural} acuden al olor del cadáver.`, 2.6); }
    void p;
  }

  _rivals(g, list, t) {
    if (g.ecoWarn) {
      const o = g.ecoWarn.o;
      if (!valid(o) || g.state === CHASE || g.foe) { g.ecoWarn = null; return; }
      if (t < g.ecoWarn.until) return;
      g.ecoWarn = null;
      // el intruso más débil se va; si no, pelean por el sitio
      if (o.maxHp < g.maxHp * 0.7 || o.state === CHASE) { this.flee(o, g, 5); return; }
      g.foe = new EcoFoe(this, o, 'fight'); g.foeT = t;
      if (!o.foe && o.state !== CHASE) { o.foe = new EcoFoe(this, g, 'fight'); o.foeT = t; }
      this.metrics.conflicts++;
      const p = this.game.player;
      if (g._ecoD < 34 && this.game.world.hasLineOfSight(g.floor, p.x, p.y, g.x, g.y, 34)) {
        this.know(g.spec, 'territorio'); this.know(o.spec, 'territorio');
        this.fauna._tell('rival', `⚔ ${SPECIES[g.spec].name} contra ${SPECIES[o.spec].name.toLowerCase()}: se disputan el sitio. Aprovecha para pasar… o espera al que quede.`, 3.2);
      }
      return;
    }
    const R = RIVALS[g.spec];
    if (!R || g.foe || g.ecoEat || g.ecoFlee || g.state !== PATROL || g.sleeping || g.stone || g.rivalCd > t) return;
    const P = profileOf(g.spec, !!this.game.isNight);
    if (!P?.beh?.some((b) => b === 'territorial' || b === 'guardian')) return;
    const h = g.home || { x: g.spawnX, y: g.spawnY }, TR = P.terrR || P.guardR || 10;
    if (Math.hypot(g.x - h.x, g.y - h.y) > TR) return;
    g.rivalCd = t + 2;
    for (const o of list) {
      if (o === g || !R.includes(o.spec) || (g.pack && o.pack === g.pack) || o.carcass || o.rivalCd > t) continue;
      if (Math.hypot(o.x - h.x, o.y - h.y) > TR || !this.game.world.hasLineOfSight(g.floor, g.x, g.y, o.x, o.y, TR + 4)) continue;
      const rc = 120 * (this.bio(g)?.rival ?? 1); g.rivalCd = t + rc; o.rivalCd = t + rc;   // M6C (§17): en la fortaleza, más disputas
      if (Math.random() < 0.45) return;      // a veces lo deja estar
      g.ecoWarn = { o, until: t + 1.4 };
      this.game.audio?.creature?.(g, 'growl', Math.max(0.2, 1 - g._ecoD / 30));
      return;
    }
  }

  _light(g, t, dark, sudden) {
    const kind = LIGHT[g.spec]; if (!kind || kind === 'nada' || g.lightCd > t || g.stone) return;
    const game = this.game, p = game.player, w = game.world, d = g._ecoD;
    if (g.sleeping && !(sudden && p.flashOn && d < 10)) return;   // dormida, sólo la despierta un foco de golpe y de cerca
    let src = null, k = 0, fromPlayer = false;
    const LR = 14 * (this.bio(g)?.light ?? 1);   // M6C (§17): en las cavernas la luz se ve desde más lejos
    if (dark && p.flashOn && d < LR) {
      const dot = ((g.x - p.x) * Math.cos(p.dir) + (g.y - p.y) * Math.sin(p.dir)) / (d || 1);
      if (dot > 0.85 && w.hasLineOfSight(g.floor, p.x, p.y, g.x, g.y, LR)) { src = p; k = 1; fromPlayer = true; }
    }
    if (!src && dark && p.lampOn && d < 6) { src = p; k = 0.6; fromPlayer = true; }
    if (!src) for (const f of game.flares || []) {
      if (f.floor !== g.floor) continue;
      if (Math.hypot(f.x - g.x, f.y - g.y) < (f.range || 9) + 3) { src = f; k = f.kind === 'luz' ? 0.6 : 1; break; }
    }
    if (!src) return;
    const s = sudden && fromPlayer && k >= 1;
    if (g.sleeping) { if (!s) return; g.sleeping = false; g.posture = null; g.act = 'roam'; g.actHold = t + 30; g.wokeT = t; }
    const M = this.metrics.light;
    if (kind === 'miedo') {
      const packN = g.pack ? (this.fauna.pack(g.pack)?.length || 1) : 1;
      if (g.state === CHASE && k < 1) return;                 // el farol no basta para frenar una caza: hace falta el foco en la cara
      if (packN >= 3 && !s && g.state === CHASE) return;     // la manada grande se envalentona
      // se acostumbra: tras tres sustos seguidos, una luz que no cambia deja de asustarla un rato (el cambio brusco, sí)
      if (g.lightHabT > t && !s) return;
      g.lightN = g.lightLastT != null && t - g.lightLastT < 60 ? (g.lightN || 0) + 1 : 1; g.lightLastT = t;
      if (g.lightN >= 3) { g.lightHabT = t + 60; g.lightN = 0; }
      g.lightCd = t + (k >= 1 ? 8 : 12);
      this.flee(g, { x: src.x, y: src.y, floor: g.floor, light: true }, 2 + k + (s ? 1 : 0));
      g.fear = Math.min(1, (g.fear || 0) + 0.3);
    } else if (kind === 'atrae') {
      if (g.state !== PATROL && g.state !== RETURN) return;
      g.lightCd = t + 12; g.state = INVESTIGATE; g.invX = src.x + (Math.random() - 0.5) * 3; g.invY = src.y + (Math.random() - 0.5) * 3; g.stT = 0;
    } else if (kind === 'curiosa') {
      if (g.state !== PATROL) return;
      g.lightCd = t + 15; g.state = ALERT; g.invX = src.x; g.invY = src.y; g.stT = 0;
    } else if (kind === 'furia') {
      if (!fromPlayer || !(s || d < 8)) return;
      g.lightCd = t + 20; g.state = CHASE; g.aware = 1; g.alertTimer = 8; g.lastX = p.x; g.lastY = p.y; g.attackCd = Math.min(g.attackCd || 0, 0.3);
      game.audio?.creature?.(g, 'growl', 0.9);
    } else if (kind === 'paraliza') {
      g.lightCd = t + 6; g.freezeT = t + 1.4 + Math.random() * 0.6;
      g.ecoAfterFreeze = { x: src.x, y: src.y, floor: g.floor, light: true };
    }
    M[kind] = (M[kind] || 0) + 1;
    if (d < 20) {
      this.know(g.spec, 'luz');
      const msg = { miedo: 'retrocede ante la luz', atrae: 'se acerca a la luz', curiosa: 'se para a mirar la luz', furia: 'se enfurece con la luz', paraliza: 'se queda helada con la luz' }[kind];
      this.fauna._tell('light_' + g.spec, `💡 ${SPECIES[g.spec].name}: ${msg}.`, 2.4);
    }
  }

  _smell(g, t) {
    const R0 = SMELL[g.spec];
    if (!R0 || g.state === CHASE || g.state === SEARCH || g.sleeping || g.stone || g.foe || g.ecoEat || g.ecoFlee || g.smellCd > t) return;
    const game = this.game, p = game.player, P = profileOf(g.spec, !!game.isNight);
    const pred = P?.beh?.includes('depredador') || P?.beh?.includes('carronero') || (DIET[g.spec] && g.hunger > 0.6);
    if (!pred || p.health <= 0) return;
    const hurt = p.maxHealth ? p.health / p.maxHealth < 0.5 : false;
    const meat = (p.inv || []).some((b) => b?.type === 'food');
    const R = R0 * (hurt ? 1.6 : 1) * (meat ? 1.2 : 1) * (1 - 0.5 * (game.rain || 0)) * (p.crouch ? 0.9 : 1) * (this.bio(g)?.smell ?? 1);   // M6C (§17): según el bioma
    if (g._ecoD > R) return;
    g.smellCd = t + 30;
    if (game.huntSlotFree && !game.huntSlotFree(g)) return;
    const err = R * 0.25;
    g.state = SEARCH; g.lastX = p.x + (Math.random() - 0.5) * err; g.lastY = p.y + (Math.random() - 0.5) * err; g.alertTimer = 0; g.stT = 0; g.sub = 0;
    this.metrics.smell++;
    this.know(g.spec, 'olfato');
    if (hurt && g._ecoD < 30) this.fauna._tell('smell', '👃 Algo ha olido tu sangre y viene a buscarte. Cúrate, o la lluvia y el agua te ayudarán.', 3);
  }

  /* ---------------------------------------------------------- ganchos de behaviors.js */

  /** Antes de la percepción: huida ecológica, parálisis por la luz y aviso a un rival. true = fotograma resuelto. */
  pre(g, dt) {
    const game = this.game, t = game.time;
    if (g.freezeT > t) { g.posture = 'freeze'; g.atk = null; return true; }
    if (g.ecoAfterFreeze) { this.flee(g, g.ecoAfterFreeze, 3.5); g.ecoAfterFreeze = null; }
    if (g.ecoWarn && valid(g.ecoWarn.o)) {
      const o = g.ecoWarn.o;
      g.posture = 'warn'; g.atk = null;
      const want = Math.atan2(o.y - g.y, o.x - g.x); g.fx = Math.cos(want); g.fy = Math.sin(want);
      return true;
    }
    const F = g.ecoFlee;
    if (!F) return false;
    const fr = F.from;
    if (t > F.until || !fr || (fr.dead) || fr.floor !== g.floor) { g.ecoFlee = null; if (g.state !== CHASE) { g.state = PATROL; g.stT = 0; } return false; }
    const w = game.world, l = Math.hypot(g.x - fr.x, g.y - fr.y) || 1;
    if (l > 30 && !fr.light) { g.ecoFlee = null; return false; }
    // huir cansa: tras unos segundos la presa flojea (y no se recupera de golpe entre huida y huida)
    if (!fr.light) g.fatigue = Math.min(1, (g.fatigue || 0) + dt / 8);
    const tired = 1 - 0.55 * (g.fatigue || 0);
    const sp = (fr.light ? 4.2 : 5.2) * (g.spdMul || 1) * tired * (g.hp < g.maxHp * 0.5 ? 0.85 : 1) * dt;
    const moved = stepAway(g, w, (g.x - fr.x) / l, (g.y - fr.y) / l, sp);
    g.posture = 'flee'; g.atk = null;
    // acorralada: se revuelve
    if (moved < 0.01 && l < 1.8 && !fr.light && !(g.attackCd > 0) && valid(fr)) {
      g.attackCd = 1.2;
      this.hurt(fr, 6 * (g.dmgMul || 1), g, 'fight');
    }
    return true;
  }

  /** Rutina: ir a comer al cadáver (o esperar a que el fuerte acabe). null = la de siempre. */
  wander(g) {
    const E = g.ecoEat;
    if (!E) {
      // de caza: rastrea hacia la presa que huele (cuando la vea, _hunt la persigue)
      const q = g.ecoSeek;
      if (!q || !valid(q) || q.floor !== g.floor || this.game.time > (g.ecoSeekT || 0) || g.foe || g.state !== PATROL) { if (q) g.ecoSeek = null; return null; }
      g.posture = 'stalk';
      return { x: q.x, y: q.y };
    }
    const c = E.c;
    if (!this.carcasses.includes(c)) { g.ecoEat = null; return null; }
    const d = Math.hypot(g.x - c.x, g.y - c.y);
    if (E.scav) {
      // un carroñero espera a que coma el cazador (si no es de los suyos)
      const big = this.game.grievers.find((o) => o !== g && o.ecoEat?.c === c && !o.ecoEat.scav && valid(o) && o.spec !== g.spec && Math.hypot(o.x - c.x, o.y - c.y) < 3);
      if (big) {
        if (d < 7.5 && d > 6) { g.posture = 'stalk'; const a = Math.atan2(c.y - g.y, c.x - g.x); g.fx = Math.cos(a); g.fy = Math.sin(a); return { x: g.x, y: g.y, stop: true }; }
        const k = 6.8 / (d || 1);
        return { x: c.x + (g.x - c.x) * k, y: c.y + (g.y - c.y) * k };
      }
    }
    if (d < 1.6 + (g.rad || 0.7)) {
      g.posture = 'feed'; g.act = 'feed'; g.ecoFeeding = this.game.time;
      const a = Math.atan2(c.y - g.y, c.x - g.x); g.fx = Math.cos(a); g.fy = Math.sin(a);
      return { x: g.x, y: g.y, stop: true };
    }
    return { x: c.x, y: c.y };
  }

  /* ---------------------------------------------------------- cadáveres */

  _carcasses(dt) {
    const t = this.game.time;
    for (let i = this.carcasses.length - 1; i >= 0; i--) {
      const c = this.carcasses[i];
      // cada comensal se lleva su parte (uno solo tarda unos 100 s; una manada, mucho menos)
      for (const o of this.game.grievers) if (o.ecoEat?.c === c && t - (o.ecoFeeding ?? -9) < 0.5) c.meat = Math.max(0, c.meat - TICK * 0.01);
      const gone = !c.g.dead || c.g.carcass !== c.id || c.g.parked;
      if (!gone && c.meat > 0.02 && t - c.t0 < CARCASS_LIFE) continue;
      if (c.g.carcass === c.id) c.g.carcass = null;
      this.carcasses.splice(i, 1);
      this.addSign('huesos', c.x, c.y, c.floor, (hash(c.id) % 628) / 100, c.spec, 3);
    }
    void dt;
  }

  _nearCarcass(r = USE_R) {
    const p = this.game.player; let best = null, bd = r;
    for (const c of this.carcasses) {
      if (c.floor !== p.floor || c.looted) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  hint() {
    const c = this._nearCarcass(); if (!c) return '';
    return `Pulsa ⚡ para despiezar el cadáver (${SPECIES[c.spec]?.name.toLowerCase()})`;
  }

  /** Despiezar un cadáver: algo de material y quizá carne. Sin experiencia ni equipo. */
  interact() {
    const c = this._nearCarcass(); if (!c) return false;
    const game = this.game, p = game.player;
    const owner = game.grievers.find((o) => o.ecoEat?.c === c && valid(o) && Math.hypot(o.x - c.x, o.y - c.y) < 6 && !o.ecoEat.scav);
    if (owner) { game.toast?.(`⚠ El ${SPECIES[owner.spec].name.toLowerCase()} está comiendo. Échalo o espera a que se vaya.`, 2.6); return true; }
    const S = SPECIES[c.spec], L = S?.loot || {}, got = [];
    if (p.mats) for (const [mat, pr, a] of L.mats || []) {
      if (!lootRoll(game, pr * 0.6 * Math.max(0.3, c.meat))) continue;
      const info = MATS[mat] || CRAFT_MATS[mat];
      p.mats[mat] = (p.mats[mat] || 0) + Math.max(1, a);
      got.push(`${info?.icon || ''} ${Math.max(1, a)} ${info?.name || mat}`);
    }
    if (L.food && c.meat > 0.35 && lootRoll(game, Math.min(0.9, L.food + 0.2)) && game.addToBag?.('food')) got.push('● carne');
    c.looted = true; c.meat *= 0.4;
    this.metrics.butcher++;
    this.know(c.spec, 'despiece');
    game.toast?.(got.length ? `🔪 Despiezas lo que dejó ${c.by ? 'el ' + SPECIES[c.by].name.toLowerCase() : 'el cazador'}: ${got.join(' · ')}` : '🔪 Ya no queda nada aprovechable.', 2.6);
    return true;
  }

  /* ---------------------------------------------------------- rastros */

  addSign(k, x, y, floor, a = 0, spec = null, life = 1) {
    this.signs.push({ k, x, y, floor, a, spec, t: this.game.time, life, read: false });
    if (this.signs.length > MAX_SIGNS) this.signs.splice(0, this.signs.length - MAX_SIGNS);
    this.ver++;
  }

  _track(g, t) {
    const k = TRACK[g.spec];
    if (g._tx == null) { g._tx = g.x; g._ty = g.y; return; }
    const d = Math.hypot(g.x - g._tx, g.y - g._ty);
    const wounded = g.hp < g.maxHp * 0.5;
    if (d < (wounded ? 2.2 : 3.2)) return;
    const a = Math.atan2(g.y - g._ty, g.x - g._tx);
    g._tx = g.x; g._ty = g.y;
    if (d > 12 || g.fly || g.onWall) return;     // saltos de posición (aparcar, teletransporte) o sin pisar
    if (wounded) this.addSign('sangre', g.x, g.y, g.floor, a, g.spec);
    else if (k) { this.addSign(k, g.x, g.y, g.floor, a, g.spec, g.alpha ? 2 : 1); if (g.alpha) this.signs[this.signs.length - 1].alpha = 1; }   // M6C (E2): huellas enormes del alfa
    void t;
  }

  /** Arañazos y excrementos junto a las guaridas (fijos, salen de la guarida). */
  _lairs() {
    const P = this.game.world?.pop, p = this.game.player; if (!P) return;
    for (const q of P.lairs) {
      if (this._lairSigns.has(q.id) || q.floor !== p.floor || Math.abs(q.x - p.x) > 60 || Math.abs(q.y - p.y) > 60) continue;
      this._lairSigns.add(q.id);
      let s = hash(q.id);
      const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      // EXP-01 (arreglo): antes `q.ox || 1` convertía ox = 0 en 1 y las guaridas que se
      // abren al norte o al sur (11 de 21) apuntaban en diagonal al muro: sin señales
      const hasDir = q.ox != null || q.oy != null;
      const ox = hasDir ? q.ox || 0 : 1, oy = hasDir ? q.oy || 0 : 0;
      const w = this.game.world;
      const put = (k, dist, side) => {
        const x = q.x + ox * dist - oy * side, y = q.y + oy * dist + ox * side;
        if (w.circleBlocked(q.floor, x, y, 0.3)) return;
        this.fixed.push({ k, x, y, floor: q.floor, a: r() * 6.28, spec: q.spec, t: -1e9, life: 1e9, read: false, fixed: true });
      };
      put('arañazo', 3 + r() * 2, (r() - 0.5) * 2);
      put('arañazo', 5 + r() * 3, (r() - 0.5) * 2.5);
      put('excremento', 2 + r() * 4, (r() - 0.5) * 2);
      this.ver++;
    }
  }

  /** Al pasar junto a un rastro (mejor agachado), lo lees. */
  _read(t) {
    if (t < this._readT) return;
    const game = this.game, p = game.player;
    const r = p.crouch ? 2.6 : 1.5;
    let best = null, bd = r;
    for (const L of [this.signs, this.fixed]) for (const s of L) {
      if (s.read || s.floor !== p.floor || !s.spec) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return;
    // marca leídas las del mismo tipo y especie de alrededor (un rastro, no cada huella)
    for (const L of [this.signs, this.fixed]) for (const s of L) if (s.k === best.k && s.spec === best.spec && Math.hypot(s.x - best.x, s.y - best.y) < 14) s.read = true;
    this._readT = t + 5;
    const S = SPECIES[best.spec];
    const age = best.fixed ? '' : (t - best.t < 60 ? ', frescas' : t - best.t < 300 ? ', de hace unos minutos' : ', viejas');
    const dir = best.fixed || best.k === 'huesos' || best.k === 'cadaver' ? '' : `; van ${CARDINAL[((Math.round(best.a / (Math.PI / 4)) % 8) + 8) % 8]}`;
    const what = SIGN_TEXT[best.k] || 'un rastro';
    const extra = best.alpha ? ' Enormes: es un ALFA. Mejor no cruzarse con él sin preparación.' : best.k === 'sangre' ? ' Está herido: no irá lejos.' : best.k === 'arañazo' || best.k === 'excremento' ? ' Cerca hay una guarida.' : best.k === 'huesos' ? ' Aquí comió algo.' : '';
    if (best.alpha) this.know(best.spec, 'alfa');
    game.toast?.(`🐾 Rastro: ${what} de ${S?.name.toLowerCase() || 'criatura'}${age}${dir}.${extra}`, 3);
    this.metrics.signsRead++;
    this.know(best.spec, 'rastro');
  }

  /** Señales vivas (para el render): huellas que no han caducado y las fijas. */
  liveSigns() {
    const t = this.game.time;
    if (this.signs.length && t - this.signs[0].t > SIGN_LIFE * this.signs[0].life) {
      this.signs = this.signs.filter((s) => t - s.t < SIGN_LIFE * s.life); this.ver++;
    }
    return this.signs;
  }

  /* ---------------------------------------------------------- vegetación */

  /** 0..1: cuánto te tapa la vegetación donde estás (matas, juncos, helechos). Cacheado por posición. */
  playerCover() {
    const p = this.game.player, w = this.game.world, C = this._cover;
    if (Math.abs(p.x - C.x) < 0.4 && Math.abs(p.y - C.y) < 0.4 && C.f === p.floor) return C.v;
    C.x = p.x; C.y = p.y; C.f = p.floor; C.v = 0;
    const B = w?.bio; if (!B) return 0;
    const CH = 32, ix = Math.floor(p.x / CH), iy = Math.floor(p.y / CH);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const fx = p.x - (ix + i) * CH, fy = p.y - (iy + j) * CH;
      if (fx < -2 || fy < -2 || fx > CH + 2 || fy > CH + 2) continue;
      let ch = null; try { ch = B.chunk(p.floor, ix + i, iy + j); } catch { ch = null; }
      for (const q of ch?.props || []) {
        if (!COVER_KINDS.has(q.k) || q.z > 1) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        const r = 0.9 * (q.s || 1);
        if (d < r) C.v = Math.max(C.v, 1 - d / (r * 1.6));
      }
    }
    return C.v;
  }

  report() {
    return { ...this.metrics, carcasses: this.carcasses.length, signs: this.signs.length, fixed: this.fixed.length, today: { ...(this.st.eco.k || {}) } };
  }
}

/** Paso con rodeo (igual que en behaviors.js). */
function stepAway(g, w, fx, fy, sp) {
  for (const r of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
    const c = Math.cos(r), s = Math.sin(r), rx = fx * c - fy * s, ry = fx * s + fy * c;
    if (!w.circleBlocked(g.floor, g.x + rx * Math.max(0.8, sp * 4), g.y + ry * Math.max(0.8, sp * 4), g.rad)) { fx = rx; fy = ry; break; }
  }
  const ox = g.x, oy = g.y;
  if (!w.circleBlocked(g.floor, g.x + fx * sp, g.y, g.rad)) g.x += fx * sp;
  if (!w.circleBlocked(g.floor, g.x, g.y + fy * sp, g.rad)) g.y += fy * sp;
  g.fx = fx; g.fy = fy;
  return Math.hypot(g.x - ox, g.y - oy);
}
