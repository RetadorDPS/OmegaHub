# Punto exacto de reanudación

> **Misión 6B, parte 1, en ejecución (relevo 3).** Encargo literal en `misiones/M06_B1_escuadras_interfaz_criaturas.md`.
> - La M6A está cerrada y desplegada: `7892705` → `dpl_EnGovpz6gkBngv8HmiLQ5mi4MdgW`, `f6m6a`, APK correcta.
> - El propietario **autoriza publicar y desplegar automáticamente** las entregas funcionales. Hay dos publicaciones:
>   1. escuadras, mapa, cámara y controles;
>   2. criaturas y contenido.
> - Mensaje final exacto: «MISIÓN 6B — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online». **No empezar la parte 2.**

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control; el historial está en `checkpoints/M06.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código.

## Estado

- Auditoría de los bloques I y II hecha: `docs/fase6/AUDITORIA_M6B1.md`.
- **U2 y U3 hechas (escuadras en la partida normal), con prueba nueva `tools/test-crew.mjs` (23/23):**
  - `src/data/crew.js`: roles, progresión, reglas por dificultad (`CREW_DIFF`), nombres y aspecto;
  - `src/crew.js`: plantel persistente (candidatos del día en el Área o en un refugio, reclutar, equipo con ejemplares de la M6A, bolsa, experiencia con tope «tu nivel + 2», muerte con bolsa `crewpack`, guardado `crew`);
  - `src/squadteams.js`: métodos de `Squad` con reglas `'normal'` (escuadras A–D, 15 órdenes, autonomía en la rejilla real, botín para su bolsa, noche y refugio, simulación completa/simplificada/lógica, informes y registro, guardado `squadN`);
  - `src/squad.js`: la misma clase sirve a la expedición (`'expedicion'`, sin cambios de comportamiento) y a la partida normal;
  - `src/entities.js`: las criaturas pueden pelear contra un compañero (`foe`); `src/loot.js`: `ctx.to` (botín a la bolsa de un compañero);
  - interfaz: `src/squadui.js` (HUD por escuadra, hoja de órdenes con selector de escuadra, panel «Escuadra»), `src/icons.js` (iconos SVG propios), mapa y minimapa (posición en directo o última conocida), elegir un punto en el mapa.
- **U4 hecha (mapa):** `#mapFull` es ahora una capa a pantalla completa por encima de todo (`z-index` 60, fuera de `#app`), con lienzo rectangular a la resolución real, límites del arrastre sobre lo cartografiado, pellizco, un dedo para desplazar y herramientas acercar, alejar, centrar, ajustar a todo, regiones (nombres y % visto), escuadras (lista con «ir»), marcar y cerrar. Al abrirse suelta joystick y cámara (`input._releaseAll`) y oculta `#touch`; Escape cierra. `test-parkour` adaptado (46/46): el mapa semitransparente del anexo M5B queda sustituido por el §11 de la misión.
- test-squad 26/26 y test-crew 23/23 repetidos sin fallos (el fallo de «Reagrupaos» de una pasada anterior no se reprodujo: se vigila).
- Unidades pendientes:
  - U5: controles (EN CURSO: `src/icons.js` con iconos de controles e `index.html` con `btnMore` y `#moreMenu`; falta el JS, el CSS y el arco con tensado bloqueado);
  - U6: publicación 1;
  - U7: auditoría de contenido y sistema de criaturas;
  - U8: especies y población;
  - U9: publicación 2.

## Siguiente acción exacta

U5: controles. Plan: iconos SVG en todos los botones (`data-ico`), rejilla de 3 filas con ATACAR separado del borde, menú «más» (bengala, farol, mirar atrás, agacharse, piedra, tiza, flecha, mapa, mochila, escuadra, controles), contexto (trepar, arco, interacción), arco: toque corto = tensado bloqueado (otro toque dispara, ✕ cancela) para mover y apuntar con los dos pulgares; sensibilidades de cámara y apuntado en el editor. Ver la auditoría, §3.

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
