# Checkpoints · EXP-01 · Fase crítica (estructura, volumen y cámara)

Encargo: `../misiones/EXP01_fase_critica_estructura_camara.md`. Informe: `docs/exp01/INFORME_FASE_CRITICA.md`.

- 2026-12-20 · `8f13883` [WIP] §1 auditoría + `test-camwall` (reproduce 185/5532) + cámara volumétrica (`src/camvol.js`), acústica (`src/acoustics.js`), `tools/audit-structure.mjs`.
- 2026-12-20 · `8bd88b3` [WIP] §3 espacios interiores (`src/hollows.js`, portón enrasado, 21–23 por semilla), §6 marca ⌂ del refugio, §8 carga sin vacío (< 12 u siempre), `tools/test-hollows.mjs` 34/34. `test-biomes` compara sin huecos en los dos mundos (los huecos evitan el parkour, que depende del bioma).
- 2026-12-20 · (este commit) [WIP] cámara: el hueco libre se mide en la dirección suavizada; acercarse por encuadre es lento y por choque rápido (arregla el salto de 0,80 m de `test-camara`). §5 catálogo `src/data/passages.js` + `docs/exp01/PASOS_ESPECIALES.md`. Borrador del informe. Pendiente: `test-camwall` completo, regresión completa, cierre y despliegue.
