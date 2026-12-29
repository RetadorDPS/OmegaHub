/* G2 · S03 · Acciones de los mandos → entrada del juego (src/input.js), para quien integra: emitAction: (a) => aplicaAccion(game.input, a)
   Usa las mismas pulsaciones que los botones de siempre, así que consumo, daño, bloqueo del arco y cancelación son los del juego. Con la cámara diagonal
   Input ya se lee respecto a la pantalla (S03Bridge.preUpdate): aquí NO se gira nada, y así la dirección se transforma una sola vez. */
import { gaitFromPush } from '../../../locomotion.js';

/** pulsaciones que puede pedir la bandeja «Más» (las mismas de los accesos rápidos de siempre) */
const RAPIDO = /^rapido:(useMed|useFood|useBat|weaponNext|crouch|stone|lamp|flash|flare|chalk|arrowNext)$/;

export function aplicaAccion(inp, a) {
  if (!inp || !a) return; const fin = a.phase === 'end' || a.phase === 'cancel';
  if (a.id === 'move') {
    if (a.phase === 'start') { inp.stickId = 'g2'; return; } if (inp.stickId !== 'g2') return;
    if (fin) { inp.stickId = null; inp.moveX = inp.moveY = inp.stickPush = 0; inp.stickZone = 0; return; }
    const m = Math.hypot(a.x, a.y); inp.stickPush = m >= .97 ? 1.2 * (inp.stickSens || 1) : m * (inp.stickSens || 1); inp.stickZone = gaitFromPush(inp.stickPush, inp.stickZone || 0); if (!inp.stickZone || m < 1e-3) inp.moveX = inp.moveY = 0; else { inp.moveX = a.x / m; inp.moveY = -a.y / m; } return;
  }
  if (!inp.enabled && !fin) return;
  if (a.id === 'attack') { if (a.phase === 'start') { inp.press.attack = true; inp._hold('g2', true); } else if (fin) { if (a.phase === 'cancel') inp.press.cancelAim = true; inp._hold('g2', false); } } else if (a.id === 'dodge') { if (a.phase === 'start') { inp.press.dodge = true; inp._dodgeSrc.add('g2'); inp.dodgeHeld = true; } else if (fin) { inp._dodgeSrc.delete('g2'); inp.dodgeHeld = inp._dodgeSrc.size > 0; } } else if (a.id === 'interact') { if (a.phase === 'start') inp.press.use = true; } else if (a.id === 'jump') { if (a.phase === 'start') inp.press.jump = true; } else if (a.phase === 'end') { if (a.id === 'bag' || a.id === 'lamp') inp.press[a.id] = true; else if (a.id === 'rapido:map') inp.onToggleMap?.(); else if (RAPIDO.test(a.id)) inp.press[a.id.slice(7)] = true; else if (/^skill[1-3]$/.test(a.id)) inp.press['skill' + (a.id.slice(5) - 1)] = true; }
}
