/* =============================================================
   Misión 3 — Catálogo del mundo: regiones, sectores, conexiones y biomas.

   Reglas (ADR-003 y ADR-009):
   · Cada sector tiene un `id` de texto estable ('r02.s05') y un número `n`
     que es el valor que se guarda en la rejilla (`world.region`). Ni los
     `id` ni los `n` se renumeran ni se reutilizan jamás: las partidas
     guardadas los llevan dentro.
   · La Región 1 (r01) es el laberinto original. Aquí sólo se DESCRIBE (sus
     números 0..8 son los de siempre); su generador no cambia.
   · Una región nueva = una entrada en REGIONS + sus sectores + sus enlaces.
     Añadirla no exige tocar el motor: el generador (src/worldx.js) lee
     estos datos y el validador (tools/test-sectors.mjs) los comprueba.
   · Las coordenadas de los sectores nuevos no se escriben a mano: se
     declaran por "huecos" (slot) relativos a la región y el generador los
     convierte en rectángulos, a partir del tamaño real de la Región 1.

   Sólo datos: sin three.js ni DOM (también va en el archivo único).
   ============================================================= */
import { BIOME_CATALOG, TILE } from './biomes.js';

/** Vista de compatibilidad de un bioma del catálogo M4 (ADR-014). */
function fromCatalog(id, tile, ambience) {
  const b = BIOME_CATALOG[id];
  return { id, name: b.name, tile, fog: 1, light: 1, tint: '#ffffff', ambience, creatures: b.creatures, resources: b.resources, hazards: b.hazards };
}

/** Biomas preparados para crecer (Misión 4 les dará contenido propio).
    `tile` es el índice de materiales/alturas que ya existe en el motor
    (world.js BIOME); un bioma nuevo puede reutilizar materiales hasta que
    tenga los suyos. Todo lo demás es configuración que leen los sistemas. */
export const BIOMES = {
  pradera:   { id: 'pradera',   name: 'Pradera',           tile: 0, fog: 1.0,  light: 1.0,  tint: '#ffffff', ambience: 'glade',   creatures: [],                                 resources: ['comida'],               hazards: [] },
  clasico:   { id: 'clasico',   name: 'Clásico',           tile: 1, fog: 1.0,  light: 1.0,  tint: '#ffffff', ambience: 'maze',    creatures: ['comun', 'acechador'],             resources: ['hierro', 'cuero'],      hazards: ['trampas'] },
  industrial:{ id: 'industrial',name: 'Industrial',        tile: 2, fog: 1.0,  light: 0.95, tint: '#e8f0ff', ambience: 'maze',    creatures: ['comun', 'bruto', 'escupidor'],    resources: ['hierro', 'circuito'],   hazards: ['trampas'] },
  ruinas:    { id: 'ruinas',    name: 'Ruinas',            tile: 3, fog: 1.08, light: 0.95, tint: '#fff2e0', ambience: 'maze',    creatures: ['comun', 'acechador', 'bruto'],    resources: ['hierro', 'cuero'],      hazards: ['derrumbes'] },
  cruel:     { id: 'cruel',     name: 'Túneles de CRUEL',  tile: 4, fog: 1.2,  light: 0.6,  tint: '#ffd8d0', ambience: 'under',   creatures: ['comun', 'escupidor'],             resources: ['circuito'],             hazards: ['oscuridad'] },
  // M3: primer bioma nuevo (materiales prestados: suelo de la pradera y
  // muro de las ruinas). M4 le dará vegetación, luz y sonido propios.
  jardin:    { id: 'jardin',    name: 'Ruinas verdes',     tile: 5, fog: 1.12, light: 0.9,  tint: '#e6ffe0', ambience: 'maze',    creatures: ['acechador', 'comun'],             resources: ['cuero', 'comida'],      hazards: ['maleza'] },
  cripta:    { id: 'cripta',    name: 'Cripta',            tile: 4, fog: 1.3,  light: 0.5,  tint: '#d8d0ff', ambience: 'under',   creatures: ['acechador', 'escupidor'],         resources: ['circuito', 'hierro'],   hazards: ['oscuridad'] },
  // M4A (ADR-014): los cuatro biomas nuevos tienen ya contenido. Su definición
  // completa está en src/data/biomes.js (BIOME_CATALOG); aquí sólo la vista
  // que leen el generador y el juego (casilla, criaturas, recursos…).
  bosque:    fromCatalog('bosque', TILE.BOSQUE, 'glade'),
  pantano:   fromCatalog('pantano', TILE.PANTANO, 'maze'),
  cavernas:  fromCatalog('cavernas', TILE.CAVERNA, 'under'),
  fortaleza: fromCatalog('fortaleza', TILE.FORTALEZA, 'maze'),
  abandonada:{ id: 'abandonada',name: 'Zona abandonada',   tile: 3, future: true },
};

/** Regiones. `size` (en celdas lógicas de 6 u) sólo para las generadas por
    sectores: franja este (east) y franja sur (south) alrededor de la R1. */
export const REGIONS = {
  r01: { id: 'r01', name: 'El Laberinto', gen: 'legacy', genVersion: 1, floor: 'surface+under' },
  r02: {
    id: 'r02', name: 'Las Ruinas Exteriores', gen: 'sectors', genVersion: 1,
    lore: 'El primer laberinto de CRUEL: lo abandonaron cuando construyeron el vuestro. Más viejo, más grande, medio derrumbado. La hiedra se lo está comiendo.',
    size: { east: 60, south: 40 },
    // franja este: 3 columnas (anchos con variación determinista) × las 3 filas
    // de bloques de la R1 (la última se alarga hacia el sur); franja sur: las 3
    // columnas de bloques de la R1. Así cada sector nuevo linda con su vecino
    // de la R1 y las conexiones entre regiones siempre caen en un muro común.
    grid: { eastCols: 3 },
  },
  // EXP-01B: la Puerta de Hierro ya lleva a algún sitio. Franja al este de la
  // R2, con 2 columnas de sectores: la primera alineada con las filas de la R2
  // (cada sector linda con su vecino de las Ruinas), la segunda con sus filas.
  r03: {
    id: 'r03', name: 'El Laberinto Antiguo', gen: 'sectors', genVersion: 1,
    lore: 'Lo que había antes del primer laberinto. Muros de otra escala, construidos por alguien que no pensaba en personas. Las expediciones bajaron por aquí; casi ninguna volvió a subir.',
    size: { east: 72, cols: [38, 34], rows1: [0.36, 0.68] },
  },
  // El Bosque Hundido: primera zona jugable bajo El Umbral de las Raíces. M14 §2: es el SUBSUELO del
  // piso 1 (src/data/floors.js, FLOORS[0].levels), no un piso aparte. `floorN: 2` se conserva como
  // identificador interno heredado de la EXP-01B (no se muestra ni cambia la generación ni las partidas).
  r04: { id: 'r04', name: 'El Bosque Hundido', gen: 'sectors', genVersion: 1, floorN: 2,
    lore: 'Debajo del laberinto hay un bosque. Nadie sabe de dónde le llega la luz.' },
  r05: { id: 'r05', name: 'Las Profundidades', gen: 'future' },
};

/* ---------------------------------------------------------------- sectores
   Campos:
   n         número en la rejilla (estable). R1: 0..8. R2: 9..
   slot      hueco: { band:'east'|'south', c, r, cw?, rh? } (cw/rh = huecos que ocupa)
   floor     'surface' | 'under' (los de 'under' usan `under: [ids]` = bajo qué sectores)
   arch      arquetipo del generador: avenidas | patios | derrumbe | grietas | plaza | salas | cripta
   biome     clave de BIOMES
   tile      (opcional) casilla de material propia (TILES de data/biomes.js); si no,
             la del bioma. EXP-01B: el Bosque Hundido conserva el bioma «bosque»
             para las criaturas y la exploración, pero se ve y suena como tal
   danger    1..5: nivel de las criaturas, cuántas, y exigencia por dificultad
   wallH     altura de los muros en unidades (≤ 25: la oclusión asume ese máximo)
   fauna     criaturas: [mínimo, máximo] y fracción activa de día
   loot      cofres, restos de exploradores y vetas de material
   refuge    tiene un refugio (rincón seguro: los Grievers no entran)
   landmark  estructura reconocible (se ve de lejos y en el mapa)
   guardian  criatura única de élite que no reaparece
   load      reglas de carga: prioridad al precargar (0..2)
   ambience  clave de ambiente sonoro (audio.js)
   legacyBiome (M4A) bioma que tenía en la M3: de él siguen saliendo las vetas
             y la variedad de sus criaturas (las partidas guardadas no ven
             cambiar nada de lo que ya existía). El aspecto, el sonido y el
             vestido son los del `biome` nuevo.
   ------------------------------------------------------------------- */
const R1 = (n, name, extra = {}) => ({ n, region: 'r01', name, floor: 'surface', legacy: true, ...extra });

export const SECTORS = {
  'r01.s00': R1(0, 'El Área', { biome: 'pradera', danger: 0, safe: true }),
  'r01.s01': R1(1, 'Sector 1', { danger: 1 }),
  'r01.s02': R1(2, 'Sector 2', { danger: 2 }),
  'r01.s03': R1(3, 'Sector 3', { danger: 1 }),
  'r01.s04': R1(4, 'Sector 4', { danger: 3 }),
  'r01.s05': R1(5, 'Sector 5', { danger: 1 }),
  'r01.s06': R1(6, 'Sector 6', { danger: 2 }),
  'r01.s07': R1(7, 'Sector 7', { danger: 1 }),
  'r01.s08': R1(8, 'Sector 8', { danger: 3 }),

  // M5A (P-M4-5): nombres visibles acordes con el bioma de la M4; los ids
  // (r02.sNN) no cambian, así que las partidas guardadas siguen valiendo.
  // Antes: Los Contrafuertes, Las Grietas, Las Salas Hundidas, Los Arcos Rotos.
  'r02.s01': { n: 9,  region: 'r02', name: 'La Brecha',          slot: { band: 'east', c: 0, r: 1 }, arch: 'patios',   biome: 'ruinas',    danger: 1, wallH: 14, fauna: [2, 3, 0.2], loot: { chests: 1, remains: 1, mats: 2 }, refuge: true,  landmark: 'Portón de la Brecha', load: { priority: 2 } },
  'r02.s02': { n: 10, region: 'r02', name: 'El Bosque de los Contrafuertes', slot: { band: 'east', c: 0, r: 0 }, arch: 'avenidas', biome: 'bosque', legacyBiome: 'clasico',  danger: 2, wallH: 22, fauna: [3, 4, 0.25], loot: { chests: 1, remains: 1, mats: 2 } },
  'r02.s03': { n: 11, region: 'r02', name: 'El Foso Seco',       slot: { band: 'east', c: 0, r: 2 }, arch: 'derrumbe', biome: 'ruinas',    danger: 2, wallH: 12, fauna: [3, 4, 0.25], loot: { chests: 1, remains: 2, mats: 2 } },
  'r02.s04': { n: 12, region: 'r02', name: 'Las Troneras',       slot: { band: 'east', c: 1, r: 0 }, arch: 'grietas',  biome: 'fortaleza', legacyBiome: 'industrial',danger: 3, wallH: 18, fauna: [3, 5, 0.35], loot: { chests: 2, remains: 1, mats: 3 } },
  'r02.s05': { n: 13, region: 'r02', name: 'La Gran Plaza',      slot: { band: 'east', c: 1, r: 1, rh: 2 }, arch: 'plaza', biome: 'ruinas', danger: 3, wallH: 20, fauna: [4, 6, 0.3], loot: { chests: 2, remains: 2, mats: 3 }, landmark: 'El Obelisco', guardian: { variant: 'bruto', name: 'El Guardián de la Plaza' } },
  'r02.s06': { n: 14, region: 'r02', name: 'La Torre Caída',     slot: { band: 'east', c: 2, r: 0 }, arch: 'derrumbe', biome: 'fortaleza', legacyBiome: 'ruinas', danger: 4, wallH: 11, fauna: [4, 5, 0.35], loot: { chests: 2, remains: 1, mats: 3 }, landmark: 'La Torre', tower: true },
  'r02.s07': { n: 15, region: 'r02', name: 'Los Cuarteles Hundidos', slot: { band: 'east', c: 2, r: 1 }, arch: 'salas',    biome: 'fortaleza', legacyBiome: 'industrial', danger: 4, wallH: 16, fauna: [3, 5, 0.3], loot: { chests: 2, remains: 1, mats: 2 }, refuge: true },
  'r02.s08': { n: 16, region: 'r02', name: 'El Jardín Ahogado',  slot: { band: 'east', c: 2, r: 2 }, arch: 'patios',   biome: 'pantano', legacyBiome: 'jardin', danger: 4, wallH: 13, fauna: [4, 5, 0.4], loot: { chests: 2, remains: 2, mats: 3 } },
  'r02.s09': { n: 17, region: 'r02', name: 'El Acueducto',       slot: { band: 'south', c: 2, r: 0 }, arch: 'avenidas', biome: 'pantano', legacyBiome: 'clasico', danger: 2, wallH: 24, fauna: [3, 4, 0.25], loot: { chests: 1, remains: 1, mats: 2 } },
  'r02.s10': { n: 18, region: 'r02', name: 'El Osario',          slot: { band: 'south', c: 1, r: 0 }, arch: 'salas',    biome: 'ruinas',   danger: 2, wallH: 15, fauna: [2, 4, 0.2], loot: { chests: 1, remains: 4, mats: 1 }, landmark: 'Los Huesos' },
  'r02.s11': { n: 19, region: 'r02', name: 'Los Arcos Enramados', slot: { band: 'south', c: 0, r: 0 }, arch: 'derrumbe', biome: 'bosque', legacyBiome: 'jardin', danger: 3, wallH: 12, fauna: [3, 5, 0.3], loot: { chests: 2, remains: 1, mats: 3 } },
  'r02.s12': { n: 20, region: 'r02', name: 'Las Criptas',        floor: 'under', under: ['r02.s07', 'r02.s08'], arch: 'cripta', biome: 'cavernas', legacyBiome: 'cripta', danger: 4, wallH: 3.4, fauna: [3, 4, 1], loot: { chests: 2, remains: 2, mats: 2 } },

  // EXP-01B · Región 3: El Laberinto Antiguo. wallH es la altura de la masa
  // de muro (≤ 25: la oclusión la asume); lo monumental de 30–100 u (colosos,
  // arcos, el Verdugo) son hitos aparte (src/landmarks3d.js) que se ven por
  // encima de los muros. `scale` documenta las medidas de referencia (u = m).
  'r03.s01': { n: 21, region: 'r03', name: 'Las Galerías de los Exploradores', slot: { band: 'r03', c: 0, r: 0 }, arch: 'galerias', biome: 'ruinas', danger: 2, wallH: 17, fauna: [2, 4, 0.2], loot: { chests: 2, remains: 4, mats: 2 }, refuge: true, landmark: 'El Último Campamento', dress: 'exploradores' },
  'r03.s02': { n: 22, region: 'r03', name: 'La Avenida de los Colosos', slot: { band: 'r03', c: 1, r: 0 }, arch: 'colosos', biome: 'ruinas', danger: 4, wallH: 24, fauna: [3, 5, 0.3], loot: { chests: 2, remains: 2, mats: 3 }, landmark: 'Los Colosos', dress: 'colosos', giants: true },
  'r03.s03': { n: 23, region: 'r03', name: 'El Paso del Verdugo', slot: { band: 'r03', c: 1, r: 1 }, arch: 'verdugo', biome: 'fortaleza', danger: 4, wallH: 22, fauna: [1, 2, 0.2], loot: { chests: 1, remains: 5, mats: 1 }, landmark: 'La Encrucijada del Verdugo', dress: 'verdugo', verdugo: { reserved: 'M13-B', name: 'El Verdugo' } },
  'r03.s04': { n: 24, region: 'r03', name: 'Las Murallas Huecas', slot: { band: 'r03', c: 0, r: 1 }, arch: 'murallas', biome: 'fortaleza', danger: 3, wallH: 20, fauna: [2, 4, 0.3], loot: { chests: 3, remains: 2, mats: 2 }, refuge: true, dress: 'murallas', hollowRich: true },
  'r03.s05': { n: 25, region: 'r03', name: 'El Distrito Sepultado', slot: { band: 'r03', c: 0, r: 2 }, arch: 'distrito', biome: 'ruinas', danger: 3, wallH: 14, fauna: [3, 5, 0.3], loot: { chests: 3, remains: 3, mats: 3 }, refuge: true, landmark: 'El Pozo del Distrito', dress: 'distrito' },
  'r03.s06': { n: 26, region: 'r03', name: 'El Umbral de las Raíces', slot: { band: 'r03', c: 1, r: 2 }, arch: 'raices', biome: 'bosque', danger: 5, wallH: 18, fauna: [3, 5, 0.35], loot: { chests: 2, remains: 2, mats: 4 }, landmark: 'La Raíz Madre', dress: 'raices' },
  // Piso 2 · El Bosque Hundido (primera zona): caverna alta bajo el Umbral.
  'r04.s01': { n: 27, region: 'r04', name: 'El Bosque Hundido', floor: 'under', under: ['r03.s06', 'r03.s05'], arch: 'bosquehundido', biome: 'bosque', tile: TILE.HUNDIDO, danger: 5, wallH: 18, ceil: 19, fauna: [3, 5, 1], loot: { chests: 2, remains: 2, mats: 4 }, refuge: true, landmark: 'El Árbol Bajo la Piedra', dress: 'bosquehundido', floorN: 2 },
};

/* ---------------------------------------------------------------- enlaces
   type:
   open      paso abierto (siempre transitable en ambos sentidos)
   door      portón con palanca en el lado `lever` (a|b); abierto, sirve en ambos sentidos
   shortcut  atajo: sólo se desbloquea desde el lado `openFrom`; luego es un paso normal
   oneway    compuerta de un solo sentido: se abre al acercarse desde `from` y se cierra detrás
   locked    reja que exige `req` (nivel del corredor; se integra con la progresión de E2)
   secret    pasaje oculto: parece muro hasta que alguien lo encuentra
   collapsed derrumbe infranqueable (sólo visual: obliga a buscar otra ruta)
   sealed    puerta sellada hacia una región futura (no se puede abrir todavía)
   vertical  escalera/escotilla entre la superficie y el subsuelo (`a` arriba, `b` abajo)

   `a`/`b` son ids de sector. `pick` elige `a` entre varios candidatos de la
   R1 (el primero que no sea el sector del Acantilado). ------------------ */
export const LINKS = [
  { id: 'r01-r02.brecha',   a: 'r01.s03', b: 'r02.s01', type: 'door', lever: 'a', name: 'Portón de la Brecha' },
  { id: 'r01-r02.atajo',    a: 'r01.s04', b: 'r02.s03', pick: ['r01.s04', 'r01.s02'], pickB: { 'r01.s04': 'r02.s03', 'r01.s02': 'r02.s02' }, type: 'shortcut', openFrom: 'b', name: 'Atajo de los Contrafuertes' },
  { id: 'r01-r02.hueco',    a: 'r01.s05', b: 'r02.s10', type: 'secret', name: 'Pasaje del Osario' },

  { id: 'r02.s01-s02', a: 'r02.s01', b: 'r02.s02', type: 'open' },
  { id: 'r02.s01-s03', a: 'r02.s01', b: 'r02.s03', type: 'open' },
  { id: 'r02.s01-s05', a: 'r02.s01', b: 'r02.s05', type: 'door', lever: 'a', name: 'Portón de la Plaza' },
  { id: 'r02.s02-s04', a: 'r02.s02', b: 'r02.s04', type: 'open' },
  { id: 'r02.s03-s05', a: 'r02.s03', b: 'r02.s05', type: 'open' },
  { id: 'r02.s04-s05', a: 'r02.s04', b: 'r02.s05', type: 'collapsed', name: 'Derrumbe' },
  { id: 'r02.s04-s06', a: 'r02.s04', b: 'r02.s06', type: 'locked', req: { level: 4 }, name: 'Reja oxidada' },
  { id: 'r02.s05-s07', a: 'r02.s05', b: 'r02.s07', type: 'open' },
  { id: 'r02.s05-s08', a: 'r02.s05', b: 'r02.s08', type: 'oneway', from: 'a', name: 'Compuerta de la Plaza' },
  { id: 'r02.s06-s07', a: 'r02.s06', b: 'r02.s07', type: 'secret', name: 'Grieta de la Torre' },
  { id: 'r02.s03-s09', a: 'r02.s03', b: 'r02.s09', type: 'open' },
  { id: 'r02.s09-s10', a: 'r02.s09', b: 'r02.s10', type: 'open' },
  { id: 'r02.s10-s11', a: 'r02.s10', b: 'r02.s11', type: 'door', lever: 'a', name: 'Portón de los Arcos' },
  { id: 'r02.s07-s12', a: 'r02.s07', b: 'r02.s12', type: 'vertical', name: 'Escalera de los Cuarteles' },
  { id: 'r02.s08-s12', a: 'r02.s08', b: 'r02.s12', type: 'vertical', name: 'Pozo del Jardín' },
  // EXP-01B: la Puerta de Hierro se talla igual que siempre (mismo azar, mismo
  // sitio) y, con la R3 generada, pasa a ser un portón hacia Las Murallas Huecas.
  { id: 'r02-r03.hierro',   a: 'r02.s07', b: 'r03', type: 'sealed', side: 'east',  name: 'La Puerta de Hierro', opensTo: 'r03.s04', lever: 'a' },
  { id: 'r02-r04.bajada',   a: 'r02.s11', b: 'r05', type: 'sealed', side: 'south', name: 'La Escalera Sellada' },
  // ---- EXP-01B · Región 3 (siempre DESPUÉS de los de la R2: su azar y sus
  // portones no mueven nada de lo anterior)
  { id: 'r02-r03.galerias', a: 'r02.s06', b: 'r03.s01', type: 'open', name: 'La Boca de las Galerías', r3: true },
  { id: 'r02-r03.distrito', a: 'r02.s08', b: 'r03.s05', type: 'open', name: 'El Desagüe del Jardín', r3: true },
  { id: 'r03.s01-s04', a: 'r03.s01', b: 'r03.s04', type: 'open' },
  { id: 'r03.s04-s05', a: 'r03.s04', b: 'r03.s05', type: 'door', lever: 'a', name: 'La Poterna' },
  { id: 'r03.s04-s03', a: 'r03.s04', b: 'r03.s03', type: 'open', name: 'La Gran Arcada', wide: 3 },
  { id: 'r03.s03-s02', a: 'r03.s03', b: 'r03.s02', type: 'open', name: 'La Escalinata de los Colosos', wide: 3 },
  { id: 'r03.s03-s06', a: 'r03.s03', b: 'r03.s06', type: 'open', name: 'El Arco de las Raíces', wide: 2 },
  { id: 'r03.s03-s05', a: 'r03.s03', b: 'r03.s05', type: 'oneway', from: 'a', name: 'La Rampa del Verdugo' },
  { id: 'r03.s01-s02', a: 'r03.s01', b: 'r03.s02', type: 'secret', name: 'El Paso de los Que Huyeron', traps: true },
  { id: 'r03.s05-s06', a: 'r03.s05', b: 'r03.s06', type: 'shortcut', openFrom: 'b', name: 'El Colector' },
  { id: 'r03-r04.bajada',   a: 'r03.s06', b: 'r04.s01', type: 'vertical', name: 'La Bajada de las Raíces', big: true },
  { id: 'r03-r04.pozo',     a: 'r03.s05', b: 'r04.s01', type: 'vertical', name: 'El Pozo del Distrito' },
];

/** Tipos de enlace que dejan pasar sin condiciones una vez abiertos. */
export const LINK_TYPES = ['open', 'door', 'shortcut', 'oneway', 'locked', 'secret', 'collapsed', 'sealed', 'vertical'];

/** Contenido FUTURO que la infraestructura ya admite (para el validador y
    para M4+): cada POI de un sector tiene `kind` de esta lista. */
export const POI_KINDS = {
  chest:     { name: 'Cofre',                 persistent: true,  implemented: true },
  remains:   { name: 'Restos de un explorador', persistent: true, implemented: true },
  mat:       { name: 'Veta de material',      persistent: false, regen: 3, implemented: true },
  lever:     { name: 'Palanca',               persistent: true,  implemented: true },
  refuge:    { name: 'Refugio',               persistent: false, implemented: true },
  landmark:  { name: 'Monumento',             persistent: false, implemented: true },
  sealed:    { name: 'Puerta sellada',        persistent: false, implemented: true },
  crack:     { name: 'Grieta sospechosa',     persistent: true,  implemented: true },
  // infraestructura preparada (sin contenido en M3):
  treasure:  { name: 'Cámara del tesoro',     persistent: true,  implemented: false },
  bossgate:  { name: 'Puerta del guardián',   persistent: true,  implemented: false },
  mechanism: { name: 'Mecanismo antiguo',     persistent: true,  implemented: false },
  hideout:   { name: 'Refugio oculto',        persistent: true,  implemented: false },
  rare:      { name: 'Recurso raro',          persistent: true,  implemented: false },
};

/** Lo que pide cada dificultad para entrar sin desventaja en un sector de
    peligro `danger` (Difícil y Pesadilla; E2). null = sin exigencia. */
export const DANGER_GATES = {
  dificil:   { 1: 2, 2: 3, 3: 4, 4: 6, 5: 8 },
  pesadilla: { 1: 3, 2: 4, 3: 6, 4: 8, 5: 10 },
};
