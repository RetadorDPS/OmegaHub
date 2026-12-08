/* =============================================================
   Maze Runner Mobile — Jugador (movimiento, stamina, linterna)

   v2: recalibrado para pasillos de 3 unidades de ancho — el radio
   y las velocidades ya no pelean con el espacio disponible, así
   que la asistencia es un remate, no un parche. Incluye un giro
   rápido de 180° ("mirar atrás") para la huida fluida que pedía
   la jugabilidad de la película.
   ============================================================= */

import { FL, T } from './world.js';
import { strideAt } from './gait.js';

// v15: velocidades de persona real (1 u ≈ 1 m). Por defecto se TROTA; con el
// botón de correr se corre de verdad (gasta resistencia); empujando el joystick
// poco se anda. Antes WALK=4.6 y RUN=8.6: el Laberinto se quedaba pequeño.
export const AMBLE = 1.5;  // andar despacio (joystick apenas empujado)
export const WALK = 3.2;   // andar (joystick normal) — no gasta, recupera
export const RUN = 5.8;    // trotar (joystick hasta el aro) — gasta el 30 %
export const SPRINT = 8.1; // correr (dedo más allá del aro / botón) — gasta todo
// v15.1: resistencia por segundo (aguante alto). Correr a tope vacía la
// barra en ~13 s; trotar gasta el 30 % de eso (~42 s); andar recupera.
export const SPRINT_DRAIN = 7.8;
// v15.1: cuánto se estira el joystick: andar (poco), trotar (hasta el aro) y
// correr (sacando el dedo más allá del aro).
export const TROT_PUSH = 0.62;
export const SPRINT_PUSH = 1.22;
export const TROT_DRAIN = SPRINT_DRAIN * 0.3;
// v19.1: ritmo (1/s) al que la velocidad alcanza la deseada: 95 % en ~0,2 s
// al arrancar y ~0,17 s al frenar.
export const ACCEL_RATE = 14;
export const DECEL_RATE = 18;

export class Player {
  constructor(world) {
    this.world = world;
    this.x = world.spawn.x;
    this.y = world.spawn.y;
    this.floor = FL.SURFACE;
    this.dir = world.spawn.dir ?? -Math.PI / 2;
    this.turnTarget = null;      // giro rápido en curso (mirar atrás)
    this.pitch = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.coins = 12;       // v13: piezas ⚙ para comerciar con los Primeros
    this.armor = { head: null, torso: null, arms: null };
    this.upgrades = {};
    // v17: materiales de los restos, tiza y trampas
    this.mats = { hierro: 0, cuero: 0, aguijon: 0, circuito: 0 };
    this.chalk = 8;
    this.eddaTag = false;
    this.stuckT = 0;
    this.serum = 0;
    this.stamina = 100;
    this.maxStamina = 100;
    this.level = 1; this.lvlDmg = 1; this.lvlRegen = 1; this.lvlStam = 1;
    this.battery = 100;
    this.flares = 3;
    this.codes = 0;
    this.notes = 0;
    // mochila y armas: sin mochila sólo caben 2 tipos de objeto en los
    // bolsillos; la mochila del Área amplía a 8.
    this.inv = [];
    this.hasBackpack = false;
    this.weapons = ['fists'];
    this.weapon = 'fists';
    this.attackT = -1;   // segundos desde el último golpe (-1 = sin animación)
    this.attackCd = 0;
    // v12: combate
    this.atk = null;       // golpe en curso {move,i,t,...}
    this.atkId = 0;
    this.comboNext = 0; this.comboWin = 0; this.holdRepeat = 0;
    this.draw = 0;         // tensión del arco 0..1
    this.arrows = 0;
    this.arrowsWorn = 0;   // v15: flechas ya disparadas una vez (les queda 1 uso)
    this.bladeId = null;            // v15: hoja del arma de filo (src/designs/espadas.js)
    this.bowId = null;              // v15: modelo de arco (src/designs/arcos.js)
    this.arrowType = 'flecha_comun';// flecha seleccionada
    this.ammo = {};                 // flechas especiales {id: n} (las comunes son .arrows)
    this.crouch = false;   // v15: agachado (más lento, silencioso, esconderse)
    this.hidden = false;
    this.shotT = -1;
    this.dodge = null; this.dodgeCd = 0;
    this.hitT = 0;         // reacción al recibir un golpe
    this.hitDir = 0;
    this.flashOn = true;
    this.running = false;
    this.sprinting = false; this.gait = 0; this.exhausted = false;
    this.moving = false;
    this.speedNow = 0;     // v19.1: velocidad REAL (desplazamiento medido), no la pedida
    this.vx = 0; this.vy = 0; // velocidad actual (u/s), con aceleración y frenada
    this.gaitPhi = 0;      // fase de la marcha 0..1 (dos pisadas por ciclo)
    this.bob = 0;
    this.bobScale = 0.5;   // 0..1, ajustable en opciones
    this.hurtT = 0;
    this.regenT = 0;
    this.radius = 0.34;    // pasillo de 3u de ancho => sobra espacio de sobra
    this.assist = true;    // asistencia de movimiento, ajustable en opciones
  }


  applySettings(s = {}) {
    if (typeof s.bob === 'number') this.bobScale = Math.max(0, Math.min(1, s.bob));
    if (typeof s.assist === 'boolean') this.assist = s.assist;
  }

  update(dt, input, game) {
    const w = this.world;

    // V19 — caída al vacío del Acantilado: sin control, el cuerpo sigue su
    // inercia y se precipita; al cabo de ~1,3 s, muerte (cuentan las
    // resurrecciones como cualquier otra muerte)
    if (this.fall) {
      const f = this.fall;
      f.t += dt;
      this.x += this.vx * dt * 0.7; this.y += this.vy * dt * 0.7;
      this.vx *= 0.97; this.vy *= 0.97;
      this.fallY = -11 * f.t * f.t;
      this.moving = false; this.speedNow = 0; this.atk = null; this.draw = 0; this.dodge = null;
      input.consumeLookX(); input.consumeLookY();
      if (f.t > 1.3 && this.health > 0) { this.health = 0; game.deathCause = 'abismo'; }
      return;
    }

    // --- giro rápido (mirar atrás): toma el control de la mirada mientras dura ---
    if (this.turnTarget != null) {
      const diff = normAngle(this.turnTarget - this.dir);
      const step = Math.sign(diff) * Math.min(Math.abs(diff), 9.5 * dt);
      this.dir += step;
      if (Math.abs(diff) < 0.03) { this.dir = this.turnTarget; this.turnTarget = null; }
      input.consumeLookX(); input.consumeLookY(); // descarta el arrastre acumulado durante el giro
    } else {
      this.dir += input.consumeLookX();
      if (input.consume('lookBack')) {
        this.turnTarget = normAngle(this.dir + Math.PI);
      }
    }
    // v15.2: con el arco tensado se puede mirar casi en vertical (sin topes)
    const pMax = this.weapon === 'bow' && this.draw > 0 ? 1.2 : 0.8;
    this.pitch = Math.max(-pMax, Math.min(pMax, this.pitch + input.consumeLookY()));

    // --- movimiento deseado ---
    let fwd = -input.moveY;
    let str = input.moveX;
    const mag = Math.hypot(fwd, str);
    if (mag > 1) { fwd /= mag; str /= mag; }
    this.moving = mag > 0.08;

    // v15.1: tres pasos según cuánto se estira el joystick (o Mayús / botón
    // CORRER = correr a tope). Sin resistencia se baja un paso hasta
    // recuperar el 25 %.
    const push = input.stickId != null ? (input.stickPush || 0) : (this.moving ? 0.5 : 0);
    let gait = 0;
    if (this.moving) {
      if (input.run || push >= SPRINT_PUSH) gait = 2;
      else if (push >= TROT_PUSH || input.trot) gait = 1;
    }
    // pulsar CORRER estando agachado te levanta
    if (gait > 0 && this.crouch && this.moving) this.crouch = false;
    if (this.stamina <= 0) this.exhausted = true;
    else if (this.exhausted && this.stamina >= 25) this.exhausted = false;
    if (this.exhausted) gait = 0;
    else if (gait === 2 && this.stamina < 3) gait = 1;
    if (this.crouch || this.draw > 0 || this.atk) gait = 0;
    this.gait = gait;
    this.running = gait >= 1;
    this.sprinting = gait === 2;
    this.ambling = gait === 0 && mag < 0.55;
    let speed = gait === 2 ? SPRINT : gait === 1 ? RUN
      : this.ambling ? AMBLE + (WALK - AMBLE) * Math.max(0, (mag - 0.08) / 0.47) * 0.35 : WALK;
    if (this.crouch) speed = Math.min(speed, 1.6);
    if (this.draw > 0) speed *= 0.55;
    else if (this.atk) speed *= 0.6;
    if (this.hitT > 0) speed *= 0.5;
    if (this.stuckT > 0) { this.stuckT -= dt; speed *= 0.08; }

    const dirX = Math.cos(this.dir), dirY = Math.sin(this.dir);
    const rightX = -dirY, rightY = dirX;
    let vx = (dirX * fwd + rightX * str) * speed;
    let vy = (dirY * fwd + rightY * str) * speed;

    // --- asistencia de centrado en el pasillo (si no hay strafe intencionado) ---
    if (this.assist && this.moving && Math.abs(str) < 0.3) {
      const vlen = Math.hypot(vx, vy);
      if (vlen > 0.01) {
        const ux = vx / vlen, uy = vy / vlen;
        const perpX = -uy, perpY = ux;
        const R = 0.3, maxP = 1.3, step = 0.18;
        let l = 0, r = 0;
        while (l < maxP && !w.circleBlocked(this.floor, this.x - perpX * l, this.y - perpY * l, R)) l += step;
        while (r < maxP && !w.circleBlocked(this.floor, this.x + perpX * r, this.y + perpY * r, R)) r += step;
        const diff = r - l;
        if (Math.abs(diff) > 0.15) {
          const corr = Math.min(1.1, Math.abs(diff)) * Math.sign(diff) * speed * 0.45;
          vx += perpX * corr; vy += perpY * corr;
        }
      }
    }

    // v19.1 (Misión 2): aceleración y frenada. Antes la velocidad saltaba
    // al instante; ahora se acerca a la deseada en ~0,2 s (arrancar) y
    // ~0,15 s (frenar): da peso al cuerpo sin restar control. Cambiar de
    // sentido frena primero (no hay patinazos de 180° instantáneos).
    const want = Math.hypot(vx, vy), have = Math.hypot(this.vx, this.vy);
    const rate = want > have + 0.05 ? ACCEL_RATE : DECEL_RATE;
    const k = 1 - Math.exp(-rate * dt);
    this.vx += (vx - this.vx) * k; this.vy += (vy - this.vy) * k;
    if (!this.moving && Math.hypot(this.vx, this.vy) < 0.05) { this.vx = 0; this.vy = 0; }
    const x0 = this.x, y0 = this.y;
    this.moveWithAssist(this.vx * dt, this.vy * dt, w, dt);
    // velocidad real (lo que de verdad se ha desplazado): la usan la zancada,
    // las pisadas y el esqueleto, así los pies no patinan contra un muro
    const real = dt > 0 ? Math.hypot(this.x - x0, this.y - y0) / dt : 0;
    this.speedNow += (real - this.speedNow) * (1 - Math.exp(-14 * dt));
    if (this.speedNow < 0.03) this.speedNow = 0;
    // contra un muro, la inercia se pierde (no "carga" velocidad empujando)
    if (have > 0.5 && real < have * 0.35) { this.vx *= 0.6; this.vy *= 0.6; }

    // --- stamina ---
    const sEff = this.lvlStam || 1, sReg = game.diffK?.stamRegen || 1;
    if (this.gait === 2) this.stamina -= SPRINT_DRAIN * sEff * dt;
    else if (this.gait === 1) this.stamina -= TROT_DRAIN * sEff * dt;
    else this.stamina += (this.moving ? (this.ambling ? 16 : 11) : 20) * sReg * dt;
    this.stamina = Math.max(0, Math.min(this.maxStamina || 100, this.stamina));

    // --- golpe en curso ---
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.attackT >= 0) { this.attackT += dt; if (this.attackT > 0.7) this.attackT = -1; }
    if (this.hitT > 0) this.hitT -= dt;

    // --- linterna ---
    if (this.flashOn && this.battery > 0) {
      const drain = this.floor === FL.UNDER ? 1.5 : 0.85;
      this.battery = Math.max(0, this.battery - drain * dt);
      if (this.battery === 0) game.toast?.('⚠ Linterna sin batería — usa una de la mochila (2 / 🎒)', 2.8);
    }

    // --- regeneración leve tras 8 s sin daño ---
    if (this.hurtT > 0) this.hurtT -= dt;
    this.regenT = this.hurtT > 0 ? 0 : this.regenT + dt;
    // con el ungüento de Mara (misión) se empieza antes y se cura el doble
    const ung = this.upgrades && this.upgrades.regen;
    if (this.regenT > (ung ? 5 : 8) && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + (ung ? 3.4 : 1.6) * (this.lvlRegen || 1) * dt);

    // --- balanceo de cámara ---
    if (this.moving || this.speedNow > 0.3) {
      this.bob += dt * (this.sprinting ? 12 : this.running ? 10.5 : this.ambling ? 4.6 : 7.4);
      // fase de la zancada (src/gait.js): avanza con la velocidad REAL, así
      // que empujando un muro el personaje no "anda en el sitio" deprisa
      const v = this.speedNow;
      if (v > 0.05) this.gaitPhi = (this.gaitPhi + dt * v / strideAt(Math.max(0.6, v), this.crouch)) % 1;
    } else this.bob += dt * 1.5;

    // V19: con el centro del cuerpo sobre el vacío, se cae
    if (this.floor === FL.SURFACE && w.cliff && w.grid[FL.SURFACE][Math.floor(this.y) * w.W + Math.floor(this.x)] === T.VOID) {
      this.fall = { t: 0 };
      this.fallY = 0;
      game.audio?.abyss?.();
      game.events?.emit('player.fall', {});
      game.camKick = { x: 0, y: -0.12, t: 0.3 };
      return;
    }

    // --- si una hoja de puerta se cierra encima, expulsa al corredor al
    //     hueco libre más cercano (anillos crecientes en 8 direcciones) ---
    if (w.circleBlocked(this.floor, this.x, this.y, this.radius, true)) {
      outer: for (let rr = 0.4; rr <= 4; rr += 0.4) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const nx = this.x + Math.cos(a) * rr, ny = this.y + Math.sin(a) * rr;
          if (!w.circleBlocked(this.floor, nx, ny, this.radius, true)) { this.x = nx; this.y = ny; break outer; }
        }
      }
    }
  }

  /**
   * Movimiento con asistencia (4 pasos):
   *  1. intento completo
   *  2. deslizamiento por un eje
   *  3. esquina redondeada: avanza parcialmente en el otro eje
   *  4. empuje lateral para rodear el obstáculo (sólo con asistencia)
   */
  moveWithAssist(dx, dy, w, dt) {
    const r = this.radius;
    // V19: andando, el borde del Acantilado frena (se pisa con cuidado); al
    // trotar o correr, la inercia puede llevarte más allá del canto. Si ya
    // se está asomado (parte del cuerpo sobre el vacío) se puede seguir
    // moviendo para volver a la losa.
    const vf = this.gait >= 1 || (w.cliff && w.circleBlocked(this.floor, this.x, this.y, r) && !w.circleBlocked(this.floor, this.x, this.y, r, true));
    const free = (x, y) => !w.circleBlocked(this.floor, x, y, r, vf);
    if (dx === 0 && dy === 0) return;

    if (free(this.x + dx, this.y + dy)) { this.x += dx; this.y += dy; return; }

    let moved = false;
    if (dx !== 0 && free(this.x + dx, this.y)) { this.x += dx; moved = true; }
    if (dy !== 0 && free(this.x, this.y + dy)) { this.y += dy; moved = true; }
    if (moved) return;

    if (!this.assist) return;

    for (const k of [0.65, 0.35]) {
      if (free(this.x + dx, this.y + dy * k)) { this.x += dx; this.y += dy * k; return; }
      if (free(this.x + dx * k, this.y + dy)) { this.x += dx * k; this.y += dy; return; }
    }

    const l = Math.hypot(dx, dy);
    if (l > 1e-6) {
      const px = -dy / l, py = dx / l;
      const push = 3.4 * dt;
      if (free(this.x + px * push, this.y + py * push)) { this.x += px * push; this.y += py * push; }
      else if (free(this.x - px * push, this.y - py * push)) { this.x -= px * push; this.y -= py * push; }
    }
  }

  get bobOffset() {
    const amp = this.running ? 0.014 : 0.007;
    return Math.sin(this.bob) * amp * this.bobScale;
  }
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
