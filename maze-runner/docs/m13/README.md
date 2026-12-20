# Misión 13 · Tripo 02 dentro del juego: lobo, cofre, mochila, espada-brasa, caras y farol

20-dic-2026 · rama `ccr-7cc92560-h40v46` · sw `f7c7-m13-1`.
Lote de Codex: `codex/laberinto-tripo-02`, commit `88617fa`, 61 GLB en `models/tripo02/` (copiados tal cual; `node maze-runner/models/tripo02/verificar.mjs` → «61 GLB verificados»).
**Sólo en Preview. Producción sigue en `40c1c2c` (`dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`) hasta que el propietario lo apruebe.**

**Preview verificada:** `dpl_3ecdFBc75Ya84hydrnK6kGS5uoUV` (commit `640f18e`, READY, target Preview). `maze-runner-laberinto-pvfjrdv7b-retadordps-projects.vercel.app`. Las etags de `sw.js` (`f7c7-m13-1`) y `src/tripo01.js` coinciden con el md5 del commit.

Todas las cifras son de pruebas automáticas en Chrome sin GPU (SwiftShader) en el contenedor de trabajo. **Nada se ha probado en un móvil físico.** Con SwiftShader no se puede leer temperatura ni GPU, y sus fotogramas no son los de un teléfono.

## 1. Qué entra en esta misión (y qué no)

| ID estable | Archivo derivado | Qué sustituye | Estado |
|---|---|---|---|
| `t2.fauna.lobo` | `models/tripo02/juego/lobo.glb` (10 216 tri cerca, 3 966 lejos, 383 KB) | la malla del lobo 05 (`lobo05`) | **activo** |
| `t2.prop.cofre` | `juego/cofre.glb` (5 976 tri, 199 KB; caja y tapa separadas, bisagra en (0, 0,415, −0,293)) | el cofre procedural | **activo** |
| `t2.equipo.mochila` | `juego/mochila.glb` (5 205 tri, 242 KB, WebP 512) | la mochila procedural (las correas siguen) | **activo** |
| `t2.arma.espada-brasa` | `juego/espada-brasa.glb` (3 628 tri, 512) y `-m` (3 168 tri, 256) | arma nueva «Brasa», sólo en la armería de pruebas | **activo** |
| `t2.fauna.depredador` | — | — | reserva (anatomía de cuadrúpedo compatible, faltan ciclos propios) |

Lo demás del lote (57 GLB) **no se activa** (ver §8): ni modelos pendientes en masa ni nada precargado en `sw.js`.

## 2. Arquitectura (M13.3)

- `src/tripo02.js` es el **registro por ID estable**: cada entrada dice archivo, estado (`activo`/`reserva`) y la **alternativa** que se queda si el GLB falla (siempre el recurso anterior del juego).
  - `tomar(id)` / `soltar(id)` cuentan referencias. La plantilla se descarga la primera vez que algo del sector cercano la pide y se libera 40 s después de que nadie la use; al volver no se duplica.
  - `marcarCaido(id)`: si un GLB falla, ese ID vuelve al recurso anterior y no se reintenta en bucle.
  - Interruptor: `?t2=0` en la dirección, o `localStorage['mazerunner.t2'] = '0'`. Con él apagado el juego es exactamente M12.
- Geometrías y materiales se comparten entre instancias; cada animal animado tiene su propio esqueleto (`SkeletonUtils.clone`).
- Los guardados no cambian: guardan el ID lógico de siempre (`lobo`, el cofre del mapa…), nunca el archivo.
- `sw.js` **no precarga** nada del lote. `tools/build-single.mjs` sólo empaqueta `models/tripo02/juego/` (los originales de Codex quedan fuera del ejecutable de un archivo).
- Derivados reproducibles: `BPY=<python con bpy> node tools/tripo02/derivar.mjs [lobo,cofre,mochila,brasa]` (Blender como módulo de Python y `@gltf-transform`; procesos en `tools/tripo02/py/`).

## 3. Lobo (M13.4)

- Ningún GLB del lote trae esqueleto ni clips. Al lobo de Tripo se le ha puesto el **esqueleto del lobo 05** y sus **pesos horneados** sobre la malla nueva (copia derivada). Así hereda los ciclos de reposo, paso, carrera, salto, golpe y muerte del juego.
- Patas, altura y giro ajustados a la silueta de Tripo. Deslizamiento de patas medido en marcha: **0,053–0,081 m/s** (el lobo 05: 0,068–0,10). No es una estatua que se desliza.
- El depredador se queda en **reserva**: anatomía compatible, pero sin ciclos propios verificados.
- Capturas: `capturas/lobo-comparativa.jpg`, `capturas/lobo-accion-0.jpg`, `capturas/lobo-accion-1.jpg`. Cofre: `capturas/cofre-banco.jpg`, `capturas/cofre-juego.jpg`.

## 4. Cofre, mochila, espada-brasa y anclajes (M13.5)

- **Cofre** (`src/tripo02props.js`, `vestirCofre`): la tapa gira sobre su bisagra trasera y se apoya en el suelo. En partida (semilla 4242): 3 cofres construidos y 3 vestidos; abrir uno lleva la tapa a −1,90 rad. Sin errores de página.
- **Mochila**: la malla de Tripo sustituye a la procedural; las correas de hombro siguen siendo las del juego (`userData.correa`). Las armas guardadas a la espalda (2 manos, asta, arco, escudo) se separan lo que mide el fondo de la mochila (20 cm) para no atravesarla.
- **Espada-brasa**: en la mano derecha, con la empuñadura en la palma; enfundada en la cadera izquierda. Familia espada larga, nivel 5, no sale como botín ni en tiendas (`reward: 'tripo'`). Sólo en la armería de pruebas («Brasa (Tripo 02)»).
- **Farol de cintura**: sobre Mateo e Iria quedaba dentro del muslo (sus caderas y muslos son más anchos que los del explorador; muslo a 22–29 cm del eje entre 0,65 y 0,75 m) y sólo asomaba la correa. Ahora cuelga del cinturón, por fuera (`src/tripo01.js`, `farolCinturon`). Con el explorador vuelve a su sitio de siempre.
- Probado con los dos protagonistas: sacar, guardar, andar, correr, agacharse y girar junto a un muro (capturas `capturas/equipo-mateo.jpg`, `capturas/equipo-iria.jpg`, `capturas/marcha.jpg`, `capturas/farol.jpg`; en dos vistas de lado y espalda tapa la figura un poste de la valla de la armería de pruebas: es el escenario, no el modelo).

## 5. Caras: cabeza levantada y rasgos sin deformar (M13.6 y petición del propietario)

**Causa medida.** Al vestir un cuerpo Tripo sólo se copian las **posiciones** de sus huesos; las rotaciones son las del explorador. Donde el reposo del modelo gira distinto que el del explorador, la malla de ese hueso queda girada esa diferencia. Medido con una sonda en partida (giro en reposo, eje X):

| Cuerpo | pecho (`spine_03`) | cuello y cabeza | quiebro |
|---|---|---|---|
| Mateo | −12,7° | −12,3° | ninguno |
| Iria | −19,2° | **+31°** | **50°**: cabeza caída («parece triste») y rasgos estirados donde se mezclan los pesos del cuello |
| Marea | −11,8° | −0,4° | 11° |

**Corrección** (`src/tripo01.js`, `cuelloAPlomo`): para todo cuerpo Tripo, el reposo de `neck_01` y `Head` se rehace para que giren lo mismo que su pecho. La cara queda como se modeló y la cabeza a la altura de la mirada. Se calcula una vez por plantilla y sirve también para el visor del selector de personaje.

**Armadura sobre la cara.** El cuello alto de las corazas élite se modeló para el explorador: sobre Mateo e Iria, de barbilla más baja (barbilla a 1,52 m; borde del acolchado del Estuario a 1,58 m), les tapaba la boca o la cara entera.
- La gola (lo atado a `neck_01`) va en su propia malla y se oculta en esos cuerpos.
- Un morph «cuello bajo» (`elite/equipo.js`, `cuelloBajo`) aplasta sólo la franja del cuello de lo atado al pecho (|x| < 12 cm, por encima de 1,45 m). `src/tripo01.js` lo enciende sobre Mateo e Iria; el explorador lleva la pieza tal cual.

Capturas antes/después: `capturas/caras-antes-despues.jpg` (izquierda M12, derecha M13; Mateo, Iria y Marea, de frente, de perfil y con armadura) y `capturas/cuello-armadura.jpg`.

**Límite.** Los modelos de Tripo no tienen rig facial ni formas de mezcla: la expresión es la que trae la malla. Se ha corregido la orientación (mirada al frente, cabeza alta) y la deformación del cuello, no la expresión en sí.

## 6. Mediciones (M13.1 y M13.7)

Recorrido reproducible `tools/tripo02/medir.mjs`: selector → partida (semilla 4242, Mateo, normal) → primer combate con lobos. Chrome sin GPU (SwiftShader). Base = commit `d7b96f6` (M12) servido en paralelo.

| Toma | Versión | Lobos | fps | p50 ms | p95 ms | peor ms | llamadas | triángulos |
|---|---|---|---|---|---|---|---|---|
| base-1, base-2 (mañana) | M12 | lobo 05 | 10,5 · 10,7 | 72,9 · 71,3 | 279 · 249 | 471 · 398 | 293 · 292 | 160 522 · 159 760 |
| m13-1, m13-2 (mañana, sólo lobo y cofre) | M13 | Tripo | 9,6 · 10,9 | 67,1 · 69,7 | 311 · 261 | 557 · 398 | 289 · 296 | 156 276 · 155 016 |
| base-4 / m13-5 (alternas) | M12 / M13 | — | 9,9 / 8,3 | 80,1 / 97,2 | 249 / 312 | 488 / 514 | 289 / 288 | 159 867 / 154 368 |
| base-5 / m13-6 (alternas) | M12 / M13 | — | 10,6 / 8,5 | 72,7 / 76,3 | 223 / 350 | 444 / 950 | 292 / 284 | 160 926 / 154 714 |
| base-6 / m13-7 (alternas) | M12 / M13 | — | 10,9 / 10,4 | 70,4 / 69,9 | 222 / 288 | 578 / 406 | 295 / 292 | 159 662 / 156 197 |
| m13-8 / t2off-1 (alternas) | M13 / M13 con `?t2=0` | Tripo / lobo 05 | 9,1 / 9,2 | 87,0 / 85,2 | 287 / 258 | 418 / 564 | 290 / 285 | 155 429 / 161 220 |
| m13-9 / t2off-2 (alternas) | M13 / M13 con `?t2=0` | Tripo / lobo 05 | 9,9 / 9,5 | 77,6 / 73,5 | 261 / 310 | 496 / 668 | 291 / 287 | 156 455 / 161 111 |

- **Tiempo hasta control** (selector → partida): M12 10,3–12,0 s, M13 10,0–12,0 s. Sin cambio.
- **Descargas hasta el selector**: 14 730 KB (M12) → 14 708–14 753 KB (M13). Los GLB del lote sólo se piden en el sector donde se usan; nada se precarga.
- **Triángulos en combate**: −3 % (el lobo de Tripo pesa menos que el lobo 05). Llamadas de dibujo, programas y texturas: iguales.
- **Lectura honesta.** Entre dos tomas iguales de la misma versión el equipo varía ±1,5 fps. En las tomas alternas M13 sale entre 0,5 y 2,6 fps por debajo de M12 y con un p95 más alto. Pero apagar el lote (`?t2=0`) no cambia nada (9,2–9,5 frente a 9,1–9,9), así que **no lo causan los modelos de Tripo 02**. No se ha encontrado otra causa dentro del ruido.
- **No hay la «mejora considerable del rendimiento» que pedía la misión.** M13 no ha tocado el motor (muros, sombras, criaturas lejanas), que es donde están los picos medidos en M12. Queda abierto (incidencia 13).
- Ficheros: `tools/tripo02/medir.mjs <url> <etiqueta> [salida.json]` (`Q='&t2=0'` para apagar el lote).

## 7. Incidencias

| # | Incidencia | Estado |
|---|---|---|
| 1 | Iria con la cabeza caída 50° («parece triste») por el desajuste de reposo entre pecho y cuello. | **Corregido** para todo cuerpo Tripo (§5). |
| 2 | Rasgos de la cara y el cuello estirados (misma causa). Marea tenía 11° de quiebro. | **Corregido** (§5). |
| 3 | La gola y el cuello del acolchado del Estuario tapaban la barbilla de Mateo y la cara de Iria. | **Corregido**: gola oculta y morph «cuello bajo» (§5). |
| 4 | Farol de cintura dentro del muslo en Mateo e Iria (sólo asomaba la correa). | **Corregido** (§4). |
| 5 | El mismo farol también queda medio metido en la cadera del **explorador** (antiguo, anterior a M13). | **Pendiente**: el explorador ya no se elige en partidas nuevas; cambiarlo altera su aspecto de siempre y lo decide el propietario. |
| 6 | `mergeGeometries` (three) no copia `morphTargetsRelative`: con el morph la coraza se hundía al origen y desaparecía. | **Corregido** en `elite/equipo.js`. |
| 7 | Mochila: simplificar la malla de Tripo rompía la textura (el atlas de Tripo tiene cada isla UV suelta). | **Corregido**: diezmado en Blender + textura horneada nueva. |
| 8 | `espada-brasa-m` perdía la punta (0,927 de largo). | **Corregido**: error de simplificación 0,007 → largo 0,999. |
| 9 | Texturas 640×640 (no potencia de dos) en todo el lote. | **Corregido en los derivados** (512/256). Pendiente en los que se activen después. |
| 10 | Zigzags y manchas en las texturas de Tripo (vienen en los originales). | **Limitación** del lote; no se repintan. |
| 11 | Sin rig facial ni formas de mezcla: la expresión es fija. | **Limitación** (§5). |
| 12 | Al andar, la mano derecha pasa junto al farol; en SwiftShader no se ve atravesarlo, pero no se ha mirado fotograma a fotograma en un móvil. | **Por verificar** en el teléfono. |
| 13 | Rendimiento: no hay la «mejora considerable» pedida (§6). | **Abierto.** |
| 14 | `test-oldsave` necesita el servidor de 8020 con la versión anterior (no es un fallo del juego). | Documentado (§10). |

## 8. Matriz del lote (61 GLB)

Estado: **activo** (en el juego, con alternativa), **reserva** (inspeccionado y apto como base, se activa en su misión con derivado propio), **bloqueo** (no se puede usar sin trabajo previo). Todos se han visto a 360° con luz neutra, normales y luz rasante (hojas en `capturas/inspeccion-*.jpg`). Ninguno trae esqueleto ni animaciones. Las texturas del lote son 640×640 (no potencia de dos): los derivados las pasan a 512 o 256.

| GLB | Estado | Motivo |
|---|---|---|
| `lobo` | activo | Cuadrúpedo compatible con el lobo 05: esqueleto y pesos horneados, ciclos del juego (§3). |
| `cofre` | activo | Caja y tapa separadas en Blender, bisagra trasera (§4). |
| `mochila` | activo | Horneada a 5 205 tri; las correas siguen siendo las del juego (§4). |
| `espada-brasa` | activo | Dos calidades, agarre de espada larga; sólo armería de pruebas (§4). |
| `depredador` | reserva | Cuadrúpedo compatible; faltan ciclos propios verificados. Registrado en `src/tripo02.js`. |
| `licantropo` | bloqueo | 97 948 tri: necesita versión ligera y niveles de detalle antes de usarlo. |
| `arquero` | bloqueo | Trae escenario adherido a la figura. |
| `conjunto` | bloqueo | Piezas separadas en un solo archivo; hay que despiezarlo. |
| `armadura-acero`, `armadura-azul`, `armadura-carmesi`, `armadura-nocturna`, `armadura-verde`, `traje-viajero` | bloqueo | Armaduras completas de una pieza: necesitan ajuste al cuerpo y pesos antes de equiparse (como se hizo con el Lobo Áureo). |
| `mateo-p2`, `marea-p2` | bloqueo | Variantes P2 sin textura: referencia de forma, **no** son los personajes finales. |
| `explorador`, `exploradora`, `cazador`, `viajero-calavera` | reserva | Humanos de las cabañas (M14). Sin rig: hay que pasarlos al esqueleto del juego como Mateo e Iria. |
| `esqueleto-asta`, `esqueleto-pesado` | reserva | Patrullas de galería (M16); el mejor adaptado servirá de restos inmóviles (M14) tras quitarle armas y base. |
| `campana`, `ciguena`, `ave-azul`, `castor`, `libelula`, `ciervo` | reserva | Fauna y ambiente (M14–M16). El castor, para agua fría. |
| `jabali`, `licantropo-guerrero`, `bosque` | reserva | Bosque (M16): jabalí, flanqueador y guardián de raíces. |
| `abismo` | reserva | Jefe de la cisterna (M16). |
| `leopardo`, `toro-yeti`, `coloso-glacial`, `gigante-glacial`, `entidad-hielo`, `aleta-glacial` | reserva | Glaciar Hueco (M15–M16). |
| `minotauro`, `minotauro-martillo` | reserva | Rivales (M17); el del martillo, como veterano tras verificar su geometría. |
| `oyente`, `ignarion` | reserva | Secretos (M18). |
| `demonio-alado`, `demonio-guardia`, `espectro`, `golem` | reserva | Criaturas sin destino asignado aún; bípedas, para otra familia, no para sustituir al lobo. |
| `arco-de-marfil`, `arco-oscuro`, `baston`, `escudo-facetado`, `escudo-punta`, `espada-acero`, `espada-clara`, `espada-marfil`, `hacha-doble`, `hacha-lava`, `hacha-ornada`, `lanza-hueso`, `lanza-ornada`, `lanza-roja`, `corona-nocturna` | reserva | Listos para derivarse como la espada-brasa (agarre y dos calidades). No se activan en masa: uno por misión y probado. |

## 9. Procedencia y permiso de uso

- Los 61 GLB los generó el propietario en Tripo Studio con su cuenta, y Codex los exportó y redujo (`models/tripo02/README.md`, `catalogo.json` con SHA-256 de cada archivo).
- Codex advierte que **hay material clonado y de demostración** en el lote. El permiso de uso comercial **no está documentado pieza a pieza**. Por eso:
  - los cuatro activos sólo están en una Preview privada;
  - nada del lote se distribuye comercialmente (producción, APK) hasta documentar la procedencia y el permiso de cada pieza;
  - todo lo dudoso queda en reserva.
- No se ha gastado ningún crédito de Tripo. El conector se ha usado sólo para leer.

## 10. Cómo repetir las pruebas

- Regresión: `test-sectors`, `test-oldsave` (con el servidor de 8020, ver su cabecera), `test-clases`, `test-m42-ui`, `test-mobile`, `test-m12-movil`, `test-estilo`, `test-controls6b`, `test-bowpad`, `test-slots`, `test-dev`, `test-devtools`, `test-arte05-gate`, `test-title-after-run`, `test-species`, `test-criaturas`, `test-combate`, `test-craft`, `test-singlefile`.
- Capturas en partida: `node tools/m11/juego.mjs <carpeta> tools/tripo02/capturas/{equipo,caras,farol}.js`.
- Banco del cofre: `tools/tripo02/cofre.html`. Primer plano de un GLB: `tools/tripo02/visor.html?m=<ruta>&az=&el=&zoom=&cy=`.
