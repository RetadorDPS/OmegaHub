# MISIÓN 6B — PARTE 1 DE 2 (encargo literal del propietario, 2026-12-10)

> Texto recibido tal cual. Mensaje final exigido: «MISIÓN 6B — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online». No comenzar la parte 2 hasta recibir sus instrucciones.
>
> Nota: este encargo **sustituye** el título previsto de la 6B en la hoja de ruta (fabricación, herrería…): eso pasa a la parte 2.

---

MISIÓN 6B — PARTE 1 DE 2

Escuadras autónomas, interfaz, criaturas, acción y población del mundo

1. Continuidad y publicación automática

Continúa sobre el proyecto real.

Lee CLAUDE.md, los documentos permanentes de continuidad, el último punto de reanudación, la hoja de ruta y los informes anteriores.

Verifica el estado real de la misión 6A.

El propietario autoriza desarrollar, verificar, publicar y desplegar automáticamente las entregas funcionales utilizando el procedimiento de producción existente.

No solicites autorizaciones adicionales para publicaciones ordinarias.

No realices operaciones destructivas, modificaciones irreversibles de datos ni acciones que impliquen costes sin autorización.

Publica primero las correcciones de compañeros, mapa, cámara y controles. Después continúa con la ampliación de criaturas y contenido.

Mantén el código y los puntos de control recuperables.

Presupuesto máximo adicional: 0 euros.

BLOQUE I — ESCUADRAS INTEGRADAS EN LAS PARTIDAS NORMALES

2. Cambio fundamental del sistema de compañeros

Los compañeros NPC dejan de ser una funcionalidad exclusiva de la expedición asistida.

A partir de ahora, cualquier jugador podrá formar una escuadra dentro de su partida normal, independientemente de la dificultad seleccionada.

Integra el sistema de compañeros existente en la experiencia principal.

No construyas un segundo sistema incompatible.

Conserva las herramientas especiales de diagnóstico para el propietario, pero separa sus ventajas extraordinarias de las reglas normales.

3. Selección de compañeros

Permite que el jugador pueda seleccionar, reclutar y organizar compañeros desde la base o lugares apropiados.

Cada compañero debe disponer de:

- Nombre.
- Apariencia.
- Rol.
- Nivel.
- Salud.
- Equipamiento.
- Inventario.
- Capacidades.
- Estado.
- Comportamiento.
- Experiencia.

Roles iniciales:

- Capitán y explorador.
- Guerrero protector.
- Arquero.
- Explorador de apoyo.

Permite jugar solo o acompañado.

Adapta la cantidad máxima de compañeros al rendimiento y equilibrio, tomando como referencia cuatro NPC.

Prepara futuros roles sin desarrollar todavía toda la misión 7.

4. Compañeros verdaderamente autónomos

Actualmente los compañeros permanecen demasiado tiempo detrás del jugador.

Esto no cumple el objetivo.

Deben poder dirigir expediciones de forma independiente.

Implementa:

- Selección de destinos.
- Planificación de rutas.
- Exploración de sectores desconocidos.
- Investigación de caminos secundarios.
- Búsqueda de entradas.
- Descubrimiento de refugios.
- Búsqueda de recursos y cofres.
- Combate autónomo.
- Recogida de botín.
- Comunicación de descubrimientos.
- Reagrupación.
- Regreso a la base.
- Supervivencia durante varios días.

Deben continuar explorando aunque el jugador permanezca quieto.

No confundas autonomía con movimiento aleatorio.

Utiliza objetivos reales, memoria de exploración y rutas válidas.

El jugador debe poder seguir al capitán y dejar que los compañeros dirijan toda la expedición.

5. Órdenes disponibles

Incorpora un menú compacto de órdenes:

- Explorar libremente.
- Explorar todo el mapa accesible.
- Explorar esta región.
- Dividirse en escuadras.
- Investigar un punto del mapa.
- Buscar recursos.
- Buscar armas y equipamiento.
- Buscar refugios.
- Buscar enemigos.
- Protegerme.
- Seguirme.
- Guiarme.
- Reagruparse.
- Regresar a la base.
- Esperar.

Las órdenes deben modificar realmente el comportamiento.

Cuando se ordene explorar, los compañeros no deben regresar constantemente a la posición del jugador.

6. Escuadras independientes

Permite dividir el equipo en grupos independientes.

Cada escuadra debe tener:

- Líder.
- Miembros.
- Objetivo.
- Destino.
- Ruta.
- Estado.
- Descubrimientos.
- Situación de combate.
- Necesidad de apoyo.

Una escuadra puede investigar una región mientras otra explora un territorio diferente.

También debe ser posible mantener compañeros protegiendo al jugador mientras otros exploran.

Permite reunir nuevamente a todos los miembros.

No dupliques personajes ni inventarios.

7. Progresión de los compañeros

Los compañeros deben poder evolucionar junto al jugador.

Integra:

- Experiencia.
- Niveles.
- Armas.
- Armaduras.
- Inventarios.
- Consumibles.
- Mejoras.
- Recuperación.
- Recompensas.
- Especialización.

Permite entregarles equipamiento y recibir objetos encontrados durante sus expediciones.

Los compañeros deben utilizar realmente las armas y armaduras que llevan equipadas.

En partidas normales, sus capacidades deben respetar la dificultad y progresión territorial.

No deben comenzar automáticamente con equipamiento invencible.

8. Supervivencia y protección

Los compañeros deben proteger al jugador, interceptar enemigos, cubrir retiradas y asistir a miembros heridos.

Define reglas coherentes de incapacitación, recuperación y muerte según la dificultad.

En partidas normales no elimines el riesgo de morir.

Respeta especialmente la muerte permanente del jugador en Pesadilla.

Conserva las ventajas extraordinarias de protección y equipamiento sobredimensionado únicamente como herramientas de pruebas aisladas.

9. Simulación de compañeros alejados

No mantengas todo el mundo renderizado.

Implementa:

- Simulación completa cerca del jugador.
- Simulación simplificada a distancia intermedia.
- Simulación lógica en sectores alejados.

Respeta conexiones, obstáculos, enemigos, recursos y restricciones reales.

No inventes descubrimientos ni recompensas.

No teletransportes personajes de manera visible.

Recupera correctamente sus posiciones, salud, inventarios y estados cuando regresen.

10. Información de las expediciones

Permite consultar qué están haciendo los compañeros.

Ejemplos:

- Explorando las ruinas.
- Investigando una entrada.
- Combatiendo.
- Encontrando recursos.
- Buscando refugio.
- Regresando.
- Esperando refuerzos.
- Guardián descubierto.

Representa las escuadras en el mapa.

Diferencia entre posición actual y última posición conocida.

Evita mensajes repetitivos y etiquetas enormes.

Guarda el estado de las expediciones al guardar y cargar partidas.

BLOQUE II — MAPA, CÁMARA E INTERFAZ

11. Corrección integral del mapa

El propietario continúa experimentando problemas graves.

El mapa se corta, resulta difícil desplazarlo y presenta conflictos de interacción al abrirlo a pantalla completa.

Audita el sistema completo.

Corrige:

- Recortes.
- Desbordamientos.
- Dimensiones.
- Escalado.
- Coordenadas.
- Límites de desplazamiento.
- Zoom con dos dedos.
- Desplazamiento con un dedo.
- Pantalla completa.
- Adaptación a resoluciones.
- Conflictos con gestos del navegador.
- Conflictos con la cámara.

Incorpora controles para acercar, alejar, centrar jugador, ajustar todo el mapa a pantalla, consultar regiones, consultar escuadras y cerrar.

Debe ser posible recorrer cómodamente toda la extensión del mapa.

Mientras esté abierto, sus gestos no deben controlar al personaje ni la cámara.

Al cerrarlo, los controles normales deben recuperarse inmediatamente.

12. Rediseño profesional de controles móviles

La interfaz actual está demasiado desorganizada.

Realiza un rediseño integral.

Prioriza:

- Estética profesional.
- Comodidad.
- Claridad.
- Accesibilidad.
- Visibilidad del escenario.
- Distribución ergonómica.
- Espacio libre para controlar la cámara.
- Coherencia visual.

Utiliza iconos vectoriales de una misma familia estética.

Evita emojis como iconos principales.

Respeta márgenes de seguridad, bordes físicos y elementos del dispositivo.

No coloques controles importantes demasiado cerca de los extremos de la pantalla.

13. Controles contextuales

No muestres permanentemente todos los botones.

Adapta los controles al estado del personaje:

- Combate cuerpo a cuerpo.
- Combate con arco.
- Exploración.
- Salto.
- Escalada.
- Desplazamiento agachado.
- Descanso.
- Interacciones.
- Dirección de compañeros.

Agrupa acciones secundarias en menús compactos.

No elimines funcionalidades necesarias para simplificar la interfaz.

14. Cámara y arco

Existe un problema concreto con el apuntado hacia la derecha debido a la posición del botón de disparo y los límites de pantalla.

Corrige la distribución y el sistema táctil.

Debe ser posible:

- Girar libremente hacia ambos lados.
- Apuntar con precisión.
- Mantener el arco preparado.
- Mover la cámara mientras se apunta.
- Disparar sin perder el control.
- Moverse y apuntar simultáneamente.

Utiliza seguimiento independiente de identificadores táctiles.

Pulsar un botón no debe bloquear otros dedos.

Reserva una zona amplia para mover la cámara.

Mantén exclusivamente la cámara jugable en tercera persona.

No recuperes la primera persona.

15. Personalización de controles

Permite:

- Cambiar posición de botones.
- Ajustar tamaño.
- Ajustar transparencia.
- Restaurar distribución predeterminada.
- Ajustar sensibilidad de cámara.
- Ajustar sensibilidad de apuntado.

Guarda la configuración.

Impide colocar controles fuera de pantalla.

La distribución predeterminada debe ser cómoda sin necesidad de personalización.

16. Primera publicación automática

Verifica:

- Compañeros disponibles en partidas normales.
- Selección y reclutamiento.
- Autonomía.
- Escuadras independientes.
- Órdenes.
- Persistencia.
- Protección.
- Mapa.
- Cámara.
- Arco.
- Controles multitáctiles.
- Personalización.
- Cuatro dificultades.

Ejecuta la regresión correspondiente.

Publica automáticamente en producción.

Actualiza el service worker y verifica la versión servida.

Regenera MazeRunner.html y la APK siguiendo el procedimiento existente.

Comunica brevemente enlace, commit publicado y limitaciones.

Continúa automáticamente con el siguiente bloque.

BLOQUE III — MÁS VIDA, ACCIÓN Y CONTENIDO

17. Problema fundamental del videojuego

El mundo actualmente resulta demasiado vacío y aburrido.

Existen demasiados corredores, callejones, habitaciones y sectores sin contenido interesante.

No hay suficientes encuentros, criaturas, recompensas ni motivaciones para continuar explorando.

Esto debe corregirse ahora.

No esperes a la misión 6C.

La misión 6C profundizará posteriormente en ecosistemas y comportamientos avanzados.

18. Auditoría real del contenido

Determina las cantidades reales de:

- Regiones.
- Biomas.
- Sectores.
- Especies.
- Variantes de enemigos.
- Jefes.
- Guardianes.
- Armas.
- Armaduras.
- Recursos.
- Cofres.
- Refugios.
- Habitaciones secretas.
- Pasadizos.
- Trampas.
- NPC.
- Eventos.
- Objetivos.

Diferencia contenido definido, implementado, accesible y realmente jugable.

Comprueba las ampliaciones de la misión 6A.

No contabilices definiciones de catálogo como contenido terminado.

19. Nueva identidad creativa

El videojuego ya no estará limitado por las criaturas ni por la historia de la película que sirvió como inspiración.

Construye un universo original.

Incorpora criaturas fantásticas, bestias salvajes, monstruos antiguos, guardianes, depredadores y seres desconocidos.

Cada especie debe aportar identidad visual y jugable.

No queremos veinte enemigos que sean el mismo modelo con colores diferentes.

20. Ampliación inmediata de criaturas

Como objetivo orientativo, intenta alcanzar entre 15 y 25 especies funcionalmente diferenciadas, incluyendo las existentes que cumplan los criterios de calidad.

Distribuye especies entre los biomas.

Bosque:

- Depredadores cuadrúpedos.
- Bestias cubiertas de musgo.
- Criaturas pequeñas.
- Cazadores en manada.
- Bestias territoriales.

Pantano:

- Reptiles monstruosos.
- Criaturas anfibias.
- Depredadores ocultos.
- Insectos gigantes.
- Bestias resistentes al entorno.

Ruinas:

- Guardianes antiguos.
- Criaturas acorazadas.
- Seres errantes.
- Bestias que protegen tesoros.
- Enemigos ocultos entre estructuras.

Cavernas:

- Criaturas sensibles al sonido.
- Reptadores.
- Depredadores adaptados a la oscuridad.
- Insectos acorazados.
- Bestias subterráneas.

Fortalezas:

- Guardianes pesados.
- Criaturas territoriales.
- Enemigos de élite.
- Bestias de gran tamaño.
- Defensores de accesos.

Estas son referencias creativas.

Investiga recursos gratuitos y adapta las especies a las posibilidades reales del proyecto.

No sacrifiques calidad, licencias o rendimiento para alcanzar una cifra artificial.

21. Encuentros naturales

El jugador debe poder encontrar criaturas que ya estaban realizando actividades antes de su llegada.

Ejemplos:

- Doblar una esquina y encontrar una bestia.
- Encontrar criaturas descansando.
- Encontrar enemigos alimentándose.
- Observar una manada desplazándose.
- Encontrar un depredador cazando.
- Descubrir criaturas protegiendo una guarida.
- Encontrar un enemigo junto a un cofre.
- Encontrar criaturas patrullando.
- Sorprender a un enemigo dormido.

No bases toda la población en enemigos que aparecen después de detectar al jugador.

Las criaturas deben tener presencia propia.

Evita apariciones visibles e injustas.

22. Densidad de encuentros

Revisa todos los sectores accesibles.

Identifica zonas excesivamente vacías.

Distribuye:

- Encuentros comunes.
- Encuentros poco frecuentes.
- Grupos pequeños.
- Manadas.
- Criaturas solitarias.
- Enemigos de élite.
- Guardianes.
- Guaridas.
- Recursos.
- Restos.
- Cofres.
- Eventos ambientales.

Debe existir una posibilidad razonable de encontrar algo interesante al investigar corredores secundarios y callejones.

Conserva momentos de tranquilidad, suspense y recuperación.

El objetivo es eliminar el vacío prolongado, no saturar absolutamente todo el mundo.

Mide la frecuencia de encuentros durante recorridos reales.

23. Manadas y grupos

Introduce criaturas pequeñas o medianas que se desplacen en grupos.

Individualmente pueden ser débiles.

Colectivamente deben representar un desafío.

Considera:

- Líder de manada.
- Coordinación básica.
- Rodear al enemigo.
- Persecución.
- Retirada.
- Protección de miembros.
- Reagrupación.
- Cacería.

Introduce grupos que no estén buscando específicamente al jugador.

Evita que todas las criaturas de una región se acumulen simultáneamente sobre él.

24. Comportamientos diferenciados

Implementa comportamientos reutilizables:

- Errante.
- Territorial.
- Depredador.
- Presa.
- Carroñero.
- Guardián.
- Emboscador.
- Cazador en manada.
- Nocturno.
- Solitario.

Cada especie debe utilizar una combinación coherente.

Algunas criaturas pueden ignorar al jugador, otras huir, otras atacar y otras defender exclusivamente su territorio.

No todas deben perseguir indefinidamente.

25. Día y noche

La noche debe transformar la experiencia.

Introduce:

- Mayor actividad de depredadores.
- Especies nocturnas.
- Mayor agresividad.
- Cambios en patrullas.
- Manadas más activas.
- Cacerías.
- Sonidos ambientales.
- Mayor riesgo lejos de refugios.

No utilices únicamente multiplicadores de salud y daño.

Respeta las cuatro dificultades.

Evita convertir automáticamente el tercer día en una situación imposible.

26. Guaridas y territorios

Distribuye guaridas y zonas habitadas.

Pueden contener:

- Criaturas.
- Restos de exploradores.
- Huesos.
- Recursos.
- Objetos abandonados.
- Materiales especiales.
- Cofres.
- Huevos.
- Criaturas dominantes.

El jugador debe identificar visualmente que entra en territorio peligroso.

Utiliza corredores secundarios, cavernas, ruinas y lugares ocultos.

27. Callejones y zonas secundarias

Revisa los callejones sin salida.

Distribuye posibilidades como:

- Cofres.
- Recursos.
- Restos de expediciones.
- Criaturas descansando.
- Pequeñas guaridas.
- Puertas ocultas.
- Trampas.
- Inscripciones.
- Objetos abandonados.
- Pasadizos bajos.
- Muros escalables.
- Accesos secretos.
- Refugios.
- Enemigos custodiando recompensas.

Algunos callejones pueden permanecer vacíos para conservar incertidumbre.

La exploración debe generar curiosidad.

28. Sistema inicial de botín

No introduzcas nuevas criaturas sin recompensas funcionales.

Desde esta primera entrega de contenido, los enemigos deben proporcionar experiencia, materiales, recursos y oportunidades de conseguir armas y armaduras.

Prepara tablas de botín por especie, región, nivel y dificultad.

En los primeros ocho sectores, utiliza principalmente equipamiento básico.

En regiones superiores, aumenta la calidad potencial de las recompensas.

La segunda parte profundizará en este sistema.

29. Calidad visual de criaturas

Cada criatura debe tener una silueta reconocible.

Trabaja:

- Proporciones.
- Materiales.
- Movimiento.
- Animaciones.
- Ataques.
- Sonidos.
- Reacciones al daño.
- Muerte.
- Contacto con el terreno.

Evita modelos flotantes y animaciones incompatibles.

Busca modelos y recursos gratuitos.

Verifica disponibilidad, licencia, permiso de distribución, atribución, peso y compatibilidad.

No utilices recursos protegidos de otros videojuegos.

30. Población eficiente

No mantengas todas las criaturas renderizadas simultáneamente.

Utiliza:

- Carga por sectores.
- Simulación distante.
- Activación por proximidad.
- Reutilización de entidades.
- Navegación compartida.
- Actualizaciones escalonadas.
- Límites regionales.
- LOD.
- Materiales compartidos.
- Liberación de recursos.

El mundo debe sentirse poblado sin destruir el rendimiento móvil.

Conserva la nitidez visual en calidad baja.

31. Diagnóstico y pruebas

Utiliza el diagnóstico existente.

Registra FPS, tiempo por fotograma, región, sector, criaturas activas, compañeros, sectores cargados, draw calls, triángulos, luces y memoria medible.

Compara métricas antes y después.

Realiza recorridos reales por los biomas.

Comprueba cuánto tiempo transcurre sin encontrar contenido, cuántas criaturas aparecen y qué diferencias existen entre día y noche.

Verifica el combate de los compañeros contra las nuevas criaturas.

Comprueba persistencia, cuatro dificultades, cooperativo existente y compatibilidad con partidas anteriores.

No inventes resultados ni confundas pruebas sin GPU con pruebas físicas en móviles.

32. Segunda publicación automática

Cuando las ampliaciones sean funcionales, ejecuta la regresión correspondiente.

Publica automáticamente en producción.

Actualiza el service worker.

Verifica la versión publicada.

Regenera MazeRunner.html y la APK.

Actualiza la documentación permanente de continuidad.

Guarda el código real en una rama recuperable.

Comunica cantidades reales de criaturas, regiones, encuentros y contenido disponible.

Documenta las limitaciones.

Finaliza indicando:

«MISIÓN 6B — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online».

No comiences automáticamente la parte 2 hasta recibir sus instrucciones.
