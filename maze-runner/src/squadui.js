/* ============================================================
   EXTRA — Interfaz de la expedición asistida.

   · Portada: botón «Expedición asistida» (continuar o empezar una nueva;
     guardado propio, ver squad.js).
   · HUD: estado del equipo (qué hace y adónde va), vida de cada uno y
     un botón «Órdenes» que despliega los mandos: seguir explorando, ir
     tú delante, esperar, reagrupar, buscar refugio, cambiar de destino,
     descansar y terminar. Tecla O en el ordenador.
   ============================================================ */
import { loadExpedition, clearExpedition } from './squad.js';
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

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class SquadUI {
  constructor(ui) {
    this.ui = ui; this.game = ui.game;
    this.open = false;
  }

  el(id) { return document.getElementById(id); }

  boot() {
    const cm = this.el('squadCmds');
    if (cm && !cm.children.length) cm.innerHTML = squadCmdsHtml();
    this.el('btnExpedition')?.addEventListener('click', () => this.onTitle());
    this.el('squadOrders')?.addEventListener('click', (e) => { e.preventDefault(); this.toggle(); });
    this.el('squadCmds')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cmd]');
      if (b) { e.preventDefault(); this.cmd(b.dataset.cmd); }
    });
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
    this.el('squadCmds')?.classList.toggle('hidden', !on);
    this.el('squadOrders')?.classList.toggle('on', on);
  }

  async cmd(c) {
    const g = this.game, s = g.squad;
    if (!s?.active) return;
    if (c === 'end') {
      this.toggle(false);
      const ok = await this.ui.ask('⏹ Terminar la expedición', 'Se guarda tal como está y vuelves a la portada. Podrás continuarla desde «Expedición asistida».', 'Guardar y salir', false);
      if (ok) { g.quit(); this.ui.showPanel('panelTitle'); this.refreshTitle(); }
      return;
    }
    s.command(c);
    if (c !== 'rest') this.toggle(false);
  }

  hud() {
    const g = this.game, s = g.squad, bar = this.el('squadBar');
    if (!bar) return;
    const on = !!(s?.active && (g.state === 'play' || g.state === 'paused') && !g.intro);
    bar.classList.toggle('hidden', !on);
    if (!on) { if (this.open) this.toggle(false); return; }
    const st = this.el('squadStatus');
    if (st) st.textContent = s.status();
    const p = g.player;
    const html = s.members.map((m) => {
      const B = m.body, hp = Math.max(0, Math.min(100, Math.round(100 * B.health / B.maxHealth)));
      const d = B.floor === p.floor ? Math.round(Math.hypot(B.x - p.x, B.y - p.y)) : null;
      return `<div class="cm" style="--cc:${m.def.color}"><b>${m.def.icon} ${esc(m.name)}</b><span class="hp"><i style="width:${hp}%"></i></span><small>${m.down ? 'caído' : d == null ? '—' : d + ' m'}</small></div>`;
    }).join('');
    const list = this.el('squadList');
    if (list && list._h !== html) { list.innerHTML = html; list._h = html; }
    // botón de descansar: sólo tiene sentido en un refugio
    const rest = this.el('squadCmds')?.querySelector('[data-cmd="rest"]');
    if (rest) rest.classList.toggle('dim', !s._atRefuge());
  }
}

/** HTML de los mandos (se rellena al arrancar). */
export function squadCmdsHtml() {
  return CMDS.map(([id, ic, t]) => `<button type="button" data-cmd="${id}"><b>${ic}</b>${t}</button>`).join('');
}
