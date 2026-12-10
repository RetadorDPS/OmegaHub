/* =============================================================
   Maze Runner — Conjuntos de armadura (M6B-2 §8)

   Un conjunto = 5 piezas visibles (cabeza, torso, manos, piernas, pies)
   con modelo 3D propio (src/designs/{cascos,petos,guantes,pantalones,
   botas}.js). Las piezas se mezclan libremente: no hay bonificación por
   conjunto completo (cada pieza vale por sí misma).

   Los 5 de siempre (M6A) siguen igual; aquí se añaden 6. Sus piezas se
   registran en camp.ARMOR (igual que las de siempre) y salen:
     · en el botín, por su nivel y la etapa territorial (src/loot.js);
     · en la tienda de Mara (1–2) o la forja de Brann (3–4);
     · el del Custodio, sólo como recompensa del primer guardián
       (reward: no sale al azar ni en tiendas).
   red: reducción de daño por pieza (como camp.ARMOR); kg: peso, que
   decide la clase ligera/media/pesada (data/items.js weightClass).
   ============================================================= */

const SLOT = { head: 'casco', torso: 'peto', hands: 'guantes', legs: 'pantalon', feet: 'botas' };
const ICON = { head: '⛑', torso: '🦺', hands: '🧤', legs: '👖', feet: '🥾' };
// reducción por pieza según nivel (la de las piezas de siempre: cabeza 0,08–0,18, torso 0,1–0,34…)
const RED = {
  head: [0.08, 0.1, 0.13, 0.16, 0.18], torso: [0.1, 0.15, 0.22, 0.28, 0.34],
  hands: [0.03, 0.05, 0.06, 0.08, 0.09], legs: [0.05, 0.07, 0.09, 0.11, 0.13], feet: [0.03, 0.05, 0.06, 0.08, 0.09],
};

export const ARMOR_SETS = [
  // los cinco de la M6A (modelos de siempre)
  { id: 'saco', name: 'Improvisado de saco y chapa', tier: 1, legacy: true, look: 'Tela de saco, chapa y cuerda',
    pieces: { head: 'helmet', torso: 'peto_saco', hands: 'guantes_trapo', legs: 'pantalon_saco', feet: 'botas_saco' } },
  { id: 'cuero', name: 'Cuero cosido', tier: 2, legacy: true, look: 'Cuero hervido y costuras',
    pieces: { head: 'casco_cuero', torso: 'vest', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' } },
  { id: 'caparazon', name: 'Caparazón de Griever', tier: 3, legacy: true, look: 'Placas negras de quitina sobre cuero',
    pieces: { head: 'casco_griever', torso: 'plate', hands: 'guantes_caparazon', legs: 'pantalon_caparazon', feet: 'botas_griever' } },
  { id: 'brann', name: 'Forjado de Brann', tier: 4, legacy: true, look: 'Hierro forjado en el Área',
    pieces: { head: 'casco_brann', torso: 'alpha', hands: 'guantes_brann', legs: 'pantalon_brann', feet: 'botas_brann' } },
  { id: 'cruel', name: 'Égida de CRUEL', tier: 5, legacy: true, look: 'Paneles blancos de laboratorio',
    pieces: { head: 'casco_cruel', torso: 'peto_cruel', hands: 'guantes_cruel', legs: 'pantalon_cruel', feet: 'botas_cruel' } },
  // M6B-2: seis conjuntos nuevos
  { id: 'explorador', name: 'Explorador', tier: 2, look: 'Lona verde, cuero claro, gafas y bolsas', kg: [0.8, 1.6, 0.4, 1.0, 0.8],
    where: 'Alijos de callejón, restos de corredores y la tienda de Mara',
    names: { head: 'Capucha con gafas de explorador', torso: 'Chaquetón de explorador', hands: 'Mitones de explorador', legs: 'Calzas de lona', feet: 'Botas de marcha' },
    desc: 'Ropa de quien camina mucho y pelea poco: ligera, silenciosa y llena de bolsillos.' },
  { id: 'cazador', name: 'Cazador', tier: 2, look: 'Cuero oscuro, manto de piel, plumas y colmillos', kg: [0.7, 2.0, 0.5, 1.2, 1.0],
    where: 'Guaridas y criaturas de los bosques y pantanos',
    names: { head: 'Capucha de cazador', torso: 'Manto de cazador', hands: 'Guantes de rastreador', legs: 'Perneras de piel', feet: 'Botas de acecho' },
    desc: 'Cuero curtido con humo y un manto de piel: para esperar quieto donde nadie mira.' },
  { id: 'hueso', name: 'Hueso', tier: 3, look: 'Placas y cuernos de hueso sobre cuero', kg: [1.4, 3.0, 0.7, 1.6, 1.2],
    where: 'Guaridas de depredadores y cavernas',
    names: { head: 'Yelmo cornudo de hueso', torso: 'Coraza de costillas', hands: 'Garras de hueso', legs: 'Quijotes de hueso', feet: 'Botas de hueso' },
    desc: 'Lo que queda de las bestias grandes, cosido sobre cuero: asusta casi tanto como protege.' },
  { id: 'guerrero', name: 'Guerrero de acero', tier: 4, look: 'Acero pulido, tabardo rojo y penacho', kg: [1.8, 4.6, 0.9, 2.2, 1.6],
    where: 'Fortalezas, élites y la forja de Brann',
    names: { head: 'Yelmo con penacho', torso: 'Coraza de acero con tabardo', hands: 'Guanteletes de acero', legs: 'Escarcelas de acero', feet: 'Sabatones de acero' },
    desc: 'Acero de verdad, bruñido, con el tabardo rojo de quienes defendían el Área.' },
  { id: 'antiguo', name: 'Antiguo', tier: 4, look: 'Bronce grabado con pátina verde y cresta', kg: [1.6, 4.2, 0.8, 2.0, 1.5],
    where: 'Ruinas, torres y cámaras antiguas',
    names: { head: 'Yelmo de cresta antiguo', torso: 'Coraza antigua de bronce', hands: 'Manoplas antiguas', legs: 'Grebas antiguas', feet: 'Sandalias de bronce' },
    desc: 'Bronce verdoso de los que construyeron el Laberinto antes que CRUEL. Sigue encajando.' },
  { id: 'custodio', name: 'Custodio', tier: 5, reward: 'custodio', look: 'Acero negro, oro y runas encendidas', kg: [1.7, 4.0, 0.8, 2.0, 1.5],
    where: 'Sólo como recompensa del Custodio de la Cámara (primer guardián)',
    names: { head: 'Corona del Custodio', torso: 'Coraza del Custodio', hands: 'Guanteletes del Custodio', legs: 'Grebas del Custodio', feet: 'Sabatones del Custodio' },
    desc: 'La armadura del primer guardián. Las runas aún brillan cuando algo se acerca.' },
];

/** Piezas nuevas: id → { slot, name, icon, red, design, tier, desc, kg, set, reward? } */
export const SET_PIECES = {};
for (const S of ARMOR_SETS) {
  if (S.legacy) continue;
  S.pieces = {};
  Object.keys(SLOT).forEach((slot, i) => {
    const id = `${SLOT[slot]}_${S.id}`;
    S.pieces[slot] = id;
    SET_PIECES[id] = {
      slot, name: S.names[slot], icon: ICON[slot], red: RED[slot][S.tier - 1], design: id, tier: S.tier,
      desc: `${S.desc}`, kg: S.kg[i], set: S.id, ...(S.reward ? { reward: S.reward } : {}),
    };
  });
}
export const SET_BY_PIECE = {};
for (const S of ARMOR_SETS) for (const id of Object.values(S.pieces)) SET_BY_PIECE[id] = S.id;
