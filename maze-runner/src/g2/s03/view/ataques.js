/* G2 · S03 · La zona que enseña un aviso es la que el golpe va a tocar de verdad.
   El puente manda «windup» con el actor; la forma sale de los datos del ataque del juego (ATTACKS en src/entities.js), con las mismas
   cuentas que updateAttack: círculo de golpe delante del cuerpo, recorrido de la embestida, caída del salto… Sólo se lee; no decide nada.
   El Guardián (world/guardian.js) da su forma con `_shape` y su frente con `face`: se leen vivos, porque gira durante el 60 % del aviso, y así
   no importa en qué convenio llegue `yaw` en su evento. Otro evento que ya traiga `shape` se respeta tal cual. */
import { ATTACKS } from '../../../entities.js';

const CARA = .2;                       // el juego exige coseno > 0,2 respecto al frente
const ARCO = 2 * Math.acos(CARA);

/** @returns datos de forma para un ataque vivo `a` de la criatura `g`, o null si no se conoce */
export function formaDe(g, a = g?.atk) {
  const B = g?._brain; if (B) { const q = B.atk && B._shape?.(B.atk); return q ? { ...q, yaw: B.face - Math.PI / 2, kind: B.atk.kind } : null; }
  const K = a && ATTACKS[a.kind]; if (!K) return null;
  const s = g.V?.scale || 1, dx = a.dx || 0, dy = a.dy || 0, yaw = Math.atan2(dy, dx) - Math.PI / 2, r = (K.hitR || 1) * (a.kind === 'slam' ? 1 : Math.sqrt(s)), c = (K.reach || 0) * s, D = a.dist || 2;
  const b = { x: g.x, y: g.y, h: g.z || 0, yaw, kind: a.kind };
  if (K.ranged) return { ...b, shape: 'line', radius: D + .8, width: .7 };
  if (a.kind === 'leap') { const L = Math.min(K.dash * K.dur, D + .6) + c; return { ...b, shape: 'circle', x: g.x + dx * L, y: g.y + dy * L, radius: r }; }
  if (K.dash) return { ...b, shape: 'line', radius: K.dash * K.dur * .75 + c + r, width: 2 * r };
  if (K.aoe) return { ...b, shape: 'circle', x: g.x + dx * c, y: g.y + dy * c, radius: r };
  return { ...b, shape: 'fan', arc: ARCO, radius: c + r, polar: { c, r } };
}

/** hasta dónde llega el círculo de golpe (centro a c por delante, radio r) en la dirección que forma `an` con el frente */
export function hasta(P, an) { const q = P.r * P.r - (P.c * Math.sin(an)) ** 2; return q <= 0 ? 0 : Math.max(0, P.c * Math.cos(an) + Math.sqrt(q)); }

/** criatura viva del juego por id */
export const viva = (game, id) => (game?.grievers || []).find((g) => g.id === id);
