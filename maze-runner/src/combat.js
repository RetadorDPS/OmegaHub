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

import { G_RADIUS, Flare } from './entities.js';
import { BOWS, ARROWS, SWORDS, DEFAULT_BLADE, BLADE_BASE_DMG } from './gearstats.js';

/** v15: características del arco equipado (diseños del otro Claude).
    stats.dmg (35..70) → daño a tensión máxima ×1,5; drawTime; range → velocidad. */
/** v15: multiplicadores de la hoja equipada (el Machete del Área = ×1). */
export function bladeStats(p) {
  const d = SWORDS[p.bladeId] || SWORDS[DEFAULT_BLADE];
  if (!d) return { dmg: 1, speed: 1, reach: 1 };
  return { dmg: d.stats.dmg / BLADE_BASE_DMG, speed: d.stats.speed / 1.15, reach: d.stats.reach / 2.35 };
}

export function bowStats(p) {
  const d = BOWS[p.bowId];
  if (!d) return { drawTime: BOW.drawTime, dmgMax: BOW.dmgMax, speedMax: BOW.speedMax };
  const st = d.stats;
  return { drawTime: st.drawTime, dmgMax: st.dmg * 1.5, speedMax: BOW.speedMax * Math.sqrt(st.range / 52) };
}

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

/* v15: flechas más lentas (se ven volar), con estela; cada flecha aguanta 2
   disparos y puede romperse al impactar (35% en un Griever, 10% en muro o
   suelo) dejando astillas. */
export const BOW = {
  drawTime: 0.85, minDraw: 0.15, speedMin: 15, speedMax: 33, dmgMin: 22, dmgMax: 75, gravity: 6.2,
  breakGriever: 0.35, breakWall: 0.1, maxShots: 2,
  assistCone: 0.13, assistRange: 42,
};
export const DODGE = { dur: 0.32, iframes: 0.26, speed: 13, cost: 20, cd: 0.55 };

const QUEUE_OPEN = 0.5;  // fracción del impacto a partir de la cual se puede encadenar
const ARROW_LIFE = 240;   // clavadas: brillan y esperan a que las recojas

export class Arrow {
  constructor(x, y, h, vx, vy, vh, floor, power) {
    this.x = x; this.y = y; this.h = h;
    this.vx = vx; this.vy = vy; this.vh = vh;
    this.floor = floor; this.power = power;
    this.stuck = false; this.stuckTo = null; this.ox = 0; this.oy = 0; this.oh = 0;
    this.t = 0; this.dead = false;
    this.shots = 1;          // veces que esta flecha ha sido disparada
    this.trail = [];         // últimas posiciones (estela)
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
    this.sparks = [];      // chispas de impacto en piedra/metal
    this.splinters = [];   // astillas de flechas rotas
    this.aimTarget = null; // Griever al que atrae la ayuda al apuntar
  }

  reset() { this.arrows = []; this.blood = []; this.sparks = []; this.splinters = []; this.aimTarget = null; }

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
      // ✕ / clic derecho / Z: destensar sin disparar
      if (inp.consume('cancelAim') && p.draw > 0) { p.draw = 0; p.drawCancel = true; this.aimTarget = null; g.audio.click?.(); g.toast('✕ Disparo cancelado', 0.9); }
      if (!held) p.drawCancel = false;
      if (held && !p.drawCancel && p.arrows > 0 && !p.dodge) {
        if (p.draw === 0) g.audio.bowDraw?.();
        p.draw = Math.min(1, p.draw + dt / bowStats(p).drawTime);
        this.aimAssist(dt);
      } else if (p.draw > 0) {
        if (p.draw >= BOW.minDraw && p.arrows > 0) this.fireArrow(p.draw);
        p.draw = 0; this.aimTarget = null;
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

    if (p.weapon !== 'bow') inp.consume('cancelAim');
    this.updateArrows(dt);
    this.updateBlood(dt);
    this.updateDebris(dt);
  }

  /** Ayuda suave al apuntar: si un Griever está casi en la mira, la mirada se
      desliza hacia él (no lo fija: si apartas el dedo, se suelta). */
  aimAssist(dt) {
    const g = this.game, p = g.player, w = g.world;
    this.aimTarget = null;
    if (p.assist === false) return;
    let best = null, bestA = BOW.assistCone;
    for (const gr of g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy);
      if (d < 2 || d > BOW.assistRange) continue;
      let da = Math.atan2(dy, dx) - p.dir;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      // el cono se ensancha un poco de cerca (el Griever ocupa más)
      const cone = bestA * (d < 10 ? 1.6 : 1);
      if (Math.abs(da) > cone) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, d + 1)) continue;
      best = { gr, da, d }; bestA = Math.abs(da);
    }
    if (!best) return;
    this.aimTarget = best.gr;
    const pull = Math.min(Math.abs(best.da), dt * 0.55 * (1 - Math.abs(best.da) / (BOW.assistCone * 1.6)));
    p.dir += Math.sign(best.da) * Math.max(0, pull);
  }

  /** Posición y velocidad de salida de la flecha con la tensión dada. */
  launch(draw) {
    const p = this.game.player;
    const sp = BOW.speedMin + (bowStats(p).speedMax - BOW.speedMin) * draw;
    const cp = Math.cos(p.pitch), sp2 = Math.sin(p.pitch);
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    return { x: p.x + fx * 0.5, y: p.y + fy * 0.5, h: 1.45, vx: fx * cp * sp, vy: fy * cp * sp, vh: sp2 * sp + 0.6 };
  }

  /** Trayectoria prevista (línea punteada mientras tensas): puntos cada
      ~0.06 s hasta que choca con muro, suelo o Griever. */
  trajectory(draw, out = []) {
    const g = this.game, w = g.world, p = g.player;
    const L = this.launch(Math.max(BOW.minDraw, draw));
    let { x, y, h, vx, vy, vh } = L;
    out.length = 0;
    let hit = null;
    const step = 1 / 60;
    for (let i = 0; i < 160 && !hit; i++) {
      vh -= BOW.gravity * step;
      x += vx * step; y += vy * step; h += vh * step;
      if (h <= 0.03) { hit = { x, y, h: 0.03, kind: 'ground' }; break; }
      if (w.isBlocked(p.floor, x, y)) { hit = { x, y, h, kind: 'wall' }; break; }
      for (const gr of g.grievers) {
        if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
        if (Math.hypot(gr.x - x, gr.y - y) < 1.25 && h > 0.2 && h < 2.5) { hit = { x, y, h, kind: 'griever' }; break; }
      }
      if (i % 4 === 3) out.push({ x, y, h });
    }
    return { pts: out, hit };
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
    a.t += dt * (a.weapon === 'machete' ? bladeStats(p).speed : 1);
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

  resolveHit(m0, idx) {
    const g = this.game, p = g.player, w = g.world;
    // las hojas (src/designs/espadas.js) cambian el alcance del machete
    const m = p.weapon === 'machete' ? { ...m0, reach: m0.reach * bladeStats(p).reach } : m0;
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
      const up = (p.weapon === 'machete' ? bladeStats(p).dmg * (p.upgrades?.edge ? 1.3 : 1) : 1) * (p.weapon === 'spear' && p.upgrades?.tip ? 1.35 : 1);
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
    // flecha especial seleccionada (si quedan); si no, común
    let type = p.arrowType || 'flecha_comun';
    if (type !== 'flecha_comun' && !(p.ammo?.[type] > 0)) type = p.arrowType = 'flecha_comun';
    let worn = false;
    if (type === 'flecha_comun') {
      p.arrows--;
      // primero se gastan las flechas ya usadas (las nuevas, para luego)
      worn = p.arrowsWorn > 0;
      if (worn) p.arrowsWorn--;
      p.arrowsWorn = Math.min(p.arrowsWorn, p.arrows);
    } else p.ammo[type]--;
    const L = this.launch(draw);
    const a = new Arrow(L.x, L.y, L.h, L.vx, L.vy, L.vh, p.floor, draw);
    a.shots = worn ? 2 : 1;
    a.type = type;
    a.dmgMax = bowStats(p).dmgMax + (ARROWS[type]?.stats.dmg || 0);
    this.arrows.push(a);
    if (type === 'flecha_silbadora') g.audio.whistle?.();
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
          a.dead = true; g.audio.pickup();
          if (a.type && a.type !== 'flecha_comun') {
            p.ammo[a.type] = (p.ammo[a.type] || 0) + 1;
            g.toast(`🏹 ${ARROWS[a.type].name} recuperada (${p.ammo[a.type]})`, 1.5);
          } else {
            p.arrows++; p.arrowsWorn++;
            g.toast(`🏹 Flecha recuperada — gastada, aguanta 1 disparo más (${p.arrows})`, 1.5);
          }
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
        if (a.h <= 0.03) {
          a.h = 0.03; a.stuck = true; a.t = 0;
          this.sparkBurst(a.x, a.y, 0.05, a.floor, 5, 0x9a8a6a);
          this.arrowEffect(a, null);
          this.maybeBreak(a, (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          break;
        }
        if (w.isBlocked(a.floor, a.x, a.y)) {
          a.x -= a.vx * h * 0.6; a.y -= a.vy * h * 0.6;
          a.stuck = true; a.t = 0; g.audio.thunk?.();
          this.sparkBurst(a.x, a.y, a.h, a.floor, 9, 0xffd08a);
          this.arrowEffect(a, null);
          this.maybeBreak(a, (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          break;
        }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== a.floor) continue;
          if (Math.hypot(gr.x - a.x, gr.y - a.y) < 1.25 && a.h > 0.2 && a.h < 2.5) {
            const dmg = Math.max(5, (BOW.dmgMin + ((a.dmgMax ?? BOW.dmgMax) - BOW.dmgMin) * a.power)) * (g.player.upgrades?.bone ? 1.25 : 1);
            const eff = ARROWS[a.type]?.stats.effect;
            this.damageGriever(gr, dmg, (a.power > 0.8 ? 0.6 : 0.25) + (eff === 'perfora' ? 0.3 : 0), 0.6);
            this.sparkBurst(a.x, a.y, a.h, a.floor, 6, 0xff9a5a);
            this.arrowEffect(a, gr);
            a.stuckTo = gr; a.ox = a.x - gr.x; a.oy = a.y - gr.y; a.oh = a.h;
            g.hitStop = 0.04;
            this.maybeBreak(a, ARROWS[a.type]?.stats.breakChance ?? BOW.breakGriever);
            break;
          }
        }
        if (!a.stuck && !a.stuckTo) {
          // estela: una muestra por sub-paso
          a.trail.push(a.x, a.h, a.y);
          if (a.trail.length > 42) a.trail.splice(0, 3);
        }
      }
      if (a.t > 6 && !a.stuck && !a.stuckTo) a.dead = true;
    }
    // flechas clavadas en Grievers muertos: caen al suelo y se recogen
    for (const a of this.arrows) {
      if (a.stuckTo && a.stuckTo.dead && !a.dead) {
        a.x = a.stuckTo.x + a.ox * 0.6; a.y = a.stuckTo.y + a.oy * 0.6; a.h = 0.03;
        a.pitch = -0.25; a.stuckTo = null; a.stuck = true; a.t = 0;
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
    if (this.arrows.length > 60) this.arrows.splice(0, this.arrows.length - 60);
  }

  /** Al impactar, la flecha puede romperse: siempre en su 2º disparo; si no,
      con la probabilidad dada. Rota, deja astillas y no se recoge. */
  maybeBreak(a, chance) {
    if (a.shots < BOW.maxShots && Math.random() >= chance) return false;
    a.dead = true;
    if (a.stuckTo) a.stuckTo = null;
    const n = 5 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.6;
      this.splinters.push({ x: a.x, y: a.y, h: Math.max(0.05, a.h), vx: Math.cos(ang) * sp - a.vx * 0.05, vy: Math.sin(ang) * sp - a.vy * 0.05,
        vh: 1 + Math.random() * 2.5, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 22, len: 0.08 + Math.random() * 0.16,
        floor: a.floor, t: 0, life: 25 + Math.random() * 10, ground: false, head: i === 0 });
    }
    if (this.splinters.length > 160) this.splinters.splice(0, this.splinters.length - 160);
    this.game.audio.snap?.();
    return true;
  }

  /** Efecto especial de cada flecha al impactar (gr = Griever o null). */
  arrowEffect(a, gr) {
    const g = this.game;
    const eff = ARROWS[a.type]?.stats.effect;
    if (!eff || eff === 'ninguno') return;
    if (eff === 'veneno' && gr) { gr.slowT = 7; g.toast('☣ Veneno: el Griever se mueve más lento', 1.6); }
    if (eff === 'perfora' && gr) { gr.bleedT = 4; }
    if (eff === 'fuego') {
      if (gr) gr.burnT = 4.5;
      this.sparkBurst(a.x, a.y, Math.max(0.2, a.h), a.floor, 18, 0xff7a20);
      // arde en el suelo/muro un rato: los Grievers no cruzan el fuego
      if (g.flares) { const fl = new Flare(a.x - a.vx * 0.01, a.y - a.vy * 0.01, a.floor, 0, 0); fl.life = 6; fl.fire = true; g.flares.push(fl); }
    }
    if (eff === 'ruido') {
      // el silbido atrae a todos los Grievers cercanos al punto de impacto
      let n = 0;
      for (const o of g.grievers) {
        if (!o.active || o.dead || o.floor !== a.floor) continue;
        if (Math.hypot(o.x - a.x, o.y - a.y) > 50) continue;
        o.state = 2; o.lastX = a.x; o.lastY = a.y; o.alertTimer = 0; n++;
      }
      g.audio.whistle?.();
      if (n) g.toast(`📯 El silbato atrae a ${n} Griever${n > 1 ? 's' : ''} hacia allí`, 2.2);
    }
  }

  sparkBurst(x, y, h, floor, n, color) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      this.sparks.push({ x, y, h, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, vh: 1 + Math.random() * 3.5, floor, t: 0, life: 0.25 + Math.random() * 0.3, color });
    }
    if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120);
  }

  updateDebris(dt) {
    for (const s of this.sparks) {
      s.t += dt; s.vh -= 12 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.h = Math.max(0.02, s.h + s.vh * dt);
    }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const s of this.splinters) {
      s.t += dt;
      if (!s.ground) {
        s.vh -= 11 * dt; s.rot += s.spin * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt;
        if (s.h <= 0.015) { s.h = 0.015; s.ground = true; }
      }
    }
    this.splinters = this.splinters.filter((s) => s.t < s.life);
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
