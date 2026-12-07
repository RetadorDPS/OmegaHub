/* =============================================================
   Maze Runner Mobile — Audio procedural (WebAudio, sin assets)
   ============================================================= */

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.lastGrowl = 0;
    this.lastStep = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate * 1.2;
    this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  setEnabled(v) {
    this.enabled = v;
    if (this.master) this.master.gain.value = v ? 0.55 : 0;
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.t + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  noise(dur, freq = 800, gain = 0.15, q = 1, sweepTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.t + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0); s.stop(t0 + dur + 0.02);
  }

  step(running, sprint) {
    const now = performance.now();
    const gap = sprint ? 235 : running ? 300 : 470;
    if (now - this.lastStep < gap) return;
    this.lastStep = now;
    this.noise(0.09, running ? 340 : 240, running ? 0.10 : 0.06, 1.4, 120);
  }

  growl(vol) {
    const now = performance.now();
    if (now - this.lastGrowl < 1400 || vol <= 0.02) return;
    this.lastGrowl = now;
    this.tone(58 + Math.random() * 18, 0.75, 'sawtooth', 0.10 * vol, 38);
    this.noise(0.7, 220, 0.09 * vol, 0.8, 90);
  }

  /** v19: el Pálido — chillido agudo al lanzarse y siseo húmedo al acechar. */
  shriek(vol = 1) {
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

  door(closing) {
    this.noise(1.1, closing ? 260 : 180, 0.16, 0.7, closing ? 70 : 420);
    this.tone(closing ? 70 : 52, 1.0, 'square', 0.06, closing ? 40 : 90);
  }

  pickup() { this.tone(660, 0.10, 'triangle', 0.16); this.tone(990, 0.12, 'triangle', 0.12, null, 0.07); }
  code() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.14, null, i * 0.09)); }
  hurt() { this.noise(0.35, 900, 0.22, 0.6, 120); this.tone(140, 0.32, 'sawtooth', 0.14, 60); }
  heart() { this.tone(52, 0.16, 'sine', 0.22, 34); this.tone(46, 0.18, 'sine', 0.16, 30, 0.20); }
  flare() { this.noise(0.5, 1800, 0.12, 0.5, 500); this.tone(880, 0.25, 'triangle', 0.08, 1600); }
  descend() { this.tone(300, 0.9, 'sine', 0.12, 70); this.noise(0.9, 500, 0.10, 0.6, 90); }
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, null, i * 0.14)); }
  lose() { [330, 262, 220, 165].forEach((f, i) => this.tone(f, 0.6, 'sawtooth', 0.14, null, i * 0.20)); }
  click() { this.tone(520, 0.05, 'square', 0.08); }
  swing() { this.noise(0.2, 1500, 0.09, 0.9, 450); }
  hit() { this.noise(0.14, 650, 0.22, 1.1, 180); this.tone(120, 0.16, 'square', 0.09, 55); }
  gdie() { this.tone(95, 1.3, 'sawtooth', 0.13, 28); this.noise(1.1, 320, 0.13, 0.7, 60); }
  rumble() { this.noise(1.5, 110, 0.13, 0.6, 70); this.tone(46, 1.4, 'sine', 0.11, 38); }
  gWindup(big) { this.noise(big ? 0.55 : 0.3, 2600, 0.11, 1.6, 900); this.tone(big ? 70 : 90, big ? 0.5 : 0.3, 'sawtooth', 0.09, big ? 140 : 60); }
  gStrike() { this.noise(0.22, 900, 0.18, 0.8, 200); this.tone(65, 0.2, 'square', 0.08, 40); }
  bowDraw() { this.noise(0.6, 300, 0.05, 3, 520); this.tone(140, 0.6, 'triangle', 0.025, 210); }
  bowShot(k = 1) { this.tone(180 + 120 * k, 0.12, 'triangle', 0.14, 70); this.noise(0.25, 2200, 0.08 + 0.06 * k, 0.6, 700); }
  thunk() { this.tone(160, 0.1, 'square', 0.1, 70); this.noise(0.1, 500, 0.12, 1.5, 200); }
  dodge() { this.noise(0.25, 700, 0.1, 0.8, 1600); }
  whistle() { this.tone(2600, 0.9, 'sine', 0.06, 3400); this.tone(1900, 0.9, 'triangle', 0.03, 2500, 0.05); }
  snap() { this.noise(0.08, 2600, 0.14, 2.2, 900); this.tone(420, 0.05, 'square', 0.05, 180, 0.02); }
  /** v15: aviso al bajar al subsuelo (eco grave + goteo). */
  underWarn() { this.tone(62, 1.8, 'sine', 0.14, 44); this.noise(1.6, 240, 0.08, 0.7, 90, 0.2); [0.5, 1.1, 1.6].forEach((d) => this.tone(1800, 0.05, 'sine', 0.05, 1200, d)); }
  /** v15: maquinaria de Griever (pistones). */
  piston(vol = 1) { this.noise(0.09, 1400, 0.05 * vol, 3, 500); this.tone(110, 0.08, 'square', 0.03 * vol, 70, 0.03); }
  flesh() { this.noise(0.12, 380, 0.2, 1.4, 120); this.tone(90, 0.1, 'sine', 0.12, 50); }
  /** v16: Escupidor (gárgaras y salivazo), charco de ácido, coraza del Bruto y pisotón. */
  spit() { this.noise(0.28, 900, 0.14, 1.2, 2400); this.tone(220, 0.18, 'sawtooth', 0.05, 90); }
  splat() { this.noise(0.35, 700, 0.12, 0.9, 260); this.noise(0.6, 3200, 0.03, 2.5, 1800, 0.1); }
  clank() { this.tone(820, 0.18, 'square', 0.07, 610); this.tone(1260, 0.12, 'triangle', 0.05, 940); this.noise(0.08, 3800, 0.1, 2, 1200); }
  // v17: exploración
  chalk() { [0, 0.09, 0.2].forEach((d) => this.noise(0.08, 3400, 0.05, 2.5, 2200, d)); }
  paper() { this.noise(0.18, 2600, 0.06, 1.2, 1400); this.noise(0.14, 1800, 0.05, 1.2, 3000, 0.16); }
  trapClick() { this.tone(1500, 0.03, 'square', 0.09); this.tone(700, 0.05, 'square', 0.07, 400, 0.04); this.noise(0.05, 3000, 0.08, 3, 2000, 0.02); }
  darts() { for (let i = 0; i < 5; i++) this.noise(0.09, 3600, 0.07, 3, 1400, i * 0.025); this.tone(240, 0.12, 'triangle', 0.04, 120); }
  pitFall() { this.noise(0.45, 900, 0.16, 0.7, 180); this.tone(85, 0.35, 'sine', 0.18, 40, 0.18); this.noise(0.25, 400, 0.16, 1, 100, 0.22); }
  swish(vol = 1) { this.noise(0.42, 900, 0.12 * vol, 1.4, 2600); this.tone(160, 0.3, 'sawtooth', 0.02 * vol, 90); }
  beep() { [0, 0.14, 0.28].forEach((d) => this.tone(2200, 0.06, 'square', 0.05, 1900, d)); }
  crunch() { this.noise(0.16, 2800, 0.16, 1.6, 600); this.tone(900, 0.08, 'square', 0.05, 200); this.noise(0.25, 5200, 0.04, 3, 3000, 0.06); }
  quake() { this.noise(0.7, 160, 0.22, 0.6, 50); this.tone(38, 0.7, 'sine', 0.2, 26); }
  /** v13: lluvia continua (ruido filtrado en bucle; amt 0..1). */
  rainLevel(amt) {
    if (!this.ctx) return;
    if (!this._rain && amt > 0.01) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(hp); hp.connect(g); g.connect(this.master); src.start();
      this._rain = { src, g };
    }
    if (this._rain) this._rain.g.gain.setTargetAtTime(this.enabled ? amt * 0.16 : 0, this.t, 0.4);
  }
  thunder() { this.noise(2.6, 90, 0.2, 0.5, 40); this.noise(0.9, 400, 0.1, 0.7, 120, 0.1); this.tone(38, 2.2, 'sine', 0.12, 28); }
  /** Muros que se mueven: piedra que rechina a lo lejos. */
  grind() { this.noise(3.2, 160, 0.16, 0.9, 60); this.tone(55, 3, 'sawtooth', 0.05, 40); this.noise(1.2, 900, 0.05, 2, 300, 0.6); }
  coin() { this.tone(1320, 0.07, 'triangle', 0.1); this.tone(1760, 0.1, 'triangle', 0.08, null, 0.05); }
  clang() { this.tone(190, 0.7, 'square', 0.08, 95); this.noise(0.55, 2400, 0.15, 2, 600); }
}
