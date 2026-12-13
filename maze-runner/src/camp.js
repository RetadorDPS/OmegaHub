/* =============================================================
   Maze Runner Mobile — Los Primeros: el campamento de la fogata (v13)

   Cuatro supervivientes del primer grupo que subió en la Caja, hace
   tantos inviernos que dejaron de contarlos. Llegaron a la salida con
   los tres códigos… y la puerta no se abrió para ellos: CRUEL los marcó
   como DESCARTADOS (lo llevan tatuado en la nuca). No pueden salir.
   Se quedaron en El Área para ayudar a los que llegan después: si un
   corredor escapa, quizá alguien vuelva a por ellos.

   · De día cada uno trabaja en su puesto y comercia (moneda: piezas ⚙,
     chatarra que se arranca a los Grievers o se encuentra en el Laberinto).
   · Al caer la tarde se reúnen en la fogata a beber licor de raíz y
     charlar (bocadillos de texto en 3D, conversaciones entre ellos que
     cambian con lo que has hecho).
   · Cada día que hablas con uno te cuenta un capítulo más de su historia.
   · Cada mañana la Caja sube con provisiones y reponen sus puestos.

   Sin three.js: sólo datos y lógica (también va en el archivo único).
   ============================================================= */

import { WEAPON_DEFS, FAMILIES } from './data/items.js';
import { repairCost, repairAll, equipNew, makeInstance, slotOf } from './inventory.js';
import { armorReduction as gcArmorReduction } from './gearcalc.js';
import { armorMul, canApply, applyVariant, variantTag } from './variants.js';
import { dispatch, tickDelivery, ports } from './suministros06.js';
import { FL } from './world.js';
import { MATS, matsText } from './explore.js';
import { makeRng } from './rng.js';
import { HELMETS, CHESTS, SWORDS, BOWS, ARROWS, GLOVE_DATA, PANTS_DATA, BOOT_DATA } from './gearstats.js';
import { SET_PIECES } from './data/armorsets.js';

export const COIN = '⚙';

/** Armaduras: ranura, reducción de daño y aspecto (ver gear3d.js). */
export const ARMOR = {
  bracers: { slot: 'arms', name: 'Brazales de cuero', icon: '🧤', red: 0.08 },
  // cabeza (modelos de src/designs/cascos.js)
  helmet: { slot: 'head', name: HELMETS.casco_olla.name, icon: '⛑', red: 0.08, design: 'casco_olla' },
  casco_cuero: { slot: 'head', name: HELMETS.casco_cuero.name, icon: '🪖', red: 0.1, design: 'casco_cuero' },
  casco_griever: { slot: 'head', name: HELMETS.casco_griever.name, icon: '🦂', red: 0.13, design: 'casco_griever' },
  casco_brann: { slot: 'head', name: HELMETS.casco_brann.name, icon: '⚒', red: 0.16, design: 'casco_brann' },
  casco_cruel: { slot: 'head', name: HELMETS.casco_cruel.name, icon: '🥽', red: 0.18, design: 'casco_cruel' },
  // torso (modelos de src/designs/petos.js)
  peto_saco: { slot: 'torso', name: CHESTS.peto_saco.name, icon: '🧥', red: 0.1, design: 'peto_saco' },
  vest: { slot: 'torso', name: CHESTS.peto_cuero.name, icon: '🦺', red: 0.15, design: 'peto_cuero' },
  plate: { slot: 'torso', name: CHESTS.peto_caparazon.name, icon: '🛡', red: 0.3, design: 'peto_caparazon' },
  peto_cruel: { slot: 'torso', name: CHESTS.peto_cruel.name, icon: '🦾', red: 0.34, design: 'peto_cruel' },
  alpha: { slot: 'torso', name: 'Peto del Acorazado', icon: '⚜', red: 0.4, design: 'peto_brann' },
  // URG E2: recompensa del Santuario de Irión (modelo de Codex, src/sanctuary/art.js)
  manto_irion: { slot: 'torso', name: 'Manto de Irión', icon: '◈', red: 0.26, design: 'manto_irion', tier: 4, reward: 'irion', desc: 'Hombreras ceremoniales del guardián del Sol Sumergido. Ligeras como tela, duras como el bronce.' },
};
// manos, piernas y pies (modelos de src/designs/guantes|pantalones|botas.js)
const GEAR_SLOTS = [['hands', GLOVE_DATA, '🧤', [0.03, 0.05, 0.06, 0.08, 0.09]], ['legs', PANTS_DATA, '👖', [0.05, 0.07, 0.09, 0.11, 0.13]], ['feet', BOOT_DATA, '🥾', [0.03, 0.05, 0.06, 0.08, 0.09]]];
for (const [slot, list, icon, reds] of GEAR_SLOTS) for (const d of list) ARMOR[d.id] = { slot, name: d.name, icon, red: reds[d.tier - 1], design: d.id, tier: d.tier, desc: d.desc };
// M6B-2: los seis conjuntos nuevos (src/data/armorsets.js), con modelo propio en src/designs/*
for (const [id, d] of Object.entries(SET_PIECES)) ARMOR[id] = { slot: d.slot, name: d.name, icon: d.icon, red: d.red, design: d.design, tier: d.tier, desc: d.desc, set: d.set, ...(d.reward ? { reward: d.reward } : {}) };
export const ARMOR_SLOTS = { head: 'Cabeza', torso: 'Torso', arms: 'Brazos', hands: 'Manos', legs: 'Piernas', feet: 'Pies' };
/** Artículos de la tienda para ropa de un nivel: Mara cose (1-2), Brann forja (3-4). */
function gearShop(tiers) {
  const PRICE = [10, 20, 40, 70, 110], NEED = [0, 0, 1, 3, 5];
  const out = [];
  for (const [, list] of GEAR_SLOTS) for (const d of list) if (tiers.includes(d.tier)) {
    const a = ARMOR[d.id];
    out.push({ id: d.id, name: d.name, icon: a.icon, price: PRICE[d.tier - 1], need: NEED[d.tier - 1], desc: `${d.desc} −${Math.round(a.red * 100)} % de daño.`, stock: 1 });
  }
  // M6B-2: Mara cose el conjunto de explorador; Brann forja el de guerrero (los demás, sólo en el Laberinto)
  for (const [id, d] of Object.entries(SET_PIECES)) {
    if (!tiers.includes(d.tier) || !(d.set === 'explorador' || d.set === 'guerrero')) continue;
    out.push({ id, name: d.name, icon: d.icon, price: Math.round(PRICE[d.tier - 1] * 1.25), need: NEED[d.tier - 1], desc: `${d.desc} −${Math.round(d.red * 100)} % de daño.`, stock: 1 });
  }
  return out;
}

/** Reducción total de daño de lo que lleva puesto (tope 70 %).
    M6A: el cálculo vive en src/gearcalc.js (rareza, afijos, desgaste). */
export function armorReduction(p) { return gcArmorReduction(p); }

/* ---------------------------------------------------------- los personajes */

export const VENDORS = [
  {
    id: 'silas', name: 'Silas', title: 'El Viejo · Armero', face: '🤠', color: '#d9a35b',
    look: {
      shirt: 0x9a8a6c, pants: 0x4a3d30, skin: 0xa8806a, hair: 0xd6d2c8, hairStyle: 'long',
      beard: 'full', beardColor: 0xe0ddd5, hat: 'cowboy', coat: 'duster', scarf: 0x8e2a1c,
      longSleeves: true, stoop: 0.16, build: [0.95, 0.99], age: 0.9, prop: 'whittle',
    },
    seat: 0, stallAngle: 0.55,
    greet: [
      'Mira lo que ha escupido la Caja. Siéntate, forastero, que aquí nadie muerde. Salvo ellos.',
      'Sigues vivo. Bien. Los muertos no pagan y los vivos a veces sí.',
      'El acero no pregunta de dónde vienes. Sólo si lo vas a cuidar.',
      'Otra mañana. Mis rodillas lo notan antes que el sol.',
    ],
    story: [
      'Llegué el primero. La Caja me dejó aquí cuando esto era hierba y silencio. Ni chozas, ni musgo en los muros. Sólo yo y un cuchillo.',
      'Éramos cuarenta. Le pusimos nombre a cada pasillo, como en mi tierra se le ponía nombre a los ríos. Hoy quedamos cuatro.',
      'Llegamos a la salida, ¿sabes? Hace muchos inviernos. Con los tres códigos. La puerta nos miró… y se quedó cerrada.',
      'Silas se aparta el pañuelo del cuello. Tatuado en la piel: «SUJETO A-1 · DESCARTADO». «Para ellos somos un experimento terminado».',
      'Si sales… no vuelvas por nosotros. Pero cuéntale al mundo que aquí hubo un viejo que nunca dejó de afilar cuchillos.',
    ],
    idle: ['El acero bueno canta.', 'Hmf.', 'Cuida esa hoja, chico.', 'Ya no hacen flechas como antes. Antes, las hacía yo.'],
  },
  {
    id: 'mara', name: 'Mara', title: 'La Doctora', face: '👩‍⚕️', color: '#e07a6e',
    look: {
      shirt: 0xd8d0c0, pants: 0x3f4650, skin: 0xc49a80, hair: 0x5a3a24, hairStyle: 'bun',
      female: true, glasses: true, coat: 'labcoat', bag: 'satchel', build: [0.9, 0.95], prop: 'mortar',
    },
    seat: 1, stallAngle: 1.85,
    greet: [
      'Primera regla del Área: si sangras, vienes a mí. Segunda regla: no sangres.',
      'Déjame ver esos cortes… No pongas esa cara, he cosido cosas peores.',
      'Has vuelto entero. Eso me ahorra hilo.',
      'Bebe agua. Come algo. Y luego, si quieres, hablamos.',
    ],
    story: [
      'Aquí nadie estudió medicina. Aprendí cosiendo a los que volvían. Y enterrando a los que no.',
      'El aguijón de un Griever no sólo mata. Te devuelve recuerdos que no son tuyos. Vi a un chico gritar nombres de una ciudad que no existe.',
      'Fui la tercera en subir. Llegué con una bata blanca puesta. ¿Entiendes lo que significa? Yo trabajaba para ellos antes de olvidarlo.',
      'Cuando la salida no se abrió, Brann golpeó la puerta hasta romperse la mano. Se la entablillé allí mismo, llorando los dos.',
      'Sal de aquí. Y si encuentras a alguien con bata blanca al otro lado… pregúntale si se acuerda de Mara.',
    ],
    idle: ['Respira hondo.', '¿Te duele? Bien, sigues vivo.', 'Me faltan vendas. Siempre faltan vendas.', 'No toques eso, está esterilizado. Más o menos.'],
  },
  {
    id: 'brann', name: 'Brann', title: 'El Yunque · Herrero', face: '🧔‍♂️', color: '#c98a4a',
    look: {
      shirt: 0x5b4e42, pants: 0x3a332c, skin: 0x8f6448, hair: 0x1c1712, hairStyle: 'bald',
      beard: 'full', beardColor: 0x1e1712, coat: 'apron', bareArms: true, build: [1.16, 1.06], prop: 'hammer',
      wraps: true,
    },
    seat: 2, stallAngle: 3.4,
    greet: [
      '*ríe con un vozarrón* ¡Pequeño! Todos lo sois al llegar. Ven, que te tomo medidas.',
      'Cuero de la Caja, placas de Griever y paciencia. Con eso te hago volver vivo.',
      'Tráeme caparazón y te devuelvo una muralla.',
      'El fuego está bueno hoy. Buen día para forjar.',
    ],
    story: [
      'Yo forjo lo que el Laberinto nos quita. El cuero llega en la Caja; las placas… se las arranco a ellos.',
      'Mi hermano Edda era corredor. El mejor. Una noche no volvió. Por eso hago armaduras: para que tú sí vuelvas.',
      'El caparazón de un Griever aguanta un hachazo. Lo descubrí arrancando uno con las manos. No me preguntes cómo.',
      'La puerta de salida… la golpeé hasta que me crujieron los huesos. No se abrió. Mara dice que fue un milagro no perder la mano.',
      'Si ves a Edda ahí fuera… no. Olvídalo. Ponte la armadura y corre.',
    ],
    idle: ['*clang* *clang*', '¡Ja!', 'Más fuelle…', 'Esa placa aún respira. Mal asunto.'],
  },
  {
    id: 'teo', name: 'Teo', title: 'El Cartógrafo · Encargos', face: '🧭', color: '#f2c14e',
    look: {
      shirt: 0xc9a46a, pants: 0x6e6a60, skin: 0x9a7a62, hair: 0x3a3028, hairStyle: 'short',
      hat: 'bandana', hatColor: 0x2f5a6a, beard: 'stubble', beardColor: 0x3a3028, coat: 'vest', bag: 'mapcase', prop: 'map',
    },
    seat: 3, stallAngle: 5.0,
    greet: [
      '¿Tú eres el nuevo? Respira. Todos salimos de la Caja igual de perdidos.',
      'Otra mañana, otro mapa. Me alegra verte entero, corredor.',
      'Sobreviviste a la noche. Eso ya te hace distinto a la mitad de los que conocí.',
      'Las puertas se abrieron. El Laberinto ha cambiado mientras dormías.',
    ],
    story: [
      'Llevo años dibujando este sitio. Cada noche los muros se mueven y mis mapas mueren. Así que dibujo otra vez.',
      'Los sectores siguen un patrón. Ocho. Siempre ocho. Como si alguien contara con los dedos, sin los pulgares.',
      'Yo era el más joven de los Primeros. Silas me enseñó a leer las sombras para saber la hora. Aquí no hay relojes.',
      'La noche que la salida no se abrió quemé todos mis mapas. Al amanecer empecé otro. Es lo único que sé hacer.',
      'Tú tienes algo que nosotros no: tu marca no está tachada. Lo vi cuando subiste en la Caja. Para ellos eres válido. Úsalo.',
    ],
    idle: ['Hmm, el Sector 3 otra vez…', 'Norte, sur… ¿o al revés?', 'Esa sombra no estaba ayer.', 'Ocho sectores. Siempre ocho.'],
  },
];

/* ---------------------------------------------------------- tiendas */

// kind: what (qué hace al comprar). stock: unidades por día (-1 = sin límite)
/** M6A: armas nuevas del catálogo (data/items.js) con precio: Silas vende lo
    sencillo (nivel 1-2) y Brann lo forjado (nivel 3+). Llegan como ejemplar común. */
function arsenalShop(min, max) {
  return Object.values(WEAPON_DEFS).filter((d) => d.price > 0 && !d.legacy && d.tier >= min && d.tier <= max).map((d) => {
    const F = FAMILIES[d.family];
    const st = d.stats.block ? `Bloqueo ${Math.round(d.stats.block * 100)} %` : `Daño ${d.stats.dmg}`;
    return { id: d.id, arsenal: true, name: d.name, icon: F.slot === 'shield' ? '🛡' : F.slot === 'spear' ? '🔱' : d.family.startsWith('hacha') ? '🪓' : d.family === 'maza' || d.family === 'martillo' ? '🔨' : '🗡', price: d.price, need: d.tier >= 3 ? 1 : 0, desc: `${d.desc} ${F.name} · ${st}. ${F.desc}`, stock: 1 };
  });
}

export const SHOPS = {
  silas: [
    { id: 'bow', name: BOWS.arco_tallado.name, icon: '🏹', price: 25, desc: `${BOWS.arco_tallado.desc} Con 10 flechas. Mantén 🏹 para tensar.`, stock: 1 },
    { id: 'espada_chapa', name: SWORDS.espada_chapa.name, icon: '🔪', price: 12, desc: `${SWORDS.espada_chapa.desc} Rápida: daño ${SWORDS.espada_chapa.stats.dmg}.`, stock: 1 },
    { id: 'daga_corredor', name: SWORDS.daga_corredor.name, icon: '🗡', price: 14, desc: `${SWORDS.daga_corredor.desc} Muy rápida: daño ${SWORDS.daga_corredor.stats.dmg}.`, stock: 1 },
    { id: 'ammo_hueso', name: `${ARROWS.flecha_hueso.name} ×5`, icon: '🦴', price: 12, desc: ARROWS.flecha_hueso.desc, stock: 2 },
    { id: 'ammo_incendiaria', name: `${ARROWS.flecha_incendiaria.name} ×3`, icon: '🔥', price: 15, desc: ARROWS.flecha_incendiaria.desc, stock: 2 },
    { id: 'ammo_silbadora', name: `${ARROWS.flecha_silbadora.name} ×3`, icon: '🎐', price: 8, desc: ARROWS.flecha_silbadora.desc, stock: 2 },
    { id: 'ammo_aguijon', name: `${ARROWS.flecha_aguijon.name} ×3`, icon: '🦂', price: 14, need: 1, desc: ARROWS.flecha_aguijon.desc, stock: 2 },
    { id: 'arrows', name: 'Haz de 10 flechas', icon: '➶', price: 6, desc: 'Flechas rectas, plumas de cuervo de la Caja.', stock: -1 },
    { id: 'flares', name: 'Bengalas ×2', icon: '🔥', price: 8, desc: 'La luz roja confunde a los Grievers.', stock: 3 },
    { id: 'edge', name: 'Afilado del machete', icon: '🔪', price: 22, desc: '+30 % de daño con el machete. Para siempre.', stock: 1 },
    { id: 'tip', name: 'Punta de aguijón (lanza)', icon: '🔱', price: 30, desc: 'Punta arrancada a un Griever: +35 % de daño con la lanza.', stock: 1 },
    { id: 'bone', name: 'Puntas de hueso', icon: '🦴', price: 18, desc: 'Tus flechas atraviesan mejor el caparazón: +25 % de daño.', stock: 1 },
    ...arsenalShop(1, 2),
  ],
  mara: [
    { id: 'stitch', name: 'Que Mara te cosa', icon: '🩹', price: 6, desc: 'Te cura del todo, aquí mismo.', stock: -1 },
    { id: 'medkit', name: 'Botiquín', icon: '❤', price: 10, desc: '+40 de vida cuando lo uses (tecla 1).', stock: 3 },
    { id: 'food', name: 'Ración', icon: '🍖', price: 5, desc: 'Resistencia al máximo y +15 de vida.', stock: 4 },
    { id: 'serum', name: 'Suero contra el aguijón', icon: '💉', price: 20, desc: 'Los 3 próximos golpes de Griever te hacen la mitad de daño.', stock: 2 },
    { id: 'tonic', name: 'Tónico de raíz', icon: '🧪', price: 35, desc: 'Vida máxima +20. Sabe a tierra mojada.', stock: 1 },
    ...gearShop([1, 2]),
  ],
  brann: [
    { id: 'bracers', name: 'Brazales de cuero', icon: '🧤', price: 18, desc: 'Cuero doble con correas. −8 % de daño. Se ven en tus brazos.', stock: 1 },
    { id: 'helmet', name: HELMETS.casco_olla.name, icon: '⛑', price: 16, desc: `${HELMETS.casco_olla.desc} −8 % de daño.`, stock: 1 },
    { id: 'casco_cuero', name: HELMETS.casco_cuero.name, icon: '🪖', price: 28, desc: `${HELMETS.casco_cuero.desc} −10 % de daño.`, stock: 1 },
    { id: 'peto_saco', name: CHESTS.peto_saco.name, icon: '🧥', price: 14, desc: `${CHESTS.peto_saco.desc} −10 % de daño.`, stock: 1 },
    { id: 'vest', name: CHESTS.peto_cuero.name, icon: '🦺', price: 26, desc: `${CHESTS.peto_cuero.desc} −15 % de daño.`, stock: 1 },
    { id: 'plate', name: CHESTS.peto_caparazon.name, icon: '🛡', price: 60, desc: `${CHESTS.peto_caparazon.desc} −30 % de daño. Brann sólo la forja si has abatido a un Griever.`, stock: 1 },
    { id: 'casco_griever', name: HELMETS.casco_griever.name, icon: '🦂', price: 48, desc: `${HELMETS.casco_griever.desc} −13 % de daño. Necesita placas: abate un Griever.`, stock: 1 },
    { id: 'casco_brann', name: HELMETS.casco_brann.name, icon: '⚒', price: 80, desc: `${HELMETS.casco_brann.desc} −16 % de daño. Lo forja para quien ya ha abatido a tres.`, stock: 1 },
    { id: 'espada_aguijon', name: SWORDS.espada_aguijon.name, icon: '🗡', price: 65, desc: `${SWORDS.espada_aguijon.desc} Daño ${SWORDS.espada_aguijon.stats.dmg}.`, stock: 1 },
    ...gearShop([3, 4]),
    { id: 'arco_tendon', name: BOWS.arco_tendon.name, icon: '🏹', price: 55, need: 1, desc: `${BOWS.arco_tendon.desc} Daño ${BOWS.arco_tendon.stats.dmg}, alcance ${BOWS.arco_tendon.stats.range}.`, stock: 1 },
    { id: 'arco_brann', name: BOWS.arco_brann.name, icon: '🏹', price: 95, need: 3, desc: `${BOWS.arco_brann.desc} Daño ${BOWS.arco_brann.stats.dmg}, alcance ${BOWS.arco_brann.stats.range}.`, stock: 1 },
    { id: 'espada_brann', name: SWORDS.espada_brann.name, icon: '⚔', price: 110, desc: `${SWORDS.espada_brann.desc} Daño ${SWORDS.espada_brann.stats.dmg}.`, stock: 1 },
    // v17.2: armas forjadas (pack de modelos): hacha, martillo y hacha doble
    { id: 'hacha_area', forge: true, name: SWORDS.hacha_area.name, icon: '🪓', price: 22, mats: { hierro: 2 }, desc: `${SWORDS.hacha_area.desc} Daño ${SWORDS.hacha_area.stats.dmg}.`, stock: 1 },
    { id: 'martillo_forja', forge: true, name: SWORDS.martillo_forja.name, icon: '🔨', price: 45, need: 1, mats: { hierro: 4 }, desc: `${SWORDS.martillo_forja.desc} Daño ${SWORDS.martillo_forja.stats.dmg}, lento.`, stock: 1 },
    { id: 'hacha_doble', forge: true, name: SWORDS.hacha_doble.name, icon: '🪓', price: 95, need: 3, mats: { hierro: 5, aguijon: 2 }, desc: `${SWORDS.hacha_doble.desc} Daño ${SWORDS.hacha_doble.stats.dmg}, gran alcance.`, stock: 1 },
    // M6A: armas forjadas del catálogo y reparación básica (provisional: la 6B trae la herrería completa)
    ...arsenalShop(3, 5),
    { id: 'repair', name: 'Reparar tu equipo', icon: '🔧', price: 0, desc: 'Brann deja como nuevo todo lo que llevas puesto. El precio depende de lo gastado y de la rareza.', stock: -1 },
    // v17: la forja — se paga con lo que arrancas al Laberinto (restos, trampas, Grievers, escarabajos)
    { id: 'temper', forge: true, name: 'Templar tu hoja', icon: '🔥', price: 10, mats: { hierro: 3, aguijon: 1 }, desc: 'Brann templa tu arma con aguijón fundido: +15 % de daño cuerpo a cuerpo.', stock: 1 },
    { id: 'rivets', forge: true, name: 'Remaches de hierro', icon: '🔩', price: 15, mats: { hierro: 4, cuero: 2 }, desc: 'Refuerza tu ropa con chapa de las trampas de CRUEL: −5 % de daño extra.', stock: 1 },
    { id: 'quiet', forge: true, name: 'Suelas de cuero', icon: '👣', price: 8, mats: { cuero: 3 }, desc: 'Cuero cosido bajo las botas: los Grievers te oyen a un 35 % menos de distancia.', stock: 1 },
    { id: 'stingarrows', forge: true, name: 'Flechas de aguijón ×5', icon: '🦂', price: 4, mats: { aguijon: 2, hierro: 1 }, desc: 'Puntas de aguijón con su veneno: frenan a lo que tocan.', stock: 2 },
    // M4B: Brann compra lo que traes del exterior (madera, minerales, reliquias…)
    { id: 'sell_res', name: 'Venderle recursos del exterior', icon: '🧺', price: 0, desc: 'Brann paga por la madera, los minerales y las rarezas que traes de fuera de la Brecha. Te quedas lo demás.', stock: -1 },
    { id: 'receiver', forge: true, name: 'Receptor de escarabajos', icon: '📡', price: 12, mats: { circuito: 3, hierro: 2 }, desc: 'Con los circuitos de los escarabajos, Brann arma un receptor: ves en el mapa a los escarabajos cercanos.', stock: 1 },
    // E2: variantes por dificultad (src/variants.js). Las de Pesadilla sólo
    // aparecen en Pesadilla y sólo funcionan allí.
    { id: 'var_t_blade', forge: true, variant: { slot: 'blade', v: 'templado' }, name: 'Templar tu arma (esquirla)', icon: '◆', price: 15, desc: 'Con una Esquirla de CRUEL: tu arma de filo actual pasa a «Templada» (+12 % de daño).', stock: -1 },
    { id: 'var_t_bow', forge: true, variant: { slot: 'bow', v: 'templado' }, name: 'Templar tu arco (esquirla)', icon: '◆', price: 15, desc: 'Con una Esquirla de CRUEL: tu arco actual pasa a «Templado» (+12 % de daño).', stock: -1 },
    { id: 'var_t_torso', forge: true, variant: { slot: 'torso', v: 'templado' }, name: 'Templar tu peto (esquirla)', icon: '◆', price: 15, desc: 'Con una Esquirla de CRUEL: tu peto actual pasa a «Templado» (+12 % de protección).', stock: -1 },
    { id: 'var_p_blade', forge: true, diff: 'pesadilla', variant: { slot: 'blade', v: 'pesadilla' }, name: 'Forja de Pesadilla: arma', icon: '🩸', price: 40, desc: 'Con un Corazón de Pesadilla: tu arma de filo pasa a «de Pesadilla» (+35 % de daño). Exclusiva de Pesadilla.', stock: -1 },
    { id: 'var_p_bow', forge: true, diff: 'pesadilla', variant: { slot: 'bow', v: 'pesadilla' }, name: 'Forja de Pesadilla: arco', icon: '🩸', price: 40, desc: 'Con un Corazón de Pesadilla: tu arco pasa a «de Pesadilla» (+35 % de daño). Exclusivo de Pesadilla.', stock: -1 },
    { id: 'var_p_torso', forge: true, diff: 'pesadilla', variant: { slot: 'torso', v: 'pesadilla' }, name: 'Forja de Pesadilla: peto', icon: '🩸', price: 40, desc: 'Con un Corazón de Pesadilla: tu peto pasa a «de Pesadilla» (+30 % de protección). Exclusivo de Pesadilla.', stock: -1 },
  ],
  teo: [
    { id: 'battery', name: 'Batería', icon: '🔋', price: 6, desc: '+55 de linterna cuando la uses (tecla 2).', stock: 3 },
    { id: 'chart', name: 'Mapa de un sector', icon: '🗺', price: 15, desc: 'Teo te copia el sector que menos conoces.', stock: 2 },
    { id: 'rumor', name: 'Otro rumor', icon: '👂', price: 10, desc: 'Marca en el mapa otra zona con algo valioso.', stock: 2 },
    { id: 'exitmap', name: 'Dónde está la salida', icon: '🚪', price: 45, desc: 'Teo marca la salida en tu mapa. Necesitas al menos 1 código.', stock: 1 },
    { id: 'chalk', name: 'Tiza ×6', icon: '✏', price: 4, desc: 'Marca los muros con flechas hacia el Área (tecla H o acceso rápido). Si el sector se mueve, se pierden.', stock: 3 },
  ],
};

/* ---------------------------------------------------------- charlas en la fogata */

const CHATS = [
  [['silas', 'Otro día que el Laberinto no nos come.'], ['brann', '*ríe* Le sabemos mal, viejo.'], ['mara', 'Habla por ti. Yo estoy deliciosa.']],
  [['mara', '¿Cuánto llevamos aquí, Silas?'], ['silas', 'Dejé de contar el invierno que olvidé cómo era un caballo.'], ['mara', 'Aquí nunca hubo caballos.'], ['silas', 'Por eso dejé de contar.']],
  [['brann', 'Brindo por Edda.'], ['silas', 'Por Edda.'], ['mara', 'Por todos los que no volvieron.'], ['teo', '…y por los que van a salir.']],
  [['teo', '¿Alguna vez pensáis qué hay fuera?'], ['mara', 'Cada noche.'], ['silas', 'Nunca. Pensar duele más que el aguijón.'], ['brann', 'Yo pienso en pan. Pan de verdad.']],
  [['mara', 'Este licor de raíz sabe a bota vieja.'], ['silas', 'Es que lo hice en una bota vieja.'], ['brann', '¡Silas!']],
  [['silas', 'Oíd. Los Grievers están raros esta noche.'], ['brann', 'Siempre están raros.'], ['silas', 'Más raros. Como si buscaran a alguien.'], ['teo', '…al nuevo.']],
  [['teo', 'Esta noche se moverá un sector. Lo noto en las piedras.'], ['silas', 'Tú y tus piedras.'], ['teo', 'Mis piedras te han salvado tres veces.']],
  [['brann', '¿Os acordáis de la primera noche?'], ['mara', 'No.'], ['silas', 'Sí.'], ['teo', 'Silas se subió a un árbol y no bajó hasta el tercer día.'], ['silas', 'Estrategia.']],
  [['mara', 'Hoy he soñado con una ventana. Sólo una ventana, con lluvia detrás.'], ['teo', '¿Y qué había fuera?'], ['mara', 'Gente. Gente normal.']],
];
const CHATS_PLAYER = [
  { when: (g) => g.kills > 0, lines: [['brann', '¿Habéis oído? El nuevo tumbó a un Griever.'], ['silas', 'Con suerte.'], ['mara', 'Y con mis vendas.']] },
  { when: (g) => g.player.codes >= 1, lines: [['teo', 'El nuevo tiene un código CRUEL. De verdad.'], ['silas', '…Nosotros tuvimos tres.'], ['mara', 'Silas.'], ['silas', 'Ya. Ya lo sé.']] },
  { when: (g) => g.dayCount >= 2, lines: [['silas', 'El nuevo aguanta.'], ['brann', 'Aguanta más que mi primer martillo.'], ['teo', 'Quizá este sí.']] },
  { when: (g) => !!g.reshuffled, lines: [['teo', 'Se ha movido otro sector. Lo he visto desde el muro.'], ['mara', '¿El nuevo lo sabe?'], ['teo', 'Se lo diré mañana. Que duerma.']] },
];
const TO_PLAYER = [
  ['silas', 'Siéntate, corredor. El fuego no cobra.'],
  ['mara', 'Acércate, que te miro esas heridas.'],
  ['brann', '¡Eh, pequeño! Ven, bebe un trago.'],
  ['teo', 'Mañana te enseño un atajo. Hoy, descansa.'],
];

/* ---------------------------------------------------------- Encargos de Teo */

/* ---------------------------------------------------------- misiones personales (v14)
   Al tercer capítulo, cada uno de los Primeros te confía algo que perdió en
   el Laberinto. Son lo único que les queda de los que no volvieron. */
export const QUESTS = {
  silas: {
    item: 'compass', name: 'La brújula de Kell', icon: '🧭',
    offer: 'Kell llevaba una brújula de latón. Nunca marcaba el norte: marcaba el Área. Se le cayó en el Sector {s} la noche que no volvió. Tráemela… y te enseñaré a leerla.',
    remind: 'La brújula de Kell. Sector {s}. No me hagas ir a mí, con estas rodillas.',
    done: '*La sostiene mucho rato, sin decir nada.* «Sigue señalando a casa.» Te la devuelve: «Ahora es tuya. Mientras la lleves, siempre sabrás dónde está el fuego.»',
    reward: '🧭 Brújula de Kell: tu brújula marca siempre la dirección del Área.',
  },
  mara: {
    item: 'moonflower', name: 'Flor de luna', icon: '🌼',
    offer: 'Hay una flor blanca que sólo crece en las grietas del Sector {s}. Con ella hago un ungüento que cierra las heridas solo. Hace años que no me atrevo a ir tan lejos.',
    remind: 'La flor de luna, Sector {s}. Brilla un poco: búscala entre la hiedra.',
    done: '«Oh… sigue viva.» Mara la machaca y te unta el cuello y las manos. «Tus heridas sanarán el doble de rápido. Y toma dos botiquines: uno es para la próxima vez que no me hagas caso.»',
    reward: '🌼 Ungüento de Mara: te curas solo el doble de rápido (y antes).',
  },
  brann: {
    item: 'alphaplate', name: 'La placa del Acorazado', icon: '⚜', kill: true,
    offer: 'Hay uno más grande que los demás. Lo llamamos el Acorazado: lleva placas como puertas. Se llevó a mi hermano Edda. Sale de noche. Mátalo y tráeme una de sus placas: forjaré contigo el mejor peto que ha visto este sitio.',
    remind: 'El Acorazado sale de noche. Cuando lo haga, lo verás en tu mapa: una calavera roja. No lo enfrentes sin armadura.',
    done: '*Brann golpea la placa contra el yunque tres veces, una por cada invierno.* «Por Edda.» Pasa la noche forjando. Al amanecer te ajusta el Peto del Acorazado al pecho, sin cobrarte nada.',
    reward: '⚜ Peto del Acorazado: la mejor armadura del Área (−40 % de daño).',
  },
};

const TASKS = ['scout', 'hunt', 'map', 'supply'];
const MEMORIES = [
  'Teo baja la voz: «Antes del Área había una ciudad. Recuerdo el ruido… y una mujer de bata blanca diciendo que era por nuestro bien».',
  'Teo mira los muros: «Las marcas de los sectores no son al azar. Alguien numeró el Laberinto antes de que llegáramos».',
  'Teo aprieta los dientes: «Un Griever no duerme. Se retira. Escucha y aprende. Mañana te buscará donde te encontró hoy».',
  'Teo saca una foto rota: «La traje en el bolsillo el día que subí. No sé quién es. A mí ya me pesa».',
  'Teo señala al cielo: «Esa luna no se mueve, ¿te has dado cuenta? Nada aquí es del todo real».',
];

class Vendor {
  constructor(def, i) {
    this.def = def; this.id = def.id; this.i = i;
    this.x = 0; this.y = 0; this.dir = 0; this.floor = FL.SURFACE;
    this.moving = false; this.running = false; this.bob = Math.random() * 6;
    this.pose = 'stand'; // stand | sit | work | rise (C0: levantándose)
    this.riseT = 0;
    this.drink = 0; this.drinkT = 3 + Math.random() * 5;
    this.say = ''; this.sayT = 0;
    this.chapter = 0; this.lastTalkDay = -1; this.visits = 0;
    this.stock = {};
    // campos que espera la animación del personaje
    this.weapon = 'fists'; this.atk = null; this.draw = 0; this.dodge = null; this.hitT = 0; this.hasBackpack = false;
    this.armor = {}; this.workT = Math.random() * 3;
  }
  get name() { return this.def.name; }
  speak(text, dur = 4) { this.say = text; this.sayT = dur; }
}

export class Camp {
  constructor(world) {
    this.world = world;
    const d = world.decor || {};
    const cf = d.campfire || { x: world.spawn.x + 7, y: world.spawn.y + 6 };
    this.fire = { x: cf.x, y: cf.y };
    const b = d.box || { x0: world.spawn.x - 2, y0: world.spawn.y - 2, size: 4 };
    this.box = { x: b.x0 + b.size / 2, y: b.y0 + b.size / 2 };
    this.rng = makeRng((world.seed ^ 0x7e0) >>> 0);
    // asientos alrededor del fuego (troncos)
    this.seats = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      this.seats.push({ x: cf.x + Math.cos(a) * 2.35, y: cf.y + Math.sin(a) * 2.35, a });
    }
    this.stalls = d.stalls || [];
    this.vendors = VENDORS.map((v, i) => new Vendor(v, i));
    for (const v of this.vendors) {
      const st = this.stalls.find((s) => s.id === v.id);
      v.stall = st || null;
      v.work = st ? { x: st.nx, y: st.ny, dir: st.face } : { x: this.seats[v.def.seat].x, y: this.seats[v.def.seat].y, dir: 0 };
      v.x = v.work.x; v.y = v.work.y; v.dir = v.work.dir;
    }
    this.restock();
    this.chat = null; this.chatT = 6; this.chatIdx = 0; this.usedChats = new Set();
    this.task = null; this.memIdx = 0; this.taskDay = -1;
    this.delivery = null;
    this.supplyT = 0; // 9→6 izado, 6 atracada, 3→0 descenso
    this.lastSupplyDay = -1;
    this.gathered = false;
    this.quests = {}; // id → { state: 'active'|'found'|'done', sector }
  }

  get teo() { return this.vendors[3]; }

  vendor(id) { return this.vendors.find((v) => v.id === id); }

  restock() {
    for (const v of this.vendors) {
      for (const it of SHOPS[v.id]) v.stock[it.id] = it.stock;
    }
  }

  /** ¿Hay alguien con quien hablar a mano? */
  nearest(p, r = 3.2) {
    if (p.floor !== FL.SURFACE) return null;
    let best = null, bd = r;
    for (const v of this.vendors) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  /** Por la tarde y de noche se reúnen junto al fuego. */
  _gatherTime(game) {
    return game.isNight || game.cycleT > (game.dayLen || 600) - 130;
  }

  /* ------------------------------------------------ Encargos de Teo */

  _newTask(game) {
    let kind = TASKS[this.rng.int(TASKS.length)];
    if (game.dayCount === 0) kind = 'scout';
    if (kind === 'hunt' && game.dayCount < 1) kind = 'map';
    const t = { kind, done: false, base: 0 };
    if (kind === 'scout') {
      const opts = [];
      for (let s = 1; s <= 8; s++) if (!(game.visited?.has(s))) opts.push(s);
      t.sector = opts.length ? opts[this.rng.int(opts.length)] : 1 + this.rng.int(8);
      t.text = `Explora el Sector ${t.sector} y vuelve a contármelo.`;
    } else if (kind === 'hunt') {
      t.base = game.kills; t.text = 'Abate a un Griever y tráeme sus piezas. Brann las necesita.';
    } else if (kind === 'map') {
      const cur = Math.round((game.minimap?.percentExplored() ?? 0) * 100);
      t.target = Math.min(95, cur + 8 + this.rng.int(6));
      t.text = `Cartografía el Laberinto hasta el ${t.target}%. Un buen mapa salva vidas.`;
    } else {
      t.text = 'Tráeme 2 baterías. Las linternas del Área se están apagando.';
    }
    t.reward = ['arrows', 'medkit', 'flare', 'food'][this.rng.int(4)];
    return t;
  }

  taskMet(game) {
    const t = this.task;
    if (!t || t.done) return false;
    if (t.kind === 'scout') return !!game.visited?.has(t.sector);
    if (t.kind === 'hunt') return game.kills > t.base;
    if (t.kind === 'map') return Math.round((game.minimap?.percentExplored() ?? 0) * 100) >= t.target;
    if (t.kind === 'supply') return (game.player.inv.find((s) => s.type === 'battery')?.n || 0) >= 2;
    return false;
  }

  _reward(game, kind) {
    const p = game.player;
    p.coins += 18;
    if (kind === 'arrows') { p.arrows = Math.min(40, p.arrows + 8); return `Toma 18 ${COIN} y 8 flechas.`; }
    if (kind === 'flare') { p.flares = Math.min(8, p.flares + 2); return `Toma 18 ${COIN} y 2 bengalas.`; }
    if (game.addToBag(kind)) return `Toma 18 ${COIN} y ${kind === 'medkit' ? 'un botiquín' : 'una ración'}.`;
    return `Toma 18 ${COIN}.`;
  }

  rumor(game) {
    const p = game.player;
    const want = game.items.filter((it) => !it.taken && (it.type === 'code' || it.type === 'note') && it.floor === FL.SURFACE && !game.hints.some((h) => h.item === it));
    if (!want.length) return null;
    want.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const it = want[0];
    const ang = this.rng.range(0, Math.PI * 2), off = this.rng.range(2, 9);
    const label = it.type === 'code' ? 'Código CRUEL' : 'Página del diario';
    game.hints.push({ x: it.x + Math.cos(ang) * off, y: it.y + Math.sin(ang) * off, r: 14, item: it, label });
    const sector = game.world.regionAt(FL.SURFACE, it.x, it.y);
    return `Rumor: alguien vio ${it.type === 'code' ? 'un brillo azul, como de código CRUEL,' : 'papeles clavados en la piedra'} en el Sector ${sector}. Te lo marco en el mapa (círculo dorado).`;
  }

  /* ------------------------------------------------ conversación + tienda */

  /** Devuelve lo que la interfaz necesita para el panel de comercio. */
  talk(game, v) {
    const lines = [];
    const firstToday = v.lastTalkDay !== game.dayCount;
    v.visits++;
    if (firstToday) {
      lines.push(v.def.greet[Math.min(game.dayCount, v.def.greet.length - 1)]);
      // un capítulo de su historia por día (a partir de la segunda vez que hablas)
      if (v.lastTalkDay >= 0 || game.dayCount > 0 || v.visits > 1) {
        if (v.chapter < v.def.story.length) {
          const ch = v.def.story[v.chapter++];
          lines.push(ch);
          game.progress?.addDiary(`🗣 ${v.name}: ${ch}`);
          game.progress?.gainXp(10, '');
          if (v.chapter === 3) game.progress?.discover('truth_' + v.id, `🕯 ${v.name} te ha contado por qué los Primeros no pueden salir.`, 25);
        }
      } else if (v.chapter === 0) {
        lines.push(v.def.story[v.chapter++]);
      }
      v.lastTalkDay = game.dayCount;
    } else {
      lines.push(v.def.idle[(v.visits + game.dayCount) % v.def.idle.length]);
    }
    if (v.id === 'teo') this._teoTalk(game, lines, firstToday);
    else this._questTalk(game, v, lines);
    if (v.id === 'brann') this._eddaTalk(game, v, lines);
    if (v.id === 'brann' && !game.kills && (v.stock.plate ?? 0) > 0) lines.push('«El peto de caparazón… abate un Griever y te lo forjo. Necesito placas».');
    if (game.reshuffleNews && v.id === 'teo') {
      lines.push(game.reshuffleNews);
      game.reshuffleNews = null;
    }
    if (game.isNight) lines.push(v.id === 'silas' ? 'De noche no se comercia… pero para ti haré una excepción.' : 'Es tarde. Quédate cerca del fuego.');
    return { id: v.id, name: v.def.name, title: v.def.title, face: v.def.face, color: v.def.color, lines, shop: this.shopList(game, v) };
  }

  /** Misión personal: se ofrece al tercer capítulo; se entrega al volver. */
  _questTalk(game, v, lines) {
    const q = QUESTS[v.id];
    if (!q) return;
    const st = this.quests[v.id];
    const fmt = (t) => t.replace('{s}', st?.sector ?? '?');
    if (!st) {
      if (v.chapter < 2) return;
      const sector = q.kill ? null : game.spawnQuestItem?.(q.item, v.id, q.name);
      if (!q.kill && !sector) return;
      this.quests[v.id] = { state: 'active', sector };
      lines.push(`«${fmt(q.offer)}»`);
      lines.push(`${q.icon} Nueva misión: ${q.name}${sector ? ` — Sector ${sector} (círculo dorado en el mapa)` : ' — sale de noche'}.`);
      game.progress?.addDiary(`${q.icon} ${v.name} te ha pedido: ${q.name}.`);
      game.audio?.code?.();
      return;
    }
    if (st.state === 'found') {
      st.state = 'done';
      lines.push(q.done);
      lines.push(q.reward);
      this._questReward(game, v.id);
      game.progress?.addDiary(`${q.icon} Misión cumplida para ${v.name}: ${q.name}.`);
      game.progress?.discover('quest_' + v.id, `${q.icon} Le has devuelto a ${v.name} algo que creía perdido para siempre.`, 60);
      game.audio?.levelUp?.();
      v.speak('Gracias, corredor.', 3);
    } else if (st.state === 'active') {
      lines.push(`«${fmt(q.remind)}»`);
    }
  }

  /** v17: Edda, el hermano de Brann — el corredor anterior. */
  _eddaTalk(game, v, lines) {
    const p = game.player, st = this.edda;
    if (p.eddaTag && st?.state !== 'done') {
      this.edda = { state: 'done' };
      this.forgeDiscount = 0.5;
      p.upgrades.temper = true;
      lines.push('*Brann coge la chapa con las dos manos. Lee el nombre grabado. Lo lee otra vez.* «Le di ese martillo el día que subió. Le dije que volviera a devolvérmelo.»');
      lines.push('*Deja el martillo de Edda sobre el yunque.* «Él marcaba el camino para los que vinieran detrás. Para ti.» Templa tu hoja con el martillo de su hermano, sin cobrarte. «Desde hoy, mi forja es tuya a mitad de precio.»');
      lines.push('🔵 Edda vuelve a casa: hoja templada (+15 % daño) y la forja de Brann a mitad de precio.');
      game.progress?.addDiary('🔵 Le has llevado a Brann la chapa de Edda. Por fin puede tachar su nombre del Muro.');
      game.progress?.gainXp(80, 'Edda vuelve a casa');
      game.progress?.discover('eddaHome', '🔵 Brann ha tachado el nombre de su hermano en el Muro. Ahora descansa.', 40);
      game.audio?.levelUp?.();
      v.speak('Por Edda.', 3);
      return;
    }
    if (!st && v.chapter >= 2) {
      const sec = game.explore?.edda?.sector;
      this.edda = { state: 'active' };
      lines.push(`«Edda marcaba los caminos con tiza azul: una E y una flecha. Siempre. Si alguna vez ves una${sec ? ` —dicen que por el Sector ${sec}—` : ''}, síguela. Por favor. Sólo quiero saber dónde se quedó.»`);
      lines.push('🔵 Nueva búsqueda: el rastro de Edda — busca marcas azules de tiza en los muros.');
      game.progress?.addDiary('🔵 Brann te ha pedido que sigas el rastro de tiza azul de su hermano Edda.');
    } else if (st?.state === 'active' && Math.random() < 0.5) lines.push('«¿Has visto alguna marca azul? …No importa. Sigue buscando.»');
  }

  _questReward(game, id) {
    const p = game.player;
    if (id === 'silas') p.upgrades.compass = true;
    if (id === 'mara') { p.upgrades.regen = true; p.health = p.maxHealth; game.addToBag('medkit'); game.addToBag('medkit'); }
    if (id === 'brann') p.armor.torso = 'alpha';
  }

  /** El jugador recoge el objeto de una misión. */
  questItemFound(game, owner) {
    const st = this.quests[owner];
    if (st && st.state === 'active') st.state = 'found';
    const q = QUESTS[owner];
    const v = this.vendor(owner);
    game.toast(`${q.icon} ¡${q.name}! Llévasela a ${v?.def.name || 'la fogata'}.`, 3.4);
  }

  _teoTalk(game, lines, firstToday) {
    if (this.taskDay !== game.dayCount && (!this.task || this.task.done)) { this.task = this._newTask(game); this.taskDay = game.dayCount; }
    const t = this.task;
    if (t && !t.done && this.taskMet(game)) {
      t.done = true;
      if (t.kind === 'supply') {
        const s = game.player.inv.find((x) => x.type === 'battery');
        s.n -= 2; if (s.n <= 0) game.player.inv.splice(game.player.inv.indexOf(s), 1);
      }
      lines.push(`«Bien hecho.» ${this._reward(game, t.reward)}`);
      const mem = MEMORIES[this.memIdx++ % MEMORIES.length];
      lines.push(mem);
      game.progress?.addDiary('🗣 ' + mem);
      game.progress?.gainXp(40, 'encargo de Teo cumplido');
      game.audio.code();
    } else if (t && !t.done) {
      lines.push(`Encargo: ${t.text}`);
    }
    if (firstToday) {
      const r = this.rumor(game);
      if (r) lines.push(r);
      if (game.dayCount === 0) lines.push(`Las piezas ${COIN} son nuestra moneda: se las arrancas a los Grievers o las encuentras tiradas por el Laberinto. Silas, Mara y Brann te venden lo que necesites.`);
    }
  }

  shopList(game, v) {
    const p = game.player;
    return SHOPS[v.id].filter((it) => !it.diff || it.diff === game.difficulty).map((it) => {
      const st = v.stock[it.id];
      const why = this._blocked(game, it);
      const price = it.id === 'repair' ? repairCost(p) : this._price(it);
      const gain = it.id === 'sell_res' ? (game.disc?.resourceValue?.() || 0) : undefined; // M4B
      return { ...it, price, gain, matsTxt: it.mats ? matsText(it.mats) : '', left: st, can: !why && st !== 0 && p.coins >= price, why: st === 0 ? 'Agotado hasta mañana' : why };
    });
  }

  _price(it) { return it.forge && this.forgeDiscount ? Math.ceil(it.price * this.forgeDiscount) : it.price; }

  _blocked(game, it) {
    const p = game.player;
    if (it.variant) return canApply(game, it.variant.slot, it.variant.v); // E2
    if (it.mats) {
      const lack = Object.entries(it.mats).filter(([k, n]) => (p.mats?.[k] || 0) < n).map(([k, n]) => `${n - (p.mats?.[k] || 0)} ${MATS[k].name.toLowerCase()}`);
      const own = { temper: p.upgrades.temper && 'Ya está templada', rivets: p.upgrades.rivets && 'Ya los llevas', quiet: p.upgrades.quiet && 'Ya las llevas', receiver: p.upgrades.receiver && 'Ya lo tienes', stingarrows: !p.weapons.includes('bow') && 'Necesitas un arco' }[it.id];
      if (own) return own;
      if (lack.length) return `Faltan: ${lack.join(', ')}`;
    }
    if (it.id === 'repair') return repairCost(p) > 0 ? '' : 'No hay nada que reparar';
    if (it.arsenal) {
      const slot = slotOf(it.id);
      if (p.gear?.on?.[slot]?.def === it.id) return 'Ya lo llevas';
      if (p.gear?.bag?.some((x) => x.def === it.id)) return 'Ya lo tienes en la reserva';
    }
    if (it.need && game.kills < it.need) return it.need === 1 ? 'Abate un Griever primero' : `Abate a ${it.need} Grievers (llevas ${game.kills})`;
    if (BOWS[it.id]) return p.bowId === it.id ? 'Ya lo llevas' : ((BOWS[p.bowId]?.tier || 0) > BOWS[it.id].tier ? 'Ya llevas un arco mejor' : '');
    if (it.id.startsWith('ammo_')) return p.weapons.includes('bow') ? '' : 'Necesitas un arco';
    if (SWORDS[it.id] || ARMOR[it.id]) {
      if (SWORDS[it.id]) return p.bladeId === it.id ? 'Ya la llevas' : (it.id === 'espada_aguijon' && !game.kills ? 'Abate un Griever primero (hace falta su aguijón)' : '');
      const a = ARMOR[it.id];
      if (!a) return '';
      if (p.armor[a.slot] === it.id) return 'Ya lo llevas puesto';
      const cur = ARMOR[p.armor[a.slot]];
      if (cur && cur.red >= a.red) return `Ya llevas algo mejor (${cur.name})`;
      if ((it.id === 'plate' || it.id === 'casco_griever') && !game.kills) return 'Abate un Griever primero';
      if (it.id === 'casco_brann' && game.kills < 3) return `Abate a tres Grievers (llevas ${game.kills})`;
      return '';
    }
    switch (it.id) {
      case 'bow': return p.weapons.includes('bow') ? 'Ya tienes arco' : '';
      case 'edge': return p.upgrades.edge ? 'Ya está afilado' : (!p.weapons.includes('machete') ? 'Necesitas un machete' : '');
      case 'tip': return p.upgrades.tip ? 'Ya la tienes' : (!p.weapons.includes('spear') ? 'Necesitas una lanza' : '');
      case 'bone': return p.upgrades.bone ? 'Ya las tienes' : '';
      case 'stitch': return p.health >= p.maxHealth ? 'No estás herido' : '';
      case 'tonic': return p.upgrades?.tonic ? 'Ya lo tomaste' : '';
      case 'exitmap': return game.exitRevealed ? 'Ya la conoces' : (p.codes < 1 ? 'Consigue 1 código primero' : '');
      case 'chart': return game.minimap ? '' : '…';
      case 'sell_res': { const v = game.disc?.resourceValue?.() || 0; return v > 0 ? '' : 'No traes recursos del exterior'; }
      default: return '';
    }
  }

  /** Compra. Devuelve texto de respuesta del vendedor (o null si no se pudo). */
  buy(game, vid, itemId) {
    const v = this.vendor(vid); const p = game.player;
    const it = SHOPS[vid]?.find((x) => x.id === itemId);
    if (!v || !it) return null;
    const why = this._blocked(game, it);
    if (why || v.stock[it.id] === 0) return why || 'Agotado';
    const price = it.id === 'repair' ? repairCost(p) : this._price(it);
    if (p.coins < price) return `Te faltan ${price - p.coins} ${COIN}.`;
    let reply = '';
    let gear = false;
    if (it.id === 'repair') { repairAll(p); gear = true; reply = '*golpe, golpe, lima* Ya está. Y no lo trates así, que no es una pala.'; }
    else if (it.arsenal) {
      equipNew(game, makeInstance(p, it.id, { rar: 'comun', from: 'shop', mode: game.difficulty }));
      gear = true;
      reply = slotOf(it.id) === 'shield' ? 'Bájalo cuando vayas a golpear con las dos manos. Si no, que no se separe de tu brazo.' : 'Pruébalo contra un poste antes que contra un Griever.';
    } else
    if (BOWS[it.id]) {
      if (!p.weapons.includes('bow')) p.weapons.push('bow');
      p.bowId = it.id; p.weapon = 'bow'; p.arrows = Math.max(p.arrows, 10); gear = true;
      reply = it.id === 'arco_brann' ? 'Madera laminada y cuerno. Tensa despacio la primera vez.' : 'Tendón de Griever en la cuerda. No hace ruido al soltar.';
    } else if (it.id.startsWith('ammo_')) {
      const kind = 'flecha_' + it.id.slice(5), n = kind === 'flecha_hueso' ? 5 : 3;
      p.ammo[kind] = (p.ammo[kind] || 0) + n; p.arrowType = kind; gear = true;
      reply = 'Cuéntalas. Y recógelas: no crecen en los árboles. Bueno… éstas sí.';
    } else if (SWORDS[it.id]) {
      if (!p.weapons.includes('machete')) p.weapons.push('machete');
      p.bladeId = it.id; p.weapon = 'machete'; gear = true;
      reply = it.id === 'hacha_area' ? 'Mango de fresno. Si se raja, tráemela; no la tires.' : it.id === 'martillo_forja' ? '*te lo pone en las manos* Pesa, ¿eh? Pues imagina lo que pesa al bajar.' : it.id === 'hacha_doble' ? '*la descuelga despacio* Era de Alby… del que vino antes que Alby. Vuelve con ella.' : it.id === 'daga_corredor' ? 'No es para pelear. Es para no tener que pelear dos veces.' : it.id === 'espada_brann' ? '*la sostiene a contraluz* Tres semanas. Escúchala cuando roce un muro.' : it.id === 'espada_aguijon' ? 'Todavía tiene veneno en la punta. No te cortes tú.' : 'Chapa de la Caja. Corta lo justo, pero no pesa.';
    } else if (ARMOR[it.id]) {
      p.armor[ARMOR[it.id].slot] = it.id; gear = true;
      reply = it.id === 'plate' ? '*golpea el peto con el puño* Esto aguanta lo que tú no.' : it.id === 'casco_brann' ? 'El nasal te protege la cara. No te lo quites ni para dormir.' : it.id === 'helmet' ? 'Sartén la quiere de vuelta. Que venga a buscarla.' : 'Te queda bien. Muévete, que vea si roza.';
      game.progress?.discover('armor1', '🛡 Tu primera armadura. Ahora el Laberinto tendrá que esforzarse más.', 15);
    }
    if (it.variant) {
      // E2: variante sobre la pieza que llevas puesta
      if (!applyVariant(game, it.variant.slot, it.variant.v)) return 'No se pudo';
      gear = true;
      reply = it.variant.v === 'pesadilla' ? '*hunde el corazón en el agua del temple; sale vapor negro* Esto no lo he forjado yo. Lo ha forjado el Laberinto.' : '*la esquirla se funde azul en el filo* Ahora sí. CRUEL hace buen acero, eso hay que reconocérselo.';
      game.progress?.addDiary(`⚒ Brann forjó una pieza ${it.variant.v === 'pesadilla' ? 'de Pesadilla' : 'templada'}.`);
    }
    if (!gear) switch (it.id) {
      case 'bow': p.weapons.push('bow'); p.weapon = 'bow'; p.bowId = 'arco_tallado'; p.arrows = Math.max(p.arrows, 10); reply = 'Cuídalo. Lo tallé el invierno que murió Kell.'; break;
      case 'arrows': p.arrows = Math.min(60, p.arrows + 10); reply = 'Diez. Cuéntalas antes de irte.'; break;
      case 'flares': p.flares = Math.min(8, p.flares + 2); reply = 'Que ardan bien.'; break;
      case 'edge': p.upgrades.edge = true; reply = '*zzzing* Ahora corta el aire.'; break;
      case 'tip': p.upgrades.tip = true; reply = 'La punta todavía huele a ellos. Bien.'; break;
      case 'bone': p.upgrades.bone = true; reply = 'Hueso de lo que fuera que comían. No preguntes.'; break;
      case 'stitch': p.health = p.maxHealth; reply = 'Quieto… quieto… ya está. No mires.'; break;
      case 'medkit': case 'food': case 'battery':
        if (!game.addToBag(it.id)) return 'No te cabe en la mochila.';
        reply = it.id === 'medkit' ? 'Úsalo antes de necesitarlo, no después.' : it.id === 'food' ? 'Come. Es una orden.' : 'Cargada. Más o menos.';
        break;
      case 'serum': p.serum = 3; reply = 'Pincha un poco. Lo de ellos pincha más.'; break;
      case 'tonic': p.upgrades = p.upgrades || {}; p.upgrades.tonic = true; p.maxHealth += 20; p.health = Math.min(p.maxHealth, p.health + 20); reply = 'Bébelo de un trago. No lo huelas.'; break;
      case 'chart': {
        const s = game.revealWorstSector?.();
        reply = s ? `Te he copiado el Sector ${s}. No te fíes si se mueve.` : 'Ya conoces todo lo que yo conozco.';
        break;
      }
      case 'sell_res': { const r = game.disc?.sellAll?.(); if (!r?.coins) return 'No traes nada que me sirva.'; reply = `*lo sopesa todo* ${r.n} piezas. Te doy ${r.coins} ${COIN}. Lo de fuera de la Brecha vale lo suyo.`; game.progress?.discover('ex_sell1', '🧺 Brann compra los recursos del exterior. Lo raro, lo paga mejor.', 10, false); break; }
      case 'rumor': reply = this.rumor(game) || 'No sé de nada más. Lo que queda, lo encontrarás tú.'; break;
      case 'temper': p.upgrades.temper = true; reply = '*el aguijón chisporrotea en el agua* Ahora muerde.'; break;
      case 'rivets': p.upgrades.rivets = true; reply = 'Hierro de sus propias trampas. Que se lo coman.'; break;
      case 'quiet': p.upgrades.quiet = true; reply = 'Pisa como un gato. Un gato grande y asustado.'; break;
      case 'stingarrows': p.ammo.flecha_aguijon = (p.ammo.flecha_aguijon || 0) + 5; p.arrowType = 'flecha_aguijon'; reply = 'No toques la punta. En serio.'; break;
      case 'receiver': p.upgrades.receiver = true; reply = '*da golpecitos a la caja* Pita cuando hay uno cerca. Esos bichos hablan entre ellos.'; break;
      case 'chalk': p.chalk = (p.chalk || 0) + 6; reply = 'Una flecha en cada cruce. Y no te fíes de las que no son tuyas.'; break;
      case 'exitmap': game.exitRevealed = true; reply = 'Ahí. Esquina del Laberinto. Nosotros llegamos… ojalá a ti se te abra.'; break;
      default: break;
    }
    p.coins -= price;
    if (it.mats) for (const [k, n] of Object.entries(it.mats)) p.mats[k] -= n;
    if (it.forge) game.progress?.discover('forge1', '🔥 Tu primera pieza de la forja de Brann, hecha con lo que le arrancaste al Laberinto.', 20);
    if (v.stock[it.id] > 0) v.stock[it.id]--;
    game.audio.pickup();
    v.speak(reply, 3.2);
    return reply;
  }

  /* ------------------------------------------------ vida del campamento */

  /** v19.1: ruta corta por la rejilla física (celdas de 1 u) alrededor de
      origen y destino: rodea la fogata, los troncos y los puestos. BFS en
      8 direcciones, ventana acotada (≈ 1.000 celdas). */
  _route(sx, sy, tx, ty, game) {
    const w = game.world, pad = 7;
    const x0 = Math.floor(Math.min(sx, tx)) - pad, y0 = Math.floor(Math.min(sy, ty)) - pad;
    const W = Math.min(60, Math.floor(Math.max(sx, tx)) + pad - x0 + 1), H = Math.min(60, Math.floor(Math.max(sy, ty)) + pad - y0 + 1);
    const free = (cx, cy) => !w.circleBlocked(FL.SURFACE, x0 + cx + 0.5, y0 + cy + 0.5, 0.3);
    const cs = Math.floor(sx) - x0, cs2 = Math.floor(sy) - y0, ct = Math.floor(tx) - x0, ct2 = Math.floor(ty) - y0;
    if (ct < 0 || ct2 < 0 || ct >= W || ct2 >= H) return null;
    const prev = new Int32Array(W * H).fill(-2);
    const q = [cs2 * W + cs]; prev[q[0]] = -1;
    const goal = ct2 * W + ct;
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      if (i === goal) break;
      const cx = i % W, cy = (i / W) | 0;
      for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + ddx, ny = cy + ddy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (prev[ni] !== -2) continue;
        if (ni !== goal && !free(nx, ny)) continue;
        if (ddx && ddy && (!free(cx + ddx, cy) || !free(cx, cy + ddy))) continue; // sin cortar esquinas
        prev[ni] = i; q.push(ni);
      }
    }
    if (prev[goal] === -2) return null;
    const pts = [];
    for (let i = prev[goal]; i >= 0 && i !== q[0]; i = prev[i]) pts.push({ x: x0 + (i % W) + 0.5, y: y0 + ((i / W) | 0) + 0.5 });
    pts.reverse();
    pts.push({ x: tx, y: ty });
    return pts;
  }

  _walkTo(v, tx, ty, dt, game, sp = 1.5) {
    const d0 = Math.hypot(tx - v.x, ty - v.y);
    if (d0 < 0.2) { v.route = null; return true; }
    const w = game.world;
    // ruta: se calcula al cambiar de destino (o si se atasca)
    if (!v.route || Math.hypot(v.routeTo.x - tx, v.routeTo.y - ty) > 0.5 || v.routeStuck > 1) {
      v.route = this._route(v.x, v.y, tx, ty, game) || [{ x: tx, y: ty }];
      v.routeTo = { x: tx, y: ty }; v.routeStuck = 0;
    }
    while (v.route.length > 1 && Math.hypot(v.route[0].x - v.x, v.route[0].y - v.y) < 0.45) v.route.shift();
    const wp = v.route[0];
    const dx = wp.x - v.x, dy = wp.y - v.y, d = Math.hypot(dx, dy) || 1e-6;
    const step = Math.min(d, sp * dt);
    let nx = v.x + (dx / d) * step, ny = v.y + (dy / d) * step;
    if (w.circleBlocked(FL.SURFACE, nx, ny, 0.28)) {
      // pequeño rodeo local (otro vendedor, un borde): prueba ángulos
      const ux = dx / d, uy = dy / d;
      let moved = false;
      for (const a of [0.6, -0.6, 1.2, -1.2]) {
        const c = Math.cos(a), sn = Math.sin(a);
        const ax = v.x + (ux * c - uy * sn) * step, ay = v.y + (ux * sn + uy * c) * step;
        if (!w.circleBlocked(FL.SURFACE, ax, ay, 0.28)) { nx = ax; ny = ay; moved = true; break; }
      }
      if (!moved) { nx = v.x; ny = v.y; v.routeStuck = (v.routeStuck || 0) + dt; }
    }
    if (nx !== v.x || ny !== v.y) v.dir = Math.atan2(ny - v.y, nx - v.x);
    v.x = nx; v.y = ny; v.moving = true; v.bob += dt * 6.5;
    return false;
  }

  _face(v, tx, ty, dt) {
    const want = Math.atan2(ty - v.y, tx - v.x);
    let dd = want - v.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    v.dir += dd * Math.min(1, dt * 3);
  }

  /**
   * v19.1 (Misión 2): rutina de día de cada vendedor (máquina de estados,
   * sin IA generativa). trabajo → (a ratos) descanso: visitar el puesto de
   * otro, calentarse junto al fuego o mirar la Caja → vuelta al puesto.
   * Regla de oro: si te acercas a su puesto, vuelve (deprisa) a atenderte;
   * y si le hablas donde esté, se para y te atiende allí.
   * Devuelve {st, at:{x,y}, look:{x,y}, hurry}.
   */
  _routine(v, dt, game) {
    const p = game.player;
    const r = v.rt || (v.rt = { st: 'work', t: 35 + Math.random() * 50 });
    const wantsShop = p.floor === FL.SURFACE && Math.hypot(p.x - v.work.x, p.y - v.work.y) < 11;
    const busy = this.vendors.filter((o) => o.rt && o.rt.st !== 'work').length;
    r.t -= dt;
    if (r.st === 'work') {
      if (r.t <= 0) {
        if (wantsShop || busy >= 2) r.t = 10 + Math.random() * 10;
        else {
          const k = Math.random();
          const others = this.vendors.filter((o) => o !== v);
          if (k < 0.5 && others.length) {
            const o = others[(Math.random() * others.length) | 0];
            const a = Math.atan2(v.work.y - o.work.y, v.work.x - o.work.x);
            r.dest = { x: o.work.x + Math.cos(a) * 1.4, y: o.work.y + Math.sin(a) * 1.4 }; r.look = o; r.kind = 'visit';
          } else if (k < 0.8) {
            // del lado de su puesto (no cruza la fogata al ir y volver)
            const a = Math.atan2(v.work.y - this.fire.y, v.work.x - this.fire.x) + (Math.random() - 0.5) * 1.6;
            r.dest = { x: this.fire.x + Math.cos(a) * 3.2, y: this.fire.y + Math.sin(a) * 3.2 }; r.look = this.fire; r.kind = 'fire';
          } else {
            const port = this.delivery && this.supplyT === 6 ? ports(this)[v.i] : null;
            r.dest = port?.approach || { x: this.box.x + 3, y: this.box.y + 1.5 };
            r.look = port?.inspect || this.box; r.kind = 'box';
          }
          if (game.world.circleBlocked(FL.SURFACE, r.dest.x, r.dest.y, 0.3)) r.t = 8;
          else { r.st = 'break'; r.t = 14 + Math.random() * 12; }
        }
      }
    } else if (r.st === 'break') {
      // habla con el compañero al que visita (sólo si el jugador lo oye)
      if (r.kind === 'visit' && !v.say && Math.hypot(v.x - r.dest.x, v.y - r.dest.y) < 0.4 && Math.random() < dt * 0.08 && Math.hypot(p.x - v.x, p.y - v.y) < 14) v.speak(v.def.idle[(Math.random() * v.def.idle.length) | 0], 3);
      if (r.t <= 0 || wantsShop) { r.st = 'return'; }
    } else if (r.st === 'return') {
      if (Math.hypot(v.x - v.work.x, v.y - v.work.y) < 0.25) { r.st = 'work'; r.t = 40 + Math.random() * 60; }
    }
    // si le hablas (o estás a su lado), se queda contigo
    // (salvo que le esperes en su puesto: entonces va allí primero)
    const talking = !wantsShop && Math.hypot(p.x - v.x, p.y - v.y) < 2.6 && r.st !== 'work';
    const at = r.st === 'break' ? r.dest : v.work;
    return { st: r.st, at: talking ? { x: v.x, y: v.y } : at, look: r.look || v.work, hurry: r.st === 'return' && wantsShop };
  }

  update(dt, game) {
    const p = game.player;
    const gather = this._gatherTime(game);
    if (gather && !this.gathered) { this.gathered = true; if (Math.hypot(p.x - this.fire.x, p.y - this.fire.y) < 45) game.toast('🔥 Los Primeros recogen sus puestos y se reúnen junto a la fogata', 3.2); }
    if (!gather && this.gathered) this.gathered = false;

    // la Caja sube con provisiones cada mañana
    if (!game.isNight && this.lastSupplyDay !== game.dayCount && game.cycleT > (game.dayCount === 0 ? 30 : 8) && !game.intro) {
      this.lastSupplyDay = game.dayCount;
      this.supplyT = 9;
      if (game.dayCount > 0) this.restock();
      this.delivery = dispatch(game);
      game.audio.rumble();
      const inGlade = p.floor === FL.SURFACE && game.world.regionAt(FL.SURFACE, p.x, p.y) === 0;
      const bell = inGlade ? '🔔 La Caja sube.' : '🔔 Suena la alarma del Área.';
      game.toast(bell + (this.delivery ? ' Recoge tu entrega en la plataforma central antes del anochecer.' : ' Los Primeros reponen sus puestos.'), 5);
    }
    tickDelivery(this, game, dt);

    const near = Math.hypot(p.x - this.fire.x, p.y - this.fire.y);
    for (const v of this.vendors) {
      v.moving = false;
      v.sayT = Math.max(0, v.sayT - dt);
      if (v.sayT <= 0) v.say = '';
      const seat = this.seats[v.def.seat];
      // C0: levantarse lleva su tiempo (apoya las manos y se incorpora): no
      // sale andando desde sentado de golpe
      if (v.pose === 'sit' && !gather) v.riseT = 1.05;
      if (v.riseT > 0) { v.riseT -= dt; v.pose = 'rise'; v.drink = 0; continue; }
      const rt = gather ? null : this._routine(v, dt, game);
      const tgt = gather ? seat : rt.at;
      const arrived = this._walkTo(v, tgt.x, tgt.y, dt, game, rt?.hurry ? 2.3 : 1.5);
      if (arrived && rt && rt.st !== 'work') {
        // descanso: de pie, mirando a quien visita (o al jugador si se acerca)
        v.pose = 'stand';
        const dp = Math.hypot(p.x - v.x, p.y - v.y);
        if (dp < 5) this._face(v, p.x, p.y, dt); else this._face(v, rt.look.x, rt.look.y, dt);
      } else if (arrived) {
        const dp = Math.hypot(p.x - v.x, p.y - v.y);
        if (gather) {
          v.pose = 'sit';
          // mira al fuego, o al jugador si se acerca a hablar
          if (dp < 4) this._face(v, p.x, p.y, dt); else this._face(v, this.fire.x, this.fire.y, dt);
          v.drinkT -= dt;
          if (v.drinkT <= 0) { v.drink = 1.6; v.drinkT = 5 + Math.random() * 7; }
        } else {
          v.pose = dp < 5 ? 'stand' : 'work';
          if (dp < 7) this._face(v, p.x, p.y, dt);
          else { const d = v.work.dir; let dd = d - v.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); v.dir += dd * Math.min(1, dt * 2); }
          v.workT += dt;
          // saludo espontáneo al pasar cerca
          if (dp < 6 && !v.say && Math.random() < dt * 0.06) v.speak(v.def.idle[(Math.random() * v.def.idle.length) | 0], 3);
        }
      } else v.pose = 'stand';
      v.inspect06 = !!(arrived && rt?.st === 'break' && v.rt.kind === 'box' && this.delivery && this.supplyT === 6 && Math.hypot(v.x - v.rt.dest.x, v.y - v.rt.dest.y) < 0.45);
      v.drink = Math.max(0, v.drink - dt);
    }

    // conversaciones junto al fuego (sólo si el jugador puede oírlas)
    if (gather && near < 26 && p.floor === FL.SURFACE) {
      this.chatT -= dt;
      if (this.chatT <= 0) {
        if (!this.chat) {
          this.chat = { lines: this._pickChat(game, near), i: 0 };
        }
        const [who, text] = this.chat.lines[this.chat.i++];
        const v = this.vendor(who);
        if (v) v.speak(text, 3.6);
        if (this.chat.i >= this.chat.lines.length) { this.chat = null; this.chatT = 9 + Math.random() * 8; }
        else this.chatT = 3.4;
      }
    }
  }

  _pickChat(game, near) {
    if (near < 6 && Math.random() < 0.35) {
      const [who, text] = TO_PLAYER[(Math.random() * TO_PLAYER.length) | 0];
      return [[who, text]];
    }
    const ctx = CHATS_PLAYER.filter((c) => c.when(game) && !this.usedChats.has(c));
    if (ctx.length && Math.random() < 0.6) { const c = ctx[0]; this.usedChats.add(c); return c.lines; }
    const c = CHATS[this.chatIdx++ % CHATS.length];
    return c;
  }
}
