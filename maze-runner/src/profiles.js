/* =========================================================
   Maze Runner — v20: perfiles gráficos.

   Cuatro perfiles fijos (BAJO, MEDIO, ALTO, ULTRA) y AUTOMÁTICO, que
   elige uno según el aparato y luego se adapta a los fps reales.

   Regla: un perfil sólo cambia coste visual (densidad de píxeles,
   sombras, vegetación decorativa, partículas). Nunca quita nada que
   importe para jugar: muros, puertas, criaturas, objetos, linterna,
   indicadores, niebla y luz son los mismos en todos.
   ========================================================= */

export const PROFILE_ORDER = ['bajo', 'medio', 'alto', 'ultra'];

export const PROFILES = {
  bajo: {
    label: 'Bajo',
    quality: 0.6,        // escala de píxeles y detalle de superficies (wallshade)
    dprMax: 1.5,         // tope de densidad de píxeles de la pantalla
    shadows: 0,          // tamaño del mapa de sombras (0 = sin sombras)
    flora: 0.4,          // densidad de plantas en los muros
    floraRange: 45,      // distancia (u) a la que existen
    nature: false,       // árboles/hierba de verdad en el Área (si no, procedurales)
    leafShadows: false,
    rain: 0.55,          // densidad visual de la lluvia (no cambia la lluvia del juego)
    farMul: 0.92,        // plano lejano (la niebla ya ha borrado lo que se recorta)
  },
  medio: {
    label: 'Medio', quality: 0.85, dprMax: 2, shadows: 1024, flora: 0.7, floraRange: 55,
    nature: 'auto', leafShadows: false, rain: 0.8, farMul: 1,
  },
  alto: {
    label: 'Alto', quality: 1, dprMax: 2, shadows: 2048, flora: 1, floraRange: 60,
    nature: 'auto', leafShadows: true, rain: 1, farMul: 1,
  },
  ultra: {
    label: 'Ultra', quality: 1, dprMax: 3, shadows: 4096, flora: 1, floraRange: 80,
    nature: true, leafShadows: true, rain: 1, farMul: 1.1,
  },
};

/** Valores antiguos del selector (0.6/0.85/1) → perfil. */
export function profileFromQuality(q) {
  q = Number(q);
  if (!(q > 0)) return 'alto';
  return q < 0.7 ? 'bajo' : q < 0.95 ? 'medio' : 'alto';
}

/**
 * Perfil inicial de AUTOMÁTICO. Estimación prudente por las capacidades que
 * declara el navegador: es sólo el punto de partida; la adaptación dinámica
 * baja la resolución (y, si no basta, el perfil) con los fps medidos.
 */
export function guessProfile(env = globalThis) {
  const nav = env.navigator || {};
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;                       // GB (Chrome); otros: undefined
  const mobile = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent || '') || (env.matchMedia?.('(pointer: coarse)').matches ?? false);
  if (mobile) {
    if (mem <= 2 || cores <= 4) return 'bajo';
    if (mem >= 8 && cores >= 8) return 'alto';
    return 'medio';
  }
  if (mem <= 2 || cores <= 2) return 'medio';
  return 'alto';
}

/** Perfil efectivo de un ajuste ('auto' | nombre). */
export function resolveProfile(name, env) {
  return PROFILES[name] ? name : guessProfile(env);
}
