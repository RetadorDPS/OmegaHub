/* =============================================================
   Maze Runner — Catálogo central del equipamiento (M6A)

   ÚNICA fuente de verdad de QUÉ es cada arma, armadura y escudo. La
   lógica que lo usa está en src/inventory.js (ejemplares), src/gearcalc.js
   (estadísticas) y src/loot.js (botín). Aquí sólo hay datos.

   DEFINICIÓN (este archivo) ≠ EJEMPLAR (lo que lleva el jugador):
     definición: id estable, nombre, familia, nivel, estadísticas base…
     ejemplar:   { uid, def, rar, dur, durMax, aff: [], var?, mode, from }
                 (rareza, durabilidad, afijos, variante de dificultad y
                 de dónde salió). Ver src/inventory.js.

   Los ids que ya existían (gearstats.js, camp.ARMOR) NO cambian: las
   partidas guardadas los usan. Lo nuevo de la M6A usa nombres originales.

   Campos de una definición de arma:
     id, name, desc, family, tier (1..5 = nivel recomendado ×2), cat
     ('serie' | 'improvisada' | 'antigua' | 'excepcional' | 'unica'),
     stats { dmg, speed, reach } en la escala de gearstats (Machete del
     Área = 36 / 1,15 / 2,35), weight (kg), price (piezas, 0 = no se
     vende), unique? { rar, where, trait }, only? (dificultad exclusiva),
     upg (huecos de mejora para la 6B: datos preparados, sin uso aún).
   ============================================================= */

import { SWORD_DATA, BOW_DATA, HELMET_DATA, CHEST_DATA, GLOVE_DATA, PANTS_DATA, BOOT_DATA } from '../gearstats.js';
import { SET_PIECES } from './armorsets.js';

/* ---------------------------------------------------------- rarezas
   No son sólo un color: cambian estadísticas, número de afijos,
   durabilidad, dónde aparecen y cuánto se podrán mejorar (6B). */
export const RARITIES = {
  comun:      { id: 'comun',      name: 'Común',      color: '#c8c8c8', mul: 1.00, aff: [0, 0], dur: 1.00, upg: 1, order: 0 },
  poco_comun: { id: 'poco_comun', name: 'Poco común', color: '#62d36e', mul: 1.06, aff: [1, 1], dur: 1.10, upg: 2, order: 1 },
  raro:       { id: 'raro',       name: 'Raro',       color: '#4aa3ff', mul: 1.12, aff: [1, 2], dur: 1.20, upg: 3, order: 2 },
  epico:      { id: 'epico',      name: 'Épico',      color: '#b46bff', mul: 1.20, aff: [2, 2], dur: 1.35, upg: 4, order: 3 },
  legendario: { id: 'legendario', name: 'Legendario', color: '#ffb52e', mul: 1.30, aff: [2, 3], dur: 1.50, upg: 5, order: 4, trait: true },
  // mítico: sólo en Pesadilla (no se transfiere a otros modos)
  mitico:     { id: 'mitico',     name: 'Mítico',     color: '#ff4d6d', mul: 1.40, aff: [3, 3], dur: 1.70, upg: 6, order: 5, trait: true, only: 'pesadilla' },
};
export const RARITY_ORDER = ['comun', 'poco_comun', 'raro', 'epico', 'legendario', 'mitico'];

/* ---------------------------------------------------------- familias
   Identidad de combate (M6A §5). moves: juego de golpes de combat.js;
   grip: familia de agarre de data/grips.js; ref*: velocidad y alcance de
   referencia de la familia (el juego de golpes ya los tiene en cuenta: un
   arma de la familia con esos valores usa los golpes tal cual).
     crit / critMul   probabilidad y multiplicador del golpe crítico
     pen              penetración de armadura (coraza del Bruto, defensa)
     crack            golpes que cuenta contra la coraza (agrietarla antes)
     stamina          coste de aguante de los golpes (×)
     back             multiplicador por la espalda (el de siempre: 1,5)
     narrow           pierde barrido en pasillos estrechos (armas largas)
     dur              durabilidad base (golpes que aguanta)
     noise            ruido al golpear (×), para la IA
     block            (escudos) fracción del daño que para de frente     */
export const FAMILIES = {
  daga:          { name: 'Daga',            slot: 'blade',  moves: 'daga',         grip: 'dagger',  hands: 1, refSpeed: 1.5,  refReach: 1.95, crit: 0.12, critMul: 1.7, pen: 0.05, crack: 1, stamina: 0.7, back: 2.1, dur: 110, noise: 0.6, desc: 'Rapidísima y barata en aguante; poco alcance. Letal por la espalda.' },
  cuchillo:      { name: 'Cuchillo',        slot: 'blade',  moves: 'daga',         grip: 'dagger',  hands: 1, refSpeed: 1.4,  refReach: 2.0,  crit: 0.08, critMul: 1.6, pen: 0.05, crack: 1, stamina: 0.75, back: 1.8, dur: 130, noise: 0.7, desc: 'Herramienta y arma: ligero, fiable, sin alardes.' },
  machete:       { name: 'Machete',         slot: 'blade',  moves: 'machete',      grip: 'blade1h', hands: 1, refSpeed: 1.15, refReach: 2.35, crit: 0.05, critMul: 1.5, pen: 0,    crack: 1, stamina: 1.0, back: 1.5, dur: 160, noise: 1, desc: 'El arma del superviviente: abre camino y se defiende.' },
  espada_corta:  { name: 'Espada corta',    slot: 'blade',  moves: 'espada',       grip: 'blade1h', hands: 1, refSpeed: 1.2,  refReach: 2.3,  crit: 0.07, critMul: 1.5, pen: 0.12, crack: 1, stamina: 0.9, back: 1.5, dur: 150, noise: 0.9, desc: 'Equilibrada y manejable en pasillos.' },
  espada_larga:  { name: 'Espada larga',    slot: 'blade',  moves: 'espada',       grip: 'blade1h', hands: 1, refSpeed: 1.0,  refReach: 2.6,  crit: 0.06, critMul: 1.55, pen: 0.15, crack: 1, stamina: 1.05, back: 1.5, dur: 170, noise: 1, desc: 'Más alcance y golpes más limpios.' },
  espada_pesada: { name: 'Espada pesada',   slot: 'blade',  moves: 'pesada',       grip: 'heavy2h', hands: 2, refSpeed: 0.8,  refReach: 2.9,  crit: 0.05, critMul: 1.7, pen: 0.25, crack: 2, stamina: 1.35, back: 1.5, dur: 190, noise: 1.3, narrow: 0.5, desc: 'A dos manos: barre a varios, pero cada golpe cuesta.' },
  hacha_ligera:  { name: 'Hacha ligera',    slot: 'blade',  moves: 'hacha',        grip: 'heavy1h', hands: 1, refSpeed: 0.95, refReach: 2.3,  crit: 0.06, critMul: 1.85, pen: 0.2, crack: 2, stamina: 1.1, back: 1.5, dur: 140, noise: 1.1, desc: 'Golpe seco y profundo; recuperación más lenta.' },
  hacha_guerra:  { name: 'Hacha de guerra', slot: 'blade',  moves: 'hacha_guerra', grip: 'heavy2h', hands: 2, refSpeed: 0.72, refReach: 2.85, crit: 0.05, critMul: 1.9, pen: 0.3, crack: 2, stamina: 1.4, back: 1.5, dur: 160, noise: 1.4, narrow: 0.6, desc: 'Dos golpes enormes: el barrido y el tajo. Si fallas, lo pagas.' },
  maza:          { name: 'Maza',            slot: 'blade',  moves: 'maza',         grip: 'heavy1h', hands: 1, refSpeed: 0.9,  refReach: 2.3,  crit: 0.04, critMul: 1.5, pen: 0.4, crack: 3, stamina: 1.15, back: 1.5, dur: 200, noise: 1.3, desc: 'Contra corazas: el golpe atraviesa el metal y lo agrieta.' },
  martillo:      { name: 'Martillo',        slot: 'blade',  moves: 'martillo',     grip: 'heavy1h', hands: 1, refSpeed: 0.78, refReach: 2.4,  crit: 0.04, critMul: 1.6, pen: 0.5, crack: 4, stamina: 1.3, back: 1.5, dur: 220, noise: 1.5, desc: 'Lento y demoledor: derriba y rompe corazas.' },
  baston:        { name: 'Bastón',          slot: 'blade',  moves: 'baston',       grip: 'staff',   hands: 2, refSpeed: 1.1,  refReach: 2.9,  crit: 0.03, critMul: 1.4, pen: 0.05, crack: 1, stamina: 0.8, back: 1.5, dur: 180, noise: 0.8, narrow: 0.5, desc: 'Poco daño, mucho control: aparta y derriba.' },
  improvisada:   { name: 'Improvisada',     slot: 'blade',  moves: 'machete',      grip: 'heavy1h', hands: 1, refSpeed: 1.0,  refReach: 2.25, crit: 0.03, critMul: 1.4, pen: 0.1, crack: 1, stamina: 1.1, back: 1.5, dur: 60, noise: 1.2, desc: 'Lo que había a mano. Se rompe pronto.' },
  lanza:         { name: 'Lanza',           slot: 'spear',  moves: 'spear',        grip: 'polearm', hands: 2, refSpeed: 1.0,  refReach: 1.0,  crit: 0.06, critMul: 1.6, pen: 0.2, crack: 1, stamina: 1.0, back: 1.5, dur: 150, noise: 1, narrow: 0.4, desc: 'Alcance: golpea antes de que te alcancen. Torpe en pasillos estrechos.' },
  arco:          { name: 'Arco',            slot: 'bow',    moves: null,           grip: 'bow',     hands: 2, crit: 0.08, critMul: 1.6, pen: 0.1, crack: 1, dur: 180, noise: 0.4, desc: 'Tensado rápido y preciso.' },
  arco_pesado:   { name: 'Arco pesado',     slot: 'bow',    moves: null,           grip: 'bow',     hands: 2, crit: 0.1, critMul: 1.7, pen: 0.25, crack: 1, dur: 200, noise: 0.5, desc: 'Tensa despacio; cada flecha pega como un martillo.' },
  escudo:        { name: 'Escudo',          slot: 'shield', moves: null,           grip: 'shield',  hands: 1, dur: 140, noise: 1, desc: 'Para de frente los golpes a cambio de aguante. Con armas de una mano.' },
};

/* ---------------------------------------------------------- afijos
   Pocos y con topes (src/gearcalc.js aplica los límites). kind: a qué
   tipo de objeto puede tocar. */
export const AFFIXES = {
  afilada:     { name: 'afilada',     kind: 'weapon', dmg: 0.08,    desc: '+8 % de daño' },
  equilibrada: { name: 'equilibrada', kind: 'weapon', speed: 0.07,  desc: '+7 % de velocidad' },
  certera:     { name: 'certera',     kind: 'weapon', crit: 0.05,   desc: '+5 % de crítico' },
  perforante:  { name: 'perforante',  kind: 'weapon', pen: 0.1,     desc: '+10 % de penetración' },
  liviana:     { name: 'liviana',     kind: 'weapon', stamina: -0.12, desc: '−12 % de aguante por golpe' },
  temible:     { name: 'temible',     kind: 'weapon', stagger: 0.2, desc: '+20 % de aturdimiento' },
  robusta:     { name: 'robusta',     kind: 'any',    durMax: 0.3,  desc: '+30 % de durabilidad' },
  acolchada:   { name: 'acolchada',   kind: 'armor',  red: 0.12,    desc: '+12 % de protección de la pieza' },
  silenciosa:  { name: 'silenciosa',  kind: 'armor',  noise: -0.08, desc: '−8 % de ruido al moverte' },
  ligera:      { name: 'ligera',      kind: 'armor',  weight: -0.3, desc: '−30 % de peso' },
  vigorosa:    { name: 'vigorosa',    kind: 'armor',  regen: 0.04,  desc: '+4 % de recuperación de aguante' },
  firme:       { name: 'firme',       kind: 'armor',  poise: 0.08,  desc: '+8 % de aplomo (menos empujones)' },
  tensa:       { name: 'tensa',       kind: 'bow',    dmg: 0.08,    desc: '+8 % de daño' },
  presta:      { name: 'presta',      kind: 'bow',    draw: -0.08,  desc: '−8 % de tiempo de tensado' },
  muro:        { name: 'de muro',     kind: 'shield', block: 0.08,  desc: '+8 % de bloqueo' },
};

/* ---------------------------------------------------------- armas */
const W = (o) => ({ cat: 'serie', price: 0, weight: 1.2, upg: 1, ...o });

// las hojas que ya existían: sus datos siguen en gearstats.js; aquí sólo se
// les asigna familia, peso y categoría
const LEGACY_BLADE_FAMILY = {
  espada_chapa: ['espada_corta', 0.9, 'improvisada'], espada_machete_area: ['machete', 1.0, 'serie'],
  espada_aguijon: ['espada_corta', 1.0, 'excepcional'], espada_brann: ['espada_larga', 1.6, 'serie'],
  espada_cruel: ['espada_larga', 1.1, 'excepcional'], daga_corredor: ['daga', 0.5, 'serie'],
  hacha_area: ['hacha_ligera', 1.4, 'serie'], martillo_forja: ['martillo', 2.4, 'serie'],
  hacha_doble: ['hacha_guerra', 3.2, 'antigua'],
};

const NEW_WEAPONS = [
  // dagas y cuchillos
  W({ id: 'daga_hueso', name: 'Daga de hueso', family: 'daga', tier: 1, cat: 'improvisada', weight: 0.3, price: 14,
      stats: { dmg: 20, speed: 1.55, reach: 1.9 }, desc: 'Una astilla de hueso afilada contra la piedra y atada con tiras de cuero.' }),
  W({ id: 'cuchillo_monte', name: 'Cuchillo de monte', family: 'cuchillo', tier: 1, weight: 0.4, price: 16,
      stats: { dmg: 23, speed: 1.4, reach: 2.0 }, desc: 'Hoja ancha de un filo, buena para cortar cuerda, ramas y lo que se ponga delante.' }),
  W({ id: 'cuchillo_curvo', name: 'Cuchillo curvo', family: 'cuchillo', tier: 3, weight: 0.5, price: 46,
      stats: { dmg: 31, speed: 1.42, reach: 2.05 }, desc: 'La curva guía el corte hacia dentro: entra fácil y sale limpia.' }),
  // machetes y espadas
  W({ id: 'machete_desbroce', name: 'Machete de desbroce', family: 'machete', tier: 3, weight: 1.1, price: 44,
      stats: { dmg: 44, speed: 1.12, reach: 2.45 }, desc: 'Hoja larga y pesada en la punta, pensada para abrir maleza a golpes.' }),
  W({ id: 'espada_bronce', name: 'Espada corta de bronce', family: 'espada_corta', tier: 2, cat: 'antigua', weight: 1.0, price: 0,
      stats: { dmg: 35, speed: 1.2, reach: 2.3 }, desc: 'Bronce verdoso de una forja que nadie recuerda. Aún corta.' }),
  W({ id: 'espada_peregrino', name: 'Espada del peregrino', family: 'espada_larga', tier: 3, weight: 1.4, price: 62,
      stats: { dmg: 47, speed: 1.0, reach: 2.6 }, desc: 'Recta y sobria, con la empuñadura gastada por muchas manos.' }),
  W({ id: 'mandoble_ruinas', name: 'Mandoble de las Ruinas', family: 'espada_pesada', tier: 4, cat: 'antigua', weight: 3.4, price: 0,
      stats: { dmg: 64, speed: 0.8, reach: 2.9 }, desc: 'Más alta que un niño. Se encontró clavada entre dos losas.' }),
  // hachas
  W({ id: 'hachuela', name: 'Hachuela', family: 'hacha_ligera', tier: 1, weight: 1.0, price: 18,
      stats: { dmg: 34, speed: 0.98, reach: 2.2 }, desc: 'Para leña. También para lo que no es leña.' }),
  W({ id: 'hacha_barbada', name: 'Hacha barbada', family: 'hacha_guerra', tier: 3, cat: 'antigua', weight: 2.8, price: 0,
      stats: { dmg: 58, speed: 0.74, reach: 2.8 }, desc: 'La hoja baja en forma de barba engancha y arrastra.' }),
  // mazas y martillos
  W({ id: 'maza_clavos', name: 'Maza de clavos', family: 'maza', tier: 2, cat: 'improvisada', weight: 1.6, price: 24,
      stats: { dmg: 38, speed: 0.92, reach: 2.25 }, desc: 'Un tronco con clavos de la chatarra. Feo, eficaz.' }),
  W({ id: 'maza_rebordes', name: 'Maza de rebordes', family: 'maza', tier: 4, cat: 'antigua', weight: 2.0, price: 0,
      stats: { dmg: 54, speed: 0.9, reach: 2.35 }, desc: 'Seis aletas de hierro: no corta, abre.' }),
  // a dos manos (hands/moves propios: barrido y mazazo, como el hacha de guerra)
  W({ id: 'martillo_asedio', name: 'Martillo de asedio', family: 'martillo', hands: 2, moves: 'hacha_guerra', tier: 5, weight: 3.6, price: 0,
      stats: { dmg: 72, speed: 0.74, reach: 2.55 }, desc: 'Cabeza de hierro macizo en un mango reforzado. Hace temblar los muros.' }),
  // bastón e improvisadas
  W({ id: 'baston_viajero', name: 'Bastón de viajero', family: 'baston', tier: 2, weight: 1.2, price: 20,
      stats: { dmg: 24, speed: 1.1, reach: 2.9 }, desc: 'Fresno con contera de hierro: apoyo, alcance y un buen golpe.' }),
  W({ id: 'tuberia', name: 'Tubería oxidada', family: 'improvisada', tier: 1, cat: 'improvisada', weight: 1.3, price: 6,
      stats: { dmg: 30, speed: 1.0, reach: 2.25 }, desc: 'Un tramo de cañería con un codo en la punta. Se dobla, pero pega.' }),
  W({ id: 'garrote', name: 'Garrote nudoso', family: 'improvisada', tier: 1, cat: 'improvisada', weight: 1.1, price: 5,
      stats: { dmg: 28, speed: 1.05, reach: 2.2 }, desc: 'Una rama con nudos endurecidos al fuego.' }),
  // lanzas (hueco de la lanza)
  W({ id: 'lanza_tosca', name: 'Lanza tosca', family: 'lanza', tier: 1, weight: 1.8, price: 0,
      stats: { dmg: 42, speed: 1.0, reach: 1.0 }, desc: 'Un asta recta con una punta de chapa atada. La de siempre.' }),
  W({ id: 'lanza_hoja', name: 'Lanza de hoja ancha', family: 'lanza', tier: 3, weight: 2.0, price: 52,
      stats: { dmg: 52, speed: 1.0, reach: 1.05 }, desc: 'Hoja en forma de hoja de laurel: corta además de pinchar.' }),
  W({ id: 'pica_ruinas', name: 'Pica de las Ruinas', family: 'lanza', tier: 4, cat: 'antigua', weight: 2.4, price: 0,
      stats: { dmg: 58, speed: 0.95, reach: 1.12 }, desc: 'Larguísima. En un pasillo estrecho, un estorbo; en campo abierto, una muralla.' }),
  // escudos (hueco del escudo)
  W({ id: 'escudo_tablas', name: 'Escudo de tablas', family: 'escudo', tier: 1, cat: 'improvisada', weight: 2.0, price: 15,
      stats: { block: 0.45, cost: 0.75 }, desc: 'Tablas clavadas a una cruz. Para un golpe… o dos.' }),
  W({ id: 'rodela_cuero', name: 'Rodela de cuero', family: 'escudo', tier: 2, weight: 1.8, price: 32,
      stats: { block: 0.55, cost: 0.6 }, desc: 'Redonda, de cuero hervido sobre mimbre: ligera y rápida.' }),
  W({ id: 'escudo_cometa', name: 'Escudo de cometa', family: 'escudo', tier: 4, cat: 'antigua', weight: 3.4, price: 0,
      stats: { block: 0.7, cost: 0.55 }, desc: 'Largo, en forma de lágrima: cubre del hombro a la rodilla.' }),

  /* M6B-2 (§7): ampliación. Cada una con un papel propio (props: crit, pen,
     stagger, back, noise, bleed, burn — se suman a los de su familia en
     gearcalc.weaponStats). region: dónde suele aparecer (sólo orienta el
     catálogo; el reparto lo decide la etapa territorial). */
  W({ id: 'estilete', name: 'Estilete', family: 'daga', tier: 3, weight: 0.35, price: 40,
      stats: { dmg: 26, speed: 1.6, reach: 1.95 }, props: { pen: 0.25, crit: 0.04 },
      desc: 'Una aguja de acero con empuñadura: no corta, atraviesa. Entra entre las placas de una coraza.' }),
  W({ id: 'daga_ritual', name: 'Daga ritual', family: 'daga', tier: 4, cat: 'antigua', weight: 0.45, price: 0,
      stats: { dmg: 31, speed: 1.55, reach: 2.0 }, props: { back: 0.4, crit: 0.05 },
      desc: 'Hoja de bronce en forma de hoja de sauce y pomo dorado. Alguien la usó para algo más que cazar.' }),
  W({ id: 'alfanje', name: 'Alfanje', family: 'machete', tier: 4, cat: 'antigua', weight: 1.3, price: 0,
      stats: { dmg: 50, speed: 1.08, reach: 2.55 }, props: { bleed: 0.15, stagger: 0.1 },
      desc: 'Hoja ancha que engorda hacia la punta: cada tajo cae con todo su peso.' }),
  W({ id: 'espada_dentada', name: 'Espada dentada', family: 'espada_corta', tier: 3, weight: 1.1, price: 48,
      stats: { dmg: 38, speed: 1.15, reach: 2.3 }, props: { bleed: 0.35 },
      desc: 'Un lomo de sierra para desgarrar al retirar la hoja. Lo que sangra se debilita.' }),
  W({ id: 'espada_bastarda', name: 'Espada bastarda', family: 'espada_larga', tier: 4, weight: 1.8, price: 85,
      stats: { dmg: 54, speed: 0.95, reach: 2.75 }, props: { stagger: 0.15, pen: 0.05 },
      desc: 'Empuñadura y media: más alcance y peso que una espada larga, sin llegar a mandoble.' }),
  W({ id: 'montante_hierro', name: 'Montante de hierro', family: 'espada_pesada', tier: 3, weight: 3.6, price: 70,
      stats: { dmg: 58, speed: 0.78, reach: 2.85 }, props: { stagger: 0.1 },
      desc: 'Forjado en el Área con el hierro de CRUEL: tosco, pesado y difícil de romper.' }),
  W({ id: 'hacha_hueso', name: 'Hacha de hueso', family: 'hacha_ligera', tier: 2, cat: 'improvisada', weight: 1.1, price: 20,
      stats: { dmg: 36, speed: 0.98, reach: 2.2 }, props: { bleed: 0.2 },
      desc: 'Una escápula afilada en un mango de raíz. Se mella pronto, pero deja la carne abierta.' }),
  W({ id: 'hacha_verdugo', name: 'Hacha del verdugo', family: 'hacha_guerra', tier: 5, cat: 'antigua', weight: 3.8, price: 0,
      stats: { dmg: 76, speed: 0.68, reach: 2.9 }, props: { crit: 0.05, stagger: 0.2 },
      desc: 'Hoja negra y enorme, sin adornos. Nadie quiere saber qué ejecutaba.' }),
  W({ id: 'lucero_alba', name: 'Lucero del alba', family: 'maza', tier: 3, weight: 1.9, price: 50,
      stats: { dmg: 46, speed: 0.88, reach: 2.3 }, props: { pen: 0.1, bleed: 0.15 },
      desc: 'Bola de hierro erizada de púas: rompe corazas y lo que hay debajo.' }),
  W({ id: 'maza_hueso', name: 'Fémur con piedra', family: 'maza', tier: 1, cat: 'improvisada', weight: 1.4, price: 8,
      stats: { dmg: 32, speed: 0.95, reach: 2.25 }, props: { stagger: 0.15 },
      desc: 'El hueso del muslo de algo enorme, con una piedra atada en la punta.' }),
  W({ id: 'martillo_guerra', name: 'Martillo de guerra', family: 'martillo', tier: 3, weight: 2.2, price: 60,
      stats: { dmg: 52, speed: 0.85, reach: 2.4 }, props: { pen: 0.15 },
      desc: 'Cara plana para aplastar y un pico al otro lado para atravesar.' }),
  W({ id: 'baston_herrado', name: 'Bastón herrado', family: 'baston', tier: 4, cat: 'antigua', weight: 1.7, price: 0,
      stats: { dmg: 34, speed: 1.05, reach: 3.0 }, props: { stagger: 0.25 },
      desc: 'Fresno negro con contera y pomo de bronce: lo bastante pesado para tumbar a quien se acerca.' }),
  // M7B: bastones de mago. arcane: poder de los hechizos (×) y recuperación de maná (×)
  W({ id: 'baston_aprendiz', name: 'Bastón de aprendiz', family: 'baston', tier: 1, weight: 1.1, price: 18,
      stats: { dmg: 20, speed: 1.1, reach: 2.9 }, arcane: { spell: 1.12, mana: 1.15 },
      desc: 'Fresno joven con un cristal azul engarzado en la punta. Los hechizos salen más limpios.' }),
  W({ id: 'vara_cristal', name: 'Vara de cristal', family: 'baston', tier: 3, weight: 1.3, price: 70,
      stats: { dmg: 26, speed: 1.08, reach: 2.95 }, arcane: { spell: 1.22, mana: 1.3 },
      desc: 'El cristal de la punta zumba cuando se acerca una criatura. Concentra el maná como una lente.' }),
  W({ id: 'baculo_brasas', name: 'Báculo de brasas', family: 'baston', tier: 5, cat: 'antigua', weight: 1.6, price: 0,
      stats: { dmg: 32, speed: 1.05, reach: 3.0 }, arcane: { spell: 1.32, mana: 1.4, fire: 1.15 }, props: { burn: 0.15 },
      desc: 'Báculo de oro viejo con un ascua que nunca se apaga. El fuego le obedece.' }),
  W({ id: 'pata_cabra', name: 'Pata de cabra', family: 'improvisada', tier: 2, cat: 'improvisada', weight: 1.4, price: 12,
      stats: { dmg: 33, speed: 1.0, reach: 2.25 }, props: { pen: 0.1 },
      desc: 'Una palanca de CRUEL: abre cajas, puertas y caparazones.' }),
  W({ id: 'lanza_cazador', name: 'Lanza de cazador', family: 'lanza', tier: 2, weight: 1.7, price: 30,
      stats: { dmg: 46, speed: 1.08, reach: 1.02 }, props: { crit: 0.04 },
      desc: 'Ligera y equilibrada: para clavar y retirarse antes de que la presa se revuelva.' }),
  W({ id: 'escudo_hueso', name: 'Escudo de hueso', family: 'escudo', tier: 3, cat: 'improvisada', weight: 2.2, price: 30,
      stats: { block: 0.6, cost: 0.65 }, desc: 'Piel tensada sobre un aro de costillas. Ligero y sorprendentemente duro.' }),
  W({ id: 'paves_ruinas', name: 'Pavés de las Ruinas', family: 'escudo', tier: 5, cat: 'antigua', weight: 4.4, price: 0,
      stats: { block: 0.82, cost: 0.6 }, desc: 'Una plancha de bronce casi tan alta como tú. Detrás, el mundo se calla.' }),
  // recompensas del primer guardián (src/legacy.js): no salen al azar (reward)
  W({ id: 'filo_custodio', name: 'Filo del Custodio', family: 'espada_larga', tier: 5, cat: 'excepcional', weight: 1.5, price: 0, reward: 'custodio',
      stats: { dmg: 62, speed: 1.0, reach: 2.75 }, props: { burn: 0.25, crit: 0.04 },
      desc: 'La hoja que guardaba el Custodio de la Cámara. Aún arde por dentro: lo que corta, se quema.' }),
  W({ id: 'egida_custodio', name: 'Égida del Custodio', family: 'escudo', tier: 5, cat: 'excepcional', weight: 3.2, price: 0, reward: 'custodio',
      stats: { block: 0.85, cost: 0.45 }, desc: 'El escudo negro del Custodio, ribeteado de oro. Para un golpe que tumbaría una puerta.' }),
  // URG E2: (fuera de UNIQUES: no tiene `unique`) recompensa del Santuario de Irión (sector 1). Modelo de Codex (src/sanctuary/art.js).
  W({ id: 'aguja_alba', name: 'Aguja del Alba', family: 'espada_larga', tier: 4, cat: 'excepcional', weight: 1.2, price: 0, reward: 'irion', model: 'aguja_alba',
      stats: { dmg: 56, speed: 1.1, reach: 2.7 }, props: { crit: 0.06, pen: 0.1 },
      desc: 'La hoja bifurcada de Irión, el último meridiano. Ligera para su alcance; donde entra la punta, el filo sigue.' }),
];

/* ---------------------------------------------------------- armas únicas
   Ligadas a un lugar, una criatura, un secreto o un acontecimiento
   (M6A §10). where: fuente de src/loot.js y condición. trait: rasgo
   propio (lo aplica gearcalc). Sólo caen una vez por partida. */
const UNIQUES = [
  W({ id: 'colmillo_umbral', name: 'Colmillo del Umbral', family: 'daga', tier: 4, cat: 'unica', weight: 0.4,
      stats: { dmg: 34, speed: 1.6, reach: 2.0 },
      unique: { rar: 'legendario', where: { source: 'vault', biomes: ['cavernas', 'cripta'] }, trait: { back: 0.6, noise: -0.5 }, traitDesc: 'Por la espalda ×2,7 y no hace ruido' },
      desc: 'Negra como el fondo de una grieta. Quien la empuña no se oye ni a sí mismo.' }),
  W({ id: 'la_paciente', name: 'La Paciente', family: 'espada_larga', tier: 4, cat: 'unica', weight: 1.4,
      stats: { dmg: 56, speed: 1.0, reach: 2.7 },
      unique: { rar: 'legendario', where: { source: 'guardian' }, trait: { finisher: 0.4 }, traitDesc: 'El último golpe del combo hace +40 %' },
      desc: 'La guardaba una cámara sellada. Espera el momento justo, y entonces no falla.' }),
  W({ id: 'quiebramuros', name: 'Quiebramuros', family: 'martillo', tier: 4, cat: 'unica', weight: 2.8,
      stats: { dmg: 64, speed: 0.8, reach: 2.45 },
      unique: { rar: 'legendario', where: { source: 'kill', variant: 'bruto', minKills: 3 }, trait: { crack: 4, pen: 0.1 }, traitDesc: 'Agrieta una coraza de un solo golpe' },
      desc: 'Hecho con el hierro de la coraza de un Bruto. Recuerda lo que era.' }),
  W({ id: 'aguja_niebla', name: 'Aguja de Niebla', family: 'lanza', tier: 4, cat: 'unica', weight: 1.6,
      stats: { dmg: 56, speed: 1.05, reach: 1.15 },
      unique: { rar: 'legendario', where: { source: 'pk', minTier: 3 }, trait: { narrow: 1, crit: 0.06 }, traitDesc: 'No se estorba en pasillos estrechos' },
      desc: 'Estaba en lo más alto, donde sólo llega quien no mira abajo.' }),
  W({ id: 'arco_vigia', name: 'Arco del Vigía', family: 'arco_pesado', tier: 4, cat: 'unica', weight: 1.4, bowBase: 'arco_brann',
      stats: { dmg: 66, drawTime: 1.0, range: 78 },
      unique: { rar: 'legendario', where: { source: 'remains', biomes: ['ruinas', 'fortaleza', 'bosque'] }, trait: { crit: 0.1, assist: 0.5 }, traitDesc: '+10 % de crítico y puntería asistida más amplia' },
      desc: 'Lo llevaba el último vigía de una torre caída. Sigue apuntando al horizonte.' }),
  W({ id: 'muro_ultima_puerta', name: 'Muro de la Última Puerta', family: 'escudo', tier: 4, cat: 'unica', weight: 3.0,
      stats: { block: 0.8, cost: 0.4 },
      unique: { rar: 'legendario', where: { source: 'vault', biomes: ['fortaleza', 'ruinas'] }, trait: { blockCost: -0.4 }, traitDesc: 'Bloquear cuesta un 40 % menos de aguante' },
      desc: 'Una hoja de puerta reforzada, con el pomo todavía puesto.' }),
  W({ id: 'eco_laberinto', name: 'Eco del Laberinto', family: 'espada_pesada', tier: 5, cat: 'unica', weight: 3.0, only: 'pesadilla',
      stats: { dmg: 78, speed: 0.85, reach: 3.0 },
      unique: { rar: 'mitico', where: { source: 'kill', elite: true }, trait: { finisher: 0.3, stagger: 0.3 }, traitDesc: 'Cada golpe resuena: +30 % de aturdimiento y remate' },
      desc: 'Sólo existe donde el Laberinto no perdona. Fuera de la Pesadilla se deshace en polvo.' }),
];

export const WEAPON_DEFS = {};
for (const d of SWORD_DATA) {
  const [family, weight, cat] = LEGACY_BLADE_FAMILY[d.id] || ['machete', 1, 'serie'];
  WEAPON_DEFS[d.id] = { id: d.id, name: d.name, desc: d.desc, lore: d.lore, family, tier: d.tier, cat, weight, stats: { ...d.stats }, legacy: true, upg: 1 };
}
for (const d of BOW_DATA) {
  WEAPON_DEFS[d.id] = { id: d.id, name: d.name, desc: d.desc, lore: d.lore, family: d.stats.drawTime >= 1 ? 'arco_pesado' : 'arco', tier: d.tier, cat: 'serie', weight: 1, stats: { ...d.stats }, legacy: true, upg: 1 };
}
for (const d of [...NEW_WEAPONS, ...UNIQUES]) WEAPON_DEFS[d.id] = d;

/* ---------------------------------------------------------- armaduras
   Las piezas de siempre (camp.ARMOR) + su clase de peso (M6A §7):
     ligera  (< 1,6 kg): ágil y silenciosa
     media   (1,6–3 kg): el término medio
     pesada  (> 3 kg):   protege más y da aplomo, pero pesa: cuesta aguante,
                         velocidad y hace ruido (gearcalc.armorMods)       */
const DESIGN_DATA = Object.fromEntries([...HELMET_DATA, ...CHEST_DATA, ...GLOVE_DATA, ...PANTS_DATA, ...BOOT_DATA].map((d) => [d.id, d]));
const LEGACY_ARMOR_WEIGHT = { bracers: 1.2, helmet: 1.5, vest: 3, plate: 4, alpha: 4.5, peto_saco: 2, peto_cruel: 2.5 };
// M11: peso de las piezas que llegan de fuera (elite/equipo.js las registra al arrancar)
export const ARMOR_KG = {};
export function armorWeight(id, design) {
  return ARMOR_KG[id] ?? LEGACY_ARMOR_WEIGHT[id] ?? SET_PIECES[id]?.kg ?? DESIGN_DATA[design || id]?.stats?.weight ?? 1.5;
}
export function weightClass(kg) { return kg < 1.6 ? 'ligera' : kg <= 3 ? 'media' : 'pesada'; }
export const WEIGHT_CLASSES = {
  ligera: { name: 'Ligera', icon: '🪶', desc: 'Ágil y silenciosa' },
  media: { name: 'Media', icon: '⚖', desc: 'Equilibrada' },
  pesada: { name: 'Pesada', icon: '🏋', desc: 'Protege y da aplomo; pesa y hace ruido' },
};

/** Huecos de equipo de un ejemplar (los de armadura son los de camp.ARMOR). */
export const GEAR_SLOTS = ['blade', 'spear', 'bow', 'shield', 'head', 'torso', 'arms', 'hands', 'legs', 'feet'];
export const SLOT_NAMES = { blade: 'Arma', spear: 'Lanza', bow: 'Arco', shield: 'Escudo', head: 'Cabeza', torso: 'Torso', arms: 'Brazos', hands: 'Manos', legs: 'Piernas', feet: 'Pies' };

/** Familia de un arma (definición). */
export const familyOf = (id) => FAMILIES[WEAPON_DEFS[id]?.family] || null;
/** ¿Se puede llevar escudo con esta hoja? (sólo armas de una mano) */
export const oneHanded = (bladeId) => { const id = bladeId || 'espada_machete_area'; return (WEAPON_DEFS[id]?.hands || familyOf(id)?.hands || 1) === 1; };
/** Lista de golpes (src/combat.js MOVES) de una hoja: la suya o la de su familia. */
export const movesKey = (id) => WEAPON_DEFS[id]?.moves || familyOf(id)?.moves || 'machete';
export const UNIQUE_IDS = UNIQUES.map((d) => d.id);
