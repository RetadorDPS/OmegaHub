# Plan de la Entrega 2: dificultad y muerte

Este documento es la lista exacta de archivos y sistemas que tocará la siguiente entrega. Sale de la auditoría (`AUDITORIA.md` §6 y §7) y de las decisiones ADR-004 y ADR-006 (`DECISIONES.md`).

**No se implementa nada de esto en la Entrega 1.**

## Lo que ya existe y se reutiliza (comprobado)

- **Tabla `DIFFICULTY` en `src/rpg.js`** (4 niveles): vida y daño de los Grievers, recuperación de resistencia, número de resurrecciones y textos.
- **La dificultad ya se guarda por partida.** `save.js` la incluye en `snapshot` (campo `difficulty`) y `ui.js` la restaura al continuar. No hay forma de cambiarla a mitad de partida, así que el «bloqueo por partida» ya se cumple; solo falta mostrarlo en la interfaz.
- **En el cooperativo**, el anfitrión envía la dificultad al empezar (`coop.js`: `send('go', { seed, df })`) y los invitados la usan.
- **`die()`, `revive()` y `win()`** están en `src/game.js`. Desde la Entrega 1, en cooperativo nunca tocan las ranuras individuales.

## Requisitos del propietario (encargo de la Fase 1) y lo que queda por fijar

Los requisitos de cada dificultad están en `AUDITORIA.md` §6, que reproduce el encargo: Fácil sin muerte permanente ni pérdida de niveles; Normal con resurrección y pérdida de objetos; Difícil con posible pérdida de niveles, equipo y estadísticas y acceso restringido; Pesadilla con una vida, muerte permanente y recompensas exclusivas.

Quedan por fijar con el propietario al empezar la E2:
1. Las **cifras**: porcentaje de monedas, qué huecos de equipo se pierden y cuántos niveles en Difícil.
2. En Pesadilla, «muerte permanente del personaje»: ¿se borra solo esa ranura (propuesta) o algo más?
3. Las partes de Difícil y Pesadilla que dependen de sistemas que aún no existen (estadísticas configurables, acceso por región, recompensas exclusivas). En la E2 quedan como **campos de la política con efecto vacío** y se conectan en E5, E7 y E10. Así no se inventan mecánicas antes de tiempo.

## Archivos a modificar

| Archivo | Cambio | Por qué |
|---|---|---|
| `src/rpg.js` | Añadir `deathPolicy` a cada entrada de `DIFFICULTY`: `{ permadeath, revives, returnTo, levelLoss, coinLossPct, dropBackpack, gearLoss, statLoss, regionGate, lootTable, startKit, wipe }`. Añadir `levelDown()`. | Política en datos, no en el código (ADR-006). |
| **`src/death.js`** (nuevo) | Registro de «penalizadores»: `registerPenalty(id, fn)` y `applyDeath(game, policy)`. Cada sistema registra su efecto (monedas, mochila, XP, durabilidad…). | Un solo punto para la muerte; evita repartir `if` por `game.js`. |
| `src/game.js` | `die()` llama a `applyDeath`. `revive()` se convierte en «volver a la base» según la política. En `startRun()` la dificultad queda fija en `this.diffK`, como ahora. | P-07. |
| `src/save.js` | Campo `deathLog` (muertes y qué se perdió) y una migración aditiva: las partidas del formato 2 sin `deathPolicy` usan la de su dificultad. `markDeathInSave` y `clearRun` solo se llaman si la política lo pide. | Proteger las partidas actuales. |
| `src/player.js` | Método `dropBackpack()` que separa lo que se pierde de lo que se conserva (`inv`, `ammo`, `arrows`, `mats`, `coins`). | Penalizador de la mochila. |
| `src/entities.js` | Objeto «mochila caída» en el lugar de la muerte, recogible. Se crea **sin consumir el RNG del mundo**, para no romper el determinismo. | Penalización de Difícil. |
| `src/camp.js` | Punto de regreso (fogata) y, si se aprueba, un **alijo** mínimo de la base. | Volver a la base. |
| `src/coop.js` | El anfitrión aplica la política y la difunde como operación con id. Arreglar P-13 (descontar la resurrección en la partida cooperativa guardada). Las ranuras individuales no se tocan. | ADR-008. |
| `src/ui.js` | `setDifficulty()`: la descripción muestra la política de muerte. `panelEnd`: muestra qué se perdió y qué se conserva. Ficha de la ranura: la dificultad, con un candado. | Claridad para el jugador. |
| `index.html` | `#diffDesc` con dos líneas (combate y muerte). En `panelEnd`, la lista de pérdidas. | |
| `styles.css` | Estilos de la lista de pérdidas y del candado de dificultad. | |
| `src/progress.js` | Entrada en el diario al morir y al volver a la base. | |
| `src/storage.js` + `src/config.js` | P-03: si el ranking remoto falla una vez, desactivar la sincronización en esa sesión, sin tocar el ranking local. | La red no debe costar 4 s por intento. |
| `sw.js` | Subir `VERSION`. | Publicación. |
| `MazeRunner.html` / `tools/build-single.mjs` | Según lo que decida el propietario sobre P-16: retirarlo o rehacer el empaquetador. Mientras tanto, no se regenera. | No publicar un archivo que no arranca. |

## Pruebas

| Prueba | Qué comprueba |
|---|---|
| **`tools/test-difficulty.mjs`** (nueva) | Para cada dificultad: morir, aplicar la política y comprobar monedas, mochila, nivel, ranura y regreso a la base. En Pesadilla, la ranura se borra solo si la política lo dice. |
| `tools/test-slots.mjs` | Una partida del formato 2 sin `deathPolicy` se carga y usa la de su dificultad. |
| `tools/test-coop-slots.mjs` | Morir o ganar en cooperativo sigue sin tocar las ranuras, con la política nueva. |
| `tools/test-coop.mjs` | La política del anfitrión llega a los invitados (Supabase real). |
| `tools/test-gameplay.mjs` | Sin regresiones en la partida completa. |

## Fuera de la E2 (no tocar)

- `world.js` y la generación (ni el RNG ni las dimensiones).
- `render3d.js` (solo si hace falta un modelo de la mochila caída; se reutiliza `props3d.js`).
- El formato de guardado 3 y IndexedDB, que son de la E3. La E2 solo añade campos opcionales al formato 2.
- Clases, atributos y fabricación.
