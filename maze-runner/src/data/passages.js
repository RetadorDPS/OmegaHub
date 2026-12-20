/* EXP-01 · §5 · Pasos especiales (catálogo y reglas comunes).

   Un paso especial es una abertura REAL de la rejilla o del parkour (nunca un
   muro que se atraviesa): un hueco estrecho, una losa baja, un portón que se
   empuja, una brecha en un muro roto. Este catálogo dice, para cada tipo,
   qué holgura física tiene, en qué postura se cruza, a qué velocidad, cómo se
   coloca la cámara y qué animación necesita (las animaciones las hace el otro
   Claude: ver docs/exp01/PASOS_ESPECIALES.md).

   Estado (diciembre de 2026):
     · agacharse   → JUGABLE: player.crouch + agachado automático bajo las
                     losas PK.CRAWL (parkour.js); la cámara baja (crouchK).
     · arrastrarse → preparado: holgura y cámara definidas; falta animación.
     · lateral     → preparado: holgura y cámara definidas; falta animación.
     · sinMochila  → preparado: holgura definida; falta animación y la regla
                     de dejar/recoger la mochila (no se pierde nada).
     · empujar     → JUGABLE en parte: los portones ocultos de la 4B y de los
                     espacios interiores se abren examinando el muro; falta la
                     animación de empujar.
     · brecha      → preparado: abertura rota en un muro; falta animación.

   Sin three.js ni DOM. */

/** Alturas y anchos de referencia del corredor (u = metros). */
export const BODY = { standH: 1.8, crouchH: 1.3, crawlH: 0.75, radius: 0.45, sideRadius: 0.28, packRadius: 0.36 };

export const PASSAGES = {
  agacharse: {
    name: 'Paso bajo', posture: 'crouch', minH: 1.35, minW: 0.95, speed: 0.55,
    cam: { dist: 0.88, height: -0.45, fov: 0 }, anim: 'crouch_walk', status: 'jugable',
    hint: 'Agáchate para pasar por debajo.',
  },
  arrastrarse: {
    name: 'Gatera', posture: 'crawl', minH: 0.8, minW: 0.95, speed: 0.3,
    cam: { dist: 0.7, height: -0.95, fov: 4 }, anim: 'crawl_forward', status: 'preparado',
    hint: 'Túmbate y arrástrate.',
  },
  lateral: {
    name: 'Rendija', posture: 'side', minH: 1.85, minW: 0.6, speed: 0.35,
    cam: { dist: 0.75, height: -0.1, fov: 6, side: 0.6 }, anim: 'side_shuffle', status: 'preparado',
    hint: 'Ponte de lado para pasar.',
  },
  sinMochila: {
    name: 'Rendija estrecha', posture: 'side', minH: 1.85, minW: 0.5, speed: 0.25, dropPack: true,
    cam: { dist: 0.7, height: -0.1, fov: 6, side: 0.6 }, anim: 'pack_off_side_shuffle', status: 'preparado',
    hint: 'Quítate la mochila para caber.',
  },
  empujar: {
    name: 'Muro que cede', posture: 'push', minH: 1.85, minW: 1.0, speed: 0.4,
    cam: { dist: 0.9, height: 0, fov: 0 }, anim: 'push_heavy', status: 'parcial',
    hint: 'Empuja la piedra.',
  },
  brecha: {
    name: 'Brecha', posture: 'crouch', minH: 1.3, minW: 0.8, speed: 0.45,
    cam: { dist: 0.8, height: -0.35, fov: 2 }, anim: 'climb_through_low', status: 'preparado',
    hint: 'Pasa por la brecha del muro.',
  },
};

/** Postura más cómoda que cabe en una abertura de ancho w y alto h (u), o null si no cabe nadie. */
export function postureFor(w, h) {
  if (h >= BODY.standH + 0.05 && w >= BODY.radius * 2 + 0.05) return 'stand';
  if (h >= PASSAGES.agacharse.minH && w >= PASSAGES.agacharse.minW) return 'agacharse';
  if (h >= PASSAGES.lateral.minH && w >= PASSAGES.lateral.minW) return 'lateral';
  if (h >= PASSAGES.sinMochila.minH && w >= PASSAGES.sinMochila.minW) return 'sinMochila';
  if (h >= PASSAGES.arrastrarse.minH && w >= PASSAGES.arrastrarse.minW) return 'arrastrarse';
  return null;
}

/** ¿Cabe la postura del tipo `kind` por esta abertura? (la regla común: nunca se pasa por menos hueco del que hay) */
export function fits(kind, w, h) {
  const P = PASSAGES[kind];
  return !!P && w >= P.minW && h >= P.minH;
}
