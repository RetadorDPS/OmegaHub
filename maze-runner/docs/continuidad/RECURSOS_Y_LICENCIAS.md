# Recursos externos y licencias (índice)

**Presupuesto:** 0 €. Solo se incorporan recursos gratuitos con una licencia compatible y verificada: CC0, CC-BY (con atribución), MIT, Apache-2.0, Zlib o BSD (ADR-009).

| Qué | Fuente de verdad |
|---|---|
| **Cada archivo incluido** en el juego (modelo, textura, sonido, código de terceros), con su origen, licencia y atribución | `docs/LICENCIAS.md` (generado y ampliado con `tools/build-licenses.mjs`), `docs/licencias.csv` y `docs/licencias-audio-fuentes.json` |
| Recursos **investigados** (incluidos o no) y por qué se descartaron | `docs/fase1/RECURSOS.md` y la sección de recursos de cada informe de misión |
| Originales de alta resolución (no se sirven al juego) | `assets-originales/` (raíz del monorepo) |
| Generadores propios (texturas, modelos, sonidos y vegetación procedurales) | `tools/make-*.py`, `tools/make-*.mjs` |

**Regla.** Un recurso no está «incorporado» hasta que:
- está en el repositorio;
- se usa en el código;
- figura en `docs/LICENCIAS.md`.

Si solo se ha investigado, se dice así.

## Misión 4 · Parte A (biomas): recursos usados

**No se incorporó ningún recurso externo nuevo.** Todo lo de los biomas reutiliza archivos que ya estaban en el repositorio y en `docs/LICENCIAS.md`, o se genera por código:

| Uso en M4A | Archivo reutilizado | Licencia (según `docs/LICENCIAS.md`) |
|---|---|---|
| Muros y suelos de Pantano, Caverna, Fortaleza y Bosque profundo (tipos 6–9) | `textures/wall_stone_moss_diff`, `wall_stone_diff`, `wall_stone_nor`, `floor_stone_diff`, `floor_stone_nor`, `rock_diff`, `rock_nor` | CC0 (Poly Haven) |
| Piedra, roca, hierro y tela del vestido 3D (`src/biome3d.js`) | `rock_diff`, `rock_nor`, `metal_rust_diff` | CC0 (Poly Haven) |
| Helechos, plantas y setas | `models/foliage.glb` | CC0 (Quaternius) |
| Árboles, arbustos, corteza y hojas | `models/nature.glb`, `textures/nat_bark.jpg`, `textures/nat_leaves.png` | **PENDIENTE**: pack aportado por el propietario sin autor ni licencia documentados (ya se usaba antes de M4). Confirmar antes de cualquier uso comercial. Si no se confirma, `biome3d.js` tiene sustitutos procedurales (`_fallbackTree`) |
| Texturas procedurales nuevas (barro, roca de cueva, sillares, suelo de bosque, losas con inscripciones, polen, luciérnagas, ceniza) | generadas en `src/textures.js` (`BIO_TEX`) y `src/biome3d.js` | Código propio |
| Audio de los biomas | camas y sonidos puntuales del banco existente (`audio/`), solo cambian las mezclas | Las del banco (CC0, ver `docs/licencias-audio-fuentes.json`) |

## Misión 6A (arsenal y armaduras): recursos usados

**No se incorporó ningún recurso externo.**
- Todas las armas, escudos y lanzas nuevos se generan por código (`src/designs/arsenal.js`).
- `models/weapons.glb` (licencia **desconocida**, no verificable desde el entorno de los agentes) **dejó de cargarse**. Sus 4 armas (daga, hacha corta, martillo de forja y hacha doble), los escudos y la decoración del armero y del puesto de Silas son ahora geometría propia.
- El archivo sigue en el repositorio sin usarse, a la espera de que el propietario confirme su licencia (pregunta abierta en `docs/fase6/INFORME_M6A.md` §4).
