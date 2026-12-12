# Informe de la misión 7B: clases, habilidades y evolución del personaje

Encargo literal: `docs/continuidad/misiones/M07_B_clases_habilidades.md` (28 puntos y la directriz final). Checkpoints: `docs/continuidad/checkpoints/M07B.md`.

Rama `claude/funny-edison-k3a4i4`. La versión recuperable anterior es la 7A: `95c9f01`, `dpl_HF59yqqtGPVQhfbShYVeKtaijZmG`, `sw.js` `f7a1`.

Hubo dos publicaciones:
- **E1:** commit `3ff1868`, `dpl_6tkB5Lhe5ttNjozcRqH72iWsLzU3`, `f7b1`, APK 49014408290.
- **E2 (cierre):** ver §4.

## 1. Resumen

El corredor elige **clase** al empezar una partida nueva: **Guerrero**, **Arquero** o **Mago**. La elección es para toda la partida.

Cada clase tiene:
- 8–9 habilidades activas y 3 pasivas, con rangos;
- 3 especializaciones (se elige una sola, a nivel 8) con una habilidad propia;
- un árbol con requisitos de nivel y de habilidad previa.

Además hay 6 atributos (FUE, DES, VIT, RES, INT y PRE), que rinden la mitad por encima de 20 y tienen un tope en 50, y un dominio de armas en 16 familias que sube con el uso. Cada nivel nuevo da 1 punto de habilidad y 1 de atributo. Volver a subir un nivel ya alcanzado no da más puntos.

Cómo funcionan las habilidades:
- **Son golpes y proyectiles de verdad, del mismo motor que el combate de la 7A:**
  - los golpes del guerrero recorren el arma real;
  - las flechas del arquero se tensan, vuelan, chocan con la piedra y se recogen;
  - los hechizos del mago son proyectiles que no atraviesan muros, y sus llamas son luces del juego que espantan a las criaturas.
- **Coste:** aguante para guerrero y arquero; maná, con su propia barra, para el mago.
- **Ritmo:** cada habilidad tiene su recarga, y entre habilidades hay una recuperación común de 0,6 s.
- **Ranuras:** se juegan desde 4 ranuras del HUD que funcionan con varios dedos a la vez. Las ranuras no se pueden cambiar en pleno combate.

Las partidas de antes de la 7B cargan sin clase. El jugador la elige una vez, con los puntos de sus niveles y sin equipo gratis.

## 2. Qué se hizo, punto por punto

| Punto del encargo | Hecho | Dónde |
|---|---|---|
| 1 Continuidad | Se leyó todo el estado y se auditó lo que había: progresión (nivel, XP), combate de la 7A, `combatkit`, UI y guardado. Nada se reconstruyó: las clases se apoyan en `combatkit.js` (modificadores por fuente, recargas, efectos) y en el combate existente. | `docs/continuidad/checkpoints/M07B.md` |
| 2 Objetivo | Tres clases jugables y distintas, con evolución propia. | — |
| 3 Arquitectura centralizada | Todo lo de las clases es un dato: clases, atributos, habilidades con rangos, especializaciones y dominio. El estado vive en `p.cls` y se guarda solo. `apply()` recalcula los modificadores por fuente (atributos, rasgo innato, afinidad, pasivas, especialización y dominio), y nada derivado se guarda. | `src/data/classes.js`, `src/classes.js`, `src/combatkit.js` |
| 4 Selección | Tarjetas en «Nueva partida»: emblema, atributos base, estilo, puntos fuertes y débiles, y equipo inicial. Ya no se cambia. Cooperativo y expedición usan la última clase elegida en portada, sin tocar las 3 ranuras individuales. | `src/skillui.js`, `src/ui.js` |
| 5 Guerrero | 8 activas: golpe poderoso, embestida, ataque circular, ruptura de armadura, contraataque, golpe aturdidor, defensa reforzada y segundo aliento. 3 pasivas: piel dura, brazo firme y sed de combate. Rasgo innato (E2): +4 de vida por nivel, −10 % de daño recibido, aguante +25 % más rápido, golpes −15 % de coste, aplomo (un golpe recibido no corta el suyo ya lanzado) y remate (+50 % cuerpo a cuerpo a lo que tiene menos del 30 % de vida). | `src/skills.js`, `src/data/classes.js` |
| 6 Especializaciones del guerrero | Guardián (baluarte: provoca y protege), Berserker (furia) y Maestro de armas (danza de acero), cada una con sus modificadores. | `src/specskills.js` |
| 7 Arquero | 9 activas: disparo preciso, cargado, rápido, flechas múltiples, perforante, debilitador, distracción, evasión rápida y disparo en movimiento. Los disparos son flechas reales que gastan munición y se tensan de 0,22 a 0,85 s. 3 pasivas: pulso firme, flechas cuidadas y pies ligeros. | `src/skills.js` |
| 8 Especializaciones del arquero | Tirador (tiro certero), Cazador (trampa de cazador; más daño a las especies de las Ruinas) y Arquero de combate (patada y salto). | `src/specskills.js` |
| 9 Mago | 8 activas: proyectil mágico, bola de fuego (quema y deja llamas que alumbran y espantan), descarga eléctrica (encadenada, con línea de visión), lanza de hielo, barrera, onda de choque, círculo arcano y ralentización. 3 pasivas: reserva arcana, flujo y canalizador. Maná con su barra y regeneración; sin maná le queda el bastón. Bastones nuevos en el catálogo. | `src/spells.js`, `src/data/items.js` |
| 10 Especializaciones del mago | Piromante (muro de fuego), Crionista (prisión de hielo) y Arcanista (sobrecarga; maná +25 % más rápido y recargas −10 %). | `src/specskills.js` |
| 11 Activas | Cada una sale de verdad, cuesta, entra en recarga y hace algo medible: `test-clases` §2, una por una en las tres clases. | `tools/test-clases.mjs` |
| 12 Pasivas | Modificadores con topes (`PASSIVE_CAPS`), recalculados en `apply()`. | `src/classes.js` |
| 13 Árboles | Requisitos de nivel y de habilidad previa. Panel con zoom. En apaisado bajo (móvil), árbol y detalle quedan lado a lado (E2). | `src/skillui.js`, `styles.css` |
| 14 Evolución | Rangos 1–3 por habilidad, con texto por rango (daño, alcance, efectos extra). Los puntos se gastan en rangos o en habilidades nuevas. | `src/data/classes.js` |
| 15 Atributos | 6 atributos con efectos medibles (`test-clases`: FUE sube el daño y VIT la vida, y las cifras del panel coinciden con las reales). | `src/classes.js` |
| 16 Experiencia y niveles | XP sin abuso: matar algo muy inferior apenas da experiencia (`killXpFactor`). Los puntos van por nivel nuevo (`peak`), así que perder un nivel y recuperarlo no da puntos extra. | `src/classes.js` |
| 17 Dominio de armas | 16 familias que suben con el uso (de puños a magia) y dan pequeños bonus. Se guarda. | `src/classes.js` |
| 18 Equipamiento | Afinidad de clase con familias de armas (por ejemplo, el guerrero con hachas y mazas: +5 % de daño y golpes más baratos). Equipo inicial por clase. Sin equipo gratis en partidas antiguas. | `src/data/classes.js` |
| 19 Configuración | 4 ranuras que se asignan desde el panel, bloqueadas en pleno combate (`test-clases` §7). | `src/classes.js`, `src/skillui.js` |
| 20 Controles | Ranuras en el HUD con recarga, coste, bloqueo y efecto. Multitáctil: un dedo anda y otro lanza (`test-clases` §9). Teclado: 4–7. Panel: P o ✦. | `src/skillui.js`, `src/input.js` |
| 21 Efectos visuales y sonoros | Sprites aditivos reutilizados (sin luces nuevas, salvo las llamas, que usan el sistema de luces existente) y sonidos sintetizados por habilidad. | `src/skillfx3d.js`, `src/audio.js` |
| 22 Equilibrio | Ver §3.2: duelos en el juego real contra los 5 tipos de criatura a nivel 6 y 14, y escenarios de manada, pasillo, noche y Custodio. Cambios hechos: recuperación común, tensado real, cifras, aguante al dolor de las criaturas y rasgo innato del guerrero. **Quedan dos desajustes medidos (§5).** | `tools/test-equilibrio.mjs`, `docs/fase7/equilibrio_m7b.txt` |
| 23 Cuatro dificultades | Probado con muertes reales en las cuatro (`test-clases` §11). La clase, los rangos, las ranuras, los atributos y la especialización se conservan, y las cifras se recalculan. Al recargar no se puede cambiar ni la clase ni la dificultad. Pesadilla borra la partida. Las penalizaciones de cada dificultad (piezas, mochila…) siguen aplicándose. | `tools/test-clases.mjs` |
| 24 Persistencia y online | `p.cls` se guarda entero (clase, especialización, atributos, puntos, rangos, ranuras y dominio); nivel y experiencia ya se guardaban (`test-clases` §8a). Para la red, cada uso emite `skill.used` `{id, x, y, dir}` y cada efecto visible es un registro plano (`skills.fx`), así que reenviar ambos lo reproduce en otro cliente. El cooperativo existente no cambia, y no hay sistema masivo. | `src/save.js`, `src/combatkit.js`, `src/skills.js` |
| 25 Recursos y rendimiento | **Ningún recurso externo nuevo:** iconos SVG propios en el código, bastones con el generador procedural de armas, efectos con sprites reutilizados y sonidos sintetizados. Se siguen usando los clips CC0 de Quaternius de siempre. Sin luces dinámicas nuevas, salvo las llamas del mago, que entran en el presupuesto de luces del juego. **Rendimiento en móvil físico: sin medir.** | — |
| 26 Entregas | E1 publicada; E2 publicada al cierre (§4). | — |
| 27 Verificación | Ver §3. | — |
| 28 Cierre | Este informe, el estado y el punto de reanudación. | — |

## 3. Pruebas

> Todo lo de aquí son **pruebas automáticas** (Node y Chrome sin pantalla, con SwiftShader). **Nada se ha probado en un móvil físico.**

### 3.1 Clases

`tools/test-clases.mjs`, verde en las tres clases. Comprueba:
- datos;
- atributos (rendimiento decreciente);
- XP sin abuso;
- partida nueva con su equipo;
- cada activa: sale, cuesta, recarga y tiene efecto medible;
- habilidades especiales (bola de fuego, barrera, hechizos contra muros, flechas múltiples y su choque con la piedra);
- puntos por nivel;
- atributos medibles;
- ranuras bloqueadas en combate;
- recuperación común;
- las 9 especializaciones (nivel 8, una sola vez, su habilidad sale y hace efecto);
- guardar y cargar;
- partida antigua (clase pendiente, una sola elección, sin equipo gratis);
- HUD multitáctil;
- muerte en las 4 dificultades.

### 3.2 Equilibrio

`tools/test-equilibrio.mjs` (resultado completo: `docs/fase7/equilibrio_m7b.txt`) simula duelos en el juego real a paso fijo: la IA de la criatura ataca de verdad. El corredor lo lleva un bot sencillo e igual para las tres clases:
- se encara y se acerca o mantiene distancia según su clase;
- corre (gastando aguante) tras lo que huye;
- no lanza golpes «cansados»;
- usa sus ranuras cuando están listas.

En los escenarios, además, se cubre cuando una criatura anuncia un golpe y guarda aguante para ello. Contra el Custodio:
- esquiva al final del aviso;
- salta la onda;
- le rodea hasta la espalda (o entra cuando queda expuesto);
- se cura con botiquines.

Cada duelo se repite 2 veces, cada una con su propio azar.

| Criterio | Nivel 6 | Nivel 14 |
|---|---|---|
| 1 Ninguna clase es mejor en tiempo y vida contra todas | ✅ | ✅ |
| 2 Cada clase es la mejor en algún duelo | ✅ | ✅ |
| 3 Todas sobreviven a un Griever común | ✅ | ✅ |
| 4 Tiempo medio ≤ ×1,8 del más rápido | ❌ guerrero 5,8 s · arquero 1,9 s · mago 3,3 s | ✅ guerrero 3,1 s · arquero 2,3 s · mago 2,5 s |
| 6 Todas superan manada (en abierto o en pasillo), corredor estrecho, noche y, a nivel 14, el Custodio | ✅ | ❌ el guerrero pierde la manada en esta ejecución (en la anterior la ganó en el pasillo: 17,6 s) |
| 5 Sin errores de página | ✅ | ✅ |

**Custodio a nivel 14:** las tres clases lo vencen (guerrero 26,7 s, arquero 34,8 s, mago 38,2 s). La progresión principal se puede completar con cualquier clase en estas condiciones.

### 3.3 Regresión

REGRESION_PENDIENTE

## 4. Publicación

PUBLICACION_PENDIENTE

## 5. Problemas conocidos y abiertos

- **P-M7B-2 (equilibrio, medido):**
  - **Nivel 6:** el guerrero es el más lento (×3 del arquero en tiempo medio). Sus duelos son bimodales: o mata en 1–3 s, o la criatura huye herida (al 30 %), se regenera y la persecución se alarga a 10–12 s. El arquero la remata a distancia.
  - **Nivel 14:** contra una manada de tres el guerrero gana unas veces y pierde otras.
  - **Cómo leer las cifras:** el bot dispara y retrocede a la vez de forma perfecta, cosa que en un móvil cuesta más. Las cifras son útiles para comparar, no son la experiencia real. Para seguir: un remate a distancia corta para el guerrero o revisar la huida herida de las criaturas.
- **P-M7B-1 (`test-camara` «farol no recompila», intermitente):** el número de programas de sombreado varía entre 70 y 110 entre ejecuciones; pasa 6 de 6 en bucle y falla a veces bajo carga.
- `test-eco` y `test-criaturas`: fallos sueltos bajo carga, verdes al repetirlos solos (ya conocidos).
- P-M7A-1 (`test-xnav`, intermitente) sigue abierto.
- **Nada se ha probado en un móvil físico** (ni controles, ni rendimiento, ni legibilidad del panel en una pantalla real).

## 6. Arreglos de fallos que no eran de la 7B

- `grips.js`: pasar en el mismo instante de un arma que se desenvaina a otra sin postura de desenvainar rompía el cuadro (error «reading 'at'»).
- `boss.js`: un aturdimiento, una parada o una cadena de rayos ponían `gr.atk` a null y el Custodio rompía el cuadro (`gr.atk.t` sobre null). Pasaba también con la parada de la 7A. Ahora sus golpes no se interrumpen, y `test-boss` tiene una prueba nueva (falla con el código anterior y pasa con el nuevo).
- El chip del arma decía «Machete» con cualquier arma del catálogo M6A (E1).
