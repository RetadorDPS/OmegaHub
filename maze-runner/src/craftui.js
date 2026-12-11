/* =============================================================
   Maze Runner — Panel de fabricación y herrería (M6B-2 §26–30)

   Cuatro pestañas compactas sobre src/crafting.js:
     Fabricar  recetas por estación, con lo que tienes y lo que falta
     Reparar   cada pieza con su desgaste y el precio (hoguera ≤ 60 %, forja 100 %)
     Mejorar   +1…+5 según la rareza, con el resultado previsto
     Fusionar  dos piezas iguales → una de la rareza siguiente (con confirmación)
   La estación disponible sale de dónde estás (src/crafting.stationsHere).
   ============================================================= */

import * as C from './crafting.js';
import { STATIONS, STATION_ORDER } from './data/recipes.js';
import { ensureGear, defOf } from './inventory.js';
import { RARITIES } from './data/items.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const costTxt = (o) => [...Object.entries(o.mats || {}).filter(([, n]) => n > 0).map(([id, n]) => { const m = C.matInfo(id); return `${m.icon}${n}`; }),
  ...Object.entries(o.items || {}).map(([id, n]) => `${n} ${id === 'flare' ? '🎇' : id}`), ...Object.entries(o.ammo || {}).map(([, n]) => `➶${n}`),
  ...(o.coins ? [`⚙${o.coins}`] : [])].join(' ');
const missTxt = (l) => l.map((m) => `<span class="miss">${m.icon}${m.need - m.have} ${esc(m.name)}</span>`).join(' ');

export class CraftUI {
  constructor(ui) {
    this.ui = ui; this.game = ui.game;
    this.tab = 'make'; this.sel = null; this.confirm = null;
    const body = document.getElementById('craftBody');
    body?.addEventListener('click', (e) => this._click(e));
    document.getElementById('craftTabs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ctab]'); if (!b) return;
      this.tab = b.dataset.ctab; this.sel = null; this.confirm = null; this.render();
    });
    document.getElementById('btnCraft')?.addEventListener('click', () => this.open());
  }

  open(tab) {
    if (tab) this.tab = tab;
    this.sel = null; this.confirm = null;
    this.render();
    this.ui.pauseInto('panelCraft');
  }

  _toast(r) { this.game.toast?.(r.msg, r.ok ? 2.4 : 2); }

  render() {
    const g = this.game, p = g.player, st = C.stationsHere(g);
    for (const b of document.querySelectorAll('#craftTabs [data-ctab]')) b.classList.toggle('on', b.dataset.ctab === this.tab);
    const info = document.getElementById('craftInfo');
    if (info) info.innerHTML = `Estás en: ${STATION_ORDER.filter((k) => k === 'portatil' || st[k]).map((k) => `${STATIONS[k].icon} ${esc(k === 'portatil' ? STATIONS[k].name : st[k].name)}`).join(' · ')}`
      + (st.forja ? '' : ' <span class="tiny-note">· forja: en el Área o en un yunque del Laberinto</span>') + (st.banco ? '' : ' <span class="tiny-note">· banco: junto a una hoguera</span>');
    const body = document.getElementById('craftBody'); if (!body) return;
    body.innerHTML = this.tab === 'make' ? this._make(st) : this.tab === 'repair' ? this._repair(st) : this.tab === 'upgrade' ? this._upgrade(st) : this._fusion(st);
    void p;
  }

  _make() {
    const list = C.recipeList(this.game), h = [];
    for (const k of STATION_ORDER) {
      const rows = list.filter((x) => x.r.station === k);
      if (!rows.length) continue;
      h.push(`<h3 class="bag-h">${STATIONS[k].icon} ${esc(STATIONS[k].name)}</h3><ul class="craft-list">`);
      for (const { r, s } of rows.sort((a, b) => (b.s.ok - a.s.ok))) {
        h.push(`<li class="${s.ok ? 'ok' : 'no'}"><span class="ci">${r.icon}</span><div><b>${esc(r.name)}</b><small>${esc(r.desc)}</small>
          <small class="cost">${costTxt(r)}${s.missing.length ? ` · falta ${missTxt(s.missing)}` : ''}${s.reasons.length ? ` · <span class="miss">${esc(s.reasons.join(' · '))}</span>` : ''}</small></div>
          <button type="button" class="mini ${s.ok ? 'primary' : ''}" data-craft="${r.id}" ${s.ok ? '' : 'disabled'}>Hacer</button></li>`);
      }
      h.push('</ul>');
    }
    return h.join('') || '<p class="tiny-note">Nada que fabricar todavía.</p>';
  }

  _pieces() {
    const G = ensureGear(this.game.player);
    return [...Object.entries(G.on).filter(([, i]) => i).map(([, i]) => ({ i, on: true })), ...G.bag.map((i) => ({ i, on: false }))];
  }
  _name(i) { const R = RARITIES[i.rar] || {}; return `<b style="color:${R.color || '#eee'}">${esc(defOf(i.def)?.name || i.def)}${i.upg ? ` +${i.upg}` : ''}</b>`; }

  _repair(st) {
    const h = ['<ul class="craft-list">'];
    for (const { i, on } of this._pieces()) {
      if (!(i.durMax > 0)) continue;
      const pct = Math.round(100 * i.dur / i.durMax);
      const q = C.repairQuote(this.game, i.uid, st);
      h.push(`<li class="${q?.ok ? 'ok' : 'no'}"><span class="ci">${on ? '◉' : '○'}</span><div>${this._name(i)} <small class="${pct < 25 ? 'warn' : ''}">${pct} %</small>
        <small class="cost">${q?.ok || q?.missing?.length ? `→ ${q.to} % · ${costTxt(q)}${q.missing?.length ? ` · falta ${missTxt(q.missing)}` : ''}` : esc(q?.msg || '')}</small></div>
        <button type="button" class="mini" data-repair="${i.uid}" ${q?.ok ? '' : 'disabled'}>Reparar</button></li>`);
    }
    h.push('</ul>');
    return h.length > 2 ? h.join('') : '<p class="tiny-note">No llevas nada que se gaste.</p>';
  }

  _upgrade(st) {
    const h = ['<ul class="craft-list">'];
    for (const { i, on } of this._pieces()) {
      const q = C.upgradeQuote(this.game, i.uid, st);
      if (!q) continue;
      h.push(`<li class="${q.ok ? 'ok' : 'no'}"><span class="ci">${on ? '◉' : '○'}</span><div>${this._name(i)} <small>máx +${q.max}</small>
        <small class="cost">${q.preview ? `+${q.n}: ${q.preview.stat} +${q.preview.before} % → <b>+${q.preview.after} %</b>, durabilidad +${q.preview.dur} % · ${costTxt(q)}${q.missing.length ? ` · falta ${missTxt(q.missing)}` : ''}` : esc(q.msg)}</small></div>
        <button type="button" class="mini" data-upg="${i.uid}" ${q.ok ? '' : 'disabled'}>Mejorar</button></li>`);
    }
    h.push('</ul>');
    return h.join('');
  }

  _fusion(st) {
    const pairs = C.fusionPairs(this.game);
    if (!pairs.length) return '<p class="tiny-note">Funde dos piezas <b>iguales y de la misma rareza</b> para conseguir una de la rareza siguiente (hasta épica). Ahora no tienes ninguna pareja.</p>';
    const h = ['<ul class="craft-list">'];
    for (const [a, b] of pairs) {
      const q = C.fusionQuote(this.game, a.uid, b.uid, st);
      const key = `${a.uid}:${b.uid}`, sure = this.confirm === key;
      h.push(`<li class="${q.ok ? 'ok' : 'no'}"><span class="ci">✦</span><div>${this._name(a)} ×2 → <b style="color:${RARITIES[q.to]?.color || '#eee'}">${esc(RARITIES[q.to]?.name || '')}</b>
        <small class="cost">${q.ok || q.missing?.length ? `${costTxt(q)}${q.keepUpg ? ` · conserva +${q.keepUpg}` : ''}${q.missing?.length ? ` · falta ${missTxt(q.missing)}` : ''}` : esc(q.msg)}</small>
        ${sure ? '<small class="warn">Las dos piezas se consumen. ¿Seguro?</small>' : ''}</div>
        <button type="button" class="mini ${sure ? 'primary' : ''}" data-fuse="${key}" ${q.ok ? '' : 'disabled'}>${sure ? 'Sí, fundir' : 'Fundir'}</button></li>`);
    }
    h.push('</ul>');
    return h.join('');
  }

  _click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const g = this.game;
    if (b.dataset.craft) { this._toast(C.craft(g, b.dataset.craft, C.newOp('craft'))); }
    else if (b.dataset.repair) { this._toast(C.repair(g, +b.dataset.repair, C.newOp('rep'))); }
    else if (b.dataset.upg) { this._toast(C.upgrade(g, +b.dataset.upg, C.newOp('upg'))); }
    else if (b.dataset.fuse) {
      const key = b.dataset.fuse;
      if (this.confirm !== key) { this.confirm = key; this.render(); return; }
      const [a, c] = key.split(':').map(Number);
      this._toast(C.fuse(g, a, c, true, C.newOp('fus')));
      this.confirm = null;
    } else return;
    this.ui.renderBag?.();
    this.render();
  }
}
