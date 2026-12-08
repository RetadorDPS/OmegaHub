# Misión 4.2 — Interfaz, controles, menú, cinemática y partidas guardadas

Versión **v24.0 · M4.2**. Todo está hecho dentro del juego real. No hay ninguna maqueta aparte. Se mantienen el motor, el laberinto (dimensiones y estructura), los personajes, las criaturas, los sonidos y los sistemas de M4.1.

## Qué se ha hecho

| Pedido | Resultado | Dónde |
|---|---|---|
| **Menú principal**: título cortado, elementos fuera de pantalla, controles de combate encima, superposiciones | Portada nueva con título compacto, que escala con el ancho y el alto. Entradas: Continuar, Nueva partida, Cargar partida, Multijugador cooperativo, Ajustes, Personalizar controles, Cómo jugar y Clasificación. El pie está dentro de la franja negra inferior. Se comprueba sin cortes a 667×375, 844×390, 932×430 y 1280×720. | `index.html`, `styles.css` |
| **Estados separados** (menú / juego / pausa / cinemática / ajustes / edición) | `body[data-ui]` lleva un único estado. Fuera de `play`, el HUD y los controles táctiles se ocultan y no reciben toques, y la entrada del juego se desactiva. Al salir al menú vuelve la cinemática, en lugar de verse la partida congelada. | `ui.js` (`setUiState`), `game.js` (`quit`) |
| **Ventanas unificadas** | Las 14 ventanas (ajustes, ayuda, clasificación, pausa, fin, mapa, bitácora, mochila, Los Primeros, accesos rápidos, secuencia, nueva partida, cargar y cooperativo) tienen la misma cabecera fija. La ✕ siempre está arriba a la derecha, mide al menos 40 px y el contenido se desplaza por dentro. Ningún toque atraviesa una ventana hacia el juego. | `ui.js` (`decorateWindows`, `closePanel`) |
| **Tres ranuras de guardado** | Cada ranura permite crear, continuar, cargar y borrar (con confirmación). Muestra nombre, día, noche, nivel, dificultad, sector, superficie o subsuelo, tiempo jugado y fecha de guardado. Solo se sobrescribe tras confirmar, y lo mismo vale para «Reiniciar» y para «Repetir/Semilla nueva» al final de partida. | `save.js`, `ui.js` |
| **Qué se guarda** | Se guarda todo lo que ya se guardaba: corredor, nivel y XP (el nivel se recalcula), resistencia, inventario, equipo, armadura, dificultad, posición y piso, mundo (cambios nocturnos), día y hora, criaturas, objetos, campamento, encargos, exploración, compañero, asedio y huida. **Nuevo:** el estado de cada puerta (abierta, cerrada o a medio mover). | `save.js` (`snapshot`/`restoreRun`) |
| **Migración** | La partida única anterior (`mazerunner.run.v1`) se copia una sola vez a la ranura 1, o a la primera libre. Se guarda además una copia intacta en `mazerunner.run.v1.backup`, y la clave original no se toca. Queda anotada con huella FNV‑1a y tamaño. Es idempotente y nunca sobrescribe una ranura ocupada. | `save.js` (`migrateLegacy`) |
| **Guardado interrumpido** | Antes de cada escritura se copia la anterior en `.prev`. Si la principal está dañada, se carga la copia. Con la memoria llena se libera `.prev` y se reintenta. Si nada se puede escribir, la partida anterior queda intacta. | `save.js` (`writeSlot`, `loadSlot`) |
| **Separación del cooperativo** | Las ranuras solo leen y escriben `mazerunner.slot.1..3` y su meta. El cooperativo usará el prefijo `mazerunner.coop.`, que no aparece como ranura ni se borra con ellas. Está comprobado en una prueba. | `save.js` |
| **Editor de controles** | Permite arrastrar cada botón y la zona del joystick, cambiar tamaño y opacidad por botón, y ajustar tamaño y sensibilidad del joystick. Tiene modo diestro/zurdo (en zurdo el joystick pasa a la derecha), perfiles Estándar, Compacto y Personalizado, vista previa, Guardar, Restablecer (con confirmación) y ✕ para descartar. Las posiciones se guardan **relativas** a la pantalla y se recortan a un margen seguro de 8 px más el área segura del móvil, de modo que nada queda fuera. Los botones nunca bajan de 40 px. Mientras se edita, un escuchador en fase de captura se queda con todos los toques, así que no se ejecuta ninguna acción. Se abre desde el menú y desde la pausa. | `controls.js` (nuevo), `input.js` |
| **HUD** | La barra de resistencia muestra el número y crece con el máximo (nivel). Al agotarse se vuelve gris y marca el 40 % de rearme de M4.1. Hay un hueco reservado `#coopBar` para los compañeros de M4.3. | `index.html`, `game.js`, `styles.css` |
| **Cinemática del menú** | Seis planos: aérea, descenso a la fogata, los Primeros junto al fuego, puertas, pasillo seguro y sector elevado con llovizna. Cada uno tiene su atmósfera. Las trayectorias **interpoladas** completas se validan contra la geometría real; un plano inseguro se recorta o se descarta, y cada cambio de plano pasa por negro. En Ajustes → Imagen se elige **Completa**, **Reducida** (3 planos) o **Desactivada** (imagen fija, 1 de cada 3 fotogramas). | `cinematic.js` (nuevo), `render3d.js` |

## Antes y después

**Portada a 667×375 (móvil).** Antes: título cortado arriba, botones de combate encima del menú y el pie montado sobre los botones. Después: todo cabe y no hay controles de combate.

| Antes | Después |
|---|---|
| ![](m42/antes-menu-667x375.png) | ![](m42/despues-menu-667x375.png) |
| ![](m42/antes-menu-844x390.png) | ![](m42/despues-menu-844x390.png) |
| ![](m42/antes-menu-1280x720.png) | ![](m42/despues-menu-1280x720.png) |

Pantallas nuevas: `m42/s-nueva.png`, `s-confirmar.png`, `s-cargar.png`, `s-ajustes.png`, `s-pausa.png`, `s-hud.png`, `s-editor.png` y `s-menu-continuar.png`. Los seis planos de la cinemática están en `m42/cine-grid.png`.

## Pruebas (automatizadas, en Chrome real con SwiftShader)

Son pruebas **automatizadas** en un navegador de escritorio que emula móvil. **No** se ha probado en un teléfono físico.

| Prueba | Resultado | Registro |
|---|---|---|
| `tools/test-slots.mjs`: ranuras y migración (Node, almacenamiento en memoria; simula memoria llena y escrituras cortadas) | **22/22** | `m42/test-slots.log` |
| `tools/test-m42-ui.mjs`: estados, ranuras en el navegador, confirmaciones, migración con recarga, 14 ventanas, editor (arrastrar, márgenes, recarga, cambio de resolución, zurdo, compacto) | **37/37** | `m42/test-ui.log` |
| `tools/test-cine.mjs`: comprobación **independiente** de la cinemática (detalle abajo) | **0 fallos** | `m42/test-cine.log` |
| Regresión: loco (M4.1), escape, v19, audio, world, ai, mobile, singlefile y occlusion | **211 ✅, 0 ❌** | `m42/regresion.log` |
| Regresión: gameplay | **64 ✅, 0 ❌** | `m42/regresion-gameplay.log` |

Detalle de `test-cine.mjs`:
- 6 rodajes: 3 en modo completo y 3 en reducido.
- 60 muestras por segundo en todo el bucle, unas 21 000 en total.
- No usa la validación interna; aplica sus propias comprobaciones:
  - rejilla a 0,35 u (plano cercano de la cámara);
  - rayos entre muestras contra la geometría real de colisión;
  - 6 rayos alrededor de la cámara cada 0,1 s;
  - todos los cortes en negro.
- La cámara que dibuja el renderizador coincide exactamente con la trayectoria validada.

Las pruebas antiguas pulsaban «Entrar en el Laberinto» directamente en la portada. Ahora ese botón está dentro de «Nueva partida» y el doble toque se ha sustituido por la confirmación, así que solo se adaptó ese paso. También se cambió la lectura de la clave antigua por la de la ranura activa.

**Rendimiento en móvil.** El menú con la cinemática «Desactivada» dibuja 1 de cada 3 fotogramas. Los demás cambios son de interfaz (DOM y CSS) y no tocan el bucle 3D de la partida. No hay medidas en teléfono real.

## Recuperación

- **Volver atrás:** basta con revertir el commit de M4.2. Las ranuras no borran la clave antigua (`mazerunner.run.v1`), así que la versión anterior seguiría encontrando la partida.
- **Copia de la partida original:** queda en `mazerunner.run.v1.backup`.
