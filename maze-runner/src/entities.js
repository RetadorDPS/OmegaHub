/* =============================================================
   Maze Runner Mobile — Entidades: Grievers, objetos y bengalas

   v10: fiel a la película — de día los Grievers duermen en sus
   guaridas y el laberinto es para explorar (salvo algún día raro en
   que uno sale a plena luz); al anochecer salen y cazan, y las
   puertas cerradas protegen El Área. Ahora se les puede herir y
   matar: tienen vida, se aturden y retroceden con cada golpe.
   ============================================================= */

import { FL, DIL } from './world.js';
import { AI, PERSONA, perceive } from './ai/perception.js';
import { PathFollower } from './ai/nav.js';
import { speciesV } from './data/species.js';
import { speciesPre, speciesPerc, speciesWander, speciesChase, speciesAttack, speciesHit, hasBeh } from './behaviors.js';
import { familyHit, dotDamage } from './creatures.js';
import { ATK_GAP } from './data/difficulty.js';

/** M7B: aguante al dolor de las criaturas (ver takeHit): cuánto suma cada aturdimiento, tope, mínimo que conserva y recuperación por segundo. */
export const STUN_FAT = { gain: 0.55, max: 0.7, floor: 0.3, decay: 0.22 };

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
  // E2: lo que dejaste al morir en Difícil (usa el dibujo de la mochila)
  lostpack: { sprite: 'backpack', h: 0.95, yBase: 0.03, label: 'Tu mochila perdida' },
  crewpack: { sprite: 'backpack', h: 0.95, yBase: 0.03, label: 'Bolsa de un compañero caído' },   // M6B-1
  lootbag: { sprite: 'backpack', h: 0.7, yBase: 0.02, label: 'Botín', model: true },              // M6B-2: modelo 3D (render3d)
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

// v19.1 (Misión 2): estados nuevos — alerta (se para y mira), investigación
// (va a donde oyó o entrevió algo) y regreso (vuelve a su zona). Los
// valores 0-2 no cambian: otros módulos los comparan directamente.
const PATROL = AI.PATROL, CHASE = AI.CHASE, SEARCH = AI.SEARCH, ALERT = AI.ALERT, INVESTIGATE = AI.INVESTIGATE, RETURN = AI.RETURN;
export const GRIEVER_STATE = { PATROL, CHASE, SEARCH, ALERT, INVESTIGATE, RETURN };

/** v15: radio de la sala segura junto a cada escotilla del subsuelo: los
    Grievers no entran (luces verdes de CRUEL, la maquinaria los repele). */
export const SAFE_R = 8.5;
export function inSafeRoom(world, floor, x, y, pad = 0) {
  if (floor !== FL.UNDER || world.escapeAlarm) return false; // V22: la alarma de la Huida apaga las salas seguras
  for (const h of world.hatches || []) {
    const dx = x - (h.x + DIL / 2), dy = y - (h.y + DIL / 2);
    if (dx * dx + dy * dy < (SAFE_R + pad) * (SAFE_R + pad)) return true;
  }
  return false;
}

// sentidos y velocidad (unidades de mundo; pasillos de 6u). v15.1: el
// corredor anda a 3.2, trota a 5.8 y corre a 8.1 u/s (unos 13 s de aire).
// De día un Griever (5.0) se deja atrás trotando; de noche (7.3) solo
// corriendo a tope, y la resistencia no da para mucho: quedarse fuera de
// noche es una muerte casi segura, como en la película.
const SENSE = {
  day: { see: 26, hearRun: 24, hearWalk: 8, chase: 5.0, search: 3.0, patrol: 1.7, alert: 7, dmg: 15, lunge: 24 },
  night: { see: 58, hearRun: 60, hearWalk: 22, chase: 7.3, search: 4.8, patrol: 3.0, alert: 18, dmg: 28, lunge: 42 },
};
export const G_RADIUS = 0.7;

/** v19: el Pálido — carne gris sin ojos, encorvado, brazos largos y garras.
    No es una máquina de CRUEL como los Grievers: vive en el Laberinto.
    · De DÍA acecha agazapado en un callejón sin salida de su sector: casi
      no ve (13 u), pero oye correr. Si pasas andando o agachado, sigue
      quieto; si corres cerca, salta sobre ti. Corre algo más que un
      Griever de día (5.6): trotando apenas le sacas ventaja.
    · De NOCHE sale de caza en pareja: si uno te encuentra, avisa al otro.
    · Odia la luz: la linterna en la cara (de noche o en los túneles) lo
      hace retroceder unos segundos, y una bengala lo espanta de lejos.
    · Frágil (menos vida que un Acechador) pero sus zarpazos duelen. */
const PAL_SENSE = {
  day: { see: 13, hearRun: 20, hearWalk: 6, chase: 5.6, search: 3.4, patrol: 1.4, alert: 6, dmg: 13, lunge: 22 },
  night: { see: 34, hearRun: 46, hearWalk: 16, chase: 6.9, search: 4.6, patrol: 2.6, alert: 14, dmg: 22, lunge: 34 },
};

/** v16: tipos de Griever. Todos son la misma pesadilla de CRUEL (carne,
    patas mecánicas, aguijón), pero cada uno caza distinto y pide otra
    táctica:
    · Acechador: pequeño, pálido y rapidísimo; salta sobre ti desde lejos.
      Poca vida: aguanta el salto (esquiva) y castígalo al aterrizar.
    · Bruto: enorme y lento, con placas de metal en la cabeza y el pecho.
      Por delante casi no le haces nada: rodéalo. Su pisotón golpea en
      área — aléjate cuando se alce.
    · Escupidor: guarda las distancias y escupe ácido con la cola. El
      charco quema. Acércate rápido (en zigzag) o usa el arco. */
export const VARIANTS = {
  comun: { name: 'Griever', hp: 1, dmg: 1, spd: 1, sense: 1, xp: 1, scale: 1, rad: 1 },
  acechador: { name: 'Acechador', hp: 0.55, dmg: 0.8, spd: 1.22, sense: 1.2, xp: 0.95, scale: 0.74, rad: 0.78 },
  bruto: { name: 'Bruto', hp: 1.55, dmg: 1.3, spd: 0.8, sense: 0.85, xp: 1.9, scale: 1.3, rad: 1.15 },
  escupidor: { name: 'Escupidor', hp: 0.8, dmg: 0.9, spd: 0.95, sense: 1.12, xp: 1.3, scale: 0.95, rad: 0.95 },
  palido: { name: 'Pálido', hp: 0.45, dmg: 1, spd: 1, sense: 1, xp: 0.9, scale: 1, rad: 0.8 },
};

/** Parámetros de cada ataque: preparación (día/noche), golpe, recuperación
    (ventana para castigarlo), alcance del impacto y empuje. */
/* M7A: unblock = no se para (hay que esquivar: aviso rojo); shieldOnly = sólo
   lo para un escudo (con un arma, rompe la guardia). */
const ATK = {
  swipe: { wind: [0.42, 0.34], dur: 0.13, rec: 0.35, reach: 1.3, hitR: 1.5, dmg: 'dmg', mul: 1, force: 0.9, cd: 0.8 },
  lunge: { wind: [0.72, 0.55], dur: 0.24, rec: 0.65, reach: 1.5, hitR: 1.35, dmg: 'lunge', mul: 1, force: 1.8, cd: 1.3, dash: 15, back: 0.5 },
  leap: { wind: [0.62, 0.48], dur: 0.44, rec: 0.75, reach: 0.8, hitR: 1.55, dmg: 'lunge', mul: 0.85, force: 1.5, cd: 1.7, dash: 18, back: 0.8, shieldOnly: true },
  slam: { wind: [0.95, 0.78], dur: 0.18, rec: 0.95, reach: 1.7, hitR: 3.1, dmg: 'lunge', mul: 1, force: 2.8, cd: 1.9, aoe: true, unblock: true },
  spit: { wind: [0.75, 0.6], dur: 0.16, rec: 0.45, cd: 2.4, ranged: true },
  // M6B-1: ataques de las especies (src/data/species.js)
  bite: { wind: [0.32, 0.26], dur: 0.1, rec: 0.3, reach: 1.15, hitR: 1.35, dmg: 'dmg', mul: 0.8, force: 0.6, cd: 0.7 },
  charge: { wind: [0.85, 0.7], dur: 0.62, rec: 1.0, reach: 1.2, hitR: 1.55, dmg: 'lunge', mul: 1.3, force: 2.6, cd: 3.2, dash: 15.5, wallStun: 1.4, unblock: true },
  spore: { wind: [0.9, 0.72], dur: 0.3, rec: 0.9, reach: 0, hitR: 3.6, dmg: 'dmg', mul: 0.55, force: 0.3, cd: 3.4, aoe: true, cloud: true, unblock: true },
  // M6C (E2): la araña lanza un hilo que pega (frena, no quema); la serpiente muerde con veneno
  web: { wind: [0.7, 0.55], dur: 0.16, rec: 0.5, cd: 3.8, ranged: true, web: true },
  poison: { wind: [0.4, 0.32], dur: 0.1, rec: 0.42, reach: 1.2, hitR: 1.4, dmg: 'dmg', mul: 0.7, force: 0.4, cd: 1.2, poison: 6 },
};
export const ATTACKS = ATK;

/** Bola de ácido del Escupidor: vuela en parábola y deja un charco. */
export class Spit {
  constructor(x, y, h, floor, vx, vy, vh, dmg) {
    this.x = x; this.y = y; this.h = h; this.floor = floor;
    this.vx = vx; this.vy = vy; this.vh = vh; this.dmg = dmg;
    this.t = 0; this.dead = false;
  }
}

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
    this.variant = 'comun';
    this.jumpH = 0;
  }

  get V() { return (this.spec && speciesV(this.spec)) || VARIANTS[this.variant] || VARIANTS.comun; }
  /** Radio de colisión según el tamaño del tipo. */
  get rad() { return G_RADIUS * this.V.rad; }

  get active() { return !this.dead && !this.dormant; }

  /** Despierta (o resucita) al Griever en una posición nueva. */
  wake(x, y, hp = 110) {
    this.x = x; this.y = y; this.spawnX = x; this.spawnY = y;
    this.dead = false; this.deadT = 0; this.dormant = false;
    this.maxHp = hp; this.hp = hp;
    this.state = PATROL; this.alertTimer = 0; this.stun = 0; this.hitT = 0; this.target = null; this.atk = null; this.jumpH = 0;
    this.fled = false; this.fleeT = 0; this.enraged = false; this.slowT = 0; this.burnT = 0; this.bleedT = 0; this.stunFat = 0;
  }

  sleep() {
    this.dormant = true; this.dayRogue = false;
    this.state = PATROL; this.alertTimer = 0; this.target = null; this.atk = null;
  }

  /** Golpe del jugador: daño, aturdimiento (stagger), retroceso y alerta.
      Un golpe fuerte (stagger >= 0.4) interrumpe su ataque. Durante la
      recuperación tras embestir es vulnerable (+35% de daño).
      Devuelve true si el golpe lo mató. */
  takeHit(dmg, fromX, fromY, world, stagger = 0.3, knock = 1, hitOpts = null) {
    if (!this.active) return false;
    if (this._brain) return this._brain.takeHit(dmg, fromX, fromY, stagger, hitOpts);   // M6B-2: el Custodio (src/boss.js)
    // M6A: penetración (mazas, martillos) y golpes que cuentan contra la coraza
    const pen = hitOpts?.pen || 0, crack = hitOpts?.crack || 1;
    this.lastBlock = false;
    // M6B-1: golpe por sorpresa (dormida, comiendo) o contra una estatua de piedra
    if (this.spec) { const d0 = dmg; dmg = speciesHit(this, dmg); this.sneakHit = dmg > d0; if (this.stone) { this.lastBlock = true; stagger *= 0.2; knock *= 0.1; }
      dmg = familyHit(this, dmg, { type: hitOpts?.type, fx: fromX, fy: fromY }); }   // M6C (E2): familia (tipo de golpe, punto débil)
    const recov = this.atk && this.atk.phase === 'recover';
    const bruto = this.variant === 'bruto';
    // M5B: tras su embestida el Bruto queda muy expuesto (×1,6; el resto ×1,35)
    if (recov) dmg *= bruto ? 1.6 : 1.35;
    this.cracked = false;
    if (bruto && !recov && this.fx !== undefined) {
      // coraza frontal: por delante el golpe resbala en el metal… pero se
      // agrieta: tras 4 golpes desviados queda abierta 3,5 s (M5B)
      const bx = fromX - this.x, by = fromY - this.y, bl = Math.hypot(bx, by) || 1;
      if ((bx * this.fx + by * this.fy) / bl > 0.4) {
        if (this.crackT > 0) { stagger *= 0.6; knock *= 0.4; }
        else {
          dmg *= 0.55 + 0.75 * pen; stagger *= 0.3 + pen; knock *= 0.25; this.lastBlock = true;
          this.blocks = (this.blocks || 0) + crack;
          if (this.blocks >= 4) { this.blocks = 0; this.crackT = 3.5; this.cracked = true; }
        }
      } else { knock *= 0.6; if ((bx * this.fx + by * this.fy) / bl < -0.25) dmg *= 1.25; }   // M5B: espalda, su punto débil
    } else if (this.variant === 'acechador') { knock *= 1.4; stagger *= 1.2; }
    // E2: defensa y aguante al dolor según la dificultad (src/data/difficulty.js)
    dmg /= 1 + ((this.defMul || 1) - 1) * (1 - pen); stagger /= this.resil || 1;
    // M7B: aguante al dolor. Cada aturdimiento seguido pesa menos (y empuja
    // menos): una lluvia de flechas o de golpes ya no la deja clavada sin
    // llegar nunca. Se recupera sola en unos segundos (STUN_FAT).
    if (stagger > 0 && !hitOpts?.dot) {
      const fat = this.stunFat || 0, k = Math.max(STUN_FAT.floor, 1 - fat);
      stagger *= k; knock *= 0.4 + 0.6 * k;
      this.stunFat = Math.min(STUN_FAT.max, fat + stagger * STUN_FAT.gain);
    }
    this.hp -= dmg;
    this.hitT = 0.25;
    if (!this.atk || stagger >= 0.4) {
      this.stun = Math.max(this.stun, stagger);
      if (this.atk) { this.atk = null; this.attackCd = Math.max(this.attackCd, 0.7); }
    }
    this.state = CHASE; this.alertTimer = 8; this.aware = 1;
    this.lastX = fromX; this.lastY = fromY;
    const dx = this.x - fromX, dy = this.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    const steps = Math.round(4 + 6 * knock * Math.min(1, stagger + 0.3));
    for (let k = 0; k < steps; k++) {
      const nx = this.x + (dx / d) * 0.12, ny = this.y + (dy / d) * 0.12;
      if (!world.circleBlocked(this.floor, nx, this.y, this.rad)) this.x = nx;
      if (!world.circleBlocked(this.floor, this.x, ny, this.rad)) this.y = ny;
    }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.deadT = 0; this.atk = null; return true; }
    return false;
  }

  /** Inicia un ataque telegrafiado: 'lunge' (se alza y embiste), 'swipe'
      (zarpazo), 'leap' (salto del Acechador), 'slam' (pisotón del Bruto) o
      'spit' (ácido del Escupidor). */
  startAttack(kind, game, S) {
    const p = game.player;
    const night = S === SENSE.night;
    const K = ATK[kind];
    this.atk = {
      kind, phase: 'wind', t: 0, hit: false,
      dx: p.x - this.x, dy: p.y - this.y,
      wind: K.wind[night ? 1 : 0], dur: K.dur, rec: K.rec,
    };
    const l = Math.hypot(this.atk.dx, this.atk.dy) || 1;
    this.atk.dx /= l; this.atk.dy /= l;
    this.atk.dist = l;
    if (this.floor === p.floor) {
      // M7A: turnos (rules.attackSlotFree) y, si otro golpe va a caer casi a
      // la vez, éste se aguanta un poco más en la preparación (su aviso dura
      // más): los impactos llegan de uno en uno y se pueden leer
      game.atkStartT = game.time;
      const gap = ATK_GAP[game.difficulty] ?? 0.5;
      const at = game.time + this.atk.wind, prevEnd = (game.strikeEndT ?? -9) > game.time + 4 ? -9 : game.strikeEndT ?? -9;   // (otra partida: tiempo reiniciado)
      if (prevEnd > game.time - 0.01 && at < prevEnd + gap * 0.6) this.atk.wind += prevEnd + gap * 0.6 - at;
      game.strikeEndT = Math.max(prevEnd > game.time ? prevEnd : -9, game.time + this.atk.wind + K.dur);
    }
    game.audio.creature?.(this, 'windup');
  }

  updateAttack(dt, game, S) {
    const a = this.atk, w = game.world;
    // M6B-1: el blanco puede ser un compañero de la escuadra (a.foe) en vez de ti
    const pl = game.player, p = a.foe ? a.foe.body : pl;
    const K = ATK[a.kind];
    a.t += dt;
    const night = S === SENSE.night;
    const toX = p.x - this.x, toY = p.y - this.y, td = Math.hypot(toX, toY) || 1;
    if (a.phase === 'wind') {
      // sigue al jugador con la mirada hasta el último 30% (luego se compromete)
      if (a.t < a.wind * 0.7) { a.dx = toX / td; a.dy = toY / td; a.dist = td; }
      if (K.back) {
        const nx = this.x - a.dx * K.back * dt, ny = this.y - a.dy * K.back * dt;
        if (!w.circleBlocked(this.floor, nx, ny, this.rad)) { this.x = nx; this.y = ny; }
      }
      if (a.t >= a.wind) {
        a.phase = 'strike'; a.t = 0; game.audio.creature?.(this, 'strike');
        if (a.kind === 'spit') this.spit(game, S);
        else if (a.kind === 'web') this.spit(game, S, true);   // M6C: hilo de araña
      }
      return;
    }
    if (a.phase === 'strike') {
      if (K.dash) {
        // el salto cubre la distancia que tenía al comprometerse (sin pasarse)
        const sp = a.kind === 'leap' ? Math.min(K.dash, (a.dist + 0.6) / K.dur) : K.dash * (1 - a.t / K.dur * 0.5);
        const nx = this.x + a.dx * sp * dt, ny = this.y + a.dy * sp * dt;
        // M7C: un eje y luego el otro, desde la posición ya movida. Antes se
        // comprobaban los dos desde la de partida y se aplicaban juntos: en
        // diagonal contra un tronco redondo, el punto final quedaba dentro
        const bx = w.circleBlocked(this.floor, nx, this.y, this.rad);
        if (!bx) this.x = nx;
        const by = w.circleBlocked(this.floor, this.x, ny, this.rad);
        if (!by) this.y = ny;
        // M6B-1: la embestida que se estrella contra un muro lo deja aturdido
        if (K.wallStun && !a.hit && a.t > 0.08 && (bx && Math.abs(a.dx) > 0.5 || by && Math.abs(a.dy) > 0.5)) {
          this.atk = null; this.jumpH = 0; this.stun = K.wallStun; this.attackCd = K.cd;
          game.combat?.sparkBurst?.(this.x + a.dx, this.y + a.dy, 0.8, this.floor, 10, 0xb8a888);
          game.audio?.thunk?.(this.x, this.y, 'stone');
          game.fauna?.onWallStun?.(this);
          return;
        }
      }
      if (K.cloud && !a.fx) {
        a.fx = true;
        for (let i = 0; i < 4; i++) game.combat?.sparkBurst?.(this.x + (Math.random() - 0.5) * K.hitR, this.y + (Math.random() - 0.5) * K.hitR, 0.6 + Math.random(), this.floor, 8, 0xa8c070);
      }
      if (a.kind === 'leap') this.jumpH = Math.sin(Math.min(1, a.t / K.dur) * Math.PI) * Math.min(2.2, 0.8 + a.dist * 0.18);
      // el salto sólo golpea al caer; el pisotón, al tocar el suelo
      const live = a.kind === 'leap' ? a.t > K.dur * 0.6 : a.kind === 'slam' ? a.t > K.dur * 0.5 : true;
      if (!a.hit && live && !K.ranged) {
        const hx = this.x + a.dx * K.reach * this.V.scale, hy = this.y + a.dy * K.reach * this.V.scale;
        const dHit = Math.hypot(p.x - hx, p.y - hy);
        const facing = (toX * a.dx + toY * a.dy) / td;
        if (a.kind === 'slam' && !a.fx) {
          a.fx = true;
          game.combat?.shockwave?.(hx, hy, this.floor, K.hitR);
          const dd = Math.hypot(pl.x - hx, pl.y - hy);
          if (dd < 14 && this.floor === pl.floor) game.camKick = { x: 0.01, y: 0.05 * (1 - dd / 14), t: 0.35, roll: 0.02 };
        }
        // M5B: altura a la que llega el golpe (zarpazo, pisotón, salto): en alto estás a salvo del cuerpo a cuerpo
        const zReach = a.kind === 'leap' ? 2.2 : a.kind === 'slam' ? 1.1 : 1.45 * Math.min(1.25, this.V.scale || 1);
        if (dHit < K.hitR * (a.kind === 'slam' ? 1 : this.V.scale ** 0.5) && (K.aoe || facing > 0.2) && this.floor === p.floor && (p.z || 0) < zReach) {
          a.hit = true;
          if (a.foe) {
            const dmg = S[K.dmg] * K.mul * (this.elite ? 1.35 : 1) * (this.dmgMul || 1) * (this.enraged ? 1.2 : 1);
            a.foe.hurt(dmg, this);
          } else if (game.combat?.invulnerable) {
            game.onDodged?.(this);
          } else {
            const dmg = S[K.dmg] * K.mul * (this.elite ? 1.35 : 1) * (this.dmgMul || 1) * (this.enraged ? 1.2 : 1);
            const kx = K.aoe ? p.x - hx : a.dx, ky = K.aoe ? p.y - hy : a.dy;
            game.damagePlayer(dmg, kx, ky, K.force, this);
            // M6C (E2): mordisco venenoso: quema unos segundos (src/game.js updateSpits)
            if (K.poison && !(p.health <= 0)) { if (!(p.poisonT > 0)) game.toast?.('🐍 ¡Veneno! Te arde unos segundos: un botiquín lo corta', 2); p.poisonT = Math.max(p.poisonT || 0, K.poison); }
          }
        }
      }
      if (a.t >= K.dur) { a.phase = 'recover'; a.t = 0; this.jumpH = 0; }
      return;
    }
    if (a.phase === 'recover') {
      if (a.t >= K.rec) {
        this.atk = null;
        this.attackCd = (K.cd + Math.random() * (night ? 0.6 : 1.1)) / (this.aggr || 1); // E2: agresividad
      }
    }
  }

  /** M6B-1: combate contra un compañero (this.foe, un Member de src/squad.js).
      Devuelve true si este fotograma lo ha dedicado a esa pelea. La deja si
      el compañero cae, se aleja, cambia de piso o si tú estás más cerca y te
      está persiguiendo (tú sigues siendo su presa preferida). */
  _fightFoe(dt, game) {
    const m = this.foe, w = game.world, p = game.player;
    const B = m?.body;
    // M6C: el rival también puede ser otra criatura (src/ecology.js, EcoFoe): caza, territorio
    const eco = !!m?.isEco;
    const ok = B && !m.down && (eco ? m.ok(this) : m.squad?.active && m.squad.members.includes(m) && m.sim !== 'far')
      && B.floor === this.floor && game.time - (this.foeT || 0) < 8;
    const d = ok ? Math.hypot(B.x - this.x, B.y - this.y) : 1e9;
    const dp = p.floor === this.floor ? Math.hypot(p.x - this.x, p.y - this.y) : 1e9;
    // en plena caza de otra presa, si te tiene casi encima (o le has dado), va a por ti
    if (!ok || d > 24 || (this.state === CHASE && dp < d * 0.8) || (eco && dp < 3 && p.health > 0 && !p.hidden)) {
      if (eco) { this.ecoHunt = null; if (dp < 3 && this.state !== CHASE) { this.state = ALERT; this.invX = p.x; this.invY = p.y; this.stT = 0; } }
      this.foe = null;
      if (this.atk?.foe) this.atk = null;
      return false;
    }
    const pal = this.variant === 'palido';
    const S = game.isNight || this.floor === FL.UNDER ? (pal ? PAL_SENSE.night : SENSE.night) : (pal ? PAL_SENSE.day : SENSE.day);
    if (this.atk) {
      if (!this.atk.foe) this.atk = null;
      else { this.updateAttack(dt, game, S); return true; }
    }
    const dx = B.x - this.x, dy = B.y - this.y, l = d || 1;
    // M7C: el alcance cuenta los dos cuerpos: entre criaturas grandes los cuerpos
    // sólidos las separan más allá de 2,2 u y la más pequeña nunca llegaba a morder
    const reach = Math.max((this.variant === 'bruto' ? 3.0 : 2.2) * Math.min(1.3, this.V.scale || 1), eco ? (this.rad || 0.5) + (B.rad || 0.5) + 1.15 : 0);
    this.fx = dx / l; this.fy = dy / l;
    if (d < reach) {
      if (!(this.attackCd > 0)) {
        // M6C: contra otra criatura usa su ataque cuerpo a cuerpo propio (mordisco, zarpazo…)
        const nk = eco && this.spec ? speciesAttack(this, d, true, game) : null;
        const kind = nk && ATK[nk] && !ATK[nk].ranged && !ATK[nk].cloud ? nk : this.variant === 'bruto' && Math.random() < 0.6 ? 'slam' : 'swipe';
        const K = ATK[kind], night = S === SENSE.night;
        this.atk = { kind, phase: 'wind', t: 0, hit: false, dx: this.fx, dy: this.fy, dist: d, wind: K.wind[night ? 1 : 0] * (eco ? 0.35 : 1), dur: K.dur, rec: K.rec, foe: m };   // M6C: contra otra criatura, un mordisco rápido (sin aviso para ti)
        game.audio?.creature?.(this, 'windup');
      }
      return true;
    }
    if (!w.hasLineOfSight(this.floor, this.x, this.y, B.x, B.y, 26)) { this.foe = null; if (eco) this.ecoHunt = null; return false; }
    // M6C: tras una presa, el arranque es más rápido que contra un compañero armado
    const sp = S.chase * (eco ? 1.1 : 0.9) * (this.spdMul || 1) * (this.slowT > 0 ? 0.55 : 1) * dt;
    // M7C: en línea recta se quedaba para siempre contra un tronco, una roca o
    // la esquina de un pilar entre los dos (pelea «congelada» a 4 u, sin daño):
    // si el paso directo no avanza, sigue la ruta A* y, si tampoco, se desliza
    let mx = this.fx, my = this.fy;
    if (this.foeStuckT > 0.4 && game.nav) {
      const pf = this.pf || (this.pf = new PathFollower());
      const s = pf.steer(game.nav, this, B.x, B.y, dt);
      if (s) { const sl = Math.hypot(s.x, s.y) || 1; mx = s.x / sl; my = s.y / sl; }
    }
    const x0 = this.x, y0 = this.y;
    const nx = this.x + mx * sp, ny = this.y + my * sp;
    if (!w.circleBlocked(this.floor, nx, this.y, this.rad)) this.x = nx;
    if (!w.circleBlocked(this.floor, this.x, ny, this.rad)) this.y = ny;
    if (Math.hypot(this.x - x0, this.y - y0) < sp * 0.25) {
      const qx = -my, qy = mx, pref = (this.id & 1) ? 1 : -1;
      for (const sg of [pref, -pref]) {
        const ax = this.x + qx * sg * sp, ay = this.y + qy * sg * sp;
        if (!w.circleBlocked(this.floor, ax, ay, this.rad)) { this.x = ax; this.y = ay; break; }
      }
      this.foeStuckT = (this.foeStuckT || 0) + dt;
    } else if (this.foeStuckT > 0) this.foeStuckT = Math.max(0, this.foeStuckT - dt * 0.5);
    // M6C: cazar a otra criatura no es perseguirte a ti (no queda «en caza» contra el jugador)
    if (eco) { this.posture = 'hunt'; this.sleeping = false; }
    else { this.state = CHASE; this.alertTimer = S.alert; }
    return true;
  }

  /** El Escupidor lanza una bola de ácido en parábola hacia donde vas a
      estar (anticipa un poco tu movimiento). */
  spit(game, S, web = false) {
    const p = game.player;
    const vx0 = p.vx || 0, vy0 = p.vy || 0;
    let tx = p.x, ty = p.y;
    const H = 15; // velocidad horizontal (u/s)
    for (let k = 0; k < 2; k++) {
      const tt = Math.hypot(tx - this.x, ty - this.y) / H;
      tx = p.x + vx0 * tt * 0.7; ty = p.y + vy0 * tt * 0.7;
    }
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
    const T = Math.max(0.25, d / H), g = 14, h0 = 2.4 * this.V.scale, h1 = 0.9 + (p.z || 0);   // G2-S03: al pecho del corredor, también en alto
    const vh = (h1 - h0 + 0.5 * g * T * T) / T;
    const dmg = S.dmg * (web ? 0.25 : 0.95) * (this.dmgMul || 1) * (this.enraged ? 1.2 : 1);
    const ox = this.x + (dx / d) * 0.6, oy = this.y + (dy / d) * 0.6;
    const sp = new Spit(ox, oy, h0, this.floor, (dx / d) * H, (dy / d) * H, vh, dmg);
    if (web) sp.web = true;
    (game.spits || (game.spits = [])).push(sp);
    game.audio.creature?.(this, 'spit');
  }

  /** M5B: la capa de parkour bloquea según la criatura (el Bruto no salta ni repta). */
  update(dt, game) {
    const w = game.world; if (!w?.pk) return this._update(dt, game);
    const prev = w.pkCtx, c = this._pkc || (this._pkc = { who: 'griever', v: 'comun' });
    c.v = this.variant; w.pkCtx = c;
    try { return this._update(dt, game); } finally { w.pkCtx = prev; }
  }

  _update(dt, game) {
    const p = game.player, w = game.world;
    this.animT += dt;
    if (!this.atk && this.jumpH) this.jumpH = Math.max(0, this.jumpH - dt * 6);
    if (this.dead) { this.deadT += dt; return; }
    if (this.dormant) return;
    if (this.crackT > 0) this.crackT -= dt;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.exposedT > 0) this.exposedT -= dt;   // M7A: tras una parada o una esquiva justa
    if (this.sunderT > 0) this.sunderT -= dt;     // M7B: ruptura de armadura
    if (this.weakT > 0) this.weakT -= dt;         // M7B: debilitada (pega más flojo)
    if (this.frozenT > 0) this.frozenT -= dt;     // M7B: prisión de hielo
    if (this.attackCd > 0) this.attackCd -= dt;
    // v15: efectos de flechas especiales
    if (this.slowT > 0) this.slowT -= dt;
    if (this.burnT > 0 || this.bleedT > 0) {
      this._dotT = (this._dotT || 0) + dt;
      if (this.burnT > 0) this.burnT -= dt;
      if (this.bleedT > 0) this.bleedT -= dt;
      if (this._dotT >= 0.5) {
        this._dotT = 0;
        // M6C (E2): el fuego y el sangrado según la familia (los constructos no sangran, los blandos arden)
        const dmg = this.spec ? dotDamage(this, this.burnT > 0, this.bleedT > 0) : (this.burnT > 0 ? 4 : 0) + (this.bleedT > 0 ? 2 : 0);
        if (dmg && game.combat) game.combat.damageGriever(this, dmg, 0, 0, { type: 'dot' });
        if (this.dead) return;
      }
    }
    this.growlCd -= dt;
    if (this.stunFat > 0) this.stunFat = Math.max(0, this.stunFat - dt * STUN_FAT.decay);   // M7B: se recupera del aturdimiento
    if (this.stun > 0) { this.stun -= dt; return; }

    // M6B-1: pelea con un compañero de la escuadra que la ha hostigado o
    // que tiene delante (aunque estés en otro piso o lejos)
    if (this.foe && this._fightFoe(dt, game)) return;
    if (this.atk?.foe) this.atk = null;

    if (this.floor !== p.floor) { this.atk = null; return; }
    if (game.time < game.graceTime) return;

    const pal = this.variant === 'palido';
    const S = game.isNight || this.floor === FL.UNDER ? (pal ? PAL_SENSE.night : SENSE.night) : (pal ? PAL_SENSE.day : SENSE.day);
    if (this.recoilCd > 0) this.recoilCd -= dt;
    if (this.atk && inSafeRoom(w, this.floor, p.x, p.y)) this.atk = null;
    if (this.atk) { this.updateAttack(dt, game, S); if (this.atk) return; }
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);

    // streaming: muy lejos, latente
    if (d > 140) { this.state = PATROL; return; }
    // M6B-1: comportamientos de las especies (dormir, estatua, presa, territorio, carroña, manada)
    if (this.spec && speciesPre(this, dt, game, d)) return;
    // M4B: al acecho (bosque) o sumergida (pantano): quieta hasta que te acercas o la hieres
    if (this.ambush && this.state === PATROL && d > (this.ambushR || 8) && !(this.hitT > 0)) return;

    const underBoost = this.floor === FL.UNDER ? 1.12 : 1;
    // esconderse (v15): agachado y con la luz apagada, un Griever que no te
    // persigue solo te ve de muy cerca; la linterna encendida en la oscuridad
    // te delata desde más lejos
    const dark = game.isNight || this.floor === FL.UNDER;
    const sMul = this.senseMul || 1;
    let seeR = S.see * underBoost * sMul;
    const sPerc = this.spec ? speciesPerc(this, game) : null;   // M6B-1: sentidos de la especie y de lo que hace
    if (sPerc) seeR *= sPerc.see;
    // M6A (complemento): el farol encendido también te delata (algo menos que
    // el haz); la reacción propia de cada criatura a la luz llega en la 6C
    const lit = p.flashOn || p.lampOn;
    if (p.crouch && !lit && this.state !== CHASE) seeR *= p.moving ? 0.5 : (dark ? 0.18 : 0.35);
    else if (p.flashOn && dark) seeR *= 1.2;
    else if (p.lampOn && dark) seeR *= 1.12;
    // M6C (§11): agachado entre matas, juncos o helechos te ven peor (sin luz)
    if (p.crouch && !lit && this.state !== CHASE) { const cov = game.eco?.playerCover?.() || 0; if (cov > 0) seeR *= 1 - 0.45 * cov; }
    p.hidden = p.crouch && !lit && !p.moving && seeR < 6;
    // la lluvia tapa tus pasos (v13)
    let noiseR = (p.sprinting ? S.hearRun : p.running ? S.hearRun * 0.7 : (p.moving ? S.hearWalk * (p.crouch ? 0.25 : p.ambling ? 0.5 : 1) : 0)) * (1 - 0.55 * (game.rain || 0)) * (p.upgrades?.quiet ? 0.65 : 1) * (p.gearMods?.noise ?? 1);   // M6A: armadura pesada, más ruido
    if (sPerc) noiseR *= sPerc.hear;

    // en la sala segura no te persiguen: te pierden y se dan la vuelta
    // M5B: también en un refugio (fogata de corredores), en alto fuera de su alcance
    // un buen rato (se cansan y se van) o agachado en un escondite donde no caben
    const pz = p.z || 0;
    if (pz > 1.5 && d < 8 && this.state === CHASE && this.variant !== 'escupidor') this.highT = (this.highT || 0) + dt;
    else if (this.highT) this.highT = Math.max(0, this.highT - dt * 0.5);
    if (this.highT > (this.variant === 'bruto' ? 3 : 6)) { this.highT = 0; this.giveUpT = 22; }
    if (this.giveUpT > 0) { this.giveUpT -= dt; if (pz < 1.2) this.giveUpT = 0; }
    const hide = p.crouch && w.pk ? w.pk.hideAt(this.floor, p.x, p.y) : null;
    const pSafe = inSafeRoom(w, this.floor, p.x, p.y) || !!game.wx?.refugeAt?.(this.floor, p.x, p.y)
      || this.giveUpT > 0 || (!!hide && (this.variant === 'bruto' || this.variant === 'escupidor'));
    if (hide && !pSafe && this.state !== CHASE) seeR *= 0.5;
    // v19: el Pálido no soporta la luz: la linterna en la cara (a oscuras)
    // le obliga a recular unos segundos; luego vuelve, más cauto
    if (pal && p.flashOn && dark && d < 11 && !(this.fleeT > 0)) {
      const fx0 = Math.cos(p.dir), fy0 = Math.sin(p.dir);
      const dot = (-dx * fx0 - dy * fy0) / (d || 1);
      if (dot > 0.88 && w.hasLineOfSight(this.floor, this.x, this.y, p.x, p.y, 12)) this.lightT = (this.lightT || 0) + dt;
      else this.lightT = Math.max(0, (this.lightT || 0) - dt * 0.5);
      if (this.lightT > 0.45 && !(this.recoilCd > 0)) {
        this.lightT = 0; this.recoilCd = 7; this.atk = null; this.stun = 0.3;
        this.fleeT = 1.8; this.lightFlee = true; this.state = CHASE; this.alertTimer = S.alert;
        game.audio.creature?.(this, 'shriek', Math.max(0.3, 1 - d / 20));
        game.onPalidoRecoil?.(this);
        return;
      }
    }
    // v15.2: herido de muerte, huye a lamerse las heridas (una vez) y vuelve
    // furioso: o lo rematas a tiempo o te prepara una peor
    if (!pal && !this.fled && this.hp < this.maxHp * 0.3 / (this.resil || 1) && this.state === CHASE && !this.elite) {
      this.fled = true; this.fleeT = 3.5 + Math.random() * 2; this.atk = null;
      if (d < 30) game.toast?.(`🩸 ${this.spec ? 'El ' + this.V.name.toLowerCase() : 'El Griever'} huye herido… remátalo o volverá furioso`, 2.2);
    }
    if (this.fleeT > 0) {
      this.fleeT -= dt;
      if (!this.lightFlee) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.045 * dt);
      const fl = Math.hypot(this.x - p.x, this.y - p.y) || 1;
      let fx = (this.x - p.x) / fl, fy = (this.y - p.y) / fl;
      const sp = S.chase * 0.95 * (this.spdMul || 1) * dt;
      // si un muro lo bloquea, prueba de lado
      for (const r of [0, 0.9, -0.9, 1.6, -1.6]) {
        const c = Math.cos(r), s = Math.sin(r), rx = fx * c - fy * s, ry = fx * s + fy * c;
        if (!w.circleBlocked(this.floor, this.x + rx * sp * 3, this.y + ry * sp * 3, this.rad)) { fx = rx; fy = ry; break; }
      }
      if (!w.circleBlocked(this.floor, this.x + fx * sp, this.y, this.rad)) this.x += fx * sp;
      if (!w.circleBlocked(this.floor, this.x, this.y + fy * sp, this.rad)) this.y += fy * sp;
      this.fx = fx; this.fy = fy;
      if (this.fleeT <= 0) {
        if (this.lightFlee) { this.lightFlee = false; this.state = SEARCH; this.lastX = p.x; this.lastY = p.y; this.attackCd = 1; }
        else { this.enraged = true; this.state = CHASE; this.alertTimer = S.alert; this.attackCd = 0.4; }
      }
      return;
    }

    // ---------------- percepción (src/ai/perception.js) ----------------
    // Ya no sabe dónde estás: te ve (si estás en su campo de visión y sin
    // muros en medio), te oye (los muros amortiguan) o recuerda dónde te vio.
    const P = PERSONA[this.variant] || PERSONA.comun;
    const chasing = this.state === CHASE;
    const per = pSafe ? { see: 0, close: false, heard: null } : perceive(this, game, { seeR, noiseR: noiseR * underBoost * sMul, dark, chasing });
    if (per.see > 0) {
      // la «conciencia» sube rápido si estás cerca y en el centro de su vista
      const rate = (0.8 + 3 * per.see) * P.react * (this.state === SEARCH || this.state === INVESTIGATE ? 1.6 : 1) * (dark ? 1.25 : 1);
      this.aware = per.close || chasing ? 1 : Math.min(1, (this.aware || 0) + rate * dt);
    } else this.aware = Math.max(0, (this.aware || 0) - 0.12 * dt);
    const sees = per.see > 0 && this.aware >= 1;
    const glimpse = per.see > 0 && !sees;
    const hears = !!(per.heard && per.heard.exact);
    if (sees || hears) { this.lastSeenT = game.time; this.memX = p.x; this.memY = p.y; this.memVX = p.vx || 0; this.memVY = p.vy || 0; }

    // M5B: límite de perseguidores: los que sobran te siguen el rastro sin lanzarse
    const chaseFull = (sees || hears) && !pSafe && this.state !== CHASE && game.chaseSlotFree && !game.chaseSlotFree(this);
    if (chaseFull) { this.state = SEARCH; this.lastX = p.x; this.lastY = p.y; this.alertTimer = 0; }
    else if ((sees || hears) && !pSafe) {
      if (!this.spec && this.state !== CHASE && game.isNight && sees && !(this.callCd > 0)) {
        // v15.2: chillido de caza — avisa a los que estén cerca
        this.callCd = 25;
        let n = 0;
        for (const o of game.grievers) {
          if (o === this || !o.active || o.floor !== this.floor || o.state === CHASE || o.spec) continue;
          if (Math.hypot(o.x - this.x, o.y - this.y) < 34) { o.state = SEARCH; o.lastX = p.x; o.lastY = p.y; o.alertTimer = 0; n++; }
        }
        game.audio.creature?.(this, 'call', Math.max(0.3, 1 - d / 30));
        if (n && d < 40) game.toast?.(`📣 Un chillido: ${n > 1 ? n + ' Grievers acuden' : 'otro Griever acude'}`, 2);
      }
      if (this.spec) { if (this.state !== CHASE) game.fauna?.onChase?.(this); }
      else if (this.state !== CHASE && this.variant !== 'comun' && sees) game.onVariantSeen?.(this);
      if (pal && this.state !== CHASE) {
        // chillido agudo al lanzarse; de noche su pareja acude
        game.audio.creature?.(this, 'shriek', Math.max(0.25, 1 - d / 30));
        const mate = game.grievers[this.partnerId];
        if (mate && mate !== this && mate.active && mate.floor === this.floor && mate.state !== CHASE && Math.hypot(mate.x - this.x, mate.y - this.y) < 70) {
          mate.state = SEARCH; mate.lastX = p.x; mate.lastY = p.y; mate.alertTimer = 0;
        }
      }
      this.state = CHASE;
      this.aware = 1;
      this.alertTimer = S.alert;
      this.lastX = p.x; this.lastY = p.y;
    } else {
      // pistas incompletas: un vistazo o un ruido lejano (o tras un muro)
      const cue = glimpse ? { x: p.x, y: p.y } : per.heard;
      if (cue && !pSafe) {
        if (this.state === CHASE) { this.lastX = cue.x; this.lastY = cue.y; this.alertTimer = Math.max(this.alertTimer, S.alert * 0.5); }
        else if (this.state === SEARCH) { if (!glimpse) { this.lastX = cue.x; this.lastY = cue.y; } else this.aware = Math.min(1, this.aware + dt); }
        else if (this.state === ALERT || this.state === INVESTIGATE) { this.invX = cue.x; this.invY = cue.y; if (glimpse && this.state === INVESTIGATE) this.state = ALERT; }
        else { this.state = ALERT; this.invX = cue.x; this.invY = cue.y; }
      }
      if (this.state === CHASE) {
        this.alertTimer -= dt;
        if (this.alertTimer <= 0 || pSafe) { this.state = SEARCH; this.alertTimer = 0; }
      } else if ((this.spec ? hasBeh(this, game, 'depredador') : game.isNight && this.floor === FL.SURFACE) && !pSafe && d < 90 && (this.state === PATROL || this.state === RETURN) && !this.ecoEat) {
        // v15.1: de noche cazan — te huelen y van acercándose a donde estás
        // (M7C: no mientras va a comer a un cadáver: dejaba la carroña a medio camino)
        this.huntT = (this.huntT ?? 4 + Math.random() * 6) - dt;
        if (this.huntT <= 0 && game.huntSlotFree && !game.huntSlotFree(this)) this.huntT = 5 + Math.random() * 5;   // M5B: ya hay bastantes cazando
        else if (this.huntT <= 0) {
          this.huntT = 7 + Math.random() * 7;
          this.hunting = game.time + 16;
          // v17: si un escarabajo te vio de día, saben dónde buscarte
          const err = Math.min(14, d * 0.18) * (game.explore?.watchedT > 0 ? 0.3 : 1);
          if (game.explore?.watchedT > 0) this.huntT *= 0.6;
          this.lastX = p.x + (Math.random() - 0.5) * err; this.lastY = p.y + (Math.random() - 0.5) * err;
          this.state = SEARCH;
        }
      }
    }

    // ---------------- decisión: a dónde ir ----------------
    if (this.state !== this._st) { this._st = this.state; this.stT = 0; this.sub = 0; this.pf?.clear(); }
    this.stT = (this.stT || 0) + dt;
    const nav = game.nav;
    const pf = nav ? (this.pf || (this.pf = new PathFollower())) : null;
    let tx = this.x, ty = this.y, flow = false, stop = false, look = null;
    const at = (x, y, r) => Math.hypot(x - this.x, y - this.y) < r;
    let sw = null;
    if (this.state === CHASE) {
      const sc = (sees || hears) && this.spec ? speciesChase(this, game, p, d) : null;   // M6B-1: la manada te rodea
      if (sc) { tx = sc.x; ty = sc.y; }
      else if (sees || hears) { tx = p.x; ty = p.y; flow = true; }
      else {
        // perdió el contacto: va a donde te vio por última vez y sigue un
        // poco en la dirección en que huías (no a donde estás de verdad)
        const k = Math.min(1.2, Math.max(0, game.time - (this.lastSeenT || 0)));
        tx = this.lastX + (this.memVX || 0) * k; ty = this.lastY + (this.memVY || 0) * k;
        if (w.circleBlocked(this.floor, tx, ty, 0.4)) { tx = this.lastX; ty = this.lastY; }
        if (at(tx, ty, 2.2)) { this.state = SEARCH; this.alertTimer = 0; }
        // M3: si acaba de perderte (una esquina que corta y devuelve la vista a
        // cada paso), sigue medio segundo por el mismo camino que llevaba: si no,
        // alterna entre dos rodeos distintos del mismo pilar y no avanza
        else if (game.time - (this.lastSeenT ?? -9) < 0.5) flow = true;
      }
    } else if (this.state === ALERT) {
      // se para en seco y mira hacia el estímulo antes de decidir
      stop = true; look = { x: this.invX ?? p.x, y: this.invY ?? p.y };
      if (this.stT > 0.5 + 0.6 / P.curious && !glimpse) this.state = INVESTIGATE;
    } else if (this.state === INVESTIGATE) {
      tx = this.invX ?? this.x; ty = this.invY ?? this.y;
      if (this.sub === 0 && (at(tx, ty, 2.2) || this.stT > 25)) { this.sub = 1; this.lookT = 1.2 + 1.8 * P.curious; }
      if (this.sub === 1) {
        stop = true; this.lookT -= dt;
        look = { x: this.x + Math.cos(this.animT * 1.3) * 3, y: this.y + Math.sin(this.animT * 1.3) * 3 };
        if (this.lookT <= 0) { this.state = SEARCH; this.lastX = tx; this.lastY = ty; this.searchShort = true; }
      }
    } else if (this.state === SEARCH) {
      if (this.sub === 0 || Math.hypot(this.lastX - this._sx, this.lastY - this._sy) > 4) {
        if (this.sub !== 0) this.searchShort = false;
        this.sub = 0; this._sx = this.lastX; this._sy = this.lastY;
        tx = this.lastX; ty = this.lastY;
        if (at(tx, ty, 2.5) || this.stT > 30) {
          this.sub = 1;
          this.searchT = (this.searchShort ? 4 : 10) * P.patience * (dark ? 1.4 : 1);
          this.searchShort = false; this.sweep = null;
        }
      }
      if (this.sub === 1) {
        // barre los alrededores del último rastro
        this.searchT -= dt;
        if (!this.sweep || at(this.sweep.x, this.sweep.y, 2) || (this.sweepT -= dt) <= 0) { this.sweep = this.pickNear(w, this._sx, this._sy, 5, 14); this.sweepT = 6; }
        tx = this.sweep.x; ty = this.sweep.y;
        if (this.searchT <= 0) this.state = RETURN;
      }
    } else if (this.state === RETURN) {
      const h = pal && this.home ? this.home : { x: this.spawnX, y: this.spawnY };
      tx = h.x; ty = h.y;
      if (at(tx, ty, 3) || this.stT > 60) this.state = PATROL;
    } else if (pal && !dark && this.home) {
      // de día vuelve a su escondite y espera agazapado
      tx = this.home.x; ty = this.home.y;
    } else if (pal && game.grievers[this.partnerId]?.active && this.partnerId < this.id && game.grievers[this.partnerId].state === PATROL) {
      // de noche caza en pareja: sigue al otro a unos pasos
      const m = game.grievers[this.partnerId];
      tx = m.x - (m.fx || 0) * 2.5; ty = m.y - (m.fy || 0) * 2.5;
    } else if (this.spec && (sw = speciesWander(this, game))) {
      // M6B-1: actividad natural (descansa, come, vigila, sigue al jefe…)
      tx = sw.x; ty = sw.y; stop = !!sw.stop;
    } else {
      this.retarget -= dt;
      if (!this.target || this.retarget <= 0 || at(this.target.x, this.target.y, 2)) {
        this.pickWander(w);
        this.retarget = 8 + Math.random() * 8;
      }
      tx = this.target ? this.target.x : this.spawnX;
      ty = this.target ? this.target.y : this.spawnY;
    }

    let dirX = 0, dirY = 0;
    if (!stop) {
      if (flow) {
        // persecución con contacto: campo de flujo hacia el jugador (world.js)
        const step = w.nextFlowStep(this.floor, this.x, this.y);
        if (step) { dirX = step.x - this.x; dirY = step.y - this.y; }
        else { dirX = tx - this.x; dirY = ty - this.y; }
      } else {
        // el resto: ruta A* por el laberinto (src/ai/nav.js)
        const s = pf && !at(tx, ty, 1.2) ? pf.steer(nav, this, tx, ty, dt) : null;
        if (s) { dirX = s.x; dirY = s.y; }
        else { dirX = tx - this.x; dirY = ty - this.y; }
      }
    }
    const len = Math.hypot(dirX, dirY) || 1;
    dirX /= len; dirY /= len;
    // M4A: desatasco por falta de progreso (pilares sueltos, esquinas): sigue un
    // rato la dirección libre que más le acerca a su objetivo
    if (!stop && this.unstickT > 0) { this.unstickT -= dt; dirX = this.unstickX; dirY = this.unstickY; }
    // M4A: rodea árboles, columnas y estatuas de los biomas (no están en la ruta A*)
    if (!stop && w.bio) {
      const b = w.bio.blockerAhead(this.floor, this.x, this.y, dirX, dirY, this.rad, 2.4);
      if (b) {
        const bx = b.x - this.x, by = b.y - this.y;
        const sg = (bx * -dirY + by * dirX) > 0 ? -1 : 1;         // hacia el lado libre
        const px = -dirY * sg, py = dirX * sg;
        dirX = dirX * 0.45 + px * 1.1; dirY = dirY * 0.45 + py * 1.1;
      }
    }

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
      const fr = pal ? 15 : 9;
      // M6B-2: cada luz asusta según lo que es (bengala 1; flecha luminosa 0,25)
      if (fd > 0.001 && fd < fr) { const k = (pal ? 2.2 : 0.9) * (f.repel ?? 1); dirX += (fx / fd) * k; dirY += (fy / fd) * k; }
    }

    // v15.2: en persecución a media distancia, a veces flanquea (rodea en
    // arco) antes de embestir: no basta con retroceder en línea recta
    if (this.state === CHASE && sees) {
      this.flankT = (this.flankT ?? 2) - dt;
      if (this.flankT <= 0) { this.flankT = 3 + Math.random() * 4; this.flankOn = Math.random() < (game.isNight ? 0.6 : 0.4) ? 1.1 + Math.random() * 0.8 : 0; this.flankSide = Math.random() < 0.5 ? 1 : -1; }
      if (this.flankOn > 0 && d > 3.2 && d < 11) {
        this.flankOn -= dt;
        const a = this.flankSide * 1.0, c = Math.cos(a), s = Math.sin(a);
        const rx = dirX * c - dirY * s, ry = dirX * s + dirY * c;
        if (!w.circleBlocked(this.floor, this.x + rx * 1.2, this.y + ry * 1.2, this.rad)) { dirX = rx; dirY = ry; }
      }
    }
    // M7A: sin turno de ataque, ronda alrededor (2,8–3,6 m) en vez de apilarse
    // delante: los que esperan se reparten y entran cuando les toca
    let circling = false;
    if (this.state === CHASE && sees && this.waitT > game.time && !this.atk && d < 4.4 && p.floor === this.floor) {
      const bx = this.x - p.x, by = this.y - p.y, bl = Math.hypot(bx, by) || 1;
      if (!this.ringSide) this.ringSide = (this.id | 0) % 2 ? 1 : -1;
      const want = 2.8 + ((this.id | 0) % 3) * 0.4;
      const radial = bl < want - 0.3 ? 0.9 : bl > want + 0.4 ? -0.6 : 0;
      let rx = (-by / bl) * this.ringSide * 0.85 + (bx / bl) * radial, ry = (bx / bl) * this.ringSide * 0.85 + (by / bl) * radial;
      if (w.circleBlocked(this.floor, this.x + rx * 0.9, this.y + ry * 0.9, this.rad)) { this.ringSide = -this.ringSide; rx = (bx / bl) * Math.max(0, radial); ry = (by / bl) * Math.max(0, radial); }
      dirX = rx; dirY = ry; circling = true;
    }
    // v16: el Escupidor guarda las distancias (retrocede si te acercas)
    if (this.variant === 'escupidor' && this.state === CHASE && sees && d < 9 && d > 1.8) {
      const k = d < 6 ? -1 : 0;
      const bx = this.x - p.x, by = this.y - p.y, bl = Math.hypot(bx, by) || 1;
      if (k < 0 && !w.circleBlocked(this.floor, this.x + bx / bl * 1.4, this.y + by / bl * 1.4, this.rad)) { dirX = bx / bl; dirY = by / bl; }
      else if (k === 0) { dirX *= 0.15; dirY *= 0.15; }
    }
    if (this.callCd > 0) this.callCd -= dt;
    const dl = Math.hypot(dirX, dirY) || 1;
    dirX /= dl; dirY /= dl;
    if (stop) {
      // quieto: gira la cabeza (y el cuerpo) hacia lo que le llamó la atención
      const lx = (look?.x ?? this.x + (this.fx || 1)) - this.x, ly = (look?.y ?? this.y + (this.fy || 0)) - this.y;
      const want = Math.atan2(ly, lx), cur = Math.atan2(this.fy || 0, this.fx || 1);
      let da = want - cur; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const a = cur + Math.sign(da) * Math.min(Math.abs(da), 4.5 * dt);
      this.fx = Math.cos(a); this.fy = Math.sin(a);
    } else { this.fx = dirX; this.fy = dirY; }

    let sp = (stop ? 0 : this.state === CHASE ? S.chase : this.state === SEARCH || this.state === INVESTIGATE ? S.search : S.patrol) * (this.spdMul || 1) * (this.enraged ? 1.08 : 1);
    this.lurking = false;
    if (pal && this.state === PATROL && Math.hypot(tx - this.x, ty - this.y) < 1.4) {
      // agazapado en su sitio (o pegado a su pareja): quieto
      sp = 0; this.lurking = !dark;
      this.fx = this.fx ?? dirX; this.fy = this.fy ?? dirY;
    }
    if (this.floor === FL.UNDER) sp *= 1.05;
    if (this.slowT > 0) sp *= 0.55;
    if (circling) sp *= 0.5;

    let nx = this.x + dirX * sp * dt;
    let ny = this.y + dirY * sp * dt;
    if (inSafeRoom(w, this.floor, nx, ny, this.rad) && !inSafeRoom(w, this.floor, this.x, this.y, this.rad)) {
      nx = this.x; ny = this.y;
      if (this.state === CHASE) { this.state = SEARCH; this.alertTimer = 0; }
      this.pickWander(w);
    }
    const before = this.x + this.y;
    if (!w.circleBlocked(this.floor, nx, this.y, this.rad)) this.x = nx;
    if (!w.circleBlocked(this.floor, this.x, ny, this.rad)) this.y = ny;
    if (sp > 0 && Math.abs(this.x + this.y - before) < 0.0005) {
      // M3: si no se movió nada (p. ej. rozando la esquina de un pilar de las
      // ruinas en línea recta), se desliza en perpendicular para rodearla;
      // primero hacia el lado del objetivo. Solo actúa cuando antes se atascaba.
      const qx = -dirY, qy = dirX, st = sp * dt;
      const pref = Math.sign((tx - this.x) * qx + (ty - this.y) * qy) || 1;
      for (const sg of [pref, -pref]) {
        const ax = this.x + qx * sg * st, ay = this.y + qy * sg * st;
        if (!w.circleBlocked(this.floor, ax, ay, this.rad)) { this.x = ax; this.y = ay; break; }
      }
    }
    // M4A: vigilancia de progreso: si en 1,5 s apenas avanza queriendo moverse,
    // busca entre 12 direcciones libres (1,6 u) la mejor hacia el objetivo
    this.pgT = (this.pgT ?? 0) + dt;
    if (this.pgT >= 1.5) {
      const moved = Math.hypot(this.x - (this.pgX ?? this.x), this.y - (this.pgY ?? this.y));
      if (sp > 0 && moved < 0.6 && !(this.unstickT > 0) && Math.hypot(tx - this.x, ty - this.y) > 2.2) {
        const gx = tx - this.x, gy = ty - this.y, gl = Math.hypot(gx, gy) || 1;
        let best = null, bs = -Infinity;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
          let free = true;
          for (const r of [0.6, 1.1, 1.6]) if (w.circleBlocked(this.floor, this.x + cx * r, this.y + cy * r, this.rad)) { free = false; break; }
          if (!free) continue;
          const sc = (cx * gx + cy * gy) / gl - (cx * dirX + cy * dirY) * 0.35;   // hacia el objetivo, distinta de la que falla
          if (sc > bs) { bs = sc; best = [cx, cy]; }
        }
        if (best) { this.unstickT = 0.9; this.unstickX = best[0]; this.unstickY = best[1]; this.pf?.clear(); }
      }
      this.pgT = 0; this.pgX = this.x; this.pgY = this.y;
    }
    if (sp > 0 && Math.abs(this.x + this.y - before) < 0.0005) {
      this.stuck += dt;
      if (this.stuck > 0.8) { this.pickWander(w); this.pf?.clear(); this.stuck = 0; }
    } else this.stuck = 0;

    const nd = Math.hypot(p.x - this.x, p.y - this.y);
    // ataques: zarpazo si estás encima, embestida telegrafiada a media distancia
    // E2: límite de atacantes a la vez (por dificultad): los demás rondan y
    // esperan su turno, así una jauría no te encierra sin opción de huir
    if (this.state === CHASE && this.attackCd <= 0 && p.health > 0 && !pSafe && game.attackSlotFree && !game.attackSlotFree(this)) {
      this.attackCd = 0.35 + Math.random() * 0.5;
      this.waitT = game.time + 1.2;   // M7A: ronda mientras espera
    }
    if (this.state === CHASE && this.attackCd <= 0 && p.health > 0 && !pSafe && this.spec) {
      const k = speciesAttack(this, nd, sees, game);
      if (k) this.startAttack(k, game, S);
    } else if (this.state === CHASE && this.attackCd <= 0 && p.health > 0 && !pSafe) {
      const v = this.variant;
      if (v === 'bruto') {
        if (nd < 3.4) this.startAttack(Math.random() < 0.65 ? 'slam' : 'swipe', game, S);
      } else if (v === 'acechador') {
        if (nd < 2.2) this.startAttack('swipe', game, S);
        else if (nd > 3.5 && nd < (game.isNight ? 11 : 8.5) && sees) this.startAttack('leap', game, S);
      } else if (v === 'palido') {
        if (nd < 2.3) this.startAttack('swipe', game, S);
        else if (nd < (game.isNight ? 7 : 5.5) && sees) this.startAttack('lunge', game, S);
      } else if (v === 'escupidor') {
        if (nd < 2.3) this.startAttack('swipe', game, S);
        else if (nd > 3.5 && nd < 17 && sees) this.startAttack('spit', game, S);
      } else {
        if (nd < 2.5) this.startAttack('swipe', game, S);
        else if (nd < (game.isNight ? 8 : 5.5) && sees) this.startAttack('lunge', game, S);
      }
    }
    if (this.state === CHASE && this.growlCd <= 0) {
      this.growlCd = 1.6 + Math.random() * 2.2;
      game.audio.creature?.(this, pal ? 'hiss' : 'growl', Math.max(0, 1 - nd / 30));
    }
    if (this.state === CHASE) {
      if (!game.threat || nd < game.threat.d) game.threat = { x: this.x, y: this.y, d: nd };
    }
  }

  /** Patrulla: un punto libre a 10-40 u (cerca de su zona: si se ha
      alejado mucho de donde nació, elige alrededor de allí). La ruta la
      calcula el A* (src/ai/nav.js), así que ya no se queda contra un muro. */
  pickWander(w) {
    const far = Math.hypot(this.x - this.spawnX, this.y - this.spawnY) > 60;
    const t = this.pickNear(w, far ? this.spawnX : this.x, far ? this.spawnY : this.y, 10, 40);
    this.target = t;
  }

  /** Punto transitable al azar entre r0 y r1 de (cx,cy). */
  pickNear(w, cx, cy, r0, r1) {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = r0 + Math.random() * (r1 - r0);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (!w.circleBlocked(this.floor, x, y, this.rad + 0.2) && !inSafeRoom(w, this.floor, x, y, 1)) return { x, y };
    }
    return { x: this.spawnX, y: this.spawnY };
  }
}
