/* =============================================================
   Maze Runner — M4.3 Cooperativo privado (2–3 jugadores)

   Modelo: cada móvil genera el MISMO laberinto a partir de la semilla de
   la sala. El ANFITRIÓN es la autoridad del mundo: Grievers (IA, vida,
   muertes), objetos del suelo, puertas, día/noche y el movimiento de los
   sectores. Los invitados mandan su propio corredor y piden al anfitrión
   lo que toca al mundo (recoger un objeto, golpear a un Griever).

   Red: un canal privado de Supabase Realtime por sala (src/coopnet.js).
     · estado del corredor: 1–10 Hz según actividad (adaptativo)
     · mundo del anfitrión: 2–8 Hz (más si hay Grievers cerca de alguien)
     · al entrar (también a media partida) el anfitrión manda el estado
       completo; después sólo cambios
   Los demás corredores se dibujan con 120 ms de retraso e interpolación
   entre paquetes (extrapolación corta si se pierde alguno).

   Sin migración de anfitrión: si el anfitrión se va, la partida de los
   demás queda en pausa hasta que vuelva.

   Datos locales sólo bajo `mazerunner.coop.*`: nunca se toca ninguna de
   las 3 ranuras de guardado individual.
   ============================================================= */

import { coopKey, rpc, CoopChannel } from './coopnet.js';
import { Griever, VARIANTS } from './entities.js';
import { MOVES, DODGE } from './combat.js';
import { snapshot } from './save.js';

export const CHARS = {
  rastreador: { name: 'Rastreador', color: '#f0b445', kind: 'player', look: {} },
  corredora: { name: 'Corredora', color: '#62c6ff', kind: 'player_f', look: {} },
  vigia: { name: 'Vigía', color: '#93dc6e', kind: 'player', look: { hairStyle: ['Hair_Buzzed'], hair: 0x15100c, skin: 0x6e4630 } },
  forjador: { name: 'Forjador', color: '#ff806e', kind: 'player', look: { hairStyle: ['Hair_Long', 'Hair_Beard'], hair: 0x8a4a22 } },
};
export const CHAR_IDS = Object.keys(CHARS);

const LS_SESSION = 'mazerunner.coop.session';
const LS_PREFS = 'mazerunner.coop.prefs';
const LS_OPS = 'mazerunner.coop.ops.';
const LS_SAVE = 'mazerunner.coop.save.';
const WEAPONS = ['fists', 'machete', 'spear', 'bow'];
const VAR_IDS = Object.keys(VARIANTS);
const ATK_KINDS = ['lunge', 'swipe', 'leap', 'slam', 'spit', 'bite', 'charge', 'spore'];   // M6B-1: las tres últimas, de las especies
const PHASES = ['wind', 'strike', 'recover'];
const POSTURES = [null, 'sleep', 'rest', 'feed', 'warn', 'stone', 'flee', 'stalk', 'hop', 'hide', 'freeze', 'hunt', 'curl'];   // M6C: helada por la luz, cazando a otra criatura, enroscada (herida)
const GIVE_ITEMS = ['medkit', 'food', 'battery'];
const INTERP_MS = 120;
// eventos que sólo puede mandar el anfitrión
// M6B-1: criaturas por mensaje (≈ 70 bytes cada una; tope de 6000 en coopnet.js)
const INIT_G = 40, CHUNK_G = 60;
const HOST_ONLY = new Set(['go', 'init', 'wi', 'w', 'xp', 'rs', 'tk', 'hurt', 'pz']);
const ANY = new Set(['p', 'hello', 'take', 'drop', 'hit', 'give', 'got', 'bye']);

const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const lsDel = (k) => { try { localStorage.removeItem(k); } catch { /* nada */ } };
const num = (v, lo, hi, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const r2 = (v) => Math.round(v * 100) / 100;
const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function coopPrefs() {
  let p = {};
  try { p = JSON.parse(lsGet(LS_PREFS) || '{}') || {}; } catch { p = {}; }
  return { name: p.name || '', character: CHARS[p.character] ? p.character : 'rastreador', muteMates: !!p.muteMates };
}
export function setCoopPrefs(o) { lsSet(LS_PREFS, JSON.stringify({ ...coopPrefs(), ...o })); }
export function savedSession() { try { return JSON.parse(lsGet(LS_SESSION) || 'null'); } catch { return null; } }

/** Lee `#sala=CODIGO-SECRETO` del enlace de invitación. */
export function inviteFromUrl(href = location.href) {
  const m = /[#&?]sala=([A-Z2-9]{6})-([0-9a-f]{32})/i.exec(href);
  return m ? { code: m[1].toUpperCase(), secret: m[2].toLowerCase() } : null;
}

const ERRORS = {
  room_full: 'La sala ya tiene 3 jugadores.',
  room_not_found: 'No existe esa sala o el enlace está mal copiado.',
  room_closed: 'Esa sala ya se cerró.',
  rate_limited: 'Demasiados intentos seguidos. Espera un minuto.',
  bad_key: 'Este dispositivo no tiene una llave válida; recarga la página.',
  host_only: 'Sólo el anfitrión puede hacer eso.',
};
export const coopError = (e) => ERRORS[String(e?.message || e)] || `No se pudo conectar (${String(e?.message || e).slice(0, 60)}). Revisa la conexión.`;

export class Coop {
  constructor(game) {
    this.game = game;
    this.key = null;
    this.room = null;          // { room_id, code, secret, topic, player_id, host_player, seed }
    this.ch = null;
    this.status = 'idle';      // idle · lobby · playing
    this.roster = [];          // de la base de datos
    this.online = {};          // presencia: id -> meta
    this.remotes = new Map();  // id -> { id, name, ch, buf[], body, last }
    this.pending = new Map();  // intercambios a la espera de confirmación
    this.rate = new Map();     // control de ritmo por remitente
    this.sendT = 0; this.worldT = 0; this.saveT = 0;
    this.hostAway = 0;
    this._snd = [];
    this.on = { change: null, toast: null };
    this.prefs = coopPrefs();
  }

  get me() { return this.room?.player_id || null; }
  get isHost() { return !!this.room && this.room.host_player === this.room.player_id; }
  get active() { return this.status === 'playing' && !!this.room; }
  get host() { return this.active && this.isHost; }
  get guest() { return this.active && !this.isHost; }
  inviteLink() {
    if (!this.room?.secret) return '';
    return `${location.origin}${location.pathname}#sala=${this.room.code}-${this.room.secret}`;
  }

  /* ------------------------------------------------ sala */

  async create(name, character, seed) {
    this.key = coopKey();
    const r = await rpc('coop_create_room', { p_key: this.key, p_name: name, p_character: character, p_seed: String(seed) });
    this._enter(r, r.secret);
    return r;
  }

  async join(code, secret, name, character) {
    this.key = coopKey();
    const r = await rpc('coop_join_room', { p_code: code, p_secret: secret, p_key: this.key, p_name: name, p_character: character });
    this._enter(r, secret);
    return r;
  }

  _enter(r, secret) {
    this.room = { room_id: r.room_id, code: r.code, secret, topic: r.topic, player_id: r.player_id, host_player: r.host_player, seed: r.seed, seat: r.seat };
    this.roster = r.players || [];
    this.roomState = r.state;
    lsSet(LS_SESSION, JSON.stringify({ ...this.room, at: Date.now() }));
    this.status = 'lobby';
    this._openChannel();
    clearInterval(this._hbI);
    this._hbI = setInterval(() => this.heartbeat(), 20000);
    this._changed();
  }

  _openChannel() {
    this.ch?.close();
    const ch = new CoopChannel(this.room.topic, this.room.player_id);
    this.ch = ch;
    ch.onStatus = (s, d) => {
      this.netStatus = s;
      if (s === 'error') this.lastError = d;
      // invitado: pide el estado completo (sirve también para entrar a media partida o reconectar)
      if (s === 'joined' && !this.isHost) this.ch.send('hello', { v: 1 });
      this._changed();
    };
    ch.onPresence = (pres) => {
      const prev = this.online;
      this.online = {};
      for (const [id, metas] of Object.entries(pres)) this.online[id] = metas?.[metas.length - 1] || {};
      for (const id of Object.keys(prev)) if (!this.online[id] && id !== this.me) this._left(id);
      for (const id of Object.keys(this.online)) if (!prev[id] && id !== this.me) this._joined(id);
      this._changed();
    };
    ch.onBroadcast = (ev, body, from) => this._recv(ev, body, from);
    this._track();
    ch.connect();
  }

  _track() {
    if (!this.ch) return;
    const meta = { n: this.myName || this.prefs.name || 'Corredor', c: this.myChar || this.prefs.character, h: this.isHost ? 1 : 0, s: this.room?.seat || 0 };
    this.ch.track(meta);
  }

  setIdentity(name, character) {
    this.myName = String(name || 'Corredor').slice(0, 16);
    this.myChar = CHARS[character] ? character : 'rastreador';
    setCoopPrefs({ name: this.myName, character: this.myChar });
    this._track();
  }

  async heartbeat() {
    if (!this.room) return;
    try {
      const r = await rpc('coop_heartbeat', { p_room: this.room.room_id, p_key: this.key });
      this.roster = r.players || this.roster;
      this.roomState = r.state;
      this.hostOnlineDb = !!r.host_online;
      this._changed();
    } catch (e) { this.lastError = String(e.message || e); }
    // medición del uso de Realtime (cada 3 latidos ≈ 1 min)
    this._hbN = (this._hbN || 0) + 1;
    if (this.ch && this._hbN % 3 === 0) {
      const u = this.ch.usage();
      rpc('coop_report_usage', { p_room: this.room.room_id, p_key: this.key, p_out: u.out, p_in: u.in, p_bytes: u.bytesOut + u.bytesIn, p_hz: r2(u.outHz) }).catch(() => {});
    }
  }

  async leave() {
    const room = this.room;
    if (this.active && this.isHost) this.saveLocal();
    this.ch?.send('bye', {});
    this.ch?.close(); this.ch = null; this._ready = false; this._initG = [];
    clearInterval(this._hbI);
    if (room) { try { await rpc('coop_leave', { p_room: room.room_id, p_key: this.key || coopKey() }); } catch { /* sin red: el servidor la libera a los 2 min */ } }
    lsDel(LS_SESSION);
    this.room = null; this.status = 'idle'; this.online = {}; this.roster = [];
    this.stopGame();
    this.remotes.clear();
    this._changed();
  }

  _changed() { try { this.on.change?.(this); } catch (e) { console.warn(e); } }

  /** Lista para la sala de espera: base de datos + quién está conectado. */
  players() {
    const list = this.roster.map((p) => ({ ...p, on: !!this.online[p.id] || p.id === this.me, host: p.id === this.room?.host_player, me: p.id === this.me }));
    for (const [id, m] of Object.entries(this.online)) if (!list.some((p) => p.id === id)) list.push({ id, name: m.n, character: m.c, seat: m.s, on: true, host: id === this.room?.host_player, me: id === this.me });
    for (const p of list) { const m = this.online[p.id]; if (m) { p.name = m.n || p.name; p.character = m.c || p.character; } }
    return list.sort((a, b) => (a.seat || 9) - (b.seat || 9));
  }

  /* ------------------------------------------------ inicio de partida */

  /** Anfitrión: empieza (o reanuda) la partida de la sala. */
  async startAsHost(opts) {
    if (!this.isHost) return;
    try { await rpc('coop_set_state', { p_room: this.room.room_id, p_key: this.key, p_state: 'playing' }); } catch (e) { this.lastError = String(e.message || e); }
    this.roomState = 'playing';
    const resume = this.loadLocal();
    const seed = resume?.seed ?? ((parseInt(this.room.seed, 10) >>> 0) || ((Math.random() * 4294967295) >>> 0));
    this.room.seed = String(seed);
    this.status = 'playing';
    await this.game.startRun({ ...opts, seedMode: 'manual', seed, resume: resume || undefined, coop: this });
    this._afterStart();
    this.ch?.send('go', { seed, df: this.game.difficulty });
    this._changed();
  }

  /** Invitado: entra con la semilla del anfitrión (también a media partida). */
  async startAsGuest(init, opts) {
    this._ready = false;
    this.status = 'playing';
    this._starting = false;
    const mine = this.loadLocal();
    const resume = mine && mine.seed === init.seed ? mine : null;
    await this.game.startRun({ ...opts, seedMode: 'manual', seed: init.seed, difficulty: init.df, resume: resume || undefined, coop: this });
    this._afterStart();
    this._applyInit(init);
    this._changed();
  }

  _afterStart() {
    const g = this.game;
    g.items.forEach((it, i) => { if (it.cid == null) it.cid = i; });
    this._itemsById = new Map(g.items.filter((it) => it.cid != null).map((it) => [it.cid, it]));
    g.skipIntro?.(true);
    // el anfitrión manda también los sonidos de las criaturas (sin repetirlos)
    if (this.isHost && !this._sndHooked) {
      this._sndHooked = true;
      const orig = g.audio.creature.bind(g.audio);
      g.audio.creature = (gr, ev, vol = 1) => { orig(gr, ev, vol); if (this.host && gr && Number.isInteger(gr.id) && this._snd.length < 16) this._snd.push([gr.id, ev]); };
    }
    // golpes del invitado: los decide el anfitrión
    if (!this.isHost && !this._dmgHooked) {
      this._dmgHooked = true;
      const c = g.combat, orig = c.damageGriever.bind(c);
      c.damageGriever = (gr, dmg, stagger, knock = 1) => (this.guest ? this.guestHit(gr, dmg, stagger, knock) : orig(gr, dmg, stagger, knock));
    }
  }

  stopGame() {
    if (this.status === 'playing') this.status = this.room ? 'lobby' : 'idle';
    for (const r of this.remotes.values()) r.gone = true;
  }

  /* ------------------------------------------------ guardado propio del cooperativo */

  /** force (E2): guardar también en la pantalla de muerte, para que las
      pérdidas de la muerte queden escritas en el mismo instante. */
  saveLocal(force = false) {
    const g = this.game;
    if (!this.room || !g.player || !g.world || !(force || g.state === 'play' || g.state === 'paused')) return false;
    try {
      const s = snapshot(g, 'coop');
      s.coopRoom = this.room.room_id;
      return lsSet(LS_SAVE + this.room.room_id, JSON.stringify(s));
    } catch { return false; }
  }

  /** E2 · Pesadilla en cooperativo: el corredor de este dispositivo murió;
      su guardado local de la sala desaparece (las ranuras no se tocan). */
  dropLocal() {
    if (this.room) lsDel(LS_SAVE + this.room.room_id);
  }

  loadLocal() {
    if (!this.room) return null;
    try { const d = JSON.parse(lsGet(LS_SAVE + this.room.room_id) || 'null'); return d && d.coopRoom === this.room.room_id ? d : null; } catch { return null; }
  }

  /* ------------------------------------------------ recepción */

  _recv(ev, b, from) {
    if (!ANY.has(ev) && !HOST_ONLY.has(ev)) return;
    if (HOST_ONLY.has(ev) && from !== this.room?.host_player) return;   // nadie más manda el mundo
    // ritmo: más de 30 mensajes/s de alguien = se ignoran (cliente roto o abuso)
    const now = performance.now();
    let rt = this.rate.get(from);
    if (!rt || now - rt.t > 1000) { rt = { t: now, n: 0 }; this.rate.set(from, rt); }
    if (++rt.n > 30) return;
    const g = this.game;
    switch (ev) {
      case 'p': this._remoteState(from, b); break;
      case 'hello': if (this.host) this._sendInit(); break;
      case 'go': if (!this.isHost && this.status !== 'playing') this.ch.send('hello', {}); break;
      case 'init':
        if (this.isHost || !Number.isFinite(b.seed)) break;
        if (this.status !== 'playing') { if (!this._starting) { this._starting = true; this._initG = []; this.pendingInit = { ...b, seed: b.seed >>> 0 }; this.on.init?.(this.pendingInit); } }
        else this._applyInit(b);
        break;
      case 'w': if (this.guest && this._ready) this._applyWorld(b); break;
      // M6B-1: el resto de las criaturas del estado inicial (no caben en un mensaje)
      case 'wi':
        if (!Array.isArray(b.g)) break;
        if (this.guest && this._ready) this._applyWorld({ g: b.g }, true);
        else if ((this._initG = this._initG || []).length < 40) this._initG.push(b.g);
        break;
      case 'tk': if (this.guest) this._applyTaken(b); break;
      case 'take': if (this.host) this._hostTake(from, b); break;
      case 'drop': if (this.host) this._hostDrop(from, b); break;
      case 'hit': if (this.host) this._hostHit(from, b); break;
      case 'xp': this._applyXp(b); break;
      case 'rs': if (this.guest) this._applyReshuffle(b); break;
      case 'hurt': if (this.active && b.to === this.me && g.state === 'play' && !g.combat?.invulnerable) g.damagePlayer(num(b.d, 0, 200), num(b.kx, -1, 1), num(b.ky, -1, 1), num(b.f, 0, 3, 1), g.grievers[b.g] || null); break;
      case 'pz': if (this.guest) this._hostPaused = !!b.on; break;
      case 'give': this._applyGive(from, b); break;
      case 'got': this.pending.delete(b.op); break;
      case 'bye': this._left(from); break;
      // M3: portones de las Ruinas Exteriores (palancas, atajos, rejas, pasajes): los ve igual todo el grupo
      case 'xg': if (typeof b.id === 'string' && b.id.length < 64) g.wx?.remoteGate(b.id, b.o ? 1 : 0); break;
      default: break;
    }
  }

  _joined(id) {
    const m = this.online[id] || {};
    if (this.active) this.on.toast?.(`👥 ${m.n || 'Un corredor'} se ha unido a la partida`, 3);
    if (this.host) this._sendInit();
  }

  _left(id) {
    const r = this.remotes.get(id);
    if (r) r.gone = true;
    if (this.active && r) this.on.toast?.(`👋 ${r.name} ha salido de la partida`, 3);
  }

  /* ------------------------------------------------ estado inicial completo */

  _sendInit() {
    const g = this.game;
    if (!this.host || !g.world) return;
    // objetos que siguen en el suelo (los demás ya se recogieron)
    const live = [];
    for (const it of g.items) if (it.cid != null && !it.taken) live.push(it.cid);
    // M6B-1: con las especies hay más de 200 criaturas: el estado inicial va en
    // varios mensajes (cada uno por debajo del tope de coopnet.js)
    const all = g.grievers.map((gr) => this._packG(gr, true));
    this.ch.send('init', {
      seed: g.seed, df: g.difficulty, ct: r2(g.cycleT), dc: g.dayCount, tm: r2(g.time),
      rl: (g.reshuffleLog || []).map((r) => [r.sector, r.seed]), lv: live,
      gr: all.slice(0, INIT_G), gn: all.length, dr: g.world.doors.map((d) => [r2(d.open), d.target]),
      xg: Object.fromEntries((g.world.gates || []).map((x) => [x.id, x.target ? 1 : 0])),
    });
    for (let i = INIT_G; i < all.length; i += CHUNK_G) this.ch.send('wi', { g: all.slice(i, i + CHUNK_G) });
  }

  _applyInit(b) {
    const g = this.game;
    if (!g.world) return;
    // los sectores que ya se movieron (en orden)
    const done = new Set((g.reshuffleLog || []).map((r) => `${r.sector}:${r.seed}`));
    let moved = false;
    for (const [s, sd] of Array.isArray(b.rl) ? b.rl : []) {
      if (done.has(`${s}:${sd}`)) continue;
      try { g.world.reshuffleSector(s, sd); (g.reshuffleLog = g.reshuffleLog || []).push({ sector: s, seed: sd }); moved = true; } catch { /* nada */ }
    }
    if (moved) g.renderer.rebuildSurface?.(g.world);
    g.cycleT = num(b.ct, 0, 1e6); g.dayCount = num(b.dc, 0, 9999) | 0;
    if (Array.isArray(b.lv)) {
      const lv = new Set(b.lv);
      for (const it of g.items) if (it.cid != null) it.taken = !lv.has(it.cid);
    }
    if (Array.isArray(b.dr) && b.dr.length === g.world.doors.length) g.world.doors.forEach((d, i) => { d.open = num(b.dr[i][0], 0, 1); d.target = b.dr[i][1] ? 1 : 0; });
    if (b.xg && typeof b.xg === 'object' && !Array.isArray(b.xg)) for (const [id, o] of Object.entries(b.xg).slice(0, 64)) g.wx?.remoteGate(id, o ? 1 : 0);
    this._applyWorld({ g: b.gr, ct: b.ct, dc: b.dc }, true);
    // los trozos que llegaron mientras se construía el mundo
    for (const c of this._initG || []) this._applyWorld({ g: c }, true);
    this._initG = []; this._ready = true;
    this.on.toast?.('👥 Sincronizado con el anfitrión', 2);
  }

  /* ------------------------------------------------ cada fotograma */

  /** Se llama desde Game.update después de mover al corredor. */
  tick(dt) {
    if (!this.active || !this.ch) return;
    const g = this.game, p = g.player, now = performance.now();
    // ---- mi corredor (ritmo adaptativo)
    const busy = p.atk || p.dodge || p.draw > 0 || p.hitT > 0;
    const hz = busy || (p.speedNow || 0) > 4 ? 10 : p.moving ? 6 : 1.5;
    this.sendT -= dt;
    const atkId = p.atk?.id || 0, dgT = p.dodge ? 1 : 0;
    if (this.sendT <= 0 || atkId !== this._lastAtk || dgT !== this._lastDg) {
      this.sendT = 1 / hz; this._lastAtk = atkId; this._lastDg = dgT;
      this.ch.send('p', this._packMe());
    }
    // ---- el mundo (sólo el anfitrión)
    if (this.isHost) {
      this.worldT -= dt;
      const near = g.grievers.some((gr) => gr.active && this._nearAnyone(gr, 60));
      if (this.worldT <= 0) { this.worldT = near || this._snd.length ? 1 / 8 : 0.5; this._sendWorld(); }
      this.saveT += dt;
      if (this.saveT > 20) { this.saveT = 0; this.saveLocal(); }
    } else {
      this.saveT += dt;
      if (this.saveT > 20) { this.saveT = 0; this.saveLocal(); }
      // sin anfitrión: la partida espera
      const hostOn = !!this.online[this.room.host_player];
      this.hostAway = hostOn && !this._hostPaused ? 0 : this.hostAway + dt;
    }
    // ---- reenvío de intercambios sin confirmar
    for (const [op, t] of this.pending) {
      if (now - t.at > 1500 && t.tries < 4) { t.at = now; t.tries++; this.ch.send('give', t.msg); }
    }
    this._updateRemotes(dt);
  }

  /** ¿Está el invitado esperando al anfitrión? (la partida se congela) */
  get waitingHost() { return this.guest && this.hostAway > 2.5; }

  _nearAnyone(gr, d) {
    const p = this.game.player;
    if (gr.floor === p.floor && Math.abs(gr.x - p.x) + Math.abs(gr.y - p.y) < d) return true;
    for (const r of this.remotes.values()) if (!r.gone && r.body.floor === gr.floor && Math.abs(gr.x - r.body.x) + Math.abs(gr.y - r.body.y) < d) return true;
    return false;
  }

  _packMe() {
    const p = this.game.player;
    const o = {
      x: r2(p.x), y: r2(p.y), f: p.floor | 0, b: r2(p.body ?? p.dir ?? 0), d: r2(p.dir || 0),
      vx: r2(p.vx || 0), vy: r2(p.vy || 0), v: r2(p.speedNow || 0), ph: r2(p.gaitPhi || 0),
      w: Math.max(0, WEAPONS.indexOf(p.weapon)), h: Math.round(p.health), mh: Math.round(p.maxHealth || 100),
      sm: Math.round(p.stamina || 0), lv: p.level || 1, n: this.myName, c: this.myChar,
    };
    if (p.crouch) o.cr = 1;
    if (p.stance) { o.st = 1; o.mr = r2(p.moveRel || 0); }
    if (p.running) o.rn = 1;
    if (p.flashOn) o.fl = 1;
    if (p.hasBackpack) o.bp = 1;
    if (p.weapons?.includes('bow')) o.q = 1;
    if (p.draw > 0) { o.dr = r2(p.draw); o.pt = r2(p.pitch || 0); }
    if (p.atk) o.a = [p.atk.i | 0, r2(p.atk.t), p.atk.id | 0];
    if (p.dodge) { o.dg = [r2(p.dodge.dx), r2(p.dodge.dy), r2(p.dodge.t)]; if (this.game.combat?.invulnerable) o.iv = 1; }
    if (p.hitT > 0) o.ht = r2(p.hitT);
    if (p.armor && Object.keys(p.armor).length) o.ar = p.armor;
    return o;
  }

  _remoteState(from, s) {
    if (typeof s !== 'object' || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    let r = this.remotes.get(from);
    if (!r) {
      r = { id: from, name: 'Corredor', ch: 'rastreador', buf: [], gone: false, lastAtk: 0,
        body: { x: s.x, y: s.y, floor: 0, dir: 0, body: 0, vx: 0, vy: 0, speedNow: 0, health: 100, maxHealth: 100, weapon: 'fists', weapons: [], armor: {}, upgrades: {}, moving: false } };
      this.remotes.set(from, r);
    }
    r.gone = false;
    r.name = String(s.n || this.online[from]?.n || r.name).slice(0, 16);
    r.ch = CHARS[s.c] ? s.c : r.ch;
    s.x = num(s.x, -50, 2000); s.y = num(s.y, -50, 2000);
    r.buf.push({ t: performance.now(), s });
    if (r.buf.length > 12) r.buf.shift();
    r.last = s;
    // sonido de la acción de un compañero: una sola vez, en su sitio
    const aid = Array.isArray(s.a) ? s.a[2] : 0;
    if (aid && aid !== r.lastAtk && !this.prefs.muteMates) this.game.audio.play?.('combat.swing', { x: s.x, y: s.y, z: 1, floor: s.f | 0, noOcc: true });
    r.lastAtk = aid || r.lastAtk;
  }

  /** Interpolación con 120 ms de retraso; extrapola un poco si falta un paquete. */
  _updateRemotes(dt) {
    const now = performance.now(), T = now - INTERP_MS;
    for (const r of this.remotes.values()) {
      const B = r.body, buf = r.buf;
      if (!buf.length) continue;
      let a = buf[0], b = null;
      for (let i = 0; i < buf.length; i++) { if (buf[i].t <= T) a = buf[i]; else { b = buf[i]; break; } }
      const s = (b && a !== b ? b : a).s;
      let x, y, bd, d;
      if (b && a !== b && a.t <= T) {
        const k = (T - a.t) / Math.max(1, b.t - a.t);
        x = a.s.x + (b.s.x - a.s.x) * k; y = a.s.y + (b.s.y - a.s.y) * k;
        bd = angLerp(a.s.b, b.s.b, k); d = angLerp(a.s.d, b.s.d, k);
      } else {
        const last = buf[buf.length - 1], ex = Math.min(0.25, Math.max(0, (T - last.t) / 1000));
        x = last.s.x + (last.s.vx || 0) * ex; y = last.s.y + (last.s.vy || 0) * ex; bd = last.s.b; d = last.s.d;
      }
      // un salto grande (teletransporte, revivir) no se interpola
      if (Math.hypot(x - B.x, y - B.y) > 8) { B.x = x; B.y = y; } else { B.x += (x - B.x) * Math.min(1, dt * 18); B.y += (y - B.y) * Math.min(1, dt * 18); }
      B.body = bd; B.dir = d; B.floor = s.f | 0;
      B.vx = s.vx || 0; B.vy = s.vy || 0; B.speedNow = s.v || 0; B.moving = (s.v || 0) > 0.05;
      B.gaitPhi = s.ph; B.crouch = !!s.cr; B.stance = !!s.st; B.moveRel = s.mr || 0; B.running = !!s.rn;
      B.sprinting = (s.v || 0) > 5; B.flashOn = !!s.fl; B.hasBackpack = !!s.bp;
      B.weapon = WEAPONS[s.w] || 'fists'; B.weapons = s.q ? ['bow'] : [];
      B.health = num(s.h, 0, 999, 100); B.maxHealth = num(s.mh, 1, 999, 100); B.stamina = s.sm; B.level = s.lv;
      B.draw = s.dr || 0; B.pitch = s.pt || 0; B.iv = !!s.iv; B.armor = s.ar && typeof s.ar === 'object' ? s.ar : {};
      B.hitT = Math.max(0, (B.hitT || 0) - dt); if (s.ht && !(B._ht === s.ht)) { B.hitT = s.ht; B._ht = s.ht; }
      // golpe: se reconstruye y avanza en local entre paquetes
      if (Array.isArray(s.a)) {
        const list = MOVES[B.weapon] || MOVES.fists, mv = list[Math.min(s.a[0] | 0, list.length - 1)];
        if (!B.atk || B.atk.id !== s.a[2]) B.atk = { move: mv, i: s.a[0], t: s.a[1], id: s.a[2] };
        else B.atk.t += dt;
        if (B.atk.t > mv.wind + mv.act + mv.rec) B.atk = null;
      } else B.atk = null;
      if (Array.isArray(s.dg)) { if (!B.dodge) B.dodge = { dx: s.dg[0], dy: s.dg[1], t: s.dg[2] }; else B.dodge.t = Math.min(DODGE.dur, B.dodge.t + dt); }
      else B.dodge = null;
      // sin noticias en 8 s (o fuera de la sala): deja de contar como presente
      r.stale = now - buf[buf.length - 1].t > 8000 || !this.online[r.id];
    }
  }

  /** Corredores remotos visibles (para el render, el mapa y la IA). */
  mates() { return [...this.remotes.values()].filter((r) => !r.gone && !r.stale); }

  /* ------------------------------------------------ IA del anfitrión */

  /** Contexto con el que piensa un Griever cuyo objetivo es un compañero
      remoto (el más cercano); null = el jugador local. */
  aiFor(gr, dt) {
    if (!this.host || !this.remotes.size) return null;
    const p = this.game.player;
    let best = p.floor === gr.floor && p.health > 0 ? Math.hypot(p.x - gr.x, p.y - gr.y) : 1e9, tgt = null;
    for (const r of this.mates()) {
      const B = r.body;
      if (B.floor !== gr.floor || B.health <= 0) continue;
      const d = Math.hypot(B.x - gr.x, B.y - gr.y) - (gr._coopT === r.id ? 4 : 0);   // histéresis
      if (d < best) { best = d; tgt = r; }
    }
    gr._coopT = tgt ? tgt.id : null;
    if (!tgt) return null;
    tgt._g = gr; tgt._dt = dt;
    return tgt.proxy || (tgt.proxy = this._proxyFor(tgt));
  }

  _proxyFor(r) {
    const game = this.game, coop = this;
    const world = Object.create(game.world, {
      // persecución con contacto: el campo de flujo apunta al anfitrión, así
      // que hacia un compañero se usa la ruta A* (misma navegación)
      nextFlowStep: { value: (f, x, y) => {
        const g = r._g, s = g?.pf ? g.pf.steer(game.nav, g, r.body.x, r.body.y, r._dt || 0.016) : null;
        return s ? { x: x + s.x, y: y + s.y } : null;
      } },
    });
    const combat = Object.create(game.combat, { invulnerable: { get: () => !!r.body.iv } });
    return Object.create(game, {
      player: { get: () => r.body },
      world: { value: world },
      combat: { value: combat },
      camKick: { value: null, writable: true },
      toast: { value: () => {} },
      onPalidoRecoil: { value: () => {} },
      damagePlayer: { value: (dmg, kx, ky, force, src) => {
        coop.ch?.send('hurt', { to: r.id, d: r2(dmg), kx: r2(kx), ky: r2(ky), f: r2(force || 1), g: src?.id ?? -1 });
        r.body.hitT = 0.35;
      } },
    });
  }

  /* ------------------------------------------------ mundo: anfitrión → invitados */

  _packG(gr, full) {
    const a = gr.atk;
    let fl = 0;
    if (gr.dormant) fl |= 1; if (gr.dead) fl |= 2; if (gr.elite) fl |= 4; if (gr.stun > 0) fl |= 8;
    if (gr.hitT > 0) fl |= 16; if (gr.lurking) fl |= 32; if (gr.fleeT > 0) fl |= 64;
    if (gr.spec) { fl |= (Math.max(0, POSTURES.indexOf(gr.posture || null)) & 15) << 7; if (gr.submerged) fl |= 2048; if (gr.onWall) fl |= 4096; if (gr.carcass) fl |= 8192; if (gr.alpha) fl |= 16384; }   // M6B-1: postura de las especies · M6C: cadáver de una caza
    const o = [gr.id, r2(gr.x), r2(gr.y), gr.floor, fl, Math.round(gr.hp), Math.round(gr.maxHp), r2(gr.fx || 0), r2(gr.fy || 0), gr.state | 0,
      a ? ATK_KINDS.indexOf(a.kind) + 1 : 0, a ? PHASES.indexOf(a.phase) : 0, a ? r2(a.t) : 0, r2(gr.jumpH || 0), Math.max(0, VAR_IDS.indexOf(gr.variant))];
    if (full) o.push(gr.level || 0);
    return o;
  }

  _sendWorld() {
    const g = this.game;
    const list = [];
    for (const gr of g.grievers) {
      if (gr._coopKilled && !gr.dead) gr._coopKilled = false;   // revivió (otra noche): otra muerte posible
      // M6B-1: las dormidas y aparcadas no se mueven: sólo cuando cambian
      const near = !gr.dormant && !gr.dead && this._nearAnyone(gr, 120);
      const k = `${gr.dormant ? 1 : 0}${gr.dead ? 1 : 0}`;
      if (near || gr._netK !== k) { list.push(this._packG(gr)); gr._netK = k; }
    }
    const msg = { ct: r2(g.cycleT), dc: g.dayCount, g: list };
    if (this._snd.length) { msg.s = this._snd; this._snd = []; }
    // si no cabe en un mensaje, se reparte (cada trozo por debajo del tope de coopnet.js)
    if (list.length > CHUNK_G) { this.ch.send('w', { ...msg, g: list.slice(0, CHUNK_G) }); for (let i = CHUNK_G; i < list.length; i += CHUNK_G) this.ch.send('w', { g: list.slice(i, i + CHUNK_G) }); return; }
    this.ch.send('w', msg);
  }

  _applyWorld(b, snap = false) {
    const g = this.game;
    if (Number.isFinite(b.ct) && Math.abs(b.ct - g.cycleT) > 1.5) g.cycleT = b.ct;
    if (Number.isFinite(b.dc) && b.dc > g.dayCount) g.dayCount = b.dc | 0;
    for (const o of Array.isArray(b.g) ? b.g : []) {
      if (!Array.isArray(o) || o.length < 15) continue;
      const id = o[0] | 0;
      if (id < 0 || id > 1500) continue;
      let gr = g.grievers[id];
      if (!gr) {
        while (g.grievers.length <= id) g.grievers.push(null);
        gr = new Griever(o[1], o[2], o[3], id);
        g.grievers[id] = gr;
      }
      const vr = VAR_IDS[o[14]] || 'comun';
      if (gr.variant !== vr) gr.variant = vr;
      const fl = o[4] | 0;
      gr.net = { x: num(o[1], -10, 2000), y: num(o[2], -10, 2000) };
      if (snap || Math.hypot(gr.x - o[1], gr.y - o[2]) > 6 || gr.floor !== o[3]) { gr.x = o[1]; gr.y = o[2]; }
      gr.floor = o[3] | 0;
      const wasDead = gr.dead;
      gr.dormant = !!(fl & 1); gr.dead = !!(fl & 2); gr.elite = !!(fl & 4);
      if (gr.dead && !wasDead) gr.deadT = 0;
      gr.stun = fl & 8 ? 0.2 : 0; if (fl & 16) gr.hitT = Math.max(gr.hitT || 0, 0.2);
      gr.lurking = !!(fl & 32); gr.fleeT = fl & 64 ? 1 : 0;
      if (gr.spec) { gr.posture = POSTURES[(fl >> 7) & 15] || null; gr.submerged = !!(fl & 2048); gr.onWall = !!(fl & 4096); gr.stone = gr.posture === 'stone'; gr.sleeping = gr.posture === 'sleep'; gr.carcass = fl & 8192 ? 'net' : null; gr.alpha = fl & 16384 ? { name: g.world?.pop?.alphas?.[gr.cid]?.name || '?' } : null; }
      gr.hp = o[5]; gr.maxHp = o[6]; gr.fx = o[7]; gr.fy = o[8]; gr.state = o[9];
      const ak = ATK_KINDS[o[10] - 1];
      if (ak) { if (!gr.atk || gr.atk.kind !== ak || PHASES[o[11]] !== gr.atk.phase) gr.atk = { kind: ak, phase: PHASES[o[11]] || 'wind', t: o[12] }; }
      else gr.atk = null;
      gr.jumpH = o[13];
      if (o.length > 15) gr.level = o[15];
    }
    if (g.grievers.includes(null)) g.grievers = g.grievers.map((x, i) => x || Object.assign(new Griever(0, 0, 0, i), { dormant: true }));
    // sonidos de las criaturas del anfitrión (posicionales en mi corredor)
    for (const [id, ev] of Array.isArray(b.s) ? b.s : []) {
      const gr = g.grievers[id];
      if (gr && typeof ev === 'string' && ev.length < 12 && gr.floor === g.player.floor && Math.hypot(gr.x - g.player.x, gr.y - g.player.y) < 60) g.audio.creature(gr, ev);
    }
  }

  /** Invitado: los Grievers no piensan aquí; siguen al anfitrión suavemente. */
  puppetGrievers(dt) {
    const k = Math.min(1, dt * 9);
    for (const gr of this.game.grievers) {
      if (!gr) continue;
      gr.animT += dt;
      if (gr.dead) { gr.deadT += dt; continue; }
      if (gr.hitT > 0) gr.hitT -= dt;
      if (gr.atk) gr.atk.t += dt;
      if (gr.net) { gr.x += (gr.net.x - gr.x) * k; gr.y += (gr.net.y - gr.y) * k; }
    }
  }

  /* ------------------------------------------------ golpes de los invitados */

  guestHit(gr, dmg, stagger, knock = 1) {
    const g = this.game, p = g.player;
    if (!gr || !gr.active) return false;
    dmg *= p.lvlDmg || 1;
    if (gr.fx !== undefined) {
      const bx = p.x - gr.x, by = p.y - gr.y, bl = Math.hypot(bx, by) || 1;
      if ((bx * gr.fx + by * gr.fy) / bl < -0.25 || gr.fleeT > 0) { dmg *= 1.5; stagger += 0.25; }
    }
    this.ch.send('hit', { g: gr.id, d: r2(dmg), s: r2(stagger), k: r2(knock), x: r2(p.x), y: r2(p.y), bt: r2(gr.burnT || 0), bl: r2(gr.bleedT || 0), sl: r2(gr.slowT || 0) });
    // respuesta inmediata en mi pantalla; la vida real la decide el anfitrión
    gr.hitT = 0.25; gr.hp = Math.max(1, gr.hp - dmg);
    g.audio.hit(stagger >= 0.6 || knock > 1.2, gr.x, gr.y);
    g.hitMarker = 0.22;
    g.combat.splatter(gr.x, gr.y, 1.25, p.x, p.y, 12);
    g.lastHitGriever = gr; g.lastHitT = 4;
    return false;
  }

  _hostHit(from, b) {
    const g = this.game, gr = g.grievers[b.g | 0], r = this.remotes.get(from);
    if (!gr || !gr.active || !r) return;
    // validación: tiene que estar cerca (cuerpo a cuerpo o flecha)
    if (gr.floor !== r.body.floor || Math.hypot(gr.x - r.body.x, gr.y - r.body.y) > 60) return;
    const dmg = num(b.d, 0, 400);
    if (b.bt > 0) gr.burnT = Math.max(gr.burnT || 0, num(b.bt, 0, 10));
    if (b.bl > 0) gr.bleedT = Math.max(gr.bleedT || 0, num(b.bl, 0, 10));
    if (b.sl > 0) gr.slowT = Math.max(gr.slowT || 0, num(b.sl, 0, 10));
    const killed = gr.takeHit(dmg, num(b.x, -10, 2000), num(b.y, -10, 2000), g.world, num(b.s, 0, 2), num(b.k, 0, 3, 1));
    if (!this.prefs.muteMates) g.audio.hit(b.s >= 0.6, gr.x, gr.y);
    g.combat.splatter(gr.x, gr.y, 1.25, r.body.x, r.body.y, killed ? 20 : 8);
    if (killed) { g.audio.gdie(); this.kill(gr, from); }
  }

  /* ------------------------------------------------ experiencia sin duplicados */

  /** Anfitrión: registra la muerte UNA vez en el servidor y reparte la XP
      (entera para quien remata, la mitad para los demás compañeros). */
  async kill(gr, by) {
    if (!this.host || gr._coopKilled) return;     // esta muerte ya se está registrando
    gr._coopKilled = true;
    gr.deadSerial = (gr.deadSerial || 0) + 1;
    const xp = gr.xpVal || 20;
    const op = `k${gr.id}.${gr.deadSerial}.${Math.round(this.game.time)}`;
    const a = { [by]: xp };
    for (const id of [this.me, ...this.mates().map((r) => r.id)]) if (!(id in a)) a[id] = Math.round(xp / 2);
    const msg = { op, by, g: gr.id, a, lb: gr.level ? `${gr.V?.name || 'Griever'} nv ${gr.level}` : '' };
    for (let tries = 0; tries < 3; tries++) {
      try {
        const r = await rpc('coop_award_xp', { p_room: this.room.room_id, p_key: this.key, p_op: op, p_amount: xp });
        if (!r.awarded) return;              // ya estaba registrada: no se repite
        this.ch.send('xp', msg);
        this._applyXp(msg);
        return;
      } catch { await new Promise((res) => setTimeout(res, 2500)); }
    }
  }

  _applyXp(b) {
    const g = this.game;
    if (!this.active || typeof b.op !== 'string' || !b.a || typeof b.a !== 'object') return;
    const key = LS_OPS + this.room.room_id;
    let seen;
    try { seen = new Set(JSON.parse(lsGet(key) || '[]')); } catch { seen = new Set(); }
    if (seen.has(b.op)) return;            // ya aplicada (reenvío o reconexión)
    seen.add(b.op);
    lsSet(key, JSON.stringify([...seen].slice(-300)));
    const amt = num(b.a[this.me], 0, 5000);
    const gr = g.grievers[b.g];
    if (b.by === this.me && gr && !this.isHost) {
      g.kills++;
      g.toast(`☠ ${gr.V?.name || 'Griever'} abatido (${g.kills})`, 2.2);
      g.slowMo = 0.35;
      g.onKill?.(gr);                      // botín y materiales (sin XP: va aparte)
    }
    if (amt > 0) g.progress?.gainXp(amt, b.by === this.me ? (b.lb || '') : 'ayuda a un compañero');
  }

  /* ------------------------------------------------ objetos del suelo */

  requestPickup(it) {
    const now = performance.now();
    if (it._req && now - it._req < 1500) return;
    it._req = now;
    this.ch.send('take', { i: it.cid });
  }

  _hostTake(from, b) {
    const g = this.game, it = this._itemsById?.get(b.i), r = this.remotes.get(from);
    if (!it || it.taken || !r || r.body.floor !== it.floor || Math.hypot(it.x - r.body.x, it.y - r.body.y) > 4) return;
    it.taken = true; it._takenBy = from;
    this.ch.send('tk', { i: it.cid, by: from, t: 1 });
    void g;
  }

  _hostDrop(from, b) {
    const it = this._itemsById?.get(b.i);
    if (!it || !it.taken || it._takenBy !== from) return;
    it._takenBy = undefined;
    it.taken = false;
    this.ch.send('tk', { i: it.cid, by: null, t: 0 });
  }

  /** Anfitrión: lo he recogido yo. */
  itemTaken(it) {
    if (this.host && it.cid != null) { it._by = this.me; this.ch.send('tk', { i: it.cid, by: this.me, t: 1 }); }
  }

  _applyTaken(b) {
    const g = this.game, it = this._itemsById?.get(b.i);
    if (!it) return;
    if (!b.t) { it.taken = false; return; }
    if (b.by === this.me && !it.taken) {
      g.pickup(it);
      if (!it.taken) { this.ch.send('drop', { i: it.cid }); }   // mochila llena: se queda en el suelo
    } else it.taken = true;
  }

  /* ------------------------------------------------ el Laberinto se mueve */

  /** M3: un portón de la expansión cambió (palanca, reja, pasaje secreto). */
  sendGate(id, open) { if (this.active) this.ch.send('xg', { id, o: open ? 1 : 0 }); }

  onReshuffle(sector, unseen) {
    if (this.host && sector) this.ch.send('rs', { s: sector, u: unseen ? 1 : 0, d: this.game.dayCount, sd: (this.game.reshuffleLog || []).slice(-1)[0]?.seed });
  }

  _applyReshuffle(b) {
    const g = this.game, s = b.s | 0;
    if (s < 1 || s > 8 || g.reshuffleNight === b.d) return;
    g.reshuffleNight = b.d;
    g.seq?.onMove?.(b.d, s);
    if (b.u) { g.reshuffled = { sector: s, day: g.dayCount, unseen: true }; g.toast(`🪨 Las paredes del Sector ${s} rugen… el Laberinto se mueve`, 4); g.audio.grind?.(); return; }
    g.reshuffleSector(s);
  }

  /* ------------------------------------------------ intercambio atómico */

  /** Da `qty` de un objeto de la mochila a un compañero. El servidor
      registra la operación una sola vez (op_id); el que recibe la aplica
      una sola vez aunque el mensaje llegue repetido. */
  async give(to, item, qty = 1) {
    const g = this.game, p = g.player;
    if (!GIVE_ITEMS.includes(item)) return 'Eso no se puede dar';
    const slot = p.inv.find((s) => s.type === item);
    if (!slot || slot.n < qty) return 'No llevas suficiente';
    const op = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
    // se aparta ANTES de pedirlo: si algo falla, vuelve a la mochila
    slot.n -= qty; if (slot.n <= 0) p.inv.splice(p.inv.indexOf(slot), 1);
    try {
      const r = await rpc('coop_trade', { p_room: this.room.room_id, p_key: this.key, p_op: op, p_to: to, p_item: item, p_qty: qty });
      if (!r.new) throw new Error('dup');
    } catch (e) {
      for (let i = 0; i < qty; i++) g.addToBag(item);
      return coopError(e);
    }
    const msg = { op, to, it: item, n: qty };
    this.pending.set(op, { msg, at: performance.now(), tries: 0 });
    this.ch.send('give', msg);
    return '';
  }

  _applyGive(from, b) {
    const g = this.game;
    if (!this.active || b.to !== this.me || typeof b.op !== 'string' || !GIVE_ITEMS.includes(b.it)) return;
    this.ch.send('got', { op: b.op });
    const key = LS_OPS + this.room.room_id;
    let seen;
    try { seen = new Set(JSON.parse(lsGet(key) || '[]')); } catch { seen = new Set(); }
    if (seen.has('g' + b.op)) return;
    seen.add('g' + b.op);
    lsSet(key, JSON.stringify([...seen].slice(-300)));
    const n = num(b.n, 1, 5, 1) | 0;
    let ok = 0;
    for (let i = 0; i < n; i++) if (g.addToBag(b.it)) ok++;
    const who = this.remotes.get(from)?.name || 'Un compañero';
    g.toast(`🤝 ${who} te ha dado ${n}× ${b.it === 'medkit' ? 'botiquín' : b.it === 'food' ? 'ración' : 'batería'}${ok < n ? ' (mochila llena: se pierde lo que no cabe)' : ''}`, 3.2);
    g.audio.pickup?.();
  }

  /* ------------------------------------------------ pausa del anfitrión */

  hostPause(on) { if (this.host) this.ch?.send('pz', { on: on ? 1 : 0 }); }

  charColor(id) { return (CHARS[id] || CHARS.rastreador).color; }

  usageText() {
    if (!this.ch) return '';
    const u = this.ch.usage();
    return `${u.out} enviados · ${u.in} recibidos · ${(u.outHz).toFixed(1)} msg/s · ${((u.bytesOut + u.bytesIn) / 1024).toFixed(0)} KB`;
  }
}
