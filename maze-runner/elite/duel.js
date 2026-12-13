// Adaptador de la arena. Las trayectorias, impactos por segmento e invulnerabilidad proceden del combate de Maze Runner.
import { Combat, MOVES, GUARD, DODGE } from '../src/combat.js';
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function foe(x, y, boss) {
  const hp = boss ? 345 : 106;
  return {
    x,
    y,
    boss,
    health: hp,
    max: hp,
    rad: boss ? 1.87 : 1.04,
    V: { scale: boss ? 3 : 1.16 },
    floor: 0,
    active: !boss,
    dead: false,
    death: 0,
    cd: 1,
    wind: 0,
    hit: 0,
    age: 0,
    hurt: 0,
    speed: 0,
    facing: 0,
    round: 0,
    mark: null,
  };
}
export class Duel extends Combat {
  constructor(sound = () => {}) {
    super({ world: { circleBlocked: (f, x, z) => Math.abs(x) > 3.92 || z > 12 || z < -17 } });
    this.sound = sound;
    this.reset();
  }
  reset() {
    super.reset();
    this.p = this.game.player = {
      x: 0,
      y: 8,
      z: 0,
      floor: 0,
      dir: -Math.PI / 2,
      body: -Math.PI / 2,
      weapon: 'machete',
      bladeId: 'espada_bronce',
      health: 140,
      stamina: 100,
      attackBuffer: 0,
      hurt: 0,
      combo: 0,
      id: 0,
      guardTime: 0,
      cd: 0,
      speed: 0,
    };
    this.enemies = this.game.grievers = [foe(1.43, 0.21, false), foe(0, -10.65, true)];
    this.index = 0;
    this.t = 0;
    this.final = '';
    this.intro = 0;
    this.sparks = null;
  }
  get target() {
    return this.enemies[this.index];
  }
  applyHit(a, enemy, x, y, h) {
    enemy.health = Math.max(0, enemy.health - a.move.dmg);
    enemy.hurt = 0.23;
    this.sparks = { x, y, z: h, t: 0.3 };
    this.sound('hit');
    if (!enemy.health) {
      enemy.dead = true;
      enemy.active = false;
      enemy.mark = null;
      if (!this.index) {
        this.index = 1;
        this.intro = 2.36;
        this.sound('rise');
        this.p.health = Math.min(140, this.p.health + 35);
      } else {
        this.final = 'La esclusa queda libre';
        this.sound('rise');
      }
    }
  }
  strike() {
    this.p.attackBuffer = 0.33;
  }
  jump() {
    const p = this.p;
    if (p.jump == null && !p.dodge && !p.atk) p.jump = 0;
  }
  dodge() {
    const p = this.p;
    if (p.stamina < DODGE.cost || p.cd > 0 || p.dodge || p.jump != null || p.atk) return;
    const angle = p.speed > 0.2 ? p.moveAngle : p.body + Math.PI;
    p.stamina -= DODGE.cost;
    p.cd = DODGE.cd;
    p.dodge = { dx: Math.cos(angle), dy: Math.sin(angle), t: 0, dur: DODGE.dur, iframes: DODGE.iframes };
  }
  update(dt, control) {
    if (this.p.health <= 0) return;
    const p = this.p;
    this.t += dt;
    if (this.sparks) {
      this.sparks.t -= dt;
      if (this.sparks.t <= 0) this.sparks = null;
    }
    for (let m of this.enemies) {
      m.hurt = Math.max(0, m.hurt - dt);
      if (m.dead) {
        m.death = Math.min(1, m.death + dt * 0.71);
        m.speed = 0;
      }
    }
    let m = this.target;
    if (this.intro > 0) {
      this.intro = Math.max(0, this.intro - dt);
      if (!this.intro) m.active = true;
    }
    p.cd -= dt;
    p.hurt = Math.max(0, p.hurt - dt);
    const { x = 0, z = 0, run, duck, guard } = control,
      h = Math.hypot(x, z);
    p.moveAngle = Math.atan2(z, x);
    const look = Math.atan2(m.y - p.y, m.x - p.x);
    p.guard = guard && !p.atk && !p.dodge && p.stamina > 2 && !p.jump;
    p.guardTime = p.guard ? p.guardTime + dt : 0;
    p.duck = duck;
    if (!p.atk && !p.dodge) {
      if ((p.attackBuffer > 0 || p.guard) && !m.dead && dist(p, m) < 4.4) p.body = look;
      else if (h > 0.06) p.body = p.moveAngle;
      if (p.attackBuffer > 0 && !p.guard && p.stamina >= 10) {
        const chain = MOVES.espada;
        if (this.t - p.last > 0.97) p.combo = 0;
        const move = chain[p.combo++ % chain.length];
        p.atk = { move, weapon: 'machete', t: 0, id: ++p.id, cleave: 1, hits: new Set() };
        p.last = this.t;
        p.stamina -= move.cost;
        p.attackBuffer = 0;
        this.sound('swing');
      }
    }
    p.attackBuffer = Math.max(0, p.attackBuffer - dt);
    if (p.jump != null) {
      p.jump += dt;
      p.z = Math.max(0, p.jump * (3.74 - 4.68 * p.jump));
      if (p.jump > 0.8) {
        p.jump = null;
        p.z = 0;
      }
    }
    if (!p.atk && !p.dodge) p.stamina = Math.min(100, p.stamina + dt * (p.guard ? 6 : 23));
    let speed = (p.guard || p.duck ? 1.16 : run ? 4.6 : 2.08) * (p.atk ? 0.32 : 1);
    p.speed = h > 0.06 ? Math.min(1, h) * speed : 0;
    if (p.dodge) {
      p.dodge.t += dt;
      p.x += dt * DODGE.speed * 0.58 * p.dodge.dx;
      p.y += dt * DODGE.speed * 0.58 * p.dodge.dy;
      if (p.dodge.t >= DODGE.dur) p.dodge = null;
    } else if (p.speed) {
      p.x += (x * speed * dt) / Math.max(1, h);
      p.y += (z * speed * dt) / Math.max(1, h);
    }
    if (p.atk) {
      const a = p.atk,
        t0 = a.t;
      a.t += dt;
      const { wind, act, rec } = a.move;
      if (a.t >= wind && t0 < wind + act) this.sweep(a, Math.max(wind, t0), Math.min(wind + act, a.t));
      if (a.t >= wind + act + rec) p.atk = null;
    }
    const d = dist(m, p),
      ang = Math.atan2(p.y - m.y, p.x - m.x);
    const min = m.boss ? 1.99 : 1.29;
    if (!m.dead && d < min) {
      p.x = m.x + min * Math.cos(ang);
      p.y = m.y + min * Math.sin(ang);
    }
    p.x = clamp(p.x, -3.18, 3.18);
    p.y = clamp(p.y, m.dead ? -14 : this.index ? -9.2 : -5.5, 10);
    if (m.dead || !m.active) return;
    m.age += dt;
    m.cd -= dt;
    m.speed = 0;
    m.hit = Math.max(0, m.hit - dt * 3);
    if (m.mark) {
      const a = m.mark;
      a.left -= dt;
      m.wind = 1 - Math.max(0, a.left) / a.total;
      if (a.left <= 0) {
        m.hit = 1;
        m.mark = null;
        m.wind = 0;
        this.sound('wave');
        if (dist(p, a) < a.radius && !this.invulnerable && !(a.low && p.z > 0.39)) {
          const block = GUARD.espada,
            perfect = p.guard && p.guardTime < block.parry;
          const dmg = perfect ? 0 : Math.round((m.boss ? 34 : 18) * (p.guard ? 1 - block.block : 1));
          p.health = Math.max(0, p.health - dmg);
          if (p.guard) p.stamina = Math.max(0, p.stamina - 11);
          if (!perfect) p.hurt = 0.28;
          if (p.health <= 0) this.final = 'Has caído en la marea';
        }
        m.cd = m.boss ? (m.health < m.max / 2 ? 0.94 : 1.42) : 1.31;
      }
      return;
    }
    if (m.hit > 0.24) return;
    m.facing = Math.PI / 2 - ang;
    if (!m.boss && d > 1.64 && d < 7.3) {
      m.speed = d > 3.74 ? 3.07 : 1.31;
      m.x += dt * m.speed * Math.cos(ang);
      m.y += dt * m.speed * Math.sin(ang);
    }
    if (m.cd <= 0 && d < (m.boss ? 7 : 1.82)) {
      const low = m.boss && m.round++ % 3 === 1;
      const total = m.boss ? (low ? 1.36 : 0.98) : 0.81;
      m.mark = {
        x: low ? m.x : p.x,
        y: low ? m.y : p.y,
        radius: low ? 4.36 : m.boss ? 1.68 : 1.02,
        low,
        total,
        left: total,
      };
      this.sound('warn');
    }
  }
}
