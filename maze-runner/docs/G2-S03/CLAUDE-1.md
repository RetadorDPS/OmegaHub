# Claude 1 · Dirección técnica, mundo y jugabilidad

Ejecuta esta misión de principio a fin. Lee README.md y CONTRATO.md en este directorio y abre arte/01.webp a 06.webp. Implementa en g2/s03-mundo. Eres responsable de la integración final. Trabaja sobre el juego real. Avanza por hitos verificables sin pedir confirmación rutinaria. No cambies otros sectores para demostrar G2.

## A1 · Medir antes de ampliar

- Revisa instrucciones del repo y continuidad. Localiza r01.s03, n=3, fila 1 columna 2 en src/world.js, las definiciones en src/data/regions.js y src/sectors.js, el acceso este desde el Área y r01-r02.brecha hacia r02.s01. Comprueba qué se genera en la revisión actual. Inventaría puertas, botín, misiones, NPC, rutas, mapa, cambios nocturnos, guardado y referencias por coordenadas. Registra pruebas iniciales.
- Fija cuatro semillas comunes. Mide suelo alcanzable de S03 por superficie, número de bifurcaciones, distancias, tiempos y coste de carga. Objetivo de ampliación al menos 2,5 veces el suelo explorable original por semilla. Publica el antes y después y explica cualquier desvío. Evita contar agua inaccesible, techos y duplicados. Conserva una sensación de laberinto.
- La rejilla comparte anchos de columna y alturas de fila. No multipliques colW, rowH o DIL globales. Diseña extensiones locales de S03 con celdas independientes y conexiones físicas continuas, o superficies superpuestas navegables si escasea terreno. Asegura que coordenadas, mapas, colisiones y ruta de las Ruinas sigan coherentes. No invadir vecinos, crear otro piso ni teletransportar a un menú.
- Versiona el trazado. Guarda semilla, superficies y estados estables. Migra una copia de partidas previas preservando inventario, derrotas, objetos, mapa y descubrimientos válidos. Si una posición queda dentro de piedra, buscar suelo seguro cercano de la misma zona. Comprobar migración repetida y reversión. No exigir partida nueva.

## A2 · Primer recorrido funcional y cámara

- Construye primero la avenida y la galería con bloqueo geométrico real. Entrega al 2 una muestra del layout y un evento de ataque según CONTRATO. Mientras desarrolla el arte continúa el resto del recorrido.
- Nueva cámara elevada diagonal de orientación estable. Empezar en 50° hacia abajo desde la horizontal, probar 45–55°, azimut 45° y perspectiva suave. Referencia 01 para escala, personaje aproximadamente 10–14 % de la altura útil. Ajustar distancia al formato horizontal. Movimiento siempre relativo a pantalla, independiente de mirar, atacar y apuntar. Prohibir giros automáticos al invertir marcha. Amortiguar el seguimiento y anticipar levemente el avance. Abrir para el jefe sin perder al jugador. Al salir restaurar el comportamiento anterior sin invertir ejes ni dar saltos.
- Revisar src/render3d.js, camvol.js y visibility.js. Separar visión del héroe, recorte de cámara, colisión y visibilidad del mapa. Mantener zócalos opacos y recortar sólo las partes altas interpuestas con una tapa de piedra. Cubrir huecos con caras cerradas económicas. No transparentar toda la sala. Evitar huecos blancos, revelar subsuelo, enemigos detrás de muros, reflejos de secretos, marcadores prematuros o pérdida de visión al cruzar bajo el puente.
- Usar las mismas superficies para movimiento, enemigos y proyectiles. Ajustar parkour, apoyo y transición entre alturas. Verificar distancias de interacción en móvil.

## A3 · Un único sector con seis ambientes

Conectar avenida → jardín o galerías → cruce → plaza. Jardín y galerías se comunican por un desvío. Refugio lateral con grieta descubrible y regreso. Plaza abre atajo a avenida. Mantener ruta al portón independiente. Crear por lo menos dos circuitos, tres atajos, dos escondites, una cámara opcional y un refugio. Encajar curvas, diagonales visuales, descansos y cambios de vista. Rango inicial en metros si la escala lo confirma: pasos secretos 1,5–2,5, secundarios 7–10, principales 12–18, avenidas 20–30, plaza 45–60 de diámetro. No poner combate obligatorio en grietas.

Revisar reshuffleSector. Por la noche sólo reconfigurar ramales seguros. Proteger anclas, puentes, actores, mecanismos, refugio y retornos. Verificar conectividad tras cada modificación y deshacer si falla. No permitir que el laberinto encierre al jugador.

## A4 · Vida, riesgo y motivación

- Reutilizar src/expedition.js, fauna, ecology, encounters y combate existentes. Las rutas de expansión no pueblan automáticamente la Región 1. Comprobar cada especie, activación por proximidad, ID persistente y carga de GLB en partida normal. Habilitar la lógica necesaria localmente. No duplicar gestores ni crear criaturas cada vez que se entra.
- Distribuir los animales y adversarios del README con un mínimo de diez tipos a lo largo de los ciclos. Hacer que la fauna huya, beba, cace o descanse. Cigüeña pacífica. Dejar huellas y avisos de sonido antes de una emboscada. Evitar apariciones en cámara y agresión en el acceso. Empezar con uno o dos atacantes simultáneos, reservar los fuertes para desvíos y noche. Permitir huida y recuperación. Diferenciar patrullas diurnas y nocturnas.
- Dos élites opcionales, centinela de la galería y minotauro cazador. Este último sigue pistas y se agota tras una carga que puede esquivarse contra una columna. Ocultar enemigos fuera de visión incluso en el minimapa. Evitar atacar entre alturas. Probar los casos de presa herida con y sin intervención.
- Guardián de la Brecha con tres patrones: barrido en abanico, golpe lineal adelantado y tirón de cadena con espacio seguro. Al 45 % combina dos ataques con pausa de recuperación. Ensayar avisos de 0,85–1,3 s y ajustar al tiempo de esquiva real. Dar al 2 la misma geometría y tiempos que usa el daño. Que pueda esquivarse con equipo inicial. Probar derrota, retirada, reintento y premio único. Usar un objeto ya funcional de valor razonable, verificar miniatura y equipo, bolsa si mochila llena. Mantener intactos el Verdugo y sus ocho premios de expedición.
- Atar los anillos al relato. Una nota explica el torno, las galerías liberan el contrapeso y la plaza abre el retorno. Llevar pistas breves al diario sin revelar secretos. Guardar progresión y atajos.

## A5 · Integrar, perfilar y publicar

Trae g2/s03-arte, revisa su registro y fusiona por hitos. Comprueba el contrato, elimina adaptadores provisionales, prueba los casos compartidos y compara imágenes. Si falta el otro trabajo, completa tus pruebas y deja el punto de integración preciso. Nunca inventes que ya se integró. Ajusta caché y carga diferida de los recursos G2. Conserva el SHA de reversión. Una vez integrada y comprobada, publica sólo la versión jugable conjunta en el proyecto Vercel maze-runner-laberinto de OmegaHub. Verifica alias, SHA, arranque frío y actualización desde el servicio anterior. Entrega URL, controles, acceso desde El Área, evidencias y límites. No extender G2 hasta que Daniel lo pruebe.
