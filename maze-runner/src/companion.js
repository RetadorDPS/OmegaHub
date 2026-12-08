/* ============================================================
   V19 — Un compañero que puede caer: Ilan, corredor del Área.

   - Espera junto a la fogata. De día, hablándole (⚡) sale contigo al
     Laberinto; hablándole otra vez dentro del Área, se queda.
   - Te sigue (ruta por el mapa de navegación si no te ve), avisa de los
     Grievers que ve antes que tú y pelea con lo que se te acerque.
   - Los Grievers despiertos le hieren si están pegados a él. Si cae, hay
     30 s para levantarlo (⚡ a su lado). Si no, muere: su nombre se tacha
     en el Muro de los Nombres y ya no vuelve.
   - Al anochecer vuelve al Área por su cuenta (si se queda fuera de
     noche, sólo llega por los pelos… o no llega).
   - No baja al subsuelo: te espera junto a la escotilla. Salvo en la
     Huida (V22): si te sigue cuando se abre el Agujero, salta contigo
     (estado «run», this.fl = subsuelo).

   Personaje original (no es ningún personaje de la película).
   ============================================================ */
import { FL } from './world.js';

export const COMPANION = {
  id: 'ilan', name: 'Ilan', title: 'Corredor', color: '#8fc6a0', maxHp: 70, reviveS: 30,
  // aspecto para el cuerpo procedural (si el esqueleto no carga)
  look: { shirt: 0x5d6b4a, pants: 0x3b3a34, skin: 0x8d5e44, hair: 0x1c1410, hairStyle: 'short', build: [1.02, 1.0], age: 0.25 },
};

const C_RUN = 5.4, C_JOG = 3.6, C_WALK = 1.6;
const C_HIT_DMG = 7, C_HIT_CD = 1.2, C_HURT_DMG = 8, C_HURT_CD = 1.3;

export class Companion {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.state = 'camp';        // camp | follow | wait | home | run | down | dead
    this.fl = FL.SURFACE;       // V22: en la Huida baja al subsuelo
    this.dead = false;
    this.hp = COMPANION.maxHp;
    const s = this._campSpot();
    this.x = s.x; this.y = s.y; this.dir = 0;
    this.vx = 0; this.vy = 0; this.moving = false; this.speedNow = 0; this.running = false;
    this.downT = 0; this.atkCd = 0; this.hurtCd = 0; this.warnT = 0; this.routeT = 0; this.route = null; this.homeT = 0;
    this.say = ''; this.sayT = 0; this.hitT = 0;
    this.weapon = 'fists'; this.armor = {}; this.pose = 'stand'; this.bob = 0;
    this.health = this.hp;      // el animador mira health (≤ 0 = tumbado)
  }

  _campSpot() {
    const g = this.game, c = g.camp, w = g.world;
    const s = c ? { x: c.fire.x - 3.2, y: c.fire.y + 2.4 } : { x: w.spawn.x + 2, y: w.spawn.y + 2 };
    return w.nearestFloor(FL.SURFACE, s.x, s.y) || s;
  }

  save() {
    const k = ['state', 'dead', 'hp', 'x', 'y', 'dir', 'downT', 'fl'];
    return Object.fromEntries(k.map((n) => [n, this[n]]));
  }

  load(d) {
    if (!d) return;
    for (const k of ['state', 'dead', 'hp', 'x', 'y', 'dir', 'downT', 'fl']) if (d[k] !== undefined) this[k] = d[k];
    if (this.state === 'home' || this.state === 'wait') this.state = 'follow';
    if (this.fl !== FL.UNDER) this.fl = FL.SURFACE;
    const w = this.game.world;
    if (w.isBlocked(this.fl, Math.floor(this.x), Math.floor(this.y))) {
      if (this.fl === FL.UNDER) { const c = w.nearestFloor(FL.UNDER, this.x, this.y); this.x = c.x; this.y = c.y; }
      else { const s = this._campSpot(); this.x = s.x; this.y = s.y; }
    }
    this.health = this.dead ? 0 : this.hp;
  }

  near(p, r = 2.3) { return !this.dead && p.floor === this.floor && Math.hypot(p.x - this.x, p.y - this.y) < r; }

  hint(p) {
    if (!this.near(p)) return '';
    if (this.state === 'down') return `Pulsa ⚡ para levantar a ${COMPANION.name} (${Math.ceil(this.downT)} s)`;
    if (this.state === 'camp') return this.game.isNight ? '' : `Pulsa ⚡ para pedirle a ${COMPANION.name} que corra contigo`;
    if (this.fl === FL.SURFACE && this._inGlade(this.x, this.y)) return `Pulsa ⚡ para que ${COMPANION.name} se quede en el Área`;
    return '';
  }

  /** ⚡ junto a él. Devuelve true si se ha usado la acción. */
  interact(p) {
    const g = this.game;
    if (!this.near(p)) return false;
    if (this.state === 'down') {
      this.state = this.fl === FL.UNDER && g.escape?.active ? 'run' : 'follow'; this.hp = Math.round(COMPANION.maxHp * 0.4); this.health = this.hp; this.downT = 0;
      this._say('Gracias… creía que me quedaba ahí.', 3);
      g.toast(`✚ Levantas a ${COMPANION.name}. Sigue contigo, malherido.`, 3);
      g.progress?.addDiary(`✚ Levantaste a ${COMPANION.name} cuando ya no se movía.`);
      g.audio?.pickup?.();
      return true;
    }
    if (this.state === 'camp') {
      if (g.isNight) return false;
      this.state = 'follow';
      this._say(['Vamos. Tú marcas el camino.', 'Corro contigo. Si te paras, me paro.', 'Las puertas no esperan a nadie. Andando.'][(g.dayCount || 0) % 3], 3.5);
      g.toast(`🏃 ${COMPANION.name} corre contigo hoy. Si cae, tienes ${COMPANION.reviveS} s para levantarlo.`, 4);
      if (!g._compTold) { g._compTold = true; g.progress?.addDiary(`🏃 ${COMPANION.name} salió contigo al Laberinto.`); }
      return true;
    }
    if (this.fl === FL.SURFACE && this._inGlade(this.x, this.y)) {
      this.state = 'camp';
      this._say('Me quedo. Vuelve antes de que cierren.', 3);
      return true;
    }
    return false;
  }

  _inGlade(x, y) { return this.game.world.regionAt(FL.SURFACE, x, y) === 0; }
  _say(t, s = 3) { this.say = t; this.sayT = s; }

  update(dt) {
    const g = this.game, p = g.player, w = g.world;
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) this.say = ''; }
    if (this.hitT > 0) this.hitT -= dt;
    this.atkCd -= dt; this.hurtCd -= dt; this.warnT -= dt;
    this.moving = false;
    if (this.dead) { this.health = 0; return; }

    if (this.state === 'down') {
      this.health = 0;
      this.downT -= dt;
      if (this.downT <= 0) this._die();
      return;
    }
    this.health = this.hp;

    // V22: la Huida terminó sin ti (moriste): los Medicuras lo traen de vuelta
    if (this.fl === FL.UNDER && !g.escape?.active) {
      const s = this._campSpot();
      this.fl = FL.SURFACE; this.x = s.x; this.y = s.y; this.state = 'camp'; this.route = null;
    }
    // anochece: de vuelta al Área (salvo en el asedio, que ya está dentro)
    if (g.isNight && (this.state === 'follow' || this.state === 'wait') && !this._inGlade(this.x, this.y)) {
      this.state = 'home'; this.homeT = 0; this.route = null;
      this._say('¡Cierran! Me vuelvo al Área. ¡Corre tú también!', 3.5);
    }
    if (this.state === 'follow' && g.isNight && this._inGlade(this.x, this.y) && !g.siege?.active) this.state = 'camp';

    let tx = null, ty = null, speed = 0;
    if (this.state === 'camp') {
      const s = this._campSpot();
      if (Math.hypot(s.x - this.x, s.y - this.y) > 1.2) { tx = s.x; ty = s.y; speed = C_WALK; }
      else this.pose = 'sit';
    } else if (this.state === 'home') {
      this.homeT += dt;
      const s = this._campSpot();
      tx = s.x; ty = s.y; speed = C_RUN;
      if (this._inGlade(this.x, this.y)) this.state = 'camp';
      else if (this.homeT > 50 && Math.hypot(p.x - this.x, p.y - this.y) > 30) {
        // llegó por los pelos (fuera de tu vista)
        this.x = s.x; this.y = s.y; this.state = 'camp';
      }
    } else if (this.state === 'run') {
      // V22: corre contigo por los túneles de CRUEL
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d > 45) {
        const c = w.nearestFloor(FL.UNDER, p.x - Math.cos(p.dir) * 4, p.y - Math.sin(p.dir) * 4);
        if (c) { this.x = c.x; this.y = c.y; this.route = null; }
      } else if (d > 2.4) {
        // corre a tu ritmo (es un corredor): si te alejas, acelera hasta tu velocidad
        tx = p.x; ty = p.y; speed = d > 4 ? Math.max(C_RUN, (p.speedNow || 0) + (d > 8 ? 0.9 : 0.2)) : C_JOG;
      }
    } else if (this.state === 'follow' || this.state === 'wait') {
      if (p.floor !== FL.SURFACE) {
        if (this.state !== 'wait') { this.state = 'wait'; this._say('Yo ahí abajo no bajo. Te espero aquí.', 3.5); }
      } else {
        if (this.state === 'wait') this.state = 'follow';
        const d = Math.hypot(p.x - this.x, p.y - this.y);
        // demasiado lejos y fuera de la vista: te alcanza por otro pasillo
        if (d > 70) {
          const c = w.nearestFloor(FL.SURFACE, p.x - Math.cos(p.dir) * 4, p.y - Math.sin(p.dir) * 4);
          if (c && !w.inCliff?.(c.x, c.y)) { this.x = c.x; this.y = c.y; this.route = null; }
        } else if (d > 2.6) {
          tx = p.x; ty = p.y; speed = d > 12 ? C_RUN : d > 5 ? C_JOG : C_WALK;
        }
      }
    }
    if (this.state !== 'camp') this.pose = 'stand';

    if (tx !== null) this._moveTo(tx, ty, speed, dt);
    this.speedNow += ((this.moving ? speed : 0) - this.speedNow) * Math.min(1, dt * 8);
    this.running = this.speedNow > 2.5;
    if (this.moving) this.bob += dt * (this.running ? 10 : 7);

    this._fight(dt);
  }

  _moveTo(tx, ty, speed, dt) {
    const g = this.game, w = g.world;
    let gx = tx, gy = ty;
    if (!w.hasLineOfSight(this.floor, this.x, this.y, tx, ty, 80)) {
      this.routeT -= dt;
      if (!this.route || this.routeT <= 0) {
        this.routeT = 0.9;
        this.route = g.nav?.find(this.floor, this.x, this.y, tx, ty, { maxNodes: 3000 }) || this.route;
      }
      while (this.route && this.route.length && Math.hypot(this.route[0].x - this.x, this.route[0].y - this.y) < 1.2) this.route.shift();
      if (this.route && this.route.length) { gx = this.route[0].x; gy = this.route[0].y; }
    } else this.route = null;
    const dx = gx - this.x, dy = gy - this.y, l = Math.hypot(dx, dy);
    if (l < 0.05) return;
    const step = Math.min(l, speed * dt), ux = dx / l, uy = dy / l;
    const r = 0.32;
    const nx = this.x + ux * step, ny = this.y + uy * step;
    const f = this.floor;
    if (!w.circleBlocked(f, nx, ny, r)) { this.x = nx; this.y = ny; }
    else if (!w.circleBlocked(f, nx, this.y, r)) this.x = nx;
    else if (!w.circleBlocked(f, this.x, ny, r)) this.y = ny;
    else { this.route = null; this.routeT = 0; return; }
    this.vx = ux * speed; this.vy = uy * speed;
    let dd = Math.atan2(uy, ux) - this.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    this.dir += dd * Math.min(1, dt * 10);
    this.moving = true;
  }

  /** Pelea con lo que tiene al lado y avisa de lo que ve venir. */
  _fight(dt) {
    const g = this.game, w = g.world, p = g.player;
    if (this.state === 'camp' && !g.siege?.active) return;
    let near = null, nd = 1e9;
    for (const gr of g.grievers) {
      if (gr.dead || gr.dormant || gr.floor !== this.floor || !(gr.state > 0)) continue;
      const d = Math.hypot(gr.x - this.x, gr.y - this.y);
      if (d < nd) { nd = d; near = gr; }
    }
    if (!near) return;
    // aviso: lo ve antes que tú
    if (nd < 24 && this.warnT <= 0 && Math.hypot(near.x - p.x, near.y - p.y) > 9 && w.hasLineOfSight(this.floor, this.x, this.y, near.x, near.y, 26)) {
      this.warnT = 22;
      const a = Math.atan2(near.y - p.y, near.x - p.x) - p.dir;
      const s = Math.sin(a), c = Math.cos(a);
      const side = c < -0.5 ? 'detrás de ti' : s > 0.4 ? 'a tu derecha' : s < -0.4 ? 'a tu izquierda' : 'delante';
      this._say(`¡Griever ${side}!`, 2.5);
      g.toast(`🗣 ${COMPANION.name}: «¡Griever ${side}!»`, 2.2);
    }
    // de cerca: se acerca y golpea con su vara
    if (nd < 7 && nd > 1.5 && this.state !== 'home') this._moveTo(near.x, near.y, C_JOG, dt);
    if (nd < 1.9 && this.atkCd <= 0) {
      this.atkCd = C_HIT_CD;
      const killed = near.takeHit(C_HIT_DMG, this.x, this.y, w, 0.25, 0.6);
      g.audio?.hit?.(false, near.x, near.y);
      g.combat?.splatter?.(near.x, near.y, 1.2, this.x, this.y, killed ? 20 : 6);
      if (killed) {
        g.kills++;
        g.audio?.gdie?.();
        g.toast(`☠ ${COMPANION.name} abate a un ${near.V?.name || 'Griever'}`, 2.4);
        g.onKill?.(near);
      }
    }
    // y le hieren si está pegado (no los Pálidos de día, que huyen)
    if (nd < 1.7 && this.hurtCd <= 0 && !(near.variant === 'palido' && !g.isNight)) {
      this.hurtCd = C_HURT_CD;
      this.hp -= C_HURT_DMG;
      this.hitT = 0.35;
      g.audio?.gStrike?.();
      if (this.hp <= 0) this._down();
      else if (this.hp < COMPANION.maxHp * 0.35 && this.sayT <= 0) this._say('¡Me tiene! ¡Ayúdame!', 2);
    }
  }

  _down() {
    const g = this.game;
    this.hp = 0; this.health = 0;
    this.state = 'down'; this.downT = COMPANION.reviveS;
    this._say('', 0);
    g.toast(`⚠ ¡${COMPANION.name} ha caído! Tienes ${COMPANION.reviveS} s para levantarlo (⚡ a su lado).`, 4.5);
    g.events?.emit('companion.down', {});
  }

  _die() {
    const g = this.game;
    this.dead = true; this.state = 'dead'; this.health = 0;
    const r = g.world.regionAt(FL.SURFACE, this.x, this.y);
    const where = this.fl === FL.UNDER ? 'en los túneles de CRUEL, durante la Huida' : r ? `en el Sector ${r}` : 'en el Área';
    g.toast(this.fl === FL.UNDER ? `✝ ${COMPANION.name} no se levanta. Tienes que dejarlo atrás.` : `✝ ${COMPANION.name} no se levanta. Teo tachará su nombre del Muro esta noche.`, 5);
    g.progress?.addDiary(`✝ ${COMPANION.name} cayó ${where} el día ${(g.dayCount || 0) + 1}. Su nombre está tachado en el Muro.`);
    g.events?.emit('companion.dead', {});
  }

  /** Daño desde fuera (asedio, trampas). */
  hurt(n) {
    if (this.dead || this.state === 'down') return;
    this.hp -= n; this.hitT = 0.35;
    if (this.hp <= 0) this._down();
  }

  /** V22: salta al Agujero contigo si te seguía. */
  joinEscape(start) {
    if (this.dead || this.state === 'down' || !(this.state === 'follow' || this.state === 'wait')) return false;
    const w = this.game.world;
    const c = w.nearestFloor(FL.UNDER, start.x - 1.5, start.y + 1.2);
    this.fl = FL.UNDER; this.x = c.x; this.y = c.y; this.state = 'run'; this.route = null;
    this._say('¡Salto contigo! ¡Corre, no mires atrás!', 3.5);
    this.game.progress?.addDiary(`🏃 ${COMPANION.name} saltó contigo al Agujero.`);
    return true;
  }

  /** Piso en el que está (el subsuelo sólo en la Huida). */
  get floor() { return this.fl ?? FL.SURFACE; }
}

