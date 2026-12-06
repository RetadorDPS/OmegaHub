/* =============================================================
   Maze Runner Mobile — Sistema de combate (v12)

   Cada arma tiene una cadena de golpes (combo). Cada golpe tiene tres
   fases como en los juegos de acción buenos:
     · preparación (windup): el arma se carga, se ve venir
     · impacto (active): el golpe sale rápido, aquí se aplica el daño
     · recuperación (recovery): el cuerpo vuelve; si pulsas atacar
       durante el golpe, se encadena el siguiente del combo
   Al acertar: micro-pausa (hitstop), sacudida de cámara, salpicadura de
   sangre y retroceso del Griever proporcional al golpe. El último golpe
   del combo es más lento pero derriba (aturdimiento largo).

   Arco: mantener ATACAR tensa la cuerda (más daño y alcance cuanto más
   tensa); al soltar sale la flecha con física real (caída por gravedad).
   Las flechas se clavan en muros y Grievers; las del suelo se recogen.

   Esquiva: impulso corto con invulnerabilidad al principio. Cuesta
   resistencia. Es la respuesta a la embestida telegrafiada del Griever.
   ============================================================= */

import { G_RADIUS } from './entities.js';

export const MOVES = {
  fists: [
    { anim: 'jab', wind: 0.07, act: 0.08, rec: 0.2, dmg: 9, reach: 2.0, arc: 0.6, lunge: 0.25, stagger: 0.12, cost: 4 },
    { anim: 'cross', wind: 0.09, act: 0.08, rec: 0.24, dmg: 12, reach: 2.1, arc: 0.6, lunge: 0.35, stagger: 0.2, cost: 5 },
    { anim: 'hook', wind: 0.15, act: 0.1, rec: 0.36, dmg: 19, reach: 2.0, arc: 1.0, lunge: 0.3, stagger: 0.5, cost: 7 },
  ],
  machete: [
    { anim: 'slashR', wind: 0.13, act: 0.11, rec: 0.26, dmg: 30, reach: 2.8, arc: 1.15, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'rise', wind: 0.11, act: 0.11, rec: 0.28, dmg: 32, reach: 2.8, arc: 1.15, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'chop', wind: 0.24, act: 0.1, rec: 0.42, dmg: 55, reach: 2.9, arc: 0.6, lunge: 0.6, stagger: 0.75, cost: 11 },
  ],
  spear: [
    { anim: 'thrust', wind: 0.17, act: 0.1, rec: 0.3, dmg: 42, reach: 3.9, arc: 0.34, lunge: 0.5, stagger: 0.4, cost: 8 },
    { anim: 'thrust2', wind: 0.13, act: 0.1, rec: 0.32, dmg: 44, reach: 3.9, arc: 0.34, lunge: 0.5, stagger: 0.4, cost: 8 },
    { anim: 'sweep', wind: 0.24, act: 0.15, rec: 0.42, dmg: 48, reach: 3.4, arc: 1.35, lunge: 0.25, stagger: 0.85, cost: 12 },
  ],
};

/** Fase del golpe en curso para animarlo: wind/act/rec y progreso 0..1. */
export function atkPhase(p) {
  const a = p.atk;
  if (!a) return null;
  const m = a.move;
  if (a.t < m.wind) return { anim: m.anim, ph: 'wind', u: a.t / m.wind, id: a.id };
  if (a.t < m.wind + m.act) return { anim: m.anim, ph: 'act', u: (a.t - m.wind) / m.act, id: a.id };
  return { anim: m.anim, ph: 'rec', u: Math.min(1, (a.t - m.wind - m.act) / m.rec), id: a.id };
}

export const BOW = { drawTime: 0.85, minDraw: 0.15, speedMin: 22, speedMax: 52, dmgMin: 20, dmgMax: 70, gravity: 7.5 };
export const DODGE = { dur: 0.32, iframes: 0.26, speed: 13, cost: 20, cd: 0.55 };

const QUEUE_OPEN = 0.5;  // fracción del impacto a partir de la cual se puede encadenar
const ARROW_LIFE = 30;

export class Arrow {
  constructor(x, y, h, vx, vy, vh, floor, power) {
    this.x = x; this.y = y; this.h = h;
    this.vx = vx; this.vy = vy; this.vh = vh;
    this.floor = floor; this.power = power;
    this.stuck = false; this.stuckTo = null; this.ox = 0; this.oy = 0; this.oh = 0;
    this.t = 0; this.dead = false;
    this.yaw = Math.atan2(vy, vx);
    this.pitch = Math.atan2(vh, Math.hypot(vx, vy));
  }
}

export class Blood {
  constructor(x, y, h, vx, vy, vh, floor, size) {
    this.x = x; this.y = y; this.h = h; this.vx = vx; this.vy = vy; this.vh = vh;
    this.floor = floor; this.size = size; this.t = 0; this.life = 0.7 + Math.random() * 0.5; this.ground = false;
  }
}

/** Movimiento con colisión simple para impulsos (embestida, esquiva). */
function shove(p, w, dx, dy) {
  const nx = p.x + dx, ny = p.y + dy;
  if (!w.circleBlocked(p.floor, nx, p.y, p.radius)) p.x = nx;
  if (!w.circleBlocked(p.floor, p.x, ny, p.radius)) p.y = ny;
}

export class Combat {
  constructor(game) {
    this.game = game;
    this.arrows = [];
    this.blood = [];
  }

  reset() { this.arrows = []; this.blood = []; }

  get busy() { return !!this.game.player?.atk; }

  /** Llamado cada frame desde Game.update con el dt de simulación. */
  update(dt) {
    const g = this.game, p = g.player, inp = g.input, w = g.world;
    const pressed = inp.consume('attack');
    const held = inp.attackHeld;

    // ---- esquiva
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (inp.consume('dodge')) this.tryDodge();
    if (p.dodge) {
      const d = p.dodge;
      d.t += dt;
      const k = 1 - Math.min(1, d.t / DODGE.dur);
      const sp = DODGE.speed * (0.35 + 0.65 * k * k);
      shove(p, w, d.dx * sp * dt, d.dy * sp * dt);
      if (d.t >= DODGE.dur) p.dodge = null;
    }

    // ---- arco: mantener para tensar, soltar para disparar
    if (p.weapon === 'bow') {
      p.atk = null;
      if (held && p.arrows > 0 && !p.dodge) {
        if (p.draw === 0) g.audio.bowDraw?.();
        p.draw = Math.min(1, p.draw + dt / BOW.drawTime);
      } else if (p.draw > 0) {
        if (p.draw >= BOW.minDraw && p.arrows > 0) this.fireArrow(p.draw);
        p.draw = 0;
      }
      if (pressed && p.arrows <= 0) g.toast('🏹 No te quedan flechas — búscalas en las chozas o recoge las clavadas', 2.4);
      if (p.shotT >= 0) { p.shotT += dt; if (p.shotT > 0.35) p.shotT = -1; }
    } else {
      p.draw = 0;
      // ---- cuerpo a cuerpo: combos
      if (pressed || (held && !p.atk && p.holdRepeat <= 0)) {
        if (!p.atk) { if (!p.dodge) this.startMove(p.comboNext || 0); }
        else {
          const m = p.atk.move;
          if (p.atk.t >= m.wind + m.act * QUEUE_OPEN) p.atk.queued = true;
        }
        p.holdRepeat = 0.12;
      }
      if (p.holdRepeat > 0) p.holdRepeat -= dt;
      if (p.comboWin > 0) { p.comboWin -= dt; if (p.comboWin <= 0) p.comboNext = 0; }
      if (p.atk) this.stepMove(dt);
    }

    this.updateArrows(dt);
    this.updateBlood(dt);
  }

  tryDodge() {
    const g = this.game, p = g.player, inp = g.input;
    if (p.dodge || p.dodgeCd > 0) return;
    if (p.stamina < DODGE.cost * 0.6) { g.toast('Sin resistencia para esquivar', 1.2); return; }
    // dirección: la del joystick; quieto = hacia atrás
    let fwd = -inp.moveY, str = inp.moveX;
    if (Math.hypot(fwd, str) < 0.2) { fwd = -1; str = 0; }
    const l = Math.hypot(fwd, str);
    fwd /= l; str /= l;
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    const dx = fx * fwd - fy * str, dy = fy * fwd + fx * str;
    p.dodge = { t: 0, dx, dy, side: str };
    p.dodgeCd = DODGE.cd;
    p.stamina = Math.max(0, p.stamina - DODGE.cost);
    p.atk = null; p.draw = 0;
    g.audio.dodge?.();
  }

  get invulnerable() {
    const p = this.game.player;
    return !!(p.dodge && p.dodge.t < DODGE.iframes);
  }

  startMove(i) {
    const g = this.game, p = g.player;
    const list = MOVES[p.weapon] || MOVES.fists;
    i = Math.min(i, list.length - 1);
    const m = list[i];
    if (p.stamina < 3) { g.toast('Sin resistencia…', 1); return; }
    p.stamina = Math.max(0, p.stamina - m.cost);
    p.atk = { move: m, i, t: 0, hitDone: false, queued: false, weapon: p.weapon, id: (p.atkId = (p.atkId || 0) + 1) };
    p.attackT = 0;
  }

  stepMove(dt) {
    const g = this.game, p = g.player, w = g.world;
    const a = p.atk, m = a.move;
    if (a.weapon !== p.weapon) { p.atk = null; return; }
    a.t += dt;
    // embestida durante el impacto: el cuerpo acompaña al arma
    if (a.t > m.wind && a.t < m.wind + m.act) {
      const sp = m.lunge / m.act;
      shove(p, w, Math.cos(p.dir) * sp * dt, Math.sin(p.dir) * sp * dt);
    }
    if (!a.hitDone && a.t >= m.wind + m.act * 0.35) { a.hitDone = true; this.resolveHit(m, a.i); }
    const list = MOVES[a.weapon];
    const end = m.wind + m.act + m.rec;
    // encadenar: el siguiente golpe arranca durante la recuperación
    if (a.queued && a.t >= m.wind + m.act + m.rec * 0.3 && a.i < list.length - 1) {
      this.startMove(a.i + 1);
      return;
    }
    if (a.t >= end) {
      p.atk = null;
      p.comboNext = a.i < list.length - 1 ? a.i + 1 : 0;
      p.comboWin = a.i < list.length - 1 ? 0.35 : 0;
    }
  }

  resolveHit(m, idx) {
    const g = this.game, p = g.player, w = g.world;
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    const hits = [];
    for (const gr of g.grievers) {
      if (!gr.active || gr.floor !== p.floor) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > m.reach + G_RADIUS + 0.5) continue;
      const cos = (dx * fx + dy * fy) / (d || 1);
      const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (d > 1.2 && ang > m.arc) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, m.reach + 2)) continue;
      hits.push({ gr, d });
    }
    if (!hits.length) { g.audio.swing(); return; }
    hits.sort((a, b) => a.d - b.d);
    const wide = m.arc > 0.9;
    const targets = wide ? hits.slice(0, 3) : hits.slice(0, 1);
    const finisher = idx === (MOVES[p.weapon] || MOVES.fists).length - 1;
    for (const { gr } of targets) {
      const up = (p.weapon === 'machete' && p.upgrades?.edge ? 1.3 : 1) * (p.weapon === 'spear' && p.upgrades?.tip ? 1.35 : 1);
      const dmg = m.dmg * up * (p.running ? 1.1 : 1) * (0.92 + Math.random() * 0.16);
      this.damageGriever(gr, dmg, m.stagger, finisher ? 1.6 : 1);
    }
    g.audio.swing();
    g.hitStop = finisher ? 0.085 : 0.05;
    g.camKick = { x: (Math.random() - 0.5) * 0.02, y: finisher ? -0.035 : -0.018, t: 0.16 };
  }

  damageGriever(gr, dmg, stagger, knock = 1) {
    const g = this.game, p = g.player;
    const killed = gr.takeHit(dmg, p.x, p.y, g.world, stagger, knock);
    g.audio.hit();
    g.hitMarker = 0.22;
    this.splatter(gr.x, gr.y, 1.25, p.x, p.y, killed ? 26 : 12);
    if (killed) {
      g.kills++;
      g.audio.gdie();
      g.slowMo = 0.35;
      g.toast(`☠ Griever abatido (${g.kills})`, 2.2);
      g.onKill?.(gr);
    }
    return killed;
  }

  splatter(x, y, h, fromX, fromY, n) {
    const g = this.game;
    const dx = x - fromX, dy = y - fromY, d = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < n; i++) {
      const sp = 2 + Math.random() * 5;
      const a = (Math.random() - 0.5) * 1.6;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ux = (dx / d) * ca - (dy / d) * sa, uy = (dx / d) * sa + (dy / d) * ca;
      this.blood.push(new Blood(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, h + (Math.random() - 0.5) * 0.6,
        ux * sp, uy * sp, 1 + Math.random() * 3.5, g.player.floor, 0.06 + Math.random() * 0.12));
    }
    if (this.blood.length > 260) this.blood.splice(0, this.blood.length - 260);
  }

  fireArrow(draw) {
    const g = this.game, p = g.player;
    p.arrows--;
    const sp = BOW.speedMin + (BOW.speedMax - BOW.speedMin) * draw;
    const cp = Math.cos(p.pitch), sp2 = Math.sin(p.pitch);
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    const a = new Arrow(p.x + fx * 0.5, p.y + fy * 0.5, 1.5, fx * cp * sp, fy * cp * sp, sp2 * sp + 0.6, p.floor, draw);
    this.arrows.push(a);
    p.shotT = 0;
    g.audio.bowShot?.(draw);
    g.camKick = { x: 0, y: -0.012 * draw, t: 0.12 };
  }

  updateArrows(dt) {
    const g = this.game, w = g.world, p = g.player;
    for (const a of this.arrows) {
      a.t += dt;
      if (a.stuckTo) {
        const gr = a.stuckTo;
        if (gr.dead && gr.deadT > 2.2) a.dead = true;
        a.x = gr.x + a.ox; a.y = gr.y + a.oy;
        continue;
      }
      if (a.stuck) {
        if (a.t > ARROW_LIFE) a.dead = true;
        // recoger flechas clavadas en el suelo/muro cercano
        if (a.floor === p.floor && Math.hypot(a.x - p.x, a.y - p.y) < 1.3 && p.weapons.includes('bow')) {
          a.dead = true; p.arrows++; g.audio.pickup(); g.toast(`🏹 Flecha recuperada (${p.arrows})`, 1.2);
        }
        continue;
      }
      // integración en sub-pasos (rápidas: evitar atravesar muros)
      const steps = 3;
      for (let s = 0; s < steps && !a.stuck && !a.stuckTo; s++) {
        const h = dt / steps;
        a.vh -= BOW.gravity * h;
        a.x += a.vx * h; a.y += a.vy * h; a.h += a.vh * h;
        a.yaw = Math.atan2(a.vy, a.vx);
        a.pitch = Math.atan2(a.vh, Math.hypot(a.vx, a.vy));
        if (a.h <= 0.03) { a.h = 0.03; a.stuck = true; a.t = 0; break; }
        if (w.isBlocked(a.floor, a.x, a.y)) {
          a.x -= a.vx * h * 0.6; a.y -= a.vy * h * 0.6;
          a.stuck = true; a.t = 0; g.audio.thunk?.(); break;
        }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== a.floor) continue;
          if (Math.hypot(gr.x - a.x, gr.y - a.y) < 1.25 && a.h > 0.2 && a.h < 2.5) {
            const dmg = (BOW.dmgMin + (BOW.dmgMax - BOW.dmgMin) * a.power) * (g.player.upgrades?.bone ? 1.25 : 1);
            this.damageGriever(gr, dmg, a.power > 0.8 ? 0.6 : 0.25, 0.6);
            a.stuckTo = gr; a.ox = a.x - gr.x; a.oy = a.y - gr.y; a.oh = a.h;
            g.hitStop = 0.04;
            break;
          }
        }
      }
      if (a.t > 6) a.dead = true;
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
  }

  updateBlood(dt) {
    for (const b of this.blood) {
      b.t += dt;
      if (!b.ground) {
        b.vh -= 14 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.vh * dt;
        if (b.h <= 0.02) { b.h = 0.02; b.ground = true; b.life = 6 + Math.random() * 4; b.t = 0; }
      }
    }
    this.blood = this.blood.filter((b) => b.t < b.life);
  }
}
