# G2 • Sector 3 | Ciudadela de los Olvidados

**Estado inicial · Encargo de diseño. Implementación pendiente.** Daniel probará este sector en la partida normal antes de extender G2. Conservad el juego existente, el motor, los personajes, el equipo, las partidas y el resto del primer piso. Las seis láminas son conceptos generados. No son capturas, texturas de fondo ni garantía de rendimiento.

**Claude 1** lee este archivo entero, abre las seis imágenes y ejecuta [Mundo e integración](CLAUDE-1.md). **Claude 2** hace lo mismo con [Arte y combate](CLAUDE-2.md). Ambos leed [el contrato y las pruebas](CONTRATO.md) antes de programar. Trabajad en paralelo desde el inicio. No esperéis a que el otro termine.

## Dónde empezar

Repositorio RetadorDPS/OmegaHub. Carpeta del juego maze-runner. Rama de documentación g2-sector-3. Base revisada 0818c06b752288cf43ac32838e85821c54199eaf en ccr-7cc92560-h40v46. Comprobad el HEAD actual, las instrucciones del repo y el despliegue. Si hay avances posteriores, incorporad el trabajo vigente sin sobreescribirlo. Conservad estos documentos.

    git fetch origin
    git switch -c g2/s03-mundo origin/g2-sector-3

Claude 2 sustituye g2/s03-mundo por g2/s03-arte. Si ya existe vuestra rama, retomadla y leed vuestro avance. Incorporad cambios nuevos de la base con merge normal y pruebas. Nada de force push, reset destructivo, credenciales en archivos o publicar ramas parciales sobre producción.

## Qué queremos sentir

Llegas por el este del Área y encuentras un torno con la cadena rota. Al otro lado de la plaza se ven dos rutas. El agua te lleva a una presa herida. El sonido de hierro sobre piedra anuncia guardias arriba. Los antiguos operadores dejaron símbolos de tres anillos que orientan hacia un refugio y un atajo. De noche el cazador cambia de ruta. Puedes retirarte con lo encontrado o arriesgarte a despertar al Guardián. La siguiente visita empieza con un acceso más corto y consecuencias visibles.

Que el primer hallazgo llegue pronto. Tras la entrada debe haber una decisión visible en 30 segundos y una recompensa útil en 2–3 minutos andando normal. Apuntar a 15–25 minutos de primera exploración completa, con desvíos y combate. Medir y ajustar. No alargar con tramos vacíos. La ruta existente hacia el Portón de la Brecha conserva sus condiciones, incluso si se evita al jefe.

## Seis vistas del mismo espacio

### 01 · Avenida de la Brecha

![Avenida](arte/01.webp)

El punto de referencia es el torno. Bifurcación, estatuas monumentales, dos lobos en movimiento, luz rasante. El jugador puede explorar, pasar con sigilo o probar su arma. Colocar una pista física de los operadores y suministros básicos. El portón de la lámina ilustra el lenguaje arquitectónico. Su estado real depende de la partida.

### 02 · Jardín inundado

![Jardín](arte/02.webp)

Dos rutas alrededor del canal, un vado y un desvío tras la caída del agua. Ciervo, leopardo y cigüeña ambiental. Rescate emergente con el sistema de Rastro de confianza. Castor y libélulas en orillas alternativas. Pisadas, espuma y sombra de árboles. Seguir marcas de humedad hasta el refugio es posible aun si falla la caza.

### 03 · Galerías partidas

![Galerías](arte/03.webp)

Escalera y puente transitable por arriba y por debajo. Dos lanceros patrullan. Un centinela pesado custodia el mecanismo de un atajo opcional. Alturas dentro del mismo piso. Las trayectorias y los ataques distinguen cada superficie. Hay ruta accesible sin ejecutar un salto perfecto.

### 04 · Refugio oculto

![Refugio](arte/04.webp)

Una grieta da acceso a un antiguo puesto de mantenimiento. El fuego se ve sólo tras descubrirlo. Contiene mapa parcial, materiales de cura, cama y alijo de una sola recogida. Permite descansar hasta el amanecer con las reglas del juego. No revelar en minimapa, sombras, selección o marcadores antes del hallazgo. Bloquear agresión y proyectiles a través de paredes.

### 05 · Cruce de la Escucha

![Cruce](arte/05.webp)

Cuatro caminos y salidas legibles. Farol portátil, charcos, pasos direccionales. Minotauro que rastrea de noche y licántropo que puede flanquear o disputar la presa. El jugador debe poder huir. No forzar dos élites a la vez. Variar visitas con jabalí de día y Oyente en el ramal oscuro. No congelar el reloj para reproducir la foto.

### 06 · Plaza del Guardián

![Plaza](arte/06.webp)

El Guardián de la Brecha es opcional, adaptado a un sector inicial, con identidad, identificador y recompensa propios. El Verdugo del Paso sigue en r03.s03. Cadena, braseros, barrido anticipado y ventana de ataque. Ganar abre el atajo de la plaza hacia la avenida, deja una pieza equipable reconocible en la mochila y modifica el torno. No sustituir el botín único de otros jefes.

## Cierre

Un solo mundo y modo normal. Nada de demostración en portada. Al terminar el trabajo conjunto, Claude 1 publica la versión integrada verificada en producción, facilita enlace, ruta desde El Área, controles, SHA y pruebas. Detener la expansión ahí hasta que Daniel juegue. Ningún agente debe iniciar el Sector 4.
