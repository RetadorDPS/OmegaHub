<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-09 (relevo 2, tras el cierre de la M4). No editar: es la fuente original. -->

Nota previa del propietario, enviada con la misión: «La mecánica del juego tiene q provenir de nosotros,tiene q ser original .»

MISIÓN 5 — PARTE A/2

Calidad del personaje, agarre de armas y animaciones

1. Continuidad y auditoría previa

Continúa sobre el proyecto real, partiendo del commit 95cfc79 o de la rama de trabajo correspondiente si existen cambios posteriores.

La misión 4 está publicada en producción y el service worker tiene la versión f4m4b.

Revisa el informe docs/fase4/INFORME_M4B.md, los documentos de continuidad y el código existente.

Mantén el protocolo de autonomía, auditoría, corrección y relevo entre agentes.

Guarda puntos de control recuperables durante toda la ejecución, sin esperar al final de la misión.

2. Resolución de preguntas pendientes

P-03: conserva el código del ranking antiguo de Supabase. Investiga su estado y documenta qué acceso necesitas. No elimines el sistema ni crees uno duplicado.

P-M4-5: tienes autorización para mejorar los nombres visibles de los sectores para que sean coherentes con sus biomas. Conserva los identificadores internos y la compatibilidad con partidas existentes.

P-M4-6: investiga la procedencia y licencia de models/nature.glb y las texturas nat_bark y nat_leaves. No inventes su procedencia. Si no puedes verificar sus derechos de uso y distribución, busca sustitutos gratuitos compatibles y documenta la decisión.

P-M4-10: conserva el problema de rendimiento registrado. Investiga oportunidades de evitar la construcción anticipada de decoración innecesaria sin alterar el mundo generado.

No interpretes las mediciones del contenedor sin GPU como pruebas concluyentes del rendimiento en móviles físicos.

3. Problema visual prioritario

Actualmente, el personaje presenta problemas importantes al portar armas.

Cuando camina con una espada, machete, hacha u otra arma, la posición resulta demasiado rígida y elevada.

El arma apunta excesivamente hacia arriba, atraviesa partes del brazo o del cuerpo y no parece estar siendo sujetada de manera natural.

El arco también presenta problemas de intersección con el cuerpo, incluyendo su cuerda.

Estos detalles deben corregirse antes de seguir ampliando el sistema de equipamiento.

No quiero armas flotantes, manos separadas de las empuñaduras ni posturas artificiales.

4. Investigación técnica y visual

Investiga referencias de animaciones de personajes de videojuegos profesionales.

Busca específicamente:

- One-handed sword locomotion.
- Sword low ready stance.
- Relaxed sword idle.
- Melee weapon grip animation.
- Two-handed weapon locomotion.
- Axe carrying animation.
- Archer bow idle.
- Bow locomotion animation.
- Bow draw and release animation.
- Spear locomotion.
- Weapon attachment sockets.
- Hand inverse kinematics.
- Animation blending.
- Weapon clipping prevention.
- Upper body animation layers.

Investiga documentación, ejemplos, repositorios de GitHub y recursos gratuitos.

Adapta las soluciones al motor real del proyecto.

Presupuesto: 0 euros.

Verifica individualmente las licencias y disponibilidad de cualquier recurso incorporado.

5. Auditoría del personaje y sus animaciones

Inspecciona:

- Modelo del personaje.
- Esqueleto.
- Huesos de manos y brazos.
- Muñecas.
- Hombros.
- Codos.
- Dedos, si el modelo dispone de ellos.
- Puntos de anclaje de armas.
- Orientaciones locales.
- Escalas.
- Pivotes.
- Animaciones actuales.
- Transiciones.
- Sistema de movimiento.
- Sistema de combate.
- Equipamiento y desequipamiento.

Identifica la causa real de las intersecciones.

Determina si proceden de una orientación incorrecta, una animación incompatible, un pivote defectuoso, una escala incorrecta o una combinación de factores.

No apliques una rotación global indiscriminada a todas las armas.

6. Sistema modular de agarre

Crea o consolida un sistema reutilizable de configuración visual por arma y familia de armas.

Cada arma debe poder definir:

- Punto de agarre.
- Mano principal.
- Mano secundaria cuando corresponda.
- Posición local.
- Rotación local.
- Orientación de muñeca.
- Escala visual.
- Longitud.
- Punto de equilibrio visual.
- Postura en reposo.
- Postura al caminar.
- Postura al correr.
- Postura de combate.
- Configuración de ataque.
- Configuración de bloqueo.
- Posición al guardarla.

Utiliza configuraciones por familia con ajustes individuales cuando sea necesario.

El objetivo es que añadir una espada nueva no obligue a reprogramar las animaciones completas del personaje.

7. Espadas y machetes

Corrige prioritariamente estas armas.

Durante el desplazamiento:

- La mano debe sujetar realmente la empuñadura.
- El brazo debe adoptar una postura natural.
- El codo debe mantener una flexión razonable.
- El arma debe orientarse hacia abajo y ligeramente hacia el exterior del cuerpo.
- La muñeca no debe presentar giros artificiales.
- La hoja no debe atravesar el antebrazo, el torso ni las piernas.
- El movimiento debe acompañar la marcha del personaje.

No mantengas la espada rígida y vertical durante todo el desplazamiento.

Diferencia entre una postura relajada de exploración y una postura preparada para combatir.

8. Hachas, mazas y armas pesadas

Adapta las posturas a sus dimensiones y peso visual.

Evita reutilizar exactamente la misma configuración de una espada ligera.

El personaje debe transmitir que sostiene un objeto con peso.

Cuando corresponda, utiliza agarres a dos manos.

La cabeza del arma y el mango no deben atravesar el cuerpo.

9. Lanzas y armas largas

Prepara configuraciones específicas para armas de gran longitud.

Controla:

- Orientación durante el desplazamiento.
- Distancia respecto al cuerpo.
- Posición de ambas manos cuando corresponda.
- Intersecciones con piernas y hombros.
- Posturas de ataque.
- Transiciones de reposo a combate.

No fuerces la misma animación utilizada por espadas o machetes.

10. Arcos

Corrige integralmente la representación del arco.

Durante el desplazamiento:

- Debe sujetarse por la empuñadura.
- Debe permanecer separado del cuerpo.
- La cuerda debe ser visible.
- El arco no debe atravesar el torso ni las piernas.
- La postura debe resultar natural.

Durante el combate:

- Una mano sostiene el arco.
- La otra mano alcanza y tensa la cuerda.
- La flecha debe alinearse correctamente.
- La cuerda debe acompañar el movimiento de tensado.
- El punto de anclaje de la mano debe ser coherente.
- La liberación debe estar sincronizada con el disparo.
- La cuerda debe regresar a su posición de reposo.

Si el modelo actual no permite deformar correctamente la cuerda, investiga una solución compatible y ligera.

No permitas que la cuerda permanezca atravesando el cuerpo.

11. Armas a dos manos

Prepara un sistema compatible con armas que requieren ambas manos.

La mano principal controla el arma y la secundaria mantiene contacto con su punto de agarre correspondiente.

Investiga cinemática inversa o restricciones esqueléticas si el motor y el rendimiento lo permiten.

Evita manos flotantes o separadas del mango.

No sacrifiques el rendimiento móvil utilizando soluciones innecesariamente complejas.

12. Animaciones de desplazamiento

Revisa el comportamiento del personaje equipado durante:

- Reposo.
- Caminata.
- Trote.
- Carrera.
- Giros.
- Cambios de dirección.
- Retroceso.
- Desplazamientos laterales, si existen.
- Agotamiento.
- Ataques.
- Bloqueos.
- Equipamiento.
- Desequipamiento.
- Transiciones de combate.

Las armas deben acompañar el movimiento del personaje.

No deben permanecer rígidas mientras el cuerpo realiza una animación diferente.

Utiliza mezclas de animaciones, capas del tren superior o soluciones equivalentes cuando sean compatibles.

Conserva las mejoras anteriores de movimiento y cámara.

13. Prevención de intersecciones

Implementa una estrategia razonable para evitar que las armas atraviesen al personaje.

Considera:

- Puntos de agarre correctamente configurados.
- Ajustes por familia de armas.
- Posturas específicas.
- Restricciones de articulaciones.
- Cinemática inversa.
- Volúmenes simplificados de comprobación.
- Correcciones durante transiciones.

No es necesario implementar una simulación física costosa para cada arma.

Distingue las intersecciones accidentales de los movimientos intencionales de un ataque.

Evita corregir un problema visual provocando vibraciones, movimientos bruscos o deformaciones del personaje.

14. Preparación para equipamiento futuro

La misión 6 incorporará sistemas avanzados de armas, armaduras, rarezas, fabricación, herrería, mejoras y combinación de objetos.

Prepara esta arquitectura para admitir:

- Espadas cortas.
- Espadas largas.
- Machetes.
- Hachas.
- Mazas.
- Dagas.
- Lanzas.
- Arcos.
- Armas a dos manos.
- Escudos.
- Bastones.
- Armas de diferentes dimensiones.
- Variantes de modelos.

No implementes todavía todo el catálogo futuro.

Corrige primero las armas que ya existen y deja una infraestructura reutilizable.

15. Herramienta interna de calibración

Si resulta conveniente, crea una herramienta de desarrollo para inspeccionar y ajustar armas.

Debe permitir visualizar:

- Huesos.
- Pivotes.
- Puntos de agarre.
- Orientaciones.
- Posiciones locales.
- Animaciones.
- Diferentes ángulos de cámara.
- Intersecciones relevantes.

Permite ajustar configuraciones sin tener que modificar manualmente múltiples archivos.

Esta herramienta no debe aparecer en la versión normal del juego.

16. Revisión de otros detalles visuales

Aprovecha esta fase para detectar y corregir problemas relacionados:

- Manos separadas de objetos.
- Armas flotantes.
- Accesorios atravesando el cuerpo.
- Escalas desproporcionadas.
- Posturas rígidas.
- Transiciones bruscas.
- Brazos deformados.
- Animaciones incompatibles.
- Objetos mal posicionados al equiparlos.

No rediseñes completamente el personaje si no es necesario.

Preserva su identidad visual y las funcionalidades existentes.

17. Rendimiento móvil

Las mejoras deben funcionar en dispositivos modestos.

Evita:

- Actualizaciones esqueléticas innecesarias.
- Cálculos complejos para personajes lejanos.
- Duplicación de modelos.
- Asignaciones constantes de memoria.
- Sistemas físicos excesivos.
- Dependencias pesadas.

Conserva la nitidez visual en calidad baja.

Mide el impacto de las soluciones incorporadas.

18. Pruebas visuales obligatorias

No consideres suficiente que el código compile.

Genera capturas o secuencias visuales del personaje con las armas existentes.

Comprueba las posturas desde:

- Frente.
- Espalda.
- Lateral izquierdo.
- Lateral derecho.
- Vista de tres cuartos.
- Cámara habitual de juego.

Realiza comprobaciones durante reposo, desplazamiento y combate.

Comprueba especialmente el machete, las espadas, las hachas y el arco.

Si dispones de herramientas automatizadas, captura diferentes fotogramas de las animaciones para detectar intersecciones que no sean visibles en reposo.

Documenta las limitaciones reales de las pruebas.

19. Regresión general

Comprueba que no se han roto:

- Movimiento.
- Cámara.
- Combate.
- Daño.
- Inventario.
- Equipamiento.
- Guardado.
- Cuatro dificultades.
- Biomas.
- Exploración.
- Cooperativo existente.
- Archivo único MazeRunner.html.
- Compilación web.
- Generación de APK.

Mantén la compatibilidad con partidas anteriores.

No declares resultados de pruebas que no hayas ejecutado.

20. Continuidad y cierre

Actualiza el sistema permanente de continuidad y relevo entre agentes.

Conserva el código real y la documentación en una rama recuperable.

Registra los puntos de control durante el desarrollo.

Documenta:

- Problemas encontrados.
- Causas identificadas.
- Soluciones implementadas.
- Armas corregidas.
- Animaciones modificadas.
- Capturas de comprobación.
- Resultados de pruebas.
- Impacto en rendimiento.
- Limitaciones.
- Próximo punto de trabajo.

Si existe un bloqueo importante, prepara un mensaje independiente para ChatGPT.

Si no existen bloqueos, comunica:

«MISIÓN 5 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: supervivencia, refugios, descanso, equilibrio táctico y mapa».

No comiences automáticamente la parte B.

El objetivo es que el personaje parezca un guerrero que realmente utiliza sus armas, no un modelo al que simplemente se le han pegado objetos en las manos.
