/* =============================================================
   Maze Runner — M4.3 red cooperativa (Supabase Realtime + RPC)

   Cliente mínimo, sin dependencias, del protocolo de Supabase Realtime
   (Phoenix sobre WebSocket): canal PRIVADO por sala (RLS en
   realtime.messages), Broadcast para el estado del juego y Presence para
   saber quién está conectado. Las salas, el cupo atómico de 3, la XP sin
   duplicados y los intercambios van por funciones SQL (coop_*), con una
   llave secreta por móvil (sólo su SHA-256 se guarda en el servidor).

   Nada de esto toca las 3 ranuras de guardado individuales: los datos
   cooperativos usan sus propias claves `mazerunner.coop.*`.
   ============================================================= */

import { COOP_BACKEND } from './config.js';

const KEY_LS = 'mazerunner.coop.key';
const MAX_MSG = 6000;           // bytes por mensaje (los paquetes reales rondan 200–1500)

/** Llave secreta del jugador en este dispositivo (64 hex). */
export function coopKey() {
  let k = null;
  try { k = localStorage.getItem(KEY_LS); } catch (_) { /* almacenamiento bloqueado */ }
  if (!k || !/^[0-9a-f]{64}$/.test(k)) {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    k = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(KEY_LS, k); } catch (_) { /* sin persistencia: llave de sesión */ }
  }
  return k;
}

/** Llamada a una función coop_* (PostgREST). Lanza Error(mensaje del servidor). */
export async function rpc(fn, args, cfg = COOP_BACKEND) {
  const res = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.jwt || cfg.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (_) { data = txt; }
  if (!res.ok) throw new Error((data && data.message) || `http_${res.status}`);
  return data;
}

/** Canal privado de una sala. Eventos: onBroadcast(event, payload, from),
    onPresence(lista), onStatus('joined'|'error'|'closed', detalle). */
export class CoopChannel {
  constructor(topic, playerId, cfg = COOP_BACKEND) {
    this.topic = topic; this.playerId = playerId; this.cfg = cfg;
    this.ref = 0; this.joinRef = null; this.ws = null; this.joined = false; this.closedByUser = false;
    this.presence = {};           // key -> metas
    this.stats = { out: 0, in: 0, bytesOut: 0, bytesIn: 0, dropped: 0, t0: performance.now() };
    this._hb = null; this._retry = 0; this._track = null;
    this.onBroadcast = null; this.onPresence = null; this.onStatus = null;
  }

  connect() {
    this.closedByUser = false;
    const host = this.cfg.url.replace(/^http/, 'ws');
    const ws = new WebSocket(`${host}/realtime/v1/websocket?apikey=${encodeURIComponent(this.cfg.key)}&vsn=1.0.0`);
    this.ws = ws;
    ws.onopen = () => {
      this._retry = 0;
      this.joinRef = String(++this.ref);
      this._send({
        topic: `realtime:${this.topic}`, event: 'phx_join', ref: this.joinRef, join_ref: this.joinRef,
        payload: {
          config: { broadcast: { ack: false, self: false }, presence: { key: this.playerId, enabled: true }, private: true },
          access_token: this.cfg.jwt || this.cfg.key,
        },
      });
      clearInterval(this._hb);
      this._hb = setInterval(() => this._send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++this.ref) }), 25000);
    };
    ws.onmessage = (ev) => this._recv(ev.data);
    ws.onclose = () => {
      clearInterval(this._hb);
      const was = this.joined; this.joined = false;
      if (this.closedByUser) { this.onStatus?.('closed'); return; }
      this.onStatus?.('reconnecting', was);
      // reconexión con espera creciente (máx. 10 s)
      const wait = Math.min(10000, 600 * 2 ** this._retry++);
      setTimeout(() => { if (!this.closedByUser) this.connect(); }, wait);
    };
    ws.onerror = () => { /* onclose se encarga */ };
  }

  close() {
    this.closedByUser = true;
    if (this.joined) this._send({ topic: `realtime:${this.topic}`, event: 'phx_leave', payload: {}, ref: String(++this.ref), join_ref: this.joinRef });
    try { this.ws?.close(); } catch (_) { /* ya cerrado */ }
    clearInterval(this._hb);
  }

  /** Envía un evento a los demás de la sala. Devuelve false si no se pudo. */
  send(event, payload) {
    // el socket puede estar cerrándose antes de que llegue onclose (cambio de red, salida)
    if (!this.joined || this.ws?.readyState !== 1) return false;
    const msg = { topic: `realtime:${this.topic}`, event: 'broadcast', ref: String(++this.ref), join_ref: this.joinRef,
      payload: { type: 'broadcast', event, payload: { ...payload, _f: this.playerId } } };
    const txt = JSON.stringify(msg);
    if (txt.length > MAX_MSG) { this.stats.dropped++; return false; }
    this.ws.send(txt);
    this.stats.out++; this.stats.bytesOut += txt.length;
    return true;
  }

  /** Publica mis datos de presencia (nombre, personaje, plaza). */
  track(meta) {
    this._track = meta;
    if (!this.joined) return;
    this._send({ topic: `realtime:${this.topic}`, event: 'presence', ref: String(++this.ref), join_ref: this.joinRef,
      payload: { type: 'presence', event: 'track', payload: meta } });
  }

  online() { return Object.keys(this.presence); }

  _send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  _recv(raw) {
    this.stats.in++; this.stats.bytesIn += raw.length;
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    if (m.topic !== `realtime:${this.topic}`) return;
    if (m.event === 'phx_reply' && m.ref === this.joinRef) {
      if (m.payload?.status === 'ok') {
        this.joined = true;
        this.onStatus?.('joined');
        if (this._track) this.track(this._track);
      } else {
        this.onStatus?.('error', m.payload?.response?.reason || 'join_failed');
      }
      return;
    }
    if (m.event === 'system' && m.payload?.status === 'error') { this.onStatus?.('error', m.payload?.message || 'system'); return; }
    if (m.event === 'phx_error' || m.event === 'phx_close') { this.joined = false; return; }
    if (m.event === 'broadcast') {
      const p = m.payload || {};
      const body = p.payload || {};
      if (!body || typeof body !== 'object') return;
      // validación: remitente presente en la sala y tamaño razonable
      if (raw.length > MAX_MSG + 500) return;
      const from = body._f;
      if (!from || !this.presence[from]) return;   // desconocido: ignorado
      this.onBroadcast?.(p.event, body, from);
      return;
    }
    if (m.event === 'presence_state') {
      this.presence = {};
      for (const [k, v] of Object.entries(m.payload || {})) this.presence[k] = v.metas;
      this.onPresence?.(this.presence);
      return;
    }
    if (m.event === 'presence_diff') {
      for (const [k, v] of Object.entries(m.payload?.joins || {})) this.presence[k] = v.metas;
      for (const k of Object.keys(m.payload?.leaves || {})) delete this.presence[k];
      this.onPresence?.(this.presence);
    }
  }

  /** Mensajes por segundo y bytes desde el inicio (medición del uso). */
  usage() {
    const s = (performance.now() - this.stats.t0) / 1000;
    return { ...this.stats, secs: s, outHz: this.stats.out / Math.max(1, s), inHz: this.stats.in / Math.max(1, s) };
  }
}
