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
    floraLite: true,     // M4A: piezas pequeñas ligeras en los muros (ver wallflora3d LITE)
    floraNear: 14,       // M4A: hierba, trébol, setas y guijarros de los muros sólo hasta aquí (26 en alto)
    floraRange: 45,      // distancia (u) a la que existen
    nature: false,       // árboles/hierba de verdad en el Área (si no, procedurales)
    leafShadows: false,
    rain: 0.55,          // densidad visual de la lluvia (no cambia la lluvia del juego)
    farMul: 0.92,        // plano lejano (la niebla ya ha borrado lo que se recorta)
    // M3: carga dinámica de las Ruinas Exteriores (src/stream3d.js)
    streamMs: 2, streamNear: 96,         // ms por fotograma para construir bloques nuevos
    streamMargin: 24,    // u de margen sobre el plano lejano antes de construir
    streamMax: 70,       // bloques (48×48 u) como máximo en memoria
    // M4A: vestido de los biomas (src/biome3d.js)
    bioDress: 0.45,      // densidad de lo pequeño (hojas, cascotes, juncos…); lo que choca, siempre
    bioRange: 64,        // alcance (u) de lo grande: árboles, columnas, arcos, almenas
    bioNear: 20,         // alcance de lo pequeño
    bioTreeNear: 22,     // más allá, árbol sencillo (tronco y copa en planos) en vez del del paquete
    bioParticles: 0.5,   // partículas del bioma (polen, luciérnagas, ceniza…) respecto al catálogo
  },
  medio: {
    label: 'Medio', quality: 0.85, dprMax: 2, shadows: 1024, flora: 0.7, floraRange: 55, floraNear: 20, floraLite: true,
    nature: 'auto', leafShadows: false, rain: 0.8, farMul: 1,
    streamMs: 3, streamNear: 120, streamMargin: 32, streamMax: 110,
    bioDress: 0.8, bioRange: 80, bioNear: 32, bioTreeNear: 32, bioParticles: 0.8,
  },
  alto: {
    label: 'Alto', quality: 1, dprMax: 2, shadows: 2048, flora: 1, floraRange: 60,
    nature: 'auto', leafShadows: true, rain: 1, farMul: 1,
    streamMs: 4, streamNear: 144, streamMargin: 40, streamMax: 160,
    bioDress: 1, bioRange: 96, bioNear: 40, bioParticles: 1,
  },
  ultra: {
    label: 'Ultra', quality: 1, dprMax: 3, shadows: 4096, flora: 1, floraRange: 80,
    nature: true, leafShadows: true, rain: 1, farMul: 1.1,
    streamMs: 5, streamNear: 168, streamMargin: 48, streamMax: 220,
    bioDress: 1, bioRange: 128, bioNear: 52, bioParticles: 1.25,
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
let _gpu;
/** Nombre de la GPU (WEBGL_debug_renderer_info), con una sonda de un solo uso. */
export function gpuName(env = globalThis) {
  if (_gpu !== undefined) return _gpu;
  _gpu = '';
  try {
    const cv = env.document?.createElement('canvas');
    const gl = cv && (cv.getContext('webgl') || cv.getContext('experimental-webgl'));
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      _gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch (e) { /* sin WebGL: se decide por memoria y núcleos */ }
  return _gpu;
}

/**
 * M4.3: en Android la memoria (tope 8 GB) y los núcleos (8 en casi todos) no
 * separan un gama media de un gama alta; la GPU sí. Devuelve 'bajo' | 'medio'
 * | 'alto', o null si no se reconoce.
 *   Adreno 6xx bajos / 5xx, Mali-G5x/G6x, PowerVR → bajo (Redmi Note 11 Pro: Mali-G57 / Adreno 619)
 *   Adreno 640–729, Mali-G7x, Mali-G6xx, Xclipse       → medio
 *   Adreno 730+, Mali-G710+, Immortalis               → alto (Poco F7 Pro: Adreno 750)
 */
export function mobileGpuTier(name) {
  const s = String(name || '');
  let m = s.match(/Adreno[^0-9]*(\d{3})/i);
  if (m) { const n = +m[1]; return n >= 730 ? 'alto' : n >= 640 ? 'medio' : 'bajo'; }
  if (/Immortalis/i.test(s)) return 'alto';
  m = s.match(/Mali-G(\d+)/i);
  if (m) {
    const n = +m[1];
    if (n >= 100) return n >= 710 ? 'alto' : 'medio';    // G610, G710, G715…
    return n >= 70 ? 'medio' : 'bajo';                   // G57, G68 → bajo; G76/G77/G78 → medio
  }
  if (/PowerVR|Mali-T|Mali-4/i.test(s)) return 'bajo';
  if (/Xclipse/i.test(s)) return 'medio';
  return null;
}

export function guessProfile(env = globalThis) {
  const nav = env.navigator || {};
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;                       // GB (Chrome); otros: undefined
  const mobile = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent || '') || (env.matchMedia?.('(pointer: coarse)').matches ?? false);
  if (mobile) {
    if (mem <= 2 || cores <= 4) return 'bajo';
    const tier = /Android/i.test(nav.userAgent || '') ? mobileGpuTier(gpuName(env)) : null;
    if (tier) return tier;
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

/* EXP-01C §15: perfil «Personalizado». Parte de un perfil base y cambia sólo lo que
   el jugador ajusta; se guarda en los ajustes (gfxC) y se rehace al cargarlos. */
export const CUSTOM_DEFAULT = { base: 'alto', res: 1, tex: '1k', pbr: true, noTile: true, shadows: 2048, far: 1, veg: 1, part: 1, clouds: true };
export function buildCustomProfile(c = {}, surfLevels = null) {
  const o = { ...CUSTOM_DEFAULT, ...c };
  const B = PROFILES[o.base] || PROFILES.alto;
  const k = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  const veg = k(o.veg, 0.3, 1.3), part = k(o.part, 0, 1.5);
  PROFILES.custom = {
    ...B, label: 'Personalizado', baseName: PROFILES[o.base] ? o.base : 'alto',
    quality: k(o.res, 0.5, 1),
    shadows: [0, 1024, 2048, 4096].includes(+o.shadows) ? +o.shadows : B.shadows,
    farMul: k(o.far, 0.7, 1.3),
    flora: (B.flora ?? 1) * veg, floraRange: Math.round((B.floraRange ?? 60) * Math.min(1.2, veg)),
    bioDress: Math.min(1, (B.bioDress ?? 1) * veg), bioRange: Math.round((B.bioRange ?? 96) * Math.min(1.3, veg)),
    bioParticles: (B.bioParticles ?? 1) * part, rain: Math.min(1, (B.rain ?? 1) * Math.max(0.4, part)),
    nature: veg >= 1 ? B.nature : veg >= 0.6 ? 'auto' : false, leafShadows: veg >= 1 && !!o.shadows,
    clouds: o.clouds !== false,
  };
  if (surfLevels) {
    const tex = ['512', '1k', '2k'].includes(o.tex) ? o.tex : '1k';
    surfLevels.custom = { res: tex, std: !!o.pbr, noTile: !!o.noTile, ntGrad: o.base === 'ultra', arm: !!o.pbr, budget: { 512: 96, '1k': 240, '2k': 480 }[tex] };
  }
  return PROFILES.custom;
}
