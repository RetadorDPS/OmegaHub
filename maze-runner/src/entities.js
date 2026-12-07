/* =============================================================
   Maze Runner Mobile — Entidades: Grievers, objetos y bengalas

   v10: fiel a la película — de día los Grievers duermen en sus
   guaridas y el laberinto es para explorar (salvo algún día raro en
   que uno sale a plena luz); al anochecer salen y cazan, y las
   puertas cerradas protegen El Área. Ahora se les puede herir y
   matar: tienen vida, se aturden y retroceden con cada golpe.
   ============================================================= */

import { FL, DIL } from './world.js';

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
  bow: { sprite: 'bow', h: 1.3, yBase: 0.05, label: 'Arco' },
  arrows: { sprite: 'arrows', h: 0.9, yBase: 0.03, label: 'Flechas' },
  scrap: { sprite: 'scrap', h: 0.7, yBase: 0.02, label: 'Piezas' },
  compass: { sprite: 'compass', h: 0.65, yBase: 0.03, label: 'Brújula de Kell' },
  moonflower: { sprite: 'moonflower', h: 0.85, yBase: 0.0, label: 'Flor de luna' },
  alphaplate: { sprite: 'alphaplate', h: 0.95, yBase: 0.02, label: 'Placa del Acorazado' },
  cruelcrate: { sprite: 'cruelcrate', h: 1.0, yBase: 0.0, label: 'Caja de CRUEL' },
};

/** Armas cuerpo a cuerpo: daño, alcance (u), enfriamiento (s) y medio
    ángulo del golpe (rad). La lanza llega más lejos pero es lenta y
    estrecha; el machete es rápido y barre más ancho. */
export const WEAPONS = {
  fists: { name: 'Puños', icon: '✊', dmg: 10, reach: 1.8, cd: 0.5, arc: 0.75 },
  machete: { name: 'Machete', icon: '🔪', dmg: 34, reach: 2.4, cd: 0.45, arc: 0.95 },
  spear: { name: 'Lanza', icon: '🔱', dmg: 48, reach: 3.6, cd: 0.8, arc: 0.45 },
  bow: { name: 'Arco', icon: '🏹', dmg: 45, reach: 60, cd: 0.4, arc: 0 },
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

/** v15: radio de la sala segura junto a cada escotilla del subsuelo: los
    Grievers no entran (luces verdes de CRUEL, la maquinaria los repele). */
export const SAFE_R = 8.5;
export function inSafeRoom(world, floor, x, y, pad = 0) {
  if (floor !== FL.UNDER) return false;
  for (const h of world.hatches || []) {
    const dx = x - (h.x + DIL / 2), dy = y - (h.y + DIL / 2);
    if (dx * dx + dy * dy < (SAFE_R + pad) * (SAFE_R + pad)) return true;
  }
  return false;
}

// sentidos y velocidad (unidades de mundo; pasillos de 6u). v15: el corredor
// trota a 3.2 y corre a 5.8 u/s; un Griever nocturno a 5.4 te alcanza si se
// te acaba la resistencia, que es justo la tensión de la película.
const SENSE = {
  day: { see: 24, hearRun: 22, hearWalk: 8, chase: 4.3, search: 2.6, patrol: 1.6, alert: 6, dmg: 12 },
  night: { see: 42, hearRun: 40, hearWalk: 16, chase: 5.4, search: 3.6, patrol: 2.3, alert: 10, dmg: 16 },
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
    this.atk = null;
  }

  get active() { return !this.dead && !this.dormant; }

  /** Despierta (o resucita) al Griever en una posición nueva. */
  wake(x, y, hp = 110) {
    this.x = x; this.y = y; this.spawnX = x; this.spawnY = y;
    this.dead = false; this.deadT = 0; this.dormant = false;
    this.maxHp = hp; this.hp = hp;
    this.state = PATROL; this.alertTimer = 0; this.stun = 0; this.hitT = 0; this.target = null; this.atk = null;
  }

  sleep() {
    this.dormant = true; this.dayRogue = false;
    this.state = PATROL; this.alertTimer = 0; this.target = null; this.atk = null;
  }

  /** Golpe del jugador: daño, aturdimiento (stagger), retroceso y alerta.
      Un golpe fuerte (stagger >= 0.4) interrumpe su ataque. Durante la
      recuperación tras embestir es vulnerable (+35% de daño).
      Devuelve true si el golpe lo mató. */
  takeHit(dmg, fromX, fromY, world, stagger = 0.3, knock = 1) {
    if (!this.active) return false;
    if (this.atk && this.atk.phase === 'recover') dmg *= 1.35;
    this.hp -= dmg;
    this.hitT = 0.25;
    if (!this.atk || stagger >= 0.4) {
      this.stun = Math.max(this.stun, stagger);
      if (this.atk) { this.atk = null; this.attackCd = Math.max(this.attackCd, 0.7); }
    }
    this.state = CHASE; this.alertTimer = 8;
    const dx = this.x - fromX, dy = this.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    const steps = Math.round(4 + 6 * knock * Math.min(1, stagger + 0.3));
    for (let k = 0; k < steps; k++) {
      const nx = this.x + (dx / d) * 0.12, ny = this.y + (dy / d) * 0.12;
      if (!world.circleBlocked(this.floor, nx, this.y, G_RADIUS)) this.x = nx;
      if (!world.circleBlocked(this.floor, this.x, ny, G_RADIUS)) this.y = ny;
    }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.deadT = 0; this.atk = null; return true; }
    return false;
  }

  /** Inicia un ataque telegrafiado: 'lunge' (se alza y embiste) o 'swipe'. */
  startAttack(kind, game, S) {
    const p = game.player;
    const night = S === SENSE.night;
    this.atk = {
      kind, phase: 'wind', t: 0, hit: false,
      dx: p.x - this.x, dy: p.y - this.y,
      wind: kind === 'lunge' ? (night ? 0.55 : 0.72) : (night ? 0.34 : 0.42),
    };
    const l = Math.hypot(this.atk.dx, this.atk.dy) || 1;
    this.atk.dx /= l; this.atk.dy /= l;
    game.audio.gWindup?.(kind === 'lunge');
  }

  updateAttack(dt, game, S) {
    const a = this.atk, p = game.player, w = game.world;
    a.t += dt;
    const night = S === SENSE.night;
    const toX = p.x - this.x, toY = p.y - this.y, td = Math.hypot(toX, toY) || 1;
    if (a.phase === 'wind') {
      // sigue al jugador con la mirada hasta el último 30% (luego se compromete)
      if (a.t < a.wind * 0.7) { a.dx = toX / td; a.dy = toY / td; }
      if (a.kind === 'lunge') {
        const nx = this.x - a.dx * 0.5 * dt, ny = this.y - a.dy * 0.5 * dt;
        if (!w.circleBlocked(this.floor, nx, ny, G_RADIUS)) { this.x = nx; this.y = ny; }
      }
      if (a.t >= a.wind) { a.phase = 'strike'; a.t = 0; game.audio.gStrike?.(); }
      return;
    }
    if (a.phase === 'strike') {
      const dur = a.kind === 'lunge' ? 0.24 : 0.13;
      if (a.kind === 'lunge') {
        const sp = 15 * (1 - a.t / dur * 0.5);
        const nx = this.x + a.dx * sp * dt, ny = this.y + a.dy * sp * dt;
        if (!w.circleBlocked(this.floor, nx, this.y, G_RADIUS)) this.x = nx;
        if (!w.circleBlocked(this.floor, this.x, ny, G_RADIUS)) this.y = ny;
      }
      if (!a.hit) {
        // punto de impacto: el aguijón/las garras delante del cuerpo
        const reach = a.kind === 'lunge' ? 1.5 : 1.3;
        const hx = this.x + a.dx * reach, hy = this.y + a.dy * reach;
        const dHit = Math.hypot(p.x - hx, p.y - hy);
        const facing = (toX * a.dx + toY * a.dy) / td;
        if (dHit < (a.kind === 'lunge' ? 1.35 : 1.5) && facing > 0.2 && this.floor === p.floor) {
          a.hit = true;
          if (game.combat?.invulnerable) {
            game.onDodged?.(this);
          } else {
            const dmg = (a.kind === 'lunge' ? (night ? 26 : 18) : S.dmg) * (this.elite ? 1.35 : 1);
            game.damagePlayer(dmg, a.dx, a.dy, a.kind === 'lunge' ? 1.8 : 0.9, this);
          }
        }
      }
      if (a.t >= dur) { a.phase = 'recover'; a.t = 0; }
      return;
    }
    if (a.phase === 'recover') {
      const dur = a.kind === 'lunge' ? 0.65 : 0.35;
      if (a.t >= dur) {
        this.atk = null;
        this.attackCd = (a.kind === 'lunge' ? 1.3 : 0.8) + Math.random() * (night ? 0.6 : 1.1);
      }
    }
  }

  update(dt, game) {
    const p = game.player, w = game.world;
    this.animT += dt;
    if (this.dead) { this.deadT += dt; return; }
    if (this.dormant) return;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    // v15: efectos de flechas especiales
    if (this.slowT > 0) this.slowT -= dt;
    if (this.burnT > 0 || this.bleedT > 0) {
      this._dotT = (this._dotT || 0) + dt;
      if (this.burnT > 0) this.burnT -= dt;
      if (this.bleedT > 0) this.bleedT -= dt;
      if (this._dotT >= 0.5) {
        this._dotT = 0;
        const dmg = (this.burnT > 0 ? 4 : 0) + (this.bleedT > 0 ? 2 : 0);
        if (dmg && game.combat) game.combat.damageGriever(this, dmg, 0, 0);
        if (this.dead) return;
      }
    }
    this.growlCd -= dt;
    if (this.stun > 0) { this.stun -= dt; return; }

    if (this.floor !== p.floor) { this.atk = null; return; }
    if (game.time < game.graceTime) return;

    const S = game.isNight || this.floor === FL.UNDER ? SENSE.night : SENSE.day;
    if (this.atk && inSafeRoom(w, this.floor, p.x, p.y)) this.atk = null;
    if (this.atk) { this.updateAttack(dt, game, S); if (this.atk) return; }
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);

    // streaming: muy lejos, latente
    if (d > 140) { this.state = PATROL; return; }

    const underBoost = this.floor === FL.UNDER ? 1.12 : 1;
    // esconderse (v15): agachado y con la luz apagada, un Griever que no te
    // persigue solo te ve de muy cerca; la linterna encendida en la oscuridad
    // te delata desde más lejos
    const dark = game.isNight || this.floor === FL.UNDER;
    let seeR = S.see * underBoost;
    if (p.crouch && !p.flashOn && this.state !== CHASE) seeR *= p.moving ? 0.5 : (dark ? 0.18 : 0.35);
    else if (p.flashOn && dark) seeR *= 1.2;
    p.hidden = p.crouch && !p.flashOn && !p.moving && seeR < 6;
    const sees = d < seeR && w.hasLineOfSight(this.floor, this.x, this.y, p.x, p.y, seeR);
    // la lluvia tapa tus pasos (v13)
    const noiseR = (p.running ? S.hearRun : (p.moving ? S.hearWalk * (p.crouch ? 0.25 : p.ambling ? 0.5 : 1) : 0)) * (1 - 0.55 * (game.rain || 0));
    const hears = noiseR > 0 && d < noiseR * underBoost;

    // en la sala segura no te persiguen: te pierden y se dan la vuelta
    const pSafe = inSafeRoom(w, this.floor, p.x, p.y);
    if ((sees || hears) && !pSafe) {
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
    if (this.slowT > 0) sp *= 0.55;

    let nx = this.x + dirX * sp * dt;
    let ny = this.y + dirY * sp * dt;
    if (inSafeRoom(w, this.floor, nx, ny, G_RADIUS) && !inSafeRoom(w, this.floor, this.x, this.y, G_RADIUS)) {
      nx = this.x; ny = this.y;
      if (this.state === CHASE) { this.state = SEARCH; this.alertTimer = 0; }
      this.pickWander(w);
    }
    const before = this.x + this.y;
    if (!w.circleBlocked(this.floor, nx, this.y, G_RADIUS)) this.x = nx;
    if (!w.circleBlocked(this.floor, this.x, ny, G_RADIUS)) this.y = ny;
    if (Math.abs(this.x + this.y - before) < 0.0005) {
      this.stuck += dt;
      if (this.stuck > 0.8) { this.pickWander(w); this.stuck = 0; }
    } else this.stuck = 0;

    const nd = Math.hypot(p.x - this.x, p.y - this.y);
    // ataques: zarpazo si estás encima, embestida telegrafiada a media distancia
    if (this.state === CHASE && this.attackCd <= 0 && p.health > 0 && !pSafe) {
      if (nd < 2.5) this.startAttack('swipe', game, S);
      else if (nd < (game.isNight ? 6.5 : 5.2) && sees) this.startAttack('lunge', game, S);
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
