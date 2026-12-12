# MISIÓN 7B — Clases, habilidades y evolución del personaje (encargo literal)

Recibido el 2026-12-12, después del cierre de la 7A. Texto copiado tal cual.

---

MISIÓN 7B — CLASES, HABILIDADES Y EVOLUCIÓN DEL PERSONAJE

1. Continuidad y autorización

Continúa sobre el proyecto real después de finalizar la misión 7A.

Consulta CLAUDE.md, el punto de reanudación y la documentación estrictamente necesaria.

Verifica el estado real del sistema de combate antes de ampliarlo.

El propietario autoriza desarrollar, verificar, publicar y desplegar automáticamente las entregas funcionales.

Presupuesto adicional: 0 euros.

Prioriza resultados jugables y evita informes redundantes.

No dediques recursos a perfeccionar las escuadras, ampliar el mapa o reconstruir completamente los escenarios.

2. Objetivo principal

Construir un sistema profundo, equilibrado y extensible de evolución del personaje.

El jugador debe poder desarrollar su propio estilo de combate, desbloquear capacidades, especializarse y experimentar una evolución significativa durante toda la aventura.

La progresión no debe consistir únicamente en aumentar estadísticas.

3. Arquitectura centralizada

Construye o amplía sistemas reutilizables para:

- Clases.
- Especializaciones.
- Habilidades activas.
- Habilidades pasivas.
- Atributos.
- Experiencia.
- Niveles.
- Puntos de habilidad.
- Requisitos de desbloqueo.
- Efectos temporales.
- Tiempos de reutilización.
- Recursos de combate.
- Compatibilidad con equipamiento.

Utiliza identificadores estables y configuraciones extensibles.

Reutiliza el combate de la misión 7A.

No construyas tres sistemas de combate independientes.

4. Selección de clase

Introduce tres clases iniciales:

- Guerrero.
- Arquero.
- Mago.

Integra su selección en la creación del personaje o en una etapa inicial apropiada.

Presenta cada clase mediante una interfaz profesional con:

- Representación visual.
- Descripción.
- Estilo de combate.
- Fortalezas.
- Debilidades.
- Equipamiento inicial.
- Habilidades iniciales.
- Posibles especializaciones.

Permite comprender las diferencias antes de seleccionar.

Preserva las partidas anteriores mediante una migración no destructiva.

5. Guerrero

Especializado en combate cercano, resistencia y dominio de armas físicas.

Debe poder desarrollar capacidades relacionadas con:

- Espadas.
- Hachas.
- Mazas.
- Martillos.
- Lanzas.
- Escudos.
- Armaduras pesadas.

Habilidades orientativas:

- Golpe poderoso.
- Ataque circular.
- Embestida.
- Ruptura de armadura.
- Contraataque.
- Golpe aturdidor.
- Defensa reforzada.
- Recuperación temporal de aguante.

Cada habilidad debe tener animación, impacto, coste y utilidad real.

6. Especializaciones del guerrero

Prepara tres caminos diferenciados:

GUARDIÁN:

Especializado en defensa, escudos, resistencia y protección.

BERSÉRKER:

Especializado en daño elevado, armas pesadas y ataques agresivos, con riesgos defensivos.

MAESTRO DE ARMAS:

Especializado en precisión, combinaciones, contraataques y dominio técnico.

Los nombres son orientativos y pueden adaptarse a la identidad del juego.

7. Arquero

Especializado en precisión, movilidad, distancia y control táctico.

Debe aprovechar el sistema de arquería desarrollado anteriormente.

Habilidades orientativas:

- Disparo preciso.
- Disparo cargado.
- Disparo rápido.
- Flechas múltiples.
- Disparo perforante.
- Disparo debilitador.
- Disparo de distracción.
- Evasión rápida.
- Disparo en movimiento.

Las flechas múltiples deben ser proyectiles reales y no simples multiplicadores de daño.

Respeta las colisiones, obstáculos y trayectorias.

Integra las flechas especiales fabricadas anteriormente.

8. Especializaciones del arquero

TIRADOR:

Precisión, alcance, daño crítico y ataques contra objetivos individuales.

CAZADOR:

Movilidad, rastreo, trampas y combate contra criaturas.

ARQUERO DE COMBATE:

Disparos rápidos, ataques múltiples y enfrentamientos a distancias intermedias.

Cada especialización debe modificar realmente la experiencia de juego.

9. Mago

Introduce una tercera forma de combate claramente diferenciada.

Utiliza bastones, objetos arcanos y equipamiento compatible.

Implementa un recurso mágico controlado, como maná o energía arcana.

Habilidades orientativas:

- Proyectil mágico.
- Bola de fuego.
- Descarga eléctrica.
- Proyectil de hielo.
- Barrera temporal.
- Onda de energía.
- Ataque de área.
- Ralentización.

Las habilidades deben interactuar con enemigos, obstáculos y entorno cuando corresponda.

Evita efectos excesivamente costosos para dispositivos móviles.

La magia debe integrarse visualmente en el universo del juego.

10. Especializaciones del mago

PIROMANTE:

Fuego, daño prolongado y ataques de área.

CRIONISTA:

Hielo, ralentización, control y defensa.

ARCANISTA:

Energía, precisión, barreras y manipulación del combate.

Prepara una arquitectura que permita ampliar posteriormente las especializaciones.

No incorpores sistemas narrativos adicionales que no hayan sido autorizados.

11. Habilidades activas

Cada habilidad debe definir:

- Identificador.
- Nombre.
- Descripción.
- Clase compatible.
- Requisitos.
- Nivel.
- Coste.
- Tiempo de reutilización.
- Alcance.
- Daño o efecto.
- Duración.
- Animación.
- Sonido.
- Efectos visuales.
- Restricciones.
- Posibles mejoras.

No contabilices habilidades que solamente existan como botones o definiciones.

Deben ser realmente utilizables durante el combate.

12. Habilidades pasivas

Introduce mejoras permanentes o condicionadas relacionadas con:

- Salud.
- Aguante.
- Maná.
- Recuperación.
- Daño.
- Defensa.
- Precisión.
- Penetración.
- Probabilidad crítica.
- Resistencia.
- Movilidad.
- Dominio de armas.

Establece límites razonables.

Evita multiplicadores descontrolados y acumulaciones infinitas.

Las habilidades pasivas deben contribuir a crear configuraciones de personaje diferenciadas.

13. Árboles de habilidades

Construye una interfaz visual de progresión.

Permite consultar:

- Habilidades disponibles.
- Habilidades desbloqueadas.
- Habilidades bloqueadas.
- Requisitos.
- Puntos disponibles.
- Especializaciones.
- Mejoras posteriores.
- Efectos previstos.

Utiliza una estructura clara, compacta y adaptada a móviles.

Permite ampliar, desplazar y navegar por el árbol cuando sea necesario.

No obligues al jugador a recorrer menús excesivamente complejos.

14. Evolución de habilidades

Determinadas habilidades deben poder mejorar progresivamente.

Ejemplo:

Una habilidad inicial de disparo múltiple puede comenzar lanzando dos flechas y evolucionar hacia versiones más avanzadas.

Un golpe poderoso puede evolucionar hacia una variante capaz de romper defensas.

Una barrera mágica puede mejorar su resistencia o duración.

Los ejemplos son orientativos.

La evolución debe introducir cambios perceptibles y no solamente pequeñas mejoras numéricas.

Equilibra costes, daño, alcance y tiempos de reutilización.

15. Atributos del personaje

Consolida un sistema coherente de atributos.

Considera:

- Fuerza.
- Destreza.
- Vitalidad.
- Resistencia.
- Inteligencia.
- Precisión.

Adapta los atributos al sistema real existente.

Cada atributo debe tener efectos comprensibles y medibles.

Permite consultar cómo afecta el equipamiento y la progresión a las estadísticas finales.

Evita atributos redundantes o sin utilidad.

16. Experiencia y niveles

Conserva y mejora el sistema de experiencia.

El jugador debe progresar mediante:

- Combate.
- Derrota de criaturas.
- Guardianes.
- Descubrimientos relevantes.
- Objetivos.
- Exploración significativa.

Evita recompensas explotables mediante acciones repetitivas sin riesgo.

Diseña una curva de progresión sostenible para un mundo que continuará creciendo.

No establezcas límites artificiales que obliguen a reconstruir posteriormente el sistema.

17. Dominio de armas

Considera una progresión moderada por utilización de familias de armas.

Un jugador que utiliza habitualmente una espada puede desarrollar mayor dominio sobre ella.

El dominio puede proporcionar:

- Técnicas.
- Eficiencia.
- Precisión.
- Recuperación.
- Pequeñas mejoras de combate.

Evita obligar al jugador a repetir miles de ataques para progresar.

No bloquees innecesariamente la posibilidad de experimentar con otras armas.

18. Equipamiento y clases

Integra el catálogo existente de armas y armaduras.

Diferencia afinidades, requisitos y bonificaciones según la clase.

Evita restricciones arbitrarias.

Un arquero puede utilizar un arma cuerpo a cuerpo compatible, aunque no disponga de las mismas ventajas que un guerrero especializado.

Un guerrero puede utilizar un arco básico.

Las habilidades avanzadas deben depender de la formación y el equipamiento apropiado.

Prepara bastones y equipamiento mágico sin reconstruir todo el catálogo.

19. Configuración de habilidades

Permite al jugador seleccionar las habilidades activas que desea utilizar.

No muestres simultáneamente todas las habilidades desbloqueadas.

Como referencia inicial, utiliza entre tres y cuatro espacios de habilidades activas, adaptándolos al HUD existente.

Permite cambiar la configuración fuera de situaciones de combate cuando corresponda.

Muestra claramente:

- Habilidad equipada.
- Disponibilidad.
- Coste.
- Tiempo de reutilización.
- Estado activo.

No sobrecargues la pantalla.

20. Controles y presentación

Conserva la tercera persona y los controles mejorados anteriormente.

Integra las habilidades mediante iconografía profesional y coherente.

Utiliza indicadores discretos de:

- Aguante.
- Maná, cuando corresponda.
- Habilidades disponibles.
- Efectos temporales.
- Tiempos de reutilización.

Mantén suficiente espacio para controlar la cámara.

Comprueba el funcionamiento multitáctil durante desplazamiento, apuntado y activación de habilidades.

21. Efectos visuales y sonoros

Cada habilidad debe ser reconocible.

Utiliza efectos proporcionados:

- Destellos.
- Estelas.
- Partículas.
- Ondas.
- Impactos.
- Sonidos diferenciados.
- Animaciones corporales.

No conviertas el combate en una acumulación de luces y efectos que impidan ver al personaje.

Prioriza elegancia, claridad y sensación de poder.

Optimiza especialmente los efectos mágicos.

22. Equilibrio de clases

Ninguna clase debe ser universalmente superior.

Cada una debe presentar ventajas y limitaciones.

Comprueba su comportamiento contra:

- Criaturas rápidas.
- Manadas.
- Enemigos acorazados.
- Criaturas grandes.
- Enemigos a distancia.
- Guardianes.
- Enemigos nocturnos.

Considera espacios abiertos y corredores estrechos.

El jugador debe poder completar la progresión principal con cualquiera de las tres clases.

23. Cuatro dificultades

Preserva Fácil, Normal, Difícil y Pesadilla.

Integra clases y habilidades con las reglas existentes de:

- Muerte.
- Pérdida de objetos.
- Pérdida de progresión.
- Recompensas.
- Equipamiento.
- Estadísticas.
- Muerte permanente.

No permitas cambiar de clase o dificultad para evitar penalizaciones.

Conserva la separación de las herramientas extraordinarias de diagnóstico.

24. Persistencia y preparación online

Guarda correctamente:

- Clase.
- Especialización.
- Nivel.
- Experiencia.
- Atributos.
- Puntos disponibles.
- Habilidades desbloqueadas.
- Mejoras.
- Configuración activa.
- Dominio de armas.

Evita duplicaciones y pérdidas de progreso.

Prepara la sincronización futura de habilidades, daño, efectos y tiempos de reutilización entre jugadores reales.

Conserva el cooperativo existente.

No desarrolles todavía un sistema multijugador masivo.

25. Recursos y rendimiento

Investiga modelos, animaciones, iconos, sonidos y efectos gratuitos compatibles con el motor existente.

Verifica individualmente las licencias y permisos de distribución.

Reutiliza materiales, proyectiles y partículas.

Limita luces dinámicas y efectos simultáneos.

Carga recursos bajo demanda.

Conserva la nitidez visual en calidad baja.

No sacrifiques el rendimiento móvil para incorporar habilidades decorativas.

26. Entregas y publicación automática

Organiza el trabajo en dos entregas funcionales:

Primera entrega:

Arquitectura de clases, selección, atributos, experiencia, árboles de habilidades, guerrero y arquero.

Segunda entrega:

Mago, especializaciones, evolución de habilidades, equilibrio y acabado de interfaces.

Publica cada entrega automáticamente cuando esté funcional y verificada.

No publiques sistemas incompletos que perjudiquen las partidas existentes.

Continúa automáticamente entre ambas entregas.

27. Verificación

Realiza pruebas reales con las tres clases.

Comprueba:

- Selección.
- Progresión.
- Desbloqueos.
- Habilidades activas y pasivas.
- Especializaciones.
- Combinaciones.
- Proyectiles.
- Magia.
- Equipamiento.
- Controles.
- Cámara.
- Guardado.
- Cuatro dificultades.
- Combate contra guardianes.
- Rendimiento.
- Compatibilidad con partidas anteriores.

No declares implementadas habilidades que no funcionen realmente.

No inventes resultados ni afirmes haber probado dispositivos físicos si no dispones de ellos.

28. Continuidad y cierre

Ejecuta la regresión correspondiente.

Publica automáticamente la versión final verificada.

Actualiza el service worker y comprueba producción.

Regenera MazeRunner.html y la APK mediante el procedimiento existente.

Guarda el código en una versión recuperable.

Actualiza la documentación permanente de continuidad.

Comunica brevemente:

- Enlace actualizado.
- Commit publicado.
- Clases disponibles.
- Especializaciones funcionales.
- Cantidad real de habilidades.
- Funcionamiento de la progresión.
- Pruebas.
- Limitaciones.
- Problemas pendientes.

Si existe un bloqueo importante, prepara un mensaje independiente para ChatGPT.

En caso contrario, finaliza indicando:

«MISIÓN 7B COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 7C: reconstrucción artística, realismo ambiental y calidad visual profesional».

No comiences automáticamente la misión 7C.

DIRECTRIZ FINAL:

El jugador debe sentir que su personaje evoluciona, aprende y se convierte progresivamente en alguien más poderoso y experimentado.

Cada clase debe ofrecer una experiencia diferente.

Prioriza habilidades realmente útiles, combate satisfactorio, profundidad de progresión y calidad sobre cantidad.
