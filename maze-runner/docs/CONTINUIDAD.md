# Maze Runner: documento central de continuidad

> **Arte 07 · 14-dic-2026.** Rama independiente `codex/arte-07`, ejecutable `afcc4c5` sobre 6e31d99 y la base funcional 9b60b5b. Validación y publicación a cargo de Claude. [Procedimiento](../DESPLEGAR_CON_CLAUDE.md) · [Pruebas y guardianes pendientes](../docs/codex/arte-07/README.md). No desplegado por Codex.

> **Arte 06 · entrega 3 para validar sobre f7c5.** Codex publicó `80c6503` en la rama artística `codex/arte-06`. Claude valida y despliega. Leer `maze-runner/DESPLEGAR_CON_CLAUDE.md` y `maze-runner/docs/codex/arte-06/tercera/README.md`. Faltan pruebas en teléfono de adaptación, gestos y temperatura. La entrega 2 ya se incorporó a f7c5.


> **Arte 06 · Caja del Área · candidato de integración** en `codex/arte-06`, ejecución `4f28433` sobre v25.1. Codex integra arte y mide por escena. Claude valida la propuesta de entrega diaria, conecta el porte comercial, mide en teléfono y publica. [Criterios permanentes](codex/arte-06/ESTANDAR.md) · [Contrato, evidencias y límites](codex/arte-06/caja/README.md).

> **Integración Arte 05 · 13 de diciembre de 2026.** Arte 05 lote 3 de Codex (`47fbfe11`) está integrado en `claude/funny-edison-k3a4i4` con la puerta de las altas de L3 y la integración funcional de zorro, lince y oso. Estado, pruebas, Previews y promoción: **[INTEGRACION_CLAUDE.md](codex/arte-05/INTEGRACION_CLAUDE.md)** (documento de coordinación con Codex). Producción sigue en `a334e17` (`f7c1`) hasta que el propietario apruebe la Preview B.

> **Entrada para agentes nuevos:** `CLAUDE.md` → `docs/continuidad/PUNTO_DE_REANUDACION.md` → `docs/continuidad/EMPEZAR_AQUI.md` (índice con una fuente de verdad por tema). Este archivo es el **mapa técnico** (módulos, datos persistentes, pruebas).
>
> **Lee esto antes de tocar el proyecto.** Resume qué hay, dónde está, qué no se puede romper y en qué orden se construye lo siguiente. Si una entrega cambia algo de lo que se dice aquí, actualiza este archivo en el mismo commit.
>
> Documentos relacionados:
>
> | Documento | Contenido |
> |---|---|
> | `docs/fase1/AUDITORIA.md` | Auditoría técnica completa (Fase 1 · Entrega 1) |
> | `docs/fase1/DECISIONES.md` | Decisiones de arquitectura (ADR). **Son vinculantes.** |
> | `docs/fase1/RECURSOS.md` | Recursos gratuitos investigados y su licencia verificada |
> | `docs/fase1/PLAN_ENTREGA2.md` | Lista exacta de archivos y sistemas de la siguiente entrega |
> | `docs/LICENCIAS.md` | Registro de licencias de **cada** archivo incluido |
> | `docs/INFORME_*.md` | Informes de cada misión anterior (historia del proyecto) |
> | `docs/PROTOCOLO.md` | **Protocolo de trabajo autónomo por misión** (auditoría previa, pruebas, medidas, cierre). Vinculante. |
> | `docs/fase2/INFORME_E2.md` | Dificultad, muerte e integridad |
> | `docs/fase3/INFORME_M3.md` | Misión 3: expansión del mundo y sectores (Las Ruinas Exteriores) |

Última actualización: Fase 3 · Misión 3 (expansión del mundo y arquitectura de sectores), diciembre de 2026.

---

## 1. Qué es y dónde vive

| | |
|---|---|
| Juego | Supervivencia y exploración en un laberinto (inspirado en la película), 1.ª y 3.ª persona, móvil primero. |
| Carpeta | `maze-runner/` dentro del monorepo `RetadorDPS/OmegaHub`. El resto del repo (Next.js, Prisma…) es **otro producto** (RETADOR); no se toca. |
| Rama de trabajo | `claude/funny-edison-k3a4i4`. No hay PR a `main`. |
| Web | Vercel, proyecto `maze-runner-laberinto` (`prj_w7kQAxMjScFA8B5HJA9yrAKBueob`) → https://maze-runner-laberinto.vercel.app. Sitio estático, sin compilación. |
| APK | GitHub Actions `.github/workflows/maze-apk.yml` (Capacitor 6.2, `com.retador.mazerunner`) → Release `maze-runner-apk`. |
| Un solo archivo | `MazeRunner.html`, generado por `tools/build-single.mjs`. Arranca con `file://` desde el relevo 2 de la M4 (P-16): módulos ES por importmap a URLs blob y recursos embebidos (≈ 30 MB). Prueba: `tools/test-singlefile.mjs`. |
| Backend | Supabase. **Cooperativo:** RETADOR-STAGING (`lrgggrcxviseapzxydha`), esquema `coop`. **Ranking antiguo:** `ccapdpiqawpnqlyumgqh`, **inaccesible** (ver auditoría, P-03). |

## 2. Tecnología (comprobada en el código, no supuesta)

| Pieza | Qué es realmente |
|---|---|
| Lenguaje | JavaScript ES2020+ con **módulos ES nativos** del navegador. Sin TypeScript, sin bundler, sin framework. |
| Render | **three.js r169** vendorizado en `vendor/three.module.js` (+ `GLTFLoader`, `SkeletonUtils`, `BufferGeometryUtils`, `meshopt_decoder`). WebGL 2. |
| Física / colisiones | Propias, sobre la rejilla: círculo contra celdas (`world.circleBlocked`), puertas como rectángulos móviles. No hay motor de física. |
| Animación | `THREE.AnimationMixer` para cuerpos con esqueleto (Quaternius, 65 huesos) y animaciones UAL 1 y 2; IK procedural para patas de Griever y agarre de armas (la vista en 1.ª persona se retiró en la M6A, ADR-018). |
| IA | `src/ai/perception.js` (vista/oído/memoria) + `src/ai/nav.js` (A* sobre la rejilla lógica, con presupuesto por fotograma) + campo de flujo (`world.computeFlow`) para la persecución directa. |
| Audio | Web Audio propio (`src/audio/*`): voces limitadas, oclusión, reverberación por zona, música adaptativa dirigida por `director.js`. 309 archivos MP3 (CC0). |
| Datos | `localStorage` (partidas, ajustes, cooperativo). Supabase solo para el cooperativo. |
| Dependencias npm | Solo herramientas (puppeteer-core, sharp, gltf-transform, meshoptimizer). **El juego no instala nada en tiempo de ejecución.** |

## 3. Mapa de carpetas

```
maze-runner/
  index.html, styles.css, sw.js, manifest.webmanifest   ← entrada web/PWA
  MazeRunner.html                                       ← build de un solo archivo (generado)
  src/            ← todo el código del juego (29 354 líneas, 76 módulos)
    ai/           ← percepción y navegación
    audio/        ← motor de audio, catálogo, música, ambientes, criaturas
    designs/      ← modelos procedurales de equipo (arcos, espadas, cascos…)
  vendor/         ← three.js r169 y cargadores (no editar)
  models/         ← 8 GLB (actores, animaciones, Pálido, armas, naturaleza…), 4,5 MB
  textures/       ← 17 texturas PBR (CC0), 2,9 MB
  audio/          ← sfx, amb, music + manifest.json, 14 MB
  tools/          ← generadores de recursos, build, PRUEBAS (test-*.mjs) y bancos de medida
  docs/           ← informes, licencias, capturas, este documento
  Backend/Supabase/ ← SQL del cooperativo (+ rollback) y esquema antiguo del ranking
```

## 4. Módulos clave (dónde tocar cada cosa)

| Sistema | Archivo(s) | Notas |
|---|---|---|
| Bucle, estado, reglas | `src/game.js` (1 750 líneas) | Orquestador. Muerte `die()`, resurrección `revive()`, `startRun()`, `update()`, `saveNow()`. |
| Mundo / laberinto | `src/world.js` | **Región 1** (la de siempre): 3×3 bloques, 8 sectores + El Área, rejilla lógica dilatada ×6 (`DIL`), 2 pisos. Su rectángulo es `w.r1`, **idéntico** al de antes (huella `tools/r1-golden.json`). M3: la rejilla total crece a ~726–750 × 594–630 para la expansión. |
| Catálogo de regiones y sectores (M3) | `src/data/regions.js` (datos), `src/sectors.js` (consulta y `validateCatalog`) | Ids estables `rNN.sNN` y de enlace (`r01-r02.brecha`…). Regiones, biomas, sectores (peligro, fauna, botín, refugio, guardián), enlaces de 9 tipos. **Se añaden entradas; nunca se reordenan ni se reutilizan ids.** |
| Generador de la expansión (M3) | `src/worldx.js` | Las Ruinas Exteriores (`r02`, 12 sectores, en L al este y al sur) con flujos de azar propios. Portones (`w.gates`, `doorIdx ≥ 1000`), puntos de interés (`w.pois`), criaturas (`w.xspawns`), `w.sectors`. `XGEN_VERSION`. |
| Juego en la expansión (M3) | `src/expansion.js` (`game.wx`) | Descubrimiento de sectores, portones/palancas/rejas/grietas/sentido único, cofres, restos, vetas, refugios, criaturas por sector (aparcadas lejos), capa del mapa. |
| Render 3D | `src/render3d.js` + `*3d.js` | La Región 1 se construye entera al empezar; oclusión por bloques de 48 u (`visibility.js`). **M3:** la expansión se carga y libera por bloques con `src/stream3d.js` (`SectorStream`, presupuesto por perfil: `streamNear`, `streamMs`, `streamMax` en `profiles.js`). |
| **Cámara (M6A, complemento)** | `src/render3d.js` (`_updateCamera`, `_camHits`, `_camGuard`) | **Solo hay tercera persona** (ADR-018). Altura seguida con suavidad; brazos por encima del hombro y de la cabeza en espacios reducidos; distancia mínima de 1,05 m; alejamiento con muelle. Se conservan las cámaras especiales: la Caja, la cinemática y el arco al hombro. Prueba: `tools/test-camara.mjs`. |
| **Luz (M6A, complemento)** | `src/data/lights.js` (catálogo de fuentes de luz), `src/lightsources.js` (farol: `p.lampOn`, consumo, oscuridad), `src/lightrig.js` (luces extra por perfil y halos), `src/designs/lantern.js` (modelo) | La luz del jugador es la PointLight de relleno de la linterna: **no hay luces dinámicas nuevas**. Los compañeros: **una** luz extra fija en todos los perfiles (`LIGHT_POOL`; el perfil solo decide si se usa: bajo 0, el resto 1) y halo para el resto. **No cambies el número de luces de la escena en tiempo de juego:** three.js recompila todos los sombreadores (tirones de ~2 s; ADR-018). La 6B añade fuentes con datos; la 6C lee `fear` y `lightReach`. |
| Modelos de armas | `src/weaponmodels.js` | Fábricas compartidas (`makeWeapon`, arcos, flechas, desgaste visible). Sustituyen a `viewmodel.js`, retirado con la 1.ª persona. |
| Herramientas de desarrollo (M3) | `src/devtools.js` | Solo con `?dev=1`: sector actual, carga dinámica, criaturas, teletransporte, compuertas, validar catálogo. `window.__maze.dev`. |
| Perfiles gráficos | `src/profiles.js` | Bajo / Medio / Alto / Ultra + Automático por GPU. |
| Jugador y locomoción | `src/player.js`, `src/locomotion.js`, `src/gait.js` | |
| Combate | `src/combat.js` | Combos por arma, esquiva, arco con tensión, flechas especiales. |
| Criaturas | `src/entities.js` (Griever, 5 variantes), `src/griever3d.js`, `src/palido3d.js`, `src/animals3d.js` | |
| Navegación de criaturas | `src/ai/nav.js` (A* sobre celdas de 6 u), campo de flujo en `world.js` | **M3:** cubre el mundo entero (`buildExt`): en la Región 1 usa la rejilla lógica de siempre (rutas idénticas, `test-nav`); en la expansión, tipo y paso por celda leídos de la rejilla física; los portones cuentan. `PathFollower` recalcula si algo saca a la criatura de su ruta. **M6A:** `nav.point()` devuelve el centro de la baldosa ancla en las celdas físicas (antes, la esquina si el ancla era la (3,3)); `find(…, { raw: true })` no funde los tramos rectos. La escuadra (`squad.js`) se mueve con el contexto de parkour `npc`, toma el atajo recto solo si cabe el cuerpo, rodea objetos y, al atascarse, pide un camino fino por baldosas (`_finePath`). |
| Dificultad (E2) | `src/data/difficulty.js` (datos), `src/rules.js` (reglas) | **Única fuente de verdad** de la dificultad: jugador, Grievers, progresión, zonas, muerte, recompensas. Ver `docs/fase2/INFORME_E2.md`. |
| Muerte (E2) | `src/death.js` | Transacción: penalizadores registrados (`registerPenalty`), reaparición, mochila perdida. |
| Variantes de equipo (E2) | `src/variants.js` | Capas con origen sobre la pieza (`player.gearVar`); `sanitizeGear` al cargar. |
| Integridad (E2) | `src/integrity.js` + Supabase `mr.runs` | `runId`, `saveSeq`, huella, cementerio local, registro de corredores en el servidor. |
| Niveles | `src/rpg.js` | `DIFFICULTY` derivado de la tabla (campos antiguos conservados), XP→nivel (máx. 30), nivel de Griever. |
| Progreso emocional | `src/progress.js`, `src/director.js` | Objetivos, descubrimientos, rango, diario. |
| Exploración | `src/explore.js`, `src/explore3d.js` | Restos, trampas, escarabajos, tiza, notas. |
| Campamento / tienda / forja | `src/camp.js`, `src/gearstats.js` | Moneda ⚙, materiales, forja de Brann. M6A: tiendas del arsenal (Silas 1–2, Brann 3–5) y reparación básica. |
| **Equipamiento (M6A)** | `src/data/items.js` (catálogo: rarezas, familias, afijos, armas nuevas y únicas, pesos), `src/inventory.js` (ejemplares `p.gear`, `reconcile`, reserva, desgaste, reparación, arsenal de prueba), `src/gearcalc.js` (**única** calculadora de estadísticas, con topes), `src/loot.js` (botín por fuente y dificultad, únicas), `src/designs/arsenal.js` (modelos procedurales de armas y escudos) | Los campos de siempre (`bladeId`, `bowId`, `spearId`, `shieldId`, `armor[slot]`) siguen mandando; `reconcile()` crea o mueve el ejemplar. Con el equipo común sin desgaste los números son los de antes (`test-arsenal`). Ver `docs/fase6/INFORME_M6A.md`. |
| Compañero | `src/companion.js` | Ilan. |
| Final | `src/sequence.js`, `src/siege.js`, `src/doorrun.js`, `src/escape.js`, `src/cliff3d.js` | |
| Guardado | `src/save.js` (3 ranuras), `src/storage.js` (ajustes, ranking) | |
| Cooperativo | `src/coop.js`, `src/coopnet.js`, `src/coopui.js` | Anfitrión con autoridad. |
| Interfaz | `src/ui.js`, `src/controls.js`, `src/input.js`, `src/minimap.js`, `index.html`, `styles.css` | |
| Bus de eventos | `src/events.js` | Contrato entre jugabilidad y presentación. |

## 5. Datos persistentes: **NO ROMPER**

| Clave `localStorage` | Contenido | Escribe |
|---|---|---|
| `mazerunner.slot.1..3` (+ `.prev`) | Partidas individuales (formato `SAVE_FORMAT = 2`) | `save.js` |
| `mazerunner.slots.meta` | Ranura activa y registro de migración | `save.js` |
| `mazerunner.run.v1` / `.backup` | Partida antigua (solo lectura; nunca se borra) | — |
| `mazerunner.settings.v1`, `mazerunner.cfg.v1`, `mazerunner.name`, `mazerunner.diff` | Ajustes, backend, nombre, última dificultad | `storage.js`, `ui.js` |
| `mazerunner.scores.v1` | Ranking local | `storage.js` |
| `mazerunner.graveyard` | E2: corredores muertos en Pesadilla (`runId`…, `pending` hasta que el servidor lo sabe) | `integrity.js` |
| (dentro de cada ranura) | E2: `runId`, `runCreated`, `saveSeq`, `lock`; o una **lápida** `{ tombstone: true, … }` en la ranura y en su `.prev` | `save.js` |
| (dentro de cada ranura) | M3: `wx` (estado de la expansión por **id estable**: `disc`, `gates` por id de enlace, `chests`/`remains`/`mats` por id de punto de interés, `kills` por id de criatura, `secrets`, `marks`) y `seenW` (ancho del mapa visto; al cargar se reubica por filas). Opcionales: una partida sin ellos carga igual. | `save.js`, `expansion.js` |
| `mazerunner.coop.*` | Cooperativo: llave, sesión, preferencias, `ops.<sala>`, `save.<sala>` | `coop.js` |

**Regla de oro.** Una partida guardada se restaura **regenerando el mundo con la misma semilla** y aplicando encima lo guardado (`restoreRun`). Por eso **cualquier cambio en el orden de generación o en el consumo del RNG de `world.js` / `spawnEntities()` cambia el mapa de las partidas existentes.** Lo nuevo usa siempre RNG propio (ver ADR-004).

**M3:** las criaturas de la expansión se **añaden al final** de `game.grievers`, después de las de la Región 1, para no mover índices. Comprobación obligatoria tras tocar el mundo: `node tools/test-sectors.mjs` (Región 1 idéntica) y `node tools/test-oldsave.mjs` (una partida de la versión anterior sigue igual).

## 6. Puntos de recuperación (Git)

| Commit | Estado |
|---|---|
| `75a7dff` | Antes de la Fase 1: M4.3 cooperativo + rendimiento móvil (publicado). |
| Commit de esta entrega | Auditoría y documentación, más 3 correcciones (cooperativo/ranuras, audio del APK, WebSocket). |
| `2920694` | E2 publicada (dificultad, muerte, integridad). **Punto de recuperación anterior a la Misión 3.** |
| Commits `M3 · …` | Misión 3: catálogo y generador, carga dinámica, juego en la expansión, herramientas de desarrollo, pruebas y documentación. |

Para volver atrás sin perder historia: `git revert <commit>`. No se reescribe el historial de la rama.

## 7. Pruebas (ejecutar antes de cada commit que toque código)

Servidor estático en `:8010` (`python3 -m http.server 8010` en `maze-runner/`). Todas son reales: navegador Chrome con GL por software (SwiftShader). **No son un móvil.**

```
node tools/test-slots.mjs        # ranuras, migración, separación del cooperativo (Node puro)
node tools/test-coop-slots.mjs   # morir o ganar en cooperativo no toca las ranuras
node tools/test-difficulty.mjs   # E2: las 10 pruebas obligatorias de dificultad/muerte (+ Supabase real)
node tools/test-runs-server.mjs  # E2: registro de corredores en Supabase (cliente independiente)
node tools/test-gameplay.mjs     # partida completa: combate, muerte, victoria, huida
node tools/test-mobile.mjs       # táctil, orientación, joystick
node tools/test-m42-ui.mjs       # editor de controles e interfaz
node tools/test-audio.mjs        # audio
node tools/test-bowpad.mjs       # joystick del arco
node tools/test-coop.mjs         # cooperativo con 4 navegadores contra Supabase real
node tools/test-occlusion.mjs    # la oclusión no cambia la imagen
node tools/test-world.mjs        # M3: generación (Node), Región 1
node tools/test-sectors.mjs      # M3: catálogo, Región 1 IDÉNTICA, enlaces, alcance, bucles, superficie (Node)
node tools/test-stream.mjs       # M3: carga/liberación por bloques, coste, fugas de geometría
node tools/test-expansion.mjs    # M3: criaturas por sector, mecanismos, cofres, refugio, guardado
node tools/test-oldsave.mjs      # M3: partida de la versión anterior (servida en :8020) en el mundo nuevo
node tools/test-devtools.mjs     # M3: panel ?dev=1
node tools/test-nav.mjs          # M3: rutas A* — Región 1 idéntica, portones, expansión navegable (Node)
node tools/test-xnav.mjs         # M3: criaturas de la expansión patrullan, cazan sin atascarse, correa, tope
node tools/audit-world.mjs [world.js] # M3: medidas del mundo (dimensiones, superficie, bordes, vacío)
node tools/test-perf.mjs         # carga, memoria, pausa, pestaña, reinicio, persistencia
node tools/test-grips.mjs        # M5A/M6A: agarre de 23 armas y escudo, 795 posturas sin atravesar el cuerpo
node tools/test-arsenal.mjs      # M6A: catálogo, identidad con lo de antes, topes, partidas antiguas, rarezas por dificultad, únicas, durabilidad, escudo, muerte, panel, expedición
node tools/test-camara.mjs       # M6A (complemento): solo 3.ª persona, cámara en pasillos, callejones, saltos y trepadas; farol, calidad y escuadra
node tools/bench-scenes.mjs bajo # medida de llamadas/triángulos/memoria por escena
```

## 8. Restricciones permanentes del propietario

- Presupuesto 0 €. Sin servicios ni APIs de pago.
- No reconstruir el juego ni cambiar el motor.
- No modificar las dimensiones ni la estructura del laberinto existente.
- Conservar personajes, clases, criaturas, sonidos y funcionalidades.
- Proteger las partidas existentes; los datos del cooperativo van separados de las 3 ranuras.
- Nunca exponer `service_role` ni claves secretas.
- Sin chat, voz, PvP, rankings, clanes ni emparejamiento público en el cooperativo.
- Sin dependencias innecesarias.
- Commits organizados y recuperables; no inventar resultados; distinguir siempre entre prueba automática, clientes independientes y dispositivo físico.

## 9. Orden de las siguientes misiones

> El estado de cada misión está en `docs/continuidad/HOJA_DE_RUTA.md` (fuente de verdad); esta sección conserva el plan histórico.

**Fase 3 (en curso, por misiones del propietario).**

- **Misión 3 hecha:** expansión del mundo y arquitectura de sectores (`docs/fase3/INFORME_M3.md`, ADR-013).
  - Cubre buena parte de los antiguos E4 (sectores declarativos) y E5 (regiones), con una rejilla continua y carga por bloques en lugar de transición entre regiones.
- **Siguiente, según el propietario:** Misión 4, «Biomas, diversidad ambiental y exploración». **No se empieza sin sus instrucciones.**
  - El catálogo ya reserva los biomas futuros (`future: true`).
  - Las dos puertas selladas (`r02-r03.hierro` y `r02-r04.bajada`) apuntan a las regiones `r03` y `r04`.

El plan original de la Fase 1 sigue como referencia. Su detalle está en `docs/fase1/AUDITORIA.md` §7 y en `docs/fase1/PLAN_ENTREGA2.md`.

1. **E2: Dificultad y muerte.** Política de muerte por dificultad (datos), dificultad bloqueada por partida, punto de regreso a la base. Requiere el perfil separado de la expedición, al menos en su forma mínima.
2. **E3: Persistencia v3.** Perfil del personaje separado de la expedición; IndexedDB con respaldo en `localStorage`; migración desde el formato 2.
3. **E4: Sectores declarativos.** `SECTOR_DEF` y los bucles «1..8» pasan a un registro de datos. El laberinto actual queda como **Región 1**, idéntica.
4. **E5: Regiones y carga progresiva.** Grafo de regiones (hasta ~100 sectores), una región cargada a la vez y transición por puertas.
5. **E6: Biomas declarativos** (alturas, texturas, vegetación, luz, audio, criaturas).
6. **E7: Estadísticas, inventario avanzado, armas y armaduras** (catálogo único).
7. **E8: Fabricación y fusión.**
8. **E9: Clases y habilidades.**
9. **E10: Enemigos declarativos y jefes.**
10. **E11: Refugios e interacciones.**
11. **E12: Mapa ampliado** (mapa del mundo por regiones).

**Transversal en cada entrega:**
- presupuesto de rendimiento (ADR-010);
- compatibilidad con el cooperativo (ADR-008);
- pruebas.
