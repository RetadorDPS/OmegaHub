/* =============================================================
   G2 · S03 · El Guardián de la Brecha (jefe opcional de la Plaza).

   Identidad propia: id `guardian-brecha`, nombre, cerebro, recompensa y
   reglas. No usa `bossId` (eso es del Custodio y su Arcón: src/legacy.js),
   ni toca al Verdugo del Paso (r03.s03) ni sus ocho premios.

   Es un Griever del juego a efectos de combate (game.grievers): espadas,
   lanzas, hachas, flechas, escudo y compañeros lo tratan como a cualquier
   criatura. Lo que cambia es su cerebro (`g._brain`: game.js lo llama en
   lugar de Griever.update) y su forma de recibir daño.

   Ataques (todos avisados entre 0,85 y 1,3 s; la vista dibuja la zona real
   con el evento `windup` que lleva `shape`):
     · abanico  echa la cadena atrás y barre 140° delante (radio 5,2).
                Se esquiva saliendo del abanico o rodando; deja 0,9 s de
                recuperación con la guardia abierta.
     · línea    planta el pie y descarga la cadena en línea recta (9 u ×
                1,6). Si la punta muerde una columna o un muro, se queda
                trabado 2,6 s: APERTURA larga (×1,6 desde cualquier lado).
     · tirón    lanza la cadena en línea (11 u × 1,2): si te alcanza te
                arrastra hasta delante de él y encadena un golpe corto.
                Se esquiva rodando de lado o poniendo una columna en medio.
   Por debajo del 45 % de vida: dos ataques seguidos con una PAUSA de
   0,85 s entre ellos (respira: ventana para castigarlo).
   ============================================================= */
import { ARMOR } from '../../../camp.js';
import { ARMOR_KG } from '../../../data/items.js';
import { VARIANTS } from '../../../entities.js';
import { scaleGriever } from '../../../rpg.js';

export const GUARD = {
  id: 'guardian-brecha', name: 'Guardián de la Brecha', form: 'demonio-guardia', scale: 1.9,
  hpMul: 3.6, rad: 1.5, danger: 3,
  speed: [2.6, 3.15], turn: [1.7, 2.15],
  dmg: { fan: 16, line: 21, pull: 8, jab: 12 },
  fan: { wind: [1.15, 0.95], r: 5.2, arc: 0.34, rec: 0.9 },          // arc = cos(70°): 140° delante
  line: { wind: [1.1, 0.9], len: 9, width: 1.6, rec: 1.2, stuck: 2.6 },
  pull: { wind: [1.3, 1.05], len: 11, width: 1.2, rec: 0.8, to: 2.2 },
  jab: { wind: [0.85, 0.85], r: 2.6, arc: 0.5, rec: 0.7 },
  combo: { below: 0.45, pause: 0.85 },
  mul: { open: 1.6, back: 1.35, side: 1, front: 0.8 },
  leash: 7,                                    // s fuera de la plaza → vuelve a su sitio entero
};

/** Pieza única (manos): sólo como recompensa del Guardián; nunca al azar ni en tiendas (loot.js salta `reward`). */
/** nombre de cada golpe para el cuerpo de la vista (view/guardian.js: GOLPE) */
const VK = { fan: 'fan', line: 'line', pull: 'chain', jab: 'swipe' };

export const REWARD_ID = 'guantes_cadena';
ARMOR[REWARD_ID] ??= {
  slot: 'hands', name: 'Guanteletes de la Cadena', icon: '⛓', red: 0.1, tier: 5, design: 'guantes_antiguo', reward: 'g2s03',
  desc: 'Eslabones de la cadena del Guardián de la Brecha, remachados sobre cuero. Al bloquear, el golpe resbala por el hierro.',
};
ARMOR_KG[REWARD_ID] ??= 1.1;

const clampAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const WIND = (k, ph) => GUARD[k].wind[ph] ?? GUARD[k].wind[0];

/** Le pone cuerpo y cerebro (también al cargar: el cerebro no se guarda). */
export function bindGuardian(game, gr, home) {
  Object.defineProperty(gr, 'V', { configurable: true, enumerable: false, value: { ...VARIANTS.bruto, name: GUARD.name, rad: GUARD.rad / 0.7, scale: GUARD.scale, hp: 1, dmg: 1, spd: 1, sense: 1, xp: 6 } });
  Object.defineProperty(gr, 'rad', { configurable: true, enumerable: false, value: GUARD.rad });
  gr._brain = new GuardianBrain(game, gr, home);
  return gr;
}

export class GuardianBrain {
  constructor(game, gr, home) {
    this.game = game; this.gr = gr; this.home = { x: home.x, y: home.y, face: home.face ?? Math.PI / 2 };
    this.st = 'sleep'; this.t = 0; this.cd = 2; this.face = this.home.face; this.phase = 1;
    this.atk = null; this.open = 0; this.walk = 0; this.queue = 0; this.msgT = {}; this.eid = 0;
  }

  /** Dormido y entero en su sitio (al empezar, al huir el jugador o tras su muerte). */
  reset(first = false) {
    const g = this.game, gr = this.gr, H = this.home;
    gr.dead = false; gr.deadT = 0; gr.dormant = false; gr.x = H.x;   // de pie entre los braseros: se ve antes de despertar
    gr.x = H.x; gr.y = H.y; gr.floor = 0; gr.z = 0;
    gr.parked = false;   // siempre en su plaza: se le puede fijar, golpear y disparar (el director no lo aparca nunca)
    gr.state = 0; gr.atk = null; gr.stun = 0; gr.hitT = 0; gr.bleedT = 0; gr.burnT = 0; gr.slowT = 0;
    gr.danger = GUARD.danger;
    scaleGriever(g, gr);
    gr.maxHp = Math.round(gr.maxHp * GUARD.hpMul); gr.hp = gr.maxHp;
    if (this.baseXp == null) this.baseXp = gr.xpVal || 40;   // una vez: cada vuelta a su sitio no debe multiplicarlo otra vez
    gr.xpVal = Math.round(this.baseXp * 5);
    this.st = 'sleep'; this.t = 0; this.atk = null; this.open = 0; this.phase = 1; this.face = H.face; this.cd = 1.6; this.queue = 0;
    if (!first) this._cancel();
  }

  wake() {
    const gr = this.gr;
    if (this.st !== 'sleep') return;
    gr.state = 1; gr.aware = 1;
    this.st = 'wake'; this.t = 0;
    this.game.camKick = { x: 0.02, y: 0.07, t: 0.8, roll: 0.03 };
    this.game.audio?.rumble?.(); this.game.audio?.clank?.();
  }

  get exposed() { return this.open > 0; }

  _foes() {
    const g = this.game, p = g.player, out = [];
    if (p && (p.floor || 0) === 0 && p.health > 0) out.push({ body: p, me: true });
    for (const m of g.squad?.mates?.() || []) if (!m.down && (m.floor || 0) === 0 && m.body) out.push({ body: m.body, m });
    return out;
  }
  _target() {
    const gr = this.gr; let best = null, bd = Infinity;
    for (const o of this._foes()) { const d = Math.hypot(o.body.x - gr.x, o.body.y - gr.y) * (o.me ? 0.75 : 1); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  /* ---------------------------------------------------------- daño recibido */
  takeHit(dmg, fromX, fromY, stagger, hitOpts) {
    const gr = this.gr, g = this.game;
    if (!gr.active || this.st === 'wake') { gr.lastBlock = true; return false; }
    if (this.st === 'sleep') this.wake();   // un golpe lo despierta
    const pen = Math.min(1, (hitOpts?.pen || 0) + (gr.sunderT > 0 ? 0.5 : 0));
    const bx = fromX - gr.x, by = fromY - gr.y, bl = Math.hypot(bx, by) || 1;
    const dot = (bx * Math.cos(this.face) + by * Math.sin(this.face)) / bl;
    let k, where;
    if (this.exposed) { k = GUARD.mul.open; where = 'open'; }
    else if (dot < -0.3) { k = GUARD.mul.back; where = 'back'; }
    else if (dot > 0.45) { k = GUARD.mul.front + 0.3 * pen; where = 'front'; }
    else { k = GUARD.mul.side; where = 'side'; }
    dmg *= k; dmg /= 1 + ((gr.defMul || 1) - 1) * (1 - pen);
    gr.lastBlock = where === 'front'; gr.lastWhere = where;
    gr.hp -= dmg; gr.hitT = 0.25;
    if (where === 'open') this._say('open', '✦ ¡Está trabado! Golpea ahora, desde cualquier lado', 10);
    if (gr.hp <= 0) {
      gr.hp = 0; gr.dead = true; gr.deadT = 0; gr.atk = null; this._cancel(); this.atk = null; this.st = 'dead';
      return true;
    }
    if (this.phase === 1 && gr.hp < gr.maxHp * GUARD.combo.below) {
      this.phase = 2; this.queue = 0;
      g.camKick = { x: 0.02, y: 0.06, t: 0.7, roll: 0.02 };
      g.audio?.thunder?.();
      g.toast?.('⛓ ¡El Guardián enrolla la cadena al brazo! Ahora encadena dos golpes… y respira entre ellos', 4);
    }
    return false;
  }

  _say(key, text, every) {
    const g = this.game, t = g.time || 0;
    if ((this.msgT[key] ?? -1e9) + every > t) return;
    this.msgT[key] = t; g.toast?.(text, 2.4);
  }

  /* ---------------------------------------------------------- bucle */
  update(dt, game) {
    const gr = this.gr;
    gr.animT = (gr.animT || 0) + dt;
    if (gr.hitT > 0) gr.hitT -= dt;
    if (gr.dead) { gr.deadT += dt; return; }
    if (this.vis && gr.atk === this.vis && !this.atk) {
      const v = this.vis; v.t += dt;
      if (v.phase === 'strike' && v.t >= v.dur) { v.phase = 'rec'; v.t = 0; }
      else if (v.phase === 'rec' && v.t >= v.rec) { gr.atk = null; this.vis = null; }
    }
    if (this.st === 'sleep') return;
    if (gr.bleedT > 0) { gr.bleedT -= dt; gr.hp -= 4 * dt; }
    if (gr.burnT > 0) { gr.burnT -= dt; gr.hp -= 5 * dt; }
    for (const k of ['sunderT', 'weakT', 'frozenT', 'slowT']) if (gr[k] > 0) gr[k] -= dt;
    if (gr.hp <= 0) gr.hp = 1;
    this.t += dt;
    if (this.open > 0) this.open -= dt;
    const ph = this.phase - 1;
    if (this.st === 'wake') { if (this.t > 1.8) { this.st = 'fight'; this.t = 0; this.cd = 0.7; } return; }
    if (this.st === 'stuck' || this.st === 'pause') {
      if (this.open <= 0) {
        const next = this.st === 'pause' ? this.queue : 0; this.queue = 0;
        this.st = 'fight'; this.t = 0; this.cd = next ? 0 : 0.7 + Math.random() * 0.4;
        if (next) { const tg = this._target(); if (tg) return this._start(next, tg); }
      }
      return;
    }
    if (this.atk) { this._attack(dt); return; }
    const tg = this._target();
    if (!tg) { this.walk = 0; return; }
    const b = tg.body, dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1;
    const want = Math.atan2(dy, dx), da = clampAng(want - this.face), tr = GUARD.turn[ph] * dt;
    this.face += Math.max(-tr, Math.min(tr, da));
    this.cd -= dt * (gr.aggr || 1);
    if (this.cd <= 0 && Math.abs(da) < 0.8) {
      const k = d < 4.2 ? (Math.random() < 0.7 ? 'fan' : 'line') : d < 8.5 ? (Math.random() < 0.55 ? 'line' : 'pull') : d < GUARD.pull.len ? 'pull' : null;
      if (k) {
        // fase 2: dos golpes con una pausa en medio (el segundo distinto del primero)
        if (this.phase === 2) this.queue = k === 'fan' ? 'line' : k === 'line' ? 'fan' : 'fan';
        return this._start(k, tg);
      }
    }
    const sp = GUARD.speed[ph] * (gr.spdMul || 1) * (gr.slowT > 0 ? 0.6 : 1);
    if (d > 3.4) {
      const mv = Math.min(sp * dt, d - 3.2), w = game.world;
      const nx = gr.x + Math.cos(this.face) * mv, ny = gr.y + Math.sin(this.face) * mv;
      if (!w.circleBlocked(0, nx, gr.y, gr.rad * 0.8)) gr.x = nx;
      if (!w.circleBlocked(0, gr.x, ny, gr.rad * 0.8)) gr.y = ny;
      this.walk = 1;
    } else this.walk = 0;
  }

  _start(kind, tg) {
    const gr = this.gr, ph = this.phase - 1;
    const a = { kind, t: 0, phase: 'wind', hit: new Set(), tg, wind: WIND(kind, ph) };
    this.atk = a; this.vis = null; gr.atk = { kind: VK[kind], phase: 'wind', t: 0, wind: a.wind, dur: 0.3, rec: 0.8, dx: Math.cos(this.face), dy: Math.sin(this.face) };
    this.walk = 0;
    this.game.audio?.creature?.(gr, 'windup');
    this._emitWindup(a);
  }

  /** Zona real del golpe para la vista (shape propio: la vista lo respeta tal cual). */
  _shape(a) {
    const gr = this.gr, yaw = this.face - Math.PI / 2, base = { x: gr.x, y: gr.y, h: 0, yaw, kind: a.kind };
    if (a.kind === 'fan') return { ...base, shape: 'fan', arc: 2 * Math.acos(GUARD.fan.arc), radius: GUARD.fan.r };
    if (a.kind === 'jab') return { ...base, shape: 'fan', arc: 2 * Math.acos(GUARD.jab.arc), radius: GUARD.jab.r };
    if (a.kind === 'line') return { ...base, shape: 'line', radius: GUARD.line.len, width: GUARD.line.width };
    return { ...base, shape: 'chain', radius: GUARD.pull.len, width: GUARD.pull.width };
  }
  _emitWindup(a) {
    a.eid = 'gb' + (++this.eid);
    this.game.renderer?.g2?.emit?.({ id: a.eid, type: 'windup', actorId: this.gr.id, species: GUARD.id, ...this._shape(a), delay: 0, duration: a.wind });
  }
  _emitStrike(a) { this.game.renderer?.g2?.emit?.({ type: 'strike', actorId: this.gr.id, windupId: a.eid, species: GUARD.id, ...this._shape(a), duration: 0.3 }); }
  _cancel() { if (this.atk?.eid) this.game.renderer?.g2?.emit?.({ type: 'cancel', actorId: this.gr.id, windupId: this.atk.eid }); }

  _hitFoes(a, dmg, force, test, kx0 = null, ky0 = null) {
    const g = this.game, gr = this.gr, D = dmg * (gr.dmgMul || 1) * (this.phase === 2 ? 1.12 : 1);
    let n = 0;
    for (const o of this._foes()) {
      const b = o.body, key = o.me ? 'me' : o.m;
      if (a.hit.has(key) || !test(b)) continue;
      a.hit.add(key); n++;
      if (o.me) {
        if (g.combat?.invulnerable) { g.onDodged?.(gr); continue; }
        const kx = kx0 ?? b.x - gr.x, ky = ky0 ?? b.y - gr.y, l = Math.hypot(kx, ky) || 1;
        g.damagePlayer(D, kx / l, ky / l, force, gr);
        this.hitsOnPlayer = (this.hitsOnPlayer || 0) + 1;
      } else o.m.hurt?.(D, gr);
    }
    return n;
  }

  /** ¿hay piedra entre el Guardián y el punto (x,y)? (la línea y el tirón no atraviesan columnas) */
  _clear(x, y) {
    const w = this.game.world, gr = this.gr, d = Math.hypot(x - gr.x, y - gr.y), n = Math.ceil(d / 0.4);
    for (let i = 1; i < n; i++) { const t = i / n; if (w.circleBlocked(0, gr.x + (x - gr.x) * t, gr.y + (y - gr.y) * t, 0.25)) return false; }
    return true;
  }
  /** punto de la línea frontal hasta donde llega sin chocar (y si ha chocado) */
  _reach(len) {
    const w = this.game.world, gr = this.gr, c = Math.cos(this.face), s = Math.sin(this.face);
    for (let r = gr.rad; r <= len; r += 0.35) if (w.circleBlocked(0, gr.x + c * r, gr.y + s * r, 0.3)) return { r: Math.max(gr.rad, r - 0.35), bit: true };
    return { r: len, bit: false };
  }
  _inLine(b, len, width) {
    const gr = this.gr, c = Math.cos(this.face), s = Math.sin(this.face), dx = b.x - gr.x, dy = b.y - gr.y;
    const f = dx * c + dy * s, l = Math.abs(-dx * s + dy * c);
    return f > 0 && f < len && l < width / 2 + 0.35 && (b.z || 0) < 1.6;
  }
  _inFan(b, r, arc) {
    const gr = this.gr, dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1;
    return d < r && (dx * Math.cos(this.face) + dy * Math.sin(this.face)) / d > arc && (b.z || 0) < 1.6 && this._clear(b.x, b.y);
  }

  _end(rec) { this.atk = null; this._tail(rec); this.cd = rec; }
  /** el golpe ya resolvió, pero el cuerpo termina el tajo y se recupera (sólo animación: no hace daño) */
  _tail(rec = 0.8) {
    const gr = this.gr, k = gr.atk?.kind; if (!k) { gr.atk = null; return; }
    this.vis = gr.atk = { kind: k, phase: 'strike', t: 0, wind: gr.atk.wind, dur: 0.3, rec: Math.max(0.5, rec), dx: Math.cos(this.face), dy: Math.sin(this.face) };
  }
  /** fin de un golpe: en fase 2, si queda otro en cola, pausa (ventana para castigarlo) y luego el segundo */
  _after(rec) {
    if (this.phase === 2 && this.queue) {
      this.atk = null; this._tail(GUARD.combo.pause); this.st = 'pause'; this.open = GUARD.combo.pause; this.t = 0;
      this._say('pause', '… el Guardián toma aire entre los dos golpes: ¡ahora!', 14);
      return;
    }
    this._end(rec);
  }

  _attack(dt) {
    const a = this.atk, gr = this.gr, g = this.game;
    a.t += dt;
    if (!gr.atk) gr.atk = { kind: VK[a.kind], phase: a.phase, t: a.t, wind: a.wind, dur: 0.3, rec: 0.8 };
    gr.atk.t = a.t; gr.atk.phase = a.phase; gr.atk.dx = Math.cos(this.face); gr.atk.dy = Math.sin(this.face);
    if (a.phase === 'wind') {
      if (a.t < a.wind * 0.6 && a.tg?.body) { const b = a.tg.body; this.face = Math.atan2(b.y - gr.y, b.x - gr.x); }
      if (a.t >= a.wind) { a.phase = 'strike'; a.t = 0; g.audio?.creature?.(gr, 'strike'); this._emitStrike(a); }
      return;
    }
    if (a.kind === 'fan' || a.kind === 'jab') {
      const K = GUARD[a.kind];
      this._hitFoes(a, GUARD.dmg[a.kind], 1.5, (b) => this._inFan(b, K.r, K.arc) && !(a.kind === 'fan' && b.crouch && Math.hypot(b.x - gr.x, b.y - gr.y) > 2.6));
      if (a.t > 0.12) {
        if (a.kind === 'fan') this._after(K.rec + Math.random() * 0.5); else this._end(K.rec + 0.4);
      }
      return;
    }
    if (a.kind === 'line') {
      const R = this._reach(GUARD.line.len);
      this._hitFoes(a, GUARD.dmg.line, 2, (b) => this._inLine(b, R.r, GUARD.line.width), Math.cos(this.face), Math.sin(this.face));
      g.combat?.shockwave?.(gr.x + Math.cos(this.face) * R.r, gr.y + Math.sin(this.face) * R.r, 0, 1.6);
      g.camKick = { x: 0.01, y: 0.05, t: 0.3, roll: 0.01 };
      if (R.bit) {
        // la cadena muerde la piedra: trabado (apertura larga)
        this.atk = null; this._tail(GUARD.line.stuck); this.st = 'stuck'; this.t = 0; this.open = GUARD.line.stuck; this.queue = 0;
        g.combat?.sparkBurst?.(gr.x + Math.cos(this.face) * R.r, gr.y + Math.sin(this.face) * R.r, 1.2, 0, 22, 0xffc070);
        g.audio?.clank?.();
        this._say('stuck', '⛓ ¡La cadena se ha trabado en la piedra! Es tu momento', 12);
        return;
      }
      this._after(GUARD.line.rec + Math.random() * 0.5);
      return;
    }
    if (a.kind === 'pull') {
      const R = this._reach(GUARD.pull.len);
      const n = this._hitFoes(a, GUARD.dmg.pull, 0.2, (b) => this._inLine(b, R.r, GUARD.pull.width), 0, 0);
      if (n && a.hit.has('me')) {
        // te arrastra hasta delante de él (sin atravesar piedra) y encadena un golpe corto
        const p = g.player, w = g.world, tx = gr.x + Math.cos(this.face) * GUARD.pull.to, ty = gr.y + Math.sin(this.face) * GUARD.pull.to;
        const steps = 12;
        for (let i = 1; i <= steps; i++) { const nx = p.x + (tx - p.x) / (steps - i + 1), ny = p.y + (ty - p.y) / (steps - i + 1); if (w.circleBlocked(0, nx, ny, 0.35)) break; p.x = nx; p.y = ny; }
        p.vx = p.vy = 0;
        this._say('pull', '⛓ ¡Te ha enganchado con la cadena! Rueda de lado cuando la lance', 14);
        this.atk = null; gr.atk = null;
        return this._start('jab', a.tg);
      }
      this._after(GUARD.pull.rec + Math.random() * 0.4);
    }
  }

  /** Para la interfaz y las pruebas. */
  view() {
    const gr = this.gr, a = this.atk;
    return { st: this.st, face: this.face, walk: this.walk, phase: this.phase, exposed: this.exposed, open: this.open, queue: this.queue,
      atk: a ? { kind: a.kind, phase: a.phase, t: a.t, wind: a.wind } : null, hp: gr.hp, maxHp: gr.maxHp, dead: gr.dead };
  }
}
