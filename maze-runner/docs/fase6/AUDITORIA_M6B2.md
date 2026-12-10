# Auditoría inicial · Misión 6B, parte 2 (botín, equipamiento, guardianes, progresión, fabricación)

Fecha: 2026-12-10 · Base: commit `3faf78d` (parte 1 cerrada y publicada: `414fde1`, sw `f6m6b2`).
Todo lo de abajo se ha comprobado leyendo el código; donde dice «medido» hay un script detrás.

## 1. Botín

| Pieza | Estado real | Dónde |
|---|---|---|
| Tirada de equipo | `rollLoot(game, source, ctx)` centralizada: fuentes `cache, vault, chest, remains, pk, kill, crate, beast`, rareza por fuente × nivel × `progression.lootChance` de la dificultad; Fácil sin legendarias; mítico sólo en Pesadilla; únicas una vez por partida. | `src/loot.js` |
| Entrega | **Instantánea**: el objeto va directo a la mochila (`give`) y sale un aviso. Nada queda en el suelo. Sólo existen bolsas físicas para la mochila perdida al morir (`lostpack`) y para la bolsa de un compañero muerto (`crewpack`, M6B‑1). | `loot.js`, `game.js` |
| Materiales | 4 materiales (`hierro, cuero, aguijon, circuito`) + 3 reliquias (`esquirla, corazon, sello`). Las especies sueltan materiales al morir (se suman solos). | `explore.js MATS`, `fauna.js onKill` |
| Niveles territoriales | Dos reglas sueltas: `fauna.lootTier` (8 primeros sectores = básico, máx. raro) y `loot.lootTier` (por nivel del corredor). **No hay una tabla de etapas configurable.** | `fauna.js`, `loot.js` |
| Simulación de tablas | No existe ninguna prueba que tire miles de veces y compruebe el reparto. | — |

## 2. Armas

**Medido** (`WEAPON_DEFS`): **42 armas en 16 familias**, todas con modelo 3D propio procedural (arsenal paramétrico, espadas y arcos del diseñador). Licencias: código propio.

| Familia | n | Familia | n |
|---|---|---|---|
| daga | 3 | maza | 2 |
| cuchillo | 2 | martillo | 3 |
| machete | 2 | bastón | 1 |
| espada corta | 3 | improvisada | 2 |
| espada larga | 4 | lanza | 4 |
| espada pesada | 2 | arco | 4 |
| hacha ligera | 2 | arco pesado | 2 |
| hacha de guerra | 2 | escudo | 4 |

Huecos frente al §7: no hay armas de hueso más allá de la daga, ni lucero, ni hacha de verdugo, ni arco corto de caza, ni escudo de hueso, ni armas del guardián. Las mejoras (`upg`) están preparadas pero sin uso.

## 3. Armaduras

**26 piezas**, pero sólo **5 conjuntos visuales** completos (cabeza, torso, manos, piernas, pies), uno por nivel:

1. Saco y chapa (improvisado, n1).
2. Cuero cosido (n2).
3. Caparazón (n3).
4. Forjado de Brann (hierro, n4).
5. CRUEL «Égida» (excepcional, n5).

A eso se suma una pieza suelta (brazales). Los modelos son procedurales y detallados (`src/designs/{cascos,petos,guantes,pantalones,botas}.js`), con materiales compartidos. Para llegar a 8–12 conjuntos (§8) faltan **al menos 3**: el plan es añadir 6.

## 4. Códigos y huida

- Secuencia de 6 sectores (`sequence.js`) más códigos CRUEL. Si es correcta, el Agujero se abre y empieza la Huida por los túneles de CRUEL (`escape.js`), con oleadas de Grievers.
- Al llegar a la salida se llama a `game.win()`: **la partida termina**, se borra la ranura y sale el epílogo. Esto es justo lo que el §12–13 pide cambiar.
- No hay sala del guardián, ni jefe, ni recompensa garantizada al final.

## 5. Guardianes y jefes

- Guardianes de plaza en las regiones nuevas (`worldx def.guardian`): criaturas normales con ×2,4 de vida. El Acorazado (élite del encargo de Brann).
- **No hay ningún jefe real**: ninguno tiene ataques propios telegrafiados, fases, puntos débiles ni una sala.

## 6. Fabricación, herrería y reparación

- La forja de Brann (`camp.js`) vende piezas forjadas con monedas y materiales, más tres mejoras fijas (templar, remaches, suelas) y flechas de aguijón.
- Reparación básica: «reparar todo» por monedas (`inventory.repairCost`).
- No hay recetas centralizadas, ni fabricación portátil, ni mejoras por niveles, ni fusión. **Es el bloque IV (entrega 2).**

## 7. Diario, bestiario y diagnóstico

- Diario: líneas sueltas (`progress.diary`) y el diario ilustrado de Los Primeros.
- Bestiario: primera vez que ves cada especie (`fauna.st.best`).
- Panel de diagnóstico (EXTRA): FPS, tiempo de fotograma, dibujo, memoria, criaturas e informe copiable.
- **No hay un diario del explorador por regiones**, con criaturas vistas y abatidas, reliquias, guardianes y progreso. **Tampoco hay un catálogo de contenido para el propietario.**

## 8. Escuadra y botín

- Los compañeros (M6B‑1) ya registran cofres y restos, y su botín va a su bolsa (`rollLoot … to:`).
- Al morir sueltan su bolsa (`crewpack`).
- Lo que falta: ver su inventario, darles equipo y recibir lo que encontraron.

## 9. Cooperativo

Sin cambios desde la parte 1: 26/26 en `test-coop`, mensajes troceados, anfitrión con autoridad. La auditoría completa de la sincronización y la propuesta para 4 jugadores van en el bloque V (entrega 2).

## 10. Plan de la entrega 1 (bloques I–III)

| Unidad | Qué | Archivos principales |
|---|---|---|
| U2 | **Botín físico.** Bolsas en el suelo donde cae la criatura, que se distinguen según la rareza, con tope de objetos persistentes y sin desaparecer antes de tiempo. **Etapas territoriales** configurables (`src/data/territory.js`), más el fragmento de reliquia. **Simulación de tablas** (`tools/test-loot.mjs`). | `lootdrop.js` (nuevo), `loot.js`, `fauna.js`, `game.js` |
| U3 | **Equipo nuevo.** De 42 a ≈ 56 armas, con modelos paramétricos nuevos. **6 conjuntos de armadura nuevos con modelo 3D** (explorador, cazador, hueso, guerrero, antiguo y guardián), para 11 conjuntos en total. Repartidos por fuente, región y nivel. | `data/items.js`, `designs/arsenal.js`, `designs/*.js`, `camp.js` |
| U4 | **El legado de los exploradores.** La huida termina en la **Cámara del Guardián**, la primera de una estructura de territorios: pistas, mecanismo, cámara, guardián, recompensa y acceso. Incluye el **primer jefe**, con ataques telegrafiados, aperturas y punto débil, y una **recompensa garantizada**. Después la partida sigue y se migran las partidas antiguas. | `legacy.js` (nuevo), `boss.js` (nuevo), `escape.js`, `game.js` |
| U5 | **Diario del explorador** por regiones. **Catálogo de diagnóstico** para el propietario. **Inventario de los compañeros** (ver, dar y recibir). | `journal.js` (nuevo), `devtools.js`, `squadui.js` |
| U6 | Pruebas, recorridos, regresión, publicación (sw, MazeRunner.html, Vercel, APK) e informe con el inventario real. | — |
