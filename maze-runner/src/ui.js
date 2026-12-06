/* =============================================================
   Maze Runner Mobile — Interfaz (menús, HUD, ranking, ajustes)
   ============================================================= */

import * as Store from './storage.js';
import { seedLabel } from './rng.js';
import { WEAPONS } from './entities.js';
import { BloodFx } from './bloodfx.js';

const ITEMS_UI = {
  medkit: { icon: '❤', name: 'Botiquín', use: '+40 vida · tecla 1' },
  battery: { icon: '🔋', name: 'Batería', use: '+55 linterna · tecla 2' },
  food: { icon: '🍖', name: 'Ración', use: 'resistencia llena · tecla 3' },
};

const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t % 1) * 100)).padStart(2, '0')}`;

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function runnerRank(kind, data) {
  const notes = data.notes || 0, mapped = data.mapped || 0;
  const kills = data.kills || 0;
  if (kind === 'win') {
    if (data.time < 200 && notes >= 4) return '🏆 Corredor Legendario';
    if (kills >= 5) return '⚔ Cazador de Grievers';
    if (data.sector >= 6 || mapped > 0.55) return '⭐ Corredor Veterano';
    return '🏃 Corredor de El Área';
  }
  if (kills >= 3) return '⚔ Cayó luchando';
  if (data.sector >= 5 || mapped > 0.4) return '💀 Casi lo logras — Corredor Caído';
  return '🔰 Novato del Laberinto';
}

export class UI {
  constructor(game) {
    this.game = game;
    this.el = (id) => document.getElementById(id);
    this.panels = ['panelTitle', 'panelHelp', 'panelScores', 'panelPause', 'panelEnd', 'panelMap', 'panelLore', 'panelBag', 'panelTalk'];
    this.seedMode = 'daily';
    this.lastOpts = null;
    this.toastTimer = null;

    const savedName = Store.getName();
    if (savedName && this.el('inpName')) this.el('inpName').value = savedName;

    if (window.matchMedia('(pointer: coarse)').matches) this.el('touch').classList.remove('hidden');

    this.bind();
    this.loadCfg();
    this.bindSettings();
    this.showPanel('panelTitle');

    game.on.toast = (m, d) => this.toast(m, d);
    game.on.end = (kind, data) => this.showEnd(kind, data);
    game.on.sting = () => this.sting();
    game.on.bag = () => this.openBag();
    game.on.intro = (on) => this.setIntro(on);
    game.on.introText = (t) => this.setIntroText(t);
    this.blood = new BloodFx(this.el('bloodFx'));
    game.bloodFx = this.blood;
    game.on.hurt = (n, rel) => { this.blood.hit(n, rel); if (n >= 14) this.sting(); };
    game.on.dodged = () => this.toast('💨 ¡ESQUIVADO!', 0.9);
    game.on.talk = (d) => this.openTalk(d);
    game.on.summary = (h, b, r) => this.showSummary(h, b, r);
    game.input.onPause = () => { if (!this.game.intro) this.togglePause(); };
    game.input.onToggleMap = () => { if (!this.game.intro) this.openMap(); };
  }

  /* ---------------------------------------------------------- intro (la Caja) */

  setIntro(on) {
    this.el('app').classList.toggle('intro-on', !!on);
    this.el('intro').classList.toggle('hidden', !on);
    if (!on) this.setIntroText('');
  }

  setIntroText(t) {
    const el = this.el('introText');
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.textContent = t || '';
    if (t) el.classList.add('show');
  }

  /* ---------------------------------------------------------- mochila */

  openBag() {
    if (!this.game.player || this.game.state !== 'play') return;
    this.renderBag();
    this.pauseInto('panelBag');
  }

  renderBag() {
    const g = this.game, p = g.player;
    if (!p) return;
    const cap = g.bagCapacity();
    this.el('bagTitle').textContent = p.hasBackpack ? 'MOCHILA' : 'BOLSILLOS';
    this.el('bagInfo').textContent = p.hasBackpack
      ? `${p.inv.length}/${cap} huecos · hasta 5 por hueco`
      : `${p.inv.length}/${cap} huecos — la mochila está en la casa grande del Área`;
    const W = WEAPONS;
    this.el('bagWeapons').innerHTML = p.weapons.map((w) => {
      const d = W[w] || { icon: '?', name: w };
      const on = p.weapon === w;
      return `<button type="button" class="bag-w${on ? ' on' : ''}" data-equip="${w}"><span class="ic">${d.icon}</span><span>${d.name}</span>${on ? '<em>en la mano</em>' : ''}</button>`;
    }).join('');
    const slots = [];
    for (let i = 0; i < cap; i++) {
      const s = p.inv[i];
      if (!s) { slots.push('<div class="bag-slot empty"></div>'); continue; }
      const d = ITEMS_UI[s.type] || { icon: '?', name: s.type, use: '' };
      slots.push(`<button type="button" class="bag-slot" data-use="${s.type}"><span class="ic">${d.icon}</span><span class="nm">${d.name}</span><span class="n">x${s.n}</span><span class="use">${d.use}</span></button>`);
    }
    this.el('bagGrid').innerHTML = slots.join('');
  }

  /** Pausa la partida y muestra un panel por encima (mapa, bitácora…). */
  pauseInto(panel) {
    const g = this.game;
    this._cameFrom = g.state;
    if (g.state === 'play') g.pause();
    this.showPanel(panel);
  }

  resumeFromOverlay() {
    this.game.resume();
    this.showPanel(null);
  }

  openTalk(d) {
    if (!d) return;
    this.el('talkName').textContent = d.name;
    this.el('talkLines').innerHTML = d.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('');
    this.pauseInto('panelTalk');
  }

  showSummary(head, body, rank) {
    const el = this.el('summary');
    if (!el) return;
    this.el('sumHead').textContent = head;
    this.el('sumBody').textContent = body;
    this.el('sumRank').textContent = rank ? `Rango: ${rank}` : '';
    el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._sumT);
    this._sumT = setTimeout(() => el.classList.add('hidden'), 6500);
  }

  openMap() {
    this.renderBigMap();
    this.pauseInto('panelMap');
  }

  openLore() {
    this.renderLore();
    this.pauseInto('panelLore');
  }

  renderBigMap() {
    const g = this.game, mm = g.minimap, big = this.el('mapBig');
    if (!mm || !big) return;
    const origCv = mm.cv, origCtx = mm.ctx;
    mm.cv = big; mm.ctx = big.getContext('2d');
    mm.draw(g, { labels: true, full: true });
    mm.cv = origCv; mm.ctx = origCtx;
    const pct = Math.round(mm.percentExplored() * 100);
    this.el('mapPct').textContent = `${pct}% cartografiado`;
  }

  renderLore() {
    const log = this.game.player?.loreLog || [];
    const el = this.el('loreList');
    if (!el) return;
    if (!log.length) { el.innerHTML = '<div class="tiny-note">Aún no has encontrado ninguna página. Están repartidas por los sectores y el subsuelo.</div>'; return; }
    el.innerHTML = log.map((line) => `<div class="lore-entry">${escapeHtml(line)}</div>`).join('');
  }

  sting() {
    const el = this.el('sting');
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._stingTimer);
    this._stingTimer = setTimeout(() => el.classList.remove('show'), 900);
  }

  /* ---------------------------------------------------------- paneles */

  showPanel(name) {
    if (name === 'panelTitle') { this._inRun = false; this.updateOrientation(); }
    for (const p of this.panels) this.el(p).classList.toggle('hidden', p !== name);
    this.el('menus').classList.toggle('hidden', !name);
    this.el('hud').classList.toggle('hidden', !!name);
    if (name) this.el('rotate').classList.remove('armed');
  }

  /* ---------------------------------------------------------- eventos */

  bind() {
    const g = this.game;

    for (const chip of document.querySelectorAll('#seedModes .chip')) {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#seedModes .chip').forEach((c) => c.classList.remove('on'));
        chip.classList.add('on');
        this.seedMode = chip.dataset.mode;
        this.el('inpSeed').classList.toggle('hidden', this.seedMode !== 'manual');
      });
    }

    this.el('btnStart').addEventListener('click', () => this.start('random'));
    this.el('btnHelp').addEventListener('click', () => this.showPanel('panelHelp'));
    this.el('btnScores').addEventListener('click', () => { this.renderScores('scoreList'); this.showPanel('panelScores'); });
    for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => this.showPanel('panelTitle'));
    for (const b of document.querySelectorAll('[data-resume]')) b.addEventListener('click', () => this.resumeFromOverlay());

    this.el('minimapWrap')?.addEventListener('click', () => this.openMap());
    this.el('btnLore')?.addEventListener('click', () => this.openLore());
    this.el('btnSkip')?.addEventListener('click', () => g.skipIntro(false));
    const wb = this.el('btnWeapon');
    wb?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (g.state === 'play' && !g.intro) g.cycleWeapon(); }, { passive: false });
    this.el('weaponChip')?.addEventListener('click', () => { if (g.state === 'play' && !g.intro) g.cycleWeapon(); });
    this.el('panelBag')?.addEventListener('click', (e) => {
      const use = e.target.closest('[data-use]');
      const eq = e.target.closest('[data-equip]');
      if (use) g.useItem(use.dataset.use);
      else if (eq) g.equip(eq.dataset.equip);
      else return;
      this.renderBag();
    });

    this.el('btnRefreshScores')?.addEventListener('click', () => this.renderScores('scoreList'));
    this.el('btnClearScores')?.addEventListener('click', () => { Store.clearScores(); this.renderScores('scoreList'); });

    this.el('btnSaveCfg').addEventListener('click', () => {
      const cfg = { url: this.el('inpUrl').value.trim(), key: this.el('inpKey').value.trim() };
      Store.setConfig(cfg);
      this.cfgStatus(cfg.url ? 'Guardado ✓' : 'Desconectado (ranking sólo local)');
    });
    this.el('btnTestCfg').addEventListener('click', async () => {
      const cfg = { url: this.el('inpUrl').value.trim(), key: this.el('inpKey').value.trim() };
      this.cfgStatus('Probando…');
      const top = await Store.sbTop(cfg, 3);
      this.cfgStatus(top ? `Conectado ✓ (${top.length} filas)` : 'Sin conexión o sin tablas ✗');
    });

    this.el('btnFull')?.addEventListener('click', () => this.toggleFullscreen());
    this.el('btnPause').addEventListener('click', () => this.togglePause());
    this.el('btnResume').addEventListener('click', () => { g.resume(); this.showPanel(null); });
    this.el('btnRestart').addEventListener('click', () => { this.showPanel(null); this.start('same'); });
    this.el('btnQuit').addEventListener('click', () => { g.quit(); this.showPanel('panelTitle'); });

    this.el('btnAgain').addEventListener('click', () => { this.showPanel(null); this.start('same'); });
    this.el('btnNewSeed').addEventListener('click', () => { this.showPanel(null); this.start('random'); });
    this.el('btnMenu').addEventListener('click', () => { g.quit(); this.showPanel('panelTitle'); });

    this.el('btnRotSkip')?.addEventListener('click', () => this.el('rotate').classList.remove('armed'));
    this.el('lnkHardReload')?.addEventListener('click', (e) => { e.preventDefault(); window.__hardReload?.(); });

    const reorient = () => { this.updateOrientation(); setTimeout(() => this.updateOrientation(), 350); };
    window.addEventListener('resize', reorient);
    window.addEventListener('orientationchange', reorient);
    screen.orientation?.addEventListener?.('change', reorient);
  }

  /* Móvil en vertical durante la partida → el juego se gira solo (CSS) para
     jugarse sujetando el móvil de lado, aunque el sistema no gire la pantalla. */
  updateOrientation() {
    const root = document.documentElement;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const portrait = window.innerHeight > window.innerWidth;
    const force = !!(coarse && portrait && this._inRun);
    const changed = root.classList.contains('force-land') !== force;
    root.classList.toggle('force-land', force);
    root.classList.toggle('short', force && window.innerWidth <= 480);
    if (force) this.el('rotate').classList.remove('armed');
    if (changed) {
      this.game.input?._releaseAll?.();
      this.game._resizeRenderer();
    }
  }

  bindSettings() {
    const s = Store.getSettings();
    this.el('rngSens').value = s.sens;
    this.el('sensVal').textContent = Number(s.sens).toFixed(1);
    this.el('chkInvert').checked = !!s.invertY;
    this.el('chkAssist').checked = s.assist !== false;
    this.el('rngBob').value = s.bob;
    this.el('bobVal').textContent = `${Math.round(s.bob * 100)}%`;
    this.el('chkSound').checked = s.sound !== false;

    const apply = () => {
      const st = {
        sens: parseFloat(this.el('rngSens').value),
        invertY: this.el('chkInvert').checked,
        assist: this.el('chkAssist').checked,
        bob: parseFloat(this.el('rngBob').value),
        sound: this.el('chkSound').checked,
      };
      Store.saveSettings(st);
      this.el('sensVal').textContent = st.sens.toFixed(1);
      this.el('bobVal').textContent = `${Math.round(st.bob * 100)}%`;
      this.game.applySettings(st);
    };
    ['rngSens', 'chkInvert', 'chkAssist', 'rngBob', 'chkSound'].forEach((id) => this.el(id)?.addEventListener('input', apply));
  }

  cfgStatus(t) {
    const s = this.el('cfgStatus');
    if (!s) return;
    s.textContent = t;
    clearTimeout(this._cfgTimer);
    this._cfgTimer = setTimeout(() => { if (s.textContent === t) s.textContent = ''; }, 3500);
  }

  loadCfg() {
    const cfg = Store.getConfigSaved();
    this.el('inpUrl').value = cfg.url || '';
    this.el('inpKey').value = cfg.key || '';
  }

  toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.()
          .then(() => { screen.orientation?.lock?.('landscape').catch(() => {}); })
          .catch(() => {});
      } else {
        document.exitFullscreen?.();
      }
    } catch { /* no soportado en este navegador */ }
  }

  /* ---------------------------------------------------------- partida */

  start(mode) {
    const name = (this.el('inpName').value || 'Corredor').slice(0, 16);
    Store.setName(name);
    const quality = parseFloat(this.el('selQuality').value);
    const sound = this.el('chkSound').checked;

    let seedMode, seed;
    if (mode === 'same' && this.lastOpts) {
      seedMode = this.lastOpts.seedMode; seed = this.lastOpts.seed;
    } else {
      seedMode = this.seedMode;
      seed = parseInt(this.el('inpSeed').value, 10) || 0;
    }
    const opts = { name, seedMode, seed, quality, sound, cfg: Store.getConfig() };
    this.lastOpts = opts;
    this.showPanel(null);
    this.toggleFullscreenOnStart();
    this.game.startRun(opts);
  }

  toggleFullscreenOnStart() {
    try {
      document.documentElement.requestFullscreen?.()
        .then(() => { screen.orientation?.lock?.('landscape').catch(() => {}); })
        .catch(() => {});
    } catch { /* ignorar */ }
    this._inRun = true;
    this.updateOrientation();
  }

  togglePause() {
    const g = this.game;
    if (g.state === 'play') {
      g.pause();
      this.el('pauseStats').innerHTML = `
        <div class="stat"><div class="k">TIEMPO</div><div class="v">${fmt(g.time)}</div></div>
        <div class="stat"><div class="k">SECTOR</div><div class="v">${g.maxSector}</div></div>
        <div class="stat"><div class="k">CÓDIGOS</div><div class="v">${g.player.codes}/3</div></div>
        <div class="stat"><div class="k">SEMILLA</div><div class="v">${seedLabel(g.seed)}</div></div>`;
      this.showPanel('panelPause');
    } else if (g.state === 'paused') {
      g.resume();
      this.showPanel(null);
    }
  }

  showEnd(kind, data) {
    const g = this.game, win = kind === 'win';
    this.el('endTitle').textContent = win ? '🟢 ¡HAS ESCAPADO DEL LABERINTO!' : '☠ TE HAN ATRAPADO';
    this.el('endArt').classList.toggle('win', win);
    const rank = this.el('endRank');
    if (rank) rank.textContent = runnerRank(kind, data);
    this.el('endBody').innerHTML = `
      <div class="stats">
        <div class="stat"><div class="k">CORREDOR</div><div class="v">${escapeHtml(g.runName)}</div></div>
        <div class="stat"><div class="k">TIEMPO</div><div class="v">${fmt(data.time)}</div></div>
        <div class="stat"><div class="k">SECTOR</div><div class="v">${data.sector}/8</div></div>
        <div class="stat"><div class="k">CÓDIGOS</div><div class="v">${g.player.codes}/3</div></div>
        <div class="stat"><div class="k">BITÁCORA</div><div class="v">${data.notes || 0}/8</div></div>
        <div class="stat"><div class="k">CARTOGRAFIADO</div><div class="v">${Math.round((data.mapped || 0) * 100)}%</div></div>
        <div class="stat"><div class="k">GRIEVERS ABATIDOS</div><div class="v">${data.kills || 0}</div></div>
        <div class="stat"><div class="k">DÍAS SOBREVIVIDOS</div><div class="v">${data.days || 0}</div></div>
        <div class="stat"><div class="k">RANGO</div><div class="v">${escapeHtml(data.rank || 'Novato')}</div></div>
      </div>
      ${win ? '' : `<div class="end-hook">${escapeHtml(g.player.codes >= 3 ? 'Tenías los tres códigos. La salida estaba ahí. Una vez más.' : g.player.codes > 0 ? `Te faltaban ${3 - g.player.codes} código${3 - g.player.codes > 1 ? 's' : ''}. Ahora conoces el camino.` : 'El Laberinto te ha enseñado sus reglas. La próxima vez, corre más lejos.')}</div>`}
      <div class="tiny-note">Semilla: ${seedLabel(g.seed)}${win ? '' : ' — reinténtala con «Repetir semilla»'}</div>`;
    this.renderScores('endScores');
    this.showPanel('panelEnd');
  }

  async renderScores(containerId) {
    const el = this.el(containerId);
    if (!el) return;
    const local = Store.getScores().slice(0, 10);
    let html = '';
    if (!local.length) html += '<div class="tiny-note">Sin registros locales todavía.</div>';
    local.forEach((s, i) => {
      html += `<div class="score-row"><span class="pos">${i + 1}</span><span>${escapeHtml(s.name)}</span><span class="t">${fmt(s.time)}</span><span class="d">Sect. ${s.sector || '-'}</span></div>`;
    });
    const cfg = Store.getConfig();
    if (cfg.url && cfg.key) {
      html += '<div class="tiny-note" style="margin-top:8px">ONLINE · SUPABASE</div>';
      const top = await Store.sbTop(cfg, 10);
      if (top && top.length) {
        top.forEach((s, i) => {
          html += `<div class="score-row"><span class="pos">${i + 1}</span><span>${escapeHtml(s.username || '—')}</span><span class="t">${fmt(s.escape_time_seconds)}</span><span class="d">Sect. ${s.sector_reached || '-'}</span></div>`;
        });
      } else {
        html += '<div class="tiny-note">Sin datos online todavía.</div>';
      }
    }
    el.innerHTML = html;
  }

  /* ---------------------------------------------------------- toast */

  toast(msg, dur = 2) {
    const t = this.el('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), dur * 1000);
  }
}
