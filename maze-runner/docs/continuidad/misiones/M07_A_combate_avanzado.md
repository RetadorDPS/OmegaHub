# MISIÓN 7A — Combate avanzado, realismo físico y control del personaje (encargo literal)

Recibido el 2026-12-11, después del cierre de la 6C. Texto copiado tal cual.

---

MISIÓN 7A — COMBATE AVANZADO, REALISMO FÍSICO Y CONTROL DEL PERSONAJE

1. Continuidad y prioridades

Continúa sobre el proyecto real después de finalizar la misión 6C.

Consulta CLAUDE.md, el último punto de reanudación y la documentación necesaria.

El propietario autoriza desarrollar, verificar, publicar y desplegar automáticamente esta misión.

Presupuesto adicional: 0 euros.

Optimiza el consumo de recursos y el tiempo de desarrollo.

No dediques esta misión a perfeccionar la navegación autónoma de las escuadras. Conserva lo existente, pero aplaza sus mejoras avanzadas.

No amplíes el mapa ni desarrolles todavía nuevas clases.

La prioridad absoluta es mejorar la experiencia directa del jugador.

2. Auditoría del combate actual

Inspecciona los sistemas reales de:

- Movimiento.
- Animaciones.
- Ataques.
- Colisiones.
- Detección de impactos.
- Aguante.
- Bloqueo.
- Armas.
- Armaduras.
- Cámara.
- Controles táctiles.
- Comportamiento de enemigos durante el combate.

Identifica las causas estructurales de los problemas.

Reutiliza lo que funciona correctamente.

No reconstruyas sistemas innecesariamente.

3. Agarre profesional de armas

Este problema continúa apareciendo después de intervenciones anteriores.

No apliques nuevamente correcciones superficiales.

Construye o perfecciona un sistema centralizado de agarre compatible con todas las familias de armas.

Comprueba:

- Posición de las manos.
- Orientación de muñecas.
- Articulación de brazos.
- Contacto de los dedos.
- Anclajes.
- Empuñaduras.
- Armas de una y dos manos.
- Transiciones entre posturas.

Durante la exploración, las espadas, machetes y hachas deben mantenerse en posiciones naturales y relajadas, generalmente hacia abajo, cuando corresponda.

Durante el combate deben adoptar posturas coherentes con su utilización.

Utiliza cinemática inversa o restricciones equivalentes cuando sea viable.

Evita armas flotantes, brazos atravesados y empuñaduras incorrectas.

Verifica visualmente cada familia de armas.

4. Colisiones físicas reales

Corrige los problemas de personajes atravesando enemigos, muros y objetos.

Diferencia claramente:

- Colisiones físicas.
- Volúmenes de detección de ataques.
- Zonas vulnerables.
- Colisiones ambientales.

Los enemigos deben ocupar un espacio físico coherente con su tamaño.

El jugador no debe atravesarlos libremente.

Implementa separación natural entre personajes, evitando empujones exagerados, vibraciones y bloqueos permanentes.

Revisa las colisiones durante ataques, esquivas, saltos, escaladas y desplazamientos agachados.

Utiliza comprobaciones de movimiento continuo cuando sean necesarias para evitar atravesar obstáculos durante movimientos rápidos.

5. Movimiento durante el combate

El personaje debe conservar una movilidad natural.

Mejora:

- Desplazamiento lateral.
- Retroceso.
- Aproximación.
- Cambios de dirección.
- Rotación hacia amenazas.
- Transiciones entre exploración y combate.
- Movimiento con armas preparadas.
- Recuperación después de ataques.

Evita movimientos robóticos, deslizamientos y rotaciones instantáneas artificiales.

El jugador debe mantener el control sin que las animaciones lo bloqueen innecesariamente.

6. Sistema avanzado de ataques

Introduce o perfecciona:

- Ataques ligeros.
- Ataques pesados.
- Ataques consecutivos.
- Ataques direccionales cuando sean apropiados.
- Ataques cargados.
- Contraataques.
- Ataques durante desplazamientos compatibles.

Cada ataque debe tener fases coherentes de preparación, ejecución, impacto y recuperación.

El daño debe producirse cuando el arma realmente alcanza al enemigo.

Evita impactos invisibles y ataques que dañen antes de que termine el movimiento correspondiente.

7. Identidad de cada familia de armas

Cada arma debe sentirse diferente al utilizarla.

Dagas:

Rápidas, precisas, alcance reducido y bajo consumo de aguante.

Espadas:

Equilibrio entre velocidad, alcance y daño.

Machetes:

Ataques directos, prácticos y contundentes.

Hachas:

Mayor impacto, peso y recuperación.

Mazas y martillos:

Golpes contundentes, aturdimiento y utilidad contra enemigos acorazados.

Lanzas:

Mayor alcance, ataques de precisión y control de distancia.

Arcos:

Combate a distancia, precisión, preparación y movilidad.

Escudos:

Protección, bloqueo y oportunidades defensivas.

Adapta las familias al equipamiento realmente existente.

No limites sus diferencias a estadísticas numéricas.

8. Combinaciones de ataques

Introduce secuencias de combate naturales.

Permite encadenar ataques compatibles mediante ventanas de entrada.

Considera:

- Ataque ligero seguido de ligero.
- Ataque ligero seguido de pesado.
- Bloqueo seguido de contraataque.
- Esquiva seguida de ataque.
- Ataques consecutivos específicos de determinadas armas.

No permitas combinaciones infinitas sin coste ni recuperación.

El sistema debe ser accesible desde controles táctiles sencillos.

Prepara una arquitectura extensible para las futuras habilidades de clase.

9. Esquivas y evasión

Implementa o mejora las esquivas.

Considera:

- Paso lateral.
- Retroceso rápido.
- Rodamiento cuando corresponda.
- Evasión direccional.

Relaciona la distancia y velocidad con el equipamiento, peso y aguante.

Evita atravesar muros, enemigos y obstáculos.

Las posibles ventanas de invulnerabilidad deben ser breves, controladas y coherentes con el equilibrio.

La evasión debe recompensar la habilidad y la anticipación.

10. Bloqueo y contraataque

Mejora las capacidades defensivas.

Considera:

- Bloqueo con escudo.
- Bloqueo con armas compatibles.
- Consumo de aguante.
- Ruptura de guardia.
- Bloqueo oportuno.
- Contraataque después de una defensa precisa.

Diferencia los ataques bloqueables de aquellos que requieren esquivar.

Utiliza señales visuales y sonoras comprensibles.

No conviertas el bloqueo en protección ilimitada.

11. Sensación de impacto

Cada golpe debe transmitir peso y contacto.

Trabaja en:

- Reacción del enemigo.
- Retroceso proporcional.
- Sonidos según materiales.
- Efectos de contacto.
- Reacciones de armaduras.
- Aturdimiento cuando corresponda.
- Vibración opcional en dispositivos compatibles.
- Pausas de impacto muy breves cuando mejoren la sensación.

Evita efectos exagerados, movimientos de cámara molestos y partículas que impidan ver el combate.

Un arma pesada debe sentirse pesada.

Un arma rápida debe sentirse rápida.

12. Combate contra criaturas

Aprovecha los enemigos desarrollados en la misión 6C.

Adapta el combate a sus dimensiones, anatomía y comportamientos.

Mejora:

- Distancias de ataque.
- Posicionamiento.
- Reacciones al daño.
- Ataques anunciados.
- Ventanas de oportunidad.
- Recuperación.
- Vulnerabilidades.
- Coordinación de grupos.

Evita que todas las criaturas ataquen simultáneamente desde la misma posición.

Conserva su peligrosidad y variedad.

El combate debe exigir decisiones, no solamente pulsar repetidamente el botón de ataque.

13. Tiro con arco profesional

Revisa profundamente el arco.

Corrige:

- Agarre.
- Posición de ambas manos.
- Orientación del arco.
- Tensión de la cuerda.
- Colocación de la flecha.
- Animación de preparación.
- Liberación.
- Trayectoria.
- Detección de impactos.

Permite apuntar cómodamente hacia ambos lados de la pantalla.

Revisa el problema de los controles demasiado próximos al borde derecho.

El jugador debe poder desplazarse, apuntar y disparar utilizando entradas multitáctiles independientes.

Conserva las flechas especiales y sus propiedades.

Diferencia disparos rápidos y preparados cuando resulte apropiado.

14. Cámara de combate

Conserva exclusivamente la tercera persona como cámara normal de juego.

Perfecciona su comportamiento durante:

- Combate cercano.
- Apuntado con arco.
- Esquivas.
- Enfrentamientos contra criaturas grandes.
- Combates contra varios enemigos.
- Corredores estrechos.
- Aproximación a muros.

Corrige intersecciones con paredes y superficies blanquecinas provocadas por problemas de cámara o renderizado, si se confirma esa causa.

Utiliza ajustes suaves y adaptativos de distancia, altura y orientación.

Considera un sistema opcional de fijación de objetivos que no limite innecesariamente el control manual.

La cámara nunca debe convertirse en el principal obstáculo durante un enfrentamiento.

15. Combate en espacios estrechos

El laberinto contiene corredores reducidos.

Conserva esa característica, pero mejora la comodidad.

Evita:

- Personajes superpuestos.
- Enemigos atravesando muros.
- Cámara atrapada.
- Pérdida constante de visibilidad.
- Bloqueos injustos.
- Ataques que atraviesan obstáculos sólidos.

Considera el espacio disponible para determinados ataques amplios.

Las armas cortas pueden ofrecer ventajas en lugares estrechos, mientras que las largas pueden resultar más eficaces en espacios abiertos.

No introduzcas restricciones excesivamente frustrantes.

16. Aguante y equilibrio

Relaciona el consumo de aguante con:

- Ataques.
- Esquivas.
- Bloqueos.
- Peso del equipamiento.
- Carrera.
- Movimientos exigentes.

Permite recuperar aguante mediante decisiones tácticas.

Evita situaciones en las que el jugador quede completamente indefenso durante periodos excesivos.

Respeta las cuatro dificultades existentes.

No reduzcas indiscriminadamente la peligrosidad de los enemigos.

La dificultad debe depender también de la habilidad, preparación y estrategia.

17. Controles móviles

Revisa la distribución actual de botones.

No añadas un botón independiente para cada nueva acción.

Utiliza controles contextuales, pulsaciones mantenidas y combinaciones sencillas cuando sean apropiadas.

Mantén:

- Espacio suficiente para controlar la cámara.
- Iconografía profesional y coherente.
- Botones accesibles.
- Márgenes seguros.
- Compatibilidad multitáctil.
- Personalización existente.

Evita sobrecargar la pantalla.

Prepara espacio para las futuras habilidades de clase sin incorporarlas todavía.

18. Calidad visual de las animaciones

Investiga soluciones gratuitas y compatibles con el motor existente.

Prioriza:

- Animaciones de combate.
- Transiciones.
- Posturas.
- Contacto de pies con el suelo.
- Transferencia de peso.
- Movimiento de torso.
- Coordinación de brazos.
- Recuperación después de ataques.

Verifica licencias y permisos de distribución.

No incorpores animaciones incompatibles que empeoren la experiencia.

La reconstrucción artística general de personajes, armaduras y escenarios se abordará posteriormente.

19. Arquitectura para la misión 7B

Prepara los sistemas de combate para incorporar posteriormente:

- Guerrero.
- Arquero.
- Mago.
- Especializaciones.
- Habilidades activas.
- Habilidades pasivas.
- Árboles de progresión.
- Efectos temporales.
- Tiempos de reutilización.

No desarrolles todavía todas estas funcionalidades.

Evita codificar el combate de forma que solamente pueda funcionar con una clase o arma concreta.

20. Rendimiento

Prioriza dispositivos móviles modestos.

Optimiza las colisiones, animaciones, detección de impactos, efectos y cálculos de combate.

Evita comprobaciones globales innecesarias.

Utiliza consultas espaciales y actualizaciones eficientes.

Conserva la nitidez visual.

No sacrifiques la fluidez para incorporar efectos puramente decorativos.

21. Pruebas reales

Realiza pruebas de combate:

- Contra una criatura.
- Contra grupos.
- Contra enemigos grandes.
- En espacios abiertos.
- En corredores estrechos.
- Durante el día.
- Durante la noche.
- Con diferentes familias de armas.
- Con diferentes armaduras.
- En las cuatro dificultades.

Comprueba visualmente el agarre de armas, contacto físico, animaciones, impactos, esquivas, bloqueos y cámara.

Verifica que los ataques no atraviesan paredes injustificadamente.

Comprueba que las partidas anteriores, inventarios, fabricación, botín, parkour, mapa y cooperativo siguen funcionando.

No declares solucionados problemas visuales únicamente mediante pruebas de compilación.

22. Publicación y continuidad

Publica automáticamente cuando la entrega esté funcional y verificada.

Conserva una versión recuperable anterior al despliegue.

Actualiza el service worker y verifica producción.

Regenera MazeRunner.html y la APK mediante el procedimiento existente.

Actualiza la documentación permanente de continuidad sin generar informes redundantes.

Comunica brevemente:

- Cambios principales.
- Enlace actualizado.
- Commit publicado.
- Pruebas realizadas.
- Limitaciones reales.
- Problemas pendientes.

No declares verificado el rendimiento físico en móviles si no se ha probado en ellos.

Si existe un bloqueo importante, prepara un mensaje independiente para ChatGPT.

En caso contrario, finaliza indicando:

«MISIÓN 7A COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 7B: clases, habilidades y evolución del personaje».

No comiences automáticamente la siguiente misión.

DIRECTRIZ FINAL:

El combate debe resultar entretenido por sí mismo.

El jugador debe sentir que controla un personaje físicamente creíble, que cada arma tiene personalidad y que derrotar a una criatura depende de sus decisiones, equipamiento y habilidad.

Prioriza calidad sobre cantidad.
