# Archivo del punto de reanudación (hasta la misión 7B y la apertura de la 7C)

Copia literal de los bloques que se acumularon en `PUNTO_DE_REANUDACION.md` entre la misión 6B y la 7B. Se archivaron al cerrar la 7C parte 1 (el documento vivo ahora solo lleva el estado actual). **Es historia: no describe el estado del código.**

> **[2026-12-12] MISIÓN 7C — PARTE 1/2 (reconstrucción artística de personajes, equipamiento y criaturas): EN CURSO.**
> - Encargo literal: `misiones/M07_C1_reconstruccion_artistica.md`. Checkpoints: `checkpoints/M07C1.md`. **No empezar la parte 2 (ambiente) sin el encargo.**
> - Hecho hasta ahora (sin publicar):
>   - Capturas «antes» con la versión publicada f7b2 (árbol de trabajo `df7204f` servido en :8011): `_tmp/7c/antes/` con `tools/shots-7c.mjs`, `tools/shot-armeria.mjs` y `tools/bestiario.html?ids=…&zoom=…`.
>   - Criaturas: `src/anatomy3d.js` (tubos anatómicos, patas, pezuñas, orejas, garras, rocas) y `src/beast3d.js` reescrito por familias (cuadrúpedos con tórax, cintura, cráneo y patas digitígradas; caimán; insectos con patas segmentadas; centinela de roca; serpiente sin huecos con cabeza propia; murciélago con dedos y membrana festoneada); contrasombreado por color de vértice y relieve sacado de las texturas.
>   - Custodio (`src/boss3d.js`): bloques de piedra tallada, bronce con pátina, corona rota, liquen, runas que laten con el núcleo. Mismo esqueleto y animación.
>   - Metales: `src/matlib.js` (entorno PMREM procedural, sin descargas, solo en metales, intensidad según la luz). Arsenal con sombreado suave y acero forjado.
> - **Próxima acción:** humanos (piel, pelo, ropa), armaduras, regresión, capturas «después», informe, publicación y cierre (ver la lista del encargo §21–§23).
>
> **[2026-12-12] MISIÓN 7B: CLASES, HABILIDADES Y EVOLUCIÓN DEL PERSONAJE. COMPLETADA, VERIFICADA Y PUBLICADA.**
> - Cierre: commit `df7204f` → `dpl_GL3xPFuXSkuAX28MDfXHksAyWUga` (READY). En producción `sw.js` sirve `f7b2` y `src/data/classes.js` lleva el rasgo innato del guerrero. APK correcta (run 49030955341). Informe final: `docs/fase7/INFORME_M7B.md`.
> - **Próxima acción: esperar a que el propietario pida la misión 7C** (reconstrucción artística, realismo ambiental y calidad visual profesional). **No empezarla sin el encargo.**
> - Abiertos (ver `ESTADO_ACTUAL.md` §4):
>   - P-M7B-1: `test-camara`, intermitente;
>   - P-M7B-2: equilibrio. A nivel 6 el guerrero es lento. A nivel 14 el guerrero contra la manada y el mago contra el Custodio a veces pierden. Las cifras son de un bot y cambian entre ejecuciones;
>   - P-M7B-3: `test-criaturas` (director), intermitente, también en la 7A;
>   - P-M7A-1: `test-xnav`.
> - Nada se ha probado en un móvil físico.
> - Versión recuperable anterior: 7A `95c9f01` (`dpl_HF59yqqtGPVQhfbShYVeKtaijZmG`, `f7a1`).
>
> **Historial de la 7B:**
> - Encargo literal: `misiones/M07_B_clases_habilidades.md` (28 puntos más la directriz final). Publicación automática autorizada **por entregas** (E1: arquitectura, selección, atributos, experiencia, árboles, guerrero y arquero; E2: mago, especializaciones, evolución, equilibrio, interfaces). Al terminar, el mensaje final pedido y **esperar la 7C**. No tocar escuadras ni mapa.
> - Checkpoints: `checkpoints/M07B.md`.
> - **E1 hecha, en regresión** (commits `5e41d9b`, `c8112ca` y siguientes):
>   - Datos: `src/data/classes.js` (3 clases, 6 atributos FUE/DES/VIT/RES/INT/PRE con rendimiento decreciente, 43 habilidades con rangos, 9 especializaciones, dominio de armas). Estado y reglas: `src/classes.js` (`p.cls`, se guarda solo; elegir clase una vez; puntos por nivel nuevo con `peak`; ranuras bloqueadas en combate; XP con `killXpFactor`; `apply()` recalcula modificadores por fuente).
>   - Habilidades: `src/skills.js` (guerrero y arquero: golpes reales con `combat.skillStrike`, flechas reales con `fireArrow`), `src/spells.js` (mago: proyectiles que chocan con la piedra, rayo encadenado con línea de visión, llamas = luces del juego que espantan, barrera, onda, círculo, niebla), `src/skillfx3d.js` (sprites aditivos, sin luces nuevas), `src/audio.js skill()`.
>   - UI: `src/skillui.js` (elección de clase en «Nueva partida» con tarjetas; panel P/✦ con árbol con zoom, atributos y cifras finales, dominio; 4 ranuras en el HUD con recarga, coste, bloqueo y efecto; multitáctil). Estilos al final de `styles.css`. Barra de maná `#vbMana`.
>   - Partidas antiguas: cargan sin clase (`pending`); se elige una vez en el panel con los puntos de sus niveles y sin equipo gratis. Cooperativo/expedición: la última clase elegida en portada.
>   - Arreglado de paso: el chip del arma decía «Machete» con cualquier arma del catálogo M6A.
>   - Pruebas: nueva `tools/test-clases.mjs` (verde en las 3 clases), `test-oldsave` contra 7A `95c9f01` verde, `test-world/sectors/nav` verdes. Regresión completa en marcha (`_tmp/regr/summary.txt`, script `_tmp/regr.sh`, fuera del repo).
> - **Regresión de la E1 hecha** (`5c55e0e` y siguiente). Arreglado: `grips.js` (pasar en el mismo instante de un arma que se desenvaina a otra sin postura de desenvainar rompía el cuadro: error «reading 'at'»; fallo antiguo que las habilidades destapaban). Pruebas adaptadas a la 7B: `test-combate` (el aguante máximo depende de RES), `test-mobile` (el guerrero empieza con botiquín), `test-journal` (63 armas: + bastones de la 7B). `test-camara` «farol sin recompilar»: intermitente (4 de 6 bien solo; el número de programas cambia de 70 a 107 entre ejecuciones; bucle de diagnóstico `_tmp/camloop.sh`).
> - **Equilibrio** (`tools/test-equilibrio.mjs`): el arquero dominaba (habilidades encadenadas sin tensar y cada flecha aturdía 0,6 s y empujaba ~0,85 m: la criatura no llegaba nunca). Cambios:
>   - recuperación común `GCD = 0,6 s` entre habilidades no instantáneas (`skills.js`; comprobación 8c en `test-clases`);
>   - tensado de 0,22–0,85 s en los disparos de habilidad; menos daño y más recarga en las habilidades de arco; más daño en golpe poderoso, ruptura, ataque circular, proyectil, lanza de hielo y descarga;
>   - **aguante al dolor de las criaturas** (`entities.js` `STUN_FAT`): cada aturdimiento seguido pesa y empuja menos, y se recupera en unos segundos y vuelve a cero al despertar (`wake`);
>   - el bot de la prueba: todas a 6 m, respeta el tensado, ranuras por daño, el guerrero usa la embestida para llegar.
>   - Resultado: niveles 6 y 14, criterios 1–3 y 5 en verde (ninguna domina; cada una es la mejor en algo; todas sobreviven). Criterio 4 (tiempo medio ≤ ×1,8 del más rápido): nivel 14 verde; **nivel 6 en ×2,05** (guerrero 3,9 s, arquero 1,9 s, mago 2,8 s). Se sigue en la E2.
> - **E1 PUBLICADA:** commit `3ff1868` → `dpl_6tkB5Lhe5ttNjozcRqH72iWsLzU3` (READY); en producción `sw.js` sirve `f7b1` y `src/spells.js` existe; APK correcta (run 49014408290).
> - **E2, unidad «escenarios y dificultades» ([WIP] hasta ver la ejecución completa):**
>   - `test-equilibrio`: duelos generalizados (varias criaturas, corredor < 2,2 m, noche, Custodio a nivel ≥ 12). El bot corre (con gasto de aguante) tras lo que huye, se cubre en los escenarios cuando una criatura anuncia un golpe, guarda aguante, y contra el Custodio esquiva al final del aviso, salta la onda y le rodea hasta la espalda. Detecta la muerte de verdad: antes la partida reaparecía en la fogata y el bucle seguía.
>   - `test-clases` §11: muerte real en las 4 dificultades; la clase y sus puntos se conservan, no se puede cambiar ni la clase ni la dificultad al recargar, y Pesadilla borra la partida. Mago verde.
>   - Arreglos de juego: (1) **`boss.js`**: un aturdimiento, una parada o una cadena de rayos dejaban `gr.atk` a null y el Custodio rompía el cuadro (`gr.atk.t` sobre null). Ahora no se interrumpe; hay prueba nueva en `test-boss`. (2) La ruptura de armadura agrieta la coraza del Custodio (×0,35 → ×0,65 mientras dura). (3) **Rasgo innato del guerrero** (`CLASSES.guerrero.innate`): +4 de vida por nivel, −10 % de daño recibido y aplomo (un golpe recibido no corta el suyo ya lanzado). Antes solo tenía 6 de vida más que el arquero.
> - **E2 en curso:** `specskills.js` ya importado en `game.js` (especializaciones conectadas), prueba 10 de `test-clases` (9 especializaciones) verde, chip de nivel con clase/especialización. Pendiente: criterio 4 del equilibrio a nivel 6, pulido, regresión final, `test-perf` solo, `build-single`, `sw.js` `f7b2`, despliegue, APK, informe `docs/fase7/INFORME_M7B.md`, ESTADO_ACTUAL y mensaje final.
> - (Histórico) E2 preparada sin conectar: `src/specskills.js` (baluarte, furia, danza de acero, tiro certero, trampa de cazador, patada y salto). Se importa en `game.js` tras publicar la E1. Pendiente E2: probar especializaciones, equilibrio contra todos los tipos de criatura, pulido de UI, cierre.
> - Versión recuperable anterior: 7A `95c9f01` (`dpl_HF59yqqtGPVQhfbShYVeKtaijZmG`, `f7a1`).

> **[2026-12-12] MISIÓN 7A: COMBATE AVANZADO, REALISMO FÍSICO Y CONTROL DEL PERSONAJE. COMPLETADA, VERIFICADA Y PUBLICADA.**
> - Cierre: commit `95c9f01` → `dpl_HF59yqqtGPVQhfbShYVeKtaijZmG` (READY); en producción `sw.js` sirve `f7a1` y `src/strikes.js` existe; APK correcta (run 48984857540). Informe final: `docs/fase7/INFORME_M7A.md`.
> - **Próxima acción: esperar a que el propietario pida la misión 7B** (clases, habilidades y evolución del personaje). **No empezarla sin el encargo.** Base preparada: `src/combatkit.js` (modificadores, recargas, efectos, registro de habilidades) y el hueco `#skillSlots` en los controles.
> - Abierto: P-M7A-1 (`test-xnav`, intermitente; ver `ESTADO_ACTUAL.md` §4). Nada probado en un móvil físico.
>
> **Historial de la 7A:**
> - Encargo literal: `misiones/M07_A_combate_avanzado.md` (22 puntos más la directriz final). Publicación automática autorizada. Al terminar, el mensaje final pedido y **esperar la misión 7B**. No tocar la navegación de la escuadra, no ampliar el mapa, no hacer clases.
> - Checkpoints: `checkpoints/M07A.md`. Auditoría hecha: `docs/fase7/AUDITORIA_M7A.md` (A1–A10 y plan E1–E3). Capturas: `tools/shots-m7a.mjs`.
> - **E1 cerrada:**
>   - `src/strikes.js`: un arco de golpe por animación (carga → puntos → final). Mueve el brazo con IK (`grips.js`) **y** es el impacto: `combat.sweep` recorre la hoja por subpasos y daña al cruzar el cuerpo de la criatura (`hurtOf`); un muro la frena (`stoneSeg`, con la altura de cada punto) y la criatura tras un muro fino no recibe nada (`stoneBetween`).
>   - Paso del golpe ajustado al objetivo (`stepFor`): la punta llega, sin alcances mágicos.
>   - Mantener ATACAR = pesado cargado (tabla `HEAVY` por familia; aplomo en las pesadas); contraataque tras parada o esquiva justa; golpe tras esquiva y en carrera.
>   - Tocar ESQUIVA sin dirección = guardia (parada en la ventana `GUARD[..].parry` × dificultad; bloqueo con aguante; guardia rota; imparables marcados en `ATTACKS` con `unblock`/`shieldOnly`).
>   - Esquivas por peso (`DODGES`: ligera/media/pesada; voltereta, paso lateral en guardia, paso atrás). Durante la esquiva el jugador ocupa sitio (`bodies.js`): ni atraviesa ni le atraviesan.
>   - Aguante: no se recupera mientras golpeas, esquivas o tras gastar (`stamPause`).
>   - Criaturas: respiro entre ataques por dificultad (`ATK_GAP` en `data/difficulty.js`) y los impactos no coinciden; las que esperan rondan (2,8–3,6 m).
>   - Aviso visual: rombo ámbar (se para) / rojo «!» (imparable) sobre la criatura (`src/combatfx3d.js`). Pasillo estrecho: los tajos anchos pasan a estocada o tajo vertical.
>   - Base de la 7B: `src/combatkit.js` (modificadores por fuente, recargas, efectos, registro de habilidades); el combate ya los consulta. No se guardan (excluidos en `save.js`).
>   - Prueba nueva `tools/test-combate.mjs` (34 comprobaciones, verde); `test-arsenal` verde.
>   - Pistas de la primera vez (golpe/pesado/guardia, rombo ámbar y rojo) y ayuda de `index.html` actualizada. Arcos revisados con `test-grips` (34/34): dagas con golpes más cortos (`DAGGER_ARM`), a dos manos el mango se aparta de la línea del brazo (`WRIST2`) salvo en el impacto, y la carga pasa por fuera del pecho.
> - **E2 (en curso):**
>   - Hecho: armas a dos manos bajas al explorar (`data/grips.js`): hachas y martillos grandes con una mano al costado y la cabeza abajo, la izquierda vuelve en guardia/bloqueo/golpe (`off.states`); mandobles a dos manos en diagonal baja (`MANDOBLE_POSES`). Las de una mano ya iban bajas (−38° a −62°). `test-grips` 34/34, `test-arsenal` y `test-combate` verdes. Capturas `_tmp/m7a/e2` (no se suben).
>   - Arco revisado con capturas de cerca (`V=` en `shots-m7a.mjs`): agarre, flecha en la cuerda, anclaje en la mandíbula y suelta, correctos. Nuevo: disparo **rápido** (poca tensión, se desvía) frente a **preparado** (a tope ≥ 0,25 s: aviso sonoro, anillo brillante, ×1,18 y exacto); mantenerlo más de 2,6 s cansa (aguante y temblor) (`BOW.readyT/prepDmg/quickDev/tireT` en `combat.js`). El joystick de apuntar de ATACAR adapta su radio al hueco hasta el borde (`Input.padRoom`): pegado a la derecha ya se gira a tope. Modificadores 7B nuevos: `drawSpeed`, `bowDmg`. `test-combate` 37/37, `test-bowpad` 7/7, `test-controls6b` 17/17 (una vez falló «tocar ✕» por tiempos del navegador cargado: el toque llegó en > 350 ms; repetida, 2 de 2 verdes).
>   - Fijación de objetivo opcional (`combat.lockUpdate/lockPick`, tabla `LOCK`): doble toque corto en la zona de cámara, L o rueda del ratón; la cámara gira hacia la criatura salvo si mueves la cámara a mano (pausa `manualPause`); se suelta sola si muere, se aleja (> 20 m) o se pierde de vista 1,5 s. Pista la primera vez tras 8 s de pelea. Cámara (`render3d._camCtx`): la fijada manda en el encuadre, y con criaturas grandes (`rad`) se separa y sube algo (`bigK`).
>   - Hueco reservado para las habilidades de la 7B: `#skillSlots` (vacío = invisible; encima de la rejilla de botones). Ayuda de `index.html` actualizada (disparo preparado, fijación, L).
>   - Pruebas: `test-combate` 39/39 (el muro: la semilla del mapa es la fecha, así que ahora acepta la hoja frenada sin chispas, cuando choca cerca del puño); `test-controls6b` 17/17 ×3 (los toques cortos pausan solo el dibujo 3D: con swiftshader un fotograma de ~300 ms convertía el toque en «mantenido»); `test-bowpad` 7/7.
>   - Capturas de lanza, bastón, maza, espada con escudo y daga (`_tmp/m7a/e2b`, no se suben): correctas. Investigación de animaciones y licencias: `docs/fase7/ANIMACIONES_M7A.md` (no se añade nada nuevo; se siguen usando los clips CC0 de Quaternius más la capa de IK propia).
> - **E2 cerrada. E3 en curso:** regresión completa lanzada (`_tmp/regr7a/summary.txt`, script fuera del repo). Arreglados en E3: `test-gameplay` (Pálido, reloj del arnés), `behaviors.preyTick` (fallo de la 6C: la presa del director «paso» no se movía) y `test-parkour` (pista libre, fallaba igual en 6C). `test-oldsave` contra 6C `568bdee` y M4 `95cfc79`: verde. `sw.js` → `f7a1`. Falta: repetir `test-perf` sin carga, `build-single` + `test-singlefile`, despliegue, APK, informe `docs/fase7/INFORME_M7A.md` §3–4, ESTADO_ACTUAL y mensaje final.
> - Versión recuperable anterior: commit `568bdee` (despliegue `dpl_J2S97B14S3ZaCd6EQtrPqb6ozkVv`, `f6c2`).

> **[2026-12-11] MISIÓN 6C: EL ECOSISTEMA VIVO DEL LABERINTO. COMPLETADA, VERIFICADA Y PUBLICADA.**
> - **Publicación 2 (E2 + E3, cierre):** commit `70edf0a` → `dpl_J2S97B14S3ZaCd6EQtrPqb6ozkVv` (READY); en producción `sw.js` sirve `f6c2` y `src/encounters.js` existe; APK correcta (run 48845377498). Informe final: `docs/fase6/INFORME_M6C.md`.
> - **Próxima acción: esperar a que el propietario pida la misión 7** (clases, habilidades, especializaciones y combate avanzado). **No empezarla sin el encargo.**
>
> **Historial de la 6C:**
> - Encargo literal: `misiones/M06_C_ecosistema_vivo.md` (33 puntos más la directriz final). Publicación automática autorizada **por entregas**. Al terminar, el mensaje final pedido y **esperar la misión 7**.
> - Checkpoints: `checkpoints/M06C.md`. Auditoría: `docs/fase6/AUDITORIA_M6C.md`. Diseño: `docs/fase6/ECOSISTEMA_M6C.md`.
> - **E1 hecha (publicación 1):** `src/ecology.js` (necesidades, caza entre especies, cadáveres, territorio, luz por especie con habituación, olfato, huellas en `src/signs3d.js`), prueba `tools/test-eco.mjs` (32/32), `sw.js` `f6c1`. Regresión completa en verde; `test-experiencia` ya pasa (máximo 110 s en solitario, antes 175 s: P-C0-1 resuelto). **Publicada:** commit `7d7d117` → `dpl_EuCo3iaRLbGm76y5cMZSBiypf5is`, producción sirve `f6c1` y `src/ecology.js`; APK: la run 48826753819 se canceló por el push siguiente; correcta la 48827076773 (commit `e4f8f15`, mismo código).
> - **E2 y E3 hechas (publicación 2):** familias y puntos débiles (`src/creatures.js`, `src/data/families.js`), heridas, araña/serpiente/rata, alfas, director de encuentros (`src/encounters.js`), guaridas vivas, enciclopedia por facetas, simulación lejana, regeneración fuera de vista, voces limitadas, chillido lejano de las cazas; pruebas nuevas `tools/test-criaturas.mjs` (40/40) y `tools/test-ecolargo.mjs` (24/24, 4 dificultades × 820 s); `sw.js` `f6c2`. Documentos: `docs/fase6/ECOSISTEMA_M6C.md` §E2, `ONLINE_ECOSISTEMA_M6C.md`, `RECURSOS_GRATUITOS_M6C.md`, informe `INFORME_M6C.md`.
> - Regresión completa de la E2 en verde tras arreglar pruebas: `test-gameplay` (espera de arranque 6→15 s bajo carga), `test-xnav` (radio real de la rata y tolerancia de `bodies.js`), `test-oldsave` (la capa 2 de criaturas se añade al final de las partidas antiguas: se comprueba que los índices anteriores no cambian). `test-squad` es intermitente desde antes («Reagrupaos»): con el código de la E1 falla 1 de 6, con la E2 pasa 6 de 6.
> - Publicada (ver arriba).

> **[2026-12-11] INTERVENCIÓN C0 (REALISMO VISUAL, PERSONAJES, COLISIONES Y CÁMARA): COMPLETADA, VERIFICADA Y PUBLICADA.**
> - Commit de cierre `e66575d` → despliegue `dpl_D6X7sPfQnyC1sw5spUsa9JioZUxG`; `sw.js` `f6c0`; APK correcta (run 48786415824). Informe: `docs/fase6/INFORME_C0.md`.
> - **Próxima acción: esperar a que el propietario pida la misión 6C** (ecosistemas, criaturas nuevas, inteligencia animal, encuentros especiales y vida del laberinto). **No empezarla sin el encargo.** Al empezarla, tener en cuenta P-C0-1 (tramos vacíos en El Foso Seco y La Gran Plaza).
>
> **Historial de la C0:**
> - Encargo literal: `misiones/M06_C0_intervencion_realismo_visual.md` (9 puntos más la directriz final). Publicación automática autorizada cuando esté funcional y verificada. **Al terminar, esperar la 6C.**
> - Checkpoints: `checkpoints/M06C0.md`. Auditoría (cuando exista): `docs/fase6/AUDITORIA_C0.md`.
> - Estado (WIP 1): auditoría con capturas hecha (`tools/shots-c0.mjs`, capturas en `_tmp/c0/`, no se suben). Hecho y probado:
>   - pelo y barba de los Primeros (fallo antiguo: `look.hairStyle` en texto los dejaba calvos);
>   - cuerpos sólidos (`src/bodies.js`): jugador, criaturas, escuadra, compañera y Primeros no se solapan;
>   - parkour: radio del cuerpo 0,28 (antes 0,16 dejaba meter medio cuerpo en la losa) y agacharse solo antes de un paso bajo;
>   - Primeros: transiciones sentarse/levantarse y capa de vida (`src/actorlife.js`: respiración, mirada a la fogata, al que habla, a ti o a la amenaza);
>   - foco del farol atenuado cerca de las paredes (era el «parche blanco» de las capturas);
>   - fallo antiguo: el botín raro de la escuadra daba +10 de experiencia al jugador (`loot.js`).
> - WIP 2: piel con dispersión y ropa propia por personaje (Primeros y escuadra). Auditoría en `docs/fase6/AUDITORIA_C0.md`.
> - WIP 3: parkour natural, suelo por bioma, fogata y agarres revisados.
> - WIP 4: cámara adaptativa al sitio (`_camCtx` en `render3d.js`: pasillo estrecho → encuadre algo más alto y cercano y +5–6° de campo; pared a un lado → hombro hacia el lado abierto; combate → mira un poco hacia el rival) y turnos de ataque según el sitio (`rules.js spaceWidth`: < 2,3 m, un atacante; < 3,4 m, dos; pesadilla +1). Prueba nueva `tools/test-c0.mjs` (14 comprobaciones, verde).
> - U8: regresión completa en verde salvo `test-experiencia` (P-C0-1, igual en la 6B2); arregladas `test-oldsave` y `test-biomes` (fallaban también en la 6B2). `sw.js` `f6c0`, `MazeRunner.html` regenerado, `test-singlefile` 5/5. Informe: `docs/fase6/INFORME_C0.md`.
> - Desplegado y comprobado (ver arriba).

# Punto exacto de reanudación

> **[2026-12-11] MISIÓN 6B, PARTE 2: COMPLETADA, VERIFICADA Y PUBLICADA. Toda la MISIÓN 6B está cerrada.**
> - **Entrega 1** (botín, equipamiento, progresión territorial y primer guardián): commit `5c672ac` → `dpl_CYzeqJKyrjixvSeBtAwngmKBvaC5`, sw `f6m6b3`, APK 48730685988 correcta.
> - **Entrega 2** (fabricación, herrería, mejoras, yunques, diagnóstico, online documentado, prueba de experiencia y cierre): commit `020aaf4` → `dpl_HvbgXMBpXtM5US8zERddGuaxwUVs` (READY). En producción se comprobó que `sw.js` sirve `f6m6b4` y que `src/craftui.js` existe. APK: run 48758273733 cancelada por el push siguiente (`cancel-in-progress`); APK correcta en la run 48758528905 (commit aa3ac68, mismo código del juego más documentación).
> - Informe: `docs/fase6/INFORME_M6B2.md`. Prueba de experiencia: `docs/fase6/EXPERIENCIA_M6B2.md`. Propuesta online: `docs/fase6/ONLINE_PROPUESTA_M6B2.md`.
> - Regresión final completa en verde (todas las `tools/test-*.mjs`, partidas antiguas de 3 versiones y `test-singlefile`). Rendimiento medido solo con SwiftShader, **nada en un móvil físico**.
> - **Próxima acción: esperar a que el propietario pida la misión 6C** (ecosistemas avanzados, nuevas criaturas, inteligencia animal, encuentros especiales y expansión de la vida del laberinto). **No empezarla sin el encargo.**
> - Pendientes conocidos para más adelante: un solo guardián; regiones 3 y 4 sin generar; online privado de 2–3 jugadores (cupo de 4 preparado, sin aplicar; sin inventario autoritativo ni `coop_craft`); la subida de nivel es rápida con criaturas de etapas altas (decisión de equilibrio).

> **[2026-12-10] MISIÓN 6B, PARTE 1: COMPLETADA, VERIFICADA Y PUBLICADA.**
> - Publicación 2: commit `414fde1`, despliegue `dpl_3Dg22o7XRW28wGRj4i6beNNYnkDL`, sw `f6m6b2`, APK correcta.
> - Informe: `docs/fase6/INFORME_M6B1.md`. Auditoría de contenido: `docs/fase6/AUDITORIA_CONTENIDO_M6B1.md`.
> - **Próxima acción:** esperar a que el propietario pida la parte 2. El encargo ya está guardado en `misiones/M06_B2_botin_equipamiento_guardianes.md`, cortado en el punto 42.
>   - Plan: dos entregas publicadas. Primero, botín, equipamiento y primer guardián. Después, fabricación, herrería y preparación del online.
>   - No rehacer las especies: sus materiales (cuero, aguijón, hierro, circuito) ya se recogen.
> - **Pruebas nuevas o adaptadas en esta parte:** `test-species` (41), `test-coop` (descartes), `test-xnav` (especies, tope 16), `test-oldsave` (índices) y `test-biomes` (`beastCache`).

> **Misión 6B, parte 1, en ejecución (relevo 3).** Encargo literal en `misiones/M06_B1_escuadras_interfaz_criaturas.md`.
> - La M6A está cerrada y desplegada: `7892705` → `dpl_EnGovpz6gkBngv8HmiLQ5mi4MdgW`, `f6m6a`, APK correcta.
> - El propietario **autoriza publicar y desplegar automáticamente** las entregas funcionales. Hay dos publicaciones:
>   1. escuadras, mapa, cámara y controles;
>   2. criaturas y contenido.
> - Mensaje final exacto: «MISIÓN 6B — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online». **No empezar la parte 2.**

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control; el historial está en `checkpoints/M06.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código.

## Estado

> **2026-12-10 · Llegó el encargo de la PARTE 2** (`misiones/M06_B2_botin_equipamiento_guardianes.md`, cortado en el punto 42) **antes de cerrar la parte 1.** Lo primero que pidió el propietario fue el inventario real de armas, enemigos y eventos (respondido en el chat; cifras en `checkpoints/M06.md`). Plan: cerrar la parte 1 (regresión → publicación 1 → especies y población → publicación 2) y seguir con la parte 2 sin rehacer nada.

- Auditoría de los bloques I y II hecha: `docs/fase6/AUDITORIA_M6B1.md`.
- **U2 y U3 hechas (escuadras en la partida normal), con prueba nueva `tools/test-crew.mjs` (23/23):**
  - `src/data/crew.js`: roles, progresión, reglas por dificultad (`CREW_DIFF`), nombres y aspecto;
  - `src/crew.js`: plantel persistente (candidatos del día en el Área o en un refugio, reclutar, equipo con ejemplares de la M6A, bolsa, experiencia con tope «tu nivel + 2», muerte con bolsa `crewpack`, guardado `crew`);
  - `src/squadteams.js`: métodos de `Squad` con reglas `'normal'` (escuadras A–D, 15 órdenes, autonomía en la rejilla real, botín para su bolsa, noche y refugio, simulación completa/simplificada/lógica, informes y registro, guardado `squadN`);
  - `src/squad.js`: la misma clase sirve a la expedición (`'expedicion'`, sin cambios de comportamiento) y a la partida normal;
  - `src/entities.js`: las criaturas pueden pelear contra un compañero (`foe`); `src/loot.js`: `ctx.to` (botín a la bolsa de un compañero);
  - interfaz: `src/squadui.js` (HUD por escuadra, hoja de órdenes con selector de escuadra, panel «Escuadra»), `src/icons.js` (iconos SVG propios), mapa y minimapa (posición en directo o última conocida), elegir un punto en el mapa.
- **U4 hecha (mapa):** `#mapFull` es ahora una capa a pantalla completa por encima de todo (`z-index` 60, fuera de `#app`), con lienzo rectangular a la resolución real, límites del arrastre sobre lo cartografiado, pellizco, un dedo para desplazar y herramientas acercar, alejar, centrar, ajustar a todo, regiones (nombres y % visto), escuadras (lista con «ir»), marcar y cerrar. Al abrirse suelta joystick y cámara (`input._releaseAll`) y oculta `#touch`; Escape cierra. `test-parkour` adaptado (46/46): el mapa semitransparente del anexo M5B queda sustituido por el §11 de la misión.
- test-squad 26/26 y test-crew 23/23 repetidos sin fallos (el fallo de «Reagrupaos» de una pasada anterior no se reprodujo: se vigila).
- **U5 hecha (controles):** iconos SVG en todos los botones (`data-ico`, `src/touchui.js`), rejilla de 3 filas con ATACAR en la 3.ª columna (separado del borde), menú «más» (`#moreMenu`: bengala, farol, mirar atrás, agacharse, piedra, tiza, flecha, mapa, mochila, escuadra, controles), clases de contexto `ctx-*` en `#touch`, arco con **tensado bloqueado** (toque corto < 350 ms; otro toque dispara; ✕ destensa; `input.bowLock`, ajuste `bowTapLock`), sensibilidades de cámara y apuntado en el editor, `btnMore` sustituye a `btnFlare` en el editor (los diseños personalizados viejos lo reciben donde estaba la bengala). Prueba nueva `tools/test-controls6b.mjs` (17/17); `test-mobile` adaptado (bengala desde «más»).
- **U6 hecha (publicación 1):** commit `5e04a14` → `dpl_7PDgv1qZ4fD8ZnhwLmwFtkpWLtrA` (READY), `sw.js` `f6m6b1` comprobado en producción, APK correcta (run 48644946322). Regresión: todo verde salvo `test-camara`, intermitente bajo carga (0 fallos en 11 pasadas aisladas; se vigila).
- Unidades pendientes:
  - U7: auditoría de contenido y sistema de criaturas;
  - U8: especies y población;
  - U9: publicación 2.

## Siguiente acción exacta

U7: auditoría de contenido (`docs/fase6/AUDITORIA_CONTENIDO_M6B1.md`) y sistema de especies: `src/data/species.js` (capa `spec` encima de la variante base), `src/beast3d.js` (siluetas procedurales: cuadrúpedo, reptil, insecto, gólem, reptador), `src/behaviors.js` (10 comportamientos, solo para criaturas con especie: la Región 1 no cambia) y `src/population.js` (encuentros, manadas y guaridas deterministas con RNG propio e ids `${s.id}.p…`, sin tocar el RNG de `worldx`). Después U8 (especies, botín por especie, guaridas en el minimapa) y U9 (métricas, `test-species`, publicación 2).

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
