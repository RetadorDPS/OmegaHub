/* ============================================================
   EXTRA — Interfaz de la expedición asistida.
   M6B-1 — y de la escuadra de la partida normal.

   · Portada: botón «Expedición asistida» (continuar o empezar una nueva;
     guardado propio, ver squad.js).
   · HUD (expedición): estado del equipo, vida de cada uno y «Órdenes».
   · HUD (partida normal): estado de cada escuadra (A–D), vida, nivel y
     distancia de cada compañero; «Órdenes» con selector de escuadra y
     las quince órdenes; «Escuadra» abre el panel de gestión.
   · Panel «Escuadra» (partida normal): reclutar (en el Área o en un
     refugio), equipo de cada compañero (dar y quitar piezas de tu
     reserva), bolsa (recogerla a su lado o en el Área), consumibles,
     escuadra a la que pertenece, dejarlo en el Área, roles futuros,
     registro de la expedición y caídos.
   Tecla O en el ordenador: órdenes.
   ============================================================ */
import { loadExpedition, clearExpedition } from './squad.js';
import { ORDERS, ORDER_LIST, TEAM_NAMES } from './squadteams.js';
import { ROLES, ROLE_ORDER, FUTURE_ROLES, CREW_MAX, CREW_STATE } from './data/crew.js';
import { combatStats } from './crew.js';
import { defOf, slotOf, ensureGear } from './inventory.js';
import { RARITIES } from './data/items.js';
import { icon, ORDER_ICON } from './icons.js';
import * as Store from './storage.js';

const CMDS = [
  ['explore', '🧭', 'Seguir explorando'],
  ['follow', '👣', 'Voy yo delante'],
  ['wait', '✋', 'Esperad aquí'],
  ['regroup', '🔁', 'Reagrupaos'],
  ['refuge', '⛺', 'Buscar refugio'],
  ['dest', '🔀', 'Otro destino'],
  ['rest', '💤', 'Descansar'],
  ['end', '⏹', 'Terminar'],
];
const SLOT_NAMES = { blade: 'Arma', spear: 'Lanza', bow: 'Arco', shield: 'Escudo', head: 'Cabeza', torso: 'Torso', arms: 'Brazos', hands: 'Manos', legs: 'Piernas', feet: 'Pies' };
const SLOTS = Object.keys(SLOT_NAMES);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class SquadUI {
  constructor(ui) {
    this.ui = ui; this.game = ui.game;
    this.open = false;
    this.team = 'all';       // escuadra a la que van las órdenes (partida normal)
    this.giveTo = null;      // compañero al que estás dando equipo (panel)
  }

  el(id) { return document.getElementById(id); }

  boot() {
    this.el('btnExpedition')?.addEventListener('click', () => this.onTitle());
    this.el('squadOrders')?.addEventListener('click', (e) => { e.preventDefault(); this.toggle(); });
    this.el('squadCrew')?.addEventListener('click', (e) => { e.preventDefault(); this.openCrew(); });
    this.el('squadCmds')?.addEventListener('click', (e) => {
      const tb = e.target.closest('[data-team]');
      if (tb) { e.preventDefault(); this.team = tb.dataset.team === 'all' ? 'all' : +tb.dataset.team; this._cmdsKey = null; this.renderCmds(); return; }
      const b = e.target.closest('[data-cmd]');
      if (b) { e.preventDefault(); this.cmd(b.dataset.cmd); }
    });
    this.el('panelCrew')?.addEventListener('click', (e) => this.onCrewClick(e));
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyO' || e.repeat || !this.game.squad?.active || this.game.state !== 'play') return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      this.toggle();
    });
    this.refreshTitle();
    setInterval(() => this.hud(), 250);
  }

  refreshTitle() {
    const d = loadExpedition();
    const info = this.el('expInfo');
    if (info) info.textContent = d ? `día ${d.summary?.day || 1} · nivel ${d.summary?.level || 1}` : 'equipo de 4 que te guía';
  }

  async onTitle() {
    const ui = this.ui, d = loadExpedition();
    if (d) {
      const go = await ui.ask('🧭 Expedición asistida', `Tienes una expedición en curso (día ${d.summary?.day || 1}, nivel ${d.summary?.level || 1}). ¿La continúas?`, 'Continuar', false);
      if (go) { this.start(d); return; }
      const fresh = await ui.ask('¿Nueva expedición?', 'Se borrará la expedición en curso (sólo esa: tus partidas normales no se tocan).', 'Empezar de nuevo');
      if (!fresh) return;
      clearExpedition();
    }
    this.start(null);
  }

  start(resume) {
    const ui = this.ui, g = this.game;
    const name = (ui.el('inpName')?.value || Store.getName?.() || 'Corredor').slice(0, 16);
    const quality = g.renderer?.quality || 1;
    const sound = ui.el('chkSound')?.checked !== false;
    const opts = resume
      ? { name: resume.runName, seedMode: 'manual', seed: resume.seed, quality, sound, cfg: Store.getConfig(), difficulty: 'normal', expedition: true, resume }
      : { name, seedMode: 'random', seed: 0, quality, sound, cfg: Store.getConfig(), difficulty: 'normal', expedition: true };
    ui.lastOpts = null;   // «otra vez» desde la pantalla final no repite una expedición como partida normal
    ui.showPanel(null);
    ui.toggleFullscreenOnStart();
    g.startRun(opts);
  }

  toggle(on = !this.open) {
    this.open = on;
    if (on) { this._cmdsKey = null; this.renderCmds(); }
    this.el('squadCmds')?.classList.toggle('hidden', !on);
    this.el('squadOrders')?.classList.toggle('on', on);
  }

  /** Mandos: los de la expedición o, en la partida normal, escuadras + órdenes. */
  renderCmds() {
    const cm = this.el('squadCmds'), s = this.game.squad;
    if (!cm || !s) return;
    if (!s.normal) {
      if (this._cmdsKey !== 'exp') { cm.innerHTML = squadCmdsHtml(); this._cmdsKey = 'exp'; cm.classList.remove('n'); }
      return;
    }
    const ts = s.liveTeams();
    if (this.team !== 'all' && !ts.some((t) => t.id === this.team)) this.team = 'all';
    const key = `n:${ts.map((t) => t.id).join()}:${this.team}`;
    if (this._cmdsKey === key) return;
    this._cmdsKey = key;
    cm.classList.add('n');
    const chips = ts.length > 1 ? `<div class="sq-teams">${[['all', 'Todas'], ...ts.map((t) => [t.id, t.name.slice(-1)])].map(([id, n]) => `<button type="button" data-team="${id}" class="${String(this.team) === String(id) ? 'on' : ''}">${n === 'Todas' ? n : 'Escuadra ' + n}</button>`).join('')}</div>` : '';
    cm.innerHTML = chips + `<div class="sq-grid">${ORDER_LIST.map((id) => `<button type="button" data-cmd="${id}" title="${esc(ORDERS[id].label)}">${icon(ORDER_ICON[id])}<span>${esc(ORDERS[id].label)}</span></button>`).join('')}</div>`;
  }

  async cmd(c) {
    const g = this.game, s = g.squad;
    if (!s) return;
    if (!s.normal) {
      if (!s.active) return;
      if (c === 'end') {
        this.toggle(false);
        const ok = await this.ui.ask('⏹ Terminar la expedición', 'Se guarda tal como está y vuelves a la portada. Podrás continuarla desde «Expedición asistida».', 'Guardar y salir', false);
        if (ok) { g.quit(); this.ui.showPanel('panelTitle'); this.refreshTitle(); }
        return;
      }
      s.command(c);
      if (c !== 'rest') this.toggle(false);
      return;
    }
    // partida normal
    if (c === 'point') {
      this.toggle(false);
      const team = this.team;
      g._mapPick = (x, y, f) => { s.command('point', team, { x, y, floor: f }); g.toast?.('Punto marcado: la escuadra va a investigarlo.', 2.4); };
      if (!g.mapLive) this.ui.openMap();
      g.toast?.('Toca en el mapa el punto que deben investigar.', 3);
      return;
    }
    s.command(c, this.team);
    this.toggle(false);
  }

  hud() {
    const g = this.game, s = g.squad, bar = this.el('squadBar');
    if (!bar) return;
    const playing = (g.state === 'play' || g.state === 'paused') && !g.intro;
    const normal = !!s?.normal;
    const recruitable = normal && playing && g.crew && (g.crew.list.length > 0 || g.crew.canRecruitHere());
    const on = !!(playing && s && (s.active || recruitable));
    bar.classList.toggle('hidden', !on);
    bar.classList.toggle('normal', normal);
    if (!on) { if (this.open) this.toggle(false); return; }
    const ob = this.el('squadOrders'), cb = this.el('squadCrew');
    if (ob) ob.classList.toggle('hidden', !s.active);
    if (cb) cb.classList.toggle('hidden', !normal);
    const st = this.el('squadStatus');
    if (st) st.textContent = s.active ? s.status() : 'Recluta compañeros aquí';
    const p = g.player;
    const multi = normal && s.liveTeams().length > 1;
    const html = s.members.map((m) => {
      const B = m.body, hp = Math.max(0, Math.min(100, Math.round(100 * B.health / B.maxHealth)));
      const d = B.floor === p.floor ? Math.round(Math.hypot(B.x - p.x, B.y - p.y)) : null;
      if (!normal) return `<div class="cm" style="--cc:${m.def.color}"><b>${m.def.icon} ${esc(m.name)}</b><span class="hp"><i style="width:${hp}%"></i></span><small>${m.down ? 'caído' : d == null ? '—' : d + ' m'}</small></div>`;
      const t = s.teams[m.rec?.team | 0];
      const far = t && !t.live;
      const where = m.down ? 'caído' : far ? (d == null ? 'otro nivel' : 'lejos') : d == null ? '—' : d + ' m';
      return `<div class="cm" style="--cc:${m.def.color}">${icon(ROLES[m.roleId]?.icon || 'info')}<b>${multi ? `<em>${t?.name.slice(-1)}</em>` : ''}${esc(m.name)} <small>nv ${m.rec?.lvl || 1}</small></b><span class="hp"><i style="width:${hp}%"></i></span><small>${where}</small></div>`;
    }).join('');
    const list = this.el('squadList');
    if (list && list._h !== html) { list.innerHTML = html; list._h = html; }
    if (this.open) this.renderCmds();
    if (!normal) {
      const rest = this.el('squadCmds')?.querySelector('[data-cmd="rest"]');
      if (rest) rest.classList.toggle('dim', !s._atRefuge());
    }
  }

  /* ======================================================= panel «Escuadra» */
  openCrew() {
    if (this.open) this.toggle(false);
    this.giveTo = null;
    this.renderCrew();
    this.ui.pauseInto('panelCrew');
  }

  /** ¿Puedes tratar con este compañero ahora? (a su lado, o los dos en el Área) */
  _reach(rec) {
    const g = this.game, p = g.player, w = g.world;
    const inArea = p.floor === 0 && w.regionAt(0, p.x, p.y) === 0;
    if (rec.state === 'base') return inArea;
    const m = g.squad?.members.find((o) => o.id === rec.id);
    if (!m) return false;
    if (inArea && m.floor === 0 && w.regionAt(0, m.x, m.y) === 0) return true;
    return m.floor === p.floor && Math.hypot(m.x - p.x, m.y - p.y) < 6;
  }

  renderCrew() {
    const g = this.game, crew = g.crew, s = g.squad, body = this.el('crewBody');
    if (!crew || !body) return;
    const diff = g.difficulty || 'normal';
    const here = crew.canRecruitHere();
    const act = crew.active.length;
    this.el('crewInfo').textContent = `${act}/${CREW_MAX} en la escuadra · ${crew.list.length} en el plantel · ${here ? 'puedes reclutar aquí' : 'para reclutar o dejar compañeros, vuelve al Área o a un refugio'}`;
    const out = [];
    // --- plantel
    out.push(`<h3 class="bag-h">${icon('squad')} Compañeros</h3>`);
    if (!crew.list.length) out.push('<div class="tiny-note">Aún no tienes compañeros. Empiezan a nivel 1, con equipo común: no son invencibles.</div>');
    for (const c of crew.list) {
      const R = ROLES[c.role], S = combatStats(c, diff), m = s?.members.find((o) => o.id === c.id);
      const hp = Math.round(m ? m.body.health : c.hp), mx = S.maxHp;
      const xpN = crew.xpNext(c), xp0 = c.lvl > 1 ? crewXpPrev(crew, c) : 0;
      const xpPct = Math.max(0, Math.min(100, Math.round(100 * (c.xp - xp0) / Math.max(1, xpN - xp0))));
      const t = m ? s.teams[c.team | 0] : null;
      const state = m ? `${t?.name || ''} · ${s.teamStatus(t).replace(/^.: /, '')}` : CREW_STATE[c.state] || c.state;
      const reach = this._reach(c);
      const gear = SLOTS.filter((k) => c.gear[k]).map((k) => {
        const inst = c.gear[k], d = defOf(inst.def), rar = RARITIES[inst.rar] || RARITIES.comun;
        const dur = inst.durMax > 0 ? Math.round(100 * inst.dur / inst.durMax) : null;
        return `<li><span>${SLOT_NAMES[k]}</span><b style="color:${rar.color || '#eee'}">${esc(d?.name || inst.def)}</b>${dur != null ? `<small class="${dur < 25 ? 'warn' : ''}">${dur}%</small>` : ''}${reach ? `<button type="button" class="mini" data-un="${c.id}" data-slot="${k}">Quitar</button>` : ''}</li>`;
      }).join('') || '<li><span>Sin equipo</span></li>';
      // M6B-2 §22: cada cosa de su bolsa se puede coger por separado
      const bag = c.bag.length ? c.bag.map((e, i) => `${esc(e.k === 'inst' ? defOf(e.inst.def)?.name || e.inst.def : e.k === 'coins' ? `⚙${e.n}` : e.k === 'arrows' ? `➶${e.n}` : `${e.n} ${e.id}`)}${reach ? ` <button type="button" class="mini" data-takeone="${c.id}" data-i="${i}">Coger</button>` : ''}`).join(', ') : 'vacía';
      const teams = s && m && act > 1 ? `<div class="crew-teams">${TEAM_NAMES.slice(0, Math.min(4, act)).map((n, i) => `<button type="button" class="mini ${(c.team | 0) === i ? 'on' : ''}" data-team-of="${c.id}" data-t="${i}">${n.slice(-1)}</button>`).join('')}</div>` : '';
      out.push(`<article class="crew-card" style="--cc:${R.color}">
        <header>${icon(R.icon)}<b>${esc(c.name)}</b><span>${esc(R.short)} · nv ${c.lvl}</span><small>${esc(state)}</small></header>
        <div class="crew-bars"><span class="hp"><i style="width:${Math.round(100 * hp / mx)}%"></i></span><small>${hp}/${mx}</small><span class="xp"><i style="width:${xpPct}%"></i></span><small>xp ${c.xp}/${xpN}</small></div>
        <div class="crew-stats">Daño ${S.dmg} · ${S.weapon === 'bow' ? `alcance ${Math.round(S.range)} m` : `alcance ${S.reach.toFixed(1)} m`} · armadura ${Math.round((S.armor || 0) * 100)} % · abatidos ${c.kills | 0} · cofres ${c.chests | 0} · días ${c.days | 0}</div>
        <ul class="crew-gear">${gear}</ul>
        <div class="crew-bag">Bolsa: ${bag}</div>
        ${teams}
        <div class="row wrap">
          ${reach && c.bag.length ? `<button type="button" class="mini" data-take="${c.id}">Recoger su bolsa</button>` : ''}
          ${reach ? `<button type="button" class="mini" data-give="${c.id}">${this.giveTo === c.id ? 'Cerrar' : 'Darle equipo'}</button>` : ''}
          ${reach ? `<button type="button" class="mini" data-item="${c.id}" data-type="medkit">Darle botiquín</button><button type="button" class="mini" data-item="${c.id}" data-type="food">Darle ración</button>` : ''}
          ${here && c.state === 'squad' && reach ? `<button type="button" class="mini" data-leave="${c.id}">Dejar en el Área</button>` : ''}
          ${here && c.state === 'base' ? `<button type="button" class="mini" data-rejoin="${c.id}">Llevar contigo</button>` : ''}
          ${!reach && c.state !== 'base' ? '<span class="tiny-note">Acércate para darle o quitarle cosas.</span>' : ''}
        </div>
        ${this.giveTo === c.id ? this._giveList(c) : ''}
      </article>`);
    }
    // --- candidatos
    if (here) {
      out.push(`<h3 class="bag-h">${icon('star')} Candidatos de hoy <span class="tiny-note">· se renuevan al amanecer · reclutar es gratis</span></h3>`);
      const cs = crew.candidates();
      if (!cs.length) out.push('<div class="tiny-note">No queda nadie esperando hoy.</div>');
      out.push('<div class="crew-cands">' + cs.map((c) => {
        const R = ROLES[c.role], S = combatStats(c, diff);
        return `<article class="crew-cand" style="--cc:${R.color}"><header>${icon(R.icon)}<b>${esc(c.name)}</b><span>${esc(R.name)}</span></header><p>${esc(R.desc)}</p><small>Vida ${S.maxHp} · daño ${S.dmg} · nivel 1, equipo común</small><button type="button" class="mini" data-recruit="${c.id}" ${act >= CREW_MAX ? 'disabled' : ''}>Reclutar</button></article>`;
      }).join('') + '</div>');
    }
    // --- roles futuros
    out.push(`<h3 class="bag-h">Más adelante</h3><div class="crew-future">${FUTURE_ROLES.map((r) => `<span>${icon(ROLES[r].icon)} ${esc(ROLES[r].name)} <small>(${esc(ROLES[r].locked)})</small></span>`).join('')}</div>`);
    // --- registro
    if (s?.log?.length) {
      out.push(`<h3 class="bag-h">${icon('log')} Registro de la expedición</h3><ol class="crew-log">${s.log.slice(-16).reverse().map((e) => `<li><small>día ${e.day}</small>${s.liveTeams().length > 1 || e.team ? `<em>${TEAM_NAMES[e.team]?.slice(-1) || ''}</em>` : ''}${esc(e.text)}</li>`).join('')}</ol>`);
    }
    if (crew.fallen.length) out.push(`<h3 class="bag-h">Caídos</h3><div class="tiny-note">${crew.fallen.map((f) => `${esc(f.name)} (${esc(ROLES[f.role]?.short || f.role)}, nv ${f.lvl || 1}, día ${f.day})`).join(' · ')}</div>`);
    void ROLE_ORDER;
    body.innerHTML = out.join('');
  }

  _giveList(c) {
    const g = this.game, bag = ensureGear(g.player).bag;
    const items = bag.filter((i) => slotOf(i.def));
    if (!items.length) return '<div class="tiny-note">No tienes piezas de equipo en tu reserva (Mochila → Equipo).</div>';
    return `<ul class="crew-give">${items.map((i) => {
      const d = defOf(i.def), rar = RARITIES[i.rar] || RARITIES.comun, sl = slotOf(i.def);
      return `<li><span>${SLOT_NAMES[sl] || sl}</span><b style="color:${rar.color || '#eee'}">${esc(d?.name || i.def)}</b><small>${esc(rar.name || '')}</small><button type="button" class="mini" data-eq="${c.id}" data-uid="${i.uid}">Equipar</button><button type="button" class="mini" data-store="${c.id}" data-uid="${i.uid}">Guardar en su bolsa</button></li>`;
    }).join('')}</ul>`;
  }

  onCrewClick(e) {
    const g = this.game, crew = g.crew;
    const b = e.target.closest('button');
    if (!b || !crew) return;
    const d = b.dataset;
    let msg = '';
    if (d.recruit) { const r = crew.recruit(d.recruit); msg = r.ok ? `${r.rec.name} se une a la escuadra.` : r.why; }
    else if (d.take) { const got = crew.handOver(d.take); msg = got ? `Recibes: ${got}` : 'No lleva nada.'; }
    else if (d.give) { this.giveTo = this.giveTo === d.give ? null : d.give; }
    else if (d.eq) { const r = crew.equip(d.eq, +d.uid); msg = r.ok ? 'Equipado.' : r.why; }
    else if (d.un) { crew.unequip(d.un, d.slot); msg = 'Vuelve a tu reserva.'; }
    else if (d.store) { msg = crew.giveInst(d.store, +d.uid) ? 'Lo guarda en su bolsa.' : 'Su bolsa está llena (o ya no lo tienes).'; }
    else if (d.takeone) { msg = crew.takeEntry(d.takeone, +d.i) ? 'Vuelve a tu reserva.' : 'No te cabe.'; }
    else if (d.item) { msg = crew.giveItem(d.item, d.type) ? 'Se lo das.' : 'No llevas eso (o su bolsa está llena).'; }
    else if (d.leave) { crew.leave(d.leave); msg = 'Se queda en el Área.'; }
    else if (d.rejoin) { const r = crew.rejoin(d.rejoin); msg = r.ok ? 'Vuelve a la escuadra.' : r.why; }
    else if (d.teamOf) { g.squad?.assignTeam(d.teamOf, +d.t); }
    else return;
    e.preventDefault();
    g.audio?.click?.();
    if (msg) g.toast?.(msg, 2.2);
    this.renderCrew();
  }
}

function crewXpPrev(crew, c) { const L = c.lvl || 1; return L <= 1 ? 0 : crew.xpNext({ lvl: L - 1 }); }

/** HTML de los mandos de la expedición. */
export function squadCmdsHtml() {
  return CMDS.map(([id, ic, t]) => `<button type="button" data-cmd="${id}"><b>${ic}</b>${t}</button>`).join('');
}
