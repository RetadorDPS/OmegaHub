# Recursos gratuitos: investigación de la M6B-2 (§38)

**Resultado: en esta misión no se incorpora ningún recurso nuevo de terceros.** Todo lo añadido (60 armas, 11 conjuntos de armadura, el Custodio, la cámara, los yunques y las flechas) es **código propio procedural**, igual que hasta ahora.

Esta tabla es la lista de candidatos para cuando se quiera dar el paso. Cada uno indica qué se ha verificado y qué falta.

## Cómo se ha verificado

- **Licencia:** leída en la página oficial del autor, o en su réplica oficial cuando así se indica (búsqueda web del 2026-12-11).
- **Descarga real, peso, calidad y rendimiento:** **no se han podido comprobar.** La red de este entorno solo permite unos pocos dominios (GitHub y los registros de paquetes, entre otros), y los sitios de los autores no están entre ellos.

## Candidatos

| Prioridad (§38) | Recurso | Autor | Licencia (verificada en) | Atribución | Formato | Qué falta verificar |
|---|---|---|---|---|---|---|
| Criaturas y guardianes | Ultimate Monsters Pack (50 monstruos animados: ataque, muerte, carrera…) | Quaternius | **CC0**, según la página del autor y su réplica en Sketchfab | No obligatoria | glTF, FBX, OBJ, Blend | Descarga, peso (glTF), número de huesos y si encaja con el estilo |
| Criaturas | LowPoly Animated Monsters | Quaternius | **CC0** (OpenGameArt, cuenta del autor) | No obligatoria | glTF y otros | Igual |
| Armas, botín y objetos | Fantasy Props MegaKit (200+ objetos, armas incluidas) | Quaternius | **CC0**, según quaternius.com | No obligatoria | glTF | Igual. Las armas actuales ya son propias, así que solo serviría para botín y decorado |
| Herramientas y estaciones | Survival Kit (70–80 modelos: herramientas, estructuras y objetos) | Kenney | **CC0 1.0**, según kenney.nl y su página en itch.io | No obligatoria | glTF, FBX, OBJ | Si incluye yunque o banco. Los yunques de ahora son procedurales |
| Materiales y texturas | Texturas PBR | Poly Haven | **CC0**: su página de licencia y sus preguntas frecuentes permiten el uso comercial | No obligatoria (no se puede reclamar su autoría) | PNG/JPG, varias resoluciones | Peso en móvil: habría que reducirlas a 256–512 px |
| Materiales y texturas | Texturas PBR | ambientCG | CC0 **solo según una fuente secundaria**: no confirmado en su web | — | — | **Confirmar en el sitio oficial antes de usarlo** |
| Iconos | Game-icons.net (miles de iconos SVG) | Lorc, Delapouite y otros | **CC BY 3.0**, según game-icons.net/about | **Obligatoria**, por autor | SVG | Los iconos del juego ya son SVG propios (`src/icons.js`). Si se usan, hay que acreditar a cada autor |
| Animaciones de combate | — | — | — | — | — | No se ha encontrado un paquete CC0 verificable de animaciones humanas de combate compatible con el esqueleto propio (`body3d.js`). Las animaciones siguen siendo procedurales |
| Sonido | Ya en uso: efectos CC0 de OpenGameArt (réplicas en GitHub) | Varios | CC0, registrados uno a uno en `docs/LICENCIAS.md` | — | MP3 | — |

## Reglas que se mantienen

- Nada de licencia desconocida. Los 8 archivos «sin documentar» del dueño del proyecto siguen señalados en `docs/LICENCIAS.md`.
- Nada de contenido protegido de otros videojuegos, ni de bancos de sonido con licencias restrictivas (Sonniss, Freesound con NC, Pixabay).
- Si se incorpora un candidato de la tabla:
  1. guardar el original en `assets-originales/terceros/`;
  2. registrarlo con `tools/build-licenses.mjs`;
  3. medir su peso y sus draw calls en el panel de diagnóstico antes de publicarlo.

## Fuentes

- [Quaternius, Fantasy Props MegaKit](https://quaternius.com/packs/fantasypropsmegakit.html)
- [Ultimate Monsters Pack (Sketchfab)](https://sketchfab.com/3d-models/ultimate-monsters-pack-fd72e114d119488da71fe3a16f216c4f)
- [LowPoly Animated Monsters (OpenGameArt)](https://opengameart.org/content/lowpoly-animated-monsters)
- [Kenney, Survival Kit](https://www.kenney.nl/assets/survival-kit) y [en itch.io](https://kenney-assets.itch.io/survival-kit)
- [Licencia de Poly Haven](https://polyhaven.com/license) y [sus preguntas frecuentes](https://polyhaven.com/faq)
- [Game-icons.net, acerca de](https://game-icons.net/about.html)
