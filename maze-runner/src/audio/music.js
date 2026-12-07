/* =============================================================
   Música adaptativa (Misión 1)

   - Streaming: cada pista se reproduce con un <audio> (se descarga poco a
     poco, no se decodifica entera en memoria) conectado al bus de música.
   - Dos «platos» A/B: los cambios de estado y los bucles se hacen con
     fundido cruzado, sin cortes ni saltos.
   - Capas verticales: bajo cualquier pista se mezclan una capa de tensión
     (zumbido grave) y una de pulso (latido) según el peligro 0..1, de modo
     que la intensidad sube y baja sin cambiar de pista.
   - Histéresis: combate y persecución se mantienen unos segundos tras
     terminar, y un estado nuevo no entra antes de su tiempo mínimo.
   - Silencios: tras una pista de exploración puede venir un descanso
     (20-60 s) antes de volver a sonar, para que el silencio también cuente.
   - Golpes musicales (stingers) por encima, agachando la pista.
   ============================================================= */

import { MUSIC, STINGS } from './catalog.js';

const MUS_XF = { // segundos de fundido según hacia dónde se va
  combat: 1.2, chase: 1.0, flee: 1.6, danger: 2.5, tension: 3, discovery: 2.5,
  camp: 5, return: 5, explore_day: 5, explore_myst: 5, night: 5, tunnels: 4, menu: 2.5, silence: 4,
};
const MUS_HOLD = { combat: 6, chase: 5, flee: 4, danger: 4, tension: 4, discovery: 20 };

export class MusicDirector {
  constructor(engine) {
    this.e = engine;
    this.state = null;
    this.want = null;
    this.since = 0;
    this.decks = [];
    this.cur = null;
    this.danger = 0;
    this.restUntil = 0;
    this.lastEnd = 0;
    this.layers = null;
    this.stingEl = null;
    this.enabled = true;
    this.log = [];
  }

  _deck() {
    const el = new Audio();
    el.preload = 'auto'; el.crossOrigin = 'anonymous';
    el.setAttribute('playsinline', '');
    const d = { el, node: null, gain: null, track: null, fading: false };
    if (this.e.ctx) {
      try {
        d.node = this.e.ctx.createMediaElementSource(el);
        d.gain = this.e.ctx.createGain(); d.gain.gain.value = 0;
        d.node.connect(d.gain); d.gain.connect(this.e.cats.music);
      } catch (err) { d.node = null; }
    }
    if (!d.node) el.volume = 0;
    return d;
  }

  _setDeckGain(d, v, sec) {
    if (d.gain) d.gain.gain.setTargetAtTime(v, this.e.t, Math.max(0.02, sec / 3));
    else { // sin WebAudio: rampa simple de volume
      clearInterval(d._iv);
      const from = d.el.volume, t0 = performance.now();
      d._iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (sec * 1000)); d.el.volume = from + (v * this.e.vol.music * this.e.vol.master - from) * k; if (k >= 1) clearInterval(d._iv); }, 50);
    }
  }

  /** Capas verticales (zumbido + latido) que siguen al peligro. */
  _ensureLayers() {
    if (this.layers || !this.e.ready) return;
    this.layers = { drone: this.e.loop('drone', { gain: 0 }), pulse: this.e.loop('heartSlow', { gain: 0 }) };
    // estas capas van al bus de música, no al de ambiente
    for (const h of Object.values(this.layers)) if (h) { h.out.disconnect(); h.out.connect(this.e.cats.music); h.setMuffle(1600); }
  }

  /** Pide un estado; el cambio real lo decide update() con histéresis. */
  request(state) { if (MUSIC[state]) this.want = state; }

  /** Golpe musical encima de lo que suene. */
  sting(name) {
    if (!this.enabled || !this.e.ctx || !STINGS[name]) return;
    const el = new Audio('audio/music/' + STINGS[name] + '.mp3');
    el.setAttribute('playsinline', '');
    try {
      const n = this.e.ctx.createMediaElementSource(el), g = this.e.ctx.createGain();
      g.gain.value = 0.9; n.connect(g); g.connect(this.e.groups.music);
      el.onended = () => { try { n.disconnect(); g.disconnect(); } catch (err) { /* */ } };
    } catch (err) { el.volume = this.e.vol.music; }
    el.play().catch(() => {});
    this.e.duckMusic(0.35, 3.5);
    this.log.push({ t: performance.now(), sting: name });
  }

  _switch(state) {
    const M = MUSIC[state];
    const xf = MUS_XF[state] || 3;
    const old = this.cur;
    if (old) {
      old.fading = true;
      old.resumeAt = old.el.currentTime || 0; old.leftAt = performance.now();
      this._setDeckGain(old, 0, xf);
      const el = old.el;
      setTimeout(() => { if (old !== this.cur) { el.pause(); } }, xf * 1000 + 300);
    }
    this.state = state; this.since = performance.now();
    this.log.push({ t: this.since, state });
    if (this.log.length > 100) this.log.shift();
    if (!M.file) { this.cur = null; return; }
    // plato que ya tenía esta pista (para continuarla) o uno libre
    let d = this.decks.find((x) => x !== old && x.track === M.file && (x.el.paused || x.fading))
      || this.decks.find((x) => x !== old && (x.el.paused || x.fading));
    if (!d && this.decks.length < 3) { d = this._deck(); this.decks.push(d); }
    if (!d) d = this.decks.find((x) => x !== old) || this._deck();
    d.fading = false;
    const src = 'audio/music/' + M.file + '.mp3';
    const same = d.track === M.file;
    if (!same) { d.el.src = src; d.track = M.file; }
    // continuar donde se dejó si es la misma pista y fue hace poco (vuelta
    // tras un susto); el bucle de una misma pista empieza de cero
    const resume = same && d.resumeAt > 1 && performance.now() - (d.leftAt || 0) < 90000 && !this._looping;
    try { d.el.currentTime = resume ? d.resumeAt : 0; } catch (err) { /* aún sin metadatos */ }
    d.resumeAt = 0;
    d.el.play().catch(() => {});
    this._setDeckGain(d, M.vol, xf);
    this.cur = d;
  }

  /** Llamar cada fotograma (o 4-10 veces por segundo). */
  update(dt, ctx = {}) {
    if (!this.enabled || !this.e.ready) return;
    this._ensureLayers();
    const now = performance.now();
    const want = this.want || 'silence';
    // capas verticales siguen al peligro (suavizado)
    const target = Math.max(0, Math.min(1, ctx.danger || 0));
    this.danger += (target - this.danger) * Math.min(1, dt * (target > this.danger ? 1.5 : 0.35));
    if (this.layers) {
      const calm = this.state === 'camp' || this.state === 'menu';
      this.layers.drone?.setGain(calm ? 0 : this.danger * 0.55, 0.8);
      this.layers.pulse?.setGain(calm ? 0 : Math.max(0, this.danger - 0.35) * 0.9, 0.8);
      this.layers.pulse?.setRate(0.85 + this.danger * 0.5);
    }
    if (want !== this.state) {
      const held = (now - this.since) / 1000;
      const hold = MUS_HOLD[this.state] || 0;
      const urgent = want === 'combat' || want === 'chase' || want === 'menu';
      const calmTarget = want === 'explore_day' || want === 'explore_myst' || want === 'night' || want === 'tunnels';
      if (urgent || held >= hold) {
        // descanso: si toca un estado tranquilo y venimos de otro tranquilo
        // que ya acabó, puede quedar en silencio un rato
        if (calmTarget && this.restUntil > now) { if (this.state !== 'silence') this._switch('silence'); }
        else this._switch(want);
      }
    } else if (this.cur && this.cur.el.duration && !this.cur.fading) {
      const el = this.cur.el, left = el.duration - el.currentTime;
      const M = MUSIC[this.state];
      if (left < (MUS_XF[this.state] || 3) + 0.2) {
        if (M.rest && Math.random() < 0.55) {
          // silencio de 20-60 s tras una pista de exploración
          this.restUntil = now + (20 + Math.random() * 40) * 1000;
          this._switch('silence');
        } else {
          const st = this.state; this.state = null; this._looping = true; this._switch(st); this._looping = false; // bucle con fundido
        }
      }
    } else if (this.state === 'silence' && this.restUntil < now && want !== 'silence') this._switch(want);
    if (this.state === 'silence' && want !== 'silence' && !MUSIC[want].rest && want !== this.state) this._switch(want);
  }

  pause() { for (const d of this.decks) if (!d.el.paused) { d._wasPlaying = true; d.el.pause(); } }
  resume() { for (const d of this.decks) if (d._wasPlaying) { d._wasPlaying = false; if (d === this.cur) d.el.play().catch(() => {}); } }

  setEnabled(v) {
    this.enabled = v;
    if (!v) { for (const d of this.decks) { this._setDeckGain(d, 0, 0.5); } this.state = null; }
  }
}
