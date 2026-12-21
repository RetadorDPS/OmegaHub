# EXP-01B · Verticalidad transitable de la Región 3

Código: `src/vertical.js` (lógica), estilos `loft` y `balcon` en `src/parkour3d.js` (dibujo). Prueba: `node tools/test-vertical.mjs`, 16/16. Capturas: `docs/exp01b/vertical-*.jpg`.

## Qué faltaba

La R3 ya tenía muros de 14 a 29 u, abismos con puentes y las estructuras genéricas de parkour, que se trepan. El encargo (§3, §5-B, §5-E) pedía además **escaleras monumentales, balcones** y **construcciones de varias plantas**.

- `worldx3.js` marcaba las posadas, los almacenes y una de cada cuatro casas del Distrito como de dos plantas (`b.storeys = 2`), con muros de 12 en lugar de 6. Dejaba la escalera para «la capa de parkour», pero nadie la había puesto: la segunda planta no existía.
- No había ninguna escalera que se subiera andando.

## Qué hay ahora

| Dónde | Qué | Altura | Peldaños |
|---|---|---|---|
| Distrito Sepultado | En cada casa de dos plantas donde cabe: **escalera interior** y **planta alta de madera** (tablero, vigas, pies derechos y barandilla con hueco en la llegada) apoyada en un muro, lejos de la puerta. Si el muro entero no está libre, la planta ocupa un tramo de 10 u junto a una esquina, con barandilla también en el canto que queda al aire. Arriba hay un cofre o unos restos, una vez por partida. | 3,2 u | 7 × 0,4 u |
| Avenida de los Colosos | 2 **escalinatas monumentales** de 4 u de ancho hasta un **balcón** de piedra pegado al muro (cuerpo macizo, cornisa, ménsulas y pretil), con mirador de 70 u. El pretil sigue por los cantos que no tocan muro. | 3,6 u | 8 × 0,4 u |
| Murallas Huecas | 2 **adarves** con escalinata de 2,6 u y mirador de 55 u. | 3,6 u | 8 × 0,4 u |
| Galerías | 1 **balconada** con escalinata de 2,4 u y mirador de 45 u. | 3,6 u | 8 × 0,4 u |

Cifras en 10 semillas:
- 87 de 140 casas de dos plantas tienen escalera y planta alta. Las demás no caben (miden menos de 6 × 10 u por dentro), o tienen dentro un recurso, una grieta secreta, un puesto, una guarida o un alijo de criaturas, o una puerta demasiado cerca.
- 34 balcones y adarves.
- 121 escaleras con 881 peldaños.
- Antes de la regresión eran 92 casas y 37 balcones. Al proteger también las criaturas y el vestido bajaron a 75 casas; con los tramos de 10 u se recuperaron hasta 87.

## Cómo funciona

- **Son rasgos de la capa de parkour** (`w.pk`):
  - cada peldaño es un `LOW` de 0,4 u más que el anterior (huella de 0,7 u). El jugador sube sin saltar, porque `MOVE.step` es 0,42;
  - la planta alta y el balcón son `PLAT`. Las criaturas no suben (`blocked` las para), igual que en las torres y los estrados que ya existían.
- **Se coloca lo último** de `World.build` (`w.vertical`), con azar propio `vertical:<semilla>`. No se mueve nada de lo anterior: rejilla, rasgos, sitios y cofres de la capa de parkour (sus ids siguen igual), vestido, refugios, población y espacios interiores. La prueba lo compara con `World.noVertical` en las 10 semillas. Por eso **las partidas guardadas** encuentran lo mismo de siempre, y los cofres nuevos (`pk_v_*`) se guardan en `pkTaken` como los demás.
- **No tapa nada:**
  - ni puertas, portones o refugios;
  - ni objetos ni trampas del vestido, puestos de habitantes o recursos;
  - ni criaturas: apariciones de la población y de la expansión (`w.xspawns`), guaridas y alijos. La regresión encontró dos apariciones de `r03.s05` debajo de una plancha (`test-species`) y un balcón encima de una criatura de las Galerías (`test-sectors`, semilla 31337). Ahora la prueba también lo comprueba;
  - ni rondas del Verdugo, salas secretas o espacios interiores.
  
  Los matorrales y rocas del bioma que quedan debajo se apartan, como hace el vestido.
- **No cierra calles:**
  - la planta alta sólo va apoyada en un muro de verdad en todo su largo, porque la prueba encontró una casa abierta por detrás donde la planta cortaba el paso;
  - delante de cada escalinata quedan 5 u de suelo libre;
  - la prueba recorre el suelo de cada sector con y sin las plataformas: todo lo que se alcanzaba se sigue alcanzando.

## Qué comprueba la prueba

1. En Node, con 10 semillas:
   - cobertura;
   - cada escalera se sube andando, punto a punto (`walkStair`);
   - plataforma ≤ 4,6 u y ningún peldaño mayor que un paso;
   - todo queda sobre suelo de la R3, sin montarse sobre otros rasgos ni objetos;
   - puertas libres;
   - las calles siguen conectadas;
   - nada de lo anterior se mueve;
   - es determinista.
2. En el navegador, con la física real del jugador a pasos fijos de 1/30 s:
   - sube andando las 13 escaleras de la partida hasta arriba, sin saltar;
   - las criaturas no suben;
   - el cofre de arriba se alcanza;
   - se sacan 4 capturas;
   - sin errores de JavaScript.

## Para las misiones siguientes

- `w.vertical.houses[]` lleva por cada casa `{ id, role, ok, floor, top, steps, door, site }`; `w.vertical.balconies[]` y `w.vertical.stairs[]` llevan la caja y el recorrido (`path`) de cada escalera.
- La planta alta es un buen sitio para los **habitantes de la EXP-02** (el posadero arriba, el almacén con su desván). Las criaturas no suben, así que es un refugio natural. Aún **no es un refugio de la Vigilia**: no tiene fogata ni cuenta como refugio.
- Las animaciones de subir escaleras de la M13-B pueden engancharse a `standingOn()`, que devuelve el peldaño (`vert: 'escalera' | 'escalinata'`).
- **Coste de dibujo:** cada sitio, sea una escalera con su planta o su balcón, se dibuja como el resto del parkour. Sus piezas se funden en una malla por material (`Bag` de `parkour3d.js`): 3 o 4 mallas por sitio, y sólo se construye cuando el sitio está cerca.
- **Sin medir en un móvil físico.**

## Fallo que ya existía, arreglado de paso

`test-species` exige que toda aparición de criatura esté en suelo libre. Con la semilla 7 (r03.s06, una manada de 4) y la 5 (r04.s01, 3), varias apariciones quedaban **dentro de un obstáculo del bioma** aunque no hubiera escaleras.

- Causa: lo que se talla después de la población (espacios interiores, refugios, vestido) reserva suelo en la capa de biomas con `bio.reserve()`. Ese bloque se rehace, su secuencia de azar se desplaza y puede caer un obstáculo nuevo encima de una aparición ya elegida.
- Cambiar esa secuencia movería los obstáculos de la R2 en las partidas existentes, así que no se ha tocado.
- Arreglo: `Population.settle()` corre al final de `World.build`. Mueve cada aparición que haya quedado en suelo bloqueado al punto libre más cercano de su región, con el mismo id y sin azar, y su encuentro se mueve con ella. En 10 semillas se movieron 7 apariciones, y ninguna queda bloqueada.

