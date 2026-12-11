/* =============================================================
   Misión 6B-1 — Escuadras de la partida normal (métodos de Squad).

   La clase Squad (src/squad.js) es UN solo sistema: con reglas
   'expedicion' es el modo de prueba de siempre; con reglas 'normal'
   usa estos métodos. Aquí no hay ventajas extraordinarias: los
   compañeros vienen del plantel (src/crew.js), con su nivel, su equipo
   y las reglas de su dificultad (src/data/crew.js CREW_DIFF).

   · Equipos (hasta 4, «Escuadra A…D»): cada uno con líder, miembros,
     orden, destino, ruta, estado, descubrimientos, combate y petición
     de ayuda. Un compañero está en un solo equipo (rec.team).
   · Órdenes (ORDERS): libres (explorar, todo el mapa, una región, un
     punto, recursos, equipo, refugios, enemigos, volver a la base) y de
     escolta (protegerme, seguirme, guiarme), más reagruparse y esperar.
   · Autonomía real: el líder elige destinos en la rejilla de rutas REAL
     (la de los Grievers) con memoria de lo pisado; recogen cofres,
     restos y vetas para su bolsa; combaten; avisan de lo que encuentran;
     de noche buscan refugio y al amanecer siguen. No necesitan que te
     muevas: siguen explorando aunque estés quieto.
   · Simulación por distancia (nivel de detalle):
       completa   (< 60 m del jugador, mismo piso): todo, cada fotograma;
       simplificada (< 150 m): movimiento y combate a 10 Hz;
       lógica     (más lejos u otro piso): el líder avanza por la ruta de
                  la rejilla (≈ 3 m/s), los demás por su estela; los
                  encuentros con criaturas reales se resuelven por daño
                  por segundo. Sin descubrimientos ni premios inventados:
                  solo cuenta lo que hay de verdad en el mundo. A más de
                  150 m nadie los ve, así que no hay saltos visibles.
   · Información: posición en directo cuando hay contacto (< 80 m en el
     mismo piso); si no, la última conocida (se actualiza en cada
     «parte»: cada ~45 s o al pasar algo). Lo que cartografían llega a
     tu mapa con el parte.
   ============================================================= */
import { DIL } from './world.js';
import { Member, R, PK_CTX, pick } from './squad.js';
import { ROLES, crewDiff, CREW_XP } from './data/crew.js';
import { combatStats, crewArmorIds, crewWeaponIds } from './crew.js';
import { rollLoot, rollLootAt, lootTier } from './loot.js';
import { MATS } from './explore.js';

const THINK = 0.3;
const TEAM_BRAIN = 0.5;
const LOD_NEAR = 60;
const LOD_MID = 150;
const CONTACT = 80;          // m: con contacto ves su posición en directo
const CHECKIN = 45;          // s entre partes sin contacto
const LOOT_R = 2.4;
export const TEAM_NAMES = ['Escuadra A', 'Escuadra B', 'Escuadra C', 'Escuadra D'];
const LEAD_PRI = { capitan: 0, explorador: 1, guerrero: 2, arquero: 3 };

/** Órdenes. kind: 'auto' (autónoma), 'escort' (contigo), 'regroup', 'wait'. */
export const ORDERS = {
  explore:     { kind: 'auto',   label: 'Explorar libremente',          short: 'Explorando' },
  explore_all: { kind: 'auto',   label: 'Explorar todo el mapa accesible', short: 'Cartografiando' },
  region:      { kind: 'auto',   label: 'Explorar esta región',          short: 'Explorando región' },
  split:       { kind: 'meta',   label: 'Dividirse en escuadras',        short: '' },
  point:       { kind: 'auto',   label: 'Investigar un punto del mapa',  short: 'Investigando' },
  resources:   { kind: 'auto',   label: 'Buscar recursos',               short: 'Buscando recursos' },
  gear:        { kind: 'auto',   label: 'Buscar armas y equipamiento',   short: 'Buscando equipo' },
  refuges:     { kind: 'auto',   label: 'Buscar refugios',               short: 'Buscando refugios' },
  hunt:        { kind: 'auto',   label: 'Buscar enemigos',               short: 'Cazando' },
  protect:     { kind: 'escort', label: 'Protegerme',                    short: 'Te protegen' },
  follow:      { kind: 'escort', label: 'Seguirme',                      short: 'Te siguen' },
  guide:       { kind: 'escort', label: 'Guiarme',                       short: 'Te guían' },
  regroup:     { kind: 'regroup', label: 'Reagruparse',                  short: 'Reagrupando' },
  base:        { kind: 'auto',   label: 'Regresar a la base',            short: 'Volviendo al Área' },
  wait:        { kind: 'wait',   label: 'Esperar',                       short: 'Esperando' },
};
export const ORDER_LIST = ['explore', 'explore_all', 'region', 'split', 'point', 'resources', 'gear', 'refuges', 'hunt', 'protect', 'follow', 'guide', 'regroup', 'base', 'wait'];

const SAY = {
  go: ['En marcha.', 'Vamos allá.', 'Entendido.'],
  newTarget: ['Por aquí.', 'Esa zona no la hemos pisado.', 'Cambio de rumbo.'],
  blocked: ['Cerrado. Busco otro camino.', 'Por aquí no se pasa.'],
  enemy: ['¡Contacto!', '¡Enemigo!', '¡Cuidado!'],
  clear: ['Despejado.', 'Zona limpia.'],
  down: ['¡Me han dado!', '¡Caigo…!'],
  revived: ['Sigo en pie.', 'Gracias.'],
  cover: ['¡Te cubro!', '¡Detrás de mí!'],
  heal: ['Toma, un botiquín.', 'Cúrate, rápido.'],
  dusk: ['Anochece: buscamos refugio.'],
  hold: ['Pasamos la noche aquí, espalda con espalda.'],
  dawn: ['Amanece. Seguimos.'],
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function installTeams(Squad) {
  Object.assign(Squad.prototype, {
    /* =========================================================== montaje */
    _initTeams() {
      this.teams = [0, 1, 2, 3].map((id) => this._newTeam(id));
      this.log = [];
      this.known = new Set();
      this.regions = new Set();
      this.visited = null;
      this.tabu = [];
      this.tracers = [];
      this.stats = { targets: 0, kills: 0, chests: 0, discoveries: 0, downs: 0, deaths: 0, regions: 0, assists: 0, far: 0 };
      this._toastT = -99; this._assistT = -99; this._cover = 0;
    },

    _newTeam(id) {
      return {
        id, name: TEAM_NAMES[id], order: 'follow', sub: null, goal: null, region: null, point: null, waitAt: null,
        last: null, live: false, sim: 'full', engaged: false, help: false, threats: [], brainT: id * 0.13, farT: id * 0.11,
        path: null, pathTo: null, trail: [], searchT: 0, stuckT: 0, noPathT: 0, sweepT: 0, checkT: 0, found: 0, chests: 0,
        pend: [], lastSay: {}, doneSaid: false, huntId: null, prevOrder: null,
      };
    },

    /** Miembros de un equipo (vivos o caídos). */
    teamMembers(t) { return this.members.filter((m) => (m.rec?.team | 0) === t.id); },
    /** Equipos con al menos un compañero. */
    liveTeams() { return this.teams.filter((t) => this.members.some((m) => (m.rec?.team | 0) === t.id)); },
    teamLeader(t) {
      const ms = this.teamMembers(t).filter((m) => !m.down);
      ms.sort((a, b) => (LEAD_PRI[a.roleId] ?? 9) - (LEAD_PRI[b.roleId] ?? 9) || a.i - b.i);
      return ms[0] || null;
    },

    /** Definición de miembro (formato de SQUAD) a partir de la ficha del plantel. */
    _defFromRec(rec) {
      const diff = this.game.difficulty || 'normal';
      const S = combatStats(rec, diff), Rl = ROLES[rec.role] || ROLES.explorador;
      const W = crewWeaponIds(rec);
      return {
        id: rec.id, roleId: rec.role, name: rec.name, role: Rl.short, icon: '', color: Rl.color,
        kind: rec.female ? 'player_f' : 'player', look: rec.look,
        weapon: S.weapon === 'fists' ? 'fists' : S.weapon,
        gear: { blade: W.bladeId, spear: W.spearId, bow: W.bowId, shield: W.shieldId },
        armor: Object.fromEntries(Object.entries(crewArmorIds(rec)).filter(([, v]) => v)),
        hp: S.maxHp, dmg: S.dmg, reach: S.reach, cd: S.cd, run: S.run, range: S.range || 0, sight: S.sight, armorRed: S.armor || 0,
      };
    },

    /** Reconstruye los miembros a partir del plantel (al reclutar, equipar, cargar). */
    syncFromCrew() {
      const g = this.game, crew = g.crew;
      if (!this.normal || !crew) return;
      const recs = crew.active;
      const old = new Map(this.members.map((m) => [m.id, m]));
      const out = [];
      const p = g.player;
      recs.forEach((rec, i) => {
        const def = this._defFromRec(rec);
        let m = old.get(rec.id);
        const ch = `${rec.id}:${rec.gv || 0}`;
        if (m && m.ch === ch) { m.def = def; m.i = i; this._applyStats(m); out.push(m); return; }
        const nm = new Member(this, def, i, rec);
        if (m) {   // cambio de equipo: mismo sitio, misma vida, mismo estado
          nm.place(m.x, m.y, m.floor); nm.body.dir = m.body.dir; nm.down = m.down; nm.downT = m.downT;
          nm.body.health = Math.min(def.hp, m.body.health);
        } else {
          const s = rec.pos && Number.isFinite(rec.pos.x) && !g.world.circleBlocked(rec.pos.f | 0, rec.pos.x, rec.pos.y, R)
            ? { x: rec.pos.x, y: rec.pos.y, f: rec.pos.f | 0 } : null;
          if (s) nm.place(s.x, s.y, s.f);
          else { const q = this._spotNear(p, i) || p; nm.place(q.x, q.y, p.floor); }
          nm.body.health = Math.max(1, Math.min(def.hp, rec.hp || def.hp));
          if (rec.pos?.down) { nm.down = true; nm.downT = this._downTime(); nm.body.health = 0; }
        }
        out.push(nm);
      });
      this.members = out;
      this.active = out.length > 0;
      this._ensureGrid();
    },

    _applyStats(m) {
      const B = m.body, d = m.def;
      const k = B.maxHealth > 0 ? B.health / B.maxHealth : 1;
      if (B.maxHealth !== d.hp) { B.maxHealth = d.hp; if (!m.down) B.health = Math.max(1, Math.round(d.hp * k)); }
    },

    /* =========================================================== órdenes */
    /** team: índice de equipo o 'all'. opts: { x, y, floor } para «punto». */
    orderN(cmd, team = 'all', opts = {}) {
      const g = this.game;
      if (!ORDERS[cmd]) return false;
      if (!this.members.length) { g.toast?.('No tienes compañeros. Recluta en el Área (o en un refugio).', 2.6); return false; }
      if (cmd === 'split') { this._split(); g.audio?.click?.(); return true; }
      if (cmd === 'regroup' && team === 'all') { this._regroupAll(); g.audio?.click?.(); return true; }
      const ts = team === 'all' ? this.liveTeams() : [this.teams[team | 0]].filter((t) => t && this.teamMembers(t).length);
      if (!ts.length) return false;
      for (const t of ts) this._setOrder(t, cmd, opts);
      g.audio?.click?.();
      return true;
    },

    _setOrder(t, cmd, opts = {}) {
      const g = this.game, p = g.player, w = g.world, L = this.teamLeader(t);
      t.prevOrder = t.order;
      t.order = cmd; t.sub = null; t.goal = null; t.path = null; t.searchT = 0; t.doneSaid = false; t.huntId = null; t.sweepT = 0;
      if (cmd === 'region') {
        const f = opts.floor ?? p.floor, x = opts.x ?? p.x, y = opts.y ?? p.y;
        t.region = { f, r: w.regionAt(f, x, y), label: w.regionLabel(f, x, y).split(' · ')[0] };
      }
      if (cmd === 'point') {
        const f = opts.floor ?? p.floor;
        const s = Number.isFinite(opts.x) ? w.nearestFloor(f, opts.x, opts.y, 8) : null;
        t.point = s ? { x: s.x, y: s.y, f } : { x: p.x, y: p.y, f: p.floor };
      }
      if (cmd === 'wait') t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y }));
      L?.speak(pick(SAY.go), false, 2);
      this._report(t, 'order', `${ORDERS[cmd].label}.`, false);
    },

    /** Dos escuadras equilibradas (capitán y explorador de líderes). */
    _split() {
      const ms = this.members.filter((m) => m.rec);
      if (ms.length < 2) { this.game.toast?.('Hacen falta al menos dos compañeros para dividirse.', 2.4); return; }
      const order = ['capitan', 'explorador', 'guerrero', 'arquero'];
      const sorted = [...ms].sort((a, b) => order.indexOf(a.roleId) - order.indexOf(b.roleId));
      sorted.forEach((m, k) => { m.rec.team = k % 2; });
      for (const t of this.teams.slice(0, 2)) this._setOrder(t, 'explore');
      this.teams[1].trail = []; this.teams[1].last = null;
      this.game.toast?.('Os dividís en dos escuadras: A y B exploran por separado.', 3);
    },

    _regroupAll() {
      for (const m of this.members) if (m.rec) m.rec.team = 0;
      const t = this.teams[0];
      this._setOrder(t, 'regroup');
      for (const o of this.teams.slice(1)) { o.order = 'follow'; o.goal = null; o.path = null; }
    },

    /** Mueve un compañero a otro equipo (lo usa el panel). */
    assignTeam(id, team) {
      const m = this.members.find((o) => o.id === id); if (!m?.rec) return false;
      const t = this.teams[team | 0]; if (!t) return false;
      const was = this.teamMembers(t).length;
      m.rec.team = t.id;
      if (!was) { t.order = 'follow'; t.goal = null; t.path = null; t.trail = []; }
      return true;
    },

    /* =========================================================== estado */
    statusN() {
      const ts = this.liveTeams();
      if (!ts.length) return 'Sin compañeros';
      return ts.map((t) => this.teamStatus(t)).join(' · ');
    },

    teamStatus(t) {
      const O = ORDERS[t.order] || ORDERS.follow;
      let s = O.short;
      if (t.sub === 'refuge') s = 'Buscando refugio';
      else if (t.sub === 'rest') s = 'Descansando en refugio';
      else if (t.sub === 'hold') s = 'Aguantando la noche';
      else if (t.sub === 'atBase') s = 'En el Área';
      else if (t.sub === 'done') s = 'Sin nada más que explorar';
      if (t.engaged) s = 'Combatiendo';
      if (t.help) s += ' · ¡piden ayuda!';
      const down = this.teamMembers(t).filter((m) => m.down).length;
      if (down) s += ` · ${down} caído${down > 1 ? 's' : ''}`;
      return this.liveTeams().length > 1 ? `${t.name.slice(-1)}: ${s}` : s;
    },

    /** Posición para el mapa: en directo con contacto; si no, la última conocida. */
    teamPos(t) {
      const L = this.teamLeader(t) || this.teamMembers(t)[0];
      if (!L) return null;
      if (t.live) return { x: L.x, y: L.y, f: L.floor, live: true, age: 0 };
      if (t.last) return { x: t.last.x, y: t.last.y, f: t.last.f, live: false, age: this.game.time - t.last.t };
      return null;
    },

    /* =========================================================== bucle */
    _updateN(dt) {
      const g = this.game, p = g.player;
      if (!this.members.length) { this.active = false; return; }
      this.active = true;
      // cambio de piso del jugador: los que te escoltan de cerca pasan contigo
      if (this._pf && this._pf.floor !== p.floor) this.onPlayerFloor(this._pf);
      this._pf = { floor: p.floor, x: p.x, y: p.y };
      for (let i = this.tracers.length - 1; i >= 0; i--) if ((this.tracers[i].t -= dt) <= 0) this.tracers.splice(i, 1);
      this._cover -= dt;
      const w = g.world, prevCtx = w.pkCtx;
      w.pkCtx = PK_CTX;
      try {
        for (const t of this.liveTeams()) {
          const L = this.teamLeader(t) || this.teamMembers(t)[0];
          const d = L && L.floor === p.floor ? dist(L, p) : Infinity;
          const sim = d < LOD_NEAR ? 'full' : d < LOD_MID ? 'mid' : 'far';
          if (sim !== t.sim) { t.path = null; t.trail = []; for (const m of this.teamMembers(t)) m.route = null; }
          t.sim = sim;
          t.live = d < CONTACT;
          const ms = this.teamMembers(t);
          for (const m of ms) m.sim = sim;
          t.brainT -= dt;
          if (t.brainT <= 0) { t.brainT = TEAM_BRAIN; this._brainN(t); }
          if (sim === 'far') {
            t.farT -= dt;
            if (t.farT <= 0) { const step = TEAM_BRAIN - t.farT; t.farT = TEAM_BRAIN; this._farTick(t, step); }
            continue;
          }
          if (sim === 'mid') {
            t._acc = (t._acc || 0) + dt;
            if (t._acc < 0.1) continue;
            const step = Math.min(0.2, t._acc); t._acc = 0;
            for (const m of ms) this._updateMemberN(m, step, t);
            continue;
          }
          for (const m of ms) this._updateMemberN(m, dt, t);
        }
        this._separateN(dt);
      } finally { w.pkCtx = prevCtx; }
    },

    /* =========================================================== cerebro de equipo */
    _brainN(t) {
      const g = this.game, p = g.player, w = g.world, ms = this.teamMembers(t), L = this.teamLeader(t);
      this._ensureGrid();
      const O = ORDERS[t.order] || ORDERS.follow;
      // memoria: celdas pisadas
      for (const m of ms) if (!m.down) this._markVisited(m.floor, m.x, m.y);
      if (L) {
        // cartografía pendiente (llega a tu mapa con el parte)
        if (O.kind === 'auto' || !t.live) {
          const k = `${L.floor}:${Math.floor(L.x / 6)}:${Math.floor(L.y / 6)}`;
          if (t._lastPend !== k) { t._lastPend = k; t.pend.push([L.floor, Math.floor(L.x), Math.floor(L.y)]); if (t.pend.length > 400) t.pend.shift(); }
        }
        // región nueva
        const r = w.regionAt(L.floor, L.x, L.y), rk = L.floor * 1000 + r;
        if (!this.regions.has(rk)) {
          const first = this.regions.size === 0;
          this.regions.add(rk); this.stats.regions = this.regions.size;
          if (!first && r !== 0) { for (const m of ms) this._xp(m, CREW_XP.region); this._report(t, 'region', `Zona nueva: ${w.regionLabel(L.floor, L.x, L.y).split(' · ')[0]}.`, true, L); }
        }
      }
      // amenazas (solo con simulación detallada: lejos se resuelve por daño por segundo)
      const was = t.engaged;
      t.threats = t.sim === 'far' ? [] : this._threatsN(t, ms, O.kind === 'escort');
      t.engaged = t.threats.length > 0 || (t.sim === 'far' && !!t._duel);
      if (t.engaged && !was) {
        const sp = ms.find((m) => !m.down);
        sp?.speak(pick(SAY.enemy), t.live && t.sim === 'full', 1.8);
        if (!t.live) this._report(t, 'combat', 'Combate.', false, L);
      } else if (!t.engaged && was) { const sp = ms.find((m) => !m.down); sp?.speak(pick(SAY.clear), false, 1.6); }
      // ¿piden ayuda?
      const hurt = ms.filter((m) => m.down || m.body.health < m.body.maxHealth * 0.3).length;
      const help = t.engaged && hurt > 0 && (hurt >= Math.ceil(ms.length / 2) || ms.some((m) => m.down));
      if (help && !t.help) this._report(t, 'help', '¡Piden ayuda!', true, L, true);
      t.help = help;
      // noche y amanecer (solo las escuadras autónomas: con escolta mandas tú)
      this._nightN(t, L, O);
      // planificación
      if (L && O.kind === 'auto' && !t.sub) this._planN(t, L);
      if (L && t.order === 'guide') this._planN(t, L);
      // descubrimientos y botín a su alcance
      if (L) this._scanN(t, L, ms);
      // regroup terminado
      if (t.order === 'regroup') {
        t._rgT = (t._rgT || 0) + TEAM_BRAIN;
        const all = ms.every((m) => m.down || (m.floor === p.floor && dist(m, p) < 7));
        if (all || t._rgT > 40) { t._rgT = 0; t.order = 'follow'; if (all) L?.speak('Todos juntos.', false); }
      }
      // parte: posición conocida
      t.checkT -= TEAM_BRAIN;
      if (L && (t.live || t.checkT <= 0)) this._checkIn(t, L);
      // ayuda al jugador (botiquín de su bolsa)
      if (O.kind !== 'auto' && crewDiff(g.difficulty).assist && p.health < p.maxHealth * 0.3 && g.time - this._assistT > 40) {
        const m = ms.find((o) => !o.down && o.floor === p.floor && dist(o, p) < 5 && g.crew?.count(o.rec, 'medkit') > 0);
        if (m && g.crew.useItem(m.rec, 'medkit')) {
          this._assistT = g.time; this.stats.assists++;
          p.health = Math.min(p.maxHealth, p.health + 40);
          m.speak(pick(SAY.heal), true, 2.2); g.audio?.heal?.();
        }
      }
    },

    _checkIn(t, L) {
      const g = this.game;
      t.checkT = CHECKIN;
      t.last = { x: L.x, y: L.y, f: L.floor, t: g.time };
      if (t.pend.length && g.minimap?.reveal_rect) {
        for (const [f, x, y] of t.pend) g.minimap.reveal_rect(f, { x0: Math.max(0, x - 4), y0: Math.max(0, y - 4), w: 9, h: 9 });
        t.pend = [];
      }
    },

    /** Criaturas que amenazan al equipo (o a ti, si te escoltan). */
    _threatsN(t, ms, escort) {
      const g = this.game, p = g.player, out = [];
      for (const gr of g.grievers) {
        if (gr.dead || !gr.active) continue;
        if (gr.variant === 'palido' && !g.isNight && !(gr.state > 0)) continue;
        let d = escort && gr.floor === p.floor ? Math.hypot(gr.x - p.x, gr.y - p.y) : 1e9, near = null;
        for (const m of ms) {
          if (m.down || m.floor !== gr.floor) continue;
          const dm = Math.hypot(gr.x - m.x, gr.y - m.y);
          if (dm < d) { d = dm; near = m; }
        }
        const sight = Math.max(...ms.map((m) => m.def.sight || 20));
        if (d < sight && (gr.state > 0 || d < 10 || gr.foe)) {
          gr._near = near; gr._sd = d; out.push(gr);
          // la criatura se fija en el compañero que tiene encima (si no te persigue a ti)
          if (near && d < 12 && (!gr.foe || gr.foe.down) && !(gr.state === 1 && gr.floor === p.floor && Math.hypot(gr.x - p.x, gr.y - p.y) < d)) { gr.foe = near; gr.foeT = g.time; }
          else if (gr.foe && ms.includes(gr.foe)) gr.foeT = g.time;
        }
      }
      out.sort((a, b) => a._sd - b._sd);
      return out;
    },

    /* ----------------------------------------------------------- noche */
    _nightN(t, L, O) {
      const g = this.game;
      if (!L) return;
      const dusk = !g.isNight && g.warnStage >= 1;
      const auto = O.kind === 'auto' && t.order !== 'base';
      if ((dusk || g.isNight) && auto && !t.sub) {
        const ref = this._refugeFor(t, L);
        if (ref && dist(ref, L) < 6) { t.sub = 'rest'; t.restAt = ref; L.speak('Aquí pasaremos la noche.', false); }
        else if (ref) { t.sub = 'refuge'; t.goal = { x: ref.x, y: ref.y, floor: L.floor, label: ref.label }; t.path = null; t.restAt = ref; L.speak(pick(SAY.dusk), false); this._report(t, 'night', `Anochece: van a ${ref.label}.`, false, L); }
        else { t.sub = 'hold'; t.restAt = { x: L.x, y: L.y }; L.speak(pick(SAY.hold), false); this._report(t, 'night', 'Anochece: pasan la noche donde están.', false, L); }
      }
      if (t.sub === 'refuge' && t.goal && dist(t.goal, L) < 4) { t.sub = 'rest'; t.goal = null; }
      if (t.sub && t.sub !== 'atBase' && t.sub !== 'done' && !g.isNight && g.warnStage === 0) {
        // amanece: un día más para cada uno
        t.sub = null; t.goal = null; t.path = null; t.searchT = 0;
        for (const m of this.teamMembers(t)) { if (m.rec) m.rec.days = (m.rec.days | 0) + 1; this._xp(m, CREW_XP.day); }
        L.speak(pick(SAY.dawn), false);
        this._report(t, 'dawn', 'Han sobrevivido a la noche y siguen.', false, L);
      }
    },

    _refugeFor(t, L) {
      const g = this.game, w = g.world, cands = [];
      if (L.floor === 0 && g.camp?.fire) cands.push({ x: g.camp.fire.x + 2, y: g.camp.fire.y + 2, label: 'el Área' });
      for (const q of w.pois || []) if (q.kind === 'refuge' && q.floor === L.floor) cands.push({ x: q.x, y: q.y, label: 'un refugio' });
      cands.sort((a, b) => dist(a, L) - dist(b, L));
      let best = null, bl = Infinity;
      for (const c of cands.slice(0, 3)) {
        if (dist(c, L) > 320) continue;
        const pl = g.nav?.pathLen(L.floor, L.x, L.y, c.x, c.y, 9000) ?? Infinity;
        if (pl < bl) { bl = pl; best = c; }
      }
      return bl < 420 ? best : null;
    },

    /* ----------------------------------------------------------- planificación */
    _planN(t, L) {
      const g = this.game, w = g.world;
      t.searchT -= TEAM_BRAIN;
      if (t.order === 'base') {
        if (!t.goal && g.camp?.fire) {
          if (L.floor !== 0) { t.sub = 'done'; this._report(t, 'base', 'No encuentran camino al Área desde este nivel: esperan.', true, L); t.order = 'wait'; t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y })); return; }
          t.goal = { x: g.camp.fire.x + 2.5, y: g.camp.fire.y + 1.5, floor: 0, label: 'el Área' };
        }
        if (t.goal && L.floor === 0 && w.regionAt(0, L.x, L.y) === 0 && dist(t.goal, L) < 8) {
          t.order = 'wait'; t.sub = 'atBase'; t.goal = null; t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y }));
          this._report(t, 'base', 'Han llegado al Área.', true, L);
        }
        return;
      }
      if (t.goal) {
        const d = dist(t.goal, L);
        if (t.goal.floor !== L.floor || d < 2.5) {
          this._tabuT(t.goal);
          if (t.order === 'point' && t.goal.isPoint) { t.sweepT = 50; }
          t.goal = null; t.searchT = 0; t.path = null;
        } else {
          const moved = Math.hypot(L.x - (t._lx ?? L.x), L.y - (t._ly ?? L.y));
          t._lx = L.x; t._ly = L.y;
          t.stuckT = moved < 0.25 && !t.engaged && !t._waiting ? t.stuckT + TEAM_BRAIN : 0;
          if (t.stuckT > 6 || t.noPathT > 3) {
            this.stats.blocked = (this.stats.blocked || 0) + 1;
            this._tabuT(t.goal); t.goal = null; t.searchT = 0; t.stuckT = 0; t.noPathT = 0; t.path = null;
            L.speak(pick(SAY.blocked), false);
          }
        }
      }
      if (t.order === 'point' && t.sweepT > 0) {
        t.sweepT -= TEAM_BRAIN;
        if (t.sweepT <= 0) {
          this._report(t, 'point', 'Punto investigado. Esperan órdenes allí.', true, L);
          t.order = 'wait'; t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y })); t.goal = null; return;
        }
      }
      if (!t.goal && t.searchT <= 0) {
        t.searchT = 2.5;
        let goal = null;
        if (t.order === 'point' && t.point && !(t.sweepT > 0)) {
          goal = { x: t.point.x, y: t.point.y, floor: t.point.f, label: 'el punto marcado', isPoint: true };
          if (t.point.f !== L.floor) { this._report(t, 'point', 'Ese punto está en otro nivel: no llegan desde aquí.', true, L); t.order = 'wait'; t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y })); return; }
        } else if (t.order === 'hunt') goal = this._huntTarget(t, L);
        if (!goal) goal = this._frontierN(t, L);
        if (goal) {
          t.goal = goal; t.path = null; this.stats.targets++;
          if (t.order !== 'guide' || goal.why) L.speak(goal.why || pick(SAY.newTarget), false, 2.4);
        } else if (!t.doneSaid) {
          t.doneSaid = true;
          if (t.order === 'guide') { L.speak('No queda nada por explorar desde aquí.', true, 3); t.order = 'follow'; return; }
          const what = { resources: 'No encuentran más recursos accesibles', gear: 'No encuentran más cofres ni restos accesibles', refuges: 'No quedan refugios por descubrir a su alcance', hunt: 'No encuentran más enemigos a su alcance', region: 'Región explorada' }[t.order] || 'No queda nada accesible por explorar';
          this._report(t, 'done', `${what}. Vuelven al Área.`, true, L);
          this._setOrder(t, 'base');
        }
      }
    },

    _tabuT(goal) {
      this.tabu.push({ x: goal.x, y: goal.y, floor: goal.floor, t: this.game.time });
      if (this.tabu.length > 60) this.tabu.shift();
    },

    _huntTarget(t, L) {
      const g = this.game, ms = this.teamMembers(t).filter((m) => !m.down);
      const lvl = ms.reduce((s, m) => s + (m.rec?.lvl || 1), 0) / Math.max(1, ms.length);
      let best = null, bd = 140;
      for (const gr of g.grievers) {
        if (gr.floor !== L.floor || !this._creatureHere(gr)) continue;
        if (gr.guardian && (lvl < 6 || ms.length < 3)) continue;
        if (gr.elite && (lvl < 4 || ms.length < 3)) continue;
        const d = dist(gr, L);
        if (d < bd) { bd = d; best = gr; }
      }
      if (!best) return null;
      t.huntId = best.id;
      return { x: best.x, y: best.y, floor: L.floor, label: best.V?.name || 'una criatura', why: null };
    },

    /** ¿La criatura está de verdad en el mundo ahora? (la expansión aparca las lejanas). */
    _creatureHere(gr) {
      const g = this.game;
      if (!gr || gr.dead) return false;
      if (gr.parked) {
        const k = g.wx?.state?.kills?.[gr.cid];
        if (k != null && (gr.guardian || (g.dayCount || 0) - k < 2)) return false;
        if (!g.isNight && !gr.dayActive) return false;
        if (g.disc?.guardSleeps?.(gr)) return false;
        return true;
      }
      return !gr.dormant;
    },

    /** Destino nuevo para un equipo: BFS por la rejilla real, con memoria y filtros de la orden. */
    _frontierN(t, L) {
      const g = this.game, nav = g.nav, w = g.world, mm = g.minimap;
      if (!nav) return null;
      const LW = nav.LW, LH = nav.LH, f = L.floor, E = nav.ext, edge = E ? E.edge[f] : null;
      const sx = Math.floor(L.x / DIL), sy = Math.floor(L.y / DIL);
      if (sx < 0 || sy < 0 || sx >= LW || sy >= LH) return null;
      const N = LW * LH;
      if (!this._dist || this._dist.length !== N) this._dist = new Int32Array(N);
      const D = this._dist; D.fill(-1);
      const V = this.visited[f];
      const q = new Int32Array(Math.min(N, 16000));
      let qh = 0, qt = 0;
      const start = sy * LW + sx;
      D[start] = 0; q[qt++] = start;
      const o = t.order;
      const maxD = o === 'explore_all' ? 170 : o === 'point' ? 12 : 90;
      // puntos de interés que interesan a esta orden
      const st = g.wx?.state, bonus = new Map();
      for (const pq of w.pois || []) {
        if (pq.floor !== f) continue;
        let b = 0, why = null;
        const chest = pq.kind === 'chest' && !st?.chests?.[pq.id], rem = pq.kind === 'remains' && !st?.remains?.[pq.id];
        const mat = pq.kind === 'mat' && !g.wx?.isMatTaken?.(pq);
        if (chest) { b = o === 'gear' ? 60 : o === 'resources' ? 30 : 22; why = 'Hay un cofre por allí.'; }
        else if (rem) { b = o === 'gear' ? 40 : o === 'resources' ? 22 : 8; why = 'Restos de un corredor por allí.'; }
        else if (mat) { b = o === 'resources' ? 45 : 4; why = o === 'resources' ? 'Material que se puede arrancar.' : null; }
        else if (pq.kind === 'refuge' && !this.known.has(pq.id)) { b = o === 'refuges' ? 80 : 14; why = 'Por allí hay un refugio.'; }
        else if (pq.kind === 'landmark' && !this.known.has(pq.id)) { b = 10; why = 'Hay algo grande por allí.'; }
        if (b) bonus.set(Math.floor(pq.y / DIL) * LW + Math.floor(pq.x / DIL), { b, why, x: pq.x, y: pq.y });
      }
      // los otros equipos: no ir a lo mismo
      const others = this.liveTeams().filter((o2) => o2 !== t).map((o2) => o2.goal || this.teamLeader(o2)).filter(Boolean);
      const center = o === 'point' && t.point ? t.point : null;
      let best = null, bestS = Infinity, n = 0;
      while (qh < qt && n < 15000) {
        const cur = q[qh++]; n++;
        const d = D[cur];
        const pb = bonus.get(cur);
        const want = pb || (d >= 3 && !V[cur]);
        if (want) {
          const pt = nav.point(f, cur);
          let ok = !this._isTabu(f, pt.x, pt.y);
          if (ok && t.region && o === 'region') ok = w.regionAt(f, pt.x, pt.y) === t.region.r && f === t.region.f;
          if (ok && center) ok = Math.hypot(pt.x - center.x, pt.y - center.y) < 40;
          if (ok && o === 'resources' && !pb && n > 4000) ok = true;
          if (ok) {
            let s = d;
            if (!V[cur]) {
              const ix = Math.floor(pt.x), iy = Math.floor(pt.y);
              if (mm && !mm.seen[f][iy * w.W + ix]) s -= 6;
              if (!this.regions.has(f * 1000 + w.regionAt(f, pt.x, pt.y))) s -= o === 'region' ? 0 : 14;
              if (d < 8) s += 10;
            } else s += 25;
            if (pb) s -= pb.b;
            for (const ot of others) if (ot.floor === f || ot.floor == null) { const dd = Math.hypot(ot.x - pt.x, ot.y - pt.y); if (dd < 40) s += (40 - dd) * 0.6; }
            if (s < bestS) { bestS = s; best = { cur, pt, pb, d }; }
          }
        }
        if (d > maxD) continue;
        const cx = cur % LW, cy = (cur / LW) | 0;
        for (let k = 0; k < 4; k++) {
          const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= LW || ny >= LH) continue;
          const ni = ny * LW + nx;
          if (D[ni] >= 0 || !nav.passable(f, nx, ny)) continue;
          if (edge && !(k === 0 ? edge[cur] & 1 : k === 1 ? edge[ni] & 1 : k === 2 ? edge[cur] & 2 : edge[ni] & 2)) continue;
          D[ni] = d + 1;
          if (qt < q.length) q[qt++] = ni;
        }
      }
      if (!best) return null;
      const { pt, pb } = best;
      const x = pb ? pb.x : pt.x, y = pb ? pb.y : pt.y;
      return { x, y, floor: f, label: w.regionLabel(f, x, y).split(' · ')[0], why: pb?.why || null, cells: best.d };
    },

    /* ----------------------------------------------------------- descubrir y recoger */
    _scanN(t, L, ms) {
      const g = this.game, w = g.world, st = g.wx?.state;
      const auto = (ORDERS[t.order] || {}).kind === 'auto' || t.order === 'wait';
      for (const q of w.pois || []) {
        if (q.floor !== L.floor) continue;
        const d = Math.hypot(q.x - L.x, q.y - L.y);
        if (d > 16) continue;
        // recoger (solo autónomos: con escolta, lo abres tú)
        if (auto && d < LOOT_R + 0.6) {
          const looter = ms.find((m) => !m.down && m.roleId === 'explorador' && Math.hypot(q.x - m.x, q.y - m.y) < LOOT_R + 1.5) || L;
          if (q.kind === 'chest' && st && !st.chests[q.id]) { st.chests[q.id] = 1; this._bagLoot(t, looter, q.tier || 1, 'cofre', q); }
          else if (q.kind === 'remains' && st && !st.remains[q.id]) { st.remains[q.id] = 1; this._bagLoot(t, looter, 1, 'restos', q); }
          else if (q.kind === 'mat' && g.wx && !g.wx.isMatTaken(q)) {
            st.mats[q.id] = g.dayCount || 0;
            g.crew?.addToBag(looter.rec, 'mat', q.mat, q.amount || 1);
            this._xp(looter, CREW_XP.mat);
          }
        }
        if (this.known.has(q.id)) continue;
        if (!w.hasLineOfSight(q.floor, L.x, L.y, q.x, q.y, 18)) continue;
        const name = { chest: 'un cofre', refuge: 'un refugio', landmark: 'un lugar notable', remains: 'restos de un corredor', gatesign: 'un portón', sealed: 'una puerta sellada', lever: 'una palanca', crack: 'una grieta' }[q.kind];
        if (!name) continue;
        this.known.add(q.id); t.found++; this.stats.discoveries++;
        for (const m of ms) this._xp(m, CREW_XP.discover * (q.kind === 'refuge' || q.kind === 'landmark' ? 1 : 0.4));
        if (q.kind === 'refuge' || q.kind === 'landmark' || (q.kind === 'chest' && !auto)) {
          this._report(t, 'poi', `Han encontrado ${name}${q.kind !== 'chest' ? ` en ${w.regionLabel(q.floor, q.x, q.y).split(' · ')[0]}` : ''}.`, !t.live || q.kind === 'refuge', q);
          if (g.minimap?.reveal_rect) t.pend.push([q.floor, Math.floor(q.x), Math.floor(q.y)]);
        }
      }
      // piezas ⚙ que dejan las criaturas abatidas (las del suelo, cerca)
      if (auto) for (const it of g.items) {
        if (it.taken || it.type !== 'scrap' || it.floor !== L.floor || Math.hypot(it.x - L.x, it.y - L.y) > 3) continue;
        it.taken = true; g.crew?.addToBag(L.rec, 'coins', null, it.value || 8);
      }
    },

    /** Botín de cofre o restos para la bolsa del compañero (lo mismo que te daría a ti). */
    _bagLoot(t, m, tier, what, q) {
      const g = this.game, crew = g.crew, rec = m.rec, got = [];
      if (!crew || !rec) return;
      const R0 = Math.random;
      const add = (k, n) => { if (n > 0 && crew.addToBag(rec, 'mat', k, n)) got.push(`${MATS[k]?.icon || ''}${n}`); };
      add('hierro', tier + (R0() < 0.5 ? 1 : 0));
      add('cuero', R0() < 0.6 ? tier : 0);
      if (tier >= 2) add('circuito', R0() < 0.5 ? 1 : 0);
      if (tier >= 3) add('aguijon', 1 + (R0() < 0.5 ? 1 : 0));
      const coins = 6 * tier + ((R0() * 8) | 0);
      if (crew.addToBag(rec, 'coins', null, coins)) got.push(`⚙${coins}`);
      if (R0() < 0.35 + tier * 0.1 && crew.addToBag(rec, 'item', 'medkit', 1)) got.push('✚');
      if (R0() < 0.4 && crew.addToBag(rec, 'item', 'food', 1)) got.push('●');
      if (R0() < 0.5) { const n = 3 + ((R0() * 4) | 0); if (crew.addToBag(rec, 'arrows', null, n)) got.push(`➶${n}`); }
      const gt = q ? rollLootAt(g, what === 'cofre' ? 'chest' : 'remains', q.floor, q.x, q.y, { bonus: what === 'cofre' ? 1 : 0, biome: q.biome || 'ruinas', crew: true, to: (inst) => crew.addToBag(rec, 'inst', inst) })   // M6B-2: etapa territorial
        : rollLoot(g, what === 'cofre' ? 'chest' : 'remains', { tier: what === 'cofre' ? tier + 1 : 2, biome: 'ruinas', to: (inst) => crew.addToBag(rec, 'inst', inst) });
      if (gt) got.push(gt);
      rec.chests = (rec.chests | 0) + 1; t.chests++; this.stats.chests++;
      this._xp(m, CREW_XP.chest);
      this._report(t, 'loot', `${m.name} abre ${what === 'cofre' ? 'un cofre' : 'unos restos'}: ${got.join(' · ')}`, !!gt && !t.live, q);
    },

    /* =========================================================== cada miembro */
    _updateMemberN(m, dt, t) {
      const g = this.game, w = g.world, B = m.body, p = g.player;
      m.atkCd -= dt; m.hurtCd -= dt; m.sayT -= dt;
      B.hitT = Math.max(0, (B.hitT || 0) - dt);
      if (B.atk) {
        B.atk.t += dt;
        const mv = B.atk.move;
        if (!m.hitDone && B.atk.t >= mv.wind) {
          m.hitDone = true;
          const tg = m.target;
          if (tg && !tg.dead && tg.active && Math.hypot(tg.x - B.x, tg.y - B.y) < (m.def.reach || 3) + 0.8) this._damage(m, tg, m.def.dmg * (mv.stagger > 0.6 ? 1.3 : 1));
        }
        if (B.atk.t > mv.wind + mv.act + mv.rec) B.atk = null;
      }
      if (m.down) { this._downTickN(m, dt, t); return; }
      // recuperación lenta fuera de combate; algo más rápida descansando de noche
      if (!t.engaged) B.health = Math.min(B.maxHealth, B.health + B.maxHealth * (t.sub === 'rest' ? 0.02 : 0.004) * dt);
      if (m.rec) m.rec.hp = B.health;
      m.thinkT -= dt;
      if (m.thinkT <= 0) { m.thinkT = THINK; this._thinkN(m, t); }
      const G = m.goal;
      if (B.atk) { m.halt(dt); if (m.target) m.face(Math.atan2(m.target.y - B.y, m.target.x - B.x), dt); }
      else if (m.def.weapon === 'bow' && m.aimT > 0) this._aim(m, dt);
      else if (G) {
        const arrived = m.moveTo(G.x, G.y, G.speed, dt, G.stop ?? 0.6);
        if (G.lead && t.goal) {
          if (!m.route && !w.hasLineOfSight(B.floor, B.x, B.y, G.x, G.y, 40)) t.noPathT += dt; else t.noPathT = 0;
        }
        if (arrived && G.face != null) m.face(G.face, dt);
      } else m.halt(dt);
      B.pose = (t.sub === 'rest' || t.sub === 'hold' || t.sub === 'atBase') && !t.engaged && !B.moving && m.roleId !== 'guerrero' ? 'sit' : 'stand';
      void p;
    },

    _thinkN(m, t) {
      const g = this.game, w = g.world, B = m.body, p = g.player, role = m.roleId;
      const ms = this.teamMembers(t), L = this.teamLeader(t), O = ORDERS[t.order] || ORDERS.follow;
      const escort = O.kind === 'escort';
      const anchor = escort || t.order === 'regroup' ? p : L || p;
      // curarse con un botiquín de su bolsa
      if (!t.engaged && B.health < B.maxHealth * 0.35 && g.crew?.useItem(m.rec, 'medkit')) { B.health = Math.min(B.maxHealth, B.health + 40); m.speak('Me curo.', false, 1.4); }
      // levantar a un caído del equipo
      const fallen = ms.find((o) => o.down && o.floor === B.floor);
      if (fallen && fallen !== m && (role === 'explorador' || !ms.some((o) => o.roleId === 'explorador' && !o.down))) {
        if (!t.threats.some((x) => x._sd < 4)) { m.goal = { x: fallen.x, y: fallen.y, speed: m.def.run, stop: 1.2 }; return; }
      }
      // combate
      if (t.threats.length) {
        const tgt = this._pickTargetN(m, t, anchor);
        if (tgt) {
          if (!tgt.foe || tgt.foe.down) { tgt.foe = m; tgt.foeT = g.time; }
          const d = Math.hypot(tgt.x - B.x, tgt.y - B.y);
          if (m.def.weapon === 'bow') {
            const los = w.hasLineOfSight(B.floor, B.x, B.y, tgt.x, tgt.y, m.def.range);
            if (los && d < m.def.range && d > 2.5) { m.target = tgt; if (m.aimT <= 0 && m.atkCd <= 0) { m.aimT = 0.55; if (t.sim === 'full') g.audio?.bowDraw?.(); } m.goal = null; return; }
            const away = ms.find((o) => o.roleId === 'guerrero' && !o.down) || anchor;
            m.goal = d <= 2.5 ? { x: away.x + (away.x - tgt.x) * 0.3, y: away.y + (away.y - tgt.y) * 0.3, speed: 5, stop: 0.8 } : { x: tgt.x, y: tgt.y, speed: 4.6, stop: Math.min(18, m.def.range - 4) };
            return;
          }
          const reach = m.def.reach || 2.8;
          if (d < reach && m.atkCd <= 0 && !B.atk) { m.melee(tgt); m.goal = null; return; }
          m.goal = { x: tgt.x, y: tgt.y, speed: m.def.run, stop: reach * 0.75 };
          return;
        }
      }
      m.target = null;
      const dA = anchor.floor === B.floor ? dist(anchor, B) : 1e9;
      const pRun = p.running || (p.speedNow || 0) > 3.4;
      const catchUp = (base) => (dA > 12 ? m.def.run : dA > 6 || (escort && pRun) ? Math.max(base, 4.6) : base);
      const k = ms.indexOf(m);
      // noche: alrededor del refugio
      if (t.sub === 'rest' || t.sub === 'hold') {
        const c = t.restAt || L || m;
        const a = (k / Math.max(1, ms.length)) * Math.PI * 2 + 0.4, r = t.sub === 'hold' ? 2.2 : 2.6;
        const s = w.nearestFloor(B.floor, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 5) || c;
        m.goal = { x: s.x, y: s.y, speed: 3, stop: 0.5, face: Math.atan2(c.y - s.y, c.x - s.x) + (role === 'guerrero' ? Math.PI : 0) };
        return;
      }
      switch (t.order) {
        case 'wait': { const s = t.waitAt?.[k]; m.goal = s ? { x: s.x, y: s.y, speed: 3, stop: 0.6 } : null; return; }
        case 'regroup': m.goal = { x: p.x, y: p.y, speed: m.def.run, stop: 2.2 + k * 0.5 }; return;
        case 'follow': case 'protect': {
          const tight = t.order === 'protect';
          // cubrir la retirada: si huyes con algo detrás, el guerrero se pone detrás de ti
          if (role === 'guerrero') {
            const th = this._nearThreatToPlayer(14);
            if (th) {
              const ax = th.x - p.x, ay = th.y - p.y, l = Math.hypot(ax, ay) || 1;
              const s = w.nearestFloor(p.floor, p.x + ax / l * 1.8, p.y + ay / l * 1.8, 3) || p;
              m.goal = { x: s.x, y: s.y, speed: m.def.run, stop: 0.5 };
              if (pRun && this._cover <= 0 && t.sim === 'full') { m.speak(pick(SAY.cover), false, 1.6); this._cover = 8; }
              return;
            }
          }
          const stop = (tight ? 1.8 : 2.4) + (role === 'arquero' ? 2 : 0) + (role === 'explorador' ? 0.8 : 0);
          m.goal = { x: p.x, y: p.y, speed: catchUp(3.6), stop };
          return;
        }
        case 'guide': {
          if (m === L && t.goal) { this._leadN(m, t, p); return; }
          m.goal = { x: p.x, y: p.y, speed: catchUp(3.6), stop: 2.4 + k * 0.5 };
          return;
        }
      }
      // autónomos
      if (m === L) {
        t._waiting = false;
        if (!t.goal) { m.goal = null; return; }
        const behind = ms.filter((o) => o !== m && !o.down && (o.floor !== B.floor || dist(o, B) > 9)).length;
        const far = ms.some((o) => o !== m && !o.down && (o.floor !== B.floor || dist(o, B) > 16));
        if (far) { m.goal = null; t._waiting = true; return; }
        const speed = behind ? 2.6 : t.sub === 'refuge' ? 4.6 : 4.0;
        m._leadGoal = m._leadGoal && m._leadGoal.x === t.goal.x && m._leadGoal.y === t.goal.y ? m._leadGoal : { x: t.goal.x, y: t.goal.y, stop: 1.5, lead: true };
        m._leadGoal.speed = speed;
        m.goal = m._leadGoal;
        return;
      }
      if (!L) { m.goal = null; return; }
      m.goal = { x: L.x, y: L.y, speed: catchUp(4.2), stop: 1.8 + k * 0.7 };
    },

    /** Líder que guía: abre camino sin dejarte atrás. */
    _leadN(m, t, p) {
      const B = m.body, dP = p.floor === B.floor ? dist(p, B) : 1e9;
      if (dP > 30) { m.goal = { x: p.x, y: p.y, speed: m.def.run, stop: 3 }; t._waiting = true; return; }
      if (dP > 16) { m.goal = { x: B.x, y: B.y, speed: 0, stop: 5, face: Math.atan2(p.y - B.y, p.x - B.x) }; t._waiting = true; return; }
      t._waiting = false;
      const speed = dP < 6 ? (p.running ? 5.6 : 4.2) : dP < 11 ? 3.4 : 2.2;
      m._leadGoal = m._leadGoal && m._leadGoal.x === t.goal.x && m._leadGoal.y === t.goal.y ? m._leadGoal : { x: t.goal.x, y: t.goal.y, stop: 1.5, lead: true };
      m._leadGoal.speed = speed;
      m.goal = m._leadGoal;
    },

    _nearThreatToPlayer(r) {
      const g = this.game, p = g.player;
      let best = null, bd = r;
      for (const gr of g.grievers) {
        if (!gr.active || gr.floor !== p.floor) continue;
        const d = Math.hypot(gr.x - p.x, gr.y - p.y);
        if (d < bd && gr.state > 0) { bd = d; best = gr; }
      }
      return best;
    },

    _pickTargetN(m, t, anchor) {
      const role = m.roleId, ms = this.teamMembers(t);
      const weak = ms.filter((o) => !o.down).sort((a, b) => a.body.health / a.body.maxHealth - b.body.health / b.body.maxHealth)[0];
      const guard = (ORDERS[t.order] || {}).kind === 'escort' ? anchor : weak || anchor;
      let best = null, bs = Infinity;
      for (const x of t.threats) {
        if (x.floor !== m.floor || x.dead) continue;
        const dm = Math.hypot(x.x - m.x, x.y - m.y), dg = Math.hypot(x.x - guard.x, x.y - guard.y);
        const s = role === 'guerrero' ? dg * 1.5 + dm * 0.5 : role === 'arquero' ? dg + dm * 0.3 : dm + dg * 0.5;
        if (s < bs) { bs = s; best = x; }
      }
      if (best && Math.hypot(best.x - anchor.x, best.y - anchor.y) > 26) return null;
      return best;
    },

    /* =========================================================== daño y caídas */
    /** Daño que recibe un compañero: su armadura y la dificultad. */
    _crewDamage(m, n) {
      const D = crewDiff(this.game.difficulty);
      const red = Math.min(0.6, m.def.armorRed || 0);
      // desgaste de una pieza de su armadura
      const on = m.rec?.gear;
      if (on) {
        const ks = ['head', 'torso', 'arms', 'hands', 'legs', 'feet'].filter((s) => on[s]?.durMax > 0 && on[s].dur > 0);
        if (ks.length) { const it = on[ks[(Math.random() * ks.length) | 0]]; it.dur = Math.max(0, it.dur - (0.6 + Math.min(3, n / 25))); }
      }
      return n * D.dmgTaken * (1 - red);
    },

    _downTime() { return crewDiff(this.game.difficulty).downS; },

    _downTickN(m, dt, t) {
      const B = m.body, D = crewDiff(this.game.difficulty), p = this.game.player;
      B.health = 0; m.halt?.(dt);
      if (!m._downSaid) { m._downSaid = true; this.stats.downs++; this._report(t, 'down', `${m.name} ha caído.`, !t.live, m, true); }
      m.downT -= dt;
      const helper = this.members.find((o) => o !== m && !o.down && o.floor === B.floor && Math.hypot(o.x - B.x, o.y - B.y) < 1.8);
      const byPlayer = p.floor === B.floor && Math.hypot(p.x - B.x, p.y - B.y) < 1.8;
      const farHelp = t.sim === 'far' && !t._duel && this.teamMembers(t).some((o) => o !== m && !o.down);
      if (helper || byPlayer || farHelp) m.reviveT += dt * (helper?.roleId === 'explorador' ? 1.5 : 1); else m.reviveT = Math.max(0, m.reviveT - dt);
      if (m.reviveT >= D.reviveS) { this._standUp(m, D.standHp); return; }
      if (m.downT > 0) return;
      // se acaba el tiempo: reglas de la dificultad
      const danger = t.threats.some((x) => !x.dead && Math.hypot(x.x - B.x, x.y - B.y) < 14) || (t.sim === 'far' && !!t._duel);
      const dies = D.death === 'always' || (D.death === 'threat' && danger);
      if (!dies && D.selfUp > 0) { this._standUp(m, D.selfUp); return; }
      if (!dies) { m.downT = 6; return; }   // Pesadilla sin peligro: sigue en el suelo un poco más
      this._killMember(m, t);
    },

    _standUp(m, k) {
      m.down = false; m.reviveT = 0; m._downSaid = false;
      m.body.health = Math.max(1, m.body.maxHealth * k);
      m.speak(pick(SAY.revived), false);
    },

    _killMember(m, t) {
      const g = this.game, rec = m.rec;
      this.stats.deaths++;
      this._report(t, 'death', `${m.name} (${m.def.role}, nv ${rec?.lvl || 1}) ha muerto. Su bolsa queda en el suelo.`, true, m, true);
      for (const gr of g.grievers) if (gr.foe === m) gr.foe = null;
      if (rec) g.crew?.die(rec, m.x, m.y, m.floor);
      this.members = this.members.filter((o) => o !== m);
      this.members.forEach((o, i) => { o.i = i; });
      this.active = this.members.length > 0;
    },

    /** Golpe de un compañero a una criatura. */
    _damageN(m, tg, dmg) {
      const g = this.game, w = g.world;
      if (!tg || tg.dead) return false;
      const killed = tg.takeHit(dmg, m.x, m.y, w, 0.45, 0.9);
      if (!tg.dead && (!tg.foe || tg.foe.down)) { tg.foe = m; tg.foeT = g.time; }
      if (m.sim === 'full') { g.audio?.hit?.(dmg > 60, tg.x, tg.y); g.combat?.splatter?.(tg.x, tg.y, 1.1, m.x, m.y, killed ? 14 : 5); }
      // desgaste del arma
      const slot = m.def.weapon === 'bow' ? 'bow' : m.def.weapon === 'spear' ? 'spear' : 'blade';
      const inst = m.rec?.gear?.[slot];
      if (inst?.durMax > 0 && inst.dur > 0) inst.dur = Math.max(0, inst.dur - 0.5);
      (tg._crewHits || (tg._crewHits = new Set())).add(m);
      if (killed) this._crewKill(m, tg);
      return killed;
    },

    /** Una criatura abatida por la escuadra: botín para su bolsa y experiencia para ellos. */
    _crewKill(m, gr) {
      const g = this.game, crew = g.crew, rec = m.rec;
      this.stats.kills++;
      if (rec) rec.kills = (rec.kills | 0) + 1;
      if (gr.cid && g.wx?.state) g.wx.state.kills[gr.cid] = g.dayCount || 0;
      if (gr.foe) gr.foe = null;
      const t = this.teams[rec?.team | 0];
      const xp = gr.xpVal || 20;
      this._xp(m, xp * CREW_XP.kill);
      for (const o of gr._crewHits || []) if (o !== m && this.members.includes(o)) this._xp(o, xp * CREW_XP.assist);
      gr._crewHits = null;
      if (crew && rec) {
        const pal = gr.variant === 'palido';
        crew.addToBag(rec, 'coins', null, pal ? 5 + ((Math.random() * 5) | 0) : 10 + ((Math.random() * 7) | 0));
        if (pal) crew.addToBag(rec, 'mat', 'cuero', 1);
        else if (Math.random() < 0.5 || gr.elite) crew.addToBag(rec, 'mat', 'aguijon', 1);
        if (gr.variant === 'bruto' || gr.elite) crew.addToBag(rec, 'mat', 'hierro', 2);
        if (gr.variant === 'bruto' || gr.elite || gr.guards) {
          const gt = rollLootAt(g, 'kill', gr.floor, gr.x, gr.y, { bonus: gr.elite ? 2 : gr.guards ? 1 : 0, variant: gr.variant, elite: !!gr.elite, guardian: !!gr.guards, force: !!(gr.elite || gr.guards), ...(gr.elite ? { basic: false, maxRar: 'legendario' } : {}), crew: true, to: (inst) => crew.addToBag(rec, 'inst', inst) });
          if (gt && t) this._report(t, 'loot', `${m.name} se queda el botín: ${gt}`, !t.live, gr);
        }
      }
      if (gr.elite && t) this._report(t, 'kill', `¡${m.name} ha abatido a un Acorazado!`, true, gr);
      if (gr.guardian && t) this._report(t, 'kill', `¡La escuadra ha abatido a ${gr.gName || 'un guardián'}!`, true, gr);
      if (m.sim === 'full') g.audio?.gdie?.();
    },

    /** Experiencia de un compañero (con su tope territorial) y refresco de sus estadísticas. */
    _xp(m, n) {
      const g = this.game;
      if (!m?.rec || !g.crew) return;
      const up = g.crew.gainXp(m.rec, n);
      if (up) {
        m.def = this._defFromRec(m.rec); this._applyStats(m);
        m.speak(`¡Nivel ${m.rec.lvl}!`, false, 2);
        const t = this.teams[m.rec.team | 0];
        if (t) this._report(t, 'level', `${m.name} sube a nivel ${m.rec.lvl}.`, t.live, null);
      }
    },

    /* =========================================================== simulación lógica (lejos) */
    _farTick(t, dt) {
      const g = this.game, nav = g.nav, ms = this.teamMembers(t), L = this.teamLeader(t);
      this.stats.far++;
      // caídos y duelos
      this._farDuel(t, ms, L, dt);
      for (const m of [...ms]) if (m.down) this._downTickN(m, dt, t);
      if (!L || t._duel) return;
      for (const m of ms) if (!m.down && !t.engaged) { m.body.health = Math.min(m.body.maxHealth, m.body.health + m.body.maxHealth * (t.sub === 'rest' ? 0.02 : 0.004) * dt); if (m.rec) m.rec.hp = m.body.health; }
      // ¿a dónde va?
      const O = ORDERS[t.order] || ORDERS.follow;
      let goal = null;
      if (t.sub === 'rest' || t.sub === 'hold' || t.order === 'wait') goal = null;
      else if (O.kind === 'auto') goal = t.goal;
      else if (O.kind === 'escort' || t.order === 'regroup') {
        const p = g.player;
        if (p.floor === L.floor) goal = { x: p.x, y: p.y, floor: p.floor };
      }
      if (!goal || !nav) return;
      if (!t.path || !t.pathTo || Math.hypot(t.pathTo.x - goal.x, t.pathTo.y - goal.y) > DIL * 2) {
        const pth = nav.find(L.floor, L.x, L.y, goal.x, goal.y, { maxNodes: 9000, force: true, raw: true });
        if (!pth) { t.noPathT += 3.5; return; }
        t.path = pth; t.pathTo = { x: goal.x, y: goal.y }; t.noPathT = 0;
      }
      let budget = (t.sub === 'refuge' ? 3.8 : 3.2) * dt;
      const w = g.world;
      while (budget > 0 && t.path.length) {
        const q = t.path[0], d = Math.hypot(q.x - L.x, q.y - L.y);
        if (d > budget) {
          // avanza lo que le toca si el punto intermedio es suelo; si no, espera al siguiente tick
          const nx = L.x + (q.x - L.x) * budget / d, ny = L.y + (q.y - L.y) * budget / d;
          if (!w.circleBlocked(L.floor, nx, ny, R)) { t.trail.push({ x: L.x, y: L.y }); L.place(nx, ny, L.floor); }
          budget = 0;
        } else {
          budget -= d; t.trail.push({ x: L.x, y: L.y });
          if (!w.circleBlocked(L.floor, q.x, q.y, R)) L.place(q.x, q.y, L.floor);
          t.path.shift();
        }
      }
      if (t.trail.length > 40) t.trail.splice(0, t.trail.length - 40);
      // los demás, por la estela del líder (separados unos pasos)
      let k = 0;
      for (const m of ms) {
        if (m === L || m.down) continue;
        k++;
        const s = t.trail[t.trail.length - 1 - k * 2] || t.trail[0] || L;
        if (!w.circleBlocked(L.floor, s.x, s.y, R)) m.place(s.x, s.y, L.floor);
      }
      for (const m of ms) { const B = m.body; B.moving = false; B.speedNow = 0; B.vx = 0; B.vy = 0; }
    },

    /** Encuentro con una criatura real lejos de ti: daño por segundo de los dos bandos. */
    _farDuel(t, ms, L, dt) {
      const g = this.game, alive = ms.filter((m) => !m.down);
      let gr = t._duel;
      if (gr && (gr.dead || gr.floor !== L?.floor || !this._creatureHere(gr) || (L && dist(gr, L) > 12))) gr = t._duel = null;
      if (!gr && L && alive.length) {
        let bd = 7;
        for (const o of g.grievers) {
          if (o.floor !== L.floor || !this._creatureHere(o)) continue;
          if (o.variant === 'palido' && !g.isNight) continue;
          const d = dist(o, L);
          if (d < bd) { bd = d; gr = o; }
        }
        if (gr) { t._duel = gr; this._report(t, 'combat', `Combate con ${gr.V?.name || 'una criatura'}.`, false, L); }
      }
      if (!gr || !alive.length) { t._duel = null; return; }
      // la escuadra pega (eficacia 60 %: no todos los golpes entran)
      const dps = alive.reduce((s, m) => s + m.def.dmg / Math.max(0.5, m.def.cd + 0.45), 0) * 0.6;
      gr.hp -= dps * dt;
      for (const m of alive) (gr._crewHits || (gr._crewHits = new Set())).add(m);
      if (gr.hp <= 0) {
        gr.hp = 0; gr.dead = true; gr.deadT = 0; gr.atk = null;
        const killer = alive[(Math.random() * alive.length) | 0];
        this._crewKill(killer, gr);
        t._duel = null;
        return;
      }
      // la criatura pega (prefiere al guerrero)
      const night = g.isNight;
      const base = (gr.variant === 'palido' ? (night ? 22 : 13) : (night ? 28 : 15)) * (gr.elite ? 1.35 : 1) * (gr.dmgMul || 1) * (gr.enraged ? 1.2 : 1);
      const gdps = base / 1.25;
      const tank = alive.find((m) => m.roleId === 'guerrero') || alive[(Math.random() * alive.length) | 0];
      tank.hurt(gdps * dt, gr);
      if (tank.rec) tank.rec.hp = tank.body.health;
    },

    /* =========================================================== protección y separación */
    /** El guerrero con escudo, pegado a ti y entre tú y el golpe, puede parar parte. */
    _coverPlayer(n, src) {
      const p = this.game.player;
      if (!src) return n;
      for (const m of this.members) {
        if (m.down || m.roleId !== 'guerrero' || !m.body.shieldId || m.floor !== p.floor) continue;
        if (Math.hypot(m.x - p.x, m.y - p.y) > 1.8) continue;
        const ax = src.x - p.x, ay = src.y - p.y, bx = m.x - p.x, by = m.y - p.y;
        const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
        if ((ax * bx + ay * by) / (la * lb) < 0.5) continue;
        if (Math.random() < 0.35) {
          m.hurt(n * 0.8, src);
          if (this._cover <= 0) { m.speak(pick(SAY.cover), true, 1.6); this._cover = 8; }
          this.game.audio?.clank?.();
          return n * 0.2;
        }
      }
      return n;
    },

    _separateN(dt) {
      const g = this.game, p = g.player, ms = this.members;
      for (let i = 0; i < ms.length; i++) {
        const a = ms[i]; if (a.down || a.sim === 'far') continue;
        const A = a.body;
        const push = (ox, oy, rr) => {
          const dx = A.x - ox, dy = A.y - oy, d = Math.hypot(dx, dy);
          if (d > 0.001 && d < rr) {
            const k = (rr - d) * Math.min(1, dt * 6), nx = A.x + (dx / d) * k, ny = A.y + (dy / d) * k;
            if (!g.world.circleBlocked(A.floor, nx, ny, R)) { A.x = nx; A.y = ny; }
          }
        };
        if (A.floor === p.floor) push(p.x, p.y, 1.0);
        for (let j = 0; j < ms.length; j++) if (j !== i && ms[j].floor === A.floor) push(ms[j].x, ms[j].y, 0.9);
      }
    },

    /* =========================================================== informes */
    /** Registro de la expedición y avisos (sin repetir y sin llenar la pantalla). */
    _report(t, kind, text, loud = false, at = null, urgent = false) {
      const g = this.game;
      const key = `${t.id}:${kind}:${text}`;
      if (t.lastSay[key] && g.time - t.lastSay[key] < 30 && !urgent) return;
      t.lastSay[key] = g.time;
      const multi = this.liveTeams().length > 1;
      const who = multi ? `${t.name}: ` : '';
      this.log.push({ t: Math.round(g.time), day: (g.dayCount || 0) + 1, team: t.id, kind, text, x: at?.x, y: at?.y, f: at?.floor ?? at?.f });
      if (this.log.length > 80) this.log.splice(0, this.log.length - 80);
      if (kind !== 'order' && at && this.teamLeader(t)) { t.checkT = 0; }
      if (loud && (urgent || g.time - this._toastT > 4)) { this._toastT = g.time; g.toast?.(`${who}${text}`, urgent ? 3.4 : 2.6); }
    },

    /* =========================================================== muerte del jugador */
    onPlayerDeath() {
      if (!this.normal) return;
      for (const t of this.liveTeams()) if ((ORDERS[t.order] || {}).kind !== 'auto') this._setOrder(t, 'base');
    },

    /** Al cambiar de piso: los que te escoltan de cerca te siguen por el mismo paso. */
    onPlayerFloor(prev) {
      const p = this.game.player;
      if (!this.normal || !prev) return;
      for (const t of this.liveTeams()) {
        if ((ORDERS[t.order] || {}).kind !== 'escort' && t.order !== 'regroup') continue;
        const ms = this.teamMembers(t);
        const near = ms.filter((m) => !m.down && m.floor === prev.floor && Math.hypot(m.x - prev.x, m.y - prev.y) < 25);
        near.forEach((m, i) => { const s = this._spotNear(p, i) || p; m.place(s.x, s.y, p.floor); });
        if (near.length < ms.length) this._report(t, 'floor', 'Parte de la escuadra se ha quedado en el otro nivel.', true, prev);
      }
    },

    /* =========================================================== guardado (en la ranura) */
    saveN() {
      const rle = (a) => { let out = [], v = 0, n = 0; for (let i = 0; i < a.length; i++) { if (a[i] === v) n++; else { out.push(n); v = a[i]; n = 1; } } out.push(n); return out.join('.'); };
      for (const m of this.members) if (m.rec) m.rec.pos = { x: +m.x.toFixed(2), y: +m.y.toFixed(2), f: m.floor, down: m.down ? 1 : 0 };
      for (const m of this.members) if (m.rec) m.rec.hp = Math.round(m.body.health);
      return {
        v: 1,
        teams: this.teams.map((t) => ({
          order: t.order, sub: t.sub, region: t.region, point: t.point, waitAt: t.waitAt,
          goal: t.goal ? { x: t.goal.x, y: t.goal.y, floor: t.goal.floor, label: t.goal.label, isPoint: !!t.goal.isPoint } : null,
          last: t.last ? { x: t.last.x, y: t.last.y, f: t.last.f } : null, found: t.found, chests: t.chests, sweepT: t.sweepT || 0,
        })),
        regions: [...this.regions], known: [...this.known].slice(-600), stats: this.stats, log: this.log.slice(-40),
        tabu: this.tabu.map((x) => [x.x, x.y, x.floor]),
        vis: this.visited ? [rle(this.visited[0]), rle(this.visited[1])] : null,
      };
    },

    loadN(d) {
      this.syncFromCrew();
      if (!d || typeof d !== 'object') return;
      this._ensureGrid();
      const unrle = (s, a) => { if (typeof s !== 'string') return; let v = 0, i = 0; for (const tk of s.split('.')) { const n = +tk || 0; if (v) a.fill(1, i, Math.min(a.length, i + n)); i += n; v ^= 1; } };
      if (Array.isArray(d.vis) && this.visited) { unrle(d.vis[0], this.visited[0]); unrle(d.vis[1], this.visited[1]); }
      this.regions = new Set(Array.isArray(d.regions) ? d.regions : []);
      this.known = new Set(Array.isArray(d.known) ? d.known : []);
      if (d.stats && typeof d.stats === 'object') Object.assign(this.stats, d.stats);
      this.log = Array.isArray(d.log) ? d.log.filter((e) => e && typeof e.text === 'string').slice(-40) : [];
      this.tabu = Array.isArray(d.tabu) ? d.tabu.filter((x) => Array.isArray(x)).map(([x, y, floor]) => ({ x, y, floor, t: 0 })) : [];
      (Array.isArray(d.teams) ? d.teams : []).slice(0, 4).forEach((s, i) => {
        const t = this.teams[i]; if (!s || !t) return;
        t.order = ORDERS[s.order] && s.order !== 'split' ? s.order : 'follow';
        if (t.order === 'regroup') t.order = 'follow';
        t.sub = ['refuge', 'rest', 'hold', 'atBase', 'done'].includes(s.sub) ? s.sub : null;
        t.region = s.region && Number.isFinite(s.region.r) ? s.region : null;
        t.point = s.point && Number.isFinite(s.point.x) ? s.point : null;
        t.waitAt = Array.isArray(s.waitAt) ? s.waitAt.filter((q) => q && Number.isFinite(q.x)) : null;
        t.goal = s.goal && Number.isFinite(s.goal.x) ? { ...s.goal } : null;
        t.found = s.found | 0; t.chests = s.chests | 0; t.sweepT = +s.sweepT || 0;
        if (s.last && Number.isFinite(s.last.x)) t.last = { ...s.last, t: this.game.time };
        if (t.order === 'wait' && !t.waitAt) t.waitAt = this.teamMembers(t).map((m) => ({ x: m.x, y: m.y }));
        if (t.order === 'region' && !t.region) t.order = 'explore';
        if (t.order === 'point' && !t.point) t.order = 'explore';
      });
    },
  });
}
