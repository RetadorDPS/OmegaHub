/* =============================================================
   Misión 6B (parte 1, §21–23) — Comportamientos de las especies.

   Sólo actúa sobre criaturas con especie (g.spec, src/data/species.js):
   los Grievers de siempre (y la Región 1) siguen exactamente igual.
   entities.js llama a estos ganchos desde Griever._update:

     speciesPre(g, dt, game, d)     antes de la percepción; true = este
                                    fotograma ya está resuelto (dormir,
                                    estatua, huir como presa, avisar en su
                                    territorio, acechar como carroñero,
                                    retirarse con la manada)
     speciesPerc(g, game)           multiplicadores de vista y oído
     speciesWander(g, game)         a dónde ir cuando está tranquila
     speciesChase(g, game, p, d)    dónde ponerse al cazar (rodear en manada)
     speciesAttack(g, nd, sees, game)  qué ataque usar
     speciesHit(g, dmg)             golpe por sorpresa, estatua de piedra

   El perfil cambia con la hora (día / noche): no son multiplicadores, son
   otros comportamientos, otra actividad y otros ataques.
   ============================================================= */
import { SPECIES, profileOf } from './data/species.js';
import { creaturePre } from './creatures.js';
import { PathFollower } from './ai/nav.js';

const CHASE = 1, SEARCH = 2, ALERT = 3, INVESTIGATE = 4, RETURN = 5, PATROL = 0;

export const specOf = (g) => (g?.spec ? SPECIES[g.spec] : null);
export const profOf = (g, game) => profileOf(g.spec, !!game.isNight);
export const hasBeh = (g, game, b) => !!profOf(g, game)?.beh?.includes(b);

function face(g, x, y, dt, rate = 5) {
  const want = Math.atan2(y - g.y, x - g.x), cur = Math.atan2(g.fy || 0, g.fx || 1);
  let da = want - cur; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const a = cur + Math.sign(da) * Math.min(Math.abs(da), rate * dt);
  g.fx = Math.cos(a); g.fy = Math.sin(a);
}

/** Paso simple con deslizamiento y rodeo (huida, acecho, retirada). */
function stepAway(g, w, fx, fy, sp) {
  for (const r of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
    const c = Math.cos(r), s = Math.sin(r), rx = fx * c - fy * s, ry = fx * s + fy * c;
    if (!w.circleBlocked(g.floor, g.x + rx * Math.max(0.8, sp * 4), g.y + ry * Math.max(0.8, sp * 4), g.rad)) { fx = rx; fy = ry; break; }
  }
  const ox = g.x, oy = g.y;
  if (!w.circleBlocked(g.floor, g.x + fx * sp, g.y, g.rad)) g.x += fx * sp;
  if (!w.circleBlocked(g.floor, g.x, g.y + fy * sp, g.rad)) g.y += fy * sp;
  g.fx = fx; g.fy = fy;
  return Math.hypot(g.x - ox, g.y - oy);
}

/** Ruido del jugador que oiría una criatura dormida (u): correr se oye lejos. */
function playerNoise(p) {
  if (!p.moving) return 0;
  return p.sprinting ? 13 : p.running ? 8 : p.crouch ? 1.4 : p.ambling ? 2.2 : 3.6;
}

function wakeUp(g, game, p, loud = true) {
  g.sleeping = false; g.posture = null; g.wokeT = game.time;
  g.act = 'roam'; g.actHold = game.time + 40;
  g.state = ALERT; g.invX = p.x; g.invY = p.y; g.stT = 0; g.aware = Math.max(g.aware || 0, 0.6);
  if (loud) game.audio?.creature?.(g, 'growl', 0.8);
  game.fauna?.onWake?.(g);
}

/* ------------------------------------------------------------------ ganchos */

export function speciesPre(g, dt, game, d) {
  const S = specOf(g); if (!S) return false;
  const P = profOf(g, game), p = game.player, w = game.world;
  g.posture = null;
  // --- retirada de la manada (src/fauna.js la ordena) ---
  if (g.retreatT > 0) {
    g.retreatT -= dt;
    const h = g.home || { x: g.spawnX, y: g.spawnY };
    let fx = h.x - g.x, fy = h.y - g.y; const hl = Math.hypot(fx, fy);
    if (hl < 2.5 || d < 3) { fx = g.x - p.x; fy = g.y - p.y; }
    const l = Math.hypot(fx, fy) || 1;
    stepAway(g, w, fx / l, fy / l, 6 * (g.spdMul || 1) * dt);
    g.state = RETURN; g.atk = null; g.posture = 'flee';
    if (g.retreatT <= 0) { g.state = PATROL; g.act = 'rest'; g.actHold = game.time + 25; }
    return true;
  }
  // --- M6C: ecosistema (src/ecology.js): huir de un depredador o de la luz, quedarse helada, plantarse ante un rival ---
  if (game.eco?.pre(g, dt)) return true;
  // --- M6C (E2): heridas de la familia (enroscado, saco que revienta) ---
  if (creaturePre(g, dt, game)) return true;
  // --- estatua de piedra (centinela de día) ---
  if (P.hidden === 'stone' && !(g.wakeT > game.time)) {
    g.stone = true; g.posture = 'stone'; g.atk = null;
    const gp = g.guardPt || g.home || { x: g.spawnX, y: g.spawnY };
    const touch = Math.hypot(p.x - gp.x, p.y - gp.y) < (P.guardR || 4) || d < 2.6;
    // el golpe aturde más de lo que dura hitT: se recuerda con stoneHit
    if (p.floor === g.floor && (touch || g.hitT > 0 || g.stoneHit)) {
      g.stone = false; g.stoneHit = false; g.wakeT = game.time + 45;
      g.state = CHASE; g.aware = 1; g.alertTimer = 10; g.lastX = p.x; g.lastY = p.y; g.attackCd = 0.6;
      game.audio?.creature?.(g, 'shriek', 0.9);
      game.fauna?.onWake?.(g, 'stone');
      return false;
    }
    // vuelve a su pedestal si se movió
    if (Math.hypot(g.x - g.spawnX, g.y - g.spawnY) > 0.5) { g.x = g.spawnX; g.y = g.spawnY; }
    return true;
  }
  g.stone = false;
  // --- dormida ---
  if (g.act === 'sleep' && (g.state === PATROL || g.state === RETURN)) {
    const h = g.home || { x: g.spawnX, y: g.spawnY };
    if (Math.hypot(g.x - h.x, g.y - h.y) < 2.2 || g.sleeping) {
      g.sleeping = true; g.posture = 'sleep';
      const heard = p.floor === g.floor && d < playerNoise(p) * (P.hear || 1) * (1 - 0.5 * (game.rain || 0));
      let lit = false;
      if (P.lightWake && p.flashOn && d < 14 && p.floor === g.floor) {
        const dot = ((g.x - p.x) * Math.cos(p.dir) + (g.y - p.y) * Math.sin(p.dir)) / (d || 1);
        lit = dot > 0.85;
      }
      if (heard || lit || g.hitT > 0 || d < 1.6 || game.fauna?.alarmed?.(g)) {
        wakeUp(g, game, p);
        if (g.pack) game.fauna?.alarmPack?.(g, p);
        return false;
      }
      return true;
    }
  } else g.sleeping = false;
  // --- presa: huye siempre ---
  if (P.beh.includes('presa')) return preyTick(g, dt, game, d, P, S);
  // --- emboscada rota: al alcance salta sin pensarlo ---
  if (g.ambush && g.state === PATROL && d <= (g.ambushR || 6) && p.floor === g.floor && !p.hidden) {
    g.ambush = false; g.submerged = false; g.onWall = false;
    g.state = CHASE; g.aware = 1; g.alertTimer = 8; g.lastX = p.x; g.lastY = p.y; g.attackCd = 0;
    game.audio?.creature?.(g, 'shriek', 0.8);
    game.fauna?.onAmbush?.(g);
    return false;
  }
  // --- territorial: aviso antes de atacar ---
  if (P.beh.includes('territorial') && g.state !== CHASE) {
    const h = g.home || { x: g.spawnX, y: g.spawnY }, R = P.terrR || 10;
    const inside = p.floor === g.floor && Math.hypot(p.x - h.x, p.y - h.y) < R && d < R + 4;
    if (inside && (g.warnT > 0 || w.hasLineOfSight(g.floor, g.x, g.y, p.x, p.y, R + 4))) {
      if (!(g.warnT > 0)) {
        g.warnT = 1.9; g.act = 'roam';
        game.audio?.creature?.(g, 'growl', Math.max(0.4, 1 - d / 20));
        game.fauna?.onWarn?.(g);
        if (g.pack) game.fauna?.alarmPack?.(g, p, true);
      }
      g.warnT -= dt; g.posture = 'warn'; g.atk = null;
      face(g, p.x, p.y, dt, 6);
      if (g.warnT <= 0) { g.warnT = 0; g.state = CHASE; g.aware = 1; g.alertTimer = 7; g.lastX = p.x; g.lastY = p.y; g.attackCd = 0.2; return false; }
      return true;
    }
    if (g.warnT > 0) { g.warnT = 0; g.state = PATROL; }
  }
  if (P.beh.includes('territorial') && g.state === CHASE) {
    const h = g.home || { x: g.spawnX, y: g.spawnY };
    if (Math.hypot(p.x - h.x, p.y - h.y) > (P.terrR || 10) * 2.3) { g.state = RETURN; g.alertTimer = 0; g.atk = null; g.stT = 0; }
  }
  // --- guardián: no se aleja de lo que guarda ---
  if (P.beh.includes('guardian') && g.state === CHASE) {
    const gp = g.guardPt || g.home || { x: g.spawnX, y: g.spawnY };
    if (Math.hypot(g.x - gp.x, g.y - gp.y) > (P.guardR || 6) * 1.6 + 10) { g.state = RETURN; g.alertTimer = 0; g.atk = null; g.stT = 0; }
  }
  // --- carroñero: come, vigila y acecha a los heridos ---
  if (P.beh.includes('carronero')) return scavTick(g, dt, game, d, P);
  return false;
}

function preyTick(g, dt, game, d, P) {
  const p = game.player, w = game.world;
  g.atk = null; g.state = PATROL;
  const hp = g.maxHp ? g.hp / g.maxHp : 1;
  let fear = P.fearR || 12;
  if (p.crouch && !p.flashOn) fear *= p.moving ? 0.55 : 0.3;
  if (p.sprinting) fear *= 1.35;
  const threat = p.floor === g.floor && p.health > 0 && (d < fear || g.hitT > 0 || (g.fleeAll > game.time));
  if (threat) {
    if (!(g.fleeUntil > game.time)) { g.fleeUntil = game.time + 3 + Math.random() * 2; game.fauna?.scare?.(g); }
  }
  if (g.fleeUntil > game.time) {
    const l = d || 1;
    const moved = stepAway(g, w, (g.x - p.x) / l, (g.y - p.y) / l, 6.8 * (g.spdMul || 1) * dt * (hp < 0.5 ? 0.8 : 1));
    g.posture = 'flee';
    // acorralada: muerde
    if (moved < 0.01 && d < 1.7 && !(g.attackCd > 0)) {
      g.attackCd = 1.2;
      game.damagePlayer?.(4 * (g.dmgMul || 1), (p.x - g.x) / l, (p.y - g.y) / l, 0.4, g);
    }
    return true;
  }
  // M7A (fallo de la 6C): el director de encuentros la manda pasar cerca de
  // ti («paso»): va a saltos por la ruta A* hasta allí. Antes esta rama sólo
  // daba saltitos junto a su casa y la presa nunca llegaba a pasar
  const dg = game.encounters?.goal(g);
  if (dg) {
    let fx = dg.x - g.x, fy = dg.y - g.y;
    const s = game.nav && Math.hypot(fx, fy) > 1.2 ? (g.pf || (g.pf = new PathFollower())).steer(game.nav, g, dg.x, dg.y, dt) : null;
    if (s) { fx = s.x; fy = s.y; }
    const l = Math.hypot(fx, fy) || 1;
    stepAway(g, w, fx / l, fy / l, 3.2 * (g.spdMul || 1) * dt);
    g.posture = 'hop'; g.hopTo = null;
    return true;
  }
  // tranquila: come, y a ratos da saltitos por su zona
  g.posture = g.act === 'sleep' ? 'sleep' : 'feed';
  g.hopT = (g.hopT ?? Math.random() * 6) - dt;
  if (g.hopT <= 0) { g.hopT = 4 + Math.random() * 7; g.hopTo = g.pickNear(w, g.home?.x ?? g.spawnX, g.home?.y ?? g.spawnY, 1, 6); }
  if (g.hopTo) {
    const hx = g.hopTo.x - g.x, hy = g.hopTo.y - g.y, hl = Math.hypot(hx, hy);
    if (hl < 0.4) g.hopTo = null;
    else { stepAway(g, w, hx / hl, hy / hl, 2.4 * dt); g.posture = 'hop'; }
  }
  return true;
}

function scavTick(g, dt, game, d, P) {
  const p = game.player, w = game.world;
  if (g.state === CHASE || p.floor !== g.floor || p.health <= 0) return false;
  const hp = p.maxHealth ? p.health / p.maxHealth : 1;
  const weakAt = game.isNight ? 0.6 : 0.45;
  const sees = d < 32 && w.hasLineOfSight(g.floor, g.x, g.y, p.x, p.y, 32);
  if (sees && hp < weakAt) {
    // acecho: a 8–10 u, mirándote; ataca cuando flaqueas o te quedas sin salida
    g.stalking = true; g.posture = 'stalk'; g.act = 'roam';
    if (!g._stalkTold) { g._stalkTold = true; game.fauna?.onStalk?.(g); }
    if (hp < 0.28 || (p.stamina != null && p.stamina < 8) || d < 3.2) {
      g.state = CHASE; g.aware = 1; g.alertTimer = 8; g.lastX = p.x; g.lastY = p.y; g.stalking = false; return false;
    }
    const want = 9;
    const l = d || 1, ux = (g.x - p.x) / l, uy = (g.y - p.y) / l;
    if (Math.abs(d - want) > 1.2) stepAway(g, w, d > want ? -ux : ux, d > want ? -uy : uy, (d > want ? 4.2 : 3.2) * (g.spdMul || 1) * dt);
    face(g, p.x, p.y, dt, 6);
    g.growlCd -= dt * 0.3;
    return true;
  }
  g.stalking = false;
  // sano y encima: recula enseñando los dientes (si le pegas, pelea)
  if (sees && d < 5 && !(g.hitT > 0) && g.state !== CHASE) {
    const l = d || 1;
    stepAway(g, w, (g.x - p.x) / l, (g.y - p.y) / l, 3.4 * (g.spdMul || 1) * dt);
    face(g, p.x, p.y, dt, 8); g.posture = 'warn';
    return true;
  }
  return false;
}

/** Sentidos según el perfil y lo que está haciendo. */
const hasBehP = (P, b) => P.beh.includes(b);

export function speciesPerc(g, game) {
  const P = profOf(g, game); if (!P) return { see: 1, hear: 1 };
  let see = P.see ?? 1, hear = P.hear ?? 1;
  const a = g.act;
  if (g.state !== CHASE) {
    if (a === 'rest') { see *= 0.75; hear *= 0.8; }
    else if (a === 'feed') {
      // con la cabeza gacha casi no mira; levanta la vista a ratos
      const up = Math.sin((game.time + (g.id || 0) * 1.7) * 0.9) > 0.55;
      see *= up ? 1 : 0.45; hear *= 0.75;
    } else if (a === 'hide') { see *= 0.8; }
  }
  // territorial: fuera de su territorio no le interesas (ni te vuelve a buscar
  // nada más rendirse); sólo los intrusos le hacen avisar y atacar
  if (P.beh.includes('territorial') && g.state !== CHASE && !hasBehP(P, 'depredador')) {
    const p = game.player, h = g.home || { x: g.spawnX, y: g.spawnY };
    if (p && Math.hypot(p.x - h.x, p.y - h.y) > (P.terrR || 10) * 1.4) { see = 0; hear = 0; }
  }
  if (P.blind) see = 0;
  return { see, hear };
}

/** Patrulla: a dónde ir (o quedarse) cuando está tranquila. null = la patrulla de siempre. */
export function speciesWander(g, game) {
  const S = specOf(g); if (!S) return null;
  const P = profOf(g, game);
  const h = g.home || { x: g.spawnX, y: g.spawnY };
  if (S.sessile) return { x: g.x, y: g.y, stop: true };
  // M6C: ir a comer a un cadáver (o esperar turno, si eres carroñero)
  const ew = game.eco?.wander(g); if (ew) return ew;
  // M6C (E2): el director de encuentros le ha dado un motivo para pasar cerca de ti
  const dg = game.encounters?.goal(g); if (dg) return dg;
  const at = (x, y, r) => Math.hypot(g.x - x, g.y - y) < r;
  const a = g.act;
  if (a === 'sleep' || a === 'rest' || a === 'hide') {
    if (at(h.x, h.y, a === 'hide' ? 1.2 : 2.2)) { g.posture = a === 'rest' ? 'rest' : g.posture; return { x: h.x, y: h.y, stop: true }; }
    return { x: h.x, y: h.y };
  }
  if (a === 'feed') {
    const fp = g.feedAt || h;
    if (at(fp.x, fp.y, g.feedAt ? 2.4 : 6)) { g.posture = 'feed'; return { x: fp.x, y: fp.y, stop: true }; }
    return { x: fp.x, y: fp.y };
  }
  if (a === 'guard') {
    const gp = g.guardPt || h;
    // ronda corta alrededor de lo que guarda, con paradas largas
    g.gT = (g.gT ?? 3) - 0.1;
    if (!g.gTo || at(g.gTo.x, g.gTo.y, 1.2)) {
      if (g.gT > 0) return { x: g.x, y: g.y, stop: true };
      g.gT = 40 + Math.random() * 60;
      const r = Math.min(4, (P.guardR || 6) * 0.5), an = Math.random() * Math.PI * 2;
      const tx = gp.x + Math.cos(an) * r, ty = gp.y + Math.sin(an) * r;
      g.gTo = game.world.circleBlocked(g.floor, tx, ty, g.rad + 0.2) ? { x: h.x, y: h.y } : { x: tx, y: ty };
    }
    return g.gTo;
  }
  // manada: los demás siguen al jefe
  if (g.pack && !g.leader) {
    const L = game.fauna?.leaderOf?.(g);
    if (L && L !== g && L.active && L.floor === g.floor) {
      const i = g.packIdx || 1, side = i % 2 ? 1 : -1, back = 1.6 + Math.ceil(i / 2) * 1.5;
      const fx = L.fx ?? 1, fy = L.fy ?? 0;
      const tx = L.x - fx * back - fy * side * 1.4 * Math.ceil(i / 2), ty = L.y - fy * back + fx * side * 1.4 * Math.ceil(i / 2);
      if (at(tx, ty, 1.4)) return { x: tx, y: ty, stop: L.act !== 'roam' };
      return { x: tx, y: ty };
    }
  }
  // solitario: si hay otra criatura cerca, se va
  if (P.beh.includes('solitario')) {
    for (const o of game.grievers) {
      if (o === g || !o.active || o.floor !== g.floor || (o.pack && o.pack === g.pack)) continue;
      if (Math.abs(o.x - g.x) < 10 && Math.abs(o.y - g.y) < 10 && Math.hypot(o.x - g.x, o.y - g.y) < 10) {
        const l = Math.hypot(g.x - o.x, g.y - o.y) || 1;
        return { x: g.x + (g.x - o.x) / l * 12, y: g.y + (g.y - o.y) / l * 12 };
      }
    }
  }
  return null;
}

/** Al cazar: los de la manada te rodean antes de atacar por turnos. */
export function speciesChase(g, game, p, d) {
  if (!g.pack || d < 2.4 || d > 16) return null;
  const P = profOf(g, game);
  if (!P?.beh?.includes('cazador_manada')) return null;
  const mates = game.fauna?.pack?.(g.pack); if (!mates || mates.length < 2) return null;
  const L = mates.find((m) => m.leader) || mates[0];
  if (g === L) return null;
  const i = Math.max(1, mates.indexOf(g)), n = mates.length;
  const a0 = Math.atan2(L.y - p.y, L.x - p.x), a = a0 + (i * 2 * Math.PI) / n;
  const r = 3.6;
  let tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
  if (game.world.circleBlocked(g.floor, tx, ty, g.rad)) return null;
  if (Math.hypot(tx - g.x, ty - g.y) < 1.3) return null;   // ya en su sitio: a por ti
  if (!g._surroundTold) { g._surroundTold = true; game.fauna?.onSurround?.(g); }
  return { x: tx, y: ty };
}

/** Qué ataque usa (o null). */
export function speciesAttack(g, nd, sees, game) {
  const S = specOf(g), P = profOf(g, game);
  const A = P?.atk; if (!A) return null;
  if (A.near && nd < (A.nearR || 2.2)) return A.near;
  if (A.far && A.farR && nd > A.farR[0] && nd < A.farR[1] && (sees || A.farSee === false) && !S.sessile) return A.far;
  return null;
}

/** Ajusta el daño de un golpe: sorpresa (dormida, comiendo) y estatua. */
export function speciesHit(g, dmg) {
  if (g.stone) { g.stoneHit = true; return dmg * 0.22; }
  if (g.state !== CHASE && (g.sleeping || g.act === 'feed' || g.act === 'rest')) return dmg * (g.sleeping ? 2 : 1.5);
  return dmg;
}
