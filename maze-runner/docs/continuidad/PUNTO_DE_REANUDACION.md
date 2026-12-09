# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M04.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-09 08:05 UTC |
| Misión activa | **Misión 4, parte A**: biomas, diversidad ambiental y construcción del mundo |
| Instrucciones | `docs/continuidad/misiones/M04_A_biomas.md`, más la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Parte B | El texto está recibido (`misiones/M04_B_exploracion.md`), pero **no se empieza** hasta que el propietario la pida tras cerrar la A |
| Apartado exacto | §1 verificación previa **en curso**: regresión base lanzada (`_tmp/m4/base.sh`; world, sectors, nav, slots, gameplay, difficulty y stream en verde). Diseño decidido: **ADR-014** en `docs/fase1/DECISIONES.md`. Siguiente: §3, catálogo `src/data/biomes.js` |
| Último commit verificado y desplegado | `a1e56f0` (cierre de la M3) |

## Última tarea terminada

Sistema permanente de continuidad:
- `CLAUDE.md` en la raíz del monorepo y en `maze-runner/`;
- `docs/continuidad/` (este directorio) con los textos íntegros de todas las misiones recibidas, sacados del historial de la conversación.

## Tarea en ejecución

Ninguna a medias. El trabajo de la M4A empieza en el siguiente paso.

## Diseño decidido (resumen de la ADR-014; léela entera)

- **Datos.** `src/data/biomes.js` contiene `BIOME_CATALOG` (bosque, pantano, ruinas, cavernas, fortaleza y los heredados pradera, industrial, cruel) y `TILES` (casillas de material de la 0 a la 9).
  - Casillas nuevas: 6 = pantano, 7 = caverna, 8 = fortaleza, 9 = bosque profundo.
- **Reparto de las Ruinas Exteriores (r02):**
  - bosque: s02 y s11;
  - ruinas: s01, s03, s05 y s10;
  - pantano: s08 y s09;
  - fortaleza: s04, s06 y s07;
  - cavernas: s12 (subsuelo).
  - Cada sector lleva `legacyBiome` con su bioma de la M3, del que salen sus vetas y la variedad de sus criaturas.
- **Región 1:** «Clásico» pasa a ser el bosque y «Ruinas» las ruinas antiguas. Solo se añade decoración **sin colisión**, con azar propio.
- **Lógica:** `src/biomeworld.js` (terreno de agua y barro con caminos secos, accesorios, obstáculos e influencia para las transiciones).
- **Render:** `src/biome3d.js` (bloques de 32 celdas con geometría fusionada por material).
- **Atmósfera y audio:** se mezclan según la influencia del bioma.
- **Sonido diurno:** el viento del laberinto, a 0,42, más las ráfagas y el zumbido forman una cama grave constante y demasiado alta. Se baja y se sustituye por las capas de cada bioma.

## Próxima acción exacta

1. **§1 Verificación previa (M04_A):**
   1. Servidor:
      ```bash
      cd maze-runner && python3 -m http.server 8010 --bind 127.0.0.1 &
      ```
   2. Regresión base. Dura unos 20 minutos.
      - Node: `test-world`, `test-sectors`, `test-nav`, `test-slots`.
      - Con navegador: `test-gameplay`, `test-difficulty`, `test-stream`, `test-expansion`, `test-xnav`, `test-perf`, `test-audio`.

      Anota los fallos previos en `checkpoints/M04.md`.
   3. Medida base de rendimiento:
      ```bash
      NOADAPT=1 node tools/bench-scenes.mjs medio antes_m4
      ```
      El resultado queda en `_tmp/bench/antes_m4.json`.
2. **Auditoría de lo que ya existe sobre biomas.** Revisa estas piezas antes de diseñar nada:
   - `src/world.js` `BIOME` (6 juegos de materiales);
   - `src/data/regions.js` `BIOMES` (`pradera`, `clasico`, `ruinas`, `industrial`, `jardin`, `cripta` y futuros);
   - `src/render3d.js` (`floorMat`, `wallMat`, `ceilMat` por `bio`);
   - `src/nature3d.js` y `src/wallflora3d.js` (vegetación);
   - `src/audio/ambience.js` (ambientes; el **sonido diurno es desagradable y demasiado alto**: arreglarlo es criterio de aceptación);
   - `src/textures.js`.
3. **Diseño.** Escribe la ADR-014, «Biomas declarativos», en `docs/fase1/DECISIONES.md`:
   - catálogo `src/data/biomes.js`, con una entrada por bioma y todos los campos de M04_A §3;
   - asignación de los 5 biomas a los sectores de `r02`, sin cambiar la Región 1 ni el consumo de azar;
   - transiciones en el borde entre sectores.

## Criterio para dar por terminada la parte A

Los 12 criterios de M04_A §16 tienen que pasar con pruebas automatizadas y capturas:
- los 5 biomas, jugables;
- diferencias visuales;
- transiciones;
- audio por región;
- un sonido diurno mejor;
- día y noche;
- colisiones;
- carga dinámica;
- rendimiento;
- liberación de recursos;
- las 4 dificultades;
- y las misiones anteriores sin regresiones.

Después hay que escribir el informe `docs/fase4/INFORME_M4A.md`, actualizar `docs/continuidad/*`, desplegar y enviar el mensaje de cierre.

## Riesgos conocidos

- **Partidas existentes:**
  - no cambiar el consumo de azar de `world.js` ni de `worldx.js` en lo que ya existe; lo nuevo usa flujos propios;
  - comprobar con `test-sectors` y `test-oldsave`.
- **Rendimiento:**
  - la vegetación y el agua del pantano son lo más caro;
  - medir con `bench-scenes` y respetar `profiles.js` (Bajo nítido).
