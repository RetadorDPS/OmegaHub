# Arte 06 · entrega 3 · Los oficios de los Primeros

[Integración con Claude](../../../../DESPLEGAR_CON_CLAUDE.md) · [Archivos](archivos.txt) · [Mediciones](presupuesto.json) · [Anclajes de la semilla 4242](anclajes.json)

Las cinco cabañas se cargan al acercarse en una partida normal. Para comparar, iniciar en dificultad normal con semilla manual 4242 y guerrero. Entrar por el vano de cada cabaña y mirar al fondo. En otras partidas cambian las posiciones y la orientación. Los habitantes siguen su rutina actual. Las tiendas y el inventario conservan sus identificadores.

![Hogar de Brann desde la cámara del jugador](brann-interior.jpg)

## Comparaciones de partida

Cada enlace abre el JPG individual. Las tomas de interiores y Área se hicieron con la cámara normal, en Chromium WebGL por software a 1280 × 768. Se fijó la posición, se pausó la simulación y se dejó cargar la zona. La base 64b098a reúne f7c4 y la entrega 2, con el mismo código visual que f7c5 en estos planos. La posición del jugador es idéntica en cada par. La cámara difiere 2,47 mm en Silas y coincide en los otros cinco. Los contadores son del fotograma completo informado por el motor. Los últimos dos campos de la tabla aíslan la nueva malla del interior.

| Lugar | Antes | Entrega 3 | Llamadas antes → ahora | Triángulos antes → ahora | Interior | GLB N/S |
|---|---|---|---:|---:|---:|---:|
| Fragua de Brann | [Ver](antes-brann-interior.jpg) | [Ver](brann-interior.jpg) | 144 → 142 | 56 809 → 51 011 | 4 794 | 61 824 B |
| Botica de Mara | [Ver](antes-mara-interior.jpg) | [Ver](mara-interior.jpg) | 159 → 156 | 81 503 → 74 813 | 10 080 | 133 260 B |
| Cartografía de Teo | [Ver](antes-teo-interior.jpg) | [Ver](teo-interior.jpg) | 211 → 208 | 94 951 → 89 775 | 4 698 | 57 800 B |
| Armería de Silas | [Ver](antes-silas-interior.jpg) | [Ver](silas-interior.jpg) | 147 → 144 | 56 465 → 53 463 | 9 108 | 145 124 B |
| Lonja | [Ver](antes-lonja-interior.jpg) | [Ver](lonja-interior.jpg) | 212 → 211 | 152 959 → 153 239 | 5 194 | 70 044 B |
| Fogata | [Ver](antes-area.jpg) | [Ver](area.jpg) | 263 → 263 | 95 790 → 95 790 | — | — |

[Poses y contadores anteriores](antes-vistas.json) · [Poses y contadores nuevos](vistas.json). La lonja aumenta un 0,18 % en triángulos. El mismo encuadre se repitió tras reducir su primera versión de 8 606 a 5 194 triángulos. La actividad del entorno puede variar entre cargas. Estos datos no establecen una mejora de FPS.

![Botica de Mara](mara-interior.jpg)

## Qué ha cambiado

- La fragua ocupa un lado del muro. Tiene un conducto troncopiramidal, una bóveda de dovelas sobre el carbón, un yunque de perfil continuo sobre cepo, útiles de forja, fuelle y reserva de metal. El tono sobre los sillares y el suelo procede del hogar.
- El herbario de Mara se organiza alrededor de un panel de vidrio opalino, un secadero, mortero, macetas y un mueble de boticario. El vidrio es opaco y no abre el muro exterior.
- Teo tiene una mesa de tijera, una carta de expedición ilustrada, un astrolabio, instrumentos, cuerdas, equipaje y rollos. La carta es escenografía y no muestra rutas reales de una partida.
- Silas expone geometría extraída del propio catálogo mediante `buildDesign`, `buildShield` y `armorShowcase`. Se reutilizan `espada_peregrino`, `escudo_cometa`, `escudo_tablas`, `casco_brann` y el peto `alpha`. Brann utiliza `martillo_forja`. Son muestras fijas. Los artículos del vendedor y sus precios siguen dependiendo de Camp.
- La lonja conserva un claro central y organiza las mercancías por bahías, con balanza, estiba asimétrica y toneles. Se retiró el mostrador idéntico con alfombra de las cinco escenas.

Cada planta tiene una malla y un material sin luces adicionales. En las tres plantas rectangulares sólo se solicita la alternativa que encaja con la puerta. Las cuatro orientaciones conservan `entry`, `work`, `visit`, `focus` y el anillo sólido. La ocupación se comprobó en 20 montajes y los anclajes coinciden byte a byte. El atlas compartido de 512² pesa 53 814 B aparte del GLB, aproximadamente 1,33 MiB como RGBA8 con mipmaps. El límite de 150 kB es por modelo. La primera visita puede sumar hasta 198 938 B con el atlas. Se libera al alejarse de la última cabaña o al salir de la partida. Blender calcula visibilidad de cada foco y oclusión mediante BVH. Se usa color por esquina, UV y albedo con Meshopt. No hay mapas normales o reflejos dinámicos en estos interiores. El brillo del entorno se adapta a la hora, pero las sombras de mobiliario son estáticas.

## Caja y porte

[Antes](antes-carga.jpg) · [Con la ración](carga.jpg) · [Retirada anterior](antes-retirada.jpg) · [Retirada actual](retirada.jpg) · [Coste local](coste.json) · [Partida web](caja.json) · [Autónomo](autonomo.json) · [Control web](control.json) · [Control autónomo](control-autonomo.json)

Los JPG nuevos de la Caja se tomaron en la versión autónoma. La referencia de entrega 2 procede del [control anterior](../caja/vistas.json). Hay más diferencias de motor entre estas tomas que en los interiores. La toma cargada pasó de 204 llamadas y 76 907 triángulos a 200 y 74 723. La ración aislada con torno bajó de 4 886 a 4 670 triángulos de cerca. El torno completo comprimido pasó de 84 636 a 87 740 B. Mantiene una sola familia de material y hasta seis llamadas visibles. Se ajustaron los tambores, el asentamiento del bastidor, las camisas de los vástagos, la pátina y la presentación de los viales. El sonido sigue siendo el de f7c5.

El manifiesto personal sigue dando **una unidad** de `food`, `battery` o `medkit` según el día y la exploración. El botiquín incluye vendas y dos viales visibles. En el suelo se reutilizan tres vistas ortográficas horneadas en Cycles sobre las texturas de recogida existentes. El [atlas fuente](../../../../textures/suministros06.webp) pesa 28 148 B y no añade envíos ni texturas en GPU. Estos objetos de suelo siguen siendo sprites. El cargamento de la plataforma es 3D.

| Habitante | Porte visual preparado | Destino de inventario para evaluar con Claude |
|---|---|---|
| Brann | Metal y martillo de taller | `mats.hierro` o instancia `martillo_forja` |
| Mara | Viales y gasas | `medkit` o `mats.hierba` |
| Silas | Protecciones curvas y correas | `mats.cuero` |
| Teo | Recipientes de viaje | `food` |

Los cuatro portes pertenecen al campamento. Se prueban con `preparePorters()`, `kit.lift(actor, vendor.id)`, `kit.drop(actor)` y `kit.dispose()`. Sin ID se mantiene el fardo anterior. El kit se descarga sólo al invocarlo, pesa 39 216 B y suma 2 840 triángulos, cuatro llamadas y un material para los cuatro personajes juntos. Los anclajes están en `ports(camp)`. La distancia mano/anclaje se midió al final de 32 pasos. Falta que Claude active las rutas. No hay un reparto autónomo en juego ni se presentan las herramientas de los habitantes como premios del jugador. Para ampliar la recompensa personal, Claude debe acordar el tipo y límite, el alta atómica en materiales o equipo, la reversión si falla el guardado y la migración del manifiesto. `scrap` es moneda y los objetos de misión siguen excluidos.

## Personajes, fauna y guardianes

[Brann anterior](antes-brann.jpg) · [Brann](brann.jpg) · [Mara anterior](antes-mara.jpg) · [Mara](mara.jpg) · [Lobo anterior](antes-lobo.jpg) · [Lobo](lobo.jpg)

Estos tres pares utilizan cámaras de inspección dentro de la partida. Se ocultó el protagonista para ver la cara. [Datos f7c5](antes-detalles.json) y [control de la primera pasada](detalles.json). Los iris tienen paletas por oficio y sombra de párpado. Se matizaron la ceja, el labio, la barba y la raíz del cabello. La cara sigue usando la topología anterior y persisten limitaciones de volumen capilar. No se ha reconstruido la anatomía del protagonista ni se certifica el presupuesto del NPC completo.

Los seis GLB de fauna pasan de 1 935 608 a 1 248 728 B. La reducción en Blender protege cara y apoyos. El detalle se reduce por encima de 8 m y se recupera por debajo de 6,5 m. Una manada de cinco lobos comparte ambas geometrías. Sus cuerpos pasan de 115 740 a 58 800 triángulos cerca y a 14 180 a distancia. Es un ensayo de cinco modelos, sin el coste de sus sombras ni la IA. La toma de inspección del mismo lobo r02.s01.p2 pasó de 111 412 a 73 990 triángulos para toda la escena. El entorno también influye en el total.

[Deformaciones y anclajes](deformacion.json) · [Geometría, memoria de buffers y tiempos](presupuesto.json). Los tiempos de preparación son lecturas locales en Node. La mediana de actualización usa 21 bloques de 200 pasos de cinco animales, sin GPU. El campo buffer mide el bloque descodificado del GLB y excluye huesos, cachés y copias de GPU. Los cuatro guardianes de reserva recibieron oclusión y compresión. Las mallas altas quedan por debajo de 30 000 y las lejanas por debajo de 8 000. Se verificaron los radios y los puntos débiles. Siguen fuera de la progresión normal, pendientes de revisión artística y de encuentros. No se ha sustituido al jefe publicado.

## Autoría y reproducción

Los modelos de interior, el mapa, el atlas de suministros y los ajustes de animación se produjeron para este repositorio. Se reutilizan las fuentes y licencias del [inventario de procedencias](../../../LICENCIAS.md) y de [Arte 05](../../arte-05/). Las fotos son [Old Stone Wall de Charlotte Baglioni](https://polyhaven.com/a/old_stone_wall) y [Rusty Metal 02 de Rob Tuytel](https://polyhaven.com/a/rusty_metal_02), ambas CC0 1.0, ya presentes en el proyecto. El atlas combina recortes en gris, fresno de Arte 06 y carta original. El acceso externo a la API de Poly Haven estuvo restringido. No se incorporaron modelos externos nuevos.

Fuentes en [tools/art06/tercera](../../../../tools/art06/tercera/). Sólo para reeditar los recursos, con historia Git completa, Blender 4.3.2, gltfpack 0.22, Node 24 y sharp 0.35.6. Ejecutar dentro de maze-runner y con gltfpack en PATH.

```bash
bash tools/art06/tercera/hornear.sh
bash tools/art06/tercera/manada.sh
bash tools/art06/tercera/relieve.sh
bash tools/art06/torno.sh
dest=$(mktemp -d)
node tools/art06/tercera/fuentes.mjs "$dest"
node tools/art06/tercera/barba.mjs "$dest"
```

Conservar la base 64b098a y la revisión 9b60b5b para las entradas originales. Los GLB y WebP listos están versionados. El despliegue no requiere Blender.

## Comprobaciones y alcance

- [Física, mapa y controles](fisica.txt) · 47 comprobaciones superadas con la simulación original de Claude. El guion [fisica.sh](../../../../tools/art06/tercera/fisica.sh) espera a que el personaje tenga clips y suspende los envíos WebGL durante las comprobaciones de entrada. Mantiene el juego, la interfaz y las aserciones. La captura de las escenas se realizó con el render normal.
- [Incidencias con WebGL por CPU](parkour-swiftshader.txt). En la ejecución inicial, el ensayo consultó los clips antes de que estuvieran cargados. El mapa no se abrió a tiempo y una prueba posterior intentó usar su estado ausente. El toque tiene una ventana de 450 ms en ui.js. Hay que repetir el gesto con juego y render activos en el teléfono. No se modificaron los controles ni ese umbral.
- [Adaptación real en el navegador de desarrollo](adaptacion-swiftshader.txt). Pasaron seis comprobaciones y falló la reducción automática observada con SwiftShader. El motor excluye pausas de más de 1 500 ms. No se registró la serie temporal de ese fallo, así que no se atribuye su causa a un dispositivo. [Control con intervalos simulados](adaptacion-control.json) sobre el HTML autónomo definitivo. Con 1 800 ms se mantiene la escala y con 50 ms se reduce a 0,88 y se guarda. No equivale a rendimiento sostenido.
- [Brann y Silas en la última pasada](barbas.json) · [Silas](silas.jpg). Tras la primera inspección se horneó un pigmento en la raíz y se curvaron las puntas de la barba. Los dos retratos tienen 16 580 y 18 442 triángulos respectivamente antes de incluir sus trajes. Siguen por encima de la referencia de 15 000 para un NPC entero. La cámara de inspección no es una prueba de calidad de las manos. Las escenas generales, recogida y medidas de la Caja se comprobaron antes del último ajuste de barba, que conserva geometría en número y anclajes.
- Hecho en Chromium, sin teléfono físico. Antes de promover, medir en el POCO durante 600 segundos activos por perfil. Repetir con campamento concurrido, los cinco talleres, apertura del mapa, manada y retorno al menú. Quedan pendientes el consumo térmico, la validación visual de las otras cinco especies en movimiento, Oruvia, el rostro de Élite, el protagonista y la siguiente intervención en vegetación, muros y sectores. Esta entrega no añade IA, mapas, enemigos, armas equipables ni progresión.

[Armería en el HTML autónomo definitivo](silas-autonomo.jpg) · [Medida independiente](silas-autonomo.json). Al cargar sólo esta sala se midieron 169 llamadas y 61 359 triángulos. La serie web visita las cinco casas en orden y registra 144 y 53 463. Comparar únicamente secuencias iguales. Hay variación entre arranques y estados de carga.
