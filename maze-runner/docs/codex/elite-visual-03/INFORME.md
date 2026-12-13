# Élite 03 · Informe de producción

**Dictamen**. La dirección que merece una segunda iteración es la fantasía semirrealista con materiales naturales y ornamentación de estuario. Se leen mejor la silueta desde atrás, las facciones y las placas. La barba, la mirada, las transiciones de la armadura y la repetición de algunas plantas aún delatan el tratamiento procedural. Reservaría la calidad máxima para inspección. Antes de llevar la escena al mapa completo hay que verificar la fluidez sostenida y revisar la deformación de cerca.

[Comparar las diez parejas](README.md#comparaciones-webgl) · [Álbum](REVISION.pdf) · [Ensayo por fotogramas](medidas.json) · [Sesión continua](continuo.json) · [Archivos cargados y bytes](recursos.json)

## Actualización · Yelmo de Pleamar

El [generador original de Blender](../../../tools/elite/helm.py) construye una sola malla por perfil. La visera tiene un fondo cerrado con dos reflejos estrechos. La cresta, las aletas, el cubrenuca y la babera comparten un material que usa pigmentos de vértice para diferenciar acero, latón, esmalte y ranuras. Reutiliza los dos mapas de la aleación del arnés. Se estrechó el forro para que quedara debajo del cuello.

El yelmo se ancla al hueso de la cabeza. Mientras está puesto se omiten el GLB de la cabeza de Ilan, el pelo, la barba, la piel, los ojos y los morphs faciales. La versión modular sólo pide esos recursos al elegir el rostro. Las bases compartidas de Quaternius siguen cargándose por el sistema de animación. El HTML portátil contiene ambas alternativas para poder alternar sin red, por lo que su descarga completa crece unos 641 kB.

[Comparativa reproducible](../../../tools/elite/helmet.mjs) · [Datos](yelmo.json) · [Galería](README.md)

Las columnas muestran el cambio de **sin casco a con casco** al abrir el encuentro en Chromium a 960 × 620 con idéntica cámara y luz de atardecer. Son conteos de la toma inicial, independientes de las mediciones históricas de tiempo.

| Calidad | Triángulos de Ilan | Triángulos totales | Bytes exclusivos de la cabeza |
| --- | --- | --- | --- |
| Móvil | 49 398 → 24 144 | 146 382 → 121 128 | 924 567 → 128 096 |
| Equilibrada | 107 424 → 90 498 | 253 360 → 236 434 | 924 567 → 352 628 |
| Élite | 203 280 → 90 498 | 351 056 → 238 274 | 4 000 883 → 352 628 |

En los tres perfiles el personaje pasa de 13 a 10 mallas visibles y la escena de 88 a 85 llamadas. Los bytes se calculan sumando los tamaños en disco de las rutas exclusivas solicitadas al servidor. En Móvil se ahorra el 51,1 % de los triángulos del personaje, el 17,3 % de los de la escena y el 86,1 % de los bytes exclusivos de la cabeza. La mejora de FPS y del consumo de batería requiere medición en hardware.

Para reproducir el ensayo usar `URL03=http://127.0.0.1:3003/ node tools/elite/helmet.mjs` con el sitio modular en ejecución. La prueba comprueba también la selección táctil en vertical, el regreso al recorrido y la victoria. Para entrar directamente con el rostro visible añadir `?sinCasco` a la URL. El informe que sigue, el PDF y el vídeo describen la versión sin casco de [e1be9b9](https://github.com/RetadorDPS/OmegaHub/commit/e1be9b9d67858ac68c86405bfe7dc2bb25727a19).

## Alcance e integración

La rama `codex/elite-visual-03` parte exactamente de [ae4b82d](https://github.com/RetadorDPS/OmegaHub/commit/ae4b82df07afeedb4ab2807a9a5f0a902566a5dd). El informe y la guía para otro chat de la misión 02 también se consultaron en su [revisión posterior](https://github.com/RetadorDPS/OmegaHub/tree/76a8c7510bc3d7c6ba660b7cebc08b68c521e9b2/maze-runner/docs/codex/visual-lab). Se mantienen las entradas anteriores. Los únicos añadidos compartidos son dos notas de continuidad. La escena no carga partidas ni escribe progresión o inventario.

| Componente | Implementado y reutilizable | Antes de integrarlo de forma general |
| --- | --- | --- |
| [Ilan](../../../tools/elite/face.py) | Cabeza y cuello MakeHuman, variante anatómica CC0, subdivisión en alta, pigmento por vértice, piel con microrelieve, pecas y cicatriz en coordenadas de reposo, iris dibujado, párpados y cejas por morph, mirada y mechones curvos de sección variable. | El esqueleto de Quaternius sigue definiendo proporciones corporales. El cuerpo visible bajo el rostro es un traje completo con guantes articulados. Falta un cuerpo intercambiable, más variación del pelo, ajuste de párpados y expresiones completas. |
| [Arnés del estuario](../../../tools/elite/harness.py) | Cortes anatómicos, placas superpuestas, cantos biselados, faldón, capa plegada, paño de cuello, cuero, remaches, guanteletes y botas. Las falanges siguen los huesos de la mano. Agrupación por acabado y esqueleto compartido. | Calibrar separación en hombros, mentón y cintura al bloquear, agacharse y girar. El manto interpola pesos entre torso y pelvis. No se simula la tela. Falta adaptación al catálogo y a otros cuerpos. |
| [Velaria](../../../elite/sword.glb) | Recurso propio en dos LOD. Materiales del taller, empuñadura en la mano del actor, incrustaciones y grabado común. Usa el enganche y las animaciones de espada existentes. | Verificar distancias de cada dedo y cada clip con pruebas de contacto. En el ensayo usa los parámetros existentes de espada de bronce. Sin alta en el inventario. |
| [Sierpe](../../../tools/elite/beast.py) | Malla continua por remallado volumétrico de perfiles, suavizado y reducción de densidad. Pigmento dorsal, mandíbula dentada, ojos, espolones, garras y cola. Huesos con pesos graduales, avance de apoyo compensado según velocidad y orientación de persecución. | Añadir giro con radio limitado, articulación de mandíbula y resolución de patas sobre desniveles. Hay deslizamiento en cambios rápidos de dirección. La decimación requiere retopología manual para poses extremas. |
| [Oruvia](../../../tools/elite/tide.py) | Concha logarítmica, crestas, sifones y ocho brazos. Ascenso, anticipación, golpe y caída. Un testigo humano permite valorar la escala. | La base está anclada. Los tentáculos usan pesos aproximados y el daño se define por área avisada. Revisar intersecciones, añadir cadenas de huesos y colisión de cámara alrededor del volumen del jefe. |
| [Acueducto](../../../elite/basin.js) | Tramo acotado, pilares de perfil torneado, dovelas de canto irregular, raíces, rocas, helechos, hiedra con tallos, hojas sueltas, canales de agua y bruma. Lotes por material y tramo, instancias y ocultación por campo visual. | La posición de las plantas se genera por zonas de humedad y apoyos conocidos. Revisar penetraciones al sustituir el suelo. Laterales, canales y fondo son escenografía. El tramo se explora sobre la calzada. |
| [Duelo](../../../elite/duel.js) | Extiende Combat y usa sweep, MOVES.espada, DODGE, GUARD e invulnerabilidad de Maze Runner. Dos encuentros, avisos de área, bloqueo, salto de onda, efecto de impacto, sonido sintetizado y reinicio. | Adaptador en memoria con límites específicos y vida fija. Es una muestra breve, superable encadenando ataques. Falta balance, navegación del mundo, cámara de colisión completa e integración con la IA de los sectores. |

Los [actores](../../../elite/actors.js) se montan en ejecución. Los GLB guardan geometría, nombres, pigmentos y UV. Three.js asigna materiales, huesos, pesos, formas faciales y movimiento al cargarlos. Un visor GLB externo por sí solo perderá esas capas. Se usa `actor3d` con las mallas del actor original ocultas y [los clips existentes](../../../models/anims.glb). Esto mantiene respiración, marcha, carrera, salto, guardia y ataques, pero supone cargar también recursos base. No se ha certificado contacto perfecto en todas las poses. El giro responde al desplazamiento y la orientación del objetivo.

### Superficies e iluminación

El [horneado](../../../tools/elite/surfaces.py) convierte campos de altura en normales tangentes de 512 px. Rojo y verde de la segunda imagen contienen oclusión de surcos y rugosidad. El azul de la aleación controla la incrustación en abanico. Las pequeñas rayas, el tejido y las escamas usan mapas compartidos. Hay variaciones de pigmento y oclusión por vértice. No se horneó iluminación global de la escena. El entorno de alto rango dinámico es un cielo lineal sintético prefiltrado por PMREM. Un sol con sombra, relleno hemisférico, contraluz, sombras de contacto, niebla y ACES completan el conjunto. El color de las texturas fotográficas se decodifica de sRGB. Las normales y los datos permanecen lineales. El agua combina ondulación, Fresnel y una aproximación al cielo y la pared. No refleja a los actores.

| Perfil | Variante | Sombra y límite de densidad de píxel | Inicio del juego a 1440 × 940 |
| --- | --- | --- | --- |
| Móvil | Cinco GLB reducidos, menos vegetación y sin normal de roca | Basic 512, DPR 1 | 146 382 triángulos, 88 llamadas |
| Equilibrada | Cabeza reducida, resto en alta | PCF Soft 1024, DPR 1,35 | 253 360, 88 |
| Élite | Subdivisión facial, más fibras, biseles, densidad y follaje | PCF Soft 2048, DPR 2 | 351 056, 88 |

Los LOD se eligen al cargar el perfil. El visor libera geometría, esqueletos, materiales y entorno al cambiar de estudio. Sigue habiendo cachés CPU de actores e imágenes. El paquete modular sólo solicita los recursos de la vista. El HTML portátil transfiere todo al abrirse, incluso los modelos de comparación.

## Mediciones

Chromium 156 en Linux con ANGLE Vulkan SwiftShader, por software. Tamaño de dibujo de 640 × 400 y DPR 1. Se ejecutó el sitio estático por HTTP local. Se hicieron tres pasadas de doce posiciones idénticas con luz diurna por perfil. En la vista Juego se mueve al protagonista con cámara de seguimiento, sin enemigos y con el ciclo de reposo. El comparador carga los constructores originales de 02 dentro del mismo visor. Estas cifras no representan la aplicación 02 completa ni se deben extrapolar al teléfono.

La última fila ejecuta tres combates desde el principio. En cada uno se simulan 19 segundos, con veinte pasos de 50 ms por muestra renderizada. Hubo tres victorias. Se fuerza una lectura de un píxel por fotograma para esperar a la GPU. El coste incluye esa sincronización, el trabajo de simulación y las sombras. Los contadores de geometría son los de la pasada visible de Three.js.

| Ensayo | Nº y duración | FPS mediana | p50 / p95 / p99 en ms | Triángulos mín.–máx. | Llamadas | Heap JS final MiB |
| --- | --- | --- | --- | --- | --- | --- |
| 02 Móvil | 36 en 21,2 s | 1,73 | 579,5 / 779,8 / 804,8 | 105 100–105 876 | 105–107 | 34 |
| 03 Móvil | 36 en 25,2 s | 1,47 | 678,6 / 896,9 / 897,9 | 134 412–135 804 | 78–80 | 52 |
| 03 Equilibrada | 36 en 36,2 s | 0,98 | 1020,3 / 1289,2 / 1453,4 | 228 774–233 382 | 78–80 | 57 |
| 03 Élite | 36 en 46,0 s | 0,77 | 1293,6 / 1520,3 / 1635,9 | 326 470–331 078 | 78–80 | 68 |
| 03 Móvil con duelo | 57 en 42,9 s | 1,31 | 764,6 / 907,5 / 1019,5 | 124 304–168 682 | 59–111 | 93 |

| Vista | Mallas visibles del héroe / triángulos | GLB / JPEG solicitados, MB decimales | Primer fotograma local |
| --- | --- | --- | --- |
| 02 Móvil | 44 / 27 487 | 3,77 / 0,73 | 4184 ms |
| 03 Móvil | 13 / 49 398 | 4,75 / 2,42 | 3382 ms |
| 03 Equilibrada | 13 / 107 424 | 7,07 / 3,00 | 3950 ms |
| 03 Élite | 13 / 203 280 | 10,14 / 3,00 | 4294 ms |
| 03 Móvil con duelo | 13 / 49 398 | 5,67 / 2,63 | 3550 ms |

El conteo del actor suma las mallas visibles, una por material en el montaje 03. Incluye la espada. Es una aproximación al número de envíos del personaje en color. La toma aislada en alta registró 15 llamadas incluyendo peana y sombra. Las cifras de transferencia suman los tamaños en disco de los archivos únicos pedidos en cada navegación del registro HTTP, incluyendo respuestas 304. El navegador comparte caché entre pasadas. `firstMs` es una observación hasta el primer dibujo, con compilación y posibles imágenes aún en tránsito. El campo `maps` en medidas.json sólo incluye recursos terminados en ese instante. Para el peso total se debe usar [recursos.json](recursos.json). El heap es una estimación variable con el recolector. Se desconoce la memoria de vídeo disponible.

En las 201 muestras sincronizadas hubo cero pérdidas WebGL y el número de geometrías y texturas al final de las tres vueltas de cada ensayo fue constante. La mediana del tiempo de fotograma subió un 17 % de 02 a 03 en Móvil pese a reducirse los envíos. Hay más vértices, texturas y trabajo de sombreado. En el duelo se rebasa el presupuesto orientativo de 150 000 triángulos. La meta de 30 FPS sostenidos, unos 33,3 ms por fotograma, sigue pendiente de prueba física.

### Prueba continua con el reloj del navegador

Durante 120,7 s se usó requestAnimationFrame sin readPixels, con avance, carrera y ataques automáticos. En Móvil, luz diurna y 640 × 400 se registraron 153 intervalos, mediana de 1,28 FPS, p50 de 783,3 ms, p95 de 916,7 ms y p99 de 949,8 ms. El heap final fue de 38 MiB y no hubo errores de página ni pérdidas WebGL. El límite de 90 ms por actualización para evitar saltos en la simulación hizo que sólo transcurrieran 14,49 s del juego en este equipo. El ensayo continuo llegó al jefe y no terminó el duelo. El vídeo a paso fijo y las tres victorias automatizadas pertenecen a los otros ensayos.

## Recursos y licencias

- [Avisos de distribución](../../../elite/NOTICE.txt) y [licencia MakeHuman](../../../elite/CC0-MakeHuman.md). Se pudo acceder al repositorio de MakeHuman por GitHub. Tanto [base.obj](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) como [el objetivo anatómico](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/macrodetails/caucasian-male-young.target) declaran CC0 expresamente. Sólo se exporta la zona de cabeza y cuello modificada. Se descartó depender de catálogos con acceso o licencia dudosos. La Sierpe y Oruvia se generaron desde cero.
- Quaternius para el esqueleto y los clips, Poly Haven para piedra y roca. Las copias ya estaban en el repositorio con licencia CC0. El [inventario de licencias](../../licencias.csv) recoge archivos, autores y fuentes. Las texturas nat_* de procedencia incierta se excluyeron. El zorro sólo aparece en la comparación 02, con crédito a PixelMannen, tomkranis, AsoboStudio y scurest y licencia CC BY 4.0 para la animación y conversión.
- Three.js r169 y meshoptimizer conservan sus avisos MIT. El resto del trabajo nuevo, incluidos scripts, superficies, arquitectura, indumentaria, fauna y sonidos generados, pertenece al experimento del proyecto. Ninguna compra, suscripción ni servicio de generación de pago.

## Reproducción

Ejecutar desde `maze-runner/` sobre una copia de la rama. El juego trae ya los modelos y los mapas. Para regenerarlos se usaron Blender 4.3.2, Node 24, Python con NumPy, SciPy y Pillow. El exportador no disponía de la biblioteca Draco. Los modelos nuevos son GLB sin Draco.

```sh
python3 tools/elite/source.py
node tools/elite/bind.mjs > tools/elite/bind.json
python3 tools/elite/surfaces.py
for part in face helm harness sword beast tide
do
  blender -b -t 3 -P tools/elite/art.py -- "$part"
done
```

[art.py](../../../tools/elite/art.py) ejecuta el generador del recurso, construye UV, recalcula normales y aplica modificadores según el LOD. Para cambiar el directorio de MakeHuman se puede pasar la ruta a source.py y definir MH_DIR al iniciar Blender. [bind.mjs](../../../tools/elite/bind.mjs) depende del orden de nodos del actor masculino actual. Debe revisarse si cambia el esqueleto.

Las herramientas de prueba usan Chromium en /usr/bin/chromium, configurable mediante CHROME, y playwright-core 1.64.1. El vídeo requiere FFmpeg con libx264 y el álbum requiere ReportLab. Desde la carpeta del juego, con el sitio de la sección siguiente servido en el puerto 3003, ejecutar una orden cada vez.

```sh
export URL03=http://127.0.0.1:3003/
node tools/elite/check.mjs
node tools/elite/mobile.mjs
node tools/elite/captures.mjs
node tools/elite/bench.mjs
node tools/elite/stability.mjs
node tools/elite/film.mjs
cp /tmp/elite-ui.png docs/codex/elite-visual-03/vertical.png
cp /tmp/elite-landscape.png docs/codex/elite-visual-03/horizontal.png
python3 tools/elite/album.py
```

Se comprobaron derrota y victoria, salto, bloqueo, invulnerabilidad, límite lateral y reinicio a 15, 30, 60 y 90 pasos por segundo. Las pruebas existentes test-sectors, test-nav y test-world pasaron. La emulación táctil de Chromium validó la palanca, carrera, ataque, salto, reinicio, panel, luz, inspección, comparación y cambio de calidad a 390 × 844 y 844 × 390. También se probó el HTML autocontenido por HTTP impidiendo las solicitudes adicionales. La política del navegador administrado impide abrir file:// directamente. No se comprobó Safari, la instalación local en móvil ni el portapapeles de cada plataforma.

El [vídeo](duelo.mp4) contiene 91 fotogramas WebGL a 768 × 480, sin audio ni HUD. Muestra movimiento y contacto en fragmentos de tiempo simulado. La concha puede ocultar a Ilan al final del ataque si se mantiene el avance. Debe resolverse antes de llevar la cámara a producción.

## Despliegue independiente

El acceso disponible permite publicar la rama en GitHub. No hay un proyecto de Vercel de pruebas autenticado en esta sesión. El acceso a su API devolvió 403 en el proxy y el entorno sólo anuncia SSH. No se ha verificado un Preview web público. El paquete evita desplegar el resto del repositorio y no requiere servidor de aplicación.

```sh
git clone --branch codex/elite-visual-03 --single-branch https://github.com/RetadorDPS/OmegaHub.git OmegaHub-elite
cd OmegaHub-elite/maze-runner
SITE=$(mktemp -d)
node tools/elite/package.mjs "$SITE"
python3 -m http.server 3003 --directory "$SITE" --bind 127.0.0.1
```

Tras la comprobación local en http://127.0.0.1:3003/ detener el servidor con Ctrl+C. En una terminal autorizada con acceso a Vercel y al plan gratuito, ejecutar en la misma sesión de shell lo siguiente.

```sh
cd "$SITE"
npx vercel@latest login
npx vercel@latest deploy
```

Crear un proyecto independiente con el nombre `maze-runner-elite-03`, directorio actual, tipo Other, sin compilación y salida en la raíz. Rechazar cualquier vínculo al proyecto principal. Sólo aceptar el plan gratuito. Usar la URL de Preview, sin `--prod`. Si el primer alta de Vercel crea la publicación inicial del proyecto nuevo, repetir `npx vercel@latest deploy` en la misma carpeta para obtener el Preview. Verificar en una pestaña anónima que abre sin pedir acceso, que se puede atacar y que carga `/?q=2&day&view=1`. Si el equipo protege los Preview, el propietario del proyecto debe habilitar un enlace de invitación para esa versión.

Para generar también el HTML portátil se admite un argumento adicional, por ejemplo `node tools/elite/package.mjs "$(mktemp -d)" /tmp/Elite-03.html`. La carpeta de destino debe estar vacía y el archivo de salida debe ser nuevo.

## Qué escalaría

1. **Conservar** el taller de materiales y los enganches de mano, los scripts repetibles, el comparador y las pruebas de presupuesto en cada cambio. La silueta y el grabado se reconocen incluso con sombra básica.
2. **Probar un solo personaje en hardware**. Recortar el rig de carga, separar el busto de inspección del LOD de aventura, hornear mechones en tarjetas y reducir las caras internas de placas. Limitar el máximo del duelo con un LOD de distancia del jefe y KTX2 para mapas. Medir temperatura, p95 y consumo en Android de gama media y Safari antes de decidir.
3. **Normalizar la producción**. Publicar una plantilla de Blender con cuerpos de referencia, nombres de huesos y puntos de anclaje estables, máscaras de materiales, poses de control y perfiles de exportación. Parametrizar los archivos por familia, con revisión artística individual de silueta, cara, piel y deformación. Validar glTF, tamaños, licencia, penetraciones y contactos en pruebas automáticas por lote.
4. **Integrar por etapas**. Probar primero un tramo opcional y un enemigo con el sistema de cámara y colisión del juego. Ampliar el catálogo sólo después de validar la lectura del combate, la memoria y el coste sostenido. No se ha reconstruido el mapa.
