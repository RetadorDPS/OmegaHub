/* =============================================================
   Misión 6B-1 — Controles táctiles: iconos, menú «más» y contexto.

   - Todos los iconos de #touch salen de src/icons.js (atributo
     data-ico): una sola familia vectorial, nada de emojis.
   - Menú «más»: las acciones secundarias (bengala, farol, mirar atrás,
     agacharse, piedra, tiza, tipo de flecha, mapa, mochila, escuadra y
     controles) en una hoja compacta junto al botón; se cierra al elegir
     o al tocar fuera. Sus toques nunca llegan al juego.
   - Contexto: #touch recibe clases según lo que hace el corredor
     (ctx-bow, ctx-climb, ctx-rest, ctx-use, ctx-dark, ctx-combat), y la
     hoja de estilos atenúa lo que no sirve en ese momento o resalta lo
     que sí (USAR cuando hay algo que usar, ESQUIVA en combate…).
   ============================================================= */

import { icon } from './icons.js';
import { handsBusy } from './moveset.js';

/** Rellena los iconos de un contenedor (elementos con data-ico). */
export function fillIcons(root = document) {
  for (const el of root.querySelectorAll('[data-ico]')) {
    const n = el.dataset.ico;
    if (el._ico === n) continue;
    el._ico = n; el.innerHTML = icon(n);
  }
}

/** Pone un icono en un elemento (si cambia). */
export function setIcon(el, name) {
  if (!el || el._ico === name) return;
  el._ico = name; el.dataset.ico = name; el.innerHTML = icon(name);
}

/** Icono del arma equipada. */
export function weaponIcon(w) {
  return w === 'bow' ? 'bow' : w === 'spear' ? 'spear' : w === 'machete' ? 'sword' : 'fist';
}

export class TouchUI {
  constructor(game) {
    this.game = game;
    this.touch = document.getElementById('touch');
    this.menu = document.getElementById('moreMenu');
    this.btn = document.getElementById('btnMore');
    this.ctx = '';
    fillIcons(this.touch || document);
    this._bind();
  }

  _bind() {
    const b = this.btn, m = this.menu, inp = this.game.input;
    if (!b || !m) return;
    const stop = (e) => { e.stopPropagation(); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (inp.editing) return;
      this.toggle();
    }, { passive: false });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove']) m.addEventListener(ev, stop, { passive: true });
    m.addEventListener('click', (e) => {
      const it = e.target.closest('[data-more]');
      if (!it) return;
      e.preventDefault();
      this.toggle(false);
      this.run(it.dataset.more);
    });
    // tocar fuera (en el juego) lo cierra sin hacer nada más
    window.addEventListener('pointerdown', (e) => {
      if (m.classList.contains('hidden')) return;
      if (e.target.closest?.('#moreMenu, #btnMore')) return;
      this.toggle(false);
    }, true);
  }

  toggle(on = this.menu.classList.contains('hidden')) {
    if (!this.menu) return;
    if (on && (this.game.state !== 'play' || this.game.input.editing)) on = false;
    this.menu.classList.toggle('hidden', !on);
    this.btn?.classList.toggle('on', on);
    if (on) this._refresh();
  }

  /** Lo que se puede hacer ahora (cantidades, disponibles). */
  _refresh() {
    const g = this.game, p = g.player, m = this.menu;
    const n = m.querySelector('#moreFlareN');
    if (n) n.textContent = p ? String(p.flares | 0) : '';
    const dis = {
      flare: !p || p.flares <= 0,
      chalk: !p || !(p.chalk > 0),
      arrowNext: !p || p.weapon !== 'bow',
      squad: !g.squad?.active && !(g.squad?.normal && g.crew && (g.crew.list.length > 0 || g.crew.canRecruitHere())),
    };
    for (const it of m.querySelectorAll('[data-more]')) it.classList.toggle('off', !!dis[it.dataset.more]);
    m.querySelector('[data-more="crouch"]')?.classList.toggle('on', !!p?.crouch);
    m.querySelector('[data-more="lamp"]')?.classList.toggle('on', !!p?.lampOn);
  }

  run(k) {
    const g = this.game, inp = g.input, ui = g.ui;
    if (g.state !== 'play') return;
    switch (k) {
      case 'map': inp.onToggleMap?.(); return;
      case 'squad': {
        const su = ui?.squadUi;
        if (g.squad?.active) su?.toggle(true); else su?.openCrew();
        return;
      }
      case 'craft': ui?.craft?.open(); return;
      case 'ctl': g.pause(); ui?.ctl?.open('panelPause'); return;
      default: inp.press[k] = true;
    }
  }

  /** Clases de contexto (lo llama el juego ~5 veces por segundo). */
  update() {
    const t = this.touch, g = this.game, p = g.player;
    if (!t || !p) return;
    const lit = (p.flashOn || p.lampOn) && p.battery > 0;
    const near = g.hudEl?.interactHint && !g.hudEl.interactHint.classList.contains('hidden');
    const threat = (g.director?.threat ?? 0) > 0.35 || !!g.grievers?.some?.((r) => !r.dead && r.state === 'chase' && r.floor === p.floor);
    const c = [
      p.weapon === 'bow' ? 'ctx-bow' : '',
      handsBusy(p) ? 'ctx-climb' : '',
      p.resting ? 'ctx-rest' : '',
      near ? 'ctx-use' : '',
      g.isNight && !lit ? 'ctx-dark' : '',
      threat ? 'ctx-combat' : '',
      p.crouch ? 'ctx-crouch' : '',
    ].filter(Boolean).join(' ');
    if (c === this.ctx) return;
    for (const k of this.ctx.split(' ')) if (k) t.classList.remove(k);
    for (const k of c.split(' ')) if (k) t.classList.add(k);
    this.ctx = c;
    if (!this.menu.classList.contains('hidden')) this._refresh();
  }
}
