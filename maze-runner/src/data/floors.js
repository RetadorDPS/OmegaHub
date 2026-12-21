/* =============================================================
   EXP-01B §6 — Catálogo de pisos (construcción vertical del mundo).

   Sólo datos: sin three.js ni DOM. Es la ÚNICA fuente de verdad de qué
   pisos existen, qué estado tienen y qué tiene que guardar cada uno.

   Estado (`status`):
     · 'jugable'       se genera, se juega y se guarda;
     · 'primera-zona'  se genera y se juega una zona representativa, pero
                       el piso no está terminado;
     · 'arquitectura'  sólo existe esta ficha: NO se genera todavía, no
                       aparece en el juego y NO debe presentarse como hecho.

   Correspondencia con el motor:
     · el motor tiene dos planos físicos (FL.SURFACE = 0, FL.UNDER = 1). El
       piso 1 vive en el plano 0 (y sus túneles de CRUEL en el 1); el piso 2
       comparte el plano 1, en sectores propios (`floorN: 2` en regions.js).
     · `plane` dice en qué plano físico se generará cada piso. Los pisos 3–6
       necesitarán planos nuevos (`plane: null` = por decidir en su misión):
       el formato de partida ya guarda `seen`/`bounds` por plano, de modo que
       añadir planos no invalida las partidas (los campos nuevos son opcionales).

   Lo que cada piso debe permitir (§6): descender, regresar, conexiones
   alternativas, atajos desbloqueables, progreso individual, objetos y
   acontecimientos persistentes, criaturas persistentes, zonas exploradas y
   estado ambiental independiente. `persist` enumera qué guarda la partida
   para cada piso (campos reales de save.js/expansion.js) y `ambient` su
   estado ambiental propio.
   ============================================================= */

/** Qué tiene que guardar cada piso (lo comparten todos). */
export const FLOOR_PERSIST = {
  explored: 'snapshot.seen[plano] + snapshot.bounds (minimapa por plano físico)',
  objects: 'snapshot.wx: chests, remains, mats y el estado de exploración (disc)',
  events: 'snapshot.wx: disc (descubrimientos de sectores), secrets, marks',
  creatures: 'snapshot.wx.kills[cid] (criaturas de la expansión por id estable; vuelven en FAUNA_REGEN días, el guardián nunca)',
  shortcuts: 'snapshot.wx.gates[id] (palancas, atajos de un solo lado, rejas)',
  refuges: 'snapshot.wx.ref (refugios vistos y reparados, EXP-01B §7)',
};

/**
 * Pisos. Campos:
 *   n, id, name, status, plane, regions (ids de regions.js), biome (clave de
 *   BIOME_CATALOG o null), tile (casilla de material o null), depth (u bajo
 *   la superficie, aproximada), ceil (altura típica del techo en u), theme,
 *   hazards, creatures, access (cómo se llega), exits (cómo se vuelve),
 *   shortcuts (atajos previstos), ambient (estado ambiental independiente),
 *   todo (lo que falta para pasar al estado siguiente).
 */
export const FLOORS = [
  {
    n: 1, id: 'piso1', name: 'El Laberinto', status: 'jugable', plane: 0,
    regions: ['r01', 'r02', 'r03'], biome: null, tile: null, depth: 0, ceil: null,
    theme: 'Laberinto original ampliado: arquitectura monumental, ruinas, corredores, secretos, expediciones humanas y territorios peligrosos.',
    hazards: ['Grievers', 'el Verdugo del Paso', 'trampas', 'derrumbes', 'noche'],
    creatures: ['Grievers', 'especies de la M6', 'el Verdugo'],
    access: ['el ascensor de El Área'],
    exits: ['la Huida (CRUEL)'],
    shortcuts: ['la Puerta de Hierro (palanca hacia las Murallas)', 'pasos secretos de la R3'],
    ambient: { dayNight: true, weather: true, note: 'ciclo de día y noche, lluvia y niebla por bioma' },
    todo: [],
  },
  {
    n: 2, id: 'piso2', name: 'El Bosque Hundido', status: 'primera-zona', plane: 1,
    regions: ['r04'], biome: 'hundido', tile: 10, depth: 30, ceil: 19,
    theme: 'Vegetación gigantesca, raíces, árboles subterráneos, depredadores, fauna, ríos y humedad.',
    hazards: ['oscuridad', 'raíces', 'depredadores'],
    creatures: ['acechadores', 'Grievers comunes', 'fauna del piso (EXP-02)'],
    access: ['la Bajada de las Raíces (r03.s06)', 'el Pozo del Distrito (r03.s05)'],
    exits: ['las mismas dos bocas, de subida'],
    shortcuts: ['(previsto) escala de raíces que sólo se suelta desde abajo'],
    ambient: { dayNight: false, weather: false, note: 'sin día ni noche: luz de hongos, esporas, goteo y bosque (bioma «hundido»)' },
    todo: ['ríos y agua corriente', 'fauna propia (EXP-02)', 'más claros y sectores', 'atajo de subida', 'medición en un móvil físico'],
  },
  {
    n: 3, id: 'piso3', name: 'Las Cisternas Abisales', status: 'arquitectura', plane: null,
    regions: [], biome: null, tile: null, depth: 70, ceil: 24,
    theme: 'Ruinas inundadas, mecanismos antiguos, puentes, agua profunda y criaturas acuáticas.',
    hazards: ['agua profunda', 'corrientes', 'compuertas', 'puentes que ceden'],
    creatures: ['criaturas acuáticas (por diseñar)'],
    access: ['(previsto) desagüe del Bosque Hundido'],
    exits: ['(previsto) escalas de mantenimiento'],
    shortcuts: ['(previsto) compuertas que drenan salas'],
    ambient: { dayNight: false, weather: false, water: 'nivel del agua por sala', note: 'humedad, eco largo, goteo' },
    todo: ['generador', 'agua navegable', 'mecanismos', 'criaturas', 'materiales', 'sonido', 'pruebas'],
  },
  {
    n: 4, id: 'piso4', name: 'El Glaciar Hueco', status: 'arquitectura', plane: null,
    regions: [], biome: null, tile: null, depth: 120, ceil: 30,
    theme: 'Cavernas congeladas, temperaturas extremas, tormentas localizadas, estructuras de hielo y criaturas adaptadas.',
    hazards: ['frío (temperatura)', 'hielo resbaladizo', 'tormentas localizadas', 'grietas'],
    creatures: ['criaturas adaptadas al frío (por diseñar)'],
    access: ['(previsto) desde las Cisternas'],
    exits: ['(previsto)'],
    shortcuts: ['(previsto) puentes de hielo'],
    ambient: { dayNight: false, weather: 'tormentas por zona', temperature: true, note: 'viento helado, crujidos de hielo' },
    todo: ['generador', 'temperatura', 'superficies de hielo', 'tormentas', 'criaturas', 'materiales', 'sonido', 'pruebas'],
  },
  {
    n: 5, id: 'piso5', name: 'La Fundición Olvidada', status: 'arquitectura', plane: null,
    regions: [], biome: null, tile: null, depth: 170, ceil: 28,
    theme: 'Antiguas estructuras industriales, hornos, calor extremo, lava, mecanismos y criaturas especiales.',
    hazards: ['calor (temperatura)', 'lava', 'mecanismos', 'vapor'],
    creatures: ['criaturas especiales (por diseñar)'],
    access: ['(previsto) desde el Glaciar'],
    exits: ['(previsto)'],
    shortcuts: ['(previsto) montacargas reparables'],
    ambient: { dayNight: false, weather: false, temperature: true, note: 'calor, brasas, maquinaria lejana' },
    todo: ['generador', 'lava', 'temperatura', 'mecanismos', 'criaturas', 'materiales', 'sonido', 'pruebas'],
  },
  {
    n: 6, id: 'piso6', name: 'La Necrópolis Subterránea', status: 'arquitectura', plane: null,
    regions: [], biome: null, tile: null, depth: 220, ceil: 22,
    theme: 'Tumbas monumentales, criptas, arquitectura funeraria, oscuridad, secretos y criaturas desconocidas.',
    hazards: ['oscuridad total', 'criptas selladas', 'trampas funerarias'],
    creatures: ['criaturas desconocidas (por diseñar)'],
    access: ['(previsto) desde la Fundición'],
    exits: ['(previsto)'],
    shortcuts: ['(previsto) pasadizos entre criptas'],
    ambient: { dayNight: false, weather: false, note: 'silencio, oscuridad, el farol es imprescindible' },
    todo: ['generador', 'criptas', 'oscuridad', 'criaturas', 'materiales', 'sonido', 'pruebas'],
  },
];

export const FLOOR_BY_N = new Map(FLOORS.map((f) => [f.n, f]));

/** Pisos que el juego genera hoy (jugables o con una primera zona). */
export const GENERATED_FLOORS = FLOORS.filter((f) => f.status !== 'arquitectura');

/** Validación (la usa tools/test-floors.mjs). */
export function validateFloors(REGIONS = null) {
  const errs = [];
  const ST = new Set(['jugable', 'primera-zona', 'arquitectura']);
  FLOORS.forEach((f, i) => {
    if (f.n !== i + 1) errs.push(`piso ${f.n}: fuera de orden`);
    if (!ST.has(f.status)) errs.push(`piso ${f.n}: estado ${f.status}`);
    if (f.status === 'arquitectura' && (f.plane != null || f.regions.length)) errs.push(`piso ${f.n}: sólo arquitectura pero tiene plano o regiones`);
    if (f.status !== 'arquitectura' && !f.regions.length) errs.push(`piso ${f.n}: se genera pero no tiene regiones`);
    if (f.status !== 'jugable' && !f.todo.length) errs.push(`piso ${f.n}: no está terminado y no dice qué falta`);
    if (REGIONS) for (const r of f.regions) if (!REGIONS[r]) errs.push(`piso ${f.n}: región ${r} desconocida`);
  });
  if (FLOORS.length !== 6) errs.push(`hay ${FLOORS.length} pisos (deben ser 6)`);
  return errs;
}
