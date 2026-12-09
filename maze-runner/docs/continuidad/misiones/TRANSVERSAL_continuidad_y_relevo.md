<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-09T06:56:02.536Z (UTC). No editar: es la fuente original. -->

MISIÓN TRANSVERSAL PRIORITARIA — CONTINUIDAD PERMANENTE Y RELEVO ENTRE AGENTES DE IA

1. Situación

Estoy trabajando contigo en el desarrollo de este videojuego, pero existe un límite semanal de utilización de Claude.

Cuando se alcance ese límite, es posible que deba continuar el desarrollo utilizando otro Claude, otra sesión, otra cuenta u otro agente de inteligencia artificial.

El nuevo agente no tendrá necesariamente acceso a nuestras conversaciones.

Por tanto, necesito que el propio repositorio contenga toda la información necesaria para continuar el desarrollo sin perder el contexto, repetir trabajos ni reconstruir sistemas existentes.

Esta misión tiene prioridad operativa y debe mantenerse activa durante todas las fases futuras.

No esperes a terminar la misión actual para ejecutarla.

2. Objetivo fundamental

Quiero poder abrir una nueva sesión de Claude y decir únicamente:

«Continúa el trabajo que estaba realizando el agente anterior. Lee las instrucciones de continuidad del repositorio y retoma desde el último punto de control».

El nuevo agente debe poder identificar:

- Qué proyecto está desarrollando.
- Qué queremos construir.
- Cómo funciona actualmente.
- Qué decisiones hemos tomado.
- Qué funcionalidades existen.
- Qué funcionalidades faltan.
- Qué misión está ejecutándose.
- Qué apartado exacto estaba desarrollándose.
- Qué archivos estaba modificando el agente anterior.
- Qué cambios están terminados.
- Qué cambios están incompletos.
- Qué pruebas faltan.
- Qué debe hacer inmediatamente después.
- Cómo debe continuar trabajando.

3. Inspección inicial

Revisa la documentación existente antes de crear nuevos archivos.

Reutiliza y mejora los documentos de continuidad que ya existan.

No generes documentación duplicada o contradictoria.

Si resulta conveniente, establece una estructura similar a:

- CLAUDE.md
- docs/continuidad/EMPEZAR_AQUI.md
- docs/continuidad/DOCUMENTO_MAESTRO.md
- docs/continuidad/ESTADO_ACTUAL.md
- docs/continuidad/PUNTO_DE_REANUDACION.md
- docs/continuidad/HOJA_DE_RUTA.md
- docs/continuidad/DECISIONES_TECNICAS.md
- docs/continuidad/ENTORNO_Y_HERRAMIENTAS.md
- docs/continuidad/RECURSOS_Y_LICENCIAS.md
- docs/continuidad/HISTORIAL_DE_MISIONES.md
- docs/continuidad/misiones/
- docs/continuidad/checkpoints/

Adapta los nombres y rutas a la estructura real del proyecto.

Establece una única fuente de verdad para cada tipo de información.

4. Archivo principal de entrada

Crea o actualiza CLAUDE.md en la raíz del repositorio.

Debe funcionar como puerta de entrada para cualquier agente nuevo.

Debe indicar:

- Qué documentos debe leer.
- En qué orden.
- Dónde está el estado actual.
- Dónde está la misión activa.
- Dónde está el último punto de reanudación.
- Qué normas debe respetar.
- Cómo verificar el estado del código.
- Cómo comenzar a trabajar.
- Qué acciones están autorizadas.
- Cuándo debe consultar al propietario.

No conviertas CLAUDE.md en un documento gigantesco.

Debe dirigir al agente hacia la información correspondiente.

5. Documento maestro del proyecto

Conserva toda la visión del videojuego.

Incluye:

- Objetivo general.
- Identidad visual.
- Experiencia de juego deseada.
- Arquitectura.
- Tecnologías.
- Motor gráfico.
- Sistemas existentes.
- Sistemas futuros.
- Diseño del mundo.
- Sectores.
- Biomas.
- Supervivencia.
- Dificultades.
- Muerte permanente.
- Inventario.
- Equipamiento.
- Fabricación.
- Clases.
- Criaturas.
- Jefes.
- Interacciones.
- Mapa.
- Multijugador futuro.
- Rendimiento móvil.
- Restricciones económicas.
- Preferencias del propietario.

Conserva las decisiones originales y distingue claramente las propuestas de las decisiones aprobadas.

6. Hoja de ruta completa

Documenta las diez misiones:

1. Auditoría y arquitectura.
2. Dificultades, muerte y progresión.
3. Expansión del mundo.
4. Biomas y exploración.
5. Supervivencia, refugios, descanso y equilibrio táctico.
6. Armas, armaduras y fabricación.
7. Clases y habilidades.
8. Criaturas, enemigos y jefes.
9. Interacciones, mapa y experiencia.
10. Optimización y pruebas finales.

Incluye el estado real de cada misión.

Conserva íntegramente las instrucciones de las misiones que el propietario ya haya proporcionado.

No inventes instrucciones detalladas de misiones que todavía no se hayan recibido.

Diferencia entre:

- Pendiente.
- En ejecución.
- Parcialmente implementada.
- Implementada.
- Verificada.
- Bloqueada.

7. Estado técnico actual

Mantén un documento actualizado con:

- Repositorio.
- Rama activa.
- Commit base.
- Último commit de trabajo.
- Estado de Git.
- Archivos modificados.
- Archivos nuevos.
- Archivos pendientes.
- Cambios sin commit.
- Dependencias.
- Entorno.
- Estado de compilación.
- Estado de pruebas.
- Estado del despliegue.
- Migraciones pendientes.
- Problemas conocidos.

Distingue claramente entre código local, código guardado en Git, código publicado en el repositorio remoto y código desplegado.

No confundas estos estados.

8. Punto exacto de reanudación

Este es el documento más importante.

Debe actualizarse durante el desarrollo, no solamente al finalizar.

Debe indicar:

- Fecha y hora del punto de control.
- Misión activa.
- Parte activa.
- Apartado exacto.
- Objetivo inmediato.
- Última tarea terminada.
- Tarea que estaba ejecutándose.
- Archivos implicados.
- Funciones o componentes afectados.
- Cambios realizados.
- Cambios todavía incompletos.
- Motivo de las decisiones tomadas.
- Problemas encontrados.
- Hipótesis pendientes de verificar.
- Comandos ejecutados.
- Resultados de esos comandos.
- Pruebas pendientes.
- Próximo comando o acción recomendada.
- Criterio para considerar terminada la tarea.
- Siguientes pasos en orden.

No escribas simplemente «continuar desarrollando los biomas».

Escribe instrucciones suficientemente precisas para que otro desarrollador pueda identificar el punto real de continuación.

Utiliza rutas, nombres de funciones, identificadores, referencias a commits y fragmentos relevantes cuando sea necesario.

9. Conservación del trabajo sin desplegar

Es fundamental que el trabajo pueda recuperarse aunque todavía no esté desplegado.

La documentación por sí sola no es suficiente.

Debes conservar también el código real.

Utiliza la estrategia de versionado compatible con el proyecto para guardar puntos de control recuperables.

Cuando sea posible y esté autorizado:

- Utiliza una rama de desarrollo adecuada.
- Crea commits de trabajo coherentes.
- Identifica claramente los commits incompletos.
- Guarda el código y la documentación.
- Publica la rama de trabajo en el repositorio remoto.
- Verifica que los cambios realmente están disponibles remotamente.

No necesitas desplegar el juego para conservar el trabajo.

No fusiones código incompleto en producción.

No realices force push.

No sobrescribas trabajo ajeno.

No elimines ramas ni cambios existentes.

No subas secretos, tokens, contraseñas ni archivos sensibles.

Si no puedes publicar los cambios remotamente, documenta esa limitación y utiliza un mecanismo alternativo recuperable y accesible para el propietario.

No afirmes que otro agente podrá recuperar archivos que únicamente existen en tu entorno temporal.

10. Puntos de control frecuentes

No puedes depender de saber cuándo se agotará el límite semanal.

La interrupción puede producirse sin aviso.

Por eso debes guardar puntos de control:

- Antes de iniciar una tarea compleja.
- Después de terminar una unidad funcional.
- Después de modificar sistemas críticos.
- Después de resolver errores importantes.
- Después de ejecutar pruebas.
- Antes de migraciones.
- Antes de cambiar de misión.
- Cuando detectes una posible interrupción.

Mantén los cambios suficientemente pequeños y recuperables.

Cuando una tarea sea extensa, divídela en unidades de trabajo que puedan retomarse independientemente.

Evita dedicar toda una sesión a cambios que solamente se documentarán al final.

11. Registro de decisiones técnicas

Documenta las decisiones importantes.

Para cada decisión registra:

- Problema.
- Alternativas consideradas.
- Solución seleccionada.
- Motivo.
- Ventajas.
- Limitaciones.
- Consecuencias.
- Archivos afectados.
- Posibilidad de revertirla.

El siguiente agente debe comprender por qué se construyó algo de determinada manera.

Evita que deshaga una decisión correcta simplemente porque desconoce su contexto.

12. Entorno, herramientas y recursos

Documenta:

- Tecnologías utilizadas.
- Versiones.
- Dependencias.
- Comandos de instalación.
- Comandos de ejecución.
- Comandos de compilación.
- Comandos de pruebas.
- Herramientas de desarrollo.
- Servicios externos.
- Variables de entorno necesarias, sin incluir sus valores secretos.
- Repositorios utilizados.
- Recursos descargados.
- Procedencia de modelos y sonidos.
- Licencias.
- Atribuciones.
- Herramientas de generación.
- Restricciones del entorno.

Indica qué recursos están incorporados realmente y cuáles solamente se han investigado.

El presupuesto actual para recursos adicionales es de 0 euros.

13. Protocolo para el siguiente agente

Deja instrucciones obligatorias para cualquier agente que retome el proyecto:

1. Leer CLAUDE.md.
2. Leer el documento de entrada.
3. Identificar la misión activa.
4. Leer sus instrucciones completas.
5. Leer el último punto de reanudación.
6. Verificar la rama y el commit.
7. Inspeccionar los cambios existentes.
8. Comparar la documentación con el código real.
9. Ejecutar las comprobaciones necesarias.
10. Recuperar la tarea incompleta.
11. Continuar desde el punto correspondiente.
12. Actualizar los documentos de continuidad.
13. Mantener el protocolo de autonomía.

El nuevo agente no debe comenzar nuevamente desde la misión 1.

No debe reconstruir funcionalidades existentes.

No debe sustituir decisiones anteriores sin una justificación técnica.

Si encuentra contradicciones entre la documentación y el código, debe investigarlas antes de modificar sistemas.

14. Autonomía permanente

El siguiente agente debe conservar las mismas autorizaciones:

- Investigar.
- Implementar.
- Probar.
- Corregir.
- Optimizar.
- Resolver errores ordinarios.
- Mejorar decisiones técnicas reversibles.
- Actualizar documentación.

Debe consultar al propietario únicamente ante:

- Bloqueos importantes.
- Decisiones de producto no definidas.
- Riesgos para los datos.
- Cambios irreversibles.
- Necesidad de dinero.
- Credenciales o permisos adicionales.
- Contradicciones importantes.

Si necesita consultar a ChatGPT, debe preparar un mensaje independiente con contexto, alternativas y recomendación.

Si no existen bloqueos, debe continuar trabajando.

15. Eficiencia de contexto

Organiza la documentación para que el siguiente agente no necesite cargar miles de líneas irrelevantes en cada sesión.

Utiliza:

- Índices.
- Resúmenes actualizados.
- Documentos por sistema.
- Referencias a archivos.
- Historial separado.
- Instrucciones de misión independientes.
- Puntos de control concisos y precisos.

Conserva la información completa, pero permite acceder selectivamente a ella.

El objetivo también es reducir el consumo innecesario de tokens.

16. Validación del relevo

Realiza una simulación de relevo.

Actúa como si fueras un agente nuevo que no tiene acceso a nuestra conversación.

Utilizando únicamente el repositorio y su documentación, comprueba que puedes identificar:

- La visión del proyecto.
- La arquitectura.
- La misión actual.
- El trabajo terminado.
- El trabajo incompleto.
- El código recuperable.
- El estado de Git.
- Los comandos necesarios.
- La próxima acción exacta.

Si encuentras información insuficiente, completa la documentación.

No declares garantizada la continuidad si existen archivos importantes que no están disponibles para el siguiente agente.

17. Prioridad y continuidad de ejecución

Implementa este protocolo inmediatamente.

Guarda un primer punto de control del estado actual.

Después, continúa con la misión de desarrollo que estabas realizando.

Esta misión transversal no debe detener indefinidamente el desarrollo del videojuego.

A partir de ahora, mantener la continuidad forma parte de todas las misiones.

Cuando completes una fase, actualiza el sistema de relevo antes de comunicar que está terminada.

18. Resultado esperado

Comunica brevemente al propietario:

- Dónde se encuentra el archivo principal de entrada.
- Dónde está el punto de reanudación.
- Qué rama debe utilizar el siguiente agente.
- Qué commit contiene el último punto de control recuperable.
- Si el código está disponible remotamente.
- Si existe alguna limitación para recuperar el trabajo.

El objetivo es que otro Claude pueda continuar el desarrollo con la menor pérdida de contexto posible, incluso si la sesión anterior terminó inesperadamente y el juego todavía no está desplegado.

No dependas de tu memoria conversacional. Convierte el repositorio en la memoria permanente del proyecto.
Continúa desde el último punto de reanudación, conservando todas las decisiones, requisitos, restricciones y protocolos establecidos.
Tienes autorización para investigar, implementar, probar, corregir y optimizar autónomamente.
Mantén actualizado el sistema de continuidad para que otro agente pueda sustituirte posteriormente.
Consulta únicamente si existe un bloqueo importante. De lo contrario, continúa trabaj
