// Plan de puesta en escena, sin altas ni escrituras en partida. Las reservas
// (metros) son envolventes de giro y gálibos de arte, no hitboxes de combate.
import { champions, bosses } from '../art04/registro.js';
import { connectVisual } from './contratos.js';
const mini = [
  ['r02.s02', 2.2, 3.8, 'charge', 'cruz', 'Rehacer el pecho antes de conservar la cornamenta.'],
  ['r02.s08', 1.9, 1.8, 'lunge', 'garganta', 'Faltan inserciones de los miembros de arrastre.'],
  ['r01.s04', 1.4, 2.9, 'slam', 'nuca', 'Rehacer manos y cinturón escapular.'],
  ['r02.s06', 2.6, 4.2, 'leap', 'buche', 'Separar las tres cabezas en perfil.'],
  ['r02.s12', 2.1, 2.2, 'swipe', 'vientre', 'Hundimiento de la cresta en la piel.'],
  ['r02.s12', 2.2, 2.6, 'poison', 'metasoma', 'Reconstruido en 05. Falta radio de pinzas en giro.'],
  ['r01.s08', 2.2, 2.5, 'web', 'abdomen', 'Variante. Rediseñar articulaciones antes de habilitar.'],
  [null, 1.9, 2.3, 'charge', 'flanco', 'Variante. Transformar el uro en un suido de fundición.'],
  [null, 2.1, 4.3, 'leap', 'esternón', 'Variante. Falta envergadura en descenso sobre el hielo.'],
  [null, 1.5, 3.4, 'swipe', 'espalda', 'Descartar piezas flotantes del verdugo del desierto.'],
  ['r02.s09', 3.3, 2.6, 'spit', 'vela', 'Estudio. Falta soporte de la membrana.'],
  [null, 2.5, 1.7, 'charge', 'cola', 'Diferenciar patas portantes y cabeza perforadora.'],
];
const large = [
  [6.1, 'charge', 'Nhal custodia la primera captación. Probar colisiones de las raíces en el giro.'],
  [5.1, 'spore', 'Ossia colonizó la cisterna. Faltan apoyos sobre roca y detección de agua.'],
  [6.4, 'slam', 'Urd selló el campanario. Probar el arco del badajo contra los pilares.'],
  [6.1, 'lunge', 'Veyra habita la bóveda sin techo. Reservar altura para la entrada y el descenso.'],
];
export const staging = [
  ...mini.map(([sector, radius, height, attack, focus, note], i) => ({
    id: champions[i].id,
    sector,
    radius,
    height,
    attack,
    focus,
    note,
    loot: 'Fauna · alfa',
    approved: false,
  })),
  ...large.map(([height, attack, note], i) => ({
    id: bosses[i].id,
    cue: { phase: 'wind', src: 'art05/sonidos/' + ['nhal', 'ossia', 'urd', 'veyra'][i] + '.ogg' },
    chamber: 'a04.camara.0' + (i + 1),
    radius: bosses[i].visual05.clearance,
    height,
    attack,
    focus: bosses[i].visual05.node,
    note,
    loot: 'legado · pendiente de regla',
    approved: false,
  })),
];
// El controlador del juego conserva autoridad sobre el estado, la ventana
// vulnerable y las recompensas. Únicamente exponemos la posición animada.
export async function rehearse(id, arena, quality = 0) {
  const plan = staging.find((p) => p.id === id);
  const entry = bespoke(id);
  if (!plan || !entry) throw Error('Falta validar anclaje ' + id);
  if (!(arena?.radius >= plan.radius + 3 && arena.height >= plan.height && arena.chamber === plan.chamber))
    throw Error('Reserva de cámara y giro insuficiente');
  const v = await connectVisual(entry, quality);
  return {
    ...v,
    anchorWorld: (out) => v.socket.getWorldPosition(out),
    sample(state) {
      const phase = state.atk?.phase;
      v.update({
        ...state,
        pose: phase ? 'ataque' : state.speed > 3 ? 'carrera' : state.speed > 0.05 ? 'marcha' : 'reposo',
      });
    },
  };
}
function bespoke(id) {
  return [...bosses, ...champions].find((d) => d.id === id && d.visual05);
}
