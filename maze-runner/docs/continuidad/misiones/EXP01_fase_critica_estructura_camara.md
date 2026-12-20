# EXP-01 · Fase crítica obligatoria: reconstrucción estructural, volumétrica y sistema de cámara

> Encargo del propietario recibido el 2026-12-20. Texto literal, sin cambios. Los textos de EXP-01 (resto de fases) y EXP-03 todavía no están en el repositorio: no se inventan.

```text
FASE CRÍTICA OBLIGATORIA
RECONSTRUCCIÓN ESTRUCTURAL, VOLUMÉTRICA Y SISTEMA DE CÁMARA

Antes de comenzar a construir los nuevos sectores, debes
resolver un problema gráfico y estructural existente en
el laberinto.

Durante las pruebas reales hemos conseguido acercar al
personaje a las paredes y manipular la cámara hasta
atravesarlas visualmente.

Esto permite observar:

- Partes del laberinto situadas detrás de los muros.
- Espacios blancos.
- Áreas sin geometría visible.
- Superficies interiores incorrectas.
- Zonas que deberían permanecer ocultas.
- Límites artificiales del escenario.

Este problema debe solucionarse desde su origen.

==================================================
1. AUDITORÍA DE LA ESTRUCTURA ACTUAL
==================================================

Analiza cómo están construidos actualmente los muros,
sus superficies, grosor, normales, materiales, geometría,
colisiones y espacios residuales.

Investiga también:

- Near clipping de la cámara.
- Backface culling.
- Geometría de una sola cara.
- Huecos entre módulos.
- Sectores descargados prematuramente.
- Errores de ocultación de geometría.
- Diferencias entre geometría visual y física.
- Límites del escenario.

Identifica y reproduce los errores existentes antes de
comenzar la expansión.

==================================================
2. LABERINTO FÍSICAMENTE SÓLIDO
==================================================

Queremos que el laberinto tenga una representación
estructural coherente.

Cada espacio interior de la estructura debe clasificarse
como transitable, sólido, reservado, habitación, pasadizo
o espacio especial.

No permitas zonas residuales indefinidas que puedan
producir vistas accidentales hacia el vacío.

Desarrolla un sistema eficiente de representación de
volúmenes sólidos.

Los espacios interiores que no tengan utilidad jugable
deben tratarse como masa sólida de roca, tierra, hielo
o estructura arquitectónica según el bioma.

Utiliza geometría simplificada, representación lógica
de ocupación y colisiones eficientes.

No generes geometría detallada dentro de masas sólidas.

No construyas caras internas innecesarias.

No añadas iluminación, texturas, objetos ni procesamiento
individual a espacios inaccesibles.

Agrupa volúmenes compatibles siempre que sea posible.

Renderiza únicamente las superficies necesarias.

No rellenes el mundo indiscriminadamente con miles
de cubos independientes.

La estructura debe ser coherente tanto para el personaje
como para enemigos, cámara, proyectiles y navegación.

==================================================
3. APROVECHAMIENTO DE ESPACIOS INTERIORES
==================================================

Analiza las zonas residuales existentes entre corredores
y muros del laberinto.

Aprovecha una parte de estos espacios para incorporar:

- Refugios abandonados.
- Habitaciones ocultas.
- Pasadizos secretos.
- Cámaras antiguas.
- Almacenes olvidados.
- Escondites de aventureros.
- Habitaciones de descanso.
- Atajos.
- Trampas.
- Salas especiales.
- Conexiones verticales.

Distribución orientativa inicial de espacios residuales
aprovechables:

70% masa sólida.
8% habitaciones ocultas.
6% pasadizos secretos.
5% refugios.
5% cámaras abandonadas.
3% mecanismos y trampas.
3% salas especiales.

Estos porcentajes son ajustables según dimensiones,
arquitectura, jugabilidad y rendimiento.

No conviertas todos los muros en secretos.

Mantén el misterio y la incertidumbre.

Realiza esta mejora tanto en el laberinto existente
como en los sectores nuevos.

Preserva todas las partidas antiguas y su progreso.

==================================================
4. NUEVO SISTEMA DE CÁMARA
==================================================

La cámara debe disponer de protección física independiente
de las colisiones del personaje.

Implementa comprobaciones volumétricas mediante spherecast,
barrido de volumen o una solución equivalente adecuada
al motor existente.

Comprueba el recorrido entre el punto de seguimiento
del personaje y la posición deseada de la cámara.

Comprueba también el desplazamiento desde la posición
anterior para evitar atravesar esquinas durante giros
rápidos.

Protege el plano cercano de la cámara y sus esquinas
frente a intersecciones con superficies.

La cámara debe:

- Acercarse cuando encuentre un obstáculo.
- Recuperar suavemente su distancia cuando exista espacio.
- Evitar atravesar paredes, pilares, techos y puertas.
- Evitar introducirse dentro del personaje.
- Adaptarse a corredores estrechos.
- Adaptarse a diferentes alturas.
- Mantener la visibilidad durante el combate.
- Evitar vibraciones y movimientos bruscos.
- Conservar una última posición válida segura.

La seguridad de la colisión debe tener prioridad sobre
el suavizado de los movimientos.

No permitas que la interpolación atraviese paredes.

No utilices la transparencia completa de los muros
como solución general.

No permitas que la cámara revele espacios secretos,
enemigos o tesoros situados detrás de estructuras.

==================================================
5. PASAJES ESPECIALES
==================================================

Prepara el sistema para permitir acciones contextuales
en determinados espacios:

- Pasar lateralmente entre paredes.
- Agacharse para atravesar grietas.
- Arrastrarse por pasos bajos.
- Retirar temporalmente una mochila voluminosa.
- Empujar una puerta oculta.
- Atravesar una abertura deteriorada.

La cámara deberá adaptarse a cada situación.

Coordina las necesidades de animación con el otro Claude.

No simules estas acciones haciendo atravesar al personaje
una pared sólida.

==================================================
6. OCULTACIÓN Y DESCUBRIMIENTO
==================================================

Las habitaciones secretas y los espacios interiores
desconocidos no deben aparecer en el minimapa ni en el
mapa completo antes de ser descubiertos.

No deben generar marcadores visibles prematuramente.

Evita que la iluminación, sombras, partículas, nombres,
barras de vida o indicadores atraviesen las paredes y
revelen su existencia.

Cuando el jugador descubra una habitación, registra su
descubrimiento permanentemente en la partida.

Si es un refugio, permite identificarlo posteriormente
mediante un marcador específico.

==================================================
7. PREPARACIÓN ACÚSTICA
==================================================

Asigna información estructural a los muros:

- Material.
- Grosor.
- Altura.
- Grado de apertura.
- Conexiones entre espacios.
- Capacidad de amortiguación acústica.

Esta información será utilizada posteriormente por
el sistema de sonido espacial de EXP-03.

Una criatura detrás de una pared gruesa deberá percibirse
de manera diferente a una criatura situada detrás de
una puerta abierta.

==================================================
8. OPTIMIZACIÓN ESTRUCTURAL
==================================================

Implementa las soluciones adecuadas al motor existente:

- Combinación de superficies compatibles.
- Eliminación de caras interiores.
- Colisiones simplificadas.
- Índices espaciales.
- Agrupación por sectores.
- Ocultación de geometría no visible.
- Carga progresiva.
- Reutilización de materiales.
- Geometría de respaldo en límites de carga.

Nunca permitas que el jugador pueda observar el vacío
porque un sector todavía no haya terminado de cargar.

Mantén superficies de cierre y colisiones válidas hasta
que la geometría correspondiente esté preparada.

==================================================
9. PRUEBAS OBLIGATORIAS
==================================================

Crea una batería de pruebas específicas intentando
provocar deliberadamente errores gráficos.

Prueba:

- Pegar al personaje a una pared.
- Retroceder contra un muro.
- Girar la cámara 360 grados junto a una esquina.
- Saltar mientras se gira la cámara.
- Correr contra una pared.
- Combatir dentro de un corredor estrecho.
- Agacharse junto a una puerta.
- Entrar y salir de habitaciones pequeñas.
- Acercarse a paredes que oculten secretos.
- Atravesar límites entre sectores.
- Recorrer el escenario con carga lenta.
- Forzar caídas de fotogramas durante movimientos rápidos.
- Probar diferentes relaciones de aspecto móviles.
- Cargar partidas guardadas junto a muros.

Comprueba que ninguna de estas situaciones permita
observar zonas blancas, espacios inválidos o habitaciones
ocultas a través de superficies sólidas.

Entrega evidencias visuales, resultados y mediciones.

No des por terminada esta fase si siguen existiendo
errores reproducibles de cámara atravesando paredes.

Una vez resuelta la base estructural, continúa con las
demás fases de EXP-01 y la construcción de los nuevos
sectores.```
