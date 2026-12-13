# La Caja del Área · El Diezmo

[Ejecutable 4f284338022cd0000847538c2ba09385f9040523](https://github.com/RetadorDPS/OmegaHub/commit/4f284338022cd0000847538c2ba09385f9040523) · [Archivos](archivos.txt) · [Guía para Claude](../../../../DESPLEGAR_CON_CLAUDE.md) · [Control de autoría](../ESTANDAR.md)

En una partida individual ordinaria, esperar la alarma en la plataforma central del Área. Dejar libre la mitad norte. Desde el frente, pulsar **⚡** o **E** para recoger antes de la noche. La primera entrega comienza pasados 30 s del reloj diurno sin introducción y las siguientes pasados 8 s del nuevo día. El torno tarda tres segundos en subir. Si el espacio está ocupado espera a que se despeje.

![Ración sobre el arcón, desde la cámara del jugador](carga.jpg)

## Comparaciones de partida

| Cámara | Antes, 63320dc | Entrega 2 | Cambio en el fotograma completo |
|---|---|---|---|
| Plaza | [179 llamadas, 87.310 triángulos](antes-plaza.jpg) | [177 llamadas, 89.190 triángulos](plaza.jpg) | −2 llamadas, +2,15 % de triángulos |
| Muelle | [203 llamadas, 87.744 triángulos](antes-muelle.jpg) | [201 llamadas, 89.624 triángulos](muelle.jpg) | −2 llamadas, +2,14 % de triángulos |
| Recogida | [Ración disponible](carga.jpg) | [Retirada y cierre](retirada.jpg) | Una unidad guardada |

[Posiciones y contadores anteriores](antes-vistas.json) · [Nuevos](vistas.json) · [Pruebas](pruebas.txt) · [Ranura y manos](control-autonomo.json) · [Costes y anclajes](coste.json)

Chromium 156, SwiftShader, Three.js r169. Partida de guerrero normal con semilla manual 4242, lienzo del juego sin interfaz, ventana 1280 × 768, perfil Alto. El controlador de pruebas pausa el reloj, fija el instante del día, coloca al jugador y actualiza la entrega con Camp. Misma posición de cámara, verificada en ambos JSON. Las fotos y la prueba de manos corresponden a `e69e070`. El último ajuste mantiene la protección abierta durante la subida con mercancía e indica al jugador que despeje la plataforma. Los encuadres con la entrega ya arriba y al retirarla conservan la misma geometría. El campo `elapsed` mide la llamada JS de cada toma con carga asíncrona, sin esperar al final del trabajo gráfico. No sirve para estimar FPS.

## Secuencia de comprobación

[Vídeo del ciclo corregido](ciclo.mp4) · [Tiempos anteriores](antes-secuencia.json) · [Tiempos finales](secuencia.json)

Se capturan 49 instantes con la cámara del jugador en Bajo, 480 × 288 efectivos, exposición de la escena normal y sonido desactivado. El guion avanza el reloj del campamento 1/6 s por muestra y genera un vídeo a 6 imágenes por segundo. El intervalo de la película es de simulación. La medición toma el tiempo de render y lectura síncrona de un píxel antes de codificar el JPEG. El mundo queda pausado salvo Camp y las animaciones de render. El cobro se dispara antes de medir el cuadro 30, así que los tiempos excluyen serialización y guardado. La referencia usa la versión web anterior y la entrega final el HTML autónomo con los recursos ya cargados. El original baja por su propio reloj de nueve segundos y aún no ha terminado al final del intervalo común de ocho segundos.

| Bajo · ciclo | Mediana de envío y lectura | p95 | Pico de llamadas | Pico de triángulos | Pérdidas de contexto |
|---|---:|---:|---:|---:|---:|
| Antes | 1536,6 ms | 2685,4 ms | 202 | 73059 | 0 |
| Final | 1057,5 ms | 2444,5 ms | 200 | 74939 | 0 |

SwiftShader usa CPU compartida. Hay trabajos concurrentes y diferencias de caché. Los tiempos incluyen la espera forzada de la GPU virtual y fluctúan mucho. La reducción de envíos y el incremento de geometría son reproducibles en estos encuadres. No se deduce una mejora de velocidad, consumo o temperatura en el teléfono.

## Contrato de integración

- Antes sólo subía la jaula con cajas opacas y `Camp.restock` reponía puestos. La introducción conserva la jaula de pasajeros. La entrega personal del territorio 1 aprovecha la misma alarma y reloj. `camp.delivery = { day, type, taken }` es el único manifiesto. `supplyT` avanza de 9 a 6, espera en 6 y baja de 3 a 0 tras recoger o anochecer. La colisión transitoria `world.supplyDock` no modifica la cuadrícula, la semilla ni la navegación persistida.
- `dispatch` selecciona una unidad por día mediante (semilla + día) módulo la longitud del catálogo. Al inicio rota entre `food` y `battery`. Tras visitar al menos un sector del 1 al 8 también rota `medkit`. El tipo se fija al llegar. Es una propuesta conservadora para validar con Claude. No hay moneda ni equipo generado. Otros territorios necesitan su catálogo y marca de territorio cuando existan sus reglas funcionales. El cooperativo, el ensayo y la expedición conservan la reposición sin entrega individual.
- Interacción en superficie a 2,35 m o menos del centro del torno. `nearby` proporciona la etiqueta de ITEM_DEFS y `collect` usa Game.addToBag y Game.saveNow. La escritura única incluye la entrega y los artículos. Al fallar vuelve la pila a su cantidad anterior o se elimina el hueco recién creado. Un guardado sin manifiesto no obtiene entregas retroactivas. No hay protección contra editar el archivo o importar manualmente una partida anterior.
- El pozo trasero se abre independientemente de las hojas abatibles de la introducción. Un fondo oscuro evita ver el cielo bajo la plataforma. Se excluyeron los brotes del área de las chapas. Giran dos ruedas que comparten geometría. Los faroles, el color y la oclusión están horneados en Blender. Los cables y eslabones son estáticos. Los sonidos de motor sintetizados usan el mezclador del juego y las señales existentes de alarma, tope y recogida. Falta escucha en teléfono.
- Los Primeros pueden acudir a mirar la mercancía cuando su descanso habitual elige la Caja. `ports(camp)` de [suministros06.js](../../../../src/suministros06.js) devuelve `area.caja.t1.<vendor>`, posición de aproximación, mirada, destino de trabajo y propuesta de mercancía. Brann recibe metal, Silas cuero, Mara vendas y Teo víveres. Son etiquetas para la futura rutina, no IDs de inventario. La lonja sigue sin mercader asignado.
- Para transporte, Claude debe cargar una vez `const kit = await preparePorters()` de [torno06.js](../../../../src/torno06.js) cuando una reposición real asigne el porte. Confirmar que el turno sigue vigente y que existe el actor con esqueleto `const actor = renderer.vendorModels.get(v.id)?.g`. Al recoger, invocar `kit.lift(actor)`. Desplazar con la rutina existente hasta `returnTo` o el anclaje de `oficios(world.decor.huts)`. Al entregar o interrumpir, llamar `kit.drop(actor)`. Al cambiar de Área o de partida, llamar `kit.dispose()`. No duplicar el stock. El transporte programado hasta las cabañas sigue pendiente. Se forzó la pose de prueba durante 32 actualizaciones en los cuatro actores reales. Distancia máxima entre muñeca y punto de asa en la muestra final de marcha de 2,21 cm. No certifica contacto de todos los dedos a lo largo de la marcha.

## Costes de autoría

| Recurso | Descarga | Coste de dibujo |
|---|---:|---|
| [Torno y tres tipos de suministro](../../../../models/oficios/torno.glb) | 84.636 B | Una sola mercancía visible. 6 envíos y 4.716–4.886 triángulos cerca, 5 y 3.660–3.830 lejos. Un material. El fondo del pozo añade un envío y 2 triángulos durante la apertura. |
| [Bulto de porte](../../../../models/oficios/fardo.glb) | 4.648 B | Opcional. Cuatro clones suman 4 llamadas y 1.008 triángulos, comparten un material y 7.188 B de búferes. |
| [Pátina](../../../../textures/curtido06.webp) | 15.768 B si está fría | Reutiliza el mapa del equipo de 192 × 192, unos 192 KiB en RGBA8 con mipmaps. Se suprime la textura de madera de 256 × 256 creada en cada jaula. |
| HTML autónomo | 35.069.285 B | Crece 78.588 B respecto a entrega 1. Incluye 372 recursos y 189 módulos. La web sólo solicita el torno al acercarse durante la entrega. |

Los búferes únicos de la malla completa suman 212.456 B, incluidos los tres artículos. Es memoria de atributos e índices decodificados. No incluye el coste del controlador, copias GPU, texturas o montículo JavaScript. No hay huesos ni luces dinámicas adicionales en el torno. El acabado secundario se descarta a 4, 8, 13 o 19 m según Bajo, Medio, Alto o Ultra. Se solicita a menos de 34 m, se oculta desde 36 m y se libera al superar 43 m, bajar de planta, terminar o reconstruir el Área. Se ignoran cargas tardías. Si falla el GLB, queda un contenedor rotulado y se reintenta a los 30 s. La referencia de cámara y la colisión se retiran al terminar.

En Node 24, con otros trabajos en marcha, ocho lecturas y preparaciones locales incluida decodificación dieron una mediana de 29,38 ms y una primera lectura de 219,38 ms. El bucle del torno en CPU dio 4,05 µs en movimiento y 0,12 µs en espera por actualización, medianas de 21 grupos de 1.000, sin dibujar. La prueba de cuatro fardos mide geometría compartida. La Caja es única por Área. Falta medir temperatura, consumo, caídas sostenidas y gestos táctiles en POCO F7 Pro y dispositivos menores. [Protocolo de diez minutos](../ESTANDAR.md).

## Fuentes y reproducción

Modelos, animación y gráficos originales de Maze Runner. Herramientas locales de autoría Blender 4.3.2 y gltfpack 0.22. Sin modelos externos nuevos. Se reutilizan la pátina, los esqueletos, los clips y el audio ya incluidos con sus licencias originales. No se distribuyen ejecutables de las herramientas. [Fuente de Blender](../../../../tools/art06/torno.py) · [Empaquetado](../../../../tools/art06/torno.sh) · [Verificación en juego](../../../../tools/art06/caja.mjs).

Desde maze-runner, con los servidores locales del candidato en 8010 y de la copia de `63320dc` en 8607. Sólo regenerar modelos si se edita la fuente. La reconstrucción local produjo ambos GLB idénticos byte a byte.

```bash
sh tools/art06/torno.sh
node tools/art06/entregas.mjs
node tools/art06/coste-caja.mjs
OUT06=/tmp/compara06/ node tools/art06/caja.mjs --antes
OUT06=/tmp/compara06/ node tools/art06/caja.mjs
OUT06=/tmp/compara06/ node tools/art06/caja.mjs --secuencia --antes
OUT06=/tmp/compara06/ node tools/art06/caja.mjs --secuencia --archivo
ffmpeg -framerate 6 -i /tmp/compara06/%d.jpg -c:v libx264 -pix_fmt yuv420p -crf 17 -movflags +faststart /tmp/compara06/ciclo.mp4
```
