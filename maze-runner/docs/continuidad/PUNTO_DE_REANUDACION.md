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
- Unidades:
  - U2: escuadra en partida normal;
  - U3: autonomía y equipos;
  - U4: mapa;
  - U5: controles;
  - U6: publicación 1;
  - U7: auditoría de contenido y sistema de criaturas;
  - U8: especies y población;
  - U9: publicación 2.

## Siguiente acción exacta

U2: plantel de compañeros en la partida normal (`src/data/crew.js` y `src/crew.js`) y `Squad` con reglas «normal» y «expedición» (sin un segundo sistema).

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
