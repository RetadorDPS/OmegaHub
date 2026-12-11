# Recursos gratuitos: investigación de la Misión 6C (§29)

**Resultado: en esta misión no se incorpora ningún recurso de terceros.** Todo lo añadido es **código propio procedural**, igual que en la M6B-2. Lo comprueba `git diff --name-status e66575d HEAD`: solo hay archivos `.js`, `.mjs` y `.md`, y el `MazeRunner.html` regenerado. Lo añadido:
- 3 especies nuevas con sus modelos;
- telas, rastros y guaridas «telar» y «basurero»;
- avisos visuales de los ataques;
- calcos de huellas, con texturas dibujadas en canvas.

Ningún modelo, sonido ni textura viene de otros videojuegos.

## Cómo se ha verificado

- **Licencia:** leída en la página que aparece en los resultados de búsqueda (búsqueda web del 2026-12-11). Es una verificación **de listado**, no del archivo descargado.
- **Descarga real, peso, calidad y rendimiento:** **no se han podido comprobar.** La red de este entorno solo permite unos pocos dominios (GitHub y los registros de paquetes, entre otros). opengameart.org, itch.io, sketchfab.com y quaternius.com no están entre ellos.
- Por eso **nada de esta tabla está aprobado para el juego**: es la lista de candidatos para cuando se pueda descargar y medir.

## Candidatos

| Para qué | Recurso | Autor | Licencia (según la página) | Atribución | Qué falta verificar |
|---|---|---|---|---|---|
| Animales animados | LowPoly Animated Animals (6 animales: muerte, reposo, salto, carrera y paso) | Quaternius (itch.io) | **CC0** | No obligatoria | La página da FBX, OBJ y Blend (habría que convertir a glTF). Un comentario dice que solo vienen reposo y muerte: comprobarlo en la descarga |
| Animales de granja animados | Lowpoly animated farm animal pack | Quaternius (OpenGameArt) | **CC0** (página del recurso) | No obligatoria | Estilo «granja», poco útil para el laberinto. Descarga y peso |
| Monstruos animados | Ultimate Monsters Pack | Quaternius (Sketchfab) | **Contradicción:** la descripción dice «libre, también comercial», pero el campo de licencia de Sketchfab pone **CC Attribution** | Probablemente obligatoria | **No usar hasta aclarar la licencia en el archivo descargado** |
| Animaciones genéricas | Universal Animation Library (nivel gratuito) | Quaternius | **CC0**, según quaternius.com | No obligatoria | Son humanoides; no sirven para cuadrúpedos ni para artrópodos |
| Voces de criatura | 80 CC0 creature SFX (gruñidos, rugidos, escupidos, ronquidos, comer…) | rubberduck (OpenGameArt) | **CC0** | No obligatoria | Descarga, formato y peso. Encaja con el tope de voces nuevo (6 en móvil) |
| Voces de criatura | Monster Sound Pack, Volume 1 (enlace a confirmar: la búsqueda lo asocia a «monster sound effects pack») | Ogrebane (OpenGameArt) | **CC0** | No obligatoria | Igual |
| Voces de criatura | Silent beast growls (4 gruñidos) | OpenGameArt, node/4437 | **CC0** | No obligatoria | Igual |
| Voces de criatura | Monster snarls | OpenGameArt | **CC0** | No obligatoria | Igual |
| Voces de criatura | Animal or beast sounds (7 sonidos) | pauliuw (OpenGameArt) | **CC0** | No obligatoria | Igual |
| — | Monster and Creatures Sound Effects PACK 001 | jalastram | **CC BY 3.0** (no es CC0) | **Obligatoria** | Solo con atribución. Mejor descartarlo y quedarse con los CC0 |

No se ha encontrado ningún paquete de **siseos** (para la serpiente) con licencia CC0 verificable. La serpiente usa las voces sintetizadas del motor de audio, como las demás especies sin muestra propia.

## Reglas que se mantienen

- Nada de licencia desconocida ni de contenido de otros videojuegos.
- Si se incorpora un candidato:
  1. guardar el original en `assets-originales/terceros/`;
  2. registrarlo con `tools/build-licenses.mjs` en `docs/LICENCIAS.md`;
  3. medir su peso y su coste (panel de diagnóstico, `test-perf`) antes de publicarlo.
- Las voces de criatura pasan por el tope nuevo de `src/audio/engine.js` (`maxCreature`).

## Fuentes

- [LowPoly Animated Animals (itch.io)](https://quaternius.itch.io/lowpoly-animated-animals)
- [Lowpoly animated farm animal pack (OpenGameArt)](https://opengameart.org/content/lowpoly-animated-farm-animal-pack)
- [Ultimate Monsters Pack (Sketchfab)](https://sketchfab.com/3d-models/ultimate-monsters-pack-fd72e114d119488da71fe3a16f216c4f)
- [Quaternius, Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)
- [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx)
- [Monster Sound Pack, Volume 1 (OpenGameArt)](https://opengameart.org/content/monster-sound-effects-pack)
- [Silent beast growls (OpenGameArt)](https://opengameart.org/node/4437)
- [Monster snarls (OpenGameArt)](https://opengameart.org/content/monster-snarls)
- [Animal or beast sounds (OpenGameArt)](https://opengameart.org/content/animal-or-beast-sounds)
- [Monster and Creatures Sound Effects PACK 001 (OpenGameArt)](https://opengameart.org/content/monster-and-creatures-sound-effects-pack-001)
