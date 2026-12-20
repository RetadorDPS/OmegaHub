# MISIÓN EXP-01B — GRAN EXPANSIÓN TERRITORIAL DEL LABERINTO (texto literal)

> Recibido el 20-dic-2026 en dos mensajes: el primero se cortó en la sección 12 («Difer»); el segundo, enviado a continuación, trae el resto (de «Diferencia entre:» a la directiva final). Aquí están unidos, sin cambiar nada.
> Antes del encargo, el propietario aprobó la propuesta de la fase crítica: **espacios interiores también en la Región 1, como capa independiente** que no altere la generación original, los caminos, las puertas, las criaturas ni la compatibilidad con las partidas anteriores. Quiere esa mejora **también en las regiones existentes**.

---

MISIÓN EXP-01B — GRAN EXPANSIÓN TERRITORIAL DEL LABERINTO

Continúa directamente desde el trabajo realizado en la
fase crítica EXP-01.

He revisado tu trabajo y apruebo tu propuesta de incorporar
espacios interiores en la Región 1 mediante una capa
independiente, preservando la generación original, los
caminos, las puertas, las criaturas y la compatibilidad
con las partidas anteriores.

Implementa esta mejora también en las regiones existentes.

Estamos construyendo un videojuego comercial de exploración,
combate, misterio y supervivencia dentro de un laberinto
gigantesco.

Esta misión representa una ampliación muy importante
del mundo y de su arquitectura.

Quiero profundidad, ambición, calidad gráfica y resultados
reales dentro del videojuego.

==================================================
0. DIRECTIVA PERMANENTE DE DESPLIEGUE
==================================================

IMPORTANTE: queda autorizada permanentemente la publicación
directa en producción de las actualizaciones funcionales
de este videojuego.

Esta instrucción sustituye todas las indicaciones anteriores
que exigían publicar exclusivamente en Preview.

El videojuego todavía se encuentra en desarrollo.

Producción es nuestro entorno principal de pruebas.

Dominio principal:

https://maze-runner-laberinto.vercel.app

No necesitas solicitar autorización adicional para publicar.

Antes de cada despliegue:

- Comprueba que el videojuego funciona.
- Verifica los últimos cambios publicados.
- Preserva las partidas existentes.
- Integra los cambios compatibles del otro desarrollador.
- Evita sobrescribir funcionalidades ya publicadas.
- Resuelve cuidadosamente los conflictos.
- Actualiza la caché y el Service Worker.
- Conserva una versión anterior recuperable.
- Ejecuta las pruebas de regresión correspondientes.

Si existe trabajo simultáneo en otras ramas, no sustituyas
la versión de producción por una rama antigua que carezca
de las mejoras ya publicadas.

Utiliza una base de integración común y comprueba la versión
activa inmediatamente antes de desplegar.

Después de publicar:

- Verifica el dominio principal.
- Comprueba que sirve la versión nueva.
- Confirma que las funcionalidades anteriores se mantienen.
- Actualiza la APK cuando corresponda.
- Comunica el commit y los cambios publicados.

Si detectas una regresión crítica provocada por el
despliegue, recupera la última versión funcional y corrige
el problema.

Esta autorización corresponde exclusivamente al proyecto
del videojuego Laberinto.

==================================================
1. COORDINACIÓN CON EL OTRO CLAUDE
==================================================

Otro Claude está trabajando simultáneamente en M13-B.

Sus responsabilidades son:

- Personajes.
- Armaduras.
- Armas.
- Equipamiento.
- Criaturas tridimensionales.
- Animaciones.
- Inventario tridimensional.
- Miniaturas de objetos.
- Efectos visuales de combate.
- Optimización de modelos.

Tu responsabilidad principal será:

- Arquitectura del mundo.
- Ampliación territorial.
- Nuevos sectores.
- Nuevos pisos.
- Biomas.
- Pasadizos.
- Habitaciones secretas.
- Refugios.
- Iluminación ambiental.
- Navegación.
- Preparación del ecosistema.
- Preparación acústica.
- Rendimiento del escenario.

Trabaja en módulos independientes siempre que sea posible.

Documenta los puntos de conexión entre ambos trabajos.

Consulta el catálogo de modelos disponible en:

maze-runner/models/tripo02/catalogo.json

Repositorio:

RetadorDPS/OmegaHub

Utiliza los modelos disponibles para planificar las zonas
donde vivirán las distintas criaturas.

No gastes créditos de Tripo.

No recuperes modos de juego eliminados anteriormente.

Conserva únicamente la experiencia original jugable
y la progresión sin clases predeterminadas.

==================================================
2. VISIÓN GENERAL DEL MUNDO
==================================================

Queremos construir un laberinto gigantesco, monumental,
misterioso, peligroso y visualmente impresionante.

El jugador debe sentirse pequeño frente a las dimensiones
del entorno.

Recorrer una región debe sentirse como una auténtica
expedición.

Cada decisión de exploración debe tener importancia.

Queremos generar sensaciones de:

- Inmensidad.
- Misterio.
- Peligro.
- Curiosidad.
- Soledad.
- Descubrimiento.
- Supervivencia.
- Incertidumbre.

El mundo debe transmitir que existía mucho antes de
la llegada del jugador.

Debe sentirse antiguo, abandonado, parcialmente destruido
y habitado por criaturas con sus propios territorios.

Evita ampliar el mapa mediante la repetición constante
de los mismos corredores.

Cada sector tendrá identidad propia, arquitectura,
ambientación, peligros y motivos para explorarlo.

==================================================
3. NUEVA ESCALA ARQUITECTÓNICA
==================================================

Amplía considerablemente las dimensiones del mundo.

Conserva los sectores existentes.

Utiliza las siguientes dimensiones como referencias
iniciales, calibrándolas con la altura real del personaje,
la cámara y la jugabilidad.

- Grietas laterales: 0,65 a 0,90 metros.
- Pasadizos secretos: 1 a 1,5 metros.
- Corredores estrechos: 2 a 3 metros.
- Pasillos normales: 5 a 8 metros.
- Avenidas principales: 12 a 20 metros.
- Intersecciones monumentales: 25 a 45 metros.
- Salas importantes: 40 a 90 metros.
- Cavernas extraordinarias: 100 a 200 metros.

Introduce importantes variaciones de altura.

En determinadas zonas queremos estructuras de 30,
50 e incluso 100 metros.

Construye espacios en los que resulte difícil apreciar
la totalidad de una estructura desde el suelo.

Añade:

- Desniveles.
- Puentes elevados.
- Escaleras monumentales.
- Balcones.
- Arcos gigantescos.
- Caminos superpuestos.
- Acantilados.
- Abismos.
- Estructuras derrumbadas.
- Corredores subterráneos.
- Pasos elevados.
- Grandes plazas interiores.

Conserva corredores estrechos donde el jugador sienta
claustrofobia.

Combínalos con espacios abiertos donde pueda apreciar
la verdadera magnitud del laberinto.

Quiero llegar por un corredor pequeño y descubrir,
repentinamente, una estructura gigantesca que transmita
una sensación de inmensidad.

==================================================
4. CONTINUIDAD DE LA ESTRUCTURA SÓLIDA
==================================================

Conserva y amplía todas las mejoras desarrolladas
durante la fase crítica EXP-01.

Todos los espacios estructurales deberán clasificarse
correctamente.

- Masa sólida.
- Espacio transitable.
- Habitación.
- Pasadizo.
- Refugio.
- Espacio especial.
- Volumen reservado.

No permitas huecos estructurales indefinidos que puedan
generar vistas accidentales hacia el vacío.

Los espacios interiores sin función jugable se tratarán
como masa sólida mediante representaciones eficientes.

No generes geometría innecesaria dentro de los muros.

Conserva:

- Cámara volumétrica.
- Protección del plano cercano.
- Colisiones.
- Recuperación de posiciones válidas.
- Protección contra superficies blancas.
- Ocultación de habitaciones secretas.
- Carga sin exposición del vacío.
- Información acústica estructural.

Aplica estas garantías tanto en el mundo existente
como en todas las nuevas construcciones.

==================================================
5. CONSTRUCCIÓN DE SEIS NUEVOS SECTORES
==================================================

Construye seis sectores nuevos, adicionales a todos
los que ya existen.

No sustituyas sectores anteriores.

Cada nuevo sector debe ser considerablemente amplio,
completamente explorable y conectado al mundo.

Cada sector debe contener rutas principales, rutas
secundarias, secretos, espacios de combate, lugares
reconocibles y motivos para regresar.

--------------------------------------------------
SECTOR A — GALERÍAS DE LOS EXPLORADORES
--------------------------------------------------

Una antigua zona utilizada por expediciones humanas.

Incorpora:

- Campamentos abandonados.
- Restos de hogueras.
- Mochilas.
- Herramientas.
- Esqueletos de aventureros.
- Equipamiento deteriorado.
- Mensajes antiguos.
- Refugios improvisados.
- Puertas bloqueadas.
- Mapas incompletos.
- Marcas en las paredes.
- Cuerdas.
- Almacenes abandonados.

Los restos de aventureros deben tener diferentes poses,
ubicaciones y contextos ambientales.

Algunos murieron refugiándose.

Otros parecen haber intentado escapar.

Otros fueron sorprendidos durante una expedición.

Evita repetir exactamente la misma composición.

Prepara estos puntos para utilizar los nuevos modelos
de esqueletos, mochilas y equipamiento.

--------------------------------------------------
SECTOR B — AVENIDA DE LOS COLOSOS
--------------------------------------------------

Una región de arquitectura monumental.

Incorpora:

- Columnas gigantescas.
- Grandes avenidas.
- Escaleras monumentales.
- Estatuas deterioradas.
- Puentes elevados.
- Grandes desniveles.
- Corredores secundarios.
- Plazas de combate.
- Estructuras parcialmente derrumbadas.
- Restos de construcciones descomunales.

Prepara espacios adecuados para criaturas de grandes
dimensiones.

Introduce zonas donde diferentes rutas puedan cruzarse
y producir encuentros inesperados.

Debe transmitir que la arquitectura fue construida
para seres mucho mayores que los humanos.

--------------------------------------------------
SECTOR C — EL PASO DEL VERDUGO
--------------------------------------------------

Construye una intersección monumental que controle
el acceso a tres sectores especialmente peligrosos,
aprovechando las conexiones de la nueva expansión.

Aquí vivirá un enorme guerrero esqueleto que arrastra
una espada gigantesca.

Prepara:

- Recorrido de patrulla.
- Marcas de arrastre en el suelo.
- Restos de enfrentamientos.
- Cadáveres de aventureros.
- Columnas para ocultarse.
- Esquinas con visibilidad limitada.
- Rutas de retirada.
- Un acceso secreto alternativo con trampas.

El jugador podrá llegar incluso siendo principiante.

No bloquees artificialmente el acceso por nivel.

El peligro deberá descubrirse mediante el entorno,
las señales y posteriormente el sonido.

El jugador podrá escuchar la espada arrastrándose
antes de ver a la criatura.

El enemigo deberá tener capacidad futura para patrullar
y sorprender al jugador al doblar una esquina.

Reserva el modelo definitivo para la integración
con M13-B.

--------------------------------------------------
SECTOR D — LAS MURALLAS HUECAS
--------------------------------------------------

Una región caracterizada por enormes estructuras
aparentemente macizas.

Aprovecha el sistema de espacios interiores que
acabas de desarrollar.

Incorpora:

- Habitaciones dentro de los muros.
- Grietas transitables.
- Puertas disimuladas.
- Pasadizos.
- Cámaras antiguas.
- Refugios.
- Almacenes secretos.
- Atajos entre corredores.
- Trampas ambientales.
- Espacios preparados para muros destructibles.

Algunos muros podrán destruirse en futuras misiones
mediante herramientas, armas pesadas, habilidades
o ataques de determinadas criaturas.

Prepara su estructura, persistencia y conexiones sin
comprometer las colisiones.

Las habitaciones desconocidas permanecerán ocultas
en el mapa hasta su descubrimiento.

--------------------------------------------------
SECTOR E — EL DISTRITO SEPULTADO
--------------------------------------------------

Restos de una civilización que habitó el laberinto.

Incorpora:

- Viviendas abandonadas.
- Talleres.
- Patios interiores.
- Calles estrechas.
- Construcciones deterioradas.
- Escaleras.
- Puentes.
- Antiguos almacenes.
- Pozos.
- Habitaciones explorables.
- Edificaciones parcialmente derrumbadas.
- Espacios preparados para futuros habitantes.

Introduce arquitectura diferente a la de los corredores
tradicionales.

Algunas construcciones podrán tener varias plantas.

El jugador deberá preguntarse quién vivía allí,
qué ocurrió y por qué desaparecieron.

Prepara determinados edificios para que en el futuro
puedan habitar comerciantes, herreros, curanderos,
exploradores y otros supervivientes.

--------------------------------------------------
SECTOR F — EL UMBRAL DE LAS RAÍCES
--------------------------------------------------

Una región de transición hacia el segundo piso.

Introduce progresivamente:

- Humedad.
- Musgo.
- Raíces gigantescas.
- Vegetación diferente.
- Agua filtrándose por las paredes.
- Estructuras invadidas por la naturaleza.
- Hundimientos.
- Cavernas.
- Grandes aberturas verticales.
- Pequeñas cascadas.
- Hongos.
- Vegetación subterránea.
- Descenso físico hacia el siguiente piso.

El acceso al Bosque Hundido debe resultar memorable.

Quiero que el jugador perciba progresivamente que
está abandonando una región y entrando en un ecosistema
completamente diferente.

==================================================
6. CONSTRUCCIÓN VERTICAL DEL MUNDO
==================================================

Vamos a evolucionar desde un laberinto predominantemente
horizontal hacia un mundo organizado por pisos.

Conserva el mundo existente como primer piso.

Prepara la arquitectura para:

PISO 1 — LABERINTO ORIGINAL AMPLIADO

Arquitectura monumental, ruinas, corredores, secretos,
expediciones humanas y territorios peligrosos.

PISO 2 — BOSQUE HUNDIDO

Vegetación gigantesca, raíces, árboles subterráneos,
depredadores, fauna, ríos y humedad.

PISO 3 — CISTERNAS ABISALES

Ruinas inundadas, mecanismos antiguos, puentes,
agua profunda y criaturas acuáticas.

PISO 4 — GLACIAR HUECO

Cavernas congeladas, temperaturas extremas, tormentas
localizadas, estructuras de hielo y criaturas adaptadas.

PISO 5 — FUNDICIÓN OLVIDADA

Antiguas estructuras industriales, hornos, calor extremo,
lava, mecanismos y criaturas especiales.

PISO 6 — NECRÓPOLIS SUBTERRÁNEA

Tumbas monumentales, criptas, arquitectura funeraria,
oscuridad, secretos y criaturas desconocidas.

Los pisos deberán permitir:

- Descender.
- Regresar.
- Descubrir conexiones alternativas.
- Desbloquear atajos.
- Mantener el progreso individual.
- Conservar objetos y acontecimientos.
- Guardar criaturas persistentes.
- Registrar zonas exploradas.
- Mantener estados ambientales independientes.

Construye el acceso funcional al segundo piso y una
primera zona representativa y jugable del Bosque Hundido.

La expansión completa de los demás biomas se realizará
en misiones posteriores.

No presentes como terminados los pisos que solamente
tengan preparada su arquitectura.

==================================================
7. REFUGIOS Y SUPERVIVENCIA
==================================================

Los refugios serán fundamentales para el futuro
sistema de supervivencia realista.

Construye diferentes categorías:

- Escondites improvisados.
- Habitaciones protegidas.
- Campamentos antiguos.
- Refugios parcialmente destruidos.
- Refugios seguros.
- Cabañas de habitantes.
- Refugios secretos entre paredes.

Incorpora cuando corresponda:

- Camas improvisadas.
- Mantas.
- Mesas.
- Hogueras.
- Recipientes.
- Espacios de almacenamiento.
- Puertas.
- Cerraduras.
- Restos de provisiones.
- Herramientas.
- Materiales médicos.

En futuras misiones permitirán:

- Dormir.
- Comer.
- Beber.
- Curar heridas.
- Recuperarse de fracturas.
- Reparar equipamiento.
- Protegerse durante la noche.
- Guardar objetos.
- Cuidar animales heridos.
- Recuperar energía.

Prepara sus interacciones y puntos de conexión.

Distribúyelos de manera que encontrar uno durante
una expedición pueda resultar decisivo.

Considera que en el futuro un jugador podrá sufrir
una fractura de pierna, perder movilidad y verse
obligado a encontrar refugio antes de anochecer.

Diseña rutas que permitan afrontar estas situaciones.

Algunos refugios serán seguros.

Otros necesitarán reparaciones o podrían ser descubiertos
por criaturas cercanas.

==================================================
8. EXPLORACIÓN, HISTORIA Y MISTERIO
==================================================

Queremos que el jugador descubra historias mediante
el propio escenario.

No necesitamos cinematografías.

Utiliza:

- Rastros.
- Inscripciones.
- Objetos abandonados.
- Pinturas.
- Marcas de armas.
- Señales de expediciones.
- Puertas selladas.
- Restos de criaturas.
- Huellas.
- Cartas y documentos opcionales.
- Construcciones misteriosas.
- Símbolos recurrentes.

Introduce indicios de que antiguas expediciones
descubrieron algo en los pisos inferiores e intentaron
impedir que ascendiera.

Algunas señales aparentemente incorrectas podrían
haber sido colocadas deliberadamente para impedir
que otras personas encontraran determinados lugares.

No reveles completamente el misterio.

Cada descubrimiento debe generar nuevas preguntas.

Evita abusar de textos explicativos.

==================================================
9. ILUMINACIÓN Y CALIDAD AMBIENTAL
==================================================

Trabaja profundamente la ambientación de cada sector.

- Iluminación indirecta simulada.
- Variaciones de luz ambiental.
- Sombras de contacto.
- Niebla según profundidad.
- Polvo ambiental.
- Rayos de luz localizados.
- Humedad.
- Musgo.
- Grietas.
- Desgaste de materiales.
- Vegetación natural.
- Variaciones de suelo y paredes.
- Acumulaciones de tierra.
- Pequeños detalles ambientales.

Evita repeticiones evidentes de texturas.

Evita vegetación colocada en líneas artificiales.

No permitas objetos flotantes, superficies blancas,
huecos hacia el vacío ni estructuras sin soporte.

Trabaja la diferencia visual entre el día y la noche.

La noche deberá transmitir vulnerabilidad y peligro,
manteniendo suficiente legibilidad para jugar.

El farol deberá adquirir verdadera importancia en
los espacios oscuros.

Conserva las mejoras de cámara realizadas durante
la fase crítica.

==================================================
10. PREPARACIÓN PARA EL ECOSISTEMA VIVO
==================================================

Prepara los sectores para la próxima misión EXP-02.

Incluye:

- Rutas de patrulla conectadas.
- Territorios de criaturas.
- Zonas de caza.
- Lugares de descanso.
- Guaridas.
- Puntos de agua.
- Rutas de huida.
- Posiciones de emboscada.
- Espacios para encuentros entre criaturas.
- Recorridos para minotauros aventureros.
- Zonas de aparición nocturna.
- Lugares de alimentación.
- Refugios naturales para animales.

Prepara situaciones en las que una criatura pueda
estar enfrentándose a otra antes de que llegue el jugador.

En futuras misiones será posible salvar animales
heridos y descubrir mecánicas ocultas de domesticación.

Los minotauros serán una raza presente en diferentes
biomas, capaces de recorrer sectores, cazar, adquirir
experiencia y mejorar su equipamiento.

Contempla su tamaño y sus necesidades de navegación.

No conviertas el mundo en una sucesión de enemigos
estáticos esperando al jugador.

==================================================
11. PREPARACIÓN DEL SISTEMA ACÚSTICO
==================================================

Amplía la infraestructura acústica desarrollada
durante EXP-01.

Prepara los espacios para distinguir:

- Piedra.
- Metal.
- Madera.
- Tierra.
- Agua.
- Vegetación.
- Hielo.
- Cavernas.
- Habitaciones cerradas.
- Pasillos largos.
- Grandes espacios abiertos.

Registra las propiedades necesarias para calcular:

- Distancia acústica.
- Grosor de paredes.
- Apertura de puertas.
- Propagación por corredores.
- Atenuación.
- Reverberación.
- Obstáculos.
- Conexiones entre habitaciones.

En EXP-03 queremos que el jugador pueda localizar
criaturas utilizando el oído.

Una criatura detrás de una pared no deberá escucharse
igual que una criatura situada en un corredor abierto.

Queremos escuchar pasos acercándose, armas arrastrándose,
respiraciones y enfrentamientos lejanos.

Deja preparada la arquitectura para conseguirlo.

==================================================
12. MAPA Y DESCUBRIMIENTO
==================================================

Actualiza el mapa y minimapa para representar correctamente
los nuevos sectores.

Mantén ocultas las zonas desconocidas.

Diferencia entre:

- Caminos explorados.
- Caminos descubiertos parcialmente.
- Refugios.
- Entradas.
- Salidas.
- Escaleras.
- Atajos.
- Puertas importantes.
- Puntos de interés.
- Habitaciones secretas descubiertas.
- Cabañas.
- Conexiones entre pisos.

Los secretos no deben revelarse antes de encontrarlos.

Permite registrar marcadores personales.

Prepara la selección de diferentes pisos en el mapa.

No muestres automáticamente a todos los enemigos cercanos.

Queremos que determinadas criaturas puedan sorprender
al jugador y que el sonido sea una herramienta fundamental
para detectarlas.

==================================================
13. RENDIMIENTO Y OPTIMIZACIÓN
==================================================

La ampliación será considerable.

Implementa carga progresiva por regiones y sectores.

No mantengas todo el mundo renderizado simultáneamente.

Utiliza cuando corresponda:

- Agrupación de geometrías.
- Instancias.
- Niveles de detalle.
- Materiales compartidos.
- Ocultación de estructuras.
- Gestión de memoria.
- Colisiones simplificadas.
- Carga anticipada de zonas cercanas.
- Descarga segura de sectores alejados.
- Reutilización de recursos.
- Reducción de llamadas de dibujo.

Conserva la información persistente de los sectores
aunque sus recursos visuales estén descargados.

Evita:

- Tirones al entrar en una región.
- Aparición repentina de objetos cercanos.
- Desaparición visible de paredes.
- Cargas innecesarias de modelos.
- Crecimiento continuo de memoria.
- Descarga de elementos todavía visibles.

Mide el rendimiento antes y después.

Mantén especial atención a los dispositivos móviles.

Objetivos orientativos:

- 60 FPS en dispositivos capaces.
- 30 FPS estables en dispositivos compatibles modestos.

No sacrifiques indiscriminadamente la calidad visual.

No declares resultados de móvil físico si las pruebas
se realizaron únicamente mediante emulación.

==================================================
14. ORDEN DE EJECUCIÓN
==================================================

Organiza esta misión internamente por etapas.

EXP-01B.1
Integración de espacios interiores en la Región 1
y conservación de partidas.

EXP-01B.2
Arquitectura ampliada, dimensiones y estructura vertical.

EXP-01B.3
Galerías de los Exploradores y Avenida de los Colosos.

EXP-01B.4
Paso del Verdugo y Murallas Huecas.

EXP-01B.5
Distrito Sepultado y Umbral de las Raíces.

EXP-01B.6
Entrada y primera zona jugable del Bosque Hundido.

EXP-01B.7
Refugios, secretos y narrativa ambiental.

EXP-01B.8
Mapa, navegación y preparación del ecosistema.

EXP-01B.9
Optimización, pruebas e integración final.

Realiza commits independientes por cada conjunto
funcional terminado.

Continúa autónomamente entre las distintas etapas.

No te detengas a solicitar autorización para avanzar.

Publica en producción las entregas funcionales,
comprobadas y compatibles con los cambios existentes.

==================================================
15. PRUEBAS Y ENTREGA
==================================================

Comprueba personalmente:

- Los seis sectores nuevos.
- Todas sus conexiones.
- Accesibilidad.
- Rutas alternativas.
- Habitaciones secretas.
- Refugios.
- Compatibilidad con partidas antiguas.
- Cámara.
- Colisiones.
- Entrada y regreso del segundo piso.
- Actualización del mapa.
- Consumo de memoria.
- Rendimiento durante exploraciones prolongadas.
- Compatibilidad con los modelos y sistemas existentes.

Repite las pruebas de cámara de la fase crítica
sobre las nuevas estructuras.

Entrega:

1. Versión funcional publicada en producción.
2. Enlace directo al dominio principal.
3. Capturas reales de cada sector.
4. Mapa general actualizado.
5. Comparación de superficie explorable anterior
   y superficie nueva.
6. Número de sectores anteriores y actuales.
7. Número de habitaciones ocultas y refugios.
8. Dimensiones de los nuevos espacios.
9. Mediciones de rendimiento.
10. Arquitectura preparada para EXP-02 y EXP-03.
11. Documentación técnica.
12. Listado de posibles conflictos con M13-B.
13. Commit y versión activos en producción.
14. Relación exacta de aspectos pendientes.
15. Indicaciones para encontrar y probar las nuevas zonas.

==================================================
DIRECTIVA FINAL
==================================================

No reduzcas esta misión a una ampliación superficial.

Quiero seis sectores completos, diferenciados,
visualmente trabajados y realmente explorables.

No quiero simples habitaciones rectangulares conectadas
mediante corredores repetitivos.

Quiero arquitectura, profundidad, verticalidad,
ambientación, secretos y personalidad.

El jugador debe sentir que se encuentra dentro de un
mundo gigantesco que todavía no comprende completamente.

Queremos que perderse, descubrir un refugio, encontrar
una entrada secreta o contemplar una estructura monumental
sean experiencias memorables.

Trabaja con autonomía y profundidad.

Revisa tus propios resultados, identifica defectos,
corrígelos y vuelve a comprobarlos.

No declares terminadas funcionalidades simuladas,
incompletas o únicamente documentadas.

Cuando esté terminado, integra el trabajo compatible
del otro desarrollador y publica el resultado funcional
en producción.

Ya tienes autorización permanente para hacerlo.

El objetivo es acercarnos progresivamente a un videojuego
comercial de alta calidad.
