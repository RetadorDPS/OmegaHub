# Revisión técnica · Experimento 02

[Índice de imágenes, controles y vídeos](README.md) · [Avisos de distribución](../../../visual-lab/NOTICE.txt) · [Inventario previo](../../licencias.csv)

## Decisión artística

Desarrollaría la dirección C con superficies mate, metal trabajado y pequeños acentos de color. En el recorrido se reconoce a Enna por el corte de su capa y el medallón, incluso cuando la cámara oculta el rostro. En primera línea usaría la variante de cuero A para reducir el coste de los secundarios. La corona radial de Aster, la cornamenta de Uro y la pupila de Nadir justifican reservar B para encuentros especiales. Los cambios de dirección afectan sobre todo a los humanos vestidos y a los escenarios. Un objeto del expositor puede cambiar únicamente de iluminación.

Los planos cortos aún delatan el origen estilizado del cabello y la piel. Para un realismo humano más estricto haría falta nueva topología facial, expresiones con objetivos de transformación, variantes de manos y ropa con pesos específicos. No hay escaneo ni captura facial.

## Inventario e integración

Todas las muestras se renderizan en Three.js r169. Las cifras son triángulos aproximados observados en el visor e incluyen el soporte, el testigo de escala o el decorado correspondiente. Las piezas y los gestos no están inscritos en el inventario, las estadísticas ni la lógica de daño del juego. No se modificaron módulos de producción.

| Recurso y origen | Estado, animación y siguiente paso | Coste observado |
|---|---|---|
| Arel, Mirna, Oren, Enna, Kai y Einar. Actores Quaternius CC0 | Esqueleto y clips del juego, pigmentos de clan, pecas y cicatrices en espacio de reposo, sombreado del pelo, cambios de proporción. Se usan el mezclador, los dedos, las dos manos y la IK ya disponibles. Admiten el recorrido. Falta rig facial y comprobación con el catálogo completo. | 18–36 mil por personaje |
| Rastreador y guardabosques, trabajo propio | Bandolera, bolsillos y capa corta. El guardabosques añade protección asimétrica. Soportes de columna, cadera y hombros del actor. | 27 mil vestidos |
| Puerto, oráculo y ocaso, trabajo propio | Placas superpuestas y brazales, hábitos con faldón o manto con corona. Se pueden aislar y animar. Hay cruces de piezas rígidas en poses extremas y faltan pesos para los paños. | 26–29 mil vestidos |
| Espada, mandoble, daga y La boca del sol | Perfiles, puntas, nervaduras, latón, guardas y hoja bifurcada propios. Se acoplan al soporte de hoja del juego. Verificar el recorrido de cada punta y el segundo agarre antes de asociar golpes. | 3,5–5,2 mil por objeto |
| Hacha, martillo, lanza, báculo y escudo | Contornos extruidos, perfiles de revolución, astas con abrazaderas y emblemas. La lanza y el escudo usan los anclajes del motor. El báculo usa una postura de hoja y requiere gesto mágico propio. | 3,6–8,8 mil |
| Arco de zarza | Palas y cuerda del motor con ramas talladas y medallones nuevos. La cuerda sigue la mano al tensar. Aún sin proyectil. | 2,7 mil |
| Zorro de los juncos y Uro | Fox con tres clips, modificaciones de material, movimiento superpuesto y adornos ligados a la cabeza. Requiere adaptar raíces, colisiones y transiciones de IA. | 4,7 mil y 23 mil con testigo |
| Desollado | Forest Monster CC0 ya adaptado como Pálido. Se añadieron pigmento y cornamenta. Las transiciones proceden del modelo original. | 9,4 mil |
| Caimán, araña, murciélago, escarabajo, gusano y oráculo de esporas | Seis anatomías de BeastModel con nuevas crestas, extremidades, dentición, placas o caperuza. Aprovechan las rutinas existentes de descanso, desplazamiento y ataque según especie. Son variantes artísticas. | 4,6–13,4 mil |
| Aster y Nadir | Aster adapta al veterano con corona radial, armadura y arma excepcional. Nadir combina órbitas articuladas y una pupila suspendida. Animación de exposición y testigo humano. Los tres jefes carecen de combate e IA propios. | 52 y 29 mil con testigo |
| Campamento, marjal, fortaleza | Cabañas de tablones, muelles, piedra, almenas, faroles y vegetación. Agua con normal y reflejo de entorno aproximado. Escenas acotadas sin navegación de NPC. | 120–128 mil en media |
| Muros vivos y calzada | Arcos de dovelas, raíces, vegetación, pilares y sellos. Recorrido acotado por coordenadas en la calzada. Falta integrar colisiones y navegación de región. | 175–178 mil en media |
| Gruta y observatorio | Cristal, roca, luz localizada. Se reutiliza el salón de Irión con un planetario de aros en movimiento. | 38 y 24 mil |
| Luz y sombras | Seis ambientes, hemisferio, contraluz, niebla exponencial, luces de acento, iluminación de entorno sintética prefiltrada, sombra de contacto pintada y PCF. No hay SSAO ni iluminación global dinámica. | El visor con actor entre muros da 119 envíos y 206 mil triángulos en media |
| Movimiento | Doce estados a través de animateActor, incluidos trepar y esquivar. El ascenso se observa en el expositor sin muro. El salto y la recogida de sellos no resuelven colisiones físicas complejas. | El esqueleto y su mezcla se evalúan en cada fotograma |

## Medidas reproducibles

Linux x86-64, Chromium 156 sin interfaz, SwiftShader, cuatro CPU virtuales, ventana de 720 × 450, densidad 1. Se tomaron seis fotogramas por estado tras una primera presentación y se sincronizó cada uno con la lectura de un píxel. **Las cifras son del renderizador por software, con el coste de la lectura.** No hay mediciones de una GPU de teléfono ni garantía de 30 FPS. La columna de preparación cubre construir la escena y dibujar la primera imagen en el servidor local con cachés compartidas. La primera escena estuvo disponible 3,2 s después de iniciar la navegación.

| Escena | FPS | ms/fotograma | Triángulos | Envíos | Geometrías / texturas | Heap JS MiB | Preparación ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| Actor anterior | 8,31 | 120 | 20 609 | 21 | 32 / 30 | 33 | 950 |
| Guerrero C | 5,79 | 173 | 29 411 | 49 | 59 / 31 | 30 | 1 044 |
| Zorro | 11,90 | 84 | 4 740 | 22 | 32 / 9 | 31 | 517 |
| Aster | 3,77 | 266 | 51 693 | 110 | 77 / 42 | 34 | 1 967 |
| Calzada baja | 2,46 | 407 | 78 389 | 63 | 43 / 12 | 40 | 1 696 |
| Calzada media | 0,74 | 1 355 | 174 984 | 81 | 61 / 16 | 33 | 2 777 |
| Calzada alta | 0,59 | 1 700 | 471 527 | 81 | 61 / 16 | 26 | 3 175 |

El heap es la estimación de memoria JS en el momento del muestreo y varía con la recolección de basura. No mide la memoria de vídeo. El contador de Three.js muestra la pasada visible. El coste temporal sí incluye las sombras. El primer prototipo de la calzada marcaba 704 959 triángulos en media. El LOD de Blender y la poda de grupos de plantas redujeron esa cifra un 75 %. Agrupar adornos rígidos por material bajó los envíos del guerrero C de 114 a 49 sin reducir el número de triángulos.

- **Baja** limita la densidad de píxeles a 0,85, usa el aliso simplificado y prescinde de sombras dinámicas y normales en piedra. En la prueba dibuja 612 × 382.
- **Media** limita la densidad a 1,25, usa normales, aliso simplificado, más follaje y sombra de 1024. **Alta** permite 2, aliso completo y sombra de 2048. Ambas dibujan 720 × 450 en la prueba.
- Los GLB humanos pesan 1 197 y 1 192 KiB, los clips 891, las plantas 203, el Pálido 496 y Fox 159. Los dos alisos pesan 856 y 200 KiB. Los JPEG empaquetados suman 2 524 KiB. La versión portátil ocupa unos 13,1 MB y carga todo el paquete al principio. En la página modular los modelos y mapas se solicitan por escena. Se conserva una caché CPU durante la sesión y se liberan geometrías y materiales GPU al cambiar de muestra. Medir sesiones prolongadas sigue pendiente.

## Procedencia y decisiones

El proyecto ya documentaba Quaternius, Poly Haven y OpenGameArt. Se consultó el catálogo de muestras glTF de Khronos en GitHub. [Fox](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox#legal) es la única descarga tridimensional externa nueva incorporada. Modelo de PixelMannen (2014, CC0), esqueleto y animaciones de tomkranis (2014) y conversión de AsoboStudio y scurest (2017), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El GLB se conserva intacto. Los cambios se aplican al cargarlo. Los avisos MIT y las atribuciones se incluyen también dentro del portátil.

La red impidió consultar directamente varios catálogos, entre ellos Poly Haven, ambientCG, Sketchfab, OpenGameArt, Quaternius, BlenderKit y MakeHuman. Se mantuvieron fuera las texturas nat_* de procedencia incierta y los modelos sin licencia de redistribución comprobada. Alisos, perfiles, ornamentos, escenarios y código adicional se crearon para el proyecto. El generador de Blender 4.3.2 usa semilla fija, ramas recursivas, color por vértice y un modificador de reducción de polígonos. No se contrató ningún servicio.

## Mapa de cambios y pruebas

- [Entrada](../../../visual-lab.html) y [controlador](../../../visual-lab/lab.js). Visor, cámara, controles táctiles, calidad y recorrido.
- [Personajes](../../../visual-lab/people.js), [forja](../../../visual-lab/forge.js), [fauna](../../../visual-lab/wild.js), [entornos](../../../visual-lab/land.js) y [modelos y avisos](../../../visual-lab/).
- [Generador Blender](../../../tools/lab-tree.py), [empaquetador](../../../tools/build-visual-lab.mjs), [capturas y prueba](../../../tools/test-visual-lab.mjs), [medición](../../../tools/bench-visual-lab.mjs) y [grabación](../../../tools/record-visual-lab.mjs). La documentación y las evidencias están aquí y el punto de control en [CODEX02](../../continuidad/checkpoints/CODEX02.md).

Desde `maze-runner/`, servir el directorio en el puerto 8010. Los scripts usan playwright-core del proyecto y la ruta CHROME para cambiar el ejecutable de Chromium. Las capturas se pueden seleccionar con un filtro de expresión regular.

```sh
node tools/build-visual-lab.mjs
node tools/test-visual-lab.mjs
node tools/bench-visual-lab.mjs
node tools/record-visual-lab.mjs
```

Pasaron test-sectors, test-world y test-nav. Se comprobaron capturas por grupos, el recorrido de tres sellos con teclado, la palanca con eventos de puntero, el botón de carrera táctil y la selección de arco equipado en 390 × 844 emulados. Se ensayó el HTML autocontenido por HTTP local. La política del navegador administrado bloqueó la navegación file://. Falta probar Android e iOS reales. No se han alterado el servidor, el generador del laberinto, las partidas ni el Santuario.

## Siguiente decisión

Primero integraría un solo atuendo C detrás de una opción gráfica local. Probaría el agarre de cada clase, el coste con NPC simultáneos y el presupuesto de 33 ms por fotograma en teléfonos de gama baja y media. Después introduciría un módulo de muro con LOD por distancia, sectores visibles y atlas KTX2 si el coste de transcodificar compensa. Sólo tras medir memoria, calentamiento y estabilidad durante una expedición propondría sustituir una familia de criaturas. Mantendría la alta como perfil de inspección hasta disponer de datos físicos.
