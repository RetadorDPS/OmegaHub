# Punto exacto de reanudación

> **Misión 6A en ejecución (relevo 3).**
> - El encargo literal está en `misiones/M06_A_arsenal_armaduras.md`: arsenal, armaduras, rarezas y evolución del equipamiento. La M6 se divide en 6A, 6B y 6C (ver `HOJA_DE_RUTA.md`).
> - La M5B está cerrada y desplegada: `aecb229` → `dpl_DcsxRF3J9gJg9tjw37cbFCU3bJAW`, `f5m5b`, APK correcta.
> - Al terminar la 6A, el mensaje exacto está en la misión. **No empezar la 6B sin que se pida.**

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control; el historial está en `checkpoints/M06.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-10 (relevo 3, M6A) |
| Misión activa | **M6A** (`misiones/M06_A_arsenal_armaduras.md`) |
| Al terminar | Mensaje exacto: «MISIÓN 6A COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 6B: fabricación, herrería, reparación, fusión y combinación de objetos». No empezar la 6B |
| Último commit | ver `git log -3` |

## Estado

- **U1–U6 hechas** (ver `checkpoints/M06.md`).
- **Complemento prioritario** (`misiones/M06_A_complemento_camara_iluminacion.md`), **hecho**:
  - 1.ª persona retirada;
  - cámara de 3.ª persona pulida;
  - farol de cintura y catálogo de fuentes de luz;
  - `test-camara` 26/26.
  - Se integra en la 6A; no es una misión aparte.
- **Regresión `m6ac`:** 34/35. Solo falló `test-squad` (2 de 26), también en M5B (`aecb229`): fallos antiguos e intermitentes de la escuadra.
- **Arreglados** (`95b8bce`, `f448410`):
  - `nav.point()` en celdas físicas con ancla (3,3): devolvía la esquina de la baldosa;
  - escuadra: contexto de parkour `npc`, atajo recto solo si cabe el cuerpo, rutas `raw` sin puntos dentro de objetos, rodeo local, deslizamiento solo con movimiento real y camino fino por baldosas al atascarse;
  - `test-squad`: «Continuar» se lee justo al cargar; el jugador se aleja a un sitio alcanzable andando.
  - Resultado: 8/8 «TODO OK».
- **En curso:** la regresión completa de nuevo (`regr.sh m6ad`, 35 ejecuciones), porque `nav.js` afecta a todas las criaturas.

## Siguiente acción exacta

1. Revisar `regr_m6ad/summary.txt` y corregir los fallos (las pruebas con ✓ salen con ok=0; mirar `rc`).
2. `node tools/build-single.mjs && node tools/test-singlefile.mjs`.
3. `sw.js`: `VERSION` → `'f6m6a'`.
4. Actualizar `ESTADO_ACTUAL` y `HOJA_DE_RUTA` (6A cerrada), y el §2 del informe con las cifras de la regresión.
5. Commit «M6A · cierre», empuje, despliegue en Vercel, comprobación de `sw.js` en producción y de la APK.
6. Mensaje final exacto (ver arriba).

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
