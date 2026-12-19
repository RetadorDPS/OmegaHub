/* =============================================================
   Maze Runner — Técnicas avanzadas (Misión 7B, E2) y misterios nuevos (M12)

   Antes, una por especialización; desde la Misión 12 se desbloquean por
   práctica, nivel o ecos (src/data/classes.js REQ) y usan los mismos
   sistemas que todo lo demás:
   · Baluarte: las criaturas cercanas pasan a perseguirte A TI (estado
     de persecución con tu posición), con −30 % de daño recibido.
   · Furia: efecto con modificadores (daño, velocidad, coste) y robo de
     vida en src/classes.js onDamage.
   · Danza de acero: cuatro golpes reales encadenados (skillStrike con la
     hoja de verdad: el muro los para) a velocidad doble.
   · Tiro certero: una flecha real con triple daño, crítico y perforación.
   · Trampa de cazador: un cepo del sistema de cepos (src/snares.js) sin
     gastar los del inventario.
   · Patada y salto: patada que aparta (con la colisión real, shove) y
     salto atrás con el arco ya tenso.
   ============================================================= */

import { IMPL, ensureWeapon, pickTarget, aimH } from './skills.js';
import { addEffect } from './combatkit.js';
import { movesFor, hurtOf, shove } from './combat.js';

const isBig = (gr) => (gr.V?.scale || 1) >= 1.25 || !!gr.bossId || !!gr.alpha;

IMPL.baluarte = {
  free: true,
  use(game, R) {
    const p = game.player, w = game.world;
    let n = 0;
    for (const o of game.grievers) {
      if (!o.active || o.dead || o.floor !== p.floor || o.stone) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d > R.rad || !w.hasLineOfSight(p.floor, p.x, p.y, o.x, o.y, d + 1)) continue;
      o.state = 1; o.lastX = p.x; o.lastY = p.y; o.alertTimer = 0; o.tauntT = R.dur; o.lureT = 0;
      if (o.target && o.target !== p) o.target = null;
      game.skills.mark(o, 1.2, 0xffc070);
      n++;
    }
    addEffect(p, 'baluarte', R.dur, { mods: { dmgTaken: 0.7, poise: 0.6 } });
    game.skills.ring(p.x, p.y, R.rad, 0.6, 0xffc070);
    game.audio.skill?.('roar');
    game.camKick = { x: 0, y: -0.02, t: 0.2 };
    game.toast?.(n ? `🛡 ${n} criatura${n > 1 ? 's van' : ' va'} a por ti` : '🛡 Baluarte: nadie al alcance', 1.6);
    return true;
  },
};

IMPL.furia = {
  free: true,
  use(game, R) {
    const p = game.player;
    addEffect(p, 'furia', R.dur, { mods: { dmg: 1.3, atkSpeed: 1.15, atkCost: 0.6 } });
    game.skills.ring(p.x, p.y, 2.2, 0.5, 0xff4a30);
    game.combat.sparkBurst(p.x, p.y, 1.2, p.floor, 18, 0xff5a30);
    game.audio.skill?.('roar');
    game.camKick = { x: 0, y: -0.03, t: 0.25 };
    return true;
  },
};

IMPL.danza_acero = {
  use(game, R) {
    ensureWeapon(game, 'melee');
    const p = game.player, list = movesFor(p);
    let i = 0;
    const strike = () => {
      const m = list[i % list.length];
      return game.combat.skillStrike({ ...m, wind: m.wind * 0.55, rec: Math.min(0.12, m.rec * 0.4), cost: 0 }, sk);
    };
    const sk = {
      id: 'danza_acero', dmg: R.dmg, speed: 1.5, stagger: 0.9, crack: 1,
      onAct() { game.audio.skill?.('swing'); },
      next() { i++; if (i >= R.n) return false; return strike(); },
    };
    return strike();
  },
};

IMPL.tiro_certero = {
  use(game, R) {
    ensureWeapon(game, 'bow');
    const p = game.player, cb = game.combat;
    const tg = pickTarget(game, 80, 0.3);
    p.draw = 1;
    const L = tg ? cb.launchAt(tg.x, tg.y, aimH(tg), 1) : cb.launch(1);
    if (tg) { p.body = Math.atan2(tg.y - p.y, tg.x - p.x); p.atkDir = p.body; }
    cb.fireArrow(1, 0, { L, exact: true, dmg: R.dmg, crit: 1, pierce: R.pierce, pen: 0.5, trailCol: [1, 1, 1] });
    p.draw = 0;
    game.camKick = { x: 0, y: 0.02, t: 0.15 };
    return true;
  },
};

IMPL.trampa_cazador = {
  free: true,
  block(game) { return game.snares ? null : 'ahora no'; },
  use(game) {
    if (!game.snares?.place()) return false;
    game.audio.skill?.('trap');
    game.toast?.('🪤 Cepo montado', 1.2);
    return true;
  },
};

IMPL.patada_salto = {
  free: true,
  use(game, R) {
    const p = game.player, w = game.world;
    // la criatura de delante, a la distancia de una pierna
    let best = null, bd = 2.6;
    for (const gr of game.grievers) {
      if (!gr.active || gr.dead || gr.floor !== p.floor) continue;
      const dx = gr.x - p.x, dy = gr.y - p.y, d = Math.hypot(dx, dy) - hurtOf(gr).r;
      let da = Math.atan2(dy, dx) - (p.body ?? p.dir); da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d < bd && Math.abs(da) < 1.1) { bd = d; best = gr; }
    }
    if (best) {
      const dx = best.x - p.x, dy = best.y - p.y, d = Math.hypot(dx, dy) || 1;
      game.combat.damageGriever(best, 14, 1.2, 0.5, { noBack: true, type: 'contundente' });
      if (!best.dead) {
        const k = R.knock * (isBig(best) ? 0.35 : 1);
        shove(best, w, dx / d * k, dy / d * k, game);
        best.stun = Math.max(best.stun || 0, isBig(best) ? 0.4 : 0.9);
        if (best.atk) best.atk = null;
        game.skills.mark(best, 0.9, 0xfff2a0, 'stars');
      }
      game.combat.sparkBurst(best.x, best.y, 0.8, p.floor, 10, 0xd8c8a0);
      game.audio.skill?.('thud');
      game.hitStop = Math.max(game.hitStop || 0, 0.08);
    }
    // salto atrás con el arco listo (tensado instantáneo unos segundos)
    const by = p.body ?? p.dir, dur = 0.38;
    p.atk = null; p.guard = null;
    p.dodge = { t: 0, dx: -Math.cos(by), dy: -Math.sin(by), side: 0, kind: 'back', dur, speed: 3.2 / (dur * 0.567), iframes: 0.3, cost: 0 };
    p.dodgeCd = 0.4;
    if (p.weapons.includes('bow')) { p.weapon = 'bow'; addEffect(p, 'quickdraw', 2.4, { mods: { drawSpeed: 4 } }); }
    return true;
  },
};

/* ============================================================= misterios (M12)
   Fenómenos que el corredor descubre (ecos). Gastan eco (p.mana). */

// Percepción: notas a las criaturas cercanas, también tras los muros.
IMPL.percepcion = {
  free: true,
  use(game, R) {
    const p = game.player;
    let n = 0;
    for (const o of game.grievers) {
      if (!o.active || o.dead || o.floor !== p.floor || o.stone) continue;
      if (Math.hypot(o.x - p.x, o.y - p.y) > R.rad) continue;
      game.skills.mark(o, R.dur, 0x8fd8ff, 'sense');
      o.sensedT = R.dur;
      n++;
    }
    game.skills.ring(p.x, p.y, R.rad * 0.35, 0.9, 0x8fd8ff);
    game.audio.skill?.('arcane');
    game.toast?.(n ? `✧ Notas ${n} criatura${n > 1 ? 's' : ''} a tu alrededor` : '✧ Silencio: nada vivo cerca', 1.8);
    return true;
  },
};

// Filo de eco: el arma pega y aturde más un rato.
IMPL.filo_eco = {
  free: true,
  use(game, R) {
    const p = game.player;
    ensureWeapon(game, 'melee');
    addEffect(p, 'filo_eco', R.dur, { mods: { dmg: R.dmg, stagger: R.stagger || 1.1 } });
    game.combat.sparkBurst(p.x, p.y, 1.1, p.floor, 16, 0x8fd8ff);
    game.audio.skill?.('arcane');
    return true;
  },
};

// Paso de eco: desplazamiento corto y rapidísimo, invulnerable; el muro lo para (shove de la esquiva).
IMPL.paso_eco = {
  free: true,
  block: (game) => (game.player.dodge ? 'ahora no' : null),
  use(game, R) {
    const p = game.player, dur = 0.2;
    const by = p.body ?? p.dir;   // hacia donde miras (corriendo, hacia donde corres)
    p.atk = null; p.guard = null;
    p.dodge = { t: 0, dx: Math.cos(by), dy: Math.sin(by), side: 0, kind: 'roll', dur, speed: R.dist / (dur * 0.567), iframes: dur + 0.05, cost: 0, eco: true };
    p.dodgeCd = 0.3;
    p.skillIfr = Math.max(p.skillIfr || 0, dur + 0.05);
    game.skills.ring(p.x, p.y, 0.9, 0.35, 0x8fd8ff);
    game.combat.sparkBurst(p.x, p.y, 0.9, p.floor, 10, 0x8fd8ff);
    game.audio.skill?.('dodge');
    return true;
  },
};

// Senda oculta: las salas y pasajes secretos cercanos quedan señalados en el mapa.
IMPL.senda_oculta = {
  free: true,
  use(game, R) {
    const p = game.player;
    let n = 0;
    const D = game.disc, st = D?.st, L = D?.layer;
    if (st && L?.secrets) {
      for (const s of L.secrets) {
        if (st.done[s.id] || st.hint[s.id] || !s.outer) continue;
        if (Math.hypot(s.outer[0] - p.x, s.outer[1] - p.y) > R.rad) continue;
        st.hint[s.id] = 1; n++;
        game.skills.ring(s.outer[0], s.outer[1], 1.4, 3, 0xc890ff, p.floor);
      }
    }
    const X = game.wx?.state?.secrets;
    for (const q of game.world.pois || []) {
      if (q.kind !== 'crack' || (X && X[q.link]) || q.floor !== undefined && q.floor !== p.floor) continue;
      if (Math.hypot(q.x - p.x, q.y - p.y) > R.rad) continue;
      game.skills.ring(q.x, q.y, 1.2, 6, 0xc890ff, p.floor);
      n++;
    }
    game.audio.skill?.('arcane');
    game.toast?.(n ? `✧ La piedra zumba: ${n} lugar${n > 1 ? 'es esconden' : ' esconde'} algo (mira el mapa y busca el brillo violeta)` : '✧ Nada oculto cerca… por ahora', 3);
    return true;
  },
};
