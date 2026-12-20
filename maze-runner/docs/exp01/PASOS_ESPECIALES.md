# EXP-01 · §5 · Pasos especiales: nota de coordinación

Para el otro Claude, que se ocupa de las animaciones, y para quien continúe el juego.

## Qué hay

- **Catálogo:** `src/data/passages.js`. Para cada tipo de paso guarda:
  - la holgura mínima, `minW` × `minH` en u (1 u = 1 m);
  - la postura, la velocidad y el perfil de cámara (`cam.dist`, `cam.height`, `cam.fov` y `cam.side`);
  - el **nombre de la animación** que se necesita (`anim`).
- **Regla común:** un paso especial es siempre una abertura real de la rejilla, del parkour o de un portón. Nunca se atraviesa un muro sólido.
  - Colisión: `world.circleBlocked`.
  - Cámara: `camvol.sphereSolid`.
  - Ninguna de las dos se relaja con la postura. Solo cambia el radio o la altura del cuerpo, que están en `BODY`.

| Tipo | Postura | Holgura mín. | Estado | Animación pedida |
|---|---|---|---|---|
| agacharse | crouch | 0,95 × 1,35 | **jugable** (agachado manual y automático bajo las losas `PK.CRAWL`; la cámara baja con `crouchK`) | `crouch_walk` (ya existe) |
| arrastrarse | crawl | 0,95 × 0,80 | preparado | `crawl_forward` |
| lateral | side | 0,60 × 1,85 | preparado | `side_shuffle` |
| sinMochila | side | 0,50 × 1,85 | preparado (la mochila se deja y se recoge sin perder nada) | `pack_off_side_shuffle` |
| empujar | push | 1,00 × 1,85 | **parcial**: los portones ocultos (4B y espacios interiores) se abren examinando el muro; falta el gesto | `push_heavy` |
| brecha | crouch | 0,80 × 1,30 | preparado | `climb_through_low` |

## Qué se pide al otro Claude (animaciones)

1. Hacer los clips con esos nombres sobre el esqueleto actual (UAL y Quaternius).
   - Que sean bucles en el sitio, salvo `push_heavy`, que es de un solo uso (unos 1,2 s).
   - Que no desplacen la raíz: el desplazamiento lo pone el juego, a `speed` × la velocidad de andar.
2. Respetar las alturas de `BODY`:
   - agachado, 1,3 m;
   - tumbado, 0,75 m;
   - de lado, radio 0,28 m (0,36 m con mochila).
3. Cuando estén, avisar por el punto de reanudación. Quien integre:
   - conecta la postura en `player.js` (hoy solo existe `crouch`);
   - pone el perfil de cámara del catálogo en `render3d._updateCamera`;
   - añade los pasos al generador (las rendijas y gateras se tallan como los espacios interiores de `src/hollows.js`, con su holgura exacta).

## Qué NO se ha hecho (dicho claramente)

- No hay todavía rendijas ni gateras talladas en el laberinto: sin las animaciones, el corredor las cruzaría «deslizándose» de pie.
- No se ha inventado ninguna animación.
