> **Lote 4** · [54 imágenes y comparativas](lote4/PARA_CHATGPT.md) · [Informe](lote4/INFORME.md) · [Entrega a Claude](../../../DESPLEGAR_CON_CLAUDE.md). Candidato `c36dd4f` pendiente de validación física.

> **Lote 3 en validación** · [Capturas y pruebas](lote3/PARA_CHATGPT.md) · [Informe](lote3/INFORME.md) · [Integración](../../../DESPLEGAR_CON_CLAUDE.md)

> **Actualización del lote 2** · [Evidencias](lote2/PARA_CHATGPT.md) · [Informe](lote2/INFORME.md) · Ejecutable `a2a5ac7d0c8d7ef7d769d0b8060761343ab2c5b4`. A continuación se conserva el informe del lote 1.

# Arte 05 · Primer lote de reconstrucción

**Estado al 13 de diciembre de 2026** · Apto para validar en una Preview aislada. Queda pendiente la aprobación artística y técnica para el dominio principal. Codex no ha desplegado. [Índice de 56 imágenes y vídeo](PARA_CHATGPT.md) · [Guía de Claude](../../../DESPLEGAR_CON_CLAUDE.md)

## Lectura del resultado

El avance más claro está en el [Lincespino](lince.jpg). Frente al [anterior](antes-lince.jpg) se leen el hocico corto, el arco de las patas, la gorguera y la cola aun con luz plana. En [Mara](mara.jpg) los nuevos mechones rompen el borde del flequillo, pero al girar sigue apareciendo un volumen compacto. En [Brann](brann.jpg) hay intersecciones pequeñas del tejido con la chapa. La repetición de suelo y el exceso de brillo de las gafas siguen siendo visibles en [el campamento real](doctora.jpg). Es el siguiente lugar que conviene corregir antes de escalar la técnica a más NPC.

[Auditoría del corte de Arte 04](AUDITORIA.md). Se revisaron las 271 fichas en 21 hojas WebGL. Clasificación principal de entrada por ID, sin cambiarla retrospectivamente por los retoques de este lote.

| Dictamen | Cantidad |
|---|---:|
| Aprobado para producción | 0 |
| Necesita refinamiento | 121 |
| Necesita reconstrucción | 62 |
| Variante visual | 65 |
| Experimental | 20 |
| Pendiente de integración funcional | 3 |

El diagnóstico es visual y estático. Incluye las fichas heredadas del registro y los conteos de 04. Faltan pruebas dinámicas individuales, el inventario histórico que queda fuera de las 271 fichas y la evaluación en teléfono. Las 3 fichas cuyo problema principal es la integración no representan todas las pendientes de conectar. Se conserva el catálogo entero.

## Qué aparece al jugar en esta rama

| Sistema | Cambio y alcance | Evidencia |
|---|---|---|
| NPC del Área | Mara conserva ID, uniforme, gafas, mochila, animación y funciones. Carga la cabeza ligera bajo demanda y mantiene la anterior si falla la petición. | [Detalle de partida](doctora.jpg) |
| Equipamiento existente | Espada de bronce, escudo de tablas, báculo de brasas, bastón de aprendiz y vara de cristal. Mismos IDs, propiedades y condiciones de obtención. Intervenciones en casco_brann y pechera alpha. | [Combate](combate.jpg), [Brann](brann-dorso.jpg), [estudio de los focos](ascua.jpg) |
| Criatura nativa | Araña arana, silueta y bandas segmentadas, dibujo del abdomen y ojos más pequeños. Se conserva el controlador del juego. | [Encuentro](encuentro.jpg) |
| Vegetación y parkour | Copas instanciadas en la ruta de árboles procedurales y tronco con musgo sobre el perfil de colisión existente. | [Tronco](tronco.jpg) |

Son sustituciones visuales en los caminos de carga de la partida. No se asigna equipo gratis al iniciar. El ensayo de combate coloca al jugador y prepara el equipo mediante el inventario en una sesión de prueba. En semilla 4242 conserva la araña r02.s05.e2 en (507,387), controla su estado, ejecuta el movimiento con el código de combate y verifica la bajada de vida de 314 a 287,98 en esta pasada. El banco identifica una acción vault sobre el obstáculo 2 de 0,75 m. Faltan medición de contacto de manos y pies y juego continuo. [Datos y errores](partida.json) · [Banco reproducible](../../../tools/art05/partida.mjs).

## Estudios preparados para integración posterior

- Blender 4.3.2. [Lincespino](../../../tools/art05/lince.py) usa secciones anatómicas, remallado volumétrico, suavizado, reducción de caras y pigmento por vértice. Dos GLB de 989 y 538 KiB aproximadamente. El esqueleto, pesos y animación de marcha se montan en Three.js. Falta eliminar deslizamiento, revisar escápulas, perfil de la mandíbula y pelo de mejilla. El [Alacrán de basalto](../../../art05/alacran.js) separa cuatro pares de patas, dos pedipalpos, siete placas dorsales y cinco tramos del metasoma. La cola se mueve en conjunto. Faltan flexión por tramo y apoyo continuo. Es el único de los doce minijefes reconstruido aquí.
- [Cuatro guardianes](../../../art05/guardianes.js). Nhal conserva una semilla dentro de un relicario consumido por raíces. Ossia forma un arrecife móvil sobre una espiral de crecimiento. Urd es una campana de asedio suspendida entre contrapesos. Veyra planea sobre la ceniza con aletas y filamentos. Se han rehecho perfiles y movimientos. Se ven facetas, especialmente en las raíces y el manto de Nhal. Necesitan trabajo de superficie y deformación antes del combate. Las cuatro cámaras de 04 se usan para la escala.
- [Rostros](../../../src/retratos.js). Mara se remodeló en [Blender](../../../tools/art05/mara.py) sobre una base CC0. Malla de inspección de 1,3 MiB y de juego de 259 KiB. Iris, parpadeo, ceja, mirada y tarjetas con recorte alfa. Los otros cinco perfiles deforman localmente la base del taller. Siguen compartiendo anatomía y cuerpos. No se reemplazaron los demás NPC.
- [Sastrería](../../../art05/sastreria.js). Tocados 08, 09, 11, 26 y 28 y trajes de mago 09, 10 y 12 con piezas específicas. Quedan por validar uniones, capas y manos en todo el repertorio de movimientos. El lote no rehace individualmente 120 armas, 20 escudos, 20 conjuntos ni 30 tocados. Tampoco se han renovado todos los objetos ni la biblioteca completa de materiales.
- [Ocho plantas distintas](../../../art05/suelos.js). Bifurcación del olmo, patio oriental, pasarelas de bajamar, columna calcárea y lago, patio de rastrillo, grieta entre dunas, morrena y canal de fundición. Mezcla de superficies, relieve, follaje, instancias y agrupación por material. Los recorridos siguen siendo fragmentos, con módulos compartidos y suelo base bastante plano. Faltan transiciones de cota, agua según profundidad, oscuridad local, desgaste, vegetación en algunos apoyos y secretos. El parámetro calibrar04 recupera el banco de trazado anterior.
- [Registro y contrato](../../../art05/contratos.js). Las fichas conservan los identificadores a04. Para un actor autorizado por las reglas del juego, resolver entry en art04/registro.js y llamar a await connectVisual(entry, quality). Adjuntar root al contenedor de su región, enviar update({ time, pose, x, y, z, heading }) con segundos, radianes y posición del mundo en un contenedor sin transformación. Poses admitidas en visual05. Consultar socket.getWorldPosition después de actualizar matrices y llamar a release al descargar. Los seis anclajes se probaron en el banco. clearance y plane son sugerencias visuales, no volúmenes de daño. Claude debe enlazar IA, contactos, descubrimientos y recompensas con sus tablas. Mantener los ocho sectores de Región 1, un minijefe por sector y la puerta del guardián condicionada por el sistema funcional. No hay nuevas partidas persistentes, reglas económicas, desbloqueos ni spawns en este lote.

## Coste observado y límites de las pruebas

[Mediciones](coste.json) · [Pruebas](pruebas.txt) · [Caminos](rutas.json). Headless Chromium 156, Linux, ANGLE SwiftShader, sin GPU física. 432 × 264, 216 muestras sincronizadas mediante lectura de un píxel. Tiempos de dibujo en milisegundos. La lectura bloquea la CPU y estos valores no predicen FPS de un móvil.

| Vista | Perfil | Cuadros | Triángulos | Llamadas | p50 | p95 | p99 |
|---|---|---:|---:|---:|---:|---:|---:|
| Lincespino | móvil | 48 | 23.776 | 3 | 60,8 | 79,1 | 104,2 |
| Bosque | móvil | 72 | 122.986 | 18 | 378,0 | 450,1 | 522,0 |
| Hielo | móvil | 48 | 33.302 | 12 | 239,4 | 280,9 | 297,2 |
| Ossia | equilibrada | 48 | 28.804 | 12 | 174,4 | 198,2 | 233,8 |

En combate se registraron 180.345 triángulos y 152 llamadas en un fotograma. En la espalda de Brann aparecen 276 llamadas. Priorizar agrupación de vegetación y elementos del Área y comparar el mismo encuadre antes y después en teléfono. El JSON de coste incluye memoria JS y contadores de geometrías y texturas, no VRAM. Las cifras de rutas suman nodos incluso ocultos y no son comparables con el render.

- Las ocho metas son accesibles con el controlador. Se busca en malla de medio metro y se recorre el camino con drive a pasos de 1/60 s. Llegar a menos de 1,91 m con cámara finita no descarta penetraciones ni valida cada salto.
- Pasaron mundo, navegación, sectores en ocho semillas, combate, reapertura de guardado de Claude con 8.837 celdas, control táctil emulado y archivo único por HTTP local. No se probó apertura file://, cooperación en red, recuperación de contexto real ni teléfono físico. La comprobación de 600 s del contador inyecta marcas sintéticas.
- Para certificar un dispositivo registrar diez minutos efectivos por perfil con el [protocolo de Claude](../../../DESPLEGAR_CON_CLAUDE.md). Bloquear promoción si hay pérdidas, regresión funcional o degradación térmica sin resolver.

## Fuentes y continuidad

[Procedencia](../../../art05/NOTICE.txt) · [MakeHuman](../../../art04/CC0-MakeHuman.md) · [Registro de licencias](../../licencias.csv). Modelos y referencias propios o ya incluidos en el proyecto. Las fotografías de estudio del índice no se distribuyen. No hubo compras. Draco no estaba disponible en esta compilación de Blender. Los GLB quedan utilizables sin decodificador adicional.

Reproducción desde maze-runner con Blender 4.3.2 en una copia de trabajo. Los GLB publicados son la fuente de ejecución.

```sh
blender -b -t 2 -P tools/art05/lince.py
blender -b -t 2 -P tools/art05/mara.py
```

El siguiente lote debe revisar los fallos de Mara, Nhal y Brann en movimiento antes de extender sus técnicas. Para animales exigir comparación frontal y lateral y apoyo cuadro a cuadro. Para monstruos, silueta y anticipación del impacto legibles sin efectos. Para humanos, expresión, línea capilar y cuello con giro. Para equipo, agarre y separación en todas las poses. Para biomas, orientación sin color, colisión y cámaras de esquina. Cada aprobación necesita evidencia en partida y presupuesto de dispositivo, además de imagen de inspección.
