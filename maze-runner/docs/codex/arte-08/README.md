# Umbría · Laberinto experimental

**Experimento web 08 para decidir la dirección visual de Maze Runner.** Desde el menú, elige **Laberinto experimental**. La ruta directa del despliegue web es `/umbria.html`. El sector vive únicamente durante esa visita. La armería, los enemigos y la llave se reinician al recargar o salir.

[Vídeo de la expedición](ruta.mp4) · [Capturas individuales](PARA_CHATGPT.md) · [Publicación para Claude](../../../DESPLEGAR_CON_CLAUDE.md) · [Ejecutable 925ca2d](https://github.com/RetadorDPS/OmegaHub/commit/925ca2deabe5f24ec2862ad778ebf584e4f5a74d)

![Umbría, primer encuadre jugable](umbral.jpg)

## Jugar

Arrastra la palanca para caminar o correr. Arrastra el escenario para girar y pellizca para cambiar el zoom. El mapa mantiene el norte arriba y la flecha señala hacia dónde mira el viajero. El botón bajo el mapa abre la mochila, pausa y permite volver al menú. El de abajo cambia según el lugar. Usa la espada para atacar, la estrella para la habilidad y las dos flechas para esquivar. El frasco recupera salud. En ordenador funcionan WASD, arrastre, rueda, I, E o espacio, F, R, Q y H respectivamente. Mantener el ataque repite el golpe, con orientación automática al objetivo visible más próximo.

1. Prueba primero el corredor sin equipo pesado. Al sur está el refugio. Acércate a la mesa con la reliquia para reponer salud y tónicos. También puedes cambiar el equipo libremente desde la mochila.
2. Al norte, el corredor abre a la plaza del reloj. Al oeste salta el fuste caído con impulso. Desde el patio quebrado, sube sobre el muro para entrar en la cripta. También hay una galería lateral con dos alturas. La llave está en el cofre del fondo.
3. En el patio, agáchate en el paso estrecho del oeste y examina el tapiz. La resina del oratorio añade diez puntos de daño. Al este del reloj hay un aljibe con raíces, un atajo al refugio y el atrio de Nhal. Su raíz da nueve puntos adicionales durante la incursión.
4. Abre la reja del norte, sube a la basílica y combate a Urd. El círculo que se llena anuncia el momento del daño. Sal de la marca pequeña o esquiva. La onda amplia se puede saltar. Por debajo de media salud, Urd acorta el aviso. La victoria equipa **Aguja del Alba** y permite volver a elegirla. Regresa al refugio para completar la expedición o sigue explorando. Si caes, reapareces en el refugio y conservas los hallazgos de esa visita.

## Construcción y alcance

- [Planta](../../../umbria/plan.js) de un metro por celda. La misma huella controla suelo, colisión, mapa y descubrimiento. El firme asciende 1,6 m hacia la basílica. Hay una columna de 60 cm, un muro de 1,35 m, una raíz de 54 cm y un paso bajo. Los bloques de colisión son aproximaciones de las siluetas.
- [Obra](../../../umbria/obra.js) reúne caras, relieves, vegetación y elementos incrustados en tramos de 5 × 5 m. Las llamas se instancian. Rejas, tapiz y tapas se mueven por separado. [Horneado reproducible](../../../tools/art08/stone.py) de dos albedos con desgaste y dos campos de normales con máscara de musgo, 1024² WebP. [Luz](../../../umbria/lumbre.js) acumula al inicio la contribución ambiental y de antorchas en una textura RGBA de 288². Otra máscara marca las celdas visibles. Se descartan tramos y actores por distancia y visibilidad. El sombreado local usa la llama próxima y aproxima la sombra del viajero. Los actores tienen relleno hemisférico, una direccional y un punto cálido. El aljibe simula humedad con un shader.
- [Actores](../../../umbria/actors.js). Adaptación compacta del Viajero al encuadre elevado con mochila, rostro, manos y animaciones del proyecto. Se leen los diseños reales, las poses de agarre, los clips, los tiempos de ataque y la esquiva del motor. El equipo se monta en sus encajes. Hay 5 espadas, 3 dagas, 3 hachas, 3 lanzas, 4 arcos, 4 bastones, 4 escudos, 6 conjuntos de cinco piezas, 8 tocados seleccionados y los de conjunto. La espada de Urd es adicional. No se contabilizan como esculturas inéditas.
- [Encuentros](../../../umbria/game.js). Siete contrincantes, incluidos los dos jefes. Lobo, saqueador, verraco, alacrán, Viuda del coro, Nhal y Urd. La Viuda es específica del sector. Los demás adaptan recursos del proyecto. Comparten la simulación local con tiempos, radio, locución sonora, alcance, gestos y recompensas diferenciados. El ataque a distancia resuelve visibilidad y daño durante la liberación. La estela visual no calcula balística. El escudo reduce el daño pasivamente con equipo cuerpo a cuerpo. El prototipo usa reglas de combate reducidas y clases de prueba. No ejecuta la economía, la campaña, el cooperativo ni la generación del mundo principal.
- [Render](../../../umbria/main.js). Three.js r169, reloj limitado a 30 o 60 según perfil, zoom limitado, corte de muros próximos y transición omisible de 1,75 s de simulación. Las mallas GLB con Meshopt ya pertenecen al repositorio. La fauna cambia de geometría al alejarse. La planta pequeña se prepara de una vez. Los actores se solicitan por proximidad y se mantienen hasta salir. No hay un GLB nuevo por objeto. Se conservan las fuentes generativas y el catálogo existentes.

## Mediciones reproducibles

Chromium y SwiftShader en la nube, WebGL, 544 × 326 efectivos, lectura bloqueante de un píxel. Cuatro cuadros de calentamiento y 24 medidos por escenario. Tiempo por cuadro en milisegundos. [Serie original del juego](fijo.json) y [serie de Umbría](coste.json). Los cortes gráficos y las posiciones difieren. El control principal usa el perfil medio con lógica pausada y Umbría avanza también la simulación. El ensayo de manada añade los mismos cinco modelos animados en ambos escenarios de descanso. El asalto reúne tres IA del sector en la plaza solo en el guion de carga.

| Escena | Llamadas | Triángulos | Texturas del renderer | Mediana | p95 | Pico |
|---|---:|---:|---:|---:|---:|---:|
| Juego · puente | 128 | 131330 | 176 | 390,6 | 467,7 | 470,7 |
| Umbría · galería | 41 | 31974 | 34 | 82,3 | 123,6 | 145,4 |
| Juego · fogata | 327 | 160026 | 163 | 449,1 | 663,9 | 851,7 |
| Umbría · refugio | 43 | 33926 | 34 | 102,7 | 127,2 | 127,2 |
| Juego · cinco animales | 338 | 187210 | 184 | 449,1 | 528,3 | 715,9 |
| Umbría · cinco animales | 52 | 48122 | 41 | 99,6 | 108,1 | 144,0 |
| Umbría · jardín | 48 | 63868 | 35 | 180,3 | 222,5 | 281,3 |
| Umbría · basílica | 46 | 42428 | 36 | 107,5 | 165,3 | 276,0 |
| Umbría · asalto | 104 | 89956 | 67 | 152,9 | 203,7 | 231,2 |

Los recursos nuevos del sector y su HTML suman 1.408.629 B. En esta ejecución local la marca de primer dibujo llegó a los 1.385 ms desde la navegación. Resource Timing contabilizó 8.083.893 B al muestrear el arranque y 9.385.901 B con los recursos de estrés, incluidos módulos y modelos compartidos. Las peticiones se enumeran en el JSON. Estas cifras excluyen el documento, cachés de producción y audio que no se haya solicitado.

Umbría usa de 15 a 37 materiales visibles según escena. La estimación de imágenes visibles parte de 54,3 MiB y llega a 90,3 MiB en asalto, suponiendo RGBA8 salvo el mapa de visibilidad y añadiendo mipmaps cuando proceden. Los atributos e índices visibles suman unos 2,0–4,4 MiB por escena. Son estimaciones por encuadre, sin búferes del controlador, copias CPU, huesos ni memoria retenida fuera de cámara. El contador de geometría refleja envíos a la GPU antes del descarte por fragmento. El ensayo anterior solo instrumentaba geometría, texturas, tiempos y llamadas. No se infieren sus materiales, memoria o tiempo de carga.

**Decisión recomendada.** Validar el estilo en Preview. Los contadores bajan en estas escenas. La ganancia mezcla el estilo, el tamaño del sector y el recorte de simulación. El jardín es el primer candidato para revisar sobre el teléfono por el coste de troncos y hojas. El umbral para 30 FPS es 33,3 ms y para 60 FPS es 16,7 ms. SwiftShader no alcanzó ninguno. No hay prueba térmica ni certificación de un dispositivo físico.

Para medir en móvil, fija la orientación y el perfil en la mochila. Abre «Rendimiento de esta sesión» y reinicia el contador. Recorre durante diez minutos la galería, el jardín y la basílica sin recargar. Copia el texto al abrir la mochila. El contador excluye pausas y se reinicia al cambiar tamaño o perfil. Registra dispositivo, navegador, temperatura observada y tiempo de sesión. El histograma agrupa las muestras superiores a 2 s en la última casilla y el pico conserva el tiempo real.

## Procedencia y límites

Todos los materiales de piedra, mapas, planta, geometría de escenario, iconos, sonidos sintetizados y la Viuda se generan con código propio del proyecto. La referencia del propietario guio composición y luz. Ningún píxel de ella se usa como recurso. Los cuerpos y clips de Quaternius y la base facial MakeHuman son CC0. Nhal, Urd, fauna, avisos Ogg, equipo y texturas de vestuario reutilizan trabajo de Maze Runner. Consultar [aviso de Arte 07](../arte-07/NOTICE.txt), [aviso de Arte 05](../../../art05/NOTICE.txt) y [licencias del motor y modelos](../../LICENCIAS.md). Sin compras ni dependencias comerciales nuevas.

Quedan por validar el coste térmico, navegadores móviles físicos, combinaciones extremas de piezas, la cámara pegada a esquinas y el contacto fino de manos al trepar. Las secciones de muro pueden mostrar cortes bruscos al girar. El sonido depende del desbloqueo del navegador y del soporte Ogg. Los combates son deliberadamente breves. Mantener este sector separado hasta evaluar el resultado con el propietario.
