/* =============================================================
   Maze Runner — M4.2: editor de controles táctiles

   Perfiles: estándar (la rejilla de siempre), compacto (botones más
   pequeños) y personalizado (cada botón donde lo dejes, con su tamaño y
   opacidad). Diestro / zurdo refleja la rejilla y pasa el joystick a la
   derecha. Las posiciones se guardan relativas a la pantalla (0..1), así
   que valen para cualquier resolución u orientación, y al aplicarlas se
   recortan a un margen seguro: ningún botón puede quedar fuera.

   Mientras el editor está abierto, un escuchador en fase de captura se
   queda con todos los toques de #touch: los botones no reciben nada, así
   que no se ejecuta ninguna acción.
   ============================================================= */

import * as Store from './storage.js';

// M6B-1: la bengala pasa al menú «más» (btnMore ocupa su sitio en el editor)
export const CTL_IDS = ['btnQ0', 'btnQ1', 'btnQ2', 'btnQ3', 'btnAction', 'btnFlash', 'btnMore', 'btnRun', 'btnWeapon', 'btnDodge', 'btnJump', 'btnAttack', 'stickHint'];
const NAMES = { btnQ0: 'Acceso rápido 1', btnQ1: 'Acceso rápido 2', btnQ2: 'Acceso rápido 3', btnQ3: 'Acceso rápido 4', btnAction: 'Usar', btnFlash: 'Linterna', btnMore: 'Más acciones', btnRun: 'Correr', btnWeapon: 'Arma', btnDodge: 'Esquivar', btnJump: 'Saltar / trepar', btnAttack: 'Atacar', stickHint: 'Zona del joystick' };
const MARGIN = 8;        // px libres hasta el borde (además del área segura del móvil)
const MIN_TOUCH = 40;    // ningún botón por debajo de 40 px de diámetro
export const CTL_DEFAULT = { v: 1, profile: 'standard', hand: 'right', stick: { size: 1, sens: 1 }, btn: {} };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sanitizeOld = (b) => (b && Number.isFinite(+b.x) && Number.isFinite(+b.y) ? { x: clamp(+b.x, 0, 1), y: clamp(+b.y, 0, 1), s: clamp(+b.s || 1, 0.75, 1.5), o: clamp(+b.o || 1, 0.3, 1) } : null);

/** Normaliza lo guardado (tolerante a datos viejos o manipulados). */
export function sanitizeCtl(c) {
  const o = { ...CTL_DEFAULT, stick: { ...CTL_DEFAULT.stick }, btn: {} };
  if (!c || typeof c !== 'object') return o;
  if (['standard', 'compact', 'custom'].includes(c.profile)) o.profile = c.profile;
  if (c.hand === 'left') o.hand = 'left';
  if (c.stick) { o.stick.size = clamp(+c.stick.size || 1, 0.8, 1.4); o.stick.sens = clamp(+c.stick.sens || 1, 0.7, 1.5); }
  if (c.btn?.btnFlare || c._flare) o._flare = c.btn?.btnFlare || c._flare;   // M6B-1: sitio de la antigua bengala (→ «MÁS»)
  for (const id of CTL_IDS) {
    const b = c.btn?.[id];
    if (!b) continue;
    const x = +b.x, y = +b.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    o.btn[id] = { x: clamp(x, 0, 1), y: clamp(y, 0, 1), s: clamp(+b.s || 1, 0.75, 1.5), o: clamp(+b.o || 1, 0.3, 1) };
  }
  return o;
}

/** Márgenes del área segura (muesca, barra de gestos) en px. */
function safeInsets() {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(p);
  const cs = getComputedStyle(p);
  const r = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  p.remove();
  return r;
}

export class ControlsEditor {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.touch = document.getElementById('touch');
    this.box = document.getElementById('ctlEditor');
    this.cfg = sanitizeCtl(Store.getSettings().ctl);
    this.sel = null;
    this.from = null;
    this.apply(this.cfg);
    const re = () => { if (this.cfg.profile === 'custom') this.apply(this.cfg); };
    window.addEventListener('resize', () => { re(); setTimeout(re, 350); });
    this._bindUi();
  }

  el(id) { return document.getElementById(id); }

  /* --------------------------------------------------------- aplicar */

  /** Coloca los controles según la configuración (también en partida). */
  apply(cfg) {
    const t = this.touch;
    if (!t) return;
    cfg = sanitizeCtl(cfg);
    t.classList.toggle('prof-compact', cfg.profile === 'compact');
    t.classList.toggle('lefty', cfg.hand === 'left');
    t.classList.toggle('custom', cfg.profile === 'custom');
    t.style.setProperty('--stk', String(cfg.stick.size));
    const inp = this.game.input;
    if (inp) {
      inp.applySettings({ ctl: cfg });
      inp.stickSide = cfg.hand === 'left' ? 'right' : 'left';
    }
    for (const id of CTL_IDS) {
      const e = this.el(id);
      if (!e) continue;
      e.style.left = e.style.top = e.style.right = e.style.bottom = '';
      e.style.removeProperty('--btn'); e.style.removeProperty('--op');
      e.style.removeProperty('width'); e.style.removeProperty('height');
    }
    const ca = this.el('btnCancelAim');
    if (ca) { ca.style.left = ca.style.top = ''; }
    if (cfg.profile !== 'custom') return;
    // personalizado: posiciones relativas → píxeles, recortadas al margen seguro
    const W = t.clientWidth, H = t.clientHeight;
    if (!W || !H) return;
    const ins = safeInsets();
    const base = this.btnBase();
    // M5B: un diseño personalizado de antes no tiene SALTAR: se coloca encima de ATACAR
    if (!cfg.btn.btnJump && cfg.btn.btnAttack) { const a = cfg.btn.btnAttack; cfg.btn.btnJump = { x: a.x, y: Math.max(0.1, a.y - (base * 1.45) / H), s: 1, o: a.o ?? 1 }; }
    // M6B-1: un diseño de antes no tiene «MÁS»: va donde estaba la bengala (o junto a ATACAR)
    if (!cfg.btn.btnMore && cfg.btn.btnAttack) {
      const f = sanitizeOld(cfg._flare), a = cfg.btn.btnAttack;
      cfg.btn.btnMore = f || { x: clamp(a.x + (cfg.hand === 'left' ? 1 : -1) * (base * 1.2) / W, 0, 1), y: Math.max(0.1, a.y - (base * 1.45) / H), s: 0.9, o: a.o ?? 1 };
    }
    for (const id of CTL_IDS) {
      const e = this.el(id), b = cfg.btn[id];
      if (!e || !b) continue;
      if (id === 'stickHint') {
        const sz = 104 * cfg.stick.size;
        e.style.width = e.style.height = sz + 'px';
      } else {
        let k = b.s;
        // tamaño mínimo para el dedo
        const natural = e.classList.contains('small') ? 0.68 : e.classList.contains('weap') ? 0.86 : e.classList.contains('atk') ? 1.3 : 1;
        if (base * natural * k < MIN_TOUCH) k = MIN_TOUCH / (base * natural);
        e.style.setProperty('--btn', (base * k) + 'px');
      }
      e.style.setProperty('--op', String(b.o));
      const w = e.offsetWidth || base, h = e.offsetHeight || base;
      const cx = clamp(b.x * W, ins.l + MARGIN + w / 2, W - ins.r - MARGIN - w / 2);
      const cy = clamp(b.y * H, ins.t + MARGIN + h / 2, H - ins.b - MARGIN - h / 2);
      e.style.left = (cx - w / 2) + 'px';
      e.style.top = (cy - h / 2) + 'px';
      if (id === 'btnMore' && ca) { ca.style.left = (cx - ca.offsetWidth / 2 || cx - w / 2) + 'px'; ca.style.top = (cy - h / 2) + 'px'; }
    }
    if (inp) {
      const sh = cfg.btn.stickHint;
      inp.stickSide = sh ? (sh.x > 0.5 ? 'right' : 'left') : (cfg.hand === 'left' ? 'right' : 'left');
    }
  }

  /** Diámetro base de un botón en px (la variable --btn resuelta). */
  btnBase() {
    const p = document.createElement('div');
    p.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:var(--btn);height:1px';
    this.touch.appendChild(p);
    const w = p.offsetWidth || p.getBoundingClientRect().width;
    p.remove();
    return w > 10 ? w : 60;
  }

  /** Posiciones actuales (relativas) de cada control, para empezar a personalizar. */
  measure() {
    const t = this.touch, R = t.getBoundingClientRect();
    const rot = document.documentElement.classList.contains('force-land');
    const W = t.clientWidth, H = t.clientHeight;
    const out = {};
    const k = this.cfg.profile === 'compact' ? 0.82 : 1;
    for (const id of CTL_IDS) {
      const e = this.el(id);
      if (!e) continue;
      const r = e.getBoundingClientRect();
      let cx = (r.left + r.right) / 2 - R.left, cy = (r.top + r.bottom) / 2 - R.top;
      if (rot) { const x = (r.top + r.bottom) / 2, y = window.innerWidth - (r.left + r.right) / 2; cx = x; cy = y; }
      const prev = this.cfg.btn[id];
      out[id] = { x: clamp(cx / W, 0, 1), y: clamp(cy / H, 0, 1), s: prev?.s ?? k, o: prev?.o ?? 1 };
    }
    return out;
  }

  /* --------------------------------------------------------- editor */

  open(from) {
    this.from = from;
    this.ui._settingsFromPause = false;
    this.cfg = sanitizeCtl(Store.getSettings().ctl);
    this._orig = JSON.stringify(this.cfg);
    this.ui.showPanel(null);
    this.ui.setUiState('edit');
    this.game.input.editing = true;
    this.game.input.reset?.();
    this.touch.classList.remove('hidden');
    this.touch.classList.add('editing');
    this.box.classList.remove('hidden');
    this.box.classList.remove('preview');
    this.el('ceBack').classList.add('hidden');
    this.select(null);
    this.apply(this.cfg);
    this._sync();
  }

  close(save) {
    if (save) {
      const st = { ...Store.getSettings(), ctl: this.cfg };
      Store.saveSettings(st);
      this.ui.toast?.('🎮 Controles guardados', 1.4);
    } else {
      this.cfg = sanitizeCtl(JSON.parse(this._orig || 'null'));
    }
    this.apply(this.cfg);
    this.select(null);
    this.touch.classList.remove('editing');
    if (!window.matchMedia('(pointer: coarse)').matches) this.touch.classList.add('hidden');
    this.box.classList.add('hidden');
    this.game.input.editing = false;
    this.ui.showPanel(this.from || 'panelTitle');
  }

  select(id) {
    this.sel = id;
    for (const i of CTL_IDS) this.el(i)?.classList.toggle('ce-sel', i === id);
    const b = id && this.cfg.btn[id];
    const on = !!id;
    this.el('ceSize').disabled = !on || id === 'stickHint';
    this.el('ceOp').disabled = !on;
    this.el('ceSelName').textContent = on ? NAMES[id] : 'Toca un botón';
    this.el('ceSize').value = b ? b.s : 1;
    this.el('ceOp').value = b ? b.o : 1;
    this.el('ceSizeV').textContent = on && id !== 'stickHint' ? `${Math.round((b?.s ?? 1) * 100)}%` : '—';
    this.el('ceOpV').textContent = on ? `${Math.round((b?.o ?? 1) * 100)}%` : '—';
  }

  /** Pasa a «personalizado» conservando dónde estaba todo. */
  _toCustom() {
    if (this.cfg.profile === 'custom' && Object.keys(this.cfg.btn).length >= CTL_IDS.length) return;
    this.cfg.btn = { ...this.measure(), ...(this.cfg.profile === 'custom' ? this.cfg.btn : {}) };
    this.cfg.profile = 'custom';
    this.apply(this.cfg);
    this._sync();
  }

  _sync() {
    const c = this.cfg, st = Store.getSettings();
    if (this.el('ceCamSens')) { this.el('ceCamSens').value = st.sens ?? 1; this.el('ceCamSensV').textContent = Number(st.sens ?? 1).toFixed(1); }
    if (this.el('ceAimSens')) { this.el('ceAimSens').value = st.aimSens ?? 0.55; this.el('ceAimSensV').textContent = Number(st.aimSens ?? 0.55).toFixed(2); }
    if (this.el('ceBowLock')) this.el('ceBowLock').checked = st.bowTapLock !== false;
    for (const b of document.querySelectorAll('#ceProfiles .chip')) b.classList.toggle('on', b.dataset.prof === c.profile);
    for (const b of document.querySelectorAll('#ceHand .chip')) b.classList.toggle('on', b.dataset.hand === c.hand);
    this.el('ceStickSz').value = c.stick.size; this.el('ceStickSzV').textContent = `${Math.round(c.stick.size * 100)}%`;
    this.el('ceStickSens').value = c.stick.sens; this.el('ceStickSensV').textContent = `${Math.round(c.stick.sens * 100)}%`;
  }

  _local(e) {
    if (document.documentElement.classList.contains('force-land')) return { x: e.clientY, y: window.innerWidth - e.clientX };
    const R = this.touch.getBoundingClientRect();
    return { x: e.clientX - R.left, y: e.clientY - R.top };
  }

  _bindUi() {
    const t = this.touch;
    // captura: con el editor abierto, ningún toque llega a los botones
    const grab = (e) => {
      if (!t.classList.contains('editing')) return;
      e.stopPropagation(); e.preventDefault();
      if (this.box.classList.contains('preview')) return;
      if (e.type !== 'pointerdown') return;
      const target = e.target.closest?.(CTL_IDS.map((i) => '#' + i).join(','));
      if (!target) { this.select(null); return; }
      this._toCustom();
      this.select(target.id);
      const b = this.cfg.btn[target.id];
      const p0 = this._local(e), W = t.clientWidth, H = t.clientHeight;
      const start = { x: b.x, y: b.y };
      const pid = e.pointerId;
      try { t.setPointerCapture(pid); } catch { /* sin captura */ }
      const mv = (ev) => {
        if (ev.pointerId !== pid) return;
        ev.preventDefault(); ev.stopPropagation();
        const p = this._local(ev);
        b.x = clamp(start.x + (p.x - p0.x) / W, 0, 1);
        b.y = clamp(start.y + (p.y - p0.y) / H, 0, 1);
        this.apply(this.cfg);
      };
      const up = (ev) => {
        if (ev.pointerId !== pid) return;
        t.removeEventListener('pointermove', mv, true);
        t.removeEventListener('pointerup', up, true);
        t.removeEventListener('pointercancel', up, true);
        // se guarda ya recortado al margen seguro (lo que se ve es lo que queda)
        const e2 = this.el(target.id);
        const r = e2.getBoundingClientRect(), R = t.getBoundingClientRect();
        if (!document.documentElement.classList.contains('force-land')) {
          b.x = clamp(((r.left + r.right) / 2 - R.left) / W, 0, 1);
          b.y = clamp(((r.top + r.bottom) / 2 - R.top) / H, 0, 1);
        }
      };
      t.addEventListener('pointermove', mv, true);
      t.addEventListener('pointerup', up, true);
      t.addEventListener('pointercancel', up, true);
    };
    for (const ev of ['pointerdown', 'touchstart', 'click', 'contextmenu']) t.addEventListener(ev, grab, { capture: true, passive: false });
    // la barra del editor no deja pasar toques al juego
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart']) this.box.addEventListener(ev, (e) => e.stopPropagation());

    for (const b of document.querySelectorAll('#ceProfiles .chip')) b.addEventListener('click', () => {
      const p = b.dataset.prof;
      if (p === 'custom') this._toCustom();
      else { this.cfg.profile = p; this.cfg.btn = {}; this.apply(this.cfg); }
      this.select(null); this._sync();
    });
    for (const b of document.querySelectorAll('#ceHand .chip')) b.addEventListener('click', () => {
      const hand = b.dataset.hand;
      if (hand === this.cfg.hand) return;
      this.cfg.hand = hand;
      // en personalizado, cambiar de mano refleja las posiciones
      if (this.cfg.profile === 'custom') for (const id of Object.keys(this.cfg.btn)) this.cfg.btn[id].x = 1 - this.cfg.btn[id].x;
      this.apply(this.cfg); this._sync();
    });
    this.el('ceStickSz').addEventListener('input', (e) => { this.cfg.stick.size = +e.target.value; this.apply(this.cfg); this._sync(); });
    this.el('ceStickSens').addEventListener('input', (e) => { this.cfg.stick.sens = +e.target.value; this.apply(this.cfg); this._sync(); });
    this.el('ceSize').addEventListener('input', (e) => {
      if (!this.sel) return;
      this.cfg.btn[this.sel].s = +e.target.value; this.apply(this.cfg); this.select(this.sel);
    });
    this.el('ceOp').addEventListener('input', (e) => {
      if (!this.sel) return;
      this.cfg.btn[this.sel].o = +e.target.value; this.apply(this.cfg); this.select(this.sel);
    });
    // M6B-1: sensibilidades de cámara y de apuntado y el arco bloqueado, aquí mismo
    // (se guardan al momento en los ajustes, como en «Ajustes»)
    const setSt = (patch) => {
      const st = { ...Store.getSettings(), ...patch };
      Store.saveSettings(st);
      this.game.input.applySettings(patch);
      if (this.el('rngSens')) { this.el('rngSens').value = st.sens; this.el('sensVal').textContent = Number(st.sens).toFixed(1); }
      if (this.el('rngAimSens')) { this.el('rngAimSens').value = st.aimSens; this.el('aimSensVal').textContent = Number(st.aimSens).toFixed(2); }
      this._sync();
    };
    this.el('ceCamSens')?.addEventListener('input', (e) => setSt({ sens: +e.target.value }));
    this.el('ceAimSens')?.addEventListener('input', (e) => setSt({ aimSens: +e.target.value }));
    this.el('ceBowLock')?.addEventListener('change', (e) => setSt({ bowTapLock: !!e.target.checked }));
    this.el('cePreview').addEventListener('click', () => { this.select(null); this.box.classList.add('preview'); this.el('ceBack').classList.remove('hidden'); });
    this.el('ceBack').addEventListener('click', () => { this.box.classList.remove('preview'); this.el('ceBack').classList.add('hidden'); });
    this.el('ceReset').addEventListener('click', async () => {
      if (!(await this.ui.ask('¿Restablecer los controles?', 'Vuelven a la disposición estándar para diestros, con el joystick normal.', 'Restablecer', false))) return;
      this.cfg = sanitizeCtl(null); this.apply(this.cfg); this.select(null); this._sync();
    });
    this.el('ceSave').addEventListener('click', () => this.close(true));
    this.el('ceClose').addEventListener('click', () => this.close(false));
  }
}
