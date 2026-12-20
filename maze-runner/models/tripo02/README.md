# Laberinto · Tripo 02 | Encargo para Claude Code

Trabaja en la partida original a partir de M12. Lee ../../docs/m12/README.md y revisa la versión actual de ../../src/tripo01.js, selector, carga, guardado y sw.js antes de modificar nada. Conserva los cambios posteriores, los cuatro recursos de tripo01, partidas y controles. Un modo, progresión común sin clases. Cualquier personaje puede dominar cualquier arma. Sin Umbría, ensayos ni multijugador local. Solo preview privada para Daniel, sin promover a producción. No gastes créditos.

## Qué recibes

61 GLB (49 596 400 bytes en disco). Son copias de trabajo, con reducción de detalle en los modelos texturizados. catalogo.json indica propuesta para cada archivo, bytes, triángulos, imágenes, skins, animaciones y SHA-256. Ejecuta desde la raíz:

    node maze-runner/models/tripo02/verificar.mjs

Los nombres y destinos son provisionales, basados en las siluetas y las fichas. Abre cada modelo a 360° antes de asignarlo. Hay material clonado y de demostración. Documenta procedencia y permiso de uso de cada pieza antes de distribuirla comercialmente. Deja en reserva cualquier activo dudoso. No se identificó un centauro inequívoco. Comprueba ciervo y las demás siluetas antes de pedir otra generación. Hlam quedó fuera. No confundir la variante P2 sin textura con el personaje final.

## M13 · Una prueba completa dentro del juego

1. Mide primero M12 con recorrido reproducible desde el selector al primer combate. Registra tiempo hasta control, descargas, tiempos de fotograma p50/p95, llamadas de dibujo, triángulos y texturas. Repite con los cambios en el mismo dispositivo. Distingue emulación y móvil físico.
2. Crea un registro por ID estable que resuelva la ruta como tripo01. Mantén separados el actor lógico, su colisión y la representación. Conserva el ID del guardado y el recurso anterior como alternativa ante errores. Descarga solo el sector cercano. Nunca precargues el lote en sw.js. Reutiliza geometrías y materiales, separa esqueletos de instancias animadas, libera recursos al salir y evita duplicados al reentrar.
3. Inspecciona lobo y depredador frente a las dos criaturas antiguas. Usa la variante anatómicamente compatible para el primer reemplazo. Si alguna es bípeda, resérvala para otra familia. Ningún GLB del lote tiene esqueleto de animación ni clips. Prepara huesos, pesos y ciclos de reposo, marcha, carrera, ataque, impacto y muerte en copias derivadas. Si falta ese trabajo conserva la versión animada actual. Prohibido deslizar una estatua. Ajusta patas, giro, altura, alcance y momento de impacto.
4. Prueba cofre interactivo, mochila y espada-brasa con ambos protagonistas. Ancla por separado mano, espalda libre, exterior de mochila, cadera y farol. Comprueba guardar, sacar, correr, agacharse y girar junto a paredes. Corrige mirada frontal y expresión alerta relajada de Mateo e Iria con luz neutra, orientación de cabeza y cámara. Si la deformación está en la malla, corrige una copia y compara primeros planos.
5. Verifica normales y tangentes con luz rasante, texturas de dimensiones no potencia de dos y mipmaps en el móvil objetivo. El validador avisa de tangentes generadas durante el uso en parte del lote. licantropo.glb tiene 97 948 triángulos, crea una versión ligera y niveles de detalle antes de repetirlo. Revisa arquero por escenario adherido y conjunto por piezas separadas. Las armaduras completas necesitan ajuste y pesos antes de equiparlas.

Entrega primero esta misión en un commit aislado con vídeo o capturas, medidas y lista de incidencias. No actives en masa modelos pendientes. Para cada misión siguiente, repite pruebas y deja un commit reversible.

## M14 · La expedición que borró el camino

En el refugio, la cartógrafa reconoce en una mochila recuperada el sello de una expedición perdida. En las galerías hay marcas que apuntan hacia una pared. Desde el otro lado se ve que alguien invirtió las flechas para evitar que algo subiera. Comunícalo mediante objetos, posiciones, sonidos y frases breves opcionales. No detengas el juego.

Distribuye a explorador, exploradora y cazador entre cabañas con funciones diferentes (mapas, reparaciones, rastreo). El viajero calavera cambia de puesto al abrir un atajo. Reutiliza el esqueleto mejor adaptado como restos inmóviles solo tras retirar armas y bases impropias. Alterna poses, ropa, mochila y pistas de forma determinista por partida. En bosque, raíces y flechas rotas. En hielo, media silueta bajo nieve. En fundición, hollín y hebillas. Distingue los restos de las patrullas vivas. Conserva roedores pequeños donde sirvan de aviso. Reserva el castor para agua fría.

## M15 · Ampliar sin perder el laberinto

Conserva el mapa existente como primer piso y sus entradas descubiertas. Añade una bajada física desde una galería lateral al Bosque Hundido, con un refugio y dos rutas que vuelvan a encontrarse en una cisterna. Una cruza las raíces del guardián y otra sigue el agua hasta una compuerta. Al abrirla queda un atajo permanente. Bajo la cisterna aparece el siguiente piso, el Glaciar Hueco. Reserva la Fundición para después de validar estos dos espacios.

Ensaya vías de combate de 1,6 a 2 veces el ancho actual y plazas de maniobra en cruces. Conserva gargantas estrechas y curvas que oculten lo siguiente. Aumenta la superficie transitable de los sectores nuevos, mantén la escala humana, paredes monumentales y referencias verticales. Comprueba navegación de la criatura más ancha, radios de giro, escalones, cámara con colisión, esquinas y retorno tras guardar. Evita transparentar paredes enteras. Mantén siempre una salida alcanzable.

## M16 · Más actividad con identidad propia

- Galerías. Alterna patrullas, rastros y emboscadas laterales. El esqueleto de asta controla distancia y el pesado protege un paso. Conserva una sola familia de campana.
- Bosque. La cigüeña es fauna. Las aves huyen antes de la caza. Un jabalí abre un claro y un licántropo intenta flanquear. El guardián del bosque cierra una ruta con raíces telegrafiadas, siempre deja una abertura.
- Cisterna. El nivel del agua revela al jefe abismo. Ondas anuncian por dónde atacará. En el glaciar, el leopardo acecha, el toro carga y el coloso rompe coberturas. Reserva otros guardianes para rutas distintas.
- Aumenta los encuentros por trayecto con patrullas que se cruzan y refuerzos audibles. Limita atacantes simultáneos según espacio y rendimiento. Prohíbe apariciones a la vista o encima del jugador. Deja respiros después de élites y en cabañas. Compara combates por minuto y tiempo sin acción con M12.

## M17 · Rivales que también exploran

Los minotauros viven en todos los biomas. Guarda por individuo identidad, marcas, piso, equipo, experiencia de caza, heridas y último encuentro. Empieza con uno ágil que caza otra criatura ante el jugador. Si sobrevive puede reaparecer con la misma marca y un arma mejorada, aprendida por uso. Usa el del martillo como veterano tras verificar su geometría. Algunos aprenden habilidades del bioma. Fuera de cámara simula por eventos acotados, sin combate continuo ni crecimiento infinito. No reaparezcas a un rival muerto con la misma identidad. Prueba guardar y volver dos pisos después.

## M18 · Secretos y cierre

De noche El Oyente imita pasos que continúan cuando te detienes. El silencio permite perderlo y el farol revela su dirección brevemente. En la cisterna las flechas invertidas señalan tres reflectores. Alinearlos ilumina una puerta sumergida. Solo al desbloquear y entrar aparece Ignarion. Su melena anticipa abanicos de fuego y las columnas permiten cortar la línea de ataque. Deja una pista del motivo por el que los exploradores sellaron el descenso. Guarda puerta, derrota y recompensa una sola vez. No bloquees el camino principal con el secreto.

Prueba recorrido completo, muerte, reentrada, partidas antiguas, guardado entre pisos, caché anterior, conexión lenta, caída de descarga y diez cambios de sector. Comprueba que la memoria se estabiliza. Entrega matriz por GLB con activo, reserva o bloqueo y motivo, capturas desde el juego, tiempos antes/después, commits y enlace de preview. No declares probado en móvil lo que solo se midió en escritorio.
