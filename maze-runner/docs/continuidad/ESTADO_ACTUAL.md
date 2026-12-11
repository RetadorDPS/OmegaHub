# Estado técnico actual

> Se actualiza en cada punto de control.
>
> **Un commit no puede contener su propio hash.** Por eso «último commit» es siempre el **anterior** al que trae este archivo. El HEAD real se consulta con `git log -1`.

**Actualizado:** 2026-12-10 · **Misión 6A cerrada, verificada y desplegada** (relevo 3): arsenal, armaduras, rarezas y evolución del equipamiento, con el complemento prioritario (solo 3.ª persona, cámara pulida, farol de cintura y arquitectura de luces). Regresión completa en verde tras corregir los fallos que destapó (detalle en `docs/fase6/INFORME_M6A.md` §2). Antes, la M5B (`aecb229`).

## 1. Repositorio y rama

| | |
|---|---|
| Repositorio | `RetadorDPS/OmegaHub` (monorepo; el juego está en `maze-runner/`) |
| Rama activa | `claude/funny-edison-k3a4i4`. **Es la única que se usa.** Sin PR a `main`. |
| Commit base de la misión 5A (punto de recuperación) | `95cfc79`: cierre de la M4B, verificado y desplegado |
| Último commit antes de este punto de control | `020aaf4` (M6B2 · entrega 2, desplegado). Este archivo llega en el commit «M6B2 · despliegue verificado» |

## 2. Los cuatro estados del código (no confundirlos)

| Estado | Qué hay |
|---|---|
| **Local** (contenedor del agente) | Lo que muestre `git status`. Si hay algo sin commit, se describe en `PUNTO_DE_REANUDACION.md`. |
| **En Git** (commits locales) | `git log`. |
| **Remoto** (GitHub, rama de trabajo) | Lo que tiene `origin/claude/funny-edison-k3a4i4`. **Solo esto lo puede recuperar otro agente.** |
| **Desplegado** (Vercel producción) | **M6B parte 2, entrega 2 (cierre de la M6B):** commit `020aaf4`, despliegue `dpl_HvbgXMBpXtM5US8zERddGuaxwUVs` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f6m6b4'` y `src/craftui.js` se sirve; APK (GitHub Actions 48758528905 correcta, commit aa3ac68 con el mismo código; la 48758273733 se canceló por el push siguiente). Anterior: **M6B parte 2, entrega 1:** commit `5c672ac`, despliegue `dpl_CYzeqJKyrjixvSeBtAwngmKBvaC5`, `f6m6b3`, APK 48730685988 correcta. Anterior: **M6B parte 1, publicación 2 (cierre de la parte 1):** commit `414fde1`, despliegue `dpl_3Dg22o7XRW28wGRj4i6beNNYnkDL` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f6m6b2'` y `src/population.js` se sirve; APK (GitHub Actions 48662608360) correcta. https://maze-runner-laberinto.vercel.app. Anterior: **M6B parte 1, publicación 1:** commit `5e04a14`, despliegue `dpl_7PDgv1qZ4fD8ZnhwLmwFtkpWLtrA` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f6m6b1'`; APK (GitHub Actions 48644946322) correcta. https://maze-runner-laberinto.vercel.app. Anterior: **M6A:** commit `7892705`, despliegue `dpl_EnGovpz6gkBngv8HmiLQ5mi4MdgW` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f6m6a'`. https://maze-runner-laberinto.vercel.app. Anterior: **M5B:** commit `aecb229`, despliegue `dpl_DcsxRF3J9gJg9tjw37cbFCU3bJAW` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f5m5b'`. https://maze-runner-laberinto.vercel.app. Anterior: **EXTRA:** commit `e5c43ef`, despliegue `dpl_8Q4aqvtniQVg6T9FQqRxNNWRT2d8` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f5x1'`. https://maze-runner-laberinto.vercel.app. Anterior: **M5A:** commit `143b2e4`, despliegue `dpl_HCYfvRS7LMyJcXt9mwk8ax9xLsMy` (READY). Comprobado en producción: `sw.js` sirve `VERSION = 'f5m5a'`, `src/proctex.js` se sirve y `/tools/armas.html` da 404 (el banco no se publica). https://maze-runner-laberinto.vercel.app. Anterior: **M4B**, commit `95cfc79`, despliegue `dpl_8upizSkxwKQLmM4mvvp6TgreQMfV` (READY), `sw.js` `VERSION = 'f4m4b'` comprobado en producción. https://maze-runner-laberinto.vercel.app. Anteriores: `8fe3f23` (M4A, `dpl_7NZT6Y4WDwVqYEk4p2AaFVm7E4sc`, `f4m4a`) y `a1e56f0` (`dpl_8gbwpbHLKVJaWkRnGHYKVdJpbhHa`, `f3m3`) |
| **APK** | Generada para `7892705` (M6A, ejecución `48607452304`, correcta). Nota: la ejecución `48601368570` (`7b09a2a`, WIP) falló solo al publicar la Release por un error puntual de la API de GitHub; las siguientes salieron bien. Antes, `aecb229` (M5B, ejecución `48497106398`, correcta). Antes, `e5c43ef` (EXTRA, ejecución `48399264901`, correcta). Antes, `143b2e4` (ejecución `48367222678`, correcta), Release `maze-runner-apk`. Antes, `95cfc79` (ejecución `48333250510`). |

## 3. Compilación, pruebas y migraciones

- **Compilación:** no hay; es un sitio estático. `MazeRunner.html` se genera con `tools/build-single.mjs` (arreglado, P-16).
- **Pruebas:** **regresión completa de la M6A en verde** (35 ejecuciones, `regr_m6ad`, más `m6ae` tras el último cambio):
  - nuevas: `test-arsenal` 57/57, `test-camara` 26/26 y `test-grips` 34/34;
  - `test-squad` 26/26 en 8 de 8 ejecuciones (antes intermitente, también en M5B);
  - `test-gameplay` 64/64 en 4 de 4 tras arreglar el tirón por cambio de perfil;
  - `test-coop` 25/25 en 3 de 3;
  - `test-oldsave` contra E2, M3 y M4;
  - `test-singlefile` 5/5.
  - Detalle en `docs/fase6/INFORME_M6A.md` §2.
  Antes, **regresión completa de la M5B en verde** (33 ejecuciones, entre ellas la nueva `test-parkour` 46/46, `test-occlusion` 60 casos, `test-biomes`, `test-oldsave` ×3 y `test-coop` 25/25; detalle en `docs/fase5/INFORME_M5B.md` §3.3); `test-singlefile` 5/5. Antes, **regresión completa de la EXTRA en verde: 32 de 32** (incluye la nueva `test-squad` 26/26, `test-oldsave` ×3, `test-coop` 25/25, `test-perf` 9/9, `test-gameplay` 64/64; detalle en `docs/fase5/INFORME_EXTRA.md` §6.1); `test-singlefile` 5/5. Antes, **regresión completa de la M5A en verde: 33 de 33.** Incluye la nueva `test-grips` (19/19), `test-singlefile` 5/5 y `test-oldsave` contra E2, M3 y M4 (detalle en `docs/fase5/INFORME_M5A.md` §10). Antes, la regresión completa de la M4B en verde: 27 pruebas, más `test-oldsave` contra dos versiones y `test-singlefile` 5/5 (detalle en `docs/fase4/INFORME_M4B.md` §13.3). Regresión de la M4A en verde (27 pruebas más `test-biomes`; detalle en `docs/fase4/INFORME_M4A.md` §2.2). La batería anterior pasó en `a1e56f0`, con 26 pruebas: world, sectors, nav, slots, coop-slots, coop, gameplay, expedition, v19, escape, difficulty, ai, loco, xnav, occlusion, stream, cine, m42-ui, mobile, bowpad, audio, oldsave, expansion, devtools, perf y bench.
- **Migraciones de Supabase pendientes:** ninguna.
- **Dependencias nuevas:** ninguna desde la M3.
- **No se publica:** `.vercelignore` (M5A) excluye `tools/` (el banco de calibración) y `_tmp/` del despliegue web.

## 4. Problemas conocidos

> **Orden del propietario (2026-12-09).** «Los errores son errores; si están desde hace tiempo, se arreglan también.» Cada problema de esta tabla se debe **corregir**, no solo anotar. Solo se deja abierto si depende de algo que únicamente el propietario puede dar (credenciales, una decisión de producto), y en ese caso se le pregunta.

| Id | Problema | Qué hacer |
|---|---|---|
| P-16 | `MazeRunner.html` no arrancaba con `file://`. | **Arreglado (relevo 2).** El empaquetador antiguo concatenaba una lista de módulos de 2025 sin three.js, modelos, texturas ni audio. El nuevo (`tools/build-single.mjs`) mete los 95 módulos ES tal cual (especificadores `mr:<ruta>` + importmap a URLs blob) y los 336 recursos en base64, y redirige `fetch`, `Image.src` y `Audio.src`. `test-singlefile` ampliada (escena 3D en una captura, ningún archivo local fuera del paquete): 5/5. Se regenera al cerrar cada parte. |
| P-M4-7 | `test-expedition` fallaba 7 casos: la criatura del guion no percibía al jugador. | **Arreglado (relevo 2).** También fallaba en `a1e56f0` con la semilla de hoy (6 casos), así que **no es una regresión de la M4A**. Causa: el arnés elegía la primera criatura que no fuera Escupidor; hoy era un **Bruto** (vista de día 26 × 0,85 = 22 u) colocado a 24 u, que no podía verlo. La prueba ahora prefiere un Griever común y, en todo caso, coloca la criatura dentro del 80 % de su vista. 17/17 en verde. |
| P-M4-1 | `test-loco`: 2–3 de 1600 fotogramas con la cámara tapada por un muro. | **Arreglado (relevo 2).** Los fotogramas malos eran siempre el primero tras un salto (teletransporte, escotilla, reaparición): `render3d.render()` calculaba la cámara **antes** de que `stream3d` construyera los bloques cercanos, y sus colisionadores aún no existían. Ahora `stream.update` va antes de `_updateCamera`. 0/1600 en 3 ejecuciones (antes, 3/1600 en las dos). |
| P-M4-8 | `test-bowpad`, `test-biomes` y `test-perf` fallaban a veces con la máquina cargada. | **Arreglado (relevo 2).** Esperaban con el reloj de pared, y con SwiftShader el juego va a 1–3 fps. Ahora esperan en tiempo de juego (`game.time`). `test-perf` además usaba el valor absoluto del cambio de geometrías (fallaba si **bajaban**). |
| P-X-1 | EXTRA: la cinemática del título cargaba el streaming con el plano lejano aéreo (hasta 70 bloques) y la partida empezaba con bloques cargados desde esa cámara; además la resolución dinámica ignoraba los fotogramas de más de 250 ms y no se adaptaba en un equipo muy lento. | **Arreglado (EXTRA).** Radio de 150 u en el título; en la partida, con la cámara a más de 40 u del jugador solo cuenta el jugador; los fotogramas lentos cuentan con tope de 250 ms (se descartan los de más de 1,5 s o con la página oculta). `test-perf` 23,6 s (antes 30,8), `test-gameplay` 12,3 FPS (antes 3,9). El título sigue un 15–20 % más pesado que en la M5A a igual resolución (tapas de muro). |
| P-M5B-1 | Con el mundo del 10-12-2026 fallaban `test-occlusion` (5 de 60 casos), `test-biomes` (segunda vuelta) y `test-explore`. También fallaban en la EXTRA. | **Arreglado (M5B).** En el juego: un fotograma de 0 ms se contaba como 16 ms (`this._dt \|\| 0.016` → `??`) y movía la cámara. En las pruebas: `test-occlusion` colocaba al jugador pegado a un muro o sobre el vacío, y no reiniciaba la caída entre casos; `test-biomes` medía antes de que la carga dinámica soltara los bloques; `test-explore` tomaba prestada una criatura dormida. |
| P-M4-9 | Rendimiento del bosque: con SwiftShader, 9,2 fps en «bajo» frente a 12,2 antes de la M4A. | **Mitigado, no resuelto.** Primera medida: 7,2 fps. Optimizado con `floraLite`, `floraNear` y `bioTreeNear` (`profiles.js`). Sin medir en un móvil físico; la adaptación automática bajaría la resolución o el perfil. Siguiente paso, si hace falta: copa de árbol más barata o menos árboles por sala en «bajo». |
| P-03 | El proyecto Supabase del ranking antiguo es inaccesible. | **Documentado (M5A, `docs/fase5/PREGUNTAS_M5A.md`).** Se conserva el código, por orden del propietario. El proyecto `ccapdpiqawpnqlyumgqh` no está en la cuenta conectada y el proxy del entorno bloquea el host. El juego cae a lo local con un tiempo límite. Para comprobarlo hace falta acceso a la organización de Supabase dueña del proyecto (o conectar su MCP) y permitir el host en la red del entorno. |
| P-M4-2 | Criaturas atascadas contra pilares sueltos de muro y bucle de aparcar/despertar en sectores grandes. | **Arreglado en `ae72ce9`** (`entities.js`, `expansion.js`). `test-xnav`: 0 atascadas en 2 ejecuciones. |
| P-M4-3 | Obstáculos de bioma que aislaban rincones o quedaban pegados a puntos de interés. | **Arreglado en `6555b37`** (`biomeworld._keepsFlow` y `_clearNear`). |
| P-M4-4 | `tools/bench-scenes.mjs`: la escena «noche» era en realidad el amanecer (`cycleT = 0`). | **Arreglado** (`cycleT = 630`). Las medidas antiguas de «noche» no son comparables. |
| P-M4-5 | Nombres de sector de la M3 que no casan con su bioma nuevo. | **Arreglado (M5A).** Las Grietas → Las Troneras; Salas Hundidas → Cuarteles Hundidos; Los Contrafuertes → El Bosque de los Contrafuertes; Arcos Rotos → Arcos Enramados. Los ids no cambian (`test-oldsave` y `test-sectors` pasan). |
| P-M4-6 | Licencia de `models/nature.glb` y `textures/nat_*` sin documentar. | **Sustituto propio listo; licencia sin confirmar (M5A).** Pista: el .blend cita «Ultimate Stylized Nature - May 2022», y los buscadores lo atribuyen a Quaternius (2022), pero no se pudo leer su licencia. `?natura=0` (o `localStorage.mr_natura = '0'`) usa los árboles y texturas propios (`src/proctex.js`). Se corrigieron los árboles negros que salían sin el pack. **Pendiente del propietario:** guardar el `License.txt` del pack o mandar el sustituto por defecto. |
| P-M4-10 | La M4B alarga la generación del mundo (accesorios de bioma de unos 300 bloques). | **Investigado, sin cambios (M5A).** `_place` cuesta 140–380 ms en Node. Los bloques se reutilizan al dibujar, así que no hay trabajo doble. Separar los obstáculos de la decoración cambiaría el azar, y por tanto el mundo. Construirlos tarde metería tirones durante el juego. Sin medición en un móvil físico. |
| P-M6A-1 | `test-squad` intermitente («Reagrupaos», «Continuar la expedición»), también en M5B. | **Arreglado (M6A).** `nav.point()` devolvía la esquina de la baldosa ancla (3,3) en las celdas físicas; la escuadra chocaba con la capa de parkour como un Griever, atajaba en recto sin mirar el cuerpo y «deslizaba» sin moverse contra objetos del campamento. Ahora: contexto `npc`, atajo con el cuerpo, rodeo local, camino fino por baldosas al atascarse. La prueba leía «Continuar» con el juego en marcha y alejaba al jugador a través de muros. 8/8. |
| P-M6A-2 | Tirones de ~2 s al empezar la partida (124 programas de sombreado frente a 84 en M5B). | **Arreglado (M6A).** El grupo de luces de la escuadra cambiaba de tamaño con el perfil y la calidad automática cambia de perfil sola al empezar: cada cambio recompilaba todo. Ahora el grupo es fijo (`LIGHT_POOL = 1`): 83 programas. Queda el tirón de la salida de la intro que ya existía en M5B (si se salta antes de compilar). |
| P-M6A-3 | `test-coop`: «Node is detached» al pulsar «empezar», y el Griever del invitado comparado sin contar el retraso de la red. | **Arreglado (M6A).** Los botones se pulsan desde la página; el Griever se compara con el rastro del último segundo en el anfitrión. 3/3. |
| — | La semilla del mundo es la fecha: algunas pruebas cambian de un día a otro. | Conocido. Las pruebas eligen criaturas y lugares de forma robusta. |
| — | Nada se ha probado en un móvil físico desde el entorno de los agentes. | Limitación permanente del entorno. |

## 5. Archivos modificados o nuevos sin commit

Ninguno al cerrar este punto de control. La M4B ya está en la rama; el worktree `/home/user/m4b` ya no se usa. Comprobar siempre con `git status`.
