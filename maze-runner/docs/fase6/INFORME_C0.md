# Informe C0 · Intervención prioritaria: realismo visual, personajes, colisiones y cámara

Fecha: 2026-12-11. Encargo literal: `docs/continuidad/misiones/M06_C0_intervencion_realismo_visual.md`. Auditoría previa: `docs/fase6/AUDITORIA_C0.md`.

**Cómo se ha comprobado.** Todo con pruebas automáticas y capturas en Chrome con SwiftShader (render por software) dentro del entorno de los agentes. **Nada se ha probado en un móvil físico.** Las capturas de trabajo se generan con `tools/shots-c0.mjs` en `_tmp/c0/` y no se suben. Las de este informe están en `docs/fase6/c0_*.jpg`.

Presupuesto: 0 €. No hay recursos nuevos de terceros: se siguen usando los personajes Quaternius (CC0) que ya estaban en el proyecto. Todo lo demás es código propio (sombreadores, geometría procedural y lógica).

## 1. Personajes humanos

| Qué | Cómo | Dónde |
|---|---|---|
| **Fallo antiguo: los Primeros salían calvos y sin barba.** | `look.hairStyle` llegaba como texto (`'long'`, `'bun'`…) y el constructor esperaba una lista. Ahora el texto solo lo usa el cuerpo procedural y los modelos con esqueleto conservan su pelo y su barba. | `actor3d.js` |
| Sentarse y levantarse de golpe. | Transiciones `Sitting_Enter` y `Sitting_Exit` y un estado nuevo `rise`: el Primero se levanta antes de andar y se sienta al llegar. | `camp.js`, `actor3d.js` |
| Cuerpos inertes en reposo. | **Capa de vida** (`src/actorlife.js`), aplicada después de la animación y sin clips nuevos. Respiración con ritmo y amplitud según el esfuerzo (pecho y clavículas). Mirada con prioridades: la amenaza, quien habla, tú, la fogata o vistazos ocasionales. El giro se reparte entre columna, cuello y cabeza (12/33/55 %) con un muelle crítico, sin rebotes. No se retuerce más de 115°: si estás detrás, gira el cuerpo. | `actorlife.js` |
| Piel de plástico. | Dispersión subsuperficial barata (**wrap lighting** con tinte cálido en el terminador). Cambia solo el término difuso directo del sombreador físico de three, con una clave de programa propia y sin texturas nuevas. | `actor3d.js skinShade` |
| Todos con la misma ropa. | **Ropa propia por personaje.** En el Ranger se recolorea la tela con una máscara de saturación calculada en espacio perceptual: el cuero, las hebillas y la piel no cambian. En el Peasant, un tinte normalizado. Los Primeros usan sus `shirt` y `pants`. La escuadra saca camisa y pantalón de su aspecto (un hash estable, el mismo cada vez). El protagonista conserva su ropa. | `actor3d.js clothRecolor` |

No se ha cambiado la malla ni el esqueleto de los personajes. **En esta intervención no se ha hecho una búsqueda nueva de modelos ni de animaciones de terceros.** Queda como trabajo pendiente buscar modelos humanos CC0 de más detalle (cara y manos) con esqueleto compatible y medir su coste en un móvil modesto antes de adoptarlos.

## 2. Agarres de armas y escudos

Se revisaron con capturas las 6 familias en reposo, al andar, al correr, al golpear y al saltar: machete, espada (también la bastarda a dos manos), hacha barbada a dos manos, lanza, arco y machete con escudo de tablas. Ya usaban anclajes por arma (`grips.js`) e **IK de dos huesos** en la mano de apoyo del arma a dos manos, la lanza y el arco. **No hizo falta cambiar nada**: la mano de apoyo del hacha va al mango, el escudo al antebrazo y ninguna hoja atraviesa el cuerpo en esas poses. La herramienta de capturas ya equipa con la API real del inventario (antes llamaba a una función de escudo que no existía).

## 3. Colisiones

| Qué | Cómo |
|---|---|
| **Cuerpos sólidos** (`src/bodies.js`). Jugador, criaturas, escuadra, compañera y Primeros ya no se atraviesan. | Separación posicional una vez por fotograma, después de que todos se muevan. Malla espacial de 4 m, 2 iteraciones, reparto por masas (escala al cubo: un Bruto casi no se mueve) y un tope de empuje de 0,45 m por fotograma. **El empuje nunca mete a nadie en un muro.** Separación determinista si dos cuerpos coinciden. En plena voltereta se pasa entre los cuerpos: sin eso, dos criaturas en un pasillo te encerraban. Los Primeros sentados o trabajando no se mueven, pero tampoco se les atraviesa. |
| **El cuerpo de movimiento y el área de golpe son cosas distintas.** | `bodies.js` solo dice cuánto sitio ocupa cada cuerpo (algo menos que el radio de los muros). Los golpes siguen con su alcance y su área (`combat.js` y `entities.js`). |
| **Pasos bajos.** De pie se metía medio cuerpo en la losa. | El radio del cuerpo pasa de 0,16 a 0,28 m y se despenetra. Te agachas solo con una sonda de techo a 0,5 y 1,0 m, y te levantas solo al salir (`parkour.js`, `player.js`). |

## 4. Parkour natural

Solo cambia lo visual (`parkour3d.js`): las cajas de colisión son las mismas, así que la navegación y las pruebas del parkour no cambian.

- El tronco cilíndrico sobre estacas pasa a ser un **tronco caído** hundido en el suelo, con muñones de ramas, cepa de raíces, musgo y cuñas de piedra.
- El cajón pasa a ser un **sillar caído** con escombro en las esquinas y musgo.
- La roca, de geometría deformada por ruido y con la base aplanada.
- El paso bajo («caseta» de tejado plano negro) pasa a ser un **techo derrumbado**: vigas de pared a pared, un muñón de muro, postes de tronco, escombro y una tabla suelta. El paso sigue libre.
- Barricadas con postes de tronco irregulares y piedras en la base. Musgo oscuro e irregular en ruinas y raíces.

## 5. Suelos

Todo en el sombreador del suelo (`wallshade.js enhanceFloor`), con parámetros por casilla de bioma (`GROUND`) y sin geometría nueva:

- **Antirrepetición**: una segunda lectura de la textura, girada y a otra escala, mezclada con ruido.
- Tierra pisada, humedad y oscurecimiento en las juntas.
- Guijarros con sombra de contacto.
- Hojarasca por manchas.
- Grietas finas y rotas.

Cada bioma tiene su mezcla y los colores se escriben en lineal; antes, escritos en sRGB, salían chillones. Además:

- Alrededor de la fogata hay un **corro de tierra gastada** de 6,8 m con borde irregular, solo en la superficie.
- La fogata lleva 13 **piedras de río** con normales suaves, tizne en la cara del fuego y un lecho de ceniza.

## 6. Cámara en pasillos estrechos

`render3d.js _camCtx`, 8 veces por segundo:

- mide la **anchura del sitio**: el mínimo en 4 ejes, en el sitio y 1,2 m por detrás, sin depender de hacia dónde mires;
- mide los huecos a cada lado;
- busca al rival despierto más cercano.

Con eso, suavizado:

- **Pasillo** (< 3,4 m): la cámara se acerca hasta un 16 %, sube hasta 0,35 m y abre el campo de visión hasta 6°. En un pasillo de 1,5–1,8 m: estrechez 0,8–0,95, campo de visión 72–73° (base 67,7°) y distancia 3,9 m, **sin chocar con la pared**.
- **Pared muy cerca a un lado**: hombro de hasta 0,55 m hacia el lado abierto.
- **Combate**: la mirada se adelanta hasta 1,3 m hacia el rival y, en campo abierto, la cámara se aleja un 10 % y abre el campo de visión 4°.
- Agachado, todo se modera a la mitad.

Esto se suma a lo que ya había: el brazo de cámara con choque contra la geometría, `_camGuard` y la transparencia localizada de lo que tapa al personaje (`test-occlusion`). No se recupera la primera persona.

## 7. Combate en espacios estrechos

**Turnos de ataque según el sitio** (`rules.js attackSlotFree` y `spaceWidth`):

- con menos de 2,3 m de anchura libre en el sitio del jugador, solo ataca **una** criatura a la vez;
- con menos de 3,4 m, dos;
- en pesadilla, una más;
- los demás rondan y esperan su turno.

La anchura se rehace cada 0,25 s o en cuanto el jugador se mueve medio metro. Vale para cualquier ataque contra el jugador, también la embestida o el salto que empiezan a varios metros. Junto con los cuerpos sólidos, las criaturas ya no se apilan sobre ti ni te atraviesan.

## 8. Investigación (técnicas adoptadas)

- **Separación posicional entre cuerpos**, en lugar de física de impulsos, que en pasillos de 3 m y a 30 fps tiembla y empuja a través de los muros.
- **IK de dos huesos** con polo para las manos de apoyo (ya estaba).
- **Wrap lighting** como dispersión subsuperficial barata, sin pasada de desenfoque de piel (demasiado cara para un móvil).
- **Recoloreado por máscara** en lugar de texturas nuevas (0 bytes de descarga más).
- **Antirrepetición** con doble lectura de la textura girada.
- Decorado de suelo **en el sombreador**, sin instancias de geometría.
- Cámara con **sondas de contexto** (anchura, lados, rival) y muelles suaves, como las cámaras de acción en tercera persona actuales.
- **Fichas de ataque** (un número limitado de atacantes a la vez), ajustadas al espacio.

**Modelos nuevos.** No se ha incorporado ningún recurso nuevo. Los personajes siguen siendo los de Quaternius (CC0) que ya usaba el juego.

## 9. Pruebas

- **Nueva `tools/test-c0.mjs` (14 comprobaciones)**:
  - cuerpos sólidos: jugador, criaturas y muros;
  - pelo y barba de los Primeros;
  - ropa propia (escuadra, Primeros y protagonista);
  - piel con dispersión;
  - mirada de un Primero;
  - cámara en un pasillo y en campo abierto;
  - un solo atacante a la vez en un pasillo;
  - suelo por bioma y corro de la fogata;
  - farol atenuado junto a la pared;
  - el botín de un compañero no da experiencia;
  - los 21 estilos de parkour se construyen;
  - consola sin errores.
- `test-parkour` adaptada (paso 4: te agachas solo): 47/47.
- Regresión completa: ver §10.

## 10. Regresión y publicación

**Regresión completa** (prueba automática, SwiftShader): las 44 `tools/test-*.mjs` en serie, más `test-oldsave` contra la 6B2 publicada (`020aaf4`) y contra la M4 (`95cfc79`), más `test-singlefile`.

- **En verde.** Entre otras:
  - `test-c0` 14/14 y `test-parkour` 47/47;
  - `test-grips` 34/34, `test-camara`, `test-occlusion` y `test-perf` 9/9;
  - `test-squad`, `test-crew` (ya no falla a ratos: §8 de la auditoría), `test-coop` 26/26 y `test-coop-slots`;
  - `test-difficulty` 56/56, `test-sectors` (Región 1 idéntica) y `test-nav`;
  - `test-oldsave` contra la M4 y contra la 6B2;
  - `test-singlefile` 5/5.
- **Arreglos en las propias pruebas** (fallaban también con la 6B2 publicada, comprobado):
  - `test-oldsave` no contemplaba una versión anterior que ya trae especies. Las 229 criaturas quedaban intactas (229 → 229), pero la condición esperaba especies «añadidas al final».
  - `test-biomes`, «sin fugas de geometría»: no era una fuga. El vestido guarda los bloques que quedan a 20 m de su alcance (histéresis) y, además, hay cachés acotadas que se llenan la primera vez que se pasa por ciertos sitios. Medido con 4 vueltas, el neto queda quieto (810 → 818 → 820 → 818). Ahora hay una vuelta de calentamiento y se descuentan los bloques retenidos, que se siguen acotando.
- `test-gameplay`: falló una vez por tiempo al arrancar la partida, con la máquina cargada. Repetida dos veces sin otras pruebas: verde.
- **`test-experiencia` sigue fallando en un punto, igual que la 6B2 publicada.** En el modo en solitario hay tramos de más de 150 s sin contenido en El Foso Seco y La Gran Plaza: 175 y 158 s con C0, 182 s con la 6B2 en las mismas condiciones. Es densidad de contenido, no un efecto de C0. Queda como pendiente **P-C0-1** para la 6C (vida del laberinto). El umbral no se ha rebajado.

Comparativas antes/después (SwiftShader, perfil «medio»; las cámaras de antes y después no siempre coinciden):

- `docs/fase6/c0_fogata.jpg`: fogata, cara de Brann y Mara;
- `docs/fase6/c0_parkour.jpg`: tronco, paso bajo y sillar;
- `docs/fase6/c0_suelo_camara.jpg`: suelo del Área, borde de un paso bajo y un pasillo estrecho.

**Publicación:**

- `sw.js` pasa a `VERSION = 'f6c0'`;
- `MazeRunner.html` regenerado (33,2 MB);
- despliegue en Vercel y APK: ver `docs/continuidad/ESTADO_ACTUAL.md`.

## 11. Limitaciones reales

- **Nada probado en un móvil físico.** El rendimiento solo se ha medido con SwiftShader.
- La malla y las animaciones de los personajes son las mismas de antes. La mejora está en pelo, piel, ropa, transiciones y capa de vida, no en anatomía nueva. Las puntas de los dedos siguen algo pálidas en primerísimo plano.
- El parkour no tiene animaciones nuevas de contacto de manos y pies: lo nuevo es el aspecto natural de los obstáculos y el agacharse automático. Siguen las poses de la M5B, ajustadas a la altura del obstáculo.
- Los compañeros no tienen una formación especial para pasillos: los cuerpos sólidos evitan que se solapen y siguen con su lógica de siempre.
- **P-C0-1:** tramos largos sin contenido en solitario en El Foso Seco y La Gran Plaza (`test-experiencia`; ya pasaba en la 6B2).
- En el ataque «encima» del Acechador, la criatura tapa al personaje un momento. Es deliberado y dura poco.
