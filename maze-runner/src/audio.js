/* =============================================================
   Maze Runner — Audio del juego (fachada)

   v19 (Misión 1): la clase Sfx conserva TODOS los métodos que ya usaba el
   juego (step, growl, door, pickup, hurt…) para no tocar las llamadas
   existentes, pero ahora suenan con el banco de grabaciones CC0
   (audio/, ver tools/make-audio.py) a través de:
     src/audio/engine.js     motor: buses, 3D, oclusión, reverb, voces, caché
     src/audio/catalog.js    catálogo central de IDs
     src/audio/music.js      música adaptativa en streaming con capas
     src/audio/ambience.js   ambientes por zona, hora y tiempo + campamento
     src/audio/creatures.js  voces de criaturas sincronizadas con su IA
   Si un sonido aún no ha cargado (o falta), suena la versión procedural de
   siempre: el juego nunca se queda mudo.
   ============================================================= */

import { AudioEngine } from './audio/engine.js';
import { MusicDirector } from './audio/music.js';
import { Ambience } from './audio/ambience.js';
import { CreatureAudio } from './audio/creatures.js';
import { CONTACTS } from './gait.js';
import { FL, BIOME, T } from './world.js';


/** Superficie bajo los pies (coincide con el suelo que se ve). */
export function surfaceAt(game, x, y, floor) {
  const w = game.world;
  if (!w) return 'stone';
  // G2·S03: dentro de la Ciudadela manda el suelo que dibuja la vista (agua del jardín, alfombras, piedra)
  if (!floor && w.g2s03?.inBlock(x, y)) {
    // sobre el tablero de un puente de madera suenan tablas (la vista sólo conoce el suelo de abajo)
    const z = game.player?.z || 0;
    if (z > 0.6) for (const b of w.g2s03.bridges || []) if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && Math.abs(z - b.h) < 0.5) return 'wood';
    const s3 = game.renderer?.g2?.view?.superficie?.(x, y, game.player?.z || 0); if (s3) return s3; }
  const cx = Math.floor(x), cy = Math.floor(y);
  const h = ((cx * 73856093) ^ (cy * 19349663)) >>> 0;
  const r = (h % 1000) / 1000;
  if (floor === FL.UNDER) return (game.rain > 0.3 && r < 0.12) || r < 0.06 ? 'water' : 'stone';
  // charcos con lluvia
  if (game.rain > 0.45 && r < 0.22 * game.rain) return 'water';
  const t = w.typeAt(floor, cx, cy);
  if (t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP) return 'metal';
  // M4A: agua, barro y pasarelas del pantano y las cavernas; suelos de los biomas nuevos
  const bs = w.bio?.surfaceAt(floor, x, y);
  if (bs) return bs === 'grass' ? (r < 0.62 ? 'grass' : 'dirt') : bs === 'gravel' ? (r < 0.55 ? 'gravel' : 'stone') : bs;
  const b = w.biomeAt(floor, x, y);
  if (b === BIOME.GLADE) {
    // tablones junto a las chozas y la fogata: madera; resto hierba/tierra
    const near = game.camp?.vendors?.some((v) => v.home && Math.hypot(v.home.x - x, v.home.y - y) < 2.2);
    return near ? 'wood' : r < 0.22 ? 'dirt' : 'grass';
  }
  if (b === BIOME.A) return r < 0.12 ? 'gravel' : r < 0.2 ? 'grass' : 'stone';
  if (b === BIOME.B) return r < 0.6 ? 'metal' : 'gravel';
  if (b === BIOME.C) return r < 0.5 ? 'dirt' : r < 0.8 ? 'gravel' : 'stone';
  if (b === BIOME.GREEN) return r < 0.45 ? 'grass' : r < 0.7 ? 'dirt' : 'stone';
  return 'metal';
}

export class Sfx {
  constructor() {
    this.e = new AudioEngine();
    this.music = new MusicDirector(this.e);
    this.amb = new Ambience(this.e);
    this.cr = new CreatureAudio(this.e);
    this.cr.onVocal = (g, ev, sp) => this.game?.events?.emit('creature.vocal', { x: g.x, y: g.y, floor: g.floor, ev, sp });
    this.enabled = true;
    this.game = null;
    this.lastGrowl = 0;
    this.lastStep = 0;
    this._phi = 0;
    this._gait = 0;
    this._wasAir = false;
    this.breath = null;
    this.musicState = null;
    this.e.onSuspend = () => this.music.pause();
    this.e.onResume = () => this.music.resume();
  }

  /* ------------------------------------------------ compatibilidad */
  get ctx() { return this.e.ctx; }
  get master() { return this.e.master; }
  get t() { return this.e.t; }

  init() { this.e.init(); }

  setEnabled(v) {
    this.enabled = v;
    this.e.setMuted(!v);
    this.music.setEnabled(v);
  }

  /** Volúmenes 0..1: {master, music, sfx, amb, ui}. */
  setVolumes(v) { this.e.setVolumes(v); }

  attach(game) {
    this.game = game;
    const ev = game.events;
    if (!ev || this._attached) return;
    this._attached = true;
    // EXTRA: el golpe de descubrimiento es breve y como mucho uno cada 40 s
    ev.on('world.discovery', () => { const n = performance.now(); if (n - (this._discT || -1e9) > 40000) { this._discT = n; this.music.sting('discovery'); } });
    ev.on('time.night', () => this.music.sting('night'));
  }

  /** Reproduce un ID del catálogo; si no está, ejecuta `fb` (procedural). */
  play(id, o, fb) {
    if (!this.enabled) return null;
    const v = this.e.ready ? this.e.play(id, o || {}) : null;
    if (!v && fb && (!this.e.ready || !this.e.files(id).length || !this.e.buffers.get(this.e.files(id)[0])?.buf)) fb();
    return v;
  }

  tone(...a) { if (this.enabled) this.e.tone(...a); }
  noise(...a) { if (this.enabled) this.e.noise(...a); }

  _pos(o = {}) {
    const p = this.game?.player;
    return p ? { x: p.x, y: p.y, z: 1, floor: p.floor, noOcc: true, ...o } : o;
  }

  /* ------------------------------------------------ por fotograma */

  update(dt, game) {
    if (!this.e.ready || !game) return;
    const p = game.player;
    const playing = game.state === 'play';
    this.e.setPaused(game.state === 'paused');
    if (p) {
      this.e.world = game.world;
      this.e.setListener(p.x, p.y, 1.6, p.dir, p.floor);
    }
    this._music(dt, game);
    if (!playing || !p) return;
    this.amb.update(dt, game);
    this.cr.update(dt, game);
    this._player(dt, game);
  }

  /** Pisadas por superficie en los contactos de la zancada, respiración, ropa. */
  _player(dt, game) {
    const p = game.player;
    const phi = p.gaitPhi || 0;
    if (p.moving) {
      for (const c of CONTACTS) {
        const a = this._phi, b = phi;
        // M4.1: la fase puede avanzar (andar) o retroceder (ir hacia atrás en
        // guardia); el sentido es el del salto más corto en el círculo [0,1).
        let d = b - a; d -= Math.round(d);
        const crossed = d >= 0
          ? (b >= a ? (c > a && c <= b) : (c > a || c <= b))
          : (b <= a ? (c < a && c >= b) : (c < a || c >= b));
        if (crossed) {
          const surf = surfaceAt(game, p.x, p.y, p.floor);
          const gait = p.crouch ? 0.35 : p.sprinting ? 1 : p.running ? 0.8 : p.ambling ? 0.45 : 0.6;
          this.play('step.' + surf, this._pos({ z: 0.05, vol: gait, pitch: p.sprinting ? 0.6 : 0 }), () => this._pstep(p.running, p.sprinting));
          if (Math.random() < (p.sprinting ? 0.35 : p.running ? 0.2 : 0.08)) this.play(Math.random() < 0.7 ? 'player.cloth' : 'player.gear', this._pos({ vol: gait }));
          game.events?.emit('player.step', { surface: surf, gait: p.sprinting ? 2 : p.running ? 1 : 0, x: p.x, y: p.y });
        }
      }
    }
    this._phi = phi;
    // cambio de marcha (arrancar a correr): ropa y esfuerzo
    const gait = p.moving ? (p.sprinting ? 2 : p.running ? 1 : 0) : -1;
    if (gait !== this._gait) {
      if (gait === 2 && this._gait < 2) this.play('player.cloth', this._pos());
      game.events?.emit('player.gait', { from: this._gait, to: gait });
      this._gait = gait;
    }
    // cansancio: respiración en bucle según el aguante
    // (fracción del máximo: con más nivel el máximo crece y la respiración
    // debe empezar en el mismo punto relativo, ~35 %)
    const frac = p.stamina / Math.max(1, p.maxStamina || 100);
    const tired = Math.max(0, Math.min(1, (0.35 - frac) / 0.35)) * (p.exhausted ? 1.2 : 1);
    if (tired > 0.02 && !this.breath) this.breath = this.e.loop('breath', { gain: 0 });
    if (this.breath) {
      this.breath.setGain(Math.min(0.55, tired * 0.5), 1.2);
      this.breath.setRate(0.9 + tired * 0.25);
      if (tired <= 0.01 && this.breath.target <= 0.01) { this.breath.stop(1.5); this.breath = null; }
    }
    // latido con poca vida (la capa de música ya sube con el peligro)
    const low = p.health / (p.maxHealth || 100);
    if (low < 0.3 && !this.heartLoop) this.heartLoop = this.e.loop('heartFast', { gain: 0 });
    if (this.heartLoop) {
      this.heartLoop.setGain(low < 0.3 ? (0.3 - low) * 2.2 : 0, 1);
      if (low >= 0.35) { this.heartLoop.stop(2); this.heartLoop = null; }
    }
  }

  /** Elige el estado musical a partir de lo que pasa (sin tocar reglas). */
  _music(dt, game) {
    // v20: el estado musical lo decide el director de experiencia
    // (director.js); aquí sólo se reproduce y se añaden los golpes musicales
    const M = this.music;
    const mood = game.director ? game.director.mood : { music: game.state === 'menu' ? 'menu' : 'silence', danger: 0 };
    const want = mood.music, danger = mood.danger;
    const now = performance.now() / 1000;
    // primer aviso de peligro tras un rato tranquilo: golpe musical
    if (want === 'danger' && this.musicState !== 'danger' && now - (this._dangerSting || -99) > 45) { this._dangerSting = now; M.sting('danger'); }
    M.request(want);
    M.update(dt, { danger });
    if (want !== this.musicState) { this.musicState = want; game.events?.emit('music.state', { state: want }); }
  }

  /* ------------------------------------------------ voces de criaturas */

  /** Sonido decidido por la IA de una criatura (entities.js). */
  creature(g, ev, vol = 1) {
    if (ev === 'windup' || ev === 'strike' || ev === 'spit') this.game?.events?.emit('creature.attack', { g, kind: g?.atk?.kind || ev, phase: ev });
    if (!this.enabled) return;
    if (this.e.ready && this.cr.event(g, ev, vol)) return;
    // reserva procedural
    if (ev === 'growl') this._pgrowl(vol);
    else if (ev === 'shriek' || ev === 'call') this._pshriek(vol);
    else if (ev === 'windup') this.gWindup(g?.atk?.kind !== 'swipe');
    else if (ev === 'strike') this.gStrike();
    else if (ev === 'spit') this.spit();
  }

  /* ------------------------------------------------ API de siempre */

  step(running, sprint) { /* las pisadas salen de la zancada (update) */ void running; void sprint; }
  _pstep(running, sprint) {
    const now = performance.now();
    const gap = sprint ? 235 : running ? 300 : 470;
    if (now - this.lastStep < gap) return;
    this.lastStep = now;
    this.noise(0.09, running ? 340 : 240, running ? 0.10 : 0.06, 1.4, 120);
  }

  growl(vol) { this._pgrowl(vol); }
  _pgrowl(vol) {
    const now = performance.now();
    if (now - this.lastGrowl < 1400 || vol <= 0.02) return;
    this.lastGrowl = now;
    this.tone(58 + Math.random() * 18, 0.75, 'sawtooth', 0.10 * vol, 38);
    this.noise(0.7, 220, 0.09 * vol, 0.8, 90);
  }

  shriek(vol = 1) { this._pshriek(vol); }
  _pshriek(vol = 1) {
    const now = performance.now();
    if (now - (this.lastShriek || 0) < 900 || vol <= 0.02) return;
    this.lastShriek = now;
    this.tone(620 + Math.random() * 120, 0.55, 'sawtooth', 0.07 * vol, 1500);
    this.tone(910 + Math.random() * 90, 0.4, 'square', 0.035 * vol, 380, 0.05);
    this.noise(0.5, 3200, 0.08 * vol, 2.2, 1400);
  }

  hiss(vol = 1) {
    const now = performance.now();
    if (now - this.lastGrowl < 1200 || vol <= 0.02) return;
    this.lastGrowl = now;
    this.noise(0.8, 2400, 0.07 * vol, 1.2, 700);
    this.tone(130 + Math.random() * 30, 0.5, 'sawtooth', 0.04 * vol, 90);
  }

  /** Puertas monumentales: suenan en las puertas más cercanas + golpe lejano. */
  door(closing) {
    const g = this.game, p = g?.player, w = g?.world;
    let any = false;
    if (p && w?.doors?.length && p.floor === FL.SURFACE) {
      const list = w.doors.map((d) => ({ d, k: Math.hypot(d.x + 3 - p.x, d.y + 3 - p.y) })).sort((a, b) => a.k - b.k).slice(0, 3);
      list.forEach(({ d }, i) => {
        const o = { x: d.x + 3, y: d.y + 3, z: 4, floor: FL.SURFACE, delay: i * 0.35 };
        if (this.play('world.wallGrind', o)) any = true;
        this.play('world.chains', { ...o, delay: o.delay + 0.6 });
        if (closing) this.play('world.wallBoom', { ...o, delay: o.delay + 3.4 });
      });
    }
    this.play('world.quake', {}, null);
    this.e.duckMusic?.(0.5, 4);
    if (!any) { this.noise(1.1, closing ? 260 : 180, 0.16, 0.7, closing ? 70 : 420); this.tone(closing ? 70 : 52, 1.0, 'square', 0.06, closing ? 40 : 90); }
    g?.events?.emit('world.doors', { closing });
  }

  pickup() { this.play('player.pickup', this._pos(), () => { this.tone(880, 0.08, 'sine', 0.06); }); this.game?.events?.emit('player.pickup', {}); }
  /** EXTRA: hallazgo / código / recompensa: dos notas suaves y breves (antes, un arpegio agudo). */
  code() { this.reward(); }
  reward() { this.play('ui.reward', {}, () => { this.tone(880, 0.25, 'sine', 0.05); this.tone(1318, 0.3, 'sine', 0.04, null, 0.08); }); }
  /** EXTRA: subir de nivel / rango: un acorde breve (antes, la fanfarria de victoria de 7,6 s). */
  levelUp() { this.play('ui.levelup', {}, () => [440, 554, 659].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.05, null, i * 0.07))); }
  resource() { this.play('player.resource', this._pos(), () => this.tone(262, 0.12, 'sine', 0.06)); this.game?.events?.emit('player.pickup', {}); }
  hurt() {
    this.play('player.hurt', this._pos(), () => { this.noise(0.35, 900, 0.22, 0.6, 120); this.tone(140, 0.32, 'sawtooth', 0.14, 60); });
    this.e.duckMusic?.(0.55, 0.8);
    this.game?.events?.emit('player.hurt', {});
  }
  heart() { if (!this.heartLoop) { this.tone(52, 0.16, 'sine', 0.22, 34); this.tone(46, 0.18, 'sine', 0.16, 30, 0.20); } }
  flare() { this.play('flare.ignite', this._pos(), () => { this.noise(0.5, 1800, 0.12, 0.5, 500); this.tone(880, 0.25, 'triangle', 0.08, 1600); }); }
  descend() {
    this.play('world.ironDoor', this._pos(), null);
    this.tone(300, 0.9, 'sine', 0.06, 70);
  }
  win() { this.music.sting('victory'); if (!this.e.ready) [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, null, i * 0.14)); }
  lose() { this.game?.events?.emit('player.defeat', {}); this.play('player.defeat', this._pos()); this.music.sting('defeat'); if (!this.e.ready) [330, 262, 220, 165].forEach((f, i) => this.tone(f, 0.6, 'sawtooth', 0.14, null, i * 0.20)); }
  /** M5B: saltos, aterrizajes, superar, trepar, colgarse y escalar (muestras del catálogo; si faltan, ruido). */
  moveFx(kind) {
    const o = this._pos(), n = (f, v) => () => this.noise(0.12, f, v, 1, f * 0.4);
    switch (kind) {
      case 'jump': this.play('player.jump', o, n(700, 0.05)); this.play('player.cloth', o); break;
      case 'land': this.play('player.land', o, n(260, 0.08)); break;
      case 'landHard': this.play('player.landHeavy', o, n(160, 0.14)); this.play('player.grunt', o); break;
      case 'roll': this.play('player.cloth', o, n(500, 0.06)); this.play('player.land', o); break;
      case 'vault': this.play('player.cloth', o, n(600, 0.05)); this.play('player.effort', o); break;
      case 'mantle': case 'ledgeUp': this.play('player.effort', o, n(420, 0.05)); this.play('player.cloth', o); break;
      case 'hang': this.play('player.grunt', o, n(380, 0.05)); this.play('player.cloth', o); break;
      case 'climb': this.play('player.cloth', o, n(520, 0.04)); break;
    }
  }
  click() { this.play('ui.click', {}, () => this.tone(520, 0.05, 'square', 0.08)); }
  swing(heavy) {
    const w = this.game?.player?.weapon;
    const hv = heavy || w === 'hammer' || w === 'axe' || w === 'mace';
    this.play(hv ? 'combat.swingHeavy' : 'combat.swing', this._pos(), () => this.noise(0.2, 1500, 0.09, 0.9, 450));
    if (Math.random() < 0.3) this.play('player.effort', this._pos());
    this.game?.events?.emit('combat.swing', { weapon: w, heavy: hv });
  }
  hit(heavy, x, y) {
    this.play(heavy ? 'combat.hitHeavy' : 'combat.hitFlesh', x !== undefined ? { x, y, z: 1.2, floor: this.game?.player?.floor, noOcc: true } : this._pos(), () => { this.noise(0.14, 650, 0.22, 1.1, 180); this.tone(120, 0.16, 'square', 0.09, 55); });
    this.game?.events?.emit('combat.hit', { heavy, x, y });
  }
  gdie() { this.game?.events?.emit('combat.kill', {}); this.play('combat.kill', this._pos(), () => { this.tone(95, 1.3, 'sawtooth', 0.13, 28); this.noise(1.1, 320, 0.13, 0.7, 60); }); }
  winch(down) {
    this.noise(1.95, down ? 430 : 260, 0.057, 1.6, down ? 145 : 680);
    this.tone(down ? 96 : 51, 2.3, 'triangle', 0.066, down ? 39 : 116);
  }
  rumble() { this.play('world.quake', {}, () => { this.noise(1.5, 110, 0.13, 0.6, 70); this.tone(46, 1.4, 'sine', 0.11, 38); }); }
  gWindup(big) { this.noise(big ? 0.55 : 0.3, 2600, 0.11, 1.6, 900); this.tone(big ? 70 : 90, big ? 0.5 : 0.3, 'sawtooth', 0.09, big ? 140 : 60); }
  gStrike() { this.noise(0.22, 900, 0.18, 0.8, 200); this.tone(65, 0.2, 'square', 0.08, 40); }
  bowDraw() { this.play('bow.draw', this._pos(), () => { this.noise(0.6, 300, 0.05, 3, 520); this.tone(140, 0.6, 'triangle', 0.025, 210); }); this.game?.events?.emit('bow.draw', {}); }
  /** M7A: arco a tope, listo para el disparo preparado (un crujido suave de la madera). */
  bowReady() { this.tone(330, 0.07, 'triangle', 0.05, 390); this.noise(0.08, 1400, 0.03, 1.2, 600); }
  bowShot(k = 1) {
    this.play('bow.release', this._pos({ vol: 0.7 + 0.3 * k }), () => { this.tone(180 + 120 * k, 0.12, 'triangle', 0.14, 70); this.noise(0.25, 2200, 0.08 + 0.06 * k, 0.6, 700); });
    this.play('arrow.fly', this._pos({ delay: 0.04, vol: 0.6 + 0.4 * k }));
    this.game?.events?.emit('bow.release', { draw: k });
  }
  /** Flecha (u otro golpe seco) contra muro o madera, en su posición. */
  thunk(x, y, surf) {
    const o = x !== undefined ? { x, y, z: 1.2, floor: this.game?.player?.floor } : this._pos();
    const s = surf || (this.game && x !== undefined ? surfaceAt(this.game, x, y, o.floor) : 'stone');
    this.play(s === 'wood' || s === 'grass' || s === 'dirt' ? 'arrow.wood' : 'arrow.stone', o, () => { this.tone(160, 0.1, 'square', 0.1, 70); this.noise(0.1, 500, 0.12, 1.5, 200); });
    this.game?.events?.emit('arrow.impact', { surface: s, x, y });
  }
  arrowFlesh(x, y) { this.play('arrow.flesh', x !== undefined ? { x, y, z: 1.2 } : this._pos(), () => this.flesh()); }
  dodge() { this.play('player.dodge', this._pos(), () => this.noise(0.25, 700, 0.1, 0.8, 1600)); this.game?.events?.emit('player.dodge', {}); }
  whistle() { this.play('arrow.whistle', this._pos(), () => { this.tone(2600, 0.9, 'sine', 0.06, 3400); this.tone(1900, 0.9, 'triangle', 0.03, 2500, 0.05); }); }
  snap() { this.play('arrow.snap', this._pos(), () => { this.noise(0.08, 2600, 0.14, 2.2, 900); this.tone(420, 0.05, 'square', 0.05, 180, 0.02); }); }
  underWarn() { this.tone(62, 1.8, 'sine', 0.1, 44); [0.5, 1.1, 1.6].forEach((d) => this.play('world.drip', this._pos({ delay: d, noOcc: false }))); }
  piston(vol = 1) { this.play('world.mechanism', this._pos({ vol }), () => { this.noise(0.09, 1400, 0.05 * vol, 3, 500); this.tone(110, 0.08, 'square', 0.03 * vol, 70, 0.03); }); }
  flesh() { this.play('combat.hitFlesh', this._pos({ vol: 0.7 }), () => { this.noise(0.12, 380, 0.2, 1.4, 120); this.tone(90, 0.1, 'sine', 0.12, 50); }); }
  spit() { this.noise(0.28, 900, 0.14, 1.2, 2400); this.tone(220, 0.18, 'sawtooth', 0.05, 90); }
  splat(x, y) { this.play('cr.escupidor.splat', x !== undefined ? { x, y, z: 0.3 } : this._pos(), () => { this.noise(0.35, 700, 0.12, 0.9, 260); this.noise(0.6, 3200, 0.03, 2.5, 1800, 0.1); }); }
  /** M7A: parada a tiempo: un tintineo largo y agudo sobre el choque (se distingue del bloqueo). */
  /** M7B: sonidos de las habilidades (síntesis: sin archivos nuevos). */
  skill(kind) {
    const T = (...a) => this.tone(...a), N = (...a) => this.noise(...a);
    switch (kind) {
      case 'rush': N(0.35, 700, 0.14, 0.9, 260); T(120, 0.3, 'sawtooth', 0.05, 70); break;
      case 'swing': N(0.4, 1400, 0.12, 1.3, 500); T(220, 0.35, 'triangle', 0.04, 110); break;
      case 'thud': N(0.12, 400, 0.2, 1.2, 120); T(80, 0.16, 'sine', 0.14, 45); break;
      case 'parry': T(1320, 0.2, 'sine', 0.04, 1500); break;
      case 'steel': T(660, 0.5, 'triangle', 0.05, 640); T(990, 0.4, 'sine', 0.03, 980, 0.03); break;
      case 'breath': N(0.6, 900, 0.06, 0.8, 400); T(300, 0.4, 'sine', 0.03, 420, 0.2); break;
      case 'buff': T(520, 0.18, 'sine', 0.05, 780); T(780, 0.22, 'sine', 0.04, 1040, 0.08); break;
      case 'roar': N(0.7, 300, 0.16, 0.8, 140); T(95, 0.6, 'sawtooth', 0.07, 70); break;
      case 'trap': T(900, 0.04, 'square', 0.06); N(0.1, 2000, 0.06, 2, 800, 0.03); break;
      case 'arcane': T(880, 0.22, 'sine', 0.05, 1320); T(1320, 0.18, 'triangle', 0.025, 1760, 0.02); break;
      case 'fire': N(0.5, 600, 0.12, 0.7, 1400); T(140, 0.4, 'sawtooth', 0.04, 90); break;
      case 'boom': N(0.7, 300, 0.22, 0.6, 80); T(60, 0.6, 'sine', 0.16, 34); break;
      case 'zap': N(0.18, 5000, 0.1, 3, 2500); T(1800, 0.12, 'square', 0.03, 600); break;
      case 'ice': T(2400, 0.2, 'sine', 0.035, 1600); N(0.2, 6000, 0.05, 2.5, 3000); break;
      case 'shatter': N(0.25, 5200, 0.1, 2, 2200); T(3000, 0.1, 'triangle', 0.03, 1800); break;
      case 'barrier': T(440, 0.5, 'sine', 0.05, 660); T(660, 0.5, 'sine', 0.03, 990, 0.05); break;
      case 'wave': N(0.5, 500, 0.16, 0.7, 120); T(70, 0.5, 'sine', 0.12, 40); break;
      case 'slow': T(300, 0.8, 'sine', 0.04, 160); N(0.8, 800, 0.04, 0.6, 300); break;
      default: T(600, 0.12, 'sine', 0.04, 800);
    }
    this.game?.events?.emit('skill.sound', { kind });
  }
  parry() { this.tone(1560, 0.42, 'sine', 0.06, 1480); this.tone(2340, 0.3, 'sine', 0.03, 2200, 0.02); }
  clank() { this.play('combat.clash', this._pos(), () => { this.tone(820, 0.18, 'square', 0.07, 610); this.tone(1260, 0.12, 'triangle', 0.05, 940); this.noise(0.08, 3800, 0.1, 2, 1200); }); this.game?.events?.emit('combat.block', {}); }
  chalk() { this.play('ui.chalk', this._pos(), () => [0, 0.09, 0.2].forEach((d) => this.noise(0.08, 3400, 0.05, 2.5, 2200, d))); }
  paper() { this.play('player.page', this._pos(), () => { this.noise(0.18, 2600, 0.06, 1.2, 1400); this.noise(0.14, 1800, 0.05, 1.2, 3000, 0.16); }); }
  trapClick() { this.play('world.lock', this._pos(), () => { this.tone(1500, 0.03, 'square', 0.09); this.tone(700, 0.05, 'square', 0.07, 400, 0.04); }); }
  darts() { for (let i = 0; i < 5; i++) this.noise(0.09, 3600, 0.07, 3, 1400, i * 0.025); this.play('arrow.fly', this._pos()); }
  pitFall() { this.play('world.stonesFall', this._pos(), () => { this.noise(0.45, 900, 0.16, 0.7, 180); this.tone(85, 0.35, 'sine', 0.18, 40, 0.18); }); this.play('player.landHeavy', this._pos({ delay: 0.25 })); }
  swish(vol = 1) { this.play('player.dodge', this._pos({ vol }), () => { this.noise(0.42, 900, 0.12 * vol, 1.4, 2600); this.tone(160, 0.3, 'sawtooth', 0.02 * vol, 90); }); }
  beep() { [0, 0.14, 0.28].forEach((d) => this.tone(2200, 0.06, 'square', 0.05, 1900, d)); }
  crunch() { this.play('cr.escarabajo.death', this._pos(), () => { this.noise(0.16, 2800, 0.16, 1.6, 600); this.tone(900, 0.08, 'square', 0.05, 200); }); }
  quake() { this.play('world.quake', {}, () => { this.noise(0.7, 160, 0.22, 0.6, 50); this.tone(38, 0.7, 'sine', 0.2, 26); }); this.game?.events?.emit('world.quake', {}); }
  /** Lluvia: la cama del ambiente sigue a game.rain; esto queda por compatibilidad. */
  rainLevel(amt) { this._rain = amt; }
  thunder() {
    const p = this.game?.player;
    const a = Math.random() * 6.28, d = 120 + Math.random() * 200;
    this.play('world.thunder', p ? { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: 60, ref: 200, far: 2000, noOcc: true, floor: p.floor } : {},
      () => { this.noise(2.6, 90, 0.2, 0.5, 40); this.noise(0.9, 400, 0.1, 0.7, 120, 0.1); this.tone(38, 2.2, 'sine', 0.12, 28); });
    this.game?.events?.emit('world.thunder', {});
  }
  grind() {
    const g = this.game, p = g?.player;
    if (p) {
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * 6.28, d = 25 + Math.random() * 60;
        this.play('world.wallGrind', { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: 5, floor: p.floor, delay: i * 0.8 });
      }
    } else this.noise(3.2, 160, 0.16, 0.9, 60);
    g?.events?.emit('world.reshuffle', {});
  }
  coin() { this.play('ui.coin', {}, () => { this.tone(1320, 0.07, 'triangle', 0.1); this.tone(1760, 0.1, 'triangle', 0.08, null, 0.05); }); }
  clang() { this.play('world.wallBoom', {}, () => { this.tone(190, 0.7, 'square', 0.08, 95); this.noise(0.55, 2400, 0.15, 2, 600); }); }
  // nuevos
  // V19: caída al abismo (viento que sube y un grito ahogado sintetizado)
  abyss() { this.noise(1.4, 700, 0.16, 0.5, 2400); this.tone(340, 1.2, 'sine', 0.05, 120, 0.05); this.tone(46, 1.3, 'sine', 0.1, 30); }
  jump() { this.play('player.jump', this._pos()); this.game?.events?.emit('player.jump', {}); }
  land(h = 1) { this.play(h > 1.5 ? 'player.landHeavy' : 'player.land', this._pos({ vol: Math.min(1, 0.5 + h * 0.3) })); this.game?.events?.emit('player.land', { h }); }
  equip(kind) { this.play(kind === 'armor' ? 'player.equipArmor' : kind === 'blade' ? 'player.unsheathe' : 'player.equip', this._pos()); this.game?.events?.emit('player.equip', { kind }); }
  heal() { this.play('player.heal', this._pos()); this.game?.events?.emit('player.heal', {}); }
  ui(kind) { this.play('ui.' + kind, {}); }
}
