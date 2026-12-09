# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M04.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-09 07:30 UTC |
| Misión activa | **Misión 4, parte A**: biomas, diversidad ambiental y construcción del mundo |
| Instrucciones | `docs/continuidad/misiones/M04_A_biomas.md`, más la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Parte B | El texto está recibido (`misiones/M04_B_exploracion.md`), pero **no se empieza** hasta que el propietario la pida tras cerrar la A |
| Apartado exacto | §4 visual, §6 atmósfera, §8 audio **hechos**; falta §15 pruebas (`tools/test-biomes.mjs`), medidas, informe y despliegue |
| Último commit | `6555b37` + [WIP] de cierre (informe con marcadores, `sw.js` f4m4a, bench con escenas por bioma). Sin desplegar: producción sigue en `a1e56f0` |

## Última tarea terminada

- `d3323d0`: catálogo `src/data/biomes.js` (`TILES` 0–9, `DRESS_KINDS`, `BIOME_CATALOG` con todos los campos de §3) y reparto de los 5 biomas en `r02` (`regions.js`, con `legacyBiome`).
- `231384c`: `src/biomeworld.js` (terreno agua/barro/camino seco, accesorios por bloque, obstáculos, influencia) enganchado en `world.js` (`this.bio`, `circleBlocked`), `player.js` (frena en agua y barro), `audio.js` (superficie de los pasos), `entities.js` (las criaturas rodean obstáculos con `bio.blockerAhead`), `render3d.js` (`ATM` desde `TILES`), `walldecor.js` y `wallflora3d.js` (tipos 6–9).
- Pruebas en `231384c`: sectors (R1 idéntica, 8 semillas), world, nav, slots, xnav, gameplay, audio, stream y expansion **OK**. `test-loco` 1 fallo previo (P-M4-1).
- Medida de la capa (semilla 20261209): construir 84 ms; los 920 bloques 313 ms (se calculan solo al pedirlos); 34 555 accesorios; 2092 obstáculos.

## Tarea en ejecución

Ninguna a medias. Hecho desde el punto anterior:
- `2e7b13f` materiales de los tipos 6–9 (`textures.js` `biomeTexture`, `render3d` desde `TILES`);
- `568b251` `src/biome3d.js` (vestido 3D por bloques; perfiles `bioDress`/`bioRange`/`bioNear`);
- atmósfera mezclada (`render3d._biomeMix`) y `BiomeParticles` (perfil `bioParticles`);
- `7db7a00` audio por bioma (`ambience._catalogMix`) y medida de sonoridad (`tools/audio-loudness.py`: día del laberinto −33,2 dB → −38…−42 dB).
- Herramientas de trabajo (no versionadas, en `_tmp/`): `_tmp/shots.mjs etiqueta id[:n][:tipo]` (capturas por sector, `:n` noche, `:arch` mira a un arco…), `_tmp/biotest.html` + `_tmp/biotest.mjs` (piezas aisladas).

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

`tools/test-biomes.mjs` ya existe y pasa (120 controles). Queda:
1. Regresión completa: `bash /tmp/claude-0/s/113050612357/scratchpad/regr.sh` (si el scratchpad se ha perdido, ejecutar a mano la lista de `docs/CONTINUIDAD.md` §7; `test-oldsave` necesita `a1e56f0` servido en :8020 con `old/` y `new/`, ver la cabecera del test; después de `test-coop`, `git checkout -- docs/m43/`). Resultados en `_tmp/m4/regr/summary.txt`.
2. Bench con las mismas escenas antes y después (la escena de noche ya es noche real):
   - `BASE=http://localhost:8020/old/ NOADAPT=1 node tools/bench-scenes.mjs medio antes_m4a`;
   - `NOADAPT=1 node tools/bench-scenes.mjs medio despues_m4a`.
3. Rellenar los marcadores `[TEST_BIOMES]`, `[REGR]`, `[BENCH]` y `[CRITERIOS]` de `docs/fase4/INFORME_M4A.md`. Actualizar `DOCUMENTO_MAESTRO`, `ESTADO_ACTUAL`, `HISTORIAL_DE_MISIONES` y `checkpoints/M04.md`.
4. Commit, push, despliegue en Vercel, comprobar `sw.js` (`f4m4a`) en producción y el APK; simulación de relevo; mensaje de cierre. **No empezar la parte B.**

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
