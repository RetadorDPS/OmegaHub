# Misión 12 · Unificación del juego, Mateo e Iria, sin clases

19-dic-2026 · rama `ccr-7cc92560-h40v46` · sw `f7c7-m12-1` · versión «v30 · Mateo e Iria».
**Sólo en Preview. Producción sigue en `40c1c2c` (`dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`) hasta que el propietario lo pruebe.**

Preview verificada: `dpl_3R1xCAYHeANPNAh3jAAKAkz6gSnm` (commit `3dbef9a`, READY, sin destino de producción). `sw.js`, `index.html`, `src/tripo01.js`, `src/classes.js` y `src/charview.js` servidos con el mismo md5 que el commit.

Todas las mediciones son de pruebas automáticas en Chrome sin GPU (SwiftShader). **Nada de esto se ha probado en un móvil físico.**

## 1. Auditoría inicial (por qué no se veían los cambios de Tripo)

- Tripo 01 sólo existía en la **partida de ensayo** y en una **Preview** (`dpl_BcLp4hbkrAJJbJNhxURAAn2K7mnR`). Producción no lo tenía.
- La Preview usa otra URL. Además, el service worker de producción (`f7c6-m11-4`) sirve su propia caché, así que el dominio principal nunca enseña lo de una Preview.
- Para ver una versión nueva en un móvil que ya abrió el juego: «¿no carga bien? recargar limpio» al pie del menú, o abrir el enlace de la Preview, que tiene su propio origen.

## 2. Menú y modos

- **Menú principal:**
  - Continuar partida (sólo si hay partida guardada).
  - Nueva partida.
  - Cargar partida.
  - Configuración, que incluye Controles, Ayuda y el modo desarrollador.
- **Fuera de la vista** (código y datos intactos):
  - la partida de ensayo;
  - Umbría y la experiencia estilizada (`estilo.html` sigue funcionando si se abre directamente);
  - la expedición;
  - el cooperativo local (`btnCoop`), las clasificaciones, los enlaces a laboratorios (arte, visual-lab, élite) y el selector de experiencias.
- Los botones antiguos siguen en el DOM dentro de `.t-legacy` (oculto), para que las pruebas y los enlaces internos funcionen.
- El multijugador online y sus datos no se han tocado.

## 3. Selección de personaje (Nueva partida)

- `src/charview.js` añade un visor 3D propio:
  - luz de estudio, suelo y sombra;
  - respiración en reposo;
  - giro automático hasta que el jugador lo toca;
  - arrastre para girar 360° y pellizco o rueda para acercar.
- Al cerrar el visor se libera todo: el contexto WebGL y la plantilla Tripo.
- Personajes disponibles: **Mateo** e **Iria**, ambos de `src/tripo01.js` (`PERSONAJES`).
- Para añadir uno más (hay hueco para tres), basta otra entrada en `PERSONAJES` y su GLB en `models/tripo01/juego/`.
- Se guardan el nombre y la elección (`player.personaje`). La progresión es la misma para los dos.

## 4. Sin clases: progresión universal

Código: `src/data/classes.js` (datos), `src/classes.js` (reglas), `src/skillui.js` (panel «PROGRESIÓN», tecla P) y `src/specskills.js` (misterios nuevos).

### Atributos y niveles

- **Seis atributos** (`ATTRS`): Vitalidad, Resistencia, Fuerza, Destreza, Agilidad y Concentración.
  - **Fuerza** también sube la **carga** antes de ir lastrado.
  - **Agilidad** sube la velocidad, con un tope de ×1,08.
  - Rendimiento decreciente: efecto pleno hasta 20 puntos, la mitad hasta 50 y nada después.
- **Cada nivel nuevo da 1 punto de habilidad y 1 de atributo.** Repetir un nivel ya alcanzado no da nada.

### Experiencia

- La experiencia sale de:
  - bajas, con el factor `killXpFactor`: matar lo muy flojo apenas da;
  - exploración, zonas, guardianes y jefes, secretos y eventos (`progress.discover`).

### Dominio por práctica

- Hay dominio de espadas, hachas y mazas, lanzas, arco y escudo. Sube con golpes y bajas a criaturas reales: un máximo de 6 golpes contados por criatura, y los muñecos no cuentan.
  - El **escudo** sube al bloquear o parar, con un máximo de 4 por criatura.
- Cada grado da daño, velocidad o guardia con esa arma, y **enseña solas las técnicas propias de cada arma** (rango 1 gratis).
- Los rangos superiores se compran con puntos de habilidad.

### Misterios

- Una persona de hoy, sin poderes, despierta capacidades con los **ecos** del Laberinto.
- Los ecos son hitos únicos: primera noche, códigos, inscripciones, Edda, verdades, pasajes secretos, guardianes, cámara de los Primeros, Caídos, Custodio y alfas.
- Cada eco revela misterios nuevos; los que aún no se pueden aprender salen como «???».
- Misterios nuevos:
  - Percepción (sientes a las criaturas a través de las paredes);
  - Filo de eco (espada imbuida);
  - Paso de eco (esquiva corta con invulnerabilidad);
  - Senda oculta (detecta pasajes secretos cercanos);
  - Eco vital (las bajas devuelven energía).
- La **barrera** y los demás hechizos de antes siguen.
- Todo tiene coste de eco o aguante, recarga y requisitos.

### Partidas guardadas

- Las partidas de la 7B con clase conservan:
  - nivel, experiencia y objetos;
  - técnicas y hechizos aprendidos;
  - ranuras y dominio.
- Sus atributos vuelven a la base común y reciben **todos los puntos de sus niveles** para repartir de nuevo.
- Los hechizos que ya sabían les dan los ecos necesarios.
- Las partidas que nunca eligieron clase, y las anteriores a la 7B, reciben sus puntos de habilidad y de atributo.
- Al continuar aparece un aviso que lo explica.

## 5. Marea y Fragua en el equipo real

- **Fragua** (`reward: 'tripo'`) es un arma real del juego: la espada larga de Tripo, con agarre y funda.
- **Marea** (`ARMOR.marea`, torso con `full: true`, 9,5 kg) es una armadura completa. Al ponértela guarda en la mochila las demás piezas de armadura, y al quitártela vuelve el cuerpo elegido.
  - En la mochila hay «Quitar» para las piezas de armadura.
- **Equipo inicial temporal de las partidas nuevas** (`darEquipoTripo`): Fragua en la mano y Marea en la mochila.
- **Partidas ya guardadas:** Configuración → Modo desarrollador → «🌊 Dar Marea y Fragua a la partida en curso».
  - No duplica: si se pulsa dos veces, la segunda dice que ya las tienes.
  - El arma que llevabas pasa a la mochila.
- Más adelante pasarán al botín, a recompensas y a cofres.
- Mientras tanto, `reward: 'tripo'` las deja fuera del botín al azar y de las tiendas.
- **Armaduras de antes** (juego original, élite de Codex y Lobo de Blender):
  - siguen y se ven sobre Mateo e Iria; las capturas de frente muestran Lobo y Estuario bien colocadas;
  - Marea, que es un cuerpo entero, las tapa.
- La bufanda y el retrato del explorador ya no asoman sobre los cuerpos de Tripo.
- La separación de Marea en piezas queda preparada, porque va en su propia ranura con `full`. Partirla exige volver a exportar el modelo: queda pendiente.

## 6. Animación

- Los 65 huesos y las 53 animaciones del protagonista de siempre son los mismos de Tripo 01: respirar, andar, correr, girar, paso lateral, agacharse, saltar, trepar, esquivar, atacar, bloquear, recibir golpe, interactuar y morir.
- **Pies:** las suelas de Tripo se hundían 3,1 cm (Iria), 3,3 cm (Mateo) y 4,1 cm (Marea). Ahora el cuerpo entero sube lo justo (`SUELA` en `tripo01.js`) y queda entre 0,3 y 0,7 cm de apoyo.
- **No medido:** la sincronía del paso con la velocidad sobre los cuerpos de Tripo. La zancada es la del explorador, que ya estaba ajustada (`test-pisada`).

## 7. Rendimiento: antes y después

Mismo equipo, misma semilla 4242, Área de día, 15 s de juego y dos tandas. La medición es de **SwiftShader, no de un móvil.**

| | Producción 40c1c2c (explorador) | M12 (Mateo + Fragua) |
|---|---|---|
| fps medio | 10,1 · 10,5 | 10,1 · 11,5 |
| fotograma p50 / p95 | 94,9 / 115 · 94 / 106 ms | 90,5 / 114 · 87,5 / 97 ms |
| llamadas de dibujo | 204 · 196 | 191 · 183 |
| triángulos por fotograma | 69 112 · 68 283 | 70 243 · 69 164 |
| montón JS | 129 · 112 MB | 133 · 113 MB |
| geometrías / texturas | 703–705 / 128–130 | 720 / 137 |
| mallas visibles del protagonista | 59 | 48 |

- Lectura: el cambio de protagonista cuesta lo mismo que el explorador. Hay unas 13 llamadas de dibujo menos y un 1–2 % más de triángulos.
- La optimización ya aplicada:
  - versiones `-m` (1 950 triángulos para Fragua; mapas de 1 024);
  - carga bajo demanda, y la plantilla se suelta al cambiar de cuerpo;
  - el visor libera su contexto WebGL al cerrarse.
- **No hay** LOD adicional ni compresión nueva en esta misión. El objetivo de 60 fps, o 30 estables, sólo se puede comprobar en un móvil real.

## 8. Pruebas (todas en SwiftShader)

| Prueba | Resultado |
|---|---|
| `test-clases` (reescrita: progresión universal) | 17/17 · 38 habilidades activas salen, cuestan, recargan y hacen algo; migraciones de la 7B |
| `test-sectors` (Región 1 idéntica) | OK, 8 semillas |
| `test-oldsave` (partida de producción `40c1c2c` → M12) | 34/34 |
| `test-arsenal`, `test-grips`, `test-loot`, `test-lootdrop`, `test-craft`, `test-dev`, `test-combate`, `test-slots`, `test-coop-slots`, `test-difficulty`, `test-title-after-run`, `test-squad`, `test-mobile`, `test-devtools`, `test-controls6b`, `test-bowpad`, `test-boss`, `test-expansion`, `test-world`, `test-arte05-gate` | OK |
| `test-estilo` (estilizada fuera del menú, se abre directa) | OK |
| `test-m42-ui` | 37/37 (los controles vuelven a Configuración) |
| `test-journal` | OK (tope de armas actualizado a 72) |
| `test-irion` | OK (comprobación del modelo de Codex actualizada; fallaba también en producción) |
| `test-gameplay` | OK a solas (5,1 fps, igual que producción; con otras pruebas a la vez baja de 5) |
| `build-single` + `test-singlefile` | OK, 47,1 MB (ahora incluye a Mateo, Iria, Marea y Fragua) |
| `test-equilibrio` | **Retirada**: era el equilibrio entre clases, que ya no existen |
| Menú, visor, Marea y Fragua, botón de desarrollo sobre una partida continuada | scripts de `scratchpad/m12` (menu, armor, front, feet, devtripo, bench): sin errores de consola |

Errores arreglados por el camino:

- La Égida de Pleamar no tenía agarre de escudo y el catálogo no reconocía los escudos élite.
- La bufanda del explorador asomaba sobre Mateo e Iria.

## 9. Limitaciones y pendientes

- **Nada probado en un móvil físico:** ni rendimiento ni temperatura (el navegador no da temperatura ni carga de GPU).
- **Interfaz móvil:** se mantiene la de antes (ataque, cuatro ranuras con recarga y coste, cambio de arma y mochila). No se ha rediseñado en esta misión.
- **Cámara:** sigue la tercera persona adaptativa de la C0/C2. El visor de Nueva partida es el que enseña a los personajes de cerca.
- **Sin hacer en esta misión:**
  - técnicas propias nuevas por arma para lanzas y hachas, más allá de las que ya había;
  - colisiones finas de Fragua con el cuerpo;
  - separar Marea en piezas.
- Fragua y Marea son equipo inicial **temporal**: su paso al botín está pendiente.

## 10. Corrección tras la primera prueba del propietario (20-dic-2026)

El propietario no pudo elegir personaje en su móvil: «no me deja deslizar hasta abajo, se queda en el primero».

Causas (reproducidas en Chrome móvil simulado, `scratchpad/m12/nuevapj.mjs` y `scrollrot.mjs`):

1. **Con el móvil en vertical el juego se gira solo** (`html.force-land`, `#app` con `rotate(90deg)`) y **Chrome no desplaza con el dedo ninguna lista dentro de una capa girada**: 0 px en cualquier dirección. Afectaba a todas las ventanas desplazables, no sólo a Nueva partida (Configuración, Cargar, el árbol de habilidades…). Sin giro sí se desplazaba.
2. En «Nueva partida», con el juego girado, las media queries ven el móvil en vertical: una sola columna y el visor 3D ocupaba toda la altura visible. Como el visor se queda los toques (`touch-action: none`, para girarlo), no había nada más que tocar. En horizontal real, el botón «Entrar» quedaba fuera, debajo.

Arreglos:

- `src/rotscroll.js` (nuevo): sólo con el juego girado, el desplazamiento con el dedo se hace a mano (el gesto físico se pasa a los ejes de la capa girada), con inercia; un arrastre no pulsa el botón donde empezó. Salta lo que tiene sus propios gestos (`touch-action: none`: visor, mapa, mandos) y los deslizadores. Sin giro no hace nada.
- `html.flat` (pantalla baja ≤ 560 px, girada o no; `ui.updateOrientation`): «Nueva partida» en tres columnas (visor a toda la altura · personaje, descripción y nombre · dificultad y ranura) y cada columna se desplaza por su cuenta.
- El pie con «Entrar en el laberinto» y «Volver» queda fijo debajo de la ventana (`decorateWindows` saca `.win-foot` del cuerpo desplazable).
- El visor se gira arrastrando en la dirección que el jugador ve como horizontal, también con el juego girado.
- sw `f7c7-m12-2`.

Prueba (`nuevapj.mjs`, 4 tamaños: 390×844 y 360×740 en vertical, 844×390 y 740×360 en horizontal): Mateo, Iria, nombre, dificultad, ranura, visor y «Entrar» se ven y responden a un toque; el visor gira con el dedo; la ranura 3 se alcanza deslizando; tocar Iria y «Entrar» empieza la partida con Iria. 4/4. Sigue siendo una prueba automática en un Chrome simulado, no un móvil físico.
