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

- **U1 auditoría: hecha.** Está en `docs/fase6/AUDITORIA_M6A.md` e incluye el diseño elegido.
  - La M6A deja de depender de `models/weapons.glb`, cuya licencia es desconocida: las armas pasan a modelos procedurales propios en `src/designs/arsenal.js`.
  - Los ids existentes no cambian.
  - Los ejemplares (`p.gear`) son opcionales y se concilian a partir de `bladeId`, `bowId` y `armor`.
- Plan de trabajo: tareas U2 a U6 (abajo).

## Siguiente acción exacta

1. **U2:**
   - `src/data/items.js`: catálogo, familias, rarezas y afijos;
   - `src/gearcalc.js`: calculadora central con topes;
   - `src/inventory.js`: ejemplares, conciliación, reserva, equipar y durabilidad.
   - Con rareza común y durabilidad completa, el resultado debe ser idéntico al de antes.
2. **U3:** juegos de golpes por familia en `combat.js`; modelos en `src/designs/arsenal.js` y sus agarres; escudo en la mano izquierda con bloqueo.
3. **U4:** clase de peso de la armadura y sus modificadores (velocidad, aguante, esquiva, ruido y aplomo).
4. **U5:** `src/loot.js` (rareza por fuente y dificultad, armas únicas), tiendas, reparación básica, panel «Equipo» con comparación, escuadra y arsenal de prueba.
5. **U6:** `tools/test-arsenal.mjs`, capturas, regresión completa, `MazeRunner.html`, `sw.js` → `f6m6a`, despliegue, APK, documentos y mensaje final.

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
