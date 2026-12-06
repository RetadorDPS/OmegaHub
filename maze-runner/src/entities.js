/* =============================================================
   Maze Runner Mobile — Entidades: Grievers, objetos y bengalas

   v10: fiel a la película — de día los Grievers duermen en sus
   guaridas y el laberinto es para explorar (salvo algún día raro en
   que uno sale a plena luz); al anochecer salen y cazan, y las
   puertas cerradas protegen El Área. Ahora se les puede herir y
   matar: tienen vida, se aturden y retroceden con cada golpe.
   ============================================================= */

import { FL } from './world.js';

export const ITEM_DEFS = {
  battery: { sprite: 'battery', h: 0.8, yBase: 0.03, label: 'Batería' },
  flare: { sprite: 'flare', h: 0.8, yBase: 0.03, label: 'Bengala' },
  medkit: { sprite: 'medkit', h: 0.75, yBase: 0.03, label: 'Botiquín' },
  food: { sprite: 'food', h: 0.6, yBase: 0.03, label: 'Ración' },
  code: { sprite: 'code', h: 0.75, yBase: 0.35, label: 'Código CRUEL' },
  note: { sprite: 'note', h: 0.6, yBase: 0.05, label: 'Página de la bitácora' },
  backpack: { sprite: 'backpack', h: 0.95, yBase: 0.03, label: 'Mochila' },
  machete: { sprite: 'machete', h: 1.1, yBase: 0.1, label: 'Machete' },
  spear: { sprite: 'spear', h: 2.1, yBase: 0.0, label: 'Lanza' },
};

/** Armas cuerpo a cuerpo: daño, alcance (u), enfriamiento (s) y medio
    ángulo del golpe (rad). La lanza llega más lejos pero es lenta y
    estrecha; el machete es rápido y barre más ancho. */
export const WEAPONS = {
  fists: { name: 'Puños', icon: '✊', dmg: 10, reach: 1.8, cd: 0.5, arc: 0.75 },
  machete: { name: 'Machete', icon: '🔪', dmg: 34, reach: 2.4, cd: 0.45, arc: 0.95 },
  spear: { name: 'Lanza', icon: '🔱', dmg: 48, reach: 3.6, cd: 0.8, arc: 0.45 },
};

export class Item {
  constructor(x, y, floor, type) {
    this.x = x; this.y = y; this.floor = floor; this.type = type;
    this.taken = false;
    this.bob = Math.random() * Math.PI * 2;
  }
  update(dt) { this.bob += dt * 2.2; }
}

export class Flare {
  constructor(x, y, floor, vx, vy) {
    this.x = x; this.y = y; this.floor = floor;
    this.vx = vx; this.vy = vy;
    this.life = 32;
    this.intensity = 1;
    this.dead = false;
  }
  update(dt, world) {
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    if (!world.circleBlocked(this.floor, nx, this.y, 0.15)) this.x = nx; else this.vx *= -0.4;
    if (!world.circleBlocked(this.floor, this.x, ny, 0.15)) this.y = ny; else this.vy *= -0.4;
    this.vx *= 0.88; this.vy *= 0.88;
    const t = this.life;
    this.intensity = t > 3 ? 1 : Math.max(0, t / 3) * (0.6 + 0.4 * Math.sin(performance.now() * 0.02));
  }
}

const PATROL = 0, CHASE = 1, SEARCH = 2;
export const GRIEVER_STATE = { PATROL, CHASE, SEARCH };

// sentidos y velocidad (unidades de mundo; pasillos de 6u). El corredor
// corre a 8.6 u/s: un Griever nocturno a 7.4 te alcanza si se te acaba
// la resistencia, que es justo la tensión de la película.
const SENSE = {
  day: { see: 18, hearRun: 20, hearWalk: 6, chase: 4.8, search: 3.2, patrol: 2.2, alert: 4, dmg: 12 },
  night: { see: 42, hearRun: 40, hearWalk: 16, chase: 7.4, search: 5, patrol: 3.2, alert: 9, dmg: 18 },
};
export const G_RADIUS = 0.7;

export class Griever {
  constructor(x, y, floor, id) {
    this.id = id;
    this.x = x; this.y = y; this.floor = floor;
    this.spawnX = x; this.spawnY = y;
    this.state = PATROL;
    this.alertTimer = 0;
    this.attackCd = 0;
    this.target = null;
    this.retarget = 0;
    this.stuck = 0;
    this.lastX = x; this.lastY = y;
    this.animT = Math.random() * 10;
    this.growlCd = Math.random() * 3;
    this.maxHp = 110;
    this.hp = this.maxHp;
    this.dead = false;
    this.deadT = 0;
    this.stun = 0;
    this.hitT = 0;
    // los de superficie duermen de día; los del subsuelo CRUEL nunca
    this.dormant = floor === FL.SURFACE;
    this.dayRogue = false;
  }

  get active() { return !this.dead && !this.dormant; }

  /** Despierta (o resucita) al Griever en una posición nueva. */
  wake(x, y, hp = 110) {
    this.x = x; this.y = y; this.spawnX = x; this.spawnY = y;
    this.dead = false; this.deadT = 0; this.dormant = false;
    this.maxHp = hp; this.hp = hp;
    this.state = PATROL; this.alertTimer = 0; this.stun = 0; this.hitT = 0; this.target = null;
  }

  sleep() {
    this.dormant = true; this.dayRogue = false;
    this.state = PATROL; this.alertTimer = 0; this.target = null;
  }

  /** Golpe del jugador: daño, aturdimiento breve, retroceso y alerta.
      Devuelve true si el golpe lo mató. */
  takeHit(dmg, fromX, fromY, world) {
    if (!this.active) return false;
    this.hp -= dmg;
    this.hitT = 0.25;
    this.stun = 0.45;
    this.state = CHASE; this.alertTimer = 6;
    const dx = this.x - fromX, dy = this.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 6; k++) {
      const nx = this.x + (dx / d) * 0.25, ny = this.y + (dy / d) * 0.25;
      if (!world.circleBlocked(this.floor, nx, this.y, G_RADIUS)) this.x = nx;
      if (!world.circleBlocked(this.floor, this.x, ny, G_RADIUS)) this.y = ny;
    }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.deadT = 0; return true; }
    return false;
  }

  update(dt, game) {
    const p = game.player, w = game.world;
    this.animT += dt;
    if (this.dead) { this.deadT += dt; return; }
    if (this.dormant) return;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    this.growlCd -= dt;
    if (this.stun > 0) { this.stun -= dt; return; }

    if (this.floor !== p.floor) return;
    if (game.time < game.graceTime) return;

    const S = game.isNight || this.floor === FL.UNDER ? SENSE.night : SENSE.day;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);

    // streaming: muy lejos, latente
    if (d > 140) { this.state = PATROL; return; }

    const underBoost = this.floor === FL.UNDER ? 1.12 : 1;
    const sees = d < S.see * underBoost && w.hasLineOfSight(this.floor, this.x, this.y, p.x, p.y, S.see * underBoost);
    const noiseR = p.running ? S.hearRun : (p.moving ? S.hearWalk : 0);
    const hears = noiseR > 0 && d < noiseR * underBoost;

    if (sees || hears) {
      this.state = CHASE;
      this.alertTimer = S.alert;
      this.lastX = p.x; this.lastY = p.y;
    } else if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.state = SEARCH;
    }

    let tx, ty;
    if (this.state === CHASE) { tx = p.x; ty = p.y; }
    else if (this.state === SEARCH) {
      tx = this.lastX; ty = this.lastY;
      if (Math.hypot(tx - this.x, ty - this.y) < 2.5) this.state = PATROL;
    } else {
      this.retarget -= dt;
      if (!this.target || this.retarget <= 0 || Math.hypot(this.target.x - this.x, this.target.y - this.y) < 2) {
        this.pickWander(w);
        this.retarget = 6 + Math.random() * 6;
      }
      tx = this.target ? this.target.x : this.spawnX;
      ty = this.target ? this.target.y : this.spawnY;
    }

    let dirX = 0, dirY = 0;
    const useFlow = this.state === CHASE || this.state === SEARCH;
    if (useFlow) {
      const step = w.nextFlowStep(this.floor, this.x, this.y);
      if (step) { dirX = step.x - this.x; dirY = step.y - this.y; }
      else { dirX = tx - this.x; dirY = ty - this.y; }
    } else {
      dirX = tx - this.x; dirY = ty - this.y;
    }
    const len = Math.hypot(dirX, dirY) || 1;
    dirX /= len; dirY /= len;

    for (const o of game.grievers) {
      if (o === this || o.floor !== this.floor || !o.active) continue;
      const ox = this.x - o.x, oy = this.y - o.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.001 && od < 2.4) { dirX += (ox / od) * 0.7; dirY += (oy / od) * 0.7; }
    }
    for (const f of game.flares) {
      if (f.floor !== this.floor) continue;
      const fx = this.x - f.x, fy = this.y - f.y;
      const fd = Math.hypot(fx, fy);
      if (fd > 0.001 && fd < 9) { dirX += (fx / fd) * 0.9; dirY += (fy / fd) * 0.9; }
    }

    const dl = Math.hypot(dirX, dirY) || 1;
    dirX /= dl; dirY /= dl;

    let sp = this.state === CHASE ? S.chase : this.state === SEARCH ? S.search : S.patrol;
    if (this.floor === FL.UNDER) sp *= 1.05;

    const nx = this.x + dirX * sp * dt;
    const ny = this.y + dirY * sp * dt;
    const before = this.x + this.y;
    if (!w.circleBlocked(this.floor, nx, this.y, G_RADIUS)) this.x = nx;
    if (!w.circleBlocked(this.floor, this.x, ny, G_RADIUS)) this.y = ny;
    if (Math.abs(this.x + this.y - before) < 0.0005) {
      this.stuck += dt;
      if (this.stuck > 0.8) { this.pickWander(w); this.stuck = 0; }
    } else this.stuck = 0;

    const nd = Math.hypot(p.x - this.x, p.y - this.y);
    if (nd < 1.6 && this.attackCd <= 0) {
      this.attackCd = 1.3;
      game.damagePlayer(S.dmg, (p.x - this.x) / (nd || 1), (p.y - this.y) / (nd || 1));
    }
    if (this.state === CHASE && this.growlCd <= 0) {
      this.growlCd = 1.6 + Math.random() * 2.2;
      game.audio.growl(Math.max(0, 1 - nd / 30));
    }
    if (this.state === CHASE) {
      if (!game.threat || nd < game.threat.d) game.threat = { x: this.x, y: this.y, d: nd };
    }
  }

  pickWander(w) {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = 10 + Math.random() * 30;
      const x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r;
      if (!w.circleBlocked(this.floor, x, y, G_RADIUS + 0.2)) { this.target = { x, y }; return; }
    }
    this.target = { x: this.spawnX, y: this.spawnY };
  }
}
