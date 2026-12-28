/* =============================================================
   Misión 6C (E1) — Datos del ecosistema: quién come a quién, quién
   choca con quién, cómo reacciona cada especie a la luz, cuánto huele
   y qué rastro deja. Lo usa src/ecology.js.

   Las parejas son de especies que comparten bioma (src/data/species.js):
     bosque    lobo, jabalí, liebre, zancudo, carroñero, ariete, bejín
     pantano   jabalí, liebre, caimán, sapo, zancudo, bejín
     ruinas    lobo, liebre, centinela, carroñero, ciempiés, escarabajo, ariete
     cavernas  sapo, ciempiés, reptador, escarabajo, murciélago, bejín
     fortaleza centinela, carroñero, ciempiés, escarabajo, ariete, guardia
   ============================================================= */

/** Dieta: presas que caza cada depredador. `pack` = sólo con la manada (≥ 3). */
export const DIET = {
  leopardo: {prey:['liebre','rata'],night:true,hunger:1/290},
  depredador: {prey:['liebre','jabali'],night:true,hunger:1/300},
  lobo: { prey: ['ciervo','liebre', 'jabali', 'carronero', 'rata'], pack: ['jabali'], hunger: 1 / 260 },
  caiman: { prey: ['liebre', 'jabali', 'sapo'], hunger: 1 / 420 },
  sapo: { prey: ['zancudo', 'murcielago'], hunger: 1 / 300 },
  carronero: { prey: ['liebre'], night: true, hunger: 1 / 200, scav: true },
  ciempies: { prey: ['liebre', 'murcielago'], night: true, hunger: 1 / 320 },
  reptador: { prey: ['murcielago', 'sapo', 'ciempies', 'rata'], hunger: 1 / 300 },
  // M6C (E2): especies nuevas
  arana: { prey: ['murcielago', 'rata', 'zancudo'], night: true, hunger: 1 / 280 },
  serpiente: { prey: ['liebre', 'sapo'], hunger: 1 / 360 },
  // Arte 05 L3 (capa 3, sólo en partidas con wx.art053): el lince caza solo al anochecer
  lince: { prey: ['liebre', 'rata', 'zorro'], night: true, hunger: 1 / 300 },
  // herbívoros y construcciones: no cazan (el jabalí, el ariete y el escarabajo comen en su pasto)
};

/** Especies que comen carroña (además de la presa recién cazada por su cazador). */
export const SCAVENGERS = ['carronero', 'lobo', 'jabali', 'reptador', 'caiman', 'rata', 'oso'];

/** Rivales de territorio: pelean por el sitio (casi nunca a muerte). */
export const RIVALS = {
  jabali: ['ariete', 'lobo'],
  ariete: ['jabali', 'escarabajo'],
  escarabajo: ['ciempies', 'ariete'],
  lobo: ['carronero', 'jabali'],
  carronero: ['lobo'],
  caiman: ['jabali'],
  guardia: ['carronero', 'ciempies'],
  centinela: ['carronero'],
  sapo: ['sapo'],
  arana: ['ciempies'],
  ciempies: ['arana'],
};

/**
 * Reacción a la luz (linterna, farol, bengala, flecha luminosa).
 *   miedo     se aparta del foco (la manada grande se envalentona)
 *   atrae     se acerca a mirar de dónde sale
 *   curiosa   se para y mira; luego, indiferente
 *   furia     la luz de golpe la enfurece: carga
 *   paraliza  se queda helada un instante y luego huye
 *   nada      indiferente
 */
export const LIGHT = {
  lobo: 'miedo', jabali: 'furia', liebre: 'paraliza', caiman: 'nada', sapo: 'atrae',
  zancudo: 'atrae', centinela: 'nada', carronero: 'miedo', ciempies: 'miedo', reptador: 'nada',
  escarabajo: 'curiosa', ariete: 'furia', guardia: 'curiosa', murcielago: 'miedo', hongo: 'nada',
  arana: 'miedo', serpiente: 'nada', rata: 'miedo',
  zorro: 'paraliza', lince: 'miedo', oso: 'furia',   // Arte 05 L3
};

/** Olfato (u): de qué distancia te huele (más si estás herido o llevas carne). */
export const SMELL = { lobo: 26, jabali: 16, carronero: 34, caiman: 10, reptador: 22, ciempies: 12, sapo: 6, ariete: 8, rata: 30, serpiente: 8, arana: 10, zorro: 22, lince: 18, oso: 30 };

/** Rastro que deja: huella (forma) o nada (vuela, es fija o apenas pesa). */
export const TRACK = {
  lobo: 'pata', jabali: 'pezuna', liebre: 'pata_s', caiman: 'garra', sapo: 'pata_s', centinela: 'losa',
  carronero: 'pata', ciempies: 'surco', reptador: 'surco', escarabajo: 'garra', ariete: 'pezuna', guardia: 'losa',
  serpiente: 'surco', rata: 'pata_s',
  ciervo:'pezuna', castor:'pata_s', leopardo:'pata', depredador:'garra', ignarion:'garra',
  zorro: 'pata_s', lince: 'pata', oso: 'garra',   // Arte 05 L3
};

/** Textos de las señales (rastros que puedes leer). */
export const SIGN_TEXT = {
  pata: 'huellas de pata', pata_s: 'huellitas', pezuna: 'huellas de pezuña', garra: 'marcas de garra',
  surco: 'un surco arrastrado', losa: 'pisadas de piedra', sangre: 'gotas de sangre', huesos: 'huesos roídos',
  arañazo: 'arañazos en el suelo', excremento: 'excrementos', cadaver: 'un cadáver',
};

/** Límite de presas que el ecosistema se cobra por sector y día (no vacía una zona). */
export const ECO_KILLS_PER_DAY = 2;

/** M6C (§17): diferencias regionales: la misma especie no se comporta igual en cada bioma. */
export const BIOME_ECO = {
  pantano: { smell: 0.7, text: 'El agua y el barro tapan el olor: aquí te huelen peor.' },
  cavernas: { light: 1.35, text: 'Ojos hechos a la oscuridad: la luz se ve desde más lejos y asusta (o atrae) antes.' },
  ruinas: { scav: 1.3, text: 'Mucha carroña entre los escombros: los carroñeros acuden desde más lejos.' },
  bosque: { smell: 1.15, text: 'El viento entre los árboles lleva el olor: en el bosque te huelen antes.' },
  fortaleza: { rival: 0.6, text: 'Poco sitio y mucho dueño: en la fortaleza las disputas de territorio son más frecuentes.' },
};
