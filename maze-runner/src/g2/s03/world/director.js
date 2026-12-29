/* =============================================================
   G2 · S03 · Director de la vida de la Ciudadela de los Olvidados.

   Pone y gobierna las criaturas propias del sector, con su PROPIO azar
   (semilla + 'g2s03:vida'): la Región 1 conserva sus Grievers, su reparto
   y su consumo de azar (tools/test-sectors.mjs). Son Griever del juego
   (game.grievers): combate, armas, flechas, escudo, botín y partidas los
   tratan como a las demás. Se marcan con `g2:'s03'` y `sid:'g2s03'`, así
   que ni la noche de la R1 ni la Expansión las mueven.

   Elenco (13 tipos):
     Avenida   dos lobos de corteza (manada, territoriales de día).
     Jardín    ciervo, leopardo, cigüeña, castor y dos libélulas.
               El leopardo acecha al ciervo herido: si lo abates, el
               ciervo te lleva por la humedad hasta la grieta del refugio
               («Rastro de confianza»).
     Galerías  dos lanceros del Osario y el CENTINELA de hierro (élite)
               junto al contrapeso del atajo.
     Cruce     de día un jabalí; de noche el MINOTAURO (élite) recorre
               una ronda que cambia cada noche y se agota si embiste una
               columna; el LICÁNTROPO (élite) entra por un flanco. Nunca
               dos élites a la vez. En la rama oscura, el Oyente.
     Plaza     el Guardián de la Brecha (src/g2/s03/world/guardian.js).
   Reglas: nada aparece a la vista (ni a menos de 45 u con línea de visión),
   al entrar hay como mucho 1–2 que atacan (el turno de ataque del juego),
   en el refugio no se entra ni se persigue (cuenta como refugio del juego)
   y el reloj nunca se congela.
   ============================================================= */
import { Griever } from '../../../entities.js';
import { scaleGriever } from '../../../rpg.js';
import { SPECIES, profileOf } from '../../../data/species.js';
import { forms } from '../../../expedition.js';
import { makeRng, hashString } from '../../../rng.js';
import { makeInstance, ensureGear, bagCap, defOf } from '../../../inventory.js';
import { physicalLoot, dropLoot } from '../../../lootdrop.js';
import { GUARD, REWARD_ID, bindGuardian } from './guardian.js';

export const ROSTER = [
  { id: 'lobo1', spec: 'lobo', zone: 'avenida', when: 'always', pack: 'g2s03.manada', leader: true },
  { id: 'lobo2', spec: 'lobo', zone: 'avenida', when: 'always', pack: 'g2s03.manada' },
  { id: 'ciervo', spec: 'ciervo', zone: 'jardin', when: 'day', near: 'jardin.vado' },
  { id: 'leopardo', spec: 'leopardo', zone: 'jardin', when: 'always', near: 'jardin.vado' },
  { id: 'ciguena', spec: 'ciguena', zone: 'jardin', when: 'day' },
  { id: 'castor', spec: 'castor', zone: 'jardin', when: 'day', near: 'jardin.cascada' },
  { id: 'libelula1', spec: 'libelula', zone: 'jardin', when: 'day' },
  { id: 'libelula2', spec: 'libelula', zone: 'jardin', when: 'day' },
  { id: 'lancero1', form: 'esqueleto-asta', zone: 'galerias', when: 'always' },
  { id: 'lancero2', form: 'esqueleto-asta', zone: 'galerias', when: 'always' },
  { id: 'centinela', form: 'esqueleto-pesado', zone: 'galerias', when: 'always', elite: true, near: 'galerias.contrapeso', guard: 9, name: 'Centinela de las Galerías' },
  { id: 'jabali', spec: 'jabali', zone: 'cruce', when: 'day' },
  { id: 'minotauro', form: 'minotauro', zone: 'cruce', when: 'night', elite: true, hunter: true, name: 'Minotauro de la Escucha' },
  { id: 'licantropo', form: 'licantropo', zone: 'cruce', when: 'night', elite: true, flank: true, name: 'Licántropo del Cruce' },
  { id: 'oyente', form: 'oyente', zone: 'paso', when: 'always', near: 'cruce.oyente', ambush: 7 },
  { id: 'guardian', boss: true, zone: 'plaza', near: 'plaza.centro' },
];
const REGEN = { fauna: 1, normal: 2, elite: 3 };   // días hasta que vuelve (el Guardián, nunca)
const ACT_PAD = 22, PARK_R = 95, SEE_R = 45, MAX_HOSTILE = 6;
const CHASE = 1, SEARCH = 3;

export class S03Director {
  constructor(game, sector) {
    this.game = game; this.sector = sector; this.world = null;
    this.units = new Map(); this.fight = false; this.route = []; this.routeDay = -1; this.outT = 0;
    this.kills = {}; this.rewarded = false; this.rescue = null; this.events = [];
  }

  get L() { return this.game.world?.g2s03 || null; }
  get on() { const g = this.game; return !!this.L && !g.coop?.active && !g._coopRun && !g._expRun && !g._trialRun; }
  unit(id) { return this.units.get('g2s03.' + id) || null; }
  guardian() { return this.unit('guardian'); }

  /* ---------------------------------------------------------- guardado */
  load(d) { this.kills = d && typeof d.kills === 'object' ? { ...d.kills } : {}; this.rewarded = !!d?.rewarded; this.rescued = !!d?.rescued; this.world = null; }
  save() { return { kills: { ...this.kills }, rewarded: this.rewarded, rescued: !!this.rescued }; }

  /* ---------------------------------------------------------- reparto */
  /** sitios fijos por semilla (mismo id, sin tocar el azar del mundo) */
  _plan() {
    const L = this.L, w = this.game.world, rng = makeRng((hashString(`${w.seed >>> 0}:g2s03:vida`) ^ 0x51c3a7) >>> 0);
    const byZone = new Map();
    for (const i of L.valid || []) { const x = i % w.W, y = (i / w.W) | 0, z = L.zoneAt(x, y); if (!z) continue; (byZone.get(z) || byZone.set(z, []).get(z)).push(i); }
    const taken = [], out = new Map();
    const free = (x, y) => taken.every(([a, b]) => Math.hypot(a - x, b - y) > 4.5) && !w.circleBlocked(0, x, y, 1.1);
    for (const R of ROSTER) {
      const list = byZone.get(R.zone) || byZone.get('cruce') || [];
      const A = R.near && L.anchors.find((a) => a.id === R.near);
      let best = null, bd = 1e9;
      for (let k = 0; k < 220 && list.length; k++) {
        const i = list[rng.int(list.length)], x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5;
        if (!free(x, y)) continue;
        const d = A ? Math.abs(Math.hypot(x - A.x, y - A.y) - (R.boss ? 0 : 5)) : rng.next();
        if (d < bd) { bd = d; best = { x, y }; }
      }
      if (R.boss && A) { const s = L.safeSpot(A.x, A.y, 'plaza'); if (s) best = s; }
      if (!best) continue;
      taken.push([best.x, best.y]);
      out.set(R.id, best);
    }
    return out;
  }

  /** crea lo que falte (partida nueva o vieja) y recupera lo guardado (mismo cid) */
  ensure() {
    const g = this.game, w = g.world;
    if (this.world === w) return;
    this.world = w; this.units.clear();
    if (!this.on) return;
    const plan = this._plan(), night = !!g.isNight;
    const have = new Map(g.grievers.filter((o) => o?.g2 === 's03').map((o) => [o.cid, o]));
    for (const R of ROSTER) {
      const at = plan.get(R.id); if (!at) continue;
      const cid = 'g2s03.' + R.id;
      let o = have.get(cid);
      if (!o) {
        o = new Griever(at.x, at.y, 0, g.grievers.length);
        o.g2 = 's03'; o.sid = 'g2s03'; o.cid = cid; o.danger = R.elite || R.boss ? 3 : 2;
        o.home = { x: at.x, y: at.y };
        if (R.spec) {
          const S = SPECIES[R.spec]; o.variant = S.base; o.spec = R.spec;
          o.act = profileOf(R.spec, night).act; o.spawnAct = o.act;
          if (R.pack) { o.pack = R.pack; o.leader = !!R.leader; o.packIdx = R.leader ? 0 : 1; }
        } else if (R.form) {
          o.form = R.form; o.variant = forms[R.form]?.[1] || 'comun'; o.gName = R.name || forms[R.form]?.[0];
        }
        if (R.boss) { o.g2boss = GUARD.id; o.form = GUARD.form; o.gName = GUARD.name; o.variant = 'bruto'; o.mScale = GUARD.scale; }
        o.parked = true; o.dormant = true;
        scaleGriever(g, o);
        if (R.elite) { o.elite = true; o.maxHp = o.hp = Math.round(o.maxHp * 2.2); o.xpVal = Math.round((o.xpVal || 20) * 2.5); }
        g.grievers.push(o);
      }
      o.g2r = R.id;
      if (R.ambush) { o.ambush = true; o.ambushR = R.ambush; }
      if (R.boss) { o.mScale = GUARD.scale; o.form = GUARD.form; bindGuardian(g, o, { ...o.home, face: Math.PI / 2 }); if (this.sector.found.boss) { o.dead = true; o.dormant = false; o.deadT = 99; o.hp = 0; o._brain.st = 'dead'; } else o._brain.reset(true); }
      this.units.set(cid, o);
    }
    this._refugeAdapter();
  }

  /** el refugio de la Ciudadela, una vez descubierto, es refugio para la IA del juego: allí no te persiguen */
  _refugeAdapter() {
    const wx = this.game.wx; if (!wx || wx._g2s03Ref) return;
    const orig = wx.refugeAt?.bind(wx), self = this;
    wx._g2s03Ref = true;
    wx.refugeAt = function (f, x, y, r) { return (orig ? orig(f, x, y, r) : false) || self.inRefuge(f, x, y); };
  }
  inRefuge(f, x, y) { const L = this.L; return !!L && (f || 0) === 0 && !!this.sector.found.grieta && L.inBlock(Math.floor(x), Math.floor(y)) && L.zoneAt(Math.floor(x), Math.floor(y)) === 'refugio'; }

  /* ---------------------------------------------------------- bucle */
  update(dt) {
    const g = this.game;
    if (!this.on || g.state !== 'play') return;
    this.ensure();
    const p = g.player; if (!p) return;
    this._deaths();
    if ((this._actT = (this._actT || 0) - dt) <= 0) { this._actT = 0.25; this._activity(); }
    this._elites(dt);
    this._rescue(dt);
    this._boss(dt);
  }

  _kind(R) { return R.boss ? 'boss' : R.elite ? 'elite' : R.spec && SPECIES[R.spec]?.critter ? 'fauna' : 'normal'; }
  _R(o) { return ROSTER.find((r) => r.id === o.g2r); }

  /** muertes: se apuntan (vuelven otro día) y la vista recibe su evento */
  _deaths() {
    const g = this.game, day = g.dayCount || 0;
    for (const o of this.units.values()) {
      if (!o.dead) { o._g2dead = false; continue; }
      if (!o._g2dead) {
        o._g2dead = true;
        if (this.kills[o.cid] == null) this.kills[o.cid] = day;
        g.renderer?.g2?.emit?.({ type: 'death', actorId: o.id, species: o.g2boss || o.spec || o.form, x: o.x, y: o.y, h: 0 });
      }
      // un cuerpo lejano se recoge (vuelve a casa aparcado) — el Guardián se queda
      const p = g.player, dp = Math.hypot(o.x - p.x, o.y - p.y);
      if (!o.g2boss && o.deadT > 6 && dp > 60) { o.dead = false; o.hp = o.maxHp; this._park(o); }
    }
  }

  _park(o) { o.sleep(); o.parked = true; o.x = o.home.x; o.y = o.home.y; o.leashed = false; }

  _visible(x, y) {
    const p = this.game.player, w = this.game.world, d = Math.hypot(x - p.x, y - p.y);
    return (p.floor || 0) === 0 && d < SEE_R && w.hasLineOfSight(0, p.x, p.y, x, y, d + 1);
  }

  _windowOk(R) {
    const night = !!this.game.isNight;
    return R.when === 'always' || (R.when === 'night' ? night : !night);
  }

  _regenOk(o, R) {
    const k = this.kills[o.cid]; if (k == null) return true;
    if (R.boss) return false;
    return (this.game.dayCount || 0) - k >= REGEN[this._kind(R)];
  }

  activeElite(except = null) { for (const o of this.units.values()) if (o !== except && o.elite && !o.parked && !o.dead) return o; return null; }

  /** despertar y aparcar según la distancia, la hora, la vista y los topes */
  _activity() {
    const g = this.game, p = g.player, L = this.L;
    const bx = Math.max(L.x0 - p.x, 0, p.x - L.x0 - L.w), by = Math.max(L.y0 - p.y, 0, p.y - L.y0 - L.h);
    const near = (p.floor || 0) === 0 && Math.hypot(bx, by) < ACT_PAD;
    let hostile = 0;
    for (const o of this.units.values()) if (!o.parked && !o.dead && !o.g2boss && !(o.spec && SPECIES[o.spec]?.critter)) hostile++;
    const cand = [];
    for (const o of this.units.values()) {
      const R = this._R(o); if (!R || o.g2boss) continue;
      const dp = Math.hypot(o.x - p.x, o.y - p.y), chasing = o.state === CHASE && dp < 60;
      if (o.dead) continue;
      if (!o.parked) {
        // fuera de su hora o lejos: se retira cuando nadie mira
        const gone = !near && dp > PARK_R || !this._windowOk(R) && !chasing && !this._visible(o.x, o.y);
        if (gone && !chasing) { this._park(o); if (!(o.spec && SPECIES[o.spec]?.critter)) hostile--; continue; }
        // el centinela no se aparta del contrapeso; los demás no salen de la Ciudadela
        const lim = R.guard || 34, outH = Math.hypot(o.x - o.home.x, o.y - o.home.y);
        if (outH > lim && !(R.hunter && o.state !== CHASE)) { o.state = 0; o.target = { x: o.home.x, y: o.home.y }; o.retarget = 6; o.alertTimer = 0; }
        if (R.guard && o.state === 0 && !o.atk && (!o.target || Math.hypot(o.target.x - o.home.x, o.target.y - o.home.y) > R.guard * 0.6)) { const a = Math.random() * 6.28, r = 1 + Math.random() * 3; o.target = { x: o.home.x + Math.cos(a) * r, y: o.home.y + Math.sin(a) * r }; o.retarget = 6; }
        continue;
      }
      if (!near || !this._windowOk(R) || !this._regenOk(o, R)) continue;
      cand.push([Math.hypot(o.home.x - p.x, o.home.y - p.y), o, R]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, o, R] of cand) {
      const critter = o.spec && SPECIES[o.spec]?.critter;
      if (!critter && hostile >= MAX_HOSTILE) continue;
      if (R.elite && this.activeElite()) continue;                   // nunca dos élites a la vez
      const at = R.flank ? this._flankSpot(o) : o.home;
      if (!at || this._visible(at.x, at.y)) continue;                  // nada aparece a la vista
      this._unpark(o, R, at);
      if (!critter) hostile++;
    }
  }

  _unpark(o, R, at) {
    const g = this.game;
    o.wake(at.x, at.y, o.maxHp); o.parked = false; o.spawnX = o.home.x; o.spawnY = o.home.y;
    if (o.spec) {
      o.sleeping = false; o.retreatT = 0; o.warnT = 0; o.stone = false; o.wakeT = 0;
      o.act = o.spawnAct && !g.isNight ? o.spawnAct : profileOf(o.spec, !!g.isNight).act;
      o.foe = null; o.ecoFlee = null; o.ecoEat = null; o.dirGoal = null; o.carcass = null; o.fatigue = 0; o.fear = 0;
    }
    if (R.flank) { const p = g.player; o.state = SEARCH; o.lastX = p.x; o.lastY = p.y; o.alertTimer = 0; o.flankT = 9; }
    if (R.hunter) { o._rt = 0; }
  }

  /** el licántropo entra por un lado: un punto de la Ciudadela a 28–60 u, fuera de tu vista y lo más de costado posible */
  _flankSpot(o) {
    const g = this.game, p = g.player, L = this.L, w = g.world, V = L.valid || [];
    const fx = Math.cos(p.body ?? p.dir ?? 0), fy = Math.sin(p.body ?? p.dir ?? 0);
    let best = null, bs = -1e9;
    for (let k = 0; k < 160 && V.length; k++) {
      const i = V[(Math.random() * V.length) | 0], x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5, d = Math.hypot(x - p.x, y - p.y);
      if (d < 28 || d > 60 || this._visible(x, y) || L.zoneAt(x | 0, y | 0) === 'refugio' || L.zoneAt(x | 0, y | 0) === 'plaza') continue;
      const side = 1 - Math.abs(((x - p.x) * fx + (y - p.y) * fy) / d);   // 1 = de costado, 0 = delante o detrás
      const s = side * 2 - Math.abs(d - 40) / 20;
      if (s > bs) { bs = s; best = { x, y }; }
    }
    return best;
  }

  /** ronda nocturna del minotauro: cinco puntos de cruce, paso, avenida y galerías que cambian cada noche */
  routeFor(day) {
    const L = this.L, w = this.game.world, rng = makeRng((hashString(`${w.seed >>> 0}:g2s03:ronda:${day}`) ^ 0x7a3d) >>> 0);
    const zones = ['cruce', 'paso', 'avenida', 'galerias', 'cruce'], pts = [];
    const V = (L.valid || []).filter((i) => zones.includes(L.zoneAt(i % w.W, (i / w.W) | 0)));
    for (const z of zones) {
      const list = V.filter((i) => L.zoneAt(i % w.W, (i / w.W) | 0) === z);
      for (let k = 0; k < 40 && list.length; k++) {
        const i = list[rng.int(list.length)], x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5;
        if (pts.every((q) => Math.hypot(q.x - x, q.y - y) > 14)) { pts.push({ x, y, z }); break; }
      }
    }
    const cx = L.x0 + L.w / 2, cy = L.y0 + L.h / 2, dir = rng.next() < 0.5 ? 1 : -1;
    pts.sort((a, b) => dir * (Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)));
    return pts;
  }

  _elites(dt) {
    const g = this.game, p = g.player, day = g.dayCount || 0;
    // minotauro: ronda de la noche y embestida que se estrella contra las columnas
    const m = this.unit('minotauro');
    if (m && !m.parked && !m.dead) {
      if (this.routeDay !== day) { this.route = this.routeFor(day); this.routeDay = day; m._rt = 0; }
      const R = this.route;
      if (m.state === 0 && !m.atk && R.length) {
        let wp = R[m._rt % R.length];
        if (Math.hypot(wp.x - m.x, wp.y - m.y) < 3) { m._rt = (m._rt + 1) % R.length; wp = R[m._rt]; }
        m.target = { x: wp.x, y: wp.y }; m.retarget = 12; m.spawnX = wp.x; m.spawnY = wp.y;
      }
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (m.state === CHASE && !m.atk && m.attackCd <= 0 && !(m.stun > 0) && d > 4.5 && d < 12 && g.world.hasLineOfSight(0, m.x, m.y, p.x, p.y, d + 1) && (!g.attackSlotFree || g.attackSlotFree(m))) {
        m.startAttack('charge', g, null); m._charging = true;
      }
      if (m._charging && !m.atk) {
        m._charging = false;
        if (m.stun > 0) {
          // embistió la piedra: se queda sin aire (ventana larga)
          m.stun = 3.2; m.exposedT = 3.2; m.tired = (m.tired || 0) + 1;
          if (d < 30) g.toast?.('💫 El minotauro se ha estrellado contra la columna: jadea, agotado. ¡Ahora!', 3);
          g.renderer?.g2?.emit?.({ type: 'impact', actorId: m.id, x: m.x, y: m.y, h: 0, surfaceId: 'stone' });
        }
      }
    }
    // licántropo: mientras flanquea no carga de frente; luego cierra
    const l = this.unit('licantropo');
    if (l && !l.parked && !l.dead && l.flankT > 0) { l.flankT -= dt; if (l.state === CHASE && l.flankT > 0 && Math.hypot(p.x - l.x, p.y - l.y) > 7) { l.state = SEARCH; l.lastX = p.x; l.lastY = p.y; } }
  }

  /* ---------------------------------------------------------- Rastro de confianza (jardín) */
  _rescue(dt) {
    const g = this.game, p = g.player, L = this.L, deer = this.unit('ciervo'), leo = this.unit('leopardo');
    if (this.rescued || !deer || !leo) return;
    const st = this.rescue;
    if (!st) {
      // primera visita de día al jardín con los dos vivos: el ciervo herido, el leopardo al acecho
      if (g.isNight || deer.parked || leo.parked || deer.dead || leo.dead) return;
      if (L.zoneAt(Math.floor(p.x), Math.floor(p.y)) !== 'jardin') return;
      deer.hp = Math.round(deer.maxHp * 0.55); deer.wound = { t: g.time }; leo._ecoPrey = deer; leo.foeT = g.time;
      leo.state = SEARCH; leo.lastX = deer.x; leo.lastY = deer.y; leo.alertTimer = 0;
      this.rescue = { st: 'stalk', t: g.time };
      g.toast?.('🦌 Un ciervo herido junto al vado… y algo se mueve entre los juncos.', 3.5);
      return;
    }
    if (st.st === 'stalk') {
      if (deer.dead) { this.rescue = { st: 'lost' }; return; }
      if (!leo.dead) { leo.foeT = g.time; return; }
      // cayó el leopardo: el ciervo vive y se aleja hacia la grieta; si lo sigues a distancia, te la enseña
      const gr = L.secrets?.find((s) => s.id === 'grieta');
      const to = gr && L.safeSpot((gr.x0 + gr.x1) / 2, (gr.y0 + gr.y1) / 2, null);
      if (!to) { this.rescue = { st: 'lost' }; return; }
      const path = this._path(deer.x, deer.y, to.x, to.y);
      if (!path) { this.rescue = { st: 'lost' }; return; }
      this.rescue = { st: 'trail', to, seen: 0, until: g.time + 150, path, k: 0 };
      g.toast?.('El ciervo sigue vivo. Dale espacio y observa adónde va.', 4);
      return;
    }
    if (st.st === 'trail') {
      if (deer.dead || g.time > st.until) { this.rescue = { st: 'lost' }; return; }
      const d = Math.hypot(deer.x - p.x, deer.y - p.y), seen = d > 3 && d < 20 && g.world.hasLineOfSight(0, p.x, p.y, deer.x, deer.y, d + 1);
      if (seen) st.seen += dt;
      // confía en ti: no huye; camina delante (sólo si lo sigues y lo ves), por el suelo de la Ciudadela hasta la grieta
      deer.stun = Math.max(deer.stun || 0, 0.1); deer.ecoFlee = null; deer.state = 0; deer.atk = null; deer.posture = 'walk';
      if (d < 22 && st.k < st.path.length) {
        const q = st.path[st.k], dx = q.x - deer.x, dy = q.y - deer.y, l = Math.hypot(dx, dy), v = (d < 5 ? 1.6 : 2.8) * dt;
        if (l <= v) { deer.x = q.x; deer.y = q.y; st.k++; } else { deer.x += dx / l * v; deer.y += dy / l * v; }
        if (l > 1e-3) { deer.fx = dx / l; deer.fy = dy / l; }
      }
      if (st.seen > 6 && Math.hypot(deer.x - st.to.x, deer.y - st.to.y) < 4) {
        this.rescued = true; this.rescue = { st: 'done' };
        const msg = 'Rastro de confianza · Ciervo del lindero. Se cuela por una grieta tras la hiedra: las marcas de humedad siguen dentro.';
        g.progress?.discover?.('g2s03_rastro', msg, 45);
        g.toast?.(msg, 5);
        g.renderer?.g2?.emit?.({ type: 'discover', id: 'rastro', actorId: 'grieta', x: st.to.x, y: st.to.y, h: 0 });
        this.sector.found.rastro = true;
      }
    }
  }

  /** camino por el suelo del bloque (8 vecinos, sin cortar esquinas), de centro de celda a centro de celda */
  _path(x0, y0, x1, y1) {
    const L = this.L, w = this.game.world, W = L.w, H = L.h, bx = L.x0, by = L.y0;
    const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !w.circleBlocked(0, bx + x + 0.5, by + y + 0.5, 0.45);
    const sx = Math.floor(x0) - bx, sy = Math.floor(y0) - by, tx = Math.floor(x1) - bx, ty = Math.floor(y1) - by;
    if (!ok(sx, sy) || !ok(tx, ty)) return null;
    const prev = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; prev[q[0]] = q[0];
    const N = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i / W) | 0;
      if (x === tx && y === ty) break;
      for (const [dx, dy] of N) {
        const nx = x + dx, ny = y + dy, j = ny * W + nx;
        if (!ok(nx, ny) || prev[j] >= 0 || (dx && dy && (!ok(x + dx, y) || !ok(x, y + dy)))) continue;
        prev[j] = i; q.push(j);
      }
    }
    const t = ty * W + tx; if (prev[t] < 0) return null;
    const out = []; for (let i = t; i !== prev[i]; i = prev[i]) out.push({ x: bx + (i % W) + 0.5, y: by + ((i / W) | 0) + 0.5 });
    return out.reverse();
  }

  /* ---------------------------------------------------------- el Guardián */
  _boss(dt) {
    const g = this.game, p = g.player, gr = this.guardian(), L = this.L;
    if (!gr) return;
    if (!gr._brain) bindGuardian(g, gr, { ...gr.home, face: Math.PI / 2 });
    const B = gr._brain, inPlaza = L.zoneAt(Math.floor(p.x), Math.floor(p.y)) === 'plaza' && (p.floor || 0) === 0;
    if (this.sector.found.boss) { this.fight = false; return; }
    if (!this.fight && !gr.dead && (B.st !== 'sleep' || inPlaza && Math.hypot(p.x - gr.x, p.y - gr.y) < 19)) {
      this.fight = true; this.outT = 0; B.wake();
      g.toast?.('⛓ El Guardián de la Brecha se alza entre los braseros. Arrastra su cadena: mira el suelo antes de cada golpe.', 5);
      g.progress?.discover?.('g2s03_guardian', '⛓ El Guardián de la Brecha: guarda la plaza y la Reja del Retorno. Es opcional: el Portón de la Brecha se abre con la palanca del salón del este.', 30);
    }
    if (this.fight && gr.dead) { this._victory(gr); return; }
    if (this.fight) {
      // huir es una opción: fuera de la plaza un rato, vuelve a su sitio entero
      this.outT = inPlaza ? 0 : this.outT + dt;
      if (this.outT > GUARD.leash) { this.fight = false; B.reset(); g.toast?.('⛓ El Guardián vuelve a su sitio entre los braseros.', 3); }
    }
    this._hud();
  }

  /** lo llama game.die(): si caes en el combate, el Guardián se recompone (rescatado por el equipo no es morir) */
  onDeath() {
    const gr = this.guardian();
    if (!gr?._brain || this.sector.found.boss || !this.fight) return;
    this.fight = false; this.outT = 0; gr._brain.reset();
  }

  /** lo llama game.onKill (no deja el botín de un Griever corriente) */
  onGuardianKill(gr) { this._victory(gr); }

  _victory(gr) {
    const g = this.game;
    if (this.sector.found.boss) return;
    this.fight = false;
    this.kills[gr.cid] = g.dayCount || 0;
    g.progress?.gainXp?.(gr.xpVal || 300, GUARD.name);
    g.slowMo = Math.max(g.slowMo || 0, 1.1);
    g.camKick = { x: 0.02, y: 0.08, t: 0.9, roll: 0.03 };
    g.audio?.thunder?.(); g.audio?.win?.();
    g.progress?.addDiary?.(`🏆 Venciste al Guardián de la Brecha el día ${(g.dayCount || 0) + 1}. Su cadena repara el torno de la avenida.`);
    this.grantReward(gr.x, gr.y);
    this.sector.onBossDefeated();
    this._hud();
    g.saveNow?.();
  }

  /** recompensa única: los Guanteletes de la Cadena a la mochila (si no cabe, bolsa en el suelo que no caduca) */
  grantReward(x, y) {
    const g = this.game, p = g.player;
    if (this.rewarded) return null;
    this.rewarded = true;
    const G = ensureGear(p);
    if (G.uniq?.[REWARD_ID] || G.bag.some((i) => i.def === REWARD_ID) || Object.values(G.on || {}).some((i) => i?.def === REWARD_ID)) return null;
    const rng = makeRng(((g.seed || 1) ^ 0xB2EC4A) >>> 0);
    const inst = makeInstance(p, REWARD_ID, { from: 'guardian', mode: g.difficulty, rng, rar: g.difficulty === 'facil' ? 'epico' : 'legendario' });
    if (!inst) return null;
    (G.uniq ||= {})[REWARD_ID] = 1;
    const mats = p.mats || (p.mats = {});
    mats.vestigio = (mats.vestigio || 0) + 2; mats.hierro = (mats.hierro || 0) + 3;
    const name = defOf(REWARD_ID)?.name || REWARD_ID;
    if (G.bag.length < bagCap(g)) { G.bag.push(inst); G.ver = (G.ver || 0) + 1; g.toast?.(`🏆 ${name} en la mochila · ✧ 2 vestigios · 🔩 3 de hierro`, 5); }
    else if (physicalLoot(g)) { const bag = dropLoot(g, x, y, 0, [{ k: 'inst', inst }], { name: GUARD.name, src: 'guardian' }); if (bag) bag.keep = true; g.toast?.(`🏆 ${name}: la mochila está llena, queda en una bolsa junto al Guardián`, 5); }
    else { G.bag.push(inst); G.ver = (G.ver || 0) + 1; }
    g.progress?.discover?.('g2s03_trofeo', `🏆 ${name}: la pieza única del Guardián de la Brecha.`, 40);
    return inst;
  }

  /** barra del jefe (fuera de los mandos táctiles, que llevan la suya) */
  bossHud() { const gr = this.guardian(); return this.fight && gr && !gr.dead ? { name: GUARD.name + (gr._brain?.phase === 2 ? ' · furioso' : '') + (gr._brain?.exposed ? ' · ✦ abierto' : ''), health: gr.hp, max: gr.maxHp } : null; }
  _hud() {
    if (typeof document === 'undefined') return;
    const H = this.bossHud(), show = !!H && !this.game.renderer?.g2?._man;
    let el = this._el;
    if (!el && show) {
      el = this._el = document.createElement('div');
      el.id = 'g2BossBar';
      el.style.cssText = 'position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 92px);transform:translateX(-50%);width:min(62vw,520px);z-index:30;pointer-events:none;font:600 13px/1.2 system-ui,sans-serif;color:#f3e6c8;text-shadow:0 1px 2px #000;text-align:center';
      el.innerHTML = '<div class="bb-name"></div><div style="height:9px;margin-top:3px;border:1px solid #c9a24a;background:#1b1410;border-radius:5px;overflow:hidden"><div class="bb-fill" style="height:100%;width:100%;background:linear-gradient(#e0603a,#8a2a14)"></div></div>';
      (document.getElementById('hud') || document.body).appendChild(el);
    }
    if (!el) return;
    el.style.display = show ? '' : 'none';
    if (!show) return;
    const n = el.querySelector('.bb-name'); if (n.textContent !== H.name) n.textContent = H.name;
    el.querySelector('.bb-fill').style.width = `${Math.max(0, (100 * H.health) / H.max).toFixed(1)}%`;
  }
}

