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
- Unidades pendientes:
  - U4: mapa;
  - U5: controles;
  - U6: publicación 1;
  - U7: auditoría de contenido y sistema de criaturas;
  - U8: especies y población;
  - U9: publicación 2.

## Siguiente acción exacta

U4: arreglo integral del mapa (`#mapFull` debajo de los botones, tamaño y recorte, pantalla completa, límites del arrastre, pellizco, ajustar a todo, regiones, escuadras, cerrar; los gestos del mapa nunca mueven al personaje ni la cámara). Ver la auditoría, §mapa.

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
