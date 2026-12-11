/* =============================================================
   Maze Runner — Catálogo de fuentes de luz (M6A, complemento)

   Una sola descripción de datos para todo lo que alumbra: la linterna
   (haz direccional), el farol de cintura (luz de área) y, más adelante,
   faroles mejorados, antorchas, cristales, bengalas y flechas luminosas.

   · La 6B (fabricación y mejoras) solo tiene que añadir entradas aquí y
     ponerlas en el equipo; el resto (pila de luces, brillo del objeto,
     consumo, guardado) ya lo resuelve el sistema.
   · La 6C (reacción de las criaturas a la luz) puede leer `fear` y el
     radio efectivo con `lightReach()`.

   Campos:
     kind       'area' (alrededor, multidireccional) | 'spot' (haz)
     mount      dónde se lleva: 'hip' (cintura, manos libres) | 'chest' |
                'hand' (ocupa una mano) | 'world' (se deja o se lanza)
     color      color de la luz (cálido = farol, frío = cristal…)
     intensity  intensidad de la luz dinámica (unidades de three.js)
     range      alcance en metros (la luz se apaga suave hasta ahí)
     decay      caída con la distancia (bajo = transición más amplia)
     flicker    parpadeo de llama (0 = estable)
     fuel       qué gasta: 'battery' | 'oil' | 'none' (lo nuevo lo define la 6B)
     drain      gasto por segundo (superficie); bajo tierra ×underMul
     duration   segundos de vida (bengalas, flechas); null = mientras haya combustible
     fear       0..1, cuánto incomoda a las criaturas sensibles (6C)
     glow       color del brillo del objeto (material emisivo)
     available  false = definida pero aún no se puede conseguir (6B)
   ============================================================= */

export const LIGHT_DEFS = {
  linterna: {
    name: 'Linterna', icon: '🔦', kind: 'spot', mount: 'chest',
    color: 0xfff0cf, intensity: 62, range: 34, decay: 1.0, flicker: 0,
    fuel: 'battery', drain: 0.85, underMul: 1.75, duration: null, fear: 0.2, glow: 0xfff6e0,
    available: true,
  },
  farol: {
    name: 'Farol de cintura', icon: '🏮', kind: 'area', mount: 'hip',
    color: 0xffb468, intensity: 9, range: 9, decay: 1.35, flicker: 0.05,
    fuel: 'battery', drain: 0.32, underMul: 1.5, duration: null, fear: 0.35, glow: 0xffa64a,
    available: true,
  },
  // ---- M6B-2: fabricables (recetas en src/data/recipes.js) ----
  farol_reforzado: {
    name: 'Farol reforzado', icon: '🏮', kind: 'area', mount: 'hip',
    color: 0xffc27e, intensity: 11, range: 12, decay: 1.3, flicker: 0.03,
    fuel: 'battery', drain: 0.3, underMul: 1.4, duration: null, fear: 0.45, glow: 0xffb45a,
    available: true,   // M6B-2: se fabrica (src/data/recipes.js)
  },
  antorcha: {
    name: 'Antorcha', icon: '🔥', kind: 'area', mount: 'hand',
    color: 0xff9440, intensity: 10, range: 10, decay: 1.4, flicker: 0.18,
    fuel: 'none', drain: 0, underMul: 1, duration: 240, fear: 0.7, glow: 0xff7a26,
    available: true,   // M6B-2: se fabrica (src/data/recipes.js)
  },
  cristal: {
    name: 'Cristal luminoso', icon: '💠', kind: 'area', mount: 'hip',
    color: 0x9fd8ff, intensity: 5, range: 7, decay: 1.6, flicker: 0,
    fuel: 'none', drain: 0, underMul: 1, duration: null, fear: 0.1, glow: 0x8fd0ff,
    available: true,   // M6B-2: se fabrica (src/data/recipes.js)
  },
  bengala: {
    name: 'Bengala', icon: '🎇', kind: 'area', mount: 'world',
    color: 0xffac55, intensity: 14, range: 14, decay: 1.6, flicker: 0.12,
    fuel: 'none', drain: 0, underMul: 1, duration: 20, fear: 0.8, glow: 0xff8a3a,
    available: false,   // las bengalas de siempre siguen en su sistema; aquí, su ficha común
  },
  flecha_luminosa: {
    name: 'Flecha luminosa', icon: '➶', kind: 'area', mount: 'world',
    color: 0xd8f0a0, intensity: 6, range: 8, decay: 1.5, flicker: 0.04,
    fuel: 'none', drain: 0, underMul: 1, duration: 45, fear: 0.4, glow: 0xc8f080,
    available: true,   // M6B-2: se fabrica (src/data/recipes.js)
  },
};

/** Alcance del farol elegido en Opciones (corto / normal / amplio). */
export const LAMP_RANGE = { min: 0.7, max: 1.35 };

/** Prioridad al repartir las pocas luces dinámicas que hay: el jugador
    siempre tiene la suya; después lo más cercano a la cámara. */
export const LIGHT_PRIORITY = { player: 100, mate: 40, world: 30 };

/** Luces dinámicas extra (además de la del jugador) para compañeros y
    objetos luminosos. El grupo es FIJO en todos los perfiles: en three.js
    cambiar cuántas luces hay recompila todos los sombreadores, y la calidad
    automática cambia de perfil sola al empezar (alto → medio → bajo), lo que
    daba tirones de ~2 s. El perfil sólo decide cuántas se USAN; las que no
    caben se ven igual (el objeto brilla y deja un halo en el suelo). */
export const LIGHT_POOL = 1;
export const LIGHT_BUDGET = { bajo: 0, medio: 1, alto: 1, ultra: 1 };

export function lightDef(id) { return LIGHT_DEFS[id] || null; }

/** Radio efectivo de una fuente (para la 6C: criaturas que huyen de la luz). */
export function lightReach(id, rangeMul = 1) {
  const d = LIGHT_DEFS[id];
  return d ? d.range * rangeMul : 0;
}
