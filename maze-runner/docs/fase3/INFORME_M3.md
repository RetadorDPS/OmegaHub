# Misión 3 — Expansión del mundo y arquitectura escalable de sectores

> Fase 3 · Misión 3 de 10 · diciembre de 2026 · rama `claude/funny-edison-k3a4i4`
> Punto de recuperación anterior: `2920694` (E2 publicada).
> Decisión de arquitectura: **ADR-013** en `docs/fase1/DECISIONES.md`. Protocolo de trabajo: `docs/PROTOCOLO.md` (nuevo en esta misión).

## 0. Resumen

- El mundo pasa de **un laberinto de 9 sectores** (8 + El Área) a **21 sectores en 2 regiones**.
  - Se añade **Las Ruinas Exteriores** (`r02`): 12 sectores en forma de L al este y al sur del Laberinto.
  - Hay 20 enlaces de 9 tipos y 2 puertas selladas, que apuntan a las regiones futuras `r03` y `r04`.
- **Superficie explorable: ×3,33** (mediana de 8 semillas; entre ×3,28 y ×3,46). Con el subsuelo incluido, ×2,39.
- **La Región 1 no cambia.** Geometría, RNG, objetos y Grievers son idénticos a los de antes, comprobado contra la huella `tools/r1-golden.json` en 8 semillas.
- **Las partidas existentes se conservan.** Una partida real guardada por la versión anterior se carga en el mundo nuevo con todo su progreso (`test-oldsave`).
- **Carga dinámica.** La expansión se construye y se libera por bloques de 48 u según la distancia y lo que se ve, con presupuesto por fotograma y un tope por perfil gráfico. No hay pantallas de carga.
- **Arquitectura de datos.** Regiones, sectores, biomas y enlaces se declaran en `src/data/regions.js` con ids estables. Añadir sectores no obliga a tocar el render, la IA, el guardado ni el cooperativo.
- **Recursos externos: ninguno.** Coste: 0 €. Sin dependencias nuevas.
- **Dispositivo físico: no probado.** Todo lo medido aquí viene de Node y de Chrome sin cabeza con GL por software (SwiftShader). Ver §9.

## 1. Auditoría de la misión anterior (E2)

Se hizo antes de cambiar nada, siguiendo el nuevo `docs/PROTOCOLO.md` §1.

| Qué | Resultado |
|---|---|
| Estado de Git | Limpio. Último commit publicado: `2920694` (E2). |
| Batería de regresión de la E2 | Todas las pruebas pasaban, salvo `test-singlefile`. Sus registros están en `docs/fase2/INFORME_E2.md`. |
| Funciones de la E2 «reales, no simuladas» | Comprobado en el código y en ejecución: tabla de dificultad única (`src/data/difficulty.js`), muerte transaccional (`src/death.js`), registro de corredores contra Supabase real (`test-runs-server`) y lápidas en Pesadilla. |
| `MazeRunner.html` (archivo único) | **Sigue roto** (P-16, abierto desde la Entrega 1): con `file://` no arranca. Es un fallo **anterior**, ya documentado y pendiente de que el propietario decida si se retira o se rehace. **No se ha regenerado** (`docs/PROTOCOLO.md` §4). |
| Medidas base | Guardadas antes de tocar nada: `_tmp/bench/antes_m3.json` (escenas, perfil Medio), salida de `test-perf`, y generación y memoria del mundo con la versión anterior (`tools/audit-world.mjs` sobre la copia `2920694`). Ver §8. |

Ninguna función de la E2 apareció simulada ni rota por la propia E2.

## 2. Correcciones hechas durante la misión

Todas se encontraron con las pruebas nuevas y se corrigieron antes de publicar:

1. **Estado de los portones guardado por posición en la lista.** Si se añadían enlaces, se desordenaba. Ahora se guarda por **id estable del enlace** (`wx.gates[id]`), igual que en el cooperativo (mensaje `xg { id, o }` y `init.xg` como objeto id → 0/1).
2. **Puntos de interés dentro de muros.**
   - Algunos restos caían desplazados dentro de una pared. Ahora solo se desplazan si el sitio está libre; si no, van al centro de la celda.
   - Algunas palancas, grietas o letreros quedaban en un lado bloqueado. Ahora se prueba el otro lado y, si tampoco sirve, se busca un hueco libre en anillo.

   Las llamadas al RNG no cambian, así que el mapa tampoco.
3. **Las criaturas de la expansión no tenían rutas.** El A* (`src/ai/nav.js`) solo cubría la rejilla lógica de la Región 1. Ahora cubre el mundo entero con una rejilla extendida:
   - **en la Región 1**, las rutas son idénticas a las de antes (300/300 en 4 semillas);
   - **en la expansión**, el tipo, el punto de paso y el paso entre celdas se leen de la rejilla física;
   - **los portones** cuentan para las rutas.
4. **Criaturas enganchadas en la esquina de un pilar de 2×2.** Si no se mueve nada en un paso, ahora se deslizan en perpendicular para rodearlo (`entities.js`).
5. **Criaturas que oscilaban sin avanzar.** Había dos causas:
   - **La vista parpadeaba en una esquina.** Al alternar entre ver y no ver al jugador, la criatura alternaba también entre el campo de flujo (que rodeaba el pilar por un lado) y la ruta A* (que lo rodeaba por el otro). Ahora, al perderte de vista, sigue **medio segundo** por el mismo camino.
   - **Ruta vieja.** El seguidor volvía a un punto viejo de la ruta cuando algo lo había sacado de ella. Ahora la recalcula si se aleja más de 5,4 u del tramo (`PathFollower`).
6. **Pruebas antiguas que contaban «3 escotillas».** `test-world` y `test-gameplay` cuentan ahora solo las de la Región 1. Las 2 nuevas de la expansión se cuentan aparte.
7. **La carga dinámica tardaba en reaccionar a un salto** (escotilla, reaparición, cambio de piso): esperaba al siguiente repaso. Ahora repasa en el acto (`stream3d.js`).
8. **Pruebas que dependían de la velocidad de SwiftShader o de la semilla del día.**
   - `test-stream` comprobaba la liberación contando fotogramas, cuando lo que cuenta es el tiempo de juego. Ahora usa un `dt` explícito.
   - `test-expedition` podía elegir un Escupidor para un combate a puñetazos. Fallaba igual con la versión anterior.
   - `bench-scenes` puede medir otra versión servida aparte (`BASE=`), para comparar antes y después con la misma semilla, y añade dos escenas en las Ruinas.
9. **Herramientas de desarrollo.** Se quitó la opción de «revelar el mapa». Cambiaba `seen`, y con él el porcentaje explorado guardado en la partida.

## 3. Arquitectura

Elegida y razonada en **ADR-013**, que sustituye en parte a ADR-002. En resumen:

- **Una sola rejilla continua.** La Región 1 ocupa la esquina de siempre (`w.r1`) y la expansión se añade al este y al sur. Se descartó «una región a la vez con pantalla de transición»: obligaba a rehacer el ciclo de vida del render, la IA, el audio y el cooperativo.
- **Catálogo declarativo** (`src/data/regions.js`) y consultas y validación en `src/sectors.js` (`validateCatalog`):
  - **Regiones:** `r01` El Laberinto, `r02` Las Ruinas Exteriores, y `r03` y `r04` futuras.
  - **Biomas:** 7 en uso y 5 reservados para la Misión 4 (`future: true`).
  - **Sectores:** cada uno con peligro, fauna, botín, refugio y guardián.
  - **Enlaces:** 9 tipos.
- **Generador de la expansión** (`src/worldx.js`):
  - usa flujos de azar propios por id (`streamRng(seed, 'link:'+id)`…), así que la Región 1 no consume ni un número más de su RNG;
  - lleva versión propia: `XGEN_VERSION`.
- **Juego en la expansión** (`src/expansion.js`, `game.wx`):
  - descubrimiento de sectores;
  - portones, palancas, rejas por nivel, grietas, sentido único y escotillas;
  - cofres, restos y vetas;
  - refugios;
  - criaturas por sector con correa y tope;
  - capa del mapa.
- **Render por bloques** (`src/stream3d.js`, `SectorStream`). Ver §6.
- **Navegación** (`src/ai/nav.js`): rejilla extendida a todo el mundo. Ver §2.3.
- **Herramientas de desarrollo** (`src/devtools.js`), solo con `?dev=1`:
  - muestran el sector, la carga dinámica, las criaturas y los fps;
  - permiten teletransportarse a cada sector, abrir y cerrar compuertas y validar el catálogo.

  En una partida normal el módulo ni se descarga (comprobado en `test-devtools`).

### Escalabilidad a ~100 sectores (criterios 16 y 17)

Añadir un sector o una región es **añadir datos**:

1. una entrada en `SECTORS` (y en `REGIONS` o `BIOMES` si son nuevos), con un id nuevo que nunca se reutiliza;
2. sus enlaces en `LINKS`;
3. si es una región nueva, su colocación en `worldx.js`, que hoy coloca `r02`.

No cambian el render (trabaja por bloques, no por sectores), la IA (la rejilla de rutas se construye del mundo), el guardado (todo va por id), el cooperativo (mensajes por id), el mapa ni la oclusión.

El límite real es la **memoria de la rejilla única**: unos 30 bytes por celda física con los dos pisos. Con 21 sectores ocupa ~14 MB. Con ~100 sectores en el mismo formato serían ~65–70 MB, demasiado para un móvil modesto. ADR-013 ya fija la salida: **páginas de rejilla** con la misma API (`typeAt`, `circleBlocked`…), o transición entre grupos de regiones, cuando la rejilla pase de ~1,5 M celdas. El catálogo, el render por bloques, el guardado por id y la IA no dependen de esa decisión.

## 4. Dimensiones: antes y después

Medido con `node tools/audit-world.mjs` sobre 8 semillas (1, 7, 42, 1234, 99991, 12648430, 2026, 31337), con la versión anterior (`2920694`) y con la actual.

| | Antes | Después |
|---|---|---|
| Rejilla física (ancho × alto, celdas de 1 u) | 354–390 × 354–390 | **726–750 × 594–630** |
| Región 1 (`w.r1`) | 354–390 × 354–390 | **idéntica** (misma posición, mismas celdas) |
| Sectores | 9 (8 + El Área) | **21** (9 + 12 de Las Ruinas Exteriores) |
| Superficie transitable en el piso de arriba (celdas) | 68 436 – 78 384 | **+168 409 – 178 939** nuevas |
| Superficie explorable | ×1 | **×3,33** (×3,28 – ×3,46) |
| Total explorable con el subsuelo | ×1 | **×2,39** (×2,33 – ×2,46) |
| Escotillas | 3 | 5 (3 de la Región 1 + 2 nuevas) |
| Portones y compuertas | — | 10 |
| Altura de muros | 9–25 u | 0,9–25 u (los bajos son ruinas a media altura) |
| Generación del mundo | 6–28 ms (mediana 8,6) | mediana 70,7 ms (40–115 ms); antes, mediana 8,5 ms (5–21 ms), medidas el mismo día con la máquina libre |
| Memoria de la rejilla en CPU | 4,4 MB | **13,96 MB** (mediana) |

**Comprobaciones de integridad del mundo** (`audit-world`, las 8 semillas):

- 0 celdas transitables en el borde de la rejilla, salvo las puertas selladas;
- 0 celdas de suelo nuevo junto al vacío;
- 0 muros sin altura junto a suelo nuevo («muros invisibles»).

El vacío que queda es el que ya existía: la continuación del Acantilado y el rectángulo sudeste de la L, que es roca, no se dibuja y no se alcanza.

## 5. Sectores y conexiones

### Sectores de Las Ruinas Exteriores (`r02`)

| Id | Nombre | Peligro (1–5) | Particularidad |
|---|---|---|---|
| r02.s01 | La Brecha | 1 | Refugio. Entrada desde el Laberinto. |
| r02.s02 | Los Contrafuertes | 2 | |
| r02.s03 | El Foso Seco | 2 | |
| r02.s04 | Las Grietas | 3 | |
| r02.s05 | La Gran Plaza | 3 | Guardián. |
| r02.s06 | La Torre Caída | 4 | Detrás de una reja por nivel. |
| r02.s07 | Las Salas Hundidas | 4 | Refugio. |
| r02.s08 | El Jardín Ahogado | 4 | Se llega por un sentido único. |
| r02.s09 | El Acueducto | 2 | |
| r02.s10 | El Osario | 2 | 4 restos de corredores. |
| r02.s11 | Los Arcos Rotos | 3 | Detrás de un portón con palanca. |
| r02.s12 | Las Criptas | 4 | Subsuelo, por escotilla. |

Cada sector tiene sus cofres, restos y vetas de material, y su fauna nocturna. El nivel de las criaturas escala con el peligro y la dificultad (`DANGER_GATES`).

### Enlaces (20, de 9 tipos)

| Tipo | Enlaces | Cómo se juega |
|---|---|---|
| `door` (palanca) | `r01-r02.brecha`, `r02.s01-s05`, `r02.s10-s11` | Portón cerrado; se abre con su palanca. |
| `shortcut` | `r01-r02.atajo` | Atajo de vuelta al Laberinto. |
| `secret` | `r01-r02.hueco`, `r02.s06-s07` | Hueco oculto que se descubre al acercarse. |
| `collapsed` | `r02.s04-s05` | Derrumbe; se despeja con la grieta. |
| `locked` | `r02.s04-s06` | Reja que se abre a partir de cierto nivel. |
| `oneway` | `r02.s05-s08` | Se baja, pero no se vuelve a subir por ahí. |
| `vertical` | `r02.s07-s12`, `r02.s08-s12` | Escotillas al subsuelo (Las Criptas). |
| `open` | 7 pasos abiertos entre sectores | |
| `sealed` | `r02-r03.hierro`, `r02-r04.bajada` | Puertas a regiones futuras; hoy no se abren. |

Hay **tres accesos desde la Región 1** y **bucles** (comprobados en `test-sectors`), así que nunca hay un único camino de vuelta.

Pruebas de las conexiones:

- **`test-sectors` (Node):** todos los sectores son alcanzables desde El Área por los enlaces abiertos o abribles, y los cerrados cortan de verdad.
- **`test-expansion` (navegador):** palancas, rejas, grietas, sentido único, escotillas, cofres y refugio funcionan en partida.
- **`test-nav`:** el Portón de la Brecha corta las rutas de las criaturas cuando está cerrado y las deja pasar cuando está abierto.

## 6. Carga dinámica (criterios 11, 12 y 13)

- **La Región 1** se construye entera al empezar, como siempre, con la oclusión por bloques de la versión anterior.
- **La expansión** se divide en bloques de 48 u. `SectorStream`:
  - construye los que caen dentro del radio cercano del perfil (`streamNear`);
  - más allá, solo los que la oclusión considera visibles;
  - libera con histéresis los que quedan lejos o en el otro piso;
  - limita el coste por fotograma (`streamMs`) y el número de bloques vivos (`streamMax`).
- **Al liberar un bloque** se hace `dispose()` de sus geometrías. Los materiales y las texturas son compartidos y no se duplican.

Resultados de `test-stream`, perfil Medio (Chrome sin cabeza):

| Medida | Resultado |
|---|---|
| Al empezar, en el centro de la Región 1 | 14–24 de 177 bloques de la expansión cargados (los que se ven por encima de los muros) |
| En cada uno de los 12 sectores | 36–77 bloques y 322–748 mallas; coste medio 0,6–3,5 ms por bloque; todo lo cercano listo en ≤ 40 fotogramas |
| Pico de bloques | 77, frente a un tope del perfil Medio de 160 |
| De vuelta en la Región 1 | 77 → 25 bloques tras 7,8 s de juego; 0 bloques sin justificar (todos a la vista o dentro del margen) |
| Fugas | 0 de 1 395 geometrías creadas por la carga dinámica quedan sin liberar ni en uso |
| Errores de página | 0 |

Arreglo hecho al medir: tras un salto (escotilla, reaparición, cambio de piso), la carga esperaba al siguiente repaso (0,25 s de juego) antes de construir lo cercano. Ahora repasa en el acto si el jugador se mueve más de 24 u o cambia de piso.

## 7. Criaturas en la expansión (criterio 7)

- Están definidas por sector en el catálogo y se añaden **al final** de `game.grievers`, así que los índices de la Región 1, el cooperativo y la pareja del Pálido no cambian.
- Despiertan cerca de su sector, de noche o si son diurnas o guardianes. Se **aparcan** (dejan de pensar) a más de 140 u.
- Hay **un tope de 14 activas** a la vez.
- Tienen **correa**: no salen más de 36 u de su sector y, si les tiras de ella, vuelven.
- **No entran en los refugios.**

`test-xnav` (navegador, 12 sectores, de noche):

| Comprobación | Resultado (dos ejecuciones) |
|---|---|
| Sectores con fauna probados | 12 |
| Despiertan de noche | 49 criaturas |
| Patrullan (se mueven) | 49/49 |
| Caza forzada de 10 s | 36–37 llegan hasta el corredor; las otras 12–13 siguen en camino (rodeo largo o vuelta por la correa); **0 atascadas** |
| Dentro de un muro | 0 |
| Activas a la vez | máximo 14 (el tope) |
| Al irse el corredor | ninguna le sigue más allá de la correa |
| Errores de página | 0 |

`test-nav` (Node, semillas 42, 7, 2026 y 1234):
- Región 1: rutas idénticas a las de antes, 300/300 por semilla.
- El Portón de la Brecha corta la ruta cerrado y la deja pasar abierto.
- Expansión: sector↔sector 110/110, desde El Área 11/11, puntos al azar → centro 100 %.

## 8. Rendimiento: antes y después

### Escenas (`bench-scenes`, perfil Medio, Chrome sin cabeza con SwiftShader)

Las dos versiones se midieron una detrás de otra, el mismo día (misma semilla) y con la adaptación dinámica desactivada (`NOADAPT=1`), para medir el coste real de cada una. La anterior se sirvió aparte, desde una copia de `2920694`.

| Escena | Llamadas antes → después | Triángulos antes → después | Render CPU ms antes → después | Lógica ms antes → después | fps antes → después |
|---|---|---|---|---|---|
| Campamento (Área) | 351 → 351 | 132 732 → 132 726 | 9,43 → 8,40 | 1,57 → 1,46 | 6,5 → 6,7 |
| Pasillo de día | 283 → 283 | 124 215 → 124 215 | 6,20 → 5,71 | 1,11 → 1,09 | 8,7 → 8,8 |
| Pasillo de noche | 283 → 283 | 124 215 → 124 215 | 5,74 → 6,27 | 0,99 → 1,25 | 8,1 → 8,4 |
| Túneles | 43 → 43 | 26 223 → 26 223 | 3,85 → 2,47 | 1,16 → 1,08 | 13,4 → 14,3 |
| **Ruinas de día** (La Gran Plaza, nueva) | — → 123 | — → 106 905 | — → 6,39 | — → 1,73 | — → 8,7 |
| **Ruinas de noche** (El Osario, nueva) | — → 83 | — → 128 579 | — → 5,20 | — → 1,26 | — → 8,7 |
| Carga de la página / hasta jugar | 5 948 / 13 583 ms | | 6 522 / 11 342 ms | | |

Lectura:

- En la Región 1, las llamadas de dibujo y los triángulos son los mismos. El tiempo de render y de lógica varía ±1 ms entre ejecuciones (ruido de SwiftShader): **no hay regresión medible**.
- En las Ruinas se dibuja menos que en el Laberinto (83–123 llamadas, frente a 283–351) con un número de triángulos parecido.
- Las geometrías en memoria de la GPU varían entre ejecuciones (390–1 114) según cuántos bloques de la expansión estén cargados en ese momento. Que no se acumulan lo comprueban `test-stream` (0 fugas) y `test-perf` (geometrías 193 → 193 → 193 en tres partidas seguidas).
- La memoria JS medida por escena oscila entre 95 y 177 MB en las dos versiones: depende de cuándo pasa el recolector. `test-perf` da la medida estable (abajo).

### Ciclo de vida (`test-perf`)

| Comprobación | Resultado |
|---|---|
| Carga | página 4 422 ms · título 5 966 ms · partida 14 066 ms (antes de la misión: 985 / 5 745 / 13 686 ms; la carga de la página varía mucho con el disco) |
| Pausa | congela el tiempo y el audio; al reanudar sigue |
| Cambio de pestaña | guarda al ocultarse; al volver sigue sin saltos |
| Reinicio ×3 | geometrías 193 → 193 → 193 · texturas 142 → 142 → 142 · memoria JS 119 → 86 → 86 MB (−33 MB entre la 1.ª y la 3.ª partida) |
| Persistencia | guardar → recargar → continuar: misma posición, semilla, día y nivel |
| Ajustes | se guardan y se aplican |
| Errores JS | 0 |

### Mundo (Node)

Generación: mediana 70,7 ms (40–115 ms); antes, mediana 8,5 ms (5–21 ms), medidas el mismo día con la máquina libre. Rejilla en CPU: 4,4 MB → 13,96 MB. Rejilla de rutas extendida: unos 3 bytes por celda de 6 u y piso (~0,1 MB).

> Los fps de SwiftShader **no son los de un móvil**: es GL por software en CPU. Sirven para comparar antes y después en la misma máquina. Las llamadas de dibujo, los triángulos, las geometrías y la memoria sí son comparables.

## 9. Pruebas

### Tipos de prueba

1. **Automáticas en Node:** `test-world`, `test-sectors`, `test-nav`, `test-slots` y `audit-world`.
2. **Automáticas en navegador** (Chrome sin cabeza, `puppeteer-core`, SwiftShader): todas las demás `test-*.mjs`.
3. **Clientes independientes:**
   - `test-coop`: 4 navegadores contra Supabase real;
   - `test-runs-server`: un cliente contra el servidor real;
   - `test-oldsave`: la **versión anterior real** (`2920694`), servida aparte en `:8020`, guarda una partida que luego carga la nueva.
4. **Dispositivo físico: ninguno.** No hay un móvil conectado a este entorno. El APK se compila en GitHub Actions, pero nadie lo ha abierto en un teléfono durante esta misión.

### Pruebas nuevas

| Prueba | Qué comprueba | Resultado |
|---|---|---|
| `test-sectors` (Node) | En 8 semillas: catálogo válido, Región 1 idéntica a la huella, enlaces, alcance, bucles, criaturas, puntos de interés y superficie. | OK |
| `test-stream` | Carga y liberación por bloques, tope, coste y fugas de geometría. | OK (tras el arreglo del salto, ver §6) |
| `test-expansion` | Criaturas por sector, aparcado, guardián, nivel; portones, palancas, rejas, sentido único, escotillas, cofres, refugio; guardar y cargar por id; cooperativo por id. | OK |
| `test-oldsave` | Partida de la versión anterior real → mundo nuevo: posición, día, nivel, inventario, mapa visto reubicado; las Ruinas sin descubrir; se vuelve a guardar en el formato nuevo. | OK |
| `test-devtools` | Panel solo con `?dev=1`; teletransporte a los 12 sectores; compuertas; validación del catálogo. | OK |
| `test-nav` (Node) | Rutas de la Región 1 idénticas a las de antes (300/300 × 4 semillas); el portón corta y deja pasar; expansión navegable (sector↔sector 110/110, desde El Área 11/11, puntos al azar → centro 100 %). | OK |
| `test-xnav` | Patrullan, cazan sin atascarse, ninguna dentro de un muro, tope de 14, correa. | OK (ver §7) |
| `audit-world` (Node) | Medidas del mundo y comprobaciones de bordes, vacío y muros invisibles. | OK |

### Regresión (todas las anteriores)

Ejecutadas con el código final (Chrome sin cabeza, salvo las de Node). Los registros están en el contenedor de trabajo; las cifras clave están en este informe.

| Prueba | Resultado |
|---|---|
| `test-world`, `test-slots` (Node) | OK |
| `test-gameplay` (partida completa: combate, muerte, victoria, huida) | OK |
| `test-occlusion` (la oclusión no cambia la imagen) | OK |
| `test-difficulty` (las 4 dificultades, las 10 pruebas obligatorias de la E2, Supabase real) | OK |
| `test-coop-slots` (el cooperativo no toca las 3 ranuras) | OK |
| `test-coop` (4 navegadores contra Supabase real) | OK |
| `test-v19`, `test-escape`, `test-cine` | OK |
| `test-expedition` (expedición completa) | OK. Antes fallaba con la semilla del 9 de diciembre (ver abajo). |
| `test-ai` (percepción, memoria y navegación de la Región 1) | OK |
| `test-loco`, `test-m42-ui`, `test-mobile`, `test-audio`, `test-bowpad` | OK |
| `test-perf` | OK |
| `test-singlefile` / `MazeRunner.html` | No ejecutado: roto desde antes (P-16), no se regenera |

**`test-expedition` con la semilla del día.** La partida usa una semilla basada en la fecha. Con la del 9 de diciembre, la primera criatura de la lista es un Escupidor, que guarda las distancias, y la prueba intentaba abatirla a puñetazos: 0 golpes en 15 s. **La versión anterior (`2920694`) falla exactamente igual** con esa semilla, así que es un fallo previo de la prueba, no del juego. Ahora la prueba elige una criatura de cuerpo a cuerpo de la Región 1, que es lo que pretende comprobar.

## 10. Los 18 criterios de aceptación

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Las misiones anteriores siguen funcionando | ✅ | Batería de regresión completa (§9) |
| 2 | Superficie explorable ≈ ×3 | ✅ | ×3,33 (×3,28–×3,46), `audit-world` en 8 semillas |
| 3 | Sectores nuevos accesibles y jugables | ✅ | 12 sectores; `test-sectors` (alcance), `test-expansion`, `test-devtools` (teletransporte a los 12) |
| 4 | Las conexiones funcionan | ✅ | 20 enlaces de 9 tipos; `test-expansion`, `test-nav` (portón) |
| 5 | Colisiones coherentes | ✅ | `audit-world`: sin muros invisibles; `test-xnav`: 0 criaturas dentro de muros; puntos de interés corregidos (§2) |
| 6 | Sin caídas accidentales al vacío | ✅ | `audit-world`: 0 suelos nuevos junto al vacío, bordes cerrados salvo puertas selladas |
| 7 | Los enemigos navegan correctamente | ✅ | `test-nav` y `test-xnav`: 0 atascadas, 49/49 patrullan; Región 1 con rutas idénticas |
| 8 | El mapa reconoce las regiones nuevas | ✅ | `test-expansion` (capa del mapa), `test-oldsave` (mapa reubicado), nombres de región y sector en el HUD (capturas) |
| 9 | Guardado y carga | ✅ | `test-expansion` (guardar → cargar), `test-perf` (recargar la página) |
| 10 | Estados persistentes conservados | ✅ | Portones, cofres, secretos y vetas por id; `test-oldsave` con una partida real de la versión anterior |
| 11 | La carga dinámica funciona | ✅ | `test-stream` (§6) |
| 12 | Se liberan los recursos lejanos | ✅ | `test-stream`: 77 → 25 bloques, 0 sin justificar |
| 13 | Sin crecimiento de memoria descontrolado | ✅ | 0 fugas de geometría; `test-perf`: memoria estable en 3 partidas |
| 14 | Sin regresiones importantes de rendimiento | ✅ con reservas | Mismas llamadas y triángulos en la Región 1; las Ruinas dibujan menos. **Medido solo en SwiftShader, no en un móvil.** |
| 15 | Las 4 dificultades siguen funcionando | ✅ | `test-difficulty` (Supabase real); las rejas y el nivel de las criaturas de las Ruinas dependen de la dificultad (`DANGER_GATES`) |
| 16 | La arquitectura admite ≈ 100 sectores | ✅ con plan | Catálogo, guardado, cooperativo, render e IA por id y por bloques. La rejilla única necesitará paginarse (§3, ADR-013) |
| 17 | Añadir sectores no obliga a rehacer sistemas centrales | ✅ | Se añaden datos en `regions.js` (§3) |
| 18 | Sigue siendo visualmente atractivo | ✅ con reservas | Capturas `docs/fase3/stream-*.png`: mismos materiales, musgo, lianas y vegetación; Ruinas verdes. La valoración final es del propietario y en un móvil real |

## 11. Recursos externos

**Ninguno.** No hay modelos, texturas, sonidos, servicios ni bibliotecas nuevas. Las Ruinas Exteriores reutilizan los materiales, texturas, modelos y sonidos que ya estaban en el repositorio, con sus licencias registradas en `docs/LICENCIAS.md`. Coste: **0 €**.

## 12. Archivos modificados

**Nuevos:**

- `src/data/regions.js`, `src/sectors.js`, `src/worldx.js`, `src/expansion.js`, `src/stream3d.js`, `src/devtools.js`.
- Pruebas: `tools/test-sectors.mjs`, `tools/test-stream.mjs`, `tools/test-expansion.mjs`, `tools/test-oldsave.mjs`, `tools/test-devtools.mjs`, `tools/test-nav.mjs`, `tools/test-xnav.mjs`.
- Herramientas: `tools/audit-world.mjs`, `tools/r1-fingerprint.mjs`, `tools/r1-golden.json`.
- Documentos: `docs/PROTOCOLO.md`, este informe, y las capturas `docs/fase3/stream-*.png`.

**Modificados:**

- `src/world.js`: rejilla ampliada; la Región 1 se genera igual.
- `src/game.js`: integración de `wx`, la carga dinámica y el guardado.
- `src/render3d.js`: bloques de la expansión.
- `src/walldecor.js`, `src/wallflora3d.js`, `src/explore3d.js`: decoración y vegetación por bloque. La Región 1 conserva su secuencia aleatoria y sus límites de siempre.
- `src/rules.js`, `src/rpg.js`: nivel exigido y nivel de las criaturas según el peligro del sector. En la Región 1 no cambia nada.
- `src/progress.js`, `src/cinematic.js`, `src/audio.js`: los descubrimientos y la cámara de la intro siguen siendo de la Región 1; suelo de las Ruinas verdes.
- `src/profiles.js`: presupuesto de carga por perfil.
- `src/minimap.js`: regiones y sectores en el mapa.
- `src/save.js`: `wx`, `seenW`.
- `src/coop.js`: portones por id.
- `src/ai/nav.js`: rejilla extendida y recálculo de ruta.
- `src/entities.js`: deslizamiento y medio segundo de inercia al perder la vista.
- `src/main.js`: `?dev=1`.
- `sw.js`: versión `f3m3`.
- `docs/CONTINUIDAD.md` y `docs/fase1/DECISIONES.md` (ADR-013).
- `tools/test-world.mjs`, `tools/test-gameplay.mjs`: cuentan las escotillas de la Región 1.

El historial completo está en los commits `M3 · …` de la rama.

## 13. Limitaciones reales

- **Sin prueba en un móvil físico.** El coste de la carga dinámica en un teléfono (tirones al cruzar bloques) no está medido. En SwiftShader, construir un bloque cuesta de media ~2–3 ms, con picos ocasionales de 21–30 ms en bloques muy densos. El presupuesto por fotograma reparte la carga, pero un bloque no se parte a mitad.
- **La rejilla única crece de forma lineal.** Ver §3: hará falta paginarla antes de llegar a ~100 sectores.
- **El rectángulo sudeste de la L** ocupa memoria (~25 % de la rejilla nueva) sin contenido. Las regiones futuras pueden ocuparlo.
- **Criaturas en rodeos largos.** En la prueba de caza forzada (10 s), 36–37 de 49 criaturas alcanzan al corredor. Ninguna se queda atascada: las demás siguen un rodeo largo por el laberinto o vuelven por la correa, que es lo que se busca.
- **Generar el mundo tarda más:** de ~10 ms a ~70 ms de mediana (máx. ~115 ms), una sola vez al empezar o cargar la partida.
- **`MazeRunner.html` sigue roto** (P-16, anterior a la misión). Pendiente de decisión del propietario.
- **Los biomas nuevos** (bosque, pantano, cavernas, fortaleza, zona abandonada) están reservados en el catálogo pero no implementados. Es el alcance de la Misión 4.

## 14. Decisiones tomadas

- **Rejilla continua con carga por bloques** en lugar de regiones con transición (ADR-013).
- **Las criaturas nuevas van al final de la lista**, para no mover índices guardados ni del cooperativo.
- **Todo el estado nuevo va por id estable**: portones, cofres, restos, vetas y bajas.
- **Navegación:** se conserva el A* de siempre y se le añade la rejilla extendida, en lugar de cambiar de algoritmo. La Región 1 da exactamente las mismas rutas.
- **Las herramientas de desarrollo** no alteran los datos guardados (no se revela el mapa) y solo se cargan con `?dev=1`.
- **`MazeRunner.html` no se regenera** (P-16).

## 15. Preparación para la Misión 4 (Biomas, diversidad ambiental y exploración)

- El catálogo ya tiene los 5 biomas futuros declarados (`future: true`) y las regiones `r03` y `r04` enlazadas por puertas selladas: «Más allá de la Puerta de Hierro» y «Las Profundidades».
- Un bioma nuevo necesita:
  1. sus datos en `BIOMES`;
  2. sus materiales y decoración en el render por bloques;
  3. su fauna y su botín en los sectores que lo usen.

  No hace falta tocar el guardado, el cooperativo ni la IA.
- La batería de regresión y el protocolo están listos para repetirse (`docs/PROTOCOLO.md` §4).
- **Antes de empezar la Misión 4** conviene que el propietario decida si las regiones nuevas ocupan el hueco sudeste de la L o se crece hacia fuera. En el segundo caso, entra antes la paginación de la rejilla.

**La Misión 4 no se ha empezado.** Se espera a sus instrucciones.
