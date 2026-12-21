/* =============================================================
   Maze Runner Mobile — arranque
   ============================================================= */

import { Game } from './game.js';
import { UI } from './ui.js';
import { precargarTripo } from './tripo01.js';

const game = new Game();
const ui = new UI(game);
// M14 §8: el cuerpo del último personaje elegido se pide ya en el título (ligero, ~430 kB): al empezar o
// continuar la partida está listo y no hay que esperar a nadie
setTimeout(() => { let pj = null; try { pj = localStorage.getItem('mazerunner.personaje'); } catch { /* sin almacenamiento */ } precargarTripo(pj); }, 1500);

// utilidades de depuración
window.__maze = { game, ui };
if (new URLSearchParams(location.search).get('diagnostico05') === '1') import('./diagnostico05.js').then(m => m.attach(game)).catch(console.warn);

// herramientas de desarrollo: solo con ?dev=1 (no se descargan en una partida normal)
try {
  if (new URLSearchParams(location.search).get('dev') === '1') {
    import('./devtools.js').then((m) => { window.__maze.dev = m.installDevTools(game); }).catch((e) => console.warn('devtools', e));
  }
} catch { /* sin location */ }

// URG E2: Santuario de Irión (sector 1), integrado en la partida individual
import { installGate } from './sanctuary/gate.js';
installGate(game, ui);
