# Criterios permanentes de autoría e integración

Codex entrega dirección artística, activos, animaciones, anclajes, herramientas y mediciones. Claude mantiene las reglas, el rendimiento del motor, la integración, la validación en Preview y la promoción. Trabajar desde la última base funcional verificada y dejar constancia de las diferencias. Presupuesto adicional de cero euros. Registrar origen, licencia y transformaciones de cada dependencia.

## Revisar una muestra en juego antes de fabricar una serie

- **Humanos y equipo.** Evaluar silueta, cara descubierta, manos, expresiones, cabello y ropa desde cámara de juego y de cerca. Comprobar correas, solapes y agarres durante movimiento, ataque y guardia. Ocultar sólo geometría cubierta.
- **Fauna y guardianes.** Comparar anatomía, apoyos y articulaciones con referencias de varios ángulos. Revisar arranque, giro, ataque y recuperación, contacto por extremidad y lectura de la anticipación en combate.
- **Mundo.** Diseñar espacio transitable, exposición, humedad, base de muros, contacto, desgaste, profundidad, referencia lejana y rutas alternativas. Excluir vegetación de superficies construidas. Comprobar posición, aristas, ocupación y cámara en la partida.
- **Utilidad.** Un objeto disponible se identifica con la misma fuente que lo concede. Verificar recogida, inventario lleno, error de escritura, reanudación, duplicación e interacción con otros modos. No añadir una segunda economía.
- **Autoría.** Partir del original detallado y conservar fuente reproducible. Perfilar mallas, retirar caras ocultas, revisar UV, hornear normal, oclusión o luz cuando ahorre coste medible. Usar material compartido, compresión, instancias y LOD por distancia. Limitar transparencias, luces, sombras y huesos activos. Preferir recursos ya construidos. Probar cancelación de cargas tardías y descarga sin liberar recursos de otros usuarios.

## Revisión de entrega 3

- El [acuerdo de producción](../COORDINACION.md) fija presupuestos por activo y escena. Comprobarlos con `node tools/art06/tercera/control.mjs`, revisando también el resultado visual de cerca. Para interiores, una malla, un material, hasta 12 000 triángulos y 150 000 B de GLB por planta. Contabilizar por separado el atlas compartido y el coste de primera visita.
- En fauna, medir cinco cuerpos juntos, ambas distancias, histéresis y sombras. Objetivo de 12 000 y 3 000 triángulos. Para guardianes, 30 000 y 8 000. Distinguir geometría de GPU, memoria de trabajo, buffer descodificado y transferencia.
- Comparar semilla, pose, cámara, calidad y orden de visita. Adjuntar las diferencias y repetir el recorrido si han variado los estados de carga. El control de física aislado no sustituye al gesto en teléfono con WebGL activo.
- Comprobar la continuidad visual entre mercancía, pictograma y recogida. No conceder existencias de un comerciante al jugador ni introducir objetos de misión en el manifiesto sin una regla funcional aprobada.

## Presupuesto histórico de las entregas 1 y 2

Los valores siguientes son referencias medibles del repositorio. Claude y Codex acordarán un margen por perfil con datos del teléfono. No se asigna un tope universal por objeto. Para cada vista, calcular el incremento de llamadas y triángulos para todos los ejemplares visibles y las pasadas de sombra. Medir aparte los bytes de geometría, mapas únicos con mipmaps, memoria transitoria y coste de animación y subida inicial. Una instancia reduce envíos pero sigue dibujando los triángulos de cada ejemplar.

| Familia | Comprobación reproducible y referencia inicial |
|---|---|
| Protagonista y habitantes | Repetir plaza, fogata y cuatro oficios con rutina y cuatro bultos. Separar cabeza, piel, esqueleto y equipo mediante una pasada de control. [Área y talleres](vistas.json) |
| Armas, escudos, ropa y armaduras | Comparar el mismo personaje con y sin cada combinación. Registrar el incremento equipado, guardado y a distancia. Sigue pendiente aislar el coste de cada conjunto final. |
| Animales pequeños | [Zorro](../arte-05/lote4/deformacion.json) de 17.900 a 2.951 triángulos. Comprobar manada, sombras, cambio de malla y cadencia de esqueleto. |
| Grandes criaturas | La misma serie registra el oso de 21.200 a 2.409 y el caimán de 21.072 a 3.098. Repetir con más de un atacante. |
| Guardianes | De 9.174 a 14.324 triángulos en malla reducida, de 24.798 a 38.718 en alta. Medir con sala, personaje, efectos y rivales simultáneos antes de aprobar. |
| Vegetación | Aislar el coste de masas por distancia dentro del mismo encuadre. Revisar opacidad, descarte, viento y solapamiento con utilería. |
| Arquitectura e interiores | Los cinco [talleres](INFORME.md) suman individualmente 3–4 envíos y 9.874–16.770 triángulos de mobiliario. Repetir dentro, desde el umbral y al cambiar de planta. Medir la [Caja](caja/README.md) al llegar, abierta y descargada. |
| Sector completo | Repetir [recorridos de referencia](../arte-05/lote4/INFORME.md), incluyendo vistas largas, transición de sector, combate y parkour. Registrar residentes y descargas al regresar. |

## Criterio de publicación

Comparar antes y después con la misma semilla, cámara, fase solar, perfil, resolución y carga simultánea. Registrar tamaño de archivos, tiempo de preparación, triángulos, envíos, materiales, texturas, memoria estimada y observada, tiempo por fotograma y pérdidas de contexto. Señalar la diferencia entre medición aislada, fotograma del juego y secuencia. Corregir regresiones importantes antes de la entrega. Conservar evidencia individual y explicar las limitaciones sin atribuir al teléfono resultados de software.

En Preview abrir `index.html?diagnostico05=1`. Repetir 600 segundos activos por perfil fijo en POCO F7 Pro y un móvil más modesto, desde temperatura comparable, con el mismo brillo, sin cargar, anotando modelo, batería, navegador y si aparece limitación térmica. Separar primera carga de segunda visita. Copiar FPS mediana y media, p50, p95, p99, resolución efectiva, máximos de geometría y llamadas y pérdidas de contexto. Contrastar el primer minuto con el último. Comparar Bajo, Medio (equilibrado), Alto y Ultra (máximo), después Automático. Los objetivos del propietario equivalen a 33,33 ms por fotograma a 30 FPS y 16,67 ms a 60 FPS. Investigar las pausas aunque la mediana sea favorable.

## Control añadido en Arte 07

- Separar cámara de juego de inspección y de montaje de escala. Comparar misma semilla, orientación y cámara, y registrar la resolución del búfer WebGL de cada muestra. Registrar por separado las mallas del modelo, los envíos del fotograma y las texturas vivas.
- Ejecutar [la prueba fija](../../../tools/art05/tramo054.mjs) con `--fijo` en los dos órdenes, sin otro proceso de render en paralelo. Incluir la manada de carga y comprobar p95 aunque baje la geometría. Mantener las series adaptables como diagnósticos separados. El ensayo por software no sustituye los diez minutos en teléfono.
- Verificar las ranuras, los límites de materiales y los extremos de deformación con [prueba.mjs](../../../tools/art07/prueba.mjs) y repetir agarres al agrupar mallas. Comprobar todos los niveles de detalle de cada criatura, incluidos los [contratos opcionales de guardianes](../../../tools/art07/guardia.mjs).
