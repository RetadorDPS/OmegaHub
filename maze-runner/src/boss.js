/* =============================================================
   M6B-2 §15 — El primer gran guardián: el Custodio de la Cámara.

   Un coloso de piedra y bronce (≈4,4 u de alto) que los exploradores de
   antes dejaron guardando la Cámara. Es un Griever del juego a efectos de
   combate (la lista game.grievers): las espadas, las flechas, los
   compañeros de la escuadra y el botín lo tratan como a cualquier otra
   criatura. Lo que cambia es su cerebro (este archivo), su modelo
   (src/boss3d.js) y su forma de recibir daño:

   · Ataques telegrafiados (siempre se ven venir):
       mazazo     alza la maza (círculo rojo en el suelo donde caerá) y
                  golpea en área; la maza queda clavada: APERTURA.
       barrido    echa el brazo atrás (abanico de 150° delante): agáchate
                  o sal del abanico.
       embestida  pisa fuerte y brilla el ojo (franja en el suelo); carga
                  en línea recta. Si choca con una columna o un muro se
                  queda aturdido: APERTURA larga.
       onda       (fase 2) levanta los brazos y golpea el suelo: un anillo
                  que se expande. Se salta (o se esquiva rodando).
   · Punto débil: el núcleo ámbar de la espalda. Por detrás ×2; de frente,
     la coraza de piedra se queda casi todo (×0,35, mejor con penetración;
     la ruptura de armadura del guerrero la agrieta: ×0,65 mientras dura).
     Durante una apertura el núcleo queda al aire: ×1,7 desde cualquier lado.
   · Fase 2 (por debajo de la mitad): ruge, se mueve y golpea más rápido y
     añade la onda.
   · Solo o con escuadra: la vida crece con cada compañero que entra
     contigo (+45 %), y elige a quién atacar (prefiere al jugador).
   · La dificultad manda como en todo el juego (rpg.js: vida, daño,
     defensa); la muerte del jugador es la de su dificultad (death.js).
   ============================================================= */
import { Griever, VARIANTS } from './entities.js';
import { scaleGriever } from './rpg.js';

export const BOSS = {
  id: 'custodio', name: 'Custodio de la Cámara',
  hpMul: 4.5, squadHp: 0.45, rad: 2.4, height: 4.4,
  speed: [2.5, 3.2], turn: [1.5, 2.0],            // u/s y rad/s (fase 1, fase 2)
  dmg: { slam: 22, sweep: 14, charge: 20, quake: 11 },
  slam: { wind: [1.15, 0.95], r: 3.0, reach: 3.4, stuck: 2.4 },
  sweep: { wind: [0.85, 0.7], r: 4.8, arc: 0.26, rec: 0.8 },  // arc = cos(75°)
  charge: { wind: [1.0, 0.85], speed: 12, max: 1.6, stun: 3.2, rec: 1.0 },
  quake: { wind: 1.2, speed: 10, max: 22, width: 0.75, every: 11 },
  mul: { back: 2.0, side: 0.8, front: 0.35, open: 1.7 },
};

const clampAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Crea al Custodio dormido en el centro de la cámara (va al final de game.grievers). */
export function spawnBoss(game, ch) {
  const gr = new Griever(ch.center.x, ch.center.y, ch.floor, game.grievers.length);
  gr.bossId = BOSS.id;
  game.grievers.push(gr);
  bindBoss(game, gr, ch);
  gr._brain.reset(true);
  return gr;
}

/** Le pone el cerebro (también al cargar una partida: el cerebro no se guarda). */
export function bindBoss(game, gr, ch) {
  Object.defineProperty(gr, 'V', { configurable: true, enumerable: false, value: { ...VARIANTS.comun, name: BOSS.name, rad: BOSS.rad / 0.55, scale: 1, hp: 1, dmg: 1, spd: 1, sense: 1, xp: 6 } });
  Object.defineProperty(gr, 'rad', { configurable: true, enumerable: false, value: BOSS.rad });
  gr._brain = new BossBrain(game, gr, ch);
  return gr;
}

export class BossBrain {
  constructor(game, gr, ch) {
    this.game = game; this.gr = gr; this.ch = ch;
    this.st = 'sleep'; this.t = 0; this.cd = 2; this.quakeT = BOSS.quake.every;
    this.face = Math.PI; this.phase = 1; this.atk = null; this.ring = null; this.open = 0;
    this.squadN = 0; this.walk = 0; this.msgT = {};
  }

  /** Dormido y entero en su sitio (al empezar o tras la muerte del jugador). */
  reset(first = false) {
    const g = this.game, gr = this.gr, C = this.ch.center;
    gr.dead = false; gr.deadT = 0; gr.dormant = true; gr.x = C.x; gr.y = C.y;
    gr.floor = this.ch.floor; gr.state = 0; gr.atk = null; gr.stun = 0; gr.hitT = 0;
    gr.bleedT = 0; gr.burnT = 0; gr.slowT = 0;
    gr.danger = 3;                         // nivel de un sector de peligro alto (rpg.js)
    scaleGriever(g, gr);
    gr.maxHp = Math.round(gr.maxHp * BOSS.hpMul); gr.hp = gr.maxHp;
    gr.xpVal = Math.round((gr.xpVal || 40) * 6);
    this.st = 'sleep'; this.t = 0; this.atk = null; this.ring = null; this.open = 0; this.phase = 1;
    this.face = Math.PI; this.cd = 2; this.quakeT = BOSS.quake.every; this.squadN = 0;
    if (!first) this.game.events?.emit('boss.reset', { id: BOSS.id });
  }

  /** Despierta: la vida crece con los compañeros que han entrado contigo. */
  wake(squadN = 0) {
    const gr = this.gr;
    if (this.st !== 'sleep') return;
    this.squadN = squadN;
    gr.maxHp = Math.round(gr.maxHp * (1 + BOSS.squadHp * squadN)); gr.hp = gr.maxHp;
    gr.dormant = false; gr.state = 1; gr.aware = 1;
    this.st = 'wake'; this.t = 0;
    this.game.camKick = { x: 0.02, y: 0.08, t: 0.9, roll: 0.03 };
    this.game.audio?.rumble?.(); this.game.audio?.thunder?.();
    this.game.events?.emit('boss.wake', { id: BOSS.id, hp: gr.maxHp, squad: squadN });
  }

  get exposed() { return this.open > 0; }

  /* ---------------------------------------------------------- objetivos */
  _foes() {
    const g = this.game, p = g.player, f = this.ch.floor, out = [];
    if (p.floor === f && p.health > 0) out.push({ body: p, me: true });
    for (const m of g.squad?.mates?.() || []) if (!m.down && m.floor === f && m.body) out.push({ body: m.body, m });
    return out;
  }
  _target() {
    const gr = this.gr;
    let best = null, bd = Infinity;
    for (const o of this._foes()) {
      const d = Math.hypot(o.body.x - gr.x, o.body.y - gr.y) * (o.me ? 0.75 : 1);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  /* ---------------------------------------------------------- daño recibido */
  takeHit(dmg, fromX, fromY, stagger, hitOpts) {
    const gr = this.gr, g = this.game;
    if (!gr.active || this.st === 'wake' || this.st === 'roar') { gr.lastBlock = true; return false; }
    // M7B: la ruptura de armadura del guerrero agrieta también la coraza de piedra (penetración 0,5 mientras dura)
    const pen = Math.min(1, (hitOpts?.pen || 0) + (gr.sunderT > 0 ? 0.5 : 0));
    const bx = fromX - gr.x, by = fromY - gr.y, bl = Math.hypot(bx, by) || 1;
    const dot = (bx * Math.cos(this.face) + by * Math.sin(this.face)) / bl;
    let k, where;
    if (this.exposed) { k = BOSS.mul.open; where = 'open'; }
    else if (dot < -0.3) { k = BOSS.mul.back; where = 'back'; }
    else if (dot > 0.45) { k = BOSS.mul.front + 0.6 * pen; where = 'front'; }
    else { k = BOSS.mul.side; where = 'side'; }
    dmg *= k;
    dmg /= 1 + ((gr.defMul || 1) - 1) * (1 - pen);
    gr.lastBlock = where === 'front';
    gr.lastWhere = where;
    gr.hp -= dmg; gr.hitT = 0.25;
    this.dmgTaken = (this.dmgTaken || 0) + dmg;
    if (where === 'front') this._say('front', '🛡 La coraza de piedra se lo queda casi todo. Busca el núcleo ámbar de su espalda', 9);
    else if (where === 'back') this._say('back', '✦ ¡Al núcleo! Por la espalda le duele el doble', 12);
    else if (where === 'open') this._say('open', '✦ ¡Está expuesto! Ahora, desde cualquier lado', 10);
    if (gr.hp <= 0) {
      gr.hp = 0; gr.dead = true; gr.deadT = 0; gr.atk = null; this.atk = null; this.ring = null; this.st = 'dead';
      g.events?.emit('boss.dead', { id: BOSS.id });
      return true;
    }
    if (this.phase === 1 && gr.hp < gr.maxHp * 0.5) {
      this.phase = 2; this.st = 'roar'; this.t = 0; this.atk = null; this.open = 0;
      g.camKick = { x: 0.02, y: 0.07, t: 0.8, roll: 0.02 };
      g.audio?.thunder?.();
      g.toast?.('☄ ¡El Custodio ruge! Las grietas de su coraza arden: ahora es más rápido. ¡Salta las ondas!', 4);
      g.events?.emit('boss.phase', { id: BOSS.id, phase: 2 });
    }
    return false;
  }

  _say(key, text, every) {
    const g = this.game, t = g.time || 0;
    if ((this.msgT[key] || -1e9) + every > t) return;
    this.msgT[key] = t;
    g.toast?.(text, 2.2);
  }

  /* ---------------------------------------------------------- bucle */
  update(dt, game) {
    const gr = this.gr;
    gr.animT += dt;
    if (gr.hitT > 0) gr.hitT -= dt;
    if (gr.dead) { gr.deadT += dt; return; }
    if (this.st === 'sleep') return;
    // sangrado y quemadura (src/combat.js) también le afectan
    if (gr.bleedT > 0) { gr.bleedT -= dt; gr.hp -= 4 * dt; }
    if (gr.sunderT > 0) gr.sunderT -= dt;   // M7B
    if (gr.weakT > 0) gr.weakT -= dt;
    if (gr.frozenT > 0) gr.frozenT -= dt;
    if (gr.burnT > 0) { gr.burnT -= dt; gr.hp -= 5 * dt; }
    if (gr.hp <= 0) { gr.hp = 1; }
    this.t += dt;
    if (this.open > 0) this.open -= dt;
    this._ring(dt);
    const ph = this.phase - 1;
    if (this.st === 'wake') { if (this.t > 2.6) { this.st = 'fight'; this.t = 0; this.cd = 0.8; } return; }
    if (this.st === 'roar') { if (this.t > 1.6) { this.st = 'fight'; this.t = 0; this.cd = 0.5; } return; }
    if (this.st === 'stuck' || this.st === 'stun') {
      if (this.t > (this.st === 'stuck' ? BOSS.slam.stuck : BOSS.charge.stun)) { this.st = 'fight'; this.t = 0; this.cd = 0.6 + Math.random() * 0.5; }
      return;
    }
    if (this.atk) { this._attack(dt); return; }
    const tg = this._target();
    if (!tg) { this.walk = 0; return; }
    const b = tg.body, dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1;
    // gira despacio: rodearlo funciona (y deja la espalda al aire)
    const want = Math.atan2(dy, dx), da = clampAng(want - this.face), tr = BOSS.turn[ph] * dt;
    this.face += Math.max(-tr, Math.min(tr, da));
    this.cd -= dt * (gr.aggr || 1);
    if (this.phase === 2) this.quakeT -= dt;
    // elegir ataque
    if (this.cd <= 0 && Math.abs(da) < 0.9) {
      if (this.phase === 2 && this.quakeT <= 0) return this._start('quake', tg);
      if (d < 4.4) return this._start(Math.random() < 0.55 ? 'sweep' : 'slam', tg);
      if (d < 7.5 && Math.random() < 0.6) return this._start('slam', tg);
      if (d > 7) return this._start('charge', tg);
    }
    // acercarse
    const sp = BOSS.speed[ph] * (gr.spdMul || 1) * (gr.slowT > 0 ? 0.6 : 1);
    if (d > 3.2) {
      const mv = Math.min(sp * dt, d - 3);
      const nx = gr.x + Math.cos(this.face) * mv, ny = gr.y + Math.sin(this.face) * mv;
      const w = game.world;
      if (!w.circleBlocked(gr.floor, nx, gr.y, gr.rad * 0.8)) gr.x = nx;
      if (!w.circleBlocked(gr.floor, gr.x, ny, gr.rad * 0.8)) gr.y = ny;
      this.walk = 1;
    } else this.walk = 0;
  }

  _start(kind, tg) {
    const gr = this.gr, ph = this.phase - 1, b = tg.body;
    const a = { kind, t: 0, phase: 'wind', hit: new Set() };
    if (kind === 'slam') {
      a.wind = BOSS.slam.wind[ph];
      const dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1, r = Math.min(BOSS.slam.reach, d);
      a.x = gr.x + dx / d * r; a.y = gr.y + dy / d * r;
    } else if (kind === 'sweep') a.wind = BOSS.sweep.wind[ph];
    else if (kind === 'charge') { a.wind = BOSS.charge.wind[ph]; a.dir = this.face; a.go = 0; }
    else if (kind === 'quake') { a.wind = BOSS.quake.wind; this.quakeT = BOSS.quake.every; }
    a.tg = tg;
    this.atk = a; gr.atk = { kind, phase: 'wind', t: 0 };
    this.walk = 0;
    this.game.audio?.creature?.(gr, 'windup');
    this.game.events?.emit('boss.tell', { id: BOSS.id, kind });
  }

  /** Golpea a todo lo que cumpla `test(body)`. */
  _hitFoes(a, dmg, force, test, kx0 = null, ky0 = null) {
    const g = this.game, gr = this.gr;
    const D = dmg * (gr.dmgMul || 1) * (this.phase === 2 ? 1.15 : 1);
    for (const o of this._foes()) {
      const b = o.body, key = o.me ? 'me' : o.m;
      if (a.hit.has(key) || !test(b)) continue;
      a.hit.add(key);
      if (o.me) {
        if (g.combat?.invulnerable) { g.onDodged?.(gr); continue; }
        const kx = kx0 ?? b.x - gr.x, ky = ky0 ?? b.y - gr.y, l = Math.hypot(kx, ky) || 1;
        g.damagePlayer(D, kx / l, ky / l, force, gr);
        this.hitsOnPlayer = (this.hitsOnPlayer || 0) + 1;
      } else o.m.hurt(D, gr);
    }
  }

  _attack(dt) {
    const a = this.atk, gr = this.gr, g = this.game, w = g.world, ph = this.phase - 1;
    a.t += dt;
    // M7B: un coloso no se interrumpe. Aturdimientos de habilidades, paradas y
    // cadenas de rayos dejan gr.atk a null en cualquier criatura; aquí antes
    // eso rompía el cuadro (gr.atk.t sobre null). Su golpe sigue.
    if (!gr.atk) gr.atk = { kind: a.kind, phase: a.phase, t: a.t };
    gr.atk.t = a.t; gr.atk.phase = a.phase;
    if (a.phase === 'wind') {
      // sigue con la mirada hasta el 70 % (luego se compromete)
      if (a.t < a.wind * 0.7 && a.tg?.body) {
        const b = a.tg.body;
        this.face = Math.atan2(b.y - gr.y, b.x - gr.x);
        if (a.kind === 'charge') a.dir = this.face;
        if (a.kind === 'slam') { const dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1, r = Math.min(BOSS.slam.reach, d); a.x = gr.x + dx / d * r; a.y = gr.y + dy / d * r; }
      }
      if (a.t >= a.wind) { a.phase = 'strike'; a.t = 0; g.audio?.creature?.(gr, 'strike'); }
      return;
    }
    if (a.kind === 'slam') {
      this._hitFoes(a, BOSS.dmg.slam, 1.6, (b) => Math.hypot(b.x - a.x, b.y - a.y) < BOSS.slam.r && (b.z || 0) < 1.2);
      g.combat?.shockwave?.(a.x, a.y, gr.floor, BOSS.slam.r);
      g.camKick = { x: 0.01, y: 0.07, t: 0.4, roll: 0.02 };
      g.audio?.thunk?.();
      this.atk = null; gr.atk = null; this.st = 'stuck'; this.t = 0; this.open = BOSS.slam.stuck;
      this._say('stuck', '⚒ ¡La maza se ha clavado en el suelo! Es tu momento', 14);
      return;
    }
    if (a.kind === 'sweep') {
      const cf = Math.cos(this.face), sf = Math.sin(this.face);
      this._hitFoes(a, BOSS.dmg.sweep, 1.4, (b) => {
        const dx = b.x - gr.x, dy = b.y - gr.y, d = Math.hypot(dx, dy) || 1;
        return d < BOSS.sweep.r && (dx * cf + dy * sf) / d > BOSS.sweep.arc && (b.z || 0) < 1.6 && !(b.crouch && d > 2.5);
      });
      if (a.t > BOSS.sweep.rec) { this.atk = null; gr.atk = null; this.cd = 1.1 + Math.random() * 0.8; }
      return;
    }
    if (a.kind === 'charge') {
      const sp = BOSS.charge.speed * (gr.spdMul || 1) * (ph ? 1.1 : 1);
      const nx = gr.x + Math.cos(a.dir) * sp * dt, ny = gr.y + Math.sin(a.dir) * sp * dt;
      a.go += dt;
      if (w.circleBlocked(gr.floor, nx, ny, gr.rad * 0.85)) {
        // contra una columna o un muro: aturdido (apertura larga)
        this.atk = null; gr.atk = null; this.st = 'stun'; this.t = 0; this.open = BOSS.charge.stun;
        g.camKick = { x: 0.03, y: 0.06, t: 0.5, roll: 0.04 };
        g.combat?.sparkBurst?.(nx, ny, 2.2, gr.floor, 26, 0xffc070);
        g.audio?.clank?.(); g.audio?.thunk?.();
        this._say('stun', '💫 ¡Se ha estrellado! Aturdido: el núcleo está al aire', 12);
        g.events?.emit('boss.stun', { id: BOSS.id });
        return;
      }
      gr.x = nx; gr.y = ny;
      this._hitFoes(a, BOSS.dmg.charge, 2.2, (b) => Math.hypot(b.x - gr.x, b.y - gr.y) < gr.rad + 0.7 && (b.z || 0) < 1.8, -Math.sin(a.dir), Math.cos(a.dir));
      if (a.go > BOSS.charge.max) { this.atk = null; gr.atk = null; this.cd = BOSS.charge.rec + Math.random() * 0.6; }
      return;
    }
    if (a.kind === 'quake') {
      this.ring = { x: gr.x, y: gr.y, r: 1.5, hit: a.hit, a };
      g.combat?.shockwave?.(gr.x, gr.y, gr.floor, 4);
      g.camKick = { x: 0.01, y: 0.08, t: 0.5, roll: 0.02 };
      g.audio?.thunder?.();
      this.atk = null; gr.atk = null; this.cd = 1.4;
      this._say('quake', '⭕ ¡Onda de choque! Salta cuando te llegue el anillo', 20);
    }
  }

  /** La onda de la fase 2: un anillo que se expande; se salta o se esquiva. */
  _ring(dt) {
    const R = this.ring;
    if (!R) return;
    R.r += BOSS.quake.speed * dt;
    this._hitFoes(R.a, BOSS.dmg.quake, 1.2, (b) => Math.abs(Math.hypot(b.x - R.x, b.y - R.y) - R.r) < BOSS.quake.width && (b.z || 0) < 0.3);
    if (R.r > BOSS.quake.max) this.ring = null;
  }

  /** Para el modelo y la interfaz. */
  view() {
    const gr = this.gr, a = this.atk;
    return {
      st: this.st, face: this.face, walk: this.walk, phase: this.phase, exposed: this.exposed,
      atk: a ? { kind: a.kind, phase: a.phase, t: a.t, wind: a.wind, x: a.x, y: a.y, dir: a.dir } : null,
      ring: this.ring ? { x: this.ring.x, y: this.ring.y, r: this.ring.r } : null,
      hp: gr.hp, maxHp: gr.maxHp, dead: gr.dead, deadT: gr.deadT, hitT: gr.hitT, t: this.t,
    };
  }
}
