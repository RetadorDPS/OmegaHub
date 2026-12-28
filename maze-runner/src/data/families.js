/* =============================================================
   Misión 6C (E2, §4, §20, §21) — Familias de criaturas.

   No es una etiqueta: cada familia cambia cómo se pelea con ella.
     · cómo le afectan los golpes (cortes, contundentes, perforación del
       arco o la lanza, fuego, sangrado);
     · su PUNTO DÉBIL (dónde y cuándo golpear para hacer más daño);
     · cómo reacciona herida (cojea, se enfurece, llama a los suyos, se
       enrosca, revienta…).

   Lo usan src/creatures.js (golpe y heridas) y el diario (enciclopedia).
   ============================================================= */

/**
 * dmg: multiplicadores por tipo de golpe { corte, contundente, perfora, fuego, sangrado }
 * weak: punto débil { zone: 'espalda'|'vientre'|'cabeza'|'saco'|'patas', mul, when: 'siempre'|'ataque'|'aturdida'|'herida', text }
 * wound: reacción al quedar por debajo de la mitad de la vida
 */
export const FAMILIES = {
  pelaje: {
    name: 'Mamíferos de pelaje', species: ['lobo', 'carronero', 'liebre', 'rata', 'zorro', 'lince', 'oso','leopardo','depredador','castor','ignarion'],   // Arte 05 L3: zorro, lince y oso (capa 3)
    dmg: { corte: 1.1, contundente: 1, perfora: 1, fuego: 1.2, sangrado: 1.5 },
    weak: { zone: 'espalda', mul: 1.2, when: 'siempre', text: 'el lomo: por detrás, sin pelaje que lo proteja' },
    wound: 'cojea',
    desc: 'Sangran mucho y dejan rastro; el fuego los espanta. Cojean al quedar malheridos.',
  },
  ungulado: {
    name: 'Ungulados de testuz', species: ['jabali', 'ariete','ciervo'],
    dmg: { corte: 0.95, contundente: 0.9, perfora: 1.15, fuego: 1, sangrado: 1.2 },
    weak: { zone: 'patas', mul: 1.4, when: 'siempre', text: 'el costado: el cráneo aguanta de frente, el flanco no' },
    wound: 'furia',
    desc: 'Cráneo duro de frente y flanco blando. Heridos se enfurecen y cargan más.',
  },
  reptil: {
    name: 'Reptiles de escama', species: ['caiman', 'serpiente'],
    dmg: { corte: 0.8, contundente: 1, perfora: 1.3, fuego: 1, sangrado: 0.8 },
    weak: { zone: 'vientre', mul: 1.6, when: 'ataque', text: 'el vientre: lo enseñan al lanzarse' },
    wound: 'huye_agua',
    desc: 'La escama frena los cortes, no la perforación. Al lanzarse enseñan el vientre.',
  },
  blando: {
    name: 'Cuerpos blandos', species: ['sapo', 'hongo'],
    dmg: { corte: 1.2, contundente: 0.8, perfora: 1, fuego: 2, sangrado: 0.6 },
    weak: { zone: 'saco', mul: 1.8, when: 'siempre', text: 'el saco: revienta y suelta lo que lleva dentro' },
    wound: 'revienta',
    desc: 'Arden fácil. El saco revienta: aléjate después de golpearlo.',
  },
  artropodo: {
    name: 'Artrópodos de caparazón', species: ['libelula','zancudo', 'ciempies', 'escarabajo', 'arana', 'reptador'],
    dmg: { corte: 0.75, contundente: 1.35, perfora: 1.1, fuego: 1.3, sangrado: 0.3 },
    weak: { zone: 'vientre', mul: 1.7, when: 'aturdida', text: 'la panza: aturdido o tumbado queda al descubierto' },
    wound: 'enrosca',
    desc: 'El caparazón desvía los cortes; los golpes contundentes lo agrietan. Casi no sangran.',
  },
  quiroptero: {
    name: 'Voladores nocturnos', species: ['murcielago','ave-azul','ciguena'],
    dmg: { corte: 1.2, contundente: 1, perfora: 1.2, fuego: 1.3, sangrado: 1.2 },
    weak: { zone: 'cabeza', mul: 1.5, when: 'siempre', text: 'frágiles: cualquier golpe limpio los derriba' },
    wound: 'cojea',
    desc: 'Frágiles y rápidos; la luz los dispersa.',
  },
  constructo: {
    name: 'Constructos', species: ['centinela', 'guardia'],
    dmg: { corte: 0.7, contundente: 1.5, perfora: 0.8, fuego: 0.5, sangrado: 0 },
    weak: { zone: 'espalda', mul: 1.6, when: 'siempre', text: 'el núcleo de runas de la espalda' },
    wound: 'grietas',
    desc: 'Sin sangre ni miedo; ni la luz ni el olor les dicen nada. Los martillos los agrietan; el núcleo está en la espalda.',
  },
};

/** Familia de una especie (o null). */
export const FAMILY_OF = {};
for (const [k, F] of Object.entries(FAMILIES)) for (const s of F.species) FAMILY_OF[s] = k;

/** Reacciones a las heridas (§20), por debajo de la mitad de la vida. */
export const WOUNDS = {
  cojea: { spd: 0.8, text: 'cojea' },
  furia: { spd: 1.05, dmg: 1.25, text: 'se enfurece' },
  huye_agua: { spd: 0.9, flee: true, text: 'busca el agua' },
  revienta: { spd: 0.9, burst: true, text: 'se hincha' },
  enrosca: { spd: 0.85, curl: true, text: 'se enrosca' },
  grietas: { spd: 0.85, text: 'se agrieta' },
};
