/* =============================================================
   Maze Runner — Progresión universal del personaje (Misión 12).
   ÚNICA fuente de datos de la progresión (antes: clases de la 7B).

   · No hay clases: cualquier corredor (Mateo, Iria…) puede usar
     cualquier arma, armadura, técnica o misterio cuando lo desbloquea.
   · Seis atributos con rendimientos decrecientes (attrEff).
   · Habilidades en cuatro ramas:
       cuerpo   técnicas de armas: se aprenden PRACTICANDO (grado de
                dominio de un grupo de armas, golpeando criaturas reales)
       arco     técnicas de arco: también por dominio
       fisica   se aprenden con puntos al llegar al nivel
       misterio fenómenos que el corredor descubre (ecos): no se ven
                hasta que se encuentran; consumen «eco» (el antiguo maná)
   · Todo tiene id estable (se guarda en la partida: no renombrar). El
     efecto real de cada habilidad vive en src/skills.js, specskills.js
     y spells.js; una habilidad sin implementación no se ofrece.
   ============================================================= */

/* ---------------------------------------------------------- atributos
   Valor efectivo: completo hasta 20, la mitad de 20 a 50, nada más allá. */
export const ATTR_IDS = ['vit', 'res', 'fue', 'des', 'agi', 'con'];
export const ATTRS = {
  vit: { name: 'Vitalidad', short: 'VIT', icon: 'heart', desc: 'Vida máxima y regeneración de vida.', per: [['hp', 3, 'vida máxima', 'flat'], ['healthRegen', 0.015, 'regeneración de vida']] },
  res: { name: 'Resistencia', short: 'RES', icon: 'bolt', desc: 'Energía (aguante) y su recuperación; bloquear cuesta menos.', per: [['stam', 1.5, 'aguante máximo', 'flat'], ['stamRegen', 0.008, 'recuperación de aguante'], ['guardCost', -0.008, 'aguante al bloquear']] },
  fue: { name: 'Fuerza', short: 'FUE', icon: 'fist', desc: 'Potencia física de los golpes y capacidad de carga.', per: [['dmg', 0.012, 'daño cuerpo a cuerpo'], ['stagger', 0.01, 'aturdimiento'], ['carry', 0.15, 'kg de carga sin penalización', 'flat']] },
  des: { name: 'Destreza', short: 'DES', icon: 'target', desc: 'Precisión y manejo de las armas: golpes y tensado más rápidos, flechas más certeras.', per: [['atkSpeed', 0.005, 'velocidad de golpe'], ['drawSpeed', 0.008, 'velocidad de tensado'], ['bowDmg', 0.012, 'daño de flechas'], ['crit', 0.003, 'probabilidad de crítico', 'add']] },
  agi: { name: 'Agilidad', short: 'AGI', icon: 'feather', desc: 'Movilidad y esquiva: corres algo más y esquivar cuesta menos.', per: [['moveSpeed', 0.003, 'velocidad de movimiento'], ['dodgeCost', -0.008, 'aguante de la esquiva'], ['dodgeIframes', 0.006, 'invulnerabilidad de la esquiva']] },
  con: { name: 'Concentración', short: 'CON', icon: 'eye', desc: 'Dominio de los fenómenos que vas descubriendo: más eco, más poder y recargas más cortas.', per: [['mana', 4, 'eco máximo', 'flat'], ['spellDmg', 0.02, 'poder de los misterios'], ['manaRegen', 0.02, 'recuperación de eco'], ['spellCd', -0.004, 'recarga de los misterios']] },
};
/** Atributos de partida (iguales para todos los personajes). */
export const BASE_ATTRS = { vit: 5, res: 5, fue: 4, des: 4, agi: 4, con: 3 };
/** Topes de los multiplicadores que reducen costes (nunca por debajo) y de los que suben (nunca por encima). */
export const ATTR_FLOORS = { dodgeCost: 0.75, guardCost: 0.7, spellCd: 0.85 };
export const ATTR_CAPS = { moveSpeed: 1.08 };
export function attrEff(a) {
  a = Math.max(0, a || 0);
  return Math.min(a, 20) + 0.5 * Math.max(0, Math.min(a, 50) - 20);
}

/* ---------------------------------------------------------- progresión */
export const PROG = {
  spPerLevel: 1,        // puntos de habilidad por nivel nuevo
  apPerLevel: 1,        // puntos de atributo por nivel nuevo
  slots: 4,             // ranuras de habilidad en el HUD
  maxRank: 3,
  rankLevel: [0, 4, 8], // niveles por encima del requisito para el rango 2 y 3
  // dominio de armas: experiencia por familia y bonus pequeño por grado.
  // Sólo cuenta con criaturas de verdad (no muñecos ni objetos) y como mucho
  // hitsPerFoe golpes por criatura: no se puede exprimir a una sola.
  mastery: { perHit: 1, perKill: 6, perBlock: 2, hitsPerFoe: 6, blocksPerFoe: 4, grades: [0, 20, 60, 130, 240, 400, 620, 900, 1250, 1700, 2300],
             perGrade: { dmg: 0.012, speed: 0.006, guard: 0.012 } },
  ecoMax: 12,           // ecos que se pueden reunir en una partida
  manaBase: 30,         // eco máximo con el primer eco (más la Concentración)
};
/** Técnicas de partida (nueva partida): se aprenden solas. */
export const START_SKILLS = ['embestida'];

/* ---------------------------------------------------------- familias y grupos
   Familias de armas para el dominio (cuerpo a cuerpo = la familia del arma). */
export const MASTERY_FAMILIES = {
  puños: 'Puños', daga: 'Dagas', cuchillo: 'Cuchillos', machete: 'Machetes', espada_corta: 'Espadas cortas', espada_larga: 'Espadas largas',
  espada_pesada: 'Espadas pesadas', hacha_ligera: 'Hachas', hacha_guerra: 'Hachas de guerra', maza: 'Mazas', martillo: 'Martillos',
  baston: 'Bastones', improvisada: 'Improvisadas', lanza: 'Lanzas', arco: 'Arcos', escudo: 'Escudos', magia: 'Misterios',
};
/** Grupos de armas: el grado de un grupo es el mejor de sus familias (lo aprendido no se pierde al cambiar de arma). */
export const WEAPON_GROUPS = {
  ESPADA: { name: 'Espadas', fams: ['machete', 'espada_corta', 'espada_larga', 'espada_pesada', 'daga', 'cuchillo'] },
  HACHA: { name: 'Hachas y mazas', fams: ['hacha_ligera', 'hacha_guerra', 'maza', 'martillo', 'improvisada'] },
  LANZA: { name: 'Lanzas y bastones', fams: ['lanza', 'baston'] },
  ARCO: { name: 'Arcos', fams: ['arco'] },
  ESCUDO: { name: 'Escudos', fams: ['escudo'] },
  MELEE: { name: 'Cualquier arma cuerpo a cuerpo', fams: ['puños', 'machete', 'espada_corta', 'espada_larga', 'espada_pesada', 'daga', 'cuchillo', 'hacha_ligera', 'hacha_guerra', 'maza', 'martillo', 'improvisada', 'lanza', 'baston'] },
};
export const RAMAS = {
  cuerpo: { name: 'Armas', icon: 'sword', desc: 'Técnicas que se aprenden practicando con cada tipo de arma contra criaturas de verdad.' },
  arco: { name: 'Arco', icon: 'bow', desc: 'Técnicas de tiro: se aprenden disparando a criaturas de verdad.' },
  fisica: { name: 'Cuerpo', icon: 'run', desc: 'Lo que el corredor aprende de sí mismo: se desbloquea con el nivel y se aprende con puntos.' },
  misterio: { name: 'Misterios', icon: 'eye', desc: 'Fenómenos del Laberinto que nadie explica. Se revelan al encontrar ecos.' },
};

/* ---------------------------------------------------------- ecos
   Fuentes únicas (cada una una sola vez por partida). Se comprueban con el
   id de los descubrimientos (src/progress.js discover) y con eventos propios. */
export const ECO_SOURCES = [
  [/^night1$/, 'La primera noche dejó algo en ti: oyes el Laberinto respirar.'],
  [/^code[13]$/, 'Al tocar el código, las letras siguen brillando detrás de tus ojos.'],
  [/^ex_insc$/, 'Las inscripciones de los Primeros te resultan… familiares.'],
  [/^edda$/, 'Edda te mira como si ya te conociera. Te enseña a escuchar las piedras.'],
  [/^truth_/, 'Una verdad de los Primeros despierta algo que dormía.'],
  [/^(ex_)?secret_(?!1$)/, 'En el pasaje secreto el aire vibra. Algo pasa de la piedra a tu piel.'],
  [/^guard_/, 'Al caer el guardián, su eco busca dónde quedarse. Se queda en ti.'],
  [/^ex_vault1$/, 'Lo que guardaban los Primeros no era sólo oro.'],
  [/^fallenAll$/, 'Los nombres de los Caídos descansan. Su eco, no.'],
  [/^boss_/, 'El Custodio se apaga y su eco te atraviesa.'],
  [/^alpha_/, 'El alfa cae. Sientes su fuerza escapar… hacia ti.'],
];

/* ---------------------------------------------------------- habilidades
   Campos: id, name, rama, req ({lvl} | {dom: grupo, g: grado} | {eco: n}),
   kind ('active'|'passive'), lvl (nivel base para los rangos 2 y 3),
   cost {stam|mana}, cd (s), range (m), dur (s), anim, sfx, vfx,
   need (arma: 'melee'|'bow'|null), icon, desc, ranks [texto de cada
   rango] y r (valores por rango).                                     */
const A = (o) => ({ kind: 'active', ...o });
const P = (o) => ({ kind: 'passive', ...o });

export const SKILL_DEFS = {
  // ------------------------------------------------ cuerpo a cuerpo
  golpe_poderoso: A({ name: 'Golpe poderoso', icon: 'smash', lvl: 1, cost: { stam: 18 }, cd: 6, range: 2.8, need: 'melee', anim: 'chop', sfx: 'heavy', vfx: 'chispas y onda',
    desc: 'Un tajo descendente con todo el peso del cuerpo: mucho daño, aturde y agrieta corazas.',
    r: [{ dmg: 1.9, cd: 6 }, { dmg: 2.2, cd: 5 }, { dmg: 2.4, cd: 5, quake: 2.6 }],
    ranks: ['×1,9 de daño, aturde', '×2,2 y recarga de 5 s', '×2,4 y el impacto sacude el suelo (2,6 m)'] }),
  embestida: A({ name: 'Embestida', icon: 'dash', lvl: 1, cost: { stam: 20 }, cd: 8, range: 5, need: null, anim: 'charge', sfx: 'rush', vfx: 'polvo',
    desc: 'Carga con el hombro: recorre unos metros, derriba a la primera criatura y te deja pegado a ella.',
    r: [{ dist: 5, dmg: 26, knock: 2.6, through: false }, { dist: 6, dmg: 34, knock: 3, through: true }, { dist: 7, dmg: 40, knock: 3.4, through: true, stun: 1.4 }],
    ranks: ['5 m, derriba al primero', '6 m y arrolla a todos los del camino', '7 m y los deja aturdidos 1,4 s'] }),
  ataque_circular: A({ name: 'Ataque circular', icon: 'spin', lvl: 3, cost: { stam: 24 }, cd: 9, range: 2.9, need: 'melee', anim: 'spin', sfx: 'swing', vfx: 'estela circular',
    desc: 'Giras sobre ti con el arma extendida: golpea a todo lo que te rodea y lo aparta.',
    r: [{ dmg: 1.2, spins: 1 }, { dmg: 1.45, spins: 1 }, { dmg: 1.45, spins: 2 }],
    ranks: ['Un giro completo', 'Más daño (×1,45)', 'Dos giros seguidos'] }),
  ruptura_armadura: A({ name: 'Ruptura de armadura', icon: 'crack', lvl: 4, cost: { stam: 16 }, cd: 10, range: 2.6, need: 'melee', anim: 'thrust', sfx: 'clank', vfx: 'chispas naranjas',
    desc: 'Un golpe dirigido a las juntas: agrieta la coraza al instante y deja a la criatura expuesta.',
    r: [{ dmg: 1.25, exposeT: 6, expose: 1.25 }, { dmg: 1.35, exposeT: 8, expose: 1.3 }, { dmg: 1.45, exposeT: 10, expose: 1.4 }],
    ranks: ['Expuesta 6 s (+25 % de daño recibido)', '8 s y +30 %', '10 s y +40 %'] }),
  contraataque: A({ name: 'Contraataque', icon: 'riposte', lvl: 5, cost: { stam: 12 }, cd: 12, range: 2.5, need: 'melee', anim: 'guard', sfx: 'parry', vfx: 'destello',
    desc: 'Te pones en guardia de réplica: el próximo golpe de frente se para solo y respondes al instante.',
    r: [{ win: 1.2, mul: 1.0 }, { win: 1.7, mul: 1.2 }, { win: 1.7, mul: 1.5, heal: 10 }],
    ranks: ['Guardia de réplica 1,2 s', '1,7 s y réplica +20 %', 'Réplica +50 % y recuperas 10 de vida'] }),
  golpe_aturdidor: A({ name: 'Golpe aturdidor', icon: 'stun', lvl: 6, cost: { stam: 18 }, cd: 11, range: 2.3, need: 'melee', anim: 'thrust', sfx: 'thud', vfx: 'estrellas',
    desc: 'Un golpe seco con el pomo o el canto: poco daño, pero la criatura queda aturdida.',
    r: [{ dmg: 0.6, stun: 2.0 }, { dmg: 0.7, stun: 2.6 }, { dmg: 0.8, stun: 2.6, area: 2.2 }],
    ranks: ['Aturde 2 s', 'Aturde 2,6 s', 'Y aturde a las de alrededor (2,2 m)'] }),
  defensa_reforzada: A({ name: 'Defensa reforzada', icon: 'shield', lvl: 8, cost: { stam: 10 }, cd: 20, dur: 8, need: null, anim: 'brace', sfx: 'clank', vfx: 'aura de acero',
    desc: 'Aprietas los dientes y afirmas los pies: recibes menos daño, bloquear cuesta menos y nada te mueve.',
    r: [{ dur: 8, taken: 0.75 }, { dur: 10, taken: 0.72 }, { dur: 10, taken: 0.65 }],
    ranks: ['8 s: −25 % de daño, guardia a mitad de coste', '10 s y −28 %', '−35 % de daño'] }),
  recuperacion_aguante: A({ name: 'Segundo aliento', icon: 'breath', lvl: 10, cost: {}, cd: 35, need: null, anim: 'breath', sfx: 'breath', vfx: 'pulso',
    desc: 'Recuperación de aguante: un respiro hondo devuelve buena parte del aguante y lo regenera más rápido un rato.',
    r: [{ amt: 0.45, cd: 35 }, { amt: 0.45, cd: 28 }, { amt: 0.6, cd: 28 }],
    ranks: ['+45 % del aguante y regeneración ×1,6 6 s', 'Recarga de 28 s', '+60 % del aguante'] }),
  piel_dura: P({ name: 'Piel dura', icon: 'shield', lvl: 2, max: 3, desc: 'Recibes un 4 % menos de daño por rango.', per: { dmgTaken: -0.04 }, ranks: ['−4 %', '−8 %', '−12 %'] }),
  brazo_firme: P({ name: 'Brazo firme', icon: 'fist', lvl: 3, max: 3, desc: 'Bloquear cuesta menos y tus golpes aturden más.', per: { guardCost: -0.06, stagger: 0.05 }, ranks: ['−6 % / +5 %', '−12 % / +10 %', '−18 % / +15 %'] }),
  sed_combate: P({ name: 'Sed de combate', icon: 'breath', lvl: 5, max: 3, desc: 'Cada baja te devuelve aguante.', per: { killStam: 8 }, ranks: ['+8 de aguante por baja', '+16', '+24'] }),

  // ------------------------------------------------ arco
  disparo_preciso: A({ name: 'Disparo preciso', icon: 'aim', lvl: 1, cost: { stam: 8 }, cd: 6, range: 60, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela dorada',
    desc: 'Tensas a tope y apuntas a lo vital: la flecha sale exacta, con crítico seguro.',
    r: [{ dmg: 0.8, pen: 0 }, { dmg: 1.0, pen: 0 }, { dmg: 1.15, pen: 0.5 }],
    ranks: ['Crítico seguro, sin desvío', '+20 % de daño', '+40 % y atraviesa corazas'] }),
  disparo_cargado: A({ name: 'Disparo cargado', icon: 'heavyshot', lvl: 1, cost: { stam: 16 }, cd: 9, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela gruesa',
    desc: 'Un tensado al límite de la cuerda: la flecha pega como un mazo y empuja a la criatura.',
    r: [{ dmg: 1.7, knock: 2.4 }, { dmg: 1.95, knock: 2.8 }, { dmg: 2.2, knock: 3.2, stun: 1.2 }],
    ranks: ['×1,7 de daño y empuja', '×1,95', '×2,2 y derriba (1,2 s)'] }),
  disparo_rapido: A({ name: 'Disparo rápido', icon: 'rapid', lvl: 3, cost: { stam: 14 }, cd: 9, range: 45, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estelas',
    desc: 'Varias flechas seguidas sin tensar del todo. Cada una gasta una flecha.',
    r: [{ n: 3, dmg: 0.4 }, { n: 4, dmg: 0.42 }, { n: 5, dmg: 0.46 }],   // M7B equilibrio: sin tensar del todo, cada flecha pega menos
    ranks: ['3 flechas', '4 flechas', '5 flechas, algo más fuertes'] }),
  flechas_multiples: A({ name: 'Flechas múltiples', icon: 'multi', lvl: 4, cost: { stam: 16 }, cd: 11, range: 40, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'abanico',
    desc: 'Un abanico de flechas reales: cada una vuela, choca y se clava por su cuenta. Cada una gasta una flecha.',
    r: [{ n: 3, spread: 0.2, dmg: 0.45 }, { n: 4, spread: 0.24, dmg: 0.47 }, { n: 5, spread: 0.28, dmg: 0.5 }],   // para grupos: a una sola criatura no le llegan todas
    ranks: ['3 flechas en abanico', '4 flechas', '5 flechas'] }),
  disparo_perforante: A({ name: 'Disparo perforante', icon: 'pierce', lvl: 5, cost: { stam: 14 }, cd: 10, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela',
    desc: 'La flecha atraviesa a la criatura y sigue: alcanza a las que van detrás en fila.',
    r: [{ pierce: 2, dmg: 0.95 }, { pierce: 3, dmg: 1.05 }, { pierce: 4, dmg: 1.15 }],
    ranks: ['Atraviesa 2 criaturas', 'Atraviesa 3', 'Atraviesa 4 y pega más'] }),
  disparo_debilitador: A({ name: 'Disparo debilitador', icon: 'weaken', lvl: 6, cost: { stam: 12 }, cd: 10, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'humo morado',
    desc: 'Una flecha a los tendones: la criatura pega más flojo y se mueve peor un rato.',
    r: [{ t: 8, weak: 0.7 }, { t: 10, weak: 0.7 }, { t: 10, weak: 0.6 }],
    ranks: ['8 s: −30 % de daño y más lenta', '10 s', '−40 % de daño'] }),
  distraccion: A({ name: 'Distracción', icon: 'lure', lvl: 7, cost: { stam: 10 }, cd: 14, range: 50, need: 'bow', anim: 'shoot', sfx: 'whistle', vfx: 'ondas',
    desc: 'Una flecha silbante lejos de ti: las criaturas van hacia el ruido y pierden tu rastro.',
    r: [{ rad: 30 }, { rad: 45 }, { rad: 45, flash: 3 }],
    ranks: ['Atrae en 30 m', 'En 45 m', 'Y ciega a las que estén al lado (3 m)'] }),
  evasion_rapida: A({ name: 'Evasión rápida', icon: 'leap', lvl: 8, cost: { stam: 14 }, cd: 6, need: null, anim: 'leap', sfx: 'dodge', vfx: 'polvo',
    desc: 'Un salto atrás con invulnerabilidad: el siguiente tensado es instantáneo.',
    r: [{ dist: 5 }, { dist: 6, cd: 5 }, { dist: 6, cd: 5, caltrops: 2.5 }],
    ranks: ['Salto de 5 m', '6 m y recarga de 5 s', 'Deja abrojos que frenan a quien te sigue'] }),
  disparo_en_movimiento: A({ name: 'Disparo en movimiento', icon: 'run', lvl: 10, cost: { stam: 10 }, cd: 20, dur: 8, need: null, anim: 'buff', sfx: 'buff', vfx: 'brillo',
    desc: 'Unos segundos de soltura total: tensas corriendo sin frenar, más rápido y sin desvío.',
    r: [{ dur: 8 }, { dur: 10 }, { dur: 12 }],
    ranks: ['8 s', '10 s', '12 s'] }),
  pulso_firme: P({ name: 'Pulso firme', icon: 'aim', lvl: 2, max: 3, desc: 'Tensas más rápido y aciertas más críticos.', per: { drawSpeed: 0.06, crit: 0.02 }, ranks: ['+6 % / +2 %', '+12 % / +4 %', '+18 % / +6 %'] }),
  recuperador: P({ name: 'Flechas cuidadas', icon: 'multi', lvl: 3, max: 3, desc: 'Tus flechas se rompen menos al impactar.', per: { arrowKeep: 0.15 }, ranks: ['−15 % de roturas', '−30 %', '−45 %'] }),
  pies_ligeros: P({ name: 'Pies ligeros', icon: 'leap', lvl: 5, max: 3, desc: 'Esquivar cuesta menos aguante.', per: { dodgeCost: -0.06 }, ranks: ['−6 %', '−12 %', '−18 %'] }),

  // ------------------------------------------------ misterios (antes, hechizos del mago)
  proyectil_magico: A({ name: 'Proyectil mágico', icon: 'orb', lvl: 1, cost: { mana: 8 }, cd: 0.6, range: 40, need: null, anim: 'cast', sfx: 'arcane', vfx: 'orbe azul',
    desc: 'Un orbe de energía que busca levemente a la criatura más cercana a tu mira. Choca con la piedra.',
    r: [{ dmg: 34, n: 1 }, { dmg: 40, n: 1 }, { dmg: 34, n: 2 }],
    ranks: ['34 de daño', '40 de daño', 'Dos orbes a la vez'] }),
  bola_fuego: A({ name: 'Bola de fuego', icon: 'fire', lvl: 1, cost: { mana: 22 }, cd: 5, range: 35, need: null, anim: 'cast', sfx: 'fire', vfx: 'explosión y llamas',
    desc: 'Estalla al chocar: daña y quema en área. Las llamas iluminan y las criaturas no las cruzan.',
    r: [{ dmg: 42, rad: 2.6, flames: 0 }, { dmg: 50, rad: 2.9, flames: 4 }, { dmg: 58, rad: 3.4, flames: 6 }],
    ranks: ['Estalla en 2,6 m y quema', 'Deja llamas 4 s', '3,4 m y llamas 6 s'] }),
  descarga_electrica: A({ name: 'Descarga eléctrica', icon: 'zap', lvl: 3, cost: { mana: 18 }, cd: 4, range: 14, need: null, anim: 'cast', sfx: 'zap', vfx: 'rayo encadenado',
    desc: 'Un rayo instantáneo que salta de criatura en criatura. Bajo la lluvia, más fuerte.',
    r: [{ dmg: 34, jumps: 2 }, { dmg: 38, jumps: 3 }, { dmg: 42, jumps: 4 }],
    ranks: ['Salta a 2 más', 'A 3 más', 'A 4 más'] }),
  lanza_hielo: A({ name: 'Lanza de hielo', icon: 'ice', lvl: 4, cost: { mana: 16 }, cd: 3.5, range: 40, need: null, anim: 'cast', sfx: 'ice', vfx: 'esquirlas',
    desc: 'Una esquirla rápida que frena a la criatura. Lo que ya está frenado, se congela.',
    r: [{ dmg: 32, slow: 5, pierce: 0 }, { dmg: 36, slow: 6, pierce: 1 }, { dmg: 40, slow: 6, pierce: 1, freeze: 1.5 }],
    ranks: ['Frena 5 s', 'Atraviesa a 1 y frena 6 s', 'Congela 1,5 s a lo ya frenado'] }),
  barrera: A({ name: 'Barrera', icon: 'barrier', lvl: 5, cost: { mana: 25 }, cd: 18, dur: 8, need: null, anim: 'cast', sfx: 'barrier', vfx: 'esfera',
    desc: 'Una esfera de fuerza que absorbe el daño hasta romperse.',
    r: [{ hp: 40, dur: 8 }, { hp: 55, dur: 9 }, { hp: 70, dur: 10, burst: 4 }],
    ranks: ['Absorbe 40 (+CON)', 'Absorbe 55', 'Absorbe 70 y al romperse empuja (4 m)'] }),
  onda: A({ name: 'Onda de choque', icon: 'wave', lvl: 6, cost: { mana: 20 }, cd: 9, range: 4.5, need: null, anim: 'cast', sfx: 'wave', vfx: 'anillo',
    desc: 'Una onda que aparta a todo lo que te rodea y lo tambalea. No atraviesa la piedra.',
    r: [{ rad: 4.5, dmg: 18, knock: 3 }, { rad: 5, dmg: 24, knock: 3.4 }, { rad: 6, dmg: 28, knock: 3.8 }],
    ranks: ['4,5 m', '5 m y más daño', '6 m'] }),
  circulo_arcano: A({ name: 'Círculo arcano', icon: 'circle', lvl: 8, cost: { mana: 30 }, cd: 14, range: 14, dur: 5, need: null, anim: 'cast', sfx: 'arcane', vfx: 'círculo en el suelo',
    desc: 'Un círculo en el suelo donde apuntas: lo que está dentro sufre daño cada segundo.',
    r: [{ dps: 14, rad: 3, dur: 5 }, { dps: 18, rad: 3.2, dur: 5 }, { dps: 18, rad: 3.4, dur: 6, slow: true }],
    ranks: ['14 de daño por segundo, 5 s', '18 por segundo', '6 s y frena a lo de dentro'] }),
  ralentizacion: A({ name: 'Ralentización', icon: 'slow', lvl: 10, cost: { mana: 24 }, cd: 16, range: 7, need: null, anim: 'cast', sfx: 'slow', vfx: 'niebla',
    desc: 'Una niebla espesa a tu alrededor: todo lo que está dentro se mueve y ataca más despacio.',
    r: [{ rad: 7, t: 6 }, { rad: 8, t: 6, atkCd: 1 }, { rad: 8, t: 9, atkCd: 1 }],
    ranks: ['7 m, 6 s', '8 m y atacan más tarde', '9 s'] }),
  reserva_arcana: P({ name: 'Reserva de eco', icon: 'orb', lvl: 2, max: 3, desc: 'Más eco máximo.', per: { manaMax: 0.1 }, ranks: ['+10 %', '+20 %', '+30 %'] }),
  flujo: P({ name: 'Flujo', icon: 'wave', lvl: 3, max: 3, desc: 'El eco se recupera antes.', per: { manaRegen: 0.12 }, ranks: ['+12 %', '+24 %', '+36 %'] }),
  canalizador: P({ name: 'Canalizador', icon: 'zap', lvl: 5, max: 3, desc: 'Tus hechizos hacen más daño.', per: { spellDmg: 0.05 }, ranks: ['+5 %', '+10 %', '+15 %'] }),

  // ------------------------------------------------ técnicas avanzadas (1 rango)
  baluarte: A({ name: 'Baluarte', icon: 'taunt', lvl: 8, max: 1, cost: { stam: 15 }, cd: 25, dur: 6, range: 10, need: null, anim: 'brace', sfx: 'roar', vfx: 'anillo',
    desc: 'Un grito que atrae a las criaturas cercanas hacia ti (y no hacia tus compañeros) mientras recibes un 30 % menos.', r: [{ rad: 10, dur: 6 }], ranks: ['10 m, 6 s'] }),
  furia: A({ name: 'Furia', icon: 'rage', lvl: 8, max: 1, cost: { stam: 0 }, cd: 30, dur: 10, need: null, anim: 'roar', sfx: 'roar', vfx: 'aura roja',
    desc: '10 s: +30 % de daño, golpes más rápidos y baratos, y cada golpe te cura un poco.', r: [{ dur: 10 }], ranks: ['10 s'] }),
  danza_acero: A({ name: 'Danza de acero', icon: 'flurry', lvl: 8, max: 1, cost: { stam: 20 }, cd: 14, range: 2.8, need: 'melee', anim: 'combo', sfx: 'swing', vfx: 'estelas',
    desc: 'Cuatro golpes encadenados a toda velocidad con el arma que lleves.', r: [{ n: 4, dmg: 1.1 }], ranks: ['4 golpes'] }),
  tiro_certero: A({ name: 'Tiro certero', icon: 'snipe', lvl: 8, max: 1, cost: { stam: 20 }, cd: 18, range: 80, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela blanca',
    desc: 'El disparo de tu vida: triple daño, crítico seguro y atraviesa a la primera.', r: [{ dmg: 3, pierce: 1 }], ranks: ['×3 y atraviesa'] }),
  trampa_cazador: A({ name: 'Trampa de cazador', icon: 'trap', lvl: 8, max: 1, cost: { stam: 10 }, cd: 20, need: null, anim: 'kneel', sfx: 'trap', vfx: 'cepo',
    desc: 'Montas un cepo a tus pies en un instante, sin gastar los tuyos: atrapa a la criatura que lo pise.', r: [{ n: 1 }], ranks: ['Un cepo'] }),
  patada_salto: A({ name: 'Patada y salto', icon: 'kick', lvl: 8, max: 1, cost: { stam: 14 }, cd: 10, range: 2.4, need: null, anim: 'kick', sfx: 'thud', vfx: 'polvo',
    desc: 'Una patada que aparta y tambalea a la criatura de delante, y un salto atrás con el arco ya tenso.', r: [{ knock: 3.2 }], ranks: ['Aparta y salta'] }),
  muro_fuego: A({ name: 'Muro de fuego', icon: 'firewall', lvl: 8, max: 1, cost: { mana: 35 }, cd: 24, range: 6, dur: 8, need: null, anim: 'cast', sfx: 'fire', vfx: 'llamas',
    desc: 'Una línea de llamas delante de ti: ilumina, quema y las criaturas no la cruzan.', r: [{ n: 5, dur: 8 }], ranks: ['5 llamas, 8 s'] }),
  prision_hielo: A({ name: 'Prisión de hielo', icon: 'freeze', lvl: 8, max: 1, cost: { mana: 28 }, cd: 18, range: 16, need: null, anim: 'cast', sfx: 'ice', vfx: 'escarcha',
    desc: 'Congela a la criatura de tu mira: no se mueve y el siguiente golpe le hace un 30 % más.', r: [{ t: 3 }], ranks: ['3 s (la mitad a las grandes)'] }),
  sobrecarga: A({ name: 'Sobrecarga', icon: 'surge', lvl: 8, max: 1, cost: { mana: 10 }, cd: 40, dur: 8, need: null, anim: 'cast', sfx: 'arcane', vfx: 'aura',
    desc: '8 s: los hechizos cuestan la mitad y se recargan el doble de rápido.', r: [{ dur: 8 }], ranks: ['8 s'] }),
};

/* ---------------------------------------------------------- misterios nuevos (M12) */
Object.assign(SKILL_DEFS, {
  percepcion: A({ name: 'Percepción', icon: 'eye', lvl: 1, cost: { mana: 10 }, cd: 16, range: 26, dur: 6, need: null, anim: 'cast', sfx: 'arcane', vfx: 'siluetas tras los muros',
    desc: 'Cierras los ojos y el Laberinto te devuelve un latido: notas dónde están las criaturas cercanas, incluso al otro lado de la piedra.',
    r: [{ rad: 26, dur: 6 }, { rad: 34, dur: 8 }, { rad: 42, dur: 10, cd: 12 }],
    ranks: ['26 m durante 6 s', '34 m durante 8 s', '42 m, 10 s y recarga de 12 s'] }),
  filo_eco: A({ name: 'Filo de eco', icon: 'surge', lvl: 2, cost: { mana: 16 }, cd: 22, dur: 10, need: 'melee', anim: 'buff', sfx: 'arcane', vfx: 'arma con brillo',
    desc: 'Pasas la mano por el arma y el eco se le queda pegado: pega más y aturde más un rato.',
    r: [{ dur: 10, dmg: 1.2 }, { dur: 12, dmg: 1.25 }, { dur: 14, dmg: 1.3, stagger: 1.25 }],
    ranks: ['10 s: +20 % de daño', '12 s y +25 %', '14 s, +30 % y aturde más'] }),
  paso_eco: A({ name: 'Paso de eco', icon: 'dash', lvl: 3, cost: { mana: 12 }, cd: 7, range: 5, need: null, anim: 'leap', sfx: 'dodge', vfx: 'estela azul',
    desc: 'Un desplazamiento corto y rapidísimo hacia donde miras, durante el que nada te toca. El muro te para.',
    r: [{ dist: 4.5 }, { dist: 5.5, cd: 6 }, { dist: 6.5, cd: 5 }],
    ranks: ['4,5 m', '5,5 m y recarga de 6 s', '6,5 m y recarga de 5 s'] }),
  senda_oculta: A({ name: 'Senda oculta', icon: 'circle', lvl: 5, cost: { mana: 20 }, cd: 40, range: 40, dur: 20, need: null, anim: 'cast', sfx: 'arcane', vfx: 'marcas en el mapa',
    desc: 'Las piedras que esconden algo zumban distinto. Marca en el mapa los pasajes y salas secretas cercanas.',
    r: [{ rad: 40 }, { rad: 60 }, { rad: 80, cd: 30 }],
    ranks: ['40 m', '60 m', '80 m y recarga de 30 s'] }),
  eco_vital: P({ name: 'Eco vital', icon: 'heart', lvl: 2, max: 3, desc: 'Cada criatura que abates te devuelve un poco de eco.', per: { killMana: 4 }, ranks: ['+4 de eco por baja', '+8', '+12'] }),
});

/* ---------------------------------------------------------- rama y requisito de cada habilidad */
const F = (lvl) => ['fisica', { lvl }];
const D = (dom, g, rama = 'cuerpo') => [rama, { dom, g }];
const E = (eco) => ['misterio', { eco }];
const REQ = {
  // armas (por práctica)
  golpe_poderoso: D('MELEE', 1), ataque_circular: D('ESPADA', 2), ruptura_armadura: D('LANZA', 2), golpe_aturdidor: D('HACHA', 2),
  contraataque: D('ESCUDO', 2), defensa_reforzada: D('ESCUDO', 3), danza_acero: D('ESPADA', 5), baluarte: D('ESCUDO', 5),
  sed_combate: D('MELEE', 3), brazo_firme: D('ESCUDO', 1),
  // arco (por práctica)
  disparo_preciso: D('ARCO', 1, 'arco'), disparo_cargado: D('ARCO', 2, 'arco'), disparo_rapido: D('ARCO', 2, 'arco'), flechas_multiples: D('ARCO', 3, 'arco'),
  disparo_perforante: D('ARCO', 3, 'arco'), disparo_debilitador: D('ARCO', 4, 'arco'), distraccion: D('ARCO', 4, 'arco'), disparo_en_movimiento: D('ARCO', 5, 'arco'),
  tiro_certero: D('ARCO', 6, 'arco'), pulso_firme: D('ARCO', 1, 'arco'), recuperador: D('ARCO', 2, 'arco'),
  // cuerpo (por nivel, con puntos)
  embestida: F(1), piel_dura: F(2), pies_ligeros: F(4), evasion_rapida: F(5), patada_salto: F(6), recuperacion_aguante: F(8), trampa_cazador: F(9), furia: F(12),
  // misterios (por ecos)
  percepcion: E(1), proyectil_magico: E(1), barrera: E(2), filo_eco: E(2), eco_vital: E(2), reserva_arcana: E(2), bola_fuego: E(3), paso_eco: E(3), flujo: E(3),
  descarga_electrica: E(4), lanza_hielo: E(4), onda: E(5), senda_oculta: E(5), canalizador: E(5), ralentizacion: E(6), circulo_arcano: E(7),
  muro_fuego: E(8), prision_hielo: E(8), sobrecarga: E(9),
};

/** Topes de las sumas de pasivas (por clave). */
export const PASSIVE_CAPS = { dmgTaken: [0.6, 1.2], guardCost: [0.55, 1], dodgeCost: [0.6, 1], drawSpeed: [1, 1.6], stagger: [1, 1.5], crit: [0, 0.2],
  manaMax: [1, 1.5], manaRegen: [1, 2], spellDmg: [1, 1.5], arrowKeep: [0, 0.5], killStam: [0, 30], killMana: [0, 12] };

export const maxRankOf = (d) => d?.max || PROG.maxRank;
for (const [id, d] of Object.entries(SKILL_DEFS)) {
  d.id = id;
  const q = REQ[id];
  if (!q) throw new Error(`habilidad sin rama: ${id}`);
  [d.rama, d.req] = q;
  if (d.req.lvl) d.lvl = d.req.lvl;
}
/** ¿Se aprende sola al alcanzar el requisito? (práctica y misterios). Las de la rama «cuerpo» cuestan un punto. */
export const autoLearned = (d) => d.rama !== 'fisica';
export const skillsOfRama = (rama) => Object.values(SKILL_DEFS).filter((d) => d.rama === rama);
