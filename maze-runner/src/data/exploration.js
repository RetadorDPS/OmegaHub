/* =============================================================
   Misión 4B — Catálogo de exploración (ADR-015).

   ÚNICA fuente de verdad de lo que se explora en las Ruinas Exteriores:
   · POI_TYPES: los tipos de punto de interés (los de la M3 y los nuevos),
     con su persistencia, regeneración, interacción, mapa y peligro.
   · RESOURCES: el catálogo de recursos (identidad, rareza, procedencia,
     utilidad actual y prevista, valor de cambio).
   · HAZARDS: los peligros ambientales (señal, efecto, ajuste por dificultad).
   · SECRET_KINDS: las formas de esconder una sala secreta y sus pistas.
   · BIOME_EXPLORE: qué recursos, peligros, secretos y restos narrativos
     tiene cada bioma, y cuánto.
   · CREATURE_RULES: comportamiento de las criaturas según el bioma.
   · LORE: los textos de la narrativa ambiental (notas, inscripciones).
   · DIFF_EXPLORE: lo que cambia con la dificultad.

   Añadir un bioma, un recurso o un peligro = una entrada aquí: los sistemas
   (src/exploreworld.js, src/discovery.js, src/discovery3d.js) leen estos datos.
   Sólo datos: sin three.js ni DOM.
   ============================================================= */

/* ---------------------------------------------------------- puntos de interés */

/**
 * persist: 'permanent' (una vez hecho, para siempre) | 'regen' (vuelve en
 * `regenDays` días de juego) | 'none' (sólo se lee).
 * map: glifo en el mapa (null = no se dibuja). `mapWhen`: 'seen' (al verlo)
 * o 'found' (sólo cuando se ha usado/descubierto: nunca delata un secreto).
 * src: 'm3' para los tipos que ya existían (los gestiona src/expansion.js).
 */
export const POI_TYPES = {
  // --- de la Misión 3 (siguen en src/expansion.js; aquí para el registro común)
  chest: { name: 'Cofre', src: 'm3', persist: 'permanent', map: '▣', mapWhen: 'seen', danger: 0 },
  remains: { name: 'Restos', src: 'm3', persist: 'permanent', map: null, danger: 0 },
  mat: { name: 'Veta', src: 'm3', persist: 'regen', regenDays: 3, map: '⛏', mapWhen: 'seen', danger: 0 },
  refuge: { name: 'Refugio', src: 'm3', persist: 'none', map: '⌂', mapWhen: 'seen', danger: 0 },
  landmark: { name: 'Hito', src: 'm3', persist: 'permanent', map: '♜', mapWhen: 'seen', danger: 0 },
  lever: { name: 'Palanca', src: 'm3', persist: 'permanent', map: null, danger: 0 },
  crack: { name: 'Grieta (pasaje)', src: 'm3', persist: 'permanent', map: null, danger: 0 },
  sealed: { name: 'Puerta sellada', src: 'm3', persist: 'none', map: '⊘', mapWhen: 'seen', danger: 0 },
  gatesign: { name: 'Cartel', src: 'm3', persist: 'none', map: null, danger: 0 },
  // --- nuevos (Misión 4B)
  explorer: { name: 'Restos de un explorador', persist: 'permanent', map: '✝', mapWhen: 'found', danger: 0, interact: 'search' },
  skeleton: { name: 'Esqueleto', persist: 'permanent', map: null, danger: 0, interact: 'read' },
  camp: { name: 'Campamento destruido', persist: 'permanent', map: '⛺', mapWhen: 'found', danger: 0, interact: 'search' },
  inscription: { name: 'Inscripción', persist: 'permanent', map: 'ᚱ', mapWhen: 'found', danger: 0, interact: 'read' },
  altar: { name: 'Altar', persist: 'permanent', map: '⛩', mapWhen: 'found', danger: 1, interact: 'altar' },
  resource: { name: 'Recurso', persist: 'regen', map: null, danger: 0, interact: 'gather' },
  rare: { name: 'Recurso raro', persist: 'regen', regenDays: 6, map: '✧', mapWhen: 'seen', danger: 2, interact: 'gather' },
  secret: { name: 'Entrada oculta', persist: 'permanent', map: '⇢', mapWhen: 'found', danger: 0, interact: 'secret' },
  mechanism: { name: 'Mecanismo', persist: 'permanent', map: null, danger: 0, interact: 'mechanism' },
  symbol: { name: 'Piedra de símbolo', persist: 'permanent', map: null, danger: 0, interact: 'symbol' },
  mystery: { name: 'Puerta misteriosa', persist: 'permanent', map: '◈', mapWhen: 'seen', danger: 0, interact: 'mystery' },
  blocked: { name: 'Entrada bloqueada', persist: 'permanent', map: '▦', mapWhen: 'seen', danger: 0, interact: 'blocked' },
  vault: { name: 'Cámara del tesoro', persist: 'permanent', map: '✦', mapWhen: 'found', danger: 3, interact: 'vault' },
  cache: { name: 'Alijo escondido', persist: 'permanent', map: '▪', mapWhen: 'found', danger: 0, interact: 'vault' },
  // --- EXP-01B §8: la Vigilia (src/refugios.js)
  documento: { name: 'Documento', persist: 'permanent', map: null, danger: 0, interact: 'read' },
  sello: { name: 'El Sello', persist: 'permanent', map: '⊖', mapWhen: 'found', danger: 0, interact: 'read' },
  cartel: { name: 'Cartel', persist: 'permanent', map: null, danger: 0, interact: 'read' },
  rastro: { name: 'Rastro', persist: 'permanent', map: null, danger: 0, interact: 'read' },
  // --- EXP-01B §5: el vestido de la R3 (src/vestido.js)
  caido: { name: 'Restos de un explorador', persist: 'permanent', map: '✝', mapWhen: 'found', danger: 0, interact: 'read' },
  mochila: { name: 'Mochila', persist: 'permanent', map: null, danger: 0, interact: 'search' },
  mapa: { name: 'Mapa incompleto', persist: 'permanent', map: null, danger: 0, interact: 'search' },
  mensaje: { name: 'Mensaje en el muro', persist: 'permanent', map: null, danger: 0, interact: 'read' },
  tapiada: { name: 'Puerta tapiada', persist: 'permanent', map: '▦', mapWhen: 'found', danger: 0, interact: 'read' },
  decor: { name: 'Restos', persist: 'permanent', map: null, danger: 0, interact: 'none' },
};

/* ---------------------------------------------------------- recursos */

/**
 * Cada recurso va al inventario de materiales que ya existe (`player.mats`,
 * el mismo que usa la forja de Brann): no hay inventario paralelo.
 * rarity: 'comun' | 'poco' | 'raro'. value: piezas ⚙ que paga Brann (comercio).
 * now: utilidad que ya tiene hoy ('use' = consumible desde la mochila;
 * 'sell' = Brann lo compra; 'forge' = cuenta como el material indicado).
 * future: para qué está pensado en misiones siguientes (fabricación M6,
 * armaduras, consumibles, comercio).
 */
export const RESOURCES = {
  // Bosque
  madera: { name: 'Madera', icon: '🪵', biome: 'bosque', rarity: 'comun', value: 2, origin: 'Ramas caídas y troncos secos del Bosque del laberinto', now: ['sell'], future: ['mangos y astiles (M6)', 'barricadas en refugios (M5)'] },
  fibra: { name: 'Fibras', icon: '🧵', biome: 'bosque', rarity: 'comun', value: 2, origin: 'Lianas y cortezas del bosque', now: ['sell'], future: ['cuerdas y vendas (M6)', 'cuerda de arco (M6)'] },
  resina: { name: 'Resina', icon: '🟠', biome: 'bosque', rarity: 'poco', value: 5, origin: 'Lágrimas de ámbar en los troncos viejos', now: ['use', 'sell'], use: { battery: 25 }, useText: 'Unta la linterna: +25 % de carga (arde como una tea)', future: ['antorchas y bengalas (M6)', 'pegamento de flechas (M6)'] },
  hierba: { name: 'Hierbas medicinales', icon: '🌿', biome: 'bosque', rarity: 'comun', value: 3, origin: 'Matas de hoja ancha a la sombra de los muros', now: ['use', 'sell'], use: { heal: 12 }, useText: 'Mastícalas: +12 de vida', future: ['botiquines (M6)', 'infusiones de descanso (M5)'] },
  ambar: { name: 'Ámbar viejo', icon: '🔶', biome: 'bosque', rarity: 'raro', value: 20, origin: 'Resina de siglos atrapada entre las raíces de los árboles más viejos; algunos guardan un insecto dentro', now: ['sell'], future: ['amuletos y talismanes (M6)', 'comercio (M5)'] },
  // Pantano
  hongo: { name: 'Hongos del pantano', icon: '🍄', biome: 'pantano', rarity: 'poco', value: 5, origin: 'Crecen en los troncos podridos junto al agua', now: ['use', 'sell'], use: { heal: 6, stamina: 1 }, useText: 'Amargos, pero despejan: +6 de vida y aguante al máximo', future: ['tónicos (M6)'] },
  raiz: { name: 'Raíces de mangle', icon: '🫚', biome: 'pantano', rarity: 'comun', value: 2, origin: 'Raíces aéreas de los árboles del pantano', now: ['sell'], future: ['tintes y curtidos (M6)'] },
  junco: { name: 'Juncos', icon: '🌾', biome: 'pantano', rarity: 'comun', value: 1, origin: 'Orillas del agua estancada', now: ['sell'], future: ['flechas ligeras (M6)', 'esteras de refugio (M5)'] },
  savia: { name: 'Savia negra', icon: '⚫', biome: 'pantano', rarity: 'raro', value: 18, origin: 'Supura de los árboles deformados en lo más hondo del pantano. Huele a hierro', now: ['sell'], future: ['venenos para flechas (M6)', 'antídotos (M5)'] },
  // Ruinas
  fragmento: { name: 'Fragmentos antiguos', icon: '🏺', biome: 'ruinas', rarity: 'comun', value: 3, origin: 'Cerámica y piedra tallada por los Primeros', now: ['sell'], future: ['restauración de reliquias (M9)'] },
  engranaje: { name: 'Componentes de mecanismo', icon: '⚙️', biome: 'ruinas', rarity: 'poco', value: 7, origin: 'Ruedas de bronce de los mecanismos de las ruinas', now: ['sell', 'forge'], forge: { circuito: 1 }, future: ['trampas propias (M6)', 'mejoras de arco (M6)'] },
  reliquia: { name: 'Objeto histórico', icon: '🗿', biome: 'ruinas', rarity: 'raro', value: 25, origin: 'Pequeñas figuras con el Ojo Abierto de los Primeros', now: ['sell'], future: ['colección y lore (M9)', 'comercio (M5)'] },
  // Cavernas
  piedra: { name: 'Piedra de cantera', icon: '🪨', biome: 'cavernas', rarity: 'comun', value: 1, origin: 'Lascas de las paredes de las Criptas', now: ['sell'], future: ['muros de refugio (M5)', 'afiladores (M6)'] },
  mineral: { name: 'Mineral de hierro', icon: '🟤', biome: 'cavernas', rarity: 'poco', value: 4, origin: 'Vetas oscuras en la roca húmeda', now: ['sell', 'forge'], forge: { hierro: 1 }, future: ['fundición (M6)'] },
  cristal: { name: 'Cristal de cueva', icon: '💎', biome: 'cavernas', rarity: 'poco', value: 8, origin: 'Racimos que brillan solos en la oscuridad', now: ['use', 'sell'], use: { battery: 40 }, useText: 'Su luz alimenta la linterna: +40 % de carga', future: ['lentes y flechas luminosas (M6)'] },
  lumita: { name: 'Lumita', icon: '🔷', biome: 'cavernas', rarity: 'raro', value: 30, origin: 'Un mineral azul que late débilmente. Sólo en los cauces subterráneos', now: ['sell'], future: ['armas de élite (M6)', 'mecanismos de los Primeros (M8)'] },
  // Fortaleza
  chatarra: { name: 'Componentes metálicos', icon: '🔗', biome: 'fortaleza', rarity: 'comun', value: 3, origin: 'Clavos, cadenas y bisagras de las murallas', now: ['sell', 'forge'], forge: { hierro: 1 }, future: ['reparaciones (M6)'] },
  acero: { name: 'Acero reforzado', icon: '🛡', biome: 'fortaleza', rarity: 'poco', value: 9, origin: 'Placas de armaduras abandonadas en los armeros', now: ['sell'], future: ['armaduras (M6)'] },
  insignia: { name: 'Insignia de la guardia', icon: '🎖', biome: 'fortaleza', rarity: 'raro', value: 28, origin: 'Distintivos de una guardia que defendió la fortaleza antes de CRUEL', now: ['sell'], future: ['comercio y misiones (M9)'] },
};
export const RESOURCE_ORDER = Object.keys(RESOURCES);
export const RARITY = { comun: { name: 'Común', color: '#b9b2a2' }, poco: { name: 'Poco común', color: '#7fb4e0' }, raro: { name: 'Raro', color: '#e0b04a' } };

/** Reliquia exclusiva de Pesadilla (como el Corazón): no viaja a otras dificultades. */
export const NIGHTMARE_RELIC = { id: 'sello', name: 'Sello de los Primeros', icon: '🜂', desc: 'Sólo en Pesadilla: el sello de una cámara del tesoro. Brann sabrá qué hacer con él cuando reabra la forja grande (M6).' };

/* ---------------------------------------------------------- peligros */

/**
 * sign: cómo se reconoce (lo dibuja src/discovery3d.js). effect: qué hace
 * (src/discovery.js). Los daños se multiplican por DIFF_EXPLORE.hazardDmg.
 * r: radio en unidades. visible: se ve desde lejos (false = trampa oculta
 * integrada en el suelo, con una pista sutil de cerca).
 */
export const HAZARDS = {
  fango: { name: 'Fango profundo', biome: 'pantano', r: 2.6, visible: true, sign: 'burbujas y barro más oscuro y brillante', effect: { slow: 0.55, stamina: 9 }, tip: 'Rodea el fango: hunde las piernas y agota.' },
  gas: { name: 'Gas del pantano', biome: 'pantano', r: 3.2, visible: true, sign: 'neblina amarillenta y un siseo', effect: { dps: 3, vis: 0.6 }, tip: 'El gas amarillo quema los pulmones: crúzalo deprisa o rodéalo.' },
  zarzas: { name: 'Zarzas', biome: 'bosque', r: 1.6, visible: true, sign: 'matorral de espinas con bayas rojas', effect: { dpsMove: 5, slow: 0.7 }, tip: 'Las zarzas desgarran al pasar: agachado y despacio duelen menos.' },
  derrumbe: { name: 'Techo inestable', biome: 'ruinas', r: 2.4, visible: true, sign: 'grietas en lo alto y polvo que cae', effect: { hit: 22, warn: 1.3, rearm: 40 }, tip: 'Cuando cae polvo, apártate: lo siguiente son piedras.' },
  losas: { name: 'Losas cuarteadas', biome: 'fortaleza', r: 1.8, visible: false, sign: 'baldosas un poco hundidas con grietas finas', effect: { hit: 16, stun: 0.8, runOnly: true }, tip: 'Las losas cuarteadas ceden si corres: pisa con cuidado.' },
  resbalon: { name: 'Roca mojada', biome: 'cavernas', r: 2.2, visible: true, sign: 'roca brillante de humedad', effect: { slipRun: 0.9 }, tip: 'Corriendo por la roca mojada te resbalas.' },
  saeteras: { name: 'Saeteras', biome: 'fortaleza', r: 1.3, visible: false, sign: 'agujeros finos en el muro y una losa más clara', effect: { hit: 14, warn: 0.45, rearm: 12 }, tip: 'Una losa más clara y agujeros en el muro: es una trampa de dardos.' },
};

/* ---------------------------------------------------------- secretos */

/**
 * Cómo se esconde la boca de una sala secreta (src/exploreworld.js elige uno
 * del bioma). clue: la pista sutil que se ve o se oye cerca (discovery3d).
 * open: cómo se abre (discovery.js). La boca es un portón oculto del motor
 * (como el pasaje secreto de la M3): se ve como muro hasta que se abre.
 */
export const SECRET_KINDS = {
  vegetacion: { name: 'Puerta tras la vegetación', clue: 'enredaderas más densas y hojas que se mueven con una corriente de aire', open: 'touch', hint: 'Pulsa ⚡ para apartar las enredaderas', text: 'Apartas la cortina de enredaderas… detrás, el muro no es muro: es una puerta.' },
  grieta: { name: 'Grieta que se ensancha', clue: 'una grieta que silba con el aire', open: 'touch', hint: 'Pulsa ⚡ para examinar la grieta que silba', text: 'Metes la mano en la grieta y empujas. La piedra cede con un crujido.' },
  piedra: { name: 'Piedra diferente', clue: 'un sillar de otro color con una marca', open: 'mechanism', hint: 'Pulsa ⚡ para empujar el sillar marcado', text: 'El sillar se hunde con un clic. En algún lugar cercano rueda un mecanismo.' },
  combinacion: { name: 'Puerta de los tres símbolos', clue: 'tres piedras con símbolos y una inscripción', open: 'combination', hint: 'Pulsa ⚡ para examinar la puerta', text: 'Los tres símbolos encajan. La puerta se abre hacia dentro, sin un ruido.' },
  escombro: { name: 'Pasadizo tras el derrumbe', clue: 'escombros que no llegan al techo y una corriente de aire', open: 'level', hint: 'Pulsa ⚡ para apartar los escombros', text: 'Apartas los cascotes uno a uno. Detrás sigue el pasillo.' },
  agua: { name: 'Entrada tras el agua', clue: 'burbujas que suben junto al muro', open: 'touch', hint: 'Pulsa ⚡ para tantear el muro bajo el agua', text: 'Bajo el agua, la piedra está suelta. Empujas y el muro se abre.' },
};

/* ---------------------------------------------------------- por bioma */

/**
 * resources: [id, peso] de los nodos de recurso comunes/poco comunes.
 * rare: el recurso raro del bioma (protegido: suele tener criatura cerca).
 * nodes: nodos de recurso por cada 100 celdas lógicas de suelo.
 * hazards: [id, cuántos por sector].
 * secrets: formas de secreto admitidas, por orden de preferencia.
 * story: qué restos narrativos aparecen (explorer, skeleton, camp, inscription, altar).
 */
export const BIOME_EXPLORE = {
  bosque: { resources: [['madera', 3], ['fibra', 3], ['hierba', 3], ['resina', 1]], rare: 'ambar', nodes: 3.2, hazards: [['zarzas', 4]], secrets: ['vegetacion', 'grieta'], story: ['camp', 'explorer', 'inscription'], creatures: 'bosque' },
  pantano: { resources: [['raiz', 3], ['junco', 3], ['hongo', 2]], rare: 'savia', nodes: 3.0, hazards: [['fango', 3], ['gas', 2]], secrets: ['agua', 'vegetacion'], story: ['explorer', 'skeleton'], creatures: 'pantano' },
  ruinas: { resources: [['fragmento', 4], ['engranaje', 2]], rare: 'reliquia', nodes: 2.2, hazards: [['derrumbe', 2]], secrets: ['combinacion', 'piedra', 'grieta'], story: ['inscription', 'altar', 'skeleton', 'explorer'], creatures: 'ruinas' },
  cavernas: { resources: [['piedra', 3], ['mineral', 3], ['cristal', 2]], rare: 'lumita', nodes: 2.6, hazards: [['resbalon', 4], ['derrumbe', 2]], secrets: ['grieta', 'escombro'], story: ['explorer', 'inscription', 'skeleton'], creatures: 'cavernas' },
  fortaleza: { resources: [['chatarra', 4], ['acero', 2]], rare: 'insignia', nodes: 2.0, hazards: [['losas', 3], ['saeteras', 2]], secrets: ['escombro', 'piedra'], story: ['skeleton', 'camp', 'inscription'], creatures: 'fortaleza' },
};

/* ---------------------------------------------------------- criaturas por bioma */

/**
 * Reglas de comportamiento por bioma (src/discovery.js las aplica a las
 * criaturas que ya existen: no hay especies nuevas en la 4B).
 * ambush: espera quieta y escondida (el jugador la ve tarde) hasta `ambushR`.
 * submerged: dentro del agua apenas se ve hasta que ataca.
 * guardVault: una criatura del sector vigila la cámara del tesoro.
 * guardRare: una criatura del sector vigila el recurso raro.
 * leash: correa propia (u) para los defensores de la fortaleza.
 * night: multiplicador de la distancia de activación de noche (dayNight del catálogo de biomas).
 */
export const CREATURE_RULES = {
  bosque: { ambush: ['acechador'], ambushR: 9, guardRare: false, guardVault: false },
  pantano: { submerged: ['acechador', 'comun'], ambushR: 7, guardRare: true, guardVault: false },
  ruinas: { guardVault: true, guardRare: true },
  cavernas: { guardRare: true, guardVault: true },
  fortaleza: { guardVault: true, leash: 22, guardRare: true },
};

/* ---------------------------------------------------------- dificultad */

export const DIFF_EXPLORE = {
  facil: { hazardDmg: 0.5, warn: 1.5, lethal: false, loot: 1.25, rareChance: 0.9, guard: 0 },
  normal: { hazardDmg: 1, warn: 1, lethal: false, loot: 1, rareChance: 0.75, guard: 1 },
  dificil: { hazardDmg: 1.3, warn: 0.85, lethal: true, loot: 0.9, rareChance: 0.6, guard: 1 },
  pesadilla: { hazardDmg: 1.6, warn: 0.75, lethal: true, loot: 0.85, rareChance: 0.5, guard: 2, relic: 'sello' },
};

/* ---------------------------------------------------------- narrativa ambiental */

/**
 * Identidad narrativa (documentada en docs/fase4/NARRATIVA_M4B.md):
 * · Los Primeros levantaron los muros mucho antes de CRUEL. Su símbolo es
 *   el Ojo Abierto. Sus inscripciones hablan de "lo que gira" y de "el que espera".
 * · La Expedición de Ivo: cuatro corredores de una tanda anterior (Ivo,
 *   Nerea, Tomás y Lía) cruzaron la Brecha. Sus restos cuentan su viaje
 *   bioma a bioma. El destino de Lía queda abierto.
 * · La guardia de la fortaleza: alguien defendió estos muros contra algo
 *   que venía de abajo.
 * Las pistas son coherentes entre sí y no revelan qué es el Laberinto.
 */
export const LORE = {
  explorer: {
    bosque: ['«Día 3 más allá de la Brecha. Aquí los árboles crecen entre los muros como si nadie los hubiera plantado. Nerea dice que estas hojas cortan las fiebres. — Ivo»', '«Hemos acampado en un claro. Tomás jura que los muros de aquí son más viejos que los del Área. Más gruesos. Distintos. — Ivo»'],
    pantano: ['«No pises el barro brillante. Se traga las botas y luego las piernas. Lo aprendí tarde. — N.»', '«El aire amarillo quema. Nerea se adelantó a buscar hongos y no ha vuelto. Le dejo esta nota por si regresa. — Ivo»'],
    ruinas: ['«Las piedras con símbolos no son adorno: Tomás empujó una y algo se movió dentro del muro. Hay que leerlas en orden. — Ivo»', '«Esto lo construyó gente. Gente de verdad, con escaleras para pies como los nuestros. ¿Dónde están? — Lía»'],
    cavernas: ['«Bajo tierra los cristales dan luz. Si se te acaba la linterna, rompe uno. Ivo siguió hacia el agua. Yo no puedo más. — Tomás»', '«Al final del cauce hay una construcción enterrada. El Ojo está tallado en la puerta. Los muros no los levantó CRUEL. CRUEL los encontró. — Ivo»'],
    fortaleza: ['«Las losas claras disparan. Las agrietadas se hunden. Si corres aquí, mueres aquí. — Tomás»', '«Hay armas por todas partes y ni un solo cuerpo de quien las usó. Se fueron con prisa… o se los llevaron. — Lía»'],
  },
  skeleton: [
    'Un esqueleto con el brazo extendido hacia la pared. Junto a la mano, una flecha de tiza que señala al muro.',
    'Un esqueleto encogido, sin botas. En la piedra, rayado con un clavo: «NO DE NOCHE».',
    'Restos antiguos, más que los de cualquier corredor. Lleva un colgante con un ojo abierto grabado.',
    'Un esqueleto con una lanza partida. Alrededor, marcas de garras en el suelo.',
  ],
  camp: [
    'Un campamento deshecho: una tienda rasgada, la hoguera fría y una barricada de tablas caída hacia dentro. Lo que entró, entró por la noche.',
    'Mantas mohosas, una antorcha apagada y cuatro marcas talladas en un poste: I · N · T · L. Una de ellas está tachada.',
  ],
  inscription: [
    'Una losa con signos de los Primeros. Entiendes poco: «…lo que gira, guarda…».',
    'Signos tallados bajo un ojo abierto: «…el que espera no duerme…».',
    'Una inscripción gastada: «…tres signos abren lo que el muro calla; el orden está escrito cerca…».',
    'Una inscripción con flechas que apuntan hacia abajo: «…bajo la piedra corre el agua que recuerda…».',
  ],
  altar: [
    'Un altar con un cuenco de piedra. Dentro, ceniza y monedas de CRUEL de hace mucho. Alguien pidió algo aquí.',
  ],
  // pista de la combinación: el orden de los símbolos se escribe con estas palabras
  symbols: { sol: '☀', ojo: '◉', espiral: '꩜', luna: '☾' },
  symbolWords: { sol: 'el sol', ojo: 'lo que mira', espiral: 'lo que gira', luna: 'lo que duerme' },
};

export const SYMBOL_IDS = ['sol', 'ojo', 'espiral', 'luna'];

/** Comprueba el catálogo (la usa tools/test-explore.mjs). */
export function validateExplore(BIOME_CATALOG) {
  const errs = [];
  for (const [b, e] of Object.entries(BIOME_EXPLORE)) {
    if (!BIOME_CATALOG[b]) errs.push(`bioma desconocido: ${b}`);
    for (const [r] of e.resources) if (!RESOURCES[r]) errs.push(`${b}: recurso ${r} sin definir`);
    if (e.rare && !RESOURCES[e.rare]) errs.push(`${b}: recurso raro ${e.rare} sin definir`);
    for (const [h] of e.hazards) if (!HAZARDS[h]) errs.push(`${b}: peligro ${h} sin definir`);
    for (const s of e.secrets) if (!SECRET_KINDS[s]) errs.push(`${b}: secreto ${s} sin definir`);
    for (const s of e.story) if (!POI_TYPES[s]) errs.push(`${b}: resto ${s} sin definir`);
    if (!CREATURE_RULES[e.creatures]) errs.push(`${b}: reglas de criaturas sin definir`);
  }
  for (const [id, r] of Object.entries(RESOURCES)) {
    if (!r.name || !r.icon || !RARITY[r.rarity] || !(r.value > 0) || !r.origin || !r.future?.length || !r.now?.length) errs.push(`recurso incompleto: ${id}`);
    if (r.now.includes('use') && !r.use) errs.push(`recurso ${id}: 'use' sin efecto`);
  }
  for (const d of ['facil', 'normal', 'dificil', 'pesadilla']) if (!DIFF_EXPLORE[d]) errs.push(`dificultad sin datos: ${d}`);
  return errs;
}
