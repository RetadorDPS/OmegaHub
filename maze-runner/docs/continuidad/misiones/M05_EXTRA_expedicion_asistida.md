<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-09 (relevo 3, tras el cierre de la M5A), en el mismo mensaje que la M5B. No editar: es la fuente original. -->

MISIÓN EXTRA PRIORITARIA — EXPEDICIÓN ASISTIDA, AUDIO Y CINEMÁTICA

Antes de comenzar la misión 5B, necesito que implementes y publiques rápidamente las siguientes mejoras para que pueda probar personalmente el estado actual del videojuego mientras continúas desarrollándolo.

Prioriza soluciones funcionales, reutilizando los sistemas existentes. No conviertas esta intervención en una misión de desarrollo interminable.

1. Música y efectos sonoros

Sustituye la música actual del área inicial por una composición ambiental más profesional, envolvente, misteriosa y agradable, acorde con un videojuego de supervivencia y exploración.

Revisa especialmente los sonidos que se reproducen al:

- Subir de nivel.
- Adquirir objetos.
- Recoger recompensas.
- Obtener determinados recursos.
- Completar determinados eventos.

Actualmente existen sonidos demasiado chillones, desagradables, largos y molestos.

Sustitúyelos por efectos breves, elegantes, satisfactorios y con un volumen equilibrado.

Evita sonidos estridentes, frecuencias molestas, repeticiones excesivas y superposición de efectos.

Utiliza recursos gratuitos con licencias verificadas o genera efectos propios.

2. Cinemática de inicio de partida

La cinemática inicial está quedándose atrás respecto a la calidad actual del mundo.

Revisa especialmente el recorrido aéreo sobre el laberinto.

Actualmente aparecen superficies blancas y elementos del suelo que no representan correctamente el escenario real.

Investiga y corrige:

- Materiales y texturas incorrectos.
- Superficies blancas.
- Sectores que no se cargan correctamente.
- Problemas de LOD.
- Vegetación ausente.
- Iluminación.
- Distancias de renderizado.
- Transiciones de cámara.
- Intersecciones con estructuras.
- Representación de los nuevos biomas.

La cinemática debe mostrar el mundo real actualizado, transmitir su escala monumental y generar deseos de explorarlo.

No cargues permanentemente todo el mundo para solucionar este problema. Gestiona los recursos necesarios durante el recorrido cinematográfico y libéralos posteriormente.

3. PRIORIDAD MÁXIMA — Equipo autónomo de exploración

Necesito un modo especial denominado «Expedición asistida» para explorar y probar personalmente todo el contenido desarrollado.

Implementa un equipo de cuatro compañeros NPC controlados por inteligencia artificial local, reutilizando los sistemas existentes.

La diferencia fundamental es que ellos serán quienes dirijan la expedición.

Yo seré un integrante más del grupo.

No quiero cuatro NPC que simplemente me sigan. Quiero seguirlos yo a ellos.

Roles del equipo

Capitán y explorador:

- Decide hacia dónde avanzar.
- Planifica rutas.
- Busca regiones desconocidas.
- Identifica entradas, caminos y objetivos.
- Dirige al grupo.

Guerrero protector:

- Avanza en primera línea.
- Intercepta enemigos.
- Protege al jugador.
- Utiliza armas y armaduras potentes.

Arquero:

- Ataca a distancia.
- Cubre al equipo.
- Elimina amenazas.
- Protege la retaguardia.

Explorador de apoyo:

- Investiga caminos secundarios.
- Busca recursos, cofres y escondites.
- Detecta peligros.
- Localiza refugios.
- Ayuda a recuperar y proteger al equipo.

Adapta los roles a las capacidades realmente disponibles en el juego.

No esperes a desarrollar el sistema completo de clases de la misión 7.

Comportamiento autónomo

El equipo debe:

- Tomar la iniciativa.
- Avanzar por delante del jugador.
- Explorar sectores desconocidos.
- Dispersarse moderadamente para investigar.
- Reagruparse.
- Combatir automáticamente.
- Eliminar monstruos.
- Proteger al jugador.
- Descubrir entradas y pasadizos.
- Investigar ruinas.
- Localizar cofres y recursos.
- Buscar refugios.
- Sobrevivir durante la noche.
- Descansar cuando sea necesario.
- Continuar explorando durante varios días.
- Intentar alcanzar nuevas regiones.

Utiliza el mapa, la topología de sectores, las conexiones y los puntos de interés existentes para planificar expediciones reales.

Evita que los compañeros den vueltas continuamente por los mismos corredores.

Si encuentran un camino bloqueado, deben buscar alternativas.

Si me quedo atrás, deben detenerse, regresar o reagruparse conmigo.

No deben abandonarme durante una persecución.

Potencia del equipo

Esta modalidad tiene como finalidad probar el videojuego, no mantener el equilibrio competitivo.

Equipa a los compañeros con armas, armaduras, salud, daño, aguante y capacidades considerablemente superiores a las normales.

Pueden estar deliberadamente sobredimensionados.

Quiero que sean ellos quienes realicen la mayor parte del combate mientras yo observo, exploro, participo y compruebo el funcionamiento del mundo.

Permite que yo gane experiencia, suba de nivel, recoja objetos y progrese dentro de esta modalidad.

Los compañeros deben poder enfrentarse a enemigos fuertes y sobrevivir durante varias noches.

Protección especial del jugador

Mientras exista algún compañero operativo, el equipo debe priorizar mi supervivencia.

Implementa protección reforzada, rescate, recuperación y asistencia cuando mi salud esté en peligro.

Evita que muera durante combates ordinarios.

Solamente debería existir un riesgo real de derrota definitiva cuando todo el equipo sea aniquilado, por ejemplo, ante un jefe especialmente poderoso.

No quiero perder una expedición de pruebas por un enemigo común.

Comunicación del equipo

Incorpora mensajes breves y discretos que indiquen qué están haciendo.

Ejemplos:

- «Sígueme, he encontrado otro camino».
- «Enemigos delante».
- «Voy a investigar esa entrada».
- «Hemos encontrado un refugio».
- «Se acerca la noche».
- «Mantente detrás de nosotros».
- «Hay algo interesante en esta zona».
- «Reagrupándonos».

No necesitas conectar ninguna API de inteligencia artificial ni implementar voces generadas.

Utiliza decisiones locales, estados y mensajes contextuales.

Presupuesto: 0 euros.

Controles mínimos

Permíteme:

- Iniciar una expedición asistida.
- Seguir libremente al equipo.
- Ordenar que espere.
- Solicitar que se reagrupe.
- Continuar la expedición.
- Solicitar que busque un refugio.
- Cambiar el destino cuando sea necesario.
- Finalizar la expedición.

El funcionamiento predeterminado debe ser autónomo.

No quiero tener que dar órdenes constantemente.

4. Diagnóstico de rendimiento y exploración

Incorpora un panel de diagnóstico opcional, compacto y activable durante las expediciones de prueba.

Debe mostrar, cuando sea técnicamente posible:

- FPS actuales y promedio.
- Tiempo por fotograma.
- Región y sector actual.
- Coordenadas.
- Entidades activas.
- Enemigos activos.
- Sectores cargados.
- Draw calls.
- Triángulos renderizados.
- Memoria disponible para medir.
- Calidad gráfica seleccionada.

Registra automáticamente caídas importantes de FPS y su contexto.

Permite copiar un informe de diagnóstico que incluya la ubicación, las métricas y los eventos recientes para poder comunicarte dónde aparecen los problemas.

Diferencia las métricas realmente disponibles de las estimaciones.

El panel no debe provocar por sí mismo una pérdida significativa de rendimiento.

5. Aislamiento del modo de pruebas

La expedición asistida debe funcionar con partidas independientes.

No debe alterar:

- Las cuatro dificultades originales.
- El equilibrio normal.
- Las partidas existentes.
- La muerte permanente de Pesadilla.
- Los rankings.
- El cooperativo normal.
- La economía del juego.

No permitas transferir equipamiento sobredimensionado ni recompensas de prueba a partidas normales.

El objetivo es disponer de una herramienta de exploración, evaluación y detección de errores que pueda seguir utilizando durante todas las próximas misiones.

6. Rapidez y rendimiento

Prioriza el equipo autónomo de exploración.

Reutiliza la navegación, el combate, los personajes, las animaciones y los sistemas existentes.

No construyas un nuevo motor ni introduzcas servicios externos.

Optimiza la inteligencia de los compañeros mediante actualizaciones escalonadas, navegación compartida cuando corresponda y comprobaciones locales.

Evita que cuatro compañeros adicionales destruyan el rendimiento móvil.

No simules descubrimientos, refugios ni contenido inexistente. Los compañeros deben explorar el mundo que realmente está implementado.

7. Verificación, publicación y continuidad

Comprueba rápidamente que:

- La música y los efectos han mejorado.
- La cinemática representa correctamente el mundo.
- Los cuatro compañeros dirigen realmente la expedición.
- Combaten y protegen al jugador.
- Exploran sectores diferentes.
- Pueden reagruparse.
- Buscan refugios existentes.
- El diagnóstico funciona.
- Las partidas normales no resultan afectadas.

Mantén actualizado el protocolo de continuidad y relevo entre agentes.

Guarda el código y los puntos de control en una rama recuperable.

Publica estas mejoras en producción siguiendo el procedimiento existente, actualiza el service worker y verifica que se sirve la nueva versión.

Regenera MazeRunner.html y la APK siguiendo el flujo habitual.

Comunícame brevemente:

- Enlace para jugar.
- Cómo activar la expedición asistida.
- Cómo activar el diagnóstico.
- Commit publicado.
- Limitaciones reales, si existen.

Una vez publicado y verificado, continúa con la misión 5B cuando te entregue sus instrucciones.

Yo utilizaré la versión publicada para explorar, descubrir errores y evaluar el videojuego mientras tú sigues desarrollando las siguientes funcionalidades.

Prioridad absoluta: necesito poder empezar a explorar el laberinto acompañado de un equipo potente, autónomo y capaz de guiarme por el mundo real lo antes posible.
