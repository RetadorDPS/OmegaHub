# Auditoría inicial de la Misión 6B, parte 1 (bloques I y II)

**Fecha:** 2026-12-10.
**Base:** commit `9293f39`, con la M6A desplegada (`f6m6a`).
**Método:** lectura del código y capturas en un navegador sin GPU (SwiftShader) a 844×390 con pantalla táctil emulada. **No se ha probado en un móvil físico.**

## 0. Estado real de la M6A

- La M6A está cerrada, desplegada y verificada:
  - commit `7892705`;
  - despliegue `dpl_EnGovpz6gkBngv8HmiLQ5mi4MdgW` (READY);
  - producción sirve `sw.js` `f6m6a`;
  - APK de la ejecución `48607452304` correcta.
- Quedaban abiertos (ver `ESTADO_ACTUAL.md`):
  - 13–16 fps en SwiftShader, frente a 15–19 en M5B;
  - el tirón al saltar la intro, que ya existía antes.

## 1. Compañeros (`src/squad.js`, `src/squadui.js`)

| Aspecto | Estado real |
|---|---|
| Dónde existen | **Solo** en la «Expedición asistida». En `game.js`, `this.squad = this._expRun ? new Squad(this) : null`. En una partida normal no hay escuadra. |
| Quiénes | Cuatro personajes fijos (Arden, Borak, Lys, Tomi), con estadísticas fijas y muy altas (vida 420–1100, daño 70–140) y equipo de alto nivel. Sin nivel, sin experiencia y sin inventario. |
| Ventajas extraordinarias | Reducen un 45 % el daño que recibe el jugador. El guerrero bloquea el 40 % de los golpes cercanos. El jugador **no puede morir** mientras quede un compañero en pie (rescate). Arsenal de prueba al empezar. Todo esto es incompatible con las reglas normales. |
| Autonomía | Solo la capitana elige destino (BFS sobre la rejilla lógica real, con premio a lo no visto, a las regiones nuevas y a los puntos de interés). **No se aleja más de 20 m del jugador** (`LEAD_MAX`): vuelve a por él a 34 m o tras 9 s sin verlo. El resto sigue al jugador. Si el jugador se queda quieto, la expedición se para. Eso es justo el problema que señala el propietario. |
| Órdenes | Ocho: explorar, seguirme, esperar, reagrupar, refugio, otro destino, descansar y terminar. No hay subescuadras, ni zona o región, ni búsqueda por tipo, ni punto del mapa, ni regreso a la base. |
| Combate | Amenazas medidas desde el jugador (radio de 20 m). No persiguen nada a más de 26 m del jugador. |
| Botín | El explorador avisa de cofres y vetas, pero **no los abre**: los deja para el jugador. |
| Lejanía | Más de 70 m lejos y fuera de la vista, u otro piso: **se teletransportan junto al jugador**. No hay simulación lejana. |
| Guardado | Clave propia (`mazerunner.expedicion.v1`): posiciones, vida, destino, regiones, celdas pisadas y tabú. Nunca toca las ranuras ni el cooperativo. |
| Mapa | Puntos de los miembros y destino de la capitana en el minimapa. |

**Conclusión:** el núcleo sirve: movimiento con rutas reales, ataque con las animaciones del jugador, render como compañeros y búsqueda de frontera. Se amplía este mismo sistema; no se hace otro. Hay que:

- separar reglas «normal» de reglas «expedición»;
- crear un plantel persistente por partida;
- convertir el líder único en equipos con objetivo propio;
- quitar la correa que los ata al jugador cuando exploran;
- simular a los que están lejos en vez de teletransportarlos.

## 2. Mapa completo (`src/mapview.js`, `#mapFull`)

Capturas tomadas a 844×390:

- **El mapa queda por debajo de los botones táctiles** (`#mapFull` z 5, `#touch` z 13). La rejilla de 12 botones tapa cerca del 40 % del mapa. Un dedo que arrastra el mapa en esa zona pulsa botones: dispara una bengala, ataca o enciende la linterna. Son los «conflictos de interacción» que describe el propietario.
- El mapa es un cuadrado de `min(53vw, 88vh)`: en horizontal ocupa unos 343×343 px de 844×390. No hay pantalla completa real.
- **`game.setMapLive(true)` sin pasar por `ui.openMap()` deja el lienzo vacío** (la vista solo se crea en `ui.renderBigMap`). Hoy solo pasa en pruebas, pero es frágil.
- El desplazamiento se limita al rectángulo del mundo, no a lo cartografiado. Se puede llegar a zonas vacías, y para volver solo están los botones.
- La rueda y el pellizco hacen zoom. Mientras el mapa está abierto, los gestos sobre el resto de la pantalla siguen moviendo la cámara (el lienzo del juego recibe los toques que caen fuera del mapa).
- Faltan los controles «ajustar todo», «regiones» y «escuadras».

## 3. Controles táctiles (`index.html #touch`, `styles.css`, `src/input.js`, `src/controls.js`)

- Siempre se ven **doce botones** en una rejilla de 4×4 abajo a la derecha (unos 260 de 390 px de alto). Hay cuatro accesos rápidos, usar, linterna, bengala, correr, arma, esquiva, saltar y atacar. Queda poca zona libre para la cámara a la derecha.
- Los iconos son **emojis** (🔦 🔥 🏃 💨 ⚡ ✊ 🎒 📖 ⏸): cada sistema los dibuja distinto y no forman una familia.
- **ATACAR está pegado al borde derecho** (columna 4 de la rejilla, a 12 px más el margen seguro). Con el arco, ATACAR es además un joystick de apuntar: para girar a la derecha hay que arrastrar el dedo hacia el borde. El «centro flotante» ayuda, pero el dedo se sale de la pantalla. **Es el fallo del apuntado a la derecha.** Mientras se tensa, un segundo dedo en la zona libre sí gira la cámara (punteros independientes), pero esa zona es pequeña.
- No se puede «mantener el arco preparado»: tensar exige tener ATACAR pulsado todo el tiempo.
- No hay controles contextuales: los mismos botones en combate, escalando, agachado o descansando.
- **Ya existe** un editor de controles (M4.2) con perfiles, diestro o zurdo, posición, tamaño y opacidad por botón, recorte al margen seguro, restaurar y tamaño y sensibilidad del joystick. Se reutiliza. Le faltan la sensibilidad de cámara y la de apuntado (están en Ajustes) y los botones nuevos.

## 4. Cámara

Solo hay tercera persona desde la M6A (complemento). No se toca la primera persona, que ya no existe.

## 5. Plan (orden de publicación pedido: compañeros, mapa, cámara y controles primero)

1. **Escuadra en partida normal.**
   - Plantel por partida, guardado en la ranura como campo opcional `crew`.
   - Cuatro roles, más dos futuros preparados y bloqueados.
   - Reclutamiento en el Área.
   - Nivel y experiencia.
   - Equipo real del catálogo, con ejemplares de la M6A.
   - Bolsa propia.
   - Reglas por dificultad.
   - Las ventajas extraordinarias, solo en la expedición asistida y las herramientas de prueba.
2. **Autonomía.**
   - Equipos con líder, objetivo, destino, ruta, estado, descubrimientos y petición de ayuda.
   - Quince órdenes.
   - Memoria de exploración por equipo.
   - Abren cofres y recogen vetas con las mismas funciones que el jugador.
   - Simulación en tres niveles (completa, simplificada y lógica).
   - Informes sin repeticiones.
   - Mapa con la posición actual y la última conocida.
3. **Mapa.**
   - Pantalla completa real, por encima de todo.
   - Toques aislados.
   - Límites sobre lo cartografiado.
   - Botones: acercar, alejar, centrar, ajustar, regiones, escuadras y cerrar.
4. **Controles.**
   - Familia de iconos vectoriales propia.
   - Distribución nueva con ATACAR separado del borde.
   - Botones contextuales y un menú «más».
   - Arco con «mantener preparado».
   - Sensibilidades en el editor.
