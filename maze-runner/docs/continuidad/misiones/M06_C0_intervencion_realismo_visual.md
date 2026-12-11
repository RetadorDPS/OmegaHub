# INTERVENCIÓN PRIORITARIA — REALISMO VISUAL, PERSONAJES, COLISIONES Y CÁMARA

> Encargo literal del propietario, recibido el 2026-12-11 justo después de cerrar la misión 6B y **antes** de la 6C. Al terminar: publicar, comunicar el enlace y las limitaciones reales y **quedar a la espera de la 6C** (no empezarla).

---

INTERVENCIÓN PRIORITARIA — REALISMO VISUAL, PERSONAJES, COLISIONES Y CÁMARA

Antes de comenzar la misión 6C, realiza una intervención seria sobre la calidad visual y física del videojuego.

No quiero parches superficiales. Investiga las causas reales de los problemas y aplica soluciones reutilizables en todo el mundo.

1. Personajes humanos realistas

Rediseña y mejora considerablemente los personajes de la fogata inicial, que actualmente presentan una calidad visual insuficiente.

Extiende estas mejoras al protagonista, compañeros, NPC y demás personajes humanos.

Trabaja especialmente en:

- Anatomía y proporciones humanas.
- Rostros, cabello y manos.
- Vestimenta y armaduras.
- Materiales y texturas.
- Posturas naturales.
- Respiración y movimientos en reposo.
- Animaciones al sentarse y levantarse.
- Movimiento, combate e interacciones.
- Identidad visual individual.

Los personajes humanos deben estar entre los elementos visualmente más cuidados del videojuego.

Investiga modelos y animaciones gratuitos de calidad profesional, verificando sus licencias y compatibilidad.

2. Agarre de armas

Continúan existiendo problemas con el agarre de las armas.

Revisa nuevamente todas las familias de equipamiento.

Corrige la posición de las manos, dedos, muñecas, brazos y armas.

Las armas no deben atravesar el cuerpo ni mantenerse en posiciones artificiales.

Utiliza anclajes individuales, restricciones de movimiento y cinemática inversa cuando sea viable.

Comprueba espadas, machetes, hachas, lanzas, arcos y escudos durante reposo, desplazamiento, combate, salto y escalada.

No consideres solucionado este problema sin realizar comprobaciones visuales.

3. Colisiones físicas y visuales

Existe un problema generalizado de elementos que atraviesan otros elementos.

Revisa integralmente las colisiones entre:

- Personajes y muros.
- Personajes y enemigos.
- Compañeros entre sí.
- Personajes y objetos.
- Armas y cuerpos.
- Techos y obstáculos bajos.
- Elementos escalables.
- Puertas y estructuras.

En los pasadizos donde es obligatorio agacharse, ninguna parte importante del cuerpo debe atravesar visualmente el muro antes de agacharse.

Sincroniza las dimensiones de los colliders con las posturas y animaciones.

Los enemigos deben tener presencia física. El jugador no debe poder atravesarlos libremente.

Evita también que varios enemigos o compañeros ocupen exactamente el mismo espacio.

Diferencia las colisiones de desplazamiento de las áreas de impacto de combate.

Busca un equilibrio entre solidez física, fluidez y rendimiento.

4. Parkour natural y de máximo realismo

Revisa profundamente los saltos, escaladas, desplazamientos agachados y superación de obstáculos.

Los elementos escalables deben parecer parte natural del escenario.

Integra:

- Muros deteriorados.
- Columnas caídas.
- Raíces.
- Rocas.
- Escombros.
- Troncos.
- Grietas.
- Desniveles.
- Estructuras derrumbadas.

Evita obstáculos artificiales que parezcan colocados exclusivamente para activar una mecánica.

Mejora el contacto de manos y pies con las superficies, la anticipación del movimiento, la transferencia de peso, el impulso y el aterrizaje.

No permitas deslizamientos, teletransportes, movimientos flotantes ni intersecciones evidentes.

Adapta las animaciones a las dimensiones reales de los obstáculos.

5. Calidad visual del suelo

Realiza un trabajo serio sobre los suelos de todo el mundo, especialmente el área inicial y la zona de la fogata.

Evita superficies planas, repetitivas, artificiales o visualmente pobres.

Mejora:

- Tierra.
- Hierba.
- Piedras.
- Barro.
- Musgo.
- Raíces.
- Hojas secas.
- Desgaste.
- Grietas.
- Humedad.
- Transiciones entre materiales.
- Integración con muros y vegetación.

Utiliza variaciones naturales, materiales optimizados, detalles ambientales y técnicas eficientes de mezcla de texturas.

Cada bioma debe tener un suelo reconocible y coherente con su entorno.

No sobrecargues el escenario con geometría innecesaria.

6. Cámara en corredores estrechos

Localiza específicamente las zonas donde los muros están mucho más próximos entre sí y la cámara resulta incómoda.

Revisa también el comportamiento durante combates en espacios reducidos.

Implementa una cámara en tercera persona adaptativa que considere:

- Anchura del corredor.
- Distancia a paredes.
- Altura disponible.
- Posición de enemigos.
- Orientación del personaje.
- Estado de combate.
- Movimiento y apuntado.

Utiliza ajustes suaves de distancia, altura, desplazamiento lateral y campo de visión cuando resulte apropiado.

Evita acercamientos bruscos, vibraciones, intersecciones y pérdida de visibilidad.

Cuando sea necesario, utiliza ocultación o transparencia temporal y localizada de elementos que bloqueen la visión.

No recuperes la cámara en primera persona.

El jugador debe sentir que está en un espacio estrecho, pero no que está luchando contra la cámara.

7. Combate en espacios reducidos

Revisa la interacción entre cámara, personaje, enemigos, compañeros y paredes durante los enfrentamientos.

Evita acumulaciones de personajes, bloqueos injustos e intersecciones.

Adapta el posicionamiento de los compañeros y enemigos al espacio disponible.

Conserva las limitaciones físicas de los corredores, pero consigue que el combate resulte natural, legible y fluido.

8. Investigación y calidad profesional

Investiga soluciones técnicas utilizadas en videojuegos modernos para animación procedural, cinemática inversa, colisiones, parkour, cámaras adaptativas y materiales de terreno.

Adapta las mejores soluciones compatibles con el motor existente.

Presupuesto adicional: 0 euros.

Prioriza recursos gratuitos, optimizados y con licencias verificadas.

Mantén como requisito fundamental el funcionamiento en dispositivos móviles modestos.

9. Verificación y publicación automática

Realiza comprobaciones visuales desde diferentes ángulos y recorridos reales por el mapa.

Comprueba especialmente:

- Personajes de la fogata.
- Personajes humanos.
- Agarre de armas.
- Colisiones con enemigos.
- Pasadizos bajos.
- Escalada y saltos.
- Calidad del suelo.
- Corredores estrechos.
- Combates en espacios reducidos.
- Rendimiento móvil.

No declares solucionado un problema únicamente porque el código compile.

Conserva las partidas existentes, las cuatro dificultades, las escuadras, el inventario y el cooperativo.

Guarda el código y actualiza la documentación permanente de continuidad.

El propietario autoriza publicar y desplegar automáticamente esta intervención cuando esté funcional y verificada.

Actualiza el service worker, verifica producción y regenera MazeRunner.html y la APK.

Comunica el enlace actualizado y las limitaciones reales.

Después, queda preparado para recibir la misión 6C.

DIRECTRIZ FINAL:

El objetivo no es solamente que las mecánicas funcionen.

El objetivo es que visualmente parezcan naturales, físicamente creíbles y profesionalmente construidas.
