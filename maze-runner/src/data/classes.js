/* =============================================================
   Maze Runner — Clases, atributos, especializaciones y habilidades
   (Misión 7B). ÚNICA fuente de datos de la progresión del personaje.

   · Todo tiene id estable (se guarda en la partida: no renombrar).
   · Las habilidades se describen aquí (qué hacen, cuánto cuestan, qué
     piden, cómo evolucionan); su efecto real vive en src/skills.js,
     que las registra en el kit de combate (src/combatkit.js). Una
     habilidad sin implementación no se ofrece (skills.js lo comprueba).
   · Los atributos tienen rendimientos decrecientes (attrEff) y las
     pasivas, topes (PASSIVE_CAPS): no hay multiplicadores desbocados.
   ============================================================= */

/* ---------------------------------------------------------- atributos
   Valor efectivo: completo hasta 20, la mitad de 20 a 50, nada más allá. */
export const ATTR_IDS = ['fue', 'des', 'vit', 'res', 'int', 'pre'];
export const ATTRS = {
  fue: { name: 'Fuerza', short: 'FUE', icon: 'fist', desc: 'Daño y aturdimiento de los golpes cuerpo a cuerpo.', per: [['dmg', 0.012, 'daño cuerpo a cuerpo'], ['stagger', 0.01, 'aturdimiento']] },
  des: { name: 'Destreza', short: 'DES', icon: 'feather', desc: 'Velocidad de los golpes y del tensado; la esquiva cuesta menos.', per: [['atkSpeed', 0.005, 'velocidad de golpe'], ['drawSpeed', 0.008, 'velocidad de tensado'], ['dodgeCost', -0.008, 'aguante de la esquiva']] },
  vit: { name: 'Vitalidad', short: 'VIT', icon: 'heart', desc: 'Vida máxima y regeneración de vida.', per: [['hp', 3, 'vida máxima', 'flat'], ['healthRegen', 0.015, 'regeneración de vida']] },
  res: { name: 'Resistencia', short: 'RES', icon: 'bolt', desc: 'Aguante máximo; bloquear cuesta menos.', per: [['stam', 1.5, 'aguante máximo', 'flat'], ['guardCost', -0.008, 'aguante al bloquear'], ['stamRegen', 0.008, 'recuperación de aguante']] },
  int: { name: 'Intelecto', short: 'INT', icon: 'eye', desc: 'Maná, poder y recuperación de los hechizos.', per: [['mana', 4, 'maná máximo', 'flat'], ['spellDmg', 0.02, 'daño de hechizos'], ['manaRegen', 0.02, 'recuperación de maná']] },
  pre: { name: 'Precisión', short: 'PRE', icon: 'target', desc: 'Probabilidad de crítico y daño de las flechas.', per: [['crit', 0.004, 'probabilidad de crítico', 'add'], ['bowDmg', 0.012, 'daño de flechas']] },
};
/** Topes de los multiplicadores que reducen costes (nunca por debajo). */
export const ATTR_FLOORS = { dodgeCost: 0.75, guardCost: 0.7 };
export function attrEff(a) {
  a = Math.max(0, a || 0);
  return Math.min(a, 20) + 0.5 * Math.max(0, Math.min(a, 50) - 20);
}

/* ---------------------------------------------------------- progresión */
export const PROG = {
  spPerLevel: 1,        // puntos de habilidad por nivel nuevo
  apPerLevel: 1,        // puntos de atributo por nivel nuevo
  specLevel: 8,         // nivel al que se elige especialización
  slots: 4,             // ranuras de habilidad en el HUD
  maxRank: 3,
  rankLevel: [0, 4, 8], // niveles por encima del requisito para el rango 2 y 3
  // dominio de armas: experiencia por familia y bonus pequeño por grado
  mastery: { perHit: 1, perKill: 6, hitsPerFoe: 6, grades: [0, 20, 60, 130, 240, 400, 620, 900, 1250, 1700, 2300],
             perGrade: { dmg: 0.012, speed: 0.006 } },
};

/* ---------------------------------------------------------- familias y afinidad
   Familias de armas para el dominio (cuerpo a cuerpo = la familia del arma). */
export const MASTERY_FAMILIES = {
  puños: 'Puños', daga: 'Dagas', cuchillo: 'Cuchillos', machete: 'Machetes', espada_corta: 'Espadas cortas', espada_larga: 'Espadas largas',
  espada_pesada: 'Espadas pesadas', hacha_ligera: 'Hachas', hacha_guerra: 'Hachas de guerra', maza: 'Mazas', martillo: 'Martillos',
  baston: 'Bastones', improvisada: 'Improvisadas', lanza: 'Lanzas', arco: 'Arcos', magia: 'Hechizos',
};

/* ---------------------------------------------------------- clases */
export const CLASS_IDS = ['guerrero', 'arquero', 'mago'];
export const CLASSES = {
  guerrero: {
    id: 'guerrero', name: 'Guerrero', color: '#d8794a', emblem: 'sword', resource: 'stamina',
    tagline: 'Acero, aguante y primera línea.',
    desc: 'Aguanta el golpe y lo devuelve. Domina las armas cuerpo a cuerpo, el escudo y la guardia: cada habilidad suya es un golpe de verdad que hay que acertar.',
    style: 'Cuerpo a cuerpo · guardia y contraataque',
    strengths: ['Mucha vida (+4 por nivel) y −10 % de daño recibido', 'Aguante: +25 % de recuperación, golpes −15 % de coste', 'Aplomo (no le cortan el golpe) y remate (+50 % a los heridos de muerte)', 'Rompe corazas y aguanta manadas en pasillos'],
    weaknesses: ['Poco alcance', 'Sufre contra lo que dispara de lejos', 'Depende del aguante'],
    base: { fue: 7, des: 3, vit: 6, res: 6, int: 1, pre: 2 },
    affinity: ['machete', 'espada_corta', 'espada_larga', 'espada_pesada', 'hacha_ligera', 'hacha_guerra', 'maza', 'martillo', 'escudo', 'lanza'],
    affinityMods: { dmg: 1.05, atkCost: 0.92 },
    innate: { hpLvl: 4, mods: { dmgTaken: 0.9, stamRegen: 1.25, atkCost: 0.85 }, add: { aplomo: 1, remate: 0.5 } },   // M7B: la primera línea de verdad (src/classes.js · apply)
    start: { gear: [['hachuela', 'comun']], items: { medkit: 1 }, arrows: 0, skills: ['golpe_poderoso', 'embestida'] },
    gearText: 'Hachuela · 1 botiquín',
    specs: ['guardian', 'berserker', 'maestro_armas'],
  },
  arquero: {
    id: 'arquero', name: 'Arquero', color: '#7fb85a', emblem: 'bow', resource: 'stamina',
    tagline: 'Distancia, movilidad y puntería.',
    desc: 'Pelea antes de que lleguen. Sus disparos especiales son flechas reales que chocan con los muros; gasta flechas, así que recoge las que clava y fabrica las especiales.',
    style: 'A distancia · moverse y disparar',
    strengths: ['Daño a distancia y críticos', 'Movilidad y esquiva baratas', 'Controla el ritmo del combate'],
    weaknesses: ['Poca vida', 'Gasta flechas', 'Sufre en pasillos cerrados y cuerpo a cuerpo'],
    base: { fue: 3, des: 7, vit: 4, res: 4, int: 1, pre: 6 },
    affinity: ['arco', 'arco_pesado', 'daga', 'cuchillo', 'lanza'],
    affinityMods: { bowDmg: 1.06, drawSpeed: 1.06 },
    start: { gear: [['arco_rama', 'comun'], ['cuchillo_monte', 'comun']], items: {}, arrows: 14, skills: ['disparo_preciso', 'disparo_cargado'] },
    gearText: 'Arco de rama · 14 flechas · cuchillo de monte',
    specs: ['tirador', 'cazador', 'arquero_combate'],
  },
  mago: {
    id: 'mago', name: 'Mago', color: '#7aa6ff', emblem: 'staff', resource: 'mana',
    tagline: 'Maná, control y elementos.',
    desc: 'Lanza hechizos con maná: proyectiles que chocan con la piedra, fuego que ilumina y asusta, hielo que frena, rayos que saltan de criatura en criatura. Con bastón, más poder.',
    style: 'A distancia · control de zona',
    strengths: ['Daño en área y control', 'Fuego que ilumina y aparta', 'Barrera contra el daño'],
    weaknesses: ['Muy poca vida', 'Sin maná, poco que hacer', 'Lento cuerpo a cuerpo'],
    base: { fue: 2, des: 4, vit: 4, res: 3, int: 8, pre: 4 },
    affinity: ['baston'],
    affinityMods: { spellDmg: 1.08, manaRegen: 1.1 },
    start: { gear: [['baston_aprendiz', 'comun']], items: { battery: 1 }, arrows: 0, skills: ['proyectil_magico', 'bola_fuego'] },
    gearText: 'Bastón de aprendiz (foco arcano) · 1 batería',
    specs: ['piromante', 'crionista', 'arcanista'],
  },
};

/* ---------------------------------------------------------- especializaciones
   Se elige una al nivel PROG.specLevel y no se cambia. mods: fuente
   'spec:<id>' en el kit de combate (multiplicadores con tope); add: sumas. */
export const SPECS = {
  guardian:        { cls: 'guerrero', name: 'Guardián', desc: 'El muro. Para, aguanta y protege a los suyos.', mods: { dmgTaken: 0.88, guardBlock: 1.12, guardCost: 0.85, parryWin: 1.25 }, skill: 'baluarte', perks: ['−12 % de daño recibido', 'Guardia +12 % y más barata', 'Ventana de parada +25 %', 'Contraataque más largo'] },
  berserker:       { cls: 'guerrero', name: 'Berserker', desc: 'Golpea más fuerte cuanto más le duele.', mods: { dmg: 1.1, atkSpeed: 1.06, dmgTaken: 1.06 }, skill: 'furia', perks: ['+10 % de daño y +6 % de velocidad', 'Con poca vida, +20 % de daño', 'Recibe un 6 % más'] },
  maestro_armas:   { cls: 'guerrero', name: 'Maestro de armas', desc: 'Cualquier arma en sus manos parece hecha para él.', mods: { heavyDmg: 1.1, stagger: 1.08 }, add: { crit: 0.05 }, masteryK: 1.5, skill: 'danza_acero', perks: ['+5 % de crítico', 'Dominio de armas ×1,5', 'Golpes pesados +10 %'] },
  tirador:         { cls: 'arquero', name: 'Tirador', desc: 'Un disparo, una baja. Paciencia y puntería.', mods: { bowDmg: 1.1, drawSpeed: 1.08 }, add: { crit: 0.04 }, skill: 'tiro_certero', perks: ['+10 % de daño con arco', '+4 % de crítico', 'Tensado +8 %'] },
  cazador:         { cls: 'arquero', name: 'Cazador', desc: 'Conoce a las criaturas, sus rastros y sus trampas.', mods: { bowDmg: 1.04 }, beastK: 1.15, skill: 'trampa_cazador', perks: ['+15 % de daño a las especies de las Ruinas', 'Trampas sin gastar cepos', 'Flechas debilitadoras más largas'] },
  arquero_combate: { cls: 'arquero', name: 'Arquero de combate', desc: 'Dispara a quemarropa y se zafa a patadas.', mods: { dmg: 1.1, dodgeCost: 0.85, atkSpeed: 1.05 }, skill: 'patada_salto', perks: ['+10 % de daño cuerpo a cuerpo', 'Esquiva −15 % de aguante', 'Golpes +5 % más rápidos'] },
  piromante:       { cls: 'mago', name: 'Piromante', desc: 'Fuego que quema, ilumina y aparta.', fireK: 1.2, skill: 'muro_fuego', perks: ['Hechizos de fuego +20 %', 'Quemaduras más largas', 'La bola de fuego deja llamas siempre'] },
  crionista:       { cls: 'mago', name: 'Crionista', desc: 'Frena el mundo hasta congelarlo.', iceK: 1.25, skill: 'prision_hielo', perks: ['Hielo y ralentización +25 %', 'Lo congelado recibe +30 %', 'La lanza de hielo congela antes'] },
  arcanista:       { cls: 'mago', name: 'Arcanista', desc: 'Maná puro: más hechizos, más seguidos.', mods: { manaRegen: 1.25, spellCd: 0.9 }, skill: 'sobrecarga', perks: ['Maná +25 % más rápido', 'Recargas de hechizos −10 %', 'El proyectil mágico se divide'] },
};

/* ---------------------------------------------------------- habilidades
   Campos: id, name, cls, spec (exclusiva), kind ('active'|'passive'),
   lvl (nivel mínimo), cost {stam|mana}, cd (s), range (m), dmg (×),
   dur (s), anim, sfx, vfx, need (arma: 'melee'|'bow'|null), icon,
   desc, ranks [texto de cada rango] y r (valores por rango).          */
const A = (o) => ({ kind: 'active', ...o });
const P = (o) => ({ kind: 'passive', ...o });

export const SKILL_DEFS = {
  // ------------------------------------------------ guerrero
  golpe_poderoso: A({ cls: 'guerrero', name: 'Golpe poderoso', icon: 'smash', lvl: 1, cost: { stam: 18 }, cd: 6, range: 2.8, need: 'melee', anim: 'chop', sfx: 'heavy', vfx: 'chispas y onda',
    desc: 'Un tajo descendente con todo el peso del cuerpo: mucho daño, aturde y agrieta corazas.',
    r: [{ dmg: 1.9, cd: 6 }, { dmg: 2.2, cd: 5 }, { dmg: 2.4, cd: 5, quake: 2.6 }],
    ranks: ['×1,9 de daño, aturde', '×2,2 y recarga de 5 s', '×2,4 y el impacto sacude el suelo (2,6 m)'] }),
  embestida: A({ cls: 'guerrero', name: 'Embestida', icon: 'dash', lvl: 1, cost: { stam: 20 }, cd: 8, range: 5, need: null, anim: 'charge', sfx: 'rush', vfx: 'polvo',
    desc: 'Carga con el hombro: recorre unos metros, derriba a la primera criatura y te deja pegado a ella.',
    r: [{ dist: 5, dmg: 26, knock: 2.6, through: false }, { dist: 6, dmg: 34, knock: 3, through: true }, { dist: 7, dmg: 40, knock: 3.4, through: true, stun: 1.4 }],
    ranks: ['5 m, derriba al primero', '6 m y arrolla a todos los del camino', '7 m y los deja aturdidos 1,4 s'] }),
  ataque_circular: A({ cls: 'guerrero', name: 'Ataque circular', icon: 'spin', lvl: 3, cost: { stam: 24 }, cd: 9, range: 2.9, need: 'melee', anim: 'spin', sfx: 'swing', vfx: 'estela circular',
    desc: 'Giras sobre ti con el arma extendida: golpea a todo lo que te rodea y lo aparta.',
    r: [{ dmg: 1.2, spins: 1 }, { dmg: 1.45, spins: 1 }, { dmg: 1.45, spins: 2 }],
    ranks: ['Un giro completo', 'Más daño (×1,45)', 'Dos giros seguidos'] }),
  ruptura_armadura: A({ cls: 'guerrero', name: 'Ruptura de armadura', icon: 'crack', lvl: 4, cost: { stam: 16 }, cd: 10, range: 2.6, need: 'melee', anim: 'thrust', sfx: 'clank', vfx: 'chispas naranjas',
    desc: 'Un golpe dirigido a las juntas: agrieta la coraza al instante y deja a la criatura expuesta.',
    r: [{ dmg: 1.25, exposeT: 6, expose: 1.25 }, { dmg: 1.35, exposeT: 8, expose: 1.3 }, { dmg: 1.45, exposeT: 10, expose: 1.4 }],
    ranks: ['Expuesta 6 s (+25 % de daño recibido)', '8 s y +30 %', '10 s y +40 %'] }),
  contraataque: A({ cls: 'guerrero', name: 'Contraataque', icon: 'riposte', lvl: 5, cost: { stam: 12 }, cd: 12, range: 2.5, need: 'melee', anim: 'guard', sfx: 'parry', vfx: 'destello',
    desc: 'Te pones en guardia de réplica: el próximo golpe de frente se para solo y respondes al instante.',
    r: [{ win: 1.2, mul: 1.0 }, { win: 1.7, mul: 1.2 }, { win: 1.7, mul: 1.5, heal: 10 }],
    ranks: ['Guardia de réplica 1,2 s', '1,7 s y réplica +20 %', 'Réplica +50 % y recuperas 10 de vida'] }),
  golpe_aturdidor: A({ cls: 'guerrero', name: 'Golpe aturdidor', icon: 'stun', lvl: 6, cost: { stam: 18 }, cd: 11, range: 2.3, need: 'melee', anim: 'thrust', sfx: 'thud', vfx: 'estrellas',
    desc: 'Un golpe seco con el pomo o el canto: poco daño, pero la criatura queda aturdida.',
    r: [{ dmg: 0.6, stun: 2.0 }, { dmg: 0.7, stun: 2.6 }, { dmg: 0.8, stun: 2.6, area: 2.2 }],
    ranks: ['Aturde 2 s', 'Aturde 2,6 s', 'Y aturde a las de alrededor (2,2 m)'] }),
  defensa_reforzada: A({ cls: 'guerrero', name: 'Defensa reforzada', icon: 'shield', lvl: 8, cost: { stam: 10 }, cd: 20, dur: 8, need: null, anim: 'brace', sfx: 'clank', vfx: 'aura de acero',
    desc: 'Aprietas los dientes y afirmas los pies: recibes menos daño, bloquear cuesta menos y nada te mueve.',
    r: [{ dur: 8, taken: 0.75 }, { dur: 10, taken: 0.72 }, { dur: 10, taken: 0.65 }],
    ranks: ['8 s: −25 % de daño, guardia a mitad de coste', '10 s y −28 %', '−35 % de daño'] }),
  recuperacion_aguante: A({ cls: 'guerrero', name: 'Segundo aliento', icon: 'breath', lvl: 10, cost: {}, cd: 35, need: null, anim: 'breath', sfx: 'breath', vfx: 'pulso',
    desc: 'Recuperación de aguante: un respiro hondo devuelve buena parte del aguante y lo regenera más rápido un rato.',
    r: [{ amt: 0.45, cd: 35 }, { amt: 0.45, cd: 28 }, { amt: 0.6, cd: 28 }],
    ranks: ['+45 % del aguante y regeneración ×1,6 6 s', 'Recarga de 28 s', '+60 % del aguante'] }),
  piel_dura: P({ cls: 'guerrero', name: 'Piel dura', icon: 'shield', lvl: 2, max: 3, desc: 'Recibes un 4 % menos de daño por rango.', per: { dmgTaken: -0.04 }, ranks: ['−4 %', '−8 %', '−12 %'] }),
  brazo_firme: P({ cls: 'guerrero', name: 'Brazo firme', icon: 'fist', lvl: 3, max: 3, desc: 'Bloquear cuesta menos y tus golpes aturden más.', per: { guardCost: -0.06, stagger: 0.05 }, ranks: ['−6 % / +5 %', '−12 % / +10 %', '−18 % / +15 %'] }),
  sed_combate: P({ cls: 'guerrero', name: 'Sed de combate', icon: 'breath', lvl: 5, max: 3, desc: 'Cada baja te devuelve aguante.', per: { killStam: 8 }, ranks: ['+8 de aguante por baja', '+16', '+24'] }),

  // ------------------------------------------------ arquero
  disparo_preciso: A({ cls: 'arquero', name: 'Disparo preciso', icon: 'aim', lvl: 1, cost: { stam: 8 }, cd: 6, range: 60, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela dorada',
    desc: 'Tensas a tope y apuntas a lo vital: la flecha sale exacta, con crítico seguro.',
    r: [{ dmg: 0.8, pen: 0 }, { dmg: 1.0, pen: 0 }, { dmg: 1.15, pen: 0.5 }],
    ranks: ['Crítico seguro, sin desvío', '+20 % de daño', '+40 % y atraviesa corazas'] }),
  disparo_cargado: A({ cls: 'arquero', name: 'Disparo cargado', icon: 'heavyshot', lvl: 1, cost: { stam: 16 }, cd: 9, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela gruesa',
    desc: 'Un tensado al límite de la cuerda: la flecha pega como un mazo y empuja a la criatura.',
    r: [{ dmg: 1.7, knock: 2.4 }, { dmg: 1.95, knock: 2.8 }, { dmg: 2.2, knock: 3.2, stun: 1.2 }],
    ranks: ['×1,7 de daño y empuja', '×1,95', '×2,2 y derriba (1,2 s)'] }),
  disparo_rapido: A({ cls: 'arquero', name: 'Disparo rápido', icon: 'rapid', lvl: 3, cost: { stam: 14 }, cd: 9, range: 45, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estelas',
    desc: 'Varias flechas seguidas sin tensar del todo. Cada una gasta una flecha.',
    r: [{ n: 3, dmg: 0.4 }, { n: 4, dmg: 0.42 }, { n: 5, dmg: 0.46 }],   // M7B equilibrio: sin tensar del todo, cada flecha pega menos
    ranks: ['3 flechas', '4 flechas', '5 flechas, algo más fuertes'] }),
  flechas_multiples: A({ cls: 'arquero', name: 'Flechas múltiples', icon: 'multi', lvl: 4, cost: { stam: 16 }, cd: 11, range: 40, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'abanico',
    desc: 'Un abanico de flechas reales: cada una vuela, choca y se clava por su cuenta. Cada una gasta una flecha.',
    r: [{ n: 3, spread: 0.2, dmg: 0.45 }, { n: 4, spread: 0.24, dmg: 0.47 }, { n: 5, spread: 0.28, dmg: 0.5 }],   // para grupos: a una sola criatura no le llegan todas
    ranks: ['3 flechas en abanico', '4 flechas', '5 flechas'] }),
  disparo_perforante: A({ cls: 'arquero', name: 'Disparo perforante', icon: 'pierce', lvl: 5, cost: { stam: 14 }, cd: 10, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela',
    desc: 'La flecha atraviesa a la criatura y sigue: alcanza a las que van detrás en fila.',
    r: [{ pierce: 2, dmg: 0.95 }, { pierce: 3, dmg: 1.05 }, { pierce: 4, dmg: 1.15 }],
    ranks: ['Atraviesa 2 criaturas', 'Atraviesa 3', 'Atraviesa 4 y pega más'] }),
  disparo_debilitador: A({ cls: 'arquero', name: 'Disparo debilitador', icon: 'weaken', lvl: 6, cost: { stam: 12 }, cd: 10, range: 55, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'humo morado',
    desc: 'Una flecha a los tendones: la criatura pega más flojo y se mueve peor un rato.',
    r: [{ t: 8, weak: 0.7 }, { t: 10, weak: 0.7 }, { t: 10, weak: 0.6 }],
    ranks: ['8 s: −30 % de daño y más lenta', '10 s', '−40 % de daño'] }),
  distraccion: A({ cls: 'arquero', name: 'Distracción', icon: 'lure', lvl: 7, cost: { stam: 10 }, cd: 14, range: 50, need: 'bow', anim: 'shoot', sfx: 'whistle', vfx: 'ondas',
    desc: 'Una flecha silbante lejos de ti: las criaturas van hacia el ruido y pierden tu rastro.',
    r: [{ rad: 30 }, { rad: 45 }, { rad: 45, flash: 3 }],
    ranks: ['Atrae en 30 m', 'En 45 m', 'Y ciega a las que estén al lado (3 m)'] }),
  evasion_rapida: A({ cls: 'arquero', name: 'Evasión rápida', icon: 'leap', lvl: 8, cost: { stam: 14 }, cd: 6, need: null, anim: 'leap', sfx: 'dodge', vfx: 'polvo',
    desc: 'Un salto atrás con invulnerabilidad: el siguiente tensado es instantáneo.',
    r: [{ dist: 5 }, { dist: 6, cd: 5 }, { dist: 6, cd: 5, caltrops: 2.5 }],
    ranks: ['Salto de 5 m', '6 m y recarga de 5 s', 'Deja abrojos que frenan a quien te sigue'] }),
  disparo_en_movimiento: A({ cls: 'arquero', name: 'Disparo en movimiento', icon: 'run', lvl: 10, cost: { stam: 10 }, cd: 20, dur: 8, need: null, anim: 'buff', sfx: 'buff', vfx: 'brillo',
    desc: 'Unos segundos de soltura total: tensas corriendo sin frenar, más rápido y sin desvío.',
    r: [{ dur: 8 }, { dur: 10 }, { dur: 12 }],
    ranks: ['8 s', '10 s', '12 s'] }),
  pulso_firme: P({ cls: 'arquero', name: 'Pulso firme', icon: 'aim', lvl: 2, max: 3, desc: 'Tensas más rápido y aciertas más críticos.', per: { drawSpeed: 0.06, crit: 0.02 }, ranks: ['+6 % / +2 %', '+12 % / +4 %', '+18 % / +6 %'] }),
  recuperador: P({ cls: 'arquero', name: 'Flechas cuidadas', icon: 'multi', lvl: 3, max: 3, desc: 'Tus flechas se rompen menos al impactar.', per: { arrowKeep: 0.15 }, ranks: ['−15 % de roturas', '−30 %', '−45 %'] }),
  pies_ligeros: P({ cls: 'arquero', name: 'Pies ligeros', icon: 'leap', lvl: 5, max: 3, desc: 'Esquivar cuesta menos aguante.', per: { dodgeCost: -0.06 }, ranks: ['−6 %', '−12 %', '−18 %'] }),

  // ------------------------------------------------ mago
  proyectil_magico: A({ cls: 'mago', name: 'Proyectil mágico', icon: 'orb', lvl: 1, cost: { mana: 8 }, cd: 0.6, range: 40, need: null, anim: 'cast', sfx: 'arcane', vfx: 'orbe azul',
    desc: 'Un orbe de energía que busca levemente a la criatura más cercana a tu mira. Choca con la piedra.',
    r: [{ dmg: 34, n: 1 }, { dmg: 40, n: 1 }, { dmg: 34, n: 2 }],
    ranks: ['34 de daño', '40 de daño', 'Dos orbes a la vez'] }),
  bola_fuego: A({ cls: 'mago', name: 'Bola de fuego', icon: 'fire', lvl: 1, cost: { mana: 22 }, cd: 5, range: 35, need: null, anim: 'cast', sfx: 'fire', vfx: 'explosión y llamas',
    desc: 'Estalla al chocar: daña y quema en área. Las llamas iluminan y las criaturas no las cruzan.',
    r: [{ dmg: 42, rad: 2.6, flames: 0 }, { dmg: 50, rad: 2.9, flames: 4 }, { dmg: 58, rad: 3.4, flames: 6 }],
    ranks: ['Estalla en 2,6 m y quema', 'Deja llamas 4 s', '3,4 m y llamas 6 s'] }),
  descarga_electrica: A({ cls: 'mago', name: 'Descarga eléctrica', icon: 'zap', lvl: 3, cost: { mana: 18 }, cd: 4, range: 14, need: null, anim: 'cast', sfx: 'zap', vfx: 'rayo encadenado',
    desc: 'Un rayo instantáneo que salta de criatura en criatura. Bajo la lluvia, más fuerte.',
    r: [{ dmg: 34, jumps: 2 }, { dmg: 38, jumps: 3 }, { dmg: 42, jumps: 4 }],
    ranks: ['Salta a 2 más', 'A 3 más', 'A 4 más'] }),
  lanza_hielo: A({ cls: 'mago', name: 'Lanza de hielo', icon: 'ice', lvl: 4, cost: { mana: 16 }, cd: 3.5, range: 40, need: null, anim: 'cast', sfx: 'ice', vfx: 'esquirlas',
    desc: 'Una esquirla rápida que frena a la criatura. Lo que ya está frenado, se congela.',
    r: [{ dmg: 32, slow: 5, pierce: 0 }, { dmg: 36, slow: 6, pierce: 1 }, { dmg: 40, slow: 6, pierce: 1, freeze: 1.5 }],
    ranks: ['Frena 5 s', 'Atraviesa a 1 y frena 6 s', 'Congela 1,5 s a lo ya frenado'] }),
  barrera: A({ cls: 'mago', name: 'Barrera', icon: 'barrier', lvl: 5, cost: { mana: 25 }, cd: 18, dur: 8, need: null, anim: 'cast', sfx: 'barrier', vfx: 'esfera',
    desc: 'Una esfera de fuerza que absorbe el daño hasta romperse.',
    r: [{ hp: 40, dur: 8 }, { hp: 55, dur: 9 }, { hp: 70, dur: 10, burst: 4 }],
    ranks: ['Absorbe 40 (+INT)', 'Absorbe 55', 'Absorbe 70 y al romperse empuja (4 m)'] }),
  onda: A({ cls: 'mago', name: 'Onda de choque', icon: 'wave', lvl: 6, cost: { mana: 20 }, cd: 9, range: 4.5, need: null, anim: 'cast', sfx: 'wave', vfx: 'anillo',
    desc: 'Una onda que aparta a todo lo que te rodea y lo tambalea. No atraviesa la piedra.',
    r: [{ rad: 4.5, dmg: 18, knock: 3 }, { rad: 5, dmg: 24, knock: 3.4 }, { rad: 6, dmg: 28, knock: 3.8 }],
    ranks: ['4,5 m', '5 m y más daño', '6 m'] }),
  circulo_arcano: A({ cls: 'mago', name: 'Círculo arcano', icon: 'circle', lvl: 8, cost: { mana: 30 }, cd: 14, range: 14, dur: 5, need: null, anim: 'cast', sfx: 'arcane', vfx: 'círculo en el suelo',
    desc: 'Un círculo en el suelo donde apuntas: lo que está dentro sufre daño cada segundo.',
    r: [{ dps: 14, rad: 3, dur: 5 }, { dps: 18, rad: 3.2, dur: 5 }, { dps: 18, rad: 3.4, dur: 6, slow: true }],
    ranks: ['14 de daño por segundo, 5 s', '18 por segundo', '6 s y frena a lo de dentro'] }),
  ralentizacion: A({ cls: 'mago', name: 'Ralentización', icon: 'slow', lvl: 10, cost: { mana: 24 }, cd: 16, range: 7, need: null, anim: 'cast', sfx: 'slow', vfx: 'niebla',
    desc: 'Una niebla espesa a tu alrededor: todo lo que está dentro se mueve y ataca más despacio.',
    r: [{ rad: 7, t: 6 }, { rad: 8, t: 6, atkCd: 1 }, { rad: 8, t: 9, atkCd: 1 }],
    ranks: ['7 m, 6 s', '8 m y atacan más tarde', '9 s'] }),
  reserva_arcana: P({ cls: 'mago', name: 'Reserva arcana', icon: 'orb', lvl: 2, max: 3, desc: 'Más maná máximo.', per: { manaMax: 0.1 }, ranks: ['+10 %', '+20 %', '+30 %'] }),
  flujo: P({ cls: 'mago', name: 'Flujo', icon: 'wave', lvl: 3, max: 3, desc: 'El maná se recupera antes.', per: { manaRegen: 0.12 }, ranks: ['+12 %', '+24 %', '+36 %'] }),
  canalizador: P({ cls: 'mago', name: 'Canalizador', icon: 'zap', lvl: 5, max: 3, desc: 'Tus hechizos hacen más daño.', per: { spellDmg: 0.05 }, ranks: ['+5 %', '+10 %', '+15 %'] }),

  // ------------------------------------------------ exclusivas de especialización (1 rango)
  baluarte: A({ cls: 'guerrero', spec: 'guardian', name: 'Baluarte', icon: 'taunt', lvl: 8, max: 1, cost: { stam: 15 }, cd: 25, dur: 6, range: 10, need: null, anim: 'brace', sfx: 'roar', vfx: 'anillo',
    desc: 'Un grito que atrae a las criaturas cercanas hacia ti (y no hacia tus compañeros) mientras recibes un 30 % menos.', r: [{ rad: 10, dur: 6 }], ranks: ['10 m, 6 s'] }),
  furia: A({ cls: 'guerrero', spec: 'berserker', name: 'Furia', icon: 'rage', lvl: 8, max: 1, cost: { stam: 0 }, cd: 30, dur: 10, need: null, anim: 'roar', sfx: 'roar', vfx: 'aura roja',
    desc: '10 s: +30 % de daño, golpes más rápidos y baratos, y cada golpe te cura un poco.', r: [{ dur: 10 }], ranks: ['10 s'] }),
  danza_acero: A({ cls: 'guerrero', spec: 'maestro_armas', name: 'Danza de acero', icon: 'flurry', lvl: 8, max: 1, cost: { stam: 20 }, cd: 14, range: 2.8, need: 'melee', anim: 'combo', sfx: 'swing', vfx: 'estelas',
    desc: 'Cuatro golpes encadenados a toda velocidad con el arma que lleves.', r: [{ n: 4, dmg: 1.1 }], ranks: ['4 golpes'] }),
  tiro_certero: A({ cls: 'arquero', spec: 'tirador', name: 'Tiro certero', icon: 'snipe', lvl: 8, max: 1, cost: { stam: 20 }, cd: 18, range: 80, need: 'bow', anim: 'shoot', sfx: 'bow', vfx: 'estela blanca',
    desc: 'El disparo de tu vida: triple daño, crítico seguro y atraviesa a la primera.', r: [{ dmg: 3, pierce: 1 }], ranks: ['×3 y atraviesa'] }),
  trampa_cazador: A({ cls: 'arquero', spec: 'cazador', name: 'Trampa de cazador', icon: 'trap', lvl: 8, max: 1, cost: { stam: 10 }, cd: 20, need: null, anim: 'kneel', sfx: 'trap', vfx: 'cepo',
    desc: 'Montas un cepo a tus pies en un instante, sin gastar los tuyos: atrapa a la criatura que lo pise.', r: [{ n: 1 }], ranks: ['Un cepo'] }),
  patada_salto: A({ cls: 'arquero', spec: 'arquero_combate', name: 'Patada y salto', icon: 'kick', lvl: 8, max: 1, cost: { stam: 14 }, cd: 10, range: 2.4, need: null, anim: 'kick', sfx: 'thud', vfx: 'polvo',
    desc: 'Una patada que aparta y tambalea a la criatura de delante, y un salto atrás con el arco ya tenso.', r: [{ knock: 3.2 }], ranks: ['Aparta y salta'] }),
  muro_fuego: A({ cls: 'mago', spec: 'piromante', name: 'Muro de fuego', icon: 'firewall', lvl: 8, max: 1, cost: { mana: 35 }, cd: 24, range: 6, dur: 8, need: null, anim: 'cast', sfx: 'fire', vfx: 'llamas',
    desc: 'Una línea de llamas delante de ti: ilumina, quema y las criaturas no la cruzan.', r: [{ n: 5, dur: 8 }], ranks: ['5 llamas, 8 s'] }),
  prision_hielo: A({ cls: 'mago', spec: 'crionista', name: 'Prisión de hielo', icon: 'freeze', lvl: 8, max: 1, cost: { mana: 28 }, cd: 18, range: 16, need: null, anim: 'cast', sfx: 'ice', vfx: 'escarcha',
    desc: 'Congela a la criatura de tu mira: no se mueve y el siguiente golpe le hace un 30 % más.', r: [{ t: 3 }], ranks: ['3 s (la mitad a las grandes)'] }),
  sobrecarga: A({ cls: 'mago', spec: 'arcanista', name: 'Sobrecarga', icon: 'surge', lvl: 8, max: 1, cost: { mana: 10 }, cd: 40, dur: 8, need: null, anim: 'cast', sfx: 'arcane', vfx: 'aura',
    desc: '8 s: los hechizos cuestan la mitad y se recargan el doble de rápido.', r: [{ dur: 8 }], ranks: ['8 s'] }),
};

/** Topes de las sumas de pasivas + especialización (por clave). */
export const PASSIVE_CAPS = { dmgTaken: [0.6, 1.2], guardCost: [0.55, 1], dodgeCost: [0.6, 1], drawSpeed: [1, 1.6], stagger: [1, 1.5], crit: [0, 0.2],
  manaMax: [1, 1.5], manaRegen: [1, 2], spellDmg: [1, 1.5], arrowKeep: [0, 0.5], killStam: [0, 30] };

export const skillsOf = (cls) => Object.values(SKILL_DEFS).filter((d) => d.cls === cls);
export const maxRankOf = (d) => d?.max || PROG.maxRank;
for (const [id, d] of Object.entries(SKILL_DEFS)) d.id = id;
for (const [id, d] of Object.entries(SPECS)) d.id = id;
