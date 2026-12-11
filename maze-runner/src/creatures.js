/* =============================================================
   Misión 6C (E2, §4, §20, §21) — Cómo se pelea con cada familia.

   Encima de speciesHit (src/behaviors.js), sin tocar a los Grievers de
   siempre ni a la Región 1:
     · TIPO DE GOLPE: corte (hojas, hachas), contundente (puños, mazas,
       martillos, bastones), perfora (lanzas y flechas), fuego y sangrado
       (los efectos que duran). Cada familia los encaja distinto.
     · PUNTO DÉBIL: por detrás, de costado, mientras se lanza, aturdida…
       Lo dice el diario cuando ya la conoces y avisa la primera vez.
     · HERIDAS: por debajo de la mitad de la vida cada familia reacciona a
       su manera (cojea, se enfurece, huye, se hincha, se enrosca, se
       agrieta). Se ve (postura, sangre, rastro) y cambia la pelea.

   Todo se recalcula al despertar (scaleGriever deja spdMul y dmgMul
   limpios), así que nada de esto se guarda en la partida.
   ============================================================= */
import { FAMILIES, FAMILY_OF, WOUNDS } from './data/families.js';

/** Tipo de golpe según el juego de golpes del arma (src/combat.js MOVES). */
const MOVE_TYPE = {
  fists: 'contundente', machete: 'corte', daga: 'corte', espada: 'corte', pesada: 'corte', hacha: 'corte',
  maza: 'contundente', martillo: 'contundente', baston: 'contundente', spear: 'perfora',
};
export const HIT_TYPES = ['corte', 'contundente', 'perfora', 'fuego', 'sangrado'];
export const TYPE_NAME = { corte: 'cortes', contundente: 'golpes contundentes', perfora: 'perforación', fuego: 'fuego', sangrado: 'sangrado' };

export function hitTypeOfMoves(movesKey) { return MOVE_TYPE[movesKey] || 'corte'; }

/** Familia (datos) de una criatura con especie, o null. */
export function familyOf(g) { return g?.spec ? FAMILIES[FAMILY_OF[g.spec]] || null : null; }
export function familyKey(spec) { return FAMILY_OF[spec] || null; }

/** Multiplicador por tipo de golpe (1 si no hay familia o tipo). */
export function typeMul(g, type) {
  const F = familyOf(g);
  return F && type ? (F.dmg[type] ?? 1) : 1;
}

/** ¿El golpe desde (fx, fy) da en su punto débil ahora? */
export function weakHit(g, fx, fy, type) {
  const F = familyOf(g); if (!F) return false;
  const W = F.weak;
  if (W.when === 'ataque' && !(g.atk && (g.atk.phase === 'wind' || g.atk.phase === 'strike'))) return false;
  if (W.when === 'aturdida' && !(g.stun > 0 || g.curlT > 0 && type === 'contundente')) return false;
  if (W.when === 'herida' && !(g.hp < g.maxHp * 0.5)) return false;
  if (g.fx === undefined) return W.zone === 'cabeza' || W.zone === 'saco';
  const bx = fx - g.x, by = fy - g.y, bl = Math.hypot(bx, by) || 1;
  const c = (bx * g.fx + by * g.fy) / bl;   // 1 = de frente, -1 = por detrás
  switch (W.zone) {
    case 'espalda': return c < -0.25;
    case 'patas': return Math.abs(c) < 0.45;   // costado
    case 'vientre': return c > 0.2;            // lo enseña de frente (al lanzarse o tumbado)
    case 'saco': return c > -0.2 && type !== 'contundente';   // se pincha o se corta, no se aplasta
    default: return true;                      // 'cabeza': frágil, cualquier golpe limpio
  }
}

/**
 * Daño final de un golpe a una criatura con familia (lo llama speciesHit).
 * h = { type, fx, fy, player } · devuelve el daño y anota g.lastWeak.
 */
export function familyHit(g, dmg, h) {
  const F = familyOf(g); if (!F || !h) return dmg;
  g.lastWeak = false;
  const type = h.type || null;
  if (type === 'dot') return dmg;               // los efectos que duran ya llegan calculados
  dmg *= typeMul(g, type);
  if (g.curlT > 0) dmg *= type === 'contundente' ? 1.1 : 0.45;   // enroscado: sólo lo abren los golpes contundentes
  if (g.wound === 'grietas') dmg *= 1.2;
  if (h.fx != null && weakHit(g, h.fx, h.fy, type)) { dmg *= F.weak.mul; g.lastWeak = true; }
  return dmg;
}

/** Daño por segundo de quemaduras y sangrado según la familia (src/entities.js). */
export function dotDamage(g, burn, bleed) {
  return (burn ? 4 * typeMul(g, 'fuego') : 0) + (bleed ? 2 * typeMul(g, 'sangrado') : 0);
}

/** Tras un golpe que no la mata: ¿acaba de quedar malherida? Aplica su reacción. */
export function afterHit(g, game, fromX, fromY) {
  const F = familyOf(g); if (!F || g.dead) return null;
  if (g.wound || g.hp > g.maxHp * 0.5) return null;
  const key = F.wound, Wd = WOUNDS[key]; if (!Wd) return null;
  g.wound = key;
  g.spdMul = (g.spdMul || 1) * (Wd.spd || 1);
  if (Wd.dmg) { g.dmgMul = (g.dmgMul || 1) * Wd.dmg; g.enraged = true; }
  if (Wd.curl) { g.curlT = 2.6; g.atk = null; }
  if (Wd.flee && game?.eco) game.eco.flee(g, { x: fromX, y: fromY }, 6);
  if (Wd.burst) g.burstT = game.time + 1.6;     // se hincha: revienta en un momento (aléjate)
  const p = game?.player;
  if (p && g.floor === p.floor && Math.hypot(g.x - p.x, g.y - p.y) < 24) {
    game.eco?.know?.(g.spec, 'wound');
    if (!(game._woundMsg?.[key])) {
      (game._woundMsg || (game._woundMsg = {}))[key] = 1;
      const txt = { cojea: '🩸 Malherida: cojea y deja un rastro de sangre.', furia: '😤 ¡Herido, se enfurece! Pega más fuerte: esquiva su carga.', huye_agua: '🐊 Malherido, huye a buscar el agua.', revienta: '🫧 ¡Se hincha! Va a reventar: apártate.', enrosca: '🐚 Se enrosca: los cortes resbalan; un golpe contundente lo abre.', grietas: '🪨 Se agrieta: cada golpe le hace más daño, pero va más lento.' }[key];
      if (txt) game.toast?.(txt, 2.4);
    }
  }
  return key;
}

/** Cada paso (behaviors.speciesPre): enroscado quieto, saco que revienta. */
export function creaturePre(g, dt, game) {
  if (g.curlT > 0) {
    g.curlT -= dt; g.atk = null; g.posture = 'curl';
    return true;
  }
  if (g.burstT && game.time >= g.burstT) {
    g.burstT = 0;
    burst(g, game);
  }
  return false;
}

/** El saco revienta: nube que intoxica a quien esté cerca (también a las criaturas). */
export function burst(g, game) {
  const p = game.player, R = 2.8;
  game.audio?.splat?.(g.x, g.y);
  game.combat?.sparkBurst?.(g.x, g.y, 0.8, g.floor, 18, 0x9ad060);
  if (p && p.floor === g.floor && p.health > 0 && Math.hypot(p.x - g.x, p.y - g.y) < R && !game.combat?.invulnerable) {
    game.damagePlayer?.(6 * (g.dmgMul || 1), p.x - g.x, p.y - g.y, 0.3, { x: g.x, y: g.y });
    p.acidT = Math.max(p.acidT || 0, 2.2);
    game.toast?.('🫧 ¡Revienta! Te salpica algo que quema', 1.6);
  }
  g.hp = Math.max(1, g.hp * 0.6);   // pierde lo que llevaba dentro
}

/** Texto del diario: cómo pelear con ella (sólo lo que ya sabes). */
export function fightNotes(spec, know = {}) {
  const k = familyKey(spec), F = FAMILIES[k]; if (!F) return [];
  const out = [`Familia: ${F.name}. ${F.desc}`];
  const best = HIT_TYPES.filter((t) => (F.dmg[t] ?? 1) >= 1.25).map((t) => TYPE_NAME[t]);
  const worst = HIT_TYPES.filter((t) => (F.dmg[t] ?? 1) <= 0.8).map((t) => TYPE_NAME[t]);
  if (best.length) out.push(`Le hacen más daño: ${best.join(', ')}.`);
  if (worst.length) out.push(`Aguanta bien: ${worst.join(', ')}.`);
  if (know.weak) out.push(`Punto débil: ${F.weak.text}.`);
  if (know.wound) out.push(`Malherida: ${WOUNDS[F.wound]?.text || ''}.`);
  return out;
}

/* ---------------------------------------------------------- M6C (E2, §16): alfas */

/** Hace excepcional a una criatura (al nacer y al despertar, después de scaleGriever). */
export function applyAlpha(g, A) {
  if (!A) return;
  g.alpha = { name: A.name };
  g.maxHp = g.hp = Math.round(g.maxHp * 2.4);
  g.dmgMul = (g.dmgMul || 1) * 1.3; g.spdMul = (g.spdMul || 1) * 1.06; g.senseMul = (g.senseMul || 1) * 1.15;
  g.xpVal = Math.round((g.xpVal || 10) * 3); g.resil = (g.resil || 1) * 1.5;
}

/** Nombre a mostrar: «Lobo de corteza alfa · Corteza Vieja». */
export function alphaTitle(g, S) { return g.alpha ? `${S?.name || 'Criatura'} alfa · ${g.alpha.name}` : (S?.name || ''); }
