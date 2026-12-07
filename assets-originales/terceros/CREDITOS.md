# Recursos de terceros: créditos, licencias e inventario (v18 visual + v19)

Todo lo que se incorporó al juego en la v18 y la v19 es **CC0** (1.0) (dominio público:
se puede usar, modificar y vender sin pedir permiso ni citar). Aun así se
conservan los créditos, la licencia original de cada pack, los archivos de
partida tal como se descargaron y su SHA-256 (`SHA256SUMS.txt`), y se
documenta qué se ha cambiado. Coste: 0 €. Ningún recurso es de pago ni de
una versión «Source/Premium»: sólo las versiones gratuitas «Standard».

Esta carpeta no se publica (Vercel usa `rootDirectory: maze-runner` y el APK
sólo copia `maze-runner/`).

## Inventario

| Carpeta | Autor · Pack | Licencia (archivo) | De dónde se obtuvo | Qué usa el juego |
|---|---|---|---|---|
| `quaternius-universal-base-characters/` | Quaternius · Universal Base Characters (Standard) | CC0 1.0 (`License_Standard.txt`) | Copia sin cambios de `Universal-Base-Characters-Standard.zip` (SHA-256 `fdbf1804…f40`) en https://github.com/WaviestSun/atelier-packs/releases/tag/packs-2 — original en https://quaternius.com/packs/universalbasecharacters.html | Cuerpos hombre/mujer con esqueleto de 65 huesos, pelo y cejas → `models/actor_m.glb`, `models/actor_f.glb` |
| `quaternius-modular-character-outfits-fantasy/` | Quaternius · Modular Character Outfits – Fantasy (Standard) | CC0 1.0 (`License_Standard.txt`) | https://github.com/agentkaerf/FreeModels (commit `db3df04`) — original en https://quaternius.com | Ropa de explorador (Ranger) y de aldeano (Peasant), botas y brazales → `actor_*.glb` |
| `quaternius-universal-animation-library/` | Quaternius · Universal Animation Library (Standard) | CC0 1.0 (`License.txt`) | `UAL1_Standard.glb` de https://github.com/WaviestSun/atelier-packs/releases/tag/characters-1 (SHA-256 coincide con el publicado allí) | Andar, trotar, correr, agacharse, rodar, golpes, muerte… → `models/anims.glb` |
| `quaternius-universal-animation-library-2/` | Quaternius · Universal Animation Library 2 (Standard) | CC0 1.0 (`License.txt`) | https://github.com/agentkaerf/FreeModels (commit `db3df04`) | Ataques con espada, recuperaciones, gancho, sentado, trabajos (talar, cosechar, arreglar) → `anims.glb` |
| `quaternius-stylized-nature-megakit/` | Quaternius · Stylized Nature MegaKit (Standard) | CC0 1.0 (`License_Standard.txt`) | https://github.com/agentkaerf/FreeModels (commit `db3df04`) | 12 piezas: helechos, plantas, hierbas, trébol, rocas, guijarros y setas al pie de los muros → `models/foliage.glb` |
| `quaternius-ultimate-animated-animals/` | Quaternius · Ultimate Animated Animals (jul. 2021) | CC0 1.0 (`License.txt`) | https://github.com/agentkaerf/FreeModels (commit `db3df04`) | Vaca y burro con 7 animaciones cada uno → `models/animals.glb` |
| `cdmir-forest-monster/` | Čestmír Dammer (CDmir) · «Forest Monster» (www.kelgar.org; texturas derivadas de las de Rick Hoppmann) | CC0 (`Licenses.txt`, también dentro del 7z) | Copia sin cambios de `files/opengameart/forest-monster/forest-monster_0.7z` (SHA-256 `3378edfe…696a5e`) en https://github.com/oosawak/cc0-monsters (commit `2e7d717`), que verifica la CC0 en la página de OpenGameArt — original en OpenGameArt («CC0 - 3D Animals / Creatures») | El **Pálido** (v19), criatura con esqueleto y 5 animaciones del autor → `models/palido.glb` |
| `polyhaven-rusty-metal-02/` | Rob Tuytel · Poly Haven «Rusty Metal 02» | CC0 1.0 (`LICENCIA.txt`, https://polyhaven.com/license) | API oficial `api.polyhaven.com` → `dl.polyhaven.org` (1k JPG) | Patas y placas oxidadas de los Grievers → `textures/metal_rust_{diff,nor,rough}.jpg` |

## Modificaciones (todas reproducibles con los scripts de `maze-runner/tools/`)

- **`make-actors.py`** (Blender 5 por Python, `bpy`): importa cuerpo +
  conjuntos de ropa + peinados, los une en **un solo esqueleto**, quita
  partes ocultas por la ropa, simplifica mallas densas (manos, cabeza, pelo:
  ver `DECIMATE`), reduce texturas a 1024 px y exporta GLB con
  compresión meshopt. Salida: `actor_m.glb` (1,2 MB) y `actor_f.glb` (1,2 MB).
- **`make-anims.mjs`** (glTF-Transform): toma 41 de las ~90 animaciones de
  UAL1 + UAL2, las renombra, quita mallas y texturas, y las cuantiza
  (gltfpack). Salida: `anims.glb` (0,7 MB).
- **`make-foliage.mjs`** (glTF-Transform + meshoptimizer): junta 12 piezas
  del MegaKit, simplifica, comprime y redimensiona el atlas. Salida:
  `foliage.glb` (0,2 MB). En el juego las hojas que no son verdes del atlas
  se tiñen de verde apagado en el sombreador (los muros de la película no
  tienen flores de colores).
- **`make-animals.mjs`** (glTF-Transform + gltfpack): vaca y burro, sólo 7
  animaciones cada uno, comprimidos. Salida: `animals.glb` (0,3 MB). En el
  juego se baja la saturación (×0,72) y el brillo (×0,9) del color plano.
- **`make-palido.py`** (Blender 5 por Python, `bpy` + Pillow/NumPy):
  abre el `.blend` original y quita la copa de árbol que el monstruo lleva a
  la espalda (malla «Tree» y sus 3 huesos), las formas de control del rig,
  cámara y luces. Alisa la joroba de «rocas» (suavizado laplaciano de los
  vértices de espalda, cuello y cabeza) y alarga manos y dedos (garras).
  Piel nueva: gris pálida, a partir de la luminancia de la textura original
  por su oclusión ambiental, sin musgo, con pliegues rosados y garras de
  hueso oscuro; el mapa normal original se suaviza un 45 %. Texturas a
  1024 px en WebP, sólo los huesos que deforman, 5 acciones (Idle, Walk,
  Attack, Melee_Hold, Dying) y compresión meshopt. Salida: `palido.glb`
  (0,5 MB). En el juego se apaga el color base (×0,52/0,46/0,42) para que
  no se queme al sol.
  Se eligió porque el modelo que pidió el dueño del proyecto (el «Creep
  Horror Creature» de la Unity Asset Store, que circula como
  `CreepCreature`) **no tiene una licencia verificable** en las copias
  encontradas: no se usó nada de él. El Pálido es un modelo distinto, CC0,
  adaptado para parecerse en espíritu (encorvado, gris, brazos largos,
  garras).
- **Rusty Metal 02**: redimensionado de 1k a 512 px (sharp). El mapa
  normal es el de OpenGL que da Poly Haven.

SHA-256 de lo que se publica:

```
b18607bf4bf050b5605f43cda33989238d1dc865ef4734a5b339d409d73ec10f  models/actor_m.glb
c4acc501e5d3e9d4d90e8c28a10db9e50737e46f3d443670eb6694a1701eade3  models/actor_f.glb
955456f11fcef1b7b7d43f92e5b0f0ae4fdd99418d9e2a319b8a240ab1b94d68  models/anims.glb
aa5f3b6881c22e09c174bb3ce09caba1e2cc682ec05e279e76d8bb426d81a7ad  models/foliage.glb
c8dd571c6d37c3e70ab07a0b1b3abbf2e3cedf87c9e3fb713e2df04933af9bd4  models/animals.glb
5b89119f400a9d56068655b56ec254a3e4f9db22d05fb3ad79544826cc71dcaa  models/palido.glb
5f991e6a24781f2ad4bed05ce476bb5a6c18ec861afde1a91dfd147bc02a5580  textures/metal_rust_diff.jpg
17ee6209427a21e2cd990916caf7cbf3edd863a735ed0da0cc42d0f0d6bc0d2b  textures/metal_rust_nor.jpg
22b0e2ea7d2427301a04b5d54ccf0e3409bb0fd8e5d23dd9d914e13cb91a8e52  textures/metal_rust_rough.jpg
```

## Recursos que NO se usaron

- **Modelos de vinish (CC BY 4.0)**: no se pudieron descargar (ver abajo), así
  que no hay nada suyo en el juego y no hace falta atribución. Si se añaden más
  adelante, hay que citar: autor, título, enlace a CC BY 4.0 e indicar cambios.
- **«Creep Horror Creature» / `CreepCreature`** (Unity Asset Store): sin
  licencia verificable en las copias de GitHub encontradas (y otro proyecto
  lo retiró por eso mismo). Descartado; en su lugar, el Pálido (arriba).
- Descargados para evaluar pero **no incorporados**: KayKit Adventurers
  (CC0, estilo demasiado «chibi» para la película), el resto de cc0-monsters, Kenney
  Nature Kit (CC0; sustituido por el MegaKit de Quaternius, más detallado),
  free-game-animations y descent-3d-assets.

## Fuentes bloqueadas por la red del entorno (documentadas tal cual)

Respondieron con error del proxy o sin conexión; no se descargó nada de ellas:

| Host | Para qué se intentó |
|---|---|
| `kenney.nl`, `www.kenney.nl` | Packs de Kenney (se usó la copia en GitHub para evaluarlos) |
| `vinish.dev`, `vinish-models.pages.dev` | Modelos CC BY 4.0 indicados por el dueño del proyecto |
| `quaternius.com` | Página oficial de los packs (se usaron copias íntegras en GitHub con su licencia) |
| `opengameart.org` | Criaturas y texturas |
| `poly.pizza` | Modelos CC0/CC BY |
| `sketchfab.com` | Modelos descargables CC |
| `polyhaven.com` (web) | Sólo la web; la API `api.polyhaven.com` y `dl.polyhaven.org` sí funcionaron |
| `ambientcg.com/get` | Descarga de texturas (la API de listados sí respondía) |
| `cdn.jsdelivr.net`, `codeload.github.com` | Copias por CDN / zips de ramas (se clonó con git en su lugar) |
