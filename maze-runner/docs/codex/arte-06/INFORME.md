# Arte 06 · entrega 3 · Los oficios de los Primeros

[Ejecutable 80c6503](https://github.com/RetadorDPS/OmegaHub/commit/80c6503c41b28823079d07d5de8220c75c97f284) · [Informe visual](tercera/README.md) · [Presupuestos](tercera/presupuesto.json) · [Guía de Claude](../../../DESPLEGAR_CON_CLAUDE.md)

Rama `codex/arte-06` sobre la base funcional f7c5. Candidato a Preview. Los interiores están conectados a las cabañas de partida normal. Cada planta aporta una malla y un material compartido. Los retratos, sprites de suministro, plataforma y seis especies usan los sistemas de producción. Las cuatro mercancías profesionales están preparadas para las rutinas de reparto. Los guardianes sólo se probaron en sus contratos de animación.

La ejecución de referencia está documentada en [comparaciones y alcance](tercera/README.md). Toda cifra de las entregas 1 y 2 que aparece a continuación corresponde a las versiones anteriores. El archivo autónomo baja a 34 786 336 bytes. Las seis especies ahorran 686 880 bytes. El rendimiento sostenido de un dispositivo físico aún se desconoce.

---

# Arte 06 · entrega 2 · la Caja del Área

[Ejecutable 4f28433](https://github.com/RetadorDPS/OmegaHub/commit/4f284338022cd0000847538c2ba09385f9040523) · [Informe de la Caja](caja/README.md) · [Estándar permanente](ESTANDAR.md) · [Instrucciones para Claude](../../../DESPLEGAR_CON_CLAUDE.md)

En partida individual, la Caja entrega una unidad antes del anochecer. La recogida guarda el objeto y la marca de entrega juntos. Se verificaron cinco reanudaciones. En la plaza se midieron 177 llamadas y 89.190 triángulos frente a 179 y 87.310. Falta validación física y económica.

[Plaza anterior](caja/antes-plaza.jpg) · [Plaza actual](caja/plaza.jpg) · [Muelle anterior](caja/antes-muelle.jpg) · [Muelle actual](caja/muelle.jpg) · [Ración disponible](caja/carga.jpg) · [Después de recoger](caja/retirada.jpg) · [Mediciones](caja/coste.json) · [Control del autónomo](caja/control-autonomo.json)

---

# Arte 06 · los oficios de Los Primeros

**Primera entrega incremental.** [Ejecutable a3318a2](https://github.com/RetadorDPS/OmegaHub/commit/a3318a224238dc9617e8a3a9cb55c43751636e97) en `codex/arte-06`. Base de Claude `2b3c152` con Arte 05 e Irión. [Capturas individuales](PARA_CHATGPT.md) · [Integración](../../../DESPLEGAR_CON_CLAUDE.md) · [Archivos](archivos.txt).

## Qué se puede recorrer

Las cabañas de las partidas normales incorporan interiores. Se mantiene la población original, la disposición del campamento, el botín, la fogata y los puestos. La semilla manual 4242 permite repetir el recorrido. Los puntos se expresan en las coordenadas horizontales de World.

| ID de espacio | Acceso (x, y) | Elementos propios | Llamadas adicionales como máximo¹ | Triángulos¹ | Primera carga fría² |
|---|---|---|---:|---:|---:|
| area.oficio.lonja | 148, 225.5 | Suministros de la Hacienda, cajas precintadas, toneles y emblema | 4 | 9.882 | 134.404 B |
| area.oficio.brann | 218, 160.5 | Arco de ladrillo, parrilla de fragua, cenicero, herramientas y reservas de metal | 3 | 10.592 | 95.640 B |
| area.oficio.mara | 181, 225.5 | Botica, frascos, mortero, vendas y espacio de costura | 4 | 16.770 | 209.968 B |
| area.oficio.teo | 163, 241.5 | Carta de expedición, brújula, pigmentos y cuadernos | 4 | 9.874 | 135.076 B |
| area.oficio.silas | 172, 165.5 | Expositor de armería, escudos, registros y cuero | 4 | 12.110 | 160.328 B |

¹ Mallas completas del mobiliario por casa en una pasada principal, contando ambos laterales. El fotograma real incluye personajes, botín, entorno y demás pasadas. ² Datos de archivo del fondo GLB, lateral compartido y tejido WebP cuando procede. Los tablones del campamento pesan otros 56.362 B. Los dos mapas de equipo suman 28.412 B.

Las piezas tienen secciones biseladas y perfiles de revolución. Blender calcula oclusión en un radio de 27 cm y luz local sobre el color lineal de los vértices. Cada banco sale como una malla comprimida con Meshopt. Se eliminan las normales sin uso. Los laterales comparten geometría en cada casa. Las lámparas y brasas son estáticas. El aspecto se mantiene al cambiar de calidad sin sombras dinámicas nuevas. El acabado todavía es estilizado, con elementos simétricos compartidos. El personaje y los objetos de botín conservan la iluminación dinámica del juego y no reciben luz física de los faroles.

Los muebles sólidos se sitúan en el anillo bloqueado de un metro. Las paredes se acercan al borde de cada celda para alojarlos. No se altera la rejilla, ni se añaden colisiones o premios. Se precarga a distancia del centro menor que media profundidad + 9 m, se dibuja hasta + 7 m y se libera a + 13 m o al cambiar de planta. Si el vano queda fuera del campo visual se oculta el contenido al observador exterior y se omite el grupo exterior del Área a una cámara interior. Una descarga tardía se descarta al cambiar de mundo. Las descargas de red ya iniciadas pueden terminar. No se solicita el catálogo completo.

[Anclajes de ejemplo](anclajes.json). Para cada semilla usar `oficios(world.decor.huts)`. Entrada `entry`, puesto del NPC `work`, cliente `visit`, objetivo `focus` con altura en metros y rumbo `dir` en radianes. La Hacienda no recibe un vendedor inventado. Brann y Mara ocupan las dos plantas de 8 × 8 por orden de generación. Si cambia el orden de esas dos casas, Claude debe asignarles un identificador explícito antes de persistir rutinas. El controlador de NPC decidirá reservas del puesto, horarios y ruta. No se han trasladado automáticamente los vendedores.

## Rendimiento y materiales

- **Portada.** Tres desplazamientos en Three.js sobre los recintos de claustro, soto y cenit de la semilla 4242. Rodaje externo a la partida, contrafuertes adicionales, iluminación específica, sombras fijas y partículas. El vídeo de 1.826.374 B contiene 108 cuadros a 12 Hz, H.264, 1024 × 576, 9 s, sin audio. El cartel pesa 178.959 B. Se detiene la reproducción al ocultar la pestaña y se libera la fuente al entrar a jugar. El movimiento reducido del sistema, el ahorro de datos, el bloqueo de reproducción y el archivo autónomo mantienen una imagen fija. El ajuste reducido propio del juego ralentiza la reproducción. El lienzo del juego sigue inicializándose.
- **Prueba de portada.** Una muestra de la v25.1 produjo 397 envíos y 127.868 triángulos. En la nueva portada el vídeo avanzó y el contador WebGL se mantuvo en 34, sin Mundo de título. Los envíos iniciales pertenecen a la inicialización de Three. No se ha medido el coste del decodificador móvil. [Registro](pruebas.txt).
- **Contacto con el suelo.** La máscara de todas las plantas incorpora las celdas sólidas de utilería con ⅔ de intensidad. Se sustituyen dos convoluciones de caja por eje por el núcleo equivalente 1, 2, 3, 2, 1 y un búfer circular. En 750 × 618 celdas los temporales tipados pasan de 3.708.000 a 4.504 bytes, excluyendo el mapa final de 463.500 bytes y la sobrecarga JS. El exterior replica la muestra del borde. Interior de prueba con suelo y paredes idéntico byte a byte. Mediana en Node 24, 17 iteraciones tras tres calentamientos, 207,7 frente a 47,5 ms con carga concurrente. Es un ensayo de construcción, no tiempo por fotograma.
- **Equipo.** Se reutilizan dos mapas para madera y cuero en familias del arsenal y accesorios de vestuario de los NPC. Se conservan anclajes y estadísticas. No hay armas nuevas ni revisión individual completa del inventario. Se añade filtrado del punteado facial y el iris queda dentro del párpado al cerrar los ojos. Sin sustitución de rostros base.
- **Fauna.** Se ajustan el desfasaje de la cola y la flexión en vuelo del lobo, oso, jabalí, zorro, lince y caimán. Nuevo peso de la planta del oso. En las muestras, el mínimo de la malla cercana del oso pasó de −31 a +7 mm. La cola del caimán conserva su altura de apoyo. Son envolventes de vértices sobre suelo plano, no una prueba completa de apoyo dinámico en pendiente.
- **Guardianes.** Nhal recoge el tren delantero, Ossia expande el manto, Urd carga el badajo y Veyra recoge las aletas antes del descenso. Las cuatro superficies dejan de compartir por error la clave de programa de shader. `rehearse().sample()` admite `atk.phase` con `wind`, `strike` y `recover` y `atk.progress` normalizado. El ensayo conserva el ciclo autónomo si no se facilita reloj. Los cuatro archivos Ogg son referencias mono a 24 kHz. `staging[].cue` indica el inicio de anticipación. Claude debe dispararlo una vez por transición y adaptar el formato a su mezclador. Ningún nuevo guardián se genera en partida.
- **Distribución.** El autónomo pasa de 34.225.151 a 34.990.697 bytes. Incluye talleres, mapas y cartel, con 370 recursos y 187 módulos. No incluye el vídeo ni los sonidos experimentales de guardianes. En web las pruebas verificaron la vuelta al menú y liberación al pasar a otra planta. Los costes varían por ángulo, visibilidad, modelos cargados y adaptación automática. Consultar [pares medidos](comparacion.md). Los interiores añaden coste. No se acreditan mejoras de FPS, autonomía ni estabilidad térmica del teléfono.

## Reproducción y derechos

Publicar directamente los archivos del commit. Para reeditar, trabajar desde `maze-runner/` sobre una copia de autoría. Blender 4.3.2, gltfpack 0.22, FFmpeg con x264 y Vorbis, Python 3, Chromium, Playwright Core 1.64.1 y Sharp 0.35.6. Sin servicios de pago.

```bash
node tools/art06/patina.mjs
GLTFPACK=gltfpack sh tools/art06/hornear.sh
python3 tools/art06/voces.py
# Con la web local servida en 8010
node tools/art06/rodaje.mjs --prueba
node tools/art06/rodaje.mjs
node tools/build-single.mjs
```

Escenografía, tejidos, mapas, síntesis de audio y movimientos nuevos propios del proyecto. El vídeo se rodó con `Courts054` y los materiales existentes [documentados aquí](../../LICENCIAS.md), incluidos los de Poly Haven CC0 1.0 de Amal Kumar y Charlotte Baglioni. Three.js y Meshoptimizer usan MIT. Blender, Sharp y FFmpeg sólo se utilizan para producir los archivos. No se redistribuyen sus ejecutables. No se incorporaron modelos externos nuevos.

## Siguiente intervención

La prioridad de validación son los tirones al cargar la botica, la visibilidad de la lonja, los ángulos de las puertas y la temperatura del dispositivo real. Faltan pruebas manuales de cooperativo, combate, guardado cruzado, cuatro dificultades y PWA sobre producción. También quedan pendientes la revisión de anatomía humana, variedad del mobiliario lateral, deformación en pendientes, siluetas de guardianes, vegetación y nuevas estructuras transitables por sector. Este lote conserva la topología de Arte 05.
