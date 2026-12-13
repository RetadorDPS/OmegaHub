# El Sol Sumergido · Santuario del Guardián

Rama `codex/santuario-guardian-01` sobre `8790b87` de `claude/funny-edison-k3a4i4`. Esta prueba es independiente de la misión 7C.

![Irión al despertar](02-despertar.jpg)

## Jugar

En horizontal, elige **Prueba del Santuario** en la portada, selecciona una clase y pulsa **Entrar al Santuario** junto al anillo. La ruta directa es `/?santuario=1` si la raíz web es `maze-runner/`. Añade `&perfil=bajo` o `&perfil=alto` para fijar el perfil. El inicio rápido deja al personaje a cinco metros del sello.

Para ir a pie marca **Caminar desde el Área** antes de seleccionar clase. En la semilla 2471, ve al oeste, luego al norte hasta la puerta del sector 1. El sello está al otro lado, en (111, 117.3). Busca la estrella en el mapa. En una partida individual normal el botón del umbral abre otra pestaña de prueba, sin importar al personaje. Cooperativo y expedición no muestran el portal.

**Irión, el último meridiano**, nivel 19, tiene 780 puntos de vida. La corona y el núcleo pasan del turquesa al ámbar y al rojo al cruzar el 66 % y el 32 %. Sal del radio de Segar, desplázate perpendicularmente al Meridiano y deja atrás el área marcada por Eclipse. La última fase acorta el aviso y la recuperación. Tras el golpe, aprovecha el núcleo expuesto (+20 %). El guerrero puede parar o esquivar, el arquero tensar y soltar, y el mago lanzar sus dos hechizos. El pulso musical acelera con las fases.

**Reliquias** abre el inventario temporal y pausa la acción. Hay un préstamo antes de vencer. La primera victoria concede las dos piezas, una sola vez por sesión. **Equipar ambas** muestra la Aguja del Alba en la mano y el Manto de Irión unido a la columna del avatar. Con la hoja seleccionada se aplica +25 % de daño directo y se recuperan 8 puntos de vida cada tres impactos. El manto reduce el daño del guardián un 15 %. Vuelve al equipo de clase para recuperar el arco o el bastón. **Explorar** conserva la cámara y el movimiento tras la victoria. **Reiniciar** conserva las reliquias de la sesión. **Salir** o recargar descarta la prueba.

## Evidencias

[Vídeo del combate](combate.mp4) · [Umbral](01-umbral.jpg) · [Perfil alto](03-alto.jpg) · [Perfil bajo](03-bajo.jpg) · [Bóveda](09-boveda.jpg) · [Hoja](04-aguja.jpg) · [Armadura](05-manto.jpg) · [Segar](06-segar.jpg) · [Eclipse](07-eclipse.jpg) · [Meridiano](07-meridiano.jpg) · [Caída](07-derrota.jpg) · [Recompensa](08-victoria.jpg).

Capturas de Chromium a 960 × 480 con entrada táctil emulada. El vídeo de 7,1 s procede de 71 fotogramas del lienzo WebGL del juego a diez por segundo de simulación, sin HUD HTML ni sonido. El corredor se colocó a tres metros para grabar el combate con el equipo prestado. El vídeo no mide la velocidad de renderizado.

## Implementación y procedencia

- `index.html`, `src/main.js`, `src/game.js`, `src/minimap.js` y `src/sanctuary/gate.js` añaden entrada, marcador, aislamiento y transición. La página experimental sustituye su acceso a localStorage por memoria antes de importar el juego, evita registrar la partida y omite el guardado. No se toca el generador ni la tabla de dificultades.
- `src/sanctuary/room.js` usa el jugador, controles, habilidades, proyectiles, defensa y canal de daño de Griever con un cerebro propio. Una escena independiente usa coordenadas locales sobre el centro despejado del Área, con radio jugable de 11,85 m y cámara limitada a 13,15 m. La sala y sus modelos se importan al entrar. El reinicio reutiliza la escena. La salida descarga el documento y sus recursos.
- `src/sanctuary/art.js` genera geometría original mediante perfiles de revolución, placas biseladas y piezas articuladas. El pavimento radial se dibuja en una textura compartida de 1024 o 2048 píxeles. Arquería y astrolabio usan InstancedMesh. Materiales estándar, luz hemisférica, direccional y puntual, sombras de contacto simuladas, niebla y 170 o 540 motas. Música sintetizada con el motor existente.
- Cero recursos externos nuevos. Three.js r169 (MIT), avatar y animaciones de Quaternius (CC0 1.0), efectos de audio y recursos existentes conservan los créditos de [LICENCIAS](../../LICENCIAS.md) y [catálogo](../../licencias.csv). El catálogo previo marca ocho recursos del juego base sin documentar, entre ellos naturaleza y armas. No se importaron esos modelos para crear al jefe o las reliquias. No se ha resuelto la procedencia de esos originales.
- `MazeRunner.html` se regenera con `node tools/build-single.mjs`. Para probar la versión modular desde `maze-runner/` ejecuta `python3 -m http.server 8010 --bind 127.0.0.1` y abre el índice. Para un Preview de Vercel selecciona esta rama, raíz `maze-runner/`, sitio estático, sin comando de compilación y sin promoverlo a producción.

## Verificación

Con el servidor anterior, Chromium y playwright-core del proyecto raíz, ejecuta `node tools/test-santuario.mjs guerrero alto`, `node tools/test-santuario.mjs arquero bajo` y `node tools/test-santuario.mjs mago alto`. Las variables opcionales CAPTURAS y VIDEO indican directorios de salida para JPEG. La prueba avanza la simulación en pasos controlados, dirige al personaje hacia el jefe y usa entradas de combate. Comprueba también el sector, el botón de esquiva, reinicio, límites y la separación de un valor de control del almacenamiento.

Pasaron `test-sectors.mjs` (8 semillas), `test-world.mjs` y `test-nav.mjs`. En Chromium con SwiftShader, muestras exploratorias de diez intervalos de animación dieron 2,74 FPS en el Área de la versión base y 4,35 FPS en la sala con guerrero. Los encuadres son distintos. El contador de Three.js pasó de 230 llamadas y 50 112 triángulos a 147 llamadas y 43 531 triángulos. La captura en bajo con arquero registró 167 llamadas y 45 033 triángulos. No son mediciones de una GPU móvil. No se ha probado hardware físico, cooperativo en red ni la suite completa de regresión.

Los tres ensayos de clase pasaron las fases I, II y III, vencieron y obtuvieron dos objetos. Se verificó el HTML autónomo por HTTP con las solicitudes HTTPS bloqueadas, incluida la ruta a pie mediante movimiento simulado del jugador desde (183, 195) hasta (111, 117.56) en unos 21 segundos de carrera. La política de Chromium impidió abrir file:// directamente. El MP4 y las imágenes proceden del juego modular. No se ha desplegado en producción.
