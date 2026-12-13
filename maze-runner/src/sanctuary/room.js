import * as T from '../../vendor/three.module.js';
import { Griever, VARIANTS } from '../entities.js';
import { setCharacterBlade } from '../character3d.js';
import { hall, guardian, blade, mantle, ice } from './art.js';

const clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(v, h));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const attacks = {
  corte: { label: 'SEGAR · retrocede', wind: 1.04, r: 3.85, dmg: 35 },
  lanza: { label: 'MERIDIANO · esquiva de lado', wind: 1.33, r: 1.6, dmg: 43 },
  eclipse: { label: 'ECLIPSE · sal del círculo', wind: 1.54, r: 3.6, dmg: 47 },
};
function limit(a, c, r) {
  const d = distance(a, c);
  if (d > r) {
    a.x = c.x + ((a.x - c.x) * r) / d;
    a.y = c.y + ((a.y - c.y) * r) / d;
  }
}
// URG E2 (Claude): la sala se abre dentro de la partida normal. Todo lo que toca
// del juego se guarda al entrar y se devuelve al salir (leave). La recompensa ya
// no es un préstamo de la prueba: al vencer, la Aguja del Alba y el Manto de
// Irión entran en la mochila de verdad (una sola vez por partida).
const KEEP_P = ['x', 'y', 'z', 'floor', 'pitch', 'dir', 'body', 'inRef', 'health', 'mana', 'stamina', 'arrows', 'weapon', 'atk', 'guard', 'dodge', 'draw', 'barrier', 'fx', 'cds'];
export class Room {
  constructor(g, panel, opts = {}) {
    this.g = g;
    this.panel = panel;
    this.opts = opts;
    document.body.classList.add('inHall');
    const p = g.player,
      r = g.renderer;
    this.saved = {
      world: g.world, grievers: g.grievers, onKill: g.onKill, hints: g.hints, sanPoint: g.sanPoint,
      onToggleMap: g.input.onToggleMap, onSlotEdit: g.input.onSlotEdit, onBag: g.on.bag,
      p: Object.fromEntries(KEEP_P.map((k) => [k, Array.isArray(p[k]) ? [...p[k]] : p[k] && typeof p[k] === 'object' ? { ...p[k] } : p[k]])),
      weapons: [...(p.weapons || [])],
    };
    this.base = p.weapon;
    // Irión crece con el corredor: a nivel 1 la mitad de vida y de daño; a nivel 15, entero
    const L = p.level || 1;
    this.k = clamp(0.5 + (L - 1) * 0.036, 0.5, 1);
    // The empty centre of the Área supplies flat collision coordinates.
    // Only this ephemeral run uses them. The arena has its own scene and bounds.
    this.c = g.world.spawn;
    g.world = Object.assign(Object.create(g.world), { pk: null, bio: null, _treeMap: new Map() });
    g.audio.amb.stopAll();
    g.audio.music.setEnabled(false);
    g.input.onToggleMap = null;
    g.input.onSlotEdit = null;
    this.view = hall(r.profileName === 'bajo');
    const { A, scene } = this.view;
    this.model = guardian(A, scene);
    this.cam = new T.PerspectiveCamera(58, 2, 0.08, 65);
    this.warn = new T.MeshBasicMaterial({
      color: 0xff361b,
      transparent: true,
      opacity: 0.45,
      side: T.DoubleSide,
      depthWrite: false,
    });
    this.circle = A.mesh(scene, new T.CircleGeometry(1, 64), this.warn);
    this.line = A.mesh(scene, new T.PlaneGeometry(1, 1), this.warn);
    this.rim = A.mesh(scene, new T.RingGeometry(0.961, 1, 64), '!ffac58');
    this.arena = A.mesh(scene, new T.RingGeometry(11.9, 12, 96), ice);
    for (const o of [this.arena, this.circle, this.rim, this.line]) {
      o.rotation.order = 'YXZ';
      o.rotation.x = -Math.PI / 2;
      o.position.y = 0.019;
    }
    this.shots = Array.from({ length: 18 }, () => A.cut(scene, ice, 0, 0, 0, 0.088, 0.088, 0.35));
    this.relic = A.group(scene);
    const display = blade(A);
    display.rotation.set(Math.PI / 2, 0, 0);
    this.relic.add(display);
    this.pulse = A.mesh(
      scene,
      new T.RingGeometry(0.86, 1, 48),
      new T.MeshBasicMaterial({ color: 0xffaf45, side: T.DoubleSide, transparent: true, depthWrite: false }),
    );
    this.pulse.rotation.x = -Math.PI / 2;
    this.b = new Griever(this.c.x, this.c.y - 4, 0, 99101);
    this.b.isIrion = true;
    Object.defineProperty(this.b, 'V', { value: { ...VARIANTS.comun, name: 'Irión', rad: 1.4 } });
    this.b._brain = this;
    this.b.level = 19;
    g.grievers = [this.b];
    g.onKill = () => {};
    g.hints = [];
    g.input.reset();
    g.sanPoint = null;
    this.inventory = new Set();
    this.equipment = false;
    this.loan = !!g._trialRun;   // en la partida de ensayo se pueden probar antes de vencer
    this.reset();
    document.body.classList.add('showDial');
    this.intro = 3.1;
    this.hud('intro');
    this.key = (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.menu();
      }
      if (e.code === 'KeyR' && this.ended) this.reset();
    };
    window.addEventListener('keydown', this.key, true);
    g.on.bag = () => this.menu();
    g.audio.tone(65, 2.4, 'sine', 0.22);
  }
  /** Al vencer: la Aguja del Alba y el Manto de Irión, a la mochila de verdad (una vez). */
  async grant() {
    const g = this.g, st = g.wx?.state ? (g.wx.state.irion ||= {}) : null;
    if (this.granted || (st?.won && !g._trialRun)) return;
    this.granted = true;
    try {
      const { makeInstance, stash } = await import('../inventory.js');
      for (const id of ['aguja_alba', 'manto_irion']) {
        const inst = makeInstance(g.player, id, { rar: 'legendario', from: 'irion', mode: g.difficulty });
        if (inst) stash(g, inst);
      }
      if (st && !g._trialRun) { st.won = 1; st.day = (g.dayCount || 0) + 1; }
      g.audio.reward?.();
    } catch (e) { console.warn('Irión: recompensa', e); }
  }
  /** Salir de la sala: devuelve el juego tal como estaba (y el corredor, junto al sello). */
  leave() {
    const g = this.g, p = g.player, S = this.saved, won = !!this.b?.dead;
    window.removeEventListener('keydown', this.key, true);
    document.body.classList.remove('inHall', 'showDial');
    this.equip(false);
    this.armor?.removeFromParent();
    g.world = S.world; g.grievers = S.grievers; g.onKill = S.onKill; g.hints = S.hints;
    g.input.onToggleMap = S.onToggleMap; g.input.onSlotEdit = S.onSlotEdit; g.on.bag = S.onBag;
    const lost = p.health <= 0;
    Object.assign(p, S.p);
    p.weapons = S.weapons;
    p.health = won ? p.maxHealth : lost ? Math.max(1, Math.round(p.maxHealth * 0.25)) : Math.max(1, p.health);
    p.hurtT = 0; p.graceT = 2;
    if (this.opts.point) { p.x = this.opts.point.x; p.y = this.opts.point.y + 3.2; p.floor = 0; p.dir = p.body = Math.PI / 2; }
    g.input.reset(); g.combat.reset(); g.skills.reset?.();
    g.damageFlash = 0; g.hitStop = g.slowMo = 0;
    if (g.renderer) { g.renderer._charBladeId = Symbol('rehacer'); g.renderer._charBowId = Symbol('rehacer'); }
    g.audio.setEnabled?.(g.audio.enabled !== false);
    this.view?.scene?.traverse?.((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); } });
    g.toast?.(won ? '✧ Sales del Santuario. Aguja del Alba y Manto de Irión: Mochila → Equipo' : lost ? '✚ El sol se apaga… despiertas junto al sello, malherido' : 'Sales del Santuario. Irión sigue esperando.', 5);
    this.opts.onLeave?.({ won, lost });
  }
  reset() {
    const { g, b, c } = this,
      p = g.player;
    g.input.reset();
    g.combat.reset();
    g.skills.reset();
    g.bloodFx?.clear();
    g.damageFlash = 0;
    g.hitStop = g.slowMo = 0;
    b.wake(c.x, c.y - 4, Math.round(780 * this.k));
    Object.assign(b, { stun: 0, weakT: 0, frozenT: 0, sunderT: 0, exposedT: 0, slowT: 0, burnT: 0, hitT: 0 });
    Object.assign(p, {
      x: c.x,
      y: c.y + 7,
      z: 0,
      pitch: 0,
      dir: -Math.PI / 2,
      body: -Math.PI / 2,
      inRef: -Math.PI / 2,
      health: p.maxHealth,
      mana: p.maxMana,
      stamina: p.maxStamina || 100,
      arrows: 60,
      atk: null,
      guard: null,
      dodge: null,
      draw: 0,
      hurtT: 0,
      hitT: 0,
      graceT: 0,
      cds: {},
      gcdT: 0,
      barrier: 0,
      attackCd: 0,
      dodgeCd: 0,
      skillIfr: 0,
      stamPause: 0,
      fx: [],
    });
    Object.assign(this, {
      intro: 0,
      phase: 1,
      clock: 0,
      beat: 0,
      seq: 0,
      death: 0,
      attack: null,
      rest: 0.8,
      flash: 0,
      chain: 0,
      impact: 0,
      ended: false,
      modal: false,
      step: 0,
      lift: 0,
    });
    this.hud('fight');
  }
  hud(mode) {
    const el = this.panel;
    el.className = '';
    el.hidden = false;
    const button = (label, fn) => {
      const a = document.createElement('button');
      a.textContent = label;
      a.onclick = fn;
      el.append(a);
    };
    el.innerHTML = '';
    if (mode === 'intro') {
      el.innerHTML = '<div class="caption">EL SOL SUMERGIDO<h2>Irión · el último meridiano</h2></div>';
      button('Omitir', () => this.skip());
      return;
    }
    if (mode === 'fight') {
      el.innerHTML = '<div class="caption">IRIÓN · NV 19 <span></span><div class="bar"><i></i></div><b></b></div>';
      this.hp = el.querySelector('i');
      this.phaseEl = el.querySelector('span');
      this.label = el.querySelector('b');
      button('Reliquias', () => this.menu());
      button('Huir', () => this.leave());
      return;
    }
    const goback = () => this.leave();
    if (mode === 'free') {
      button('Inventario ✧ 2', () => this.menu());
      button('Salir', goback);
      return;
    }
    el.className = 'center';
    this.modal = true;
    const won = this.inventory.size > 0;
    el.innerHTML =
      '<div class="card"><h2>' +
      (mode === 'lost'
        ? 'El sol se apaga'
        : mode === 'won'
          ? '✧ El juramento se rompe'
          : 'Inventario del Santuario') +
      '</h2><p>' +
      (won ? 'RECOMPENSA · Ya están en tu mochila (Mochila → Equipo)' : this.loan ? 'PRÉSTAMO · Solo en la partida de ensayo' : 'Lo que guarda Irión, si cae') +
      '</p><p><strong>⚔ Aguja del Alba</strong> · espada larga legendaria<br>Daño 56 · crítico +6 % · perfora el 10 % de la armadura<br><strong>◈ Manto de Irión</strong> · torso legendario<br>−26 % de daño recibido · ligero</p>' +
      (this.equipment ? '<p>Con ambas puestas, aquí dentro: +25 % al tajo y cada tercer impacto restaura 8 de salud.</p>' : '') + '</div>';
    if (mode !== 'lost') {
      button('Ver hoja en 3D', () => {
        this.inspect = true;
        document.body.classList.add('showDial');
        el.innerHTML = '<div class="caption">AGUJA DEL ALBA · LEGENDARIA</div>';
        el.className = '';
        button('Volver', () => {
          document.body.classList.remove('showDial');
          this.inspect = false;
          this.hud('bag');
        });
      });
      if (won || this.loan) button(this.equipment ? 'Volver al equipo de clase' : 'Equipar ambas', () => {
        this.equip(!this.equipment);
        this.menu();
      });
      button(this.ended ? 'Explorar' : 'Continuar', () => this.menu());
    }
    if (mode === 'lost') button('Salir del santuario', goback);
    else {
      if (!this.ended) button('Reiniciar', () => this.reset());
      button(this.ended ? 'Salir' : 'Huir del santuario', goback);
    }
  }
  skip() {
    document.body.classList.remove('showDial');
    this.intro = 0;
    this.g.input.reset();
    this.hud('fight');
  }
  menu() {
    if (this.intro) {
      this.skip();
      return;
    }
    if (this.g.player.health <= 0) return;
    this.g.input.reset();
    this.inspect = false;
    document.body.classList.remove('showDial');
    if (this.modal) {
      this.modal = false;
      this.hud(this.ended ? 'free' : 'fight');
    } else this.hud('bag');
  }
  equip(on) {
    const { g } = this,
      p = g.player;
    this.equipment = on;
    if (!p.weapons.includes('machete')) p.weapons.push('machete');
    p.weapon = on ? 'machete' : this.base;
    g.audio.equip?.('blade');
    this.attach();
  }
  attach() {
    const r = this.g.renderer,
      ch = r.charGroup;
    if (!this.equipment) {
      this.armor?.removeFromParent();
      r._charBladeId = 'restore';
      this.custom = null;
      return;
    }
    if (!this.armor) this.armor = mantle(this.view.A);
    if (this.armor.parent !== ch.userData.spine) ch.userData.spine.add(this.armor);
    const socket = ch.userData.weapons.machete;
    if (!this.custom || this.custom.parent !== socket) {
      this.sword ??= blade(this.view.A);
      this.custom = this.sword;
      setCharacterBlade(ch, () => this.custom, null);
    }
  }
  takeHit(damage, x, y, stagger, opts) {
    const p = this.g.player,
      b = this.b;
    if (this.intro || b.dead) return false;
    if (this.equipment && p.weapon === 'machete' && !opts?.dot) {
      damage *= 1.25;
      if (++this.chain % 3 === 0) {
        p.health = Math.min(p.maxHealth, p.health + 8);
        this.g.audio.tone(880, 0.3, 'sine', 0.12);
      }
    }
    b.hp = Math.max(0, b.hp - damage * (this.rest > 0.53 ? 1.2 : 1));
    this.flash = 0.16;
    if (!b.hp) {
      b.dead = true;
      this.attack = null;
      this.inventory.add('aguja');
      this.inventory.add('manto');
      this.grant();
      return true;
    }
    return false;
  }
  startAttack() {
    const { g, b, phase } = this,
      p = g.player,
      d = distance(b, p);
    const type =
      phase > 1 && this.seq % 3 === 2
        ? 'eclipse'
        : d > 3 || (phase === 3 && this.seq % 3 === 0)
          ? 'lanza'
          : 'corte';
    const a = attacks[type],
      len = Math.min(d + 2, 15);
    this.seq++;
    this.attack = {
      ...a,
      type,
      x: type === 'eclipse' ? p.x : b.x,
      y: type === 'eclipse' ? p.y : b.y,
      angle: Math.atan2(p.y - b.y, p.x - b.x),
      len,
      t: 0,
      wind: a.wind * (phase === 3 ? 0.79 : 1),
    };
    g.audio.tone(type === 'lanza' ? 185 : 277, 0.55, 'triangle', 0.17);
  }
  strike(a) {
    const { b, g, c } = this,
      p = g.player,
      dx = Math.cos(a.angle),
      dy = Math.sin(a.angle);
    let hit = distance(a, p) <= a.r;
    if (a.type === 'lanza') {
      const u = (p.x - a.x) * dx + (p.y - a.y) * dy;
      hit = u >= 0 && u <= a.len && Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) <= a.r;
      b.x = a.x + dx * a.len;
      b.y = a.y + dy * a.len;
      limit(b, c, 10.6);
    }
    if (hit) {
      if (g.combat.invulnerable) g.onDodged(b);
      else g.damagePlayer(a.dmg * this.k * (this.equipment ? 0.85 : 1), dx, dy, 1, b);
    }
    this.impact = 0.22;
    g.audio.tone(54, 0.5, 'triangle', 0.36);
    g.audio.clank?.();
    this.pulse.position.set(
      a.type === 'lanza' ? b.x - c.x : a.x - c.x,
      0.06,
      a.type === 'lanza' ? b.y - c.y : a.y - c.y,
    );
    this.rest = this.phase === 3 ? 0.84 : 1.26;
    this.attack = null;
  }
  tick(dt) {
    const { g, c, b } = this,
      p = g.player,
      inp = g.input;
    g.time += dt;
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.impact = Math.max(0, this.impact - dt);
    inp.pollKeyboard();
    inp.padTurn(dt);
    if (inp.consume('bag')) {
      this.menu();
      return;
    }
    if (inp.consume('weaponNext')) g.cycleWeapon();
    for (let i = 0; i < 4; i++) if (inp.consume('skill' + i)) g.skills.trigger(i);
    g.syncGear();
    p.update(dt, inp, g);
    g.combat.update(dt);
    limit(p, c, 11.85);
    limit(b, c, 10.6);
    if (b.dead) {
      this.death = Math.min(1, this.death + dt * 0.71);
      if (this.death >= 1 && !this.ended) {
        this.ended = true;
        this.hud('won');
        g.audio.tone(659, 1.3, 'sine', 0.16);
      }
      return;
    }
    const next = b.hp > b.maxHp * 0.66 ? 1 : b.hp > b.maxHp * 0.32 ? 2 : 3;
    if (next !== this.phase) {
      this.phase = next;
      // The second seal calls an eclipse. The third pulls the wings back for a charge.
      this.seq = next === 2 ? 2 : 0;
      g.audio.tone(98, 1.2, 'triangle', 0.24);
      g.audio.tone(147, 1.6, 'sine', 0.21);
    }
    this.beat -= dt;
    if (this.beat <= 0) {
      this.beat = 0.54 - this.phase * 0.066;
      const n = [110, 165, 220, 164.81, 130.81, 196, 146.83, 123.47][(this.note || 0) % 8];
      this.note = (this.note || 0) + 1;
      g.audio.tone(n, 0.8, 'sine', 0.07);
      g.audio.tone(n / 2, 0.27, 'triangle', 0.11);
    }
    for (const k of ['weakT', 'slowT', 'frozenT', 'exposedT', 'sunderT', 'stun', 'hitT']) if (b[k] > 0) b[k] -= dt;
    const d = distance(b, p) || 0.001,
      dx = (p.x - b.x) / d,
      dy = (p.y - b.y) / d;
    if (d < 1.38) {
      p.x = b.x + dx * 1.38;
      p.y = b.y + dy * 1.38;
      limit(p, c, 11.85);
    }
    this.step = 0;
    this.lift = Math.max(0, this.lift - dt * 7);
    if (b.frozenT > 0) return;
    if (this.attack) {
      const a = this.attack;
      a.t += dt;
      this.lift = clamp(a.t / a.wind);
      if (a.type === 'lanza' && a.t > a.wind - 0.28) {
        const travel = clamp(1 - (a.wind - a.t) / 0.28) * a.len;
        b.x = a.x + Math.cos(a.angle) * travel;
        b.y = a.y + Math.sin(a.angle) * travel;
        limit(b, c, 10.6);
      }
      if (a.t >= a.wind) this.strike(a);
    } else {
      this.rest -= dt;
      if (this.rest <= 0) {
        if (d > 2.65 && this.rest > -(this.phase === 1 ? 2.3 : 1.15)) {
          const v = (2.25 + 0.68 * this.phase) * (b.slowT > 0 ? 0.55 : 1) * dt;
          b.x += dx * v;
          b.y += dy * v;
          this.step = Math.sin(this.clock * 9);
        } else this.startAttack();
      }
    }
    if (p.health <= 0) {
      this.ended = true;
      this.hud('lost');
    }
  }
  frame(dt) {
    const { g, b, c, view: v, model: m, cam } = this,
      p = g.player,
      r = g.renderer;
    if (this.intro > 0) {
      this.intro -= dt;
      if (this.intro <= 0 || g.input.consume('skip')) this.skip();
    } else if (!this.modal && dt > 0) {
      this.tick(dt);
      g.updateHud(dt);
    }
    const a = this.attack;
    if (!this.modal && !this.intro && !this.ended) {
      this.hp.style.width = (100 * b.hp) / b.maxHp + '%';
      this.phaseEl.textContent = ' · FASE ' + ['', 'I', 'II', 'III'][this.phase];
      this.label.textContent = b.dead
        ? 'El cielo vuelve a girar'
        : a
          ? a.label
          : this.rest > 0.53
            ? 'Núcleo expuesto · +20 %'
            : '';
    }
    this.circle.visible = this.rim.visible = !!a && a.type !== 'lanza';
    this.line.visible = !!a && a.type === 'lanza';
    if (a) {
      this.warn.opacity = 0.21 + (0.48 * a.t) / a.wind;
      for (const o of [this.circle, this.rim]) {
        o.position.set(a.x - c.x, 0.032, a.y - c.y);
        o.scale.setScalar(a.r);
      }
      this.line.rotation.y = Math.PI / 2 - a.angle;
      this.line.scale.set(a.r * 2, a.len, 1);
      this.line.position.set(
        a.x - c.x + (Math.cos(a.angle) * a.len) / 2,
        0.022,
        a.y - c.y + (Math.sin(a.angle) * a.len) / 2,
      );
    }
    const shots = [...g.combat.arrows, ...g.skills.spells.bolts];
    this.shots.forEach((o, i) => {
      const s = shots[i];
      o.visible = !!s;
      if (s) {
        o.position.set(s.x - c.x, s.h, s.y - c.y);
        o.rotation.y = Math.atan2(s.vx, s.vy);
      }
    });
    const x = p.x - c.x,
      z = p.y - c.y;
    r._animateCharacter(p);
    if (this.equipment) this.attach();
    const ch = r.charGroup;
    if (ch.parent !== v.scene) v.scene.add(ch);
    ch.visible = true;
    ch.position.set(x, p.z || 0, z);
    ch.rotation.y = Math.PI / 2 - p.body;
    m.g.position.set(b.x - c.x, 0, b.y - c.y);
    m.g.rotation.y = a ? Math.PI / 2 - a.angle : Math.atan2(p.x - b.x, p.y - b.y);
    m.pose(
      g.time,
      this.step,
      this.intro ? this.intro / 3.1 : this.lift,
      this.phase,
      this.death,
      this.flash > 0.06,
    );
    if (a?.type === 'corte') m.g.rotation.y += Math.sin((a.t / a.wind) * Math.PI) * 1.15;
    if (a?.type === 'eclipse') m.g.position.y = 0.9 * Math.sin((a.t / a.wind) * Math.PI);
    this.pulse.visible = this.impact > 0;
    this.pulse.scale.setScalar(4 * (1 - this.impact / 0.22));
    this.pulse.material.opacity = this.impact * 4;
    m.g.visible = this.death < 1;
    v.shade.visible = m.g.visible;
    v.shade.position.set(b.x - c.x, 0.012, b.y - c.y);
    v.feet.position.set(x, 0.014, z);
    v.sun.rotation.z = g.time * 0.075 - this.intro * 0.6;
    v.motes.rotation.y = g.time * 0.018;
    cam.aspect = r.camera.aspect;
    cam.updateProjectionMatrix();
    const k = clamp(this.intro / 3.1),
      co = Math.cos(p.dir),
      si = Math.sin(p.dir);
    const close = m.g.visible ? clamp((6 - distance(b, p)) / 4) : 0;
    cam.fov = 58 + close * 11;
    cam.updateProjectionMatrix();
    const back = 3.55 - 2.65 * k + close * 0.9;
    cam.position.set(x - co * back, 2.37 + close * 0.8 + k * 2.7 + this.impact * 0.45, z - si * back);
    const radius = Math.hypot(cam.position.x, cam.position.z);
    if (radius > 13.15) {
      cam.position.x *= 13.15 / radius;
      cam.position.z *= 13.15 / radius;
    }
    cam.lookAt(x + co * 4, 1.52 + close * 0.24 + clamp(p.pitch, -0.32, 0.68) * 5 + 2.55 * k, z + si * 4);
    // Fade the avatar out of the intro shot. Never look through the sentinel.
    if (k > 0.34) ch.visible = false;
    const fromBoss = Math.hypot(cam.position.x - m.g.position.x, cam.position.z - m.g.position.z);
    const along = (m.g.position.x - x) * co + (m.g.position.z - z) * si;
    const cross = Math.abs((m.g.position.x - x) * si - (m.g.position.z - z) * co);
    if (m.g.visible && (fromBoss < 1.6 || (along < 0 && along > -back && cross < 1.12))) {
      cam.position.set(x, 1.63, z);
      cam.lookAt(x + co * 4, 1.63 + p.pitch * 4, z + si * 4);
      ch.visible = false;
    }
    if (this.phase > 1 && !this.ended) v.sun.rotation.z += this.clock * (this.phase - 1) * 0.18;
    this.relic.visible = !!this.inspect;
    if (this.inspect) {
      const u = performance.now() / 1000;
      this.relic.position.set(0, 3, -2);
      this.relic.rotation.set(0.16, u * 1.1, -0.61, 'ZXY');
      cam.position.set(0.1, 3.39, -0.44);
      cam.lookAt(0.1, 3.32, -2);
      m.g.visible = ch.visible = false;
    }
    r.renderer.render(v.scene, cam);
  }
}
