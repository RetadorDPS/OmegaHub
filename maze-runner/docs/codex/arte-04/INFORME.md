# Archivo de las mareas · Producción artística 04

Entrega para integración controlada sobre M7C1. El objetivo de este lote es poner las piezas en manos de quien juega, poder medirlas y ensayar el cambio en el motor original. El catálogo y el piloto tienen alcances distintos. Consultar [la guía de Claude](../../../DESPLEGAR_CON_CLAUDE.md) antes de publicar.

## Qué se puede probar

En `arte.html` se gira arrastrando, se acerca con dos dedos o rueda y se restablece con doble toque. El menú permite elegir un diseño, aislarlo, equiparlo, mezclar seis huecos y comparar con la representación M7C1 cuando existe. El cambio de persona se ve mejor con la cabeza descubierta. Un enlace con `?id=a04.casco.28&q=2` selecciona Eclipse en alta. El enlace conserva la ficha y el perfil, las mezclas son locales a la sesión.

Los mundos se recorren con palanca y botones o WASD, Mayús, espacio, C y F. Hay un obstáculo central, gradas a la izquierda y un paso bajo lateral. En las cámaras se prueban seis estados desde el menú. El recorrido usa una cámara de seguimiento propia en tercera persona con pruebas de intersección, ParkourLayer y animaciones de Maze Runner. F ensaya el gesto. Los adversarios muestran movimientos sin aplicar daño, soltar objetos ni conceder experiencia.

En `index.html?arte04=1`, iniciar **una partida individual nueva con semilla manual 4242** en el origen de prueba. Salir hacia el norte. El arco del vado queda justo pasada la puerta. En el centro del tronco, avanzar y saltar. Por la derecha queda paso libre. Allí se puede ver el Grifo imperial con los puños o con una hoja compatible sin escudo. Para reproducir la foto equipar la Espada corta de bronce. La prueba automatizada se sitúa allí y equipa el objeto mediante el inventario en un navegador temporal. El juego publicado en esta rama no regala objetos ni teletransporta al jugador. La sesión de prueba usa los guardados normales del origen en que se aloja, por eso se pide una Preview separada. Al continuar una partida se omite el piloto.

## Inventario auditado

[Registro de fichas y referencias](registro.json) · [Mediciones de geometría](geometria.json) · [Matriz de compatibilidad y volumen](control.json) · [Módulos](modulos.json)

| Familia | Evidencia y construcción | Estado de integración |
|---|---|---|
| 120 armas | 20 espadas, 10 dagas, 12 hachas, 10 mazas, 12 astas, 18 arcos, 8 ballestas, 20 bastones, 10 especiales | Diseños de malla por recetas. 112 propuestas enlazan con referencias previas. Las 8 ballestas son de exposición y comparten la pose de arco. |
| 20 escudos | Perfiles, bordes, relieve, asideros y correas dorsales | Adaptación visual al anclaje de guardia. Pendiente revisión individual del antebrazo. |
| 20 recetas de traje | 5 familias con 4 variantes cada una. Un arnés de Élite adaptado por hueso, recorte, silueta, faldón y piezas. 100 identificadores de componente entre torso, brazos, manos, piernas y botas | Hay una base de deformación compartida. Las placas de piernas, guantes y correas no son huecos nuevos. Sólo se reemplaza el aspecto del conjunto completo en el piloto. |
| 30 tocados | 15 abiertos o parciales y 15 cerrados. 29 configuraciones de taller y Pleamar de Élite 03 | 584 de 600 pares casco y brazos permitidos por regla. En 16 se ajusta la otra pieza y se avisa. La regla no equivale a certificar intersecciones durante cada pose. |
| 6 adultos | Dos bases faciales MakeHuman registradas por órbitas, pigmentos, párpados, mirada, cejas y tarjetas capilares. Un esqueleto corporal equipado, escala y color por retrato | Los anfitriones sólo aparecen en refugios de muestra. Siguen pendientes anatomías corporales independientes, caída y línea del cabello y diversidad de edades. Se preservan los personajes narrativos. |
| 30 especies visibles | 18 heredadas mediante BeastModel y 12 propuestas de anatomía procedural | Se conservan las 18 originales tal cual, sin certificar que cumplan el nuevo estándar. Garza de los túmulos como fauna ambiental en el piloto. |
| 12 minijefes y 4 guardianes | Diseños paramétricos con huesos rígidos, señales de ataque, dimensiones y ancla local de ataque. Nhal, Ossia, Urd y Veyra | Reposo, avance y ataque por articulaciones. Necesitan revisión anatómica, piel deformable, apoyo continuo, cajas de impacto y conexión a IA. Sin valores de daño nuevos. |
| 11 objetos | Arca, bolsa, moneda, gemas, tónico, geoda, hongo, relicario, pico, ovillo, ración. Tres lecturas de rareza | Etiquetas y presentaciones. Los distintivos de rareza se cuentan una sola vez. |
| 18 espacios | 8 biomas, 6 áreas de reunión y 4 cámaras. Geometría generada por semilla y cargada al seleccionar una ficha | Módulos navegables con un trazado de calibración compartido. Pendientes sectores completos, variación de recorridos, secretos extensos, interacción con comerciantes y continuidad entre mapas. |

**271 fichas en total.** Los identificadores de componente, las calidades y las rarezas no suman fichas. Un hash diferente acredita geometría distinta. No acredita por sí solo el nivel artístico de 140 encargos independientes. El coste móvil visible de las propuestas de especie oscila entre 1.764 y 5.748 triángulos y el de los guardianes entre 2.872 y 7.740 en la inspección de mallas. El personaje de traje con equipo de control cuesta entre 20.544 y 44.566 según la cabeza y los accesorios.

## Producción y contratos

- Los motivos compartidos son costillas de metal oscuro, filetes de latón, madera curtida, adorno en punta y mineral de color glacial. La piedra, el agua y el metal usan el entorno analítico prefiltrado de Élite, ACES, niebla y una sola fuente con sombra. El atlas WebP agrupa 16 materiales con normal y oclusión, rugosidad y metalicidad empaquetadas en RGB. Los GLB usan además sus mapas de detalle. Se dibujan plantas con instancias, detalles estáticos combinados por material y mallas animadas por grupos. Los mapas fotográficos proceden del repositorio. Falta valorar compresión de GPU, sombreado de piel y oclusión horneada por escena.
- `art04/registro.js` define identificadores y referencias. Para conservarlos, añadir al final de las listas y nunca reordenar una lista publicada. `adaptar.js` lee los 11 conjuntos del juego y las familias de equipo, clases, especies y tipos de botín. Se comprobaron 55 piezas heredadas y 57 identificadores de mano distintos. Varias propuestas corresponden a un mismo objeto. No se graban los identificadores artísticos en la partida. Los tipos de botín son sugerencias visuales, pendientes de aprobar por sistema de origen.
- `actors.js` y `vestir.js` vinculan islas rígidas a los huesos del corredor y reparten los pesos de la capa. Se oculta el cuerpo de referencia vestido y se omiten los GLB faciales adicionales bajo casco cerrado. El juego sigue necesitando el rig y el paquete de animaciones. `forja.js` conserva la convención del anclaje de mano, los perfiles de agarre y la tensión de cuerda. Los objetos generados existen como geometría Three.js en memoria. Se entregan ocho GLB de base con sus LOD, no un GLB separado por receta.
- `territorios.js` asocia el nivel territorial I con r01.s01 a r01.s08. II, III y IV son ejemplos de tamaño variable sin reasignar regiones, requisitos ni nivel de personaje. La función `gate` sólo presenta estados. Las hojas se deslizan y los indicadores cambian. Derrotar al guardián y autorizar otra región corresponde al sistema funcional. `mundos.js`, `paisaje.js` e `hitos.js` construyen el entorno. En modulos.json cada ficha tiene coste global, y cada volumen físico registra tamaño, anclaje, perfil y colisión. Hay decoración agregada que no posee colisión propia. La cámara del juego se prueba en el piloto. Para el resto queda validar su encaje en cada sector y el contacto exacto de manos al trepar.
- `piloto.js` aplica una capa temporal a tres volúmenes del sector 1. Las puertas originales, la cuadrícula, las tablas de dificultad, las clases y los modelos de enemigos funcionales se mantienen. El arco y la garza son decorativos. El actor visual sigue al original y se restaura tras el dibujo. La selección de la galería no modifica la partida.
- El material y los módulos se comparten por sesión. Al cambiar de ficha se liberan geometría, materiales locales, esqueletos, sombra y PMREM. El perfil cambia teselación, densidad, GLB, sombras y techo de densidad de píxel. Las sombras del follaje denso y los cambios de ficha en ráfaga requieren pruebas de memoria en hardware.

## Rendimiento e integridad

[Comparación del piloto](piloto.json) · [Primera serie](rendimiento.json) · [Móvil tras reducir copas y suelo](movil.json) · [Salidas de pruebas](pruebas.txt)

| Claustro, Chromium a 520 × 340 | Triángulos máx. | Envíos máx. | Mediana ms | p95 ms | FPS medianos | Montaje ms |
|---|---:|---:|---:|---:|---:|---:|
| Móvil inicial | 169.390 | 26 | 713 | 1.599 | 1,40 | 1.601 |
| Móvil revisado | 128.390 | 26 | 1.750 | 2.523 | 0,57 | 1.209 |
| Equilibrada | 274.532 | 26 | 2.273 | 3.710 | 0,44 | 1.120 |
| Alta | 363.136 | 26 | 4.271 | 6.149 | 0,23 | 1.765 |

Cada fila abarca dos recorridos cortos de ida y vuelta con gesto de ataque, 64 fotogramas de los que se descartan cuatro de calentamiento. Se sincroniza con readPixels. Los ensayos se solaparon con otros procesos de Chromium en una máquina de cuatro CPU, sin GPU física y con SwiftShader. Esto penaliza el tiempo y hace que la comparación temporal entre filas no sea concluyente. La reducción geométrica del 24,2 % sí se puede reproducir. El montaje mide hasta enviar el primer dibujo, con cachés y texturas aún en carga. Las transferencias son acumuladas de la pestaña, del orden de 11,3 a 16,6 MB. Se contaron 26 geometrías y 21 texturas y entre 27 y 96 MB de heap de JavaScript. No equivalen a VRAM. Los contextos consultados al terminar las muestras estaban disponibles. **Falta verificar 30 FPS, temperatura y estabilidad en móviles reales.**

El piloto del sector 1, en una toma comparable por sesión, dio 66.054 triángulos y 105 envíos frente a 51.883 y 115. Es una medición puntual de escena. La huella del mapa regional fue idéntica. La sesión sin activación no solicitó archivos de art04. Las pruebas de mundo, navegación y ocho semillas de sectores pasaron. El ensayo de guardado desde e3de2d8 conservó 8.837 celdas exploradas, 260 criaturas, 110 objetos, posición, monedas, materiales y nivel. Hubo dos esperas de navegación agotadas con pruebas concurrentes. La repetición con el render activo terminó correctamente. La prueba de pisada cubre las seis especies originales de su banco, pendiente una equivalente sobre la locomoción nueva.

El menú, la palanca, correr y saltar se probaron en emulación táctil de Chromium. La prueba de rutas verificó colisión frontal, salto, escaleras y techo agachado en ocho biomas y apertura de cuatro cámaras, y recorrió los seis refugios. Se comprobaron matrices finitas y volúmenes en 253 fichas no ambientales. El agarre, las máscaras corporales, los recortes de ropa y la posición de cada dedo todavía precisan revisión por pose. No se ensayaron combates multijugador ni una campaña completa. El vídeo se codificó a 12 fotogramas por segundo con pasos fijos del navegador. Su velocidad de reproducción no mide rendimiento.

## Taller reproducible

Los recursos ya están preparados para servirlos. Estos comandos opcionales se ejecutan en maze-runner/ para editar las bases con Blender 4.3.2, Python 3 con Pillow, SciPy y NumPy, y Node 24. La primera llamada descarga sólo los tres ficheros de MakeHuman de la revisión fijada. Guardar la carpeta fuera del repositorio.

```sh
python3 tools/art04/blender/source.py /tmp/mh04
export MH_DIR=/tmp/mh04
node tools/art04/blender/bind.mjs > tools/art04/blender/bind.json
for kind in face dama harness helm; do
  blender -b -t 3 -P tools/art04/blender/art.py -- "$kind"
done
python3 tools/art04/blender/surfaces.py
python3 tools/art04/atlas.py
node tools/art04/enlaces.mjs
node tools/art04/auditar.mjs
```

[Procedencia y avisos](../../../art04/NOTICE.txt) · [CC0 MakeHuman](../../../art04/CC0-MakeHuman.md) · [Inventario de licencias original](../../licencias.csv). Quaternius y Poly Haven bajo CC0 según el inventario del juego. MakeHuman CC0, Three.js y meshoptimizer con avisos MIT. Arte propio y adaptaciones del repositorio, sin adquisición de recursos de pago. No se asigna a todo el juego la licencia de las bases externas.

Para el lote siguiente conviene certificar primero un conjunto por familia sobre personajes de las tres clases, fijar un banco de contacto de pies y manos con tolerancias por clip, separar el rig del cuerpo oculto y comparar dos teléfonos durante diez minutos por perfil. Después se pueden habilitar aspectos por identificador y reemplazar un sector cada vez. La revisión de fauna y las colisiones de cámara deben preceder a los encuentros con daño.
