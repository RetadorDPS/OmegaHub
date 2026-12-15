/* =============================================================
   Maze Runner — Misión 11: el arsenal de alta gama en el juego original

   Trae al juego original las piezas hechas en Blender para Arte 10
   (elite/equipo.js): el conjunto del Estuario y el Yelmo de Pleamar de
   Codex, Velaria, la Égida de Pleamar y las armas del Lote B.

   · Se registran al importar este módulo, ANTES de cargar partidas: un
     ejemplar guardado de una pieza que no estuviera registrada se perdería.
   · Los modelos se cargan sólo cuando alguien lleva la pieza o se pide su
     miniatura (EXTERNOS.pending), nunca al arrancar.
   · Acabado del juego original: el metal refleja el entorno de la escena
     (matlib.metalEnv), como el resto de armas y armaduras.
   · Progresión: entran como piezas de nivel 5 (botín de las zonas más
     profundas, con su rareza y durabilidad). No se venden ni se regalan;
     para probarlas sin tocar las partidas está la partida de ensayo.
   ============================================================= */

import { registrarElite, acabado, vestidor, calidad, isElite } from '../elite/equipo.js';
import { metalEnv } from './matlib.js';
import { animateActor } from './actor3d.js';
import { equipFromBag } from './inventory.js';

acabado((m, k) => { if (k.startsWith('f_')) metalEnv(m, m.metalness >= 0.4 ? 0.42 : 0.3); else if (m.metalness >= 0.4) metalEnv(m); });
registrarElite();

/** Calidad de los modelos según el perfil gráfico (bajo → versión ligera -m.glb). */
export function calidadArsenal(profileName) { calidad(profileName !== 'bajo'); }

/** Anima al protagonista con las piezas élite puestas (las demás las dibuja actor3d como siempre). */
export function animarConElite(g, p, t) {
  const v = (g.userData.vestir11 ??= vestidor(g, true));
  const armor = p.armor || {};
  const base = v(armor);
  // los guanteletes cubren el antebrazo: los brazales (ranura de brazos) no se dibujan encima
  if (isElite(armor.hands) && base.arms) delete base.arms;
  p.armor = base;
  try { animateActor(g, p, t); } finally { p.armor = armor; }
  v.tapar();
}

/* ---------------------------------------------------------- armería de pruebas
   Sólo en la partida de ensayo (game._trialRun: nunca se guarda, no puntúa y no
   toca las ranuras ni la Pesadilla). Conjuntos completos de un toque. */
export const CONJUNTOS_PRUEBA = [
  { id: 'estuario', name: 'Estuario · Velaria · Égida', pieces: ['yelmo_pleamar', 'arnes_estuario', 'guanteletes_estuario', 'quijotes_estuario', 'escarpes_estuario', 'velaria', 'egida_pleamar'] },
];
/** Equipa de la mochila (ejemplares de ensayo) las piezas que falten de un conjunto. */
export function equiparConjunto(game, pieces) {
  const p = game.player, g = p?.gear;
  if (!g) return 0;
  let n = 0;
  for (const id of pieces) {
    if (Object.values(g.on).some((x) => x?.def === id)) continue;
    const i = g.bag.find((x) => x.def === id);
    if (i && equipFromBag(game, i.uid)) n++;
  }
  return n;
}
