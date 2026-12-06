/* =============================================================
   Maze Runner Mobile — Entrada: táctil (joystick + arrastre),
   teclado y ratón con pointer lock. Sensibilidad/zona muerta/
   invertir Y configurables (ajustes de cámara).
   ============================================================= */

export class Input {
  constructor(canvas, els = {}) {
    this.canvas = canvas;
    this.els = els;
    this.moveX = 0; this.moveY = 0;
    this.run = false;
    this.lookX = 0; this.lookY = 0;
    this.press = {
      flash: false, flare: false, use: false, lookBack: false, camToggle: false,
      attack: false, bag: false, useMed: false, useBat: false, useFood: false, weaponNext: false, skip: false, dodge: false, camOrbit: false,
    };
    this.attackHeld = false;   // ATACAR mantenido (arco: tensar; armas: golpes seguidos)
    this._holdSrc = new Set();
    this.keys = new Set();
    this.stickId = null;
    this.lookId = null;

    // ajustes de cámara (configurables desde la UI)
    this.sens = 1.0;
    this.invertY = false;
    this.deadZone = 0.14;
    this.response = 0.7;      // 0..1: 1 = instantáneo, menos = más suave

    this.runToggle = false;
    this.enabled = false;
    this.onPause = null;
    this.onToggleMap = null;
    this._bind();
  }

  applySettings(s = {}) {
    if (typeof s.sens === 'number') this.sens = Math.max(0.3, Math.min(2.5, s.sens));
    if (typeof s.invertY === 'boolean') this.invertY = s.invertY;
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
      if (!this.enabled) return;
      cv.setPointerCapture?.(e.pointerId);
      const { x: px, y: py } = this._local(e);
      if (px < cv.clientWidth * 0.45 && this.stickId === null) {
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
      }
      e.preventDefault();
    }, { passive: false });

    const move = (e) => {
      if (!this.enabled) return;
      if (e.pointerId === this.stickId && this.stickOrigin) {
        const { x: px, y: py } = this._local(e);
        let dx = px - this.stickOrigin.x, dy = py - this.stickOrigin.y;
        const R = 52;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        const nd = Math.min(1, d / R);
        if (nd < this.deadZone) { this.moveX = 0; this.moveY = 0; }
        else {
          const k = (nd - this.deadZone) / (1 - this.deadZone) / (nd || 1);
          this.moveX = (dx / R) * k; this.moveY = (dy / R) * k;
        }
        this._setKnob(dx, dy);
      } else if (e.pointerId === this.lookId && this.lookPrev) {
        const TOUCH_SENS = 0.0022;
        const q = this._local(e);
        this.lookX += (q.x - this.lookPrev.x) * TOUCH_SENS * this.sens * 1.6;
        const dy = (q.y - this.lookPrev.y) * TOUCH_SENS * this.sens * 1.1;
        this.lookY += this.invertY ? dy : -dy;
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
      if (e.code === 'KeyE' || e.code === 'Space') this.press.use = true;
      if (e.code === 'KeyQ' || e.code === 'KeyC') this.press.lookBack = true;
      if (e.code === 'KeyV') this.press.camToggle = true;
      if (e.code === 'KeyR') { this.press.attack = true; this._hold('kR', true); }
      if (e.code === 'KeyX' || e.code === 'AltLeft') { this.press.dodge = true; e.preventDefault(); }
      if (e.code === 'KeyB') this.press.camOrbit = true;
      if (e.code === 'KeyT') this.press.weaponNext = true;
      if (e.code === 'Digit1') this.press.useMed = true;
      if (e.code === 'Digit2') this.press.useBat = true;
      if (e.code === 'Digit3') this.press.useFood = true;
      if (e.code === 'Enter') this.press.skip = true;
      if (e.code === 'KeyI' || e.code === 'Tab') { this.press.bag = true; e.preventDefault(); }
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (e.code === 'KeyM' && this.onToggleMap) this.onToggleMap();
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyR') this._hold('kR', false); });
    window.addEventListener('blur', () => { this.keys.clear(); });

    // ratón + pointer lock: el primer clic fija el ratón; con el ratón ya
    // fijado, el botón izquierdo ataca
    cv.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      if (document.pointerLockElement === cv) { this.press.attack = true; this._hold('mouse', true); }
    });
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
        this.lookX += e.movementX * MOUSE_SENS * this.sens;
        const dy = e.movementY * MOUSE_SENS * this.sens * 0.7;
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
    bind(this.els.btnLookBack, 'lookBack', false);
    bind(this.els.btnCam, 'camToggle', false);
    bind(this.els.btnDodge, 'dodge', false);
    bind(this.els.btnOrbit, 'camOrbit', false);
    // ATACAR: toque = golpe; mantener = tensar el arco / encadenar golpes
    const at = this.els.btnAttack;
    if (at) {
      at.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        at.setPointerCapture?.(e.pointerId);
        this.press.attack = true; this._hold('btn', true); at.classList.add('held');
      }, { passive: false });
      const up = () => { this._hold('btn', false); at.classList.remove('held'); };
      at.addEventListener('pointerup', up);
      at.addEventListener('pointercancel', up);
      at.addEventListener('lostpointercapture', up);
      at.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    bind(this.els.btnBag, 'bag', false);
  }

  _up(e) {
    if (e.pointerId === this.stickId) {
      this.stickId = null; this.moveX = 0; this.moveY = 0;
      if (this.els.stick) this.els.stick.style.display = 'none';
    }
    if (e.pointerId === this.lookId) { this.lookId = null; this.lookPrev = null; }
  }

  /** Suelta el stick/mirada sin esperar al evento del navegador — ver _bind(). */
  _hold(src, on) {
    if (on) this._holdSrc.add(src); else this._holdSrc.delete(src);
    this.attackHeld = this._holdSrc.size > 0;
  }

  _releaseAll() {
    this._holdSrc.clear(); this.attackHeld = false;
    this.stickId = null; this.lookId = null; this.lookPrev = null;
    this.moveX = 0; this.moveY = 0;
    if (this.els.stick) this.els.stick.style.display = 'none';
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
  }

  consumeLookX() { const v = this.lookX * this.response; this.lookX -= v; return v; }
  consumeLookY() { const v = this.lookY * this.response; this.lookY -= v; return v; }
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
