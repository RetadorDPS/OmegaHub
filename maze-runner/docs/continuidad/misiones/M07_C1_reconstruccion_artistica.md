<!-- Recibido 2026-12-12 (UTC). Texto íntegro del propietario, sin editar. -->

MISIÓN 7C — PARTE 1/2

RECONSTRUCCIÓN ARTÍSTICA DE PERSONAJES, EQUIPAMIENTO Y CRIATURAS

1. Continuidad

Continúa sobre el proyecto real:

Repositorio: RetadorDPS/OmegaHub.
Rama: claude/funny-edison-k3a4i4.
Directorio: maze-runner/.

ChatGPT ha consultado directamente el repositorio y conoce el cierre de la misión 7B, commit df7204f, versión f7b2.

Comprueba si existen commits posteriores.

El motor actual es Three.js r169. Conserva el motor, la arquitectura modular y las funcionalidades existentes.

No modifiques los otros productos del monorepositorio.

El propietario autoriza desarrollar, verificar, publicar y desplegar automáticamente esta entrega.

Presupuesto adicional: 0 euros.

2. Objetivo artístico

Elevar considerablemente la calidad gráfica del juego.

Abandonar progresivamente la apariencia de prototipo y conseguir una identidad visual propia de un videojuego profesional de supervivencia, exploración y fantasía oscura.

Priorizar:

- Realismo estilizado.
- Proporciones naturales.
- Materiales creíbles.
- Siluetas reconocibles.
- Animaciones fluidas.
- Coherencia artística.
- Rendimiento móvil.

No confundir realismo con utilizar modelos excesivamente pesados.

3. Auditoría visual real

Antes de modificar, genera capturas reales del juego utilizando el procedimiento de navegador existente.

Inspecciona:

- Personajes de la fogata.
- Personaje principal.
- NPC.
- Compañeros.
- Guerrero, arquero y mago.
- Armas básicas y avanzadas.
- Armaduras.
- Criaturas pequeñas y grandes.
- Custodio.
- Combate.
- Movimiento y parkour.

Identifica qué elementos son modelos externos, cuáles son procedurales y cuáles utilizan geometrías provisionales.

No vuelvas a implementar correcciones que ya funcionen.

4. Investigación de recursos

Investiga activamente recursos gratuitos en GitHub, OpenGameArt, Quaternius, Sketchfab, Poly Haven, ambientCG y otros repositorios compatibles.

Busca modelos GLB/glTF, materiales PBR, texturas, esqueletos y animaciones.

Verifica individualmente:

- Descarga realmente gratuita.
- Licencia.
- Permiso de modificación y distribución.
- Compatibilidad.
- Tamaño.
- Calidad.
- Coste de renderizado.

No utilices recursos de pago, extraídos ilegalmente de videojuegos comerciales o con licencias desconocidas.

Investiga también los recursos ya incorporados cuya licencia continúa pendiente.

5. Reconstrucción de personajes humanos

Los humanos deben recibir especial atención.

Mejora:

- Anatomía.
- Proporciones corporales.
- Rostros.
- Manos.
- Cabello.
- Barba.
- Ojos.
- Piel.
- Ropa.
- Botas.
- Accesorios.

Evita personajes con apariencia de muñecos rígidos, cuerpos desproporcionados o rostros excesivamente artificiales.

Si encuentras una base humana gratuita de calidad superior, estudia su adaptación al sistema actual de esqueletos, animaciones, equipamiento e IK.

No sustituyas indiscriminadamente los personajes sin comprobar compatibilidad.

6. Personajes de la fogata

Reconstruye visualmente a los Primeros y demás personajes presentes en el Área.

Diferéncialos mediante edad aparente, complexión, rostro, cabello, ropa y personalidad.

Conserva y mejora actorlife.js y las animaciones existentes de respiración, mirada, descanso y conversación.

Deben parecer supervivientes reales de ese mundo.

Mejora especialmente sus posturas al sentarse y levantarse.

7. Sistema humano reutilizable

Utiliza una arquitectura compartida para:

- Jugador.
- NPC.
- Compañeros.
- Personajes de futuras regiones.
- Jugadores cooperativos.

Permite variantes visuales sin duplicar innecesariamente modelos completos, esqueletos y texturas.

Prepara futuras personalizaciones sin construir todavía un editor complejo de personajes.

8. Calidad de las armas

Audita el catálogo real, que según la documentación de 7B contiene 63 armas.

Prioriza las armas más utilizadas y aquellas cuya apariencia sea claramente deficiente.

Mejora:

- Espadas.
- Machetes.
- Dagas.
- Hachas.
- Mazas.
- Martillos.
- Lanzas.
- Arcos.
- Escudos.
- Bastones mágicos.

Las hojas deben parecer metálicas, los mangos deben tener materiales creíbles y las proporciones deben corresponder al tipo de arma.

No hagas que todas las armas sean exageradamente grandes.

Diferencia visualmente el equipamiento básico del avanzado.

9. Identidad visual del equipamiento

Un arma superior debe poder reconocerse visualmente sin necesidad de consultar sus estadísticas.

Utiliza diferencias en:

- Forma.
- Material.
- Construcción.
- Grabados.
- Acabado.
- Ornamentación.
- Desgaste.
- Componentes.

Reserva los efectos luminosos para objetos que realmente los justifiquen.

Evita convertir todas las armas avanzadas en objetos brillantes de colores.

10. Agarre y animaciones

Revisa el sistema existente de grips.js, data/grips.js, strikes.js y las capas de IK.

La misión 7A ya introdujo mejoras importantes. No las destruyas.

Comprueba visualmente:

- Armas de una mano.
- Armas de dos manos.
- Arcos tensados.
- Escudos.
- Bastones.
- Posturas relajadas.
- Ataques ligeros y pesados.
- Esquivas.
- Bloqueos.
- Desplazamiento.
- Parkour.

Corrige cualquier penetración evidente entre armas, manos, brazos y torso.

El arma debe parecer sostenida físicamente, no pegada al personaje.

11. Armaduras

Mejora la calidad de las armaduras existentes.

Utiliza materiales diferenciados:

- Tela.
- Cuero.
- Hierro.
- Acero.
- Hueso.
- Materiales regionales.
- Componentes excepcionales.

Conserva los conjuntos, estadísticas, rarezas y reglas de equipamiento.

Comprueba que las piezas equipadas se representan realmente sobre el personaje.

Evita hombreras flotantes, cascos mal colocados, piezas que atraviesan el torso y deformaciones durante el movimiento.

12. Identidad de las clases

Guerrero, arquero y mago deben distinguirse visualmente mediante su equipamiento, postura y estilo de combate.

No impongas una apariencia única e invariable.

Respeta las tres clases, las nueve especializaciones y las habilidades existentes.

Mejora sus efectos visuales cuando sea necesario, sin alterar injustificadamente su equilibrio.

13. Reconstrucción visual de criaturas

Audita beast3d.js, creatures.js, los datos de especies y familias y los recursos utilizados actualmente.

Identifica las criaturas que todavía parecen construidas mediante figuras geométricas simples.

Mejora progresivamente:

- Depredadores cuadrúpedos.
- Reptiles.
- Insectos.
- Arañas.
- Serpientes.
- Criaturas nocturnas.
- Reptadores.
- Guardianes.
- Criaturas acorazadas.

Cada familia debe tener una anatomía y silueta diferenciada.

No basta con cambiar colores o tamaños.

14. Movimiento animal

Mejora las animaciones y movimientos cuando resulten artificiales.

Comprueba:

- Apoyo de patas.
- Contacto con el suelo.
- Giros.
- Aceleración.
- Carrera.
- Ataques.
- Descanso.
- Reacción al daño.
- Muerte.

Las criaturas pesadas deben transmitir peso y las rápidas deben transmitir agilidad.

Evita desplazamientos que parezcan patinaje.

15. Custodio y criaturas excepcionales

Mejora la presencia visual del primer gran guardián.

Debe transmitir peligro, antigüedad y poder.

Conserva sus ataques, puntos débiles, recompensas y progresión.

Prepara criterios artísticos reutilizables para los futuros jefes de la misión 8.

No desarrolles todavía nuevos jefes completos.

16. Colisiones y contacto físico

Revisa bodies.js y los sistemas de colisión, combate y parkour.

Aunque las pruebas anteriores estén en verde, comprueba el resultado visual.

Busca:

- Personajes atravesando criaturas.
- Armas atravesando cuerpos.
- Armaduras atravesando extremidades.
- Pies flotantes.
- Cuerpos penetrando muros.
- Desplazamientos incorrectos durante ataques.
- Problemas al agacharse.

Ajusta los volúmenes de colisión a las dimensiones reales de los modelos.

No permitas que las mejoras artísticas empeoren las colisiones.

17. Cámara

Preserva la tercera persona como cámara principal.

Comprueba el encuadre con los modelos mejorados, especialmente en corredores estrechos y combates contra criaturas grandes.

Revisa el problema intermitente P-M7B-1 relacionado con test-camara y la recompilación de materiales.

No reconstruyas toda la cámara si basta con corregir problemas concretos.

18. Materiales profesionales

Estudia el uso eficiente de materiales físicamente basados.

Utiliza cuando corresponda:

- Color base.
- Mapas normales.
- Rugosidad.
- Metalicidad.
- Oclusión ambiental.

Evita materiales excesivamente brillantes, piel plástica y superficies sin profundidad.

Comparte materiales y texturas cuando sea posible.

19. Rendimiento móvil

Antes de integrar un recurso pesado, mide su coste.

Utiliza:

- Niveles de detalle.
- Texturas optimizadas.
- Geometría reducida.
- Carga bajo demanda.
- Materiales compartidos.
- Compresión compatible.
- Límites de memoria.
- Liberación de recursos.

Prioriza la calidad visible a la distancia habitual de juego.

No utilices texturas enormes en objetos diminutos.

La calidad baja debe seguir siendo nítida y reconocible.

No añadas dependencias pesadas sin una justificación medida.

20. Prioridades y límites

No dediques esta misión a perfeccionar la navegación autónoma de las escuadras.

No amplíes el mapa.

No reconstruyas las clases.

No incorpores sistemas narrativos nuevos.

No modifiques las reglas de las cuatro dificultades.

No desarrolles nuevas mecánicas innecesarias.

Concentra los recursos disponibles en la calidad artística y la presentación de los elementos existentes.

21. Comparación visual obligatoria

Genera capturas comparativas antes y después, con posiciones, iluminación y encuadres equivalentes.

Incluye:

- Personajes de la fogata.
- Jugador.
- Guerrero equipado.
- Arquero apuntando.
- Mago.
- Armaduras básicas y avanzadas.
- Varias familias de criaturas.
- Custodio.
- Combate en pasillos.

Guarda una selección optimizada de capturas dentro del repositorio, en docs/fase7/visual-7c/.

Estas capturas deben ser accesibles para el propietario y ChatGPT desde GitHub.

No utilices imágenes conceptuales como prueba de implementación.

22. Verificación y publicación

Comprueba:

- Calidad visual.
- Animaciones.
- Agarre.
- Equipamiento.
- Colisiones.
- Combate.
- Habilidades.
- Criaturas.
- Cámara.
- Partidas anteriores.
- Cuatro dificultades.
- Cooperativo.
- Rendimiento.

Preserva la estructura y determinismo de la Región 1.

Compara el rendimiento con f7b2 bajo condiciones equivalentes.

Distingue pruebas automáticas de pruebas en dispositivos físicos.

Regenera MazeRunner.html y la APK mediante el procedimiento existente.

Actualiza el service worker.

Publica y despliega automáticamente la versión verificada.

Comprueba el despliegue.

Guarda código, documentación, capturas, licencias y puntos de continuidad en GitHub.

Actualiza correctamente PUNTO_DE_REANUDACION.md, que actualmente contiene información antigua de la misión 6B.

23. Cierre

Comunica brevemente:

- Enlace actualizado.
- Commit.
- Mejoras visuales reales.
- Recursos incorporados.
- Comparación de rendimiento.
- Ruta de capturas.
- Limitaciones pendientes.

Si existe un bloqueo importante, prepara una consulta independiente para ChatGPT.

En caso contrario, finaliza indicando:

«MISIÓN 7C — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: reconstrucción ambiental, arquitectura, vegetación, iluminación y parkour natural».

No comiences automáticamente la parte 2.

DIRECTRIZ FINAL:

No queremos simplemente más modelos. Queremos mejores modelos, mejores materiales, mejores movimientos y una identidad artística coherente.

Cada mejora debe ser perceptible durante el juego real.
