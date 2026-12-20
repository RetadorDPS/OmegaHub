# Checkpoints · EXP-01B · Gran expansión territorial

Encargo literal: `../misiones/EXP01B_gran_expansion_territorial.md`. Rama `claude/funny-edison-k3a4i4`.

| Fecha | Etapa | Commit | Qué queda hecho | Próxima acción |
|---|---|---|---|---|
| 20-dic-2026 | EXP01B.0 | `1fbf0ad` | Fusión de la rama del otro Claude (M12 sin clases, Tripo 01/02, M13, M13-B.1). Encargo guardado. Huella de la Región 2 (`tools/r2-fingerprint.mjs` + `tools/r2-golden.json`, 8 semillas, 14 categorías) para demostrar que lo nuevo no la toca. | Espacios en la Región 1. |
| 20-dic-2026 | EXP01B.1 | (este commit) | **Espacios interiores en la Región 1** como capa independiente (`src/hollows.js`, `HOLLOW_MIX_R1`): 4–10 por semilla en la masa doble entre bloques, nunca dentro de un bloque (la reorganización nocturna no los alcanza) ni en El Área. La rejilla lógica de la R1 (`w.lgrid`), sus caminos, puertas, criaturas y el consumo de azar no cambian: sólo la rejilla física en las casillas de `w.r1Hollow.cells`. Navegación (`ai/nav.js`) decide esas casillas por la rejilla física; `stream3d` dibuja su chapa y su portón. `test-sectors`, `r1-fingerprint` ignoran sólo esas casillas. `test-hollows` 53/53 (incluye abrir uno de la R1 en el navegador y que sobrevive a la noche). R2 idéntica (huella 0 diferencias). Regresión: test-oldsave, test-camwall (todo en verde), test-ai, test-coop-slots 7/7, test-world, test-explore 45/45 (la prueba se corrige: los secretos `r01.…` son de la capa nueva, no de la M4B). | EXP01B.2: Región 3 (en `src/worldx3.js`, aún sin importar). |
