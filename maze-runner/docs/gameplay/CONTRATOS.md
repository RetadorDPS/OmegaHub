# Contratos para la Misión 3 (director de experiencia, perfiles, accesibilidad)

Lo que la Misión 3 puede leer o ajustar sin tocar la lógica interna.
Complementa `docs/audio/CONTRATOS.md` (eventos de audio y música).

## Estado de las criaturas (lectura)

`game.grievers[i]`:

| Campo | Tipo | Significado |
|---|---|---|
| `state` | 0-5 | `AI` de `src/ai/perception.js`: PATROL 0, CHASE 1, SEARCH 2, ALERT 3, INVESTIGATE 4, RETURN 5 |
| `aware` | 0..1 | Conciencia de la presencia del jugador |
| `lastX/lastY` | u | Última pista que tiene (no la posición real) |
| `invX/invY` | u | Punto que investiga (estado 4) |
| `active`, `dormant`, `dead`, `variant`, `atk` | — | Como en v19.0 |

Eventos ya emitidos (Misión 1): `creature.state {g, from, to}` cada vez que
cambia `state` (incluye 3, 4, 5), `creature.vocal`, `creature.attack`.

Sugerencia para el director: tensión = máx(persecuciones cercanas,
alertas/investigaciones a < 40 u × 0,5). `audio._music` ya cuenta ALERT e
INVESTIGATE como «búsqueda».

## Ruido (escritura)

`game.noise.add(x, y, r, type, world=false)` — añade un ruido puntual
(dura 0,5 s). `world: true` = la criatura va AL PUNTO del ruido (señuelos).
Los eventos `combat.swing/hit/block/kill`, `bow.release`, `player.land`,
`player.dodge`, `player.hurt` y `arrow.impact` ya generan ruido solos.

## Navegación (lectura/escritura)

- `game.nav.find(floor, x0, y0, x1, y1, {force, maxNodes})` → puntos o null.
- `game.nav.pathLen(...)` → longitud de camino (u) o Infinity.
- `game.nav.invalidate()` — llamar si se cambia la rejilla sin pasar por
  `world.version` (p. ej. un evento nuevo que abra un muro).
- `game.nav.stats` — `{searches, expanded, failed, deferred}` (para el
  panel de rendimiento).
- Constante `NAV_BUDGET` (6 búsquedas/fotograma) en `src/ai/nav.js`: un
  perfil BAJO puede bajarla a 3.

## LOD de IA (para perfiles BAJO/MEDIO/ALTO/ULTRA)

En `game.js` (bucle de criaturas): distancia 60 u y 1 de cada 3 fotogramas.
Para perfiles se recomienda exponer `game.aiLod = {dist, every}` (BAJO
45/4, MEDIO 60/3, ALTO 80/2, ULTRA 140/1). No altera el comportamiento,
sólo cuántas veces se piensa (el tiempo se acumula, máx. 0,12 s).

## Jugador

- `player.vx/vy` (u/s), `player.speedNow` (velocidad real), `player.gaitPhi`.
- `ACCEL_RATE`/`DECEL_RATE` exportados en `src/player.js`. Una opción de
  accesibilidad «movimiento inmediato» puede subirlos (p. ej. 40).

## Cámara

- `renderer.camDistMul` (0,75-1,3), ajuste `camDist` en `Store.getSettings()`.
- `renderer._camHits(floor, ox, oy, oz, far, side)` — distancia libre de 3
  rayos (reutilizable para otras cámaras).

## Vibración y accesibilidad

- `game.haptics.enabled` (ajuste `haptics`), `game.haptics.buzz(kind)` con
  los tipos de `HAPTIC` en `src/haptics.js`.
- Todo lo que vibra tiene también aviso visual (sangre en pantalla,
  destello, mensaje) y sonoro; con `soundCues` (Misión 1) los sonidos
  importantes se ven en pantalla.

## Campamento

- `camp.vendors[i].rt = {st: 'work'|'break'|'return', t, kind}`.
- Regla que debe conservarse: si el jugador está a < 11 u del puesto, el
  vendedor vuelve a atender (no bloquear el comercio).

## v20 (Misión 3): estado

La Misión 3 ya consume estos contratos: el director de experiencia
(`src/director.js`) lee `state/aware` de las criaturas y es ahora el único
que decide la música (audio.js dejó de llevar sus propios temporizadores).
Arquitectura, salidas del director, oclusión, perfiles gráficos y contratos
para añadir criaturas, sectores y sonidos: `docs/experiencia/README.md`.

## v21: Acantilado, secuencia, compañero y asedio

- **Mapa**: `T.VOID = 7` (vacío del Acantilado). `world.circleBlocked(floor, x, y, r, voidFree)`
  trata el vacío como muro salvo con `voidFree = true` (correr/trotar). `world.cliff =
  {x0, x1, y0, y1, edge, top, hole, panel: {x, y, face}}`; `world.isSlab(x, y)`.
- **Secuencia**: `game.seq` (`src/sequence.js`). Estado guardado en `game.seqKnown`
  (array de 6, `null` = desconocido), `game.seqMoves`, `game.seqTries`.
  `seq.scheduled(day)` dice qué sector se mueve esa noche; `seq.revealNext(n)` revela
  posiciones. El sector de la salida nunca se reorganiza.
- **Eventos nuevos**: `player.fall`, `seq.open`, `seq.fail {tries}`, y los de Ilan y el
  asedio que escriben en el diario. `game.deathCause = 'abismo'` al caer.
- **Compañero**: `game.companion` (`src/companion.js`), estados `camp | follow | wait |
  home | down | dead`; `companion.hurt(n)`; `save()`/`load()`. Constantes con prefijo
  `C_` (el archivo único concatena módulos: evitar nombres repetidos).
- **Asedio**: `game.siege` (`src/siege.js`), `siege.active` mantiene abiertas las puertas
  del Área (`doorsStayOpen`); oleadas en `SIEGE_WAVES`. Los vendedores pueden quedar
  heridos, nunca mueren.

## v22: la Huida

- **Estado**: `game.escape` (`src/escape.js`): `active`, `done`, `t`, `wave`, `tries`,
  `path` (centros de celda), `goal {x, y, face}`, `len`, `left`; `save()`/`load()`.
  `game.holeOpen` (guardado) indica que el Agujero ya está abierto; `world.escapeAlarm`
  apaga las salas seguras (`inSafeRoom` devuelve `false`) y sella las escotillas.
- **Grievers de la huida**: llevan `escapee = true`; al morir el jugador se duermen.
- **Eventos**: `escape.start`, `escape.wave`, `escape.done`.
- **Compañero**: `companion.fl` (piso; `companion.floor` lo lee), estado nuevo `run`.
  `companion.joinEscape(start)` sólo funciona desde `follow` o `wait`.
- **Ajustes de ritmo**: `ESC_MIN`, `ESC_MAX` (longitud de la ruta en u) y `ESC_WAVES`.
  No tocan estadísticas.
- **Final**: `_endPayload()` añade `escape` (segundos o `null`) e `ilan`
  (`escaped | left | dead | <estado>`).
