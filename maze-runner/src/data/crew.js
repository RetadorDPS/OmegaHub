/* =============================================================
   Misión 6B-1 — Datos de los compañeros de la partida normal.

   Una sola fuente de verdad para roles, nombres, aspecto, progresión y
   reglas de cada dificultad. El código (src/crew.js, src/squad.js) lee
   de aquí; no hay números sueltos repartidos.

   Reglas de diseño:
   · Un compañero empieza a NIVEL 1 con equipo común de nivel 1: no nace
     invencible. Sube de nivel con lo que hace (abatir, descubrir, abrir
     cofres) y se equipa con lo que le das o con lo que encuentra.
   · El nivel de un compañero no puede pasar de tu nivel + LEVEL_LEAD
     (la experiencia sobrante se guarda): la progresión territorial la
     marcas tú.
   · Las ventajas extraordinarias de la «Expedición asistida» (escudo del
     45 %, rescates, equipo épico) NO existen aquí: siguen solo en ese
     modo de prueba (src/squad.js, rules 'expedicion').
   ============================================================= */

/** Máximo de compañeros a la vez (referencia del propietario: cuatro). */
export const CREW_MAX = 4;
/** Candidatos que esperan en el Área (se renuevan al amanecer). */
export const CANDIDATES = 6;
/** Un compañero no sube más allá de tu nivel + esto. */
export const LEVEL_LEAD = 2;
/** Huecos de la bolsa de un compañero (objetos que encuentra). */
export const CREW_BAG = 10;

/* ---------------------------------------------------------- roles
   weapon: hueco del arma principal ('blade' | 'spear' | 'bow').
   start:  ids del catálogo (src/data/items.js, camp.ARMOR) con que llega,
           todo de nivel 1 o 2 y rareza común.
   hp / hpLvl: vida a nivel 1 y lo que suma cada nivel (el jugador: 100 / 7).
   dmg:    multiplicador sobre el daño de su arma (el jugador: 1).
   cd:     pausa entre golpes (s), además de la animación.
   look:   qué rol cumple en el grupo (lo usa la IA). */
export const ROLES = {
  capitan: {
    id: 'capitan', name: 'Capitán', short: 'Capitán', icon: 'compass', color: '#f3c75e',
    desc: 'Elige destinos, abre camino y dirige la expedición. Combate a media distancia con lanza.',
    weapon: 'spear', start: { spear: 'lanza_tosca', torso: 'peto_saco', feet: 'botas_saco' },
    hp: 115, hpLvl: 8, dmg: 1, cd: 0.7, run: 6.2, sight: 22,
    skills: ['Lee el laberinto: elige destinos sin explorar', 'Reagrupa al equipo', 'Mantiene la moral (los demás huyen menos)'],
  },
  guerrero: {
    id: 'guerrero', name: 'Guerrero protector', short: 'Guerrero', icon: 'shield', color: '#ff8a6e',
    desc: 'Primera línea. Intercepta lo que va hacia ti o hacia los heridos y cubre las retiradas.',
    weapon: 'blade', start: { blade: 'cuchillo_monte', shield: 'rodela_cuero', torso: 'peto_saco', head: 'helmet' },
    hp: 140, hpLvl: 10, dmg: 1.05, cd: 0.55, run: 6.0, sight: 18,
    skills: ['Intercepta: se pone entre el enemigo y quien protege', 'Aguanta más golpes', 'Cubre la retirada'],
  },
  arquero: {
    id: 'arquero', name: 'Arquero', short: 'Arquero', icon: 'bow', color: '#7fd0ff',
    desc: 'Ataca a distancia desde la retaguardia y avisa antes que nadie de lo que se acerca.',
    weapon: 'bow', start: { bow: 'arco_rama', hands: 'guantes_trapo', feet: 'botas_saco' },
    hp: 95, hpLvl: 6, dmg: 1, cd: 1.0, run: 6.2, sight: 30,
    skills: ['Dispara desde lejos (alcance de su arco)', 'Ve más lejos', 'Se aparta si le alcanzan'],
  },
  explorador: {
    id: 'explorador', name: 'Explorador de apoyo', short: 'Explorador', icon: 'pack', color: '#9be07a',
    desc: 'Rápido. Se desvía a cofres, vetas y restos, recoge el botín y levanta a los caídos.',
    weapon: 'blade', start: { blade: 'daga_hueso', legs: 'pantalon_saco', feet: 'botas_saco' },
    hp: 105, hpLvl: 7, dmg: 0.95, cd: 0.6, run: 6.6, sight: 20,
    skills: ['Abre cofres y arranca vetas', 'Levanta a los caídos más deprisa', 'Cura con los botiquines que lleve'],
  },
  // --- preparados para la Misión 7 (clases y habilidades): visibles pero bloqueados
  sanador: { id: 'sanador', name: 'Sanador', short: 'Sanador', icon: 'cross', color: '#e6a0ff', locked: 'Misión 7: clases y habilidades',
    desc: 'Cuidará heridas y venenos durante las expediciones.', weapon: 'blade', start: {}, hp: 90, hpLvl: 6, dmg: 0.8, cd: 0.7, run: 6.0, sight: 18, skills: [] },
  rastreador: { id: 'rastreador', name: 'Rastreador', short: 'Rastreador', icon: 'eye', color: '#ffd27a', locked: 'Misión 7: clases y habilidades',
    desc: 'Seguirá huellas de criaturas y encontrará guaridas.', weapon: 'bow', start: {}, hp: 95, hpLvl: 6, dmg: 0.9, cd: 0.9, run: 6.4, sight: 28, skills: [] },
};
export const ROLE_ORDER = ['capitan', 'guerrero', 'arquero', 'explorador'];
export const FUTURE_ROLES = ['sanador', 'rastreador'];

/* ---------------------------------------------------------- progresión
   Experiencia por nivel: la misma curva que el jugador (src/rpg.js), algo
   más suave (los compañeros reparten). */
export const CREW_XP = { kill: 1, assist: 0.35, chest: 14, mat: 4, discover: 10, region: 30, day: 12 };
export function crewXpFor(L) { return L <= 1 ? 0 : Math.round(38 * Math.pow(L - 1, 1.45)); }
export function crewLevelFromXp(xp, cap = 30) {
  let L = 1;
  while (L < cap && xp >= crewXpFor(L + 1)) L++;
  return L;
}
/** Vida máxima y multiplicador de daño a un nivel. */
export function crewStats(role, L) {
  const R = ROLES[role] || ROLES.explorador, k = Math.max(0, L - 1);
  return { maxHp: Math.round(R.hp + R.hpLvl * k), dmg: R.dmg * (1 + 0.045 * k) };
}

/* ---------------------------------------------------------- dificultad
   Qué pasa cuando un compañero cae (vida 0):
     downS     segundos en el suelo antes de que se decida su suerte
     reviveS   segundos de ayuda (otro compañero o tú al lado) para levantarlo
     standHp   vida con la que se levanta
     death     'never'   → se levanta solo, malherido, al acabar el tiempo
               'threat'  → muere si al acabar el tiempo hay enemigos cerca;
                           si no, se levanta malherido
               'always'  → muere si nadie lo levanta a tiempo
     selfUp    vida con la que se levanta solo (fracción)
     dmgTaken  daño que recibe (sobre el que recibirías tú)
     assist    ¿te dan un botiquín de su bolsa si te ven muy herido?
   El jugador muere según SUS reglas (difficulty.js): los compañeros no lo
   rescatan ni lo vuelven inmortal. En Pesadilla la muerte es definitiva. */
export const CREW_DIFF = {
  facil:     { downS: 40, reviveS: 2.5, standHp: 0.6, death: 'never',  selfUp: 0.35, dmgTaken: 0.75, assist: true },
  normal:    { downS: 30, reviveS: 3,   standHp: 0.5, death: 'threat', selfUp: 0.25, dmgTaken: 1,    assist: true },
  dificil:   { downS: 22, reviveS: 3.5, standHp: 0.4, death: 'threat', selfUp: 0.2,  dmgTaken: 1.15, assist: true },
  pesadilla: { downS: 14, reviveS: 4,   standHp: 0.35, death: 'always', selfUp: 0,   dmgTaken: 1.3,  assist: false },
};
export const crewDiff = (id) => CREW_DIFF[id] || CREW_DIFF.normal;

/* ---------------------------------------------------------- nombres y aspecto
   Nombres propios del juego (no de la película). Se eligen con la semilla
   de la partida: la misma partida, los mismos candidatos. */
export const NAMES_F = ['Brisa', 'Dalia', 'Iria', 'Kira', 'Nadia', 'Petra', 'Runa', 'Sela', 'Vera', 'Zoe', 'Alma', 'Greta', 'Lía', 'Maya', 'Oria', 'Tea'];
export const NAMES_M = ['Aren', 'Corvo', 'Eloy', 'Gael', 'Hiro', 'Jonás', 'Lio', 'Mael', 'Oto', 'Quim', 'Tavo', 'Yago', 'Bruno', 'Dario', 'Fede', 'Nilo'];
export const HAIR_F = [['Hair_Long'], ['Hair_Buns'], ['Hair_SimpleParted']];
export const HAIR_M = [['Hair_Buzzed'], ['Hair_SimpleParted'], ['Hair_Buzzed', 'Hair_Beard'], ['Hair_SimpleParted', 'Hair_Beard'], ['Hair_Long']];
export const HAIR_COLORS = [0x15100c, 0x2a1a10, 0x3a2412, 0x5a3a1c, 0x8a5a2c, 0xd8c8a0, 0x9a3a1a];
export const SKINS = [0x6e4630, 0x8a5a3c, 0xa87250, 0xc58c64, 0xe2b896, 0xf0caa8];

/** Estados posibles de un compañero (los muestra la interfaz). */
export const CREW_STATE = {
  base: 'En el Área',
  squad: 'En la escuadra',
  down: 'Caído',
  dead: 'Muerto',
};
