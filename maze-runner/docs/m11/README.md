# Misión 11 · Regreso al Maze Runner original y arsenal de alta calidad

**Estado (15-dic-2026):** el **juego original** vuelve a ser la línea principal. La experiencia estilizada (`estilo.html`) sigue disponible como experimento y no se amplía.

| Lote | Contenido | Commit | Despliegue (producción) | sw |
|---|---|---|---|---|
| A | Equipo élite traspasado al original: Yelmo de Pleamar, conjunto del Estuario, Velaria, Égida de Pleamar; armería de pruebas aislada y «👁 Examinar equipo». | `df8d785` | `dpl_9JYxjggNmb6PUkvbWjNiTvS46NCs` | `f7c6-m11-1` |
| B | Las cinco armas forjadas en Blender (este documento). | `51dffc6` | `dpl_DLp2TWyx4HRfc5h4t289dj7kdjY1` (verificado por etag) | `f7c6-m11-2` |
| B.1 | Refinado del Hacha de los Antiguos contra la referencia: dos muescas hondas en vez de dientes de sierra; banda de glifos más sutil. | `82fd289` | `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW` (verificado por etag: `sw.js`, `elite/turquesa.glb`) | `f7c6-m11-3` |
| C | **Armadura del Lobo Áureo** (diseño del propietario, reconstruido a mano en Blender): cinco piezas vestibles, conjuntos por archivo en `elite/equipo.js`, botón en la armería de pruebas. Detalle: **[lobo.md](lobo.md)**. | `40c1c2c` | `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK` (verificado por etag: `sw.js`, `elite/equipo.js`, `elite/lobo.glb`) | `f7c6-m11-4` |

Si hay que volver atrás:
- **de C a B.1:** `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`;
- **de B.1 a B:** `dpl_DLp2TWyx4HRfc5h4t289dj7kdjY1`;
- **del Lote B al A:** `dpl_9JYxjggNmb6PUkvbWjNiTvS46NCs`;
- **del Lote A a lo anterior:** `dpl_kYTumv87fpJ8GgUyCV99ps4Kmc5F` (`30f2844`).

## 1. Derechos de las referencias: versiones originales

El propietario envió una lámina con diez armas y pidió las cinco de arriba.

**No se ha podido comprobar de dónde sale la lámina ni quién tiene sus derechos.** No trae autor, licencia ni enlace, y no consta ninguna autorización para reproducir esos diseños y distribuirlos tal cual.

Por eso, como ordena la misión, se han hecho **versiones originales con fidelidad estilística equivalente**:
- mismo tipo de arma, paleta, rasgos y «sensación»;
- silueta, despiece, ornamento, glifos y proporciones propios;
- todo modelado desde cero en Blender, por código (`tools/elite/*.py`);
- sin texturas ni geometría sacadas de la lámina ni de ningún juego.

La lámina **no se ha subido al repositorio**. Las hojas `cmp_*.jpg` la muestran reducida solo como prueba de comparación interna. Si el propietario confirma que la lámina es suya o tiene licencia, se puede retirar ese recorte o ajustar las formas.

| Referencia (lámina) | Arma en el juego | En qué se parece | En qué difiere a propósito |
|---|---|---|---|
| Espada del abismo | **Hoja del Abismo** (`hoja_abismo`, `abismo.glb`) | Hoja ancha de doble filo, acero oscuro con núcleo esmaltado azul abisal, guarda de oro con gemas. | Contorno propio: punta en escalón y dos mellas en el filo. Chevrones y placas embutidas de diseño propio. Puño de 8 tiras de cuero inclinadas, no helicoidal. Pomo en yunque. Sin calaveras ni motivos de la lámina. |
| Espada de cristal azul | **Hoja de Azur** (`hoja_azur`, `azur.glb`) | Hoja larga de cristal azul facetado, guarda metálica, gema roja, puño rojo. | Sección en diamante con 6 anillos y dos nervios longitudinales propios. Muescas del contorno en otras posiciones. Engaste de oro en rombo y placa de rubí facetada. Pomo octogonal. |
| Hacha de acero oscuro | **Hacha de Hierro Negro** (`hacha_hierro_negro`, `hierro.glb`) | Hacha de guerra a dos manos, cabeza asimétrica de acero pavonado, asta de madera con cuero. | Media luna lobulada con un vaciado en C junto al ojo, pico trasero, cubo cuadrado con dos pletinas remachadas, contera en huso con anilla. Todo de geometría propia. |
| Hacha ancestral turquesa *(categoría excepcional)* | **Hacha de los Antiguos** (`hacha_antiguos`, `turquesa.glb`) | Cabeza de metal turquesa en media luna con muescas, glifos, orbe engastado en plata y cobre, filigrana que baja por el asta, asta lacada con anillos. | Los **cinco glifos son inventados** (no son los de la lámina). Filo en media luna con dos muescas hondas a cincel en otras posiciones. Banda de glifos ligeramente rebajada. Tres garras curvas en el lomo. Volutas de filigrana (plata y cobre) con trazado propio. Remate en cruz de cuatro aletas. Espirales en relieve en el asta. |
| Espada curva de las sombras | **Colmillo de Umbra** (`colmillo_umbra`, `sombra.glb`) | Hoja curva oscura con lomo de llama, vendas turquesa, guarda dorada asimétrica. | Punta de tres lenguas. Cuatro lóbulos angulosos en el lomo. Vena embutida. Falso vano con anillo de cobre. Guarda con gancho y espolón. Pomo en rombo con gemas. |

Las gemas y las runas tienen un emisivo **discreto**: las runas a 0,55, la mitad de lo que tenía Arte 10. El volumen lo dan el modelado y los materiales PBR, no el brillo.

## 2. Pruebas visuales (capturas reales)

Todas salen del juego o del visor con el motor real (three.js r169), en Chromium sin cabeza con **SwiftShader**: GL por software, no una GPU de móvil.

- `cmp_<arma>.jpg` (5 hojas): referencia, después el modelo de cara, en tres cuartos, de canto y en detalle, con luz de día; a la derecha, de noche a la luz de la antorcha. Visor: `tools/m11/vista.html` (`node tools/m11/vista.mjs`).
- `juego_dia_noche_golpe.jpg`, una fila por arma: arma de día, cuerpo de día, arma de noche, cuerpo de noche, y en mitad del golpe dentro de la partida. Partida de ensayo, semilla 4242, perfil alto, «👁 Examinar equipo». Hecho con `tools/m11/juego.mjs` y el guion de la sección 6.
- `arma.jpg`, `cuerpo.jpg`, `golpe.jpg`: las cinco en la mano, de cuerpo entero (el hacha de dos manos se lleva el escudo a la espalda) y a mitad de ataque.
- Armaduras élite del Lote A: se ven puestas en todas las capturas de cuerpo.

## 3. En el juego

### 3.1. Estadísticas por familia

Las cinco son de **nivel 5, categoría excepcional**. No son más fuertes que las mejores armas de su nivel: valen por el acabado, no por la ventaja. La durabilidad, el aguante, el ruido y los movimientos son los de su familia.

| Arma | Familia | Peso | Daño | Velocidad | Alcance | Propiedades | Agarre |
|---|---|---|---|---|---|---|---|
| Hoja del Abismo | espada larga | 1,7 kg | 60 | 0,97 | 2,7 | aturdir 0,12 · perforar 0,10 | `blade1h` |
| Hoja de Azur | espada larga | 1,25 kg | 52 | 1,14 | 2,8 | crítico +8 % | `blade1h` |
| Hacha de Hierro Negro | hacha de guerra | 3,6 kg | 80 | 0,70 | 2,9 | aturdir 0,20 · perforar 0,15 | `heavy2h` (escudo a la espalda) |
| Hacha de los Antiguos | hacha ligera | 1,6 kg | 56 | 0,96 | 2,5 | crítico +6 % · sangrado 0,12 | `heavy1h` |
| Colmillo de Umbra | machete | 1,3 kg | 50 | 1,18 | 2,45 | sangrado 0,25 · espalda 0,30 | `blade1h` |

Como referencia, las mejores de nivel 5 que ya había: el Filo del Custodio (62) y el Hacha del verdugo (76).

Además, Velaria tiene ya su propio agarre de espada larga. Antes caía en el genérico.

### 3.2. Progresión y dificultad

- Salen como **botín de las zonas profundas**, igual que cualquier excepcional. Tienen peso 0,5 en `src/loot.js`, rareza y durabilidad.
- **No se venden en tiendas ni son recompensas fijas.**
- La dificultad escala a los enemigos, no a las armas: en Pesadilla pegan lo mismo y cuesta más encontrarlas.
- **Partidas guardadas:** las armas se registran al importar `src/arsenal11.js`, antes de cargar nada, así que un ejemplar guardado nunca se pierde. `test-oldsave` sigue pasando: las partidas de la versión anterior cargan y se juegan sin cambios. Los datos del cooperativo no tocan las tres ranuras individuales (`test-coop-slots`).

### 3.3. Armería de pruebas (aislada)

1. Menú principal → **🧪 Partida de ensayo** (armería completa · **no se guarda**). No toca las ranuras, no puntúa, se juega en dificultad normal y no afecta a Pesadilla ni a ninguna partida.
2. Abrir la **Mochila**. Arriba aparece **«Armería de pruebas:»** con un botón por conjunto: las armaduras élite y cada una de las cinco armas forjadas. Al tocar uno, la pieza se pone al momento.
3. **👁 Examinar equipo** (en la mochila):
   - arrastrar para girar;
   - pellizcar o usar la rueda para acercar o alejar;
   - botones **Cabeza / Cuerpo / Arma** para el encuadre, **⟲** para volver al principio, **+ / −** para el zoom y **✕** para salir.
4. **Tripo 01** (19-dic-2026): en la misma mochila, la fila «Cuerpo (Tripo 01)» cambia el protagonista por Mateo
   o Iria, o le viste Marea. «⚜ Fragua (Tripo)» pone la espada de Codex. Detalle en
   [docs/tripo01/README.md](../tripo01/README.md).
5. Para probar el combate, cerrar la mochila y atacar. El Área tiene sitio de sobra y de noche aparecen criaturas.

## 4. Técnica

- **Modelado:** `tools/elite/{abismo,azur,hierro,turquesa,sombra}.py`. Se ejecutan con bpy (Blender como módulo de Python, gratuito, por PyPI) sobre el DSL de `tools/elite/art.py` y las utilidades de `tools/elite/forja.py`: prismas por anillos, placas con bisel, incrustaciones, remuestreo y simetría. Cada script escribe la versión alta (`elite/<n>.glb`) y la ligera (`elite/<n>-m.glb`, `low=True`).
  ```
  cd <dir de salida> && python run.py tools/elite/art.py <n>
  ```
- **Materiales:** los nombres de malla siguen `parte__material`. `elite/equipo.js` (FORJA) asigna rugosidad, metalicidad y emisivo: acero, oro, cuero, tela, cristal, gema, runa, y la nueva **laca** de las astas pintadas. Los metales reflejan el entorno del juego original (`matlib.metalEnv`). Las mallas `f-*` llevan sombreado plano, para facetas talladas.
- **Integración:**
  - `src/arsenal11.js` (`FORJADAS`) registra cada arma en `WEAPON_DEFS`, `WEAPON_GRIPS` y `registrarArma`. El modelo entra en `SWORD_MODELS` y se monta en el zócalo de la mano como cualquier hoja (también las hachas: `bladeId`).
  - El modelo **se carga solo cuando alguien lleva el arma** o se pide su miniatura, nunca al arrancar.
  - El perfil gráfico **bajo** carga la versión `-m`.
  - La plantilla se carga una vez y se clona, compartiendo la geometría.

### 4.1. Mediciones

**Hechas en SwiftShader: no son un móvil físico.**

| Modelo | Triángulos (alto) | KB (alto) | Triángulos (-m) | KB (-m) |
|---|---|---|---|---|
| abismo | 9.332 | 513 | 4.196 | 205 |
| azur | 6.436 | 375 | 3.726 | 196 |
| hierro | 10.168 | 502 | 3.768 | 151 |
| turquesa | 31.604 | 1.178 | 6.024 | 279 |
| sombra | 10.926 | 510 | 3.924 | 161 |

Coste en escena con el arma en la mano. Partida de ensayo, perfil alto, 960×540, `renderer.info`. La base lleva el arma inicial y la armadura élite del Lote A.

| | Llamadas de dibujo | Triángulos en escena |
|---|---|---|
| base | 214 | 166.936 |
| Abismo | 220 | 166.572 |
| Azur | 222 | 163.676 |
| Hierro Negro | 221 | 167.408 |
| Antiguos | 226 | 188.986 |
| Umbra | 221 | 168.166 |

Cada arma suma entre 6 y 12 llamadas. El Hacha de los Antiguos es la más cara (+22 k triángulos en alto). En perfil bajo usa la versión de 5,8 k.

En perfil **bajo** (versión `-m`), la base está en 199 llamadas y 83.424 triángulos. Con cualquiera de las cinco suben a 205–214 llamadas y a un máximo de 86.748 triángulos (≤ +3,3 k).

**Memoria:** se equiparon Abismo y Umbra alternando 8 veces. Las geometrías y texturas en GPU se quedan fijas en 328 y 130 tras la primera carga de cada una, así que no hay fuga al cambiar de arma.

Los milisegundos por fotograma de SwiftShader (~146 ms) dependen del procesador del servidor, no de una GPU. **No sirven para certificar el rendimiento en un móvil** y no se usan para eso. **Nada de esto se ha probado en un teléfono físico.**

## 5. Pruebas automáticas (Lote B)

Todas con salida 0:
- `test-sectors`, `test-arsenal`, `test-loot`, `test-grips`, `test-lootdrop`, `test-craft`, `test-dev`, `test-combate`;
- `test-clases`, `test-slots`, `test-coop-slots`, `test-difficulty`, `test-estilo`;
- `test-oldsave`: partida de `df8d785`, la producción del Lote A, abierta en el código nuevo;
- `test-singlefile`: `MazeRunner.html` funciona desde `file://`.

En el juego (`tools/m11/juego.mjs`), las cinco armas:
- se equipan desde la mochila de ensayo;
- cargan el modelo forjado en la mano;
- atacan;
- no dan errores de página.

**Fallo conocido y anterior a M11:** `test-equilibrio` falla también en el commit de producción previo (`9b33d66`). Ver el mago a nivel 6 contra el Bruto y el guardián a nivel 14. Es estocástico y de equilibrio de clases, no de estas armas. Queda pendiente arreglarlo.

## 6. Reproducir las capturas

```
# visor (4 vistas + noche); servir maze-runner/ en :8010
BASE=http://127.0.0.1:8010 node tools/m11/vista.mjs <abismo|azur|hierro|turquesa|sombra> salida.png "fy=0.3&noche=1"
# dentro del juego (partida de ensayo); el guion recibe (g, R, inv, shot, frames, equip, wait)
PROFILE=alto node tools/m11/juego.mjs <carpeta> guion.js
```

Ejemplo de guion:
```js
equip('hacha_antiguos');
await wait(2500);
await shot('arma');
g.input.press.attack = true;
g.input.attackHeld = true;
await frames(12);
await shot('golpe');
```
