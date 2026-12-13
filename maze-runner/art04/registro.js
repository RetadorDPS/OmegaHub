import {identify} from '../art05/contratos.js'
import { WEAPON_DEFS, FAMILIES } from '../src/data/items.js';
import { SPECIES } from '../src/data/species.js';

// El identificador de arte nunca se escribe en la partida. El orden de cada lista es parte del contrato.
export const registry = new Map(),
  sections = {};
export function series(section, category, labels, file, base, extra = () => ({})) {
  const list = (sections[section] ??= []);
  return labels.split('|').map((name, i) => {
    const id = 'a04.' + category + '.' + String(i + 1).padStart(2, '0');
    if (registry.has(id)) throw Error(id);
    const row = {
      id,
      name,
      i,
      section,
      category,
      file,
      lod: ['móvil', 'equilibrada', 'alta'],
      material: 'atlas04',
      license: 'OmegaHub · original',
      anchor: 'origen',
      clips: [],
      ...base,
      ...extra(i),
    };
    Object.assign(row,identify(row));
    registry.set(id, row);
    list.push(row);
    return row;
  });
}
const designs = {
  espada: [
    'Bronce del vado|Juncia|Grada norte|Lengua de sal|Corte de la luna|Alfanje de azogue|Bastarda gris|Estocada de vidrio|Aleta de carpa|Guadaña del sol|Montante partido|Quilla|Trébol del vigía|Niebla serpentina|Vela de plata|Colmillo doble|Espina de arrecife|Lamento real|Mandoble del eclipse|Reina de mareas',
    'espada_bronce espada_peregrino espada_chapa espada_brann espada_cruel alfanje espada_bastarda espada_aguijon espada_machete_area machete_desbroce mandoble_ruinas espada_peregrino espada_brann espada_peregrino alfanje espada_cruel espada_dentada montante_hierro filo_custodio montante_hierro',
  ],
  daga: [
    'Lasca|Estilete de brezo|Abrecartas del prior|Diente de oso|Media luna|Alacrán|Desollador|Aguja de nácar|Puñal del augur|Bíforo',
    'daga_hueso estilete daga_corredor cuchillo_monte cuchillo_curvo daga_ritual',
  ],
  hacha: [
    'Pedernal|Cuña del leñador|Barba de hierro|Luna de cobre|Pico del hielo|Alabarda corta|Astilla doble|Creciente roja|Garra del minero|Verdugo del paso|Mariposa de bronce|Doble ocaso',
    'hacha_area hachuela hacha_barbada hacha_hueso hachuela hacha_barbada hacha_doble hacha_verdugo hacha_barbada hacha_verdugo hacha_doble hacha_doble',
  ],
  maza: [
    'Nudo de olmo|León de cantera|Aguacero|Llamador|Martillo de columnas|Erizo|Cáliz de hierro|Yunque viajero|Sol cautivo|Quebramarea',
    'maza_hueso martillo_forja maza_clavos maza_rebordes martillo_asedio lucero_alba maza_rebordes martillo_guerra lucero_alba quiebramuros',
  ],
  asta: [
    'Junco|Talla de hueso|Pica de pozo|Víbora|Guja del camino|Arpón de río|Tridente del estero|Lanza de hoja ancha|Partelunas|Horca del gigante|Alabarda de invierno|Faro de ceniza',
    'lanza_tosca lanza_cazador pica_ruinas lanza_hoja',
  ],
  arco: [
    'Avellano|Cuerno tibio|Vara del bosque|Tejo del cazador|Recurvo de niebla|Martín pescador|Alas de garza|Espino|Cuerno de cabra|Rama bífida|Arco de olas|Creciente de marfil|Arco del roble|Viento de páramo|Cuerda solar|Doble meridiano|Árbol de hielo|Órbita del guardián',
    'arco_rama arco_tallado arco_tendon arco_brann arco_cruel arco_vigia',
  ],
  ballesta: ['Caracola|Gavilán|Raíz tensa|Albatros|Herrumbrosa|Alas partidas|Basilisco|Carro del sol', ''],
  baston: [
    'Ascua|Brasa del hogar|Cetro volcánico|Lengua de fuego|Corazón del cráter|Escarcha|Lirio de hielo|Cuerno polar|Aguja boreal|Invierno perpetuo|Cobre de tormenta|Diapasón|Llave del cielo|Anillos de trueno|Relámpago preso|Mimbre|Trenza de sabia|Espejo del pozo|Reloj astral|Corona del viento',
    'baculo_brasas baston_aprendiz vara_cristal baston_herrado baston_viajero',
  ],
  reliquia: [
    'Abanico de obsidiana|Llave de la fosa|Garra del umbral|Lira del peregrino|Media rueda|Corona serrada|Doble espiral|Sol de lanzas|Rosa de cobre|Meridiano roto',
    'filo_custodio colmillo_umbral espada_brann',
  ],
  escudo: [
    'Rodela de mimbre|Ojo de buey|Tablas del puente|Torre del atrio|Cometa|Ala de avispa|Bastión cuadrado|Pétalo|Pavés del aljibe|Estrella de mar|Piedra de paso|Media almendra|Sol de los nómadas|Gota de azogue|Estandarte norte|Grieta de ónix|Muralla de invierno|Escama de dragón|Flor de tormenta|Puerta áurea',
    'escudo_tablas rodela_cuero escudo_cometa escudo_hueso paves_ruinas egida_custodio muro_ultima_puerta',
  ],
};
export const arsenal = [];
for (const [kind, [names, anchors]] of Object.entries(designs)) {
  const bases = anchors.split(' ');
  arsenal.push(
    ...series(
      kind === 'escudo' ? 'Escudos' : 'Armas',
      kind,
      names,
      'forja.js',
      { clips: ['reposo', 'marcha', 'ataque', 'guardia'] },
      (i) => {
        const base = bases[i % bases.length] || null,
          def = WEAPON_DEFS[base];
        if (base && !def) throw Error('Falta ' + base);
        const slot = def ? FAMILIES[def.family].slot : 'bow';
        return {
          base,
          slot,
          anchor: slot === 'blade' ? 'machete' : slot,
          affinity: kind === 'baston' ? ['fuego', 'hielo', 'electricidad', 'arcana'][Math.floor(i / 5)] : null,
          status: base ? 'aspecto' : 'sólo exposición',
        };
      },
    ),
  );
}
export const slots = ['head', 'torso', 'arms', 'hands', 'legs', 'feet'];
export const suits = series(
  'Armaduras',
  'traje',
  'Recolector|Barquero|Curtidora|Rastreador|Cazadora de juncos|Nómada|Vigía del paso|Arquera lunar|Lector de brasas|Custodio del frío|Alquimista|Oráculo|Piquero|Bronce viejo|Capitán del vado|Jinete de la torre|Grifo imperial|Carcelero solar|Hierofante|Regente del abismo',
  'vestir.js',
  { anchor: 'actor_m', clips: ['actor3d'], license: 'Adaptación de Élite 03 · rig CC0' },
  (i) => ({
    family: ['ligera', 'arquero', 'mago', 'media', 'guardián'][i >> 2],
    pieces: slots.slice(1).map((slot) => 'a04.traje.' + String(i + 1).padStart(2, '0') + '.' + slot),
  }),
);
export const helms = series(
  'Cascos',
  'casco',
  'Capucha del vado|Cuero hervido|Gorro de cazador|Capucha de lana|Celada de cobre|Nasal de marcha|Cofia de exploración|Tiara del viento|Capucha del escriba|Yelmo de carrillera|Lobo de la nieve|Máscara del médico|Nariguera del puerto|Celada del capitán|Visera rota|Cabeza de grifo|Custodia solar|Pleamar|Cuervo de invierno|Regente de ónice|Campana de bronce|Pico de garza|Máscara de ceniza|Mitra de coral|Orbe del pozo|León del desierto|Casco del heraldo|Eclipse|Rey ahogado|Corona del cráter',
  'vestir.js',
  { anchor: 'head', slot: 'head' },
  (i) => ({
    closed: i >= 15,
    file: i === 17 ? 'helm.glb' : 'vestir.js',
    status: i === 17 ? 'Élite 03' : 'original',
  }),
);
export const people = series(
  'Personajes',
  'persona',
  'Ilan|Mara|Orso|Vera|Danel|Naira',
  'vestir.js',
  { anchor: 'actor_m', clips: ['actor3d'], license: 'MakeHuman y Quaternius CC0 · adaptación' },
  (i) => ({ face: i % 2 ? 'dama' : 'face', age: [31, 27, 62, 54, 24, 40][i] }),
);
export const fauna = series(
  'Criaturas',
  'nativa',
  // El índice de las 271 fichas históricas debe permanecer estable.
  // Los visitantes del lote 3 se resuelven desde native05 en el juego.
  Object.values(SPECIES)
    .filter(s=>s.layer!==3)
    .map((s) => s.name)
    .join('|'),
  '../src/beast3d.js',
  {
    status: 'heredada M7C1',
    material: 'beast3d',
    anchor: 'suelo',
    clips: ['update'],
    lod: ['LOD propio de especie'],
  },
  (i) => ({ base: Object.keys(SPECIES).filter(k=>SPECIES[k].layer!==3)[i] }),
);
const wild = { anchor: 'suelo', clips: ['respirar', 'avanzar', 'atacar'] };
fauna.push(
  ...series(
    'Criaturas',
    'salvaje',
    'Lincespino|Rémora de caliza|Garza de los túmulos|Topo de escombrera|Mantis del manglar|Caracol de veta|Corredor de sal|Anguila de estero|Cangrejo nival|Uro del brezal|Luciérnaga de lava|Desterrado',
    'fauna.js',
    wild,
  ),
);
export const champions = series(
  'Minijefes',
  'alfa',
  'Gran zancada|Madre de ciénaga|Prior del derrumbe|Vigía de tres picos|Tragacristal|Alacrán de basalto|Viuda de cuarzo|Jabalí del horno|Mensajero de escarcha|Verdugo de la duna|Corista del pozo|Taladrador de lava',
  'fauna.js',
  wild,
);
export const bosses = series(
  'Guardianes',
  'guardian',
  'Nhal · La raíz errante|Ossia · Arrecife vivo|Urd · La campana hueca|Veyra · El cometa cautivo',
  'fauna.js',
  wild,
);
export const treasures = series(
  'Botín',
  'hallazgo',
  'Arca de viaje|Bolsa de curtidor|Óbolos|Turmalina|Tónico|Geoda|Hongo de azufre|Relicario|Pico|Ovillo|Ración',
  'botin.js',
  { anchor: 'suelo', rarities: ['comun', 'raro', 'legendario'] },
);
export const zones = series(
  'Biomas',
  'bioma',
  'Bosque de los ahogados|Claustro de los helechos|Marisma de espejos|Geoda hundida|Muralla de los exiliados|Observatorio de sal|Brecha de hielo|Fundición inferior',
  'mundos.js',
  { anchor: 'calzada' },
);
export const camps = series(
  'Refugios',
  'refugio',
  'Consejo de robles|Mercado de las bóvedas|Embarcadero|Mineros de cuarzo|Patio de armas|Caravasar',
  'mundos.js',
  { anchor: 'fogata' },
);
export const halls = series(
  'Cámaras',
  'camara',
  'Atrio de la semilla|Cisterna madre|Nave de la campana|Caldera celeste',
  'mundos.js',
  { anchor: 'portal' },
);
export const find = (kind, i) => [...registry.values()].find((d) => d.category === kind && d.i === i);
export function fromInventory(inst) {
  return arsenal.find((d) => d.base && (d.base === inst?.def || d.base === inst?.id));
}
