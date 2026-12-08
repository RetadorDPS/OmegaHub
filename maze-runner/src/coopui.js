/* =============================================================
   Maze Runner — M4.3 ventana del cooperativo

   Crear sala → copiar/compartir el enlace → los amigos lo abren → eligen
   nombre y personaje → el anfitrión pulsa Empezar. Quien abre el enlace
   cuando la partida ya está en marcha entra directamente (estado
   completo del anfitrión). Desde la pausa: compañeros, dar objetos,
   silenciar sus sonidos, salir de la sala.
   ============================================================= */

import { CHARS, CHAR_IDS, coopPrefs, setCoopPrefs, savedSession, inviteFromUrl, coopError } from './coop.js';
import * as Store from './storage.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ITEM_NAMES = { medkit: '❤ Botiquín', food: '🍖 Ración', battery: '🔋 Batería' };

export class CoopUI {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.coop = this.game.coop;
    this.el = (id) => document.getElementById(id);
    this.body = this.el('coopBody');
    this.busy = false;
    this.msg = '';
    const p = coopPrefs();
    this.name = p.name || Store.getName() || '';
    this.char = p.character;
    this.invite = inviteFromUrl();
    this.coop.on.change = () => this._soon();
    this.coop.on.toast = (m, d) => this.game.toast(m, d);
    this.coop.on.init = (init) => this._startGuest(init);
    this.body?.addEventListener('click', (e) => this._click(e));
    this.body?.addEventListener('input', (e) => { if (e.target.id === 'coopName') this.name = e.target.value.slice(0, 16); });
    this.el('btnCoopBack')?.addEventListener('click', () => this.back());
    this.el('btnPauseCoop')?.addEventListener('click', () => this.open());
    // el HUD de compañeros se refresca solo
    setInterval(() => this._hud(), 500);
  }

  /** Al cargar la página con un enlace de invitación, se abre la sala. */
  boot() {
    if (this.invite) setTimeout(() => this.open(), 400);
  }

  open() {
    this.msg = '';
    this.render();
    this.ui.showPanel('panelCoop');
  }

  back() {
    const g = this.game;
    if (g.state === 'paused' || g.state === 'play') this.ui.showPanel('panelPause');
    else this.ui.showPanel('panelTitle');
  }

  _soon() {
    if (this._t) return;
    this._t = setTimeout(() => { this._t = null; if (!this.el('panelCoop')?.classList.contains('hidden')) this.render(); }, 120);
  }

  _chars() {
    return `<div class="coop-chars" role="radiogroup" aria-label="Personaje">${CHAR_IDS.map((id) => {
      const C = CHARS[id];
      return `<button type="button" class="cchar${id === this.char ? ' on' : ''}" data-char="${id}" style="--cc:${C.color}"><i></i>${esc(C.name)}</button>`;
    }).join('')}</div>`;
  }

  render() {
    if (!this.body) return;
    const c = this.coop;
    const note = this.msg ? `<p class="coop-msg">${esc(this.msg)}</p>` : '';
    if (c.status === 'idle') {
      const saved = savedSession();
      const inv = this.invite;
      this.body.innerHTML = `
        <div class="coop-steps">
          <div><b>1</b> Uno crea la sala y pulsa <i>Copiar enlace</i>.</div>
          <div><b>2</b> Se lo envía a sus amigos (WhatsApp, Telegram…). Máximo 3 jugadores.</div>
          <div><b>3</b> Al abrir el enlace eligen nombre y personaje, y el que creó la sala pulsa <i>Empezar</i>.</div>
        </div>
        <label class="field"><span>Tu nombre</span><input id="coopName" type="text" maxlength="16" placeholder="Tu nombre" value="${esc(this.name)}"></label>
        <div class="field"><span>Personaje</span>${this._chars()}</div>
        ${note}
        <div class="row wrap">
          ${inv ? `<button class="t-play" data-act="join" type="button" ${this.busy ? 'disabled' : ''}><b>▶</b> UNIRME A LA SALA ${esc(inv.code)}</button>` : ''}
          <button class="${inv ? 'ghost' : 't-play'}" data-act="create" type="button" ${this.busy ? 'disabled' : ''}>${inv ? 'Crear otra sala' : '<b>✚</b> CREAR SALA'}</button>
          ${saved && !inv ? `<button class="ghost" data-act="rejoin" type="button" ${this.busy ? 'disabled' : ''}>↻ Volver a la sala ${esc(saved.code)}</button>` : ''}
        </div>
        ${inv ? '' : `<label class="field"><span>¿Te han pasado un enlace? Pégalo aquí</span><input id="coopLink" type="text" placeholder="https://…#sala=ABC123-…"></label>
        <button class="ghost" data-act="paste" type="button">Unirme con este enlace</button>`}
        <p class="tiny-note">Tus 3 ranuras de partida individual no se tocan: el cooperativo se guarda aparte. Necesita conexión a internet.</p>`;
      return;
    }
    const list = c.players();
    const playing = c.status === 'playing';
    const host = c.isHost;
    const mates = list.filter((p) => !p.me && p.on);
    const net = c.netStatus === 'joined' ? '🟢 Conectado' : c.netStatus === 'reconnecting' ? '🟡 Reconectando…' : c.netStatus === 'error' ? `🔴 ${esc(c.lastError || 'Error')}` : '🟡 Conectando…';
    const me = this.game.player;
    const give = playing && mates.length && me ? `
      <div class="field"><span>Dar a un compañero</span>
        <div class="coop-give">${mates.map((m) => ['medkit', 'food', 'battery'].map((it) => {
          const n = me.inv?.find((s) => s.type === it)?.n || 0;
          return `<button type="button" class="ghost sm" data-give="${it}" data-to="${esc(m.id)}" ${n ? '' : 'disabled'}>${ITEM_NAMES[it]} → ${esc(m.name)}${n ? ` (${n})` : ''}</button>`;
        }).join('')).join('')}</div></div>` : '';
    this.body.innerHTML = `
      <div class="coop-room">
        <div class="coop-code"><small>SALA</small><b>${esc(c.room?.code || '')}</b><span>${net}</span></div>
        ${c.room?.secret ? `<div class="row wrap">
          <button class="primary" data-act="copy" type="button">📋 Copiar enlace</button>
          ${navigator.share ? '<button class="ghost" data-act="share" type="button">📤 Compartir</button>' : ''}
        </div>` : ''}
      </div>
      <ul class="coop-list">${list.map((p) => {
        const C = CHARS[p.character] || CHARS.rastreador;
        return `<li class="${p.on ? 'on' : 'off'}${p.me ? ' me' : ''}" style="--cc:${C.color}"><i></i><b>${esc(p.name || 'Corredor')}</b> <span>${esc(C.name)}</span>${p.host ? ' <em>anfitrión</em>' : ''}${p.me ? ' <em>tú</em>' : ''}${p.on ? '' : ' <small>desconectado</small>'}</li>`;
      }).join('')}${list.length < 3 ? `<li class="free">${3 - list.length} ${list.length === 2 ? 'plaza libre' : 'plazas libres'}</li>` : ''}</ul>
      ${playing ? '' : `<div class="field"><span>Tu personaje</span>${this._chars()}</div>`}
      ${note}${give}
      <label class="chk"><input type="checkbox" id="coopMute" ${c.prefs.muteMates ? 'checked' : ''}> Silenciar los sonidos de mis compañeros</label>
      <div class="row wrap">
        ${!playing && host ? `<button class="t-play" data-act="start" type="button" ${this.busy ? 'disabled' : ''}><b>▶</b> EMPEZAR PARTIDA</button>` : ''}
        ${!playing && !host ? `<p class="coop-wait">${c.roomState === 'playing' ? 'La partida ya está en marcha: entrando…' : 'Esperando a que el anfitrión empiece la partida…'}</p>` : ''}
        <button class="ghost" data-act="leave" type="button">Salir de la sala</button>
      </div>
      <p class="tiny-note">Uso de la red: ${esc(c.usageText())}. ${host ? 'Eres el anfitrión: los Grievers, los objetos y el día dependen de tu móvil; si sales, la partida de los demás se pausa hasta que vuelvas.' : 'Si el anfitrión se desconecta, tu partida se pausa hasta que vuelva.'}</p>`;
  }

  async _click(e) {
    const ch = e.target.closest('[data-char]');
    if (ch) {
      this.char = ch.dataset.char;
      setCoopPrefs({ character: this.char });
      if (this.coop.room) this.coop.setIdentity(this.name || 'Corredor', this.char);
      this.render();
      return;
    }
    if (e.target.id === 'coopMute') { this.coop.prefs.muteMates = e.target.checked; setCoopPrefs({ muteMates: e.target.checked }); return; }
    const gv = e.target.closest('[data-give]');
    if (gv) {
      gv.disabled = true;
      const err = await this.coop.give(gv.dataset.to, gv.dataset.give, 1);
      this.msg = err || '✔ Entregado';
      this.render();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act || this.busy) return;
    const name = (this.el('coopName')?.value || this.name || Store.getName() || 'Corredor').trim().slice(0, 16) || 'Corredor';
    this.name = name;
    const run = async (fn) => {
      this.busy = true; this.msg = ''; this.render();
      try { await fn(); } catch (err) { this.msg = coopError(err); }
      this.busy = false; this.render();
    };
    if (act === 'create') await run(async () => { this.coop.setIdentity(name, this.char); await this.coop.create(name, this.char, (Math.random() * 4294967295) >>> 0); });
    else if (act === 'join' && this.invite) await run(() => this._join(this.invite));
    else if (act === 'paste') {
      const inv = inviteFromUrl(this.el('coopLink')?.value || '');
      if (!inv) { this.msg = 'Ese enlace no es de una sala. Pide que te lo copien con el botón «Copiar enlace».'; this.render(); return; }
      await run(() => this._join(inv));
    } else if (act === 'rejoin') {
      const s = savedSession();
      if (s?.secret) await run(() => this._join({ code: s.code, secret: s.secret }));
    } else if (act === 'copy') this._copy();
    else if (act === 'share') navigator.share?.({ title: 'Maze Runner — juega conmigo', text: `Únete a mi sala del laberinto (${this.coop.room.code})`, url: this.coop.inviteLink() }).catch(() => {});
    else if (act === 'start') await run(() => this._startHost());
    else if (act === 'leave') {
      const inGame = this.coop.active;
      await this.coop.leave();
      if (inGame) { this.game.quit(); }
      this.invite = null;
      this.msg = 'Has salido de la sala.';
      this.render();
      this.ui.showPanel('panelCoop');
    }
  }

  async _join(inv) {
    this.coop.setIdentity(this.name, this.char);
    await this.coop.join(inv.code, inv.secret, this.name, this.char);
    this.invite = null;
    // el secreto no se queda en la barra de direcciones
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* nada */ }
  }

  _copy() {
    const link = this.coop.inviteLink();
    const done = () => { this.msg = '✔ Enlace copiado. Pégalo en un mensaje a tus amigos.'; this.render(); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(done, () => this._copyFallback(link, done));
    else this._copyFallback(link, done);
  }

  _copyFallback(link, done) {
    const ta = document.createElement('textarea');
    ta.value = link; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { this.msg = link; this.render(); }
    ta.remove();
  }

  _opts() {
    const ui = this.ui;
    return { name: this.name, quality: this.game.renderer?.quality || 1, sound: this.el('chkSound')?.checked !== false, cfg: Store.getConfig(), difficulty: ui.difficulty };
  }

  async _startHost() {
    this.ui.showPanel(null);
    this.ui.toggleFullscreenOnStart();
    await this.coop.startAsHost(this._opts());
  }

  async _startGuest(init) {
    this.ui.showPanel(null);
    this.ui.toggleFullscreenOnStart();
    try { await this.coop.startAsGuest(init, this._opts()); } catch (e) { console.warn(e); this.coop._starting = false; }
  }

  /** Barra de compañeros en el HUD (nombre, vida, si están lejos). */
  _hud() {
    const bar = this.el('coopBar');
    if (!bar) return;
    const c = this.coop, g = this.game;
    const mates = c.active ? c.mates() : [];
    bar.classList.toggle('hidden', !mates.length);
    this.el('btnPauseCoop')?.classList.toggle('hidden', !c.room);
    if (!mates.length) { if (bar.innerHTML) bar.innerHTML = ''; return; }
    const p = g.player;
    bar.innerHTML = mates.map((r) => {
      const B = r.body, C = CHARS[r.ch] || CHARS.rastreador;
      const hp = Math.max(0, Math.min(100, Math.round(100 * B.health / (B.maxHealth || 100))));
      const d = p && B.floor === p.floor ? Math.round(Math.hypot(B.x - p.x, B.y - p.y)) : null;
      return `<div class="cm" style="--cc:${C.color}"><b>${esc(r.name)}</b><span class="hp"><i style="width:${hp}%"></i></span><small>${hp <= 0 ? 'caído' : d == null ? (B.floor ? 'subsuelo' : 'superficie') : d + ' m'}</small></div>`;
    }).join('');
  }
}
