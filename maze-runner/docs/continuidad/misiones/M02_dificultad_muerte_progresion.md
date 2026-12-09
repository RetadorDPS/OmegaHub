<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-08T21:33:04.853Z (UTC). No editar: es la fuente original. -->

ENTREGA 2/10 — SISTEMA DE DIFICULTAD, MUERTE, PROGRESIÓN Y RECOMPENSAS

Continúa trabajando sobre el proyecto real del juego que acabas de auditar. Esta es la segunda fase del desarrollo. Antes de modificar nada, revisa el informe de auditoría, la documentación de continuidad y el código existente.

1. Objetivo principal

Implementar o consolidar un sistema de cuatro dificultades que cambie realmente la experiencia de supervivencia, el riesgo de morir, las penalizaciones, las estadísticas y las recompensas.

No quiero cuatro etiquetas que solamente cambien la vida o el daño de los enemigos. Cada dificultad debe tener una identidad propia.

IMPORTANTE: conserva las mecánicas actuales que funcionen. No crees sistemas duplicados, no reconstruyas el juego desde cero y no elimines características existentes sin una razón técnica justificada.

2. Las cuatro dificultades

FÁCIL

Pensada para explorar y progresar sin perderlo todo.

- No existe muerte permanente.
- Al morir, el personaje reaparece en la base.
- Pierde muy poco de los objetos que lleva encima.
- No pierde niveles ni estadísticas permanentes.
- Puede continuar explorando y progresando.
- Los enemigos siguen siendo peligrosos, pero la presión general es menor.

NORMAL

La experiencia de supervivencia equilibrada.

- El personaje puede reaparecer después de morir.
- La pérdida de objetos debe ser mayor que en Fácil.
- Morir debe tener consecuencias reales.
- Se conserva el progreso permanente del personaje, salvo que el sistema actual justifique otra regla ya existente.
- Los enemigos presentan una dificultad equilibrada.
- La progresión debe sentirse importante y satisfactoria.

DIFÍCIL

Una experiencia donde cada expedición implica riesgos importantes.

- Las pérdidas de objetos al morir son considerablemente mayores.
- Puede haber pérdida de niveles o penalizaciones de estadísticas, según las reglas que se definan.
- Algunas zonas, criaturas y desafíos pueden exigir un nivel mínimo o preparación suficiente.
- Morir debe provocar un retroceso significativo.
- Los enemigos deben representar una amenaza mayor.
- El jugador debe tener que preparar su equipo, administrar recursos y decidir cuándo retirarse.

PESADILLA

La dificultad extrema, con muerte permanente.

- Cada personaje tiene una sola vida.
- Si muere, ese personaje y su partida quedan permanentemente terminados.
- No puede reaparecer ni recuperar la partida mediante los mecanismos normales de guardado.
- Debe existir una protección robusta contra duplicación de partidas, restauración de estados antiguos y otros exploits.
- Debe ofrecer recompensas y equipamiento especiales que justifiquen el riesgo.
- Puede contar con variantes más poderosas de armas, armaduras y objetos.
- Los enemigos también deben ser mucho más peligrosos.
- No debe convertirse en una dificultad fácil por darle estadísticas exageradas al jugador: tiene que seguir siendo una experiencia exigente.

La muerte permanente debe estar vinculada al personaje y a su partida, no ser una simple pantalla que se pueda evitar recargando.

3. Escalado real de estadísticas

Diseña un sistema centralizado y configurable para que cada dificultad pueda modificar, de manera independiente:

Estadísticas del jugador:

- Vida máxima.
- Daño de ataque.
- Defensa y resistencia.
- Aguante máximo.
- Recuperación de aguante.
- Regeneración de vida, si existe.
- Bonificaciones y penalizaciones de estadísticas.

Estadísticas de los enemigos:

- Vida máxima.
- Daño.
- Defensa.
- Velocidad.
- Agresividad.
- Resistencia.
- Recompensas y experiencia.

Progresión:

- Experiencia obtenida.
- Experiencia necesaria para subir de nivel.
- Recompensas por derrotar criaturas.
- Recompensas de jefes.
- Calidad y frecuencia de objetos encontrados.
- Penalizaciones por muerte.

No apliques un multiplicador general a todo. Cada atributo debe poder equilibrarse por separado.

4. Armas y equipamiento por dificultad

Quiero que el sistema permita que un mismo tipo de arma tenga variantes con estadísticas diferentes.

Ejemplo ilustrativo:

- Una espada negra normal puede tener 1.000 puntos de daño.
- Una variante especial de Pesadilla podría tener 3.000 puntos de daño.

Esos números son solamente ejemplos. No los establezcas como valores definitivos.

El sistema debe permitir:

- Variantes de armas por dificultad.
- Armaduras con diferentes niveles de protección.
- Objetos exclusivos.
- Mejoras y bonificaciones especiales.
- Recompensas difíciles de conseguir.
- Identificación visual de la rareza y procedencia del objeto.

La dificultad debe quedar asociada al origen del objeto cuando sea necesario para evitar que se puedan transferir objetos exclusivos y romper el equilibrio de otros modos.

5. Integridad y protección contra exploits

Investiga cómo funciona actualmente el guardado y la carga de partidas.

Implementa las protecciones necesarias para:

- Evitar cambiar la dificultad de una partida para eliminar penalizaciones.
- Evitar duplicar objetos mediante guardados y cargas.
- Evitar recuperar personajes eliminados en Pesadilla mediante mecanismos normales.
- Evitar que una muerte se registre parcialmente.
- Mantener coherencia entre inventario, personaje, progreso y estado de la partida.

Si el juego utiliza Supabase u otro backend, aprovecha la infraestructura existente. No introduzcas un segundo sistema de persistencia ni confíes exclusivamente en el cliente para validar una muerte permanente.

No afirmes que la muerte permanente es invulnerable a manipulaciones si la arquitectura actual no permite garantizarlo. Documenta cualquier limitación.

6. Equilibrio y experiencia de juego

No quiero que la solución consista simplemente en aumentar la vida de los monstruos.

El jugador debe poder mejorar mediante:

- Subida de nivel.
- Mejor equipamiento.
- Preparación.
- Administración de recursos.
- Exploración.
- Decisiones tácticas.

La dificultad debe aumentar el desafío sin crear situaciones injustas o imposibles por errores de escalado.

Ten especial cuidado con el equilibrio entre:

- El agotamiento del aguante.
- La cantidad de enemigos que pueden perseguir al jugador.
- La capacidad de escapar.
- El daño recibido.
- La recuperación después de un combate.

El juego ya tiene una dificultad que me gusta en términos generales. No quiero que lo conviertas en un paseo, pero tampoco que el jugador quede condenado a morir sin opciones.

7. Interfaz y claridad

La selección de dificultad debe explicar claramente sus consecuencias antes de iniciar una partida.

En la interfaz deben quedar claros:

- El nombre de la dificultad.
- El nivel de riesgo.
- Las penalizaciones por morir.
- Si existe muerte permanente.
- Las recompensas especiales.

En Pesadilla, muestra una advertencia clara antes de confirmar la creación del personaje.

No recargues la interfaz. Respeta el estilo visual actual del juego.

8. Arquitectura preparada para futuras expansiones

El sistema debe permitir incorporar posteriormente:

- Nuevas zonas.
- Nuevas criaturas.
- Jefes.
- Armas y armaduras.
- Clases de personaje.
- Habilidades.
- Recompensas exclusivas.
- Multijugador.

Evita introducir condiciones dispersas por cientos de archivos. Utiliza la arquitectura y los patrones que hayas identificado en la auditoría.

9. Pruebas obligatorias

Antes de dar esta fase por terminada, verifica:

1. Que las cuatro dificultades se pueden seleccionar correctamente.
2. Que cada dificultad aplica sus propias estadísticas.
3. Que las penalizaciones por muerte funcionan.
4. Que las partidas guardadas conservan su dificultad.
5. Que Pesadilla registra correctamente la muerte permanente.
6. Que no se pueden recuperar personajes eliminados mediante el flujo normal del juego.
7. Que las recompensas y estadísticas no se mezclan entre dificultades.
8. Que el inventario no duplica ni pierde objetos incorrectamente.
9. Que el sistema actual de guardado sigue funcionando.
10. Que no se han roto las mecánicas existentes.

Si hay pruebas automatizadas, amplíalas. Si faltan, crea pruebas para las partes críticas.

10. Condiciones de entrega

Trabaja directamente sobre el proyecto existente.

No hagas una demostración independiente ni una versión paralela del juego.

No avances todavía a la expansión del mundo ni a las siguientes entregas. Primero deja esta fase correctamente implementada y probada.

Al terminar, entrégame un informe que incluya:

- Qué has implementado realmente.
- Qué archivos has modificado.
- Qué sistemas existentes has reutilizado.
- Qué cambios has realizado en la base de datos, si corresponde.
- Qué pruebas has ejecutado y sus resultados.
- Qué problemas quedan pendientes.
- Qué limitaciones de seguridad existen.
- Qué decisiones técnicas debemos conservar para la siguiente fase.

Si detectas que alguna parte de esta entrega necesita una decisión mía o un cambio que pueda romper datos existentes, detente antes de realizarlo y explícame el problema.

La prioridad es construir un sistema sólido, escalable y compatible con el juego actual, no simplemente terminar rápido.
