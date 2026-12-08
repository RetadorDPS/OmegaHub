# Dirección de experiencia, rendimiento y accesibilidad (v20 · Misión 3)

Este documento describe la arquitectura que une los sistemas de las Misiones
1 (audio), 2 (IA y jugabilidad) y 3 (experiencia y rendimiento), y los
contratos para añadir criaturas, sectores y sonidos sin duplicar sistemas.

## 1. Mapa de sistemas (un responsable por tarea)

```
                        ┌──────────────── game.events (bus único) ───────────────┐
 entrada ─► player ─► combat / explore / camp ─► world (rejilla, puertas, día) │
                             │                    │                            │
                    ai/perception + ai/nav ◄──────┘  (IA con LOD: 60-140 u      │
                             │                       piensan 1 de cada 3 fot.)  │
                             ▼                                                  │
                     director.js  ◄──── lee estado + eventos ───────────────────┘
                (fase emocional, mood, amb, fx)  — NO escribe reglas del juego
                  │            │             │
                  ▼            ▼             ▼
            audio.js      ambience.js     game._applyMood  (#moodVig, niebla ×fogMul)
          (música elige   (duck, sonidos      │
           pista según    lejanos según       ▼
           mood.music)    amb.threatSpots) render3d.js ── visibility.js (oclusión 2.5D)
                                              │      └── profiles.js (BAJO…ULTRA + Automático)
                                              ▼
                                  soundcues.js (indicadores visuales de sonido)
```

| Tarea | Responsable único | Antes de v20 |
|---|---|---|
| Qué música suena | `director.mood.music` (audio.js sólo la reproduce) | audio.js decidía con sus propios temporizadores (`lastHurt`, `discoveryUntil`…) — **eliminado** |
| Cuánto se apartan los ambientes | `director.amb.duck` | no existía |
| Sonidos lejanos inquietantes | `ambience.js`, ritmo × `director.amb.threatSpots` | ritmo fijo |
| Viñeta / tinte de pantalla | `director.fx` → `#moodVig` | no existía (sólo `#bloodFx` de daño, que sigue igual) |
| Calidad gráfica | `profiles.js` + `render3d.setProfile` | número `quality` suelto |
| Qué bloques del mundo se dibujan | `visibility.js` (por cámara) | todos los bloques dentro del far |
| IA lejana | LOD en `game.js` (M2) | se mantiene; v20 sólo oculta en pantalla las criaturas tapadas |

No hay dos sistemas para la misma tarea: los temporizadores de música de
audio.js y los listeners `player.hurt`/`combat.hit` que la decidían se
quitaron al pasar esa decisión al director.

## 2. Director de experiencia (`src/director.js`)

Fases: `menu`, `fin`, `refugio` (Área), `exploracion`, `inquietud`
(silencio largo o algo cerca), `tension` (criatura que busca/investiga),
`persecucion`, `combate`, `huida` (perseguido con poca vida y corriendo),
`alivio` (tras un pico).

Reglas que cumple (y que comprueba `tools/test-expedition.mjs`):

- **Sólo lee.** No crea criaturas, no cambia la IA, el daño, la economía, el
  ciclo de día ni las puertas.
- **Calma garantizada.** Tras un pico de persecución/combate/huida hay al
  menos `RELIEF_S = 25` s de `alivio` en los que el director no añade
  sonidos inquietantes ni sube la viñeta; sólo suenan peligros reales.
- **Sin engaños.** Durante una persecución los sonidos lejanos falsos se
  callan (`threatSpots = 0`) para que el jugador oiga a la criatura real.
- **Transiciones** (`director.transition {name, from, to}`): `sale_area`,
  `vuelve_area`, `baja_subsuelo`, `sube_superficie`, `noche`, `amanecer`,
  `presencia`, `persecucion`, `combate`, `escapa`, `descubrimiento`,
  `atardecer`, `puertas_cierran`, `puertas_abren`, `mecanismo`, `victoria`,
  `derrota`.

Salidas (lectura, se recalculan cada fotograma):

| Campo | Valores | Uso |
|---|---|---|
| `mood.music` | `menu, camp, return, night, explore_day, explore_myst, discovery, tension, danger, chase, flee, combat, tunnels, silence` | audio.js |
| `mood.danger` | 0..1 | audio.js (golpe de música de peligro) |
| `amb.duck` | 0..0,45 | ambience.js: camas × (1 − duck), salvo lluvia |
| `amb.threatSpots` | 0, 1, 1,3 | ambience.js: frecuencia de rugidos lejanos |
| `fx.vignette`, `fx.vignetteColor` | 0..1, "r,g,b" | `#moodVig` (escala con el ajuste *Efectos de ambiente*) |
| `fx.fogMul` | 0,92..1,06 | densidad de niebla (1 durante persecuciones) |
| `phase`, `intensity`, `threat`, `log`, `stats` | — | pruebas, depuración |

## 3. Oclusión 2.5D por bloques (`src/visibility.js`)

El laberinto es una rejilla con muros verticales: desde la celda de la
cámara se lanzan 720 rayos (DDA sobre celdas lógicas de 6 u). Cada rayo
guarda la pendiente de horizonte más alta que ha visto (un muro de altura
*h* tapa lo que hay detrás si queda por debajo de esa pendiente); el suelo
detrás de un muro más alto que la cámara queda tapado. Cada celda visible
marca sus 8 vecinas (margen de seguridad) y su bloque de 48 u.

- Coste medido: ≈0,1 ms por recálculo (SwiftShader), se recalcula al cambiar
  de celda de 2 u, de altura, de `world.version` o cada 600 ms.
- Los bloques tapados pasan a la capa 1: la cámara no los dibuja, la sombra
  del sol sí. Ojo: en three r169 la pasada de sombras filtra por las capas
  de la cámara principal; render3d envuelve `shadowMap.render` para que en
  esa pasada la cámara vea también la capa 1 (si no, un muro tapado perdía
  su sombra).
- Suelos, techos, muros, decoración de muros, lámparas del subsuelo y
  plantas de muro van por bloques; las criaturas tapadas se ocultan en
  pantalla (siguen pensando y sonando igual), salvo con sombras activas y a
  menos de 80 u: entonces se dibujan para que su sombra pueda asomar.
- Validación: `node tools/test-occlusion.mjs 60` dibuja el mismo fotograma
  con y sin oclusión desde posiciones al azar y compara píxel a píxel.

## 4. Perfiles gráficos (`src/profiles.js`)

| Perfil | Píxeles (quality) | DPR máx. | Sombras | Plantas de muro (densidad/alcance) | Naturaleza real del Área | Lluvia visual | Far |
|---|---|---|---|---|---|---|---|
| BAJO | 0,6 | 1,5 | no | 0,4 / 45 u | no | 0,55 | ×0,92 |
| MEDIO | 0,85 | 2 | 1024 | 0,7 / 55 u | automático | 0,8 | ×1 |
| ALTO | 1 | 2 | 2048 | 1 / 60 u | automático | 1 | ×1 |
| ULTRA | 1 | 3 | 4096 | 1 / 80 u | sí | 1 | ×1,1 |

- **Automático** elige perfil por el dispositivo (`guessProfile`: móvil,
  `deviceMemory`, núcleos). Con *Adaptación dinámica* activada la escala de
  resolución se ajusta sola y, si aun así se sostiene < 24 FPS (sin sombras
  y con la escala al mínimo), baja un perfil como mucho cada 12 s y avisa.
- **Nunca cambian la jugabilidad**: las criaturas, objetos, puertas,
  trampas, la IA, el far lógico de la IA y la niebla de juego son iguales en
  todos los perfiles. Sólo cambia lo que se pinta.

## 5. Ajustes de accesibilidad (Ajustes → *Imagen y accesibilidad*)

| Ajuste | Clave (`mazerunner.settings.v1`) | Efecto |
|---|---|---|
| Calidad gráfica | `gfx` (`auto/bajo/medio/alto/ultra`) | perfil |
| Adaptación dinámica | `gfxAdapt` | escala dinámica + bajar perfil |
| Efectos de ambiente | `fxAmb` 0..1 | lluvia, relámpagos, viñeta del director |
| Movimiento de cámara | `camShake` 0..1 | balanceo, golpes, sacudidas y cambio de FOV |
| Volúmenes por grupo, vibración, sensibilidad, indicadores visuales de sonido | (M1/M2, sin cambios) | — |

Jugar sin sonido: los indicadores visuales (`soundcues.js`) señalan
criaturas, pasos y avisos; la viñeta del director muestra el nivel de
peligro también con el volumen a 0.

## 6. Contratos para ampliar el juego

### Nueva criatura
1. Entidad con los campos de IA de `docs/gameplay/CONTRATOS.md`
   (`state`, `aware`, `floor`, `x/y`, `dead`, `dormant`). Si se añade a
   `game.grievers`, el director ya la cuenta (`AI.CHASE` = persecución,
   `SEARCH/INVESTIGATE/ALERT` = tensión) y el LOD de IA la incluye.
2. En render3d, sincronizar su malla en `_syncEntities` y respetar
   `this._vis.pointVisible(x, y)` para ocultarla si está tapada.
3. `dispose()` debe liberar geometrías, materiales **y esqueletos**
   (`skeleton.dispose()`: sus texturas de huesos se fugaban en v19).
4. Sonidos: `creature.vocal/attack/state` (docs/audio/CONTRATOS.md).

### Nuevo sector / bioma
1. Lo genera world.js (rejilla, `biome`, `wallH`); la oclusión no necesita
   nada: usa `world.grid`/`wallH` y se recalcula con `world.version`.
2. Mallas nuevas por bloque: poner `mesh.userData.cx/cy` =
   `floor(x/VIS_CHUNK)`, `floor(y/VIS_CHUNK)` y añadirlas al grupo del piso;
   así entran solas en la oclusión. Una malla gigante sin `cx/cy` siempre se
   dibuja (correcto pero lento).
3. Si el sector debe tener su música, añadir el caso en
   `Director.update` (sólo presentación) y la pista en audio.

### Nuevo sonido
1. Recurso CC0/compatible, registrado en `tools/make-audio.py` (el script
   guarda qué original produce cada archivo publicado).
2. Ejecutar `node tools/build-licenses.mjs`: el registro consolidado
   (`docs/LICENCIAS.md`, `docs/licencias.csv`) falla si hay un archivo
   publicado sin licencia conocida.

## 7. Pruebas

| Herramienta | Qué valida |
|---|---|
| `tools/test-occlusion.mjs [n]` | oclusión no cambia la imagen; ahorro de llamadas/triángulos |
| `tools/bench-scenes.mjs` | FPS, llamadas, triángulos, memoria por escena y perfil (`BD=1`, `NOADAPT=1`) |
| `tools/test-expedition.mjs` | expedición de 13 pasos con transiciones, música y calma |
| `tools/test-perf.mjs` | carga, pausa, cambio de pestaña, 3 reinicios sin fugas, persistencia de ajustes |
| `tools/test-gameplay/audio/world/ai/mobile/singlefile.mjs` | regresión de M1/M2 |
