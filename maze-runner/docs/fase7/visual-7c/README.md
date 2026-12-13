# Capturas antes/después · Misión 7C, parte 1

En cada hoja, la izquierda es **antes** (la versión publicada f7b2, commit `df7204f`, servida aparte) y la derecha es **después** (f7c1). Las dos usan el mismo encuadre, la misma semilla y la misma hora.

Son capturas reales del juego y de sus bancos de prueba, tomadas con Chrome sin GPU (SwiftShader) y calidad «alta». **No son imágenes conceptuales ni retocadas.** En un móvil físico no se han tomado.

| Hoja | Qué muestra | Herramienta |
|---|---|---|
| `01_criaturas_cuadrupedos.jpg` | Lobo, jabalí, carroñero, liebre, carnero y rata en primer plano | `tools/shot-bestiario.mjs` |
| `02_criaturas_reptiles_insectos.jpg` | Caimán, araña, escarabajo, serpiente, murciélago y centinela de piedra | `tools/shot-bestiario.mjs` |
| `03_criaturas_en_grupo.jpg` | Las 18 especies por grupos, a distancia de juego | `tools/shots-7c.mjs` (vitrina) |
| `04_custodio.jpg` | El Custodio en su cámara, con la luz real de la sala | `tools/shots-7c.mjs` (custodio) |
| `05_armeria_metales.jpg` | Armas aisladas con luz cálida: el acero ya no es cobre ni plástico | `tools/shot-armeria.mjs` |
| `06_armaduras.jpg` | Conjuntos guerrero, custodio, antiguo y cuero junto a la fogata | `tools/shots-7c.mjs` (armaduras) |
| `07_clases_en_juego.jpg` | Guerrero en guardia, arquero apuntando y mago lanzando | `tools/shots-7c.mjs` (clases) |
| `08_humanos_fogata.jpg` | Fogata y retratos: los humanos se conservan; cambian solo sus piezas de metal | `tools/shots-7c.mjs` (fogata, retratos) |
| `09_camara_pasillo.jpg` | Cámara de juego en un paso estrecho y en combate | `tools/shots-7c.mjs` (pasillo) |

Para regenerarlas, con la f7b2 servida en `:8011` y el repositorio en `:8010` (ver `docs/continuidad/PUNTO_DE_REANUDACION.md` §2):

```
OUT=_tmp/7c/antes BASE=http://localhost:8011/ ONLY=fogata,retratos,clases,armas,armaduras,custodio,pasillo,vitrina node tools/shots-7c.mjs
OUT=_tmp/7c/despues node tools/shots-7c.mjs
```

Después, `tools/shot-armeria.mjs` y `tools/shot-bestiario.mjs` con los mismos `BASE` y `OUT`, y por último `python3 tools/compara-capturas.py`.
