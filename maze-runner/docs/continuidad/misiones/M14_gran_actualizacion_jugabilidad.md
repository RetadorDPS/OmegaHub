Recibida: 2026-12-21 UTC (dos mensajes consecutivos)

# M14 — Gran actualización de jugabilidad, animaciones, combate, equipamiento, cámara, efectos e integración definitiva de modelos

> Texto literal del propietario, sin editar. La segunda parte llegó mientras se trabajaba en la primera.

```text
MISIÓN M14 — GRAN ACTUALIZACIÓN DE JUGABILIDAD,
ANIMACIONES, COMBATE, EQUIPAMIENTO, CÁMARA,
EFECTOS E INTEGRACIÓN DEFINITIVA DE MODELOS

Esta es una de las misiones más importantes desde que
comenzamos el desarrollo de Laberinto.

Quiero que trabajes con el máximo esfuerzo técnico,
artístico y creativo que puedas aplicar.

Tenemos suficiente contenido, territorio y modelos para
comenzar a disfrutar realmente del videojuego.

Nuestra prioridad ahora es conseguir que jugar resulte
divertido, satisfactorio, emocionante e inmersivo.

Necesito poder entrar al videojuego y pasar horas
explorando, descubriendo lugares, consiguiendo objetos,
combatiendo criaturas y mejorando mi personaje.

Tenemos que superar definitivamente la sensación
de estar jugando un prototipo.

==================================================
0. CONTINUIDAD Y ESTADO REAL DEL PROYECTO
==================================================

Repositorio:

RetadorDPS/OmegaHub

Directorio:
maze-runner/

Antes de modificar cualquier archivo, revisa el estado
más reciente del proyecto y la versión de producción.

Otro Claude ha terminado EXP-01B e integrado los avances
anteriores de M13-B.

La última versión conocida de producción es:

Commit d043f19
Service Worker f7c7-exp01b-8

Comprueba si existen versiones posteriores.

No continúes desde una rama antigua que pueda eliminar
la expansión territorial.

Integra y conserva todos los avances compatibles.

Actualmente tenemos aproximadamente:

- 20 sectores.
- 519.539 m² de superficie transitable.
- Nuevas regiones.
- Escaleras.
- Balcones.
- Construcciones de varias plantas.
- Habitaciones ocultas.
- Refugios.
- El Bosque Hundido.
- 65 modelos tridimensionales de Tripo.

Revisa:

docs/m13/README.md
docs/m13b/README.md
docs/exp01b/README.md
models/tripo02/catalogo.json

Estudia también las capturas, herramientas de prueba
y documentación de continuidad.

No reconstruyas desde cero lo que ya funciona.

==================================================
1. DIRECTIVA PERMANENTE DE PRODUCCIÓN
==================================================

Queda autorizada la publicación directa en producción
de todas las actualizaciones funcionales del videojuego.

Nuestro dominio principal es:

https://maze-runner-laberinto.vercel.app

Producción es nuestro entorno de pruebas.

No necesitas solicitar autorización adicional para
publicar esta misión.

Antes de cada despliegue:

- Comprueba la última versión activa.
- Incorpora las mejoras compatibles del otro desarrollador.
- Conserva las partidas existentes.
- Ejecuta las pruebas de regresión.
- Actualiza el Service Worker.
- Evita conflictos de versiones.
- Conserva una versión recuperable.

Después de publicar, verifica personalmente que el
dominio principal sirve los archivos nuevos.

No publiques una versión incompleta que elimine
funcionalidades existentes.

No gastes créditos de Tripo ni contrates servicios.

==================================================
2. NUEVA DEFINICIÓN DEL PRIMER PISO
==================================================

IMPORTANTE: todo el mundo que tenemos construido
actualmente pertenece al PRIMER PISO del gran laberinto.

Esto incluye:

- El Área.
- Las regiones existentes.
- Los sectores originales.
- Los seis nuevos sectores.
- Las construcciones elevadas.
- Los subterráneos.
- Los refugios.
- Las galerías.
- El Bosque Hundido.
- Las habitaciones de varias plantas.

Que una construcción tenga dos, tres o más plantas
no significa que el jugador haya cambiado de piso
dentro de la progresión general del laberinto.

Diferencia entre:

- Piso general del laberinto.
- Región.
- Sector.
- Bioma.
- Nivel arquitectónico.
- Altura física.
- Subsuelo.
- Habitación.

Conserva los identificadores internos necesarios para
evitar romper la generación y las partidas guardadas.

Adapta la presentación y progresión a esta nueva visión.

Los verdaderos pisos posteriores serán expansiones
futuras de una magnitud considerable.

El jugador nunca debe poder salir accidentalmente de
los límites del laberinto utilizando escaleras, parkour,
saltos, balcones o errores de cámara.

Los edificios elevados deberán estar contenidos dentro
de la arquitectura monumental del laberinto.

==================================================
3. PRIORIDAD ABSOLUTA: EXPERIENCIA DE MOVIMIENTO
==================================================

Actualmente numerosas animaciones resultan artificiales,
especialmente al subir escaleras, trepar muros,
utilizar arcos y manejar lanzas.

Necesitamos una revisión profunda del movimiento.

Estudia el sistema actual de esqueletos, articulaciones,
animaciones, colisiones y desplazamiento.

Construye una locomoción convincente que contemple:

- Respiración en reposo.
- Cambios naturales de postura.
- Inicio de movimiento.
- Caminar.
- Trotar.
- Correr.
- Acelerar.
- Frenar.
- Girar lentamente.
- Girar rápidamente.
- Retroceder.
- Desplazamiento lateral.
- Cambios de dirección.
- Agacharse.
- Caminar agachado.
- Saltar.
- Aterrizar.
- Recuperar el equilibrio.
- Esquivar.
- Rodar cuando corresponda.
- Caer desde diferentes alturas.

Evita:

- Personajes patinando.
- Pies que se deslizan por el terreno.
- Giros instantáneos del cuerpo completo.
- Brazos rígidos.
- Rodillas invertidas.
- Pies atravesando superficies.
- Cambios bruscos de animación.
- Movimientos sin transferencia de peso.

Sincroniza la velocidad del desplazamiento con
la longitud y frecuencia de las zancadas.

Implementa mezclas progresivas entre animaciones.

Utiliza cinemática inversa cuando sea necesario.

El cuerpo debe reaccionar a la orientación,
la velocidad, la pendiente y el equipamiento.

==================================================
4. RECONSTRUCCIÓN DE LA SUBIDA DE ESCALERAS
==================================================

Esta sección requiere atención especial.

El movimiento actual al subir escaleras es muy deficiente.

No quiero que el personaje ascienda como si estuviera
flotando sobre una pendiente invisible.

Implementa una subida y bajada de escaleras convincente.

El sistema debe:

- Detectar la posición real de los peldaños.
- Anticipar el siguiente escalón.
- Elevar correctamente el pie.
- Flexionar la rodilla.
- Apoyar la planta del pie.
- Transferir el peso corporal.
- Elevar la cadera.
- Alternar ambos pies.
- Adaptar la inclinación del torso.
- Mantener el equilibrio.

Al bajar:

- Adelantar el pie hacia el escalón inferior.
- Flexionar la pierna de apoyo.
- Descender el centro de gravedad.
- Amortiguar el contacto.
- Mantener movimientos naturales de brazos.

Diferencia entre escaleras normales, monumentales,
irregulares, estrechas y deterioradas.

Ajusta los peldaños que sean físicamente incompatibles
con las dimensiones del personaje.

Revisa especialmente el sistema de src/vertical.js.

Existen peldaños de aproximadamente 0,4 unidades,
considerablemente altos para una escalera convencional.

Cuando sea necesario, corrige la geometría y añade
peldaños intermedios sin romper las conexiones.

La cámara debe ascender suavemente, sin reproducir
cada pequeño salto vertical de los pies.

Prueba la subida y bajada:

- Caminando.
- Corriendo cuando sea posible.
- Con espada.
- Con arco.
- Con lanza.
- Con escudo.
- Con mochila.
- Con armadura pesada.

==================================================
5. PARKOUR Y ESCALADA REALISTAS
==================================================

Reconstruye profundamente el sistema de trepar.

No acepto que el personaje simplemente se eleve
verticalmente mediante una interpolación mientras
mantiene una postura estática.

Cada acción debe tener una secuencia corporal coherente.

MUROS BAJOS:

- Aproximación.
- Apoyo de una mano.
- Impulso de piernas.
- Paso de la primera pierna.
- Transferencia de peso.
- Aterrizaje.

MUROS MEDIOS:

- Salto.
- Alcance del borde.
- Agarre con ambas manos.
- Suspensión.
- Apoyo de pies contra el muro.
- Elevación del torso.
- Apoyo de una rodilla.
- Incorporación completa.

MUROS ALTOS ESCALABLES:

- Detección de puntos de agarre.
- Alternancia de manos.
- Apoyo de pies.
- Distribución del peso.
- Consumo progresivo de resistencia.
- Posibilidad de detenerse.
- Posibilidad de descender.
- Riesgo de caída.

ESCALERAS VERTICALES:

- Agarre individual de peldaños.
- Alternancia coordinada de brazos y piernas.
- Contacto real de manos y pies.
- Entrada y salida correctamente animadas.

PASADIZOS:

- Agacharse.
- Pasar lateralmente.
- Arrastrarse cuando corresponda.
- Apartar el cuerpo de obstáculos.
- Adaptar la mochila y las armas.

Utiliza puntos de contacto reales, detección de bordes,
comprobaciones de espacio libre, cinemática inversa
y adaptación de la animación al escenario.

Las armas deberán guardarse automáticamente cuando
la acción requiera ambas manos.

El jugador no podrá escalar cualquier muro simplemente
porque exista una superficie vertical.

Diferencia claramente las superficies escalables.

No permitas alcanzar el exterior del laberinto.

==================================================
6. REDISEÑO PROFUNDO DE LA CÁMARA
==================================================

La cámara actual no resulta suficientemente cómoda
ni inmersiva.

Quiero una experiencia profesional en tercera persona.

Revisa el comportamiento completo de la cámara durante:

- Exploración.
- Caminata.
- Carrera.
- Combate.
- Apuntado.
- Escalada.
- Escaleras.
- Pasillos estrechos.
- Espacios pequeños.
- Grandes avenidas.
- Habitaciones.
- Interacción con objetos.

Implementa una cámara dinámica que se adapte al espacio
y a las acciones del personaje.

EXPLORACIÓN:

- Personaje ligeramente desplazado cuando convenga.
- Distancia suficiente para apreciar el entorno.
- Buena visibilidad hacia delante.
- Rotación libre mediante gestos.
- Seguimiento suave.
- Conservación de la sensación de inmensidad.

COMBATE:

- Mejor encuadre del personaje y sus adversarios.
- Seguimiento configurable del objetivo.
- Posibilidad de cambiar de objetivo.
- Evitar perder de vista amenazas cercanas.
- Sin giros automáticos agresivos.

APUNTADO CON ARCO:

- Cámara sobre el hombro.
- Acercamiento progresivo.
- Visibilidad limpia de la retícula.
- Alineación entre personaje, arco y trayectoria.
- Cambio de hombro cuando resulte útil.

PASILLOS ESTRECHOS:

- Reducción progresiva de distancia.
- Ajuste del punto de seguimiento.
- Protección contra paredes.
- Encuadre que permita seguir viendo el camino.

ESCALADA:

- Mostrar correctamente el borde.
- Permitir observar el siguiente apoyo.
- Evitar introducir la cámara dentro del muro.
- Recuperar suavemente la vista al terminar.

Conserva las garantías volumétricas de src/camvol.js.

No permitas:

- Atravesar paredes.
- Ver habitaciones ocultas.
- Observar el vacío exterior.
- Transparentar muros enteros.
- Introducirse en el cuerpo del personaje.
- Vibraciones.
- Zoom brusco.
- Pérdida constante del encuadre.

Añade configuración accesible desde Ajustes:

- Distancia de cámara.
- Sensibilidad horizontal.
- Sensibilidad vertical.
- Campo de visión.
- Altura.
- Hombro.
- Intensidad de seguimiento.
- Intensidad de vibración.
- Inversión de ejes.
- Restaurar valores predeterminados.

Guarda las preferencias del jugador.

Prueba varias configuraciones antes de seleccionar
la configuración predeterminada definitiva.

==================================================
7. INTEGRACIÓN EFECTIVA DE LOS 65 MODELOS
==================================================

Actualmente disponemos de 65 modelos de Tripo.

Según el último informe:

- 8 clasificados como activos.
- 55 preparados pero desactivados.
- 2 variantes sin textura reservadas.

El laboratorio de modelos es útil, pero necesitamos
que los recursos aparezcan dentro de la partida real.

Revisa individualmente los 65 modelos.

Para cada modelo define:

- Nombre.
- Identificador estable.
- Categoría.
- Procedencia.
- Nivel o dificultad.
- Sector.
- Bioma.
- Función.
- Forma de obtención.
- Animaciones.
- Comportamiento.
- Coste gráfico.
- Estado de integración.

Integra todos los modelos aprovechables y con permisos
de uso adecuados.

No actives indiscriminadamente todas las criaturas
en el mismo lugar.

Los modelos reservados para biomas futuros podrán
permanecer preparados y documentados.

Los modelos que correspondan a zonas existentes deberán
tener presencia real dentro del juego.

Las armas deben poder conseguirse.

Las armaduras deben poder equiparse.

Los personajes deben aparecer en sus lugares asignados.

Las criaturas deben moverse, combatir y reaccionar.

Los objetos deben poder utilizarse.

No consideres integrado un modelo porque se pueda
observar únicamente en laboratorio.html.

Conserva el laboratorio como herramienta de desarrollo.

==================================================
8. ELIMINACIÓN DE PROTAGONISTAS OBSOLETOS
==================================================

Los personajes principales actuales son Mateo e Iria.

En algunas capturas siguen apareciendo los protagonistas
antiguos que ya no queremos utilizar.

Investiga todas las rutas que provocan esto.

Revisa especialmente:

- src/tripo01.js
- Selector de personajes.
- Carga inicial.
- Partidas antiguas.
- Recuperación ante errores.
- Herramientas de captura.
- Restauración de partidas.
- Equipamiento de armaduras.

Retira los personajes antiguos de la presentación
normal del protagonista.

No quiero seleccionar a Mateo y observar durante varios
segundos a otro personaje mientras carga.

Prepara versiones ligeras de Mateo e Iria para utilizar
durante la carga o ante errores.

Implementa una transición de aparición elegante.

Migra las partidas antiguas conservando su progreso,
identidad compatible, objetos, estadísticas y posición.

Verifica que todas las capturas y pruebas normales
utilicen los personajes actuales.

==================================================
9. RECONSTRUCCIÓN DE LAS LANZAS
==================================================

Las lanzas actuales resultan demasiado toscas,
desproporcionadas y poco naturales para el personaje.

Revisa cada una individualmente.

Ajusta:

- Longitud total.
- Grosor del asta.
- Tamaño de la punta.
- Centro de masa visual.
- Distancia entre manos.
- Posición de agarre.
- Orientación.
- Posición en reposo.
- Posición durante la carrera.
- Posición durante el combate.
- Ubicación cuando está guardada.

Las lanzas deberán conservar su identidad visual,
pero resultar físicamente manejables.

Evita utilizar una escala uniforme para resolver
todos los problemas.

Cuando sea necesario modifica la geometría del asta,
la punta o las proporciones de forma independiente.

Implementa:

- Guardia.
- Estocadas rápidas.
- Estocadas profundas.
- Ataques de barrido.
- Retroceso.
- Recuperación.
- Desplazamiento mientras apunta.
- Adaptación a espacios estrechos.

El movimiento de la segunda mano debe acompañar
el desplazamiento del arma.

No permitas que las manos se separen del asta,
que atraviesen la geometría o que la lanza atraviese
constantemente el cuerpo.

==================================================
10. RECONSTRUCCIÓN COMPLETA DEL ARCO
==================================================

El agarre y las acciones del arco requieren una
revisión especialmente profunda.

Queremos un movimiento anatómicamente convincente.

Secuencia completa:

1. Sacar el arco.
2. Adoptar la postura inicial.
3. Alcanzar el carcaj.
4. Extraer una flecha.
5. Colocar la flecha.
6. Encajarla en la cuerda.
7. Elevar el arco.
8. Extender el brazo delantero.
9. Tensar la cuerda.
10. Llevar la mano hacia el rostro.
11. Apuntar.
12. Liberar.
13. Mantener el seguimiento del disparo.
14. Recuperar la postura.

La cuerda debe deformarse durante el tensado.

La flecha deberá permanecer correctamente apoyada.

El arco debe estar sujeto por la empuñadura.

Los dedos, manos, muñecas, codos y hombros deberán
guardar una posición coherente.

La flecha debe salir desde su posición física real
y seguir una trayectoria compatible con el apuntado.

Comprueba la intersección con obstáculos entre
el arco y el objetivo.

No permitas disparar a través de paredes porque
la cámara tenga visibilidad.

Prueba el disparo:

- De pie.
- Agachado.
- En movimiento.
- A diferentes alturas.
- Desde balcones.
- Desde escaleras.
- Con mochila.
- Con armadura.

==================================================
11. ESPADAS, HACHAS, ESCUDOS Y BASTONES
==================================================

Revisa todos los agarres individualmente.

Las manos deben coincidir con las empuñaduras.

Los personajes no pueden sujetar una espada por la hoja
ni un hacha por mitad de la cabeza metálica.

Implementa diferentes estilos de movimiento según
el peso y características del arma.

ESPADAS:

- Cortes horizontales.
- Cortes diagonales.
- Estocadas.
- Ataques encadenados.
- Bloqueos.
- Recuperación.

HACHAS:

- Preparación del golpe.
- Movimiento con inercia.
- Descarga del peso.
- Golpes descendentes.
- Recuperación proporcional.

ESCUDOS:

- Guardia frontal.
- Protección lateral.
- Reacción al impacto.
- Posición durante desplazamiento.

BASTONES:

- Agarre adecuado.
- Movimiento de apoyo.
- Posturas de combate.
- Preparación para habilidades especiales.

Prepara compatibilidad con armas dobles cuando
las características físicas lo permitan.

Cada arma debe sentirse diferente al utilizarla.

==================================================
12. EQUIPAMIENTO CORPORAL Y SUJECIONES
==================================================

Revisa profundamente las combinaciones entre:

- Armas.
- Armaduras.
- Mochila.
- Escudo.
- Carcaj.
- Flechas.
- Farol.
- Herramientas.

Implementa puntos de sujeción específicos para:

- Manos.
- Cintura.
- Cadera.
- Espalda.
- Hombros.
- Laterales de mochila.
- Exterior de mochila.

Al cambiar el equipamiento se deberá recalcular
la disposición visual.

Si el personaje equipa una mochila, la espada debe
adaptarse a ella.

El farol deberá mantener una posición natural,
con oscilación moderada durante el desplazamiento.

Los accesorios no deben quedar flotando.

Revisa el comportamiento al correr, saltar,
agacharse, esquivar y trepar.

==================================================
13. ARMADURAS Y PERSONALIZACIÓN MODULAR
==================================================

Completa la integración de nuestras armaduras.

Queremos utilizar las piezas individualmente:

- Casco.
- Hombreras.
- Peto.
- Espalda.
- Brazales.
- Guantes.
- Cinturón.
- Musleras.
- Rodilleras.
- Grebas.
- Botas.

Adapta las piezas a Mateo e Iria.

Permite:

- Equipar conjuntos completos.
- Combinar diferentes armaduras.
- Retirar el casco.
- Cambiar las botas.
- Sustituir piezas individuales.
- Mantener correctamente las animaciones.

Trabaja sobre copias derivadas de los modelos.

Corrige pesos de articulación, geometría y deformaciones.

Evita ocultar partes visibles del cuerpo.

Cuando un modelo no admita separación automática,
realiza una adaptación específica o documenta exactamente
qué trabajo adicional requiere.

No sustituyas armaduras detalladas por bloques
geométricos genéricos.

==================================================
14. SUSTITUCIÓN DE ENEMIGOS PROVISIONALES
==================================================

Tenemos suficientes modelos para comenzar a retirar
las criaturas provisionales.

Prioriza:

- Esqueleto común.
- Esqueleto pesado.
- Esqueleto con arma de asta.
- Lobos.
- Segundo depredador.
- Licántropos.
- Minotauros.
- Minotauro veterano.
- Jabalíes.
- Ciervos.
- Aves.
- Criaturas del bosque.
- Guardianes.

Realiza la sustitución preservando los sistemas
de comportamiento y combate existentes.

No utilices una animación idéntica para todas las
familias de criaturas.

Cada una debe transmitir una personalidad corporal
diferente.

Los animales deberán mostrar conductas naturales.

Los minotauros deberán transmitir fuerza, inteligencia,
agilidad y experiencia de combate.

Los esqueletos deberán presentar movimientos coherentes
con sus articulaciones y equipamiento.

Evita criaturas que simplemente se deslicen sobre
el terreno o
Evita criaturas que simplemente se deslicen sobre
el terreno o que permanezcan rígidas mientras atacan.

==================================================
15. EL VERDUGO
==================================================

ATENCIÓN ESPECIAL A ESTE ENEMIGO.

Actualmente aparece una figura negra construida
provisionalmente mediante un cilindro, huesos
simplificados y una espada.

Esa representación no corresponde con la calidad
que buscamos.

Revisa src/verdugo.js y utiliza el punto de integración
verdugo.setModel().

Sustituye su aspecto provisional utilizando el modelo
de esqueleto pesado más adecuado de nuestro repertorio.

Adapta una espada gigantesca y visualmente impresionante.

Queremos un enemigo de aproximadamente 3,5 metros,
intimidante, reconocible y memorable.

Debe:

- Caminar con peso.
- Arrastrar la espada por el suelo.
- Mover los hombros y la cabeza.
- Detenerse para escuchar.
- Levantar lentamente el arma.
- Preparar ataques devastadores.
- Descargar golpes con inercia.
- Recuperarse después de atacar.

La punta de la espada deberá mantener contacto
con el suelo durante el arrastre.

Añade chispas ocasionales y pequeñas partículas
cuando corresponda al material.

Conserva el sonido de arrastre y sincronízalo
con el movimiento real.

Debe ser posible reconocer su presencia antes
de verlo.

Mantén oportunidades claras de esquiva y señales
previas a sus ataques más peligrosos.

Elimina su representación provisional de la experiencia
normal cuando el nuevo cuerpo esté funcionando.

==================================================
16. COMBATE SATISFACTORIO Y DIVERTIDO
==================================================

Queremos empezar a disfrutar verdaderamente del combate.

Revisa:

- Respuesta al pulsar.
- Tiempo de preparación.
- Momento de contacto.
- Alcance real.
- Recuperación.
- Cancelaciones permitidas.
- Bloqueos.
- Esquivas.
- Reacciones de los enemigos.
- Consumo de resistencia.
- Cambio de objetivo.

El daño deberá coincidir con el momento real del impacto.

Evita aplicar daño antes de que el arma llegue al enemigo.

Utiliza comprobaciones de trayectoria entre fotogramas
para evitar perder impactos rápidos.

No permitas golpear a través de paredes.

Añade reacciones físicas proporcionadas al golpe.

Una criatura pequeña puede retroceder ante un ataque
pesado.

Una criatura gigantesca no debería salir despedida
por una espada ligera.

Diferencia visual y mecánicamente:

- Ataque ligero.
- Ataque pesado.
- Ataque cargado.
- Golpe crítico.
- Bloqueo.
- Bloqueo perfecto.
- Esquiva.
- Interrupción.
- Desequilibrio.

Construye un combate fluido, legible y satisfactorio.

==================================================
17. EFECTOS VISUALES DE ALTA CALIDAD
==================================================

Quiero una mejora considerable en la calidad de
los efectos durante el combate y la exploración.

Implementa efectos dependientes del contexto.

METAL CONTRA METAL:

- Chispas.
- Destellos breves.
- Vibración visual moderada.
- Sonido sincronizado.

METAL CONTRA PIEDRA:

- Polvo.
- Fragmentos pequeños.
- Chispas según el material.
- Marcas temporales de impacto.

METAL CONTRA MADERA:

- Astillas.
- Partículas.
- Marcas superficiales.

MOVIMIENTO:

- Polvo bajo los pies.
- Salpicaduras al atravesar agua.
- Huellas cuando corresponda.
- Movimiento de hojas.
- Reacción de elementos textiles.

ARMAS ESPECIALES:

- Estelas.
- Energía.
- Fuego.
- Hielo.
- Electricidad.
- Partículas particulares.

Los efectos especiales deben respetar la naturaleza
de cada arma.

No conviertas todas las armas normales en objetos
mágicos luminosos.

Controla la intensidad, duración y cantidad
de partículas.

Los efectos deben permitir seguir viendo al enemigo.

Evita ocultar errores de animación mediante destellos.

==================================================
18. BOTÍN Y MOTIVACIÓN PARA EXPLORAR
==================================================

Necesito poder entrar al juego y encontrar razones
reales para explorar.

Distribuye el equipamiento disponible dentro del mundo.

Incorpora:

- Armas en cofres.
- Armaduras en habitaciones ocultas.
- Piezas individuales.
- Equipamiento abandonado.
- Recompensas de enemigos.
- Objetos excepcionales.
- Recursos útiles.
- Tesoros de guardianes.
- Equipamiento de aventureros fallecidos.

Distribuye los objetos según:

- Peligro del sector.
- Rareza.
- Dificultad del encuentro.
- Profundidad de exploración.
- Complejidad del secreto.

No entregues automáticamente todo el equipamiento
al comenzar una partida.

No dejes todas las armas interesantes disponibles
únicamente en herramientas de desarrollo.

Quiero poder encontrar una espada espectacular,
equiparla inmediatamente y apreciar el cambio
tanto visual como jugablemente.

Añade motivos para volver a lugares anteriormente
inaccesibles.

Conserva el misterio sobre la ubicación de los
objetos excepcionales.

Evita duplicaciones de recompensas únicas al guardar,
cargar o cambiar de sector.

==================================================
19. INVENTARIO TRIDIMENSIONAL DEFINITIVO
==================================================

Completa todos los requisitos pendientes de M13-B
relacionados con el inventario.

El inventario debe permitir observar al personaje
real equipado.

Incluye:

- Visor tridimensional.
- Rotación de 360 grados.
- Acercamiento mediante gestos.
- Iluminación de calidad.
- Animaciones de reposo.
- Ranuras individuales.
- Comparación de estadísticas.
- Previsualización de equipamiento.
- Inspección tridimensional de objetos.
- Actualización inmediata del personaje.

Todas las miniaturas deben representar el objeto real.

Si tenemos cinco espadas diferentes, quiero ver
cinco diseños diferentes.

Si selecciono unas botas, quiero ver esas botas.

Si selecciono un casco, quiero ver ese casco.

Genera miniaturas a partir de los modelos originales
o de sus piezas derivadas.

No utilices emojis ni representaciones genéricas
para objetos que ya disponen de modelo.

Revisa la referencia de inventario proporcionada
anteriormente.

Construye una identidad visual original y coherente
con el universo de Laberinto.

Comprueba que lo equipado dentro del inventario
coincida con lo que se observa al regresar a la partida.

==================================================
20. PRESENTACIÓN DEL DESCUBRIMIENTO DE OBJETOS
==================================================

Quiero que encontrar algo valioso produzca emoción.

Cuando el jugador descubra por primera vez un objeto
importante, permite una presentación breve con:

- Modelo tridimensional.
- Rotación suave.
- Iluminación.
- Nombre.
- Rareza.
- Características principales.
- Descripción.
- Sonido especial.
- Partículas moderadas.
- Posibilidad de equiparlo.

No interrumpas constantemente la partida con objetos
comunes.

Permite cerrar rápidamente cualquier presentación.

No bloquees los controles mientras el jugador esté
siendo atacado.

==================================================
21. CONTROLES Y RESPUESTA TÁCTIL
==================================================

Revisa la comodidad del videojuego en teléfonos móviles.

Queremos acciones rápidas, claras y accesibles.

- Joystick progresivo.
- Ataque principal.
- Defensa.
- Esquiva.
- Acción contextual.
- Habilidades configurables.
- Acceso rápido al inventario.

Reduce la cantidad de botones simultáneos innecesarios.

Utiliza acciones contextuales para:

- Abrir puertas.
- Recoger objetos.
- Examinar paredes.
- Hablar.
- Trepar.
- Atravesar grietas.
- Descansar.
- Abrir cofres.

Prepara botones ilustrados y estilizados acordes con
la estética del videojuego.

Evita simples flechas, letras y símbolos genéricos.

Comprueba que los controles no interfieran con la cámara,
el apuntado o los gestos de desplazamiento.

==================================================
22. PREPARACIÓN PARA SUPERVIVENCIA REALISTA
==================================================

Conserva y completa las animaciones previstas para:

- Cojera.
- Brazo lesionado.
- Agotamiento.
- Respiración acelerada.
- Exceso de peso.
- Utilización de vendas.
- Alimentación.
- Descanso.
- Dormir.
- Utilización de botiquines.
- Ayuda a animales heridos.

Las futuras estadísticas de fuerza, resistencia,
peso y lesiones deberán poder modificar los movimientos.

Prepara las conexiones necesarias sin duplicar la lógica
que se desarrollará en EXP-04.

==================================================
23. OPTIMIZACIÓN GRÁFICA
==================================================

Todo este trabajo debe mantener una experiencia fluida.

Implementa:

- Niveles de detalle.
- Variantes ligeras de personajes.
- Simplificación de modelos pesados.
- Texturas optimizadas.
- Caché de miniaturas.
- Reutilización de materiales.
- Reutilización de efectos.
- Descarga de recursos innecesarios.
- Animaciones simplificadas a distancia.
- Carga progresiva.
- Presupuesto de partículas.
- Gestión de memoria.

No cargues los 65 modelos simultáneamente al comenzar.

No crees una escena tridimensional independiente para
cada miniatura del inventario.

Mide especialmente:

- Tiempo de entrada a la partida.
- FPS.
- Tiempo de fotograma.
- Tirones al entrar a sectores.
- Combate con varias criaturas.
- Apertura del inventario.
- Cambios de armadura.
- Consumo de memoria.
- Tiempo de carga de modelos.

Objetivos:

60 FPS en dispositivos capaces.
30 FPS estables en dispositivos más modestos.

No declares resultados de móvil físico si únicamente
se ha probado mediante SwiftShader.

==================================================
24. PRUEBAS VISUALES OBLIGATORIAS
==================================================

Necesito evidencias reales tomadas desde la experiencia
normal del jugador.

No utilices únicamente capturas aéreas, cámaras libres,
laboratorios o escenas aisladas para demostrar que
las funcionalidades están terminadas.

Realiza grabaciones o secuencias de capturas de:

- Mateo caminando.
- Iria corriendo.
- Subida y bajada de escaleras.
- Escalada de un muro.
- Paso lateral.
- Salto y aterrizaje.
- Combate con espada.
- Combate con hacha.
- Combate con lanza.
- Disparo con arco.
- Defensa con escudo.
- Movimiento con mochila.
- Cambio de armadura.
- Apertura de un cofre.
- Obtención de un arma.
- Inventario tridimensional.
- Encuentro con un minotauro.
- Encuentro con un esqueleto.
- Nuevo aspecto del Verdugo.
- Combate contra varias criaturas.
- Exploración nocturna con farol.

Prueba todas las acciones relevantes con ambos protagonistas.

Incluye vistas frontales, laterales y posteriores para
verificar los agarres y los movimientos.

Inspecciona personalmente las evidencias generadas.

Si observas defectos, corrígelos antes de cerrar
la misión.

==================================================
25. ORGANIZACIÓN INTERNA DE LA MISIÓN
==================================================

Divide el trabajo en fases funcionales.

M14.1
Integración de versiones, auditoría y retirada de
protagonistas obsoletos.

M14.2
Locomoción, escaleras, saltos y escalada.

M14.3
Reconstrucción de la cámara.

M14.4
Agarres, arcos, lanzas, espadas, hachas y escudos.

M14.5
Equipamiento corporal y armaduras.

M14.6
Integración efectiva de criaturas y sustitución
del Verdugo provisional.

M14.7
Combate, animaciones de ataque e impactos.

M14.8
Efectos visuales y sonoros asociados.

M14.9
Distribución del botín y recompensas.

M14.10
Inventario tridimensional y presentación de objetos.

M14.11
Controles táctiles y comodidad de juego.

M14.12
Optimización, pruebas, correcciones y publicación.

Realiza commits independientes y recuperables.

Continúa autónomamente entre las fases.

No te detengas al terminar únicamente la primera
o la segunda.

Si una tarea concreta requiere investigación adicional,
documenta el bloqueo y continúa con las demás.

No utilices la extensión de esta misión como motivo
para reducir la profundidad del trabajo.

==================================================
26. ENTREGA FINAL
==================================================

Entrega:

1. Videojuego actualizado en producción.
2. Commit y versión activos.
3. Grabaciones o secuencias visuales.
4. Resultados de pruebas.
5. Mediciones de rendimiento.
6. Comparación visual antes y después.
7. Matriz actualizada de los 65 modelos.
8. Cantidad de modelos realmente presentes en partida.
9. Ubicación y forma de obtener las nuevas armas.
10. Ubicación de las nuevas criaturas.
11. Lista de animaciones implementadas.
12. Lista exacta de aspectos pendientes.
13. Documentación para continuar el desarrollo.
14. Instrucciones breves para probar las novedades.

En la matriz de modelos diferencia claramente:

- Disponible en laboratorio.
- Preparado técnicamente.
- Activo en partida.
- Obtenible durante una partida normal.
- Reservado para futuras expansiones.
- Bloqueado técnicamente.

==================================================
DIRECTIVA FINAL
==================================================

Quiero comenzar a jugar y divertirme de verdad.

Quiero disfrutar caminando por el laberinto, encontrar
enemigos inesperados, descubrir habitaciones, conseguir
armas, equiparme, mejorar y seguir avanzando.

Quiero que disparar un arco resulte satisfactorio.

Que levantar una espada pesada transmita fuerza.

Que trepar un muro parezca una acción humana real.

Que subir escaleras resulte natural.

Que descubrir una armadura especial produzca emoción.

Que enfrentarme a una criatura impresionante me haga
pensar si debo luchar o escapar.

Tenemos modelos, herramientas y una infraestructura
considerable.

Ahora necesitamos convertir todo eso en una experiencia
jugable de calidad.

Trabaja con criterio de desarrollador de videojuegos,
animador, artista técnico y diseñador de combate.

No quiero una acumulación de funcionalidades que
individualmente se vean incompletas.

Quiero una experiencia coherente.

Revisa, prueba, observa, corrige y vuelve a comprobar.

Máximo esfuerzo técnico y artístico.

Cuando las entregas sean funcionales, intégralas
y publícalas directamente en producción.

No des por terminado aquello que todavía no hayas
comprobado realmente dentro del juego.```
