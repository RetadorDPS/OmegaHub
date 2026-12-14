# Misión 09 · Maze Runner, experiencia estilizada (primera versión jugable)

Encargo: convertir el prototipo estilizado aprobado de Codex (Umbría: `umbria.html` + `umbria/`) en una versión jugable, extensa y con la misma dirección visual, **sin retirar la experiencia original**. El propietario decide después qué dirección sigue el proyecto.

- **Entrada:** el menú principal (`index.html`) muestra dos tarjetas: «Maze Runner · Experiencia original» (la de siempre, sin cambios) y «Maze Runner · Experiencia estilizada · nueva», que abre `estilo.html`.
- **Horizontal:** al elegir partida se pide pantalla completa y orientación horizontal donde el navegador lo permite (Android/Chrome). En vertical se muestra «Gira el móvil». En iOS Safari no se puede bloquear la orientación: sólo queda el aviso.
- **Recursos separados:** `estilo.html` no descarga el renderizador del original (`src/main.js`, `game.js`, `render3d.js`…), y el menú original no descarga nada de `estilo/`. Lo comprueba `tools/test-estilo.mjs`. Sí se reutilizan, como módulos sueltos, los datos y modelos del original: armas, armaduras, golpes, esqueleto animado, bestias y Griever.

## 1. Archivos

| Archivo | Qué hace |
|---|---|
| `estilo.html`, `estilo/ui.css` | Página, pantalla de carga, HUD y aviso de girar el móvil. |
| `estilo/mundo.js` | Planificador del territorio, 152 × 152 m: el Área en el centro y 8 sectores con identidad propia (Escalinata del Bronce, Jardines Abandonados, Criptas del Coro, Aljibe Hundido, Cantera Derrumbada, Bosque de los Contrafuertes, Barracones Saqueados, Oratorio Oculto). Incluye muros, rampas, piezas con colisión, luces, cofres, criaturas, puertas, secretos, refugios, talleres y nodos de recolección. `world()` añade el estado de las puertas. |
| `estilo/luz.js` | Un único material (sombreado propio) para todo el mundo. Luz horneada por celda: cielo abierto, contacto, altura de sombra del sol y brillo de antorchas. Visibilidad (visto / explorado / desconocido), máscara de suelos, niebla, farol, transparencia localizada del muro que tapa al viajero y tejado que se aparta al entrar en una casa. |
| `estilo/obra.js` | Geometría por tramos de 8 × 8 m construida por cercanía con presupuesto por fotograma (streaming), adelantada en la dirección de la marcha. Incluye llamas instanciadas en una sola llamada de dibujo, casas, arcos monumentales y vegetación asentada en el suelo. |
| `estilo/cielo.js` | Cúpula con sol, luna, estrellas y nubes; colores del día y de la noche. Un día dura 12 min reales. |
| `estilo/camara.js` | Cámara en tercera persona: órbita (giro, inclinación, distancia), vistas Elevada, Media y Cercana, seguimiento suave, brazo que nunca entra en un muro, subida automática sobre los muros en pasillos estrechos, encuadre del rival y del jefe, y recolocación detrás del viajero. **No hay primera persona.** |
| `estilo/actores.js` | Protagonista y criaturas. Armadura del Alba (casco con el rostro visible, peto con hombreras, guanteletes, grebas, botas; acero oscuro, acero claro y oro) y espada «Promesa del Alba» con runa que respira. Se registran en tiempo de ejecución sobre los diseños del original, sin modificar `src/`. Esqueleto, viuda del coro, maniquíes de la armería y adaptador de bestias, Griever, alacrán y colosos de Arte 05. |
| `estilo/juego.js` | Reglas: colisiones por capas, parkour, combate con los golpes del original (`MOVES`), criaturas con estados y ataques anunciados, minijefes, guardián por fases, botín, secretos, progresión, oficios, día y noche, guardado propio. |
| `estilo/ui.js` | HUD, mando táctil y teclado, minimapa, números de daño, barra del jefe, equipo, talleres, armería de pruebas, mapa, pausa y pantalla de partidas. |
| `estilo/sonido.js` | Sonido sintetizado con WebAudio, sin archivos. |
| `estilo/main.js` | Arranque y bucle principal. |
| `estilo/tex/*.webp`, `tools/estilo/texturas.py` | Texturas propias, generadas por procedimiento: hierba, tierra, tablas y tejas. Las losas y los sillares son de Umbría (Codex). |

## 2. Sistemas que funcionan (comprobados en automático)

`node tools/test-estilo.mjs`: **33 comprobaciones correctas, 0 fallos** (SwiftShader, 960 × 540).

| Sistema | Qué se comprueba |
|---|---|
| Menú | Las dos experiencias aparecen; la original arranca y guarda como siempre. |
| Partidas independientes | Clave propia `mr_estilo_v1` con 3 ranuras. Una partida original guardada queda **idéntica** tras jugar, guardar y volver; sólo se añade `mr_estilo_v1`. «Continuar» restaura fichas, jefes vencidos, puertas abiertas, cofres y armas. |
| Área | Hogata y cinco talleres con oficio: herrería (Brann), armería de pruebas, botica (Mara), cartografía (Teo) y almacén (Silas). También caja de suministros, campo de entrenamiento con muñecos y dianas, cabañas, pozo y jardín. De día los oficios trabajan (Brann martillea); de noche se sientan en los troncos de la hogata. |
| Equipo inicial | Alba completa y Promesa del Alba, siempre visibles. No da invulnerabilidad: la defensa total está topada en 62 %. |
| Cámara | En un pasillo de 2 m entre muros de 6 m la cámara sube casi en vertical, nunca queda dentro de la roca y no agujerea los muros, porque ve al viajero. La transparencia localizada sólo se activa si un muro tapa de verdad su cuerpo. |
| Movimiento y colisiones | Celdas de muro, piezas con altura (se suben hasta 0,45 m y se pasa agachado bajo las altas) y cuerpos de criaturas. Una prueba choca contra muros en las cuatro direcciones sin atravesarlos. |
| Combate | Combos con los golpes del original. Ataque fuerte, guardia (mejor con escudo), esquiva con invulnerabilidad breve, Golpe del Alba (nivel 2) y Égida (nivel 4). Las armas a distancia gastan flechas; los bastones, maná. |
| Criaturas | 54 apariciones de 18 especies comunes, más 8 jefes. Entre ellas: lobos (en manada), esqueletos (humanoides con espada), saqueadores, centinelas y colosos de piedra, alacrán, Griever, osos, caimanes, murciélagos y criaturas nocturnas. Cada especie tiene sus ataques anunciados en el suelo (embestida, salto, golpe, escupitajo, terremoto), su botín y su experiencia. |
| Minijefes | Siete: Nhal, Viuda, Veyra, Coloso, Verraco, Capitán y Ossia. Cada uno da un sello y un arma única. |
| Guardián Urd | Tres fases, invocaciones de esqueletos, terremotos y ventanas de exposición (daño ×1,6). Da la Aguja del Alba y abre el Relicario: Égida, Corona y Peto del Custodio, más 200 fichas. La Puerta de los Tres Sellos (`GATES`) deja preparado el paso a futuros territorios y guardianes. |
| Botín y secretos | 20 cofres por escalones. Tres puertas: la de los sellos, el tapiz del coro (osario oculto) y el muro agrietado (celda olvidada). Además refugios con fuego, altar e inscripciones. |
| Parkour | Salto (≈1,06 m), saltar piezas bajas, trepar salientes de hasta 1,65 m y agacharse. Las caídas largas hacen daño. |
| Descanso y muerte | Descansar de noche lleva a la mañana siguiente, guarda y repuebla las criaturas comunes. Al morir se vuelve a la hogata perdiendo el 25 % de las fichas. |
| Talleres | Herrería: mejora +1/+2/+3 con fichas y hierro. Botica: prepara tónicos con hierbas o los vende. Cartografía: cartas por sector. Almacén: flechas, hierro y venta de materiales. Armería de pruebas: lo básico es gratis, lo avanzado se compra y lo excepcional se gana; las piezas se combinan una a una. |

## 3. Capturas

Todas se tomaron desde la cámara del jugador con `tools/estilo/juego.mjs`, en SwiftShader, y están en `docs/estilo/capturas/`:

- `area-dia.jpg` y `area-noche.jpg`: la hogata, los talleres y, de noche, los cuatro oficios sentados.
- `sec1-bronce.jpg` … `sec8-oratorio.jpg`: un punto de cada sector.
- `cri-*.jpg`: lobo, esqueleto, centinela, Griever, Urd y viuda.
- `criptas-viuda.jpg`: combate en las criptas.
- `movil-*.jpg`: 844 × 390 en horizontal, con el Área, la armería de pruebas y el equipo.
- **`comparacion-umbria.jpg`**: el prototipo Umbría 08 (capturas de Codex en `docs/codex/arte-08/`) frente a la M09 en seis lugares equivalentes.

La comparación es honesta. Umbría es más oscura y su cámara va más cerca y más baja, lo que da más atmósfera de fantasía oscura. La M09 se ve más clara de día, con la vista «Media» más alta, y gana espacio de juego y lectura del laberinto. La noche, las criptas y el oratorio se acercan más al prototipo. **Para que se parezca más a Umbría, basta con poner la vista «Cercana» en Pausa o arrastrar la cámara.**

Arreglos hechos al revisar las capturas:
- Al pegarse a un muro alto, la transparencia localizada abría un hueco en el muro y se veía el vacío del interior de la roca. Ahora sólo se activa si un muro tapa de verdad al viajero.
- La barra del jefe seguía en pantalla al alejarse del jefe. Ahora desaparece si el jefe deja de perseguir o queda a más de 30 m.
- Se elimina la petición de un modelo inexistente (`doctor05.glb`) para Mara.
- Las cimas de los muros ya no parecen suelo enlosado: llevan tierra y musgo y se oscurecen con la altura.
- La puerta de los sellos cerrada ya no se ve negra.

## 4. Límites honestos de esta primera versión

- La vista por defecto, «Media», queda alta. En algunos encuadres, la cima de un muro cercano ocupa mucha pantalla (`cri-urd.jpg`).
- **Sin medir en un móvil físico.** Todo se ha medido en SwiftShader (GL por software, ≈ 5 fps a 960 × 540 con unas 90 000 – 150 000 primitivas y 95 – 140 llamadas de dibujo). Esa cifra **no** dice nada del rendimiento en un teléfono. Hay un selector de calidad (alta / ligera) en Pausa.
- Las animaciones de las bestias, el Griever y los colosos son las del original y de Arte 05. La viuda y el esqueleto son piezas nuevas más sencillas.
- El sonido es sintetizado, sin grabaciones.
- iOS no permite bloquear la orientación desde la web: se ve el aviso «Gira el móvil».
- La APK no se ha regenerado con la experiencia estilizada. `MazeRunner.html` (archivo único) excluye `estilo/`.

## 5. La experiencia original sigue igual (regresión)

Batería completa sobre este candidato, con SwiftShader. Todas pasan:

- entregas, oficios, caja, oldsave (9), ranuras, coop-slots (7) y sectores de la Región 1;
- portada-ciclo (17), title-after-run (24), stream-gate (8), expansion (22), criaturas (40), dev (27), combate (37), parkour (47);
- perf (9), mobile (12), adapt (7), arte05-gate (14), estilo (33);
- la prueba táctil de Codex `tools/art08/mobile.mjs`, que sigue entrando por el enlace `#umbria08`.

**Una excepción, ajena a esta misión.** En test-gameplay pasan 63 de 64 comprobaciones; falla «Renderiza sin congelarse», con un umbral de 5 fps. En este contenedor marca 4,7 fps. La producción actual (ec33146), medida en el mismo contenedor, marca 4,8 fps y falla igual. En sesiones anteriores esa misma prueba daba 6,8 fps, así que la diferencia viene de la máquina de pruebas, no del código. No es una medida de rendimiento real.

## 6. Publicación

- Rama `claude/funny-edison-k3a4i4`, caché del service worker `f7c6-estilo09-1`, etiqueta del menú «v26 · dos experiencias · f7c6».
- `MazeRunner.html` regenerado: sigue siendo sólo la experiencia original, sin el selector.
- Commit `cf8f41a`, desplegado en producción como `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` en https://maze-runner-laberinto.vercel.app. Verificado: los etag de `sw.js`, `index.html`, `estilo/main.js` y `estilo/camara.js` coinciden con el md5 de los archivos del commit.
- Para jugar: menú principal → «Experiencia estilizada · nueva», o directamente https://maze-runner-laberinto.vercel.app/estilo.html. En el móvil, en horizontal.
