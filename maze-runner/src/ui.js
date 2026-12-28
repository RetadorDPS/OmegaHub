/* =============================================================
   Maze Runner Mobile — Interfaz (menús, HUD, ranking, ajustes)
   ============================================================= */

import { ensureGear, defOf, slotOf, instValue, equipFromBag, discard, unequip, bagCap, devGrant } from './inventory.js';
import { thumbImg } from './thumbs.js';
import { RARITIES, FAMILIES, AFFIXES, GEAR_SLOTS, SLOT_NAMES, weightClass, oneHanded, WEAPON_DEFS } from './data/items.js';
import { armorMods, statRows, pieceReduction } from './gearcalc.js';
import { DIFFICULTY } from './rpg.js';
import { loadRunData, clearRun, listSlots, loadSlot, deleteSlot, setActiveSlot, getActiveSlot, mostRecentSlot, migrateLegacy, allRuns, writeTombstone } from './save.js';
import { DIFFICULTY_TABLE, deathLines, threatLines } from './data/difficulty.js';
import { checkLocal, checkRemote, bury, newRunId } from './integrity.js';
import { variantTag } from './variants.js';
import { RELIC_ORDER } from './explore.js';
import { ControlsEditor } from './controls.js';
import * as Store from './storage.js';
import { seedLabel } from './rng.js';
import { WEAPONS } from './entities.js';
import { SWORDS, BOWS, DEFAULT_BLADE } from './gearstats.js';
import { BloodFx } from './bloodfx.js';
import { QUICK_ACTIONS, DEFAULT_SLOTS, sanitizeSlots } from './input.js';
import { ARMOR, ARMOR_SLOTS, armorReduction, COIN, VENDORS, QUESTS } from './camp.js';
import { MATS, MAT_ORDER } from './explore.js';
import { RESOURCES } from './data/exploration.js';
import { CoopUI } from './coopui.js';
import { SquadUI } from './squadui.js';
import { CraftUI } from './craftui.js';
import { SkillUI } from './skillui.js';
import { CRAFT_MATS } from './data/recipes.js';
import { ownedLamps, selectLamp, lensMul, cellMul } from './lightsources.js';
import { LIGHT_DEFS } from './data/lights.js';
import { renderJournal } from './journal.js';
import { Diag } from './diag.js';
import { MapView } from './mapview.js';
import { abrirExamen } from './examinar.js';
import { CONJUNTOS_PRUEBA, equiparConjunto, darEquipoTripo } from './arsenal11.js';
import { IDENTIDADES, elegir as elegirTripo, leerEleccion, PERSONAJES, precargarTripo } from './tripo01.js';
import { CharView } from './charview.js';
import { installRotatedScroll } from './rotscroll.js';

const ITEMS_UI = {
  medkit: { icon: '❤', name: 'Botiquín', use: '+40 vida · tecla 1' },
  battery: { icon: '🔋', name: 'Batería', use: '+55 linterna · tecla 2' },
  food: { icon: '🍖', name: 'Ración', use: 'resistencia llena · tecla 3' },
  // M6B-2: lo que se fabrica (src/data/recipes.js)
  kit_afilar: { icon: '🪨', name: 'Piedra de afilar', use: '+35 % durabilidad del arma en la mano' },
  kit_remiendo: { icon: '🧵', name: 'Kit de remiendos', use: '+30 % durabilidad de la armadura puesta' },
  antorcha: { icon: '🔥', name: 'Antorcha', use: 'se clava delante de ti · 4 min de luz' },
  cepo: { icon: '🪤', name: 'Cepo', use: 'se arma delante de ti' },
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

/** Epílogo narrativo: lo que pasa con Los Primeros según lo que descubriste. */
function epilogue(kind, data, name) {
  const ch = data.chapters || {};
  const knew = (id) => (ch[id] || 0) >= 3;
  const who = name || 'el corredor';
  const out = [];
  if (kind === 'win') {
    // V22: la Huida por los túneles de CRUEL y lo que pasó con Ilan
    if (data.escape != null) {
      const m = Math.floor(data.escape / 60), sec = String(data.escape % 60).padStart(2, '0');
      out.push(`${m}:${sec} corriendo por los túneles de CRUEL, con los Grievers detrás. La última puerta se abrió. Para ${who} sí.`);
      if (data.ilan === 'escaped') out.push('Ilan salió detrás de ti, sin aliento. Por una vez, nadie tendrá que tachar un nombre del Muro.');
      else if (data.ilan === 'left') out.push('Ilan se quedó en el suelo del túnel. Cuando la puerta se cerró, todavía oías su voz.');
      else if (data.ilan === 'dead') out.push('El nombre de Ilan sigue tachado en el Muro. Lo dirás en voz alta allí fuera.');
    } else out.push(`La puerta se abrió. Para ${who} sí.`);
    out.push(knew('silas') ? 'Silas no fue a despedirse. Dejó su sombrero colgado de la última verja, como prometió hace muchos inviernos.' : 'Detrás, junto al fuego, cuatro sombras levantaron la taza. Nunca supiste del todo quiénes eran.');
    if (knew('mara')) out.push('En el bolsillo llevas la lista de Mara: catorce nombres. Prometiste decirlos en voz alta allí fuera.');
    const qd = data.quests || [];
    if (qd.includes('silas')) out.push('La brújula de Kell gira sola en tu mano, buscando el Área. Por primera vez en años, no señala hacia dentro.');
    if (qd.includes('brann')) out.push('Llevas puesto el Peto del Acorazado. Sobre la placa, Brann grabó un nombre: EDDA.');
    if (knew('brann')) out.push('Brann grabó tu marca en el yunque, junto a las otras. La tuya es la única sin tachar.');
    out.push(knew('teo') ? 'Teo dobló el mapa por la mitad. «Ahora sabemos que se puede», dijo. «Vendrán más.»' : 'El mapa de Teo se queda en el Área, con una ruta nueva marcada en rojo: la tuya.');
  } else {
    out.push(data.codes >= 3 ? 'Tenías los tres códigos. Lo mismo les pasó a ellos.' : 'El Laberinto se cerró sobre ti, como sobre tantos antes.');
    out.push(`Esa noche, junto al fuego, Teo añadió el nombre de ${who} al margen del mapa.`);
    if (knew('silas') || knew('mara') || knew('brann')) out.push('Alguien dejó una taza llena en tu sitio del tronco. Nadie la tocó.');
    if ((data.quests || []).includes('mara')) out.push('Mara guardó la última flor de luna entre las páginas de su lista. Ahora son quince nombres.');
    out.push('Por la mañana, la Caja volvió a subir.');
  }
  return out;
}

export class UI {
  constructor(game) {
    this.game = game;
    game.ui = this; // V19: el panel de la secuencia se abre desde el juego
    this.el = (id) => document.getElementById(id);
    this.panels = ['panelTitle', 'panelHelp', 'panelScores', 'panelPause', 'panelEnd', 'panelLore', 'panelBag', 'panelTalk', 'panelSettings', 'panelSlots', 'panelSeq', 'panelNew', 'panelSaves', 'panelCoop', 'panelCrew', 'panelCraft', 'panelSkills', 'panelDev'];
    this.menuPanels = ['panelTitle', 'panelHelp', 'panelScores', 'panelNew', 'panelSaves', 'panelCoop'];
    this.seedMode = 'daily';
    this.difficulty = (() => { try { return localStorage.getItem('mazerunner.diff') || 'normal'; } catch { return 'normal'; } })();
    this.lastOpts = null;
    this.toastTimer = null;

    const savedName = Store.getName();
    if (savedName && this.el('inpName')) this.el('inpName').value = savedName;

    if (window.matchMedia('(pointer: coarse)').matches) this.el('touch').classList.remove('hidden');

    migrateLegacy(); // M4.2: la partida única antigua pasa a la ranura 1 (una sola vez, con copia)
    this.decorateWindows();
    installRotatedScroll();   // M12: con el juego girado, las listas se desplazan con el dedo
    this.ctl = new ControlsEditor(this);
    this.bind();
    this.loadCfg();
    this.bindSettings();
    this.showPanel('panelTitle');

    game.on.toast = (m, d) => this.toast(m, d);
    game.on.end = (kind, data) => this.showEnd(kind, data);
    game.on.sting = () => this.sting();
    game.on.bag = () => this.openBag();
    game.on.intro = (on) => this.setIntro(on);
    game.on.outro = (on) => { this.setUiState(on ? 'cinematic' : document.body.dataset.ui); this.el('app').classList.toggle('outro-on', !!on); this.el('intro').classList.toggle('hidden', !on); if (on) this.el('intro').classList.add('outro'); else { this.el('intro').classList.remove('outro'); this.setIntroText(''); } };
    game.on.introText = (t) => this.setIntroText(t);
    this.blood = new BloodFx(this.el('bloodFx'));
    game.bloodFx = this.blood;
    game.on.hurt = (n, rel) => { this.blood.hit(n, rel); if (n >= 14) this.sting(); };
    game.on.dodged = () => this.toast('💨 ¡ESQUIVADO!', 0.9);
    game.on.talk = (d) => this.openTalk(d);
    game.on.summary = (h, b, r) => this.showSummary(h, b, r);
    game.input.onPause = () => { if (!this.game.intro) this.togglePause(); };
    game.input.onToggleMap = () => { if (!this.game.intro) this.openMap(); };
    game.input.onSlotEdit = (i) => { if (!this.game.intro && this.game.state === 'play') this.openSlots(i); };
    this.bindSlots();
  }

  /* ---------------------------------------------------------- accesos rápidos */

  bindSlots() {
    this._slotSel = 0;
    this.el('btnPauseSlots')?.addEventListener('click', () => { this._slotsBack = 'panelPause'; this.renderSlots(); this.showPanel('panelSlots'); });
    this.el('btnBagSlots')?.addEventListener('click', () => { this._slotsBack = 'panelBag'; this.renderSlots(); this.showPanel('panelSlots'); });
    this.el('btnSlotsReset')?.addEventListener('click', () => { this.saveSlots(DEFAULT_SLOTS.slice()); this.renderSlots(); });
    this.el('btnSlotsDone')?.addEventListener('click', () => {
      if (performance.now() < (this._slotGuard || 0)) return;
      const back = this._slotsBack; this._slotsBack = null;
      if (back) { if (back === 'panelBag') this.renderBag(); this.showPanel(back); } else this.resumeFromOverlay();
    });
  }

  /** Abre el selector con el hueco i ya elegido (mantener pulsado en partida). */
  openSlots(i = 0) {
    this._slotSel = i; this._slotsBack = null;
    this._slotGuard = performance.now() + 450;   // el dedo que se levanta no debe elegir nada
    this.renderSlots();
    this.pauseInto('panelSlots');
  }

  saveSlots(slots) {
    const st = { ...Store.getSettings(), slots: sanitizeSlots(slots) };
    Store.saveSettings(st);
    this.game.input.applySettings({ slots: st.slots });
    this.game.updateSlots?.();
  }

  renderSlots() {
    const slots = sanitizeSlots(Store.getSettings().slots);
    const p = this.game.player;
    const count = (a) => (a.item && p ? p.inv.reduce((t, s) => t + (s.type === a.item ? s.n : 0), 0) : null);
    const row = this.el('slotRow'), opts = this.el('slotOpts');
    row.innerHTML = slots.map((id, i) => { const a = QUICK_ACTIONS[id];
      return `<button type="button" class="slot-pick${i === this._slotSel ? ' sel' : ''}" data-i="${i}"><span class="n">${i + 1}</span><span class="ic">${a.ic}</span><span class="lb">${a.lb}</span></button>`; }).join('');
    opts.innerHTML = Object.entries(QUICK_ACTIONS).map(([id, a]) => { const n = count(a);
      return `<button type="button" class="slot-opt${slots[this._slotSel] === id ? ' cur' : ''}${slots.includes(id) ? ' used' : ''}" data-id="${id}"><span class="ic">${a.ic}</span><span class="t"><b>${a.name}</b><small>${a.hint}${n !== null ? ` · llevas ${n}` : ''}</small></span></button>`; }).join('');
    const guard = () => performance.now() < (this._slotGuard || 0);
    row.querySelectorAll('.slot-pick').forEach((b) => b.addEventListener('click', () => { if (guard()) return; this._slotSel = +b.dataset.i; this.renderSlots(); }));
    opts.querySelectorAll('.slot-opt').forEach((b) => b.addEventListener('click', () => {
      if (guard()) return;
      const next = slots.slice(), id = b.dataset.id, j = next.indexOf(id);
      if (j >= 0 && j !== this._slotSel) next[j] = next[this._slotSel];   // si ya estaba en otro hueco, se intercambian
      next[this._slotSel] = id;
      this.saveSlots(next);
      this.game.audio?.click?.();
      this.renderSlots();
    }));
  }

  /* ---------------------------------------------------------- intro (la Caja) */

  setIntro(on) {
    this.el('app').classList.toggle('intro-on', !!on);
    this.setUiState(on ? 'cinematic' : (this.game.state === 'play' ? 'play' : document.body.dataset.ui));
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
      // v15: nombre del modelo (hoja/arco del diseñador) y su daño
      // M6A: nombres y datos del catálogo (data/items.js), con el color de la rareza
      const sw = w === 'machete' ? WEAPON_DEFS[p.bladeId || DEFAULT_BLADE] : w === 'spear' ? WEAPON_DEFS[p.spearId || 'lanza_tosca'] : null, bw = w === 'bow' ? (WEAPON_DEFS[p.bowId] || BOWS[p.bowId]) : null;
      const slotK = w === 'machete' ? 'blade' : w === 'spear' ? 'spear' : w === 'bow' ? 'bow' : null;
      const rc = slotK && p.gear?.on?.[slotK] ? RARITIES[p.gear.on[slotK].rar]?.color : null;
      const model = slotK && (p.gear?.on?.[slotK]?.def || (slotK === 'blade' ? p.bladeId || DEFAULT_BLADE : slotK === 'bow' ? p.bowId : p.spearId || 'lanza_tosca'));
      const nm0 = sw?.name || bw?.name || d.name;
      const nm = rc && rc !== RARITIES.comun.color ? `<span style="color:${rc}">${escapeHtml(nm0)}</span>` : nm0;
      const vt = w === 'machete' ? variantTag(p, 'blade', p.runDiff) : w === 'bow' ? variantTag(p, 'bow', p.runDiff) : null;
      const sub = (sw ? `<small>daño ${sw.stats.dmg} · nivel ${sw.tier}</small>` : bw ? `<small>daño ${bw.stats.dmg} · alcance ${bw.stats.range}</small>` : '') + tagHtml(vt);
      return `<button type="button" class="bag-w${on ? ' on' : ''}" data-equip="${w}" aria-pressed="${on}"><span class="ic">${model ? thumbImg(model,d.icon) : d.icon}</span><span>${nm}${sub}</span>${on ? '<em>en la mano</em>' : ''}</button>`;
    }).join('');
    const slots = [];
    for (let i = 0; i < cap; i++) {
      const s = p.inv[i];
      if (!s) { slots.push('<div class="bag-slot empty"></div>'); continue; }
      const d = ITEMS_UI[s.type] || { icon: '?', name: s.type, use: '' };
      slots.push(`<button type="button" class="bag-slot" data-use="${s.type}" title="${escapeHtml(`${d.name} · ${d.use}`)}"><span class="ic">${d.icon}</span><span class="nm">${d.name}</span><span class="n">x${s.n}</span><span class="use">${d.use}</span></button>`);
    }
    this.el('bagGrid').innerHTML = slots.join('');
    // M6B-2 §32: faroles fabricados y mejoras de la linterna
    const lb = this.el('bagLights');
    if (lb) {
      const own = ownedLamps(p), up = p.upgrades || {};
      const extra = (up.lens ? ` · lentes ${up.lens} (+${Math.round((lensMul(p) - 1) * 100)} % haz)` : '') + (up.cell ? ` · celdas ${up.cell} (−${Math.round((1 - cellMul(p)) * 100)} % gasto)` : '') ;
      lb.classList.toggle('hidden', own.length < 2 && !extra);
      lb.innerHTML = own.length >= 2 || extra ? `<div class="res-h">Luces${escapeHtml(extra)}</div>` + (own.length >= 2 ? own.map((id) => {
        const L = LIGHT_DEFS[id];
        return `<button type="button" class="mat${p.lampId === id ? ' on' : ''}" data-lamp="${id}" title="${escapeHtml(`${L.range} m · ${L.fuel === 'battery' ? 'gasta batería' : 'no gasta nada'}`)}"><span class="ic">${L.icon}</span><span class="nm">${escapeHtml(L.name)}</span><b>${p.lampId === id ? '✓' : ''}</b></button>`;
      }).join('') : '') : '';
    }
    // v17: materiales para la forja de Brann + tiza
    const mt = this.el('bagMats');
    if (mt) {
      const m = p.mats || {};
      mt.innerHTML = [...MAT_ORDER, ...RELIC_ORDER.filter((k) => m[k] > 0), ...Object.keys(CRAFT_MATS).filter((k) => m[k] > 0)].map((k) => { const I = MATS[k] || CRAFT_MATS[k]; return `<div class="mat${m[k] ? ' on' : ''}" title="${escapeHtml(I.desc)}"><span class="ic">${I.icon}</span><span class="nm">${I.name}</span><b>${m[k] || 0}</b></div>`; }).join('')
        + `<button type="button" class="mat chalk${p.chalk ? ' on' : ''}" id="bagChalk" title="Marca el muro que miras (tecla H)"><span class="ic">✏</span><span class="nm">Tiza · marcar</span><b>${p.chalk || 0}</b></button>`
        + (p.eddaTag ? '<div class="mat edda on"><span class="ic">🔵</span><span class="nm">Chapa de Edda</span><b>1</b></div>' : '');
      this.el('bagChalk')?.addEventListener('click', () => { this.resumeFromOverlay(); setTimeout(() => this.game.explore?.chalk(), 60); });
    }
    // M4B: recursos del exterior (usar o refinar desde aquí; Brann los compra)
    const rs = this.el('bagRes');
    if (rs) {
      const m = p.mats || {}, own = Object.entries(RESOURCES).filter(([k]) => m[k] > 0);
      rs.classList.toggle('hidden', !own.length);
      rs.innerHTML = own.length ? `<div class="res-h">Recursos del exterior · Brann paga ${COIN} ${this.game.disc?.resourceValue?.() || 0}</div>` + own.map(([k, R]) => {
        const act = R.use ? 'usar' : R.forge ? 'refinar ×2' : '';
        return `<button type="button" class="mat res r-${R.rarity}${act ? ' on' : ''}" data-res="${k}" title="${escapeHtml(`${R.origin}. ${R.useText || (R.forge ? `2 → ${Object.values(R.forge)[0]} ${MATS[Object.keys(R.forge)[0]].name.toLowerCase()}` : 'Se vende a Brann')}. Más adelante: ${R.future.join(', ')}.`)}"><span class="ic">${R.icon}</span><span class="nm">${R.name}${act ? ` · ${act}` : ''}</span><b>${m[k]}</b></button>`;
      }).join('') : '';
      rs.querySelectorAll('[data-res]').forEach((b) => b.addEventListener('click', () => { if (this.game.disc?.useResource(b.dataset.res)) this.renderBag?.(); }));
    }
    const arm = this.el('bagArmor');
    if (arm) {
      arm.innerHTML = Object.entries(ARMOR_SLOTS).map(([slot, label]) => {
        const id = p.armor?.[slot]; const a = id && ARMOR[id];
        const vt = a ? variantTag(p, slot, p.runDiff) : null;
        const ri = p.gear?.on?.[slot], rc = ri ? RARITIES[ri.rar]?.color : null;
        return `<div class="arm-slot${a ? ' on' : ''}"><span class="ic">${a ? a.icon : '·'}</span><span class="k">${label}</span><span class="nm"${rc && ri.rar !== 'comun' ? ` style="color:${rc}"` : ''}>${a ? a.name : 'Nada'}${tagHtml(vt)}</span>${a ? `<em>−${Math.round(pieceReduction(p, slot) * 100)}%</em>` : ''}</div>`;
      }).join('') + `<div class="arm-slot wallet"><span class="ic">${COIN}</span><span class="k">Piezas</span><span class="nm">${p.coins}</span></div>`;
      this.el('bagArmorPct').textContent = `· protege ${Math.round(armorReduction(p) * 100)}%${p.serum ? ` · suero ×${p.serum}` : ''} · ${COIN} ${this.game._devOn ? '∞' : p.coins}`;
      this.el('btnDevShop')?.classList.toggle('hidden', !this.game._devOn);
    }
    // M11: armería de pruebas (sólo en la partida de ensayo): conjuntos completos de un toque
    const sets = this.el('bagSets');
    if (sets) {
      sets.classList.toggle('hidden', !g._trialRun);
      sets.innerHTML = g._trialRun ? '<span class="tiny-note">Armería de pruebas:</span>' + CONJUNTOS_PRUEBA.map((c) => `<button type="button" class="ghost" data-set="${c.id}">⚜ ${escapeHtml(c.name)}</button>`).join('') : '';
      sets.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => { const c = CONJUNTOS_PRUEBA.find((x) => x.id === b.dataset.set); if (c) { equiparConjunto(g, c.pieces); this.renderBag(); } }));
      // Tripo 01 (src/tripo01.js): identidad del protagonista y Marea (cuerpo completo). Sólo apariencia:
      // la protección es la de la armadura que lleves puesta.
      if (g._trialRun && g.player) {
        const e = g.player.tripo || leerEleccion();
        const row = document.createElement('div');
        row.className = 'bag-sets tripo01';
        row.innerHTML = '<span class="tiny-note">Cuerpo (Tripo 01):</span>'
          + IDENTIDADES.map(([id, n, d]) => `<button type="button" class="ghost${e.identidad === id ? ' on' : ''}" data-ident="${id}" title="${escapeHtml(d)}" aria-pressed="${e.identidad === id}">👤 ${escapeHtml(n)}</button>`).join('')
          + `<button type="button" class="ghost${e.marea ? ' on' : ''}" data-marea="1" aria-pressed="${e.marea}" title="Armadura completa con casco: sustituye al cuerpo mientras la llevas. Al quitarla vuelve la identidad elegida.">🛡 ${e.marea ? 'Quitar Marea' : 'Vestir Marea'}</button>`;
        sets.appendChild(row);
        const say = (t) => this.game.toast?.(t, 4);
        row.querySelectorAll('[data-ident]').forEach((b) => b.addEventListener('click', () => {
          const id = b.dataset.ident, n = IDENTIDADES.find((x) => x[0] === id)?.[1];
          // con Marea puesta sólo cambia quién vuelve al quitársela
          const ya = elegirTripo(g, { identidad: id });
          say(ya?.marea ? `👤 ${n}: será tu cuerpo al quitarte Marea.` : `👤 ${n}. La armadura que lleves protege, pero no se dibuja sobre su ropa.`);
          this.renderBag();
        }));
        row.querySelector('[data-marea]').addEventListener('click', () => {
          const on = !(g.player.tripo || e).marea;
          elegirTripo(g, { marea: on });
          say(on ? '🛡 Marea: cuerpo completo con casco. Tu protección sigue siendo la de la armadura puesta.' : `🛡 Te quitas Marea: vuelve ${IDENTIDADES.find((x) => x[0] === g.player.tripo.identidad)?.[1] || 'tu cuerpo'}.`);
          this.renderBag();
        });
      }
    }
    this.renderGear();
  }

  /** M6A §14 (cuadritos): lo puesto (un cuadro por hueco) y la reserva, con la
      miniatura 3D de cada pieza (src/thumbs.js); tocar uno abre la comparación. */
  renderGear() {
    const g = this.game, p = g.player, box = this.el('bagGear');
    if (!box || !p) return;
    const G = ensureGear(p), M = armorMods(p);
    this.el('bagGearInfo').textContent = `· ${M.kg} kg${M.heavy ? ` · ${M.heavy} pesada${M.heavy > 1 ? 's' : ''}` : ''}${M.speed < 1 ? ` · −${Math.round((1 - M.speed) * 100)} % velocidad` : ''}`;
    const sel = this._cmpUid;
    const tile = (inst, slot, on) => gearTile(inst, slot, on, sel);
    const on = GEAR_SLOTS.filter(s => G.on[s]).map(s => tile(G.on[s], s, true));
    const bag = [...G.bag].sort((a, b) => (RARITIES[b.rar].order - RARITIES[a.rar].order) || (instValue(b) - instValue(a))).map((x) => tile(x, slotOf(x.def), false));
    const worn = on.length ? `<div class="tiles">${on.join('')}</div>` : '<span class="tiny-note">Sin piezas equipadas</span>';
    box.innerHTML = worn + '<div class="tiny-note">Toca una pieza para verla y comparar.</div>'
      + `<div class="gear-sub">Reserva · ${G.bag.length}/${bagCap(g)}</div>`
      + (bag.length ? `<div class="tiles">${bag.join('')}</div>` : '<span class="tiny-note">Busca cofres en alto. En zonas avanzadas pueden guardar armas y escudos especiales.</span>');
    box.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => this.showGearCompare(+b.dataset.gear, b.dataset.slot, !!b.dataset.on)));
    if (this._cmpUid) this.showGearCompare(this._cmpUid, this._cmpSlot, this._cmpOn, true);
  }

  showGearCompare(uid, slot, isOn, keep = false) {
    const g = this.game, p = g.player, G = ensureGear(p), el = this.el('bagCmp');
    const inst = isOn ? G.on[slot] : G.bag.find((x) => x.uid === uid);
    if (!el || !inst || (isOn && inst.uid !== uid)) { el?.classList.add('hidden'); this._cmpUid = null; return; }
    if (keep !== true && this._cmpUid === uid) { el.classList.add('hidden'); this._cmpUid = null; this.el('bagGear')?.querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel')); return; }
    this._cmpUid = uid; this._cmpSlot = slot; this._cmpOn = isOn;
    this.el('bagGear')?.querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel'));
    this.el('bagGear')?.querySelector(`[data-gear="${uid}"]`)?.classList.add('sel');
    const d = defOf(inst.def), R = RARITIES[inst.rar] || RARITIES.comun;
    const cur = !isOn ? G.on[slot] : null;
    const A = statRows(p, slot, inst), B = cur ? statRows(p, slot, cur) : [];
    const rows = A.map((r, i) => {
      const o = B[i];
      let delta = '';
      if (o && o.k === r.k && r.t !== o.t && Math.abs(r.v - o.v) > 1e-3) { const better = (r.v > o.v) === r.hi; delta = `<b class="${better ? 'up' : 'down'}">${better ? '▲' : '▼'}</b>`; }
      return `<div class="cmp-r"><span>${r.k}</span><span>${r.t} ${delta}</span>${o ? `<span class="was">${o.t}</span>` : '<span></span>'}</div>`;
    }).join('');
    const aff = (inst.aff || []).map((a) => AFFIXES[a]).filter(Boolean).map((a) => `<span class="aff">${escapeHtml(a.name)}: ${escapeHtml(a.desc)}</span>`).join('');
    const trait = d?.unique?.traitDesc ? `<span class="aff trait">★ ${escapeHtml(d.unique.traitDesc)}</span>` : '';
    const only = inst.only ? `<span class="aff only">Sólo existe en ${inst.only === 'pesadilla' ? 'Pesadilla' : inst.only}</span>` : '';
    const coins = Math.max(1, Math.round(instValue(inst) / 3));
    const twoH = slot === 'shield' && !oneHanded(p.bladeId) && p.weapons.includes('machete') ? '<span class="tiny-note">Con tu arma de dos manos el escudo va a la espalda.</span>' : '';
    el.innerHTML = `<div class="cmp-h" style="color:${R.color}">${thumbImg(inst.def, d?.icon)}${escapeHtml(d?.name || inst.def)} <small>${R.name}${inst.var ? ` · ${escapeHtml(inst.var.v)}` : ''}</small></div>`
      + `<div class="cmp-d">${escapeHtml(d?.desc || '')}</div>${aff}${trait}${only}${twoH}`
      + `<div class="cmp-t">${cur ? `<div class="cmp-r hd"><span></span><span>Este</span><span>${escapeHtml(defOf(cur.def)?.name || cur.def)}</span></div>` : ''}${rows}</div>`
      + `<div class="row wrap">${isOn ? (slot === 'shield' ? '<button type="button" class="ghost" data-cmp="off">Quitar escudo</button>' : ARMOR_SLOTS[slot] ? `<button type="button" class="ghost" data-cmp="off">Quitar ${escapeHtml(d?.name || '')}</button>` : '') : `<button type="button" class="primary" data-cmp="eq">Equipar</button><button type="button" class="ghost" data-cmp="del">Desmontar (+${coins} ${COIN})</button>`}<button type="button" class="ghost" data-cmp="x">Cerrar</button></div>`;
    el.classList.remove('hidden');
    el.querySelectorAll('[data-cmp]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.cmp;
      if (a === 'eq') { equipFromBag(g, uid); g.audio?.pickup?.(); }
      else if (a === 'del') {
        if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Confirmar desmontaje'; return; }
        discard(g, uid); g.audio?.coin?.(); }
      else if (a === 'off') unequip(g, slot);
      this._cmpUid = null; el.classList.add('hidden');
      g.syncGear?.();
      this.renderBag();
    }));
  }

  /* ------------------------------------------------ modo desarrollador */

  /** Botones del modo desarrollador (Ajustes, mochila, distintivo y tienda). */
  installDevUi() {
    const g = this.game;
    g.on.dev = () => this.syncDevUi();
    this.el('btnDevShop')?.addEventListener('click', () => this.openDevShop());
    // M13-B: laboratorio de modelos (página aparte; la partida sigue donde está)
    this.el('btnLab')?.addEventListener('click', () => { window.open('laboratorio.html', '_blank', 'noopener'); });
    // M11: examinar el equipo puesto (cámara libre alrededor del corredor)
    this.el('btnExaminar')?.addEventListener('click', () => { this.resumeFromOverlay(); setTimeout(() => abrirExamen(this.game), 60); });
    this.el('devBadge')?.addEventListener('click', () => this.openDevShop());
    this.el('btnDevBag')?.addEventListener('click', () => { this.renderBag(); this.showPanel('panelBag'); });
    this.el('chkDevGod')?.addEventListener('change', (e) => { g._devGod = g._devOn && e.target.checked; });
    this.el('chkDevMap')?.addEventListener('change', (e) => { g._devMap = g._devOn && e.target.checked; });
    this.el('btnDevHeal')?.addEventListener('click', () => { const p = g.player; if (!p) return; p.health = p.maxHealth; p.stamina = p.maxStamina ?? p.stamina; if (p.mana != null && p.maxMana) p.mana = p.maxMana; this.toast('✚ Curado', 1.2); });
    this.el('btnDevSan')?.addEventListener('click', () => {
      const pt = g.sanSealPoint?.();
      if (!pt || !g.player) { this.toast('El Santuario no está en este mundo (cooperativo o expedición)', 2.5); return; }
      const p = g.player; p.floor = 0; p.x = pt.x; p.y = pt.y + 3.2; p.vx = 0; p.vy = 0;
      this.resumeFromOverlay(); this.toast('✧ Delante del sello del Santuario de Irión', 2.5);
    });
    this.el('btnDevAdv')?.addEventListener('click', () => {
      import('./devtools.js').then((m) => { window.__maze = window.__maze || {}; window.__maze.dev = m.installDevTools(g) || window.__maze.dev; this.resumeFromOverlay(); this.toast('🧭 Panel arriba a la izquierda: elige sector e «Ir»', 3); }).catch((e) => console.warn('devtools', e));
    });
    const chk = this.el('chkDev');
    if (chk) {
      chk.checked = !!Store.getSettings().dev;
      chk.addEventListener('change', () => {
        Store.saveSettings({ ...Store.getSettings(), dev: chk.checked });
        if (g.player && this._inRun) g.setDev(chk.checked);
        this.syncDevUi();
      });
    }
    this.syncDevUi();
  }

  syncDevUi() {
    const on = !!this.game._devOn;
    this.el('devBadge')?.classList.toggle('hidden', !on);
    this.el('btnDevShop')?.classList.toggle('hidden', !on);
    if (this.el('chkDevGod')) this.el('chkDevGod').checked = !!this.game._devGod;
    if (this.el('chkDevMap')) this.el('chkDevMap').checked = !!this.game._devMap;
  }

  openDevShop() {
    const g = this.game;
    if (!g._devOn || !g.player) return;
    this._devSel = null;
    this.renderDevShop();
    if (this.el('panelDev').classList.contains('hidden')) { if (g.state === 'play') this.pauseInto('panelDev'); else this.showPanel('panelDev'); }
  }

  /** Todo el catálogo por pestañas, en cuadritos con su miniatura 3D. */
  renderDevShop() {
    const g = this.game, p = g.player;
    if (!p) return;
    const TABS = [['blade', 'Espadas, hachas y mazas'], ['baston', 'Bastones'], ['spear', 'Lanzas'], ['bow', 'Arcos'], ['shield', 'Escudos'], ['armor', 'Armaduras']];
    const tabOf = (id) => {
      const d = defOf(id);
      if (!d) return null;
      if (d.kind === 'armor') return 'armor';
      if (d.family === 'baston') return 'baston';
      return slotOf(id);
    };
    const ids = [...Object.keys(WEAPON_DEFS), ...Object.keys(ARMOR)].filter((id) => slotOf(id));
    const tab = this._devTab || 'blade';
    this.el('devTabs').innerHTML = TABS.map(([k, n]) => `<button type="button" class="ghost${k === tab ? ' on' : ''}" data-devtab="${k}">${n} · ${ids.filter((id) => tabOf(id) === k).length}</button>`).join('');
    this.el('devTabs').querySelectorAll('[data-devtab]').forEach((b) => b.addEventListener('click', () => { this._devTab = b.dataset.devtab; this._devSel = null; this.renderDevShop(); }));
    const G = ensureGear(p), have = new Set([...Object.values(G.on).map((x) => x.def), ...G.bag.map((x) => x.def)]);
    const list = ids.filter((id) => tabOf(id) === tab).sort((a, b) => ARMOR_ORDER(a) - ARMOR_ORDER(b) || (defOf(a).tier || 0) - (defOf(b).tier || 0));
    this.el('devGrid').innerHTML = list.map((id) => {
      const d = defOf(id), rar = d.unique?.rar || (d.cat === 'excepcional' ? 'epico' : 'raro');
      return `<button type="button" class="tile${have.has(id) ? ' on' : ''}${this._devSel === id ? ' sel' : ''}" style="--rc:${RARITIES[rar].color}" data-dev="${id}" title="${escapeHtml(d.name)}">${thumbImg(id, d.icon || SLOT_GLYPH[slotOf(id)] || '•')}<span class="tl">${d.tier || ''}</span></button>`;
    }).join('');
    this.el('devGrid').querySelectorAll('[data-dev]').forEach((b) => b.addEventListener('click', () => { this._devSel = b.dataset.dev; this.el('devGrid').querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel')); b.classList.add('sel'); this.renderDevCmp(); }));
    this.renderDevCmp();
    this.syncDevUi();
  }

  renderDevCmp() {
    const el = this.el('devCmp'), g = this.game, p = g.player, id = this._devSel;
    if (!el) return;
    const d = id && defOf(id);
    if (!d) { el.classList.add('hidden'); return; }
    const slot = slotOf(id), rar = d.unique?.rar || (d.cat === 'excepcional' ? 'epico' : 'raro'), R = RARITIES[rar];
    const fake = { uid: 0, def: id, rar, dur: 1, durMax: 1, aff: [] };
    const cur = ensureGear(p).on[slot];
    const A = statRows(p, slot, fake), B = cur ? statRows(p, slot, cur) : [];
    const rows = A.map((r, i) => { const o = B[i]; return `<div class="cmp-r"><span>${r.k}</span><span>${r.t}</span>${o && o.k === r.k ? `<span class="was">${o.t}</span>` : '<span></span>'}</div>`; }).join('');
    const fam = d.kind === 'weapon' ? FAMILIES[d.family]?.name : `${SLOT_NAMES[slot]} · ${weightClass(d.weight || 0)}`;
    el.innerHTML = `<div class="cmp-h" style="color:${R.color}">${escapeHtml(d.name)} <small>${escapeHtml(fam || '')} · ${R.name} · nivel ${d.tier || 1}</small></div>`
      + `<div class="cmp-d">${escapeHtml(d.desc || '')}</div>${d.unique?.traitDesc ? `<span class="aff trait">★ ${escapeHtml(d.unique.traitDesc)}</span>` : ''}`
      + `<div class="cmp-t">${cur ? '<div class="cmp-r hd"><span></span><span>Este</span><span>Llevas</span></div>' : ''}${rows}</div>`
      + '<div class="row wrap"><button type="button" class="primary" data-devact="eq">Equipar ya</button><button type="button" class="ghost" data-devact="bag">A la reserva</button><button type="button" class="ghost" data-devact="x">Cerrar</button></div>';
    el.classList.remove('hidden');
    el.querySelectorAll('[data-devact]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.devact;
      if (a === 'x') { this._devSel = null; this.renderDevShop(); return; }
      const inst = devGrant(g, id, a === 'eq');
      if (!inst) { this.toast('No se pudo', 1.5); return; }
      g.syncGear?.(true);
      g.audio?.pickup?.();
      this.toast(a === 'eq' ? `🛠 Equipado: ${d.name}` : `🛠 ${d.name} → reserva`, 1.6);
      this.renderDevShop();
    }));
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
    this._talk = d;
    const panel = this.el('panelTalk');
    panel.style.setProperty('--vc', d.color || '#d8b26a');
    this.el('talkName').textContent = d.name;
    this.el('talkTitle').textContent = d.title || '';
    this.el('talkFace').textContent = d.face || '🧔';
    const img = this.el('talkImg');
    let url = null;
    try { url = this.game.renderer?.portrait?.(d.id); } catch { url = null; }
    img.classList.toggle('hidden', !url);
    this.el('talkFace').classList.toggle('hidden', !!url);
    if (url) img.src = url;
    this.el('talkLines').innerHTML = d.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('');
    this.el('shopReply').textContent = '';
    this._shopSel = null;
    this.renderShop(d.shop);
    this.pauseInto('panelTalk');
  }

  renderShop(list) {
    const g = this.game, d = this._talk;
    if (!d) return;
    if (!list) { const v = g.camp?.vendor(d.id); list = v ? g.camp.shopList(g, v) : []; }
    this._shopItems = list;
    const pm = g.player?.mats, forge = list.some((it) => it.mats);
    this.el('shopCoins').textContent = `${COIN} ${g._devOn ? '∞' : g.player?.coins ?? 0}${forge && pm ? '  ' + [...MAT_ORDER, ...RELIC_ORDER.filter((k) => pm[k] > 0)].map((k) => `${MATS[k].icon}${pm[k] || 0}`).join(' ') : ''}`;
    // cuadritos: la miniatura 3D si es un arma o una armadura; si no, su icono
    this.el('shopList').innerHTML = list.map((it) => {
      const gear = !!(WEAPON_DEFS[it.id] || ARMOR[it.id]);
      const rc = gear ? RARITIES.raro.color : 'rgba(255,255,255,.18)';
      const pic = gear ? thumbImg(it.id, it.icon || '•') : `<i class="th-ic">${it.icon || '•'}</i>`;
      return `<button type="button" class="tile${it.can ? '' : ' off'}${this._shopSel === it.id ? ' sel' : ''}" style="--rc:${rc}" data-shop="${it.id}" title="${escapeHtml(it.name)}">${pic}<span class="pr">${it.gain != null ? `+${it.gain}` : it.price}</span></button>`;
    }).join('');
    this.renderShopDetail();
  }

  /** Ficha de lo elegido en la tienda (nombre, descripción, motivo y comprar). */
  renderShopDetail() {
    const el = this.el('shopDetail');
    if (!el) return;
    const it = (this._shopItems || []).find((x) => x.id === this._shopSel);
    if (!it) { el.innerHTML = '<span class="tiny-note">Toca un cuadro para verlo; luego «Comprar».</span>'; return; }
    const left = it.left > 0 ? ` · quedan ${it.left}` : '';
    el.innerHTML = `<div class="sd-row"><span><b>${escapeHtml(it.name)}</b> <small>${it.gain != null ? `+${COIN} ${it.gain}` : `${COIN} ${it.price}`}${it.matsTxt ? ` + ${escapeHtml(it.matsTxt)}` : ''}${left}</small></span>`
      + `<button type="button" class="primary" data-buy="${it.id}"${it.can ? '' : ' disabled'}>${it.gain != null ? 'Vender' : 'Comprar'}</button></div>`
      + `<small class="sd">${escapeHtml(it.desc || '')}</small>`
      + (it.why ? `<span class="why">${escapeHtml(it.why)}</span>` : '');
  }

  buyFromShop(itemId) {
    const g = this.game, d = this._talk;
    if (!d || !g.camp) return;
    const sig = () => `${g.player.coins}|${JSON.stringify(g.player.mats || {})}`;
    const before = sig();
    const reply = g.camp.buy(g, d.id, itemId);
    const ok = sig() !== before;
    const r = this.el('shopReply');
    r.textContent = reply ? `«${reply}»` : '';
    r.classList.toggle('bad', !ok);
    r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop');
    if (ok) g.audio?.coin?.();
    this.renderShop();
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

  /** M5B (anexo): el mapa completo no pausa: se abre o cierra encima del juego. */
  openMap() {
    const g = this.game;
    if (g.state === 'paused' && !g.intro) this.resumeFromOverlay();
    this.renderBigMap();
    g.setMapLive(!g.mapLive);
  }
  closeMap() { this.game.setMapLive(false); }

  openLore() {
    this.renderLore();
    this.pauseInto('panelLore');
  }

  /** M5B: mapa interactivo (zoom con dos dedos o rueda, arrastre, centrar, marcas). */
  renderBigMap() {
    const g = this.game, big = this.el('mapFullCv');
    if (!g.minimap || !big) return;
    if (!this.mapView) { this.mapView = new MapView(this, big); g.mapView = this.mapView; }
  }

  /** Diario ilustrado de Los Primeros: retrato a plumilla, capítulos que te
      han contado y su misión personal. */
  renderFirst() {
    const g = this.game, el = this.el('loreFirst');
    if (!el) return;
    el.innerHTML = VENDORS.map((def) => {
      const v = g.camp?.vendor(def.id);
      const ch = v ? v.chapter : 0;
      let img = '';
      try { img = g.renderer?.portrait?.(def.id) || ''; } catch { img = ''; }
      const told = def.story.slice(0, ch).map((t, i) => `<p><b>${['I', 'II', 'III', 'IV', 'V'][i]}.</b> ${escapeHtml(t)}</p>`).join('');
      const left = def.story.length - ch;
      const q = QUESTS[def.id], st = g.camp?.quests?.[def.id];
      const quest = q ? `<div class="fq ${st ? st.state : 'none'}">${q.icon} ${escapeHtml(q.name)} — ${!st ? 'aún no confía en ti lo bastante' : st.state === 'done' ? 'cumplida ✓' : st.state === 'found' ? '¡lo tienes! llévaselo' : st.sector ? `Sector ${st.sector}` : 'sale de noche'}</div>` : '';
      return `<article class="first-card" style="--vc:${def.color}">
        <div class="fc-art">${img ? `<img src="${img}" alt="">` : `<span>${def.face}</span>`}<i></i></div>
        <div class="fc-body"><h3>${escapeHtml(def.name)} <small>${escapeHtml(def.title)}</small></h3>
          ${told || '<p class="tiny-note">Todavía no te ha contado nada. Habla con él cada día.</p>'}
          ${left > 0 ? `<p class="fc-more">· · · ${left} capítulo${left > 1 ? 's' : ''} más · · ·</p>` : ''}
          ${quest}</div>
      </article>`;
    }).join('');
  }

  renderLore() {
    this.renderFirst();
    this.game.seq?.renderNotebook(this.el('loreSeq'));
    if (!this.el('loreAtlas')?.classList.contains('hidden')) renderJournal(this.el('loreAtlas'), this.game);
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
    if (name && this.game?.mapLive) this.game.setMapLive(false);   // M6B-1: un panel cierra el mapa
    if (name === 'panelTitle') { this.refreshContinue?.(); this.squadUi?.refreshTitle(); }
    if (name === 'panelTitle') { this._inRun = false; this.updateOrientation(); }
    for (const p of this.panels) this.el(p).classList.toggle('hidden', p !== name);
    // M12: el visor del personaje sólo vive con «Nueva partida» abierto (contexto WebGL propio)
    if (name === 'panelNew') this.charView?.open(); else if (this.charView?.r) this.charView.close();
    const inMenu = this.menuPanels.includes(name) || (name === 'panelSettings' && !this._settingsFromPause);
    this.el('menus').classList.toggle('title-mode', inMenu);
    this.el('menus').classList.toggle('hidden', !name);
    this.el('hud').classList.toggle('hidden', !!name);
    if (name) this.el('rotate').classList.remove('armed');
    // M4.2: un único estado de interfaz; fuera de «play» el HUD y los
    // controles táctiles no se ven ni reciben toques (ver styles.css)
    const g = this.game;
    this.setUiState(!name ? (g.intro || g.outro ? 'cinematic' : 'play')
      : name === 'panelSettings' ? 'settings'
        : inMenu ? 'menu' : 'pause');
    // la ventana abierta empieza arriba
    const b = name && this.el(name)?.querySelector(':scope > .win-body');
    if (b) b.scrollTop = 0;
  }

  /** M4.2: estado de la interfaz (menu, play, pause, cinematic, settings, loading, edit). */
  setUiState(st) {
    if (!st) return;
    document.body.dataset.ui = st;
    const g = this.game;
    // las acciones de juego sólo se aceptan jugando
    if (g.input) {
      const want = st === 'play' && g.state === 'play';
      if (!want && g.input.enabled && st !== 'cinematic') g.input.reset?.();
      if (st === 'play' && g.state === 'play') g.input.enabled = true;
      else if (st !== 'cinematic') g.input.enabled = false;
    }
    // la disposición personalizada se recalcula al volver a verse (giro, tamaño)
    if ((st === 'play' || st === 'edit') && this.ctl?.cfg?.profile === 'custom') requestAnimationFrame(() => this.ctl.apply(this.ctl.cfg));
  }

  /** M4.2: todas las ventanas con la misma cabecera fija (título + ✕ arriba a
      la derecha) y el contenido desplazable por dentro. */
  decorateWindows() {
    for (const id of this.panels) {
      if (id === 'panelTitle') continue;
      const p = this.el(id);
      if (!p || p.querySelector(':scope > .win-head')) continue;
      const h = p.querySelector(':scope > h2') || Object.assign(document.createElement('h2'), { textContent: p.dataset.title || '' });
      const head = document.createElement('header'); head.className = 'win-head';
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'win-x'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '✕';
      x.addEventListener('click', (e) => { e.stopPropagation(); this.closePanel(id); });
      const body = document.createElement('div'); body.className = 'win-body';
      while (p.firstChild) body.appendChild(p.firstChild);
      head.append(h, x);
      p.append(head, body);
      // M12: los botones del pie (Entrar / Volver) quedan fijos debajo, fuera de lo que se desplaza
      const foot = body.querySelector(':scope > .win-foot');
      if (foot) p.append(foot);
      p.classList.add('win');
    }
    // ningún toque atraviesa una ventana ni el fondo del menú hacia el juego
    const menus = this.el('menus');
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel']) {
      menus.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
  }

  /** La ✕ hace lo mismo que el botón de salida de cada ventana. */
  closePanel(id) {
    const p = this.el(id);
    const btn = id === 'panelPause' ? this.el('btnResume')
      : id === 'panelSlots' ? this.el('btnSlotsDone')
        : id === 'panelEnd' ? this.el('btnMenu')
          : p?.querySelector('[data-back], [data-resume]');
    if (btn) btn.click(); else this.showPanel(this.game.state === 'play' ? null : 'panelTitle');
  }

  /** M4.2: confirmación modal (borrar / sobrescribir). Devuelve una promesa. */
  ask(title, msg, yes = 'Sí', danger = true) {
    const box = this.el('confirm');
    this.el('cfTitle').textContent = title;
    this.el('cfMsg').textContent = msg;
    const y = this.el('cfYes'), n = this.el('cfNo');
    y.textContent = yes; y.classList.toggle('danger', danger);
    box.classList.remove('hidden');
    return new Promise((res) => {
      const done = (v) => { box.classList.add('hidden'); y.onclick = n.onclick = box.onclick = null; res(v); };
      y.onclick = (e) => { e.stopPropagation(); done(true); };
      n.onclick = (e) => { e.stopPropagation(); done(false); };
      box.onclick = (e) => { if (e.target === box) done(false); };
    });
  }

  /** URG E1: elegir entre varias opciones con la caja de confirmación (null = cancelar). */
  pick(title, msg, options) {
    const box = this.el('confirm'), bar = box?.querySelector('.cf-b');
    if (!box || !bar) return Promise.resolve(null);
    this.el('cfTitle').textContent = title;
    this.el('cfMsg').textContent = msg;
    const y = this.el('cfYes'), n = this.el('cfNo');
    y.style.display = 'none';
    const extra = options.map(([v, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'primary'; b.textContent = label; b.dataset.pick = v;
      bar.appendChild(b); return [b, v];
    });
    box.classList.remove('hidden');
    return new Promise((res) => {
      const done = (v) => { box.classList.add('hidden'); y.style.display = ''; for (const [b] of extra) b.remove(); n.onclick = box.onclick = null; res(v); };
      for (const [b, v] of extra) b.onclick = (e) => { e.stopPropagation(); done(v); };
      n.onclick = (e) => { e.stopPropagation(); done(null); };
      box.onclick = (e) => { if (e.target === box) done(null); };
    });
  }

  /** URG E1: partida de ensayo (armería). Semilla fija, dificultad normal, todo el
      equipo en la mochila. No usa ninguna ranura: no borra ni escribe partidas. */
  async startTrial(cls = null) {
    if (!cls) {
      cls = await this.pick('🧪 Partida de ensayo · armería',
        'Empiezas en el Área con TODAS las armas, escudos, bastones y armaduras en Mochila → Equipo para examinarlas, compararlas y equipártelas. Nada de esta partida se guarda, puntúa ni pasa a tus partidas normales. ¿Con qué clase?',
        [['guerrero', '⚔ Guerrero'], ['arquero', '🏹 Arquero'], ['mago', '✦ Mago']]);
      if (!cls) return;
    }
    const name = (this.el('inpName')?.value || 'Corredor').slice(0, 16);
    const quality = this.game.renderer?.quality || 1;
    const sound = this.el('chkSound')?.checked !== false;
    const opts = { name, seedMode: 'manual', seed: 4242, quality, sound, cfg: Store.getConfig(), difficulty: 'normal', cls, trial: true };
    this.lastOpts = opts;
    this.showPanel(null);
    this.toggleFullscreenOnStart();
    this.game.startRun(opts);
  }

  /* ---------------------------------------------------------- ranuras de guardado */

  slotLabel(s) {
    if (s.empty && s.tomb) {
      const t = s.tomb, m = t.summary || {};
      return `<span class="sl-n">${s.slot}</span><span class="sl-t"><b>☠ ${escapeHtml(t.runName || 'Corredor')} · caído en Pesadilla</b>`
        + `<small>Día ${m.day || 1} · nivel ${m.level || 1} · ${m.kills || 0} Grievers. Su partida terminó para siempre.</small>`
        + `<small class="sl-date">Ranura libre para un corredor nuevo</small></span>`;
    }
    if (s.empty) return `<span class="sl-n">${s.slot}</span><span class="sl-t"><b>Ranura ${s.slot} · vacía</b><small>Sin partida</small></span>`;
    const m = s.summary, D = DIFFICULTY[m.difficulty] || DIFFICULTY.normal;
    const when = m.savedAt ? new Date(m.savedAt).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
    return `<span class="sl-n">${s.slot}</span><span class="sl-t"><b>${escapeHtml(m.runName || 'Corredor')} · día ${m.day || 1}${m.night ? ' (noche)' : ''} · nivel ${m.level || 1}</b>`
      + `<small>${D.icon} ${D.name}${D.death?.permadeath ? ' · 1 vida' : ''} · sector ${m.sector || 1} · ${m.floor ? 'subsuelo' : 'superficie'} · ${fmt(m.time || 0)} jugado</small>`
      + `<small class="sl-date">Guardada: ${when}</small></span>`;
  }

  renderSaves() {
    const L = listSlots();
    this.el('saveSlots').innerHTML = L.map((s) => `<div class="slot-card${s.empty ? ' empty' : ''}" data-slot="${s.slot}">${this.slotLabel(s)}<span class="sl-b">`
      + (s.empty ? `<button type="button" class="mini-btn" data-act="new">Nueva aquí</button>`
        : `<button type="button" class="primary" data-act="load">Cargar</button><button type="button" class="mini-btn danger" data-act="del">Borrar</button>`)
      + '</span></div>').join('');
    const mg = (() => { try { return JSON.parse(localStorage.getItem('mazerunner.slots.meta') || '{}').migrated; } catch { return null; } })();
    this.el('migrateNote').textContent = mg && mg.to ? `Tu partida anterior se copió a la ranura ${mg.to} (hay además una copia de seguridad intacta).` : '';
  }

  renderNewSlots() {
    const L = listSlots();
    if (!this._newSlot) this._newSlot = (L.find((s) => s.empty) || L[getActiveSlot() - 1]).slot;
    this.el('newSlots').innerHTML = L.map((s) => `<button type="button" class="slot-card pick${s.empty ? ' empty' : ''}${s.slot === this._newSlot ? ' sel' : ''}" data-slot="${s.slot}">${this.slotLabel(s)}`
      + (!s.empty ? '<em class="sl-warn">se sobrescribirá</em>' : '') + '</button>').join('');
  }

  openNew(slot) { this._newSlot = slot || null; this.renderNewSlots(); this.renderChars(); this.showPanel('panelNew'); }

  /** M12: selector de personaje (Mateo, Iria…) con su visor 3D (src/charview.js). */
  renderChars() {
    const pick = this.el('charPick');
    if (!pick) return;
    if (!this._personaje) { try { this._personaje = localStorage.getItem('mazerunner.personaje'); } catch { /* ignorar */ } }
    if (!PERSONAJES.some((x) => x.id === this._personaje)) this._personaje = PERSONAJES[0].id;
    const P = PERSONAJES.find((x) => x.id === this._personaje);
    precargarTripo(P.id);   // M14 §8: la partida empieza con su cuerpo ya cargado
    pick.innerHTML = PERSONAJES.map((x) => `<button type="button" class="char-chip${x.id === P.id ? ' on' : ''}" data-char="${x.id}" role="radio" aria-checked="${x.id === P.id}"><b>${escapeHtml(x.name)}</b><small>${escapeHtml(x.tag)}</small></button>`).join('');
    this.el('charDesc').textContent = P.desc + ' Misma progresión para todos: cualquier arma, armadura o técnica.';
    this.el('charName').textContent = P.name;
    if (!this.charView) {
      this.charView = new CharView(this.el('charCanvas'));
      pick.addEventListener('click', (e) => {
        const b = e.target.closest('[data-char]'); if (!b) return;
        this._personaje = b.dataset.char;
        try { localStorage.setItem('mazerunner.personaje', this._personaje); } catch { /* ignorar */ }
        this.game.audio?.click?.();
        this.renderChars();
      });
    }
    this.charView.set(P.id);
  }

  async onSaveAction(act, n) {
    if (act === 'load') { setActiveSlot(n); this.continueRun(); return; }
    if (act === 'new') { this.openNew(n); return; }
    if (act === 'del') {
      const s = listSlots()[n - 1];
      if (s.empty) return;
      const ok = await this.ask(`¿Borrar la ranura ${n}?`, `Se borrará la partida de ${s.summary.runName || 'Corredor'} (día ${s.summary.day || 1}, nivel ${s.summary.level || 1}). No se puede deshacer.`, 'Borrar');
      if (ok) { deleteSlot(n); this.renderSaves(); this.refreshContinue(); }
    }
  }

  /** Antes de sustituir una partida guardada se pide permiso explícito. */
  async confirmOverwrite(n) {
    const d = loadSlot(n);
    if (!d) return true;
    const m = d.summary || {};
    return this.ask(`¿Sobrescribir la ranura ${n}?`, `Ya hay una partida de ${d.runName || 'Corredor'} (día ${m.day || 1}, nivel ${m.level || 1}). Si empiezas aquí se perderá.`, 'Sobrescribir');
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
        const h = this.el('seedHint'); if (h) h.textContent = chip.textContent.toLowerCase();
      });
    }

    this.el('btnStart').addEventListener('click', async () => {
      // M4.2: empezar en una ranura ocupada sólo con permiso explícito
      const n = this._newSlot || getActiveSlot();
      // E2: Pesadilla = una sola vida. Se confirma antes de crear el corredor.
      if (this.difficulty === 'pesadilla' && !(await this.ask('🩸 PESADILLA · una sola vida',
        'Si este corredor muere, su partida termina PARA SIEMPRE: no hay resurrección y no se puede recuperar cargando ni con copias anteriores. Los Grievers son mucho más fuertes y no te esperan. A cambio: corazones de Pesadilla, forja exclusiva y el doble de botín de élite. ¿Crear el corredor?', 'Acepto el riesgo'))) return;
      if (!(await this.confirmOverwrite(n))) return;
      deleteSlot(n);
      setActiveSlot(n);
      this.start('random');
    });
    this.el('btnNewGame')?.addEventListener('click', () => this.openNew());
    this.el('btnLoadGame')?.addEventListener('click', () => { this.renderSaves(); this.showPanel('panelSaves'); });
    this.el('btnCoop')?.addEventListener('click', () => { this.coop?.open?.() ?? this.showPanel('panelCoop'); });
    this.el('btnControls')?.addEventListener('click', () => this.ctl.open('panelSettings'));   // M12: dentro de Configuración
    this.el('btnPauseControls')?.addEventListener('click', () => this.ctl.open('panelPause'));
    this.el('newSlots')?.addEventListener('click', (e) => { const b = e.target.closest('[data-slot]'); if (b) { this._newSlot = +b.dataset.slot; this.renderNewSlots(); } });
    this.el('saveSlots')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); const c = e.target.closest('[data-slot]');
      if (b && c) this.onSaveAction(b.dataset.act, +c.dataset.slot);
    });
    this.el('btnContinue')?.addEventListener('click', () => { if (this._contSlot) setActiveSlot(this._contSlot); this.continueRun(); });
    // guarda al salir de la app / cambiar de pestaña
    const saveOut = () => { if (g.state === 'play' || g.state === 'paused') g.saveNow?.(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveOut(); });
    window.addEventListener('pagehide', saveOut);
    for (const c of document.querySelectorAll('#diffChips .dchip')) {
      c.addEventListener('click', () => this.setDifficulty(c.dataset.diff));
    }
    this.setDifficulty(this.difficulty);
    this.refreshContinue();
    // M4.3: sala cooperativa (y enlace de invitación si se abrió uno)
    this.coop = new CoopUI(this);
    this.coop.boot();
    // EXTRA: expedición asistida (portada y mandos del equipo)
    this.squadUi = new SquadUI(this);
    this.squadUi.boot();
    // M6B-2 §26–30: fabricación, reparación, mejoras y fusión
    this.craft = new CraftUI(this);
    // M7B: clase, árbol de habilidades, atributos y ranuras del HUD
    this.skillUi = new SkillUI(this);
    this.skillUi.boot();
    g.skillHud = () => this.skillUi.updateHud();
    this.el('btnCraftBag')?.addEventListener('click', () => { this.renderBag(); this.showPanel('panelBag'); });
    // EXTRA: panel de diagnóstico (Pausa → Diagnóstico, ?diag=1 o F3)
    this.diag = new Diag(g);
    this.diag.boot();
    this.el('btnRevive')?.addEventListener('click', () => { if (g.revive()) this.showPanel(null); });
    this.el('btnHelp').addEventListener('click', () => this.showPanel('panelHelp'));
    this.el('btnSettings')?.addEventListener('click', () => this.showPanel('panelSettings'));
    // M12: acceso temporal a Marea y Fragua para partidas guardadas de antes (Ajustes → Modo desarrollador)
    this.el('btnDevTripo')?.addEventListener('click', () => {
      const note = this.el('devTripoNote');
      if (!g.player || !(g.state === 'play' || g.state === 'paused') || g._coopRun) { if (note) note.textContent = 'Primero abre o continúa una partida y entra aquí desde Pausa → Ajustes.'; return; }
      const n = darEquipoTripo(g);
      if (note) note.textContent = n ? `Hecho: ${n === 2 ? 'Fragua en la mano y Marea en la mochila' : 'lo que faltaba ya está en tu equipo'}.` : 'Ya tenías Marea y Fragua (mano, cuerpo o mochila).';
      g.audio?.reward?.();
    });
    this.el('shopList')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-shop]');
      if (!b) return;
      this._shopSel = b.dataset.shop;
      this.el('shopList').querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel'));
      b.classList.add('sel');
      this.renderShopDetail();
    });
    this.el('shopDetail')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-buy]');
      if (b) this.buyFromShop(b.dataset.buy);
    });
    this.installDevUi();
    this.el('inpName')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.el('btnStart').click(); });
    this.el('btnScores').addEventListener('click', () => { this.renderScores('scoreList'); this.showPanel('panelScores'); });
    for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => {
      // los ajustes abiertos desde la pausa vuelven a la pausa
      if (this._settingsFromPause && b.closest('#panelSettings')) { this._settingsFromPause = false; this.showPanel('panelPause'); return; }
      this.showPanel('panelTitle');
    });
    this.el('btnPauseSettings')?.addEventListener('click', () => { this._settingsFromPause = true; this.showPanel('panelSettings'); });
    for (const b of document.querySelectorAll('[data-resume]')) b.addEventListener('click', () => this.resumeFromOverlay());

    // M5B (anexo): el minimapa acepta varios toques a la vez y nunca pausa.
    // Un toque corto abre/cierra el mapa completo (aunque otro dedo esté en el
    // joystick: cada dedo es un puntero); dos dedos cambian su alcance.
    const mmw = this.el('minimapWrap');
    if (mmw) {
      const P = new Map(); let pinch = null;
      const d2 = () => { const a = [...P.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
      mmw.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        mmw.setPointerCapture?.(e.pointerId);
        // M14: la duración del toque se mide con la hora de los eventos (cuando pasó), no con la de su manejador: un
        // fotograma largo entre bajar y subir el dedo hacía que un toque corto no contara
        P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp || performance.now() });
        if (P.size === 2) pinch = { d: d2(), z: this.game.mmZoom || 34 };
      });
      mmw.addEventListener('pointermove', (e) => {
        const q = P.get(e.pointerId); if (!q) return;
        q.x = e.clientX; q.y = e.clientY;
        if (pinch && P.size >= 2 && pinch.d > 8) {
          const g = this.game; g.mmZoom = Math.max(16, Math.min(70, pinch.z * pinch.d / Math.max(8, d2())));
          g.mmT = 0; pinch.moved = true;
        }
      });
      const up = (e, cancel) => {
        const q = P.get(e.pointerId); P.delete(e.pointerId); if (!q) return;
        if (pinch) { if (!P.size) { if (pinch.moved) { const z = Math.round(this.game.mmZoom); Store.saveSettings({ ...Store.getSettings(), mmZoom: z }); if (this.el('rngMmZoom')) { this.el('rngMmZoom').value = z; this.el('mmZoomVal').textContent = `${z} m`; } } pinch = null; } return; }
        const g = this.game;
        const tap = !cancel && (e.timeStamp || performance.now()) - q.t0 < 450 && Math.hypot(q.x - q.x0, q.y - q.y0) < 14;
        if (tap && g.state === 'play' && !g.intro) { this.renderBigMap(); g.setMapLive(!g.mapLive); }
      };
      mmw.addEventListener('pointerup', (e) => up(e));
      mmw.addEventListener('pointercancel', (e) => up(e, true));
      mmw.addEventListener('click', (e) => e.preventDefault());
    }
    // M6B-1: el mapa completo sale del HUD (que está por debajo de los controles) y
    // queda encima de todo; sus gestos no llegan al juego
    { const mf = this.el('mapFull'); if (mf && mf.parentNode !== document.body) document.body.appendChild(mf);
      for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel']) mf?.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); }
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.game.mapLive) { e.preventDefault(); this.game.setMapLive(false); } });
    this.renderBigMap();
    // v15: tocar el nombre del arma con el arco cambia de flecha
    this.el('weaponChip')?.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.game.player?.weapon === 'bow') this.game.cycleArrow(); });
    this.el('btnLore')?.addEventListener('click', () => this.openLore());
    for (const b of document.querySelectorAll('[data-lore]')) {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-lore]').forEach((x) => x.classList.toggle('on', x === b));
        this.el('loreFirst').classList.toggle('hidden', b.dataset.lore !== 'first');
        this.el('loreList').classList.toggle('hidden', b.dataset.lore !== 'log');
        this.el('loreSeq')?.classList.toggle('hidden', b.dataset.lore !== 'seq');
        this.el('loreAtlas')?.classList.toggle('hidden', b.dataset.lore !== 'atlas');
        if (b.dataset.lore === 'atlas') renderJournal(this.el('loreAtlas'), this.game);   // M6B-2: diario del explorador
      });
    }
    this.el('btnSkip')?.addEventListener('click', () => g.skipIntro(false));
    const wb = this.el('btnWeapon');
    wb?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (g.state === 'play' && !g.intro) g.cycleWeapon(); }, { passive: false });
    this.el('weaponChip')?.addEventListener('click', () => { if (g.state === 'play' && !g.intro) g.cycleWeapon(); });
    this.el('panelBag')?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-bag]');
      if (tab) {
        const panel = e.currentTarget;
        for (const page of panel.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== tab.dataset.bag;
        for (const b of panel.querySelectorAll('[data-bag]')) b.setAttribute('aria-pressed', String(b === tab));
        panel.scrollTop = 0;
        return;
      }
      const use = e.target.closest('[data-use]');
      const eq = e.target.closest('[data-equip]');
      const lamp = e.target.closest('[data-lamp]');
      if (use) {
        // el cepo se arma delante de ti: vuelve a la partida para verlo
        if (g.useItem(use.dataset.use) && (use.dataset.use === 'cepo' || use.dataset.use === 'antorcha')) { this.resumeFromOverlay(); return; }
      } else if (eq) g.equip(eq.dataset.equip);
      else if (lamp) selectLamp(g, lamp.dataset.lamp);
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
    this.el('btnRestart').addEventListener('click', async () => {
      const msg = g._trialRun ? 'Vuelves a empezar la partida de ensayo (no toca tus ranuras).' : `Empiezas de nuevo con la misma semilla en la ranura ${getActiveSlot()}: se pierde lo que llevas.`;
      if (!(await this.ask('¿Reiniciar la partida?', msg, 'Reiniciar'))) return;
      this.showPanel(null); this.start('same');
    });
    this.el('btnQuit').addEventListener('click', () => { g.quit(); this.showPanel('panelTitle'); });
    this.el('btnTrial')?.addEventListener('click', () => this.startTrial());

    const endRestart = async (mode) => {
      if (!(mode === 'same' && this.lastOpts?.trial) && !(await this.confirmOverwrite(getActiveSlot()))) return;
      this.showPanel(null); this.start(mode);
    };
    this.el('btnAgain').addEventListener('click', () => endRestart('same'));
    this.el('btnNewSeed').addEventListener('click', () => endRestart('random'));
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
    // En vertical también se gira el menú: el juego (y su portada) son apaisados.
    const force = !!(coarse && portrait);
    const changed = root.classList.contains('force-land') !== force;
    root.classList.toggle('force-land', force);
    root.classList.toggle('short', force && window.innerWidth <= 480);
    // M12: pantalla baja (móvil en horizontal, girado o no): ventanas en columnas, sin desplazar
    const alto = force ? window.innerWidth : window.innerWidth > window.innerHeight ? window.innerHeight : Infinity;
    root.classList.toggle('flat', alto <= 560);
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
    // M14 §6: sensibilidad por eje, invertir X, campo de visión, seguimiento y hombro
    const pctL = (v) => `${Math.round(v * 100)}%`;
    const fovLbl = (v) => (v < 0.93 ? 'cerrado' : v > 1.07 ? 'abierto' : 'normal') + ` (${Math.round(v * 100)}%)`;
    const folLbl = (v) => (v < 0.8 ? 'suave' : v > 1.2 ? 'firme' : 'normal') + ` (${Math.round(v * 100)}%)`;
    const camFill = (st) => {
      if (this.el('rngSensX')) { this.el('rngSensX').value = st.sensX ?? 1; this.el('sensXVal').textContent = pctL(Number(st.sensX ?? 1)); }
      if (this.el('rngSensY')) { this.el('rngSensY').value = st.sensY ?? 1; this.el('sensYVal').textContent = pctL(Number(st.sensY ?? 1)); }
      if (this.el('chkInvertX')) this.el('chkInvertX').checked = !!st.invertX;
      if (this.el('rngCamFov')) { this.el('rngCamFov').value = st.camFov ?? 1; this.el('camFovVal').textContent = fovLbl(Number(st.camFov ?? 1)); }
      if (this.el('rngCamFollow')) { this.el('rngCamFollow').value = st.camFollow ?? 1; this.el('camFollowVal').textContent = folLbl(Number(st.camFollow ?? 1)); }
      if (this.el('selCamShoulder')) this.el('selCamShoulder').value = ['auto', 'right', 'left', 'center'].includes(st.camShoulder) ? st.camShoulder : 'auto';
    };
    camFill(s);
    this.el('rngAimSens').value = s.aimSens;
    this.el('aimSensVal').textContent = Number(s.aimSens).toFixed(2);
    this.el('rngSmooth').value = s.smooth;
    this.el('smoothVal').textContent = `${Math.round(s.smooth * 100)}%`;
    this.el('chkAccel').checked = s.accel !== false;
    this.el('chkAssist').checked = s.assist !== false;
    this.el('rngBob').value = s.bob;
    this.el('bobVal').textContent = `${Math.round(s.bob * 100)}%`;
    this.el('chkSound').checked = s.sound !== false;
    const VOLS = [['rngVolMaster', 'volMaster'], ['rngVolMusic', 'volMusic'], ['rngVolSfx', 'volSfx'], ['rngVolAmb', 'volAmb'], ['rngVolUi', 'volUi']];
    for (const [id, k] of VOLS) if (this.el(id)) { this.el(id).value = s[k]; this.el(id + 'Val').textContent = `${Math.round(s[k] * 100)}%`; }
    if (this.el('chkSoundCues')) this.el('chkSoundCues').checked = !!s.soundCues;
    const camLbl = (v) => (v < 0.9 ? 'cerca' : v > 1.1 ? 'lejos' : 'normal') + ` (${Math.round(v * 100)}%)`;
    if (this.el('rngCamDist')) { this.el('rngCamDist').value = s.camDist ?? 1; this.el('camDistVal').textContent = camLbl(Number(s.camDist ?? 1)); }
    const hLbl = (v) => (v < 0.92 ? 'baja' : v > 1.08 ? 'alta' : 'normal') + ` (${Math.round(v * 100)}%)`;
    if (this.el('rngCamHeight')) { this.el('rngCamHeight').value = s.camHeight ?? 1; this.el('camHeightVal').textContent = hLbl(Number(s.camHeight ?? 1)); }
    const lLbl = (v) => (v < 0.88 ? 'corto' : v > 1.12 ? 'amplio' : 'normal') + ` (${Math.round(v * 9)} m)`;
    if (this.el('rngLampRange')) { this.el('rngLampRange').value = s.lampRange ?? 1; this.el('lampRangeVal').textContent = lLbl(Number(s.lampRange ?? 1)); }
    if (this.el('selCamAssist')) this.el('selCamAssist').value = ['off', 'soft', 'full'].includes(s.camAssist) ? s.camAssist : 'soft';
    if (this.el('chkHaptics')) this.el('chkHaptics').checked = s.haptics !== false;
    if (this.el('chkFps')) this.el('chkFps').checked = s.showFps !== false;
    if (this.el('selCine')) this.el('selCine').value = ['full', 'reduced', 'off'].includes(s.cine) ? s.cine : 'full';
    if (this.el('selFpsCap')) this.el('selFpsCap').value = s.fpsCap === 30 ? '30' : '60';
    // v20: imagen y accesibilidad
    const pct = (v) => `${Math.round(v * 100)}%`;
    if (this.el('selQuality')) this.el('selQuality').value = ['auto', 'bajo', 'medio', 'alto', 'ultra', 'custom'].includes(s.gfx) ? s.gfx : 'auto';
    // EXP-01C §15: ajustes del perfil «Personalizado»
    const GC = { base: 'alto', res: 1, tex: '1k', pbr: true, noTile: true, shadows: 2048, far: 1, veg: 1, part: 1, clouds: true, ...(s.gfxC || {}) };
    const pc = (v) => `${Math.round(v * 100)}%`;
    const gcSet = () => {
      this.el('gfxCustom')?.classList.toggle('hidden', this.el('selQuality')?.value !== 'custom');
      for (const [id, k] of [['gcRes', 'res'], ['gcFar', 'far'], ['gcVeg', 'veg'], ['gcPart', 'part']]) if (this.el(id + 'Val')) this.el(id + 'Val').textContent = pc(Number(this.el(id).value));
    };
    if (this.el('gcBase')) {
      this.el('gcBase').value = GC.base; this.el('gcTex').value = GC.tex; this.el('gcPbr').value = GC.pbr ? '1' : '0';
      this.el('gcShadows').value = String(GC.shadows); this.el('gcRes').value = GC.res; this.el('gcFar').value = GC.far;
      this.el('gcVeg').value = GC.veg; this.el('gcPart').value = GC.part; this.el('gcNoTile').checked = !!GC.noTile; this.el('gcClouds').checked = GC.clouds !== false;
    }
    gcSet();
    if (this.el('chkGfxAdapt')) this.el('chkGfxAdapt').checked = s.gfxAdapt !== false;
    if (this.el('rngFxAmb')) { this.el('rngFxAmb').value = s.fxAmb ?? 1; this.el('fxAmbVal').textContent = pct(Number(s.fxAmb ?? 1)); }
    if (this.el('rngCamShake')) { this.el('rngCamShake').value = s.camShake ?? 1; this.el('camShakeVal').textContent = pct(Number(s.camShake ?? 1)); }
    // M5B (anexo): minimapa y mapa completo
    const MM = [['rngMmSize', 'mmSize', 1, pct], ['rngMmAlpha', 'mmAlpha', 0.8, pct], ['rngMmZoom', 'mmZoom', 34, (v) => `${Math.round(v)} m`], ['rngMapAlpha', 'mapAlpha', 0.72, pct]];
    for (const [id, k, d, f] of MM) if (this.el(id)) { this.el(id).value = s[k] ?? d; this.el(id.replace('rng', '').replace(/^./, (c) => c.toLowerCase()) + 'Val').textContent = f(Number(s[k] ?? d)); }
    const NAMES = { bajo: 'Rendimiento', medio: 'Equilibrado', alto: 'Alto', ultra: 'Ultra', custom: 'Personalizado' };
    this.game.on.profile = (name, auto, lowered) => {
      if (this.el('gfxInfo')) this.el('gfxInfo').textContent = auto ? `Calidad automática: ahora ${NAMES[name] || name}${lowered ? ' (bajada porque el juego iba lento)' : ''}.` : `Calidad fija: ${NAMES[name] || name}.`;
      if (lowered && this.game.state === 'play') this.toast(`Calidad gráfica: ${NAMES[name] || name}`, 1.6);
    };
    if (this.game.renderer?.profileName) this.game.on.profile(this.game.renderer.profileName, this.game._gfxSel === 'auto');

    const apply = () => {
      const st = {
        sens: parseFloat(this.el('rngSens').value),
        invertY: this.el('chkInvert').checked,
        invertX: !!this.el('chkInvertX')?.checked,
        sensX: parseFloat(this.el('rngSensX')?.value ?? '1'),
        sensY: parseFloat(this.el('rngSensY')?.value ?? '1'),
        camFov: parseFloat(this.el('rngCamFov')?.value ?? '1'),
        camFollow: parseFloat(this.el('rngCamFollow')?.value ?? '1'),
        camShoulder: this.el('selCamShoulder')?.value || 'auto',
        aimSens: parseFloat(this.el('rngAimSens').value),
        smooth: parseFloat(this.el('rngSmooth').value),
        accel: this.el('chkAccel').checked,
        assist: this.el('chkAssist').checked,
        bob: parseFloat(this.el('rngBob').value),
        sound: this.el('chkSound').checked,
        soundCues: !!this.el('chkSoundCues')?.checked,
        camDist: parseFloat(this.el('rngCamDist')?.value || '1'),
        camHeight: parseFloat(this.el('rngCamHeight')?.value || '1'),
        camAssist: this.el('selCamAssist')?.value || 'soft',
        lampRange: parseFloat(this.el('rngLampRange')?.value || '1'),
        haptics: this.el('chkHaptics') ? this.el('chkHaptics').checked : true,
        showFps: this.el('chkFps') ? this.el('chkFps').checked : true,
        gfx: this.el('selQuality')?.value || 'auto',
        gfxAdapt: this.el('chkGfxAdapt') ? this.el('chkGfxAdapt').checked : true,
        gfxC: this.el('gcBase') ? {
          base: this.el('gcBase').value, tex: this.el('gcTex').value, pbr: this.el('gcPbr').value === '1',
          shadows: +this.el('gcShadows').value, res: +this.el('gcRes').value, far: +this.el('gcFar').value,
          veg: +this.el('gcVeg').value, part: +this.el('gcPart').value, noTile: this.el('gcNoTile').checked, clouds: this.el('gcClouds').checked,
        } : undefined,
        fxAmb: parseFloat(this.el('rngFxAmb')?.value ?? '1'),
        camShake: parseFloat(this.el('rngCamShake')?.value ?? '1'),
        mmSize: parseFloat(this.el('rngMmSize')?.value ?? '1'),
        mmAlpha: parseFloat(this.el('rngMmAlpha')?.value ?? '0.8'),
        mmZoom: parseFloat(this.el('rngMmZoom')?.value ?? '34'),
        mapAlpha: parseFloat(this.el('rngMapAlpha')?.value ?? '0.72'),
        cine: this.el('selCine')?.value || 'full',
        fpsCap: this.el('selFpsCap')?.value === '30' ? 30 : 60,
      };
      if (this.el('fxAmbVal')) this.el('fxAmbVal').textContent = pct(st.fxAmb);
      if (this.el('camShakeVal')) this.el('camShakeVal').textContent = pct(st.camShake);
      for (const [id, k, , f] of MM) { const e = this.el(id.replace('rng', '').replace(/^./, (c) => c.toLowerCase()) + 'Val'); if (e) e.textContent = f(st[k]); }
      if (this.el('camDistVal')) this.el('camDistVal').textContent = camLbl(st.camDist);
      if (this.el('camHeightVal')) this.el('camHeightVal').textContent = hLbl(st.camHeight);
      if (this.el('lampRangeVal')) this.el('lampRangeVal').textContent = lLbl(st.lampRange);
      for (const [id, k] of VOLS) if (this.el(id)) { st[k] = parseFloat(this.el(id).value); this.el(id + 'Val').textContent = `${Math.round(st[k] * 100)}%`; }
      camFill(st);
      gcSet();
      Store.saveSettings({ ...Store.getSettings(), ...st });
      this.el('sensVal').textContent = st.sens.toFixed(1);
      this.el('aimSensVal').textContent = st.aimSens.toFixed(2);
      this.el('smoothVal').textContent = `${Math.round(st.smooth * 100)}%`;
      this.el('bobVal').textContent = `${Math.round(st.bob * 100)}%`;
      this.game.applySettings(st);
    };
    ['rngSens', 'rngAimSens', 'rngSmooth', 'chkAccel', 'chkInvert', 'chkAssist', 'rngBob', 'chkSound', 'chkSoundCues', 'rngCamDist', 'rngCamHeight', 'rngLampRange', 'chkHaptics', 'chkFps', 'chkGfxAdapt', 'rngFxAmb', 'rngCamShake', 'rngMmSize', 'rngMmAlpha', 'rngMmZoom', 'rngMapAlpha', ...VOLS.map((v) => v[0])].forEach((id) => this.el(id)?.addEventListener('input', apply));
    this.el('selQuality')?.addEventListener('change', apply);
    ['gcRes', 'gcFar', 'gcVeg', 'gcPart'].forEach((id) => this.el(id)?.addEventListener('change', apply));
    ['gcRes', 'gcFar', 'gcVeg', 'gcPart'].forEach((id) => this.el(id)?.addEventListener('input', gcSet));
    ['gcBase', 'gcTex', 'gcPbr', 'gcShadows', 'gcNoTile', 'gcClouds'].forEach((id) => this.el(id)?.addEventListener('change', apply));
    this.el('selCamAssist')?.addEventListener('change', apply);
    // M14 §6: controles nuevos y «Restaurar» (sólo la cámara; el resto de ajustes no cambia)
    ['rngSensX', 'rngSensY', 'rngCamFov', 'rngCamFollow', 'chkInvertX'].forEach((id) => this.el(id)?.addEventListener('input', apply));
    this.el('selCamShoulder')?.addEventListener('change', apply);
    this.el('btnCamReset')?.addEventListener('click', () => {
      const D = Store.CAM_DEFAULTS;
      Store.saveSettings({ ...Store.getSettings(), ...D });
      this.el('rngSens').value = D.sens; this.el('chkInvert').checked = D.invertY; this.el('rngAimSens').value = D.aimSens;
      this.el('rngSmooth').value = D.smooth; this.el('rngBob').value = D.bob;
      if (this.el('rngCamDist')) this.el('rngCamDist').value = D.camDist;
      if (this.el('rngCamHeight')) this.el('rngCamHeight').value = D.camHeight;
      if (this.el('rngCamShake')) this.el('rngCamShake').value = D.camShake;
      if (this.el('selCamAssist')) this.el('selCamAssist').value = D.camAssist;
      camFill(D);
      apply();
      this.toast?.('Cámara restaurada a sus valores predeterminados', 1.6);
    });
    this.el('selCine')?.addEventListener('change', apply);
    this.el('selFpsCap')?.addEventListener('change', apply);
    this.el('btnPerfPanel')?.addEventListener('click', () => { this.diag?.toggle(true); this.toast?.('📊 Panel de rendimiento abierto (F3 o Pausa → Diagnóstico para cerrarlo)'); });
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
    if (mode === 'same' && this.lastOpts?.trial) { this.startTrial(this.lastOpts.cls); return; }   // el ensayo no toca ranuras
    const name = (this.el('inpName').value || 'Corredor').slice(0, 16);
    Store.setName(name);
    const quality = this.game.renderer?.quality || 1; // v20: lo fija el perfil gráfico
    const sound = this.el('chkSound').checked;

    let seedMode, seed;
    if (mode === 'same' && this.lastOpts) {
      seedMode = this.lastOpts.seedMode; seed = this.lastOpts.seed;
    } else {
      seedMode = this.seedMode;
      seed = parseInt(this.el('inpSeed').value, 10) || 0;
    }
    const opts = { name, seedMode, seed, quality, sound, cfg: Store.getConfig(), difficulty: this.difficulty, slot: getActiveSlot(), personaje: this._personaje || PERSONAJES[0].id };
    clearRun(); // partida nueva en la ranura activa (ya confirmada si estaba ocupada)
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

  /** v15.2: dificultad elegida en la portada. */
  setDifficulty(id) {
    const D = DIFFICULTY[id] || DIFFICULTY.normal;
    this.difficulty = D.id;
    try { localStorage.setItem('mazerunner.diff', D.id); } catch { /* ignorar */ }
    for (const c of document.querySelectorAll('#diffChips .dchip')) c.classList.toggle('on', c.dataset.diff === D.id);
    const d = this.el('diffDesc'); if (d) d.innerHTML = diffCard(D.id);
  }

  /** Muestra «Continuar partida» si hay una guardada. */
  refreshContinue() {
    const n = mostRecentSlot();
    this._contSlot = n;
    const d = n ? loadSlot(n) : null;
    this.el('contBox')?.classList.toggle('hidden', !d);
    if (d) {
      const s = d.summary || {};
      const D = DIFFICULTY[d.difficulty] || DIFFICULTY.normal;
      const ago = Math.max(0, Math.round((Date.now() - (d.savedAt || Date.now())) / 60000));
      this.el('contInfo').textContent = `Ranura ${n} · ${d.runName || 'Corredor'} · día ${s.day || 1}${s.night ? ' (noche)' : ''} · nivel ${s.level || 1} · ${D.icon} ${D.name} · hace ${ago < 60 ? ago + ' min' : Math.round(ago / 60) + ' h'}`;
    }
  }

  async continueRun() {
    const d = loadRunData();
    if (!d) { this.refreshContinue(); return; }
    if (this._checking) return;
    // E2: antes de cargar, integridad local (cementerio, huella de dificultad,
    // copias) y, si hay red, el registro del servidor.
    const loc = checkLocal(d, allRuns());
    if (!loc.ok) { await this.refuseLoad(d, loc); return; }
    if (loc.migrate) Object.assign(d, loc.fix);   // partidas anteriores a la E2: identidad nueva
    this._checking = true;
    const btn = this.el('btnContinue'); if (btn) btn.disabled = true;
    let rem;
    try { rem = await checkRemote(d); } finally { this._checking = false; if (btn) btn.disabled = false; }
    if (!rem.ok) { await this.refuseLoad(d, rem); return; }
    if (rem.rekey) { d.runId = newRunId(); d.runCreated = Date.now(); }   // ver integrity.checkRemote
    const quality = this.game.renderer?.quality || 1;
    const sound = this.el('chkSound').checked;
    this.lastOpts = { name: d.runName, seedMode: 'manual', seed: d.seed, quality, sound, cfg: Store.getConfig(), difficulty: d.difficulty };
    this.showPanel(null);
    this.toggleFullscreenOnStart();
    this.game.startRun({ ...this.lastOpts, resume: d });
  }

  /** E2: una partida que no se puede cargar. Si el servidor dice que el
      corredor murió, se entierra también aquí (cementerio + lápida). */
  async refuseLoad(d, r) {
    if (r.reason === 'dead' && d?.runId) {
      bury({ runId: d.runId, name: d.runName, seed: d.seed, difficulty: d.difficulty, created: d.runCreated, diedAt: Date.now(), day: d.summary?.day || 1, level: d.summary?.level || 1, seq: d.saveSeq || 0, fromServer: !!r.serverDead });
      writeTombstone(getActiveSlot(), { runId: d.runId, runName: d.runName, difficulty: d.difficulty, diedAt: Date.now(), summary: { day: d.summary?.day || 1, level: d.summary?.level || 1, kills: d.game?.kills || 0 } });
    }
    await this.ask('No se puede continuar', r.msg || 'Esta partida no se puede cargar.', 'Entendido', false);
    this.refreshContinue();
    if (!this.el('panelSaves')?.classList.contains('hidden')) this.renderSaves();
  }

  showEnd(kind, data) {
    const g = this.game, win = kind === 'win';
    const perma = !win && data.permadeath;
    this.el('endTitle').textContent = win ? '🟢 ¡HAS ESCAPADO DEL LABERINTO!' : perma ? '☠ HAS CAÍDO PARA SIEMPRE' : '☠ TE HAN ATRAPADO';
    this.el('endArt').classList.toggle('win', win);
    const rank = this.el('endRank');
    if (rank) rank.textContent = runnerRank(kind, data);
    const ep = this.el('endEpilogue');
    if (ep) ep.innerHTML = epilogue(kind, data, g.runName).map((l) => `<p>${escapeHtml(l)}</p>`).join('');
    this.el('endBody').innerHTML = `${win ? '' : deathReport(data)}
      <div class="stats">
        <div class="stat"><div class="k">CORREDOR</div><div class="v">${escapeHtml(g.runName)}</div></div>
        <div class="stat"><div class="k">TIEMPO</div><div class="v">${fmt(data.time)}</div></div>
        <div class="stat"><div class="k">SECTOR</div><div class="v">${data.sector}/8</div></div>
        <div class="stat"><div class="k">CÓDIGOS</div><div class="v">${g.player.codes}/3</div></div>
        <div class="stat"><div class="k">SECUENCIA</div><div class="v">${g.seq?.knownCount() ?? 0}/6</div></div>
        ${data.escape != null ? `<div class="stat"><div class="k">HUIDA</div><div class="v">${fmt(data.escape)}</div></div>` : ''}
        <div class="stat"><div class="k">BITÁCORA</div><div class="v">${data.notes || 0}/8</div></div>
        <div class="stat"><div class="k">CARTOGRAFIADO</div><div class="v">${Math.round((data.mapped || 0) * 100)}%</div></div>
        <div class="stat"><div class="k">GRIEVERS ABATIDOS</div><div class="v">${data.kills || 0}</div></div>
        <div class="stat"><div class="k">DÍAS SOBREVIVIDOS</div><div class="v">${data.days || 0}</div></div>
        <div class="stat"><div class="k">RANGO</div><div class="v">${escapeHtml(data.rank || 'Novato')}</div></div>
      </div>
      ${win ? '' : `<div class="end-hook">${escapeHtml(g.seq?.complete() ? 'Conocías la secuencia entera. El Agujero estaba ahí. Una vez más.' : (g.seq?.knownCount() || 0) > 0 ? `Te faltaban ${6 - g.seq.knownCount()} posiciones de la secuencia. Ahora conoces el camino.` : 'El Laberinto te ha enseñado sus reglas. La próxima vez, corre más lejos.')}</div>`}
      <div class="tiny-note">Semilla: ${seedLabel(g.seed)}${win ? '' : ' — reinténtala con «Repetir semilla»'}</div>`;
    this.renderScores('endScores');
    // v15.2: revivir (si la dificultad lo permite y te quedan)
    const rb = this.el('reviveBox');
    if (rb) {
      rb.classList.toggle('hidden', win || !data.canRevive);
      const ri = this.el('reviveInfo');
      if (ri && data.canRevive) ri.textContent = 'Las pérdidas ya se han aplicado y guardado. Los Medicuras te esperan en la fogata.';
    }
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

  /** M4.3b: avisos que se pueden leer. Cada aviso dura lo que se tarda en
      leerlo (≈14 letras/s + 1,2 s; nunca menos de lo pedido ni más de 8 s).
      Si llega otro mientras tanto, se apilan (hasta 3, el más nuevo abajo)
      en vez de borrar el anterior; un aviso repetido sólo alarga su tiempo. */
  toast(msg, dur = 2) {
    msg = String(msg ?? '');
    if (!msg) return;
    const now = performance.now();
    const read = Math.min(8, Math.max(dur, 1.2 + msg.length / 14)) * 1000;
    this._toasts = (this._toasts || []).filter((x) => x.until > now);
    const same = this._toasts.find((x) => x.msg === msg);
    if (same) same.until = now + read;
    else {
      this._toasts.push({ msg, until: now + read });
      // si hay que quitar uno, el más viejo (que ya lleva un rato a la vista)
      while (this._toasts.length > 3) this._toasts.shift();
    }
    this._toastRender();
  }

  _toastRender() {
    const t = this.el('toast'), now = performance.now();
    this._toasts = (this._toasts || []).filter((x) => x.until > now);
    const n = this._toasts.length;
    if (n) t.innerHTML = this._toasts.map((x, i) => `<div class="tl${i < n - 1 ? ' old' : ''}">${escapeHtml(x.msg)}</div>`).join('');
    t.classList.toggle('show', n > 0);
    clearTimeout(this.toastTimer);
    if (n) this.toastTimer = setTimeout(() => this._toastRender(), Math.max(60, Math.min(...this._toasts.map((x) => x.until)) - now));
  }
}

/* ------------------------------------------- cuadritos de equipo */
const ARMOR_SLOT_ORDER = ['head', 'torso', 'arms', 'hands', 'legs', 'feet'];
const ARMOR_ORDER = (id) => { const i = ARMOR_SLOT_ORDER.indexOf(ARMOR[id]?.slot); return i < 0 ? 0 : i; };
const SLOT_GLYPH = { blade: '🗡', spear: '🔱', bow: '🏹', shield: '🛡', head: '⛑', torso: '🦺', arms: '💪', hands: '🧤', legs: '👖', feet: '🥾' };
/** Un cuadro de la mochila: miniatura 3D, color de rareza, mejora y desgaste. */
function gearTile(inst, slot, on, selUid) {
  const d = defOf(inst.def), R = RARITIES[inst.rar] || RARITIES.comun;
  const fr = inst.durMax ? Math.max(0, inst.dur / inst.durMax) : 1;
  const tip = `${d?.name || inst.def}${inst.upg ? ` +${inst.upg}` : ''} · ${R.name}`;
  return `<button type="button" class="tile${on ? ' on' : ''}${selUid === inst.uid ? ' sel' : ''}" style="--rc:${R.color}" data-gear="${inst.uid}" data-slot="${slot}"${on ? ' data-on="1"' : ''} title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">`
    + thumbImg(inst.def, d?.icon || SLOT_GLYPH[slot] || '•')
    + `<span class="piece-name">${escapeHtml(d?.name || inst.def)}</span>`
    + (inst.upg ? `<span class="tl">+${inst.upg}</span>` : '')
    + `<span class="gd"><i style="width:${Math.round(fr * 100)}%;background:${fr <= 0 ? '#c33' : fr < 0.25 ? '#e8a33c' : '#6fbf6a'}"></i></span></button>`;
}

/* ---------------------------------------------------------- E2: dificultad */

/** Etiqueta de rareza y procedencia de una pieza mejorada (variante). */
function tagHtml(vt) {
  if (!vt) return '';
  return `<small class="vtag" style="color:${vt.color}">${vt.icon} ${escapeHtml(vt.name)} · ${escapeHtml(vt.rarity)}${vt.origin ? ` · ${escapeHtml(vt.origin)}` : ''}</small>`;
}

/** Ficha de la dificultad (pantalla de nueva partida): riesgo, amenaza,
    lo que cuesta morir y lo que se gana. Todo sale de src/data/difficulty.js. */
function diffCard(id) {
  const D = DIFFICULTY_TABLE[id] || DIFFICULTY_TABLE.normal;
  const risk = '●'.repeat(D.risk) + '○'.repeat(4 - D.risk);
  const li = (arr, cls) => arr.map((t) => `<li class="${cls}">${escapeHtml(t)}</li>`).join('');
  return `<span class="dd-head"><b style="color:${D.color}">${D.icon} ${escapeHtml(D.name)}</b>`
    + `<span class="dd-risk" title="Riesgo">${risk}</span>`
    + (D.death.permadeath ? '<span class="dd-perma">UNA SOLA VIDA</span>' : '') + '</span>'
    + `<span class="dd-tag">${escapeHtml(D.tagline)}</span>`
    + `<ul class="dd-list">${li(threatLines(D), 'dd-t')}${li(deathLines(D), 'dd-d')}${li(D.rewards || [], 'dd-r')}</ul>`;
}

/** Lo que costó morir (pantalla de fin). */
function deathReport(data) {
  const r = data.death;
  if (!r) return '';
  if (r.permadeath) return '<div class="death-rep perma"><b>Muerte permanente.</b> Este corredor y su partida han terminado. Su ranura queda libre para uno nuevo.</div>';
  const lost = r.lost?.length ? r.lost.map(escapeHtml).join(' · ') : 'nada';
  const kept = r.kept?.length ? r.kept.map(escapeHtml).join(' · ') : '';
  return `<div class="death-rep"><div><b>Perdiste:</b> ${lost}</div>`
    + (r.pack ? `<div><b>🎒 Tu mochila quedó donde caíste:</b> ${escapeHtml([].concat(r.pack).join(', '))}. Recógela antes de volver a morir.</div>` : '')
    + (r.packLost ? '<div class="warn">La mochila de tu muerte anterior se ha perdido para siempre.</div>' : '')
    + (r.injury ? `<div><b>${escapeHtml(r.injury)}</b></div>` : '')
    + (kept ? `<div class="keep"><b>Conservas:</b> ${kept}</div>` : '') + '</div>';
}
