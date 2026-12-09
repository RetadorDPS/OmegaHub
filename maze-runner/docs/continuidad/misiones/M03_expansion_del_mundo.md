<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-08T22:30:46.843Z (UTC). No editar: es la fuente original. -->

MISIÓN 3/10 — EXPANSIÓN DEL MUNDO Y ARQUITECTURA ESCALABLE DE SECTORES

0. Nuevo protocolo de trabajo autónomo y continuidad

A partir de esta misión, asumes también la responsabilidad de supervisar la calidad y continuidad técnica del proyecto.

Antes de comenzar cada nueva misión:

- Revisa la documentación y los resultados de las misiones anteriores.
- Inspecciona el código realmente implementado.
- Comprueba que las funcionalidades anteriores funcionan y no son simples simulaciones.
- Ejecuta las pruebas correspondientes.
- Detecta errores, inconsistencias, regresiones, vulnerabilidades y deuda técnica.
- Corrige autónomamente los problemas que estén dentro del alcance establecido.
- Comprueba que las correcciones no rompan otras funcionalidades.
- Actualiza la documentación de continuidad.

No necesitas solicitar autorización para correcciones ordinarias, optimizaciones justificadas o decisiones técnicas reversibles.

Tienes autorización para investigar, implementar, probar, corregir y repetir este proceso hasta obtener resultados satisfactorios.

Consulta al propietario únicamente cuando exista:

- Una decisión importante de producto que no esté definida.
- Un bloqueo técnico que no puedas resolver.
- Una modificación destructiva o irreversible.
- Un riesgo importante para los datos existentes.
- Una dependencia que implique dinero, credenciales o permisos adicionales.
- Una contradicción entre los requisitos que no puedas resolver razonablemente.

Si necesitas consultar al responsable de planificación del proyecto, prepara un mensaje independiente, listo para copiar y enviar a ChatGPT, explicando el problema, las alternativas y tu recomendación.

Si no existen bloqueos importantes, conserva los informes técnicos dentro del repositorio y comunica al propietario únicamente el resultado resumido y que puede solicitar la siguiente misión.

Este protocolo deberá quedar documentado y aplicarse también a las futuras entregas.

1. Objetivo de esta misión

Transformar el mundo actual del juego en una estructura considerablemente más grande, interesante, escalable y preparada para futuras expansiones.

El objetivo inmediato es ampliar aproximadamente tres veces la superficie explorable actual, tomando como referencia el mundo existente.

El objetivo arquitectónico a largo plazo es soportar alrededor de 100 sectores conectados, con posibilidad de superar esa cantidad sin reconstruir el motor del juego.

No significa que debas construir los 100 sectores ahora.

Debes construir una expansión real y jugable, junto con la infraestructura necesaria para seguir incorporando sectores posteriormente.

2. Preservar la identidad del juego

El juego está inspirado en la sensación de exploración, supervivencia, misterio y monumentalidad de El corredor del laberinto, pero debe desarrollar su propia identidad.

Conserva:

- La escala monumental de los muros.
- La sensación de estar perdido dentro de una construcción gigantesca.
- La vegetación y el deterioro ambiental.
- La tensión durante la exploración.
- El estilo visual actual que ya funciona.
- La estructura de sectores existente.
- La base y las zonas iniciales.
- Las mecánicas actuales de movimiento, combate y supervivencia.

No sustituyas el mundo existente por un escenario genérico.

No conviertas el laberinto en un conjunto de pasillos pequeños, repetitivos y sin personalidad.

El jugador debe sentir que existe un mundo enorme más allá de lo que conoce.

3. Auditoría espacial del mundo actual

Antes de ampliar el mapa, determina:

- Dimensiones reales del mundo.
- Superficie explorable.
- Cantidad de sectores.
- Dimensiones de los sectores.
- Altura y grosor de los muros.
- Distribución de caminos.
- Posiciones de entradas y salidas.
- Sistema de colisiones.
- Navegación de enemigos.
- Distribución de vegetación.
- Ubicación de recursos.
- Funcionamiento del mapa del jugador.
- Coste de renderizado y memoria.
- Método de generación y carga del escenario.

Utiliza estas mediciones como referencia para la expansión.

La ampliación debe corresponder a superficie realmente explorable, no simplemente a aumentar las dimensiones exteriores o separar más los elementos.

4. Arquitectura modular de sectores

Crea o consolida un sistema modular donde cada sector pueda definirse de forma independiente.

Cada sector debería poder disponer de:

- Identificador único y estable.
- Nombre interno y nombre visible cuando corresponda.
- Coordenadas y límites espaciales.
- Dimensiones.
- Bioma.
- Nivel de peligro.
- Conexiones con otros sectores.
- Entradas y salidas.
- Geometría.
- Colisiones.
- Puntos de aparición de criaturas.
- Puntos de recursos.
- Puntos de interés.
- Refugios.
- Puertas y mecanismos.
- Pasajes secretos.
- Requisitos de acceso.
- Estado de descubrimiento.
- Configuración ambiental.
- Configuración de audio.
- Configuración de iluminación.
- Reglas de carga y descarga.

Adapta esta estructura a la tecnología real del proyecto.

Evita archivos gigantescos que contengan todo el mundo, dependencias circulares y coordenadas dispersas difíciles de mantener.

Debe ser posible añadir un sector nuevo sin modificar decenas de sistemas existentes.

5. Conexiones y topología del laberinto

Implementa una representación lógica de las conexiones entre sectores.

Debe permitir:

- Conexiones bidireccionales.
- Conexiones de sentido único cuando estén justificadas.
- Entradas bloqueadas.
- Puertas desbloqueables.
- Atajos.
- Pasadizos ocultos.
- Rutas alternativas.
- Accesos condicionados por progresión.
- Conexiones verticales cuando la arquitectura lo permita.
- Sectores inicialmente inaccesibles.

El mundo no debe ser una cuadrícula de habitaciones idénticas.

Diseña una red de exploración con caminos principales, bifurcaciones, zonas cerradas, recorridos circulares y rutas alternativas.

Valida automáticamente, cuando sea posible, que las conexiones sean coherentes y que no existan entradas que conduzcan accidentalmente al vacío.

6. Expansión física del mundo

Amplía aproximadamente tres veces la superficie explorable actual.

Los nuevos sectores deben incluir variedad espacial:

- Pasillos estrechos y peligrosos.
- Grandes corredores monumentales.
- Intersecciones.
- Patios abiertos.
- Plazas interiores.
- Cámaras amplias.
- Zonas parcialmente derrumbadas.
- Desniveles.
- Pasajes secundarios.
- Rincones ocultos.
- Caminos alternativos.
- Estructuras antiguas.
- Entradas misteriosas hacia futuras regiones.

No repitas exactamente el mismo patrón de geometría en todos los sectores.

Combina diseño intencional con generación procedural controlada si resulta conveniente.

La generación procedural debe ser reproducible cuando corresponda y no producir escenarios incoherentes, inaccesibles o visualmente pobres.

Prioriza la calidad de la exploración sobre la cantidad de sectores.

7. Preparación para diferentes biomas

Aunque la implementación profunda de los biomas corresponde a la siguiente misión, la arquitectura debe permitir incorporar:

- Bosque húmedo y musgoso.
- Pantano.
- Ruinas antiguas.
- Cavernas.
- Fortaleza.
- Regiones subterráneas.
- Zonas abandonadas.
- Regiones adicionales futuras.

Cada bioma podrá tener su propia vegetación, materiales, iluminación, niebla, sonidos, criaturas, recursos y peligros.

Prepara las conexiones y espacios necesarios para introducir estas regiones posteriormente.

No implementes todavía todos sus sistemas específicos ni consumas recursos construyendo contenido que corresponde a la siguiente fase.

8. Exploración y progresión territorial

El mundo debe transmitir que existen secretos, lugares desconocidos y regiones que todavía no se pueden alcanzar.

Prepara la infraestructura para incorporar:

- Habitaciones secretas.
- Cámaras del tesoro.
- Restos de antiguos exploradores.
- Esqueletos con objetos.
- Recursos poco comunes.
- Criaturas guardianas.
- Refugios ocultos.
- Puertas antiguas.
- Mecanismos de apertura.
- Entradas protegidas por jefes.
- Zonas que requieran determinado nivel o equipamiento.

No es necesario implementar ahora todas estas mecánicas. Sí debes garantizar que puedan incorporarse sin reconstruir el mundo.

Las restricciones de acceso deberán poder integrarse con el sistema de dificultad y progresión desarrollado anteriormente.

9. Carga dinámica del mundo

Este apartado es crítico.

El juego debe funcionar en teléfonos móviles, incluyendo dispositivos antiguos y con recursos limitados.

No cargues permanentemente los 100 sectores futuros en memoria.

Diseña e implementa una estrategia de carga dinámica adecuada al motor actual.

Debe contemplar:

- Sector actual del jugador.
- Sectores vecinos necesarios.
- Precarga de sectores próximos.
- Descarga de sectores suficientemente alejados.
- Reutilización de geometrías y materiales.
- Gestión de texturas.
- Liberación real de recursos.
- Gestión de colisiones.
- Activación y desactivación de criaturas.
- Persistencia de estados importantes.
- Control de memoria.
- Prevención de cargas repetitivas innecesarias.

Evita que el jugador observe cómo aparecen repentinamente los muros o desaparecen partes del escenario frente a él.

Evita congelaciones, tirones y pantallas de carga innecesarias durante la exploración.

Adapta la distancia de carga a las capacidades del dispositivo cuando resulte conveniente.

10. Optimización gráfica y rendimiento

Investiga y aplica las técnicas compatibles con el motor existente:

- Frustum culling.
- Occlusion culling cuando sea viable.
- Instancing.
- Reutilización de materiales.
- LOD.
- Agrupación de geometrías.
- Optimización de draw calls.
- Texturas compartidas.
- Compresión de recursos.
- Pooling de entidades.
- Reducción de actualizaciones fuera de la zona activa.
- Optimización de sombras.
- Optimización de vegetación.
- Control del consumo de CPU y GPU.

No introduzcas técnicas únicamente porque sean populares. Comprueba que aportan beneficios reales al proyecto.

La calidad gráfica baja debe continuar siendo visualmente atractiva.

Reducir calidad no significa convertir el juego en una imagen borrosa.

Preserva:

- Nitidez.
- Siluetas reconocibles.
- Contraste.
- Colores.
- Legibilidad.
- Identificación de armas y enemigos.
- Calidad de la interfaz.
- Sensación de profundidad.
- Identidad visual del entorno.

Reduce primero los elementos costosos que aportan menos valor visual.

11. Persistencia del mundo

La carga y descarga de sectores no debe provocar que se pierda el progreso del jugador.

Prepara un sistema capaz de conservar, cuando corresponda:

- Sectores descubiertos.
- Puertas abiertas.
- Mecanismos activados.
- Cofres saqueados.
- Recursos recogidos.
- Enemigos derrotados.
- Jefes eliminados.
- Objetos importantes.
- Refugios descubiertos.
- Atajos desbloqueados.
- Cambios permanentes del escenario.

Diferencia entre estados permanentes y elementos que pueden regenerarse según las reglas del juego.

Evita guardar información innecesaria de cada elemento decorativo.

Mantén compatibilidad con las partidas existentes siempre que sea posible.

12. Integración con el mapa

Adapta el sistema de mapa existente para que reconozca correctamente la expansión.

Debe poder representar:

- Sectores existentes y nuevos.
- Posición del jugador.
- Sectores descubiertos.
- Sectores desconocidos.
- Conexiones conocidas.
- Entradas descubiertas.
- Puntos de interés registrados.

No reveles automáticamente todos los secretos ni todas las regiones.

Prepara la arquitectura para incorporar posteriormente zoom táctil, desplazamiento manual, centrado en el jugador y marcadores.

Si estas funcionalidades ya existen, conserva su funcionamiento y adáptalas a la expansión.

13. Navegación de enemigos

Comprueba que los enemigos pueden desenvolverse correctamente dentro del nuevo mundo.

Evita:

- Atravesar muros.
- Quedarse permanentemente atrapados.
- Aparecer dentro de estructuras.
- Perseguir al jugador indefinidamente a través de sectores descargados.
- Generar cantidades descontroladas de criaturas.
- Mantener activos enemigos de regiones lejanas sin necesidad.

Prepara límites de actividad, reglas de transición y navegación entre sectores.

No rediseñes todavía todas las criaturas. Esa será una misión específica.

14. Preparación para futuro multijugador

El objetivo actual continúa siendo construir una experiencia sólida para un jugador.

Sin embargo, evita decisiones arquitectónicas que impidan posteriormente incorporar partidas cooperativas.

Utiliza identificadores estables para sectores, entidades, objetos y eventos relevantes.

Diferencia entre el estado del mundo y la representación visual local.

No implementes todavía servidores multijugador ni conexiones adicionales si no son necesarios para esta misión.

15. Investigación de recursos externos

Tienes autorización para investigar documentación, repositorios de GitHub, herramientas, técnicas y recursos gratuitos que puedan mejorar la implementación.

El presupuesto actual para recursos adicionales es de 0 euros.

Antes de incorporar cualquier recurso externo:

- Verifica que sea realmente gratuito.
- Comprueba que se pueda descargar.
- Revisa su licencia.
- Comprueba que permita el uso previsto.
- Verifica las obligaciones de atribución.
- Evalúa su rendimiento en móviles.
- Comprueba su compatibilidad técnica.
- Documenta su procedencia.

No incorpores recursos de pago, dependencias con costes ocultos ni contenido cuya licencia sea incompatible.

Si un recurso no está disponible, busca alternativas o construye una solución propia razonable.

16. Herramientas internas de desarrollo

Si resulta conveniente, crea herramientas internas para facilitar la expansión futura:

- Visualización de límites de sectores.
- Visualización de conexiones.
- Identificación de sectores activos.
- Inspección de memoria.
- Contadores de geometrías y entidades.
- Validación de entradas y salidas.
- Detección de conexiones incorrectas.
- Inspección de puntos de aparición.
- Teletransporte de depuración entre sectores.
- Medición del rendimiento.

Estas herramientas deben estar restringidas al entorno de desarrollo y no interferir con la experiencia normal del jugador.

17. Pruebas y criterios de aceptación

La misión no se considera terminada hasta comprobar:

1. Que las misiones anteriores continúan funcionando.
2. Que la superficie explorable se ha ampliado aproximadamente tres veces.
3. Que los nuevos sectores son realmente accesibles y jugables.
4. Que las conexiones funcionan correctamente.
5. Que las colisiones son coherentes.
6. Que no existen caídas accidentales al vacío.
7. Que los enemigos navegan correctamente.
8. Que el mapa reconoce las nuevas regiones.
9. Que el guardado y la carga funcionan.
10. Que los estados persistentes se conservan.
11. Que la carga dinámica funciona cuando corresponda.
12. Que los recursos alejados se liberan correctamente.
13. Que no existe un crecimiento descontrolado de memoria.
14. Que la expansión no provoca regresiones importantes de rendimiento.
15. Que las cuatro dificultades continúan funcionando.
16. Que el sistema está preparado arquitectónicamente para alrededor de 100 sectores.
17. Que añadir sectores nuevos no requiere reconstruir los sistemas principales.
18. Que el juego continúa siendo visualmente atractivo.

Realiza mediciones comparativas antes y después de la expansión.

Registra FPS, tiempos de fotograma, memoria, draw calls, entidades activas y tiempos de carga cuando las herramientas disponibles lo permitan.

No inventes resultados ni afirmes haber probado dispositivos físicos a los que no tienes acceso.

18. Autonomía y calidad de ejecución

No te limites a implementar literalmente cada apartado si identificas una solución técnicamente superior que respete la visión del proyecto.

Puedes mejorar la arquitectura, corregir errores y adoptar técnicas más eficientes.

No sustituyas funcionalidades reales por simulaciones.

No declares terminada una funcionalidad que solamente tenga una interfaz o una estructura vacía.

Distingue claramente entre funcionalidades implementadas, infraestructura preparada y funcionalidades futuras.

Trabaja sobre el proyecto real, no sobre una demostración independiente.

No realices despliegues destructivos ni modificaciones irreversibles sin autorización.

19. Cierre de la misión

Conserva dentro del repositorio un informe técnico completo que incluya:

- Auditoría de la misión anterior.
- Correcciones realizadas.
- Arquitectura implementada.
- Dimensiones anteriores y nuevas.
- Sectores incorporados.
- Sistema de conexiones.
- Sistema de carga dinámica.
- Resultados de rendimiento.
- Pruebas ejecutadas.
- Recursos externos utilizados.
- Archivos modificados.
- Limitaciones reales.
- Decisiones técnicas.
- Preparación para la siguiente misión.

Actualiza el documento maestro de continuidad del proyecto.

Si detectas errores corregibles, corrígelos antes de finalizar.

Si existe un bloqueo importante, prepara el mensaje de consulta correspondiente.

Si todo está correctamente implementado y verificado, no obligues al propietario a trasladar informes técnicos completos a ChatGPT.

Comunícale brevemente:

«MISIÓN 3 COMPLETADA Y VERIFICADA. Puedes solicitar la misión 4: Biomas, diversidad ambiental y exploración».

No comiences automáticamente la misión 4. Espera a recibir sus instrucciones.

Construye pensando en un mundo que pueda crecer durante años, no solamente en ampliar el mapa actual.
