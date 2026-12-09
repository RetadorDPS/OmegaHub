# Informe · Misión EXTRA: Expedición asistida, audio y cinemática

> Encargo literal: `docs/continuidad/misiones/M05_EXTRA_expedicion_asistida.md`. Rama `claude/funny-edison-k3a4i4`.
> Leyenda: **[auto]** = prueba automática en Chrome sin cabeza (SwiftShader) o Node; **[medido]** = valor objetivo calculado; **[no probado]** = nadie lo ha comprobado todavía. **Nada se ha probado en un móvil físico.**

## 1. Cómo se usa

- **Jugar:** https://maze-runner-laberinto.vercel.app (también `MazeRunner.html` y el APK).
- **Expedición asistida:** en la portada, botón **«🧭 Expedición asistida»** (continuar o nueva). Dentro, la barra del equipo (arriba a la izquierda) muestra a los cuatro compañeros. El botón **«Órdenes»** de esa barra o la tecla **O** abren las órdenes:
  - Seguir explorando;
  - Voy yo delante (siguen al jugador libremente);
  - Esperad aquí;
  - Reagrupaos;
  - Buscar refugio;
  - Otro destino;
  - Descansar;
  - Terminar.
- **Diagnóstico:** se abre desde Pausa → **«📊 Diagnóstico»**, con la tecla **F3** o con `?diag=1` en la dirección, y se recuerda entre sesiones. El botón **«Copiar informe»** copia la ubicación, las métricas y los últimos eventos.

## 2. Equipo de expedición (`src/squad.js`, `src/squadui.js`)

### 2.1 Los cuatro compañeros
Reutilizan el cuerpo de los compañeros del cooperativo: el mismo formato de «remoto», el modelo, las animaciones y el render de armas y armaduras. Son deliberadamente muy fuertes.

| Rol | Nombre | Arma | Vida | Daño | Comportamiento |
|---|---|---|---|---|---|
| Capitana / exploradora | Arden | lanza | 520 | 90 | Elige el destino y marca el camino. No se aleja más de 20 m del jugador: si él se queda a más de 34 m, vuelve a por él |
| Protector | Borak | machete, armadura pesada | 1100 | 140 | Se mantiene junto al jugador, intercepta y bloquea el 40 % de los golpes que recibe el jugador si está a menos de 4,5 m |
| Arquera | Lys | arco | 420 | 110 | Dispara de 30 m (impacto inmediato con trazo visible) |
| Explorador de apoyo | Tomi | machete | 480 | 70 | Se desvía a cofres, vetas y restos cercanos, avisa de peligros y levanta al jugador si cae |

### 2.2 Exploración real
- La capitana busca fronteras con una búsqueda en anchura sobre la rejilla de navegación real (`g.nav`), de hasta 11 000 nodos y radio de 70 celdas. Puntúa:
  - celdas no visitadas;
  - zonas sin descubrir en el minimapa;
  - regiones nuevas;
  - cofres, refugios y monumentos **existentes** (`world.pois`).
- Hay una memoria de lo visitado por piso y una lista tabú de destinos fallidos o bloqueados, para no repetir bucles. «Otro destino» fuerza una ruta alternativa.
- No se simula nada: los destinos, los refugios y los cofres son los del mundo generado.

### 2.3 Combate y protección
- Eligen objetivo en el radio de amenaza y usan los movimientos de combate del juego (`MOVES`). Las muertes cuentan para el jugador (`onKill`): **el jugador recibe XP**, y el botín cae como siempre.
- El daño que recibe el jugador baja al 55 %.
- Un golpe mortal activa un rescate (el equipo lo levanta, con 8 s de espera entre rescates). Si el rescate no está disponible, el jugador sobrevive con 1 de vida.
- Los compañeros caídos se levantan solos pasado un rato.
- **La derrota solo llega si caen todos.** Entonces se reaparece en la fogata con el equipo, sin perder nada.

### 2.4 Noches y varios días
- Al aviso de noche, la capitana busca el refugio real más cercano (`wx.refugeAt` y los refugios de los puntos de interés) o la fogata del Área.
- «Descansar» acelera el ciclo ×5 y cura, solo si no hay amenazas cerca.
- La expedición continúa al día siguiente desde donde estaba.

### 2.5 Mensajes
Mensajes cortos en burbuja sobre el compañero y en la barra («Región nueva: …», «Cofre a la vista», «¡Contacto!», «Refugio cerca»…). No hay IA externa ni voces.

### 2.6 Aislamiento
- **Guardado propio:** `localStorage['mazerunner.expedicion.v1']`. Nunca toca las 3 ranuras, las de cooperativo, las puntuaciones ni las muertes de Pesadilla.
- La expedición fuerza la dificultad «normal» y no registra la partida en clasificaciones (`registerRun` y `flushDeaths` están desactivados en este modo).
- Al ganar, no se borra ninguna ranura ni se registra puntuación.
- **No hay transferencia:** el equipo y el inventario de una expedición solo existen en su propio guardado.
- El modo normal, el cooperativo y las dificultades no cambian: el equipo solo se crea si `opts.expedition` está activo y no es cooperativo.

### 2.7 Rendimiento
- El cerebro del equipo se actualiza cada 0,5 s y cada miembro piensa de forma escalonada.
- Rutas A* con límite de nodos, replanificadas aproximadamente cada segundo.
- Coste medido **[auto]**: 0,025 ms de media y 0,3 ms en el peor fotograma.

## 3. Panel de diagnóstico (`src/diag.js`)
- Solo funciona mientras está abierto (con su propio rAF) y se repinta cada 500 ms. Cerrado, cuesta cero.
- **Medidos:**
  - FPS, actual y media de 10 s;
  - ms por fotograma y peor fotograma;
  - zona, sector y coordenadas;
  - criaturas totales, activas y cercanas;
  - objetos y miembros del equipo;
  - bloques cargados y en cola;
  - draw calls y triángulos del fotograma completo (`render3d.frameInfo`, que suma la pasada del arma);
  - geometrías y texturas en GPU;
  - calidad.
- **Memoria:** solo donde el navegador da `performance.memory` (Chrome). En los demás aparece «no medible», nunca una estimación disfrazada.
- Registra caídas (fotograma de más de 70 ms o menos de 24 FPS) con su contexto, y los últimos avisos del juego.
- Medido **[auto]** en el Área: unas 226 draw calls y 96 000 triángulos.

## 4. Audio (`tools/gen-soft-audio.py`, todo propio)
- **Música del Área:** `audio/music/area_ambient.mp3`, 144 s en bucle circular, re dórico, pads con movimiento lento y campanas lejanas. Sonoridad -19,7 LUFS **[medido]**. Mezcla compensada para altavoces de móvil (57 % de la energía entre 300 y 1000 Hz).
- **Efectos nuevos, breves y con pico de -9 dBFS** (duración del archivo, que incluye la cola de reverberación):
  - recoger: 0,55 s;
  - recursos: 0,6 s;
  - monedas: 0,9 s;
  - recompensa: 1,5 s;
  - subir de nivel: 2,5 s.
- **Golpe de descubrimiento:** de 4 s, limitado a uno cada 40 s.
- La subida de nivel ya no usa la fanfarria de victoria de 7,6 s, que queda solo para ganar la partida.
- Licencia: «Propio» en `LICENCIAS`; generación determinista y reproducible.
- **[no probado] a oído:** nadie ha escuchado todavía el resultado. Lo único verificado son las medidas.

## 5. Cinemática aérea del título
- **Franjas blancas:** los muros de la Región 1 no tenían tapa superior y en la vista aérea se veía el fondo. Ahora tienen tapa, solo en el mundo del título, así que la partida no cambia.
- Alrededor de la cámara se cargan los bloques del streaming, la flora de muro y el vestido de bioma. El mundo no queda cargado entero, y al salir se libera como siempre.
- **Plano nuevo «ruinas»:** sobrevuela el sector de expansión de superficie más cercano.
- El plano «sector» es ahora más luminoso.
- `test-cine` **[auto]**: 0 intersecciones con la geometría, todos los cortes en negro y altura mínima de 1,53 u.

## 6. Verificación

| Prueba | Resultado |
|---|---|
| `test-squad` (nueva, 26 comprobaciones) **[auto]** | 26/26 |
| Regresión completa (32 pruebas) **[auto]** | 32/32 tras dos correcciones de rendimiento (§6.1) |

### 6.1 Resultados
Regresión en Chrome sin cabeza (SwiftShader, sin GPU) de este entorno. **[auto]**

- **Primera vuelta (32 pruebas):**
  - 26 pasan a la primera, entre ellas `test-sectors` (la Región 1 no cambia), `test-coop` (25/25), `test-expedition` (17/17), `test-loco` (49/49), `test-biomes` (120/120), `test-occlusion` y `test-stream`.
  - `test-squad` (21/26) y las tres `test-oldsave` fallaron por causas del entorno de prueba, no del juego:
    - `test-squad` se ejecutó mientras yo lanzaba otras pruebas en paralelo. Repetida sola: **26/26**.
    - Los servidores de las versiones antiguas estaban arrancados en la carpeta equivocada. Bien arrancados: **3/3** (E2, M3 y M4 cargan, continúan y se vuelven a guardar en el formato nuevo).
  - `test-gameplay` («Renderiza sin congelarse»: 3,9 FPS frente a un mínimo de 5) y `test-perf` (partida en 30,8 s frente a un límite de 30 s) **fallaron también solas**.
- **Comparación con M5A (`cd4eb3a`) en la misma máquina:** 23,2 s y 5,8 FPS. Era una **regresión real del EXTRA**, con dos causas, ya corregidas:
  1. La cinemática del título cargaba el streaming con el plano lejano de la vista aérea: hasta 70 bloques de las Ruinas Exteriores. Además, la primera actualización de la partida aún medía distancias desde la cámara del título.
     - Ahora la cinemática limita la carga a 150 u alrededor del plano.
     - En la partida, si la cámara está a más de 40 u del jugador (un corte), solo cuenta la distancia al jugador.
  2. Con el título más pesado, cada fotograma pasaba de 250 ms en este entorno. La resolución dinámica descartaba esos fotogramas como si fueran una pausa, así que **nunca se adaptaba**.
     - Ahora cuentan, con un tope de 250 ms. Solo se descartan los de más de 1,5 s (volver de otra pestaña) o con la página oculta.
     - Esto también protege a un móvil débil real.
- **Después de corregirlo:**

  | Prueba | Resultado |
  |---|---|
  | `test-perf` | 9/9 (partida en 23,6 s) |
  | `test-gameplay` | 64/64 (12,3 FPS) |
  | `test-cine`, `test-m42-ui`, `test-stream`, `test-expansion`, `test-mobile`, `test-devtools`, `test-squad` | Pasan |

- **Cambio en una prueba:** en `test-gameplay`, la comprobación V17 «agachado cruzas la losa» exigía vida exactamente 100. Con más FPS, en esa espera se completa una subida de nivel, que cura (100 → 150,7). La trampa no se disparó. Ahora exige «vida ≥ 100 y sin disparo», que es lo que la prueba quiere medir.
- **Limitación:** con la misma resolución, el título sigue siendo un 15–20 % más pesado que en M5A, sobre todo por las tapas de los muros en la vista aérea. Solo afecta a la pantalla de título.

## 7. Limitaciones reales
- **Nada probado en un móvil físico.** El rendimiento con cuatro compañeros solo se ha medido en Chrome sin cabeza.
- **El audio no se ha escuchado.** Solo se ha medido.
- Las flechas de la arquera son de impacto inmediato, con un trazo visual; no hay proyectil físico.
- Un compañero que se queda a más de 70 m y fuera de la vista, o en otro piso, se reubica junto al jugador. Es deliberado, para que nadie se pierda.
- La capitana explora por fronteras: puede tardar unos segundos en elegir un destino nuevo cuando el entorno ya está muy visitado.
- Las órdenes de compañeros en cooperativo no existen. La expedición es solo para un jugador.
