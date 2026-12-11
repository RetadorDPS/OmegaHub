# Auditoría C0: realismo visual, personajes, colisiones y cámara

Fecha: 2026-12-11. Herramienta: `tools/shots-c0.mjs` (Chrome con SwiftShader, perfil gráfico fijado a «medio» o «alto»). Las capturas van a `_tmp/c0/` y **no se suben** al repositorio. Nada de esto se ha visto en un móvil físico.

## 1. Personajes de la fogata y humanos

| Hallazgo | Gravedad | Estado |
|---|---|---|
| Mara, Brann, Silas y Teo salían **calvos y sin barba**. `look.hairStyle` era un texto y el constructor esperaba una lista: fallo antiguo. | Alta | Arreglado (`actor3d.js`) |
| Se sentaban y se levantaban de golpe, de un fotograma a otro. | Alta | Arreglado: transiciones `Sitting_Enter` y `Sitting_Exit` con el estado nuevo `rise` en `camp.js` |
| Cuerpos inertes en reposo: sin respiración, sin mirada y sin reaccionar a nadie. | Alta | Arreglado: capa de vida `src/actorlife.js` (respiración según el esfuerzo; miran al jugador, al que habla, a la fogata o a la amenaza; giro repartido columna/cuello/cabeza, con muelle crítico) |
| Todos con la misma ropa: los colores `shirt` y `pants` de cada Primero no se usaban. | Media | Pendiente (U2) |
| Piel con aspecto plástico bajo luz directa: sin dispersión subsuperficial. | Media | Pendiente (U2) |
| Puntas de los dedos pálidas en el primer plano de los puños. | Baja | Pendiente de revisar (U2) |

## 2. Agarres

Se revisaron con capturas el machete y la espada de Brann (reposo, lado, andar, correr, golpe y salto). Las otras familias (hacha, lanza, arco y escudo) quedan para U3. La herramienta llamaba a una función de escudo que no existe y hay que corregirla.

## 3. Colisiones

| Hallazgo | Gravedad | Estado |
|---|---|---|
| No había colisión dura entre jugador, criaturas, escuadra, compañera y Primeros: se atravesaban. | Alta | Arreglado: `src/bodies.js` (malla espacial de 4 m, 2 iteraciones, reparto por masas, empuje que respeta las paredes, criaturas grandes casi inamovibles y jefe inamovible) |
| En los pasos bajos, el radio de apoyo era de 0,16 m. De pie se metía medio cuerpo dentro de la losa antes de que saliera el aviso. | Alta | Arreglado: radio del cuerpo de 0,28 m y despenetración (`parkour.js`) |
| No te agachabas solo delante de un paso bajo. | Media | Arreglado: agacharse automático con sonda de techo a 0,5 y 1,0 m; te levantas solo al salir (`player.js`) |
| El área de golpe ya era independiente del cuerpo físico (`combat.js`). | — | Se mantiene |

## 4. Parkour

Obstáculos artificiales: un tronco cilíndrico apoyado en dos estacas, cajas, la caseta de tejado plano negro (paso bajo «shed») y losas en forma de caja. Los de estilo `rock`, `rootrock`, `ruinwall`, `column` y `brokenwall` se integran mejor. Pendiente en U5.

## 5. Suelos

- El Área es un césped verde uniforme con ruido. Alrededor de la fogata no hay tierra pisada. Las piedras de la fogata son grises y de pocos polígonos.
- El suelo de las Ruinas es marrón y monótono. El industrial está bien.
- Los **«parches blancos»** que se veían en las capturas eran el foco del farol (62 cd, caída 1) contra la pared a 1–2 m. Arreglado: se atenúa con la distancia a lo que tiene delante y tiene una penumbra más suave (`render3d.js`).

Pendiente en U6: shader por bioma (tierra pisada, guijarros, hojas, humedad, grietas y antirrepetición).

## 6 y 7. Cámara estrecha y combate

- En un pasillo de 2 m (dentro de una choza del Área) la cámara choca y se acorta de 4,6 a 2,6 m, se eleva 0,6 m y no atraviesa la pared. En uno de 1,1 m se mantiene a 3,9 m sin chocar.
- Falta adaptar el encuadre a la anchura (hombro hacia el lado abierto y FOV) y tener en cuenta a los enemigos.
- En combate, dos criaturas traídas al punto estrecho quedaron a 0,83 y 1,24 m del jugador. Antes de `bodies.js` se solapaban con él.
- Falta un límite de atacantes simultáneos según el espacio.

Pendiente en U7.

## 8. Fallos antiguos encontrados al pasar las pruebas

- `test-crew`, «Experiencia y botín para la escuadra»: fallaba de forma intermitente. El botín raro de un compañero llamaba a `progress.discover('rar1')`, que da +10 de experiencia **al jugador**. Arreglado en `loot.js`: el botín que va a la bolsa de un compañero ya no cuenta como hallazgo tuyo.
