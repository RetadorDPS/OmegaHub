// Maze Runner · Experiencia estilizada — sonido sintetizado (WebAudio, sin archivos).
// Golpes, pasos de criaturas, avisos de ataque, cofres, puertas y un fondo de viento con
// grillos de noche y crepitar junto al fuego. Todo se genera en el navegador.
const { random, min, max } = Math;

export function sonido() {
  let ctx = null,
    master = null,
    noiseBuf = null,
    wind = null,
    fireG = null,
    on = true;
  const last = new Map();
  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
    // Viento de fondo: ruido filtrado y modulado muy despacio.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    wind = ctx.createGain();
    wind.gain.value = 0.035;
    src.connect(f).connect(wind).connect(master);
    src.start();
    const lfo = ctx.createOscillator(),
      lg = ctx.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 160;
    lfo.connect(lg).connect(f.frequency);
    lfo.start();
    // Crepitar del fuego: ráfagas de ruido agudo con un volumen que sube cerca de la hogata.
    fireG = ctx.createGain();
    fireG.gain.value = 0;
    fireG.connect(master);
    return ctx;
  }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(freq, dur = 0.2, type = 'sine', vol = 0.2, slide = 0, delay = 0, dest = master) {
    const t = ctx.currentTime + delay,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(max(20, freq * slide), t + dur);
    env(g, t, 0.006, vol, dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(dur = 0.15, freq = 1200, q = 1, vol = 0.2, type = 'bandpass', delay = 0, slide = 0, dest = master) {
    const t = ctx.currentTime + delay,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noiseBuf;
    s.playbackRate.value = 0.8 + random() * 0.4;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(max(40, freq * slide), t + dur);
    f.Q.value = q;
    env(g, t, 0.004, vol, dur);
    s.connect(f).connect(g).connect(dest);
    s.start(t, random() * 1.2);
    s.stop(t + dur + 0.05);
  }
  const BIG = new Set(['oso', 'centinela', 'coloso', 'urd', 'nhal', 'ossia', 'veyra', 'verraco', 'griever', 'jabali']);
  const play = {
    swing: () => noise(0.16, 1800, 0.8, 0.12, 'bandpass', 0, 0.35),
    whiff: () => noise(0.1, 900, 0.6, 0.05),
    hit: (k) => (k === 'dummy' ? (noise(0.08, 500, 1, 0.22), tone(140, 0.1, 'triangle', 0.08)) : (noise(0.09, 700, 1.2, 0.3), tone(110, 0.14, 'sine', 0.3, 0.6))),
    wall: () => (tone(1800, 0.07, 'square', 0.04, 0.5), noise(0.05, 4000, 2, 0.12)),
    block: () => (tone(1300, 0.18, 'triangle', 0.12, 0.92), tone(2600, 0.1, 'sine', 0.05)),
    hurt: () => (noise(0.12, 400, 1, 0.3), tone(180, 0.18, 'sawtooth', 0.06, 0.6)),
    roll: () => noise(0.25, 600, 0.6, 0.12, 'bandpass', 0, 0.4),
    jump: () => noise(0.1, 500, 0.8, 0.06),
    land: () => (noise(0.08, 260, 1, 0.16), tone(70, 0.1, 'sine', 0.12)),
    climb: () => (noise(0.12, 380, 0.8, 0.1), noise(0.1, 520, 0.8, 0.08, 'bandpass', 0.18)),
    chest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09, 1, i * 0.08)),
    door: (k) => (k === 'tapiz' ? noise(0.6, 900, 0.5, 0.08) : (tone(55, 1.4, 'sawtooth', 0.12, 0.7), noise(1.2, 160, 0.7, 0.25))),
    level: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, 1, i * 0.11)),
    boss: () => (tone(73, 1.8, 'sawtooth', 0.12, 0.9), tone(110, 1.6, 'triangle', 0.08, 0.95, 0.2)),
    warn: (k) => (BIG.has(k) ? tone(90, 0.45, 'sawtooth', 0.09, 1.4) : tone(320, 0.18, 'triangle', 0.05, 1.5)),
    strike: (k) => (BIG.has(k) ? (noise(0.3, 180, 0.8, 0.35), tone(48, 0.4, 'sine', 0.3, 0.6)) : noise(0.08, 1100, 1, 0.12)),
    death: (k) => (k === 'player' ? tone(220, 1.2, 'sine', 0.15, 0.4) : (noise(0.35, 300, 0.7, 0.15, 'lowpass'), tone(150, 0.4, 'triangle', 0.08, 0.5))),
    wake: (k) => tone(BIG.has(k) ? 120 : 420, 0.25, 'triangle', 0.06, 0.7),
    gather: () => (noise(0.12, 2400, 1, 0.08), tone(880, 0.12, 'sine', 0.05)),
    drink: () => [0, 0.12, 0.24].forEach((d) => tone(420 + random() * 80, 0.08, 'sine', 0.06, 1.3, d)),
    cast: () => (tone(660, 0.35, 'sine', 0.08, 2), noise(0.3, 3000, 4, 0.05)),
    draw: () => noise(0.35, 1400, 3, 0.04, 'bandpass', 0, 1.6),
    skill: () => (tone(523, 0.6, 'triangle', 0.1, 1.5), noise(0.4, 2400, 1, 0.08, 'bandpass', 0.05, 0.4)),
    pickup: () => tone(880, 0.1, 'triangle', 0.07),
    ui: () => tone(660, 0.05, 'triangle', 0.04),
    buy: () => (tone(988, 0.08, 'triangle', 0.06), tone(1318, 0.12, 'triangle', 0.05, 1, 0.07)),
  };
  function fire(dist) {
    if (!ctx || !fireG) return;
    const g = dist < 9 ? 0.12 * (1 - dist / 9) : 0;
    fireG.gain.setTargetAtTime(g, ctx.currentTime, 0.4);
    if (g > 0.01 && random() < 0.25) noise(0.03 + random() * 0.05, 2500 + random() * 2500, 2, 0.6 * g * 4, 'bandpass', random() * 0.1, 0, fireG);
  }
  function crickets(night, open) {
    if (!ctx || !night || random() > 0.05 * open) return;
    const f = 4200 + random() * 600;
    for (let i = 0; i < 3; i++) tone(f, 0.03, 'sine', 0.012, 1, i * 0.06);
  }
  return {
    init,
    play(k, a) {
      if (!on || !init() || !play[k]) return;
      if (ctx.state === 'suspended') ctx.resume();
      // Sin repeticiones apiladas en el mismo instante.
      const now = ctx.currentTime;
      if (now - (last.get(k) || -1) < 0.045) return;
      last.set(k, now);
      try {
        play[k](a);
      } catch (e) {
        /* un fallo de audio nunca detiene el juego */
      }
    },
    ambient(fireDist, night, open) {
      if (!ctx || !on) return;
      fire(fireDist);
      crickets(night, open);
      wind?.gain.setTargetAtTime(0.02 + 0.03 * open, ctx.currentTime, 1);
    },
    set on(v) {
      on = v;
      if (master) master.gain.value = v ? 0.55 : 0;
    },
    get on() {
      return on;
    },
  };
}
