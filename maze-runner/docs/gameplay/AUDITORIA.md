# Misión 2 · Auditoría de jugabilidad, combate, criaturas e IA (v19.0 → v19.1)

Auditoría hecha leyendo el código de v19.0 y midiendo en el navegador
(Chrome sin GPU, SwiftShader). Cada hallazgo indica qué se ha cambiado en
v19.1 o por qué se ha dejado como estaba.

## 1. Bibliotecas evaluadas

| Biblioteca | Versión mirada | Licencia | Tamaño | Decisión |
|---|---|---|---|---|
| yuka (steering, FSM, percepción) | 0.7.8 | MIT | ~1 MB (npm) | **No.** Aporta FSM y «memory system», pero pensados para mundos continuos; aquí el mundo ya es una rejilla y lo que necesitábamos son ~300 líneas propias. |
| recast-navigation-js / @recast-navigation/core | 0.44.0 | MIT (Recast/Detour: zlib) | ~180 KB core + WASM | **No.** Una navmesh generada a partir de la rejilla duplicaría información que ya está en `world.lgrid`, y obliga a regenerar la malla al cerrarse puertas y moverse muros. |
| recastnavigation (C++) | — | zlib | — | No aplica (se usaría a través de la anterior). |
| @dimforge/rapier3d-compat | 0.21.0 | Apache-2.0 | ~15 MB | **No.** Las colisiones son círculo-contra-rejilla (`world.circleBlocked`) y funcionan; una física completa costaría rendimiento y tamaño en móvil sin ganancia jugable. |
| three-pathfinding | 1.3.0 | MIT | pequeño | **No.** También necesita navmesh. |
| three.js | r169 (ya vendorizado) | MIT | — | Se mantiene (no se cambia el motor). |

Todas son compatibles con uso comercial; no se ha añadido ninguna. Coste: 0 €.

## 2. Hallazgos y cambios

### Criaturas (Griever.update, `src/entities.js`)

| Hallazgo en v19.0 | Efecto en el juego | Cambio en v19.1 |
|---|---|---|
| La vista era sólo distancia + línea de visión: **veían por la espalda** (360°). | Imposible pasar por detrás de un Griever. | Campo de visión por especie (110°-230°) + zona periférica cercana (25-45 % del alcance) donde te notan aunque no miren. Persiguiendo siguen viendo 360°. |
| Detección instantánea. | Sin margen para reaccionar. | «Conciencia» de 0 a 1: sube en 0,3-1 s según lo cerca y centrado que estés (instantánea de muy cerca). Mientras sube, la criatura está en **ALERTA**: se para, deja de balancear la cabeza, sus luces laten más rápido y gruñe bajo (aviso visual y sonoro). |
| El oído usaba la distancia en línea recta **a través de los muros** y fijaba tu posición exacta. | Te «oían» al otro lado de un muro y venían directos. | Sin línea directa el alcance baja al 60 % y sólo sabe la zona (error de hasta 9 u): va a **INVESTIGAR**, no a perseguir. Con línea directa y cerca, te localiza (persigue como antes). |
| BÚSQUEDA y PERSECUCIÓN sin contacto seguían el campo de flujo **hacia tu posición real**. | Omnisciencia: perderles era casi imposible. | Sin contacto van a la **última posición conocida** + 1,2 s de tu dirección de huida; luego BÚSQUEDA: barren 5-14 u alrededor durante 10 s × paciencia (×1,4 de noche) y después **REGRESAN** a su zona. |
| La patrulla iba en línea recta a un punto al azar; se quedaba contra los muros. | Grievers «atascados». | Rutas A* por el laberinto lógico (`src/ai/nav.js`), con puertas cerradas como obstáculo. |
| Todas las criaturas a < 140 u se actualizaban cada fotograma. | Coste innecesario. | LOD: a > 60 u (Manhattan) y sin perseguir, piensan 1 de cada 3 fotogramas (escalonadas) con el tiempo acumulado. Medido: 36 criaturas activas de noche = **0,14 ms/fotograma** en la CPU de pruebas. |
| No había ruidos puntuales. | Golpes y flechas no atraían a nadie. | Ruidos del bus de eventos: golpes (16 u), choque de bloqueo (18 u), flecha en piedra (18 u, en madera 12, en carne 6 — **en el punto de impacto**: sirve para despistar), muerte (14 u), aterrizaje (9 u), tensar/soltar el arco (5 u). |

**No se ha cambiado** ningún valor de `SENSE`/`PAL_SENSE` (alcances de vista
y oído, velocidades, daño, salto) ni de `ATK`, `VARIANTS` o la economía.
Las persecuciones con contacto, los ataques, el chillido de caza, la pareja
del Pálido, la huida herida, el miedo a la luz y el «olfato» nocturno
(que te busca cerca de donde estás cada 7-14 s) siguen igual.

**Impacto en la dificultad (justificado):** perderle la pista a un Griever
ahora es posible si rompes la línea de visión y te alejas, y pasar por su
espalda con sigilo funciona. A cambio, de noche el olfato sigue acercándolos
a ti y la búsqueda dura un 40 % más. Es lo que pedía la misión («sin
omnisciencia») y lo que hace la película: los Grievers cazan, no adivinan.

### Jugador (`src/player.js`, `src/actor3d.js`)

| Hallazgo | Cambio |
|---|---|
| La velocidad saltaba al instante de 0 a 8,1 u/s y frenaba en seco. | Aceleración/frenada exponencial: 95 % en ~0,2 s al arrancar y ~0,17 s al frenar (`ACCEL_RATE` 14, `DECEL_RATE` 18). Mismas velocidades máximas. |
| `speedNow` era la velocidad **pedida**, no la real: contra un muro el personaje corría en el sitio y sonaban pasos. | `speedNow` = desplazamiento real medido; la zancada (`gaitPhi`), las pisadas y el esqueleto usan esa velocidad. Contra un muro: 0 u/s y la fase no avanza (probado). |
| No había velocidad del jugador para predecir (`p.vx` no existía; el Escupidor apuntaba sin anticipar). | `player.vx/vy` = velocidad actual. El Escupidor ya la usaba (`p.vx \|\| 0`): ahora anticipa de verdad, como estaba diseñado. |

### Cámara (`src/render3d.js`)

| Hallazgo | Cambio |
|---|---|
| Un único rayo de colisión: en esquinas la cámara asomaba por rendijas. | Tres rayos paralelos (centro y ±0,25 u). Se acerca deprisa al chocar y se aleja despacio (sin saltos). |
| Distancia fija. | Ajuste «Distancia de la cámara» 75-130 % en Opciones. |

### Combate (`src/combat.js`)

Sin cambios de daño ni tiempos. Se revisó: el golpe fuerte interrumpe el
ataque enemigo, la recuperación da +35 % de daño, la espalda ×1,5, el
hitstop y la esquiva con invulnerabilidad. La respuesta ya era buena; lo
que faltaba era que el ruido del combate tuviera consecuencias (ahora atrae
a criaturas cercanas) y la vibración opcional al golpear/recibir.

### Campamento (`src/camp.js`)

| Hallazgo | Cambio |
|---|---|
| De día los vendedores estaban siempre clavados en su puesto. | Rutina (máquina de estados, sin IA generativa): trabajo 40-100 s → descanso (visitar el puesto de otro, calentarse junto al fuego o mirar la Caja) 14-26 s → vuelta. Máximo 2 fuera a la vez. |
| `_walkTo` sólo esquivaba de lado: se atascaban en la fogata. | Ruta BFS por la rejilla física (8 direcciones, sin cortar esquinas) + rodeo local. |
| — | Si te acercas a su puesto (< 11 u) vuelve deprisa a atenderte; si le hablas donde esté, se para contigo. El comercio nunca queda bloqueado. |

### Orientación, día/noche y controles táctiles

- Orientación: ya existen brújula, mapa de Teo, marcas de tiza, letreros de
  sector, el Muro de nombres y las criaturas con siluetas distintas. No se
  añadió nada nuevo en esta misión.
- Día/noche: los Grievers duermen de día (salvo el «rogue» y el Pálido) y
  los Primeros se reúnen al atardecer; la IA nueva respeta esas reglas
  (las rutinas de día se suspenden a la hora de la fogata).
- Táctil: probado con `tools/test-mobile.mjs` (joystick, botones, giro de
  pantalla). Se corrigió la **prueba**, no el juego: desde v15.2 «Nueva
  partida» pide confirmar si hay partida guardada y la prueba sólo pulsaba
  una vez.
- Vibración (`src/haptics.js`): opcional, redundante y desactivable.

## 3. Lo que NO se ha tocado

Motor gráfico, dimensiones del laberinto, estadísticas, economía, reglas de
tiempo (duración del día, puertas, reorganización nocturna), sistemas
existentes (todos siguen en su sitio).
