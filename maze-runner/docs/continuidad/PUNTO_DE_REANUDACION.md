# Punto exacto de reanudación

> **[2026-12-10] MISIÓN 6B, PARTE 2, EN EJECUCIÓN.** Encargo completo (1–45 + directriz final) en `misiones/M06_B2_botin_equipamiento_guardianes.md`.
> - Hay **dos entregas publicadas**: (1) botín, equipamiento, progresión y primer guardián (bloques I–III); (2) fabricación, herrería, mejoras, online, rendimiento y cierre (bloques IV–VII).
> - Auditoría: `docs/fase6/AUDITORIA_M6B2.md`, con el plan U2–U6 de la entrega 1.
> - **Hecho (U2–U3):** botín físico en bolsas (`src/lootdrop.js`, `src/lootdrop3d.js`), etapas territoriales (`src/data/territory.js`, `rollLootAt`), sangrado y quemadura de armas, **60 armas** (18 nuevas con modelo propio en `src/designs/arsenal.js` y agarre en `src/data/grips.js`) y **11 conjuntos de armadura** (`src/data/armorsets.js`; 6 nuevos de 5 piezas con modelo en `src/designs/*.js`, foto en `docs/fase6/m6b2_conjuntos.png`). Pruebas: `test-loot`, `test-lootdrop`, `test-arsenal`, `test-grips`, `test-oldsave` y `test-sectors` OK.
> - **Hecho (U4):** la Huida ya no termina la partida. La salida de CRUEL lleva a la **Cámara del Custodio**, tallada en roca maciza del subsuelo y fuera de la Región 1 (`src/legacyworld.js`: sin azar y después de todo lo demás).
>   - Recorrido: sala antigua con mural y restos del explorador → sello de seis ranuras → reja → cámara → **Custodio de la Cámara**.
>   - El jefe (`src/boss.js`, modelo `src/boss3d.js`) tiene cuatro ataques telegrafiados (mazazo, barrido, embestida y, en la fase 2, onda), aperturas y núcleo débil en la espalda.
>   - El Arcón da cinco piezas del Custodio una sola vez. El montacargas sube a la etapa 1.
>   - Flujo y guardado en `src/legacy.js`. Si mueres, el panel del Agujero ofrece la escalera de vuelta.
>   - Corregido un fallo antiguo: un golpe que remataba contra una coraza no contaba la baja ni soltaba botín (`combat.js`).
>   - Pruebas: `test-boss` (37/37); adaptadas `test-escape` y `test-gameplay` (la marca de la clasificación se apunta al llegar a la cámara).
> - **Hecho (U5):** el diario del explorador (`src/journal.js`, pestaña «Exploración» de la Bitácora: solo lo descubierto, sin nombrar lo desconocido), el catálogo de diagnóstico del propietario (`src/catalog.js`, `tools/catalog.mjs` y el botón «Catálogo de contenido» de `?dev=1`; solo lee, no cambia la partida), y la escuadra: «Coger» una pieza suelta de su bolsa, «Guardar en su bolsa» al darle equipo (`crew.giveInst` / `crew.takeEntry`, sin duplicados) y la experiencia del Custodio repartida con los compañeros que están en la cámara. Prueba `tools/test-journal.mjs`: todo correcto.
> - **Hecho (U6):** regresión completa (41 pruebas) en verde. `test-biomes` falló una vez por carga y pasó sola; `test-expedition` se colgaba en el paso 13 porque el paseo del arnés no saltaba un obstáculo bajo de parkour del Área (dependía de los fps; no era un fallo del juego) y ahora pasa 13/13. Además: recorrido real `tools/test-walk6b2.mjs` (125 contenedores, unas 186 bajas, etapas y topes correctos); arreglados el legendario en la etapa temprana, la falta de equipo en las bajas tempranas (`EARLY_KILL_GEAR` y piedad de la primera pieza) y la colisión de claves `fragmento`, ahora `vestigio`. sw `f6m6b3`; MazeRunner.html regenerado (test-singlefile OK). Informe: `docs/fase6/INFORME_M6B2.md`.
> - **ENTREGA 1 PUBLICADA:** commit `5c672ac` → `dpl_CYzeqJKyrjixvSeBtAwngmKBvaC5` (READY), sw `f6m6b3` comprobado en producción, APK correcta (run 48730685988).
> - **Entrega 2, E2-U1 hecha (fabricación conectada):** panel «⚒ Fabricar» (`src/craftui.js`, `#panelCraft`, entrada en el menú «más» y en la mochila) con pestañas fabricar/reparar/mejorar/fundir; estaciones portátil, banco (hoguera o forja) y forja (Área o yunque); objetos nuevos que funcionan: piedra de afilar, remiendos, **cepo** y **antorcha clavada** (`src/snares.js`, guardado `snares`); flechas reforzada (empuja) y luminosa (luz de 45 s); farol reforzado seleccionable, lentes y celdas (`src/lightsources.js`); mejoras +N sumadas en `src/gearcalc.js` dentro de los topes. Prueba nueva `tools/test-craft.mjs`.
> - **E2-U2 hecha:** huesos de las bestias y de las guaridas (`species.js`, al final de las listas de botín); **yunques visibles** en la antesala de la cámara y en los campamentos, siempre en suelo libre (`anvils()` en `src/crafting.js`, modelo en `SnareView`); **diagnóstico ampliado** (`src/diag.js`: compañeros, luces dinámicas, cepos, eventos del juego, botón «Marcar» y comparación antes/después en el informe). Errores arreglados: la bengala de un alijo iba a la mochila como objeto inservible (ahora al contador, con migración al cargar en `save.js`); el yunque de la cámara estaba en NaN (`ante` es un rectángulo); `setListener` del audio ya no lanza con posiciones no finitas. `test-controls6b` adaptado (12 acciones en «más»). test-craft: todo correcto (12 bloques).
> - **E2-U3 en curso (cierre):**
>   - hecha la prueba de experiencia completa (`tools/test-experiencia.mjs`, `docs/fase6/EXPERIENCIA_M6B2.md`);
>   - el catálogo de contenido cuenta la fabricación;
>   - sw `f6m6b4`; MazeRunner.html regenerado (143 módulos);
>   - regresión final completa en verde (44 pruebas y partidas antiguas de 3 versiones), salvo `test-expedition`: tenía dos fallos intermitentes del arnés, ya corregidos (un punto de la ruta dentro de la hoguera del Área y una criatura que huía con la vida a 1); se está repitiendo para confirmarlo.
>   - Falta: `test-singlefile`, `bench-fps`, commit, despliegue, verificación en producción, APK, rellenar `{{E2_*}}` en `docs/fase6/INFORME_M6B2.md` y el mensaje final.
> - Mensaje final exacto, sólo al terminar las dos entregas: «MISIÓN 6B COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 6C: ecosistemas avanzados, nuevas criaturas, inteligencia animal, encuentros especiales y expansión de la vida del laberinto». **No empezar la 6C.**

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
