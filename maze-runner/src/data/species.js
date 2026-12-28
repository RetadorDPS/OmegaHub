/* =============================================================
   Maze Runner — Catálogo de especies (Misión 6B, parte 1, §17–32)

   Una ESPECIE es una capa encima de la variante base de una criatura
   (src/entities.js VARIANTS). La variante base decide la mecánica que ya
   existía (la coraza frontal de 'bruto', las distancias de 'escupidor', el
   retroceso del 'acechador'); la especie decide TODO lo demás:

     · cifras propias (vida, daño, velocidad, sentidos, experiencia, tamaño);
     · silueta propia (plan del modelo en src/beast3d.js);
     · ataques propios (ATK de entities.js: bite, swipe, lunge, leap, slam,
       spit, charge, spore);
     · comportamientos (src/behaviors.js), DISTINTOS de día y de noche: la
       noche no es «más vida y más daño», es otra conducta (el lobo que de
       día descansa en su guarida y sólo defiende su terreno, de noche caza
       en manada; el centinela que de día es una estatua y de noche camina);
     · actividad natural (descansar, comer, dormir, vigilar, esconderse,
       moverse en grupo), guarida y señales de peligro;
     · botín por especie (src/fauna.js speciesLoot, con región, nivel y
       dificultad).

   Las criaturas con especie sólo aparecen en las Ruinas Exteriores (la
   Región 1 conserva sus Grievers y su azar). Ver src/population.js.
   ============================================================= */

/** Los 10 comportamientos de la §21 (src/behaviors.js). */
export const BEHAVIORS = {
  errante: 'Recorre su zona sin rumbo fijo y se aleja mucho de su guarida.',
  territorial: 'Avisa (se planta, gruñe) cuando entras en su terreno; si no te vas, ataca. No te persigue fuera.',
  depredador: 'Te busca activamente: sigue tu rastro aunque no te vea.',
  presa: 'Huye en cuanto te ve u oye; sólo se defiende acorralada.',
  carronero: 'Come de los restos; acecha a distancia a los corredores heridos y ataca cuando flaquean.',
  guardian: 'No se aparta de lo que guarda (un cofre, una guarida, una puerta).',
  emboscador: 'Espera escondido (en el agua, en el muro, bajo tierra) y salta cuando pasas cerca.',
  cazador_manada: 'Caza en grupo con un jefe: te rodea, ataca por turnos, se retira si pierde y se reagrupa.',
  nocturno: 'De día duerme o se esconde; de noche sale.',
  solitario: 'Evita a las demás criaturas y no acude a sus llamadas.',
};

/** Actividades naturales (§19): cómo se le encuentra cuando no caza. */
export const ACTS = {
  roam: 'en movimiento',
  rest: 'descansando',
  feed: 'comiendo',
  sleep: 'durmiendo',
  guard: 'vigilando',
  hide: 'escondido',
};

/*
 * Campos de cada especie:
 *   name, plural, desc            textos (bestiario y avisos)
 *   base                          variante base (mecánica heredada)
 *   plan                          silueta (src/beast3d.js)
 *   hp dmg spd sense xp scale rad cifras relativas al Griever común
 *   biomes                        biomas de la expansión donde vive
 *   danger [min, max]             peligro de sector donde aparece
 *   group [min, max]              tamaño del grupo (manada, bandada, pareja)
 *   lair                          tipo de guarida (o null)
 *   critter                       pequeña (cuenta medio en el tope de activas)
 *   day / night                   perfil: { beh, act, atk, see, hear, glow, hidden }
 *       beh    comportamientos activos en ese momento
 *       act    actividad por defecto cuando está tranquila
 *       atk    { near, nearR, far, farR: [min, max], farSee }
 *       see / hear  multiplicadores de los sentidos
 *       hidden 'park' = no está (escondida fuera del mapa) · 'sub' = sumergida
 *              · 'wall' = pegada al muro · 'stone' = estatua
 *       ambushR  alcance de la emboscada
 *       terrR    radio del territorio
 *   loot   { mats: [[mat, prob, min, max]], food, meds, scrap: [min, max], gear }
 *          (M6B-2: el hueso de las bestias va al final de `mats` para no mover las tiradas de antes)
 *   tell   cómo reconocer el peligro (bestiario)
 */
export const SPECIES = {
  lobo: {
    name: 'Lobo de corteza', plural: 'Lobos de corteza', base: 'acechador', plan: 'lobo',
    desc: 'Lobos flacos con el pelo apelmazado de resina y corteza. La manada sigue a un jefe más grande, con una crin clara.',
    hp: 0.62, dmg: 0.72, spd: 1.12, sense: 1.1, xp: 0.75, scale: 1, rad: 0.8,
    biomes: ['bosque', 'ruinas'], danger: [1, 4], group: [3, 5], lair: 'madriguera',
    day: { beh: ['territorial', 'cazador_manada'], act: 'rest', terrR: 13, see: 0.9, hear: 1,
      atk: { near: 'bite', nearR: 2.1, far: 'leap', farR: [3.6, 7], farSee: true } },
    night: { beh: ['depredador', 'cazador_manada'], act: 'roam', see: 1.25, hear: 1.2, glow: 'eyes',
      atk: { near: 'bite', nearR: 2.1, far: 'leap', farR: [3.6, 9.5], farSee: true } },
    loot: { mats: [['cuero', 0.85, 1, 2], ['hueso', 0.6, 1, 2]], food: 0.3, scrap: [2, 5], gear: 0.6 },
    tell: 'Huesos roídos y arañazos en la entrada de su madriguera. Si uno aúlla, el resto viene.',
  },
  jabali: {
    name: 'Jabalí musgoso', plural: 'Jabalíes musgosos', base: 'comun', plan: 'jabali',
    desc: 'Un jabalí enorme con musgo en el lomo y colmillos amarillos. Hoza la tierra buscando raíces y no tolera intrusos.',
    hp: 1.1, dmg: 1.05, spd: 1.0, sense: 0.85, xp: 0.9, scale: 1, rad: 1.0,
    biomes: ['bosque', 'pantano'], danger: [1, 3], group: [1, 3], lair: 'hozadero',
    day: { beh: ['territorial'], act: 'feed', terrR: 10, see: 0.8, hear: 0.9,
      atk: { near: 'swipe', nearR: 2.3, far: 'charge', farR: [4.5, 12], farSee: true } },
    night: { beh: ['territorial', 'solitario'], act: 'sleep', terrR: 7, see: 0.6, hear: 0.8,
      atk: { near: 'swipe', nearR: 2.3, far: 'charge', farR: [4.5, 10], farSee: true } },
    loot: { mats: [['cuero', 0.75, 1, 2], ['hueso', 0.7, 1, 2]], food: 0.85, scrap: [1, 3], gear: 0.4 },
    tell: 'Tierra levantada y raíces mordidas. Escarba con la pata antes de embestir: apártate de lado y que se estampe contra el muro.',
  },
  liebre: {
    name: 'Liebre de ceniza', plural: 'Liebres de ceniza', base: 'comun', plan: 'liebre',
    desc: 'Liebres grises como la ceniza, de orejas enormes. Pastan en grupo en los claros y desaparecen al menor ruido.',
    hp: 0.14, dmg: 0.2, spd: 1.38, sense: 1.25, xp: 0.15, scale: 1, rad: 0.45, critter: true,
    biomes: ['bosque', 'ruinas', 'pantano'], danger: [1, 4], group: [2, 4], lair: null,
    day: { beh: ['presa'], act: 'feed', see: 1, hear: 1.3, fearR: 13,
      atk: { near: 'bite', nearR: 1.4 } },
    night: { beh: ['presa', 'nocturno'], act: 'sleep', see: 0.7, hear: 1.4, fearR: 9,
      atk: { near: 'bite', nearR: 1.4 } },
    loot: { mats: [['cuero', 0.4, 1, 1], ['hueso', 0.35, 1, 1]], food: 0.95, scrap: [0, 0], gear: 0 },
    tell: 'Inofensiva. Acércate agachado y despacio, o usa el arco.',
  },
  caiman: {
    name: 'Caimán de lodo', plural: 'Caimanes de lodo', base: 'bruto', plan: 'caiman',
    desc: 'Un reptil cubierto de placas de barro seco. De día toma el sol en la orilla; de noche se hunde en el agua y espera.',
    hp: 1.3, dmg: 1.22, spd: 0.86, sense: 0.9, xp: 1.4, scale: 1, rad: 1.05,
    biomes: ['pantano'], danger: [2, 4], group: [1, 2], lair: 'charca',
    day: { beh: ['territorial'], act: 'rest', terrR: 8, see: 0.55, hear: 0.6,
      atk: { near: 'bite', nearR: 2.6, far: 'lunge', farR: [3, 5.5], farSee: true } },
    night: { beh: ['emboscador'], act: 'hide', hidden: 'sub', ambushR: 6.5, see: 0.9, hear: 1.1, glow: 'eyes',
      atk: { near: 'bite', nearR: 2.6, far: 'lunge', farR: [2.5, 6.5], farSee: false } },
    loot: { mats: [['cuero', 1, 1, 3], ['hueso', 0.8, 1, 3]], food: 0.5, scrap: [2, 6], gear: 0.8 },
    tell: 'Placas duras por delante: rodéalo. De noche sólo se le ven los ojos sobre el agua.',
  },
  sapo: {
    name: 'Sapo ácido', plural: 'Sapos ácidos', base: 'escupidor', plan: 'sapo',
    desc: 'Un sapo del tamaño de un perro con dos sacos de ácido que brillan en la oscuridad. De día duerme medio enterrado.',
    hp: 0.6, dmg: 0.8, spd: 0.8, sense: 1, xp: 0.8, scale: 1, rad: 0.75,
    biomes: ['pantano', 'cavernas'], danger: [1, 4], group: [1, 3], lair: 'charca',
    day: { beh: ['solitario'], act: 'sleep', see: 0.4, hear: 0.5,
      atk: { near: 'swipe', nearR: 2.0, far: 'spit', farR: [3.5, 11], farSee: true } },
    night: { beh: ['territorial', 'nocturno'], act: 'roam', terrR: 15, see: 1.1, hear: 1.1, glow: 'sacs',
      atk: { near: 'swipe', nearR: 2.0, far: 'spit', farR: [3.5, 15], farSee: true } },
    loot: { mats: [['cuero', 0.55, 1, 1], ['aguijon', 0.25, 1, 1]], food: 0.15, scrap: [1, 3], gear: 0.3 },
    tell: 'Los sacos se iluminan justo antes de escupir. De día se le puede pasar al lado sin despertarlo.',
  },
  zancudo: {
    name: 'Zancudo gigante', plural: 'Zancudos gigantes', base: 'acechador', plan: 'zancudo',
    desc: 'Un insecto de patas larguísimas y alas de vidrio sucio. Sólo sale de noche, en enjambres pequeños, y busca sangre.',
    hp: 0.34, dmg: 0.55, spd: 1.2, sense: 1.15, xp: 0.45, scale: 1, rad: 0.6, critter: true,
    biomes: ['pantano', 'bosque'], danger: [2, 4], group: [2, 4], lair: null,
    day: { beh: ['nocturno'], act: 'hide', hidden: 'park', see: 0, hear: 0 },
    night: { beh: ['nocturno', 'depredador', 'cazador_manada'], act: 'roam', see: 1.1, hear: 1.3, fly: 1.6,
      atk: { near: 'bite', nearR: 1.9, far: 'leap', farR: [3, 7], farSee: true } },
    loot: { mats: [['aguijon', 0.6, 1, 1]], food: 0, scrap: [0, 2], gear: 0.15 },
    tell: 'Zumbido agudo en la oscuridad. Frágiles: un golpe los derriba.',
  },
  centinela: {
    name: 'Centinela de piedra', plural: 'Centinelas de piedra', base: 'bruto', plan: 'centinela',
    desc: 'Una figura de piedra con runas apagadas. De día parece una estatua más; si tocas lo que guarda, o cae la noche, despierta.',
    hp: 2.0, dmg: 1.3, spd: 0.66, sense: 0.8, xp: 2.2, scale: 1, rad: 1.1,
    biomes: ['ruinas', 'fortaleza'], danger: [2, 4], group: [1, 1], lair: 'santuario',
    day: { beh: ['guardian'], act: 'guard', hidden: 'stone', guardR: 4.5, see: 0, hear: 0,
      atk: { near: 'slam', nearR: 3.2 } },
    night: { beh: ['guardian', 'errante'], act: 'roam', guardR: 18, see: 0.9, hear: 0.8, glow: 'runes',
      atk: { near: 'slam', nearR: 3.2, far: 'charge', farR: [5, 9], farSee: true } },
    loot: { mats: [['hierro', 1, 1, 2], ['circuito', 0.45, 1, 1]], food: 0, scrap: [6, 12], gear: 1.6 },
    tell: 'Estatua con musgo arrancado alrededor de los pies y un cofre detrás. De piedra apenas le haces nada: espera a que se le abra la coraza o pásalo de largo.',
  },
  carronero: {
    name: 'Carroñero de huesos', plural: 'Carroñeros de huesos', base: 'comun', plan: 'carronero',
    desc: 'Una bestia encorvada, de lomo caído y crin de cerdas. Come lo que otros dejan y sigue de lejos a los corredores heridos.',
    hp: 0.72, dmg: 0.82, spd: 1.04, sense: 1.15, xp: 0.8, scale: 1, rad: 0.85,
    biomes: ['ruinas', 'fortaleza', 'bosque'], danger: [1, 4], group: [2, 3], lair: 'osario',
    day: { beh: ['carronero'], act: 'feed', see: 0.85, hear: 1,
      atk: { near: 'bite', nearR: 2.1, far: 'lunge', farR: [3, 5.5], farSee: true } },
    night: { beh: ['carronero', 'depredador'], act: 'roam', see: 1.1, hear: 1.2, glow: 'eyes',
      atk: { near: 'bite', nearR: 2.1, far: 'lunge', farR: [3, 6.5], farSee: true } },
    loot: { mats: [['cuero', 0.6, 1, 1], ['hueso', 0.5, 1, 2]], food: 0.2, scrap: [3, 7], gear: 0.6 },
    tell: 'Si te sigue a distancia es que te ve débil. Cúrate o plántale cara: es cobarde mientras estés entero.',
  },
  ciempies: {
    name: 'Ciempiés de muro', plural: 'Ciempiés de muro', base: 'acechador', plan: 'ciempies',
    desc: 'Un ciempiés largo como un hombre, del color de la piedra. Se pega a los muros y cae sobre quien pasa.',
    hp: 0.55, dmg: 0.9, spd: 1.15, sense: 1, xp: 0.8, scale: 1, rad: 0.7,
    biomes: ['ruinas', 'cavernas', 'fortaleza'], danger: [1, 4], group: [1, 2], lair: 'grieta',
    day: { beh: ['emboscador'], act: 'hide', hidden: 'wall', ambushR: 4.5, see: 0.6, hear: 0.8,
      atk: { near: 'bite', nearR: 2.0, far: 'leap', farR: [2.2, 5.5], farSee: false } },
    night: { beh: ['errante', 'depredador'], act: 'roam', see: 1, hear: 1.1,
      atk: { near: 'bite', nearR: 2.0, far: 'leap', farR: [3, 6.5], farSee: true } },
    loot: { mats: [['aguijon', 0.7, 1, 1], ['cuero', 0.3, 1, 1]], food: 0, scrap: [1, 4], gear: 0.35 },
    tell: 'Una sombra alargada en el muro que no está en los demás. De día, pasa por el centro del pasillo.',
  },
  reptador: {
    name: 'Reptador ciego', plural: 'Reptadores ciegos', base: 'comun', plan: 'reptador',
    desc: 'Una larva pálida y enorme, sin ojos, con palpos en la boca. Vive en las criptas: de día duerme enterrada y sale si pisas encima; de noche recorre los túneles cazando por el oído.',
    hp: 1.0, dmg: 1.08, spd: 0.92, sense: 1, xp: 1.1, scale: 1, rad: 0.85,
    biomes: ['cavernas'], danger: [2, 4], group: [1, 1], lair: 'nido',
    day: { beh: ['solitario', 'emboscador'], act: 'hide', hidden: 'sub', ambushR: 3.4, see: 0, hear: 1.4, blind: true,
      atk: { near: 'bite', nearR: 2.2 } },
    night: { beh: ['solitario', 'depredador'], act: 'roam', see: 0, hear: 1.9, blind: true,
      atk: { near: 'bite', nearR: 2.2, far: 'lunge', farR: [3, 6], farSee: false } },
    loot: { mats: [['cuero', 0.6, 1, 2], ['circuito', 0.25, 1, 1], ['hueso', 0.4, 1, 1]], food: 0, scrap: [2, 5], gear: 0.5 },
    tell: 'Ciego: la luz no le importa, el ruido sí. Agachado y quieto no te encuentra.',
  },
  escarabajo: {
    name: 'Escarabajo acorazado', plural: 'Escarabajos acorazados', base: 'bruto', plan: 'escarabajo',
    desc: 'Un escarabajo del tamaño de un carro con el caparazón de reflejos metálicos. Se instala junto a cofres y metal viejo.',
    hp: 1.5, dmg: 0.9, spd: 0.76, sense: 0.85, xp: 1.3, scale: 1, rad: 1.05,
    biomes: ['cavernas', 'fortaleza', 'ruinas'], danger: [2, 4], group: [1, 1], lair: null,
    day: { beh: ['guardian'], act: 'guard', guardR: 7, see: 0.8, hear: 0.8,
      atk: { near: 'swipe', nearR: 2.6, far: 'charge', farR: [4, 8], farSee: true } },
    night: { beh: ['errante'], act: 'feed', see: 0.7, hear: 0.8,
      atk: { near: 'swipe', nearR: 2.6, far: 'charge', farR: [4, 8], farSee: true } },
    loot: { mats: [['hierro', 0.8, 1, 2], ['circuito', 0.5, 1, 1]], food: 0, scrap: [4, 9], gear: 1.0 },
    tell: 'De frente es un muro. Por detrás, el caparazón no cubre las patas.',
  },
  ariete: {
    name: 'Ariete de los Contrafuertes', plural: 'Arietes de los Contrafuertes', base: 'bruto', plan: 'ariete',
    desc: 'Un carnero enorme de cuernos enroscados que pasta entre los contrafuertes. Embiste a todo lo que se acerca a su rebaño.',
    hp: 1.75, dmg: 1.35, spd: 0.96, sense: 0.9, xp: 1.6, scale: 1.0, rad: 1.15,
    biomes: ['bosque', 'fortaleza', 'ruinas'], danger: [2, 4], group: [1, 2], lair: 'hozadero',
    day: { beh: ['territorial'], act: 'feed', terrR: 14, see: 0.95, hear: 0.9,
      atk: { near: 'swipe', nearR: 2.6, far: 'charge', farR: [5, 14], farSee: true } },
    night: { beh: ['solitario'], act: 'sleep', see: 0.5, hear: 0.7,
      atk: { near: 'swipe', nearR: 2.6, far: 'charge', farR: [5, 10], farSee: true } },
    loot: { mats: [['cuero', 1, 2, 3], ['hueso', 0.75, 2, 3]], food: 0.75, scrap: [2, 5], gear: 0.6 },
    tell: 'Baja la cabeza y escarba antes de embestir. Si falla y da contra un muro, queda aturdido.',
  },
  guardia: {
    name: 'Guardia de hierro', plural: 'Guardias de hierro', base: 'bruto', plan: 'guardia',
    desc: 'Una armadura vacía que sigue haciendo la ronda de un cuartel que ya no existe. Su visor brilla cuando te ve.',
    hp: 2.4, dmg: 1.45, spd: 0.8, sense: 0.95, xp: 3, scale: 1, rad: 1.1,
    biomes: ['fortaleza'], danger: [3, 4], group: [1, 1], lair: 'armeria',
    day: { beh: ['guardian'], act: 'guard', guardR: 10, see: 1, hear: 0.9, glow: 'visor',
      atk: { near: 'slam', nearR: 3.2, far: 'charge', farR: [4.5, 9], farSee: true } },
    night: { beh: ['guardian', 'errante'], act: 'roam', guardR: 24, see: 1.15, hear: 1, glow: 'visor',
      atk: { near: 'slam', nearR: 3.2, far: 'charge', farR: [4.5, 10], farSee: true } },
    loot: { mats: [['hierro', 1, 2, 3], ['circuito', 0.6, 1, 2]], food: 0, scrap: [10, 18], gear: 2.4 },
    tell: 'Coraza completa por delante. Sus golpes son lentos: esquiva y busca la espalda.',
  },
  murcielago: {
    name: 'Murciélago de cripta', plural: 'Murciélagos de cripta', base: 'acechador', plan: 'murcielago',
    desc: 'Murciélagos grandes como un gato que cuelgan del techo de las criptas. La luz o el ruido levantan a toda la colonia.',
    hp: 0.2, dmg: 0.36, spd: 1.3, sense: 1.2, xp: 0.25, scale: 1, rad: 0.5, critter: true,
    biomes: ['cavernas'], danger: [1, 4], group: [3, 6], lair: 'guano',
    day: { beh: ['nocturno', 'cazador_manada'], act: 'sleep', see: 0.3, hear: 0.6, lightWake: true, fly: 2.6,
      atk: { near: 'bite', nearR: 1.7, far: 'leap', farR: [2.5, 6], farSee: true } },
    night: { beh: ['cazador_manada', 'depredador'], act: 'roam', see: 1, hear: 1.3, fly: 1.8,
      atk: { near: 'bite', nearR: 1.7, far: 'leap', farR: [2.5, 6], farSee: true } },
    loot: { mats: [['cuero', 0.3, 1, 1], ['hueso', 0.25, 1, 1]], food: 0, scrap: [0, 1], gear: 0.05 },
    tell: 'Guano en el suelo: hay colonia encima. No apuntes la linterna al techo.',
  },
  hongo: {
    name: 'Bejín de esporas', plural: 'Bejines de esporas', base: 'escupidor', plan: 'hongo',
    desc: 'Un hongo hinchado del tamaño de un barril, con patas de raíz. De día está cerrado y dormido; de noche se abre, brilla y revienta una nube de esporas en cuanto te acercas.',
    hp: 0.55, dmg: 0.5, spd: 0, sense: 0.8, xp: 0.5, scale: 1, rad: 0.9,
    biomes: ['pantano', 'cavernas', 'bosque'], danger: [1, 4], group: [1, 3], lair: null, sessile: true,
    day: { beh: ['guardian'], act: 'sleep', see: 0.4, hear: 0.5,
      atk: { near: 'spore', nearR: 2.6 } },
    night: { beh: ['guardian'], act: 'guard', see: 0.8, hear: 0.8, glow: 'spores',
      atk: { near: 'spore', nearR: 4.4 } },
    loot: { mats: [], food: 0.6, meds: 0.2, scrap: [0, 1], gear: 0 },
    tell: 'Inmóvil. De día, un golpe por sorpresa lo revienta; de noche, mátalo de lejos o rodéalo a más de cuatro pasos.',
  },
  /* ---- M6C (E2, §2): especies nuevas de la capa 2 de población (src/population.js,
     flujo de azar propio 'm6c:pop', ids `${sector}.e…`). layer: 2 = no entran en
     el reparto de la capa 1, así que las criaturas de antes no cambian de sitio. ---- */
  arana: {
    name: 'Araña tejedora', plural: 'Arañas tejedoras', base: 'acechador', plan: 'arana', layer: 2,
    desc: 'Una araña del tamaño de un perro, de patas largas y abdomen veteado. Teje telas entre los muros y espera en lo alto; de noche baja a cazar y lanza hilos que pegan.',
    hp: 0.6, dmg: 0.78, spd: 1.08, sense: 1.05, xp: 0.85, scale: 1, rad: 0.75,
    biomes: ['cavernas', 'ruinas', 'bosque'], danger: [2, 4], group: [1, 2], lair: 'telar',
    day: { beh: ['emboscador', 'guardian'], act: 'hide', hidden: 'wall', ambushR: 5, see: 0.7, hear: 1.1,
      atk: { near: 'bite', nearR: 1.9, far: 'web', farR: [3.5, 9], farSee: true } },
    night: { beh: ['depredador', 'errante'], act: 'roam', see: 1.15, hear: 1.2, glow: 'eyes',
      atk: { near: 'bite', nearR: 1.9, far: 'web', farR: [3.5, 11], farSee: true } },
    loot: { mats: [['seda', 0.85, 1, 2], ['aguijon', 0.45, 1, 1]], food: 0, scrap: [1, 3], gear: 0.35 },
    tell: 'Hilos blancos entre los muros y bultos colgando. Su tela pega: si te alcanza un hilo, corre en zigzag hasta soltarte.',
  },
  serpiente: {
    name: 'Serpiente de ciénaga', plural: 'Serpientes de ciénaga', base: 'acechador', plan: 'serpiente', layer: 2,
    desc: 'Una serpiente gruesa como un brazo, verde oliva con anillos negros. Toma el sol en las piedras y muerde con veneno si la pisas.',
    hp: 0.42, dmg: 0.62, spd: 1.0, sense: 0.95, xp: 0.6, scale: 1, rad: 0.55, critter: true,
    biomes: ['pantano', 'bosque'], danger: [1, 4], group: [1, 2], lair: null,
    day: { beh: ['territorial', 'solitario'], act: 'rest', terrR: 4, see: 0.7, hear: 0.6,
      atk: { near: 'poison', nearR: 2.0, far: 'lunge', farR: [2.4, 4.2], farSee: true } },
    night: { beh: ['emboscador', 'solitario'], act: 'hide', hidden: 'sub', ambushR: 2.6, see: 0.5, hear: 1.1,
      atk: { near: 'poison', nearR: 2.0 } },
    loot: { mats: [['cuero', 0.55, 1, 1], ['veneno', 0.6, 1, 1]], food: 0.35, scrap: [0, 1], gear: 0.1 },
    tell: 'Sisea y se enrosca antes de morder. Su veneno quema un rato: no la pises y rodéala a más de dos pasos.',
  },
  rata: {
    name: 'Rata de cloaca', plural: 'Ratas de cloaca', base: 'comun', plan: 'rata', layer: 2,
    desc: 'Ratas grandes como gatos, sarnosas y de cola pelada. Una sola huye; en enjambre se envalentonan y te comen los talones.',
    hp: 0.16, dmg: 0.3, spd: 1.18, sense: 1.1, xp: 0.18, scale: 1, rad: 0.42, critter: true,
    biomes: ['ruinas', 'fortaleza', 'cavernas'], danger: [1, 4], group: [3, 5], lair: 'basurero',
    day: { beh: ['carronero', 'nocturno'], act: 'sleep', see: 0.6, hear: 1,
      atk: { near: 'bite', nearR: 1.5 } },
    night: { beh: ['carronero', 'cazador_manada'], act: 'roam', see: 1, hear: 1.25, glow: 'eyes',
      atk: { near: 'bite', nearR: 1.5, far: 'leap', farR: [2, 4], farSee: true } },
    loot: { mats: [['cuero', 0.25, 1, 1], ['hueso', 0.2, 1, 1]], food: 0.15, scrap: [0, 1], gear: 0 },
    tell: 'Excrementos y basura removida. Solas huyen; en grupo atacan: pégate a un muro y que no te rodeen.',
  },
};

/** Las cinco criaturas que ya existían (su propia silueta y su IA): cuentan en el catálogo. */
export const LEGACY_SPECIES = {
  comun: { name: 'Griever', plan: 'griever', biomes: ['clasico', 'ruinas', 'bosque', 'fortaleza', 'pantano'], beh: ['errante', 'depredador'] },
  acechador: { name: 'Acechador', plan: 'griever (ligero)', biomes: ['clasico', 'ruinas', 'bosque', 'cavernas'], beh: ['emboscador', 'depredador'] },
  bruto: { name: 'Bruto', plan: 'griever (blindado)', biomes: ['ruinas', 'fortaleza'], beh: ['territorial'] },
  escupidor: { name: 'Escupidor', plan: 'griever (saco de ácido)', biomes: ['fortaleza', 'cavernas'], beh: ['territorial'] },
  palido: { name: 'Pálido', plan: 'humanoide sin ojos', biomes: ['clasico'], beh: ['emboscador', 'nocturno', 'cazador_manada'] },
};

// Población solitaria de las Ruinas Exteriores. Reutiliza el botín y las
// curvas de una presa, un acechador y un territorial de su mismo rango.
SPECIES.zorro = {
  ...SPECIES.liebre, layer: 3, plan: 'zorro', name: 'Zorro de los contrafuertes', plural: 'Zorros de los contrafuertes',
  biomes: ['bosque'], group: [1, 1], desc: 'Un solitario de patas oscuras. Rastrea las migas entre los árboles.',
  night: { ...SPECIES.liebre.night, act: 'roam' }, tell: 'Al oírte levanta la cola y huye por un camino lateral.',
};
SPECIES.lince = {
  ...SPECIES.lobo, layer: 3, plan: 'lince', name: 'Lincespino', plural: 'Lincespinos', group: [1, 1], lair: null,
  desc: 'Felino moteado del Foso Seco. Los pinceles de las orejas asoman entre los derrumbes.',
  day: { ...SPECIES.lobo.day, beh: ['territorial','solitario'] },
  night: { ...SPECIES.lobo.night, beh: ['depredador','solitario'] },
  tell: 'Caza solo al anochecer. Encoge el cuello justo antes del salto.',
};
SPECIES.oso = {
  ...SPECIES.jabali, layer: 3, plan: 'oso', name: 'Oso de los Arcos', plural: 'Osos de los Arcos', group: [1, 1], lair: null,
  biomes: ['bosque'], desc: 'De lomo pardo y hombros altos. Escarba entre las raíces en busca de larvas.',
  day: { ...SPECIES.jabali.day, atk: { near: 'swipe', nearR: 2.3 } },
  night: { ...SPECIES.jabali.night, atk: { near: 'swipe', nearR: 2.3 } },
  tell: 'Si se planta delante de ti está defendiendo su territorio. Dale espacio.',
};
// Visitantes de hábitat fijo. Comparten perfiles de conducta, no puntos de aparición.
for (const [id,name,plural,base,biome,hp,rad,tell] of [
  ['ciervo','Ciervo del lindero','Ciervos del lindero','liebre','bosque',.52,.83,'Detente si levanta la cabeza. Huye del ruido.'],
  ['castor','Castor del cauce','Castores del cauce','liebre','pantano',.28,.49,'Busca marcas de dientes entre los restos de madera.'],
  ['leopardo','Leopardo del foso','Leopardos del foso','lince','ruinas',.95,.85,'Caza a solas por la noche. Evita su salto lateralmente.'],
  ['depredador','Rastreador de raíces','Rastreadores de raíces','lince','bosque',1.22,.96,'Un cazador nocturno. No le des la espalda.'],
  ['ignarion','Ignarion','Ignariones','oso','ruinas',1.55,1.14,'Defiende la avenida. Tras el zarpazo deja el costado al descubierto.'],
  ['ciguena','Cigüeña de las ruinas','Cigüeñas de las ruinas','liebre','pantano',.29,.49,'Se aleja con el ruido. Es fauna pacífica.'],
  ['ave-azul','Ave azul','Aves azules','liebre','bosque',.24,.47,'Un vuelo repentino puede delatar a un cazador.'],
  ['libelula','Libélula de las ciénagas','Libélulas de las ciénagas','liebre','pantano',.18,.43,'Sobrevuela los senderos húmedos.']
]) {
  const b=SPECIES[base];
  SPECIES[id]={...b,layer:3,plan:id,name,plural,biomes:[biome],hp,rad,group:[1,1],tell,desc:name+'.',
    loot:b.critter?{mats:[],food:id==='libelula'?0:.4,scrap:[0,0],gear:0}:b.loot};
}
export const SPECIES_IDS = Object.keys(SPECIES);

/** Cifras de una especie con la forma de VARIANTS (las usa entities.js y rpg.js). */
const _V = {};
export function speciesV(id) {
  const S = SPECIES[id];
  if (!S) return null;
  return _V[id] || (_V[id] = { name: S.name, hp: S.hp, dmg: S.dmg, spd: S.spd, sense: S.sense, xp: S.xp, scale: S.scale || 1, rad: S.rad || 1, spec: id });
}

/** Perfil activo (día / noche) de una criatura con especie. Bajo tierra es siempre de noche. */
export function profileOf(id, night) {
  const S = SPECIES[id];
  return S ? (night ? S.night : S.day) : null;
}

/** Especies de un bioma para un sector de cierto peligro. */
export function speciesFor(biome, danger, layer = 1) {
  // EXP-01B: la Región 3 llega a peligro 5 y las especies están definidas hasta 4.
  // Para ELEGIR especie se usa como mucho 4 (el peligro 5 se nota en niveles y
  // rangos). En la R1 y la R2 nada pasa de 4: allí no cambia nada.
  danger = Math.min(danger, 4);
  return SPECIES_IDS.filter((id) => {
    const S = SPECIES[id];
    return (S.layer || 1) === layer && S.biomes.includes(biome) && danger >= S.danger[0] && danger <= S.danger[1];
  });
}

/** Comprobaciones estáticas (las usa tools/test-species.mjs). */
export function validateSpecies(ATK_KINDS, BASES) {
  const errs = [];
  const plans = new Set();
  for (const [id, S] of Object.entries(SPECIES)) {
    if (!BASES.includes(S.base)) errs.push(`${id}: variante base desconocida ${S.base}`);
    if (plans.has(S.plan)) errs.push(`${id}: silueta repetida ${S.plan}`);
    plans.add(S.plan);
    for (const k of ['day', 'night']) {
      const P = S[k];
      if (!P) { errs.push(`${id}: falta el perfil ${k}`); continue; }
      for (const b of P.beh || []) if (!BEHAVIORS[b]) errs.push(`${id}.${k}: comportamiento desconocido ${b}`);
      if (P.act && !ACTS[P.act]) errs.push(`${id}.${k}: actividad desconocida ${P.act}`);
      for (const a of [P.atk?.near, P.atk?.far]) if (a && !ATK_KINDS.includes(a)) errs.push(`${id}.${k}: ataque desconocido ${a}`);
    }
    if (!S.biomes?.length) errs.push(`${id}: sin bioma`);
  }
  return errs;
}
