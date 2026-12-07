/* =============================================================
   Voces de las criaturas (Misión 1)

   Cada especie (VARIANTS de entities.js + escarabajos + ganado) tiene su
   propio juego de sonidos (catalog.CREATURE_PROFILE) y se oye ANTES de
   verse: respiraciones, pasos con su propia zancada, gruñidos, alerta al
   detectar, rugido al lanzarse, preparación y golpe de cada ataque,
   heridas, retirada y muerte.

   Sincronía con la IA sin tocar sus reglas: este módulo observa el estado
   de cada criatura (CR_PATROL/CR_CHASE/CR_SEARCH, atk.phase, hp, fleeT, dead…) y
   dispara el sonido en la transición; las decisiones puntuales de la IA
   (chillido de caza, siseo, escupitajo) llegan por creature() desde
   entities.js. Sólo se procesan las criaturas cercanas (nivel de detalle).
   ============================================================= */

import { CREATURE_PROFILE } from './catalog.js';

const crRnd = (a, b) => a + Math.random() * (b - a);
const CR_PATROL = 0, CR_CHASE = 1, CR_SEARCH = 2, CR_ALERT = 3, CR_INVEST = 4;
const CR_NEAR = 90;          // más lejos ni se observa (sólo eventos fuertes)

export class CreatureAudio {
  constructor(engine) {
    this.e = engine;
    this.track = new Map();   // criatura → memoria de su último estado
    this.scanT = 0;
  }

  sp(g) { return CREATURE_PROFILE[g.variant] ? g.variant : 'comun'; }

  /** Disparo de una voz en la posición de la criatura. */
  voice(g, ev, o = {}) {
    const sp = o.sp || this.sp(g);
    this.onVocal?.(g, ev, sp);
    return this.e.play(`cr.${sp}.${ev}`, { x: g.x, y: g.y, z: (g.jumpH || 0) + (sp === 'bruto' ? 2 : 1.2), floor: g.floor, ...o });
  }

  /** Sonidos que decide la propia IA (entities.js). */
  event(g, ev, vol = 1) {
    const sp = this.sp(g);
    const map = { growl: 'growl', hiss: 'growl', shriek: sp === 'palido' && g.lightFlee ? 'recoil' : 'roar', call: 'roar', windup: 'windup', strike: 'attack', spit: 'spit', splat: 'splat' };
    let e = map[ev] || ev;
    // en plena caza alterna el gruñido con su sonido de persecución
    if (ev === 'growl' && g.state === CR_CHASE && Math.random() < 0.5) e = 'chase';
    // el bruto golpea el suelo en su ataque de aplastamiento
    if (ev === 'strike' && g.atk?.kind === 'slam') { this.voice(g, 'slam'); this.e.duckMusic(0.6, 0.8); }
    const v = this.voice(g, e, { vol: Math.max(0.35, vol) });
    if (v && (e === 'roar' || e === 'recoil')) this.e.duckMusic(0.5, 1.4);
    return v;
  }

  update(dt, game) {
    const p = game.player;
    if (!p || !this.e.ready) return;
    const now = performance.now() / 1000;
    for (const g of game.grievers || []) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      let m = this.track.get(g);
      if (!m) { m = { state: g.state, hp: g.hp, dead: g.dead, flee: 0, atk: null, px: g.x, py: g.y, acc: 0, idleT: crRnd(1, 6), chaseT: 1, dorm: g.dormant }; this.track.set(g, m); }
      const P = CREATURE_PROFILE[this.sp(g)] || CREATURE_PROFILE.comun;
      if (d > CR_NEAR || g.dormant) {
        m.state = g.state; m.hp = g.hp; m.dead = g.dead; m.px = g.x; m.py = g.y; m.dorm = g.dormant; m.flee = g.fleeT || 0;
        continue;
      }
      // --- transiciones de estado de la IA
      if (g.dead && !m.dead) { this.voice(g, 'death'); game.events?.emit('creature.state', { g, from: m.state, to: 'dead' }); }
      else if (!g.dead) {
        if (g.state !== m.state) {
          game.events?.emit('creature.state', { g, from: m.state, to: g.state });
          if (g.state === CR_CHASE && m.state !== CR_CHASE) {
            // detección: alerta y, un instante después, el rugido de caza
            this.voice(g, 'alert');
            setTimeout(() => { if (!g.dead && g.state === CR_CHASE) this.voice(g, 'roar'); }, 450 + Math.random() * 300);
            this.e.duckMusic(0.55, 1.2);
            m.chaseT = crRnd(...(P.chaseEvery || [2, 3]));
          } else if (g.state === CR_SEARCH) this.voice(g, 'growl', { vol: 0.7 });
          // v19.1: alerta = gruñido bajo (algo le ha llamado la atención);
          // investigar = olfateo (idle) mientras se acerca a mirar
          else if (g.state === CR_ALERT) this.voice(g, 'growl', { vol: 0.45 });
          else if (g.state === CR_INVEST) this.voice(g, 'idle', { vol: 0.75 });
          else if (g.state === CR_PATROL && m.state === CR_SEARCH) this.voice(g, 'idle', { vol: 0.8 });
        }
        if (g.hp < m.hp - 0.5) this.voice(g, 'hurt');
        const fl = g.fleeT || 0;
        if (fl > 0 && !(m.flee > 0)) this.voice(g, g.lightFlee && this.sp(g) === 'palido' ? 'recoil' : 'retreat');
        // pasos: según la distancia recorrida y la zancada de la especie
        const mv = Math.hypot(g.x - m.px, g.y - m.py);
        if (mv < 5 && P.stride > 0 && P.stepVol > 0) {
          m.acc += mv;
          if (m.acc >= P.stride) { m.acc = 0; if (d < 30) this.voice(g, 'step', { vol: g.state === CR_CHASE ? 1 : 0.7 }); }
        }
        // presencia: respiración/idle al patrullar o acechar; ruido de caza
        m.idleT -= dt;
        if (m.idleT <= 0) {
          m.idleT = crRnd(...P.idleEvery) * (g.state === CR_CHASE ? 2 : 1);
          if (g.state !== CR_CHASE) this.voice(g, P.breath && d < 22 && Math.random() < 0.6 ? 'breath' : 'idle');
        }
      }
      m.state = g.state; m.hp = g.hp; m.dead = g.dead; m.px = g.x; m.py = g.y; m.flee = g.fleeT || 0; m.dorm = g.dormant;
    }
    // escarabajos de CRUEL: chasquidos al acecho
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = crRnd(1.5, 4);
      const bs = game.explore?.beetles || [];
      let best = null, bd = 26;
      for (const b of bs) {
        if (!b.alive || b.floor !== p.floor) continue;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) this.e.play('cr.escarabajo.idle', { x: best.x, y: best.y, z: best.h || 1.5, floor: best.floor });
    }
    // memoria sólo de los que existen
    if (this.track.size > (game.grievers?.length || 0) + 8) for (const k of this.track.keys()) if (!game.grievers.includes(k)) this.track.delete(k);
    void now;
  }

  reset() { this.track.clear(); }
}
