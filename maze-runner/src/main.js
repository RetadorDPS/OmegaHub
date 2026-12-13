/* =============================================================
   Maze Runner Mobile — arranque
   ============================================================= */

import { Game } from './game.js';
import { UI } from './ui.js';

const game = new Game();
const ui = new UI(game);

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
