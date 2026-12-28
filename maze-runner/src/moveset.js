/* =============================================================
   Misión 5B — Movimiento contextual (máquina de estados).

   El controlador de siempre (src/player.js) sigue mandando en el suelo:
   marchas, inercia, asistencia de pasillo, resistencia. Este módulo le
   añade la ALTURA (p.z, p.vz) y las acciones que se apoderan del cuerpo:

     ground  — en el suelo o encima de algo (lo normal)
     air     — saltando o cayendo (control reducido; sin regenerar aguante)
     vault   — pasar por encima de un obstáculo bajo (manos, piernas, al otro lado)
     mantle  — subirse a un borde bajo (≤ 1,35 u por encima)
     hang    — colgado de un borde alto (gasta aguante; subir o soltarse)
     ledgeUp — de colgado a encima (impulso con los brazos)
     climb   — en una cara escalable (gasta aguante; arriba, abajo, de lado)

   Reglas (M5B §9): un estado a la vez; las acciones con las dos manos no
   se combinan con un golpe ni con el arco tensado (al empezar, el arco se
   destensa y el golpe en curso impide la acción); al terminar, se recupera
   la marcha. Nada teletransporta: todo es una trayectoria continua.
   ============================================================= */
import { MOVE, PK } from './parkour.js';

const LOCKED = new Set(['vault', 'mantle', 'hang', 'ledgeUp', 'climb']);
export const isLocked = (p) => !!p.mv && LOCKED.has(p.mv.st);
export const isAir = (p) => !!p.mv && p.mv.st === 'air';
/** ¿Lleva el arma guardada (acciones con las dos manos)? */
export const handsBusy = (p) => !!p.mv && (LOCKED.has(p.mv.st));

export function initMove(p) {
  p.z = p.z || 0; p.vz = 0;
  p.mv = { st: 'ground', t: 0, peak: 0, coyote: 0, buf: 0, act: null, landT: 0, landK: 1, anim: null, animT: 0, last: null, cd: 0 };
  return p.mv;
}

const ease = (k) => k * k * (3 - 2 * k);
const lerp = (a, b, k) => a + (b - a) * k;
const NORMAL = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };   // SIDE → normal hacia fuera

function free(p, w, x, y, z) {
  const prev = w.pkCtx;
  w.pkCtx = { who: 'player', z, crouch: false };
  const ok = !w.circleBlocked(p.floor, x, y, p.radius);
  w.pkCtx = prev;
  return ok;
}

/** Acción posible delante (para el botón contextual y la tecla de salto). */
export function probeAhead(p, game, dirAng) {
  const w = game.world, pk = w.pk; if (!pk || !p.mv) return null;
  const a = dirAng ?? (p.moving && p.moveAng != null ? p.moveAng : p.body ?? p.dir);
  return pk.probe(p.floor, p.x, p.y, Math.cos(a), Math.sin(a), p.z || 0, (x, y, z) => free(p, w, x, y, z));
}

/** Icono del botón SALTAR según lo que haya delante (móvil). */
export function contextHint(p, game) {
  const mv = p.mv; if (!mv) return 'jump';
  if (mv.st === 'hang') return 'up';
  if (mv.st === 'climb') return 'drop';
  if (mv.st !== 'ground') return 'jump';
  const r = probeAhead(p, game);
  return r ? r.act : 'jump';
}

/** ¿Puede ponerse de pie aquí (sin techo bajo encima)? */
export function canStand(p, game) {
  const pk = game.world.pk; if (!pk) return true;
  return pk.ceilAt(p.floor, p.x, p.y, p.radius, p.z || 0) >= (p.z || 0) + 1.75;
}

function startAction(p, game, r, mv) {
  const S = MOVE.stam, D = MOVE.dur;
  const cost = { vault: S.vault, mantle: S.mantle, hang: 2, climb: 2 }[r.act] || 0;
  const tired = p.stamina < cost;
  p.stamina = Math.max(0, p.stamina - cost);
  p.draw = 0; p.drawHold = false;
  p.crouch = false;
  mv.act = r; mv.t = 0;
  mv.dur = r.act === 'vault' ? D.vault * (tired ? 1.45 : 1) : r.act === 'mantle' ? D.mantle * (tired ? 1.4 : 1) : 0;
  mv.st = r.act;
  mv.sx = p.x; mv.sy = p.y; mv.sz = p.z || 0;
  const n = NORMAL[r.side] || [0, 0];
  mv.nx = n[0]; mv.ny = n[1];
  // de cara a la estructura
  if (r.act !== 'vault') p.body = Math.atan2(-mv.ny, -mv.nx);
  else p.body = Math.atan2(r.to.y - p.y, r.to.x - p.x);
  if (r.act === 'hang' || r.act === 'climb') {
    // pegado a la cara, a medio cuerpo de ella
    mv.fx = r.face.x + mv.nx * 0.34; mv.fy = r.face.y + mv.ny * 0.34;
    mv.hangZ = Math.max(mv.sz, r.h - 1.95);
  }
  p.vx = 0; p.vy = 0; p.vz = 0;
  game.events?.emit('player.' + r.act, { h: r.h });
  game.audio?.moveFx?.(r.act);
}

/**
 * Entrada de salto/acción contextual y crouch. Se llama antes del movimiento
 * del suelo. Devuelve true si una acción se ha quedado con el cuerpo.
 */
export function stepMoveset(p, dt, input, game, ctx) {
  const mv = p.mv || initMove(p);
  const w = game.world;
  if (mv.cd > 0) mv.cd -= dt;
  if (mv.landT > 0) mv.landT -= dt;
  const jumpPressed = input.consume?.('jump');
  if (jumpPressed) mv.buf = MOVE.buffer; else if (mv.buf > 0) mv.buf -= dt;

  if (LOCKED.has(mv.st)) { stepLocked(p, dt, input, game, mv, ctx, jumpPressed); return true; }

  // saltar / acción contextual
  if (mv.buf > 0 && !p.atk && !p.dodge && !(p.hitT > 0.15) && mv.cd <= 0) {
    const grounded = mv.st === 'ground' || mv.coyote > 0;
    const r = grounded ? probeAhead(p, game) : null;
    if (r) { mv.buf = 0; startAction(p, game, r, mv); return true; }
    if (grounded) {
      mv.buf = 0;
      const run = p.running || p.sprinting;
      const cost = run ? MOVE.stam.jumpRun : MOVE.stam.jump;
      // sin aguante el salto es corto (no se queda clavado, pero no vuela)
      const k = p.stamina >= cost ? 1 : 0.72;
      p.stamina = Math.max(0, p.stamina - cost);
      if (p.crouch && canStand(p, game)) p.crouch = false;
      if (p.crouch) return false;                     // techo bajo: no hay sitio para saltar
      p.draw = 0;
      p.vz = (run ? MOVE.jumpVRun : MOVE.jumpV) * k;
      mv.st = 'air'; mv.peak = p.z || 0; mv.coyote = 0; mv.jumped = true; mv.t = 0;
      game.events?.emit('player.jump', {});
      game.audio?.moveFx?.('jump');
    }
  }
  // en el aire, contra un borde que ya está a la altura de las manos: se agarra
  if (mv.st === 'air' && p.vz < 2.5 && p.moving && mv.t > 0.08) {
    const r = probeAhead(p, game);
    if (r && (r.act === 'mantle' || r.act === 'hang') && r.h - (p.z || 0) <= 1.15) {
      startAction(p, game, { ...r, act: 'mantle' }, mv);
      mv.dur = MOVE.dur.mantle * 0.8;
      return true;
    }
  }
  return false;
}

function stepLocked(p, dt, input, game, mv, ctx, jumpPressed) {
  const r = mv.act, D = MOVE.dur;
  mv.t += dt;
  p.moving = false; p.speedNow = 0; p.running = false; p.sprinting = false;
  if (mv.st === 'vault') {
    const k = Math.min(1, mv.t / mv.dur), ft = r.ft;
    // Tramo ocupado por el obstáculo en la trayectoria, también al entrar en diagonal.
    if (mv.vaultFor !== r) {
      mv.vaultFor = r;
      let a = 0, b = 1;
      const clip = (s, end, lo, hi) => {
        if (Math.abs(end - s) < 1e-6) return;
        const t = (lo - s) / (end - s), u = (hi - s) / (end - s);
        a = Math.max(a, Math.min(t,u)); b = Math.min(b, Math.max(t,u));
      };
      if (ft) { clip(mv.sx,r.to.x,ft.x0,ft.x1); clip(mv.sy,r.to.y,ft.y0,ft.y1); }
      mv.entry = b > a ? a : 0.3; mv.exit = b > a ? b : 0.7;
    }
    const a = mv.entry, b = mv.exit;
    // Impulso, paso por encima y recepción. Frenar al apoyar, sin parar en el centro.
    const e = k < .32 ? a * k / .32 : k < .72 ? lerp(a,b,(k-.32)/.4) : lerp(b,1,(k-.72)/.28);
    p.x = lerp(mv.sx, r.to.x, e); p.y = lerp(mv.sy, r.to.y, e);
    const top = r.h + .04;
    p.z = k < .32 ? lerp(mv.sz,top,ease(k/.32)) : k < .72 ? top + .09 * Math.sin(Math.PI*(k-.32)/.4) : lerp(top,r.to.z,ease((k-.72)/.28));
    p.speedNow = Math.hypot(r.to.x - mv.sx, r.to.y - mv.sy) / mv.dur;
    if (k >= 1) endAction(p, game, mv, Math.cos(p.body) * 3.2, Math.sin(p.body) * 3.2);
    return;
  }
  if (mv.st === 'mantle') {
    const k = Math.min(1, mv.t / mv.dur);
    const ex = r.face ? r.face.x + mv.nx * 0.2 : mv.sx, ey = r.face ? r.face.y + mv.ny * 0.2 : mv.sy;
    if (k < 0.5) { const e = ease(k / 0.5); p.z = lerp(mv.sz, r.h, e); p.x = lerp(mv.sx, ex, e); p.y = lerp(mv.sy, ey, e); }
    else { const e = ease((k - 0.5) / 0.5); p.z = r.h; p.x = lerp(ex, r.to.x, e); p.y = lerp(ey, r.to.y, e); }
    if (k >= 1) endAction(p, game, mv, 0, 0);
    return;
  }
  if (mv.st === 'hang') {
    // del suelo al borde (salto corto) y colgado
    const k = Math.min(1, mv.t / 0.29);
    p.x = lerp(mv.sx, mv.fx, ease(k)); p.y = lerp(mv.sy, mv.fy, ease(k)); p.z = lerp(mv.sz, mv.hangZ, k * (2 - k)) + 0.09 * Math.sin(Math.PI * k) ** 2;
    if (k < 1) return;
    p.stamina = Math.max(0, p.stamina - MOVE.stam.hang * dt);
    const fwd = pushInto(p, input, mv);
    if (p.stamina <= 0) { drop(p, game, mv, '✋ Se te escapan los dedos del borde.'); return; }
    if (jumpPressed || fwd > 0.45) { mv.st = 'ledgeUp'; mv.t = 0; mv.sz = p.z; mv.sx = p.x; mv.sy = p.y; p.stamina = Math.max(0, p.stamina - MOVE.stam.ledgeUp); game.audio?.moveFx?.('ledgeUp'); return; }
    if (input.consume?.('crouch') || fwd < -0.55) { drop(p, game, mv); return; }
    return;
  }
  if (mv.st === 'ledgeUp') {
    const dur = mv.dur ||= D.ledgeUp * (p.stamina <= 0 ? 1.35 : 1);
    const k = Math.min(1, mv.t / dur);
    const ex = mv.sx - mv.nx * 0.3, ey = mv.sy - mv.ny * 0.3;
    if (k < 0.62) { const e = ease(k / 0.62); p.z = lerp(mv.sz, r.h, e); p.x = lerp(mv.sx, ex, e * 0.6); p.y = lerp(mv.sy, ey, e * 0.6); }
    else { const e = ease((k - 0.62) / 0.38); p.z = r.h; p.x = lerp(lerp(mv.sx, ex, 0.6), r.to.x, e); p.y = lerp(lerp(mv.sy, ey, 0.6), r.to.y, e); }
    if (k >= 1) endAction(p, game, mv, 0, 0);
    return;
  }
  if (mv.st === 'climb') {
    const ft = r.ft;
    // arranque: pegarse a la cara
    if (mv.t < 0.2) { const k = ease(mv.t / 0.2); p.x = lerp(mv.sx, mv.fx, k); p.y = lerp(mv.sy, mv.fy, k); mv.cz = p.z || 0; return; }
    const ix = -mv.nx, iy = -mv.ny, rx = -iy, ry = ix;     // hacia la pared y su derecha
    const mx = input.moveX || 0, my = input.moveY || 0;
    // en la escalada, arriba en el joystick = subir; los lados, a lo largo de la cara
    const up = -my, side = mx;
    const tired = p.stamina <= 0;
    const moving = Math.abs(up) > 0.2 || Math.abs(side) > 0.25;
    p.stamina = Math.max(0, p.stamina - MOVE.stam.climb * (moving ? 1 : 0.55) * dt);
    if (tired) { mv.slip = (mv.slip || 0) + dt; if (mv.slip > 0.6) { drop(p, game, mv, '✋ Sin fuerzas: te sueltas de la pared.'); return; } }
    else mv.slip = 0;
    const vUp = up * MOVE.climbUp * (tired ? 0.4 : 1);
    mv.cz = (mv.cz ?? p.z) + vUp * dt;
    // lateral, sin salirse de la cara
    let nx = p.x + rx * side * MOVE.climbSide * dt, ny = p.y + ry * side * MOVE.climbSide * dt;
    if (ix !== 0) ny = Math.max(ft.y0 + 0.35, Math.min(ft.y1 - 0.35, ny)); else nx = Math.max(ft.x0 + 0.35, Math.min(ft.x1 - 0.35, nx));
    p.x = nx; p.y = ny;
    const ph0 = p.climbPhase || 0;
    p.climbPhase = (ph0 + (Math.abs(vUp) + Math.abs(side) * 0.6) * dt * 1.4) % 1;
    if (p.climbPhase < ph0) game.audio?.moveFx?.('climb');
    const ground = game.world.pk?.groundAt(p.floor, p.x + mv.nx * 0.1, p.y + mv.ny * 0.1, mv.sz + 0.5) || 0;
    if (mv.cz <= ground) { mv.cz = ground; if (up < -0.4) { p.z = ground; endAction(p, game, mv, 0, 0); return; } }
    p.z = mv.cz;
    if (p.z >= r.h - 1.95) {
      const x = ix ? r.to.x : p.x, y = ix ? p.y : r.to.y;
      if (free(p,game.world,x,y,r.h) && (game.world.pk?.ceilAt?.(p.floor,x,y,.3,r.h) ?? Infinity) >= r.h + 1.6) {
        r.to = { x, y, z:r.h };
        if (r.face) r.face = { x: ix ? r.face.x : x, y: ix ? y : r.face.y };
        mv.st = 'ledgeUp'; mv.t = 0; mv.sz = p.z; mv.sx = p.x; mv.sy = p.y; return;
      }
      mv.cz = p.z = r.h - 1.95;
    }
    if (jumpPressed) { drop(p, game, mv, null, 2.4); return; }
    if (input.consume?.('crouch')) { drop(p, game, mv); return; }
  }
}

/** Empuje del joystick hacia la cara (+) o alejándose (−) estando colgado. */
function pushInto(p, input, mv) {
  const mx = input.moveX || 0, my = input.moveY || 0;
  if (Math.hypot(mx, my) < 0.2) return 0;
  // arriba en el joystick = hacia la pared (la cámara mira a la pared al colgarse)
  return -my;
}

function endAction(p, game, mv, vx, vy) {
  mv.st = 'ground'; mv.act = null; mv.vaultFor = null; mv.t = 0; mv.cd = 0.12;
  p.vx = vx; p.vy = vy; p.vz = 0;
  const g = game.world.pk?.groundAt(p.floor, p.x, p.y, (p.z || 0) + 0.05) || 0;
  if (g < (p.z || 0) - 0.05) { mv.st = 'air'; mv.peak = p.z; } else p.z = g;
  game.events?.emit('player.land', { h: 0 });
}

function drop(p, game, mv, msg, push = 0) {
  mv.st = 'air'; mv.act = null; mv.t = 0; mv.peak = p.z || 0; mv.cd = 0.35;
  p.vz = push ? 2.2 : 0;
  p.vx = mv.nx * (0.8 + push); p.vy = mv.ny * (0.8 + push);
  // un paso fuera de la cara para no quedar dentro de la estructura
  p.x += mv.nx * 0.12; p.y += mv.ny * 0.12;
  if (msg) game.toast?.(msg, 2.2);
}

/** Altura: gravedad, suelo bajo los pies, aterrizajes y caídas. Después del movimiento del suelo. */
export function stepVertical(p, dt, game) {
  const mv = p.mv; if (!mv || LOCKED.has(mv.st)) return;
  const w = game.world, pk = w.pk;
  const z = p.z || 0;
  const g = pk ? pk.groundAt(p.floor, p.x, p.y, z + 0.02) : 0;
  if (mv.st === 'air') {
    mv.t += dt;
    p.vz -= MOVE.gravity * dt;
    p.z = z + p.vz * dt;
    // Evaluar desde el nivel de salida, también bajo un tablero de doble circulación.
    if (p.vz > 0 && pk) {
      const ceiling = pk.ceilAt(p.floor,p.x,p.y,p.radius,z);
      if (ceiling < p.z + 1.75) {
        p.vz = 0;
        if (w.courtVersion && ceiling >= z + 1.75) p.z = ceiling - 1.75;
      }
    }
    if (p.z > mv.peak) mv.peak = p.z;
    if (p.vz <= 0 && p.z <= g) { p.z = g; land(p, game, mv.peak - g); }
    return;
  }
  if (mv.coyote > 0) mv.coyote -= dt;
  if (g < z - MOVE.step) { mv.st = 'air'; p.vz = 0; mv.peak = z; mv.coyote = MOVE.coyote; mv.t = 0; mv.jumped = false; return; }
  // escalones pequeños: suave
  p.z = Math.abs(g - z) < 0.01 ? g : z + (g - z) * Math.min(1, dt * 20);
}

/** Aterrizaje según la altura de la caída (M5B §8). */
function land(p, game, H) {
  const mv = p.mv, F = MOVE.fall, D = MOVE.dur;
  mv.st = 'ground'; p.vz = 0; mv.t = 0; mv.lastFall = H;
  if (H < F.soft) { mv.landT = 0; return; }
  const run = p.speedNow > 3.2;
  if (H < F.hard) { mv.landT = D.land; mv.landK = 0.85; mv.anim = 'land'; mv.animT = 0; mv.landDur = D.land; }
  else {
    // caída fuerte: frena, se nota; con impulso, rueda y amortigua
    const roll = run && H < 5.5;
    mv.landT = roll ? D.land * 1.5 : D.landHard; mv.landK = roll ? 0.8 : 0.45;
    mv.anim = roll ? 'roll' : 'landHard'; mv.animT = 0; mv.landDur = mv.landT;
    game.camKick = { x: 0, y: -0.08 - Math.min(0.12, H * 0.015), t: 0.3 };
    if (H > F.hurt) {
      let dmg = (H - F.hurt) * F.k + Math.max(0, H - F.severe) * (F.kSevere - F.k);
      if (roll) dmg *= 0.5;
      dmg *= game.diffK?.fall ?? 1;
      if (dmg >= 1) game.damagePlayer?.(Math.round(dmg), p.x, p.y, 0, 'fall');
    }
  }
  game.events?.emit('player.land', { h: H, x: p.x, y: p.y });
  game.audio?.moveFx?.(H < F.hard ? 'land' : mv.anim === 'roll' ? 'roll' : 'landHard');
}

/** Estado para la animación y el HUD. */
export function moveAnim(p) {
  const mv = p.mv; if (!mv) return null;
  switch (mv.st) {
    case 'air': return p.vz > 1.2 && mv.jumped ? 'jumpUp' : 'fall';
    case 'vault': return 'vault';
    case 'mantle': return 'mantle';
    case 'hang': return 'hang';
    case 'ledgeUp': return 'ledgeUp';
    case 'climb': return 'climb';
    default: return mv.landT > 0 ? (mv.anim || 'land') : null;
  }
}

export { PK, MOVE };
