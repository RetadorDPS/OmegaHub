/* =============================================================
   Misión 4A — Catálogo central de biomas (ADR-014).

   ÚNICA fuente de verdad de cada bioma: identidad, paleta, materiales,
   geometría característica, vegetación, luz y niebla (día/noche),
   partículas, agua, audio, peligros, recursos, criaturas compatibles,
   puntos de interés, acceso, peligro, presupuestos y transiciones.

   Cómo se usa:
   · `TILES[t]` describe cada "casilla de material" que el motor guarda por
     celda (`world.biome[f][i]`). Las 0..5 son las de siempre (no cambian:
     la Región 1 se ve y se genera igual); 6..9 son nuevas (M4).
   · `BIOME_CATALOG[id]` describe un bioma. Un bioma puede usar varias
     casillas (el Bosque usa la 1 —el laberinto musgoso de siempre— y la 9,
     bosque profundo de las Ruinas Exteriores).
   · `dress` son reglas de vestido que interpreta src/biomeworld.js (dónde y
     cuánto) y src/biome3d.js (cómo se ve). Tipos (`kind`) disponibles: ver
     DRESS_KINDS. Añadir un bioma = una entrada aquí (y, si quiere materiales
     propios, una casilla en TILES); no hay que tocar los sistemas.
   · Lo que la Misión 4B (exploración) y la 8 (criaturas) usarán está ya
     declarado (`resources`, `hazards`, `creatures`, `pois`, `access`), pero
     en la 4A sólo es información: el contenido de las Ruinas Exteriores que
     existía en la M3 sigue saliendo de `legacyBiome` (partidas intactas).

   Sólo datos: sin three.js ni DOM.
   ============================================================= */

/** Casillas de material (índice = valor de world.biome). */
export const TILE = { PRADERA: 0, LABERINTO: 1, INDUSTRIAL: 2, RUINAS: 3, CRUEL: 4, RUINAS_VERDES: 5, PANTANO: 6, CAVERNA: 7, FORTALEZA: 8, BOSQUE: 9, HUNDIDO: 10 };

/**
 * Material, atmósfera y clima de cada casilla.
 *   wall/floor/ceil: textura real (textures/*.jpg) o procedural (`proc`) + tinte,
 *     repetición, fuerza del relieve y musgo/humedad del sombreador.
 *   atm: niebla y cielo base (de día; la noche la oscurece el ciclo).
 *   surface: sonido de pasos predominante.
 * Las casillas 0..5 conservan los valores que tenían en render3d.js (ATM) y
 * walldecor.js: la Región 1 no cambia de aspecto base.
 */
export const TILES = [
  { id: 0, name: 'El Área',        biome: 'pradera',   atm: { fog: 0.0085, horizon: [0.74, 0.81, 0.83], top: [0.30, 0.52, 0.82], hemiGround: 0x4a4230 }, decor: { vine: 0.28, stain: 0.07, moss: 0.22 } },
  { id: 1, name: 'Clásico',        biome: 'bosque',    atm: { fog: 0.013, horizon: [0.64, 0.68, 0.68], top: [0.31, 0.46, 0.68], hemiGround: 0x3a3426 }, decor: { vine: 0.08, stain: 0.1, moss: 0.14 } },
  { id: 2, name: 'Industrial',     biome: 'industrial', atm: { fog: 0.016, horizon: [0.56, 0.60, 0.64], top: [0.27, 0.38, 0.56], hemiGround: 0x30323a }, decor: { vine: 0.0, stain: 0.12, moss: 0.02 } },
  { id: 3, name: 'Ruinas',         biome: 'ruinas',    atm: { fog: 0.011, horizon: [0.82, 0.74, 0.60], top: [0.42, 0.56, 0.76], hemiGround: 0x5a4a32 }, decor: { vine: 0.16, stain: 0.1, moss: 0.2 } },
  { id: 4, name: 'CRUEL',          biome: 'cruel',     atm: { fog: 0.03, horizon: [0.05, 0.018, 0.016], top: [0.03, 0.012, 0.012], hemiGround: 0x1a0c0a }, decor: { vine: 0, stain: 0.05, moss: 0 } },
  { id: 5, name: 'Ruinas verdes',  biome: 'bosque',    atm: { fog: 0.012, horizon: [0.68, 0.76, 0.66], top: [0.33, 0.50, 0.66], hemiGround: 0x3e4a2c }, decor: { vine: 0.42, stain: 0.08, moss: 0.34 } },
  // ---- M4 ----
  { id: 6, name: 'Pantano', biome: 'pantano',
    wall: { tex: 'wall_stone_moss_diff', nor: 'wall_stone_nor', repeat: 0.5, normalK: 1.1, tint: 0x8f9a7a, moss: 0.75, proc: 'wallSwamp' },
    floor: { proc: 'floorMud', nor: 'rock_nor', repeat: 0.5, normalK: 0.5, tint: 0xffffff, moss: 0.8 },
    ceil: { proc: 'ceilRough', base: [34, 40, 30], tint: [20, 26, 18] },
    atm: { fog: 0.02, horizon: [0.52, 0.58, 0.46], top: [0.30, 0.40, 0.42], hemiGround: 0x2a2e1c },
    decor: { vine: 0.12, stain: 0.22, moss: 0.35, stainTint: [0.1, 0.13, 0.06] }, surface: 'dirt' },
  { id: 7, name: 'Caverna', biome: 'cavernas',
    wall: { tex: 'rock_diff', nor: 'rock_nor', repeat: 0.35, normalK: 1.4, tint: 0x8a8274, moss: 0.05, proc: 'wallCave' },
    floor: { tex: 'rock_diff', nor: 'rock_nor', repeat: 0.45, normalK: 1.0, tint: 0x6e675d, moss: 0.05, proc: 'floorCave' },
    ceil: { proc: 'ceilRough', base: [46, 42, 38], tint: [28, 26, 24] },
    atm: { fog: 0.034, horizon: [0.05, 0.055, 0.07], top: [0.03, 0.03, 0.04], hemiGround: 0x141210 },
    decor: { vine: 0, stain: 0.14, moss: 0.04, stainTint: [0.09, 0.09, 0.1] }, surface: 'gravel' },
  { id: 8, name: 'Fortaleza', biome: 'fortaleza',
    wall: { tex: 'wall_stone_diff', nor: 'wall_stone_nor', repeat: 0.32, normalK: 1.25, tint: 0x8e9196, moss: 0.08, proc: 'wallFortress' },
    floor: { tex: 'floor_stone_diff', nor: 'floor_stone_nor', repeat: 0.42, normalK: 1.0, tint: 0x75726e, moss: 0.1, proc: 'floorFortress' },
    ceil: { proc: 'ceilRough', base: [36, 36, 38], tint: [20, 20, 22] },
    atm: { fog: 0.015, horizon: [0.58, 0.58, 0.60], top: [0.30, 0.36, 0.48], hemiGround: 0x2c2a28 },
    decor: { vine: 0.02, stain: 0.18, moss: 0.03, stainTint: [0.12, 0.12, 0.13] }, surface: 'stone' },
  { id: 9, name: 'Bosque profundo', biome: 'bosque',
    wall: { tex: 'wall_stone_moss_diff', nor: 'wall_stone_nor', repeat: 0.5, normalK: 1.0, tint: 0xd6e2c4, moss: 1.8, proc: 'wallMossDeep' },
    floor: { proc: 'floorForest', nor: 'rock_nor', repeat: 0.5, normalK: 0.35, tint: 0xffffff, moss: 1.2 },
    ceil: { proc: 'ceilRough', base: [38, 46, 34], tint: [24, 32, 22] },
    atm: { fog: 0.0125, horizon: [0.66, 0.75, 0.62], top: [0.33, 0.50, 0.62], hemiGround: 0x3a4a26 },
    decor: { vine: 0.55, stain: 0.08, moss: 0.45 }, surface: 'grass' },
  // ---- EXP-01B ----
  // El Bosque Hundido (piso 2): bajo tierra pero con vida. `under` = casilla
  // de un piso inferior con atmósfera propia (no la de los túneles de CRUEL).
  { id: 10, name: 'Bosque hundido', biome: 'hundido', under: true,
    wall: { tex: 'wall_stone_moss_diff', nor: 'wall_stone_nor', repeat: 0.45, normalK: 1.2, tint: 0x9cae8c, moss: 2.2, proc: 'wallMossDeep' },
    floor: { proc: 'floorForest', nor: 'rock_nor', repeat: 0.5, normalK: 0.45, tint: 0xb4c0a4, moss: 1.4 },
    ceil: { proc: 'ceilRough', base: [24, 32, 26], tint: [14, 22, 17] },
    atm: { fog: 0.021, horizon: [0.085, 0.15, 0.13], top: [0.04, 0.08, 0.075], hemiGround: 0x1e2c1a },
    decor: { vine: 0.6, stain: 0.12, moss: 0.6, stainTint: [0.06, 0.1, 0.07] }, surface: 'grass' },
];

/**
 * Tipos de vestido que entienden biomeworld.js (colocación) y biome3d.js
 * (aspecto). `block` = radio de colisión (sólo fuera de la Región 1).
 * where: wallBase (pegado al pie de un muro) · corner (esquina de dos muros)
 *        · open (lejos de los muros) · floor (cualquier suelo) · wallFace
 *        (en la cara del muro, en altura) · wallTop (coronación) · ceiling
 *        (techo del subsuelo) · water (sobre el agua del terreno)
 */
export const DRESS_KINDS = {
  // vegetación
  tree:        { where: 'open', block: 0.45, mat: 'nature', desc: 'árbol (arce/abedul del pack de naturaleza)' },
  deadTree:    { where: 'open', block: 0.35, mat: 'nature', desc: 'árbol deformado y seco' },
  bush:        { where: 'wallBase', mat: 'nature', desc: 'arbusto' },
  fern:        { where: 'wallBase', mat: 'plant', desc: 'helecho alto' },
  roots:       { where: 'wallBase', mat: 'wood', desc: 'raíces que salen del muro y se hunden en el suelo' },
  leaves:      { where: 'floor', mat: 'plant', desc: 'hojas acumuladas' },
  vines:       { where: 'wallFace', mat: 'plant', desc: 'cortina de enredadera colgando del muro' },
  reeds:       { where: 'water', mat: 'plant', desc: 'juncos en el agua' },
  mossDrape:   { where: 'wallTop', mat: 'plant', desc: 'musgo colgante desde la coronación' },
  lightShaft:  { where: 'open', mat: 'shaft', desc: 'rayo de luz entre la bruma (de día)' },
  // agua y suelo
  waterPlane:  { where: 'water', mat: 'water', desc: 'agua estancada (sale del terreno)' },
  walkway:     { where: 'path', mat: 'wood', desc: 'pasarela de tablones deteriorados' },
  sunkenStone: { where: 'water', mat: 'stone', desc: 'sillar hundido asomando del agua' },
  rubble:      { where: 'wallBase', mat: 'stone', desc: 'cascotes' },
  // arquitectura antigua
  column:      { where: 'corner', block: 0.55, mat: 'stone', desc: 'columna (entera o partida)' },
  fallenColumn:{ where: 'wallBase', block: 0.5, mat: 'stone', desc: 'tambores de columna derrumbados' },
  arch:        { where: 'span', mat: 'stone', desc: 'arco monumental sobre el pasillo' },
  statue:      { where: 'corner', block: 0.6, mat: 'stone', desc: 'estatua de un custodio encapuchado' },
  altar:       { where: 'wallBase', block: 0.6, mat: 'stone', desc: 'altar con un cuenco' },
  inscription: { where: 'wallFace', mat: 'glyph', desc: 'losa con inscripciones' },
  brokenTop:   { where: 'wallTop', mat: 'stone', desc: 'coronación derrumbada' },
  // cavernas
  stalactite:  { where: 'ceiling', mat: 'rock', desc: 'estalactita' },
  stalagmite:  { where: 'wallBase', block: 0.35, mat: 'rock', desc: 'estalagmita' },
  crystal:     { where: 'wallBase', mat: 'crystal', desc: 'racimo de cristales luminosos' },
  // bosque hundido (EXP-01B)
  glowcap:     { where: 'wallBase', mat: 'glow', desc: 'corro de hongos luminosos al pie de una raíz o un muro' },
  hangRoots:   { where: 'ceiling', mat: 'wood', desc: 'raíces que cuelgan del techo de piedra' },
  ceilRock:    { where: 'ceiling', mat: 'rock', desc: 'bulto de roca (techo irregular)' },
  // fortaleza
  merlon:      { where: 'wallTop', mat: 'stone', desc: 'almena' },
  brazier:     { where: 'corner', block: 0.4, mat: 'iron', desc: 'brasero con brasas (luz cálida falsa)' },
  banner:      { where: 'wallFace', mat: 'cloth', desc: 'estandarte raído' },
  weaponRack:  { where: 'wallBase', mat: 'iron', desc: 'armero con armas oxidadas' },
  armorPile:   { where: 'wallBase', mat: 'iron', desc: 'restos de armadura' },
  grate:       { where: 'wallFace', mat: 'iron', desc: 'rejilla de vigilancia' },
};

/**
 * Biomas. Campos (todos opcionales salvo id/name/tiles):
 *   identity, palette, tiles, geometry, vegetation, light{day,night},
 *   fog{day,night}, particles{day,night}, water, audio, hazards, resources,
 *   creatures, pois, access, danger, dayNight, budget, transitions, dress[]
 * `dress`: [{ kind, p (probabilidad por celda candidata), r1 (true = también
 *   en la Región 1, sólo los que no colisionan), min/max (escala) }]
 */
export const BIOME_CATALOG = {
  bosque: {
    id: 'bosque', name: 'Bosque del laberinto', main: true,
    identity: 'Muros monumentales tragados por el musgo, raíces que parten la piedra, helechos y luz que cae en columnas. Naturaleza y misterio; la seguridad es relativa.',
    palette: ['#3f5a2a', '#6b8a3e', '#8a7a52', '#9aa39a', '#c9d6a8'],
    tiles: [TILE.LABERINTO, TILE.BOSQUE, TILE.RUINAS_VERDES],
    geometry: ['muros cubiertos de musgo', 'raíces', 'árboles en salas', 'enredaderas'],
    vegetation: { wallFloraMul: 1.35, extraMix: [['Fern_1', 3], ['Plant_1', 2], ['Mushroom_Common', 1]] },
    light: { day: { sun: 0.9, hemi: 1.0, tint: [0.96, 1.02, 0.92] }, night: { sun: 0.9, hemi: 0.95, tint: [0.9, 1.0, 0.95] } },
    fog: { day: 1.0, night: 1.1, tint: [0.98, 1.03, 0.96] },
    particles: { day: { kind: 'pollen', n: 70 }, night: { kind: 'fireflies', n: 60 } },
    water: { puddles: 0.0 },
    audio: {
      reverb: 'corridor',
      day: { birds: 0.3, wind: 0.1, gusts: 0.03 },
      night: { crickets: 0.38, wind: 0.12, beasts: 0.2 },
      spots: [['nature.bird', 5, [1, 0.05], [10, 45]], ['world.vines', 3, [1, 0.7], [4, 16]], ['world.treeCreak', 2, [1, 1], [12, 40]],
        ['nature.insect', 2, [0.7, 1.1], [3, 10]], ['nature.birdNight', 2, [0, 1], [15, 45]], ['nature.crow', 0.8, [0.6, 0.1], [20, 60]],
        ['world.distantGrowl', 1.2, [0.15, 1.2], [50, 140]]],
    },
    hazards: ['raíces', 'visibilidad reducida (noche)'],
    resources: ['madera', 'fibras', 'plantas', 'resina', 'hierbas'],
    creatures: ['acechador', 'comun'],
    pois: ['restos', 'refugio', 'escondite entre la maleza', 'cofre'],
    access: { from: ['r01'], note: 'abierto desde El Área' },
    danger: 1,
    dayNight: { creatures: { day: 0.8, night: 1.15 }, note: 'de día, refugio relativo; de noche la maleza oculta a los acechadores' },
    budget: { perChunk: 220, particles: 70, trees: 3 },
    transitions: { pantano: 'charcos, juncos y musgo oscuro aumentan', fortaleza: 'la vegetación clarea y aparecen cascotes', ruinas: 'columnas sueltas entre la hiedra', cavernas: 'la luz baja y aparecen rocas' },
    dress: [
      { kind: 'roots', p: 0.07, r1: true },
      { kind: 'leaves', p: 0.035, r1: true },
      { kind: 'vines', p: 0.035, r1: true },
      { kind: 'fern', p: 0.05, r1: true },
      { kind: 'mossDrape', p: 0.05, r1: true },
      { kind: 'lightShaft', p: 0.012, r1: true },
      { kind: 'bush', p: 0.03 },
      { kind: 'tree', p: 0.05 },
      { kind: 'rubble', p: 0.015 },
    ],
  },
  pantano: {
    id: 'pantano', name: 'Pantano', main: true,
    identity: 'Agua estancada y barro donde el laberinto se hundió. Árboles deformados, pasarelas podridas, niebla baja. Inquietante: no se ve lo que hay en el agua.',
    palette: ['#2e3a22', '#4a4a2a', '#5a4a34', '#7a7a5a', '#a69a5a'],
    tiles: [TILE.PANTANO],
    geometry: ['agua estancada', 'barro', 'pasarelas', 'estructuras hundidas', 'árboles muertos'],
    vegetation: { wallFloraMul: 1.1, extraMix: [['Mushroom_Common', 3], ['Grass_Wispy_Short', 3]] },
    light: { day: { sun: 0.65, hemi: 0.85, tint: [0.95, 0.98, 0.82] }, night: { sun: 0.7, hemi: 0.8, tint: [0.85, 1.0, 0.85] } },
    fog: { day: 1.25, night: 1.5, tint: [1.0, 1.02, 0.9] },
    particles: { day: { kind: 'midges', n: 90 }, night: { kind: 'fireflies', n: 110 } },
    water: { pools: 0.42, mud: 0.25, dryPaths: true, slowWater: 0.82, slowMud: 0.88 },
    audio: {
      reverb: 'open',
      day: { water: 0.16, crickets: 0.1, wind: 0.06 },
      night: { crickets: 0.42, water: 0.18, beasts: 0.22 },
      rate: { crickets: 0.82 },
      spots: [['nature.frog', 6, [0.6, 1.2], [5, 30]], ['nature.insect', 4, [1, 1], [2, 8]], ['world.drip', 2, [1, 1], [4, 14]],
        ['world.treeCreak', 1.5, [1, 1.2], [10, 35]], ['nature.crow', 1, [0.8, 0], [20, 60]], ['world.distantUnknown', 1, [0.3, 1.3], [40, 120]],
        ['world.distantGrowl', 1, [0.2, 1.2], [50, 140]]],
    },
    hazards: ['agua (frena)', 'barro (frena)', 'visibilidad reducida', 'criaturas ocultas'],
    resources: ['plantas del pantano', 'hongos', 'raíces', 'resinas raras'],
    creatures: ['acechador', 'escupidor'],
    pois: ['estructura hundida', 'pasarela', 'restos en el barro'],
    access: { from: ['r02.s05', 'r02.s03'], note: 'por la compuerta de la Plaza o el Acueducto' },
    danger: 3,
    dayNight: { creatures: { day: 0.7, night: 1.3 }, note: 'de noche el agua se llena de luciérnagas… y de cosas que se mueven' },
    budget: { perChunk: 200, particles: 110, waterChunks: 1 },
    transitions: { bosque: 'el suelo se encharca poco a poco', ruinas: 'sillares hundidos', fortaleza: 'muros con verdín y agua al pie' },
    dress: [
      { kind: 'waterPlane', p: 1 },
      { kind: 'reeds', p: 0.08 },
      { kind: 'sunkenStone', p: 0.012 },
      { kind: 'walkway', p: 1 },
      { kind: 'deadTree', p: 0.06 },
      { kind: 'roots', p: 0.09 },
      { kind: 'mossDrape', p: 0.09 },
      { kind: 'vines', p: 0.04 },
      { kind: 'fallenColumn', p: 0.006 },
    ],
  },
  ruinas: {
    id: 'ruinas', name: 'Ruinas antiguas', main: true,
    identity: 'Restos de quienes estuvieron antes: columnas caídas, arcos, estatuas encapuchadas sin rostro, altares, inscripciones que nadie sabe leer. Piedra, arena y oro viejo.',
    palette: ['#8a8174', '#b8a27a', '#6b5a44', '#7a8a5a', '#c9a24a'],
    tiles: [TILE.RUINAS],
    geometry: ['columnas derrumbadas', 'arcos', 'estatuas', 'altares', 'inscripciones', 'coronaciones rotas'],
    vegetation: { wallFloraMul: 0.9 },
    light: { day: { sun: 1.05, hemi: 1.0, tint: [1.04, 1.0, 0.92] }, night: { sun: 0.9, hemi: 0.9, tint: [0.95, 0.95, 1.0] } },
    fog: { day: 0.95, night: 1.0, tint: [1.03, 1.0, 0.95] },
    particles: { day: { kind: 'dust', n: 80 }, night: { kind: 'dust', n: 40 } },
    audio: {
      reverb: 'corridor',
      day: { wind: 0.17, gusts: 0.06, birds: 0.07 },
      night: { wind: 0.16, gusts: 0.07, crickets: 0.12, beasts: 0.25 },
      spots: [['world.stonesFall', 3, [1, 1], [12, 50]], ['world.distantUnknown', 1.2, [0.4, 1.2], [40, 140]], ['nature.crow', 2, [1, 0.2], [20, 70]],
        ['world.drip', 1, [1, 1], [6, 20]], ['world.distantGrowl', 1.2, [0.2, 1.3], [50, 150]], ['world.mechanism', 0.5, [0.5, 0.7], [30, 80]]],
    },
    hazards: ['derrumbes', 'trampas antiguas (4B)'],
    resources: ['fragmentos antiguos', 'componentes de mecanismos', 'objetos históricos'],
    creatures: ['comun', 'acechador', 'bruto'],
    pois: ['altar', 'cámara cerrada', 'inscripción', 'estatua', 'pasadizo bloqueado', 'cofre'],
    access: { from: ['r01-r02.brecha'], note: 'por el Portón de la Brecha' },
    danger: 2,
    dayNight: { creatures: { day: 0.9, night: 1.2 }, note: 'de noche el viento silba entre los arcos' },
    budget: { perChunk: 160, particles: 80 },
    transitions: { bosque: 'la hiedra cubre los fustes', pantano: 'las ruinas se hunden en el agua', fortaleza: 'los muros se vuelven defensivos' },
    dress: [
      { kind: 'column', p: 0.22, r1: false },
      { kind: 'fallenColumn', p: 0.035 },
      { kind: 'statue', p: 0.06 },
      { kind: 'altar', p: 0.012 },
      { kind: 'inscription', p: 0.02, r1: true },
      { kind: 'brokenTop', p: 0.06, r1: false },
      { kind: 'arch', p: 0.05 },
      { kind: 'rubble', p: 0.05, r1: true },
      { kind: 'vines', p: 0.02 },
      { kind: 'leaves', p: 0.01 },
    ],
  },
  cavernas: {
    id: 'cavernas', name: 'Cavernas', main: true,
    identity: 'Bajo el laberinto, la roca viva: estalactitas, cristales que brillan solos, agua que corre en la oscuridad y construcciones enterradas. Oscuro pero jugable.',
    palette: ['#2a2826', '#4a443c', '#6e675d', '#3a6a7a', '#8ad8e8'],
    tiles: [TILE.CAVERNA],
    geometry: ['techo irregular', 'estalactitas', 'estalagmitas', 'cristales', 'agua corriente', 'construcciones enterradas'],
    vegetation: { wallFloraMul: 0.2 },
    light: { day: { sun: 0, hemi: 0.62, tint: [0.9, 0.95, 1.05] }, night: { sun: 0, hemi: 0.62, tint: [0.9, 0.95, 1.05] } },
    fog: { day: 1.0, night: 1.0, tint: [1, 1, 1] },
    particles: { day: { kind: 'dust', n: 50 }, night: { kind: 'dust', n: 50 } },
    water: { pools: 0.12, streams: true },
    audio: {
      reverb: 'tunnel',
      day: { drips: 0.5, water: 0.2, drone: 0.08, rumble: 0.06 },
      night: { drips: 0.5, water: 0.2, drone: 0.1, rumble: 0.08 },
      muffle: { drone: 900 },
      spots: [['world.drip', 7, [1, 1], [3, 16]], ['world.stonesFall', 1.5, [1, 1], [10, 35]], ['world.distantGrowl', 1, [1, 1], [30, 90]],
        ['world.caveIn', 0.25, [1, 1], [40, 90]]],
    },
    hazards: ['oscuridad', 'grietas (4B)', 'desniveles (4B)'],
    resources: ['piedra', 'minerales', 'cristales', 'metales', 'raros'],
    creatures: ['acechador', 'escupidor'],
    pois: ['construcción enterrada', 'entrada oculta', 'veta de cristal'],
    access: { from: ['r02.s07', 'r02.s08'], note: 'escalera de las Salas y pozo del Jardín' },
    danger: 4,
    dayNight: { creatures: { day: 1.0, night: 1.0 }, note: 'bajo tierra no hay día: igual de peligroso a cualquier hora' },
    budget: { perChunk: 180, particles: 50 },
    transitions: { pantano: 'el pozo gotea agua del pantano', fortaleza: 'escaleras talladas bajan de las salas' },
    dress: [
      { kind: 'stalactite', p: 0.08 },
      { kind: 'ceilRock', p: 0.05 },
      { kind: 'stalagmite', p: 0.05 },
      { kind: 'crystal', p: 0.025 },
      { kind: 'rubble', p: 0.06 },
      { kind: 'waterPlane', p: 1 },
      { kind: 'fallenColumn', p: 0.01 },
    ],
  },
  fortaleza: {
    id: 'fortaleza', name: 'Fortaleza', main: true,
    identity: 'Murallas almenadas de piedra oscura, rejillas de vigilancia, estandartes podridos y braseros que aún humean. Poder y peligro: alguien defendía esto.',
    palette: ['#2a2a2c', '#4a4c50', '#6e6a64', '#5a3a22', '#ff8a3a'],
    tiles: [TILE.FORTALEZA],
    geometry: ['almenas', 'rejillas', 'braseros', 'estandartes', 'armeros', 'restos de armaduras'],
    vegetation: { wallFloraMul: 0.35 },
    light: { day: { sun: 0.95, hemi: 0.9, tint: [0.96, 0.97, 1.0] }, night: { sun: 0.8, hemi: 0.85, tint: [1.05, 0.95, 0.85] } },
    fog: { day: 1.05, night: 1.2, tint: [0.98, 0.98, 1.0] },
    particles: { day: { kind: 'ash', n: 50 }, night: { kind: 'embers', n: 70 } },
    audio: {
      reverb: 'corridor',
      day: { gusts: 0.12, wind: 0.13 },
      night: { gusts: 0.16, wind: 0.12, beasts: 0.3, rumble: 0.06 },
      spots: [['world.distantMetal', 3, [1, 1], [30, 120]], ['world.chains', 2, [0.8, 1.2], [15, 60]], ['world.mechanism', 1.5, [0.7, 1], [20, 70]],
        ['nature.crow', 2, [1, 0.1], [25, 80]], ['world.distantGrowl', 1.5, [0.3, 1.4], [50, 160]], ['world.stonesFall', 1, [1, 1], [15, 50]]],
    },
    hazards: ['pasillos defensivos', 'mecanismos (4B)'],
    resources: ['componentes metálicos', 'restos de equipo', 'materiales reforzados'],
    creatures: ['bruto', 'comun', 'escupidor'],
    pois: ['cámara de vigilancia', 'sala del tesoro (4B)', 'puerta reforzada', 'sala del guardián (M8)'],
    access: { from: ['r02.s02', 'r02.s05'], note: 'la Reja oxidada exige nivel 4' },
    danger: 4,
    dayNight: { creatures: { day: 1.0, night: 1.25 }, note: 'de noche los braseros son la única luz' },
    budget: { perChunk: 200, particles: 70, braziers: 4 },
    transitions: { bosque: 'la vegetación desaparece al acercarse a las murallas', ruinas: 'piedra trabajada más oscura', pantano: 'fosos inundados' },
    dress: [
      { kind: 'merlon', p: 1 },
      { kind: 'brazier', p: 0.06 },
      { kind: 'banner', p: 0.025 },
      { kind: 'grate', p: 0.015 },
      { kind: 'weaponRack', p: 0.012 },
      { kind: 'armorPile', p: 0.015 },
      { kind: 'rubble', p: 0.03 },
    ],
  },
  // ---- EXP-01B: pisos inferiores (no cuentan como biomas principales) ----
  hundido: {
    id: 'hundido', name: 'El Bosque Hundido', under: true,
    identity: 'Un bosque entero bajo la piedra: troncos que suben hasta el techo, raíces colgantes, hongos que dan la única luz verde y una claridad pálida que nadie sabe de dónde llega. Húmedo, vivo y vigilado.',
    palette: ['#13201a', '#2a3d2a', '#4f6b3e', '#4fe8c8', '#9fe86a'],
    tiles: [TILE.HUNDIDO],
    geometry: ['troncos hasta el techo', 'raíces colgantes', 'claros', 'sendas entre raíces', 'hongos luminosos'],
    vegetation: { wallFloraMul: 1.5, extraMix: [['Fern_1', 3], ['Mushroom_Common', 3], ['Plant_1', 1]] },
    // bajo tierra no hay sol: la luz ambiente es la de los hongos (verde azulada)
    // EXP-01C §5/§10: luz de hongos 1,05 → 2,0. Con la linterna encendida no hay adaptación
    // a la oscuridad y el suelo quedaba casi negro: la oscuridad escondía el escenario
    light: { day: { sun: 0, hemi: 2.0, tint: [1.12, 1.42, 0.98] }, night: { sun: 0, hemi: 2.0, tint: [1.12, 1.42, 0.98] } },
    fog: { day: 1.0, night: 1.0, tint: [0.92, 1.04, 1.0] },
    particles: { day: { kind: 'spores', n: 90 }, night: { kind: 'spores', n: 90 } },
    water: { puddles: 0.0 },
    audio: {
      reverb: 'tunnel',
      day: { drips: 0.32, water: 0.1, crickets: 0.2, beasts: 0.18, rumble: 0.04, wind: 0.03 },
      night: { drips: 0.32, water: 0.1, crickets: 0.2, beasts: 0.18, rumble: 0.04, wind: 0.03 },
      rate: { crickets: 0.8 },
      muffle: { wind: 1200 },
      spots: [['world.treeCreak', 4, [1, 1], [10, 45]], ['world.vines', 3, [1, 1], [4, 18]], ['nature.insect', 3, [1, 1], [3, 12]],
        ['world.drip', 3, [1, 1], [4, 16]], ['nature.frog', 1, [1, 1], [8, 30]], ['world.distantGrowl', 1.5, [1, 1], [35, 120]],
        ['world.distantUnknown', 0.5, [1, 1], [40, 120]]],
    },
    hazards: ['oscuridad', 'raíces', 'depredadores'],
    resources: ['madera', 'fibras', 'hongos', 'resina'],
    creatures: ['acechador', 'comun'],
    pois: ['claro', 'refugio', 'el Árbol Bajo la Piedra', 'restos de la Vigilia'],
    access: { from: ['r03.s06', 'r03.s05'], note: 'la Bajada de las Raíces y el Pozo del Distrito' },
    danger: 5,
    dayNight: { creatures: { day: 1.0, night: 1.0 }, note: 'bajo la piedra no hay día: el peligro no descansa' },
    budget: { perChunk: 220, particles: 90 },
    transitions: { cruel: 'los hongos se apagan y vuelve el zumbido', cavernas: 'las raíces desaparecen y queda la roca' },
    // se viste como el bosque (mismas reglas y mismo azar: los obstáculos del
    // piso 2 no cambian y las partidas lo encuentran igual) y añade lo suyo
    // con azar aparte: hongos luminosos, raíces colgantes y más helecho
    dressAs: 'bosque',
    dressExtra: [
      { kind: 'glowcap', p: 0.04 },
      { kind: 'hangRoots', p: 0.05 },
      { kind: 'roots', p: 0.04 },
      { kind: 'fern', p: 0.03 },
      { kind: 'leaves', p: 0.03 },
    ],
  },
  // ---- biomas heredados (Región 1 y la M3; sin vestido nuevo) ----
  pradera: { id: 'pradera', name: 'El Área', tiles: [TILE.PRADERA], legacy: true, danger: 0,
    audio: { reverb: 'open' }, transitions: {} },
  industrial: { id: 'industrial', name: 'Industrial', tiles: [TILE.INDUSTRIAL], legacy: true, danger: 2,
    audio: { reverb: 'corridor', day: { wind: 0.12, drone: 0.2, gusts: 0.04 }, night: { wind: 0.14, drone: 0.25, beasts: 0.35, gusts: 0.06 },
      spots: [['world.distantMetal', 2, [1, 1], [30, 120]], ['world.mechanism', 2, [1, 1], [15, 50]], ['world.chains', 1, [1, 1], [20, 70]], ['nature.insect', 1, [1, 1], [3, 10]], ['world.distantGrowl', 1.5, [0.3, 1.4], [40, 130]]] },
    particles: { day: { kind: 'dust', n: 40 }, night: { kind: 'dust', n: 30 } }, transitions: {} },
  cruel: { id: 'cruel', name: 'Túneles de CRUEL', tiles: [TILE.CRUEL], legacy: true, danger: 3, audio: { reverb: 'tunnel' }, transitions: {} },
};

/** Bioma de una casilla de material. */
export function biomeOfTile(t) { return BIOME_CATALOG[TILES[t]?.biome] || null; }

/** Ids de los cinco biomas principales. */
export const MAIN_BIOMES = Object.values(BIOME_CATALOG).filter((b) => b.main).map((b) => b.id);

/** Validación del catálogo (la usan tools/test-biomes.mjs y sectors.validateCatalog). */
export function validateBiomes() {
  const errs = [];
  TILES.forEach((t, i) => { if (t.id !== i) errs.push(`TILES[${i}] id ${t.id}`); if (!BIOME_CATALOG[t.biome]) errs.push(`casilla ${i}: bioma ${t.biome} desconocido`); });
  for (const b of Object.values(BIOME_CATALOG)) {
    for (const t of b.tiles || []) if (TILES[t]?.biome !== b.id) errs.push(`${b.id}: casilla ${t} pertenece a ${TILES[t]?.biome}`);
    for (const d of [...(b.dress || []), ...(b.dressExtra || [])]) if (!DRESS_KINDS[d.kind]) errs.push(`${b.id}: vestido desconocido ${d.kind}`);
    for (const d of b.dressExtra || []) if (DRESS_KINDS[d.kind]?.block) errs.push(`${b.id}: ${d.kind} choca y no puede ir en dressExtra`);
    if (b.dressAs && !BIOME_CATALOG[b.dressAs]?.dress) errs.push(`${b.id}: dressAs ${b.dressAs} sin vestido`);
    for (const d of b.dress || []) if (d.r1 && DRESS_KINDS[d.kind]?.block) errs.push(`${b.id}: ${d.kind} colisiona y no puede ir en la Región 1`);
    if (b.main) for (const k of ['identity', 'palette', 'light', 'fog', 'particles', 'audio', 'hazards', 'resources', 'creatures', 'pois', 'access', 'danger', 'dayNight', 'budget', 'transitions', 'dress'])
      if (b[k] === undefined) errs.push(`${b.id}: falta ${k}`);
  }
  if (MAIN_BIOMES.length !== 5) errs.push(`biomas principales: ${MAIN_BIOMES.length} (deben ser 5)`);
  return errs;
}
