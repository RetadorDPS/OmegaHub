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

import { registrarElite, registrarArma, acabado, vestidor, calidad, isElite, LOBO } from '../elite/equipo.js';
import { WEAPON_DEFS, ARMOR_KG } from './data/items.js';
import { ARMOR } from './camp.js';
import { ensureGear, makeInstance, equipNew } from './inventory.js';
import { WEAPON_GRIPS } from './data/grips.js';
import { metalEnv } from './matlib.js';
import { animateActor, pisarSuelo, treparPose, agacharseBajo } from './actor3d.js';
import { equipFromBag } from './inventory.js';
import { antesTripo, despuesTripo, calidadTripo } from './tripo01.js';

acabado((m, k) => { if (k.startsWith('f_')) metalEnv(m, m.metalness >= 0.4 ? 0.42 : 0.3); else if (m.metalness >= 0.4) metalEnv(m); });
registrarElite();

/* ---------------------------------------------------------- Lote B: armas forjadas
   Cinco armas modeladas en Blender (tools/elite/<file>.py → elite/<file>.glb y -m.glb),
   versiones originales inspiradas en las referencias del propietario (docs/m11/README.md).
   Nivel 5, categoría excepcional: salen como botín de las zonas profundas (peso 0,5 como
   cualquier excepcional), no se venden y no son recompensas fijas. Estadísticas dentro del
   rango de su familia y nivel (Filo del Custodio 62 · Hacha del verdugo 76): mejor acabado,
   no más ventaja. Durabilidad, aguante, ruido y movimientos son los de su familia. */
export const FORJADAS = [
  { id: 'hoja_abismo', file: 'abismo', name: 'Hoja del Abismo', family: 'espada_larga', weight: 1.7,
    stats: { dmg: 60, speed: 0.97, reach: 2.7 }, props: { stagger: 0.12, pen: 0.1 },
    grip: { family: 'blade1h', len: 0.94, balance: 0.24, weight: 0.42, socket: { tilt: 0.42 } },
    desc: 'Ancha y de doble filo, con el núcleo de esmalte azul abisal. Pesa más que una espada larga y lo nota quien la recibe.' },
  { id: 'hoja_azur', file: 'azur', name: 'Hoja de Azur', family: 'espada_larga', weight: 1.25,
    stats: { dmg: 52, speed: 1.14, reach: 2.8 }, props: { crit: 0.08 },
    grip: { family: 'blade1h', len: 1.0, balance: 0.22, weight: 0.34, socket: { tilt: 0.42 } },
    desc: 'Hoja larga de cristal azul tallado en facetas, con un rubí en la cruz. Ligera para su alcance; busca el hueco.' },
  { id: 'hacha_hierro_negro', file: 'hierro', name: 'Hacha de Hierro Negro', family: 'hacha_guerra', weight: 3.6,
    stats: { dmg: 80, speed: 0.7, reach: 2.9 }, props: { stagger: 0.2, pen: 0.15 },
    grip: { family: 'heavy2h', len: 1.2, balance: 0.82 },
    desc: 'Cabeza asimétrica de acero pavonado, cosida al asta con pletinas y remaches. Cada golpe es una decisión.' },
  { id: 'hacha_antiguos', file: 'turquesa', name: 'Hacha de los Antiguos', family: 'hacha_ligera', weight: 1.6,
    stats: { dmg: 56, speed: 0.96, reach: 2.5 }, props: { crit: 0.06, bleed: 0.12 },
    grip: { family: 'heavy1h', len: 0.96, balance: 0.68, weight: 0.5 },
    desc: 'Metal turquesa con glifos que nadie sabe leer y un orbe engastado en plata y cobre. Asta larga para un hacha de una mano.' },
  { id: 'colmillo_umbra', file: 'sombra', name: 'Colmillo de Umbra', family: 'machete', weight: 1.3,
    stats: { dmg: 50, speed: 1.18, reach: 2.45 }, props: { bleed: 0.25, back: 0.3 },
    grip: { family: 'blade1h', len: 0.88, balance: 0.3, weight: 0.4 },
    desc: 'Hoja oscura y curva, con el lomo dentado como una llama. Vendas turquesa donde la mano libre la sujeta.' },
];
for (const a of FORJADAS) {
  const { id, file, grip, ...def } = a;
  WEAPON_DEFS[id] ??= { cat: 'excepcional', tier: 5, price: 0, upg: 1, model: id, ...def, id };
  WEAPON_GRIPS[id] ??= grip;
  registrarArma(id, { file, kind: 'blade', pal: 'forja' });
}
/* ---------------------------------------------------------- Tripo 01 (Codex): Fragua y Marea
   Fragua: espada de Tripo (models/tripo01/Fragua.glb de Codex → models/tripo01/juego/Fragua*.glb: punta
   arriba, centrada en el puño, 3 900 / 1 950 triángulos). Marea: armadura completa con casco (su cuerpo
   con piel lo pone src/tripo01.js). M12: equipo real del juego (antes sólo en la partida de ensayo).
   Equipo inicial TEMPORAL de las partidas nuevas (darEquipoTripo); `reward: 'tripo'` las deja fuera del
   botín al azar y de las tiendas hasta que pasen al botín, recompensas y cofres. */
WEAPON_DEFS.fragua ??= {
  id: 'fragua', name: 'Fragua', family: 'espada_larga', cat: 'excepcional', tier: 5, weight: 1.8, price: 0, upg: 1,
  model: 'fragua', reward: 'tripo', stats: { dmg: 60, speed: 0.98, reach: 2.75 }, props: { stagger: 0.12 },
  desc: 'Hoja ancha de acero gastado con una ranura de sangre, puño de cuero cruzado y una cruz de hierro con brasas engastadas. Prueba de Tripo (Codex).',
};
WEAPON_GRIPS.fragua ??= { family: 'blade1h', len: 1.0, balance: 0.26, weight: 0.45, socket: { tilt: 0.42 } };
registrarArma('fragua', { file: 'Fragua', dir: 'models/tripo01/juego/', kind: 'blade', pal: 'propio' });
/* ---------------------------------------------------------- Tripo 02 (Codex, 88617fa): espada de brasa
   models/tripo02/espada-brasa.glb → models/tripo02/juego/espada-brasa(-m).glb (tools/tripo02/derivar.mjs:
   hoja +Y, filo +Z, centro del puño en el origen, 3 600 / 3 000 triángulos, mapas 512 / 256). Registro
   t2.arma.espada-brasa (src/tripo02.js). Fuera del botín y de las tiendas (`reward: 'tripo'`): armería
   de prueba y tienda de desarrollo. El modelo baja sólo al empuñarla o al ver su miniatura. */
WEAPON_DEFS.espada_brasa ??= {
  id: 'espada_brasa', name: 'Brasa', family: 'espada_larga', cat: 'excepcional', tier: 5, weight: 1.7, price: 0, upg: 1,
  model: 'espada_brasa', reward: 'tripo', stats: { dmg: 58, speed: 1.0, reach: 2.7 }, props: { stagger: 0.1 },
  desc: 'Hoja ennegrecida con una vena de brasa viva en el canal, guarda de cuernos dorados y pomo de púas. Prueba de Tripo 02 (Codex).',
};
// puño de 15 cm (más corto que Fragua): misma familia y equilibrio algo más adelantado
WEAPON_GRIPS.espada_brasa ??= { family: 'blade1h', len: 1.0, balance: 0.27, weight: 0.42, socket: { tilt: 0.42 } };
registrarArma('espada_brasa', { file: 'espada-brasa', dir: 'models/tripo02/juego/', kind: 'blade', pal: 'propio' });
/* ---------------------------------------------------------- Tripo 02 · M13-B.2: las 14 armas y escudos del lote
   models/tripo02/<archivo>.glb (Codex, 88617fa) → models/tripo02/juego/<archivo>(-m).glb con tools/m13b/armas.mjs
   (copias derivadas: los originales no se tocan). Cada una medida (tools/m13b/datos/armas.json) y llevada al
   marco del juego: hojas y hachas con la cabeza en +Y y el puño en el origen; lanzas a lo largo de −Z con el
   puño en el origen; arcos con las palas en Y, la cuerda en +Z y el puño en el origen; escudos con la cara en XY
   mirando a +Z. Largos reales (m) por arma; ~3 600 / ~2 000 triángulos y mapas de 512 / 256 px.
   `reward: 'tripo'`: fuera del botín al azar y de las tiendas normales (armería de prueba y tienda de desarrollo)
   hasta que el propietario decida dónde aparecen. Las estadísticas siguen la escala de su familia y nivel. */
const T2 = 'models/tripo02/juego/';
const MANDOBLE = WEAPON_GRIPS.mandoble_ruinas?.poses;
export const ARMAS_TRIPO02 = [
  { id: 'espada_acero', file: 'espada-acero', kind: 'blade', name: 'Acero de Vigilia', family: 'espada_larga', tier: 4, weight: 1.5,
    stats: { dmg: 54, speed: 1.02, reach: 2.65 }, props: { pen: 0.05 },
    grip: { family: 'blade1h', len: 1.05, balance: 0.25, weight: 0.4, socket: { tilt: 0.42 } },
    desc: 'Hoja recta de acero bruñido con cruz sobria y pomo de disco. Hecha para durar, no para lucirse.' },
  { id: 'espada_clara', file: 'espada-clara', kind: 'blade', name: 'Clara', family: 'espada_larga', tier: 4, weight: 1.4,
    stats: { dmg: 55, speed: 1.05, reach: 2.7 }, props: { crit: 0.04 },
    grip: { family: 'blade1h', len: 1.1, balance: 0.24, weight: 0.38, socket: { tilt: 0.42 } },
    desc: 'Hoja larga y clara, de filo fino y guarda ornamentada. Ligera para su largo: busca el hueco entre placas.' },
  { id: 'espada_marfil', file: 'espada-marfil', kind: 'blade', name: 'Mandoble de Marfil', family: 'espada_pesada', tier: 5, weight: 3.1,
    stats: { dmg: 67, speed: 0.8, reach: 2.9 }, props: { stagger: 0.12 },
    grip: { family: 'heavy2h', len: 1.3, balance: 0.4, off: { at: -0.2 }, ...(MANDOBLE ? { poses: MANDOBLE } : {}) },
    desc: 'Montante de hoja pálida con guarda de marfil tallado. A dos manos: barre, y cada golpe pesa.' },
  { id: 'hacha_gemela', file: 'hacha-doble', kind: 'blade', name: 'Hacha Gemela', family: 'hacha_guerra', tier: 4, weight: 3.2,
    stats: { dmg: 70, speed: 0.72, reach: 2.85 }, props: { stagger: 0.15 },
    grip: { family: 'heavy2h', len: 1.12, balance: 0.8 },
    desc: 'Dos medias lunas de hierro enfrentadas en un asta larga: corta a la ida y a la vuelta.' },
  { id: 'hacha_lava', file: 'hacha-lava', kind: 'blade', name: 'Hacha de Lava', family: 'hacha_guerra', tier: 5, weight: 3.4,
    stats: { dmg: 74, speed: 0.7, reach: 2.85 }, props: { burn: 0.12, stagger: 0.15 },
    grip: { family: 'heavy2h', len: 1.05, balance: 0.8 },
    desc: 'Cabeza de roca negra con vetas de magma que aún brillan. Lo que muerde, se quema.' },
  { id: 'hacha_ornada', file: 'hacha-ornada', kind: 'blade', name: 'Hacha Ornada', family: 'hacha_guerra', tier: 5, weight: 3.5,
    stats: { dmg: 76, speed: 0.69, reach: 2.9 }, props: { stagger: 0.18, pen: 0.1 },
    grip: { family: 'heavy2h', len: 1.15, balance: 0.82 },
    desc: 'Hacha de guerra con la hoja grabada y remates dorados. Pesa como una sentencia.' },
  { id: 'baston_vigia', file: 'baston', kind: 'blade', name: 'Bastón del Vigía', family: 'baston', tier: 4, weight: 1.6,
    stats: { dmg: 32, speed: 1.06, reach: 3.0 }, props: { stagger: 0.22 },
    grip: { family: 'staff', len: 1.75, balance: 0.45 },
    desc: 'Asta alta rematada con una cabeza labrada. Aparta, derriba y mantiene a raya.' },
  { id: 'lanza_hueso', file: 'lanza-hueso', kind: 'spear', name: 'Lanza de Hueso', family: 'lanza', tier: 3, cat: 'improvisada', weight: 1.9,
    stats: { dmg: 50, speed: 1.02, reach: 1.08 }, props: { bleed: 0.15 },
    grip: { family: 'polearm', len: 2.35, balance: 0.35 },
    desc: 'Asta larga con una punta de hueso tallado y atado. Abre heridas que no cierran.' },
  { id: 'lanza_ornada', file: 'lanza-ornada', kind: 'spear', name: 'Lanza Ornada', family: 'lanza', tier: 4, weight: 2.1,
    stats: { dmg: 56, speed: 1.0, reach: 1.1 }, props: { crit: 0.04 },
    grip: { family: 'polearm', len: 2.35, balance: 0.35 },
    desc: 'Moharra ancha de acero con virolas decoradas. Equilibrada para la estocada larga.' },
  { id: 'lanza_roja', file: 'lanza-roja', kind: 'spear', name: 'Lanza Roja', family: 'lanza', tier: 5, weight: 2.2,
    stats: { dmg: 61, speed: 0.98, reach: 1.12 }, props: { crit: 0.05, pen: 0.1 },
    grip: { family: 'polearm', len: 2.35, balance: 0.36 },
    desc: 'Asta lacada en rojo y punta de hoja larga. Atraviesa cuero y malla por igual.' },
  { id: 'arco_marfil', file: 'arco-de-marfil', kind: 'bow', cuerda: [[0, 0.7141, 0.3222], [0, -0.7141, 0.3069]], name: 'Arco de Marfil', family: 'arco', tier: 4, weight: 1.2,
    stats: { dmg: 58, drawTime: 0.8, range: 66 },
    grip: { family: 'bow', len: 1.45 },
    desc: 'Arco recurvo de palas pálidas y empuñadura forrada. Tensa rápido y suelta limpio.' },
  { id: 'arco_oscuro', file: 'arco-oscuro', kind: 'bow', cuerda: [[0, 0.7141, 0.3417], [0, -0.7141, 0.3423]], name: 'Arco Oscuro', family: 'arco_pesado', tier: 5, weight: 1.5,
    stats: { dmg: 68, drawTime: 1.0, range: 76 },
    grip: { family: 'bow', len: 1.45 },
    desc: 'Palas negras y nervadas, duras de tensar. Cada flecha llega lejos y entra hondo.' },
  { id: 'escudo_facetado', file: 'escudo-facetado', kind: 'shield', name: 'Escudo Facetado', family: 'escudo', tier: 4, weight: 2.8,
    stats: { block: 0.72, cost: 0.55 }, grip: { family: 'shield' },
    desc: 'Placas de acero en facetas que desvían el golpe en lugar de encajarlo.' },
  { id: 'escudo_punta', file: 'escudo-punta', kind: 'shield', name: 'Escudo de Punta', family: 'escudo', tier: 5, weight: 3.4,
    stats: { block: 0.78, cost: 0.5 }, grip: { family: 'shield' },
    desc: 'Escudo alargado acabado en punta, con umbo reforzado. Cubre del hombro a la rodilla.' },
];
for (const a of ARMAS_TRIPO02) {
  const { id, file, kind, grip, cuerda, ...def } = a;   // cuerda: puntas de la cuerda en reposo (arriba, abajo), medidas
  WEAPON_DEFS[id] ??= { cat: 'excepcional', price: 0, upg: 1, model: id, reward: 'tripo', tripo02: file, ...def, id };
  WEAPON_GRIPS[id] ??= grip;
  registrarArma(id, { file, dir: T2, kind, pal: 'propio', cuerda });
}
// Marea: cuerpo completo (casco, hombros, brazos, guanteletes, torso, cintura, rodillas, piernas y botas).
// Va en la ranura del torso y, mientras se lleva, deja libres las demás (full): protege como un conjunto.
ARMOR.marea ??= { slot: 'torso', name: 'Marea', icon: '🌊', red: 0.42, tier: 5, reward: 'tripo', full: true, tripo: 'Marea',
  desc: 'Armadura completa con casco de placas azul oscuro, ribetes de bronce y cota bajo las juntas. Cubre todo el cuerpo: mientras la llevas no hace falta (ni cabe) otra pieza. Prueba de Tripo (Codex).' };
ARMOR_KG.marea ??= 9.5;

/** M12: Fragua (en la mano) y Marea (en la mochila) para una partida nueva o, desde Ajustes → modo desarrollador, para una guardada. */
export function darEquipoTripo(game, { equipar = true } = {}) {
  const p = game.player;
  if (!p) return 0;
  const G = ensureGear(p);
  const tiene = (id) => G.bag.some((x) => x.def === id) || Object.values(G.on).some((x) => x?.def === id);
  let n = 0;
  for (const id of ['fragua', 'marea']) {
    if (tiene(id)) continue;
    const inst = makeInstance(p, id, { rar: 'epico', from: 'tripo', mode: game.difficulty });
    if (!inst) continue;
    delete inst.only;
    if (id === 'fragua' && equipar) { equipNew(game, inst); if (!p.weapons.includes('machete')) p.weapons.push('machete'); p.weapon = 'machete'; }
    else { G.bag.push(inst); G.ver = (G.ver || 0) + 1; }
    n++;
  }
  game.syncGear?.(true);
  return n;
}

// Velaria no tenía agarre propio (caía en el genérico de una mano): el de una espada larga
WEAPON_GRIPS.velaria ??= { family: 'blade1h', len: 0.95, balance: 0.25, weight: 0.38, socket: { tilt: 0.42 } };
// EXP-01 (arreglo): la Égida de Pleamar tampoco tenía agarre y caía en el de
// espada de una mano (gripFor → blade1h): se sujetaba como una hoja, no como escudo
WEAPON_GRIPS.egida_pleamar ??= { family: 'shield' };

/** Calidad de los modelos según el perfil gráfico (bajo → versión ligera -m.glb). */
export function calidadArsenal(profileName) { calidad(profileName !== 'bajo'); calidadTripo(profileName); }

/** Anima al protagonista con las piezas élite puestas (las demás las dibuja actor3d como siempre). */
export function animarConElite(g, p, t) {
  const v = (g.userData.vestir11 ??= vestidor(g, true));
  antesTripo(g);   // Tripo 01: deshace lo del fotograma anterior (pelvis y lo que se ocultó)
  const armor = p.armor || {};
  const base = v(armor);
  // los guanteletes cubren el antebrazo: los brazales (ranura de brazos) no se dibujan encima
  if (isElite(armor.hands) && base.arms) delete base.arms;
  p.armor = base;
  try { animateActor(g, p, t); } finally { p.armor = armor; }
  v.tapar();
  despuesTripo(g, p);   // Tripo 01: Mateo, Iria o Marea en lugar del explorador (sólo en la partida de ensayo)
  // M14 §4-§5: pies y manos siguen al tiempo del juego (el cuerpo se mueve con él); sin él, al reloj
  const tj = g.userData.tJuego, tPrev = g.userData._tPisa;
  const dtP = tj != null && g.userData._tJ != null ? Math.min(0.1, Math.max(0, tj - g.userData._tJ)) : Math.min(0.1, Math.max(0, t - (tPrev ?? t)));
  pisarSuelo(g, p, dtP);   // M14 §4: cada pie en su peldaño
  agacharseBajo(g, p, dtP);   // M14 §5: bajo un paso bajo, nada del cuerpo ni del equipo atraviesa el techo
  treparPose(g, p, dtP);   // M14 §5: manos y pies en asideros reales al trepar, colgarse y superar
  g.userData._tJ = tj;
  g.userData._tPisa = t;
}

/* ---------------------------------------------------------- armería de pruebas
   Sólo en la partida de ensayo (game._trialRun: nunca se guarda, no puntúa y no
   toca las ranuras ni la Pesadilla). Conjuntos completos de un toque. */
export const CONJUNTOS_PRUEBA = [
  { id: 'estuario', name: 'Estuario · Velaria · Égida', pieces: ['yelmo_pleamar', 'arnes_estuario', 'guanteletes_estuario', 'quijotes_estuario', 'escarpes_estuario', 'velaria', 'egida_pleamar'] },
  { id: 'lobo', name: 'Lobo Áureo', pieces: Object.values(LOBO) },
  // las cinco armas forjadas, de una en una (el conjunto del Estuario se queda puesto)
  ...FORJADAS.map((a) => ({ id: a.id, name: a.name, pieces: [a.id] })),
  { id: 'fragua', name: 'Fragua (Tripo)', pieces: ['fragua'] },
  { id: 'espada_brasa', name: 'Brasa (Tripo 02)', pieces: ['espada_brasa'] },
  // M13-B.2: las 14 del lote 02, de una en una (arcos, lanzas y escudos van a su propio hueco)
  ...ARMAS_TRIPO02.map((a) => ({ id: a.id, name: a.name + ' (Tripo 02)', pieces: [a.id] })),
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
