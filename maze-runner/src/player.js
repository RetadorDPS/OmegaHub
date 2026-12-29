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
import { LOCO, gaitFromPush, walkSpeed, turnToward, clampMods } from './locomotion.js';
import { mod } from './combatkit.js';
import { initMove, stepMoveset, stepVertical, isAir, isLocked, canStand, MOVE } from './moveset.js';

// v15: velocidades de persona real (1 u ≈ 1 m). M4.1: los valores viven en
// src/locomotion.js (LOCO); estos nombres se conservan por compatibilidad.
export const AMBLE = LOCO.speed.walkMin;
export const WALK = LOCO.speed.walk;      // caminar: recupera resistencia
export const RUN = LOCO.speed.trot;       // trotar: gasta poco
export const SPRINT = LOCO.speed.sprint;  // correr: gasta mucho
export const SPRINT_DRAIN = LOCO.stamina.drainSprint;
export const TROT_DRAIN = LOCO.stamina.drainTrot;
// M4.1: empuje del joystick (fracción del radio) en que empieza cada marcha
export const TROT_PUSH = LOCO.zone.walk;
export const SPRINT_PUSH = LOCO.zone.trot;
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
    this.body = this.dir;        // M4.1: orientación del cuerpo (dir = cámara)
    this.camAssist = 'soft';     // asistencia de cámara: off | soft | full
    this.stamMods = null;        // modificadores de resistencia (clase/equipo), con límites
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
    this.spearId = null;            // M6A: lanza (src/data/items.js; null = la tosca de siempre)
    this.shieldId = null;           // M6A: escudo en la mano izquierda
    this.gear = null;               // M6A: ejemplares (src/inventory.js)
    this.arrowType = 'flecha_comun';// flecha seleccionada
    this.ammo = {};                 // flechas especiales {id: n} (las comunes son .arrows)
    this.crouch = false;   // v15: agachado (más lento, silencioso, esconderse)
    this.hidden = false;
    this.shotT = -1;
    this.dodge = null; this.dodgeCd = 0;
    this.hitT = 0;         // reacción al recibir un golpe
    this.hitDir = 0;
    this.flashOn = true;
    this.lampOn = false;   // M6A (complemento): farol de cintura (luz de área)
    this.lampId = 'farol';   // qué farol llevas (src/data/lights.js; la 6B añade mejores)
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
    // M5B: altura (salto, plataformas) y acciones contextuales (src/moveset.js)
    this.z = 0; this.vz = 0;
    initMove(this);
    this.resting = null;   // sentado junto al fuego (src/pkgame.js)
  }


  applySettings(s = {}) {
    if (typeof s.bob === 'number') this.bobScale = Math.max(0, Math.min(1, s.bob));
    if (typeof s.assist === 'boolean') this.assist = s.assist;
    if (['off', 'soft', 'full'].includes(s.camAssist)) this.camAssist = s.camAssist;
  }

  /** M5B: la capa de parkour sabe que quien se mueve es el jugador (altura, agachado). */
  update(dt, input, game) {
    const w = this.world;
    const prev = w.pkCtx;
    w.pkCtx = this._pkCtx || (this._pkCtx = { who: 'player', z: 0, crouch: false });
    try { this._update(dt, input, game); }
    finally { w.pkCtx = prev; }
  }

  _update(dt, input, game) {
    const w = this.world;
    const pc = this._pkCtx; pc.z = this.z || 0; pc.crouch = !!this.crouch;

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

    // M4.1 — la cámara (this.dir) y el cuerpo (this.body) son cosas
    // distintas. Si alguien coloca al corredor desde fuera (cargar partida,
    // teletransporte, Huida, pruebas), el cuerpo se alinea con la cámara.
    if (this.body == null || this.dir !== this._dirSeen) { this.body = this.dir; this.inRef = this.dir; }
    // M6A (complemento): la cámara jugable es siempre la tercera persona;
    // solo la subida en la Caja (intro) mira desde los ojos
    const third = !game.intro;

    // --- mirada (cámara) ---
    let look = 0;
    if (this.turnTarget != null) {
      const diff = normAngle(this.turnTarget - this.dir);
      look = Math.sign(diff) * Math.min(Math.abs(diff), 9.5 * dt);
      if (Math.abs(diff) < 0.03) { look = diff; this.turnTarget = null; }
      input.consumeLookX(); input.consumeLookY(); // descarta el arrastre acumulado durante el giro
    } else {
      look = input.consumeLookX();
      if (input.consume('lookBack')) {
        this.turnTarget = normAngle(this.dir + Math.PI);
      }
    }
    this.dir += look;
    this.inRef = (this.inRef ?? this.dir) + look;   // girar la cámara a mano sí cambia el rumbo
    this.lookT = Math.abs(look) > 1e-4 ? 0 : (this.lookT || 0) + dt;
    this.lookD = this.turnTarget == null ? look : 0;   // M14 §6: giro de cámara a mano de este fotograma (cambiar de objetivo fijado)
    // v15.2: con el arco tensado se puede mirar casi en vertical (sin topes)
    const pMax = this.weapon === 'bow' && this.draw > 0 ? 1.38 : 0.8; // extra M4.2: casi vertical
    this.pitch = Math.max(-pMax, Math.min(pMax, this.pitch + input.consumeLookY()));
    // M5B: sentado junto al fuego, el cuerpo no se mueve (src/pkgame.js)
    if (this.resting && game.pk?.updateRest(dt, input)) { this.moving = false; this.locoState = 'sit'; this._dirSeen = this.dir; return; }
    if (this.standT > 0) this.standT -= dt;

    // --- lo que pide el joystick: marcha (por zonas) y rumbo ---
    const mx = input.moveX || 0, my = input.moveY || 0;
    const mag = Math.hypot(mx, my);
    const touch = input.stickId != null;
    const push = touch ? (input.stickPush || 0) : (mag > 0.08 ? 0.5 : 0);
    let zone;
    if (touch) zone = mag > 0.02 ? gaitFromPush(push, this.gaitReq || 0) : 0;
    else zone = mag > 0.08 ? (input.run ? 3 : input.trot ? 2 : 1) : 0;
    if (zone > 0 && input.run) zone = 3;          // botón opcional CORRER
    this.gaitReq = zone;
    this.moving = zone > 0;
    const stickAng = Math.atan2(mx, -my);         // 0 = adelante, + = derecha
    // referencia del rumbo: se fija al pulsar el joystick y no la mueve la
    // asistencia de cámara; se renueva al soltar o al cambiar de rumbo (>35°)
    if (!this.moving) { this.inRef = this.dir; this._refAng = null; }
    else if (this._refAng == null || Math.abs(normAngle(stickAng - this._refAng)) > 0.6) { this.inRef = this.dir; this._refAng = stickAng; }
    const moveAng = (third ? this.inRef : this.dir) + stickAng;
    this.moveAng = this.moving ? moveAng : null;

    // guardia: apuntando o peleando el cuerpo mira a la cámara y se puede
    // ir de lado o hacia atrás (en la Caja, la mirada manda)
    if (this.atk || this.draw > 0 || this.guard) this.stanceT = LOCO.stance.hold;
    else if (this.stanceT > 0) this.stanceT -= dt;
    // M7A: con una criatura persiguiéndote cerca, en guardia (andando: de cara
    // a ella, de lado o hacia atrás); corriendo, no (huir sigue siendo huir)
    const th = third && this.threat && !this.threat.dead ? this.threat : null;
    if (th && (zone || 0) < 2 && !this.crouch) this.stanceT = Math.max(this.stanceT || 0, 0.35);
    if (!this.atk && !(this.stanceT > 0)) this.atkDir = null;   // acabó la guardia: se olvida el golpe
    const stance = !third || this.stanceT > 0;
    this.stance = stance;

    // M5B: salto y acciones contextuales; una acción con las dos manos
    // (saltar un obstáculo, trepar, colgarse, escalar) se queda con el cuerpo
    if (stepMoveset(this, dt, input, game, { third, moveAng })) {
      pc.z = this.z || 0;
      this.locoState = this.mv.st; this.gaitZone = 0; this.gait = 0;
      this.blocked = false; this.blockT = 0;
      this._dirSeen = this.dir;
      return;
    }
    const air = isAir(this);

    // --- resistencia: agotamiento y vuelta a correr ---
    const S = LOCO.stamina, mods = clampMods({ ...(this.stamMods || {}), regen: ((this.stamMods && this.stamMods.regen) || 1) * (this.dMods?.staminaRegen ?? game.diffK?.stamRegen ?? 1) * mod(this, 'stamRegen') });
    const sMax = this.maxStamina || 100, frac = this.stamina / sMax;
    if (this.stamina <= 0.001 && !this.exhausted) {
      this.exhausted = true;
      this._fatCap = Math.hypot(this.vx, this.vy);
      game.events?.emit('player.exhausted', {});
    }
    // tras agotarse: hasta el 25 % y aflojando el dedo (o hasta el 40 %)
    if (this.exhausted && (frac >= S.rearmFull || (frac >= S.recover && zone <= 1))) { this.exhausted = false; this._fatCap = null; }
    if (zone > 0 && this.crouch && zone >= 2 && canStand(this, game) && !this._autoCrouch) this.crouch = false;   // trotar o correr te levanta (si hay sitio)
    // C0: ante un paso bajo, el corredor se agacha ANTES de tocar la losa
    // (antes había que pulsar agacharse y, de pie, la cabeza entraba en la
    // piedra); al salir se incorpora solo si fue él quien se agachó
    if (w.pk && !air && zone > 0 && (this.z || 0) < 0.3) {
      const ax = Math.cos(moveAng), ay = Math.sin(moveAng), z0 = this.z || 0;
      let low = false;
      for (const dd of [0.5, 1.0]) {
        const c = w.pk.ceilAt(this.floor, this.x + ax * dd, this.y + ay * dd, 0.3, z0);
        if (c < z0 + 1.75 && c > z0 + 0.85) { low = true; break; }
      }
      if (low && !this.crouch) { this.crouch = true; this._autoCrouch = true; game?.events?.emit('player.autocrouch', {}); }
      else if (!low && this.crouch && this._autoCrouch && canStand(this, game)) { this.crouch = false; this._autoCrouch = false; }
    }
    if (!this.crouch) this._autoCrouch = false;
    // M14 §5: altura libre encima, aquí, un paso por delante y medio por detrás (la mochila): la postura se ajusta a ella
    if (w.pk) {
      const z0 = this.z || 0, bb = this.body ?? this.dir, cx = Math.cos(bb), cy = Math.sin(bb);
      let c = Infinity;
      for (const dd of [-0.4, 0, 0.45, 0.9, 1.3]) c = Math.min(c, w.pk.ceilAt(this.floor, this.x + cx * dd, this.y + cy * dd, 0.3, z0));
      this.techo = c - z0;
    }
    let gz = zone;
    if (this.exhausted && gz > 1) gz = 1;
    if (this.crouch || this.draw > 0 || this.atk) gz = Math.min(gz, 1);
    this.gaitZone = gz;
    this.gait = Math.max(0, gz - 1);              // compatibilidad: 0 andar · 1 trotar · 2 correr

    const SP = LOCO.speed;
    let speed = gz === 3 ? SP.sprint : gz === 2 ? SP.trot : gz === 1 ? (touch ? walkSpeed(push) : SP.walk) : 0;
    const asked = zone === 3 ? SP.sprint : zone === 2 ? SP.trot : speed;   // lo que pide el dedo
    // con la reserva casi vacía, la carrera pierde fuelle poco a poco
    if (gz === 3 && frac < S.lowSprint) speed = SP.trot + (SP.sprint - SP.trot) * (0.4 + 0.6 * frac / S.lowSprint);
    if (this.exhausted && this._fatCap != null) {
      this._fatCap += (SP.walk - this._fatCap) * (1 - Math.exp(-LOCO.fatigueDecel * dt));
      // agotado: no se cae de golpe a caminar; la inercia se va perdiendo
      // (sólo si el dedo sigue pidiendo más que caminar)
      speed = Math.max(speed, Math.min(asked, this._fatCap));
    }
    if (this.crouch) speed = Math.min(speed, SP.crouch);
    speed *= (this.gearMods?.speed ?? 1) * Math.min(1.08, mod(this, 'moveSpeed'));   // M6A: peso del equipo (src/gearcalc.js armorMods) · M12: Agilidad
    if (this.draw > 0) speed *= Math.min(1, 0.55 * mod(this, 'drawMove'));   // M7B: disparo en movimiento
    else if (this.atk?.charging) speed *= 0.45;
    else if (this.atk) speed *= this.atk.heavy ? 0.4 : 0.6;
    if (this.guard) speed *= this.guard.t < 0.25 ? 0.3 : 0.55;   // M7A: cubriéndose, despacio
    if (this.hitT > 0) speed *= 0.5;
    if (this.mv?.landT > 0) speed *= this.mv.landK;    // M5B: aterrizaje
    if (this.stuckT > 0) { this.stuckT -= dt; speed *= 0.08; }
    // M4A: el agua somera y el barro frenan (las pasarelas y los caminos secos no)
    // M4B: los peligros de exploración (fango, zarzas…) también frenan
    // M5B: encima de una piedra o una pasarela, el barro no frena
    const slow = (this.z || 0) > 0.2 ? 1 : (w.bio ? w.bio.slowAt(this.floor, this.x, this.y) : 1) * (game?.disc?.slowAt?.() ?? 1);
    this._slowK = (this._slowK ?? 1) + (slow - (this._slowK ?? 1)) * Math.min(1, dt * 6);
    speed *= this._slowK;
    if (this.webT > 0) speed *= 0.55;   // M6C (E2): pegado por un hilo o una tela de araña
    this.ambling = gz === 1 && speed < 1.6;

    // --- cuerpo y velocidad deseada ---
    let vx = 0, vy = 0;
    if (stance) {
      // con el arco, hacia la mira; peleando cuerpo a cuerpo, hacia el golpe
      // G2-S03: con la cámara diagonal (camFree) la guardia mira hacia el cuerpo, no hacia la cámara
      let face = this.draw > 0 || this.atkDir == null ? (this.camFree && !(this.draw > 0) ? this.body ?? this.dir : this.dir) : this.atkDir;
      // M7A: sin golpe en curso, de cara a la amenaza (o a la fijada); el giro
      // es más pausado que el del golpe (sin giros instantáneos)
      let rate = LOCO.turn.stanceRate;
      if (!(this.draw > 0) && !this.atk && th) { face = Math.atan2(th.y - this.y, th.x - this.x); rate = this.guard ? 8 : 9.5; }
      else if (this.atk && !(this.atk.t > this.atk.move.wind)) rate = 14;   // en la carga se corrige; en el impacto, comprometido
      else if (this.atk) rate = 4;
      this.body = third ? turnToward(this.body, face, dt, 30, rate) : this.dir;
      if (this.moving) {
        const c = Math.cos(normAngle(moveAng - this.body));
        const mul = !third ? 1 : c >= 0 ? 1 + (LOCO.stance.side - 1) * (1 - c) : LOCO.stance.side + (LOCO.stance.back - LOCO.stance.side) * -c;
        vx = Math.cos(moveAng) * speed * mul; vy = Math.sin(moveAng) * speed * mul;
      }
    } else if (this.moving) {
      // el cuerpo gira hacia el rumbo y avanza hacia donde mira: mientras
      // gira mucho (media vuelta) frena y pivota en vez de patinar
      this.body = turnToward(this.body, moveAng, dt, LOCO.turn.sharp, gz >= 2 ? LOCO.turn.maxRate : LOCO.turn.walkRate);
      const align = Math.max(0, Math.min(1, (Math.cos(normAngle(moveAng - this.body)) - 0.05) / 0.75));
      vx = Math.cos(this.body) * speed * align; vy = Math.sin(this.body) * speed * align;
    }

    // --- asistencia de centrado en el pasillo (si no hay strafe intencionado) ---
    if (this.assist && this.moving && (!stance || Math.abs(Math.sin(normAngle(moveAng - this.body))) < 0.3)) {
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
          const corr = Math.min(1.1, Math.abs(diff)) * Math.sign(diff) * vlen * 0.45;
          vx += perpX * corr; vy += perpY * corr;
        }
      }
    }

    // v19.1 (Misión 2): aceleración y frenada (~0,2 s), independientes de los FPS
    const want = Math.hypot(vx, vy), have = Math.hypot(this.vx, this.vy);
    const rate = want > have + 0.05 ? ACCEL_RATE : DECEL_RATE;
    // M5B: en el aire se conserva el impulso (control reducido)
    const k = 1 - Math.exp(-rate * (air ? MOVE.airControl : 1) * dt);
    const pvx = this.vx, pvy = this.vy;
    this.vx += (vx - this.vx) * k; this.vy += (vy - this.vy) * k;
    if (!this.moving && Math.hypot(this.vx, this.vy) < 0.05) { this.vx = 0; this.vy = 0; }
    const x0 = this.x, y0 = this.y;
    // M4.1: desplazamiento con la velocidad media del paso (antes la del
    // final): a 30 FPS el arranque y el gasto ya no salen mayores que a 120
    this.moveWithAssist((pvx + this.vx) * 0.5 * dt, (pvy + this.vy) * 0.5 * dt, w, dt);
    // M5B: gravedad, suelo bajo los pies (plataformas), aterrizajes y caídas
    stepVertical(this, dt, game);
    pc.z = this.z || 0;
    // velocidad real (lo que de verdad se ha desplazado): la usan la zancada,
    // las pisadas, el esqueleto y la resistencia
    const real = dt > 0 ? Math.hypot(this.x - x0, this.y - y0) / dt : 0;
    this.speedNow += (real - this.speedNow) * (1 - Math.exp(-14 * dt));
    if (this.speedNow < 0.03) this.speedNow = 0;
    // contra un muro, la inercia se pierde (no "carga" velocidad empujando)
    if (have > 0.5 && real < have * 0.35) { this.vx *= 0.6; this.vy *= 0.6; }
    // bloqueado: empujas pero no avanzas (no corre en el sitio ni gasta)
    // (con histéresis: un temblor de un fotograma contra el muro no lo suelta)
    if (!this.moving) this.blockT = 0;
    else if (want > 0.5 && this.speedNow < want * 0.2) this.blockT = Math.min(0.3, (this.blockT || 0) + dt);
    else this.blockT = Math.max(0, (this.blockT || 0) - dt * 2);
    this.blocked = this.blockT > 0.15;
    // rumbo real respecto al cuerpo (para las piernas: de lado o hacia atrás)
    this.moveRel = this.speedNow > 0.2 ? normAngle(Math.atan2(this.vy, this.vx) - this.body) : 0;
    // eficacia: lo que de verdad avanzas respecto a la marcha pedida
    const eff = speed > 0.1 ? Math.min(1, this.speedNow / (speed * 0.85)) : 0;
    this.running = gz >= 2 && !this.blocked;
    this.sprinting = gz === 3 && !this.blocked;
    this.locoState = !this.moving ? (this.crouch ? 'crouch' : 'idle') : this.blocked ? 'blocked'
      : stance && Math.cos(this.moveRel) < -0.34 ? 'back' : stance && Math.abs(Math.sin(this.moveRel)) > 0.6 ? 'strafe'
      : this.crouch ? 'crouch' : ['idle', 'walk', 'trot', 'sprint'][gz];

    // --- resistencia (por segundo de simulación) ---
    // trotar/correr gasta en proporción a lo que avanzas; si apenas avanzas
    // (muro, giro en seco) se pasa de gastar a recuperar de forma continua
    // M7A: tras golpear, esquivar o bloquear, el aliento tarda un poco en
    // volver; cubriéndose, se recupera despacio (bajar la guardia es decisión)
    if (this.stamPause > 0) this.stamPause -= dt;
    const pause = this.stamPause > 0 || this.atk || this.dodge;
    const regen = air || pause ? 0 : (this.speedNow > 0.3 ? S.regenWalk : S.regenIdle) * mods.regen * (this.guard ? 0.35 : 1);
    const drain = air ? 0 : this.sprinting ? S.drainSprint : this.running ? S.drainTrot : 0;
    if (drain > 0) {
      const f = Math.max(0, Math.min(1, (eff - 0.15) / 0.25));
      this.stamina += (-drain * mods.drain * eff * f + regen * (1 - f)) * dt;
    } else this.stamina += regen * dt;
    this.stamina = Math.max(0, Math.min(sMax, this.stamina));

    // --- asistencia de cámara (tercera persona, explorando) ---
    // gira la cámara poco a poco hacia donde corre el cuerpo. No toca la
    // referencia del joystick (inRef). Corriendo HACIA la cámara no da la
    // vuelta de golpe: la suave no hace nada; la completa, despacio y tarde.
    const cam = this.camAssist || 'soft';
    if (third && !stance && cam !== 'off' && this.speedNow > 0.4 && this.lookT > 0.6 && this.turnTarget == null) {
      const d = normAngle(this.body - this.dir), ad = Math.abs(d);
      const full = cam === 'full';
      let r = (full ? 1.9 : 0.85) * Math.min(1, this.speedNow / 4);
      // hacia la cámara (> 115°): modo lento hasta que la diferencia baje
      // de ~70°, para que la completa tampoco dé la vuelta de golpe
      if (ad > 2.0) this._towardCam = true; else if (ad < 1.2) this._towardCam = false;
      if (this._towardCam) { this._towardCamT = (this._towardCamT || 0) + dt; r = full && this._towardCamT > 1.2 ? 0.7 : 0; }
      else this._towardCamT = 0;
      const t = Math.max(0, Math.min(1, (ad - 0.06) / 0.45));
      this.dir += Math.sign(d) * Math.min(ad, r * t * t * (3 - 2 * t) * dt);
    } else { this._towardCamT = 0; this._towardCam = false; }
    this._dirSeen = this.dir;
    // --- golpe en curso ---
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.attackT >= 0) { this.attackT += dt; if (this.attackT > 0.7) this.attackT = -1; }
    if (this.hitT > 0) this.hitT -= dt;

    // --- linterna ---
    if (this.flashOn && this.battery > 0) {
      const drain = (this.floor === FL.UNDER ? 1.5 : 0.85) * (1 - 0.2 * Math.min(2, this.upgrades?.cell | 0));   // M6B-2: celdas de ámbar
      this.battery = Math.max(0, this.battery - drain * dt);
      if (this.battery === 0) game.toast?.('⚠ Linterna sin batería — usa una de la mochila (2 / 🎒)', 2.8);
    }

    // --- regeneración leve tras 8 s sin daño ---
    if (this.hurtT > 0) this.hurtT -= dt;
    this.regenT = this.hurtT > 0 ? 0 : this.regenT + dt;
    // con el ungüento de Mara (misión) se empieza antes y se cura el doble
    const ung = this.upgrades && this.upgrades.regen;
    if (this.regenT > (ung ? 5 : 8) && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + (ung ? 3.4 : 1.6) * (this.lvlRegen || 1) * mod(this, 'healthRegen') * dt);

    // --- balanceo de cámara ---
    if (this.moving || this.speedNow > 0.3) {
      this.bob += dt * (this.sprinting ? 12 : this.running ? 10.5 : this.ambling ? 4.6 : 7.4);
      // fase de la zancada (src/gait.js): avanza con la velocidad REAL, así
      // que empujando un muro el personaje no "anda en el sitio" deprisa;
      // hacia atrás (en guardia) la fase retrocede: los pies no patinan
      const v = this.blocked ? 0 : this.speedNow;   // contra el muro la zancada se queda quieta
      const back = this.stance && Math.cos(this.moveRel || 0) < -0.34 ? -1 : 1;
      if (v > 0.05) this.gaitPhi = (((this.gaitPhi + back * dt * v / strideAt(Math.max(0.6, v), this.crouch)) % 1) + 1) % 1;
    } else this.bob += dt * 1.5;

    // V19: con el centro del cuerpo sobre el vacío, se cae
    if (this.floor === FL.SURFACE && (w.cliff || w.voids?.length) && w.grid[FL.SURFACE][Math.floor(this.y) * w.W + Math.floor(this.x)] === T.VOID) {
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
    this._dirSeen = this.dir;
  }

  /**
   * Movimiento con asistencia (4 pasos):
   *  1. intento completo
   *  2. deslizamiento por un eje
   *  3. esquina redondeada: avanza parcialmente en el otro eje
   *  4. empuje lateral para rodear el obstáculo (sólo con asistencia)
   */
  moveWithAssist(dx, dy, w, dt) {
    // C0: la capa de parkour sabe desde dónde se mueve (para dejar salir de
    // un solape sin dejar meterse más: ver ParkourLayer.blocked)
    const pc = this._pkCtx;
    try { this._moveAssist(dx, dy, w, dt, pc); }
    finally { if (pc) { pc.px = null; pc.py = null; } }
  }

  _moveAssist(dx, dy, w, dt, pc) {
    const r = this.radius;
    // V19: andando, el borde del Acantilado frena (se pisa con cuidado); al
    // trotar o correr, la inercia puede llevarte más allá del canto. Si ya
    // se está asomado (parte del cuerpo sobre el vacío) se puede seguir
    // moviendo para volver a la losa.
    const vf = this.gait >= 1 || ((w.cliff || w.voids?.length) && w.circleBlocked(this.floor, this.x, this.y, r) && !w.circleBlocked(this.floor, this.x, this.y, r, true));
    const free = (x, y) => { if (pc) { pc.px = this.x; pc.py = this.y; } return !w.circleBlocked(this.floor, x, y, r, vf); };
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
