/* =============================================================
   Maze Runner Mobile — Entrada: táctil (joystick + arrastre),
   teclado y ratón con pointer lock. Sensibilidad/zona muerta/
   invertir Y configurables (ajustes de cámara).
   ============================================================= */

/* Accesos rápidos: los 4 botones pequeños se pueden cambiar (mantén pulsado
   uno, o desde la mochila/pausa). key = pulsación que consume el juego. */
import { gaitFromPush } from './locomotion.js';

// M4.1: radio del joystick (px). Zonas en src/locomotion.js: 0–12 % reposo,
// 12–58 % caminar, 58–88 % trotar, 88 % o más (también fuera del aro) correr.
export const STICK_R = 56;

export const QUICK_ACTIONS = {
  medkit: { ic: '✚', svg: 'medkit', lb: 'BOTIQUÍN', key: 'useMed', item: 'medkit', name: 'Botiquín', hint: '+40 de vida' },
  battery: { ic: '🔋', svg: 'battery', lb: 'BATERÍA', key: 'useBat', item: 'battery', name: 'Batería', hint: 'recarga la linterna' },
  food: { ic: '🍖', svg: 'food', lb: 'RACIÓN', key: 'useFood', item: 'food', name: 'Ración', hint: 'resistencia al máximo' },
  crouch: { ic: '🧎', svg: 'crouch', lb: 'AGACHAR', key: 'crouch', name: 'Agacharse', hint: 'sigilo y esconderse' },
  lookBack: { ic: '↩', svg: 'back', lb: 'ATRÁS', key: 'lookBack', name: 'Mirar atrás', hint: 'ver quién te sigue' },
  lamp: { ic: '🏮', svg: 'lamp', lb: 'FAROL', key: 'lamp', name: 'Farol', hint: 'luz cálida alrededor (enciende o apaga)' },   // M6A (complemento)
  orbit: { ic: '🔄', svg: 'orbit', lb: 'VISTA', key: 'camOrbit', name: 'Girar vista', hint: 'ver al corredor de lado' },
  arrow: { ic: '➶', svg: 'arrow', lb: 'FLECHA', key: 'arrowNext', name: 'Tipo de flecha', hint: 'común, hueso, veneno…' },
  weapon: { ic: '⚔', svg: 'sword', lb: 'ARMA', key: 'weaponNext', name: 'Cambiar arma', hint: 'siguiente arma' },
  flare: { ic: '🔥', svg: 'flare', lb: 'BENGALA', key: 'flare', name: 'Bengala', hint: 'lanzar fuego' },
  map: { ic: '🗺', svg: 'map', lb: 'MAPA', key: 'map', name: 'Mapa de Teo', hint: 'abrir el pergamino' },
  bag: { ic: '🎒', svg: 'bag', lb: 'MOCHILA', key: 'bag', name: 'Mochila', hint: 'abrir la mochila' },
  chalk: { ic: '✏', svg: 'chalk', lb: 'TIZA', key: 'chalk', name: 'Tiza', hint: 'marca el muro con una flecha al Área' },
  stone: { ic: '🪨', svg: 'stone', lb: 'PIEDRA', key: 'stone', name: 'Lanzar piedra', hint: 'el ruido los atrae lejos de ti' },   // M5B
};
export const DEFAULT_SLOTS = ['medkit', 'lamp', 'battery', 'crouch'];
// M6A (complemento): la cámara en primera persona ya no existe; el acceso
// rápido «cam» de las configuraciones guardadas pasa a ser el farol
const RENAMED = { cam: 'lamp' };
export function sanitizeSlots(a) {
  const out = DEFAULT_SLOTS.slice();
  if (Array.isArray(a)) for (let i = 0; i < 4; i++) { const k = RENAMED[a[i]] || a[i]; if (QUICK_ACTIONS[k]) out[i] = k; }
  return out;
}

export class Input {
  constructor(canvas, els = {}) {
    this.canvas = canvas;
    this.els = els;
    this.moveX = 0; this.moveY = 0;
    this.run = false;
    this.lookX = 0; this.lookY = 0;
    this.press = {
      flash: false, flare: false, use: false, lookBack: false, lamp: false,
      attack: false, bag: false, useMed: false, useBat: false, useFood: false, weaponNext: false, skip: false, dodge: false, camOrbit: false,
      crouch: false, cancelAim: false, arrowNext: false, chalk: false, jump: false, stone: false, lockOn: false,
      skill0: false, skill1: false, skill2: false, skill3: false, skills: false,   // M7B: ranuras de habilidad y panel
    };
    this.dodgeHeld = false; this._dodgeSrc = new Set();   // M7A: ESQUIVA mantenida (guardia)
    this.attackHeld = false;   // ATACAR mantenido (arco: tensar; armas: golpes seguidos)
    this._holdSrc = new Set();
    this.keys = new Set();
    this.stickId = null;
    this.stickPush = 0;
    this.lookId = null;

    // ajustes de cámara (configurables desde la UI)
    this.sens = 1.0;
    this.invertY = false;
    this.invertX = false;   // M14 §6
    this.sensX = 1;         // M14 §6: multiplicadores por eje sobre la sensibilidad general
    this.sensY = 1;
    this.deadZone = 0.14;
    this.response = 0.7;      // 0..1: 1 = instantáneo, menos = más suave
    this.aimSens = 0.55;      // multiplicador mientras se tensa el arco (apuntar fino)
    this.accel = true;        // aceleración: arrastres lentos = precisos, rápidos = giran más
    this.aiming = false;      // lo pone el juego mientras el arco está tensado
    this.aimPad = false;      // ATACAR funciona como joystick de apuntar (arco equipado)
    this.bowLock = false;     // M6B-1: arco tensado sin mantener el dedo (toque corto en ATACAR)
    this.tapLock = true;      // M6B-1: ajuste «toque corto deja el arco tensado»
    this.padVec = { x: 0, y: 0 }; // extra M4.2: giro continuo (fuera del anillo del joystick)

    this.runToggle = false;
    this.enabled = false;
    this.onPause = null;
    this.onToggleMap = null;
    this.onSlotEdit = null;   // mantener pulsado un acceso rápido → elegir qué hace
    this.slots = DEFAULT_SLOTS.slice();
    // M4.2: editor de controles — tamaño y sensibilidad del joystick y lado
    // de la pantalla donde aparece (zurdos: a la derecha)
    this.stickScale = 1;
    this.stickSens = 1;
    this.stickSide = 'left';
    this.editing = false;     // con el editor abierto no se ejecuta ninguna acción
    this._bind();
  }

  applySettings(s = {}) {
    if (typeof s.sens === 'number') this.sens = Math.max(0.3, Math.min(2.5, s.sens));
    if (typeof s.invertY === 'boolean') this.invertY = s.invertY;
    if (typeof s.invertX === 'boolean') this.invertX = s.invertX;
    if (typeof s.sensX === 'number' && isFinite(s.sensX)) this.sensX = Math.max(0.3, Math.min(2.5, s.sensX));
    if (typeof s.sensY === 'number' && isFinite(s.sensY)) this.sensY = Math.max(0.3, Math.min(2.5, s.sensY));
    if (typeof s.aimSens === 'number') this.aimSens = Math.max(0.2, Math.min(1.5, s.aimSens));
    if (typeof s.smooth === 'number') this.response = 1 - 0.75 * Math.max(0, Math.min(0.9, s.smooth));
    if (typeof s.accel === 'boolean') this.accel = s.accel;
    if (typeof s.bowTapLock === 'boolean') this.tapLock = s.bowTapLock;
    if (s.slots) this.slots = sanitizeSlots(s.slots);
    if (s.ctl && typeof s.ctl === 'object') {
      const st = s.ctl.stick || {};
      this.stickScale = Math.max(0.8, Math.min(1.4, +st.size || 1));
      this.stickSens = Math.max(0.7, Math.min(1.5, +st.sens || 1));
    }
  }

  /** ¿Este punto (marco del juego) cae en la zona del joystick? */
  _inStickZone(px) {
    const w = this.canvas.clientWidth;
    return this.stickSide === 'right' ? px > w * 0.55 : px < w * 0.45;
  }

  /** Ejecuta la acción asignada al acceso rápido i. */
  triggerSlot(i) {
    const a = QUICK_ACTIONS[this.slots[i]];
    if (!a || !this.enabled) return;
    if (a.key === 'map') { this.onToggleMap?.(); return; }
    this.press[a.key] = true;
  }

  /** Curva de respuesta del arrastre: lento = fino, rápido = amplio. */
  _curve(d) {
    if (!this.accel) return 1;
    return 0.7 + 0.6 * Math.min(1, Math.abs(d) / 22);
  }


  /* coordenadas del toque en el marco del juego. Con el horizontal forzado
     (#app girado 90°) la pantalla sigue en vertical: hay que deshacer el giro. */
  _local(e) {
    if (document.documentElement.classList.contains('force-land')) {
      return { x: e.clientY, y: window.innerWidth - e.clientX };
    }
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _bind() {
    const cv = this.canvas;

    cv.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.editing) return;
      try { cv.setPointerCapture?.(e.pointerId); } catch { /* puntero ya soltado */ }
      const { x: px, y: py } = this._local(e);
      if (this._inStickZone(px) && this.stickId === null) {
        this.stickId = e.pointerId;
        this.stickOrigin = { x: px, y: py };
        this.moveX = 0; this.moveY = 0;
        if (this.els.stick) {
          this.els.stick.style.display = 'block';
          this.els.stick.style.left = px + 'px';
          this.els.stick.style.top = py + 'px';
          this._setKnob(0, 0);
        }
      } else if (this.lookId === null) {
        this.lookId = e.pointerId;
        this.lookPrev = this._local(e);
        // M7A: doble toque corto en la zona de cámara = fijar/soltar objetivo
        const now = e.timeStamp || performance.now(), q = this.lookPrev;
        this._lookDown = { t: now, x: q.x, y: q.y, moved: 0 };
      }
      e.preventDefault();
    }, { passive: false });

    const move = (e) => {
      if (!this.enabled) return;
      if (e.pointerId === this.stickId && this.stickOrigin) {
        const { x: px, y: py } = this._local(e);
        let dx = px - this.stickOrigin.x, dy = py - this.stickOrigin.y;
        const R = STICK_R * this.stickScale;
        const d = Math.hypot(dx, dy);
        // cuánto se estira el dedo (1 = borde del aro; más allá cuenta como correr)
        this.stickPush = d / R * this.stickSens;
        this.stickZone = gaitFromPush(this.stickPush, this.stickZone || 0);
        this._stickClass(this.stickZone);
        if (d > R) { dx *= R / d; dy *= R / d; }
        // dirección pura (la velocidad la decide la zona): fuera del reposo
        // el vector es unitario, así que la diagonal no va más deprisa
        if (this.stickZone === 0 || d < 1e-3) { this.moveX = 0; this.moveY = 0; }
        else { this.moveX = dx / Math.hypot(dx, dy); this.moveY = dy / Math.hypot(dx, dy); }
        this._setKnob(dx, dy);
      } else if (e.pointerId === this.lookId && this.lookPrev) {
        const TOUCH_SENS = 0.0022;
        const q = this._local(e);
        const ddx = q.x - this.lookPrev.x, ddy = q.y - this.lookPrev.y;
        const k = this.sens * (this.aiming ? this.aimSens : 1);
        this.lookX += ddx * TOUCH_SENS * k * 1.6 * this._curve(ddx);
        const dy = ddy * TOUCH_SENS * k * 1.1 * this._curve(ddy);
        this.lookY += this.invertY ? dy : -dy;
        if (this._lookDown) this._lookDown.moved += Math.abs(ddx) + Math.abs(ddy);
        this.lookPrev = q;
      }
      e.preventDefault();
    };
    cv.addEventListener('pointermove', move, { passive: false });
    cv.addEventListener('pointerup', (e) => this._up(e), { passive: false });
    cv.addEventListener('pointercancel', (e) => this._up(e), { passive: false });
    // red de seguridad: si el SO se traga el pointerup/cancel del canvas (gesto
    // del sistema, cambio de app, captura perdida…) el stick se quedaba "pegado"
    // para siempre — ningún toque nuevo lo liberaba porque stickId ya no era null.
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e));
    window.addEventListener('blur', () => this._releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._releaseAll(); });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // no interceptar atajos de juego mientras se escribe en un campo de texto
      // (nombre del corredor, semilla manual, URL/clave de Supabase…)
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      this.keys.add(e.code);
      if (e.code === 'KeyF') this.press.flash = true;
      if (e.code === 'KeyG') this.press.flare = true;
      if (e.code === 'KeyE') this.press.use = true;
      if (e.code === 'Space') { this.press.jump = true; e.preventDefault(); }   // M5B: saltar / acción contextual
      if (e.code === 'KeyQ') this.press.lookBack = true;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') this.press.crouch = true;
      if (e.code === 'KeyZ') this.press.cancelAim = true;
      if (e.code === 'KeyY') this.press.arrowNext = true;
      if (e.code === 'KeyH') this.press.chalk = true;
      if (e.code === 'KeyK') this.press.stone = true;   // M5B: piedra-señuelo
      if (e.code === 'KeyV') this.press.lamp = true;   // M6A: farol (antes, cambiar de cámara)
      if (e.code === 'KeyR') { this.press.attack = true; this._hold('kR', true); }
      if (e.code === 'KeyX' || e.code === 'AltLeft') { if (!e.repeat) this.press.dodge = true; this._dodgeSrc.add('k' + e.code); this.dodgeHeld = true; e.preventDefault(); }
      if (e.code === 'KeyB') this.press.camOrbit = true;
      if (e.code === 'KeyT') this.press.weaponNext = true;
      if (e.code === 'KeyL') this.press.lockOn = true;   // M7A: fijar/soltar objetivo
      if (e.code === 'Digit1') this.press.useMed = true;
      if (e.code === 'Digit2') this.press.useBat = true;
      if (e.code === 'Digit3') this.press.useFood = true;
      // M7B: habilidades en las ranuras 1–4 (teclas 4–7) y panel de clase (P)
      if (e.code === 'Digit4') this.press.skill0 = true;
      if (e.code === 'Digit5') this.press.skill1 = true;
      if (e.code === 'Digit6') this.press.skill2 = true;
      if (e.code === 'Digit7') this.press.skill3 = true;
      if (e.code === 'KeyP') this.press.skills = true;
      if (e.code === 'Enter') this.press.skip = true;
      if (e.code === 'KeyI' || e.code === 'Tab') { this.press.bag = true; e.preventDefault(); }
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (e.code === 'KeyM' && this.onToggleMap) this.onToggleMap();
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyR') this._hold('kR', false); if (e.code === 'KeyX' || e.code === 'AltLeft') { this._dodgeSrc.delete('k' + e.code); this.dodgeHeld = this._dodgeSrc.size > 0; } });
    window.addEventListener('blur', () => { this.keys.clear(); });

    // ratón + pointer lock: el primer clic fija el ratón; con el ratón ya
    // fijado, el botón izquierdo ataca
    cv.addEventListener('mousedown', (e) => {
      if (this.enabled && e.button === 2) { this.press.cancelAim = true; return; }
      if (this.enabled && e.button === 1) { this.press.lockOn = true; e.preventDefault(); return; }   // M7A: rueda = fijar
      if (!this.enabled || e.button !== 0) return;
      if (document.pointerLockElement === cv) { this.press.attack = true; this._hold('mouse', true); }
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this._hold('mouse', false); });
    cv.addEventListener('click', () => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== cv && window.matchMedia('(pointer:fine)').matches) {
        cv.requestPointerLock?.();
      }
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === cv) {
        const MOUSE_SENS = 0.0014;
        const k = this.sens * (this.aiming ? this.aimSens : 1);
        this.lookX += e.movementX * MOUSE_SENS * k;
        const dy = e.movementY * MOUSE_SENS * k * 0.7;
        this.lookY += this.invertY ? dy : -dy;
      }
    });

    // botones táctiles
    const bind = (el, key, toggle) => {
      if (!el) return;
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (toggle) { this.runToggle = !this.runToggle; el.classList.toggle('on', this.runToggle); }
        else this.press[key] = true;
      };
      el.addEventListener('pointerdown', down, { passive: false });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bind(this.els.btnRun, null, true);
    bind(this.els.btnFlash, 'flash', false);
    bind(this.els.btnFlare, 'flare', false);
    bind(this.els.btnAction, 'use', false);
    bind(this.els.btnDodge, 'dodge', false);
    // M7A: ESQUIVA mantenida = guardia (sin mover el joystick)
    if (this.els.btnDodge) {
      const dg = this.els.btnDodge;
      dg.addEventListener('pointerdown', (e) => { this._dodgeSrc.add('btn' + e.pointerId); this.dodgeHeld = true; dg.setPointerCapture?.(e.pointerId); });
      const up = (e) => { this._dodgeSrc.delete('btn' + e.pointerId); this.dodgeHeld = this._dodgeSrc.size > 0; };
      dg.addEventListener('pointerup', up); dg.addEventListener('pointercancel', up);
    }
    bind(this.els.btnJump, 'jump', false);   // M5B
    // accesos rápidos: toque = acción; mantener ~0,5 s = cambiar qué hacen
    (this.els.slots || []).forEach((el, i) => {
      if (!el) return;
      let timer = 0, long = false, pid = null;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        pid = e.pointerId; long = false; el.classList.add('pressed');
        clearTimeout(timer);
        timer = setTimeout(() => { long = true; el.classList.remove('pressed'); this.onSlotEdit?.(i); }, 520);
      }, { passive: false });
      const end = (e, fire) => {
        if (pid === null || (e && e.pointerId !== pid)) return;
        pid = null; clearTimeout(timer); el.classList.remove('pressed');
        if (fire && !long) this.triggerSlot(i);
      };
      el.addEventListener('pointerup', (e) => end(e, true));
      el.addEventListener('pointercancel', (e) => end(e, false));
      el.addEventListener('pointerleave', (e) => end(e, false));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // ATACAR: toque = golpe; mantener = tensar el arco / encadenar golpes
    const at = this.els.btnAttack;
    if (at) {
      at.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        at.setPointerCapture?.(e.pointerId);
        this._atT0 = e.timeStamp || performance.now(); this._atMoved = 0; this._atWasLocked = this.bowLock;
        this.press.attack = true; this._hold('btn', true); at.classList.add('held');
        this._padPrev = { x: e.clientX, y: e.clientY }; this._padOverCancel = false;
        this._padO = { x: e.clientX, y: e.clientY }; this.padVec.x = this.padVec.y = 0;
        this._padRoom = Input.padRoom(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
      }, { passive: false });
      // con el arco, ATACAR es un joystick de apuntar: mantener = tensar,
      // arrastrar = apuntar fino, soltar = disparar; soltar sobre ✕ = cancelar
      at.addEventListener('pointermove', (e) => {
        if (!this._padPrev || !this.aimPad || !this._holdSrc.has('btn')) return;
        e.preventDefault(); e.stopPropagation();
        let dx = e.clientX - this._padPrev.x, dy = e.clientY - this._padPrev.y;
        this._atMoved += Math.abs(dx) + Math.abs(dy);
        // con #app girado (horizontal forzado) los ejes de pantalla se cruzan
        if (document.documentElement.classList.contains('force-land')) { const t = dx; dx = dy; dy = -t; }
        this._padPrev = { x: e.clientX, y: e.clientY };
        // extra M4.2: joystick de apuntar. Cerca del botón = puntería fina; más
        // allá del anillo, la cámara sigue girando mientras mantienes el dedo
        // (así se puede mirar a cualquier ángulo sin levantar el dedo)
        // M4.3b: el giro empieza al borde del botón y va a tope a 85 px; si el
        // dedo sigue más allá, el centro le acompaña (joystick flotante): no
        // hace falta llegar al borde de la pantalla y volver atrás es inmediato
        // M7A: el radio a tope se adapta al hueco hasta cada borde de la
        // pantalla (ATACAR suele estar pegado a la derecha: antes no cabían
        // los 85 px y girar a la derecha a tope era imposible)
        const room = this._padRoom || { l: 85, r: 85, t: 85, b: 85 };
        const r0 = 30 / 85;
        let n, nx, ny;
        {
          const cdx = e.clientX - this._padO.x, cdy = e.clientY - this._padO.y;
          const rx = cdx >= 0 ? room.r : room.l, ry = cdy >= 0 ? room.b : room.t;
          nx = cdx / rx; ny = cdy / ry; n = Math.hypot(nx, ny);
          if (n > 1) { this._padO.x = e.clientX - cdx / n; this._padO.y = e.clientY - cdy / n; nx /= n; ny /= n; n = 1; }
        }
        let ox = nx, oy = ny;
        if (document.documentElement.classList.contains('force-land')) { const t = ox; ox = oy; oy = -t; }
        const v = Math.max(0, Math.min(1, (n - r0) / (1 - r0)));
        this.padVec.x = n > 0 ? (ox / n) * v : 0; this.padVec.y = n > 0 ? (oy / n) * v : 0;
        at.style.setProperty('--padx', `${nx * 34}px`);
        at.style.setProperty('--pady', `${ny * 34}px`);
        at.classList.toggle('turning', v > 0);
        const k = 0.0022 * this.sens * this.aimSens * 1.25;
        this.lookX += dx * k * this._curve(dx);
        const ly = dy * k * 0.85 * this._curve(dy);
        this.lookY += this.invertY ? ly : -ly;
        const cx = this.els.btnCancelAim;
        if (cx) {
          const r = cx.getBoundingClientRect();
          const over = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10;
          if (over !== this._padOverCancel) { this._padOverCancel = over; cx.classList.toggle('hot', over); }
        }
      }, { passive: false });
      const up = (e) => {
        const mine = this._holdSrc.has('btn');
        // M6B-1: con el arco, un toque corto deja el arco TENSADO (bloqueado):
        // los dos pulgares quedan libres para andar y apuntar con la cámara
        // (zona derecha, en cualquier dirección). Otro toque dispara; ✕ cancela.
        if (!mine) { /* ya soltado (p. ej. _releaseAll) */ }
        else if (this.aimPad && !this._atWasLocked && !this._padOverCancel && this.tapLock
          && ((e?.timeStamp || performance.now()) - (this._atT0 || 0)) < 350 && (this._atMoved || 0) < 14) this.setBowLock(true);
        else if (this._atWasLocked) this.setBowLock(false);
        if (this._padOverCancel) { this.press.cancelAim = true; this.setBowLock(false); }
        this._atWasLocked = false;
        this._padOverCancel = false; this._padPrev = null; this._padO = null;
        this.padVec.x = this.padVec.y = 0; at.classList.remove('turning');
        at.style.removeProperty('--padx'); at.style.removeProperty('--pady');
        this.els.btnCancelAim?.classList.remove('hot');
        this._hold('btn', false); at.classList.remove('held');
      };
      at.addEventListener('pointerup', up);
      at.addEventListener('pointercancel', up);
      at.addEventListener('lostpointercapture', up);
      at.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    bind(this.els.btnBag, 'bag', false);
    // ✕ con el arco bloqueado: se puede tocar directamente
    const ca = this.els.btnCancelAim;
    if (ca) ca.addEventListener('pointerdown', (e) => {
      if (!this.bowLock) return;
      e.preventDefault(); e.stopPropagation();
      this.press.cancelAim = true; this.setBowLock(false);
    }, { passive: false });
  }

  /** M7A: radio a tope (px) del joystick de apuntar hacia cada lado, según
      el hueco hasta el borde de la pantalla (entre 40 y 85 px). */
  static padRoom(x, y, W, H) {
    const f = (d) => Math.max(40, Math.min(85, d - 12));
    return { l: f(x), r: f(W - x), t: f(y), b: f(H - y) };
  }

  /** M6B-1: arco tensado y bloqueado (sin mantener el dedo en ATACAR). */
  setBowLock(on) {
    on = !!on;
    if (this.bowLock === on) return;
    this.bowLock = on;
    this._hold('lock', on);
    this.els.btnCancelAim?.classList.toggle('tap', on);
  }

  _up(e) {
    if (e.pointerId === this.stickId) {
      this.stickId = null; this.moveX = 0; this.moveY = 0; this.stickPush = 0; this.stickZone = 0;
      if (this.els.stick) { this.els.stick.style.display = 'none'; this._stickClass(0); }
    }
    if (e.pointerId === this.lookId) {
      this.lookId = null; this.lookPrev = null;
      const D = this._lookDown, now = e.timeStamp || performance.now();
      this._lookDown = null;
      if (D && now - D.t < 260 && D.moved < 12) {
        const T = this._lastTap;
        if (T && D.t - T.t < 380 && Math.hypot(D.x - T.x, D.y - T.y) < 60) { this.press.lockOn = true; this._lastTap = null; }
        else this._lastTap = { t: now, x: D.x, y: D.y };
      } else this._lastTap = null;
    }
  }

  /** Suelta el stick/mirada sin esperar al evento del navegador — ver _bind(). */
  _hold(src, on) {
    if (on) this._holdSrc.add(src); else this._holdSrc.delete(src);
    this.attackHeld = this._holdSrc.size > 0;
  }

  _releaseAll() {
    this._holdSrc.clear(); this.attackHeld = false; this.bowLock = false;
    this._dodgeSrc?.clear(); this.dodgeHeld = false;
    this.els.btnCancelAim?.classList.remove('tap');
    this.stickId = null; this.lookId = null; this.lookPrev = null;
    this.moveX = 0; this.moveY = 0; this.stickPush = 0; this.stickZone = 0;
    if (this.els.stick) { this.els.stick.style.display = 'none'; this._stickClass(0); }
  }

  /** Marca discretamente la zona activa del joystick (y el cansancio). */
  _stickClass(z) {
    const el = this.els.stick;
    if (!el || this._zoneShown === z) return;
    this._zoneShown = z;
    el.classList.toggle('walk', z === 1);
    el.classList.toggle('trot', z === 2);
    el.classList.toggle('sprint', z === 3);
  }

  /** El juego avisa de que el corredor está agotado (anillo apagado). */
  setTired(on) {
    if (this._tired === on || !this.els.stick) return;
    this._tired = on;
    this.els.stick.classList.toggle('tired', !!on);
  }

  _setKnob(dx, dy) {
    if (!this.els.knob) return;
    this.els.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  /** Teclado -> joystick virtual (desktop). */
  pollKeyboard() {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (x || y) {
      const d = Math.hypot(x, y);
      this.moveX = x / d; this.moveY = y / d;
    } else if (this.stickId === null) {
      this.moveX = 0; this.moveY = 0;
    }
    if (k.has('ShiftLeft') || k.has('ShiftRight')) this.run = true;
    else this.run = this.runToggle;
    // v15.1: con teclado, V = trotar (Mayús = correr a tope)
    this.trot = k.has('KeyV');
  }

  /** Extra M4.2: giro continuo del joystick de apuntar (rad/s a fondo). */
  padTurn(dt) {
    if (!this.aimPad || !this._holdSrc.has('btn')) { this.padVec.x = this.padVec.y = 0; this._edgeT = 0; return; }
    const v = this.padVec, m = Math.hypot(v.x, v.y);
    // M4.3b: mantenido a tope, el giro acelera (hasta ≈1,2 s por vuelta entera)
    this._edgeT = m > 0.92 ? Math.min(0.9, (this._edgeT || 0) + dt) : Math.max(0, (this._edgeT || 0) - dt * 3);
    if (m <= 0) return;
    const curve = Math.pow(m, 1.4) / m;          // suave al empezar, rápido a fondo
    const boost = 1 + 0.85 * Math.min(1, this._edgeT / 0.9);
    const k = this.sens * dt;
    this.lookX += v.x * curve * 3.0 * boost * k;
    // girando en horizontal, la inclinación vertical casi no entra (sin cabeceos sin querer)
    const vy = v.y * Math.min(1, Math.pow(Math.abs(v.y) / m, 1.5) * 1.3);
    const ly = vy * curve * 1.6 * k;
    this.lookY += this.invertY ? ly : -ly;
  }

  // M14 §6: aquí pasa toda la mirada (táctil, ratón, mando del arco, giro continuo): sensibilidad por eje e inversión de X
  consumeLookX() { const v = this.lookX * this.response; this.lookX -= v; return v * (this.sensX ?? 1) * (this.invertX ? -1 : 1); }
  consumeLookY() { const v = this.lookY * this.response; this.lookY -= v; return v * (this.sensY ?? 1); }
  consume(k) { const v = this.press[k]; this.press[k] = false; return v; }

  reset() {
    // además de los acumuladores: suelta cualquier stick/mirada que se haya
    // quedado "pegado" de la partida anterior (ver _releaseAll más arriba).
    this._releaseAll();
    this.lookX = this.lookY = 0;
    this.run = false; this.runToggle = false;
    for (const k of Object.keys(this.press)) this.press[k] = false;
    if (this.els.btnRun) this.els.btnRun.classList.remove('on');
  }
}
