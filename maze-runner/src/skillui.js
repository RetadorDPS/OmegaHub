/* =============================================================
   Maze Runner — Progresión, habilidades y ranuras (7B; sin clases desde la M12)

   · HUD: 4 ranuras (#skillSlots) con icono, coste, recarga (sector que
     se vacía), disponible/no disponible y efecto activo. Toque = usar
     (multitáctil: cada botón es su propio puntero, como SALTAR o
     ESQUIVA); mantener ≈0,5 s = abrir el panel. Teclas 4–7, panel P.
   · Panel (#panelSkills): habilidades por ramas (Armas y Arco, que se
     aprenden practicando; Cuerpo, con puntos al llegar al nivel; y
     Misterios, que no se ven hasta descubrirlos), atributos con su efecto
     medible y las cifras finales (nivel + equipo + atributos + dominio) y
     el dominio de cada familia de armas (también el escudo).
   ============================================================= */

import { SKILL_DEFS, ATTRS, ATTR_IDS, PROG, attrEff, maxRankOf, MASTERY_FAMILIES, RAMAS, WEAPON_GROUPS, autoLearned } from './data/classes.js';
import * as K from './classes.js';
import { implemented, slotInfo } from './skills.js';
import { cdFrac } from './combatkit.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------------------------------------------------- iconos (24×24, trazo) */
const P = {
  smash: 'M5 19l7-7M12 12l3-8 4 4-8 3M4 20l2-2M14 17l3 3M17 14l3 3',
  dash: 'M3 12h11M9 7l5 5-5 5M16 6c2 2 3 4 3 6s-1 4-3 6M19 8c1 1 2 3 2 4',
  spin: 'M12 4a8 8 0 1 1-7.4 5M4.6 4.5V9H9M12 9v6M9 12h6',
  crack: 'M12 3l-2 6 4 2-3 5 2 5M5 8l4 1M19 9l-4 2M6 16l4-1M18 16l-4-1',
  riposte: 'M5 19L15 9M15 9l1-4 4-1-1 4-4 1M19 19L9 9M9 9L8 5 4 4l1 4 4 1',
  stun: 'M12 21a5 5 0 0 0 5-5c0-3-2-4-5-8-3 4-5 5-5 8a5 5 0 0 0 5 5zM5 5l1.5 1.5M19 5l-1.5 1.5M12 2v2',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M12 7v10M8 11h8',
  breath: 'M4 12c3-4 6 4 9 0s5-4 7 0M4 17c3-4 6 4 9 0s5-4 7 0M4 7c3-4 6 4 9 0s5-4 7 0',
  fist: 'M7 11V7a2 2 0 0 1 4 0v4M11 10V6a2 2 0 0 1 4 0v5M15 10a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7H11a6 6 0 0 1-6-6v-3a2 2 0 0 1 4 0',
  aim: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  heavyshot: 'M3 21L19 5M19 5l-5 0M19 5v5M6 18l-3-1M6 18l1 3M11 13l4 4',
  rapid: 'M3 8h12M12 5l3 3-3 3M3 16h12M12 13l3 3-3 3M18 8h3M18 16h3',
  multi: 'M4 20L18 6M4 20l16-8M4 20l8-16M15 6h3v3M18 12h2v2M11 4h2v2',
  pierce: 'M2 12h20M18 8l4 4-4 4M8 6v12M13 7v10',
  weaken: 'M4 20L16 8M16 8l1-4 3 3-4 1M7 9a3 3 0 1 0 0 .1M15 17a2 2 0 1 0 0 .1',
  lure: 'M4 20L14 10M14 10l2-5 3 3-5 2M17 14a4 4 0 0 1 3 3M18 11a7 7 0 0 1 4 6',
  leap: 'M5 19c2-8 6-12 14-14M15 5h4v4M5 19l-2 0M5 19v-2',
  run: 'M13 4a2 2 0 1 1 0 .1M7 21l3-6 3 2v5M10 15l1-6 4 3 3-1M6 11l3-2',
  orb: 'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM12 9a3 3 0 1 1 0 6M4 4l2 2M20 4l-2 2',
  fire: 'M12 21c4 0 7-3 7-7 0-4-3-6-4-10-2 3-3 4-4 4 0-2-1-3-2-4-2 4-4 6-4 10 0 4 3 7 7 7zM12 21c-2 0-3-1.5-3-3.5S11 14 12 12c1 2 3 3.5 3 5.5S14 21 12 21z',
  zap: 'M13 2L5 13h6l-2 9 8-11h-6z',
  ice: 'M12 2v20M4 7l16 10M4 17L20 7M9 4l3 3 3-3M9 20l3-3 3 3',
  barrier: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  wave: 'M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 6a6 6 0 0 1 6 6M6 12a6 6 0 0 1 6-6M12 2a10 10 0 0 1 10 10M2 12A10 10 0 0 1 12 2',
  circle: 'M3 15c0-2 4-4 9-4s9 2 9 4-4 4-9 4-9-2-9-4zM12 11V4M9 6l3-2 3 2',
  slow: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v4l3 2M4 4l2 2',
  taunt: 'M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  rage: 'M5 20l3-7-3-4 5 1 2-6 2 6 5-1-3 4 3 7-7-3z',
  flurry: 'M4 20l6-6M8 20l6-6M12 20l6-6M14 6l4-2-2 4M10 4l4-1',
  snipe: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM5 5l3 3M19 19l-3-3',
  trap: 'M4 16h16M6 16l2-6 2 6M10 16l2-6 2 6M14 16l2-6 2 6M8 20h8',
  kick: 'M6 4a2 2 0 1 1 0 .1M7 8l2 6-3 6M9 14l7-2 5 1M9 9l4 1',
  firewall: 'M3 20h18M5 20c0-3 2-4 2-7 1 2 2 2 2 4M10 20c0-4 2-5 2-9 1 3 3 4 3 6M16 20c0-3 2-4 2-6 1 2 1 3 1 6',
  freeze: 'M12 2v20M3 12h18M5 5l14 14M19 5L5 19',
  surge: 'M12 2l2 6h6l-5 4 2 7-5-4-5 4 2-7-5-4h6z',
  heart: 'M12 20l-7-7a4.5 4.5 0 0 1 7-5.6A4.5 4.5 0 0 1 19 13z',
  bolt: 'M13 2L6 13h5l-1 9 7-11h-5z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  target: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 11v2',
  feather: 'M20 4c-8 0-14 6-14 14v2M6 18l8-8M10 18h6M13 14h5',
  sword: 'M14 4h6v6L9 21l-6-6zM5 13l6 6M3 21l3-3',
  bow: 'M6 3c8 2 12 8 12 18M6 3v18M6 21c8-2 12-8 12-18M3 12h16M16 9l3 3-3 3',
  staff: 'M7 21L17 7M17 7a3 3 0 1 1 3-3M14 4l1 2M20 10l-2-1',
  plus: 'M12 5v14M5 12h14',
};
export function svg(name, cls = 'skico') {
  const d = P[name] || P.orb;
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

/* ---------------------------------------------------------- UI */

const RAMA_COL = { cuerpo: '#d8794a', arco: '#7fb85a', fisica: '#e8c25a', misterio: '#8fb8ff' };
const RAMA_IDS = ['cuerpo', 'arco', 'fisica', 'misterio'];

export class SkillUI {
  constructor(ui) {
    this.ui = ui; this.game = ui.game;
    this.tab = 'tree'; this.rama = 'cuerpo'; this.sel = null; this.zoom = 1;
    this.slotsEl = document.getElementById('skillSlots');
    this.body = document.getElementById('skBody');
  }

  boot() {
    const g = this.game;
    g.on.skills = () => this.open();
    document.getElementById('skTabs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sktab]'); if (!b) return;
      this.tab = b.dataset.sktab; this.render();
    });
    this.body?.addEventListener('click', (e) => this._click(e));
    document.getElementById('btnPauseSkills')?.addEventListener('click', () => this.open());
    document.getElementById('btnBagSkills')?.addEventListener('click', () => this.open());
    this._bindSlots();
  }

  /* ---------------------------------------------------------- HUD */

  _bindSlots() {
    const el = this.slotsEl; if (!el) return;
    el.innerHTML = Array.from({ length: PROG.slots }, (_, i) => `<button type="button" class="skill empty" data-sk="${i}" aria-label="Habilidad ${i + 1}"><span class="sk-ic"></span><span class="sk-cd"></span><b class="sk-cost"></b><i class="sk-key">${i + 4}</i></button>`).join('')
      + `<button type="button" class="skill skmenu" data-skmenu="1" aria-label="Habilidades y atributos">${svg('plus')}</button>`;
    for (const b of el.querySelectorAll('[data-sk]')) {
      const i = +b.dataset.sk;
      let timer = 0, pid = null, long = false;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        pid = e.pointerId; long = false; b.classList.add('pressed');
        try { b.setPointerCapture?.(e.pointerId); } catch { /* ignorar */ }
        clearTimeout(timer);
        timer = setTimeout(() => { long = true; b.classList.remove('pressed'); this.open(); }, 560);
      }, { passive: false });
      const end = (e, fire) => {
        if (pid === null || (e && e.pointerId !== pid)) return;
        pid = null; clearTimeout(timer); b.classList.remove('pressed');
        if (fire && !long) this.game.input.press['skill' + i] = true;
      };
      b.addEventListener('pointerup', (e) => end(e, true));
      b.addEventListener('pointercancel', (e) => end(e, false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    el.querySelector('[data-skmenu]')?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.open(); }, { passive: false });
    this._slotEls = [...el.querySelectorAll('[data-sk]')];
    this._menuEl = el.querySelector('[data-skmenu]');
  }

  /** Cada ~0,1 s desde el HUD: icono, coste, recarga y estado de cada ranura. */
  updateHud() {
    const g = this.game, p = g.player, c = p?.cls;
    if (!this._slotEls) return;
    const show = !!c;
    this.slotsEl.classList.toggle('off', !show);
    if (!show) return;
    for (let i = 0; i < this._slotEls.length; i++) {
      const b = this._slotEls[i], info = slotInfo(g, i);
      const id = info?.id || null;
      if (b._id !== id) {
        b._id = id;
        b.classList.toggle('empty', !id);
        b.querySelector('.sk-ic').innerHTML = id ? svg(info.def.icon) : '';
        b.style.setProperty('--cc', id ? RAMA_COL[info.def.rama] || '#e8a33c' : '#777');
        b.title = id ? `${info.def.name} (${i + 4})` : 'Ranura libre: asigna una habilidad en el panel (P)';
      }
      if (!id) continue;
      const fr = cdFrac(p, id);
      const key = `${Math.round(fr * 40)}|${info.block || ''}|${info.active ? 1 : 0}|${info.cost.mana || info.cost.stam}`;
      if (b._k === key) continue;
      b._k = key;
      b.style.setProperty('--cd', fr.toFixed(3));
      b.classList.toggle('cooling', fr > 0);
      b.classList.toggle('blocked', !!info.block && info.block !== 'recarga');
      b.classList.toggle('active', !!info.active);
      const cost = info.cost.mana ? `${Math.round(info.cost.mana)}` : info.cost.stam ? `${Math.round(info.cost.stam)}` : '';
      const ce = b.querySelector('.sk-cost');
      ce.textContent = cost; ce.className = 'sk-cost' + (info.cost.mana ? ' mana' : '');
    }
    const pts = (c.sp || 0) + (c.ap || 0) > 0;
    this._menuEl?.classList.toggle('glow', !!pts);
  }

  /* ---------------------------------------------------------- panel */

  open() {
    const g = this.game;
    if (!g.player || (g.state !== 'play' && g.state !== 'paused')) return;
    K.ensureCls(g.player);
    if (this.sel && !K.visibleTo(g.player, SKILL_DEFS[this.sel] || {})) this.sel = null;
    this.render();
    this.ui.pauseInto('panelSkills');
  }

  render() {
    const g = this.game, p = g.player, c = K.ensureCls(p);
    const head = document.getElementById('skHead');
    for (const b of document.querySelectorAll('#skTabs [data-sktab]')) b.classList.toggle('on', b.dataset.sktab === this.tab);
    const name = p.charName || g.runName || 'Corredor';
    head.innerHTML = `<div class="sk-hd"><div><b>${esc(name)}</b><span>Nivel ${p.level || 1}${c.ecos ? ` · ✧ ${c.ecos} eco${c.ecos === 1 ? '' : 's'}` : ''}</span></div>
      <div class="sk-pts"><span class="${c.sp ? 'hot' : ''}">✦ ${c.sp} punto${c.sp === 1 ? '' : 's'} de habilidad</span><span class="${c.ap ? 'hot' : ''}">◆ ${c.ap} de atributo</span></div></div>`;
    this.body.innerHTML = this.tab === 'attrs' ? this._attrs() : this.tab === 'mastery' ? this._mastery() : this._tree();
    if (this.tab === 'tree') this._bindTree();
  }

  _ramaTabs() {
    const p = this.game.player;
    return `<div class="sk-ramas" role="tablist">${RAMA_IDS.map((r) => {
      const n = Object.values(SKILL_DEFS).filter((d) => d.rama === r && K.rankOf(p, d.id) > 0).length;
      return `<button type="button" data-rama="${r}" class="${this.rama === r ? 'on' : ''}" style="--cc:${RAMA_COL[r]}">${svg(RAMAS[r].icon)}<b>${esc(RAMAS[r].name)}</b>${n ? `<small>${n}</small>` : ''}</button>`;
    }).join('')}</div>`;
  }

  _tree() {
    const g = this.game, p = g.player, c = p.cls, rama = this.rama;
    const defs = Object.values(SKILL_DEFS).filter((d) => d.rama === rama && (d.kind === 'passive' || implemented(d.id)));
    const node = (d) => {
      const r = c.skills[d.id] || 0, mx = maxRankOf(d), why = K.learnBlock(p, d.id);
      const st = r ? (r >= mx ? 'max' : 'got') : why && why !== 'sin puntos' ? 'locked' : 'open';
      return `<button type="button" class="sk-node ${st}${d.kind === 'passive' ? ' pas' : ''}${this.sel === d.id ? ' sel' : ''}${!why ? ' can' : ''}" data-node="${d.id}" style="--cc:${RAMA_COL[rama]}">
        ${svg(d.icon)}<b>${esc(d.name)}</b><i class="pips">${Array.from({ length: mx }, (_, k) => `<u class="${k < r ? 'on' : ''}"></u>`).join('')}</i>${c.slots.includes(d.id) ? `<em>${c.slots.indexOf(d.id) + 1}</em>` : ''}</button>`;
    };
    const hidden = (n) => `<button type="button" class="sk-node locked mystery" data-mystery="1">${svg('eye')}<b>???</b><i class="pips"></i></button>`.repeat(n);
    let h = this._ramaTabs() + `<p class="tiny-note sk-rama-txt">${esc(RAMAS[rama].desc)}</p>
      <div class="sk-zoom"><button type="button" data-zoom="-1" aria-label="Alejar">−</button><button type="button" data-zoom="1" aria-label="Acercar">+</button></div>
      <div class="sk-tree" id="skTree"><div class="sk-tree-in" style="--z:${this.zoom}">`;
    if (rama === 'misterio') {
      const tiers = [...new Set(defs.map((d) => d.req.eco))].sort((a, b) => a - b);
      for (const e of tiers) {
        const list = defs.filter((d) => d.req.eco === e), vis = list.filter((d) => K.visibleTo(p, d));
        h += `<div class="sk-tier"><span class="sk-lv">${vis.length ? `✧ ${e}` : '✧ ?'}</span>${vis.map(node).join('')}${hidden(list.length - vis.length)}</div>`;
      }
    } else if (rama === 'fisica') {
      const tiers = [...new Set(defs.map((d) => d.req.lvl))].sort((a, b) => a - b);
      for (const L of tiers) h += `<div class="sk-tier"><span class="sk-lv">Nv ${L}</span>${defs.filter((d) => d.req.lvl === L).map(node).join('')}</div>`;
    } else {
      const groups = [...new Set(defs.map((d) => d.req.dom))];
      for (const G of groups) {
        const gr = K.groupGrade(p, G);
        h += `<div class="sk-tier"><span class="sk-lv" title="Grado de dominio">${esc(WEAPON_GROUPS[G].name)} · ${gr}</span>${defs.filter((d) => d.req.dom === G).sort((a, b) => a.req.g - b.req.g).map(node).join('')}</div>`;
      }
    }
    h += '</div></div>';
    h += `<div class="sk-detail" id="skDetail">${this._detail()}</div>`;
    return h;
  }

  _detail() {
    const g = this.game, p = g.player, c = p.cls;
    if (this._mys) return `<h4>${svg('eye')} ???</h4><p>Algo que todavía no entiendes. Dicen que el Laberinto deja <b>ecos</b> en quien lo recorre: noches superadas, códigos, inscripciones antiguas, pasajes secretos, guardianes caídos…</p>`;
    const d = SKILL_DEFS[this.sel];
    if (!d) return `<p class="tiny-note">Toca una habilidad para ver qué hace, cuánto cuesta y cómo se aprende. Las de <b>Armas</b> y <b>Arco</b> se aprenden solas practicando con criaturas de verdad; las de <b>Cuerpo</b>, con puntos; los <b>Misterios</b>, al descubrirlos.</p>`;
    const r = c.skills[d.id] || 0, mx = maxRankOf(d), why = K.learnBlock(p, d.id);
    const res = d.cost?.mana ? `✧ ${d.cost.mana} de eco` : d.cost?.stam ? `⚡ ${d.cost.stam} de aguante` : 'sin coste';
    const cost = d.kind === 'active' ? [res, `⟳ ${(d.r?.[Math.max(0, r - 1)]?.cd ?? d.cd)} s`, d.range ? `↔ ${d.range} m` : '', d.need === 'bow' ? 'con arco' : d.need === 'melee' ? 'con arma cuerpo a cuerpo' : ''].filter(Boolean).join(' · ') : 'Pasiva (siempre activa)';
    const rankReq = (k) => {
      const parts = [];
      if (k > 0) parts.push(`nivel ${(d.lvl || 1) + PROG.rankLevel[k]}`);
      if (d.req.dom && k > 0) parts.push(`grado ${d.req.g + k}`);
      return parts.length ? ` <small>(${parts.join(', ')})</small>` : '';
    };
    const ranks = d.ranks.map((t, k) => `<li class="${k < r ? 'on' : k === r ? 'next' : ''}"><b>${k + 1}</b> ${esc(t)}${rankReq(k)}</li>`).join('');
    const how = !r ? (autoLearned(d) ? `Se aprende sola: ${esc(K.reqText(d))}.` : `Se aprende con 1 punto desde el ${esc(K.reqText(d))}.`) : '';
    let act = '';
    if (!why) act += `<button type="button" class="primary" data-learn="${d.id}">${r ? `Mejorar a rango ${r + 1}` : 'Aprender'} (1 ✦)</button>`;
    else if (r < mx) act += `<span class="miss">${why === 'sin puntos' ? 'Sin puntos: sube de nivel' : `Requiere ${esc(why)}`}</span>`;
    if (r && d.kind === 'active') {
      const lock = K.inCombat(g);
      act += `<div class="sk-slotpick"><span>Ranura:</span>${c.slots.map((s, i) => `<button type="button" data-slot="${i}" class="${s === d.id ? 'on' : ''}"${lock ? ' disabled' : ''}>${i + 1}${s && s !== d.id ? `<small>${esc(SKILL_DEFS[s]?.name.split(' ')[0])}</small>` : ''}</button>`).join('')}${c.slots.includes(d.id) ? `<button type="button" data-unslot="${d.id}"${lock ? ' disabled' : ''}>Quitar</button>` : ''}${lock ? '<span class="miss">No en pleno combate</span>' : ''}</div>`;
    }
    return `<h4>${svg(d.icon)} ${esc(d.name)} <small>${r ? `rango ${r}/${mx}` : esc(RAMAS[d.rama].name)}</small></h4><p>${esc(d.desc)}</p><p class="tiny-note">${cost}${d.vfx ? ` · se ve: ${esc(d.vfx)}` : ''}${how ? ` · ${how}` : ''}</p><ol class="sk-ranks">${ranks}</ol><div class="row wrap">${act}</div>`;
  }

  _attrs() {
    const g = this.game, p = g.player, c = p.cls, F = K.finalStats(g);
    const rows = ATTR_IDS.map((k) => {
      const A = ATTRS[k], v = c.attrs[k], e = attrEff(v);
      const eff = A.per.map(([key, per, lb, type]) => {
        const val = per * e;
        if (key === 'mana' && !(c.ecos > 0)) return null;
        return type === 'flat' ? `+${Math.round(val * 10) / 10} ${lb}` : type === 'add' ? `+${Math.round(val * 1000) / 10} % ${lb}` : `${val >= 0 ? '+' : '−'}${Math.abs(Math.round(val * 1000) / 10)} % ${lb}`;
      }).filter(Boolean).join(' · ');
      return `<div class="sk-attr"><span class="sk-ab">${svg(A.icon)}<b>${A.short}</b><i>${v}</i></span><span class="sk-ad"><b>${esc(A.name)}</b> ${esc(A.desc)}<small>${eff}${v > 20 ? ' (rinde la mitad por encima de 20)' : ''}</small></span>${c.ap > 0 ? `<button type="button" data-attr="${k}" aria-label="Subir ${A.name}">+</button>` : ''}</div>`;
    }).join('');
    const pc = (n) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)} %`;
    const fin = `<div class="sk-final"><h4>Cifras finales <small>(nivel + equipo + atributos + dominio)</small></h4>
      <div class="sk-grid">
        <span>Vida máxima</span><b>${F.maxHealth}</b><span>Aguante máximo</span><b>${F.maxStamina}</b>
        ${F.maxMana ? `<span>Eco máximo</span><b>${F.maxMana}</b>` : ''}
        <span>Daño cuerpo a cuerpo</span><b>${pc(F.dmg)}</b><span>Daño con arco</span><b>${pc(F.bowDmg)}</b>
        ${F.maxMana ? `<span>Poder de los misterios</span><b>${pc(F.spell)}</b>` : ''}
        <span>Velocidad de golpe</span><b>${pc(F.atkSpeed)}</b><span>Velocidad de tensado</span><b>${pc(F.drawSpeed)}</b>
        <span>Velocidad de movimiento</span><b>${pc(F.moveSpeed)}</b><span>Carga sin penalización</span><b>${F.kg} / ${Math.round(F.carry * 10) / 10} kg</b>
        <span>Crítico extra</span><b>+${F.crit} %</b><span>Daño recibido</span><b>${pc(F.taken)}</b>
        <span>Armadura (equipo)</span><b>−${F.armor} %</b><span>Coste de esquivar / bloquear</span><b>${pc(F.dodgeCost)} / ${pc(F.guardCost)}</b>
      </div></div>`;
    return `<p class="tiny-note">Cada nivel da 1 punto de atributo, para repartir como quieras: ningún reparto es para siempre obligatorio, cualquier arma sirve a cualquiera. Los efectos bajan a la mitad por encima de 20 puntos (tope en 50).</p>${rows}${fin}`;
  }

  _mastery() {
    const p = this.game.player, c = p.cls;
    const fams = Object.keys(MASTERY_FAMILIES).filter((f) => (c.mastery[f] || 0) > 0);
    const cur = K.familyKey(p);
    const M0 = PROG.mastery.perGrade;
    const rows = (fams.length ? fams : [cur]).map((f) => {
      const M = K.masteryInfo(p, f), k = M.next ? (M.xp - M.prev) / (M.next - M.prev) : 1;
      const eff = f === 'escudo' ? `+${Math.round(M.grade * M0.guard * 1000) / 10} % de bloqueo · −${Math.round(M.grade * M0.guard * 1000) / 10} % de aguante al bloquear`
        : `+${Math.round(M.grade * M0.dmg * 1000) / 10} % de daño · +${Math.round(M.grade * M0.speed * 1000) / 10} % de velocidad`;
      return `<div class="sk-mast${f === cur ? ' cur' : ''}"><b>${esc(M.name)}</b><span>grado ${M.grade}</span><i><u style="width:${Math.round(k * 100)}%"></u></i><small>${eff}</small></div>`;
    }).join('');
    return `<p class="tiny-note">El dominio sube golpeando, abatiendo y parando (con escudo) a criaturas de verdad, unas pocas veces por criatura: no se puede exprimir a una sola, ni a un muñeco ni a un objeto. Cada grado da un bonus moderado y abre técnicas nuevas de ese tipo de arma (pestaña Habilidades). Lo aprendido no se pierde al cambiar de arma.</p>${rows}`;
  }

  _bindTree() {
    const tree = document.getElementById('skTree'); if (!tree) return;
    // pellizcar para acercar (dos dedos); arrastrar lo hace el desplazamiento nativo
    const pts = new Map();
    let d0 = 0, z0 = this.zoom;
    tree.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); z0 = this.zoom; } });
    tree.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
      if (pts.size === 2 && d0 > 0) { const [a, b] = [...pts.values()]; this._setZoom(z0 * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / d0); }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
    tree.addEventListener('pointerup', up); tree.addEventListener('pointercancel', up);
    tree.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); this._setZoom(this.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); }, { passive: false });
  }
  _setZoom(z) {
    this.zoom = Math.max(0.6, Math.min(1.6, z));
    document.querySelector('#skTree .sk-tree-in')?.style.setProperty('--z', this.zoom.toFixed(2));
  }

  _click(e) {
    const g = this.game, b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.rama) { this.rama = b.dataset.rama; this.sel = null; this._mys = false; this.render(); return; }
    if (b.dataset.zoom) { this._setZoom(this.zoom * (b.dataset.zoom > 0 ? 1.15 : 0.87)); return; }
    if (b.dataset.mystery) { this._mys = true; this.sel = null; this.render(); return; }
    if (b.dataset.node) { this.sel = b.dataset.node; this._mys = false; this.render(); return; }
    if (b.dataset.learn) { if (K.learn(g, b.dataset.learn)) g.audio.levelUp?.(); this.render(); return; }
    if (b.dataset.attr) { if (K.spendAttr(g, b.dataset.attr)) g.audio.click?.(); this.render(); return; }
    if (b.dataset.slot) { K.setSlot(g, +b.dataset.slot, this.sel); this.render(); return; }
    if (b.dataset.unslot) { const i = g.player.cls.slots.indexOf(b.dataset.unslot); if (i >= 0) K.setSlot(g, i, null); this.render(); }
  }
}
