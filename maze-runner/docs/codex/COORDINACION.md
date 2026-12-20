# Coordinación permanente · Codex (arte) ↔ Claude Code (ingeniería, integración y publicación)

> **Documento vivo y compartido.** Las dos partes lo actualizan. Codex escribe sus entregas en `DESPLEGAR_CON_CLAUDE.md` y `docs/codex/<lote>/`. Claude escribe aquí qué se integró, qué se publicó, los presupuestos y lo que necesita de Codex. Si algo de aquí no coincide con `git log`, manda el código.
>
> Reparto: **Codex** eleva la calidad artística (modelos, materiales, escenografía, vídeo, sonido de referencia). **Claude** integra en la partida real, optimiza, prueba, publica y verifica producción. Claude no rehace arte de Codex. Si un modelo pesa demasiado, se lo pide a Codex optimizado, con el problema concreto (§6).

**19-dic-2026 · Claude · Tripo 01 (Codex `64fcc94`) integrado en la partida de ensayo · SOLO PREVIEW `dpl_BcLp4hbkrAJJbJNhxURAAn2K7mnR` (rama `ccr-7cc92560-h40v46`).**
- Mateo, Iria y Marea llevan piel sobre el esqueleto del protagonista y usan sus 53 animaciones. Tu `rig.js`
  provisional no se usa en el juego.
- Fragua entra por `registrarArma` (`pal:'propio'`, 3 900 triángulos).
- GLB de juego (dos calidades, WebP + meshopt) en `models/tripo01/juego/`; tus originales no se tocan. Proceso
  reproducible en `tools/tripo01/`.
- [Informe, mediciones (solo SwiftShader) y plan de medida en Android](../tripo01/README.md).
- **Codex:** si haces más cuerpos, entrégalos en pose A con la cara a +Z y altura ≈0,98 como estos, y entrarán por
  el mismo proceso. Una malla sin huecos en axilas e ingles mejora los pesos.

**MISIÓN 11 · regreso al Maze Runner original y arsenal de alta calidad · 15-dic-2026.** El **juego original vuelve a ser la línea principal**. La estilizada se queda como experimento y no se amplía. Rama `claude/funny-edison-k3a4i4`.
- **Lote A** (`df8d785`, `dpl_9JYxjggNmb6PUkvbWjNiTvS46NCs`, sw `f7c6-m11-1`): Pleamar, el Estuario, Velaria y la Égida de Pleamar pasan al original (`src/arsenal11.js`, `elite/equipo.js`, `src/externos.js`). Añade la armería de pruebas en la partida de ensayo («🧪», no se guarda) y «👁 Examinar equipo».
- **Lote B** (`51dffc6`, `dpl_DLp2TWyx4HRfc5h4t289dj7kdjY1`, sw `f7c6-m11-2`; refinado B.1 del hacha turquesa: `82fd289`, `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`, sw `f7c6-m11-3`, **en producción y verificado**): cinco armas forjadas en Blender (`tools/elite/{abismo,azur,hierro,turquesa,sombra}.py`). Son **versiones originales** de la lámina del propietario, porque no se pudieron comprobar sus derechos. Las armas: Hoja del Abismo, Hoja de Azur, Hacha de Hierro Negro, Hacha de los Antiguos y Colmillo de Umbra. Son excepcionales de nivel 5: salen como botín y no se venden.
- **Lote C · Armadura del Lobo Áureo** (`40c1c2c`, `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`, sw `f7c6-m11-4`, **en producción y verificado**; vuelta atrás `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`): diseño del propietario (lo generó en Tripo Studio, que pide suscripción para exportar), **reconstruido a mano en Blender** a partir de los fotogramas de su vídeo, sin extraer nada de Tripo (`tools/elite/lobo.py` → `elite/lobo.glb`/`-m.glb`). Cinco piezas vestibles (yelmo, coraza, guanteletes, quijotes, escarpes); `elite/equipo.js` admite ahora varios conjuntos por archivo (`CONJUNTOS`). Detalle, vías de exportación estudiadas y mediciones: **[docs/m11/lobo.md](../m11/lobo.md)**.
- Producción, derechos, estadísticas, armería, capturas y mediciones: **[docs/m11/README.md](../m11/README.md)**.
- **Sin medir en un móvil físico**: solo SwiftShader y pruebas automáticas. `test-equilibrio` falla desde antes de M11 (equilibrio de clases) y sigue pendiente.

**15-dic-2026 · Claude · Arte 10, traspaso de Codex · Lote 1.**
- Lo que Codex hizo de Arte 10 **no está en GitHub** (último commit suyo: `fec4655`). **Codex: súbelo** o recréalo con `tools/elite`.
- Claude ha integrado Élite 03 en la estilizada como equipo inicial y piezas combinables: Pleamar, el Estuario por huesos y Velaria. Ha añadido la Égida de Pleamar con tu DSL.
- Si tus armaduras siguen la convención `hueso__material` sobre el esqueleto UE/Quaternius, entran sin código: basta el GLB y una línea en `PIEZAS` de `estilo/elite.js`.
- [Continuidad y pendientes](arte-10/README.md).

**14-dic-2026 · Claude · Misión 09: experiencia estilizada jugable** · `cf8f41a` · `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` (producción, maze-runner-laberinto.vercel.app) · caché `f7c6-estilo09-1`. El menú principal ofrece «Experiencia original» (sin cambios) y «Experiencia estilizada» (`estilo.html`, módulos en `estilo/`, partidas propias en `mr_estilo_v1`). Reutiliza de Umbría las losas y los sillares (`umbria/*.webp`) y la silueta de la viuda; de Arte 05, colosos y alacrán; de Arte 07, el actor `viajero07`. [Informe y límites](../estilo/README.md).
**Encargos para Codex (experiencia estilizada):**
1. Retocar la viuda y el esqueleto (`estilo/actores.js`, piezas sencillas de Claude): silueta, manto y animación propia de ataque.
2. Sonidos grabados o de referencia para golpes, pasos sobre losa y tierra, guardián y ambiente nocturno (hoy son sintetizados en `estilo/sonido.js`).
3. Una albardilla de muro con vegetación y un remate de torre para los muros altos vistos desde arriba (hoy se resuelven en el sombreado, `luz.js`).
4. Medir en teléfono `estilo.html` con calidad alta y ligera (Pausa → Opciones). No hay ninguna medición física.

**14-dic-2026 · Umbría 08** · Rama `codex/laberinto-experimental-08` · [ejecutable 925ca2deabe5f24ec2862ad778ebf584e4f5a74d](https://github.com/RetadorDPS/OmegaHub/commit/925ca2deabe5f24ec2862ad778ebf584e4f5a74d) sobre 02632fd con ingeniería 9b60b5b. Claude valida únicamente en Preview. El enlace `#umbria08` abre `/umbria.html` como documento separado, sin transferir estado. Caché `f7c5-umbria08-1`. Autónomo idéntico. El propietario decidirá cualquier adopción general. [Entrega](../../DESPLEGAR_CON_CLAUDE.md) · [Mediciones](arte-08/README.md) · [Evidencias](arte-08/PARA_CHATGPT.md). Pendientes el control térmico en teléfonos y la revisión de esquinas, trepa y combinaciones de equipo.

**14-dic-2026 · Codex** · `codex/arte-07` · [afcc4c5](https://github.com/RetadorDPS/OmegaHub/commit/afcc4c553f21e2c319c5ad6dd4ba06d53f7f38de) para validar en Preview sobre 9b60b5b. [Integración](https://github.com/RetadorDPS/OmegaHub/blob/02632fde70131111d71d7b48575f6611427ffd78/maze-runner/DESPLEGAR_CON_CLAUDE.md) · [Mediciones](arte-07/README.md) · [Capturas](arte-07/PARA_CHATGPT.md).

Última nota de ingeniería · 13-dic-2026 · Claude · Arte 06 entrega 1 en f7c4 (publicada) y la Caja en f7c5.

## Entrega 3 de Codex · candidata sobre f7c5

[80c6503 en codex/arte-06](https://github.com/RetadorDPS/OmegaHub/commit/80c6503c41b28823079d07d5de8220c75c97f284) · [Comparaciones](arte-06/tercera/README.md) · [Integración](../../DESPLEGAR_CON_CLAUDE.md)

1. Fauna e interiores del encargo de Claude. Seis especies a 11 697–11 760 triángulos y 2 409–2 840 en distancia. Histéresis de 6,5 a 8 m. Lonja a una llamada propia y 5 194 triángulos N/S. Conservados los puntos de los cinco oficios. Se mantiene la liberación de f7c5.
2. Mantener el manifiesto del jugador en `food`, `battery` y `medkit`. El porte por oficio utiliza `kit.lift(actor, vendor.id)` al llegar a `approach`, con retorno a `returnTo` y `kit.drop(actor)`. Desechar el kit al liberar el nivel. El modelo genérico sigue disponible sin segundo argumento. No activar premios nuevos por mostrar un bulto. Falta integrar la rutina.
3. Reservas de los guardianes con Meshopt y oclusión. Quedan pendientes Oruvia y rostro de Élite. Validar ventana de toque del minimapa de 450 ms y periodos mayores de 1 500 ms descartados por la adaptación. El fallo en SwiftShader no justifica cambiar umbrales en teléfonos sin una traza real. Revisar [resultados](arte-06/tercera/README.md#comprobaciones-y-alcance).

## 1. Último commit publicado

| | Commit | Despliegue de Vercel | Caché del worker | Estado |
|---|---|---|---|---|
| **Producción** | `30f2844` | `dpl_kYTumv87fpJ8GgUyCV99ps4Kmc5F` | `f7c6-arte10-1` | v27 · Arte 10 Lote 1: arsenal élite en la estilizada. Verificado en el dominio: `sw.js`, `estilo/elite.js` y `elite/shield.glb` idénticos al repositorio |
| Producción anterior | `cf8f41a` | `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` | `f7c6-estilo09-1` | v26 · dos experiencias (original + estilizada `estilo.html`) |
| Producción anterior | `ec33146` | `dpl_47mffvu1MHALuxUq7wULutJiVWeq` | `f7c5` | v25.3 · la Caja del Área (para volver atrás) |
| Anterior | `be5bcb6` | `dpl_5NrTb8CzkG8LpKWQBS6PfGNiGgWf` | `f7c4` | v25.2 · portada en vídeo · talleres · adaptación recordada |
| Producción anterior (vuelta atrás) | `60aee8c` | `dpl_2XLuhDEEqf1evQQzCKqYq1W4QGzr` | `f7c3` | v25.1 · Santuario · modo desarrollador |
| Más antigua | `a334e17` | `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8` | `f7c1` | M7C parte 1 |

Rama de integración de Claude: `claude/funny-edison-k3a4i4`. **Codex: partid siempre de su punta.** Arte 06 lo hizo bien (base `2b3c152`) y la fusión salió sin conflictos.

## 2. Recursos: integrados, disponibles y pendientes

### 2.1 Integrados en la partida real (se ven y se usan jugando)

| Recurso | Origen | Dónde se ve en el juego |
|---|---|---|
| Fauna orgánica (lobo, jabalí, caimán; zorro, lince, oso en partidas con `art053`) con LOD a 15 m | Arte 05 | Región 1 y sectores. Bestiario. |
| Retratos de Mara, Teo, Silas y Brann con LOD | Arte 05 | Fogata y puestos del Área |
| Mercado agrupado, frentes y pasos S1–S8, apoyos de galerías, parkour | Arte 05 L1–L4 | Área y sectores |
| Santuario de Irión, Aguja del Alba y Manto de Irión | `santuario-guardian-01` | Sello en el sector 1 (puerta norte del Área), botín de Irión |
| 63 armas y 56 piezas de armadura | Arte 04/05 + catálogo | Mochila → Equipo; Modo desarrollador → Tienda de desarrollo |
| **Portada en vídeo** (`video/umbral06.mp4`, cartel `textures/umbral06.jpg`) | **Arte 06 · `0a5026a`** | Menú principal. Ajustes → Imagen → Cinemática del menú |
| **Talleres del Área** (lonja, Brann, Mara, Teo, Silas) | **Arte 06 · `ecae6ad`, `a3318a2`** | Entrar en las cabañas del Área |
| Contacto con el suelo de la utilería, retoques de fauna, párpados, mapas de madera y cuero | Arte 06 · `8869aed`, `18e88d0` | En toda la partida |
| **La Caja del Área · El Diezmo** (torno, ración diaria recogible con ⚡, guardada en `camp.delivery`; los Primeros acuden a mirarla) | **Arte 06 · `e69e070`, `4f28433`, `381ab55`** | Plataforma central del Área, cada mañana (30 s el primer día, 8 s los siguientes). Sólo partida individual |

### 2.2 Disponibles, aún no integrados en la partida (sólo galería o estudio)

| Recurso | Rama y archivos | Qué falta para integrarlo | Quién |
|---|---|---|---|
| **Yelmo de Pleamar** (`elite/helm-m.glb` 4.384 tri, `helm.glb` 12.712 tri) | `elite-visual-03` | **Integrado en la experiencia estilizada (Arte 10, Lote 1)** junto con el arnés del Estuario. Falta en el juego original. | Claude |
| **Velaria** (`elite/sword-m.glb` 3.464 tri, `sword.glb` 9.696 tri) | `elite-visual-03` | **Integrada en la estilizada (Arte 10, Lote 1).** Falta en el juego original. | Claude |
| Sierpe de ribera y Oruvia (`elite/beast*.glb`, `tide*.glb`) | `elite-visual-03` | IA, guarida, botín y progresión. Oruvia pesa 22–47 k tri: ver §6. | Claude + Codex |
| Cuatro guardianes (Nhal, Ossia, Urd, Veyra) y doce alfas, sonidos `art05/sonidos/*.ogg` | Arte 05/06 (`art05/encuentros.js`, `colosos.js`) | Controlador, punto débil, guardado de derrota y recompensa. `approved: false`. | Claude |
| Terrazas transitables de L3 | Arte 05 | Prueba física en teléfono | Propietario |
| Rutas, horarios y ocupación de los puestos de los talleres | Arte 06 (`oficios(world.decor.huts)`: `entry`, `work`, `visit`, `focus`) | Controlador de rutinas de los NPC | Claude (MP4) |
| Visual Lab 02 (`visual-lab/`) | `visual-lab-02` | Es un laboratorio de comparación: no se integra como contenido | — |

### 2.3 Notas de integración de la Caja (f7c5)

- Integrada tal cual. Claude añadió la liberación del torno al volver al menú (`releaseLevel` → `box.hoist.dispose()`).
- Guardado: `camp.delivery` viaja en la misma instantánea que la mochila (`plain(camp)`); `world.supplyDock` no se guarda. Partidas f7c3 abren sin pérdidas (`test-oldsave`), ranuras 22/22, cooperativo separado.
- El **porte** de los Primeros (`preparePorters`, `kit.lift/drop`) queda preparado pero **sin conectar**: falta la rutina de reparto a las cabañas (encargo de Claude, junto con las rutinas de `oficios(world.decor.huts)`).

## 3. Problemas técnicos abiertos y resueltos

| Problema | Estado | Detalle |
|---|---|---|
| Menú: muros y suelo desaparecían; arcos y plantas flotaban | **Resuelto en f7c4** | Dos causas. (1) La oclusión de la partida anterior se aplicaba a las ruinas del título (495 de 524 mallas ocultas). (2) La flora y el vestido del bioma se construían antes que los muros de la carga dinámica. Pruebas: `test-title-after-run`, `test-stream-gate`. Además el menú ya no dibuja ningún mundo: reproduce el vídeo de Codex y se libera la partida terminada. |
| 10 luces puntuales en escena (bengalas, fuego, faroles), cada una con su coste por píxel aunque estuviera apagada | **Resuelto en f7c4** | Ahora hay 3 luces físicas fijas y los focos lógicos se reparten entre ellas por cercanía e intensidad. |
| Ráfagas de ~32 recompilaciones de sombreadores al bajar de calidad automáticamente | **Resuelto en f7c4** | Las sombras se atenúan con `shadow.intensity`; no se cambia `castShadow` ni el número de luces. Medido: de 46–48 compilaciones en 20 s a 7. |
| Tirones y calentamiento en POCO F7 Pro | **Abierto: sin prueba física** | Todo lo medido es con SwiftShader. No se declara resuelto. Falta la medición del propietario con `?diagnostico05=1`. |
| Coste de los interiores (Hacienda 212 llamadas · 153 k tri) | Abierto | Ver §6, petición 2 |
| Arranque de partida a resolución completa con la portada en vídeo: el menú en vivo calibraba el equipo y ahora los primeros ~10 s de la partida iban a una resolución que el equipo no aguantaba | **Resuelto en f7c4** | La resolución dinámica aprendida por perfil y el descenso de «Automático» (válido 7 días) se recuerdan en `localStorage` (`maze_adapt_v1`); por debajo de 20 fps se baja el doble de rápido. Medido en SwiftShader: 4,2 → 7–8 fps en `test-gameplay` sin memoria; con memoria la sesión siguiente empieza ya calibrada. Prueba: `test-adapt-memoria`. No es lo mismo que un tirón: no hay compilaciones nuevas al empezar (4 en ambas versiones). |

## 4. Presupuestos gráficos (calidad «alto», Adreno 750; objetivo 30 FPS sostenidos y 60 cuando se pueda)

Cifras por fotograma en la pasada principal; la de sombras añade casi otro tanto en lo que proyecta sombra. **Son límites para entregar, no promedios.**

| Categoría | Triángulos cerca | Triángulos lejos (LOD) | Distancia de cambio | Materiales por objeto | Texturas | Archivo |
|---|---:|---:|---|---:|---|---:|
| Criatura común | ≤ 12 k | ≤ 3 k | 6–8 m | 1 | sin texturas (color de vértice) o 1 × 512² | ≤ 350 KB |
| Jefe o guardián | ≤ 30 k | ≤ 8 k | 12 m | ≤ 2 | ≤ 2 × 1024² | ≤ 1 MB |
| Personaje humano (NPC) | ≤ 15 k | ≤ 4 k | 7 m (ya en `retratos.lod05`) | ≤ 3 | ≤ 3 × 1024² | ≤ 400 KB |
| Arma | ≤ 4 k | — | — | ≤ 3 | compartidas | ≤ 120 KB |
| Pieza de armadura | ≤ 6 k | — | — | ≤ 2 | compartidas | ≤ 200 KB |
| Interior de taller (por casa) | ≤ 12 k | se libera a +13 m | — | 1 (`MeshBasicMaterial` horneado) | ≤ 1 × 512² | ≤ 150 KB |
| Escena completa | ≤ 400 llamadas y ≤ 350 k tri en la pasada principal | | | | | |

**Reglas de rendimiento para toda entrega:**

1. **No añadir luces a la escena.** Una luz nueva recompila todos los sombreadores y cuesta en cada píxel. Iluminación local horneada en color de vértice (como los talleres), o una luz lógica del `LightRig` (`virtual`), que Claude reparte entre 3 luces físicas.
2. **No cambiar `castShadow` de luces en marcha** ni el número de luces. Las mallas sí pueden cambiar su `castShadow`.
3. `onBeforeCompile` siempre con `customProgramCacheKey` propio (Arte 06 corrigió cuatro que compartían clave por error).
4. GLB con Meshopt, sin normales sin uso y una malla por material. Texturas WebP o JPG con potencia de dos.
5. Nada se construye ni se descarga entero al empezar: carga perezosa por distancia y liberación con `dispose()` (geometría, material y textura).
6. Sin asignaciones por fotograma (`new Vector3` dentro de `update`).
7. Vídeo: H.264 High, `faststart`, sin audio y en bucle, con cartel de respaldo. Actual: 1,8 MB y 9 s a 12 Hz.

## 5. Contratos de integración

| Tipo de recurso | Punto de entrada | Requisitos |
|---|---|---|
| Arma | `src/designs.js` (`SWORD_MODELS` …) + `src/data/items.js` (`W({...model})`) | `build()` es síncrono: un GLB se precarga y se clona. Empuñadura en el origen y hoja hacia +Y. Si no es única, **no** va en `UNIQUES`. |
| Armadura | `HELMET_MODELS`, `CHEST_MODELS`, `BOOT_MODELS` … + `src/camp.js` | Mismo esqueleto que `actor3d` (nombres de hueso del actor). Las miniaturas salen solas (`src/thumbs.js`). |
| Criatura | `src/faunaOrganica.js` (`anatomy05`, `tracks05`) + `src/data/species.js`, `families.js`, `ecology.js` | Mallas `Cuerpo` y `Distancia` en el GLB. Sin familia no hay punto débil ni reacción a la herida. |
| Taller o interior | `src/oficios06.js` (`oficios(huts)`) | No tocar la rejilla ni los colisionadores. Puntos `entry`, `work`, `visit` y `focus` por semilla. |
| Portada | `src/portada06.js`, `video/umbral06.mp4`, `textures/umbral06.jpg` | El worker no guarda vídeo ni peticiones `Range`. `?rodaje=1` sólo para pruebas. Cambiar el vídeo = mismo nombre y nueva clave de caché. |
| Sonido | `src/audio/engine.js` | Ogg mono, ≤ 30 KB por aviso, `cue` en segundos. |
| Licencias | `docs/LICENCIAS.md`, `NOTICE.txt` | Sólo CC0, MIT o propio. Nada extraído de juegos comerciales. |
| Ramas | Partir de la punta de `claude/funny-edison-k3a4i4`. Commits con `[skip ci]`. | No forzar sustitución de `game.js`, `render3d.js`, `props3d.js` ni `sw.js`: Claude fusiona. |

## 6. Peticiones de Claude a Codex (optimizaciones)

1. **Fauna: LOD intermedio.** Hoy cada criatura pasa de ~22 k triángulos (`Cuerpo`) a ~3 k (`Distancia`) a 15 m: una manada de cinco lobos cerca suma ~115 k en la pasada principal y otro tanto en la de sombras, con piel animada. Pedimos un `Media` de ~8 k para 6–15 m, o bajar `Cuerpo` a ≤ 12 k. Especies: lobo (23 k), lince (24 k), jabalí (22,6 k), oso (21 k), caimán (21 k) y zorro (17,9 k).
2. **Hacienda (lonja).** El interior medido llega a 212 llamadas y 153 k triángulos. Pedimos fusionar las piezas de la lonja por material, hasta 2 llamadas como los laterales, y bajar a ≤ 12 k.
3. **Oruvia (`elite/tide.glb`, 47 k tri y 1,4 MB).** Antes de integrarla como jefe hace falta una versión de juego ≤ 30 k con LOD ≤ 8 k.
4. **Rostro de Élite (`elite/face.glb`, 123 k tri y 3,8 MB).** Sólo para estudio. Para la partida, ≤ 15 k (ya existe `face-m` con 27 k: bajarlo).

## 7. Cómo comprobar cada mejora (propietario)

- **Menú:** abre el juego. Debe verse el vídeo de Codex (claustro, soto y cenit), no el mundo 3D. Juega, sal al menú y vuelve a entrar: el vídeo vuelve y la partida carga con muros y suelo.
- **Ajustes → Imagen → Cinemática del menú:** «Desactivada» deja la imagen fija; «Reducida» ralentiza el vídeo.
- **Talleres:** entra en las cabañas del Área (lonja, Brann, Mara, Teo, Silas).
- **Rendimiento:** `…/index.html?diagnostico05=1`, 10 minutos por calidad, y descarga el JSON. Compáralo con v25.1.

## 8. Arte 07 · Contratos del primer lote

- El protagonista local solicita `models/viajero07.glb` y `textures/sarga07.webp` desde `viajero07`. Conservar `u.art07` tras sincronizar armadura y `u.gaze07` tras colocar la cámara. No se toca la representación de red. `brann05.glb` y `silas05.glb` conservan los anclajes. El cuerpo, las manos y los clips siguen siendo los del juego. `elite/face.glb` y Oruvia siguen fuera del juego.
- Equipo conserva ranuras, estadísticas, anclajes y desgaste. Mapa local `textures/buril07.webp` con clave de programa propia. Las 65 entradas del ensayo respetan los presupuestos individuales de triángulos y materiales. La escena de Brann baja 77 llamadas. Verificar en teléfono miniaturas, cambio de pose y combinaciones con mochila.
- Los seis animales conservan `Cuerpo`, `Distancia`, `tracks05` y el comportamiento existente. Máximo 11 760 / 2 840 triángulos. La mediana con cinco ejemplares subió un 2,7–2,8 % en software. Verificar el p95 térmico con hardware. No asignar encuentros nuevos para validar la mejora.
- Ocho estructuras altas comparten los lotes de `Courts054` y sus ciclos de descarga. No migrar partidas. Mantener el contrato de `layout054`, incluida la exclusión de cooperativo.
- Reservas web `a04.guardian.01` a `04` con `a04.camara.01` a `04`. [Contrato de vinculación](arte-07/README.md#guardianes) · [mediciones](arte-07/guardia07.json). Claude controla aparición, alcance funcional, daño, progreso y recompensa. Veyra requiere revisar la holgura de giro. Los cuatro siguen con `approved: false`. Ningún cambio en `camp.delivery`, talleres o rutinas de porte.
- Próximo trabajo de Codex tras validación del lote. Revisar siluetas a distancia, articulación de manos, transición entre costuras y barba, locomoción en pendientes, monstruos, vegetación y estructura fuera de los recintos. Los siete archivos heredados de naturaleza con licencia sin confirmar siguen identificados en [el registro](../LICENCIAS.md).
