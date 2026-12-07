# Recursos de terceros: créditos, licencias e inventario (v18 visual + v19, sonido incluido)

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

## Sonido y música (v19 · Misión 1)

**238 archivos de partida, todos CC0 1.0**, de 74 packs de 46 autores. Se guardan sin cambios en
`audio-cc0/sfx/` y `audio-cc0/musica/` (76 MB, no se publican); `audio-cc0/ORIGEN.tsv`
tiene, por archivo: uso, espejo de GitHub y ruta exacta, página original, título,
autor, licencia y SHA-256. `maze-runner/tools/make-audio.py` regenera el banco del
juego (`maze-runner/audio/`, 308 archivos, 13,3 MB) a partir de esta carpeta; se
comprobó que la regeneración da un manifiesto idéntico.

**Cómo se verificó la licencia.** `opengameart.org`, `kenney.nl`, `freesound.org`,
`sonniss.com` y otros están bloqueados por el proxy del entorno (tabla de abajo),
así que se usaron espejos públicos en GitHub que declaran la licencia de cada
archivo: los repositorios `zuujis-cc0/opengameart-sound-effect(-N)` y
`zuujis-cc0/opengameart-music(-N)` sólo copian entradas de OpenGameArt con
licencia **CC0** («CC0 is the one that applies here»), con autor y página
original en su README/MANIFEST; `Mcamento8/open-game-sfx-index` (`SOURCES.md`
con la página de OpenGameArt y el autor de cada pack CC0) y
`Boyquotes/kenney-*-for-godot` (packs de Kenney, CC0, con su `License.txt`).
Cuando una entrada de OpenGameArt ofrecía varias licencias, se usa la CC0.

**Qué NO se usó.** Nada de Sonniss (el bundle GDC prohíbe redistribuir los
archivos sueltos y además su web está bloqueada), nada de Freesound, Pixabay ni
Archive.org, ninguna banda sonora ni criatura sonora de películas o videojuegos
comerciales (se descartó un archivo que era una resubida de Pixabay y las pistas de
Komiku por dudas de licencia). Las voces de los Grievers y del Pálido son mezclas
propias (capas, cambio de tono, saturación, ecos) hechas con `make-audio.py`.

### Música (14 pistas → estados de la música adaptativa)

| Autor | Obra | Archivos | Espejo | Uso |
|---|---|---|---|---|
| Technodono | [Eerie Title Theme](https://opengameart.org/content/eerie-title-theme) | 1 | `zuujis-cc0/opengameart-music-3` | música: menu |
| ShggothSlave | [Calm fireplace guitar song](https://opengameart.org/content/calm-fireplace-guitar-song) | 1 | `zuujis-cc0/opengameart-music-13` | música: camp |
| congusbongus | [Cathedral in the forest (ambient loop)](https://opengameart.org/content/cathedral-in-the-forest-ambient-loop) | 1 | `zuujis-cc0/opengameart-music-30` | música: explore_day |
| congusbongus | [Abandoned passages (horror ambience loop)](https://opengameart.org/content/abandoned-passages-horror-ambience-loop) | 1 | `zuujis-cc0/opengameart-music-29` | música: explore_myst |
| congusbongus | [A lurking evil (horror ambience)](https://opengameart.org/content/a-lurking-evil-horror-ambience) | 1 | `zuujis-cc0/opengameart-music-28` | música: tension |
| congusbongus | [Lost in a bad place (horror ambience loop)](https://opengameart.org/content/lost-in-a-bad-place-horror-ambience-loop) | 1 | `zuujis-cc0/opengameart-music-37` | música: night |
| congusbongus | [Ancient caverns (horror ambient loop)](https://opengameart.org/content/ancient-caverns-horror-ambient-loop) | 1 | `zuujis-cc0/opengameart-music-29` | música: tunnels |
| epb9000 | [Run! (Short Escape Music)](https://opengameart.org/content/run-short-escape-music) | 1 | `zuujis-cc0/opengameart-music-7` | música: chase |
| Davieplier | [Heavy battle music](https://opengameart.org/content/heavy-battle-music) | 1 | `zuujis-cc0/opengameart-music-64` | música: combat |
| congusbongus | [Victory sting](https://opengameart.org/content/victory-sting) | 1 | `zuujis-cc0/opengameart-music-61` | música: sting_victory |
| Robin Lamb | [Game Over Dark Short Music Clips](https://opengameart.org/content/game-over-dark-short-music-clips) | 1 | `zuujis-cc0/opengameart-music-34` | música: sting_defeat |
| congusbongus | [String and piano horror stings](https://opengameart.org/content/string-and-piano-horror-stings) | 2 | `zuujis-cc0/opengameart-music-42` | música: sting_danger, música: sting_discovery |
| Kresiek The Furry | [Dark Stinger 1](https://opengameart.org/content/dark-stinger-1) | 1 | `zuujis-cc0/opengameart-music-32` | música: sting_night |

### Efectos y ambientes

| Autor | Pack | Archivos | Espejo | Se usa en (id de `make-audio.py`) |
|---|---|---|---|---|
| rubberduck | [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | 32 | `zuujis-cc0/opengameart-sound-effect-10` | cr_breath, cr_bug_1, cr_bug_2, cr_bug_3, cr_bug_4, cr_burble_1, cr_burble_2, cr_grunt_1, cr_grunt_2, cr_grunt_… |
| Kenney (kenney.nl) | [Impact Sounds](https://kenney.nl/assets/impact-sounds) | 31 | `Boyquotes/kenney-impact-sounds-for-godot` | foot_concrete_1, foot_concrete_2, foot_concrete_3, foot_concrete_4, foot_grass_1, foot_grass_2, foot_grass_3, … |
| Kenney (kenney.nl) | [RPG Audio](https://kenney.nl/assets/rpg-audio) | 28 | `Boyquotes/kenney-rpg-audio-for-godot` | belt_1, belt_2, book_close, book_flip_1, book_flip_2, book_open, chop, cloth_1, cloth_2, cloth_3, cloth_4, coi… |
| qubodup | [Fantozzi's Footsteps (Grass/Sand & Stone)](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | 11 | `zuujis-cc0/opengameart-sound-effect-11` | foot_dirt_1, foot_dirt_2, foot_dirt_3, foot_dirt_4, foot_dirt_5, foot_dirt_6, foot_stone_2, foot_stone_3, foot… |
| artisticdude | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | 9 | `Mcamento8/open-game-sfx-index` | armor_light, bottle, chainmail_1, cloth_heavy, swing_1, swing_2, swing_3, unsheathe_1, unsheathe_2 |
| rubberduck | [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | 7 | `zuujis-cc0/opengameart-sound-effect-10` | slime_1, slime_2, water_loop, water_splash_1, water_splash_2, water_splash_3, water_splash_4 |
| BMacZero | [Mechanical Sounds](https://opengameart.org/content/mechanical-sounds) | 7 | `zuujis-cc0/opengameart-sound-effect-9` | mech_1, mech_2, mech_clank, mech_clunk_1, mech_clunk_2, mech_rattle, mech_squeak |
| rubberduck | [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | 6 | `zuujis-cc0/opengameart-sound-effect-10` | hammer_1, hammer_2, keys_1, lock_open, metal_slam, metal_spring |
| StarNinjas | [16 Monster Growls](https://opengameart.org/content/16-monster-growls) | 5 | `zuujis-cc0/opengameart-sound-effect-9` | mon_1, mon_3, mon_5, mon_7, mon_9 |
| Thimras | [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | 4 | `zuujis-cc0/opengameart-sound-effect-8` | foot_metal_1, foot_metal_2, foot_metal_3, foot_metal_4 |
| EmoPreben | [Pain sounds by EmoPreben](https://opengameart.org/content/pain-sounds-by-emopreben) | 4 | `zuujis-cc0/opengameart-sound-effect-9` | pain_1, pain_2, pain_3, pain_4 |
| Ogrebane | [Battle Sound Effects](https://opengameart.org/content/battle-sound-effects) | 4 | `Mcamento8/open-game-sfx-index` | arrow_swish_1, arrow_swish_2, arrow_swish_3, bow_release |
| qubodup | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | 4 | `Mcamento8/open-game-sfx-index` | hit_flesh_1, hit_flesh_2, hit_flesh_3, hit_flesh_4 |
| pauliuw | [Forest bird sounds](https://opengameart.org/content/forest-bird-sounds) | 4 | `zuujis-cc0/opengameart-sound-effect-11` | bird_1, bird_2, bird_3, bird_4 |
| TinyWorlds | [Different steps on wood, stone, leaves, gravel and mud](https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | 3 | `Mcamento8/open-game-sfx-index` | foot_gravel_src, foot_leaves_1, foot_leaves_2 |
| Macro | [Jump Landing](https://opengameart.org/content/jump-landing) | 3 | `zuujis-cc0/opengameart-sound-effect-11` | jump_1, jump_2, jump_3 |
| StarNinjas | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | 3 | `zuujis-cc0/opengameart-sound-effect-9` | clash_1, clash_2, clash_3 |
| qubodup | [Ghost Monster Voice Moaning & Growling](https://opengameart.org/content/ghost-monster-voice-moaning-growling) | 3 | `zuujis-cc0/opengameart-sound-effect-11` | ghost_moan_1, ghost_moan_3, ghost_moan_5 |
| fvcalderan | [Insect Sounds](https://opengameart.org/content/insect-sounds) | 3 | `zuujis-cc0/opengameart-sound-effect-3` | insect_1, insect_2, insect_3 |
| rubberduck | [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | 3 | `zuujis-cc0/opengameart-sound-effect-10` | break_1, fall_1, fall_2 |
| IgnasD | [Jumping man sounds](https://opengameart.org/content/jumping-man-sounds) | 2 | `zuujis-cc0/opengameart-sound-effect-11` | jumpgrunt_1, jumpgrunt_2 |
| StarNinjas | [10 Impact/Shield Blocks](https://opengameart.org/content/10-impactshield-blocks) | 2 | `zuujis-cc0/opengameart-sound-effect-9` | block_1, block_2 |
| Darsycho | [Monster snarls](https://opengameart.org/content/monster-snarls) | 2 | `zuujis-cc0/opengameart-sound-effect-10` | snarl_1, snarl_atk |
| AntumDeluge | [Bear Growls](https://opengameart.org/content/bear-growls) | 2 | `zuujis-cc0/opengameart-sound-effect-9` | bear_1, bear_2 |
| Darsycho | [Big scary troll sounds](https://opengameart.org/content/big-scary-troll-sounds) | 2 | `zuujis-cc0/opengameart-sound-effect-10` | troll_idle, troll_roars |
| AntumDeluge | [Scrapes](https://opengameart.org/content/scrapes) | 2 | `zuujis-cc0/opengameart-sound-effect-10` | scrape_1, scrape_2 |
| Aj_ | [Bird,cricket,frog and mosquito sounds](https://opengameart.org/content/birdcricketfrog-and-mosquito-sounds) | 2 | `zuujis-cc0/opengameart-sound-effect-11` | bird_night, frog |
| bart | [Heartbeat sounds](https://opengameart.org/content/heartbeat-sounds) | 2 | `zuujis-cc0/opengameart-sound-effect-11` | heartbeat_fast, heartbeat_slow |
| pauliuw | [Background voices](https://opengameart.org/content/background-voices) | 2 | `zuujis-cc0/opengameart-sound-effect-11` | bg_growl, bg_moan |
| qubodup | [Jump Landing Sound](https://opengameart.org/content/jump-landing-sound) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | land_1 |
| mikeask | [Breathing Tired](https://opengameart.org/content/breathing-tired) | 1 | `zuujis-cc0/opengameart-sound-effect-10` | breath_tired |
| crueltyinc | [Little Grunts](https://opengameart.org/content/little-grunts) | 1 | `zuujis-cc0/opengameart-sound-effect-4` | grunts_src |
| thebardofblasphemy | [grunts of male death and pain](https://opengameart.org/content/grunts-male-death-and-pain) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | death_grunts_src |
| trazzz123 | [CC0 Deep Monster Roar](https://opengameart.org/content/cc0-deep-monster-roar) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | deep_roar |
| primbal | [horror breathing](https://opengameart.org/content/horror-breathing) | 1 | `zuujis-cc0/opengameart-sound-effect-8` | horror_breath |
| Nocturnal_Vanguard | [Evil Screech 1](https://opengameart.org/content/evil-screech-1) | 1 | `zuujis-cc0/opengameart-sound-effect-8` | evil_screech |
| Darsycho | [Tiny vicious creature](https://opengameart.org/content/tiny-vicious-creature) | 1 | `zuujis-cc0/opengameart-sound-effect-10` | vicious |
| AntumDeluge | [Fire Crackling](https://opengameart.org/content/fire-crackling) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | fire_loop |
| PagDev | [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | fireplace_src |
| Kresiek The Furry | [AMB Morning Sounds (Perfect Loop)](https://opengameart.org/content/amb-morning-sounds-perfect-loop) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | birds_morning_src |
| Wolfgang_ | [Crickets Ambient Noise - loopable](https://opengameart.org/content/crickets-ambient-noise-loopable) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | crickets_loop |
| fvcalderan | [Crow](https://opengameart.org/content/crow) | 1 | `zuujis-cc0/opengameart-sound-effect` | crow_1 |
| CeoxBlackj | [Water Drops](https://opengameart.org/content/water-drops) | 1 | `zuujis-cc0/opengameart-sound-effect-10` | drips_src |
| Some Weirdo | [windy ambient noise](https://opengameart.org/content/windy-ambient-noise) | 1 | `zuujis-cc0/opengameart-sound-effect-3` | wind_amb_src |
| SketchMan3 | [wind whoosh loop](https://opengameart.org/content/wind-whoosh-loop) | 1 | `zuujis-cc0/opengameart-sound-effect-10` | wind_whoosh_loop |
| JaggedStone | [Loopable Dungeon Ambience](https://opengameart.org/content/loopable-dungeon-ambience) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | dungeon_amb_src |
| Ylmir | [Rain (loopable)](https://opengameart.org/content/rain-loopable) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | rain_loop |
| WuxiaScrub | [Rain + Long Thunder](https://opengameart.org/content/rain-long-thunder) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | rain_thunder_src |
| StarNinjas | [Cave In](https://opengameart.org/content/cave-in) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | cave_in |
| cinameng | [rumble fx](https://opengameart.org/content/rumble-fx) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | rumble_src |
| mieki256 | [Earthquake and Open sesame](https://opengameart.org/content/earthquake-and-open-sesame) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | quake_src |
| bonebrah | [Stone Door](https://opengameart.org/content/stone-door) | 1 | `zuujis-cc0/opengameart-sound-effect-8` | stone_door |
| omegagreg | [stone_rock_or_wood_moved_no_tick](https://opengameart.org/content/stonerockorwoodmovednotick) | 1 | `zuujis-cc0/opengameart-sound-effect-8` | stone_move |
| bart | [Chain winch sounds](https://opengameart.org/content/chain-winch-sounds) | 1 | `zuujis-cc0/opengameart-sound-effect-11` | winch_src |
| themightyglider | [Iron Door](https://opengameart.org/content/iron-door) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | iron_door |
| AntumDeluge | [Tree Creaking](https://opengameart.org/content/tree-creaking) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | tree_creak |
| themightyglider | [Hammer on Anvil](https://opengameart.org/content/hammer-on-anvil) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | anvil |
| VishwaJai | [Blacksmith's Hammer](https://opengameart.org/content/blacksmiths-hammer) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | smith_hammer |
| fvcalderan | [Woodcutting](https://opengameart.org/content/woodcutting) | 1 | `zuujis-cc0/opengameart-sound-effect-3` | woodcut |
| AntumDeluge | [Camel Groan](https://opengameart.org/content/camel-groan) | 1 | `zuujis-cc0/opengameart-sound-effect-9` | camel |
| pyranostudios | [Air whoosh](https://opengameart.org/content/air-whoosh) | 1 | `zuujis-cc0/opengameart-sound-effect-3` | whoosh_src |

**Cambios** (todos en `make-audio.py`, reproducibles): recorte en tomas por
silencios, normalización de nivel (RMS/pico, `loudnorm` −19 LUFS música y −17
golpes musicales), filtros paso alto/bajo, cambio de tono (varispeed o
`rubberband`), mezclas por capas para las criaturas, bucles con fundido cruzado
y relleno, y codificación MP3 (64 kbps mono efectos/ambientes, 80–96 kbps estéreo música).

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
| `sonniss.com` | Bundle GDC de Sonniss (no se habría podido redistribuir suelto de todos modos: no se usó) |
| `freesound.org`, `pixabay.com`, `archive.org` | Efectos y música (se usaron los espejos CC0 de GitHub) |
| `opengameart.org` (sonido) | Páginas originales de los packs de sonido; se usaron los espejos `zuujis-cc0` y `Mcamento8` |
| `poly.pizza` | Modelos CC0/CC BY |
| `sketchfab.com` | Modelos descargables CC |
| `polyhaven.com` (web) | Sólo la web; la API `api.polyhaven.com` y `dl.polyhaven.org` sí funcionaron |
| `ambientcg.com/get` | Descarga de texturas (la API de listados sí respondía) |
| `cdn.jsdelivr.net`, `codeload.github.com` | Copias por CDN / zips de ramas (se clonó con git en su lugar) |
