# Auditoría visual · Misión 7C, parte 1 (personajes, equipamiento y criaturas)

Capturas reales del juego, tomadas con la versión publicada **f7b2** (`df7204f`) antes de cambiar nada. El árbol de trabajo se sirvió aparte, en el puerto 8011. Herramientas:
- `tools/shots-7c.mjs` (escenas `fogata`, `retratos`, `clases`, `armas`, `armaduras`, `custodio`, `pasillo` y `vitrina`);
- `tools/shot-armeria.mjs` (armas aisladas);
- `tools/bestiario.html` (`ids`, `zoom`).

Todas las capturas son de prueba automática, en Chrome sin GPU (SwiftShader), con la calidad «alta». La selección optimizada está en `docs/fase7/visual-7c/`.

## 1. Origen de cada elemento

| Elemento | Origen | Estado antes de la 7C |
|---|---|---|
| Protagonista, «Primeros» de la fogata, compañeros, escuadra | **Externo, CC0**: Quaternius Universal Base Characters y Modular Outfits (`models/actor_m.glb`, `actor_f.glb`, `anims.glb`). La capa de vida es `actorlife.js`. | Bueno. Se diferencian por complexión, encorvamiento, edad, peinado, barba, sombrero y ropa (trabajo de la C0). Rostro estilizado coherente. Las hebillas y los remaches metálicos eran planos. |
| Animales de granja (vaca, burro) | Externo, CC0 (Quaternius Ultimate Animated Animals) | Bien. Fuera de esta parte. |
| Pálido | Externo, CC0 (Forest Monster) | Bien. |
| Grievers (común, acechador, bruto, escupidor) | Procedural, con texturas CC0 de Poly Haven (v18) | Aceptables. No se tocan. |
| **18 especies de fauna** (`beast3d.js`) | Procedural, M6B | **Prototipo.** Esferas como cuerpo, cilindros como patas y conos como crines y orejas. Lobo «patata» y jabalí «pelota». La serpiente era un collar de cuentas separadas, con antenas y mandíbulas de ciempiés. El centinela estaba hecho de cajas. El murciélago eran dos triángulos negros. Es el mayor déficit visual. |
| **Custodio** (`boss3d.js`) | Procedural, M6B-2 | **Placeholder.** Cajas y cilindros de 6 lados. Con las lámparas de la cámara se veía casi blanco: ni piedra, ni edad, ni poder. |
| **Arsenal** (`designs/arsenal.js`, 40 armas) | Procedural, M6A | Formas correctas, pero `flatShading` y colores planos. Además, **ningún material del juego tenía entorno que reflejar**, así que el acero tomaba el color de la luz cálida y se veía de cobre o de plástico marrón (`armeria_0`, antes). |
| Espadas, cascos, petos, arcos, botas y guantes de diseñador (`designs/*.js`) | Procedural, con texturas pintadas en lienzo | Buenos. Sus metales tenían el mismo problema de entorno. |
| Armaduras por conjuntos (`gear3d.js`) | Procedural | Distinguibles: saco, cuero, hueso, guerrero, antiguo y custodio. Los metales eran planos. |
| `models/weapons.glb` | Pack aportado por el propietario, **licencia sin documentar** | **No se cargaba desde la M6A**, pero se seguía publicando. |
| `models/nature.glb`, `textures/nat_*` | Pack aportado por el propietario, licencia sin documentar | Es entorno: pertenece a la parte 2. Se documenta y no se toca. |

## 2. Hallazgos por apartado del encargo

- **§5–7 Humanos.** Ya son externos y de calidad. Lo que funciona no se rehace: la diferenciación de la C0 y las posturas de sentarse y levantarse de `actorlife.js` se conservan. Mejora aplicada: los metales del equipo (hebillas y remaches) reflejan el entorno.
- **§8–9 Armas.** Proporciones correctas, ya calibradas en la M5A y la 7A. Fallaban el material y el sombreado.
- **§10 Agarre.** La 7A dejó el agarre con IK. En las capturas `arma_*_reposo` y `clase_*` no se ve penetración nueva. No se toca para no romper la 7A.
- **§11 Armaduras.** Los conjuntos se distinguen. Fallaba el metal plano.
- **§13–14 Criaturas.** Hay que rehacer la anatomía: una silueta por familia, apoyo de patas, cráneo y cola.
- **§15 Custodio.** Hay que rehacer los materiales y la silueta, y dar edad y poder.
- **§17 Cámara.** La escena `pasillo` encontró el paso estrecho entre los puestos de la fogata. La cámara de juego encuadra bien. P-M7B-1 se revisa en la regresión.
- **§18 Materiales.** Ningún entorno en ningún material. La piel de la fauna era plana, sin relieve ni contrasombreado.
