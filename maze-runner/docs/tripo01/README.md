# Tripo 01 · Mateo, Iria, Marea y Fragua en la partida de ensayo

**Estado: versión de prueba (Preview). No está en producción.** **Preview: `dpl_BcLp4hbkrAJJbJNhxURAAn2K7mnR`** (rama `ccr-7cc92560-h40v46`, commit `f48382d`+`ff50af9`, maze-runner-laberinto-git-ccr-7cc925-8cd005-retadordps-projects.vercel.app; etags de `sw.js`, `src/tripo01.js` y `Fragua-m.glb` idénticas al repositorio). Producción sigue en `40c1c2c` (`dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`). Lo pide el README de Codex: «No publicar en
producción hasta que Daniel lo pruebe».

- **Origen:** Codex, rama `codex/tripo-laberinto-01`, commit `64fcc94`, carpeta `models/tripo01/`. Recuperado por
  avance rápido; `sha256sum -c SHA256SUMS` sale correcto en todos los archivos. Los originales de Codex, el visor
  (`ensayo.html`) y su esqueleto provisional (`rig.js`) se quedan como están.
- **Sin Tripo ni créditos:** todo sale de los GLB que Codex ya subió.

## Qué se puede hacer en el juego

Solo en la **partida de ensayo** (🧪), que no se guarda nunca. En las partidas normales no cambia nada.

| Acción | Dónde |
|---|---|
| Elegir **Explorador**, **Mateo** o **Iria** | Mochila → fila «Cuerpo (Tripo 01)» |
| **Vestir / Quitar Marea** | mismo sitio. Marea sustituye el cuerpo entero (casco incluido); al quitarla vuelve la identidad elegida. Con Marea puesta, elegir identidad solo cambia quién vuelve. |
| Equipar **Fragua** | Mochila (está en la armería del ensayo) o el conjunto «⚜ Fragua (Tripo)» |

- La elección se recuerda en `localStorage['mazerunner.tripo01']`. Es solo apariencia: no entra en las tres
  ranuras ni en el cooperativo.
- La protección es la de la armadura que lleves puesta. Con Mateo, Iria o Marea esa armadura protege, pero no
  se dibuja encima.
- Marea no da piezas sueltas.
- Fragua (`only:'ensayo'`) no sale como botín ni en la tienda de desarrollo. `sanitizeInstances` la quita de
  cualquier partida normal.

## Cómo está hecho

**Proceso:** [`tools/tripo01/README.md`](../../tools/tripo01/README.md).

**Piel sobre el esqueleto del juego.** Los cuerpos llevan los mismos 65 huesos que el protagonista y usan sus 53
animaciones sin retocarlas. El esqueleto provisional de Codex no se usa en el juego.

**Proporciones.** Mientras se lleva un cuerpo Tripo:
- los huesos del actor toman las posiciones locales del modelo;
- la traslación de la pelvis de cada animación se escala por r = 1,019.

**Fotograma (`src/tripo01.js`).**
- `antesTripo` deshace lo del fotograma anterior.
- Después anima el juego (`vestidor` → `animateActor`).
- Por último `despuesTripo` escala la pelvis y oculta el cuerpo del explorador: mallas con piel, pelo, calzado,
  cabeza, armadura, élite y manto.

**Carga y memoria.**
- Bajo demanda, con `GLTFLoader` y `MeshoptDecoder`.
- No está en el precache del service worker ni en `MazeRunner.html`.
- Al cambiar o quitar el cuerpo se liberan geometría y texturas. Medido: las texturas vuelven de 144 a 140.

**Calidad.**
- Perfil «alto»: GLB completo (≈36–42 k triángulos, base 2048).
- «Medio» y «bajo»: `-m` (≈15–18 k, base 1024).

**Fragua.**
- Pasa por el mismo camino que las armas élite (`registrarArma` con `dir` y `pal:'propio'`), en la mano derecha.
- Agarre `blade1h` del catálogo.
- 3 900 triángulos (ligera: 1 950).

## Comprobado

Todo en esta sesión, con **Chrome + SwiftShader** (GL por software, 1280×720).

| Prueba | Resultado | Capturas |
|---|---|---|
| Los cuatro cuerpos en la partida de ensayo | cargan, se animan y no hay errores de página | `1-cuerpos.jpg`, `2-mateo-detalle.jpg` |
| Fragua en la mano, reposo y golpe (de frente y de lado) | agarre y orientación correctos | `3-fragua-combate.jpg` |
| Marea: frente, espalda, brazo y golpe | | `4-marea.jpg` |
| Andar, correr, esquivar y chocar con el muro del Área | el muro frena: las colisiones son las del juego, el cuerpo visual no las cambia | `5-movimiento-colision.jpg` |
| Noche con farol | la luz y las sombras del juego actúan sobre los materiales de Tripo | `6-noche.jpg` |
| Mochila: Mateo → Vestir Marea → Iria con Marea → Quitar Marea (vuelve Iria) → Explorador → Mateo | todo correcto, con el botón activo marcado | `7-mochila.jpg` |

### Coste medido en SwiftShader

Misma vista, protagonista con su equipo de ensayo. Sirve **solo para comparar**: no certifica el móvil.

| Perfil · cuerpo | Mallas del personaje | Triángulos del personaje | Llamadas de la escena | Triángulos de la escena |
|---|---|---|---|---|
| alto · explorador | 36 | 115 556 | 155 | 156 398 |
| alto · Mateo / Iria | 20 | 68 658 / 68 666 | 139 | 109 500 |
| alto · Marea | 20 | 74 668 | 139 | 115 510 |
| medio · explorador | 36 | 115 556 | 154 | 156 390 |
| medio · Mateo-m / Iria-m | 20 | 47 770 / 47 778 | 138 | 88 604 |
| medio · Marea-m | 20 | 50 306 | 138 | 91 140 |

- Los cuerpos Tripo **cuestan menos** que el explorador equipado: una sola malla con piel en lugar de ropa, pelo,
  cabeza, armadura y piezas élite.
- Cada cuerpo añade 4 texturas WebP.
- Carga del cuerpo (descarga local + decodificación en SwiftShader): **1,4–2,8 s**, y 7,9 s la primera vez con la
  caché fría. Mientras carga se ve el explorador.

### Regresión

Ver [§ Regresión](#regresión-resultados) al final.

## Sin comprobar (honestamente)

- **Ningún móvil físico.** No hay FPS, p95, memoria ni temperatura reales en Android.
- Los pies quedan unos 3,5 cm por debajo de la caja del explorador en reposo. En las capturas no se ve que se
  hundan, pero conviene mirarlo de cerca en el móvil.
- Marea tiene la muñeca cerca del borde del guantelete. Con giros extremos de antebrazo puede estirarse un poco
  la pieza.
- No se ha probado trepar ni el resto de poses de parkour con cada cuerpo, aunque usan las mismas animaciones.

## Plan de medida en Android (para Daniel)

1. Abrir la **Preview** en Chrome Android → «🧪 Partida de ensayo».
2. Ajustes → panel de rendimiento visible. Anotar FPS y p95 30 s con el explorador quieto en el Área.
3. Mochila → Mateo; esperar a que aparezca y anotar el tiempo de carga y FPS/p95 otros 30 s. Repetir con Iria y
   Marea.
4. Repetir en perfil «medio» (versión ligera).
5. Combate con Fragua (10 golpes) y una carrera de 30 s: ¿tirones al cambiar de cuerpo o al golpear?
6. Memoria: `chrome://inspect` → Memory (si se puede) antes y después de cambiar de cuerpo 5 veces. Las texturas
   deberían volver a su número.

Si el teléfono sufre en «alto», se puede servir la versión `-m` también allí (`calidadTripo` en `src/tripo01.js`).

## Regresión (resultados)

Todas las pruebas son automáticas y se pasaron sobre este árbol, en SwiftShader.

| Prueba | Resultado |
|---|---|
| `test-sectors` | OK: Región 1 idéntica en las 8 semillas |
| `test-arsenal` | TODO CORRECTO |
| `test-loot`, `test-lootdrop` | todo correcto |
| `test-grips` | 34/34 |
| `test-craft`, `test-dev` | todo correcto |
| `test-combate`, `test-clases` | TODO OK |
| `test-slots` | 22/22 |
| `test-coop-slots` | 7/7 |
| `test-difficulty` | 56/56 |
| `test-estilo` | 35/35 |
| `test-oldsave` | OK: partida guardada con `3443cd8` (producción) y continuada con este código |
| `test-estilo-oldsave` | 4/4 desde `cf8f41a`. Desde `3443cd8` falla «recibe el arsenal élite con aviso», y es lo esperado: esa partida ya tiene el arsenal, así que no hay aviso que dar. |
| `build-single` + `test-singlefile` | `MazeRunner.html` de 40,2 MB sin los GLB de Tripo; la partida corre y da 0 errores JS |

`test-equilibrio` sigue fallando como antes de M11; no tiene relación con este cambio.

**Capturas:** los guiones están en `tools/tripo01/capturas/`. Con el juego servido en `:8010`:
`node tools/m11/juego.mjs <carpeta> tools/tripo01/capturas/<guion>.js`.
