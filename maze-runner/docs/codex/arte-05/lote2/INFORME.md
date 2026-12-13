# Arte 05 · Lote 2 · Regreso al Área

**Estado** · Candidato de validación en la rama de arte. La misión sigue abierta. [Capturas, vídeo y comparativas](PARA_CHATGPT.md) · [Guía de Claude](../../../../DESPLEGAR_CON_CLAUDE.md) · [Auditoría de partida](../AUDITORIA.md).

El hilo visual de este lote es el agua. En el claro los pasos abren la tierra húmeda entre las chozas y los puestos. En el primer sector una gota de piedra suspendida identifica las antiguas arquerías. En el segundo, las galerías de conducción abandonadas explican los tubos a media altura y los tramos rotos que el jugador puede franquear.

## Qué aparece al jugar

| Alcance | Qué cambia y qué conserva |
|---|---|
| Área y cuatro vendedores | Mara conserva su GLB ligero, gafas, mochila y oficio. Nueva colocación de la montura, pelo por tarjetas con raya lateral, cuello y ropa. Silas, Teo y Brann reciben tres mallas faciales distintas generadas con MakeHuman y Blender. Párpados, mirada y cejas en el hueso de la cabeza. Se conservan cuerpos y clips del juego. A más de 15 m se restaura la selección original de mallas y al volver por debajo de 12 m entra el retrato. |
| Campamento | Máscara por semilla para caminos y sombras de contacto, humus con normal, árboles instanciados con raíces, manchas de hierba, cubiertas superpuestas, entramados, toldos, leña y caldero. Se usan las coordenadas del mundo. Los caminos son desgaste visual, sin navegación automática. Las interacciones siguen en los objetos originales. Los adornos pequeños carecen de colisión propia. |
| Sectores 1 y 2 del primer territorio | Se inspecciona el trazado completo de superficie cuando se reconstruye el piso. Dovelas, marcas murales y conducciones se ajustan a paredes reales. Mallas agrupadas por bloques de 48 m, altas a 51 m y bajas a 72 m. La cámara recibe los nuevos lotes como oclusores. El campamento usa el test de visibilidad del laberinto con margen de 8 m. |
| Movimiento | Hasta seis emplazamientos por sector. Cada uno ocupa un centro estable, deja dos rodeos y añade tres volúmenes a la capa de parkour existente. Se anexan tras las estructuras anteriores. No se altera la rejilla, el generador aleatorio, los cofres ni los códigos de guardado. Cambia la colisión local. Utilizar la misma versión en todas las partes de una sesión cooperativa. |
| Región de expansión | Los encuentros ya definidos como lobo, jabali y caiman conservan especie, posición inicial, comportamiento, vida y botín. El renderizador asocia una nueva piel al enemigo real. No se fuerza una migración de fauna al primer territorio. |
| Equipo | Se conserva la integración del [lote 1](../INFORME.md), incluidas las piezas de mano, casco y peto. Ningún objeto, arma ni armadura nuevos reciben alta jugable en este lote. No hay concesiones de inventario ni cambios de economía. |

La prueba coloca al jugador y fija hora, luz y alerta para repetir las vistas. Las coordenadas y los identificadores de encuentro se extraen de [partida.json](partida.json). La semilla es 4242, clase guerrero, dificultad normal, calidad 1. Se llama a startRun en index.html y se pausa la simulación. Se usa el lienzo sin HUD. Para el plano general, choza, arco, retratos y animales se recoloca la cámara. Paso, bosque, sector, nave, obstáculo y acciones conservan la cámara de tercera persona. Las diferencias de pose y carga asíncrona impiden comparar píxel por píxel.

## Fauna y contratos

[Fauna nativa](../../../../src/faunaOrganica.js) · [Conexión a Beast3D](../../../../src/beast3d.js) · [Prototipos](../../../../art05/contratos.js) · [Poses de guardianes](../../../../art05/colosos.js) · [Pesos, triángulos y envolventes](deformacion.json).

| Modelo | Triángulos de referencia / reducidos | Decisión |
|---|---:|---|
| Lobo | 23.148 / 2.976 | Hocico largo, máscara ocular, grupa alta y gorguera. |
| Jabalí | 22.644 / 3.098 | Cruz elevada, hocico bajo, pezuñas y cerdas dorsales. |
| Caimán | 21.072 / 3.098 | Apoyos laterales, escudos dorsales, oscilación del tronco y cola. |
| Zorro | 23.148 | Estudio con el mismo esquema canino, cambios de hocico, tórax, orejas, patas y cola. Requiere decisión de especie y reducción. |
| Oso | 32.684 | Estudio con apoyo plantígrado, sección de hombros propia, subdivisión y pelos de guarda con normales interpoladas. Requiere reducción y afinar la marcha. |
| Nhal | 26.004 / 9.620 | Custodio del pozo, apoyos de nudillos y quilla de madera viva. Nodo semilla. |
| Ossia | 38.716 / 14.324 | Nautilo de estuario con espira de cámaras crecientes, sifones y brazos radiales. Nodo manto. |
| Urd | 27.570 / 10.200 | Crustáceo de seis patas que colonizó una campana de fundición. Nodo badajo. |
| Veyra | 24.798 / 9.174 | Pez de las bóvedas, alas de membrana continua y cola de látigo. Nodo branquias. |

En las tres especies nativas la primera petición se hace al actualizar cerca, a menos de 36 m. Durante la carga o ante un fallo se conserva el modelo anterior. Un GLB por especie incluye las dos mallas. El cambio ahorra triángulos, no bytes de transferencia. La caché comparte geometrías. Se libera el esqueleto por instancia al retirar la criatura oculta y distante. En el juego se usan 12 huesos por animal. La marcha responde al desplazamiento, la cabeza sigue el aviso y el golpe, y el cuerpo reacciona al daño y a la muerte. No hay IK de terreno. Subsisten rigidez al descansar, posibles deslizamientos, transición de pelaje y pequeñas penetraciones.

### Para Claude

- Usar las claves existentes del registro para la fauna activa. Para introducir oso o zorro, acordar primero claves, hábitats y comportamiento. El adaptador de prueba es wild05 con los argumentos oso o zorro. Antes de activarlos, mover sus GLB al paquete de ejecución, ajustar el directorio, añadir LOD y probar todas las acciones.
- Los cuatro guardianes sólo están en el taller y sus cámaras de escala. En resolución móvil se solicita el GLB reducido. Para revisar el contrato, obtener la ficha a04.guardian.01 a .04 mediante registry.get y llamar a connectVisual(ficha, calidad). Insertar root en la escena. En cada cuadro pasar a update los campos time en segundos, pose, x, y, z y heading en radianes. Poses aceptadas en orden de índice son reposo, marcha, carrera y ataque. Consultar socket.getWorldPosition después de actualizar. Llamar a release al salir. Los ensayos de pesos cubren 64 muestras por malla. La envolvente de la muestra sirve para presupuestar espacio. No autoriza decidir impactos ni alcance. En Ossia el muestreo llegó a 7,8 cm bajo el plano. Corregir contacto y evaluar el diámetro de giro antes de implementar colisiones.
- Antes de usar estos modelos en el juego principal hay que separar el cargador del taller, incluir la ruta de ejecución en el archivo único, definir IA, fases, entrada, derrota, sincronización y progresión. Claude conserva los ocho sectores de T1 y la autoridad de requisitos, recompensas y paso de territorio. Sin creación de tablas paralelas.

## Trabajo pendiente

1. Probar en móviles con el diagnóstico de 600 s por perfil y validar cooperativo real, reanudación, todas las clases, dificultades y cambios nocturnos. Comprobar el mapa con dibujo activo en un dispositivo real.
2. El Área conserva la distribución y los cuerpos de base. Refinar manos, barba, bordes del cabello, prendas, transiciones de cuello, hojas y uniones de troncos. El recorrido profundo necesita variaciones de altura y densidad para evitar repeticiones.
3. Los sectores 1 y 2 tienen una primera intervención distribuida. Continúan pendientes la reconstrucción espacial completa, cámaras laterales, secretos, nuevas zonas de combate y sectores 3 a 8. Persisten los muros y rutas originales. No se han completado todos los biomas.
4. Afianzar anatomía y animación, en especial las patas, el aleteo, las articulaciones de Urd y los detalles aún angulosos de Ossia. Las microtexturas de los modelos proceden de pigmento y shader. Quedan UV y horneado PBR específicos por criatura. Quedan las demás especies, minijefes y revisión individual de equipo. La auditoría anterior sigue vigente como línea de base.

## Fuentes y reproducción

[Créditos](../../../../art05/NOTICE.txt) · [CC0 de MakeHuman](../../../../art04/CC0-MakeHuman.md) · [Licencias](../../../licencias.csv). Sin compras. Modelado de secciones, remallado por vóxeles, suavizado, reducción de malla, pigmentación y exportación GLB con Blender 4.3.2. Suelo producido con NumPy, SciPy y Pillow. No se incorporaron fotografías. Se consultó el [zorro de Khronos](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Fox/README.md) y se descartó esa base. El acceso a la API de Poly Haven dio HTTP 403. Se creó un suelo propio. Draco no estaba disponible en esta compilación de Blender. Los GLB están sin comprimir. Se usó WebP para suelo y normales.

En una copia desechable del directorio maze-runner se pueden regenerar los modelos. El despliegue usa los binarios versionados. El material de MakeHuman se descarga desde la revisión fijada por el script.

```bash
python3 tools/art04/blender/source.py /tmp/m3
blender -b -t 3 --python-exit-code 1 -P tools/art05/primeros.py
sh tools/art05/hornear.sh lobo jabali caiman zorro oso
for a in nhal ossia urd veyra
do
  blender -b -t 3 --python-exit-code 1 -P tools/art05/colosos.py -- "$a"
done
python3 tools/art05/humus.py
node tools/art05/deformacion.mjs
```

## Coste observado y pruebas

[Antes](antes.json) · [Sin descarte del Área](sin-oclusion-area.json) · [Resultado](partida.json) · [Muestras crudas de taller](coste.json) · [Registro de pruebas](pruebas.txt).

Los números son llamadas de dibujo y triángulos del fotograma observado. Los bancos usan Chromium 156 y ANGLE SwiftShader. Al repetir, el orden de carga y los elementos visibles pueden variar. El coste en la fogata ha aumentado considerablemente. Hace falta reducir carga de los cuatro NPC cercanos y fraccionar el sotobosque antes de plantear la promoción.

| Vista | Lote 1 | Lote 2 sin descarte del Área | Lote 2 final |
|---|---:|---:|---:|
| Fogata | 371 / 138.168 | 358 / 229.845 | 358 / 229.845 |
| Paso | 416 / 160.847 | 411 / 253.421 | 393 / 249.414 |
| Columna caída | 288 / 121.871 | 275 / 172.635 | 259 / 101.361 |
| Galería de conducción | 120 / 85.362 | 140 / 145.942 | 132 / 76.970 |
| Lobo | 133 / 138.496 | 100 / 144.776 | 116 / 156.128 |

En el taller, 216 fotogramas a 432 × 264 con lectura de píxel para sincronización y carga concurrente de CPU. Cero pérdidas de contexto. En los 48 de Ossia, 216 ms de mediana, 302 ms p95 y 373 ms p99. El navegador calculaba WebGL por CPU. El vídeo se avanzó a paso fijo de 1/12 s. Estas mediciones no estiman la fluidez de una partida móvil. El archivo único ocupa 38 MiB y contiene 173 módulos y 356 recursos. El primer intento agotó la espera de 60 s del actor. Con la espera de 180 s se comprobó arranque por HTTP local, retrato de Mara, escena, cero errores JS y cero peticiones de archivos locales ajenos al paquete. Falta file://.

- Mundo, rutas y sectores pasaron sus bancos. Ocho semillas, 96 ubicaciones comprobadas antes y después de reordenar ambos sectores. El [ensayo de movimiento](saltos.json) ensaya las doce ubicaciones de la semilla 4242, con recuperación de la posición mediante la rutina nativa y aterrizaje a altura cero. No cubre todas las semillas, contactos de manos o carreras contra enemigos.
- Durante la integración se probó la migración desde e3de2d89. Conservó 260 criaturas, 110 objetos y 8.837 celdas conocidas. Pasaron 37 comprobaciones de combate. No se repitió la campaña completa tras el último ajuste de oclusión.
- Con dibujo activo en SwiftShader el toque del mapa no abrió el panel. Ocurrió también en la base 1fbc7167. El juego impone 450 ms al gesto. Se aisló la latencia suspendiendo únicamente el dibujo 3D durante los gestos de mapa y esperando antes a que se montara el actor. Pasaron 47 comprobaciones. Este resultado no descarta fallos con dibujo activo en teléfonos lentos.
- Los radios de reserva de los guardianes se actualizaron según el barrido de todos los vértices en 64 poses de prueba por malla. El contrato permite 3,42 m, 4,32 m, 4,44 m y 6,21 m en orden de ficha. Se conservan los nodos anteriores.
