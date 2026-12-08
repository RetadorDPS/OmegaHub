# Auditoría técnica: Fase 1 · Entrega 1

**Fecha:** 8-12-2026.
**Rama:** `claude/funny-edison-k3a4i4`.
**Punto de recuperación previo:** `75a7dff`.

## Método y límites

Todo lo que sigue sale del código, de pruebas ejecutadas o de medidas tomadas en este entorno. Lo que no se pudo comprobar se marca como tal.

Fuentes usadas:
- **Lectura del código.** 76 módulos de `src/` (29 354 líneas), `index.html`, `sw.js`, `tools/`, `.github/workflows/maze-apk.yml` y `Backend/Supabase/`.
- **Sonda en ejecución.** Chrome sin pantalla con WebGL por software (SwiftShader), perfil Bajo, semilla 20261208. Resultado guardado en `_tmp/audit/probe.txt`.
- **Banco de escenas.** `tools/bench-scenes.mjs`, perfiles Bajo y Alto. Resultados en `_tmp/audit/bench-*.txt`.
- **Pruebas automáticas existentes**, más una nueva (`test-coop-slots.mjs`).

> **Límite importante.** Las medidas de rendimiento son de **GPU por software** en un contenedor, **no de un teléfono**. Sirven para comparar (llamadas de dibujo, triángulos, memoria y texturas son exactos), pero los FPS **no** predicen los de un Poco F7 Pro ni los de un Redmi Note 11 Pro. En esta entrega no se ha probado nada en un dispositivo físico.

---

## 1. Informe técnico (resumen)

| Pregunta | Respuesta comprobada |
|---|---|
| Motor | **three.js r169** vendorizado (`vendor/`), WebGL 2. No es Unity, ni Godot, ni Babylon. |
| Lenguaje y estructura | JavaScript con módulos ES nativos. Sin bundler ni framework. El navegador pide unos 70 módulos al arrancar. |
| Física | Propia, sobre la rejilla (`world.circleBlocked`). No hay motor físico. |
| Animación | `AnimationMixer` con el esqueleto de Quaternius (65 huesos) y las animaciones UAL 1 y 2, más IK procedural. |
| IA | `ai/perception.js` (vista, oído, memoria), `ai/nav.js` (A* con presupuesto por fotograma) y campo de flujo. |
| Audio | Motor Web Audio propio con 309 MP3 CC0, oclusión, reverberación y música adaptativa. |
| Guardado | `localStorage`: 3 ranuras con suma de comprobación y copia `.prev`, partida antigua migrada, datos del cooperativo aparte. |
| Red | Solo para el cooperativo: Supabase (Realtime y RPC con RLS), anfitrión con autoridad. |
| Distribución | Web estática en Vercel, PWA (`sw.js`) y APK con Capacitor 6.2 (GitHub Actions). El HTML único (`MazeRunner.html`) está roto (P-16). |
| Mundo | Laberinto de 3×3 bloques: 8 sectores más El Área, 2 pisos y 390×378 celdas físicas. Todo se genera desde una semilla. |
| Contenido medido (semilla 20261208) | 43 Grievers (18 comunes, 9 brutos, 4 acechadores, 4 escupidores, 8 pálidos), 108 objetos, 12 puertas, 3 escotillas, 14 restos, 30 trampas y 26 escarabajos. |
| Estado general | **Funcional y estable.** Pasan las pruebas de jugabilidad (64 ✅), ranuras (22/22), cooperativo (25/25) y cooperativo con ranuras (6/6, nueva). |

**Conclusión.** El proyecto **no necesita reconstruirse**. Tiene un motor sólido y sistemas maduros (combate, IA, audio, guardado y cooperativo). Su límite para crecer a unos 100 sectores es **estructural, no de motor**:
- el mundo es un único bloque con 8 sectores fijos en el código;
- el render construye todo el nivel al empezar;
- la progresión vive dentro de la partida;
- el guardado depende de regenerar el mundo con la misma semilla.

Las cuatro cosas se resuelven **ampliando**, sin reescribir (§6).

---

## 2. Arquitectura actual

```
index.html ─ main.js ─ Game (game.js, orquestador)
                         ├─ World (world.js): rejilla lógica → dilatada ×6 → física 2 pisos
                         ├─ Player / Locomotion / Combat / Inventory (campos de Player)
                         ├─ Entities: Griever ×5 variantes, objetos, puertas, escotillas
                         ├─ Explore, Camp (tienda/forja), Companion (Ilan), Progress, Director
                         ├─ Final: Sequence → DoorRun → Siege → Escape → Cliff
                         ├─ Coop (coop.js + coopnet.js + coopui.js): anfitrión con autoridad
                         ├─ EventBus (events.js): jugabilidad → presentación (audio, HUD, vibración)
                         └─ Save (save.js) / Storage (storage.js)
Render3D (render3d.js + *3d.js): escena completa construida al iniciar;
   oclusión por bloques de 48 u (visibility.js), far dinámico, perfiles (profiles.js)
UI (ui.js, controls.js, input.js, minimap.js) sobre 15 paneles HTML
Audio (audio/engine, catalog, music, ambience, creatures) escucha el EventBus
```

**Flujo de una partida:**
1. `Game.startRun(seed, diff)`.
2. `new World(seed).build()` ejecuta `buildLogical` → `dilate` → `buildCliffPhysical` → `decorateGlade` → `buildCellLists`.
3. `spawnEntities()` coloca todo con el RNG de la semilla.
4. `Render3D.build()` crea todas las mallas.
5. Arranca el bucle `update(dt)` → `render(dt)`.

**Restaurar** usa el mismo camino y aplica `restoreRun(snapshot)` encima.

**Contratos que hay que respetar:**
- **Determinismo.** El mismo `seed` produce el mismo mundo y las mismas entidades. Cambiar el orden de consumo del RNG en `world.js` o en `spawnEntities` **rompe las partidas guardadas**.
- **Formato de guardado 2** (`SAVE_FORMAT = 2`). Las claves `mazerunner.*` están listadas en `docs/CONTINUIDAD.md` §5.
- **EventBus.** Los nombres de evento (`game.end`, `combat.hit`…) los consumen el audio, el HUD y la vibración.

---

## 3. Inventario de sistemas

Leyenda:
- **E**: existe y funciona.
- **A**: existe y se puede ampliar sin rehacerlo.
- **C**: hay que construirlo (no existe).

### A. Mundo

| Sistema | Estado | Dónde | Nota |
|---|---|---|---|
| Laberinto procedural por semilla | E/A | `world.js` | `SECTOR_DEF` fijo de 3×3; bucles «1..8» repartidos por `game.js`, `entities.js`, `sequence.js` y `minimap.js`. |
| Sectores (8) y El Área | E | `world.js` | Cada sector tiene bioma (`BIOME` A/B/C/CRUEL), altura de muro (`HEIGHTS`) y puertas. |
| Biomas | A | `world.js`, `textures.js`, `render3d.js` | 4 biomas más El Área; parámetros repartidos por el código (no hay tabla de datos). |
| Dos pisos y subsuelo | E | `world.js`, `entities.js` | 3 escotillas y una sala segura junto a cada una. |
| Ciclo día/noche, lluvia, muros que se mueven | E | `game.js`, `world.js` | Puertas que se cierran de noche; un sector puede cambiar de forma. |
| Acantilado y huida | E | `cliff3d.js`, `escape.js`, `escape3d.js` | Zona final. |
| Regiones o más de 8 sectores | **C** | — | Ver §6. |
| Carga y descarga por zonas | **C** | — | Hoy se construye todo al empezar. |
| LOD de geometría | **C** (parcial) | `visibility.js` | Hay oclusión y far dinámico, pero no LOD de malla. Sí hay LOD de IA. |

### B. Personajes

| Sistema | Estado | Dónde | Nota |
|---|---|---|---|
| Jugador 1.ª y 3.ª persona | E | `player.js`, `character3d.js`, `viewmodel.js`, `fparms.js` | Brazos con IK y agarre. |
| Locomoción (3 velocidades) y resistencia | E | `locomotion.js`, `gait.js` | `stamMods` ya es el gancho previsto para clase o equipo. |
| Niveles y XP (máx. 30) | E/A | `rpg.js` | `levelStats`: +7 de vida máxima por nivel, +4,5 % de daño por nivel. |
| Equipo visible (6 huecos) | E | `gear3d.js`, `designs/*` | Cabeza, torso, brazos, manos, pies y piernas. 26 piezas. |
| NPC: Los Primeros (Silas, Mara, Brann, Teo) | E | `camp.js` | Historia, encargos y tienda. |
| Compañero (Ilan) | E | `companion.js` | Puede caer. |
| Selección de personaje | E (solo en el cooperativo) | `coop.js` `CHARS`, `coopui.js`, SQL `coop_m43b_characters.sql` | 4 aspectos: Rastreador, Corredora, Vigía y Forjador. **Solo cambian el aspecto y el color; no tienen estadísticas.** En individual no hay selección. Hay que conservarlos: las futuras clases se añaden aparte (ADR-002), sin renombrar estos ids, que la base de datos valida con un `check`. |
| **Clases de personaje** | **C** | — | **No existen como sistema de juego.** Solo hay el gancho `stamMods`. |
| Atributos (fuerza, agilidad…) | **C** | — | Hoy todo se deriva del nivel y del equipo. |

### C. Criaturas

| Sistema | Estado | Dónde | Nota |
|---|---|---|---|
| Griever, 5 variantes | E/A | `entities.js`, `griever3d.js` | Común, bruto, acechador, escupidor y pálido (`palido3d.js`). Además un élite: el Acorazado. |
| Escalado por nivel y dificultad | E | `rpg.js` (`grieverLevel`, `grieverStats`, `scaleGriever`) | Depende de la profundidad del sector. |
| Percepción, memoria y navegación | E | `ai/*` | LOD de IA por distancia (M3). |
| Animales y escarabajos | E | `animals3d.js`, `explore.js` | |
| Catálogo declarativo de enemigos | **C** | — | Las variantes están en el código; los parámetros no están en datos. |
| Jefes | **C** (parcial) | — | Solo hay un élite (Acorazado) y el asedio. No hay un sistema de jefes. |

### D. Sistemas de juego

| Sistema | Estado | Dónde | Nota |
|---|---|---|---|
| Combate cuerpo a cuerpo y arco | E | `combat.js` | Combos, esquiva, tensión, flechas que se clavan o se rompen. |
| Inventario | E/A | `player.js` (`inv`, `weapons`, `armor`, `mats`, `ammo`) | Sin peso, rareza ni ranuras genéricas. |
| Tienda y forja | E/A | `camp.js`, `gearstats.js` | 4 materiales (`hierro`, `cuero`, `aguijon`, `circuito`) y moneda ⚙. |
| Fabricación libre y fusión | **C** | — | Solo hay recetas fijas de Brann y Mara. |
| Exploración | E | `explore.js`, `explore3d.js` | Restos, trampas, tiza, notas, códigos. |
| Progreso y objetivos | E | `progress.js`, `director.js` | Diario, rango, descubrimientos y objetivo siempre visible. |
| Dificultad | E/A | `rpg.js` (`DIFFICULTY`) | 4 niveles: vida y daño de los Grievers, resurrecciones (Fácil 3, Normal 1, Difícil 1, Pesadilla 0). |
| Muerte y resurrección | E (debe cambiar) | `game.js` `die()`/`revive()` | Al agotar las resurrecciones se borra la ranura **en todas las dificultades** (P-07). |
| Refugios | A | `entities.js` (`inSafeRoom`), El Área | Hay salas seguras, pero no un sistema de refugios. |
| Cooperativo privado (hasta 3) | E | `coop*.js` | Datos separados de las ranuras. Corregido en esta entrega (P-01). |

### E. Interfaz

- **15 paneles:** `panelTitle`, `panelNew`, `panelSaves`, `panelCoop`, `panelSettings`, `panelHelp`, `panelScores`, `panelPause`, `panelEnd`, `panelMap`, `panelLore`, `panelSeq`, `panelTalk`, `panelBag` y `panelSlots`.
- **HUD** con barras, brújula, botones rápidos configurables (`controls.js`, editor M4.2) y avisos legibles (M4.3b).
- **Minimapa y mapa de Teo** (`minimap.js`), con compañeros del cooperativo.
- **Táctil:** joysticks y joystick del arco (`input.js`).
- **Por construir:**
  - mapa del mundo por regiones;
  - pantalla de atributos y clase;
  - inventario con rejilla o filtros.

### F. Infraestructura

| Pieza | Estado | Nota |
|---|---|---|
| Vercel (web) | E | Sitio estático sin compilación. |
| PWA `sw.js` | E | Hay que subir `VERSION` en cada entrega. |
| APK Capacitor | E | Corregido en esta entrega: no llevaba la carpeta `audio/` (P-02). |
| HTML único | ❌ | `tools/build-single.mjs` genera un archivo que no arranca (P-16). |
| Supabase cooperativo (staging) | E | Esquema `coop` con RLS. Sin `service_role` en el cliente. |
| Ranking antiguo | ⚠ | Proyecto `ccapdpiqawpnqlyumgqh` inaccesible (P-03). |
| Pruebas | E | 18 scripts `test-*.mjs` reales con Chrome sin pantalla, más bancos de medida. |
| Registro de licencias | E | `docs/LICENCIAS.md`: 341 archivos, 8 pendientes de confirmar (P-14). |

### G. Comprobaciones puntuales de la lista del encargo

| Punto | Lo que hay realmente |
|---|---|
| Colisiones | Círculo contra la rejilla física (`world.circleBlocked`) y puertas como rectángulos móviles. Ni el jugador ni los Grievers usan mallas de colisión. |
| Carga de escenarios | No existe por zonas. `startRun` genera el mundo entero y `Render3D` construye todas las mallas. Medido en el banco: 5,1 s de carga y 13,3 s hasta jugar (Alto); 8,7 s y 14,2 s (Bajo), con GPU por software. |
| Sombras | Según el perfil: Bajo 0 (sin sombras), Medio 1024, Alto 2048 (`profiles.js`). En el banco, `shadowLights: 0` en todas las escenas. |
| Iluminación | Ciclo día/noche, linterna, fogata y lámparas del subsuelo. 12 luces en escena (sonda). |
| Cofres | **Cajas de CRUEL:** 4 en el subsuelo (`game.js` `openCruelCrate`). No hay un sistema genérico de cofres con tabla de botín. |
| Trampas | 30 por partida (`explore.js`). |
| Fogatas | Una, en El Área: es el punto de resurrección y el centro de la tienda. No hay fogatas por sector. |
| Recompensas de criaturas | XP por nivel del Griever (`rpg.js`), materiales (`aguijon`, `circuito`…) y la placa del Acorazado. |
| Comportamiento nocturno | De noche se cierran las puertas, se despiertan los Grievers (36 activos en la prueba) y un sector puede cambiar de forma. |
| Autenticación | **No hay cuentas de usuario.** El cooperativo usa una llave aleatoria por dispositivo (`coopKey`) y funciones RPC de Supabase con RLS; el cliente solo lleva la clave pública (anon). Sala con código y secreto. |
| Seguridad | Sin `service_role` en el cliente (comprobado en `config.js` y `coop*.js`). Las RPC validan la llave y la sala en el servidor (`coop_m43.sql`). |
| Dependencias externas en tiempo de ejecución | Fuentes de Google (remotas), Supabase (solo cooperativo) y el backend del ranking antiguo (caído, P-03). Nada más. |

---

## 4. Problemas detectados

| ID | Problema | Gravedad | Estado |
|---|---|---|---|
| **P-01** | En cooperativo, morir sin resurrecciones o ganar **borraba la ranura individual activa**, y morir con resurrección la marcaba. Mezclaba datos cooperativos con las ranuras. | Alta | ✅ **Corregido** (`game.js` `die()`/`win()`). Prueba nueva `test-coop-slots.mjs`: falla 3/6 antes, pasa 6/6 después. |
| **P-02** | El APK no incluía `audio/`, así que no tenía sonidos ni `manifest.json` de audio. | Alta | ✅ **Corregido** en `maze-apk.yml`. El APK crece unos 14 MB. |
| **P-03** | El backend del ranking antiguo (`ccapdpiqawpnqlyumgqh`) no responde. `storage.js` agota el tiempo en silencio. | Media | Abierto. No afecta a la partida. Propuesta en E2: desactivar la sincronización si falla, sin borrar el ranking local. |
| **P-04** | Unos **218 MB** de VRAM de texturas sin comprimir (estimado), con muchas texturas de personaje de 1024². | Alta en móvil | Abierto. Solución: KTX2/Basis y 512² en perfil Bajo (ADR-010). |
| **P-05** | 156 mallas con esqueleto; 312 llamadas de dibujo en el campamento. | Media | Abierto. Solución: agrupar o instanciar NPC lejanos y LOD de animación. |
| **P-06** | Mundo monolítico: 8 sectores fijos y bucles «1..8» en varios módulos. | Bloquea la expansión | Abierto. Se resuelve en E4 y E5. |
| **P-07** | La progresión vive dentro de la partida. Al agotar resurrecciones, **todas** las dificultades terminan en muerte permanente. Esto contradice «Fácil sin muerte permanente». | Bloquea E2 | Abierto. Se resuelve en E2 y E3. |
| **P-08** | Código muerto: `render.js` (430 líneas, render 2D antiguo; el juego no lo importa, solo lo usa el empaquetador roto de P-16) y `assets.js` (29 líneas, cargador sin ningún recurso que cargar). | Baja | Abierto. No se borra sin un ADR. |
| **P-09** | Archivos «dios»: `game.js` (1 755 líneas) y `render3d.js` (2 372 líneas). | Media (riesgo de cambios) | Abierto. Se extraen módulos solo cuando una entrega los toque. |
| **P-10** | `localStorage` (unos 5 MB) no aguantará el estado de 100 sectores. | Media a futuro | Abierto. IndexedDB en E3. |
| **P-11** | El umbral de `test-occlusion` (0,3 %) está en el nivel de ruido medido (0,3–0,97 %). | Baja | Abierto. Hay que ajustar el umbral o comparar por regiones. |
| **P-12** | Unas 70 peticiones de módulo sin empaquetar (1,6 MB de `src/`). | Baja a media | Abierto. Caché del service worker y precarga. Un bundler sería una dependencia nueva, así que no se añade. |
| **P-13** | En la partida cooperativa guardada no se descuenta la resurrección al morir. | Baja | Abierto. Se arregla en E2 junto con la política de muerte. |
| **P-14** | 8 archivos (20 armas y escudos y el pack de naturaleza aportados por el propietario) **sin licencia documentada**. | Media (venta) | Abierto. Hay que confirmarla o sustituirlos por equivalentes CC0. |
| **P-16** | **`MazeRunner.html` (archivo único) no arranca.** Comprobado: con file:// lanza `Coop is not defined` y `window.__maze` nunca aparece (30 s). `tools/build-single.mjs` concatena una lista fija de módulos antigua: el `render.js` 2D, sin `render3d.js`, sin three.js, sin `coop*.js`. Además, los GLB, texturas y audio no se pueden cargar por file://. `test-singlefile.mjs` también falla sin los cambios de esta entrega: el fallo es anterior. | Media | Abierto. Opciones: (a) retirarlo y documentar que el juego se usa en la web o en el APK; (b) rehacer el empaquetador con three.js y los recursos en base64 (unos 25 MB). Lo decide el propietario. No se ha regenerado en esta entrega. |
| **P-15** | Al restaurar, se regenera el mundo desde la semilla, así que **el guardado depende del orden del RNG**. | Alta (riesgo) | Mitigación: RNG por flujos y `genVersion` (ADR-003). |

---

## 5. Riesgos de modificación

| Zona | Riesgo | Cómo tocarla |
|---|---|---|
| `world.js` (generación) | Romper partidas guardadas al cambiar el consumo del RNG. | Nunca reordenar. Las regiones nuevas usan su propio flujo de RNG (`hash(seed,'region:rXX')`). La Región 1 queda congelada (`genVersion: 1`). |
| `entities.js` `spawnEntities` | Igual que la anterior. | Añadir siempre **después** del último consumo, o en un flujo propio. |
| `save.js` | Perder partidas. | Migraciones aditivas, copia `.prev`, pruebas `test-slots`. No borrar `run.v1`. |
| `game.js` `die()`/`revive()`/`win()` | Borrar ranuras o tocar el cooperativo. | Pasar por el nuevo `death.js` (E2). `test-coop-slots` es obligatorio. |
| `render3d.js` | Regresiones visuales y de rendimiento. | `bench-scenes`, `test-occlusion` y capturas antes y después. |
| `coop*.js` | Desincronizar a los jugadores. | Todo lo nuevo, por operaciones del anfitrión con id (ADR-008). `test-coop` real contra Supabase. |
| `sw.js` | Clientes con código viejo. | Subir `VERSION` en cada publicación. |
| `vendor/` | Romper el motor. | No editar. Actualizar three.js solo con un ADR propio. |

---

## 6. Arquitectura recomendada

Detalle y justificación en `DECISIONES.md` (ADR-001 a ADR-012). En resumen:

1. **Regiones (ADR-001).**
   - El laberinto actual pasa a ser la **Región 1, idéntica**: mismas dimensiones, misma estructura y misma semilla.
   - El mundo crece con regiones nuevas de 8 a 9 sectores cada una (unas 12–13 regiones dan unos 100 sectores).
   - **Solo una región está cargada a la vez.** Se pasa de una a otra por puertas de región, con pantalla de transición, liberación de la escena anterior y carga de la nueva.
   - Así la memoria no depende del número total de sectores.
2. **Datos declarativos (ADR-002).** `src/data/` contiene `sectors.js`, `regions.js`, `biomes.js`, `enemies.js`, `items.js`, `recipes.js`, `classes.js` y `difficulty.js`, todos con id estable.
3. **Determinismo por flujos (ADR-003).** `makeRng(hash(seed, 'region:r02'))`, más `genVersion` por región.
4. **Perfil frente a expedición (ADR-004).**
   - El **perfil** (personaje, nivel, clase, alijo de la base) se separa de la **expedición** (posición, mundo, inventario de la mochila).
   - Las 3 ranuras siguen existiendo. Cada una pasa a contener un perfil y su expedición.
5. **Persistencia v3 (ADR-005).** IndexedDB con respaldo en `localStorage`. Se guardan deltas por región (solo lo que cambió).
6. **Política de muerte (ADR-006).** Ver más abajo.
7. **Cooperativo (ADR-008).** El anfitrión decide la dificultad y la región. Cada cambio viaja como operación con id.
8. **Rendimiento (ADR-010).** Presupuestos por perfil y texturas KTX2.
9. **Eventos (ADR-011).** Los sistemas nuevos se comunican por el bus.
10. **Pruebas (ADR-012).** Cada sistema nuevo llega con su prueba.

### Esquema de un sector (propuesto para `src/data/sectors.js`)

```js
{
  id: 'r01.s03',               // estable, nunca se reutiliza
  region: 'r01',
  coords: { gx: 2, gy: 0 },     // posición en la rejilla de la región
  connections: ['r01.s02', 'r01.s06', 'r01.glade'],
  biome: 'A',                   // → src/data/biomes.js
  size: { w: 1, h: 1 },         // en bloques de la región (la Región 1 usa 1×1)
  wallHeight: 162,              // la Región 1 mantiene HEIGHTS actuales
  recommendedLevel: [4, 8],
  difficultyTier: 2,            // multiplica sobre la dificultad elegida
  enemies: { comun: 3, bruto: 1, palido: 1 },   // pesos, ids de src/data/enemies.js
  resources: { hierro: 0.4, cuero: 0.2 },        // probabilidades de botín
  pois: ['restos', 'nota', 'escotilla'],
  entrances: [{ dir: 'W', door: 'd05' }], exits: [{ dir: 'E', door: 'd06', region: null }],
  events: ['muro_movil_noche'],
  rewards: { firstClear: { coins: 40, xp: 120 } },
  genVersion: 1,
}
// El estado de exploración se guarda aparte, en la expedición:
// { 'r01.s03': { seen: bitset, cleared: false, looted: [...ids] } }
```

### Memoria y carga para 100 sectores

| Técnica | Situación hoy | Plan |
|---|---|---|
| Una región en memoria | Todo el nivel | E5: `Region.load()` / `dispose()` (geometrías, texturas y mezcladores). |
| Recursos compartidos entre regiones | — | Caché de texturas y GLB por id; se liberan solo si ninguna región cargada los usa. |
| Oclusión por bloques | ✅ 48 u | Se conserva dentro de cada región. |
| LOD de IA | ✅ | Se conserva. |
| LOD de geometría y animación | ❌ | E5/E6: muros lejanos en versión simple; mezcladores a 15 Hz si están lejos. |
| Texturas comprimidas | ❌ | KTX2/Basis (basis_universal, Apache-2.0) en E6. |
| Generación procedural | ✅ por semilla | Un flujo de RNG por región. Solo se genera la región en la que se entra. |

### Arquitectura de dificultad (sin implementar las penalizaciones)

Se elige al crear la partida y queda **bloqueada** para esa partida. En el cooperativo la decide el anfitrión.

Tabla según el encargo del propietario. Las cifras concretas se fijan en E2.

| Dificultad | Requisitos del propietario | Cómo se traduce en `deathPolicy` (propuesta) | Hoy en el código |
|---|---|---|---|
| **Fácil** | Sin muerte permanente, regreso a la base, pérdidas mínimas, sin pérdida de niveles. | `permadeath:false`, `returnTo:'camp'`, `levelLoss:0`, `coinLossPct` bajo, `keepGear:true`, resurrecciones ilimitadas. | 3 resurrecciones; después **se borra la ranura** (contradice el requisito, P-07). |
| **Normal** | Resurrección, pérdida de objetos más significativa, conserva el progreso permanente. | `permadeath:false`, `returnTo:'camp'`, `levelLoss:0`, `dropBackpack:'parcial'`, perfil intacto. | 1 resurrección y pérdida del 50 % de monedas; después se borra la ranura. |
| **Difícil** | Penalizaciones importantes, posible pérdida de niveles, pérdida de equipo y estadísticas configuradas, acceso restringido según la progresión. | `levelLoss` configurable (0–1 nivel, sin bajar del mínimo de la región), `dropBackpack:'total'` (recuperable en el lugar de la muerte), `gearLoss` por hueco, `statLoss` configurable y `regionGate` por nivel o progreso. | 1 resurrección; multiplicadores ×1,3 de vida y ×1,35 de daño. |
| **Pesadilla** | Una sola vida, sin resurrección, muerte permanente del personaje, equipo y estadísticas especiales, recompensas exclusivas. | `permadeath:true`, `revives:0`, `wipe:'character'`, `lootTable:'pesadilla'` (exclusivas) y `startKit:'pesadilla'`. | 0 resurrecciones; se borra la ranura (ya cumple «una vida»). |

**Asociación segura a la partida.**
- La dificultad ya se guarda en cada ranura (`snapshot.difficulty`) y no se puede cambiar a mitad de partida.
- En E2 se añade:
  - el campo `diffLock` (id más la suma de comprobación de la ranura, que ya existe), para que editar el JSON a mano no la cambie en silencio;
  - en el cooperativo, la dificultad del anfitrión, que ya se envía en `go`, también se guarda en la sala.

**Sistemas nuevos que la dificultad exige** (no existen hoy):
- **pérdida de niveles:** `rpg.js` solo sube de nivel; hace falta `levelDown` que respete `xpForLevel`;
- **estadísticas configurables:** las construye E7 (atributos);
- **acceso por progresión:** `regionGate` en las puertas de región (E5);
- **recompensas exclusivas:** tablas de botín por dificultad (E7 y E10);
- **equipo especial:** kit inicial por dificultad (E7).

Hoy solo existen los multiplicadores de los Grievers y el número de resurrecciones.

**Sistemas a los que tendrá que conectarse la penalización** (todos localizados en el código):

| Sistema | Dónde |
|---|---|
| Vida, resistencia y XP | `player.js`, `rpg.js` (`applyLevel`, `levelFromXp`) |
| Moneda y materiales | `player.coins`, `player.mats` |
| Inventario, armas, munición y armadura | `player.inv`, `weapons`, `ammo`, `arrows`, `armor` |
| Durabilidad | `combat.js`, flechas y arco |
| Progreso | `progress.js` (objetivos, diario, rango) |
| Estado del mundo | Puertas, restos saqueados, sectores vistos (`save.js` `packSeen`) |
| Compañero | `companion.js` (si cae) |
| Resurrecciones y punto de regreso | `game.js` `revive()` y fogata |
| Guardado | `save.js` `markDeathInSave` / `clearRun` |
| Cooperativo | `coop.js` (guardado de sala, resurrección de los demás) |
| Ranking local | `storage.js` |
| Interfaz | `panelNew` (descripción de cada dificultad), `panelEnd` (qué se pierde), HUD |
| Audio y eventos | `game.end`, música del director |

El diseño es una tabla `deathPolicy` en datos más un registro de «penalizadores» en `src/death.js`. Cada sistema registra qué le pasa al morir según la política (ADR-006).

---

## 7. Plan de expansión por entregas

| Entrega | Contenido | Depende de |
|---|---|---|
| **E2** | Dificultad y muerte: política en datos, bloqueo por partida, regreso a la base, P-07, P-13, P-03. | — |
| **E3** | Persistencia v3: perfil frente a expedición, IndexedDB, migración desde el formato 2 (P-10). | E2 |
| **E4** | Sectores declarativos. La Región 1, idéntica, se describe en `src/data/sectors.js`. Se eliminan los bucles «1..8» (P-06). | E3 |
| **E5** | Regiones y carga y descarga (transición, `dispose`, caché compartida) y una segunda región de prueba. | E4 |
| **E6** | Biomas declarativos, texturas KTX2 y LOD (P-04, P-05). | E5 |
| **E7** | Estadísticas, atributos, inventario avanzado y catálogo único de armas y armaduras. | E3 |
| **E8** | Fabricación y fusión. | E7 |
| **E9** | Clases y habilidades (con `stamMods` como primer gancho). | E7 |
| **E10** | Enemigos declarativos y jefes. | E4 y E6 |
| **E11** | Refugios e interacciones. | E5 |
| **E12** | Mapa del mundo por regiones. | E5 |

**En cada entrega:**
- presupuesto de rendimiento;
- compatibilidad con el cooperativo;
- pruebas;
- `docs/CONTINUIDAD.md` actualizado;
- commit recuperable.

---

## 8. Recursos gratuitos

Ver `docs/fase1/RECURSOS.md`. Plataformas y paquetes verificados uno a uno con la clasificación A/B/C/D.

- **Mixamo y BlenderKit no se pudieron verificar** desde este entorno.
- **Kenney, Quaternius (kits CC0), Poly Haven y ambientCG** son la fuente prioritaria (clase A).

---

## 9. Rendimiento (medido, GPU por software)

| Escena | Perfil | Llamadas | Triángulos | Heap JS | FPS (SwiftShader) |
|---|---|---|---|---|---|
| Campamento | Bajo | 312 | 124 180 | 151 MB | 14 |
| Pasillo de día | Bajo | 116 | 81 296 | 153 MB | 23,5 |
| Pasillo de noche | Bajo | 110 | 79 020 | 116 MB | 24,4 |
| Túneles | Bajo | 54 | 32 185 | 87 MB | 37,4 |
| Campamento | Alto | 312 | 124 180 | 154 MB | 13,3 |
| Pasillo de día | Alto | 128 | 160 905 | 151 MB | 17,9 |

**Otros datos de la sonda:**
- 2 077 mallas, 156 con esqueleto, 168 instanciadas (2 578 instancias);
- 210 materiales y 47 programas de sombreado;
- 100 texturas, unos 218 MB de VRAM estimada;
- actualización de CPU 0,74 ms y render de CPU 3,77 ms por fotograma.

**Descarga inicial:**

| Carpeta | Tamaño |
|---|---|
| `src` | 1,6 MB |
| `vendor` | 0,8 MB |
| `textures` | 2,8 MB |
| `models` | 4,5 MB |
| `audio` | 3,4 MB descargados de 14 MB, porque se carga bajo demanda |

**Lectura:**
- El **campamento es la escena más cara** en llamadas de dibujo, porque reúne NPC con esqueleto, fogata y props.
- **El perfil no cambia las llamadas del campamento**, es decir, no hay LOD de personajes.
- **La memoria de texturas es el mayor riesgo en gama media**, como el Redmi Note 11 Pro.

**Calidad mínima legible (requisito del propietario).** El perfil Bajo debe bajar la carga sin emborronar. La propuesta para E6 (ADR-010):
- texturas a 512² con mipmaps y KTX2, en lugar de bajar la resolución de pantalla por debajo de 0,5;
- mantener el contraste de siluetas (niebla y luz de linterna ajustadas, no eliminadas);
- armas y personajes cercanos siempre a máxima calidad, y LOD solo a distancia;
- la interfaz siempre a resolución nativa (ya es así: es HTML, no se renderiza dentro de WebGL).

**Sin probar en dispositivo físico** en esta entrega. La tarea de rendimiento en Poco F7 Pro y Redmi Note 11 Pro sigue abierta, a la espera de que el propietario la pruebe en el teléfono.

---

## 10. Documentación de continuidad

| Documento | Contenido |
|---|---|
| `docs/CONTINUIDAD.md` | Documento central. Hay que leerlo antes de tocar nada. |
| `docs/fase1/DECISIONES.md` | Decisiones de arquitectura (ADR) vinculantes. |
| `docs/fase1/RECURSOS.md` | Recursos gratuitos verificados. |
| `docs/fase1/PLAN_ENTREGA2.md` | Archivos y sistemas exactos de la siguiente entrega. |
