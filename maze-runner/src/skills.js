/* =============================================================
   Maze Runner — Habilidades activas (Misión 7B)

   Cada habilidad de src/data/classes.js con implementación aquí (IMPL)
   se registra en el kit de combate (src/combatkit.js registerSkill) con
   su coste y recarga POR RANGO. No hay un combate aparte: los golpes de
   habilidad usan el barrido real de la hoja (Combat.skillStrike), las
   flechas son flechas de verdad (Combat.fireArrow: chocan, se clavan, se
   rompen y se recogen) y los hechizos (src/spells.js) son proyectiles que
   chocan con la piedra.

   SkillRuntime (game.skills) lleva lo que dura más de un instante:
   cargas, disparos en cola, zonas en el suelo, proyectiles mágicos y los
   efectos que dibuja src/skillfx3d.js. Nada de esto se guarda.

   Red (preparado para el cooperativo/online): cada uso emite
   'skill.used' {id, x, y, dir} en game.events y cada efecto visible es
   un registro plano en this.fx ({k, x, y, r, t, dur, col}): basta con
   reenviar ambos para reproducirlo en otro cliente.
   ============================================================= */

import { SKILL_DEFS, CLASSES } from './data/classes.js';
import { registerSkill, SKILLS, useSkill, skillBlock, skillCost, addEffect, hasEffect, mod, cdLeft } from './combatkit.js';
import { rankOf } from './classes.js';
import { HEAVY, movesFor, movesKey, heldStats, hurtOf, shove } from './combat.js';
import { handsBusy, isAir } from './moveset.js';

export const IMPL = {};
const TAU = Math.PI * 2;

/** Valores del rango actual (r de los datos; rango 0 → el 1). */
export function rankVals(p, id) {
  const d = SKILL_DEFS[id], r = Math.max(1, rankOf(p, id));
  return { ...(d.r?.[Math.min(r, d.r.length) - 1] || {}), rank: r };
}

/* ---------------------------------------------------------- registro */

export function registerAll() {
  for (const [id, d] of Object.entries(SKILL_DEFS)) {
    if (d.kind !== 'active' || !IMPL[id] || SKILLS[id]) continue;
    const I = IMPL[id];
    registerSkill({
      id,
      costOf: (game) => {
        const c = { ...(d.cost || {}) };
        if (c.mana && hasEffect(game.player, 'sobrecarga')) c.mana *= 0.5;
        return c;
      },
      cdOf: (game) => {
        const p = game.player, R = rankVals(p, id);
        let cd = R.cd ?? d.cd ?? 0;
        if (d.cost?.mana) cd *= mod(p, 'spellCd') * (hasEffect(p, 'sobrecarga') ? 0.5 : 1);
        return cd;
      },
      block: (game) => blockOf(game, d, I),
      use: (game) => {
        const ok = I.use(game, rankVals(game.player, id), d);
        // recuperación común: una habilidad no instantánea deja un respiro antes
        // de la siguiente (sin ella se encadenaban las 4 ranuras en un segundo)
        if (ok !== false && !I.free) game.player.gcdT = GCD;
        return ok;
      },
    });
  }
}
export const implemented = (id) => !!IMPL[id];
export const GCD = 0.6;   // s entre habilidades no instantáneas

function blockOf(game, d, I) {
  const p = game.player;
  if (!p?.cls?.id || !rankOf(p, d.id)) return 'no aprendida';
  if (game.state !== 'play' || game.intro || p.health <= 0) return 'ahora no';
  if (p.resting || handsBusy(p) || p.fall) return 'manos ocupadas';
  if (game.skills?.busy && !I.free) return 'ocupado';
  if (!I.free && p.gcdT > 0) return 'recarga';
  if (d.need === 'melee' && p.weapon === 'bow' && !meleeAvail(p)) return 'sin arma';
  if (d.need === 'bow') {
    if (!p.weapons.includes('bow')) return 'sin arco';
    if (arrowsLeft(p) < 1) return 'sin flechas';
  }
  return I.block ? I.block(game) : null;
}
const meleeAvail = (p) => p.weapons.some((w) => w !== 'bow');
export function arrowsLeft(p) {
  const t = p.arrowType || 'flecha_comun';
  return (p.arrows || 0) + (t !== 'flecha_comun' ? (p.ammo?.[t] || 0) : 0);
}

/* ---------------------------------------------------------- utilidades */

/** Cambia el arma en la mano sin pasar por el ciclo (habilidad de arco o de cuerpo a cuerpo). */
export function ensureWeapon(game, kind) {
  const p = game.player;
  if (kind === 'bow' && p.weapon !== 'bow' && p.weapons.includes('bow')) { p.weapon = 'bow'; p.atk = null; game.audio.equip?.('bow'); }
  if (kind === 'melee' && p.weapon === 'bow') {
    const w = p.weapons.includes('machete') ? 'machete' : p.weapons.includes('spear') ? 'spear' : 'fists';
    p.weapon = w; p.draw = 0; game.audio.equip?.('blade');
  }
}

/** Objetivo de una habilidad a distancia: el fijado, el de la mira o el más centrado delante. */
export function pickTarget(game, range, cone = 0.38) {
  const p = game.player, w = game.world;
  const L = p.lockOn;
  if (L && !L.dead && L.active !== false && L.floor === p.floor && Math.hypot(L.x - p.x, L.y - p.y) < range && w.hasLineOfSight(p.floor, p.x, p.y, L.x, L.y, range)) return L;
  const at = game.combat?.aimTarget;
  if (at && !at.dead && at.floor === p.floor) return at;
  let best = null, bs = Infinity;
  for (const gr of game.grievers) {
    if (!gr.active || gr.dead || gr.floor !== p.floor || gr.parked) continue;
    const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.5) continue;
    let da = Math.atan2(dy, dx) - p.dir; da = Math.atan2(Math.sin(da), Math.cos(da));
    const c = cone * (d < 8 ? 1.7 : 1);
    if (Math.abs(da) > c) continue;
    const sc = Math.abs(da) * 12 + d * 0.15;
    if (sc >= bs) continue;
    if (!w.hasLineOfSight(p.floor, p.x, p.y, gr.x, gr.y, d + 1)) continue;
    best = gr; bs = sc;
  }
  return best;
}
const isBig = (gr) => (gr.V?.scale || 1) >= 1.25 || !!gr.bossId || !!gr.alpha;
export const aimH = (gr) => (gr.jumpH || 0) + Math.min(1.6, hurtOf(gr).h * 0.6 + 0.3);

/** Postura de habilidad (clip de la biblioteca) sin golpe. Con el arco en la mano, sin clip. */
export function pose(game, anim, onAct, t = { wind: 0.16, act: 0.12, rec: 0.25 }) {
  const p = game.player;
  if (p.weapon === 'bow' || !game.combat.skillStrike({ anim, ...t, dmg: 0, reach: 0, arc: 0, lunge: 0, stagger: 0, cost: 0, pose: true }, { id: 'pose:' + anim, onAct: () => onAct() })) onAct();
  return true;
}

/* ---------------------------------------------------------- guerrero */

IMPL.golpe_poderoso = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player, key = movesKey(p), H = HEAVY[key] || HEAVY.fists, cb = game.combat;
    let quaked = false;
    const m = { ...H, anim: key === 'spear' || key === 'daga' ? H.anim : 'chop', wind: H.wind * 0.85, stagger: Math.max(1.2, H.stagger), cost: 0, armor: true };
    return cb.skillStrike(m, {
      id: 'golpe_poderoso', heavy: true, dmg: R.dmg, stagger: 1.25, crack: 2,
      onHit(gr, x, y) {
        cb.sparkBurst(x, y, 1.2, p.floor, 16, 0xffc070);
        game.skills.ring(gr.x, gr.y, 1.3, 0.3, 0xffb060);
        game.hitStop = Math.max(game.hitStop || 0, 0.12);
        if (R.quake && !quaked) {
          quaked = true;
          cb.shockwave(gr.x, gr.y, p.floor, R.quake);
          for (const o of game.grievers) {
            if (o === gr || !o.active || o.dead || o.floor !== p.floor) continue;
            if (Math.hypot(o.x - gr.x, o.y - gr.y) > R.quake + hurtOf(o).r) continue;
            cb.damageGriever(o, 16 * R.dmg, 0.8, 1.4, { noBack: true, fromX: gr.x, fromY: gr.y, type: 'contundente' });
          }
        }
      },
    });
  },
};

IMPL.embestida = {
  use(game, R) {
    const p = game.player;
    if (isAir(p)) return false;
    const L = p.lockOn && !p.lockOn.dead ? p.lockOn : pickTarget(game, R.dist + 3, 0.5);
    const ad = L ? Math.atan2(L.y - p.y, L.x - p.x) : p.moving && p.moveAng != null ? p.moveAng : p.body ?? p.dir;
    p.guard = null; p.draw = 0; p.atkDir = ad; p.body = ad;
    const S = game.skills;
    if (p.weapon !== 'bow') game.combat.skillStrike({ anim: 'dash', wind: 0.05, act: R.dist / 15, rec: 0.22, dmg: 0, reach: 0, arc: 0, lunge: 0, stagger: 0, cost: 0, pose: true }, { id: 'embestida' });
    S.acts.push({ k: 'charge', t: 0, dur: R.dist / 15, dx: Math.cos(ad), dy: Math.sin(ad), R, hits: new Set(), sp: 15 });
    p.skillIfr = 0.18;
    game.audio.skill?.('rush');
    game.combat.sparkBurst(p.x, p.y, 0.1, p.floor, 8, 0x9a8a72);
    return true;
  },
};

IMPL.ataque_circular = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player, list = movesFor(p);
    const top = list.reduce((a, b) => (b.dmg > a.dmg ? b : a), list[0]);
    const reach = Math.max(...list.map((m) => m.reach || 2.4));
    let spins = R.spins;
    const dirSign = Math.random() < 0.5 ? 1 : -1;
    const sk = {
      id: 'ataque_circular', spin: TAU * dirSign, dmg: R.dmg * (top.dmg / Math.max(1, list[0].dmg)) * 0.75, stagger: 1.2, knock: 1.6,
      onAct() { game.skills.ring(p.x, p.y, reach + 0.3, 0.35, 0xe8e4d8); game.audio.skill?.('swing'); },
      next(a) {
        if (--spins <= 0) return false;
        const ok = game.combat.skillStrike(a.move, { ...sk, spin: TAU * dirSign });
        if (ok && p.atk) p.atk.dir0 = (a.dir0 || 0) + TAU * dirSign;
        return ok;
      },
    };
    return game.combat.skillStrike({ anim: 'spin', wind: 0.14, act: 0.4, rec: 0.28, dmg: list[0].dmg, reach, arc: 6.3, lunge: 0, stagger: 0.6, cost: 0 }, sk);
  },
};

IMPL.ruptura_armadura = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player, list = movesFor(p), cb = game.combat;
    const fin = list[list.length - 1];
    return cb.skillStrike({ ...fin, wind: Math.max(0.16, fin.wind), cost: 0, anim: fin.anim === 'sweep' ? 'chop' : fin.anim }, {
      id: 'ruptura_armadura', dmg: R.dmg, crack: 4, stagger: 1.1,
      onHit(gr, x, y, h) {
        gr.sunderT = R.exposeT; gr.sunderK = R.expose;
        gr.cracked = gr.cracked || !!gr.V?.armor;
        cb.sparkBurst(x, y, h, p.floor, 22, 0xff9a40);
        game.audio.clank?.();
        game.skills.mark(gr, R.exposeT, 0xff8a30);
        game.toast?.(`🛡 Coraza rota: +${Math.round((R.expose - 1) * 100)} % de daño ${R.exposeT} s`, 1.6);
      },
    });
  },
};

IMPL.contraataque = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player;
    addEffect(p, 'riposte', R.win, { mul: R.mul, heal: R.heal || 0 });
    pose(game, 'brace', () => { game.audio.skill?.('parry'); game.skills.ring(p.x, p.y, 0.9, 0.3, 0xfff0b0); }, { wind: 0.08, act: Math.max(0.2, R.win - 0.3), rec: 0.2 });
    return true;
  },
};

IMPL.golpe_aturdidor = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player, list = movesFor(p), cb = game.combat;
    const reach = Math.min(2.4, list[0].reach || 2.2);
    return cb.skillStrike({ anim: 'thrust', wind: 0.14, act: 0.1, rec: 0.32, dmg: list[0].dmg, reach, arc: 0.6, lunge: 0.45, stagger: 0.5, cost: 0 }, {
      id: 'golpe_aturdidor', dmg: R.dmg, stagger: 1.4,
      onHit(gr) {
        const st = R.stun * (isBig(gr) ? 0.5 : 1);
        gr.stun = Math.max(gr.stun || 0, st); if (gr.atk) { gr.atk = null; gr.attackCd = Math.max(gr.attackCd || 0, st); }
        game.skills.mark(gr, st, 0xfff2a0, 'stars');
        game.audio.skill?.('thud');
        if (R.area) for (const o of game.grievers) {
          if (o === gr || !o.active || o.dead || o.floor !== p.floor) continue;
          if (Math.hypot(o.x - gr.x, o.y - gr.y) > R.area) continue;
          o.stun = Math.max(o.stun || 0, 1.2 * (isBig(o) ? 0.5 : 1));
          game.skills.mark(o, 1.2, 0xfff2a0, 'stars');
        }
      },
    });
  },
};

IMPL.defensa_reforzada = {
  use(game, R) {
    const p = game.player;
    addEffect(p, 'defensa_reforzada', R.dur, { mods: { dmgTaken: R.taken, guardCost: 0.5, poise: 0.3 } });
    pose(game, 'brace', () => { game.audio.skill?.('steel'); game.skills.ring(p.x, p.y, 1.4, 0.45, 0x9ec8ff); });
    return true;
  },
};

IMPL.recuperacion_aguante = {
  free: true,
  block(game) { const p = game.player; return p.stamina > (p.maxStamina || 100) * 0.85 ? 'aguante lleno' : null; },
  use(game, R) {
    const p = game.player;
    const mx = p.maxStamina || 100;
    p.stamina = Math.min(mx, p.stamina + mx * R.amt);
    p.exhausted = false; p.stamPause = 0;
    addEffect(p, 'second_wind', 6, { mods: { stamRegen: 1.6 } });
    pose(game, 'breath', () => { game.audio.skill?.('breath'); game.skills.ring(p.x, p.y, 1.1, 0.5, 0x8ff0a0); }, { wind: 0.12, act: 0.2, rec: 0.25 });
    return true;
  },
};

/* ---------------------------------------------------------- arquero
   Todos los disparos: se tensa solo (≈0,2–0,85 s, como un tensado de verdad, con el arco a la vista),
   se apunta a la criatura fijada, a la de la mira o a la más centrada
   delante (si no hay, adonde mira la cámara) y salen flechas REALES. */

function shoot(game, R, o) {
  ensureWeapon(game, 'bow');
  const p = game.player;
  if (p.weapon !== 'bow') return false;
  p.guard = null; p.atk = null;
  game.skills.acts.push({ k: 'shot', t: 0, nock: o.nock ?? 0.22, o, R, n: o.n || 1, gap: o.gap || 0, fired: 0, nextT: 0 });
  game.audio.bowDraw?.();
  return true;
}

IMPL.disparo_preciso = { use: (game, R) => shoot(game, R, { range: 70, nock: 0.55, shot: { exact: true, crit: true, dmg: R.dmg, pen: R.pen, trailCol: [1, 0.86, 0.35] } }) };
IMPL.disparo_cargado = { use: (game, R) => shoot(game, R, { range: 60, nock: 0.85, shot: { exact: true, dmg: R.dmg, knock: R.knock, stun: R.stun || 0, trailCol: [1, 0.55, 0.25], kick: 2.2 } }) };
IMPL.disparo_rapido = { use: (game, R) => shoot(game, R, { range: 45, nock: 0.22, n: R.n, gap: 0.2, power: 0.8, jitter: 0.03, shot: { dmg: R.dmg, trailCol: [0.95, 0.95, 0.8] } }) };
IMPL.flechas_multiples = { use: (game, R) => shoot(game, R, { range: 40, nock: 0.45, n: R.n, fan: R.spread, shot: { exact: true, dmg: R.dmg, trailCol: [0.8, 0.95, 1] } }) };
IMPL.disparo_perforante = { use: (game, R) => shoot(game, R, { range: 60, nock: 0.5, shot: { exact: true, dmg: R.dmg, pierce: R.pierce, pen: 0.3, trailCol: [0.7, 1, 0.85] } }) };
IMPL.disparo_debilitador = {
  use: (game, R) => shoot(game, R, { range: 60, nock: 0.45, shot: { exact: true, dmg: 0.9, trailCol: [0.8, 0.45, 1],
    onImpact(a, gr) {
      if (!gr) return;
      const k = game.player.cls?.spec === 'cazador' ? 1.4 : 1;
      gr.weakT = R.t * k; gr.weakK = R.weak; gr.slowT = Math.max(gr.slowT || 0, R.t * 0.5 * k);
      game.combat.sparkBurst(gr.x, gr.y, 1.2, gr.floor, 14, 0xb070ff);
      game.skills.mark(gr, R.t * k, 0xb070ff);
      game.toast?.(`🩸 Debilitada: −${Math.round((1 - R.weak) * 100)} % de daño ${Math.round(R.t * k)} s`, 1.6);
    } } }),
};
IMPL.distraccion = {
  use: (game, R) => shoot(game, R, { range: 60, nock: 0.2, noTarget: true, shot: { exact: true, dmg: 0.4, trailCol: [0.55, 0.85, 1], quiet: true,
    onImpact(a) { lure(game, a.x, a.y, a.floor, R); } } }),
};
function lure(game, x, y, floor, R) {
  const p = game.player;
  let n = 0;
  for (const o of game.grievers) {
    if (!o.active || o.dead || o.floor !== floor || o.bossId) continue;
    if (Math.hypot(o.x - x, o.y - y) > R.rad) continue;
    // las que te persiguen pierden tu rastro si el ruido queda lejos de ti
    if (o.state === 1 && Math.hypot(p.x - x, p.y - y) < 6) continue;
    o.state = 2; o.lastX = x; o.lastY = y; o.alertTimer = 0; o.target = null; o.lureT = 8; n++;
    if (R.flash && Math.hypot(o.x - x, o.y - y) < R.flash) { o.stun = Math.max(o.stun || 0, 0.9); game.skills.mark(o, 0.9, 0xffffff, 'stars'); }
  }
  game.audio.whistle?.();
  game.skills.ring(x, y, 2.2, 1.2, 0x8fd0ff, floor);
  if (R.flash) game.combat.sparkBurst(x, y, 1, floor, 24, 0xffffff);
  game.toast?.(n ? `📯 ${n} criatura${n > 1 ? 's van' : ' va'} hacia el ruido` : '📯 Nada lo ha oído', 1.8);
}
IMPL.evasion_rapida = {
  free: true,
  block(game) { return isAir(game.player) || game.player.dodge ? 'ahora no' : null; },
  use(game, R) {
    const p = game.player;
    const by = p.body ?? p.dir, dx = -Math.cos(by), dy = -Math.sin(by);
    const dur = 0.4;
    p.atk = null; p.guard = null;
    p.dodge = { t: 0, dx, dy, side: 0, kind: 'back', dur, speed: R.dist / (dur * 0.567), iframes: 0.34, cost: 0 };
    p.dodgeCd = 0.4;
    addEffect(p, 'quickdraw', 2.2, { mods: { drawSpeed: 4 } });
    game.audio.dodge?.();
    game.combat.sparkBurst(p.x, p.y, 0.1, p.floor, 8, 0x9a8a72);
    if (R.caltrops) game.skills.zone({ k: 'caltrops', x: p.x, y: p.y, floor: p.floor, r: R.caltrops, dur: 6, col: 0xa0a0a0 });
    return true;
  },
};
IMPL.disparo_en_movimiento = {
  free: true,
  use(game, R) {
    const p = game.player;
    addEffect(p, 'disparo_en_movimiento', R.dur, { mods: { drawMove: 1.8, drawSpeed: 1.35 } });
    game.audio.skill?.('buff');
    game.skills.ring(p.x, p.y, 1.2, 0.4, 0xa0ff90);
    return true;
  },
};

/* ---------------------------------------------------------- el motor */

export class SkillRuntime {
  constructor(game) {
    this.game = game;
    this.acts = [];    // cargas y disparos en curso
    this.zones = [];   // zonas en el suelo (abrojos, círculo arcano, niebla)
    this.fx = [];      // efectos visuales efímeros: anillos y marcas (src/skillfx3d.js)
    this.bolts = [];   // proyectiles mágicos (src/spells.js)
    this.beams = [];   // rayos (src/spells.js)
    this._msgT = 0;
  }
  reset() { this.acts.length = 0; this.zones.length = 0; this.fx.length = 0; this.bolts = []; this.beams = []; this.spells?.reset(); }
  get busy() { return this.acts.some((a) => a.k === 'charge' || a.k === 'shot'); }

  /** Toca la ranura i del HUD (0..3). Devuelve true si salió. */
  trigger(i) {
    const g = this.game, p = g.player, id = p?.cls?.slots?.[i];
    if (!id) return false;
    const why = skillBlock(g, id);
    if (why) {
      if (why !== 'recarga' && g.time > this._msgT) {
        this._msgT = g.time + 1.2;
        const txt = { 'maná': '💧 Sin maná', aguante: '⚡ Sin aguante', 'sin flechas': '🏹 Sin flechas', 'sin arco': '🏹 Necesitas un arco', 'sin arma': '🗡 Necesitas un arma cuerpo a cuerpo', 'aguante lleno': 'Tienes el aguante lleno' }[why];
        if (txt) g.toast?.(txt, 1);
      }
      g.audio.click?.();
      return false;
    }
    return useSkill(g, id);
  }

  ring(x, y, r, dur, col, floor) { this.fx.push({ k: 'ring', x, y, r, t: 0, dur, col, floor: floor ?? this.game.player.floor }); if (this.fx.length > 40) this.fx.shift(); }
  mark(gr, dur, col, kind = 'mark') { this.fx.push({ k: kind, gr, t: 0, dur, col }); if (this.fx.length > 40) this.fx.shift(); }
  zone(z) { z.t = 0; this.zones.push(z); if (this.zones.length > 8) this.zones.shift(); }

  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    if (p.skillIfr > 0) p.skillIfr -= dt;
    if (p.gcdT > 0) p.gcdT = Math.max(0, p.gcdT - dt);
    for (const a of this.acts) { a.t += dt; if (a.k === 'charge') this._charge(a, dt); else if (a.k === 'shot') this._shot(a, dt); }
    if (this.acts.length) this.acts = this.acts.filter((a) => !a.done);
    for (const z of this.zones) { z.t += dt; this._zone(z, dt); }
    if (this.zones.length) this.zones = this.zones.filter((z) => z.t < z.dur);
    for (const f of this.fx) f.t += dt;
    if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.dur && !(f.gr && f.gr.dead));
    this.spells?.update(dt);
  }

  _charge(a, dt) {
    const g = this.game, p = g.player, w = g.world, cb = g.combat;
    if (p.health <= 0 || (p.hitT > 0.2 && a.t > 0.1)) { a.done = true; return; }
    const step = a.sp * dt;
    const x0 = p.x, y0 = p.y;
    shove(p, w, a.dx * step, a.dy * step, g);
    const moved = Math.hypot(p.x - x0, p.y - y0);
    if (moved < step * 0.3 && a.t > 0.05) {   // contra un muro: se para en seco
      g.camKick = { x: 0, y: 0.03, t: 0.2 }; g.audio.thunk?.(p.x, p.y, 'stone'); a.done = true; return;
    }
    if (a.t % 0.08 < dt) cb.sparkBurst(p.x, p.y, 0.08, p.floor, 3, 0x9a8a72);
    for (const gr of g.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor || a.hits.has(gr)) continue;
      const H = hurtOf(gr);
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy);
      if (d > p.radius + H.r + 0.35) continue;
      if ((dx * a.dx + dy * a.dy) / (d || 1) < 0.2) continue;
      a.hits.add(gr);
      const S = heldStats(p);
      cb.damageGriever(gr, a.R.dmg * mod(p, 'dmg') * (S ? Math.min(1.3, S.dmg) : 1), 1.0, a.R.knock, { noBack: true, type: 'contundente' });
      if (a.R.stun && !gr.dead) { gr.stun = Math.max(gr.stun || 0, a.R.stun * (isBig(gr) ? 0.5 : 1)); this.mark(gr, a.R.stun, 0xfff2a0, 'stars'); }
      if (gr.atk) gr.atk = null;
      g.hitStop = Math.max(g.hitStop || 0, 0.09);
      g.camKick = { x: 0, y: -0.03, t: 0.18 };
      cb.sparkBurst(gr.x, gr.y, 1.1, p.floor, 12, 0xffd090);
      if (!a.R.through || isBig(gr)) { a.done = true; return; }
    }
    if (a.t >= a.dur) a.done = true;
  }

  _shot(a, dt) {
    const g = this.game, p = g.player, cb = g.combat, o = a.o;
    if (p.weapon !== 'bow' || p.health <= 0 || p.dodge || handsBusy(p)) { p.draw = 0; a.done = true; return; }
    // tensado automático (se ve el arco tenso); después, una o varias flechas
    if (a.t < a.nock) { p.draw = Math.min(1, a.t / a.nock); return; }
    if (a.t < a.nextT) return;
    if (arrowsLeft(p) < 1 || a.fired >= a.n) { p.draw = 0; a.done = true; return; }
    const tg = o.noTarget ? null : pickTarget(g, o.range || 50);
    const shots = o.fan ? a.n : 1;
    for (let i = 0; i < shots && arrowsLeft(p) > 0; i++) {
      const L = tg ? cb.launchAt(tg.x, tg.y, aimH(tg), o.power ?? 1) : cb.launch(o.power ?? 1);
      if (tg) { p.body = Math.atan2(tg.y - p.y, tg.x - p.x); p.atkDir = p.body; }
      const yaw = o.fan ? (i - (shots - 1) / 2) * (o.fan / Math.max(1, (shots - 1) / 2)) : o.jitter ? (Math.random() - 0.5) * 2 * o.jitter : 0;
      cb.fireArrow(o.power ?? 1, 0, { ...o.shot, L, yaw, quiet: i > 0 || o.shot.quiet });
      a.fired++;
    }
    p.draw = 0;
    if (a.fired >= a.n || !a.gap) { a.done = true; return; }
    a.nextT = a.t + a.gap;
    p.draw = 0.6;
  }

  _zone(z, dt) {
    const g = this.game;
    if (z.k === 'caltrops') {
      for (const o of g.grievers) if (o.active && !o.dead && o.floor === z.floor && Math.hypot(o.x - z.x, o.y - z.y) < z.r) o.slowT = Math.max(o.slowT || 0, 1.5);
    }
    this.spells?.zone(z, dt);
  }
}

/** Cuánto le queda a cada ranura para el HUD: {id, def, cd (0..1), left (s), block, cost}. */
export function slotInfo(game, i) {
  const p = game.player, id = p?.cls?.slots?.[i];
  if (!id || !SKILLS[id]) return null;
  return { id, def: SKILL_DEFS[id], left: cdLeft(p, id), block: skillBlock(game, id), cost: skillCost(game, id), active: hasEffect(p, id) || hasEffect(p, id === 'contraataque' ? 'riposte' : id) };
}
export { CLASSES };
