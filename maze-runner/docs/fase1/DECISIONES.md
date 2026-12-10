# Decisiones de arquitectura (ADR)

Estas decisiones son **vinculantes** para las siguientes entregas. Para cambiar una:

1. Se escribe un ADR nuevo que la sustituya («Sustituye a ADR-00X») y se explica por qué.
2. Nunca se edita en silencio el texto de un ADR aceptado.

Estado: **Aceptada** = en vigor · **Propuesta** = se decide en la entrega indicada.

---

## ADR-001: Motor y forma del código (Aceptada)

- Se mantiene **three.js r169 vendorizado** y JavaScript con módulos ES nativos, sin bundler ni framework. No se cambia de motor.
- Actualizar three.js solo con un ADR propio y con todas las pruebas y el banco de medida en verde. Los cargadores de `vendor/` se actualizan a la vez que three.js.
- **Una dependencia nueva de ejecución** (lo que se descarga en el juego) exige:
  - licencia permisiva verificada (MIT, Apache-2.0, Zlib, BSD o CC0);
  - una razón medible;
  - vendorizarla en `vendor/` con su licencia.

  Nada desde CDN en tiempo de ejecución.
- `MazeRunner.html` (un solo archivo) debe seguir generándose. Los datos de juego van en **módulos JS** (`export const …`), no en JSON leídos con `fetch`, para que funcionen también en ese build y sin conexión.

## ADR-002: Cómo se llega a ~100 sectores: regiones (Aceptada)

**Contexto.** El laberinto actual es una sola rejilla de 390×378 celdas físicas en 2 pisos:

- 3×3 bloques: 8 sectores y El Área;
- se genera entero en unos 40 ms;
- se dibuja entero al empezar (≈ 700 geometrías).

El propietario prohíbe cambiar sus dimensiones y su estructura. Una rejilla diez veces mayor rompería la memoria del móvil y todas las partidas guardadas.

**Decisión.**

- El mundo pasa a ser un **grafo de regiones**. Una región es un laberinto del tamaño y la forma del actual: hasta 8 sectores alrededor de un nodo central (refugio).
- **El laberinto actual es la Región 1**, con la misma semilla, el mismo generador y el mismo resultado.
- 100 sectores ≈ 12–13 regiones.
- Solo hay **una región cargada** en memoria y en la GPU. De la región vecina únicamente se precarga su **definición** (datos), nunca su geometría.
- Se cambia de región por **puertas de región**, situadas en sectores frontera, con una pantalla de transición. Así:
  - se libera la memoria de la región anterior (`dispose` de geometrías y texturas no compartidas);
  - se genera la nueva desde su semilla;
  - se restaura su **estado persistente** (ver ADR-006).
- Las regiones nuevas pueden usar otros tamaños de bloque o de sector, pero **nunca** a costa de cambiar los de la Región 1.

**Consecuencias.**

- `world.js` debe aceptar una **definición de región** en lugar de `SECTOR_DEF` fijo. Para la Región 1 la definición reproduce exactamente `SECTOR_DEF`.
- Los bucles fijos «sectores 1..8» y `rng.int(9)` deben leer el registro. Aparecen en:
  - `game.spawnEntities`;
  - `explore.js`;
  - `sequence.js` (orden de 6 de 7 sectores);
  - `coop.js` (que valida `1..8`).
- La identidad de un sector pasa a ser una cadena estable, **`r01.s03`**; el número de 1 a 8 queda como índice local.

## ADR-003: Contenido declarativo con identificadores estables (Aceptada)

Todo el contenido que deba crecer se define como **datos** con un `id` de texto estable:

- sectores, regiones, biomas;
- enemigos y jefes;
- objetos, armas, armaduras;
- recetas, clases, habilidades;
- eventos y recompensas.

Ubicación: `src/data/<tipo>.js`, cada uno con un `export const <TIPO> = { id: {...} }`.

- Los `id` **nunca se renumeran ni se reutilizan**.
- Si algo se retira, su `id` queda en una tabla `ALIAS`/`RETIRED` para que las partidas antiguas lo resuelvan.
- Cada catálogo tiene su validador en `tools/test-data.mjs`. Comprueba:
  - que los `id` sean únicos;
  - que las referencias cruzadas existan;
  - que los rangos sean válidos;
  - que todos los recursos tengan licencia registrada.
- Los catálogos que ya existen **se envuelven sin reescribirlos**:
  - `gearstats.js` (generado);
  - `VARIANTS` y `ATK` de `entities.js`;
  - `MOVES` de `combat.js`;
  - `DIFFICULTY` de `rpg.js`;
  - `ITEM_DEFS`.

  Los `id` que ya usan las partidas (`comun`, `bruto`, `machete`, `peto_caparazon`…) se conservan **tal cual**.

## ADR-004: Determinismo y RNG por flujo (Aceptada)

- Una partida se restaura regenerando el mundo con su semilla (`restoreRun`). Por eso **no se cambia el orden de llamadas ni el consumo del RNG** de `World.build()`, `spawnEntities()`, `Explore`, `Camp` ni `Sequence` para la Región 1.
- Todo contenido nuevo usa **su propio flujo**: `makeRng(hash(seed, 'region:r02'))`, `makeRng(hash(seed, 'loot:r01.s03'))`, etc. Nunca reutiliza `world.rng`.
- Cada región guarda la versión de su generador: `genVersion`. Si un generador cambia, sube su versión y las partidas antiguas siguen usando la anterior (o se migran explícitamente).

## ADR-005: Perfil del personaje separado de la expedición (Propuesta; se decide en E2/E3)

**Contexto.** Hoy **todo** vive en la partida (ranura):

- nivel, XP y estadísticas;
- equipo e inventario;
- moneda;
- el estado del mundo.

Morir sin resurrecciones borra la ranura entera (`clearRun`). Eso es incompatible con las dificultades pedidas («Fácil: sin muerte permanente», «Normal: se conserva el progreso permanente»).

**Propuesta.** Cada ranura contiene dos capas:

- **Perfil** (`profile`). Persiste entre muertes según la dificultad:
  - nombre, clase y dificultad (inmutable);
  - nivel, XP y estadísticas base;
  - habilidades desbloqueadas;
  - **alijo de la base** (objetos guardados en el refugio);
  - recetas conocidas y regiones descubiertas;
  - logros y estadísticas de vida;
  - estado `alive | dead_permanent`.
- **Expedición** (`run`). Lo que se arriesga:
  - estado del mundo (región actual y estado de sus sectores);
  - inventario que llevas encima y equipo puesto;
  - moneda en el bolsillo;
  - posición.

La muerte aplica una **política de muerte** (ADR-007) que mueve cosas de la expedición al perfil, las pierde o las conserva. El formato 2 actual se migra a 3 tomando todo como «expedición en curso» y creando un perfil a partir de ella, **sin borrar** la copia antigua.

## ADR-006: Persistencia y su crecimiento (Propuesta; E3)

- Medido hoy: una partida recién empezada ocupa **45 KB**. Casi todo son Grievers (19,5 KB) y exploración (15,6 KB). Con 3 ranuras más sus copias `.prev` son ≈ 270 KB.
- Con 100 sectores, guardar el estado completo de todos superaría pronto el límite práctico de `localStorage` (≈ 5 MB, síncrono y bloqueante).
- **Decisión.**
  - Perfiles y estado de regiones en **IndexedDB** (asíncrono, cuota mucho mayor), con **respaldo en `localStorage`** si IndexedDB falla.
  - Se guarda el estado **por región y en deltas**: solo lo que difiere de lo generado por la semilla (objetos recogidos, cofres abiertos, enemigos muertos, puertas, marcas). Una región no visitada no ocupa nada.
  - Se mantiene la escritura con copia `.prev` y la verificación por suma (`checksum`) que ya existe.
  - Las claves del cooperativo siguen separadas (`mazerunner.coop.*`).

## ADR-007: Dificultad = datos + política de muerte (Aceptada)

> **Implementada en la Fase 2 · E2** (`docs/fase2/INFORME_E2.md`). Diferencias con esta propuesta:
> - la tabla vive en `src/data/difficulty.js` y la consume `src/rules.js`; `deathPolicy` se llama `death` y tiene campos por categoría (`coinLoss`, `consumableLoss`, `matLoss`, `ammoLoss`, `dropBackpack`, `armorLoss`, `xpLoss`, `maxLevelLoss`, `injury`);
> - Fácil, Normal y Difícil reaparecen sin límite (con pérdidas); solo Pesadilla tiene muerte permanente;
> - los penalizadores se registran con `registerPenalty(id, fn, orden)`; las armas no se pierden;
> - la dificultad se protege con una huella local y con el registro `mr.runs` en Supabase (inmutable por disparador).

- La dificultad se fija al crear el personaje, se guarda en el **perfil** y **no se puede cambiar**. Si al cargar falta o no es válida, la partida se marca y se usa la más estricta de las compatibles; nunca se rebaja.
- Ya existe `DIFFICULTY` en `rpg.js`: Fácil, Normal, Difícil y Pesadilla, con multiplicadores de criaturas, XP y número de resurrecciones. Se **amplía**, no se sustituye, con una `deathPolicy` declarativa por dificultad:

  ```js
  deathPolicy: {
    permadeath: false,                 // Pesadilla: true
    respawn: 'base',                   // 'base' | 'none'
    revives: Infinity | n,             // resurrecciones por personaje (o por expedición)
    lose: {                            // fracciones o reglas por categoría
      carriedItems: 0.0..1.0, equipped: 'none'|'random1'|'all',
      coins: 0.0..1.0, materials: 0.0..1.0,
      xpOfLevel: 0.0..1.0, levels: 0|1, stats: 'none'|'temp'|'perm',
    },
    access: { lockRegionsAbove: null | nivelRecomendado+X },
    rewards: { exclusive: false },     // Pesadilla: true
  }
  ```

- **Los sistemas que se pueden penalizar** se registran en un único lugar (`src/death.js`), con una función `penalize(policy, ctx)` cada uno:
  - inventario: `player.inv`;
  - armas: `player.weapons`, `bladeId`, `bowId`;
  - munición: `arrows`, `ammo`;
  - armadura: `player.armor` (cabeza, torso, brazos) y prendas de `designs/` (botas, guantes, pantalones);
  - moneda: `coins`;
  - materiales: `mats`;
  - XP y nivel: `progress.xp`, `player.level`, `applyLevel`;
  - mejoras: `upgrades`;
  - objetos clave: códigos, notas, suero;
  - compañero: Ilan;
  - acceso a regiones.

  Así un sistema nuevo (clases, habilidades, fusión) se conecta añadiendo su penalizador, sin tocar `game.die()`.
- Lo valores numéricos definitivos de cada penalización se fijan en E2 con el propietario. Aquí solo se fija la forma.

## ADR-008: Compatibilidad con el cooperativo (Aceptada)

- El modelo actual se mantiene. Aplica a todo sistema nuevo:
  - misma semilla en todos los clientes;
  - el **anfitrión tiene autoridad** sobre el mundo;
  - los invitados piden y el anfitrión valida;
  - todo lo que concede valor permanente (XP, objetos, botín de jefe, fabricación) pasa por una **operación con id único** que se registra una sola vez (como `coop_award_xp` y `coop_trade`).
- El estado de sector y región viaja en el `init` completo y en diffs con el `id` estable del sector.
- En cooperativo **nunca** se escriben ni borran las ranuras individuales. Corregido en esta entrega: la muerte y la victoria en cooperativo borraban la ranura activa. Prueba: `tools/test-coop-slots.mjs`.
- La dificultad de una sala es la del anfitrión. Un invitado conserva su perfil propio en `mazerunner.coop.*`. Cómo se trasladan el progreso y la muerte entre perfil individual y cooperativo es una decisión explícita de E3; mientras tanto, **separados**.
- La validación de mensajes es como hoy: lista blanca de eventos, solo el anfitrión emite el mundo, límite de ritmo por remitente y valores acotados.

## ADR-009: Recursos externos y licencias (Aceptada)

- **Preferencia absoluta: CC0** (Kenney, Quaternius CC0, Poly Haven, ambientCG y Freesound CC0).
- **Permitidos con registro y atribución:** CC-BY 3.0/4.0. La atribución va en `docs/LICENCIAS.md` y en la pantalla de créditos.
- **No se usan:**
  - NC (no comercial), ND (sin obras derivadas) ni SA (compartir igual) aplicadas a código o modelos;
  - licencias «Standard/Editorial» de Sketchfab: prohíben que el archivo sea accesible por separado, y en un juego web los GLB se pueden descargar;
  - nada sin licencia explícita.
- **Licencia QAL de Quaternius** (algunos kits nuevos, como *Bestiary – Dungeon Monsters Kit*):
  - permite usarlos en juegos comerciales sin atribución;
  - **prohíbe redistribuir los recursos como recursos**.

  Este repositorio es público y guarda los originales (`assets-originales/`, en la raíz de OmegaHub, junto a `maze-runner/`), y el juego sirve los GLB por HTTP. Por eso **QAL no se usa** salvo que un ADR posterior lo resuelva: sin originales en el repositorio y con riesgo aceptado por el propietario.
- Cada archivo entra con una fila en `docs/LICENCIAS.md`: autor, origen, enlace, licencia, modificaciones y dónde se guarda el original. **Antes del commit.**

## ADR-010: Presupuesto de rendimiento por perfil (Aceptada)

Medido hoy con GL por software; las cifras de CPU son orientativas y las de llamadas, triángulos y memoria son fiables:

- **Campamento:** ~312 llamadas de dibujo y ~124 k triángulos.
- **Pasillo:** ~110–130 llamadas; 80 k triángulos en Bajo y 160 k en Alto.
- **Texturas:** unas 100 en uso, ≈ **218 MB** estimados sin comprimir (RGBA + mipmaps). Muchas son de 1024² de los personajes de Quaternius.

| Presupuesto por escena | Bajo | Medio | Alto |
|---|---|---|---|
| Llamadas de dibujo | ≤ 150 | ≤ 250 | ≤ 400 |
| Triángulos visibles | ≤ 150 k | ≤ 300 k | ≤ 600 k |
| Memoria de texturas (estimada) | ≤ 64 MB | ≤ 128 MB | ≤ 256 MB |
| Sombras | no | 1024 | 2048 |
| Criaturas animadas a pleno ritmo | ≤ 6 | ≤ 10 | ≤ 16 |

- La calidad baja **no es desenfocar**. El orden de recortes es:
  1. vegetación decorativa;
  2. sombras;
  3. resolución de texturas (512² para personajes);
  4. LOD de mallas y animación a menor frecuencia en la lejanía;
  5. por último, la densidad de píxeles, nunca por debajo de 0,75 × DPR en la escena.
- Siempre se mantienen:
  - siluetas y colores de criaturas y armas;
  - contraste mínimo;
  - interfaz HTML a resolución nativa (ya lo está).
- Se proponen **texturas KTX2/Basis**: `basis_universal` (Apache-2.0) y el `KTX2Loader` de three.js (MIT). Reducen la memoria de GPU 4–8 veces. Se decide en la entrega de rendimiento, con medida antes y después.
- Todo sistema nuevo declara su coste (llamadas, memoria y CPU por fotograma) y pasa `bench-scenes.mjs` sin superar el presupuesto.

## ADR-011: Integración por eventos (Aceptada)

`src/events.js` es el contrato entre la jugabilidad y la presentación. Los sistemas nuevos (habilidades, jefes, fabricación, refugios) **emiten eventos**, y audio, interfaz, director y pruebas **escuchan**. Ningún oyente cambia las reglas del mundo. Los nombres nuevos de evento se añaden al catálogo del encabezado de `events.js`.

## ADR-012: Pruebas y entregas (Aceptada)

- Cada sistema nuevo trae:
  - una prueba de lógica en Node (sin navegador);
  - una prueba de integración con puppeteer, si toca la interfaz o el render.
- Antes de cada commit de código, en verde: `test-slots`, `test-coop-slots`, `test-gameplay`, `test-mobile` y la prueba del sistema tocado. Si la entrega toca red, también `test-coop`.
- Los informes distinguen siempre:
  1. prueba automática;
  2. clientes independientes;
  3. dispositivo físico.

  Ningún resultado se declara sin haberlo ejecutado.
- Un commit por sistema o corrección, con mensaje descriptivo. Sin reescribir el historial.

## ADR-013: La expansión es una rejilla continua con carga dinámica por bloques (Aceptada, Misión 3 · Fase 3)

**Sustituye en parte a ADR-002**: la parte de «una sola región cargada a la vez» y el «cambio de región por puertas con pantalla de transición». **Se mantiene** de ADR-002:

- la Región 1 idéntica;
- los ids estables `rNN.sNN`;
- los sectores agrupados en regiones;
- la meta de ~100 sectores.

**Contexto.**

- La Misión 3 pedía:
  - triplicar la superficie explorable;
  - sectores modulares con ids estables;
  - topología rica: un solo sentido, cerrados, secretos, verticales, sellados y bucles;
  - carga dinámica pensada para el móvil;
  - **sin** cambiar las dimensiones ni la estructura del laberinto existente;
  - **sin** perder las partidas.
- Medimos dos caminos:
  1. Una región por vez con transición, como ADR-002. Obliga a reescribir el ciclo de vida del render, de la IA, del audio y del cooperativo alrededor de un «cambio de mundo», y a guardar varias regiones a la vez.
  2. Una sola rejilla ampliada en la que la Región 1 ocupa la esquina de siempre y la expansión se añade al este y al sur, en forma de L. El render se construye por bloques.
- Con el segundo:
  - la Región 1 se dibuja como siempre;
  - la expansión, que es lo nuevo, se carga por bloques de 48 u según la distancia y la visibilidad;
  - la rejilla de CPU pasa de 4,4 MB a 13,9 MB (medido en Node, 8 semillas);
  - generar el mundo pasa de ~10 ms a ~50–130 ms.

  Ambas cifras caben en el presupuesto de un móvil, y no hay pantallas de carga.

**Decisión.**

- **Una sola rejilla** de unas 726–750 × 594–630 celdas físicas, según la semilla.
  - `w.r1` es el rectángulo de la Región 1.
  - Generación, RNG, celdas, objetos y Grievers de la Región 1: **idénticos**, comprobado con `tools/r1-golden.json` en 8 semillas.
  - Lo nuevo (`src/worldx.js`) usa flujos de azar propios: `streamRng(seed, 'link:'+id)`, etc.
- **Catálogo declarativo** en `src/data/regions.js`: regiones, sectores, biomas y enlaces, con ids estables. `src/sectors.js` lo consulta y lo valida (`validateCatalog`).
  - **Enlaces**: `open`, `door` (palanca), `shortcut`, `secret`, `collapsed`, `locked` (nivel), `oneway`, `vertical` (escotilla) y `sealed` (regiones futuras).
  - Los números de sector 0..8 son de la Región 1; el 255 es «fuera».
- **Render**: la Región 1 se construye al empezar. La expansión, por bloques, con `SectorStream` (`src/stream3d.js`):
  - un radio cercano del perfil (`streamNear`);
  - más allá, solo los bloques visibles para la oclusión;
  - liberación con histéresis;
  - presupuesto de ms por fotograma (`streamMs`);
  - un tope de bloques (`streamMax`).
- **Criaturas de la expansión**: se añaden **al final** de `game.grievers`, así que los índices de siempre, el cooperativo y la pareja del Pálido no cambian.
  - Se aparcan (no piensan) fuera de `PARK_R` y despiertan cerca de su sector.
  - Los sistemas de la Región 1 las ignoran (`g.sid`).
- **Guardado**:
  - `wx` (estado de la expansión por **id estable**: portones por id de enlace; cofres, restos y vetas por id de punto de interés; bajas por id de criatura);
  - `seenW` (ancho del mapa visto, para reubicarlo si cambia el ancho).

  Las partidas antiguas, sin esos campos, cargan en el mundo ampliado con todo su progreso (`tools/test-oldsave.mjs`).
- **Cooperativo**: mensaje `xg` y campo `xg` del `init`, ambos por id de enlace. Los cofres son por cliente, como los restos de la Región 1.
- **Versión del generador**: `XGEN_VERSION` (`w.xgenVersion`). Si cambia el generador de una región existente, sube su versión. Las regiones nuevas (biomas de la Misión 4) se **añaden** al catálogo; no se reordenan las existentes.

**Consecuencias.**

- Crecer mucho más (≈ 100 sectores) en una sola rejilla subiría la memoria de forma lineal: unos 30 bytes por celda física con los dos pisos.
  - Cuando la rejilla pase de ~1,5 M celdas, se divide en **páginas de rejilla** (misma API `typeAt`, `circleBlocked`…) o se recupera la transición de ADR-002 entre grupos de regiones.
  - El render por bloques ya no depende de esa decisión.
- `seen` del mapa crece con la rejilla (2 × W × H bytes). Se guarda reubicado por filas cuando cambia el ancho.
- El rectángulo sudeste de la L queda vacío, porque es roca. Ocupa memoria pero no se dibuja.
- **Navegación de criaturas.** El A* de `src/ai/nav.js` cubría solo la rejilla lógica de la Región 1. En la expansión, las criaturas se quedaban sin ruta. Ahora tiene una rejilla extendida (`buildExt`) que cubre el mundo entero:
  - en la Región 1 reutiliza la rejilla lógica de siempre, así que las rutas son idénticas (300/300 en 4 semillas, `tools/test-nav.mjs`);
  - en la expansión lee de la rejilla física el tipo de cada celda de 6 u, su punto de paso y si se puede ir a la vecina;
  - los portones entran en la firma de la caché de rutas.

  Al pasar al catálogo de ~100 sectores, esta rejilla crece igual que la física (unos 3 bytes por celda de 6 u y piso).

## ADR-014: Biomas declarativos en tres capas: datos, lógica determinista y presentación por bloques (Aceptada, Misión 4A)

**Problema.** Hasta la M3 un «bioma» era solo un índice de materiales (`world.biome`, de 0 a 5) con unos pocos números sueltos: niebla en `render3d.js` `ATM`, densidades en `wallflora3d.js` y `walldecor.js`, mezcla de sonido en `ambience.js`. La M4 pide cinco biomas que se distingan de verdad, con su geometría, vegetación, luz, niebla, partículas, agua, audio, día y noche, presupuestos y transiciones. También pide poder añadir más biomas sin rehacer los sistemas.

**Alternativas consideradas.**
1. Generar un laberinto distinto por bioma, con regiones nuevas. *Descartada:* exige cambiar la estructura y no aprovecha la expansión de la M3.
2. Cambiar solo colores y niebla según el bioma. *Descartada:* el propietario lo prohíbe expresamente («no quiero el mismo escenario con diferentes colores»).
3. **Catálogo de datos más una capa lógica de terreno y accesorios, y una capa de presentación que se carga por bloques.** *Elegida.*

**Decisión.**
- **Datos.** `src/data/biomes.js` (`BIOME_CATALOG`, `TILES`) es la **única fuente de verdad** de cada bioma: identidad, paleta, materiales por casilla de material (`tile`), reglas de vestido (`dress`), luz y niebla de día y de noche, partículas, agua y barro, audio (camas y sonidos puntuales de día y de noche), peligros, recursos, criaturas compatibles, puntos de interés, acceso, peligro, presupuestos y transiciones. `regions.js` `BIOMES` queda como vista de compatibilidad derivada del catálogo.
- **Los cinco biomas principales:** `bosque`, `pantano`, `ruinas`, `cavernas` y `fortaleza`.
  - **Región 1** (sin tocar su estructura ni su azar):
    - los sectores de material «Clásico» (musgo) son el **Bosque del laberinto**;
    - los de «Ruinas» (arena) pertenecen a **Ruinas antiguas**;
    - los «Industriales» y CRUEL siguen como biomas heredados.
  - **Las Ruinas Exteriores** reparten los cinco biomas por sectores (ver `regions.js`).
  - Los sectores que cambian de bioma conservan su contenido de la M3 (vetas y variedad de criaturas) mediante `legacyBiome`. Así las partidas guardadas no ven cambiar nada de lo que ya existía.
- **Lógica.** `src/biomeworld.js` calcula, **con su propio flujo de azar** (ADR-004) y sin three.js, tres cosas:
  - el **terreno**: agua somera y barro en el pantano, con **caminos secos** garantizados entre las entradas de cada sector;
  - los **accesorios** de cada bloque;
  - los **obstáculos** que las colisiones conocen.

  Es determinista con la semilla, así que el cooperativo ve lo mismo en todos los clientes. En la Región 1 solo se colocan accesorios **sin colisión** (raíces, hojas, lianas, helechos): su jugabilidad y sus rutas no cambian.
- **Presentación.** `src/biome3d.js` dibuja cada bloque de 32×32 celdas cerca de la cámara (como `wallflora3d.js`):
  - fusiona la geometría por material, con un máximo de unas 6 llamadas de dibujo por bloque;
  - materiales y geometrías compartidos, creados la primera vez que hacen falta;
  - lo libera al alejarse, con `dispose`;
  - densidad y alcance según el perfil gráfico.
- **Atmósfera y sonido.** Se **mezclan según la influencia** de los biomas cercanos (`biomeworld.influence`, en una rejilla gruesa de 4 u y un radio de 24 u). Las transiciones son graduales, no un cambio brusco al cruzar un portón.

**Ventajas.**
- Un bioma nuevo es una entrada de datos (y, si hace falta, materiales nuevos en `TILES`), sin tocar el motor.
- No cambia el azar del mundo existente.
- El coste está acotado por bloque y por perfil.

**Limitaciones.**
- Los accesorios con colisión se colocan pegados a los muros o en las esquinas, para no cerrar nunca un paso. No se colocan en mitad de un pasillo.
- El agua es un plano con un sombreador sencillo, sin reflejos reales.

**Consecuencias.**
- `world.circleBlocked` consulta también los obstáculos de la capa de biomas (`w.bio`), solo fuera de la Región 1.
- El jugador camina algo más despacio en el agua y el barro: un 18 % y un 12 % menos.

**Archivos afectados.**
- Nuevos: `src/data/biomes.js`, `src/biomeworld.js`, `src/biome3d.js`.
- Cambiados: `regions.js`, `worldx.js`, `world.js`, `render3d.js`, `stream3d.js`, `textures.js`, `walldecor.js`, `wallflora3d.js`, `audio/ambience.js`, `player.js`.

**Reversible.** Borrar la capa (`w.bio = null`) deja el mundo de la M3. Los ids, el guardado y la estructura no dependen de ella.

## ADR-015: Exploración en dos fases sobre el mundo de la M3: salas talladas en bolsas y estado dentro de la expansión (Aceptada, Misión 4B)

**Problema.** La M4B pide que los biomas merezcan la pena explorarse: secretos con pistas, cámaras del tesoro, recursos por bioma con rareza y utilidad, peligros que avisan, criaturas que encajan con su bioma, narrativa ambiental y un mapa que no destripe nada. Y todo sin cambiar las dimensiones ni la estructura del laberinto, sin tocar la Región 1, sin romper las partidas guardadas y sin que el cooperativo vea mundos distintos.

**Alternativas consideradas.**
1. Añadir salas nuevas ampliando el mapa. *Descartada:* cambia las dimensiones del mundo.
2. Tallar salas en las masas de muro. *Descartada:* el prototipo no encontró ni un sitio (los muros de la M3 son de una celda lógica).
3. **Aprovechar las «bolsas» de pasillos sin salida que ya existen** (subárboles colgados de un punto de articulación), cerrarlas con un portón oculto y amueblarlas. *Elegida.*

**Decisión.**
- **Datos.** `src/data/exploration.js` es la única fuente de verdad de la M4B:
  - `POI_TYPES`, `RESOURCES` (20 recursos con nombre, icono, bioma, rareza, valor, procedencia, uso actual y uso previsto en misiones futuras);
  - `HAZARDS`, `SECRET_KINDS`, `BIOME_EXPLORE` (qué recursos, peligros, secretos, historia y criaturas tiene cada bioma);
  - `CREATURE_RULES`, `DIFF_EXPLORE` (efecto de la dificultad) y `LORE` (textos de la Expedición de Ivo y de los Primeros).
  - `validateExplore` comprueba la coherencia con `BIOME_CATALOG`.
- **Lógica determinista en dos fases** (`src/exploreworld.js`, sin three.js, `EXGEN_VERSION = 1`):
  1. **Antes de la capa de biomas:** busca bolsas con el algoritmo de Tarjan (iterativo) sobre la rejilla lógica de cada sector: subárboles de 24 celdas como máximo, sin escotillas, puntos de interés ni entradas, con la celda de articulación recta. Elige 1 o 2 por sector (2 si el peligro es ≥ 3). La boca se convierte en un **portón oculto** (`w.gates`, `kind:'hidden'`, `ex:true`) que reutiliza el motor de portones de la M3 (colisión, animación, guardado y cooperativo) y deja la sala en una máscara.
  2. **Después de la capa de biomas:** amuebla cada sala (cámara o alijo, disparador, mecanismo o piedras de símbolo con su inscripción) y reparte peligros, nodos de recurso, el recurso raro, la historia ambiental y los guardianes.
  - Cada paso usa su propio flujo de azar (`m4b:secret:…`, `sector:…`): **misma semilla ⇒ mismo mundo** en todos los clientes.
  - `biomeworld` trabaja sobre una copia de la rejilla con la máscara puesta a muro: la vegetación no invade las salas y los caminos secos no pasan por ellas.
- **Estado.** `src/discovery.js` guarda su estado **dentro del de la expansión** (`game.wx.state.ex`: `found`, `done`, `taken`, `sym`, `haz`, `hint`).
  - Viaja con la misma ranura individual y nunca toca los datos del cooperativo.
  - Las partidas antiguas cargan con un estado vacío. Si el jugador estaba dentro de una sala que ahora existe, esa sala se abre sola.
  - Las recompensas salen de un azar determinista (semilla, dificultad e id): recargar no cambia ni duplica nada.
- **Presentación.** `src/discovery3d.js` construye las piezas por bloques desde `stream3d`, igual que los cofres de la M3, con geometrías y materiales compartidos. La pista de cada secreto está en el propio muro (sus hojas se abren con el portón), nunca en un icono flotante.
- **Dificultad.**
  - En Fácil y Normal los peligros nunca rematan.
  - En Difícil y Pesadilla no matan de un golpe a quien tenga más del 40 % de la vida.
  - En Fácil los guardianes duermen; en Pesadilla aguantan un 50 % más.
  - El botín cambia con `loot` y `rareChance`. El «Sello de los Primeros» solo existe en Pesadilla (`variants.sanitizeGear` lo retira en las demás dificultades).

**Ventajas.** No cambia ni una celda fuera de los sectores de la expansión ni el azar de la M3/M4A (`test-sectors` y `test-nav` siguen pasando). Reutiliza portones, guardado y sincronización existentes. Un bioma nuevo solo necesita una entrada en `BIOME_EXPLORE`.

**Limitaciones.**
- Las salas tienen la forma de los pasillos que ya había (no son habitaciones cuadradas).
- El número de secretos depende de la semilla (entre 12 y 17 en las semillas probadas).
- Los guardianes son criaturas de la M3 con correa corta (no son especies nuevas). **No se añaden criaturas**: una de las que ya reparte la M3 en el sector, la más cercana, pasa a guardar la cámara o el raro, y siempre quedan al menos dos patrullando (relevo 2: antes se creaban 12 nuevas, y `test-oldsave` lo detectó).

**Archivos afectados.**
- Nuevos: `src/data/exploration.js`, `src/exploreworld.js`, `src/discovery.js`, `src/discovery3d.js` y `tools/test-explore.mjs`.
- Cambiados: `world.js`, `biomeworld.js`, `expansion.js`, `game.js`, `player.js`, `entities.js`, `stream3d.js`, `render3d.js`, `minimap.js`, `camp.js`, `ui.js`, `explore.js`, `variants.js`, `index.html` y `styles.css`.

**Reversible.** `World.noExplore = true` (o `w.ex = null`) deja el mundo de la M4A. El estado `wx.state.ex` se ignora sin errores.

## ADR-016: Agarre de armas por familia: datos, encaje calculado con la mano e IK sobre la animación (Aceptada, Misión 5A)

**Problema.** En el personaje con esqueleto (tercera persona y cooperativo), el arma iba pegada al hueso de la mano con un giro fijo por arma.
- Las muñecas quedaban rotas.
- La hoja atravesaba el muslo al correr.
- Las armas a dos manos solo tenían una mano.
- La lanza clavaba por dentro del tronco.
- El arco no tensaba la cuerda.
- Las armas guardadas no se veían.

La M5A pide un agarre creíble para todas las familias, con configuración modular, sin cambiar el motor ni el rendimiento en móvil, y con un calibrador interno.

**Alternativas consideradas.**
1. Un giro y un desplazamiento a mano por arma y por animación. *Descartada:* son decenas de números frágiles, y cada clip nuevo vuelve a romper la muñeca.
2. Animaciones propias por arma hechas en Blender. *Descartada:* no hay presupuesto ni artista, pesan, y la mecánica tiene que ser nuestra.
3. **Una capa procedural sobre los clips de UAL:** datos por familia, encaje calculado con los huesos de la mano e IK de dos huesos hacia una postura objetivo. *Elegida.*

**Decisión.**
- **Datos** (`src/data/grips.js`, la única fuente de verdad):
  - **`GRIP_FAMILIES`**: `blade1h`, `dagger`, `heavy1h`, `heavy2h`, `polearm`, `staff`, `bow` y `shield`. `dagger` y `staff` heredan de otra familia con `base`. Cada familia define:
    - la mano principal y la secundaria (`off`: distancia por el mango y estados en los que agarra);
    - el encaje (`socket`) y el cierre de los dedos;
    - el peso;
    - las posturas por estado de marcha y combate (`idle`, `walk`, `run`, `ready`, `block`, `tired`);
    - los golpes propios (`attack.moves`: `wind`, `act`, `rec`);
    - la vaina (`stow`: hueso y postura).
  - **`WEAPON_GRIPS`**: asigna cada arma a su familia y puede sobrescribir cualquier campo (largo, equilibrio, inclinación). `validateGrips()` comprueba la coherencia.
- **Lógica** (`src/grips.js`, sin estado global):
  - el marco de la mano sale de sus propios huesos: muñeca → nudillos, meñique → índice y normal de la palma;
  - el mango cruza la palma y la hoja sale por el lado del pulgar;
  - cuando la postura no fija el lomo, el giro de la hoja es el que deja la muñeca más recta (`naturalUp`), elegido con una IK predictiva de dos pasos que no escribe en los huesos;
  - la IK de dos huesos (`twoBoneIK`) lleva el agarre a la postura con un codo de referencia;
  - la mano secundaria se coloca sobre el mango (`applyOffHand`);
  - los dedos se cierran sobre el mango;
  - la vaina se mide desde la postura de reposo del hueso (`buildStow`, guardada en `userData.stowRest`), para que no dependa del fotograma en que se equipa.
- **Animación** (`src/actor3d.js`):
  - la capa se mezcla sobre el clip de UAL según la marcha y la guardia;
  - durante un golpe propio, la capa manda del todo; la fase se calcula con `atkPhase` y se suaviza en `u._atkLayer`;
  - las dos estocadas usan el clip `Punch_Cross`, para que el tronco mire al frente y la pierna no choque con el asta;
  - el arma se cuelga cada fotograma de su encaje si se empuña, de su vaina si se lleva (`p.weapons`), y si no, se oculta.
  - Arco (`src/viewmodel.js`): `bowDraw` tensa la cuerda. Al soltar, la cuerda vuelve con una vibración amortiguada de 0,22 s. Lo mismo en primera persona.
- **Herramientas:**
  - `tools/armas.html`: banco de calibración interno, con 6 cámaras, cuerpo masculino y femenino, cualquier arma y estado, ajuste en vivo y copia de los datos;
  - `tools/test-grips.mjs`: prueba automática de los datos, de 300 posturas (más 71 con la Corredora) (contacto mano–mango y doblez de muñeca), del cuerpo femenino, de las vainas, de la segunda mano y de la vuelta de la cuerda;
  - `tools/shots-armas.mjs` y `tools/shots-juego-armas.mjs`: capturas en el banco y en partida.
  - El banco no se publica: `.vercelignore` excluye `tools/`, y el APK ya lo excluía.

**Ventajas.**
- Un arma nueva es una línea en `WEAPON_GRIPS`; una familia nueva es un bloque de datos.
- El agarre sobrevive a los clips nuevos.
- No hay recursos nuevos ni dependencias.
- No se toca la Región 1, el guardado ni el cooperativo: el arma visible ya se sincronizaba.
- Coste medido en la CPU del contenedor (no es un móvil): `animateActor` pasa de unos 0,04 ms con los puños a 0,05–0,07 ms con arma, y unos 0,12 ms durante la estocada o el tensado del arco.

**Limitaciones.**
- Las posturas siguen siendo una aproximación a un clip pensado para otro gesto: con algunos clips de UAL la otra mano queda menos natural.
- La comprobación de choques es por posturas probadas, no física. El peor contacto medido es de 0,6 cm, y la peor muñeca, 70° (hacha de área agotada).
- No se ha probado en un móvil físico.

**Archivos afectados.**
- Nuevos: `src/data/grips.js`, `src/grips.js`, `tools/armas.html`, `tools/armas.js`, `tools/test-grips.mjs`, `tools/shots-armas.mjs`, `tools/shots-juego-armas.mjs` y `.vercelignore`.
- Cambiados: `src/actor3d.js`, `src/viewmodel.js` y `src/character3d.js`.

**Reversible.** Todo está en código y datos, sin estado guardado: revertir los commits M5A del agarre devuelve el encaje fijo anterior, y las partidas no cambian. Un arma que no figura en `WEAPON_GRIPS` usa la familia `blade1h`.

## ADR-017: Parkour como capa de volúmenes sobre la rejilla 2D, con bloqueo según quién se mueve (Aceptada, Misión 5B)

**Problema.** La M5B pide saltar, agacharse bajo techos bajos, superar muros bajos, trepar a plataformas, agarrarse a bordes y escalar, además de refugios y rutas alternativas que sirvan en una persecución. Todo con utilidad real en el mundo y sin cambiar el motor, la Región 1 ni las partidas guardadas. El mundo es una rejilla 2D de casillas (`T.WALL`, `T.FLOOR`…), con muros monumentales de 9–16 u y sin altura para el jugador.

**Alternativas consideradas.**
1. Física 3D completa (colisionadores de malla, gravedad para todo). *Descartada:* rehace el movimiento, la IA, la navegación y el guardado, y es cara en un móvil.
2. Tallar los obstáculos en la rejilla (casillas nuevas). *Descartada:* cambia el consumo de azar y la rejilla de la Región 1 y de las partidas guardadas, y una casilla de 1 u no puede ser «bajo para un Griever común y alto para un Bruto».
3. **Una capa de volúmenes (cajas con altura) encima de la rejilla, con su propio azar, que bloquea según quién se mueve.** *Elegida.*

**Decisión.**
- **Capa** (`src/parkour.js`, `buildParkourLayer`): cajas `{x0,y0,x1,y1,h}` de cuatro clases (`PK.LOW` saltable, `PK.PLAT` plataforma, `PK.CRAWL` paso bajo con techo, `PK.STONE` piedras del pantano) y caras escalables por lado (`climb`, máscara N/E/S/O). Plantillas por bioma (bosque, pantano, ruinas, cavernas, fortaleza) colocadas por fases: refugio con fogata, estructuras de 3 alturas con cofre y mirador, escondites tras un paso bajo y obstáculos de pasillo. Azar propio (`hash32(seed, …)`): la rejilla, el azar de la Región 1 y `test-sectors` no cambian. En la Región 1 sólo hay un campo de entrenamiento en el Área (torre-mirador, tronco y cobertizo), lejos de la fogata, la Caja, los puestos y las escotillas. Índice espacial por cubos de 8 u.
- **Bloqueo según quién se mueve:** `world.circleBlocked` consulta `pk.blocked(f, x, y, r, world.pkCtx)` al final. El que se mueve pone su contexto alrededor de su paso: el jugador (`{who:'player', z, crouch}`: pasa por encima si su altura llega y por un paso bajo si va agachado), cada Griever (`{who:'griever', v}`: el común y el Acechador saltan lo bajo; el Bruto no salta ni repta; el Escupidor no repta) y, por defecto, todos los demás como un Griever común (sólo les bloquean las plataformas).
- **Movimiento** (`src/moveset.js`, máquina de estados `ground → air → vault | mantle | hang → ledgeUp | climb`): altura `p.z` con gravedad, coyote y búfer de salto; `probe` decide la acción delante (superar ≤ 1,25 m, subir ≤ 1,35, agarrarse ≤ 2,35, escalar sólo caras marcadas); caídas por tramos (frenada, rodar con impulso, daño). El aguante paga cada acción; sin aguante te sueltas.
- **Partida** (`src/pkgame.js`): cofres en alto (botín de la expansión, una vez), miradores (cartografían por rayos que se paran en los muros), descanso junto al fuego (nunca con una amenaza cerca), refugios en `expansion.refugeAt`, criaturas que se cansan si estás en alto fuera de su alcance y escondites.
- **Dibujo** (`src/parkour3d.js`): cada sitio se construye cerca de la cámara (95 u) y se libera lejos (135 u), con geometrías fusionadas por material; las caras escalables llevan siempre asideros claros y cuerdas o enredaderas (lenguaje visual). La cámara choca con las estructuras.
- **Guardado:** sólo campos opcionales (`pk`: cofres y miradores; `markers`: marcas del mapa). El estado del movimiento no se guarda. Al cargar una partida de antes, nada queda dentro de una estructura nueva (`_pkSettle`).

**Ventajas.**
- No se toca la rejilla ni el azar del mundo; la Región 1, las partidas guardadas, el cooperativo y la navegación siguen igual.
- Las rutas de escape salen solas: un Bruto no cruza un tronco ni un paso bajo; el jugador sí.
- Coste pequeño: construir la capa 10–50 ms una vez; una consulta, unos µs; dibujo sólo de lo cercano.

**Inconvenientes.**
- La navegación de las criaturas no conoce la capa: un Bruto que choca con un obstáculo de pasillo se atasca y acaba dándose la vuelta (vigilancia de progreso y `pickWander`); no busca un rodeo inteligente.
- Las alturas son de la capa: los muros del laberinto no se escalan (decisión de diseño: protege las puertas, los guardianes y la progresión).

## ADR-018: Una sola cámara jugable (3.ª persona) y luz de área sin luces dinámicas nuevas (Aceptada, Misión 6A · complemento)

**Contexto.** El propietario decidió retirar la cámara en primera persona: no resultaba cómoda y obligaba a mantener un segundo juego de brazos, poses y agarres (`viewmodel.js`, `fparms.js`, armadura de 1.ª persona). Además pidió una segunda herramienta de luz, alrededor del personaje y con las manos libres, que no hundiera los fps del móvil.

**Alternativas (luz).**
1. Una PointLight nueva para el farol del jugador y otra por compañero. *Descartada:* three.js calcula todas las luces en cada píxel de cada material iluminado, y cambiar cuántas hay recompila los sombreadores (tirones).
2. Luz con sombras. *Descartada:* una PointLight con sombras dibuja la escena seis veces.
3. **Reutilizar la PointLight de relleno de la linterna como luz del farol, y un grupo fijo de luces para los compañeros, con halos en el suelo para el resto.** *Elegida.*

**Decisión.**
- **Cámara:** `renderer.mode` es siempre `'third'`; `setCameraMode()` se conserva para llamadas antiguas y siempre deja la tercera persona. Se borran `src/viewmodel.js`, `src/fparms.js` y `fpArmorParts`. Las fábricas de armas compartidas pasan a `src/weaponmodels.js`. Se mantienen las cámaras especiales: la subida en la Caja, la cinemática del título y la cámara al hombro del arco.
- **Cámara de 3.ª persona** (`render3d._updateCamera`): altura seguida con suavidad (el salto no la hace rebotar), encuadres para agacharse y trepar, brazos alternativos por encima del hombro y de la cabeza en espacios reducidos (distancia mínima de 1,05 m) y alejamiento con espera y muelle de amortiguación crítica. Si un muro empuja la cámara contra el cuerpo, este se oculta.
- **Luz:** catálogo en `src/data/lights.js` (linterna, farol y las fuentes previstas para la 6B), lógica en `src/lightsources.js` (`p.lampOn`, consumo de la batería compartida, oscuridad) y dibujo en `src/lightrig.js`. Para los compañeros hay **una** luz extra fija (`LIGHT_POOL = 1`) en todos los perfiles; el perfil solo decide si se usa (bajo 0, el resto 1). *Corrección del cierre:* al principio el grupo era de 0, 1, 2 o 3 luces según el perfil. Como la calidad automática baja de perfil sola al empezar (alto → medio → bajo), cada cambio de número de luces recompilaba todos los sombreadores: tirones de ~2 s y 124 programas, frente a 84 en M5B. Con el grupo fijo son 83. El modelo del farol es propio (`src/designs/lantern.js`) y cuelga de la cadera derecha.
- **Controles:** el acceso rápido «cam» pasa a ser 🏮 FAROL (las configuraciones guardadas se migran) y la tecla V enciende el farol. No se añade ningún botón nuevo.

**Ventajas.**
- El farol no cuesta nada en la calidad baja: no hay luces nuevas ni sombreadores nuevos (`test-camara` lo comprueba).
- La 6B añade fuentes de luz con datos, y la 6C puede leer `fear` y el alcance.
- Hay un solo sistema de cámara y de animación de armas que mantener.

**Inconvenientes.**
- Con el farol encendido, la linterna pierde su relleno cercano: el farol lo sustituye con creces.
- En calidad baja, los faroles de los compañeros solo brillan y dejan un halo: no iluminan los muros de verdad. En las demás, solo uno (el de más prioridad y más cerca) ilumina de verdad.
- En calidad baja la escena tiene una PointLight más que en M5B (10 frente a 9), siempre a intensidad 0: es el precio de no recompilar al cambiar de perfil.
