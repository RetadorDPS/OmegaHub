# Historial de misiones (resumen)

Cada misión se resume en pocas líneas. El detalle está en su informe.

## Anteriores a la Fase 1 (diciembre de 2026)

| Versión | Qué se hizo | Informe |
|---|---|---|
| V10–V19 | Laberinto en three.js, combate y arco, vista de brazos con IK, pantalla de inicio, Los Primeros, armaduras visibles, subsuelo, APK, exploración (restos, forja), la película completa (puertas, asedio, compañeros, el Acantilado). | `DISENO_EMOCIONAL.md`, historial de Git |
| Recursos 3D | Texturas PBR CC0, personaje Quaternius más UAL, armas low-poly. Los originales están en `assets-originales/` (raíz). | `docs/LICENCIAS.md` |
| M1 (audio) | Motor Web Audio, 309 sonidos CC0, música adaptativa, ambientes. | `docs/audio/` |
| M2 (jugabilidad) | IA (percepción, memoria, navegación), cámara, NPC, control táctil. | `docs/gameplay/` |
| M3 (experiencia) | Director de experiencia, perfiles gráficos, oclusión por bloques, accesibilidad. | `docs/experiencia/` |
| V21 y V22 | Pálido; La Huida y epílogo. | `docs/INFORME_V21.md`, `docs/INFORME_V22.md` |
| M4.1, M4.2 y M4.3 | Locomoción y resistencia; HUD, editor de controles y 3 ranuras; cooperativo privado de hasta 3 jugadores con Supabase. | `docs/INFORME_M41.md`, `M42`, `M43` |

## Fase 1 en adelante (las 10 misiones)

### Misión 1: auditoría y arquitectura (commit de la Entrega 1)
- Auditoría completa, con los problemas P-01 a P-NN, y las ADR de la 001 a la 012.
- Recursos gratuitos investigados y plan de entregas.
- Se corrigieron tres fallos: cooperativo y ranuras, audio del APK y WebSocket.

### Misión 2: dificultad, muerte y progresión (`2920694`)
- Tabla única de dificultad (`src/data/difficulty.js`) y muerte transaccional (`src/death.js`).
- Integridad: `runId`, cementerio y registro en Supabase (`mr.runs`).
- Variantes de objetos por dificultad.
- Pesadilla con muerte permanente.

### Misión 3: expansión del mundo (`a1e56f0`)
- **Mundo:** Región 1 idéntica (comprobado con su huella) más Las Ruinas Exteriores (`r02`): 12 sectores, 20 enlaces de 9 tipos y superficie ×3,33.
- **Render:** carga dinámica por bloques de 48 u (`stream3d.js`), sin fugas de geometría.
- **Criaturas:** navegación A* en todo el mundo.
- **Jugabilidad en la expansión:** portones, palancas, cofres, restos, vetas, refugios y guardián de plaza.
- **Guardado:** estado por id estable (`wx`).
- **Pruebas:** `test-sectors`, `test-stream`, `test-xnav`, `test-oldsave`…
- **Informe:** `docs/fase3/INFORME_M3.md`.

### Misión 4A: biomas (cerrada en el relevo 2)
- **Arquitectura en tres capas (ADR-014):** catálogo de datos (`src/data/biomes.js`), capa lógica (`src/biomeworld.js`: agua, barro, caminos secos, accesorios, obstáculos e influencia) y render por bloques (`src/biome3d.js`).
- **Cinco biomas jugables** en las Ruinas Exteriores (bosque, pantano, ruinas, fortaleza y cavernas), con material, vestido, partículas, luz, niebla y audio propios de día y de noche, y transiciones entre ellos.
- **Sonido diurno:** entre 5 y 9 dB más bajo según el bioma, y ya no es la misma cama en todas partes.
- **Región 1 idéntica; partidas antiguas compatibles.**
- **Errores corregidos en el cierre:** P-M4-7 (prueba de expedición), P-M4-1 (cámara tras un salto), P-16 (archivo único con `file://`) y tres pruebas que medían con el reloj de pared (bowpad, biomes, perf).
- **Rendimiento:** optimizado en el cierre (`floraLite`, `floraNear`, `bioTreeNear`). El bosque sigue por debajo de antes en «bajo» (9,2 frente a 12,2 fps con SwiftShader).
- **Pruebas:** `test-biomes` (120 controles) y regresión completa en verde.
- **Informe:** `docs/fase4/INFORME_M4A.md`.

### Misión 4B: exploración, secretos, recursos y peligros (cerrada en el relevo 2)
- **Arquitectura en cuatro capas (ADR-015):** datos (`src/data/exploration.js`: 19 recursos, 7 peligros, 6 tipos de secreto, reglas por bioma y por dificultad), lógica determinista sin three.js (`src/exploreworld.js`, en dos fases y con flujos de azar propios), estado y reglas (`src/discovery.js`, estado en `wx.state.ex`) y presentación por bloques (`src/discovery3d.js`).
- **Salas secretas** en los pasillos sin salida que ya existían, cerradas con los portones de la M3 (`kind:'hidden'`): 6 mecanismos (grieta, vegetación, agua, combinación, piedra, escombro), cada uno con pista. Cámaras del tesoro con botín determinista que no se saquea dos veces.
- **Recursos** en el inventario de siempre (`p.mats`): se recogen, vuelven a crecer, se usan, se refinan y se venden. Un raro por bioma.
- **Peligros ambientales** por bioma (zarzas, fango, gas, techo inestable, losas, saeteras, roca mojada), con la regla del 40 % en Pesadilla. Las trampas antiguas ya no se distinguen desde lejos.
- **Criaturas por bioma:** guardianes (criaturas de la M3 reutilizadas, sin añadir ninguna), emboscadas en el bosque, sumergidas en el pantano y actividad distinta de día y de noche.
- **Mapa:** lo descubierto se añade sin saturar; los muros secretos se pintan como muro.
- **Región 1 idéntica; partidas de la M3 y la E2 compatibles** (la regresión detectó y se corrigió que los guardianes eran 12 criaturas añadidas).
- **Rendimiento:** piezas fusionadas por material (`mergeStatic`); en «bajo», hasta −1,9 fps en las Ruinas Exteriores con SwiftShader; la Región 1 queda igual.
- **Pruebas:** `test-explore` (45 controles) y regresión completa en verde.
- **Informe:** `docs/fase4/INFORME_M4B.md`.

### Misión 5A: calidad del personaje, agarre de armas y animaciones (relevo 2 y 3)
- **Causa real del arma mal agarrada:** giro fijo igual para todas las armas sobre un ancla cuyo eje iba de los dedos a la muñeca; además, clips incompatibles (reposo agachado, estocada que giraba el tronco 90°), un apaño de cuaternión en el arco y diseños sin familia.
- **Agarre por familias (ADR-016):**
  - datos en `src/data/grips.js` (8 familias y ajustes por arma);
  - lógica en `src/grips.js`: marco de la mano medido en sus huesos, IK de dos huesos, giro natural de la muñeca, mano secundaria, cierre de dedos y vainas;
  - una capa del tren superior en `src/actor3d.js` que se mezcla con la marcha, la guardia y los golpes.
- **Armas:**
  - machete y espadas, con postura relajada y en guardia;
  - hachas y martillo, con peso visual;
  - hacha doble, a dos manos;
  - lanza, con golpes propios y dos manos en guardia;
  - arco, con tensado, suelta y vuelta de la cuerda en 1.ª y 3.ª persona;
  - armas guardadas visibles.
- **Herramientas:** banco de calibración interno `tools/armas.html` (no se publica) y `tools/test-grips.mjs` (19/19, 300 posturas más 71 de la Corredora).
- **Preguntas heredadas** (`docs/fase5/PREGUNTAS_M5A.md`):
  - P-03: documentado;
  - P-M4-5: nombres cambiados;
  - P-M4-6: sustituto propio con `?natura=0`, y corregidos los árboles negros sin el pack;
  - P-M4-10: medido, sin cambios.
- **Informe:** `docs/fase5/INFORME_M5A.md`.


### Misión EXTRA: expedición asistida, diagnóstico, audio y cinemática (relevo 3)
- **Expedición asistida** (`src/squad.js`, `src/squadui.js`): equipo autónomo de 4 (capitana, guerrero, arquera, explorador) que explora por fronteras sobre la navegación real, combate, te rescata, gestiona las noches y tiene **guardado propio** (no toca las 3 ranuras ni la clasificación). Órdenes con el botón «Órdenes» o la tecla O.
- **Panel de diagnóstico** (`src/diag.js`): Pausa → «📊 Diagnóstico», `?diag=1` o F3.
- **Audio propio** (`tools/gen-soft-audio.py`): ambiente del Área y efectos breves y suaves.
- **Cinemática del título:** tapas de muro en la vista aérea, Ruinas Exteriores y vegetación alrededor de la cámara, plano «ruinas».
- **Rendimiento:** la regresión encontró dos regresiones reales (streaming del título → partida y resolución dinámica que no se adaptaba con fotogramas muy lentos); corregidas (P-X-1).
- **Pruebas:** `test-squad` (26) y regresión completa en verde (32/32).
- **Informe:** `docs/fase5/INFORME_EXTRA.md`.

### Misión 5B: supervivencia, parkour y mapa interactivo, con el anexo del minimapa (relevo 3)
- **Movimiento contextual** (`src/moveset.js`): salto, aterrizaje, caídas, agacharse, pasar por debajo, superar, trepar, agarre al borde y escalada de caras con asideros, con aguante y animaciones propias.
- **Capa de parkour en el mundo** (`src/parkour.js`, `src/parkour3d.js`, `src/pkgame.js`): obstáculos, plataformas, pasos bajos, miradores, cofres en alto y refugios por bioma. La Región 1 no cambia. Los muros del laberinto no se escalan.
- **Supervivencia:** aguante revisado, persecuciones con tope, Bruto, refugios, descanso junto a la hoguera y etiquetas.
- **Mapa interactivo y anexo del minimapa:**
  - el minimapa del HUD es el intermedio, con tamaño, transparencia y alcance ajustables;
  - mapa completo superpuesto sin pausa (se sigue caminando), con zoom, arrastre, centrado y marcadores;
  - se pinta lo que se ve (cono de visión largo);
  - multitáctil.
- **Errores corregidos al verificar:**
  - cofres que se reabrían el día 0;
  - cámara por encima de los techos bajos;
  - el mapa completo tapaba el minimapa;
  - un fotograma de 0 ms se contaba como 16 ms (antiguo).
  - Pruebas que fallaban con el mundo del 10-12 (también en la EXTRA): `test-occlusion`, `test-biomes` y `test-explore`.
- **Pruebas:** `test-parkour` (46/46) y la regresión completa en verde. `MazeRunner.html` 5/5.
- **Informe:** `docs/fase5/INFORME_M5B.md`.

### Misión 6A: arsenal, armaduras, rarezas y evolución del equipamiento (relevo 3)
- **Catálogo central** (`src/data/items.js`), **ejemplares** con rareza, afijos, durabilidad y variante (`src/inventory.js`), y **calculadora única** con topes (`src/gearcalc.js`). Con el equipo de siempre, los números son los de antes.
- **16 familias** con identidad de combate (ritmo, alcance, crítico, penetración, grieta, aguante, espalda, ruido y pasillos estrechos), 9 juegos de golpes y 20 armas nuevas. Se añaden **escudos con bloqueo frontal** y **7 armas únicas** ligadas a lugares y criaturas (una mítica, solo en Pesadilla).
- **Armaduras ligera, media y pesada:** peso, esquiva, aguante, aplomo y ruido, que ahora oyen los Grievers.
- **Botín** por fuente y dificultad (`src/loot.js`): el mítico solo existe en Pesadilla y las exclusivas se deshacen fuera de su modo.
- **Panel «Equipo»** con reserva y comparación, más una **reparación básica** en Brann.
- **Escuadra** con equipo del catálogo y **arsenal de prueba** en la expedición.
- **`weapons.glb` (licencia desconocida) deja de usarse:** todo el arsenal es procedural.
- **Errores corregidos al verificar:**
  - una armadura perdida al morir se duplicaba en la reserva;
  - el escudo se orientaba hacia la palma;
  - prueba intermitente en `test-squad` (antigua).
- **Complemento prioritario (dentro de la 6A):**
  - se retira la cámara en primera persona (ADR-018) y se pule la tercera: altura suavizada, brazos por encima del hombro y de la cabeza en espacios reducidos, alejamiento con muelle;
  - llega el farol de cintura (luz de área con las manos libres), sin luces dinámicas nuevas para el jugador;
  - catálogo de fuentes de luz preparado para la 6B y la 6C;
  - nueva prueba `test-camara`.
- **Pruebas:** `test-arsenal` (52) y `test-grips` ampliada (34, 795 posturas).
- **Informe:** `docs/fase6/INFORME_M6A.md`.
