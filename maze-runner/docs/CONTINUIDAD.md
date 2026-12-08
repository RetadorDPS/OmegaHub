# Maze Runner: documento central de continuidad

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

Última actualización: Fase 1 · Entrega 1 (auditoría), diciembre de 2026.

---

## 1. Qué es y dónde vive

| | |
|---|---|
| Juego | Supervivencia y exploración en un laberinto (inspirado en la película), 1.ª y 3.ª persona, móvil primero. |
| Carpeta | `maze-runner/` dentro del monorepo `RetadorDPS/OmegaHub`. El resto del repo (Next.js, Prisma…) es **otro producto** (RETADOR); no se toca. |
| Rama de trabajo | `claude/funny-edison-k3a4i4`. No hay PR a `main`. |
| Web | Vercel, proyecto `maze-runner-laberinto` (`prj_w7kQAxMjScFA8B5HJA9yrAKBueob`) → https://maze-runner-laberinto.vercel.app. Sitio estático, sin compilación. |
| APK | GitHub Actions `.github/workflows/maze-apk.yml` (Capacitor 6.2, `com.retador.mazerunner`) → Release `maze-runner-apk`. |
| Un solo archivo | `MazeRunner.html`, generado por `tools/build-single.mjs`. **Roto: no arranca** (auditoría, P-16). No usarlo hasta que el propietario decida si se retira o se rehace. |
| Backend | Supabase. **Cooperativo:** RETADOR-STAGING (`lrgggrcxviseapzxydha`), esquema `coop`. **Ranking antiguo:** `ccapdpiqawpnqlyumgqh`, **inaccesible** (ver auditoría, P-03). |

## 2. Tecnología (comprobada en el código, no supuesta)

| Pieza | Qué es realmente |
|---|---|
| Lenguaje | JavaScript ES2020+ con **módulos ES nativos** del navegador. Sin TypeScript, sin bundler, sin framework. |
| Render | **three.js r169** vendorizado en `vendor/three.module.js` (+ `GLTFLoader`, `SkeletonUtils`, `BufferGeometryUtils`, `meshopt_decoder`). WebGL 2. |
| Física / colisiones | Propias, sobre la rejilla: círculo contra celdas (`world.circleBlocked`), puertas como rectángulos móviles. No hay motor de física. |
| Animación | `THREE.AnimationMixer` para cuerpos con esqueleto (Quaternius, 65 huesos) y animaciones UAL 1 y 2; IK procedural para patas de Griever, brazos en 1.ª persona y agarre de armas. |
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
| Mundo / laberinto | `src/world.js` | 3×3 bloques: 8 sectores + El Área; rejilla lógica dilatada ×6 (`DIL`); 2 pisos; 390×378 celdas físicas. **`SECTOR_DEF` fijo.** |
| Render 3D | `src/render3d.js` (2 370 líneas) + `*3d.js` | Construye todo el nivel al empezar; oclusión por bloques de 48 u (`visibility.js`). |
| Perfiles gráficos | `src/profiles.js` | Bajo / Medio / Alto / Ultra + Automático por GPU. |
| Jugador y locomoción | `src/player.js`, `src/locomotion.js`, `src/gait.js` | |
| Combate | `src/combat.js` | Combos por arma, esquiva, arco con tensión, flechas especiales. |
| Criaturas | `src/entities.js` (Griever, 5 variantes), `src/griever3d.js`, `src/palido3d.js`, `src/animals3d.js` | |
| Dificultad (E2) | `src/data/difficulty.js` (datos), `src/rules.js` (reglas) | **Única fuente de verdad** de la dificultad: jugador, Grievers, progresión, zonas, muerte, recompensas. Ver `docs/fase2/INFORME_E2.md`. |
| Muerte (E2) | `src/death.js` | Transacción: penalizadores registrados (`registerPenalty`), reaparición, mochila perdida. |
| Variantes de equipo (E2) | `src/variants.js` | Capas con origen sobre la pieza (`player.gearVar`); `sanitizeGear` al cargar. |
| Integridad (E2) | `src/integrity.js` + Supabase `mr.runs` | `runId`, `saveSeq`, huella, cementerio local, registro de corredores en el servidor. |
| Niveles | `src/rpg.js` | `DIFFICULTY` derivado de la tabla (campos antiguos conservados), XP→nivel (máx. 30), nivel de Griever. |
| Progreso emocional | `src/progress.js`, `src/director.js` | Objetivos, descubrimientos, rango, diario. |
| Exploración | `src/explore.js`, `src/explore3d.js` | Restos, trampas, escarabajos, tiza, notas. |
| Campamento / tienda / forja | `src/camp.js`, `src/gearstats.js` | Moneda ⚙, materiales, forja de Brann. |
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
| `mazerunner.coop.*` | Cooperativo: llave, sesión, preferencias, `ops.<sala>`, `save.<sala>` | `coop.js` |

**Regla de oro.** Una partida guardada se restaura **regenerando el mundo con la misma semilla** y aplicando encima lo guardado (`restoreRun`). Por eso **cualquier cambio en el orden de generación o en el consumo del RNG de `world.js` / `spawnEntities()` cambia el mapa de las partidas existentes.** Lo nuevo usa siempre RNG propio (ver ADR-004).

## 6. Puntos de recuperación (Git)

| Commit | Estado |
|---|---|
| `75a7dff` | Antes de la Fase 1: M4.3 cooperativo + rendimiento móvil (publicado). |
| Commit de esta entrega | Auditoría y documentación, más 3 correcciones (cooperativo/ranuras, audio del APK, WebSocket). |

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

El detalle está en `docs/fase1/AUDITORIA.md` §7 y en `docs/fase1/PLAN_ENTREGA2.md`.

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
