<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-09 (relevo 3), en el mismo mensaje que la misión extra «Expedición asistida», que va antes. No editar: es la fuente original. -->

MISIÓN 5 — PARTE B/2

Supervivencia, movimiento avanzado, parkour, refugios y mapa interactivo

0. Continuidad y autonomía

Continúa sobre el proyecto real.

Lee CLAUDE.md, el documento maestro, el último punto de reanudación y los informes de las misiones anteriores.

Verifica especialmente las correcciones de agarre, postura y animaciones de la misión 5A.

Corrige autónomamente errores y regresiones.

Mantén el sistema permanente de continuidad y relevo entre agentes.

Guarda frecuentemente el código y los puntos de control en una rama recuperable. No esperes a finalizar la misión.

Si la extensión de esta misión lo requiere, divídela internamente en unidades de implementación verificables y recuperables.

No consultes al propietario por decisiones técnicas ordinarias.

1. Objetivo general

Transformar el laberinto en un entorno físicamente interactivo que permita explorar, sobrevivir, escapar, descubrir rutas alternativas y superar obstáculos.

El jugador no debe limitarse a caminar, correr y combatir.

Debe poder aprovechar las características físicas del escenario.

Queremos incorporar movimiento avanzado, escalada, saltos, desplazamiento agachado, refugios, descanso, supervivencia táctica y mejoras importantes del mapa.

La experiencia debe ser fluida, visualmente convincente y compatible con teléfonos móviles modestos.

BLOQUE I — MOVIMIENTO AVANZADO Y PARKOUR

2. Investigación y arquitectura

Investiga sistemas de movimiento de videojuegos profesionales de aventura, supervivencia y exploración.

Utiliza como referencias conceptuales las mecánicas de movimiento de Tomb Raider, Uncharted, Assassin's Creed y otros juegos similares, sin copiar sus recursos protegidos.

Investiga:

- Character locomotion.
- Contextual parkour.
- Vaulting.
- Mantling.
- Ledge grabbing.
- Wall climbing.
- Crouch movement.
- Obstacle detection.
- Ground detection.
- Animation blending.
- Character controller.
- Inverse kinematics.
- Mobile parkour controls.

Busca documentación, repositorios de GitHub, animaciones y recursos gratuitos compatibles.

Presupuesto: 0 euros.

Verifica las licencias y disponibilidad real de cada recurso.

Adapta las soluciones al motor existente.

3. Sistema de salto

Implementa un salto real integrado con el controlador del personaje.

Debe contemplar:

- Salto desde reposo.
- Salto caminando.
- Salto durante el trote.
- Salto durante la carrera.
- Superación de obstáculos pequeños.
- Saltos entre plataformas.
- Detección de aterrizaje.
- Animación de impulso.
- Animación durante el aire.
- Animación de aterrizaje.
- Recuperación del movimiento.

La distancia y altura deben resultar coherentes con las capacidades físicas del personaje.

Evita saltos exagerados, flotación artificial y movimientos rígidos.

Incorpora tolerancias razonables para que los controles táctiles no resulten frustrantes.

Evita saltos infinitos, saltos en el aire no autorizados y formas de atravesar muros.

4. Agacharse

Implementa un estado real de desplazamiento agachado.

Debe permitir:

- Agacharse estando quieto.
- Caminar agachado.
- Pasar por debajo de obstáculos.
- Entrar en espacios de altura reducida.
- Atravesar pasadizos parcialmente derrumbados.
- Ocultarse parcialmente detrás de estructuras.
- Recuperar la postura normal.

Adapta el volumen de colisión del personaje.

No permitas que se levante cuando exista un techo u obstáculo inmediatamente encima.

La cámara debe adaptarse suavemente a la altura del personaje.

Prepara la integración futura con sistemas de sigilo y detección de enemigos.

Agacharse no debe convertir automáticamente al personaje en invisible.

5. Superación de obstáculos bajos

Implementa movimientos contextuales para superar muros bajos, piedras, barricadas, troncos y estructuras similares.

Cuando el jugador se acerque a un obstáculo compatible, debe poder superarlo mediante una animación adecuada.

Considera:

- Apoyar las manos.
- Elevar el cuerpo.
- Pasar las piernas.
- Descender al otro lado.
- Recuperar la marcha.

Diferencia entre saltar un obstáculo y trepar por encima de él.

La elección del movimiento debe depender de su altura, profundidad, espacio disponible y configuración.

No teletransportes visualmente al personaje al otro lado.

6. Escalada de muros

Incorpora superficies y estructuras escalables dentro del laberinto.

Ejemplos:

- Muros deteriorados.
- Grietas.
- Salientes de piedra.
- Enredaderas resistentes.
- Raíces.
- Columnas derrumbadas.
- Estructuras de fortalezas.
- Rocas.
- Escaleras naturales.
- Restos arquitectónicos.

El jugador debe poder identificar visualmente las superficies escalables.

No conviertas todos los muros monumentales en superficies escalables.

La escalada debe estar diseñada intencionalmente para preservar la estructura del laberinto y las restricciones de progresión.

Debe contemplar:

- Inicio de escalada.
- Agarre de manos.
- Apoyo de pies.
- Ascenso.
- Descenso cuando corresponda.
- Desplazamiento lateral cuando sea viable.
- Llegada al borde superior.
- Salida de la escalada.
- Cancelación.
- Agotamiento.

Integra el consumo de aguante.

Evita que el jugador pueda escalar indefinidamente sin consecuencias.

7. Agarre de bordes y subida a plataformas

Implementa la capacidad de agarrarse a bordes compatibles.

El jugador debe poder alcanzar una plataforma, sujetarse y elevar el cuerpo.

Considera:

- Detección del borde.
- Espacio disponible.
- Posición de manos.
- Posición del cuerpo.
- Animación de suspensión.
- Subida.
- Descenso voluntario.
- Pérdida de agarre por agotamiento.

Evita manos flotantes, personajes atravesando paredes y movimientos instantáneos.

No permitas agarrarse a superficies sin espacio suficiente para completar la acción.

8. Caídas y aterrizajes

Implementa o mejora las consecuencias de las caídas.

Diferencia:

- Descensos pequeños.
- Caídas moderadas.
- Caídas peligrosas.
- Caídas potencialmente mortales.

Integra las consecuencias con salud, armadura, habilidades futuras y dificultad.

Utiliza animaciones de aterrizaje apropiadas.

Evita daños injustos por pequeños desniveles o errores de detección.

9. Sistema de movimiento contextual

Centraliza las nuevas capacidades en una arquitectura coherente.

El sistema debe reconocer estados como:

- Reposo.
- Caminata.
- Trote.
- Carrera.
- Salto.
- Caída.
- Aterrizaje.
- Agachado.
- Superación de obstáculos.
- Escalada.
- Suspensión de un borde.
- Subida a plataforma.
- Combate.
- Agotamiento.
- Descanso.

Evita conflictos entre estados.

Por ejemplo, no debe ser posible ejecutar simultáneamente un ataque incompatible, una escalada y un salto.

Utiliza transiciones suaves y recuperaciones coherentes.

10. Integración con armas

Conserva las correcciones realizadas en la misión 5A.

Durante escaladas y movimientos que requieran ambas manos, el personaje debe gestionar correctamente el arma equipada.

Según el tipo de arma y la acción:

- Guardarla temporalmente.
- Sujetarla de manera compatible.
- Colocarla en un anclaje corporal apropiado.
- Recuperarla al finalizar el movimiento.

No permitas que las armas atraviesen el cuerpo durante estas animaciones.

No hagas desaparecer permanentemente el equipamiento ni dupliques objetos.

El arco, su cuerda, las espadas, machetes, hachas y demás armas deben conservar posiciones coherentes.

11. Controles móviles

Diseña controles intuitivos sin saturar la pantalla.

Conserva el joystick y los controles existentes.

Incorpora:

- Botón de salto.
- Control para agacharse y levantarse.
- Acción contextual de escalada o superación de obstáculos.
- Cancelación de acciones cuando corresponda.

Evalúa si algunas acciones pueden compartir un botón contextual.

El jugador debe mantener el control sobre las acciones importantes.

No provoques escaladas o saltos involuntarios durante el combate.

Adapta también los controles de teclado y mando si el proyecto ya los admite.

12. Adaptación física del laberinto

Este apartado es obligatorio.

No basta con implementar las nuevas capacidades del personaje.

Modifica sectores reales del mundo para que estas mecánicas tengan utilidad.

Incorpora:

- Muros parcialmente derrumbados.
- Muros bajos.
- Rocas escalables.
- Salientes.
- Plataformas elevadas.
- Grietas que requieran saltar.
- Troncos caídos.
- Pasadizos bajos.
- Estructuras bajo las que sea necesario agacharse.
- Escaleras deterioradas.
- Caminos elevados.
- Entradas ocultas.
- Rutas de escape verticales.
- Atajos desbloqueables.

Distribuye estos elementos entre los biomas existentes.

Preserva la identidad de la Región 1, realizando modificaciones localizadas y compatibles con las partidas anteriores.

No reconstruyas completamente las regiones.

13. Identidad del movimiento por bioma

Bosque:

- Raíces escalables.
- Troncos caídos.
- Muros cubiertos de enredaderas.
- Pasajes bajo vegetación.
- Rocas y desniveles.

Pantano:

- Saltos entre zonas secas.
- Pasarelas deterioradas.
- Troncos sobre agua.
- Raíces elevadas.
- Rutas alternativas para evitar barro.

Ruinas:

- Columnas derrumbadas.
- Muros rotos.
- Plataformas antiguas.
- Pasadizos bajos.
- Escalada mediante salientes.
- Habitaciones ocultas.

Cavernas:

- Rocas escalables.
- Grietas.
- Túneles estrechos.
- Desniveles.
- Plataformas naturales.
- Pasos que requieran agacharse.

Fortaleza:

- Murallas parcialmente deterioradas.
- Torres accesibles.
- Escaleras rotas.
- Puentes dañados.
- Pasajes defensivos.
- Rutas elevadas.

Utiliza criterio creativo para mejorar estas propuestas.

14. Exploración vertical y recompensas

Introduce motivos reales para utilizar las nuevas capacidades.

Por ejemplo:

- Cofres en lugares elevados.
- Recursos detrás de obstáculos.
- Refugios accesibles mediante escalada.
- Pasadizos secretos.
- Atajos.
- Puntos de observación.
- Rutas de escape.
- Restos de exploradores.
- Entradas alternativas.

No conviertas todos los caminos principales en pruebas obligatorias de parkour.

Combina rutas accesibles, rutas alternativas y desafíos opcionales.

Evita que las nuevas capacidades permitan saltarse puertas de progresión o guardianes obligatorios.

BLOQUE II — SUPERVIVENCIA Y EQUILIBRIO TÁCTICO

15. Problema actual de supervivencia

El propietario ha observado que aproximadamente a partir del tercer día, cuando el personaje agota su aguante, varios monstruos pueden perseguirlo simultáneamente hasta dejarlo prácticamente sin posibilidades de sobrevivir.

También ha observado que enemigos como el bruto pueden presentar una resistencia excesiva.

No queremos convertir el juego en una experiencia fácil.

Queremos que el jugador tenga alternativas tácticas y pueda sobrevivir utilizando inteligencia, preparación y conocimiento del entorno.

Audita el equilibrio actual antes de modificar valores.

16. Sistema de aguante

Revisa el consumo y recuperación de aguante durante:

- Carrera.
- Trote.
- Combate.
- Saltos.
- Escalada.
- Agarre de bordes.
- Bloqueos.
- Esquivas, si existen.
- Desplazamiento agachado.
- Descanso.

Diferencia acciones ligeras de acciones exigentes.

Evita que el jugador quede completamente indefenso durante periodos excesivos.

El agotamiento debe generar consecuencias y decisiones tácticas, pero no una muerte automática.

Mantén las diferencias entre Fácil, Normal, Difícil y Pesadilla.

17. Rutas de escape

Aprovecha las nuevas capacidades de movimiento para diseñar alternativas durante las persecuciones.

Ejemplos:

- Escalar una estructura.
- Saltar un obstáculo.
- Pasar por debajo de una ruina.
- Atravesar un pasadizo estrecho.
- Cerrar una puerta.
- Utilizar un atajo.
- Alcanzar un refugio.
- Cambiar de altura.
- Aprovechar obstáculos naturales.

Los enemigos deben reaccionar coherentemente.

Algunos podrán seguir determinadas rutas y otros tendrán limitaciones físicas.

No conviertas todos los obstáculos en lugares desde los que se pueda atacar indefinidamente sin peligro.

18. Comportamiento de persecución

Revisa:

- Cantidad de enemigos activos.
- Apariciones simultáneas.
- Distancias de detección.
- Distancias de persecución.
- Duración de las persecuciones.
- Pérdida de contacto visual.
- Reapariciones.
- Acumulación de criaturas.
- Actividad durante el día y la noche.
- Escalado por días y dificultad.

Los enemigos no deben aparecer injustamente alrededor del jugador.

El conocimiento del terreno debe convertirse en una ventaja.

Prepara comportamientos diferenciados por especie sin desarrollar todavía toda la misión 8.

19. Equilibrio del bruto

Investiga su salud, daño, velocidad, resistencia, frecuencia de aparición y comportamiento.

Determina si su dificultad procede de un desafío intencional o de valores desproporcionados.

No reduzcas arbitrariamente todos sus atributos.

Considera:

- Debilidades.
- Ventanas de ataque.
- Oportunidades de escape.
- Limitaciones de movilidad.
- Patrones reconocibles.
- Recompensas coherentes.

El bruto debe continuar siendo peligroso, pero no convertirse simplemente en un enemigo con una cantidad exagerada de salud.

20. Refugios

Construye refugios reales distribuidos por el mundo.

Ejemplos:

- Habitaciones protegidas.
- Pequeñas cavernas.
- Torres abandonadas.
- Campamentos.
- Estructuras elevadas.
- Cámaras ocultas.
- Espacios detrás de pasadizos estrechos.

Diferencia entre:

- Base principal.
- Refugios seguros.
- Refugios temporales.
- Escondites parcialmente protegidos.

No todos los refugios deben ofrecer protección absoluta.

Define reglas claras para cada tipo.

Integra su descubrimiento con el mapa y la persistencia.

21. Hogueras y descanso

Permite que el personaje interactúe realmente con las hogueras.

Debe poder:

- Acercarse.
- Sentarse.
- Descansar.
- Recuperar aguante.
- Recuperar salud cuando corresponda.
- Levantarse.
- Cancelar el descanso.

Utiliza animaciones naturales.

No permitas descansar ignorando amenazas inmediatas.

Si existen NPC alrededor de las hogueras, conserva sus funcionalidades.

Reduce el tamaño excesivo de los nombres e indicadores sobre los personajes.

Evita etiquetas que ocupen demasiado espacio visual.

22. Herramientas defensivas

Mejora o prepara herramientas que permitan sobrevivir sin depender exclusivamente del daño directo.

Considera:

- Trampas.
- Barricadas.
- Puertas.
- Distracciones.
- Consumibles de recuperación.
- Objetos luminosos.
- Herramientas para interrumpir persecuciones.

Reutiliza los sistemas existentes.

Implementa alternativas funcionales básicas.

Deja los sistemas avanzados de fabricación y combinación de objetos para la misión 6.

23. Preparación de expediciones

El jugador debe tener motivos para prepararse antes de abandonar una zona segura.

Integra los sistemas existentes de:

- Salud.
- Aguante.
- Inventario.
- Equipamiento.
- Consumibles.
- Recursos.
- Ciclo de día y noche.
- Distancia respecto a refugios.
- Dificultad regional.

No introduzcas barras adicionales de hambre, sed u otras necesidades sin justificar su utilidad y equilibrio.

Prioriza profundidad táctica sobre acumulación de indicadores.

BLOQUE III — MAPA INTERACTIVO

24. Mejora integral del mapa

El mundo ha aumentado considerablemente de tamaño.

El mapa debe convertirse en una herramienta real de exploración y orientación.

Mejora el sistema existente sin construir otro mapa incompatible.

25. Zoom táctil

Implementa zoom mediante dos dedos.

Debe permitir:

- Acercar.
- Alejar.
- Mantener un punto de referencia coherente durante el gesto.
- Desplazarse suavemente entre escalas.
- Consultar una región concreta.
- Consultar una visión general del mundo descubierto.

Establece límites de zoom razonables.

Evita saltos bruscos y movimientos involuntarios.

26. Desplazamiento manual

Permite mover el mapa libremente arrastrándolo con el dedo.

En ordenador, utiliza controles equivalentes mediante ratón.

Incorpora un botón para centrar nuevamente el mapa en la posición del jugador.

No permitas que los gestos del mapa activen simultáneamente el movimiento del personaje o la cámara del juego.

27. Información del mapa

Representa correctamente:

- Posición del jugador.
- Orientación.
- Sectores descubiertos.
- Sectores desconocidos.
- Biomas.
- Entradas conocidas.
- Refugios descubiertos.
- Pasadizos registrados.
- Puntos de interés.
- Atajos desbloqueados.
- Puertas conocidas.
- Conexiones verticales relevantes.
- Diferentes alturas o niveles cuando corresponda.

No reveles automáticamente secretos ni zonas desconocidas.

Diferencia entre información descubierta e información todavía oculta.

28. Marcadores personales

Permite que el jugador coloque y elimine marcadores personales.

Ejemplos:

- Lugar interesante.
- Recurso.
- Peligro.
- Refugio.
- Objetivo.
- Lugar al que desea regresar.

Conserva los marcadores al guardar y cargar.

Evita saturar la interfaz.

Prepara la compatibilidad con el cooperativo existente y la futura visualización de compañeros.

29. Diseño visual del mapa

El mapa debe resultar profesional, limpio y legible.

Adapta la cantidad de información al nivel de zoom.

Utiliza colores e iconos coherentes con el mundo.

No muestres todos los textos e iconos simultáneamente cuando el jugador esté alejado.

Mantén la nitidez y el rendimiento en dispositivos móviles.

BLOQUE IV — INTEGRACIÓN Y CALIDAD

30. Animaciones y cámara

Revisa visualmente todas las nuevas acciones.

Comprueba:

- Posición de manos.
- Posición de pies.
- Contacto con superficies.
- Orientación corporal.
- Transiciones.
- Colisiones.
- Equipamiento.
- Cámara.
- Intersecciones.
- Naturalidad.

La cámara no debe atravesar muros durante escaladas, saltos o desplazamientos por espacios estrechos.

Evita movimientos bruscos que puedan desorientar al jugador.

31. Colisiones y navegación

Integra los nuevos obstáculos con:

- Controlador del personaje.
- Navegación de enemigos.
- Carga dinámica.
- Persistencia.
- Conexiones entre sectores.
- Progresión territorial.
- Cooperativo existente.

Evita:

- Atravesar paredes.
- Caer fuera del mapa.
- Quedar atrapado.
- Escalar superficies no autorizadas.
- Saltarse puertas bloqueadas.
- Aparecer dentro de estructuras.
- Duplicar recompensas.
- Entrar en sectores descargados.

Valida las rutas antes de permitir movimientos contextuales.

32. Rendimiento móvil

El rendimiento continúa siendo prioritario.

Revisa el problema P-M4-10 y las mediciones de la misión anterior.

Evita ejecutar continuamente detecciones costosas sobre todo el escenario.

Utiliza detecciones locales, volúmenes simplificados, configuraciones de obstáculos y consultas espaciales eficientes.

Activa las comprobaciones necesarias según la proximidad y el estado del jugador.

Conserva la carga dinámica de sectores.

No sacrifiques la nitidez visual.

No interpretes pruebas sin GPU como evidencia concluyente de rendimiento en móviles físicos.

33. Recursos gratuitos

Investiga e integra recursos gratuitos cuando sean útiles.

Busca especialmente:

- Animaciones de salto.
- Escalada.
- Agacharse.
- Vaulting.
- Mantling.
- Agarre de bordes.
- Aterrizajes.
- Descanso.
- Interacciones.
- Modelos de estructuras deterioradas.
- Sonidos de movimiento y contacto.

Presupuesto: 0 euros.

Comprueba disponibilidad real, licencia, atribución, compatibilidad y rendimiento.

No incorpores recursos de pago ni dependencias con costes ocultos.

34. Pruebas obligatorias

Comprueba:

1. Salto desde reposo y movimiento.
2. Aterrizaje.
3. Agacharse y levantarse.
4. Paso bajo obstáculos.
5. Superación de muros bajos.
6. Escalada.
7. Agarre de bordes.
8. Subida a plataformas.
9. Caídas.
10. Consumo de aguante.
11. Transiciones de animación.
12. Armas durante movimientos avanzados.
13. Colisiones.
14. Rutas alternativas.
15. Exploración vertical.
16. Refugios.
17. Descanso en hogueras.
18. Equilibrio de persecuciones.
19. Comportamiento del bruto.
20. Zoom táctil.
21. Desplazamiento del mapa.
22. Centrado en el jugador.
23. Marcadores.
24. Persistencia.
25. Cuatro dificultades.
26. Compatibilidad con partidas anteriores.
27. Cooperativo.
28. Carga dinámica.
29. Rendimiento.
30. Compilación web.
31. Archivo único MazeRunner.html.
32. Generación de APK.

Realiza pruebas visuales y recorridos completos por diferentes biomas.

No consideres terminada una mecánica únicamente porque su código compile.

Genera capturas o secuencias de las nuevas acciones cuando las herramientas disponibles lo permitan.

No inventes resultados.

35. Criterio de aceptación

La misión solamente podrá considerarse completa cuando las nuevas mecánicas tengan utilidad real dentro del mundo.

No basta con añadir botones, configuraciones o animaciones aisladas.

El jugador debe poder explorar y superar obstáculos, encontrar rutas alternativas, utilizar refugios y aprovechar el escenario durante una persecución.

El mapa debe ser realmente interactivo.

La supervivencia debe conservar su dificultad, pero ofrecer alternativas tácticas.

36. Continuidad y cierre

Mantén actualizado el sistema permanente de relevo entre agentes.

Guarda el código real y la documentación en una rama recuperable.

Registra las tareas completadas, las incompletas, los archivos modificados, las decisiones, las pruebas y la próxima acción exacta.

Documenta cualquier limitación técnica.

No despliegues cambios incompletos en producción.

Cuando la misión esté terminada, ejecuta la regresión integral y prepara el despliegue siguiendo el procedimiento existente y las autorizaciones disponibles.

Si existe un bloqueo importante, prepara un mensaje independiente para ChatGPT.

Si no existen bloqueos, comunica:

«MISIÓN 5 COMPLETADA Y VERIFICADA. Puedes solicitar la misión 6: armas, armaduras, fabricación, herrería y evolución del equipamiento».

No comiences automáticamente la misión 6.

El laberinto debe convertirse en una herramienta de supervivencia. El jugador debe aprender a utilizar sus muros, alturas, obstáculos, estructuras y secretos para sobrevivir. No queremos solamente un mundo más grande: queremos un mundo con el que se pueda interactuar.
