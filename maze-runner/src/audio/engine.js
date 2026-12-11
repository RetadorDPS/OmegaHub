/* =============================================================
   Maze Runner — Motor de audio (Misión 1)

   WebAudio puro, sin dependencias:
   - Contexto creado tras un gesto del jugador (política de autoplay) y
     reanudado en el primer toque si el navegador lo suspende.
   - Buses: master → compresor → salida; debajo music / amb / sfx / ui y,
     colgando de ellos, las categorías del catálogo (jugador, criaturas,
     combate, NPC, arquitectura, naturaleza, eventos).
   - Voces 3D con PannerNode (atenuación inversa por distancia, orientación
     del oyente = cámara), oclusión por muros (paso bajo + atenuación con
     línea de visión del laberinto) y envío a reverberación.
   - Reverberación por zona acústica con respuestas al impulso generadas
     (sin archivos): Área abierta, corredor de piedra (con eco), túneles,
     sala segura. Dos convolvers que se funden al cambiar de zona.
   - Polifonía controlada: tope global y por ID, prioridades, robo de la
     voz menos importante, descarte por distancia y por volumen audible.
   - Variaciones de tono y volumen, separación mínima entre disparos.
   - Carga progresiva por lotes, caché con presupuesto de memoria (LRU) y
     liberación de lo que no suena; pausa/reanudación al cambiar de pestaña.
   ============================================================= */

import { SOUNDS, CATS, BEDS } from './catalog.js';

const AUDIO_DECODE_RATE = 32000;
const AUDIO_BASE = 'audio/';
const REV_ZONES = {
  //            decay(s) wet   eco(s) fb    tono
  open: { decay: 1.1, wet: 0.10, echo: 0, fb: 0, lp: 7000 },
  corridor: { decay: 2.2, wet: 0.24, echo: 0.11, fb: 0.28, lp: 5200 },
  tunnel: { decay: 3.0, wet: 0.36, echo: 0.07, fb: 0.35, lp: 3800 },
  safe: { decay: 1.4, wet: 0.2, echo: 0, fb: 0, lp: 4500 },
};

const engClamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const engRnd = (a, b) => a + Math.random() * (b - a);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.manifest = null;
    this.buffers = new Map();     // ruta → {buf, bytes, last, loading}
    this.queue = [];
    this.inflight = 0;
    this.voices = [];             // voces de un disparo vivas
    this.loops = new Set();       // bucles vivos (camas, fuegos…)
    this.mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    // M4.3: menos voces simultáneas en el móvil (el hilo de audio no se ahoga)
    this.maxVoices = this.mobile ? 16 : 36;
    this.maxCreature = this.mobile ? 6 : 12;   // M6C: voces de criatura a la vez
    this.memBudget = (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') ? 40 : 90) * 1e6;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.9, amb: 0.8, ui: 0.7 };
    this.muted = false;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0, floor: 0 };
    this.world = null;            // para oclusión: {hasLineOfSight(floor,x0,y0,x1,y1)}
    this.lastPlay = new Map();
    this.zone = 'open';
    this.stats = { played: 0, culled: 0, stolen: 0, occluded: 0, missing: 0 };
    this.paused = false;
  }

  /* ------------------------------------------------ arranque */

  /** Llamar desde un gesto del usuario (botón Jugar, primer toque). */
  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // M4.3: en el móvil un búfer algo mayor ('balanced') evita los cortes
    // cuando el teléfono va cargado; en escritorio, latencia mínima
    try { this.ctx = new AC({ latencyHint: this.mobile ? 'balanced' : 'interactive' }); } catch (e) { this.ctx = new AC(); }
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 10; this.comp.ratio.value = 3.5;
    this.comp.attack.value = 0.004; this.comp.release.value = 0.25;
    this.master = c.createGain();
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.groups = {};
    for (const g of ['music', 'amb', 'sfx', 'ui']) { const n = c.createGain(); n.connect(this.master); this.groups[g] = n; }
    // la música se agacha cuando suena algo importante
    this.duck = c.createGain(); this.duck.connect(this.groups.music);
    this.cats = {};
    for (const [cat, grp] of Object.entries(CATS)) {
      const n = c.createGain();
      n.connect(cat === 'music' ? this.duck : this.groups[grp]);
      this.cats[cat] = n;
    }
    // reverberación (2 convolvers para fundir zonas) + eco de corredor
    this.revIn = c.createGain();
    this.revA = c.createConvolver(); this.revB = c.createConvolver();
    this.revGA = c.createGain(); this.revGB = c.createGain(); this.revGB.gain.value = 0;
    this.revLP = c.createBiquadFilter(); this.revLP.type = 'lowpass'; this.revLP.frequency.value = 6000;
    this.revIn.connect(this.revLP);
    // sólo el convolver activo recibe señal (el otro se desconecta tras el fundido)
    this.revLP.connect(this.revA); this._revConn = { A: true, B: false };
    this.revA.connect(this.revGA); this.revB.connect(this.revGB);
    this.revOut = c.createGain(); this.revOut.gain.value = 1;
    this.revGA.connect(this.revOut); this.revGB.connect(this.revOut);
    this.revOut.connect(this.groups.sfx);
    this.echo = c.createDelay(1); this.echoFb = c.createGain(); this.echoLP = c.createBiquadFilter();
    this.echoLP.type = 'lowpass'; this.echoLP.frequency.value = 2400;
    this.echoOut = c.createGain(); this.echoOut.gain.value = 0;
    this.revIn.connect(this.echo); this.echo.connect(this.echoLP); this.echoLP.connect(this.echoFb); this.echoFb.connect(this.echo);
    this.echoLP.connect(this.echoOut); this.echoOut.connect(this.groups.sfx);
    this.revActive = 'A';
    this._irCache = {};
    this.setZone('open', true);
    this.applyVolumes(true);
    // ruido de reserva para los sonidos procedurales que quedan
    const n = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, n, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // iOS / Android: reanudar en el primer gesto; pausa con la pestaña oculta
    const kick = () => this.resume();
    ['pointerdown', 'touchend', 'keydown'].forEach((e) => window.addEventListener(e, kick, { passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspend('hidden'); else if (!this.paused) this.resume();
    });
    this.ready = true;
    this.loadManifest();
  }

  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') this.ctx.resume().catch(() => {});
    this.onResume?.();
  }

  suspend(why) {
    if (!this.ctx) return;
    this.onSuspend?.(why);
    if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  async loadManifest() {
    try {
      const r = await fetch(AUDIO_BASE + 'manifest.json');
      this.manifest = await r.json();
    } catch (e) { console.warn('audio: sin manifiesto', e); this.manifest = {}; }
    // índice prefijo → archivos
    this.groupsIdx = {};
    for (const k of Object.keys(this.manifest)) {
      const name = k.split('/')[1];
      const m = name.match(/^(.*)_(\d+)$/);
      const pre = k.split('/')[0] + '/' + (m ? m[1] : name);
      (this.groupsIdx[pre] ||= []).push(k);
      if (m) (this.groupsIdx[k] ||= []).push(k);
    }
    this.preload('core');
    setTimeout(() => this.preload('combat'), 300);
    setTimeout(() => this.preload('creatures'), 900);
    setTimeout(() => this.preload('world'), 1600);
    setTimeout(() => this.preload('camp'), 2200);
    this.onManifest?.();
  }

  /** Archivos de un ID del catálogo (todas sus variantes). */
  files(id) {
    const s = SOUNDS[id];
    if (!s || !this.groupsIdx) return [];
    return this.groupsIdx['sfx/' + s.prefix] || [];
  }

  preload(lot) {
    if (!this.groupsIdx) return;
    for (const [id, s] of Object.entries(SOUNDS)) if (s.load === lot) for (const f of this.files(id)) this.request(f);
    // las camas de ambiente se cargan cuando suenan (loop → _startLoop)
  }

  request(key, front = false) {
    const e = this.buffers.get(key);
    if (e) { e.last = this.t; return e.buf; }
    if (!this.manifest || !this.manifest[key]) return null;
    this.buffers.set(key, { buf: null, bytes: 0, last: this.t, loading: true });
    if (front) this.queue.unshift(key); else this.queue.push(key);
    this._pump();
    return null;
  }

  _pump() {
    while (this.inflight < 4 && this.queue.length) {
      const key = this.queue.shift();
      this.inflight++;
      fetch(AUDIO_BASE + key + '.mp3')
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((ok, ko) => { const p = this._decoder().decodeAudioData(ab, ok, ko); if (p && p.catch) p.catch(ko); }))
        .then((buf) => {
          const e = this.buffers.get(key) || {};
          e.buf = buf; e.loading = false; e.bytes = buf.length * buf.numberOfChannels * 4; e.last = this.t;
          this.buffers.set(key, e);
          this._evict();
        })
        .catch((err) => { this.buffers.delete(key); this.stats.missing++; console.warn('audio:', key, err?.message || err); })
        .finally(() => { this.inflight--; this._pump(); });
    }
  }

  /** Decodificador a 32 kHz: los MP3 del banco (64 kbps) no tienen contenido
      por encima de 16 kHz (medido: <0,2 % de energía), así que se guardan a
      32 kHz sin pérdida audible y ocupan un tercio menos que a 48 kHz. */
  _decoder() {
    if (this._dec === undefined) {
      try { this._dec = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, AUDIO_DECODE_RATE); } catch (e) { this._dec = null; }
    }
    return this._dec || this.ctx;
  }

  /** Libera los búferes menos usados si se pasa del presupuesto de memoria.
      Primero los de ambiente/mundo; los del núcleo, combate y criaturas
      (los que avisan de peligro) son los últimos en salir. */
  _evict() {
    let tot = 0;
    for (const e of this.buffers.values()) tot += e.bytes;
    if (tot <= this.memBudget) return;
    const busy = new Set();
    for (const v of this.voices) busy.add(v.key);
    for (const l of this.loops) busy.add(l.key);
    const keep = this._pinned || (this._pinned = this._pinnedKeys());
    const rank = (k, e) => e.last + (keep.has(k) ? 1e6 : 0);
    const list = [...this.buffers.entries()].filter(([k, e]) => e.buf && !busy.has(k)).sort((a, b) => rank(...a) - rank(...b));
    for (const [k, e] of list) {
      if (tot <= this.memBudget * 0.8) break;
      tot -= e.bytes; this.buffers.delete(k);
    }
  }

  _pinnedKeys() {
    const set = new Set();
    for (const [id, s] of Object.entries(SOUNDS)) if (s.load === 'core' || s.load === 'combat' || s.load === 'creatures') for (const f of this.files(id)) set.add(f);
    return set;
  }

  memoryUsed() { let t = 0; for (const e of this.buffers.values()) t += e.bytes; return t; }

  /* ------------------------------------------------ volúmenes y zonas */

  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes(); }
  setMuted(m) { this.muted = m; this.applyVolumes(); }

  applyVolumes(now) {
    if (!this.ctx) return;
    const t = this.t, k = now ? 0.001 : 0.08;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, k);
    this.groups.music.gain.setTargetAtTime(this.vol.music, t, k);
    this.groups.amb.gain.setTargetAtTime(this.vol.amb * (this.paused ? 0 : 1), t, k);
    this.groups.sfx.gain.setTargetAtTime(this.vol.sfx * (this.paused ? 0 : 1), t, k);
    this.groups.ui.gain.setTargetAtTime(this.vol.ui, t, k);
  }

  /** Pausa del juego (menú): el mundo calla, la música baja. */
  setPaused(p) {
    this.paused = !!p;
    this.applyVolumes();
    if (this.ctx) this.duck.gain.setTargetAtTime(p ? 0.45 : 1, this.t, 0.3);
  }

  /** Agacha la música (y el ambiente) un momento para que se oiga algo. */
  duckMusic(amount = 0.45, hold = 1.2) {
    if (!this.ctx) return;
    const g = this.duck.gain, t = this.t;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(this.paused ? 0.45 : amount, t, 0.05);
    g.setTargetAtTime(this.paused ? 0.45 : 1, t + hold, 0.9);
  }

  _ir(zone) {
    if (this._irCache[zone]) return this._irCache[zone];
    const Z = REV_ZONES[zone], c = this.ctx, sr = c.sampleRate;
    // M4.3: en el móvil, respuesta mono y más corta: la convolución cuesta
    // proporcional a su longitud × canales (≈ 4 veces menos)
    const decay = this.mobile ? Math.min(1.5, Z.decay * 0.6) : Z.decay;
    const len = Math.floor(sr * decay), nch = this.mobile ? 1 : 2;
    const b = c.createBuffer(nch, len, sr);
    for (let ch = 0; ch < nch; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      const a = Math.exp(-2 * Math.PI * Z.lp / sr);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        // primeras reflexiones de muros cercanos + cola difusa
        const er = (i < sr * 0.08 && Math.random() < 0.004) ? (Math.random() * 2 - 1) * 2.5 : 0;
        lp = a * lp + (1 - a) * (Math.random() * 2 - 1);
        d[i] = (lp * 1.6 + er) * Math.pow(1 - t / decay, 2.2) * Math.exp(-t * 2.2 / decay);
      }
    }
    return (this._irCache[zone] = b);
  }

  /** Zona acústica: open | corridor | tunnel | safe. */
  setZone(zone, now = false) {
    if (!this.ctx || !REV_ZONES[zone]) return;
    if (zone === this.zone && !now) return;
    this.zone = zone;
    const Z = REV_ZONES[zone], t = this.t, tc = now ? 0.001 : 0.6;
    const useB = this.revActive === 'A';
    const conv = useB ? this.revB : this.revA, gIn = useB ? this.revGB : this.revGA, gOut = useB ? this.revGA : this.revGB;
    conv.buffer = this._ir(zone);
    const inK = useB ? 'B' : 'A', outK = useB ? 'A' : 'B';
    if (!this._revConn[inK]) { this.revLP.connect(conv); this._revConn[inK] = true; }
    gIn.gain.setTargetAtTime(1, t, tc); gOut.gain.setTargetAtTime(0, t, tc);
    this.revActive = inK;
    // cuando la cola del anterior se ha apagado, deja de calcularse
    clearTimeout(this._revOffT);
    this._revOffT = setTimeout(() => {
      if (this.revActive === inK && this._revConn[outK]) {
        try { this.revLP.disconnect(outK === 'A' ? this.revA : this.revB); } catch (e) { /* ya estaba */ }
        this._revConn[outK] = false;
      }
    }, (tc * 6 + 3.2) * 1000);
    this.revOut.gain.setTargetAtTime(Z.wet * 4, t, tc);
    this.echo.delayTime.setTargetAtTime(Math.max(0.02, Z.echo || 0.05), t, tc);
    this.echoFb.gain.setTargetAtTime(Z.fb, t, tc);
    this.echoOut.gain.setTargetAtTime(Z.echo ? 0.22 : 0, t, tc);
    this.revLP.frequency.setTargetAtTime(Z.lp, t, tc);
  }

  /* ------------------------------------------------ oyente */

  /** x,y = plano del laberinto; z = altura; yaw = hacia dónde mira la cámara. */
  setListener(x, y, z, yaw, floor = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(yaw)) return;   // posición rota: no tumba el bucle
    const L = this.listener;
    L.x = x; L.y = y; L.z = z; L.yaw = yaw; L.floor = floor;
    if (!this.ctx) return;
    const l = this.ctx.listener, fx = Math.cos(yaw), fz = Math.sin(yaw), t = this.t;
    if (l.positionX) {
      l.positionX.setTargetAtTime(x, t, 0.02); l.positionY.setTargetAtTime(z, t, 0.02); l.positionZ.setTargetAtTime(y, t, 0.02);
      l.forwardX.setTargetAtTime(fx, t, 0.02); l.forwardY.setTargetAtTime(0, t, 0.02); l.forwardZ.setTargetAtTime(fz, t, 0.02);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(x, z, y);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  /** 0 = libre, 1 = detrás de muros, 2 = en otro piso. */
  occlusion(x, y, floor) {
    const L = this.listener;
    if (floor !== undefined && floor !== L.floor) return 2;
    if (!this.world) return 0;
    const d = Math.hypot(x - L.x, y - L.y);
    if (d < 2.5) return 0;
    return this.world.hasLineOfSight(L.floor, L.x, L.y, x, y, Math.min(d + 1, 400)) ? 0 : 1;
  }

  /* ------------------------------------------------ reproducción */

  /**
   * Dispara un sonido del catálogo.
   * o: {x, y, z, floor} posición (sin x → sonido «en la cabeza» del jugador)
   *    vol, rate, pitch (semitonos extra), delay, variant, wet, noOcc
   * Devuelve la voz o null si se descartó (distancia, cupo, sin cargar).
   */
  play(id, o = {}) {
    if (!this.ctx || this.muted) return null;
    const S = SOUNDS[id];
    if (!S) return null;
    const files = this.files(id);
    if (!files.length) { this.stats.missing++; return null; }
    const now = performance.now();
    if (S.cd) {
      const lp = this.lastPlay.get(id) || 0;
      if (now - lp < S.cd) return null;
    }
    // distancia y oclusión antes de gastar una voz
    const spatial = o.x !== undefined;
    let dist = 0, occ = 0;
    if (spatial) {
      const L = this.listener;
      dist = Math.hypot(o.x - L.x, o.y - L.y, (o.z || 1.2) - L.z);
      const far = o.far || S.far;
      if (dist > far) { this.stats.culled++; return null; }
      occ = o.noOcc ? 0 : this.occlusion(o.x, o.y, o.floor);
    }
    const ref = o.ref || S.ref;
    const audible = (o.vol ?? 1) * S.vol * (spatial ? ref / Math.max(ref, dist) : 1) * (occ ? 0.45 : 1);
    if (audible < 0.012) { this.stats.culled++; return null; }
    // variante (evita repetir la última)
    let key;
    if (o.variant !== undefined) key = files[o.variant % files.length];
    else {
      const lastK = this.lastPlay.get(id + '#');
      const pool = files.length > 2 ? files.filter((f) => f !== lastK) : files;
      key = pool[(Math.random() * pool.length) | 0];
    }
    const buf = this.request(key, true);
    if (!buf) { this.stats.missing++; return null; }
    // cupo de voces
    const pri = S.pri + audible * 0.5;
    const same = this.voices.filter((v) => v.id === id);
    if (same.length >= S.max) this._stop(same.reduce((a, b) => (a.start < b.start ? a : b)));
    // M6C (§28): con muchas criaturas cerca, cupo propio de voces de criatura (las más
    // flojas y lejanas ceden): una manada no tapa tus pasos ni el resto del mundo
    if (id.startsWith('cr.')) {
      const crv = this.voices.filter((v) => v.id.startsWith('cr.'));
      if (crv.length >= this.maxCreature) {
        const low = crv.reduce((a, b) => (a.pri < b.pri || (a.pri === b.pri && a.start < b.start) ? a : b));
        if (low.pri > pri) { this.stats.culled++; this.stats.crCulled = (this.stats.crCulled || 0) + 1; return null; }
        this._stop(low); this.stats.stolen++;
      }
    }
    if (this.voices.length >= this.maxVoices) {
      const victim = this.voices.reduce((a, b) => (a.pri < b.pri || (a.pri === b.pri && a.start < b.start) ? a : b));
      if (victim.pri > pri) { this.stats.culled++; return null; }
      this._stop(victim); this.stats.stolen++;
    }
    this.lastPlay.set(id, now); this.lastPlay.set(id + '#', key);
    const c = this.ctx, t = this.t + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = buf;
    const st = (o.pitch || 0) + (S.pr ? engRnd(-S.pr, S.pr) : 0);
    src.playbackRate.value = (o.rate || 1) * Math.pow(2, st / 12);
    const g = c.createGain();
    g.gain.value = engClamp((o.vol ?? 1) * S.vol * (1 + engRnd(-S.vr, S.vr)), 0, 2);
    let node = src;
    let lp = null;
    if (occ) {
      lp = c.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.value = occ === 2 ? 380 : 900; lp.Q.value = 0.4;
      g.gain.value *= occ === 2 ? 0.35 : 0.55;
      node.connect(lp); node = lp;
      this.stats.occluded++;
    }
    node.connect(g);
    let out = g, pan = null;
    if (spatial) {
      pan = c.createPanner();
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse';
      pan.refDistance = ref; pan.maxDistance = 10000; pan.rolloffFactor = o.rolloff || 1;
      if (pan.positionX) { pan.positionX.value = o.x; pan.positionY.value = o.z ?? 1.2; pan.positionZ.value = o.y; }
      else pan.setPosition(o.x, o.z ?? 1.2, o.y);
      g.connect(pan); out = pan;
    }
    out.connect(this.cats[S.cat] || this.groups.sfx);
    // envío a reverberación: más húmedo cuanto más lejos u ocluido
    const wet = o.wet ?? engClamp(0.18 + (spatial ? dist / 60 : 0) + (occ ? 0.25 : 0), 0, 0.85);
    let send = null;
    if (wet > 0.02 && S.cat !== 'ui') { send = c.createGain(); send.gain.value = wet; out.connect(send); send.connect(this.revIn); }
    src.start(t);
    const v = { id, key, src, g, pan, lp, send, start: t, pri, cat: S.cat };
    src.onended = () => this._release(v);
    this.voices.push(v);
    this.stats.played++;
    return v;
  }

  _release(v) {
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
    try { v.src.disconnect(); v.g.disconnect(); v.pan?.disconnect(); v.lp?.disconnect(); v.send?.disconnect(); } catch (e) { /* */ }
  }

  _stop(v, fade = 0.04) {
    try {
      v.g.gain.setTargetAtTime(0, this.t, fade / 3);
      v.src.stop(this.t + fade);
    } catch (e) { /* */ }
    this._release(v);
  }

  stopAll(cat) { for (const v of [...this.voices]) if (!cat || v.cat === cat) this._stop(v, 0.15); }

  /* ------------------------------------------------ bucles (camas) */

  /**
   * Bucle continuo (ambiente, fuego, respiración). Devuelve un manejador con
   * setGain(g, segundos), setPos(x,y), stop(). El archivo trae relleno
   * (manifest.pad) que se recorta para que el bucle no tenga corte.
   */
  loop(name, o = {}) {
    const B = BEDS[name];
    if (!this.ctx || !B) return null;
    const key = B.file;
    const h = { name, key, gain: 0, target: o.gain ?? 0, node: null, src: null, pan: null, lp: null, x: o.x, y: o.y, occ: 0, alive: true };
    h.out = this.ctx.createGain(); h.out.gain.value = 0;
    h.lpf = this.ctx.createBiquadFilter(); h.lpf.type = 'lowpass'; h.lpf.frequency.value = 20000;
    h.lpf.connect(h.out);
    let dest = this.cats[B.cat] || this.groups.amb;
    if (B.spatial) {
      h.pan = this.ctx.createPanner(); h.pan.panningModel = 'equalpower'; h.pan.distanceModel = 'inverse';
      h.pan.refDistance = B.ref || 4; h.pan.rolloffFactor = 1;
      h.out.connect(h.pan); h.pan.connect(dest);
      h.far = B.far || 60;
      const s = this.ctx.createGain(); s.gain.value = 0.25; h.pan.connect(s); s.connect(this.revIn); h.send = s;
    } else h.out.connect(dest);
    h.setGain = (g, sec = 1.5) => { h.target = g; h.zeroSince = g > 0.001 ? 0 : (h.zeroSince || performance.now()); if (h.out) h.out.gain.setTargetAtTime(g, this.t, Math.max(0.01, sec / 3)); if (g > 0.001) this._startLoop(h); };
    h.setPos = (x, y) => { h.x = x; h.y = y; if (h.pan) { if (h.pan.positionX) { h.pan.positionX.value = x; h.pan.positionY.value = 1; h.pan.positionZ.value = y; } else h.pan.setPosition(x, 1, y); } };
    h.setRate = (r) => { if (h.src) h.src.playbackRate.setTargetAtTime(r, this.t, 0.3); h.rate = r; };
    h.setMuffle = (f) => { h.lpf.frequency.setTargetAtTime(f, this.t, 0.25); };
    h.stop = (sec = 1) => { h.alive = false; h.out.gain.setTargetAtTime(0, this.t, sec / 3); setTimeout(() => { try { h.src?.stop(); } catch (e) { /* */ } this.loops.delete(h); try { h.out.disconnect(); h.pan?.disconnect(); h.send?.disconnect(); } catch (e) { /* */ } }, sec * 1000 + 100); };
    if (h.x !== undefined) h.setPos(h.x, h.y);
    this.loops.add(h);
    h.setGain(h.target, o.fade ?? 2);
    return h;
  }

  _startLoop(h) {
    if (h.src || !h.alive) return;
    const buf = this.request(h.key, true);
    if (!buf) { clearTimeout(h._retry); h._retry = setTimeout(() => this._startLoop(h), 400); return; }
    const pad = (this.manifest[h.key] && this.manifest[h.key].pad) || 0;
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true;
    s.loopStart = pad; s.loopEnd = buf.duration - pad;
    if (h.rate) s.playbackRate.value = h.rate;
    s.connect(h.lpf);
    s.start(this.t, pad + Math.random() * Math.max(0, buf.duration - 2 * pad - 0.1));
    h.src = s;
  }

  /** Actualiza oclusión/descartes de los bucles con posición (≈4 veces/s). */
  updateLoops() {
    const now = performance.now();
    for (const h of this.loops) {
      // un bucle callado más de 20 s se detiene y suelta su búfer (vuelve
      // a arrancar solo si su ganancia sube)
      if (h.src && h.zeroSince && now - h.zeroSince > 20000) { try { h.src.stop(); } catch (e) { /* */ } h.src.disconnect(); h.src = null; }
      if (!h.pan || h.x === undefined) continue;
      const d = Math.hypot(h.x - this.listener.x, h.y - this.listener.y);
      const occ = d > (h.far || 60) ? 2 : this.occlusion(h.x, h.y);
      h.lpf.frequency.setTargetAtTime(occ === 2 ? 250 : occ ? 1100 : 18000, this.t, 0.3);
      h.out.gain.setTargetAtTime(d > (h.far || 60) * 1.3 ? 0 : h.target * (occ ? 0.55 : 1), this.t, 0.4);
    }
  }

  /* ------------------------------------------------ procedural (reserva) */

  tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0, cat = 'events') {
    if (!this.ctx || this.muted) return;
    const t0 = this.t + delay, c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.cats[cat] || this.groups.sfx);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  noise(dur, freq = 800, gain = 0.15, q = 1, sweepTo = null, delay = 0, cat = 'events') {
    if (!this.ctx || this.muted) return;
    const t0 = this.t + delay, c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.cats[cat] || this.groups.sfx);
    s.start(t0); s.stop(t0 + dur + 0.02);
  }
}
