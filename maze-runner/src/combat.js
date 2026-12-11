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

import { dmgMul } from './variants.js';
import { G_RADIUS, Flare } from './entities.js';
import { BOWS, ARROWS } from './gearstats.js';
import { handsBusy, isAir } from './moveset.js';
import { weaponStats, bowMods } from './gearcalc.js';
import { wear } from './inventory.js';
import { WEAPON_DEFS } from './data/items.js';
import { hitTypeOfMoves, familyOf, afterHit, alphaTitle } from './creatures.js';

// M6A: arcos únicos hechos sobre un diseño de siempre (Arco del Vigía…)
const WEAPON_BOWS = Object.fromEntries(Object.values(WEAPON_DEFS).filter((d) => d.bowBase).map((d) => [d.id, { base: d.bowBase, stats: d.stats }]));

/** v15: características del arco equipado (diseños del otro Claude).
    stats.dmg (35..70) → daño a tensión máxima ×1,5; drawTime; range → velocidad. */
/** v15: multiplicadores de la hoja equipada (el Machete del Área = ×1). */
// M6A: el cálculo vive en src/gearcalc.js (rareza, afijos, variante,
// desgaste y familia); esto queda por compatibilidad
export function bladeStats(p) {
  const w = weaponStats(p, 'blade');
  return { dmg: w.dmg, speed: w.speed, reach: w.reach };
}

/** M6A: estadísticas del arma del tipo que se empuña ('machete' | 'spear'), o null. */
export function heldStats(p, weapon = p.weapon) {
  return weapon === 'machete' ? weaponStats(p, 'blade') : weapon === 'spear' ? weaponStats(p, 'spear') : null;
}

/** M6A: juego de golpes del arma empuñada (las hojas, el de su familia). */
export function movesFor(p, weapon = p.weapon) {
  if (weapon === 'machete') return MOVES[weaponStats(p, 'blade').moves] || MOVES.machete;
  return MOVES[weapon] || MOVES.fists;
}

export function bowStats(p) {
  const d = BOWS[p.bowId] || (WEAPON_BOWS[p.bowId] && BOWS[WEAPON_BOWS[p.bowId].base]);
  if (!d) return { drawTime: BOW.drawTime, dmgMax: BOW.dmgMax, speedMax: BOW.speedMax };
  const st = WEAPON_BOWS[p.bowId]?.stats || d.stats, M = bowMods(p);
  return { drawTime: st.drawTime * M.draw, dmgMax: st.dmg * 1.5 * dmgMul(p, 'bow', p.runDiff) * M.dmg, speedMax: BOW.speedMax * Math.sqrt(st.range / 52), crit: M.crit, critMul: M.critMul, assist: M.assist };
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
  /* M6A: identidad por familia (data/items.js FAMILIES.moves). Mismas
     animaciones (nombres de actor3d/viewmodel), otro ritmo, alcance y arco. */
  // daga y cuchillo: rapidísima, corta, barata; remata con una puñalada
  daga: [
    { anim: 'slashR', wind: 0.08, act: 0.08, rec: 0.17, dmg: 26, reach: 1.95, arc: 0.95, lunge: 0.3, stagger: 0.1, cost: 4 },
    { anim: 'rise', wind: 0.07, act: 0.08, rec: 0.18, dmg: 26, reach: 1.95, arc: 0.95, lunge: 0.3, stagger: 0.1, cost: 4 },
    { anim: 'slashR', wind: 0.09, act: 0.08, rec: 0.2, dmg: 30, reach: 2.0, arc: 0.9, lunge: 0.35, stagger: 0.15, cost: 4 },
    { anim: 'thrust', wind: 0.12, act: 0.09, rec: 0.3, dmg: 44, reach: 2.1, arc: 0.4, lunge: 0.55, stagger: 0.4, cost: 6 },
  ],
  // espadas: equilibradas; el remate es una estocada con alcance
  espada: [
    { anim: 'slashR', wind: 0.12, act: 0.11, rec: 0.25, dmg: 31, reach: 2.6, arc: 1.1, lunge: 0.4, stagger: 0.25, cost: 7 },
    { anim: 'rise', wind: 0.11, act: 0.11, rec: 0.27, dmg: 33, reach: 2.6, arc: 1.1, lunge: 0.4, stagger: 0.28, cost: 7 },
    { anim: 'thrust', wind: 0.18, act: 0.1, rec: 0.36, dmg: 52, reach: 3.0, arc: 0.45, lunge: 0.75, stagger: 0.65, cost: 10 },
  ],
  // espada pesada: barridos anchos y lentos, golpea a varios
  pesada: [
    { anim: 'sweep', wind: 0.28, act: 0.14, rec: 0.42, dmg: 40, reach: 2.9, arc: 1.5, lunge: 0.3, stagger: 0.55, cost: 11 },
    { anim: 'rise', wind: 0.24, act: 0.13, rec: 0.44, dmg: 42, reach: 2.9, arc: 1.3, lunge: 0.35, stagger: 0.6, cost: 11 },
    { anim: 'chop', wind: 0.38, act: 0.12, rec: 0.58, dmg: 72, reach: 3.0, arc: 0.7, lunge: 0.6, stagger: 1.2, cost: 15 },
  ],
  // hacha ligera: golpes secos, recuperación lenta, remate devastador
  hacha: [
    { anim: 'slashR', wind: 0.17, act: 0.1, rec: 0.36, dmg: 34, reach: 2.3, arc: 0.95, lunge: 0.4, stagger: 0.4, cost: 8 },
    { anim: 'chop', wind: 0.2, act: 0.1, rec: 0.42, dmg: 38, reach: 2.3, arc: 0.6, lunge: 0.45, stagger: 0.5, cost: 8 },
    { anim: 'chop', wind: 0.3, act: 0.1, rec: 0.55, dmg: 64, reach: 2.4, arc: 0.6, lunge: 0.6, stagger: 0.95, cost: 12 },
  ],
  // hacha de guerra (dos manos): sólo dos golpes, enormes
  hacha_guerra: [
    { anim: 'sweep', wind: 0.3, act: 0.14, rec: 0.48, dmg: 50, reach: 2.85, arc: 1.45, lunge: 0.3, stagger: 0.7, cost: 13 },
    { anim: 'chop', wind: 0.42, act: 0.12, rec: 0.62, dmg: 84, reach: 2.95, arc: 0.6, lunge: 0.6, stagger: 1.3, cost: 17 },
  ],
  // maza: golpes cortos y pesados que atraviesan corazas (pen/crack en la familia)
  maza: [
    { anim: 'chop', wind: 0.19, act: 0.1, rec: 0.34, dmg: 34, reach: 2.3, arc: 0.7, lunge: 0.4, stagger: 0.5, cost: 8 },
    { anim: 'rise', wind: 0.17, act: 0.1, rec: 0.36, dmg: 34, reach: 2.3, arc: 0.8, lunge: 0.4, stagger: 0.5, cost: 8 },
    { anim: 'chop', wind: 0.28, act: 0.1, rec: 0.5, dmg: 58, reach: 2.35, arc: 0.6, lunge: 0.55, stagger: 1.0, cost: 12 },
  ],
  // martillo: dos golpes lentísimos que derriban
  martillo: [
    { anim: 'chop', wind: 0.3, act: 0.11, rec: 0.46, dmg: 46, reach: 2.4, arc: 0.7, lunge: 0.45, stagger: 0.9, cost: 12 },
    { anim: 'chop', wind: 0.44, act: 0.12, rec: 0.62, dmg: 80, reach: 2.45, arc: 0.6, lunge: 0.6, stagger: 1.5, cost: 17 },
  ],
  // bastón: poco daño, mucho control y alcance
  baston: [
    { anim: 'sweep', wind: 0.14, act: 0.12, rec: 0.28, dmg: 22, reach: 2.9, arc: 1.4, lunge: 0.25, stagger: 0.5, cost: 5 },
    { anim: 'thrust', wind: 0.13, act: 0.1, rec: 0.28, dmg: 24, reach: 3.2, arc: 0.4, lunge: 0.45, stagger: 0.55, cost: 5 },
    { anim: 'sweep', wind: 0.22, act: 0.14, rec: 0.4, dmg: 34, reach: 2.9, arc: 1.5, lunge: 0.3, stagger: 1.05, cost: 8 },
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
const ARROW_LIFE = 240;
const WALL_TOP = 40;       // los muros del Laberinto son altísimos
/** Árbol del Área que ocupa la celda (x, y), si lo hay. */
function treeAt(w, cx, cy) {
  if (!w._treeMap) { w._treeMap = new Map(); for (const t of w.decor?.trees || []) w._treeMap.set(Math.floor(t.y) * w.W + Math.floor(t.x), t); }
  return w._treeMap.get(cy * w.W + cx) || null;
}   // clavadas: brillan y esperan a que las recojas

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
    this.shocks = [];      // v16: ondas del pisotón del Bruto
    this.aimTarget = null; // Griever al que atrae la ayuda al apuntar
  }

  reset() { this.arrows = []; this.blood = []; this.sparks = []; this.splinters = []; this.shocks = []; this.aimTarget = null; }

  /** v16: onda del pisotón del Bruto (anillo de polvo y piedrecillas). */
  shockwave(x, y, floor, r) {
    (this.shocks || (this.shocks = [])).push({ x, y, floor, r, t: 0 });
    this.game.audio.quake?.();
    for (let i = 0; i < 3; i++) this.sparkBurst(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 0.1, floor, 6, 0x9a8a72);
  }

  get busy() { return !!this.game.player?.atk; }

  /** Llamado cada frame desde Game.update con el dt de simulación. */
  update(dt) {
    const g = this.game, p = g.player, inp = g.input, w = g.world;
    // M5B: trepando, colgado o saltando un obstáculo el arma va guardada; sentado, también
    const busy = handsBusy(p) || !!p.resting;
    const pressed = inp.consume('attack') && !busy;
    const held = inp.attackHeld && !busy;
    if (busy) { p.atk = null; p.draw = 0; }

    // ---- esquiva
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (inp.consume('dodge') && !busy && !isAir(p)) this.tryDodge();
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
    if (this.shocks?.length) { for (const s of this.shocks) s.t += dt; this.shocks = this.shocks.filter((s) => s.t < 0.6); }
  }

  /** Ayuda suave al apuntar: si un Griever está casi en la mira, la mirada se
      desliza hacia él (no lo fija: si apartas el dedo, se suelta). */
  aimAssist(dt) {
    const g = this.game, p = g.player, w = g.world;
    this.aimTarget = null;
    if (p.assist === false) return;
    let best = null, bestA = BOW.assistCone * (p.weapon === 'bow' ? (bowStats(p).assist || 1) : 1);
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
    const g = this.game, p = g.player, w = g.world;
    const sp = BOW.speedMin + (bowStats(p).speedMax - BOW.speedMin) * draw;
    const cp = Math.cos(p.pitch), sp2 = Math.sin(p.pitch);
    const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
    const x0 = p.x + fx * 0.5, y0 = p.y + fy * 0.5, h0 = 1.45;
    // v15.2: la flecha va a donde marca la mira: punto que ve la mirada
    // (muro, suelo o Griever, hasta 70 m) y compensación de la caída
    const ex = p.x, ey = p.y, eh = 1.6;
    let tx = ex + fx * cp * 70, ty = ey + fy * cp * 70, th = eh + sp2 * 70;
    for (let d = 1; d <= 70; d += 0.35) {
      const x = ex + fx * cp * d, y = ey + fy * cp * d, h = eh + sp2 * d;
      const tr = p.floor === 0 ? treeAt(w, Math.floor(x), Math.floor(y)) : null;
      let hit = h <= 0.05 || (tr ? Math.hypot(x - tr.x, y - tr.y) < 0.3 * tr.s && h < 6 : (h < WALL_TOP && w.isBlocked(p.floor, Math.floor(x), Math.floor(y))));
      if (!hit) for (const gr of g.grievers) {
        if (gr.active && gr.floor === p.floor && h > 0.2 && h < 2.4 && Math.hypot(gr.x - x, gr.y - y) < 1.1) { hit = true; break; }
      }
      if (hit) { tx = x; ty = y; th = Math.max(0.05, h); break; }
    }
    let dx = tx - x0, dy = ty - y0, dh = th - h0;
    const horiz = Math.hypot(dx, dy) || 0.001, dist = Math.hypot(horiz, dh);
    const t = dist / sp;
    dh += 0.5 * BOW.gravity * t * t;                   // apunta un poco más alto
    const l = Math.hypot(dx, dy, dh) || 1;
    return { x: x0, y: y0, h: h0, vx: dx / l * sp, vy: dy / l * sp, vh: dh / l * sp };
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
    for (let i = 0; i < 360 && !hit; i++) {
      vh -= BOW.gravity * step;
      x += vx * step; y += vy * step; h += vh * step;
      if (h <= 0.03) { hit = { x, y, h: 0.03, kind: 'ground' }; break; }
      const tr = p.floor === 0 ? treeAt(w, Math.floor(x), Math.floor(y)) : null;
      if (tr) { if (Math.hypot(x - tr.x, y - tr.y) < 0.3 * tr.s && h < 6) { hit = { x, y, h, kind: 'wall' }; break; } }
      else if (h < WALL_TOP && w.isBlocked(p.floor, Math.floor(x), Math.floor(y))) { hit = { x, y, h, kind: 'wall' }; break; }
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
    p.stamina = Math.max(0, p.stamina - DODGE.cost * (p.gearMods?.dodge ?? 1));   // M6A: peso del equipo
    p.atk = null; p.draw = 0;
    g.audio.dodge?.();
  }

  get invulnerable() {
    const p = this.game.player;
    return !!(p.dodge && p.dodge.t < DODGE.iframes) || p.graceT > 0;
  }

  startMove(i) {
    const g = this.game, p = g.player;
    const list = movesFor(p);
    i = Math.min(i, list.length - 1);
    const m = list[i];
    if (p.stamina < 3) { g.toast('Sin resistencia…', 1); return; }
    // M6A: el coste depende de la familia (daga barata, martillo caro) y de los afijos
    p.stamina = Math.max(0, p.stamina - m.cost * (heldStats(p)?.stamina ?? 1));
    // M4.1: en tercera persona el golpe va hacia donde empujas el joystick
    // o, si no lo tocas, hacia donde mira el cuerpo (corres hacia la cámara
    // y golpeas lo que tienes delante). M6A: solo hay tercera persona.
    p.atkDir = p.body == null ? p.dir : p.moving && p.moveAng != null ? p.moveAng : p.body;
    p.atk = { move: m, i, t: 0, hitDone: false, queued: false, weapon: p.weapon, list, id: (p.atkId = (p.atkId || 0) + 1) };
    p.attackT = 0;
  }

  stepMove(dt) {
    const g = this.game, p = g.player, w = g.world;
    const a = p.atk, m = a.move;
    if (a.weapon !== p.weapon) { p.atk = null; return; }
    a.t += dt * (heldStats(p, a.weapon)?.speed ?? 1);
    // embestida durante el impacto: el cuerpo acompaña al arma
    if (a.t > m.wind && a.t < m.wind + m.act) {
      const sp = m.lunge / m.act;
      const ad = p.atkDir ?? p.dir;
      shove(p, w, Math.cos(ad) * sp * dt, Math.sin(ad) * sp * dt);
    }
    if (!a.hitDone && a.t >= m.wind + m.act * 0.35) { a.hitDone = true; this.resolveHit(m, a.i, a.list); }
    const list = a.list || movesFor(p, a.weapon);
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

  /** M6A: ¿pasillo estrecho a los lados del golpe? (las armas largas barren menos) */
  _narrow(p, ad) {
    const w = this.game.world, px = -Math.sin(ad), py = Math.cos(ad);
    const side = (k) => w.isBlocked(p.floor, Math.floor(p.x + px * k), Math.floor(p.y + py * k));
    return (side(1.15) || side(0.8)) && (side(-1.15) || side(-0.8));
  }

  resolveHit(m0, idx, list0) {
    const g = this.game, p = g.player, w = g.world;
    // M6A: alcance, daño, crítico y penetración del arma empuñada (src/gearcalc.js)
    const S = heldStats(p);
    let m = S ? { ...m0, reach: m0.reach * S.reach } : m0;
    const ad = p.atkDir ?? p.dir;
    // armas largas en un pasillo estrecho: el barrido choca con los muros
    let cramped = false;
    if (S && S.narrow < 1 && m.arc > 0.9 && this._narrow(p, ad)) {
      cramped = true;
      m = { ...m, arc: m.arc * S.narrow, dmg: m.dmg * (0.5 + 0.5 * S.narrow) };
      if (!(this._narrowMsgT > g.time)) { this._narrowMsgT = g.time + 12; g.toast('↔ Pasillo estrecho: el arma choca con los muros. Golpea de punta', 1.8); }
      this.sparkBurst(p.x + Math.cos(ad) * 0.8, p.y + Math.sin(ad) * 0.8, 1.2, p.floor, 6, 0xffd890);
    }
    const fx = Math.cos(ad), fy = Math.sin(ad);
    const hits = [];
    for (const gr of g.grievers) {
      if (!gr.active || gr.floor !== p.floor) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > m.reach + (gr.rad || G_RADIUS) + 0.5) continue;
      if ((p.z || 0) > 1.6) continue;   // M5B: desde lo alto la hoja no llega (el arco sí)
      const cos = (dx * fx + dy * fy) / (d || 1);
      const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (d > 1.2 && ang > m.arc) continue;
      if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, m.reach + 2)) continue;
      hits.push({ gr, d });
    }
    g.explore?.meleeHit(m.reach, m.arc); // v17: escarabajos de CRUEL en los muros
    if (!hits.length) { g.audio.swing(); return; }
    hits.sort((a, b) => a.d - b.d);
    const wide = m.arc > 0.9 && !cramped;
    const targets = wide ? hits.slice(0, 3) : hits.slice(0, 1);
    const finisher = idx === (list0 || movesFor(p)).length - 1;
    let crit = false;
    for (const { gr } of targets) {
      const up = (S ? S.dmg : 1) * (p.weapon === 'machete' && p.upgrades?.edge ? 1.3 : 1) * (p.weapon === 'spear' && p.upgrades?.tip ? 1.35 : 1);
      let dmg = m.dmg * up * (p.upgrades?.temper ? 1.15 : 1) * (p.running ? 1.1 : 1) * (0.92 + Math.random() * 0.16);
      if (finisher && S) dmg *= S.finisher;
      const c = S && Math.random() < S.crit;
      if (c) { dmg *= S.critMul; crit = true; }
      const htype = hitTypeOfMoves(p.weapon === 'machete' ? weaponStats(p, 'blade').moves || 'machete' : p.weapon === 'spear' ? 'spear' : 'fists');   // M6C (E2)
      this.damageGriever(gr, dmg, m.stagger * (S?.stagger ?? 1), finisher ? 1.6 : 1, S ? { pen: S.pen, crack: S.crack, back: S.back, type: htype } : { type: htype });
      // M6B-2: armas que hacen sangrar (dentadas, ganchos) o queman (brasas del guardián)
      if (S?.bleed && !gr.dead && Math.random() < S.bleed) gr.bleedT = Math.max(gr.bleedT || 0, 3.5);
      if (S?.burn && !gr.dead && Math.random() < S.burn) gr.burnT = Math.max(gr.burnT || 0, 3);
    }
    // M6A: el arma se gasta con cada golpe que acierta
    if (S) wear(g, p.weapon === 'spear' ? 'spear' : 'blade', 0.5 * targets.length);
    if (crit) { g.hitMarker = 0.32; this.sparkBurst(targets[0].gr.x, targets[0].gr.y, 1.4, p.floor, 10, 0xfff0a0); if (!(this._critMsgT > g.time)) { this._critMsgT = g.time + 5; g.toast('✦ ¡Golpe crítico!', 1); } }
    g.audio.swing();
    g.hitStop = finisher || crit ? 0.085 : 0.05;
    g.camKick = { x: (Math.random() - 0.5) * 0.02, y: finisher ? -0.035 : -0.018, t: 0.16 };
  }

  damageGriever(gr, dmg, stagger, knock = 1, hitOpts = null) {
    const g = this.game, p = g.player;
    // v15.2: el nivel del corredor sube el daño; por la espalda (o mientras
    // huye herido) el Griever no se protege: ×1.5 y se tambalea más
    dmg *= p.lvlDmg || 1;
    if (gr.fx !== undefined) {
      const bx = p.x - gr.x, by = p.y - gr.y, bl = Math.hypot(bx, by) || 1;
      if ((bx * gr.fx + by * gr.fy) / bl < -0.25 || gr.fleeT > 0) {
        const bk = hitOpts?.back || 1.5;
        dmg *= bk; stagger += 0.25;
        if (!(this._backMsgT > g.time)) { this._backMsgT = g.time + 6; g.toast(`🎯 ¡Por la espalda! ×${String(Math.round(bk * 10) / 10).replace('.', ',')}`, 1.2); }
      }
    }
    const killed = gr.takeHit(dmg, p.x, p.y, g.world, stagger, knock, hitOpts);
    // M6C (E2): punto débil (aviso la primera vez; el diario lo apunta) y reacción al quedar malherida
    if (gr.spec && hitOpts?.type !== 'dot') {
      if (gr.lastWeak) {
        g.hitMarker = 0.3;
        g.eco?.know?.(gr.spec, 'weak');
        if (!(this._weakMsgT > g.time)) { this._weakMsgT = g.time + 8; const F = familyOf(gr); g.toast(`🎯 ¡Punto débil! ${F ? F.weak.text[0].toUpperCase() + F.weak.text.slice(1) : ''}`, 1.8); }
      }
      if (!killed) afterHit(gr, g, p.x, p.y);
    }
    if (gr.cracked) {
      // M5B: la coraza cede tras varios golpes: unos segundos para golpear de frente
      g.audio.clank?.(); g.hitStop = Math.max(g.hitStop, 0.09);
      this.sparkBurst(gr.x, gr.y, 1.8, gr.floor, 22, 0xffb060);
      g.toast('💥 ¡La coraza se agrieta! Ahora, de frente', 1.6);
    }
    // M6B-2 (corrección): un golpe que remata contra la coraza también cuenta como baja y suelta su botín
    if (gr.lastBlock && !killed) {
      // v16: la coraza del Bruto desvía el golpe (chispas, sin sangre)
      g.audio.clank?.();
      this.sparkBurst(gr.x - (gr.x - p.x) * 0.35, gr.y - (gr.y - p.y) * 0.35, 1.6, gr.floor, 12, 0xffd890);
      g.hitMarker = 0.12;
      if (!(this._blockMsgT > g.time)) { this._blockMsgT = g.time + 7; g.toast('🛡 ¡La coraza lo desvía! Rodéalo: golpea costados o espalda', 2); }
      g.lastHitGriever = gr; g.lastHitT = 4;
      return killed;
    }
    g.audio.hit(stagger >= 0.6 || knock > 1.2, gr.x, gr.y);
    g.hitMarker = 0.22;
    this.splatter(gr.x, gr.y, 1.25, p.x, p.y, killed ? 26 : 12);
    g.lastHitGriever = gr; g.lastHitT = 4;
    if (killed) {
      g.kills++;
      g.audio.gdie();
      g.slowMo = 0.35;
      g.toast(`☠ ${gr.alpha ? alphaTitle(gr, gr.V) : gr.V?.name || "Griever"} abatido (${g.kills})`, 2.2);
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
    const BS = bowStats(p);
    a.dmgMax = BS.dmgMax + (ARROWS[type]?.stats.dmg || 0);
    // M6A: crítico del arco (se decide al soltar) y desgaste por disparo
    a.crit = BS.crit && Math.random() < BS.crit ? BS.critMul : 0;
    wear(g, 'bow', 0.5);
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
        if (a.wobble > 0) a.wobble = Math.max(0, a.wobble - dt * 2.2);
        if (a.floor === p.floor && a.h < 3.1 && Math.hypot(a.x - p.x, a.y - p.y) < 1.4 && p.weapons.includes('bow')) {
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
        if (a.bounced) { a.tumble = (a.tumble || 0) + a.spin * h; a.pitch += a.tumble; a.yaw += a.tumble * 0.4; }
        if (a.h <= 0.03) {
          a.h = 0.03; a.stuck = true; a.t = 0;
          // de rebote o casi plana: queda tumbada en el suelo, no clavada
          if (a.bounced || a.pitch > -0.35) { a.lying = true; a.pitch = 0.04; a.yaw += a.bounced ? (Math.random() - 0.5) * 1.2 : 0; }
          else a.wobble = 0.7;
          this.sparkBurst(a.x, a.y, 0.05, a.floor, 5, 0x9a8a6a);
          this.arrowEffect(a, null);
          this.maybeBreak(a, (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          break;
        }
        // v15.2: los árboles del Área chocan con su tronco (no con la celda)
        const tree = a.floor === 0 ? treeAt(w, Math.floor(a.x), Math.floor(a.y)) : null;
        if (tree) {
          const r = 0.3 * tree.s, dx = a.x - tree.x, dy = a.y - tree.y;
          if (Math.hypot(dx, dy) < r && a.h < 6) {
            const l = Math.hypot(dx, dy) || 1;
            const sp = Math.hypot(a.vx, a.vy) || 1;
            a.x = tree.x + dx / l * (r - 0.05); a.y = tree.y + dy / l * (r - 0.05);
            a.stuck = true; a.t = 0; a.wobble = 1; a.inWall = true; g.audio.thunk?.(a.x, a.y, 'wood');
            this.sparkBurst(a.x - a.vx / sp * 0.1, a.y - a.vy / sp * 0.1, a.h, a.floor, 5, 0xb08a5a);
            this.arrowEffect(a, null);
            this.maybeBreak(a, 0.03);
            break;
          }
        } else if (a.h < WALL_TOP && w.isBlocked(a.floor, Math.floor(a.x), Math.floor(a.y))) {
          // v15.2: ¿de qué cara del bloque venía? (normal del impacto)
          const px = a.x - a.vx * h, py = a.y - a.vy * h;
          const hitX = w.isBlocked(a.floor, Math.floor(a.x), Math.floor(py));
          const hitY = w.isBlocked(a.floor, Math.floor(px), Math.floor(a.y));
          let nx = 0, ny = 0;
          if (hitX && !hitY) nx = -Math.sign(a.vx); else if (hitY && !hitX) ny = -Math.sign(a.vy);
          else { nx = -Math.sign(a.vx); ny = -Math.sign(a.vy); const l = Math.SQRT2; nx /= l; ny /= l; }
          const sp = Math.hypot(a.vx, a.vy, a.vh) || 1;
          const cosI = -(a.vx * nx + a.vy * ny) / sp;          // 1 = de frente
          const prop = w.typeAt(a.floor, Math.floor(a.x), Math.floor(a.y)) === 6; // árbol/choza: madera
          a.x = px; a.y = py;
          // madera o de frente con fuerza → se clava; de refilón o floja → rebota
          if (prop || (cosI > 0.55 && a.power > 0.45) || (cosI > 0.8 && a.power > 0.25)) {
            // la punta entra unos centímetros en el muro
            const step = 0.02;
            for (let k = 0; k < 30 && !w.isBlocked(a.floor, Math.floor(a.x + a.vx / sp * step), Math.floor(a.y + a.vy / sp * step)); k++) { a.x += a.vx / sp * step; a.y += a.vy / sp * step; }
            a.x += a.vx / sp * 0.04; a.y += a.vy / sp * 0.04;
            a.stuck = true; a.t = 0; a.wobble = 1; a.inWall = true; g.audio.thunk?.(a.x, a.y, prop ? 'wood' : 'stone');
            this.sparkBurst(a.x, a.y, a.h, a.floor, prop ? 5 : 9, prop ? 0xb08a5a : 0xffd08a);
            this.arrowEffect(a, null);
            this.maybeBreak(a, prop ? 0.03 : (ARROWS[a.type]?.stats.breakChance ?? 0.35) * (BOW.breakWall / BOW.breakGriever));
          } else {
            // rebote: refleja la componente normal (amortiguada) y pierde fuerza
            const vn = a.vx * nx + a.vy * ny;
            a.vx = (a.vx - 1.6 * vn * nx) * 0.35; a.vy = (a.vy - 1.6 * vn * ny) * 0.35; a.vh *= 0.35;
            a.vx += (Math.random() - 0.5) * 1.2; a.vy += (Math.random() - 0.5) * 1.2;
            a.bounced = (a.bounced || 0) + 1; a.spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10);
            a.power *= 0.3;
            g.audio.thunk?.(a.x, a.y, 'stone');
            this.sparkBurst(a.x, a.y, a.h, a.floor, 7, 0xffe0a0);
            if (Math.random() < (a.shots >= BOW.maxShots ? 0.25 : 0.04)) { this.maybeBreak(a, 1); }
          }
          break;
        }
        if (g.explore?.arrowHit(a)) { a.vx *= 0.75; a.vy *= 0.75; }
        for (const gr of g.grievers) {
          if (!gr.active || gr.floor !== a.floor) continue;
          const sc = gr.V?.scale || 1, jh = gr.jumpH || 0;
          if (Math.hypot(gr.x - a.x, gr.y - a.y) < 1.25 * sc && a.h > 0.2 * sc + jh && a.h < 2.5 * sc + jh) {
            const dmg = Math.max(5, (BOW.dmgMin + ((a.dmgMax ?? BOW.dmgMax) - BOW.dmgMin) * a.power)) * (g.player.upgrades?.bone ? 1.25 : 1) * (a.crit || 1);
            if (a.crit) { g.hitMarker = 0.32; if (!(this._critMsgT > g.time)) { this._critMsgT = g.time + 5; g.toast('✦ ¡Flecha crítica!', 1); } }
            const eff = ARROWS[a.type]?.stats.effect;
            // M6B-2: la reforzada empuja (más retroceso y aturdimiento)
            this.damageGriever(gr, dmg, (a.power > 0.8 ? 0.6 : 0.25) + (eff === 'perfora' ? 0.3 : 0) + (eff === 'empuje' ? 0.4 : 0), eff === 'empuje' ? 2.2 : 0.6, { type: 'perfora' });
            g.audio.arrowFlesh?.(a.x, a.y);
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
    if (Math.random() >= (a.shots >= BOW.maxShots ? Math.max(chance, 0.55) : chance)) return false;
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
    if (eff === 'luz') {
      // M6B-2: deja una luz verdosa donde se clava (45 s). Asusta poco: es un
      // cristal, no una llama. Como mucho 4 a la vez (se apaga la más vieja).
      if (g.flares) {
        const lum = g.flares.filter((f) => f.kind === 'luz');
        if (lum.length >= 4) lum[0].life = Math.min(lum[0].life, 0.5);
        const fl = new Flare(a.x - a.vx * 0.01, a.y - a.vy * 0.01, a.floor, 0, 0);
        Object.assign(fl, { life: 45, kind: 'luz', color: 0xd8f0a0, repel: 0.25, lightK: 7, range: 9 });
        g.flares.push(fl);
      }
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
