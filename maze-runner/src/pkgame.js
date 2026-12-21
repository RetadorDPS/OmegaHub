/* =============================================================
   Misión 5B — Lo que la capa de parkour aporta a la partida.

   · Cofres y restos EN ALTO (o tras un paso bajo): botín de la expansión
     (wx._loot), una vez por partida (game.pkTaken, campo opcional).
   · Miradores: al llegar arriba se cartografía lejos (rayos de 46–70 u que
     se paran en los muros: la altura no deja ver por encima de un muro
     monumental, sólo lo que hay a la vista; no delata salas secretas).
   · Hogueras: sentarse a descansar (aguante ×4, vida, el tiempo corre ×4)
     junto a la fogata del Área, un refugio de corredores o una fogata de
     la capa. Nunca con una amenaza cerca: si aparece, te levantas.
   · Escondites: tras un paso bajo, agachado, las criaturas que no se
     agachan no entran y las demás te pierden antes (ver entities.js).
   ============================================================= */
import { rollLoot, rollLootAt } from './loot.js';
import { FL } from './world.js';

const REST_R = 3.2;          // distancia a la fogata para sentarse
const THREAT_R = 24;         // amenaza: criatura despierta y atenta a menos de esto
const CALM_R = 9;            // … o cualquiera despierta a menos de esto

export class PkGame {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.lookSeen = new Set();
  }

  get layer() { return this.game.world?.pk || null; }

  /* ---------------- hogueras y descanso ---------------- */

  /** Fogata cercana: la del Área, un refugio de corredores o una de la capa. */
  fireNear(p, r = REST_R) {
    const w = this.game.world;
    const cf = w.decor?.campfire;
    if (cf && p.floor === FL.SURFACE && Math.hypot(cf.x - p.x, cf.y - p.y) < r + 1.4) return { x: cf.x, y: cf.y, kind: 'area' };
    for (const q of w.pois || []) if (q.kind === 'refuge' && (q.floor || 0) === p.floor && Math.hypot(q.x - p.x, q.y - p.y) < r) return { x: q.x, y: q.y, kind: 'refugio', nofire: q.fire === false };
    for (const q of this.layer?.refuges || []) if (q.f === p.floor && Math.hypot(q.x - p.x, q.y - p.y) < r) return { x: q.x, y: q.y, kind: 'refugio' };
    return null;
  }

  /** ¿Algo acecha? (criatura despierta que te busca, o cualquiera muy cerca) */
  threat() {
    const g = this.game, p = g.player;
    for (const gr of g.grievers || []) {
      if (!gr || gr.dead || gr.dormant || gr.floor !== p.floor || gr.active === false) continue;
      const d = Math.hypot(gr.x - p.x, gr.y - p.y);
      if (d < CALM_R) return gr;
      if (d < THREAT_R && gr.state !== 0 && gr.state !== 5) return gr;   // no en patrulla ni volviendo
    }
    return null;
  }

  canRest() {
    const p = this.game.player;
    if (p.resting || p.health <= 0 || (p.z || 0) > 0.2) return null;
    return this.fireNear(p);
  }

  startRest() {
    const g = this.game, p = g.player, fire = this.canRest();
    if (!fire) return false;
    const th = this.threat();
    if (th) { g.toast?.('⚠ No puedes descansar: algo te acecha cerca.', 2.4); return true; }
    p.resting = { t: 0, fire, x: p.x, y: p.y };
    p.crouch = false; p.draw = 0; p.atk = null;
    p.body = Math.atan2(fire.y - p.y, fire.x - p.x);
    p.dir = p.body;
    g.audio?.click?.();
    g.toast?.(fire.nofire ? '⌂ Te tumbas en el refugio. Recuperas aliento (muévete o pulsa ⚡ para levantarte).' : '🔥 Te sientas junto al fuego. Recuperas aliento (muévete o pulsa ⚡ para levantarte).', 3);
    g.events?.emit('player.rest', { on: true });
    return true;
  }

  stopRest(msg) {
    const g = this.game, p = g.player;
    if (!p.resting) return;
    p.resting = null;
    p.standT = 0.6;              // animación de levantarse
    if (msg) g.toast?.(msg, 2.4);
    g.events?.emit('player.rest', { on: false });
  }

  /** Mientras descansa: devuelve true (el jugador no se mueve). */
  updateRest(dt, input) {
    const g = this.game, p = g.player, R = p.resting;
    if (!R) return false;
    R.t += dt;
    const mx = input.moveX || 0, my = input.moveY || 0;
    if (R.t > 0.6 && (Math.hypot(mx, my) > 0.3 || input.consume?.('use') || input.consume?.('jump'))) { this.stopRest(); return false; }
    // amenaza: te levantas de un salto
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.4;
      const th = this.threat();
      if (th) { this.stopRest('⚠ ¡Algo se acerca! Te levantas de un salto.'); g.haptics?.pulse?.('warn'); return false; }
    }
    p.x = R.x; p.y = R.y; p.vx = 0; p.vy = 0; p.moving = false; p.speedNow = 0;
    const sMax = p.maxStamina || 100;
    p.stamina = Math.min(sMax, p.stamina + 80 * dt);
    if (p.health < p.maxHealth) p.health = Math.min(p.maxHealth, p.health + (2 + p.maxHealth * 0.025) * dt);
    p.exhausted = false;
    // el tiempo pasa más deprisa junto al fuego (×4), salvo si hay persecución en curso
    if (R.t > 1.2) g.updateCycle?.(dt * 3);
    return true;
  }

  /* ---------------- cofres en alto, miradores ---------------- */

  cacheNear(p) {
    const L = this.layer; if (!L) return null;
    const taken = this.game.pkTaken || {};
    const z = p.z || 0;
    for (const c of L.caches) {
      if (c.f !== p.floor || taken[c.id] != null) continue;   // el valor es el día (0 el primero): basta con que exista
      if (Math.abs(c.z - z) > 0.6) continue;           // hay que estar a su altura (subir hasta él)
      if (Math.hypot(c.x - p.x, c.y - p.y) < 1.6) return c;
    }
    return null;
  }

  openCache(c) {
    const g = this.game;
    const taken = g.pkTaken || (g.pkTaken = {});
    if (taken[c.id] != null) return false;
    taken[c.id] = g.dayCount || 0;
    const tier = c.tier || 1;
    if (g.wx?._loot) g.wx._loot(tier, c.kind === 'cofre' ? 'cofre' : 'restos');
    else { const n = 6 * tier; g.player.coins = (g.player.coins || 0) + n; g.toast?.(`📦 +${n} ⚙`, 2.4); }
    // M6A: equipo con rareza; lo que está más alto, mejor (src/loot.js)
    const gt = rollLootAt(g, 'pk', c.floor ?? g.player.floor, c.x, c.y, { bonus: c.z > 1.5 ? 1 : 0 });   // M6B-2: etapa territorial
    if (gt) g.toast?.(`🗡 ${gt}`, 3);
    if (c.z > 1.5) g.progress?.discover?.('pk_alto', '🧗 Lo que está en alto suele valer la pena: los corredores escondían sus cosas donde los Grievers no llegan.', 15);
    if (c.hidden) g.progress?.discover?.('pk_bajo', '🧎 Tras un paso bajo hay rincones que los Grievers grandes no alcanzan.', 15);
    g.saveSoon?.();
    return true;
  }

  /** Llamado cada fotograma: miradores al llegar arriba. */
  update(dt) {
    const g = this.game, p = g.player, L = this.layer; if (!L || !p) return;
    if ((p.z || 0) < 2) return;
    for (const lk of L.lookouts) {
      if (lk.f !== p.floor || Math.abs(lk.z - (p.z || 0)) > 0.4 || Math.hypot(lk.x - p.x, lk.y - p.y) > 2.2) continue;
      this._lookout(lk);
    }
  }

  _lookout(lk) {
    const g = this.game, mm = g.minimap, w = g.world; if (!mm) return;
    const first = !this.lookSeen.has(lk.id);
    if (!first && this._lkT > g.time) return;
    this._lkT = (g.time || 0) + 2;
    this.lookSeen.add(lk.id);
    const f = lk.f, seen = mm.seen[f], W = w.W, H = w.H;
    const hid = g.wx?.hiddenDoorAt ? (kk) => g.wx.hiddenDoorAt(f, kk) : null;
    const RAYS = 240;
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2, rx = Math.cos(a) * 0.5, ry = Math.sin(a) * 0.5;
      let x = lk.x, y = lk.y;
      for (let s = 0, n = lk.r * 2; s < n; s++) {
        x += rx; y += ry;
        const cx = Math.floor(x), cy = Math.floor(y);
        if (cx < 0 || cy < 0 || cx >= W || cy >= H) break;
        const k = cy * W + cx;
        if (!seen[k]) seen[k] = 1;
        if (w.isBlocked(f, cx, cy, true)) break;
        if (hid && w.grid[f][k] === 2 && hid(k)) break;
      }
    }
    const b = mm.bounds[f] || (mm.bounds[f] = { x0: lk.x, y0: lk.y, x1: lk.x, y1: lk.y });
    b.x0 = Math.min(b.x0, lk.x - lk.r); b.y0 = Math.min(b.y0, lk.y - lk.r); b.x1 = Math.max(b.x1, lk.x + lk.r); b.y1 = Math.max(b.y1, lk.y + lk.r);
    if (first) {
      g.toast?.('🔭 Desde lo alto ves lejos: lo apuntas en el mapa.', 2.6);
      g.progress?.gainXp?.(10, 'mirador');
    }
  }

  /* ---------------- interacción y pista ---------------- */

  interact() {
    const g = this.game, p = g.player;
    if (p.resting) { this.stopRest(); return true; }
    const c = this.cacheNear(p);
    if (c) { this.openCache(c); return true; }
    // EXP-01B: si a mano hay algo que leer o abrir (un documento en el refugio…), primero eso
    if (this.canRest() && !this.game.disc?._near?.()) return this.startRest();
    return false;
  }

  hint() {
    const g = this.game, p = g.player;
    if (p.resting) return `Descansando ${p.resting.fire?.nofire ? 'en el refugio' : 'junto al fuego'} · muévete o pulsa ⚡ para levantarte`;
    const c = this.cacheNear(p);
    if (c) return `Pulsa ⚡ para abrir ${c.kind === 'cofre' ? 'el cofre' : 'los restos de un corredor'}`;
    const fr = this.canRest();
    if (fr && !this.game.disc?._near?.()) return this.threat() ? 'Algo acecha: no es momento de descansar' : fr.nofire ? 'Pulsa ⚡ para descansar en el refugio' : 'Pulsa ⚡ para sentarte junto al fuego';
    return '';
  }

  /** Para guardar: lo saqueado y los miradores ya vistos. */
  save() { return { taken: this.game.pkTaken || {}, look: [...this.lookSeen] }; }
  load(d) {
    if (!d || typeof d !== 'object') return;
    const t = {};
    if (d.taken && typeof d.taken === 'object') for (const [k, v] of Object.entries(d.taken)) if (typeof k === 'string' && k.length < 32) t[k] = Number(v) || 0;
    this.game.pkTaken = t;
    if (Array.isArray(d.look)) for (const id of d.look) if (typeof id === 'string') this.lookSeen.add(id);
  }
}
