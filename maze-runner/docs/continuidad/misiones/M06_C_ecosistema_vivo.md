# MISIÓN 6C — EL ECOSISTEMA VIVO DEL LABERINTO

> Encargo literal del propietario, recibido el 2026-12-11 tras cerrar la intervención C0. Publicación automática autorizada por entregas. Al terminar: informe y **esperar la misión 7** (no empezarla).

---

MISIÓN 6C — EL ECOSISTEMA VIVO DEL LABERINTO

1. Continuidad y publicación automática

Continúa sobre el proyecto real.

Lee CLAUDE.md, los documentos permanentes de continuidad, el último punto de reanudación y los informes de la misión 6B.

Comprueba qué funcionalidades están realmente implementadas, verificadas y publicadas.

No reconstruyas sistemas que ya funcionan correctamente.

El propietario autoriza desarrollar, verificar, publicar y desplegar automáticamente las entregas funcionales mediante el procedimiento existente.

Publica los avances funcionales sin esperar a completar toda la misión.

Presupuesto adicional máximo: 0 euros.

Conserva versiones recuperables y actualiza permanentemente la documentación.

2. Objetivo principal

Transformar el laberinto en un ecosistema vivo.

Las criaturas deben existir independientemente del jugador.

Deben desplazarse, descansar, cazar, alimentarse, defender territorios, reaccionar ante amenazas y relacionarse con otras especies.

El mundo no debe sentirse como un escenario estático donde los enemigos solamente aparecen para atacar al jugador.

3. Auditoría de criaturas existentes

Identifica:

- Especies realmente jugables.
- Modelos y animaciones.
- Distribución territorial.
- Comportamientos.
- Ataques.
- Estadísticas.
- Botín.
- Actividad diurna y nocturna.
- Guaridas.
- Rendimiento.
- Limitaciones.

Corrige criaturas incompletas antes de contabilizarlas como terminadas.

Amplía considerablemente la variedad existente cuando los recursos y el rendimiento lo permitan.

No te limites a las criaturas de la película original.

4. Familias de criaturas

Organiza las especies mediante familias extensibles:

- Bestias cuadrúpedas.
- Reptiles.
- Criaturas anfibias.
- Insectos gigantes.
- Seres humanoides.
- Criaturas subterráneas.
- Depredadores nocturnos.
- Bestias acorazadas.
- Criaturas venenosas.
- Guardianes antiguos.
- Criaturas voladoras, cuando exista soporte adecuado.
- Seres excepcionales.

Cada familia debe presentar diferencias visuales, físicas y funcionales.

No utilices únicamente cambios de color y estadísticas.

5. Inteligencia individual

Construye o amplía una arquitectura de comportamiento reutilizable.

Cada criatura debe poder seleccionar acciones según:

- Especie.
- Salud.
- Amenazas.
- Territorio.
- Hora.
- Luz.
- Ruido.
- Presencia de otras criaturas.
- Estado de alerta.
- Necesidad de descanso.
- Oportunidades de caza.

Utiliza máquinas de estados, sistemas de utilidad o soluciones equivalentes compatibles con el motor existente.

Evita servicios externos de inteligencia artificial.

Toda la inteligencia debe funcionar localmente o mediante la arquitectura de simulación existente.

6. Ciclo natural de actividad

Las criaturas deben alternar entre actividades:

- Descansar.
- Dormir.
- Patrullar.
- Explorar.
- Alimentarse.
- Cazar.
- Defenderse.
- Huir.
- Regresar a su guarida.
- Investigar sonidos.
- Reaccionar ante amenazas.
- Reagruparse.

No todas las especies necesitan realizar todas las actividades.

Define comportamientos coherentes para cada familia.

7. Depredadores y presas

Introduce relaciones entre especies.

Algunas criaturas deben cazar a otras.

Las presas deben intentar escapar, esconderse o defenderse.

Los depredadores deben seleccionar objetivos según sus capacidades.

El jugador debe poder presenciar enfrentamientos entre criaturas sin intervenir.

Permite aprovechar estas situaciones para escapar, explorar o recoger restos.

Evita simulaciones que exterminen permanentemente toda la población de una región.

8. Manadas inteligentes

Amplía el comportamiento colectivo.

Las manadas deben poder:

- Desplazarse juntas.
- Seguir a un líder.
- Separarse temporalmente.
- Rodear objetivos.
- Cazar.
- Defender miembros.
- Retirarse.
- Reagruparse.
- Reaccionar ante la pérdida del líder.

Algunas especies pequeñas deben ser peligrosas por su número, no por una cantidad exagerada de salud individual.

Evita acumulaciones injustas de enemigos sobre el jugador.

9. Territorialidad

Asigna territorios a determinadas especies.

Las criaturas territoriales deben:

- Patrullar.
- Defender sus guaridas.
- Advertir de su presencia.
- Reaccionar ante invasores.
- Abandonar persecuciones cuando corresponda.
- Regresar a sus zonas.

Introduce conflictos ocasionales entre especies que compartan territorio.

No conviertas todo el mapa en una persecución permanente.

10. Percepción natural

Diferencia los sentidos de las criaturas.

Considera:

- Visión.
- Audición.
- Olfato simplificado.
- Sensibilidad a la luz.
- Sensibilidad al movimiento.
- Campo de visión.
- Distancia de detección.

Una criatura no debe conocer automáticamente la posición exacta del jugador.

Debe poder perderlo, investigar su última posición o abandonar la búsqueda.

Respeta obstáculos y paredes.

11. Sigilo

Aprovecha el desplazamiento agachado desarrollado anteriormente.

Permite reducir la detección mediante:

- Movimiento lento.
- Distancia.
- Obstáculos.
- Oscuridad.
- Vegetación, cuando corresponda.
- Ausencia de ruido.

Las armaduras pesadas pueden producir más ruido que las ligeras.

No conviertas el sigilo en invisibilidad automática.

Permite evitar determinados enfrentamientos mediante habilidad.

12. Reacción ante la iluminación

Conserva la linterna direccional y el farol de área.

Introduce especies que:

- Teman la luz.
- Sean atraídas por ella.
- Investiguen fuentes luminosas.
- Permanezcan indiferentes.
- Reaccionen ante cambios repentinos de iluminación.

Integra antorchas, bengalas y flechas luminosas cuando estén disponibles.

Encender una luz debe poder representar una decisión estratégica.

13. Comportamiento nocturno

La noche debe transformar significativamente el ecosistema.

Introduce:

- Depredadores exclusivamente nocturnos.
- Manadas más activas.
- Criaturas diurnas refugiándose.
- Cacerías nocturnas.
- Cambios territoriales.
- Sonidos inquietantes.
- Mayor actividad alrededor de determinadas guaridas.

No aumentes únicamente daño y salud.

La noche debe presentar encuentros y situaciones diferentes.

Conserva refugios y alternativas tácticas para sobrevivir.

14. Huellas y señales ambientales

Introduce señales que permitan anticipar la presencia de criaturas:

- Huellas.
- Arañazos.
- Huesos.
- Restos de presas.
- Vegetación dañada.
- Telarañas.
- Sonidos distantes.
- Marcas territoriales.
- Objetos abandonados.

Utiliza recursos visuales ligeros.

No todas las señales deben indicar un peligro inmediato.

El jugador debe aprender a interpretar el entorno.

15. Guaridas avanzadas

Amplía las guaridas existentes.

Pueden contener:

- Criaturas dormidas.
- Grupos familiares.
- Restos de expediciones.
- Recursos especiales.
- Materiales de fabricación.
- Objetos abandonados.
- Cofres.
- Criaturas dominantes.

Las guaridas deben diferenciarse visualmente según la especie.

Distribúyelas por todo el mundo, incluyendo lugares ocultos y caminos secundarios.

16. Encuentros dinámicos

Introduce un sistema modular de acontecimientos naturales.

Ejemplos:

- Una manada cazando.
- Dos bestias enfrentándose.
- Una criatura herida.
- Un depredador descansando.
- Una bestia transportando una presa.
- Un grupo defendiendo una guarida.
- Una criatura excepcional atravesando una región.
- Una expedición abandonada rodeada de enemigos.
- Un refugio amenazado.

Los acontecimientos deben utilizar entidades y ubicaciones reales.

No generes eventos ficticios únicamente mediante mensajes.

Evita repeticiones excesivas.

17. Criaturas excepcionales

Introduce enemigos poco frecuentes que generen encuentros memorables.

Considera:

- Bestias gigantes.
- Depredadores alfa.
- Guardianes errantes.
- Criaturas antiguas.
- Variantes de élite.
- Especies especialmente difíciles de encontrar.

Deben tener identidad propia, comportamientos diferenciados y recompensas superiores.

No conviertas todos estos enemigos en jefes obligatorios.

Reserva los grandes enfrentamientos narrativos para la misión 8.

18. Diferencias regionales

Cada bioma debe presentar un ecosistema reconocible.

Bosques:

Depredadores, manadas, presas, criaturas ocultas y territorios naturales.

Pantanos:

Reptiles, anfibios, emboscadores, insectos y criaturas adaptadas al agua.

Ruinas:

Guardianes, carroñeros, criaturas acorazadas y habitantes de estructuras antiguas.

Cavernas:

Criaturas sensibles al sonido, reptadores, insectos y depredadores de oscuridad.

Fortalezas:

Guardianes, élites, bestias territoriales y enemigos especialmente resistentes.

Adapta esta distribución a los biomas reales del proyecto.

19. Ataques diferenciados

Amplía los patrones de combate.

Considera:

- Mordiscos.
- Zarpazos.
- Embestidas.
- Saltos.
- Golpes pesados.
- Ataques rápidos.
- Barridos.
- Ataques a distancia.
- Veneno.
- Inmovilización temporal.
- Ataques coordinados.

Cada ataque importante debe ofrecer señales visuales o sonoras que permitan reaccionar.

Evita ataques inevitables o animaciones que no coincidan con el daño aplicado.

20. Heridas y reacciones

Mejora las reacciones de las criaturas ante el combate.

Considera:

- Retroceso.
- Aturdimiento.
- Pérdida temporal de equilibrio.
- Retirada.
- Protección de zonas vulnerables.
- Cambios de comportamiento con salud reducida.

Algunas criaturas heridas deben intentar escapar.

Otras pueden volverse más agresivas.

No apliques el mismo comportamiento a todas.

21. Puntos débiles

Introduce vulnerabilidades coherentes.

Ejemplos:

- Zonas sin armadura.
- Extremidades.
- Cabeza.
- Abdomen.
- Partes expuestas durante determinados ataques.
- Vulnerabilidad a fuego, luz o determinados tipos de daño.

Integra estas diferencias con las armas y flechas especiales.

El jugador debe poder aprender estrategias contra cada especie.

22. Botín y materiales de criaturas

Conserva y amplía el sistema de botín de la misión 6B.

Cada especie debe tener recompensas coherentes.

Considera:

- Pieles.
- Huesos.
- Colmillos.
- Escamas.
- Caparazones.
- Glándulas.
- Materiales especiales.
- Armas.
- Armaduras.
- Objetos recuperados de antiguas víctimas.

Los materiales deben tener utilidad real en fabricación, reparación o mejoras.

Mantén la progresión territorial.

Los primeros ocho sectores proporcionarán principalmente equipamiento básico.

Los territorios superiores ofrecerán recompensas progresivamente mejores.

23. Enciclopedia de criaturas

Amplía el diario del explorador.

Cada especie descubierta puede mostrar progresivamente:

- Nombre.
- Representación visual.
- Bioma.
- Nivel de amenaza.
- Comportamientos observados.
- Horarios de actividad.
- Materiales conocidos.
- Vulnerabilidades descubiertas.
- Encuentros.
- Derrotas.

No reveles toda la información antes de descubrirla.

El conocimiento debe convertirse en una forma adicional de progresión.

24. Escuadras y ecosistemas

Los compañeros NPC forman parte de las partidas normales.

Deben reaccionar inteligentemente ante las nuevas criaturas.

Permite que:

- Detecten amenazas.
- Adviertan al jugador.
- Investiguen rastros.
- Eviten enemigos demasiado poderosos.
- Organicen ataques.
- Protejan compañeros.
- Investiguen guaridas.
- Recojan botín.
- Regresen con información.

Conserva las órdenes de exploración autónoma y división en escuadras.

No vuelvas a convertirlos en seguidores pasivos.

25. Población y regeneración

Implementa un sistema regional de población.

Controla:

- Cantidad de criaturas.
- Especies disponibles.
- Territorios.
- Horarios.
- Guaridas.
- Mortalidad.
- Reapariciones.
- Migraciones simplificadas.
- Encuentros especiales.

Las criaturas derrotadas no deben reaparecer inmediatamente delante del jugador.

Permite que las regiones recuperen población progresivamente.

Evita explotaciones de botín mediante reapariciones repetitivas.

26. Simulación distante

El ecosistema debe continuar existiendo sin renderizar todo el laberinto.

Utiliza niveles de simulación:

Cerca del jugador:

Inteligencia, animaciones, navegación y combate completos.

Distancia intermedia:

Actualizaciones reducidas y comportamiento simplificado.

Sectores alejados:

Simulación lógica de poblaciones, territorios, desplazamientos y acontecimientos.

Respeta las conexiones reales del mundo.

No generes descubrimientos o combates imposibles.

27. Sonido ambiental

Cada región debe tener identidad acústica.

Incorpora:

- Rugidos distantes.
- Pisadas.
- Respiraciones.
- Avisos territoriales.
- Sonidos de manadas.
- Criaturas desplazándose.
- Actividad nocturna.
- Sonidos de combate entre especies.

Utiliza audio espacial cuando sea compatible.

Evita sonidos estridentes, repetitivos o excesivamente largos.

Limita voces simultáneas y evita duplicaciones de audio en cooperativo.

28. Preparación online

Conserva el cooperativo existente.

Prepara las criaturas y acontecimientos para futuras expediciones con jugadores reales y NPC.

Utiliza identificadores estables.

Evita que cada cliente genere independientemente criaturas incompatibles.

Define qué estados requieren sincronización y autoridad del servidor.

Prepara la sincronización de:

- Apariciones.
- Posiciones.
- Salud.
- Ataques.
- Muertes.
- Botín.
- Eventos.
- Guardianes.

No desarrolles todavía un MMO ni contrates servicios adicionales.

29. Recursos gratuitos

Investiga modelos, animaciones, sonidos y materiales gratuitos en repositorios y bibliotecas compatibles.

Verifica individualmente:

- Descarga real.
- Licencia.
- Permiso de distribución.
- Atribución.
- Compatibilidad.
- Calidad.
- Peso.
- Rendimiento.

No utilices recursos protegidos de otros videojuegos.

No incorpores recursos de licencia desconocida.

30. Rendimiento obligatorio

Prioriza teléfonos modestos.

Optimiza:

- Navegación.
- Inteligencia.
- Animaciones.
- Colisiones.
- Percepción.
- Manadas.
- Luces.
- Sonidos.
- Partículas.
- Poblaciones.
- Simulación distante.

Utiliza LOD, reutilización de entidades, materiales compartidos, consultas espaciales y actualizaciones escalonadas.

Conserva una imagen nítida en calidad baja.

No mantengas todo el ecosistema renderizado simultáneamente.

31. Pruebas de experiencia

Realiza expediciones prolongadas durante el día y la noche.

Comprueba:

- Frecuencia de encuentros.
- Variedad de especies.
- Cacerías naturales.
- Comportamiento de manadas.
- Criaturas descansando.
- Territorialidad.
- Sigilo.
- Reacciones a la luz.
- Guaridas.
- Botín.
- Criaturas excepcionales.
- Compañeros autónomos.
- Diferencias regionales.
- Rendimiento.

Comprueba que el jugador puede encontrar criaturas sin que estas hayan aparecido exclusivamente para perseguirlo.

Verifica las cuatro dificultades, partidas anteriores, persistencia, fabricación, mapa, controles y cooperativo.

No inventes resultados.

32. Publicación automática

Publica las ampliaciones funcionales progresivamente.

Ejecuta la regresión correspondiente antes de cada despliegue.

Actualiza el service worker.

Verifica la versión servida en producción.

Regenera MazeRunner.html y la APK siguiendo el procedimiento existente.

Conserva versiones recuperables.

No declares verificado el rendimiento físico en móviles si solamente se ha probado en un entorno automatizado.

33. Continuidad e informe final

Actualiza toda la documentación permanente.

Guarda código, decisiones, recursos, licencias, pruebas y puntos de reanudación.

Comunica al propietario:

- Enlace actualizado.
- Commit publicado.
- Cantidad real de especies jugables.
- Nuevas criaturas.
- Comportamientos implementados.
- Encuentros especiales.
- Guaridas.
- Materiales y recompensas.
- Diferencias entre día y noche.
- Rendimiento.
- Limitaciones reales.

Si existe un bloqueo importante, prepara un mensaje independiente para ChatGPT.

En caso contrario, finaliza indicando:

«MISIÓN 6C COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 7: clases, habilidades, especializaciones y combate avanzado».

No comiences automáticamente la misión 7.

DIRECTRIZ FINAL:

El laberinto debe sentirse vivo incluso cuando el jugador permanece quieto.

Las criaturas deben tener su propia existencia, sus propias amenazas y sus propios comportamientos.

El jugador debe sentir que está entrando en un ecosistema desconocido y peligroso, no simplemente recorriendo un escenario lleno de enemigos programados para perseguirlo.
