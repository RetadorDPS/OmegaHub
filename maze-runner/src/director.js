/* =========================================================
   Maze Runner — v20: director de experiencia.

   Un único sitio decide el "estado emocional" de la partida a partir de
   lo que de verdad está pasando (lugar, sector, hora, salud, criaturas y
   su estado, combate, descubrimientos, avisos del día, tiempo desde el
   último susto) y lo traduce a PRESENTACIÓN:
     - qué música suena (audio.js ya no decide por su cuenta),
     - cuánto se apartan las camas de ambiente para que se oiga lo
       importante, y cuántos sonidos lejanos inquietantes suenan,
     - una viñeta de pantalla (también aviso visual sin sonido) y un
       ligerísimo ajuste de niebla (nunca durante una persecución),
     - eventos de transición (director.transition) para quien los quiera.

   Reglas (contrato):
     - NO toca reglas del mundo: no crea criaturas, no cambia la IA, el
       daño, la economía ni los tiempos del día. Sólo lee.
     - Garantiza calma: tras un pico (combate, persecución) hay un tramo
       de ALIVIO de al menos RELIEF_S segundos en el que el director no
       añade tensión de ambiente (sólo los peligros reales suenan).
     - Sin manipulación: la tensión de ambiente nunca imita a una criatura
       real cerca, y durante una persecución los sonidos lejanos falsos se
       callan para no confundir.
   ========================================================= */
import { FL, BIOME } from './world.js';
import { AI } from './ai/perception.js';

export const PHASE = {
  MENU: 'menu', FIN: 'fin', REFUGIO: 'refugio', EXPLORACION: 'exploracion', INQUIETUD: 'inquietud',
  TENSION: 'tension', PERSECUCION: 'persecucion', COMBATE: 'combate', HUIDA: 'huida', ALIVIO: 'alivio',
};
export const RELIEF_S = 25;     // calma garantizada tras un pico
const PEAK = new Set([PHASE.PERSECUCION, PHASE.COMBATE, PHASE.HUIDA]);

export class Director {
  constructor(game) {
    this.game = game;
    this.phase = PHASE.MENU;
    this.phaseT = 0;               // s en la fase actual
    this.intensity = 0;            // 0..1 suavizada (sube rápido, baja despacio)
    this.threat = 0;               // 0..1 instantánea
    this.reliefUntil = 0;
    this.lastPeakEnd = -999;
    this.lastHitT = -99; this.lastHurtT = -99;
    this.discoveryUntil = 0; this.returnUntil = 0;
    this.lastRegion = null; this.lastFloor = null; this.lastNight = null;
    this.lastEventT = 0;           // último suceso notable (para la inquietud por silencio largo)
    this.mood = { music: 'menu', danger: 0 };
    this.amb = { duck: 0, threatSpots: 1 };
    this.fx = { vignette: 0, vignetteColor: '0,0,0', fogMul: 1 };
    this.log = [];                 // últimas transiciones (pruebas / depuración)
    this.stats = { peaks: 0, reliefs: 0, transitions: 0 };
    const ev = game.events;
    if (ev) {
      const t = () => this.now();
      ev.on('combat.hit', () => { this.lastHitT = t(); this.lastEventT = t(); });
      ev.on('player.hurt', () => { this.lastHurtT = t(); this.lastEventT = t(); });
      ev.on('world.discovery', () => { this.discoveryUntil = t() + 25; this.lastEventT = t(); this._transition('descubrimiento'); });
      ev.on('time.dusk', () => this._transition('atardecer'));
      ev.on('world.doors', (e) => this._transition(e?.closing ? 'puertas_cierran' : 'puertas_abren'));
      ev.on('world.reshuffle', () => { this.lastEventT = t(); this._transition('mecanismo'); });
      ev.on('world.quake', () => { this.lastEventT = t(); });
      ev.on('game.end', (e) => this._transition(e?.win ? 'victoria' : 'derrota'));
      ev.on('game.start', () => this.reset());
    }
  }

  now() { return performance.now() / 1000; }

  reset() {
    this.phase = PHASE.MENU; this.phaseT = 0; this.intensity = 0; this.threat = 0;
    this.reliefUntil = 0; this.lastPeakEnd = -999; this.discoveryUntil = 0; this.returnUntil = 0;
    this.lastRegion = null; this.lastFloor = null; this.lastNight = null; this.lastEventT = this.now();
    this._afterPeak = false;
  }

  _transition(kind, extra = {}) {
    const t = this.now();
    this.stats.transitions++;
    this.log.push({ t: +t.toFixed(2), kind, phase: this.phase });
    if (this.log.length > 60) this.log.shift();
    this.game.events?.emit('director.transition', { kind, phase: this.phase, ...extra });
  }

  /** Lee el estado de la partida (sólo lectura). */
  _sense() {
    const g = this.game, p = g.player, w = g.world;
    let chase = 0, search = 0, alert = 0, near = 99, chaseNear = 99;
    for (const c of g.grievers || []) {
      if (!c.active || c.dead || c.floor !== p.floor) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      // una criatura dormida o al acecho no delata su presencia
      if (d < near && !c.dormant) near = d;
      if (c.state === AI.CHASE && d < 45) { chase++; chaseNear = Math.min(chaseNear, d); }
      else if ((c.state === AI.SEARCH || c.state === AI.INVESTIGATE) && d < 40) search++;
      else if (c.state === AI.ALERT && d < 40) alert++;
    }
    const region = w?.regionAt(p.floor, p.x, p.y) ?? 0;
    const biome = w?.biomeAt?.(p.floor, p.x, p.y);
    const hp = p.health / (p.maxHealth || 100);
    return { chase, search, alert, near, chaseNear, region, biome, hp, under: p.floor === FL.UNDER };
  }

  update(dt) {
    const g = this.game, st = g.state;
    const t = this.now();
    dt = Math.min(0.25, Math.max(0, dt || 0));
    let phase, music, danger = 0;

    if (st === 'menu' || st === 'cinematic') { phase = PHASE.MENU; music = 'menu'; }
    else if (st === 'dead' || st === 'win' || !g.player) { phase = PHASE.FIN; music = 'silence'; }
    else {
      const s = this._sense(), p = g.player;
      // amenaza instantánea (0..1)
      this.threat = Math.max(
        s.chase ? 0.6 + 0.4 * (1 - s.chaseNear / 45) : 0,
        s.search || s.alert ? 0.45 : 0,
        s.near < 30 ? (1 - s.near / 30) * 0.45 : 0,
      );
      const k = this.threat > this.intensity ? 1.6 : 0.12;   // sube rápido, baja despacio
      this.intensity += (this.threat - this.intensity) * Math.min(1, dt * k);
      danger = this.threat;
      const recentHit = t - this.lastHitT < 5 || t - this.lastHurtT < 5;

      // transiciones de lugar
      if (this.lastFloor !== null && p.floor !== this.lastFloor) this._transition(p.floor === FL.UNDER ? 'baja_subsuelo' : 'sube_superficie');
      if (this.lastRegion !== null && s.region !== this.lastRegion) {
        if (this.lastRegion === 0) this._transition('sale_area');
        else if (s.region === 0) {
          this._transition('vuelve_area');
          if (!g.isNight) { this.returnUntil = t + 45; g.events?.emit('player.return', {}); }
        }
      }
      if (this.lastNight !== null && g.isNight !== this.lastNight) this._transition(g.isNight ? 'noche' : 'amanecer');
      this.lastFloor = p.floor; this.lastRegion = s.region; this.lastNight = g.isNight;

      // fase
      if (s.chase && (s.chaseNear < 7 || recentHit)) phase = PHASE.COMBATE;
      else if (s.chase) phase = s.hp < 0.4 && p.sprinting ? PHASE.HUIDA : PHASE.PERSECUCION;
      else if (s.search || s.alert) phase = PHASE.TENSION;
      else if (t < this.reliefUntil) phase = PHASE.ALIVIO;
      else if (s.near < 16 && s.region !== 0) phase = PHASE.INQUIETUD;
      else if (s.region === 0 && !s.under) phase = PHASE.REFUGIO;
      else if ((g.warnStage || 0) >= 2 || (g.isNight && s.region !== 0)) phase = PHASE.INQUIETUD;
      else phase = PHASE.EXPLORACION;

      // fin de un pico (aunque pase antes por la búsqueda): alivio garantizado
      if (PEAK.has(phase)) this._afterPeak = true;
      else if (this._afterPeak && phase !== PHASE.TENSION) {
        this._afterPeak = false;
        this.reliefUntil = t + RELIEF_S; this.lastPeakEnd = t; this.stats.reliefs++;
        phase = PHASE.ALIVIO;
        this._transition('escapa');
      }
      if (!PEAK.has(this.phase) && PEAK.has(phase)) { this.stats.peaks++; this.lastEventT = t; this._transition(phase === PHASE.COMBATE ? 'combate' : 'persecucion'); }
      if (this.phase !== PHASE.TENSION && phase === PHASE.TENSION && !PEAK.has(this.phase)) this._transition('presencia');

      // música (los mismos estados que ya tenía el juego)
      if (phase === PHASE.COMBATE) music = 'combat';
      else if (phase === PHASE.HUIDA) music = 'flee';
      else if (phase === PHASE.PERSECUCION) music = 'chase';
      else if (phase === PHASE.TENSION) music = 'tension';
      else if (phase === PHASE.INQUIETUD && s.near < 16 && s.region !== 0) music = 'danger';
      else if (s.under) music = 'tunnels';
      else if (s.region === 0) music = g.isNight ? 'night' : t < this.returnUntil ? 'return' : 'camp';
      else if (g.isNight) music = 'night';
      else if ((g.warnStage || 0) >= 2) music = 'tension';
      else if (t < this.discoveryUntil) music = 'discovery';
      else if (phase === PHASE.ALIVIO) music = 'explore_myst';
      else music = s.biome === BIOME.B || s.biome === BIOME.CRUEL || s.near < 30 ? 'explore_myst' : 'explore_day';
      // en alivio las capas de peligro bajan aunque quede alguien lejos
      if (phase === PHASE.ALIVIO) danger = Math.min(danger, 0.2);

      // ambiente: se aparta en los picos; los sonidos lejanos inquietantes
      // se callan en persecución/alivio y suben un poco en la inquietud
      const peak = PEAK.has(phase);
      this.amb.duck = peak ? 0.45 : phase === PHASE.TENSION ? 0.2 : 0;
      this.amb.threatSpots = peak || phase === PHASE.ALIVIO || phase === PHASE.REFUGIO ? 0 : phase === PHASE.INQUIETUD ? 1.3 : 1;

      // imagen: viñeta según intensidad (roja con la salud baja) — también
      // sirve como aviso sin sonido; niebla: un pelo más cerrada en la
      // inquietud, más abierta en el Área; nunca más niebla en un pico
      const fxK = g.fxAmb ?? 1;
      const vig = peak ? 0.28 + 0.22 * this.intensity : phase === PHASE.TENSION ? 0.18 : phase === PHASE.INQUIETUD ? 0.1 : 0;
      this.fx.vignette = vig * fxK;
      this.fx.vignetteColor = s.hp < 0.3 ? '90,0,0' : peak ? '30,0,0' : '0,0,0';
      this.fx.fogMul = phase === PHASE.REFUGIO ? 1 - 0.08 * fxK : phase === PHASE.INQUIETUD ? 1 + 0.06 * fxK : 1;
    }

    if (phase !== this.phase) { this.phase = phase; this.phaseT = 0; } else this.phaseT += dt;
    if (phase === PHASE.MENU || phase === PHASE.FIN) { this.amb.duck = 0; this.amb.threatSpots = 1; this.fx.vignette = 0; this.fx.fogMul = 1; }
    this.mood.music = music; this.mood.danger = danger;
    return this.mood;
  }
}
