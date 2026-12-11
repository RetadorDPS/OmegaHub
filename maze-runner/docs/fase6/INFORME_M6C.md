# Informe M6C · El ecosistema vivo del laberinto

Fecha: 2026-12-11. Encargo literal: `docs/continuidad/misiones/M06_C_ecosistema_vivo.md` (33 puntos). Auditoría previa: `docs/fase6/AUDITORIA_M6C.md` (limitaciones L1–L17). Diseño y módulos: `docs/fase6/ECOSISTEMA_M6C.md`. Online: `docs/fase6/ONLINE_ECOSISTEMA_M6C.md`. Recursos: `docs/fase6/RECURSOS_GRATUITOS_M6C.md`.

**Cómo se ha comprobado.** Todo se ha comprobado con pruebas automáticas en Node y en Chrome con SwiftShader (render por software) dentro del entorno de los agentes. El cooperativo se ha probado con dos clientes independientes en el mismo navegador de pruebas (`test-coop`). **Nada se ha probado en un móvil físico.**

Presupuesto: 0 €. No hay recursos nuevos de terceros: todo es código propio procedural.

## Publicaciones

| Entrega | Contenido | Commit | Despliegue | `sw.js` | APK |
|---|---|---|---|---|---|
| 1 (E1) | Ecología: necesidades, caza entre especies, cadáveres, carroña, territorio, luz, olfato, vegetación y rastros | `7d7d117` | `dpl_EuCo3iaRLbGm76y5cMZSBiypf5is` | `f6c1` | run 48827076773 correcta (commit `e4f8f15`, mismo código; la 48826753819 se canceló por el push siguiente) |
| 2 (E2 + E3) | Familias, puntos débiles, heridas, 3 especies nuevas, alfas, director de encuentros, guaridas vivas, enciclopedia, escuadra, simulación lejana, regeneración fuera de la vista, sonido, online, pruebas largas | `70edf0a` | `dpl_J2S97B14S3ZaCd6EQtrPqb6ozkVv` | `f6c2` | run 48845377498 correcta |

## Punto por punto

| § | Punto | Qué hay | Dónde |
|---|---|---|---|
| 1 | Continuidad y publicación automática | Dos entregas publicadas. Cada una pasó la regresión completa, se actualizaron `sw.js`, `MazeRunner.html`, la documentación de continuidad y los puntos de control, y se comprobó en producción. | `checkpoints/M06C.md` |
| 2 | Objetivo principal | Las criaturas comen, cazan, huyen, descansan, pelean por el sitio y dejan rastro, aunque no estés delante. | `ecology.js` |
| 3 | Auditoría | 20 especies jugables y 17 limitaciones (L1–L17), con un plan por entregas. | `AUDITORIA_M6C.md` |
| 4 | Familias | 7 familias con efecto en el juego: daño por tipo de golpe, punto débil y reacción a la herida. | `data/families.js`, `creatures.js` |
| 5 | Inteligencia individual | Necesidades de hambre, cansancio y miedo, que deciden cazar, buscar carroña, descansar o huir. Las presas se cansan al huir. | `ecology.js _needs` |
| 6 | Ciclo de actividad | Los horarios de día y de noche de la 6B1 se mantienen. El hambre sube más deprisa de noche en las especies nocturnas. Agotadas, se van a descansar. | `ecology.js`, `behaviors.js` |
| 7 | Depredadores y presas | 22 parejas que comparten bioma. Cazas reales con el sistema de pelea, cadáver, festín y despiece sin experiencia. Hay un límite de presas por sector y día, y nunca cae la última de su especie en el sector. | `data/ecology.js`, `ecology.js` |
| 8 | Manadas | Decide el jefe y la manada le sigue. Las presas grandes solo se cazan en grupos de 3 o más. La manada come junta. Una manada grande se envalentona ante la luz. | `ecology.js _hunt` |
| 9 | Territorialidad | Rivales que se plantan, gruñen y pelean por el sitio, casi nunca a muerte: el que pierde huye herido. | `ecology.js _rivals` |
| 10 | Percepción | Olfato por especie: te huelen herido o con carne, la lluvia lo tapa, y en el pantano se huele peor. | `ecology.js _smell` |
| 11 | Sigilo | Agachado entre matas, juncos o helechos te ven peor. Nunca eres invisible. | `ecology.js playerCover`, `entities.js` |
| 12 | Luz | Una reacción por especie, de seis posibles: miedo, atracción, curiosidad, furia, parálisis o nada. El encendido brusco cuenta más. Hay habituación: una luz que no cambia deja de asustar un rato. En las cavernas la luz se ve desde más lejos. | `ecology.js _light` |
| 13 | Noche | Los nocturnos cazan solo de noche, el director actúa antes y el olfato pesa más con las especies hambrientas. | `ecology.js`, `encounters.js` |
| 14 | Huellas y señales | Huellas por especie con dirección y antigüedad, sangre de los heridos, huesos, y arañazos y excrementos junto a las guaridas. Se leen al pasar, mejor agachado. Las del alfa delatan su tamaño. | `ecology.js`, `signs3d.js` |
| 15 | Guaridas | Su estado se lee al acercarte (abandonada, dormidos, ocupada o vacía). Botín propio por tipo de guarida (el telar da seda). Saquearla atrae a los dueños. Guaridas nuevas «telar» y «basurero». | `fauna.js`, `fauna3d.js` |
| 16 | Encuentros dinámicos | El director mueve criaturas reales que no ves: una caza que pasa, una manada de paso, un depredador que te huele o una disputa. Nunca crea criaturas. | `encounters.js` |
| 17 | Criaturas excepcionales | Un alfa por bioma, con nombre, más vida y más daño. Avisa al verlo, no es obligatorio, deja trofeo y no vuelve. | `population.js _alphas`, `creatures.js applyAlpha` |
| 18 | Diferencias regionales | Olfato, luz, carroña y disputas cambian por bioma. La población de la capa 2 depende del bioma. | `data/ecology.js BIOME_ECO`, `population.js` |
| 19 | Ataques diferenciados | Ataques nuevos con aviso visual: el hilo de la araña (se alza) y el mordisco venenoso de la serpiente (levanta la cabeza). El escarabajo se enrosca. | `entities.js`, `beast3d.js` |
| 20 | Heridas | Por debajo de la mitad de la vida: cojea, se enfurece, busca el agua, revienta, se enrosca o se agrieta. | `creatures.js afterHit` |
| 21 | Puntos débiles | Por zona (espalda, flanco, vientre o saco) y por momento (siempre, al atacar, aturdida). Avisa la primera vez y lo apunta el diario. | `creatures.js weakHit` |
| 22 | Botín con uso | Seda (vendas y remiendos) y veneno (flechas). Despiece de cadáveres. Trofeo del alfa. Los 8 primeros sectores siguen siendo básicos: la capa 2 solo está en la expansión. | `data/recipes.js`, `fauna.js` |
| 23 | Enciclopedia | Facetas que se desbloquean al verlas, «???» para lo que no has visto y la cuenta «x/y apuntado». | `encyclopedia.js`, `journal.js` |
| 24 | Escuadra | La escuadra comenta el alfa, una caza en curso, un cadáver, huellas frescas o sangre. | `squad.js _ecoLogic` |
| 25 | Población y regeneración | Una baja vuelve a los 2 días, nunca a la vista (si su casa está a menos de 50 m y a la vista, espera). Los alfas no vuelven. Sin granjeo. | `expansion.js _unpark` |
| 26 | Simulación lejana | Niveles de simulación: IA completa cerca (a menos de 90 m), ecología cada 0,25 s y, en cada cambio de día, cazas resueltas en sectores a más de 120 m (como máximo 6 al día, con huesos). | `ecology.js _offscreen` |
| 27 | Sonido | Ya había voces por especie con audio espacial y sonidos lejanos por bioma, más frecuentes de noche y dosificados por el director. Ahora suenan también las peleas entre especies, los gruñidos territoriales y, como chillido lejano, una caza que acaba fuera de tu vista. Tope de voces de criatura: 6 en móvil y 12 en escritorio. | `ecology.js`, `audio/engine.js` |
| 28 | Online | Ids estables, tabla de autoridad (el ecosistema corre en el anfitrión) y qué necesitaría un servidor. No hay MMO. | `ONLINE_ECOSISTEMA_M6C.md`, `coop.js` |
| 29 | Recursos gratuitos | Candidatos con la licencia leída en su página. No se ha incorporado ninguno: no se podían descargar desde este entorno. | `RECURSOS_GRATUITOS_M6C.md` |
| 30 | Rendimiento | La IA de cerca y la ecología solo corren a menos de 90 m. Calcos de rastros instanciados (como máximo 200), telas (como máximo 16) y tope de voces. Un update completo cuesta 1,7–2,0 ms (SwiftShader, sin dibujar, `test-ecolargo`). El tick de ecología cuesta unos 0,2 ms (`test-eco`). | — |
| 31 | Pruebas de experiencia | `test-experiencia` ya pasa: el tramo vacío más largo en solitario es de 110–114 s (antes 175 s; P-C0-1 resuelto). `test-ecolargo`: día y noche completos en las 4 dificultades. | `tools/` |
| 32 | Publicación automática | Dos publicaciones, comprobadas en producción. | arriba |
| 33 | Continuidad e informe | Este informe, `PUNTO_DE_REANUDACION.md`, `ESTADO_ACTUAL.md` y `checkpoints/M06C.md`. | — |

## Pruebas nuevas

| Prueba | Comprobaciones | Qué cubre |
|---|---|---|
| `tools/test-eco.mjs` | 32 | Caza, cadáver, despiece, límite diario, carroña, territorio, 5 reacciones a la luz, olfato, vegetación, rastros, guardado y rendimiento del tick |
| `tools/test-criaturas.mjs` | 40 (16 en Node) | Familias, puntos débiles, heridas, especies nuevas, hilo y veneno, alfas, director, guaridas, render, enciclopedia, simulación lejana, regeneración, regiones, escuadra y voces |
| `tools/test-ecolargo.mjs` | 24 | 820 s de juego (día y noche) en fácil, normal, difícil y pesadilla: sin excepciones, pasa la noche y cambia el día, el ecosistema actúa, sin desbordes, sin extinciones en las 73 parejas sector-especie, y coste del update |

Resultados de `test-ecolargo` (semilla 6060, 820 s por dificultad):

| Dificultad | Cazas cerca | Muertes por caza | Cazas lejanas | Encuentros del director | Máx. cadáveres | Update medio |
|---|---|---|---|---|---|---|
| Fácil | 3 | 9 | 6 | 1 | 2 | 1,83 ms |
| Normal | 4 | 7 | 5 | 3 | 1 | 1,75 ms |
| Difícil | 9 | 8 | 6 | 2 | 1 | 1,96 ms |
| Pesadilla | 5 | 7 | 6 | 4 | 1 | 1,73 ms |

«Muertes por caza» cuenta las presas que han caído en cazas entre criaturas que corren cerca de ti (la cifra puede superar la de cazas: una caza que empezó antes de la medición también cuenta). «Cazas lejanas» son las que resuelve la simulación lejana. En ninguna dificultad desaparece una especie de un sector. Los rastros llegan al tope de 200, que es el límite previsto.

En pesadilla el arnés devolvió la vida al corredor 18 veces: no pelea ni esquiva, y algunos golpes lo matan dentro de un solo paso de simulación. Es una limitación del arnés, no un fallo del juego.

## Errores encontrados y arreglados

- **Agarres:** el pomo de los mandobles rozaba 1,6 cm el muslo del cuerpo femenino al andar y al correr (la tolerancia es 1,5). Además, el banco de agarres medía con un reloj de animación aleatorio, así que la medida variaba de una vez a otra.
- **Director de encuentros:** no arrancaba si el reloj de la partida iba por debajo de 200 s.
- **Proyectiles (fallo de la M5B):** el ácido del escupidor y el hilo nuevo se paraban contra cajas y losas bajas de parkour aunque volaran por encima.
- **Dieta:** la serpiente cazaba ratas sin compartir bioma con ellas.
- **Arnés:** `test-gameplay` daba solo 6 s para arrancar la partida. Con la regresión en marcha se quedaba corto alguna vez; ahora tiene 15 s.
- **Ecología (E1):** las cazas no llegaban a terminar, la luz no despertaba a las criaturas dormidas y el farol hacía huir a los lobos sin parar. Todo arreglado antes de la publicación 1 (detalle en `checkpoints/M06C.md`).

## Lo que no cambia

- La Región 1 (`test-sectors`, 8 semillas).
- El azar del mundo y la población de la capa 1: el hash es idéntico al de la publicación anterior.
- Las partidas guardadas. Los campos nuevos son opcionales y la capa 2 va al final de la lista; `test-oldsave` pasa contra M4 y C0.
- Las 3 ranuras individuales: el cooperativo no las toca.
- Los compañeros NPC de las partidas normales.

## Limitaciones y pendientes

- **Nada probado en un móvil físico.** Los costes son de SwiftShader en un servidor de 4 núcleos.
- **Simulación lejana:** solo resuelve cazas al cambiar de día. No mueve criaturas aparcadas entre sectores.
- **Invitado del cooperativo:** no ve los calcos de rastros ni puede despiezar. El ecosistema corre en el anfitrión.
- **Recursos gratuitos:** los candidatos siguen sin descargar ni medir.
- **Siseo de la serpiente:** no hay muestra propia; usa la voz sintetizada.
- **Alfas:** uno por bioma de la expansión actual (5). Las regiones 3 y 4 siguen sin generar.
- **`test-squad` intermitente** desde antes de la 6C: la orden «Reagrupaos» falla a veces bajo carga. Con el código de la E1 falló 1 de 6 ejecuciones; con la E2, 0 de 6. La E2 no la causa: la criatura de combate de esa prueba no tiene especie.
