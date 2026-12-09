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
