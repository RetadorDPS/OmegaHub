# M5A · Preguntas pendientes heredadas (P-03, P-M4-5, P-M4-6, P-M4-10)

Encargo de la misión 5A: «resolver o documentar con evidencia». Cada punto dice
qué se ha **comprobado**, qué **no se ha podido comprobar** y por qué, y qué
queda en manos del propietario.

## P-03 · Ranking antiguo en Supabase

**Decisión:** se conserva el código, sin borrarlo ni duplicarlo (lo pide la misión).
Los rankings públicos siguen **fuera de alcance**: no se amplía nada.

**Comprobado:**

- **Dónde está el código:**
  - `src/config.js`: URL `https://ccapdpiqawpnqlyumgqh.supabase.co` y clave pública `anon`. No es un secreto; no hay ninguna `service_role` en el repositorio.
  - `src/storage.js`: lectura y escritura de la tabla `leaderboard`.
- **Si el servidor no responde, el juego no se rompe:** las llamadas usan `fetchT`, con tiempo límite, y se cae a la tabla local. Lo cubren las pruebas de siempre: ninguna prueba depende de la red.
- **El proyecto no está en la cuenta conectada:** la herramienta de Supabase de esta sesión solo ve dos proyectos, `retadormarketplace` y `RETADOR-STAGING`. Ninguno es `ccapdpiqawpnqlyumgqh`.
- **La red del contenedor no llega:** el proxy de salida del entorno de los agentes bloquea `ccapdpiqawpnqlyumgqh.supabase.co` con un 403.

**No comprobado:**

- si el proyecto sigue existiendo, si está en pausa o si la tabla tiene datos.

**Qué haría falta para comprobarlo (lo decide el propietario):**

1. Acceso a la organización de Supabase dueña del proyecto: ser miembro o conectar su MCP. Basta con lectura.
2. Permitir ese host en la política de red del entorno.
3. Si no se recupera, la recomendación es dejar el código tal cual. No molesta y cae a lo local. Retirarlo es una decisión de producto, y la misión pide conservarlo.

## P-M4-5 · Nombres de sector que no casan con su bioma

**Resuelto.** Cambian solo las cadenas visibles. Los ids `r02.sNN` no cambian, así que las partidas guardadas siguen valiendo (`test-oldsave` pasa).

| Id | Bioma | Antes | Ahora |
|---|---|---|---|
| r02.s02 | bosque | Los Contrafuertes | El Bosque de los Contrafuertes |
| r02.s04 | fortaleza | Las Grietas | Las Troneras |
| r02.s07 | fortaleza | Las Salas Hundidas | Los Cuarteles Hundidos |
| r02.s11 | bosque | Los Arcos Rotos | Los Arcos Enramados |
| enlace r02.s07-s12 | vertical | Escalera de las Salas | Escalera de los Cuarteles |

- La Región 1 no se toca (`test-sectors` pasa).
- El resto de nombres ya encajaban con su bioma.

## P-M4-6 · Procedencia de `models/nature.glb` y `textures/nat_*`

**Archivos afectados (7):**

- `models/nature.glb`;
- `textures/nat_bark.jpg`, `nat_birch_bark.jpg`, `nat_bush.png`, `nat_flowers.png`, `nat_grass.jpg` y `nat_leaves.png`.

**Evidencia encontrada (sin verificar):** dentro de `assets-originales/naturaleza/AllModels.blend.zip`, las rutas de las texturas apuntan a:

> `C:\Users\Usuario\Desktop\Work\Blender\_FreeModels\Nature\Ultimate Stylized Nature - May 2022\glTF\MapleTree_Bark.jpg`

- El nombre del pack y los nombres de las piezas (`MapleTree_1`, `BirchTree_4`, `DeadTree_1`, `Bush_Large`…) apuntan a un pack gratuito de naturaleza estilizada.
- **No se ha podido confirmar ni el autor ni la licencia.** Por eso **no se declara ninguna licencia**.

**Indicios en buscadores (relevo 3, solo los resultados del buscador, sin abrir las páginas):**

| Fuente (enlace del resultado) | Qué dice el resultado |
|---|---|
| Mensaje de Quaternius en X, `https://twitter.com/quaternius/status/1531767116034097155` | «I just finished the Ultimate Stylized Nature pack! 60+ models you can download COMPLETELY FOR FREE! .Blend, .FBX, .OBJ and glTF formats!». El identificador del mensaje corresponde a finales de mayo o principios de junio de 2022, lo que encaja con «May 2022» en la ruta del .blend. |
| Poly Pizza, `https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr` | «Ultimate Stylized Nature Pack by Quaternius»: más de 60 piezas, con categorías Birch Trees, Maple Trees y Dead Trees (los mismos nombres que en `nature.glb`). |
| Un proyecto de GitHub que usa el pack | Lo acredita como CC0 / dominio público. |

- Encaja con el resto de packs de Quaternius que ya usa el juego: las 6 carpetas de Quaternius de `assets-originales/terceros/` guardan su archivo de licencia (`License.txt` o `License_Standard.txt`) y todos dicen «CC0 1.0 Universal».
- **Aun así, no se ha leído ninguna página ni ningún archivo de licencia de este pack en concreto:** el buscador da resúmenes, y abrir `poly.pizza` o `quaternius.com` falla por DNS en este entorno. Por eso el registro sigue en «Sin documentar».
- **Para cerrarlo:** basta con descargar el pack gratuito desde la página oficial de Quaternius y guardar su `License.txt` en `assets-originales/naturaleza/`. Si dice CC0, se cambia la entrada de `tools/build-licenses.mjs` y se regenera el registro.

**Por qué no se pudo verificar:**

- ni la web del posible autor ni las de terceros (Poly Pizza, OpenGameArt) son accesibles desde el entorno: el proxy solo deja pasar los registros de paquetes (npm, PyPI), y la herramienta de lectura web falla por DNS;
- la sesión intentó añadir un repositorio público de GitHub que podría contener el pack, y el clasificador de permisos lo denegó. No se ha intentado rodear.

**Decisión: sustituto propio, gratuito y compatible, listo y comprobado.** El juego ya no depende del pack:

- **`src/proctex.js` (nuevo):** genera en un lienzo una corteza y un follaje propios. Son deterministas y no gastan el azar del mundo.
- **`src/biome3d.js`:**
  - si `nat_bark.jpg` o `nat_leaves.png` no llegan, el material usa la textura propia;
  - **corrige un fallo real:** sin el pack, los árboles de los biomas se veían como **siluetas negras gigantes**, porque la textura sin cargar se pinta negra. Capturas en `docs/fase5/m5a/natura/`:
    - antes: `antes_sin_pack_arboles_negros.jpg`;
    - pack frente a sustituto: `con_pack_izq_vs_sustituto_natura0_der.jpg`;
    - el Área con `natura=0`: `area_natura0.jpg`;
  - el árbol de sustitución (`_fallbackTree`, completo) tiene ramas y una copa de dos pisos;
  - el árbol barato de lejos (LOD) no cambia.
- **`src/nature3d.js`:** el interruptor `natureEnabled()`. Con `?natura=0` en la dirección, o `localStorage.mr_natura = '0'`, el juego no descarga el pack y usa solo lo propio:
  - en el Área, sus árboles de polígonos;
  - en los biomas, `_fallbackTree` con las texturas propias.

**Por qué el pack sigue activo por defecto:** el pack lo aportó el propietario. Apagarlo por defecto cambia mucho el aspecto de los bosques, y eso es una decisión de producto. El cambio queda a **un interruptor**. Para resolverlo del todo, el propietario puede:

1. **confirmar el origen y la licencia del pack** (por ejemplo, la página del pack o el archivo de licencia que venía en la descarga) y guardar esa prueba en `assets-originales/naturaleza/`, o
2. **ordenar el sustituto por defecto:** cambiar la línea `return localStorage.getItem('mr_natura') !== '0'` por `=== '1'` en `natureEnabled()` y retirar los 7 archivos. Las capturas «natura=0» enseñan cómo quedaría.

El registro de licencias (`docs/LICENCIAS.md` y `docs/licencias.csv`, generados por `tools/build-licenses.mjs`) recoge la pista y el sustituto, y mantiene el estado **«Sin documentar / PENDIENTE»**.

## P-M4-10 · Coste de construir los accesorios de bioma al generar el mundo

**Medición** (Node, CPU del contenedor; no es un móvil):

| Semilla | Mundo completo | Bloques de accesorios | `_place` |
|---|---|---|---|
| 1 (incluye el arranque en frío) | 1095 ms | 337 | 381 ms |
| 42 | 592 ms | 316 | 140 ms |
| 20261105 | 450 ms | 297 | 170 ms |
| 777777 | 565 ms | 316 | 271 ms |

En cada semilla salen unos 26 000–30 000 accesorios y unos 1 600–1 800 obstáculos.

**Análisis:**

- La colocación de la 4B pregunta `bio.blocked()`, que necesita los obstáculos de cada bloque. Los obstáculos y la decoración salen **de la misma secuencia de azar por bloque** (`mulberry(hash32(seed, ix, iy))`).
- Calcular solo los obstáculos obligaría a recorrer igualmente todas las reglas para gastar el mismo azar, así que el ahorro sería pequeño. Cambiar la secuencia **cambiaría el mundo**, y eso está prohibido.
- **El trabajo no se repite:** los bloques calculados al generar se guardan en `bio.chunks`, y `biome3d.js` los reutiliza al dibujar. Construirlos tarde solo movería el coste al juego, en forma de tirones al entrar en zonas nuevas, que en un móvil es peor que al cargar.

**Decisión:** no se cambia nada.

- Ya estaba mitigado en la M4: −12 % de bloques, con el mundo idéntico.
- El inicio de partida completo sigue dentro del ruido.
- Si en un móvil físico se notara, la vía sería repartir la generación en varios fotogramas tras la pantalla de carga, sin alterar el azar. Hoy no hay ninguna medición física que lo justifique.
