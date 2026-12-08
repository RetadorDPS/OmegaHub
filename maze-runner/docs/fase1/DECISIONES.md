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
