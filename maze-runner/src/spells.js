/* =============================================================
   Maze Runner — Hechizos del mago (Misión 7B, entrega 2)

   Los hechizos son de verdad, como las flechas:
   · Proyectiles (orbe, bola de fuego, lanza de hielo, flechas de nada):
     vuelan con su velocidad, chocan con la piedra, los árboles y el
     suelo (World.circleBlocked) y dañan sólo a lo que tocan.
   · La descarga eléctrica salta de criatura en criatura SOLO si se ven
     (línea de visión): no atraviesa muros.
   · Las llamas (bola de fuego, muro de fuego) son luces del juego
     (game.flares, como la antorcha): iluminan el pasillo y las criaturas
     se apartan de ellas; queman lo que las pisa.
   · Onda de choque y barrera: empuje con la colisión real (shove) y
     escudo que absorbe el daño antes que la vida (game.damagePlayer).
   · Coste en móvil: sin luces nuevas (salvo el grupo de luces ya
     reservado para bengalas/antorchas), sin geometría: el dibujo son
     sprites del grupo de src/skillfx3d.js. Tope de 12 proyectiles.

   El daño de un hechizo: base del rango × nivel (lvlDmg, en
   damageGriever) × spellDmg (INT, pasivas, especialización) × poder del
   bastón (arcane.spell). Sin bastón también se lanza, a un 85 %.
   ============================================================= */

import { IMPL, pickTarget, pose, ensureWeapon, aimH } from './skills.js';
import { addEffect, hasEffect, mod } from './combatkit.js';
import { hurtOf, shove } from './combat.js';
import { arcaneOf } from './classes.js';
import { SPECS } from './data/classes.js';

const MAX_BOLTS = 12;
const specK = (p, key) => (p?.cls?.spec && SPECS[p.cls.spec]?.[key]) || 1;

/** Multiplicador de daño de un hechizo (sin el nivel: lo pone damageGriever). */
export function spellPower(p, kind) {
  const ar = arcaneOf(p);
  let k = mod(p, 'spellDmg') * (ar ? ar.spell : 0.85);
  if (kind === 'fire') k *= specK(p, 'fireK') * (ar?.fire || 1);
  if (kind === 'ice') k *= specK(p, 'iceK');
  return k;
}

/** Postura de lanzar: con el arco en la mano se cambia al bastón (o a lo que haya). */
function cast(game, onAct) {
  ensureWeapon(game, 'melee');
  game.audio.skill?.('arcane');
  return pose(game, 'cast', onAct, { wind: 0.14, act: 0.1, rec: 0.22 });
}

/** Punto de mira en el suelo (círculo arcano): la criatura fijada o lo que tienes delante. */
function groundAim(game, range) {
  const p = game.player, w = game.world;
  const tg = pickTarget(game, range, 0.5);
  if (tg) return { x: tg.x, y: tg.y };
  let x = p.x, y = p.y;
  const dx = Math.cos(p.dir), dy = Math.sin(p.dir);
  for (let d = 0.5; d <= Math.min(range, 8); d += 0.25) {
    const nx = p.x + dx * d, ny = p.y + dy * d;
    if (w.circleBlocked(p.floor, nx, ny, 0.3)) break;
    x = nx; y = ny;
  }
  return { x, y };
}

/* ---------------------------------------------------------- proyectiles */

function bolt(game, o) {
  const S = game.skills.spells, p = game.player;
  if (S.bolts.length >= MAX_BOLTS) S.bolts.shift();
  const tg = o.target === undefined ? pickTarget(game, o.range || 40) : o.target;
  const yaw = (o.yaw || 0);
  let ang = p.dir + yaw, th = 1.3;
  if (tg) { ang = Math.atan2(tg.y - p.y, tg.x - p.x) + yaw; th = aimH(tg); p.body = Math.atan2(tg.y - p.y, tg.x - p.x); }
  const x0 = p.x + Math.cos(ang) * 0.6, y0 = p.y + Math.sin(ang) * 0.6, h0 = 1.35 + (p.z || 0);
  const dist = tg ? Math.max(1, Math.hypot(tg.x - x0, tg.y - y0)) : 20;
  const vh = tg ? (th - h0) / dist * o.speed : Math.sin(p.pitch || 0) * o.speed;
  const b = {
    k: o.k, x: x0, y: y0, h: h0, vx: Math.cos(ang) * o.speed, vy: Math.sin(ang) * o.speed, vh,
    speed: o.speed, life: (o.range || 40) / o.speed, floor: p.floor, size: o.size, col: o.col,
    target: o.homing ? tg : null, homing: o.homing || 0, hits: new Set(), pierce: o.pierce || 0,
    onHit: o.onHit, onEnd: o.onEnd, dmg: o.dmg, kind: o.kind,
  };
  S.bolts.push(b);
  game.skills.bolts = S.bolts;
  return b;
}

/* ---------------------------------------------------------- el mago */

IMPL.proyectil_magico = {
  use(game, R) {
    const p = game.player;
    const n = R.n + (p.cls?.spec === 'arcanista' && R.rank >= 2 ? 1 : 0);
    return cast(game, () => {
      for (let i = 0; i < n; i++) {
        bolt(game, { k: 'orb', kind: 'arcane', speed: 24, range: 40, size: 0.32, col: 0x7fb8ff, homing: 2.6, yaw: n > 1 ? (i - (n - 1) / 2) * 0.16 : 0, dmg: R.dmg,
          onHit(b, gr) { hitSpell(game, gr, b.dmg * spellPower(p, 'arcane'), 0.35, 0.6, b); game.combat.sparkBurst(b.x, b.y, b.h, b.floor, 8, 0x9fd0ff); } });
      }
      game.audio.skill?.('arcane');
    });
  },
};

IMPL.bola_fuego = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => {
      bolt(game, { k: 'fire', kind: 'fire', speed: 17, range: 35, size: 0.55, col: 0xff8a30, homing: 0.8, dmg: R.dmg,
        onHit: (b) => explode(game, b, R), onEnd: (b) => explode(game, b, R) });
      game.audio.skill?.('fire');
    });
  },
};
function explode(game, b, R) {
  if (b.boomed) return;
  b.boomed = true;
  const p = game.player, w = game.world;
  const pw = spellPower(p, 'fire'), rad = R.rad;
  // retrocede un poco desde el muro para que la explosión quede en el pasillo
  let x = b.x - b.vx / b.speed * 0.4, y = b.y - b.vy / b.speed * 0.4;
  if (w.circleBlocked(b.floor, x, y, 0.1)) { x = b.x - b.vx / b.speed; y = b.y - b.vy / b.speed; }
  for (const gr of game.grievers) {
    if (!gr.active || gr.dead || gr.floor !== b.floor) continue;
    const d = Math.hypot(gr.x - x, gr.y - y);
    if (d > rad + hurtOf(gr).r) continue;
    if (!w.hasLineOfSight(b.floor, x, y, gr.x, gr.y, rad + 2)) continue;   // la piedra para la onda
    const fall = d < 1 ? 1 : Math.max(0.5, 1 - (d - 1) / rad);
    hitSpell(game, gr, R.dmg * pw * fall, 0.7, 1.4, { x, y }, true);
    if (!gr.dead) gr.burnT = Math.max(gr.burnT || 0, 3 * (p.cls?.spec === 'piromante' ? 1.6 : 1));
  }
  game.combat.shockwave(x, y, b.floor, rad * 0.8);
  game.combat.sparkBurst(x, y, 0.8, b.floor, 26, 0xff9a40);
  game.skills.ring(x, y, rad, 0.45, 0xff8a30, b.floor);
  game.audio.skill?.('boom');
  game.camKick = { x: 0, y: -0.02, t: 0.18 };
  const flames = R.flames || (p.cls?.spec === 'piromante' ? 4 : 0);
  if (flames) flame(game, x, y, b.floor, flames, 1.4);
}
/** Una llama en el suelo: luz del juego (las criaturas se apartan) y quema a lo que la pisa. */
function flame(game, x, y, floor, dur, r = 1.2) {
  const S = game.skills;
  S.zone({ k: 'flame', x, y, floor, r, dur, col: 0xff7a30, tick: 0 });
  // luz y miedo: como la antorcha (src/snares.js), del grupo de luces que ya existe
  if (game.flares.filter((f) => f.kind === 'llama').length < 6) {
    game.flares.push({ x, y, floor, vx: 0, vy: 0, life: dur, intensity: 1, dead: false, kind: 'llama', color: 0xff8030, repel: 1, lightK: 9, range: 9,
      update(dt) { this.life -= dt; if (this.life <= 0) this.dead = true; this.intensity = (this.life > 1 ? 1 : this.life) * (0.85 + 0.15 * Math.sin(game.time * 23 + x)); } });
  }
}

IMPL.descarga_electrica = {
  use(game, R) {
    const p = game.player, w = game.world;
    const first = pickTarget(game, 14, 0.5);
    if (!first) { game.toast?.('⚡ Nada al alcance para la descarga', 1); return false; }
    return cast(game, () => {
      const rain = (game.rain || 0) > 0.3 ? 1.25 : 1;
      const pw = spellPower(p, 'arcane') * rain;
      const pts = [[p.x + Math.cos(p.dir) * 0.5, 1.4 + (p.z || 0), p.y + Math.sin(p.dir) * 0.5]];
      const hit = new Set();
      let cur = first, dmg = R.dmg;
      for (let j = 0; cur && j <= R.jumps; j++) {
        hit.add(cur);
        const H = hurtOf(cur);
        jag(pts, [cur.x, Math.min(1.6, H.h * 0.6), cur.y]);
        hitSpell(game, cur, dmg * pw, 0.6, 0.4, null, true);
        if (!cur.dead) { cur.stun = Math.max(cur.stun || 0, 0.35); if (cur.atk) cur.atk = null; }
        game.combat.sparkBurst(cur.x, cur.y, 1.1, cur.floor, 10, 0xbfe0ff);
        // siguiente: la más cercana que se vea desde ésta
        let next = null, nd = 7;
        for (const o of game.grievers) {
          if (!o.active || o.dead || o.floor !== p.floor || hit.has(o)) continue;
          const d = Math.hypot(o.x - cur.x, o.y - cur.y);
          if (d < nd && w.hasLineOfSight(p.floor, cur.x, cur.y, o.x, o.y, d + 1)) { nd = d; next = o; }
        }
        cur = next; dmg *= 0.8;
      }
      game.skills.spells.beams.push({ pts, t: 0, dur: 0.28, col: 0xbfe6ff, floor: p.floor });
      game.skills.beams = game.skills.spells.beams;
      game.audio.skill?.('zap');
      game.hitStop = Math.max(game.hitStop || 0, 0.05);
    });
  },
};
/** Rayo quebrado entre el último punto y el destino. */
function jag(pts, to) {
  const a = pts[pts.length - 1], n = 4;
  for (let i = 1; i <= n; i++) {
    const k = i / n, j = i < n ? 0.35 : 0;
    pts.push([a[0] + (to[0] - a[0]) * k + (Math.random() - 0.5) * j, a[1] + (to[1] - a[1]) * k + (Math.random() - 0.5) * j * 0.6, a[2] + (to[2] - a[2]) * k + (Math.random() - 0.5) * j]);
    if (i < n) pts.push(pts[pts.length - 1]);   // segmentos sueltos (LineSegments)
  }
}

IMPL.lanza_hielo = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => {
      bolt(game, { k: 'ice', kind: 'ice', speed: 34, range: 40, size: 0.3, col: 0xbff0ff, homing: 1.2, pierce: R.pierce, dmg: R.dmg,
        onHit(b, gr) {
          const pw = spellPower(p, 'ice');
          const wasSlow = gr.slowT > 0;
          hitSpell(game, gr, b.dmg * pw, 0.5, 0.5, b);
          if (gr.dead) return;
          gr.slowT = Math.max(gr.slowT || 0, R.slow * specK(p, 'iceK'));
          const fr = R.freeze || (p.cls?.spec === 'crionista' && wasSlow ? 1 : 0);
          if (wasSlow && fr) { freeze(game, gr, fr); }
          game.skills.mark(gr, Math.min(3, R.slow), 0x9fe8ff);
          game.combat.sparkBurst(b.x, b.y, b.h, b.floor, 12, 0xd0f6ff);
          game.audio.skill?.('ice');
        } });
    });
  },
};
function freeze(game, gr, t) {
  const big = (gr.V?.scale || 1) >= 1.25 || !!gr.bossId;
  const T = t * (big ? 0.5 : 1);
  gr.stun = Math.max(gr.stun || 0, T); gr.frozenT = Math.max(gr.frozenT || 0, T + 2);
  if (gr.atk) gr.atk = null;
  game.skills.mark(gr, T, 0xe0faff, 'stars');
  game.audio.skill?.('shatter');
}

IMPL.barrera = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => {
      const hp = Math.round(R.hp * (1 + 0.02 * (p.cls?.attrs?.int || 0)));
      p.barrier = hp; p.barrierMax = hp; p.barrierT = R.dur; p.barrierBurst = R.burst || 0;
      addEffect(p, 'barrera', R.dur, {});
      game.skills.ring(p.x, p.y, 1.4, 0.4, 0xa8c8ff);
      game.audio.skill?.('barrier');
    });
  },
};

IMPL.onda = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => waveAt(game, p.x, p.y, R.rad, R.dmg, R.knock));
  },
};
function waveAt(game, x, y, rad, dmg, knock) {
  const p = game.player, w = game.world, pw = spellPower(p, 'arcane');
  let n = 0;
  for (const gr of game.grievers) {
    if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
    const dx = gr.x - x, dy = gr.y - y, d = Math.hypot(dx, dy) || 0.01;
    if (d > rad + hurtOf(gr).r) continue;
    if (!w.hasLineOfSight(p.floor, x, y, gr.x, gr.y, d + 1)) continue;
    hitSpell(game, gr, dmg * pw, 1.0, 0.2, { x, y }, true);
    if (gr.dead) continue;
    const big = (gr.V?.scale || 1) >= 1.25 || !!gr.bossId;
    const k = knock * (big ? 0.35 : 1) * (1 - 0.5 * d / rad);
    shove(gr, w, dx / d * k, dy / d * k, game);   // con la colisión real: el muro lo para
    if (gr.atk) gr.atk = null;
    gr.attackCd = Math.max(gr.attackCd || 0, 0.8);
    n++;
  }
  game.combat.shockwave(x, y, p.floor, rad);
  game.skills.ring(x, y, rad, 0.5, 0xa8b8ff);
  game.audio.skill?.('wave');
  game.camKick = { x: 0, y: -0.025, t: 0.2 };
  return n;
}

IMPL.circulo_arcano = {
  use(game, R) {
    const p = game.player;
    const at = groundAim(game, R.range ?? 14);
    return cast(game, () => {
      game.skills.zone({ k: 'circle', x: at.x, y: at.y, floor: p.floor, r: R.rad, dur: R.dur, col: 0xb090ff, dps: R.dps, slow: !!R.slow, tick: 0 });
      game.audio.skill?.('arcane');
    });
  },
};

IMPL.ralentizacion = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => {
      game.skills.zone({ k: 'mist', x: p.x, y: p.y, floor: p.floor, r: R.rad, dur: R.t, col: 0x9ab0c8, atkCd: R.atkCd || 0, tick: 0 });
      game.audio.skill?.('slow');
    });
  },
};

/* ---------------------------------------------------------- especializaciones del mago */

IMPL.muro_fuego = {
  use(game, R) {
    const p = game.player, w = game.world;
    return cast(game, () => {
      const dx = Math.cos(p.dir), dy = Math.sin(p.dir), px = -dy, py = dx;
      // a 2,5 m delante, de lado a lado del pasillo (sin meterse en la piedra)
      let cx = p.x + dx * 2.5, cy = p.y + dy * 2.5;
      if (w.circleBlocked(p.floor, cx, cy, 0.3)) { cx = p.x + dx * 1.2; cy = p.y + dy * 1.2; }
      let made = 0;
      for (let i = 0; i < R.n; i++) {
        const o = (i - (R.n - 1) / 2) * 1.1;
        const x = cx + px * o, y = cy + py * o;
        if (w.circleBlocked(p.floor, x, y, 0.3)) continue;
        flame(game, x, y, p.floor, R.dur, 0.9); made++;
      }
      game.audio.skill?.('fire');
      return made;
    });
  },
};

IMPL.prision_hielo = {
  use(game, R) {
    const tg = pickTarget(game, 16, 0.45);
    if (!tg) { game.toast?.('❄ Nada en la mira', 1); return false; }
    return cast(game, () => {
      freeze(game, tg, R.t);
      game.skills.ring(tg.x, tg.y, 1.4, 0.6, 0xd0f6ff, tg.floor);
      game.combat.sparkBurst(tg.x, tg.y, 1, tg.floor, 18, 0xe0faff);
    });
  },
};

IMPL.sobrecarga = {
  use(game, R) {
    const p = game.player;
    return cast(game, () => {
      addEffect(p, 'sobrecarga', R.dur, { mods: { spellDmg: 1.1 } });
      game.skills.ring(p.x, p.y, 1.6, 0.5, 0xb890ff);
      game.audio.skill?.('buff');
    });
  },
};

/* ---------------------------------------------------------- daño común */

function hitSpell(game, gr, dmg, stagger, knock, from, aoe = false) {
  if (!gr || gr.dead) return;
  game.combat.damageGriever(gr, dmg, stagger, knock, { noBack: true, spell: true, type: 'magia', fromX: from?.x, fromY: from?.y, aoe });
  game.hitMarker = Math.max(game.hitMarker || 0, 0.12);
}

/* ---------------------------------------------------------- el motor */

export class Spells {
  constructor(game) {
    this.game = game;
    this.bolts = [];
    this.beams = [];
  }
  reset() { this.bolts.length = 0; this.beams.length = 0; }

  update(dt) {
    const g = this.game, w = g.world;
    for (const b of this.bolts) {
      b.life -= dt;
      if (b.life <= 0) { b.dead = true; b.onEnd?.(b); continue; }
      // un poco de guiado hacia el objetivo (el orbe), nunca a través de muros
      const tg = b.target;
      if (tg && b.homing && !tg.dead && tg.floor === b.floor) {
        const want = Math.atan2(tg.y - b.y, tg.x - b.x), cur = Math.atan2(b.vy, b.vx);
        let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da));
        const turn = Math.max(-b.homing * dt, Math.min(b.homing * dt, da));
        const a = cur + turn, sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        const th = aimH(tg), dist = Math.max(0.5, Math.hypot(tg.x - b.x, tg.y - b.y));
        b.vh += ((th - b.h) / dist * sp - b.vh) * Math.min(1, dt * 4);
      }
      // pasos cortos: no atraviesa una pared fina ni a una criatura
      const steps = Math.max(1, Math.ceil(b.speed * dt / 0.3));
      const sdt = dt / steps;
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += b.vx * sdt; b.y += b.vy * sdt; b.h += b.vh * sdt;
        if (b.h <= 0.05 || w.circleBlocked(b.floor, b.x, b.y, 0.08)) {
          b.dead = true;
          g.combat.sparkBurst(b.x - b.vx * sdt, b.y - b.vy * sdt, Math.max(0.1, b.h), b.floor, 6, b.col);
          b.x -= b.vx * sdt; b.y -= b.vy * sdt;
          b.onEnd?.(b);
          break;
        }
        for (const gr of g.grievers) {
          if (!gr.active || gr.dead || gr.floor !== b.floor || b.hits.has(gr)) continue;
          const H = hurtOf(gr);
          if (Math.hypot(gr.x - b.x, gr.y - b.y) > H.r + b.size * 0.5) continue;
          if (b.h > H.h + 0.4 + (gr.jumpH || 0)) continue;
          b.hits.add(gr);
          b.onHit?.(b, gr);
          if (b.pierce > 0) { b.pierce--; b.dmg *= 0.8; continue; }
          b.dead = true;
          break;
        }
      }
    }
    if (this.bolts.length) this.bolts = this.bolts.filter((b) => !b.dead);
    g.skills.bolts = this.bolts;
    for (const bm of this.beams) bm.t += dt;
    if (this.beams.length) this.beams = this.beams.filter((bm) => bm.t < bm.dur);
    g.skills.beams = this.beams;
    // la barrera caduca
    const p = g.player;
    if (p?.barrier > 0) { p.barrierT = (p.barrierT || 0) - dt; if (p.barrierT <= 0) { p.barrier = 0; p.barrierMax = 0; } }
  }

  /** Zonas del mago (llamas, círculo, niebla): las llama SkillRuntime._zone. */
  zone(z, dt) {
    const g = this.game, p = g.player;
    z.tick = (z.tick || 0) - dt;
    const pulse = z.tick <= 0;
    if (pulse) z.tick = 0.5;
    for (const o of g.grievers) {
      if (!o.active || o.dead || o.floor !== z.floor) continue;
      const d = Math.hypot(o.x - z.x, o.y - z.y);
      if (d > z.r + hurtOf(o).r * 0.6) continue;
      if (z.k === 'flame') {
        o.burnT = Math.max(o.burnT || 0, 2);
        if (pulse) hitSpell(g, o, 5 * spellPower(p, 'fire'), 0.05, 0, z, true);
      } else if (z.k === 'circle') {
        if (pulse) hitSpell(g, o, z.dps * 0.5 * spellPower(p, 'arcane'), 0.08, 0, z, true);
        if (z.slow) o.slowT = Math.max(o.slowT || 0, 0.8);
      } else if (z.k === 'mist') {
        o.slowT = Math.max(o.slowT || 0, 0.6);
        if (z.atkCd && pulse) o.attackCd = Math.max(o.attackCd || 0, z.atkCd);
      }
    }
  }

  /** La barrera absorbió `took` (game.damagePlayer descuenta); `broken`: se acaba de romper. */
  barrierHit(took, broken) {
    const g = this.game, p = g.player;
    g.combat?.sparkBurst?.(p.x, p.y, 1.1, p.floor, 6, 0xa8c8ff);
    if (!broken) return;
    p.barrier = 0; p.barrierMax = 0;
    g.audio.skill?.('shatter');
    if (p.barrierBurst) waveAt(g, p.x, p.y, p.barrierBurst, 10, 3);
    g.toast?.('🔷 La barrera se rompe', 1.2);
  }
}
