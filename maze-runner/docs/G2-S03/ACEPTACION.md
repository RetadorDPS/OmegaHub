# G2 · Sector 3 «Ciudadela de los Olvidados» · prueba de aceptación conjunta (CONTRATO §1–§6)

Claude 1 (mundo, cámara, jugabilidad e integración) · rama `g2/s03-mundo` · arte de Claude 2 integrado hasta `ee59c75`
(`g2/s03-arte`). Versión previa y de vuelta atrás: producción `0818c06` = `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3` (sw `f7c9-expedicion-1`).

**Dónde se ha probado.** Todo en Chrome sin pantalla con SwiftShader (gráfica emulada por CPU, 4 núcleos), con la partida real
(`index.html`, mismo `game.update` y `Renderer.render`) movida con los mandos de la Ciudadela (`src/g2/s03/view/enlace.js`, los que
usa el dedo). **Nada se ha probado en un teléfono físico**: fluidez, temperatura, tacto y sonido de oído quedan PENDIENTES.

Servidor para todas las pruebas con navegador: `cd maze-runner && python3 -m http.server 8010 --bind 127.0.0.1`.
Las herramientas de `tools/g2-s03/` que por defecto usan el 8070 se lanzan con `PORT=8010`.

## §1 · Recorrido, Brecha, guardar dentro y fuera, día y noche, morir y reaparecer

| Comando (desde `maze-runner/`) | Resultado |
|---|---|
| `PJ=mateo,iria node --no-warnings tools/g2-s03/test-conjunta.mjs 1234` (y 44, 227, 778) | 21/21 por protagonista y semilla |
| `node --no-warnings tools/test-expedition.mjs` | `OK: 8 trofeos, persistencia, rastro y rescate.` |
| `node tools/test-world.mjs` · `test-sectors.mjs` · `test-nav.mjs` | Todo bien; la Región 1 idéntica en 8 semillas |
| `node --no-warnings tools/test-oldsave.mjs` (contra producción `0818c06`) | Bien: criaturas en su índice + 16 habitantes `g2s03.*` al final, 0 casillas de mapa perdidas. La prueba guarda en el centro del sector, que depende de la semilla del día. Con la de hoy (20261230) ese sitio cae sobre la escalinata de las Galerías: la carga aparta al corredor 1,0 m, al suelo libre (`version.js`). Antes la prueba exigía el mismo sitio exacto y fallaba; ahora acepta ese apartado, comprobando que el sitio viejo está ocupado y el nuevo libre a ≤ 3 m |
| `node tools/g2-s03/test-juego.mjs` · `test-partidas.mjs` · `test-mundo.mjs` (212) · `test-rutas.mjs` (80) | Todo bien |
| `PORT=8010 node tools/g2-s03/partida.mjs 1234` | Todo bien (diez viajes sin crecer) |

`test-conjunta` hace, con los mandos: Área → avenida (torno) → plaza → Área; la palanca de la Brecha con el Guardián vivo
(no abre) y vencido (abre); día ⇄ noche con el reloj corriendo; muerte en la plaza → «Revivir» → suelo válido y Guardián
repuesto; guardar en el Área y dentro, recargar y «Continuar» en el mismo sitio.

## §2 · Rutas, alturas, vacío, secretos, sonido

| Comando | Qué prueba | Resultado |
|---|---|---|
| `node --no-warnings tools/g2-s03/test-alturas.mjs <semilla>` (1234, 44, 227, 778) | cada escalera peldaño a peldaño (tramo máx. 0,27 m, 10 alturas) arriba y abajo; cada puente por encima (sin caer) y por debajo (a ras de suelo); salto; nada encima de peldaños ni tableros; flecha desde un puente a la altura del arquero; escupitajo que pasa por debajo no toca y a su altura sí | 22/22 por semilla |
| `node --no-warnings tools/g2-s03/test-vacio.mjs <semilla>` (1234, 44, 227, 778) | junto a los muros de cada zona y sobre los puentes, joystick en 8 direcciones con la cámara diagonal dibujando: píxeles de vacío (fondo pintado de magenta, cielo oculto) | **0,00 % de vacío en todos los fotogramas de las 4 semillas**: 10 zonas, 42–44 sitios y 1000+ fotogramas por semilla, más el sonido del vado, la plaza y el puente (por encima y por debajo). Pasada final tras el suelo de seguridad y la cámara, 30-dic |
| `test-rutas` (80) · `test-partidas` · `test-juego` · `test-vida` | dos rutas al portón, atajos, grieta antes y después, secretos que no se filtran, persecución al refugio | Todo bien |

**Fallos encontrados y corregidos en A5.2**
- **La escalera del bastión (avenida) no llegaba arriba.** Su sitio era fijo (`u = 12`) y la puerta de las estatuas escala con el ancho
  del bloque: con la semilla 1234 la estatua oeste (2 × 2 m, 4,9 m de alto) caía sobre los peldaños 7–10. Ahora se mide desde la
  puerta y queda 1 m al oeste de la estatua (`src/g2/s03/world/plan.js`).
- **Una caja de los suministros caía sobre la escalera del suroeste** (semilla 227). El ancla pasa de `u = 8` a `u = 10`.
- **Disparos entre alturas (fallo del juego base, también en producción):** el escupitajo comprobaba la altura absoluta (`s.h < 2.1`),
  así que en un adarve o un puente te daba uno que volaba por debajo. Ahora se mide desde los pies del corredor (`src/game.js`), y
  el escupidor apunta al pecho aunque estés arriba (`src/entities.js`). Las flechas del jugador salían siempre a 1,45 m del suelo:
  ahora salen a la altura del arquero (`src/combat.js`). En el suelo no cambia nada.
- **Vacío visible en el paso de ronda (el anillo que rodea la Ciudadela).** `test-vacio` lo encontró con la semilla 1234:
  **hasta el 25 % de la pantalla** sin nada pegado al muro sur. Dos causas, las dos del mundo y la integración:
  1. la cámara diagonal, siempre al suroeste del corredor, salía del bloque y quedaba sobre la masa de la Región 1, que no
     tiene caras hacia la Ciudadela ni tapa: se veía a través de ella. Ahora, junto a los bordes oeste y sur, la cámara se
     empina de forma suave (de 50° hasta 80°) para no salir del bloque (`src/g2/s03/world/integrate.js · camera`);
  2. el muro exterior del anillo es más bajo (pretil) que el colosal de la R1 (9 m), y la R1 no dibujaba su cara porque al
     lado «había muro». Ahora los muros de la R1 dibujan la cara que da a la Ciudadela, y llevan tapa los que quedan a 48
     casillas o menos del bloque, que es hasta donde llega el encuadre (`src/render3d.js · buildWallGeoms`). Es sólo dibujo:
     la Región 1 lógica no cambia (`test-sectors`).
  Después: 0 fotogramas con vacío en las 10 zonas. Queda una costura de 1 px entre suelo y soportal (máx. 0,04 % de la
  pantalla, por debajo del umbral), que es de la vista: anotada para Claude 2.
- **Sonido:** sobre el tablero de un puente sonaba piedra; ahora suenan tablas (`src/audio.js · surfaceAt`). Agua en el vado del
  jardín y piedra en la plaza, comprobados en `test-vacio`. Comprobado por la superficie que pide el sonido, no de oído.
- Melé del jugador (`strikes.js` mide desde `p.z`), melé de criaturas (`zReach`) y abanico/línea del Guardián (`b.z < 1,6`) ya
  respetaban la altura: revisado, sin cambios.

**Vacío en las semillas 44, 227 y 778 (A5.3).** Con lo anterior, la 1234 quedaba limpia, pero las otras tres aún enseñaban
vacío en «ruinas», plaza y puente: entre el 0,2 y el 0,5 % de la pantalla, y una o dos veces el 5–7 %. Para repetir cada caso
hay una herramienta nueva: `SEED=778 SEQ=3.14159 node tools/g2-s03/repite-vacio.mjs 258.5 203.5`. Vuelve a pasar la secuencia de
la prueba en el sitio y con el ángulo que deja el log, y guarda el peor fotograma. Se encontraron dos causas:
1. **Agujeros de la vista.** Detrás de un vano de la masa (227, plaza) no había suelo dibujado, y en esquinas donde una manzana
   recortada toca otra sin recortar quedaban rendijas. Las casillas afectadas son de la Ciudadela, sin zona y con masa encima:
   la vista no pone suelo bajo la masa.
   **Arreglo en la integración:** un suelo de seguridad oscuro bajo todo el bloque, 1,2 m por debajo del suelo (más hondo que el
   agua más profunda), en `src/g2/s03/world/integrate.js`. Si la vista deja un hueco, se ve piedra en sombra, no el cielo. Cuesta
   1 llamada de dibujo y 2 triángulos.
   **Para Claude 2:** sigue mereciendo la pena cerrar esas caras y el suelo bajo los vanos de la masa (`masas.js`, `piedra.js`,
   caras «−1» de `adapta.js`).
2. **La cámara volvía a 50° despacio al dejar el borde**, y durante ese medio segundo salía del bloque. Ahora se empina al
   momento y sólo vuelve suave (`integrate.js · camera`).
Resultado tras el arreglo: **778 sin un solo fotograma con vacío en las 10 zonas** (44 sitios), y los peores casos de 44 y 227
repetidos con `repite-vacio`: 0 %. Pasada completa final de 1234, 44 y 227 (778 ya estaba hecha con el arreglo): **todas las zonas al 0,00 %**, 17/17 comprobaciones por semilla.

## §3 · Armas, mochila, protagonistas

`test-conjunta` (Mateo e Iria, 4 semillas): espada, lanza, hacha, escudo y arco moviéndose a la vez con el joystick: daño a un
lancero, fatiga, esquiva lateral; arco tensado y cancelado sin disparar, y tensado y soltado con daño; mochila abierta con su botón.
Premio del Guardián (Guanteletes de la Cadena): uno solo, se guarda y vuelve tras recargar (`test-vida`). Miniaturas, agarres a dos
manos y golpes de frente: B3 de Claude 2 (`tools/test-grips.mjs` 34/34, `tools/g2-s03/cuerpo.mjs`, `golpes-de-frente.jpg`).

## §4 · Vistas, vídeo y comparación con las láminas

- Seis vistas auténticas con HUD, semilla, posición, hora, ajustes y dispositivo (Claude 2, `tools/g2-s03/juego.mjs`):
  `evidencias-arte/1-avenida…6-plaza` a 16:9 ligero y 20:9 alto; lado a lado con las láminas en `evidencias-arte/comparacion-laminas.jpg`.
- Vídeo continuo de la partida real (exploración → combate con el Guardián → regreso al Área), con HUD, mandos y una franja con
  semilla, posición, hora, zona, perfil y equipo: **`evidencias-a5/video-1234-alto.mp4`** (+ `.json` con las fases). Datos: 3273
  fotogramas a 15 por segundo (3 min 38 s de juego), 960×432, perfil alto, Mateo. Recorrido: El Área → avenida → galerías → jardín
  inundado → plaza → pelea con el Guardián (22 s) → regreso por el paso de ronda y la avenida → El Área («sentarte junto al fuego»).
  Comando: `PORT=8010 W=960 H=432 FPS=15 node --no-warnings tools/g2-s03/video.mjs`.
  **Límites declarados en la franja:** la partida corre a paso fijo, no en tiempo real (SwiftShader dibuja a unos 2 fps), y la vida
  está asistida (≥ 80 %), porque el guion no esquiva como un jugador. Sin esa ayuda, la primera grabación acabó con el corredor
  muerto en el paso de ronda y siguió grabando la pantalla de muerte; ahora la herramienta se para con un error si el corredor muere.
  La segunda se atascaba en las ruinas al volver; ahora el regreso pasa por el portón de la avenida. Las dos se descartaron.
- Desviaciones (las de Claude 2 siguen vigentes, `AVANCE-2.md`): la cámara real mira más desde arriba que las láminas; la plaza
  (~47 m) no cabe entera con los anillos y la reja; galerías y avenida algo desnudas; charcos del cruce claros de día.

## §5 · Rendimiento

`node --no-warnings tools/g2-s03/rendimiento.mjs` (semilla 1234, Mateo). Partida real: `g.update(1/30)` + `Renderer.render`.
Recorrido de 90 s: persecución de dos lobos hasta el refugio (30 s), vado ⇄ cascada del jardín (30 s) y pelea con el Guardián
(30 s). Por formato y perfil: una vuelta con caché fría (perfil nuevo del navegador), calentamiento de 30 s y tres vueltas.
Después, cinco viajes Área ⇄ Ciudadela con el montón medido tras recoger basura (CDP). Log completo:
`evidencias-a5/rendimiento.log`.

**Qué se mide y qué no.** Es el tiempo de CPU del fotograma (juego + preparar el dibujo). La gráfica emulada es otro proceso y no
lleva el ritmo: sin esperarla, su cola crecía y de vez en cuando bloqueaba un fotograma 2–7 s
(`evidencias-a5/rendimiento-sin-sincronizar-16x9.json`; diagnosticado: 0–4 ms de `update`, todo en el dibujo, sin programas ni
texturas nuevas, y desaparece al esperarla). Ahora se espera a la gráfica tras cada fotograma **fuera** de la medida (lectura de
1 píxel) y se anota aparte. Para que SwiftShader no domine, el lienzo se dibuja a 0,06 de resolución y las sombras a 64 × 64:
las llamadas de dibujo, triángulos, pasadas y materiales son los del perfil. **No son FPS de un teléfono.**

| Formato · perfil | Fría p95 | Calientes p95 (3 vueltas) | Mediana | Pausas > 50 ms | Llamadas | Triángulos | Gráfica emulada (mediana) |
|---|---|---|---|---|---|---|---|
| 16:9 · ligero (bajo) | 14,0 ms | 15,0 · 14,8 · 15,8 | 9,2–10,0 | 0 | 109–120 | 193–203 k | 28–31 ms |
| 16:9 · alto | 17,4 ms | 15,5 · 17,6 · 21,3 | 10,8–13,9 | 0 | 124–134 | 315–326 k | 75–84 ms |
| 20:9 · ligero (bajo) | 18,7 ms | 16,0 · 16,0 · 18,4 | 9,9–11,8 | 0 | 126–136 | 204–216 k | 33–41 ms |
| 20:9 · alto | 24,3 ms | 17,3 · 15,1 · 18,1 | 10,4–11,9 | 0 | 122–147 | 321–333 k | 84–90 ms |

- **Carga en frío:** 12,1–14,1 MB y 315 peticiones hasta jugar (8–10 s en este equipo). Los recursos propios de la Ciudadela pesan
  1,2 MB (`textures/g2s03` 0,99 MB, `models/g2s03` 0,24 MB) y se piden sin bloquear (imágenes y GLB perezosos de la vista).
- **Memoria tras cinco viajes:** montón −1,1 a +1,6 MB (sin crecer); geometrías +31 a +135 y texturas +8 a +26 en los dos primeros
  viajes (carga perezosa) y después planas (p. ej. 785 → 880 → 917 → 923 → 927 → 927).
- **Metas:** ligero (33,3 ms) se cumple con holgura en los dos formatos. Alto (16,7 ms) queda **en el límite**: la mediana de los p95
  es 17,6 ms (16:9) y 17,3 ms (20:9), con vueltas por debajo y por encima. Con la gráfica sin esperar (cola libre, el otro extremo
  del mismo equipo) los p95 de alto eran 11–12 ms. Perfil de CPU de alto (`PROF=… rendimiento.mjs`, `tools/g2-s03/perfil-cpu.mjs`):
  sin la espera a la gráfica, el coste se reparte en three.js (matrices 18 %, envío de dibujo); la vista de la Ciudadela ya congela
  sus piezas fijas (20 de 200 objetos se recalculan). Congelar los bloques del laberinto de `stream3d` arriesgaba las puertas por
  menos de lo que varía una vuelta y no se ha hecho. Partículas, sombras y reflejos no influyen en esta medida de CPU: su efecto es
  de gráfica y sólo se puede medir en el teléfono.
- **Android real: PENDIENTE.** No se certifica ningún FPS. Para medirlo: Configuración → Gráficos → panel 📊 → «Grabar sesión» →
  el mismo recorrido → «Exportar JSON».

## §6 · Fallos pendientes y vuelta atrás

- Pendiente de dispositivo físico: fluidez, temperatura, tacto, sonido de oído (Claude 2 lo pide también).
- Alto a 16,7 ms: en el límite en el emulador; decidir con la medida del teléfono.
- `test-alturas`: una vez, en una de unas diez repeticiones, el corredor retrocedió 2,6 m bajo el puente de las galerías sin golpe
  registrado; no se ha vuelto a reproducir. La prueba deja traza fotograma a fotograma si vuelve a pasar.
- **`test-m14-camara` «correr-girando: sin tirones» 0,17 (límite 0,12)**: falla igual, con el mismo 0,17, en producción `0818c06`, así
  que es anterior a G2. Además ocurre en la Región 1, no en la Ciudadela. La traza fotograma a fotograma muestra dos saltos laterales sueltos, en los
  fotogramas 41 y 46: la cámara se acerca de 5,4 a 5,1 m al rozar un obstáculo mientras gira alrededor del corredor (choque de la
  cámara volumétrica). Suavizarlo sin dejar que la cámara entre en los muros (`test-camwall`) es trabajo de la cámara M14 y no se
  mezcla en esta entrega. Las demás 41 comprobaciones pasan.
- **Adaptador provisional** `src/g2/s03/world/adapta-materiales.js`: en el archivo único, las fotos PBR de la vista se piden en 512.
  Se retira cuando `view/materiales.js` lo haga por sí mismo (Claude 2). `test-singlefile` 6/6 con él.
- **Vuelta atrás:** en Vercel, «Instant Rollback» del proyecto `maze-runner-laberinto` a `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3`
  (= `0818c06`, sw `f7c9-expedicion-1`). En git, el SHA de vuelta atrás es `0818c06`: es antecesor de `g2/s03-mundo` y no se ha
  borrado ni reescrito nada. Al volver, el sw anterior sustituye al de G2 igual que se comprobó a la inversa. Las partidas guardadas
  en la Ciudadela siguen cargando: los campos de G2 son opcionales.

## §7 · Publicación (30-dic-2026)

| Qué | Resultado |
|---|---|
| Despliegue | `dpl_BafZj6rY463wgMU2o5gweLiXAc5i`, producción, READY, sin error de alias |
| Rama y SHA | `g2/s03-mundo` @ `8e2fb5805809a4d4a6ad6d311cd18f2d09258873` (mundo + arte de `g2/s03-arte` fusionado) |
| Dominio | **https://maze-runner-laberinto.vercel.app**: `sw.js` sirve `VERSION = 'f7c9-g2s03-1'`; `index`, vista y adaptador responden 200 |
| Actualización desde el servicio anterior | Un perfil de Chrome persistente abrió producción **antes** de publicar (sw activo `f7c9-expedicion-1`, caché `maze-runner-f7c9-expedicion-1`). Después de publicar, la misma carpeta pasa sola a `f7c9-g2s03-1`, con una sola caché (la vieja se borra), juego y menú cargados y 0 errores. En una segunda carga sigue igual. Herramienta: `node tools/g2-s03/actualiza-sw.mjs <perfil> [url]` |
| Arranque en frío | Perfil nuevo: sw `f7c9-g2s03-1` controla la página, juego y menú cargados, 0 errores |
| Partida en el dominio | Iria, semilla 1234, avenida: HUD «Ciudadela de los Olvidados · Avenida del Torno», vista G2 cargada (k = 1), aviso del torno, 0 errores (`evidencias-a5/produccion-avenida-iria.png`) |
| APK | Workflow «Maze Runner · APK Android» sobre `8e2fb58`: completed / success |
| Producción anterior (vuelta atrás) | `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3` = `0818c06` |

**Acceso desde El Área:** al empezar o continuar, desde la fogata del Área se sale por la puerta y se va hacia el este, hasta el
Sector 3 (con la semilla 1234, unos 80 m). Se entra por la Avenida del Torno; la región aparece en el HUD y en el mapa. Dentro
hay seis ambientes: Avenida del Torno, Galerías partidas, Jardín inundado, el Cruce, el Refugio y la Plaza del Guardián. Los rodea
el Paso del Oyente.

**Mandos:** joystick izquierdo para mover (tres velocidades según cuánto se empuja), botón grande para atacar,
⤴ para saltar o trepar, ↪ para esquivar, »» para correr, ⚡ para usar o examinar (torno, rejas, grieta), mochila 🎒 para equipo
(espada, lanza, hacha, arco, escudo) y mapa en el minimapa. El vídeo de `evidencias-a5` muestra los mandos en pantalla.

