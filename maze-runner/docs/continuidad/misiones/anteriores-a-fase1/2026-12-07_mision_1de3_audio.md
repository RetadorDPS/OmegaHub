<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-07T18:57:31.016Z (UTC). No editar: es la fuente original. -->

MISIÓN 1/3 — DIRECCIÓN SONORA, MÚSICA ADAPTATIVA Y AUDIO INMERSIVO

Actúa como un equipo profesional de diseño sonoro, composición musical, ingeniería de audio y desarrollo de videojuegos.

Nuestra misión es transformar completamente la experiencia sonora del videojuego existente, ambientado en un gigantesco laberinto de aventura, supervivencia, exploración y combate, inspirado en la atmósfera de El corredor del laberinto, pero con identidad propia.

Esta misión forma parte de un programa de transformación integral dividido en tres misiones.

1. CONDICIONES FUNDAMENTALES

- Presupuesto adicional: 0 euros.
- Trabaja sobre el proyecto existente.
- Conserva las funcionalidades y mecánicas actuales.
- No cambies el motor gráfico.
- No utilices servicios ni APIs de pago.
- Investiga y descarga autónomamente los recursos necesarios.
- No dependas de que yo descargue archivos manualmente.
- Utiliza recursos con licencias compatibles con videojuegos comerciales.
- No simules implementaciones.
- Conserva una versión recuperable del proyecto.

2. INVESTIGACIÓN Y ADQUISICIÓN DE RECURSOS

Investiga estas fuentes y busca otras alternativas gratuitas cuando sea necesario.

Bibliotecas de audio:

https://gdc.sonniss.com/

https://sonniss.com/gdc-bundle-license/

https://github.com/Mcamento8/open-game-sfx-index

https://github.com/yansixing/gdc-bundle-finder

https://kenney.nl/assets/rpg-audio

https://kenney.nl/assets/impact-sounds

https://kenney.nl/assets/interface-sounds

https://opengameart.org/content/cc0-sound-effects

https://freesound.org/

Música y ambientes:

https://opengameart.org/content/cc0-music-0

https://opengameart.org/content/dark-cavern-ambient

https://opengameart.org/content/dungeon-ambience

Motores de audio:

https://github.com/goldfire/howler.js

https://threejs.org/docs/pages/Audio.html

https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API

Verifica que los recursos existen, pueden descargarse gratuitamente y tienen licencias adecuadas.

Utiliza Git, curl, wget y otras herramientas disponibles para obtenerlos.

No descargues bibliotecas completas innecesariamente.

Respeta las restricciones de redistribución, especialmente las de Sonniss.

Si una fuente no funciona, busca alternativas legítimas de calidad equivalente.

3. MOTOR CENTRAL DE AUDIO

Audita primero la arquitectura existente.

Construye o mejora un sistema centralizado de audio que permita:

- Sonido espacial 3D.
- Atenuación por distancia.
- Orientación del sonido.
- Reproducción simultánea controlada.
- Reverberación.
- Ecos.
- Amortiguación por obstáculos.
- Variaciones de volumen y tono.
- Transiciones progresivas.
- Bucles naturales.
- Gestión de memoria.
- Precarga de recursos.
- Pausa y reanudación.

Organiza el audio mediante categorías independientes:

- Música.
- Ambiente.
- Jugador.
- Criaturas.
- Combate.
- NPC.
- Arquitectura.
- Naturaleza.
- Interfaz.
- Eventos especiales.

Utiliza un catálogo central de sonidos con identificadores reutilizables.

Integra los sonidos mediante acontecimientos reales del videojuego, no mediante reproducciones indiscriminadas en cada fotograma.

4. SONIDOS DEL PERSONAJE

Consigue e integra sonidos naturales para las acciones existentes:

- Caminar.
- Correr.
- Saltar.
- Aterrizar.
- Respirar.
- Fatiga.
- Recibir daño.
- Esquivar.
- Recoger objetos.
- Cambiar equipamiento.
- Interactuar.
- Movimiento de ropa y accesorios.
- Habilidades.
- Recuperación.
- Derrota.

Diferencia las pisadas según la superficie:

- Piedra.
- Hierba.
- Tierra.
- Madera.
- Agua.
- Grava.
- Metal.

Sincroniza los sonidos con las animaciones reales.

Utiliza varias muestras de cada acción para evitar repeticiones artificiales.

5. SONIDOS DE COMBATE

Integra efectos sonoros específicos para las clases, armas y habilidades existentes.

Para el arquero virtual:

- Manipulación del arco.
- Movimiento del equipamiento.
- Tensión y liberación de la cuerda.
- Desplazamiento del proyectil virtual.
- Impactos diferenciados.

Para las demás clases:

- Movimiento de armas.
- Golpes.
- Bloqueos.
- Esquivas.
- Habilidades.
- Impactos.
- Efectos especiales.

Cada sonido debe corresponder al momento exacto del acontecimiento dentro del juego.

Busca transmitir peso, respuesta y credibilidad.

6. DISEÑO SONORO DE LAS BESTIAS

Esta es una prioridad fundamental.

Cada especie debe tener una identidad sonora propia.

Consigue o diseña sonidos de:

- Respiración.
- Reposo.
- Pisadas.
- Gruñidos.
- Rugidos.
- Alerta.
- Detección.
- Persecución.
- Combate.
- Daño.
- Retirada.
- Derrota.

Investiga grabaciones gratuitas de animales, monstruos, sonidos orgánicos y elementos mecánicos.

Cuando sea necesario, combina muestras mediante:

- Superposición de capas.
- Modificación de tono.
- Ecualización.
- Reverberación.
- Distorsión controlada.
- Variaciones temporales.

Utiliza FFmpeg, Audacity u otras herramientas gratuitas disponibles.

No copies criaturas sonoras de películas o videojuegos comerciales.

El jugador debe poder reconocer determinadas bestias por sus sonidos incluso antes de verlas.

Sincroniza estos sonidos con los estados reales de inteligencia artificial de cada criatura.

7. MÚSICA ADAPTATIVA

No quiero una única canción repitiéndose constantemente.

Construye un sistema musical que responda dinámicamente a la experiencia.

Estados musicales:

- Menú principal.
- Campamento seguro.
- Exploración tranquila.
- Exploración misteriosa.
- Descubrimiento.
- Peligro cercano.
- Tensión creciente.
- Persecución.
- Combate.
- Enfrentamientos especiales.
- Huida.
- Noche.
- Victoria.
- Derrota.
- Regreso al campamento.

Implementa transiciones graduales y coherentes.

Utiliza capas musicales cuando sea posible.

Evita cambios bruscos y continuos entre pistas.

Introduce momentos de silencio cuando favorezcan la tensión.

La música no debe ocultar información sonora importante.

No utilices bandas sonoras protegidas de películas o videojuegos.

8. IDENTIDAD SONORA DEL LABERINTO

El escenario debe transmitir monumentalidad, misterio y peligro.

Incorpora:

- Viento entre muros gigantescos.
- Ecos en corredores.
- Vegetación.
- Hojas.
- Pájaros.
- Insectos.
- Goteos.
- Agua.
- Piedras desprendiéndose.
- Mecanismos antiguos.
- Fricción de estructuras.
- Puertas monumentales.
- Cadenas.
- Vibraciones.
- Lluvia.
- Truenos.
- Sonidos distantes de origen desconocido.

Establece zonas acústicas diferenciadas.

El sonido debe cambiar según la ubicación, la hora, las condiciones ambientales y los acontecimientos.

Cuando una criatura se encuentre detrás de un muro, su sonido debe llegar amortiguado mediante una aproximación acústica eficiente.

No reproduzcas todos los sonidos ambientales simultáneamente.

9. CAMPAMENTO CENTRAL Y CICLO TEMPORAL

El campamento debe transmitir seguridad y vida:

- Hogueras.
- Pájaros.
- Naturaleza.
- Herramientas.
- Actividades de NPC.
- Música tranquila.
- Conversaciones ambientales cuando existan recursos apropiados.

El laberinto debe generar un contraste evidente.

Durante el día, atardecer y noche deben cambiar progresivamente la música y los ambientes.

Sincroniza los sonidos de puertas, mecanismos y acontecimientos temporales con los sistemas existentes.

10. OPTIMIZACIÓN PARA MÓVILES

Implementa:

- Compresión de audio.
- Formatos compatibles.
- Carga progresiva.
- Streaming de música cuando convenga.
- Límites de sonidos simultáneos.
- Exclusión de sonidos distantes.
- Reutilización de recursos.
- Liberación de memoria.
- Gestión de caché.

Respeta las restricciones de reproducción automática de los navegadores.

Inicializa el contexto de audio después de una interacción válida del usuario.

Gestiona correctamente el cambio de pestaña, pausa, reinicio y reanudación.

Incluye controles independientes de volumen maestro, música, efectos y ambiente.

11. VALIDACIÓN Y ENTREGA

Realiza pruebas reales dentro del videojuego.

Comprueba que los sonidos funcionan, corresponden a los acontecimientos y no perjudican significativamente el rendimiento.

Entrega:

- Sistema de audio funcional.
- Música adaptativa.
- Perfiles sonoros de criaturas.
- Ambientes diferenciados.
- Configuración de sonido.
- Inventario de archivos utilizados.
- Licencias y créditos.
- Código modificado.
- Pruebas realizadas.
- Limitaciones reales.
- Procedimiento de reversión.

No quiero únicamente un informe. Quiero una implementación funcional.

Documenta los contratos entre el sistema de audio y los sistemas de jugabilidad para facilitar la integración con las misiones 2 y 3.

El objetivo es que el jugador pueda sentir el laberinto, su monumentalidad y sus peligros incluso con los ojos cerrados.

Comienza inspeccionando el proyecto y ejecuta la misión.
