/* =============================================================
   EXP-01B §5 — Vestido de la Región 3: los que llegaron antes.

   Sólo datos (sin three.js). La capa que los coloca está en
   src/vestido.js; el aspecto, en src/vestido3d.js.

   ESCENAS: cómo murió cada uno. La pose decide el cuerpo; el ajuar,
   lo que tiene alrededor. Ninguna escena se repite igual: la capa
   reparte poses, ajuar y giro con su propio azar, y cada texto tiene
   variantes. Los textos son cortos y dejan una pregunta (§8).

   Todo está preparado para los modelos nuevos de esqueletos, mochilas
   y equipo (M13-B): src/vestido3d.js expone setDressModel(tipo, fn).
   ============================================================= */

/** Poses del cuerpo (el dibujo de cada una está en vestido3d). */
export const POSES = ['sentado', 'acurrucado', 'boca_abajo', 'de_espaldas', 'bajo_escombro', 'partido', 'sobre_mesa', 'guardia'];

/** Cómo murieron. pose: la del cuerpo; ajuar: piezas cerca; mochila: deja una mochila que se puede registrar. */
export const ESCENAS = {
  refugio: {
    name: 'Murió refugiándose', pose: 'sentado', ajuar: ['manta', 'farol'], mochila: 0.5,
    text: [
      'Sentado contra la piedra, con la manta subida hasta el pecho. El farol se apagó antes que él.',
      'Se metió aquí para esperar a que pasara. Tiene los dedos en los oídos.',
      'Contra el muro, mirando a la entrada. A su lado, siete rayas en la piedra y una octava sin terminar.',
    ],
  },
  acurrucado: {
    name: 'Escondido hasta el final', pose: 'acurrucado', ajuar: ['farol'], mochila: 0.3,
    text: [
      'Encogido al fondo de la galería ciega, abrazado a las rodillas. Nadie le encontró. Ni él a la salida.',
      'Hecho un ovillo donde la galería se estrecha. Lleva la cara tapada con el brazo, como si no quisiera ver algo.',
    ],
  },
  huida: {
    name: 'Intentó escapar', pose: 'boca_abajo', ajuar: ['mochila_caida'], mochila: 1,
    text: [
      'Boca abajo, con un brazo estirado hacia la salida. Dejó caer la mochila dos pasos atrás para correr más.',
      'Cayó corriendo. Las botas apuntan hacia donde venía; la mano, hacia donde no llegó.',
      'Arrastró la pierna un buen trecho: se ve el surco. Le faltaban cuatro metros.',
    ],
  },
  sorpresa: {
    name: 'Sorprendido en la expedición', pose: 'de_espaldas', ajuar: ['espada_rota', 'olla'], mochila: 0.6,
    text: [
      'De espaldas junto a la hoguera, la olla volcada. Ni siquiera se levantó.',
      'Tenía la espada a medio sacar. Se partió por la mitad, de un solo golpe.',
      'Cayó de espaldas con el escudo aún en el brazo. El escudo tiene tres cortes paralelos.',
    ],
  },
  atrapado: {
    name: 'Atrapado por el derrumbe', pose: 'bajo_escombro', ajuar: ['pico'], mochila: 0,
    text: [
      'Sólo asoman las piernas bajo las piedras. El pico está al lado: estaba cavando hacia arriba.',
      'El techo cayó sobre él. Alguien intentó sacarle: hay piedras apartadas y una cuerda atada a su tobillo.',
    ],
  },
  guardia: {
    name: 'Guardaba el almacén', pose: 'guardia', ajuar: ['lanza'], mochila: 0,
    text: [
      'Sentado en una caja, con la lanza apoyada en el hombro. Guardaba el almacén. El almacén está vacío.',
      'Murió de guardia. Delante tiene un trazo de tiza en el suelo: «NO PASAR». Del otro lado, nada.',
    ],
  },
  cartografo: {
    name: 'El cartógrafo', pose: 'sobre_mesa', ajuar: ['mesa', 'mapa'], mochila: 0,
    text: [
      'Cayó sobre su mesa, con el carboncillo aún en la mano. Dejó un mapa a medio hacer.',
      'Dormido sobre el mapa para siempre. Hay una zona que tachó tantas veces que rompió el papel.',
    ],
  },
  duelo: {
    name: 'Partido en dos', pose: 'partido', ajuar: ['escudo_roto', 'espada_rota'], mochila: 0,
    text: [
      'Partido en dos de un solo tajo, escudo incluido. El corte en la piedra de debajo sigue igual de limpio.',
      'Las dos mitades están a un metro una de otra. No hay marcas de garras: sólo un corte, muy recto.',
      'Le cortaron a la altura de la cintura, y la piedra con él. ¿Qué hoja hace eso?',
    ],
  },
};

/** Restos de pelea sin cuerpo (Paso del Verdugo). */
export const RESTOS_TEXT = [
  'Armas partidas por todas partes. Todas con el mismo corte, limpio y muy ancho.',
  'Un yelmo aplastado como una lata. Dentro no queda nada.',
];

/** Mensajes antiguos escritos en los muros (cortos, sin explicar nada). */
export const MENSAJES = [
  '«SI OYES EL ARRASTRE, NO CORRAS. ESCÓNDETE.»',
  '«Por aquí no. Volvimos tres. Somos dos.»',
  '«Las cuerdas del techo aguantan. Las del suelo, no.»',
  '«Día 9. La galería del norte no acaba. Lía dice que se mueve.»',
  '«Dejad aquí lo que no podáis cargar. Volveremos.» (Nadie volvió.)',
  '«No leáis los carteles de abajo.»',
  '«Contad los pasos. Si cambian, no es el mismo pasillo.»',
  '«La puerta tapiada la cerramos nosotros. No la abráis.»',
];

/** Puertas bloqueadas (tapiadas desde este lado). Texto al examinarlas. */
export const TAPIADA_TEXT = [
  'Una puerta tapiada con tablones clavados desde este lado. Alguien quería que lo de dentro se quedara dentro.',
  'Tablas, una viga cruzada y piedras apiladas contra la puerta. En la madera, arañazos… por el otro lado.',
];

/** Mapas incompletos: qué revelan al leerlos (una parte de otro sector, con huecos). */
export const MAPA = {
  holes: 0.35,     // fracción de trozos que faltan (el papel está roto o tachado)
  text: (name) => `Un mapa a medio dibujar: ${name}. Faltan trozos, y una zona está tachada con rabia. Lo copias en el tuyo.`,
};

/** Mochilas: lo que llevaban (materiales que sirven para reparar refugios). */
export const MOCHILA = {
  loot: [['madera', 1, 3], ['fibra', 1, 2], ['piedra', 0, 2], ['cuero', 0, 1]],
  coins: [2, 8],
  text: [
    'Una mochila podrida. Dentro, tablillas, cuerda vieja y algo de comida que ya no es comida.',
    'La mochila de alguien que pensaba volver: todo ordenado, todo atado.',
    'Una mochila rajada de arriba abajo. Lo que quedó dentro, está.',
  ],
};

/** Edificios del Distrito preparados para futuros habitantes (§5-E): rol por tipo de edificio. */
export const HABITANTES = {
  taller: 'herrero',
  casa: ['comerciante', 'curandero', 'explorador'],
  almacen: 'comerciante',
};
