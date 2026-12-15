# Arte 10 · Arsenal épico — traspaso de Codex a Claude Code

Documento de continuidad. Codex o Claude retoman desde aquí sin repetir trabajo.

## 1. Qué había antes del traspaso (verificado el 15-dic-2026)

- **Último commit de Codex en GitHub:** `fec4655` (Umbría 08, 14-dic).
- **No existe ninguna rama, commit, documento, despliegue de Vercel ni artefacto de Arte 10 (ni de Arte 09).**
  Comprobado con `git ls-remote`, las referencias de pull, `git log --all --grep`, la lista de despliegues del proyecto y la de artefactos.
- **El trabajo de Arte 10 se quedó en el entorno de Codex y no se ha podido recuperar.** Eso incluye las armaduras nuevas que vio el propietario.
  Codex debe subirlo (o recrearlo) con `tools/elite/*.py` cuando vuelva.
- **Recurso de Codex más cercano que sí está en GitHub:** Élite 03 (`codex/elite-visual-03`, `f0da3cb`). Ya estaba en la rama de Claude, byte a byte, desde `282e525`:
  - `elite/helm|harness|sword(-m).glb`;
  - los mapas `alloy|leather|weave|scales|skin`;
  - `elite/actors.js`;
  - los generadores de Blender `tools/elite/*.py` (DSL `art.py`).

  Hasta hoy sólo se veía en `elite.html`.
- **Fuera de alcance:** `santuario-guardian-01` y `visual-lab-02` tocan el juego original (`src/game.js`, `main.js`). No se fusionan.

## 2. Lote 1 · publicado

**Qué se ha hecho**

| Pieza | Origen | Estado |
|---|---|---|
| Yelmo de Pleamar | Codex · Élite 03 | Equipable (ranura cabeza). Tapa cara y pelo; al quitarlo vuelven |
| Arnés del Estuario (coraza, hombreras, capa) | Codex · Élite 03 | Equipable (torso) |
| Guanteletes del Estuario | Codex · Élite 03 (repartido por huesos) | Equipable (manos) |
| Quijotes del Estuario | Codex · Élite 03 | Equipable (piernas) |
| Escarpes del Estuario | Codex · Élite 03 | Equipable (pies) |
| Velaria | Codex · Élite 03 | Espada larga, tier 5, en `SWORD_MODELS`/`WEAPON_DEFS` |
| **Égida de Pleamar** | **Claude** · `tools/elite/shield.py` con el DSL de Codex | Escudo nuevo, 11 769 / 2 982 vértices (alto / -m) |

![Égida de Pleamar](egida-pleamar.jpg)

**Qué cambia al jugar**

- **Equipo inicial** de la experiencia estilizada: el conjunto completo del Estuario, Velaria y la Égida.
  - Defensa 49 % frente al tope del 62 %, y carga «pesada»: no es invulnerable.
- **Partidas estilizadas anteriores:** reciben el arsenal en «poseídos» (`regaloElite`) sin cambiar lo que llevan puesto.
- **Partidas del juego original:** no se tocan (comprobado por `test-estilo`).
- **Armería del Área:**
  - pestaña nueva y gratuita «Élite · pruebas», con el Estuario, el Alba, Velaria, la Égida, la Promesa y la Aguja del Alba;
  - un maniquí lleva el Estuario.
- **Las piezas se combinan libremente:** casco del Alba con arnés del Estuario, Pleamar con coraza del Alba…
- **Error antiguo corregido:** desde la M09 el escudo nunca se veía en la experiencia estilizada, porque `pose()` no pasaba `p.shieldId` al actor.

**Capturas** (cámara del jugador, SwiftShader):

- [Antes y después](comparacion.jpg) — la fila de arriba es la M09;
- [guardia, golpe, golpe fuerte, carrera y salto](poses.jpg);
- [arco y bastón](arco-baston.jpg);
- [combinaciones](combinar.jpg);
- [móvil horizontal en calidad ligera](movil-ligera.jpg);
- [cinco personajes equipados](cinco-equipados.jpg).

### Técnica

**Blender sin coste.** `bpy` 5.3.1 se instala desde PyPI (`pip install bpy` en un entorno con Python 3.13).

- Lanzador: un `run.py` que fija `sys.argv = ['blender','--',tipo]` y ejecuta `tools/elite/art.py`. Escribe `elite/<tipo>.glb` y `-m.glb`.
- Regenerar `helm` reproduce exactamente el GLB de Codex: 6 879 / 2 515 vértices.

**Integración (`estilo/elite.js`).**

- **Reparto por huesos.** El arnés de Codex es rígido por hueso (`hueso__material`), así que se reparte en ranuras por el nombre del hueso:
  - torso: `spine`, `neck`, `pelvis`, `clavicle` y `upperarm`;
  - manos: `lowerarm`, `hand` y los dedos;
  - piernas: `thigh` y `calf`;
  - pies: `foot`.
- **Una geometría por ranura y material**, compartida entre personajes.
- **Esqueleto.** Uno por personaje, con las inversas de reposo de un actor recién construido y `bind` identidad. Las inversas del cuerpo base no sirven: las piezas se quedan en pose T.
- **Pesos.** Se conserva el reparto del faldón trasero con la pelvis que hizo Codex.
- **Ocultación del cuerpo base** por ranura, después de `animateActor` y de `gaze07`. Al quitar la pieza se restaura la visibilidad previa.
- **Carga bajo demanda.**
  - Arnés y yelmo se cargan la primera vez que alguien los lleva.
  - Velaria y la Égida se precargan (son el equipo inicial).
  - Materiales compartidos por acabado (`surface()` de Codex).
- **Niveles de detalle.**
  - El protagonista usa la calidad elegida (alta: `.glb`; ligera: `-m.glb`).
  - Maniquíes y figurantes usan siempre `-m`, también para la espada y el escudo.

### Mediciones (SwiftShader en contenedor, no en un teléfono)

| Escena (Área, misma cámara) | fps | llamadas | triángulos |
|---|---|---|---|
| Protagonista con el Alba (M09) | 3,95 | 193 | 200 140 |
| Protagonista con el Estuario, calidad alta | 3,61 | 171 | 256 456 |
| + 4 figurantes con el Estuario completo (LOD -m) | 2,50 | 270 | 383 476 |
| Calidad ligera, 844×390 táctil | 7 | 166 | 172 354 |

- Cada figurante cuesta unos 32 000 triángulos con sombra. Sin el LOD costaba unos 128 000.
- **El rendimiento en móvil no está medido en ningún dispositivo físico.**

### Pruebas

- `test-estilo`: 35/35, entre ellas:
  - equipo inicial;
  - piezas visibles con el cuerpo base oculto;
  - el yelmo se quita y vuelve la cara;
  - defensa por debajo del tope.
- `test-estilo-oldsave` (nueva): una partida estilizada guardada con la M09 conserva su equipo y sus fichas y recibe el arsenal. 4/4.
  Encontró un error real antes de publicar: la marca del regalo se heredaba de la plantilla de partida nueva.
- Regresión:
  - `test-sectors`: Región 1 idéntica, 8 semillas;
  - `test-oldsave`: todo OK;
  - `test-singlefile`: 0 errores.

## 3. Pendiente (orden propuesto)

1. **Arsenal nuevo con `tools/elite`.** Cambiar el color no cuenta como diseño. Falta:
   - yelmos con cresta, cuernos y máscara;
   - hombreras ornamentadas;
   - mandoble, hacha, martillo, alabarda, daga, arco y bastón de la línea Élite;
   - un segundo escudo.

   Las cuotas numéricas de Arte 10 no estaban en el traspaso. Se cuentan las piezas terminadas.
2. **Escala monumental de la estilizada:**
   - muros más altos y puertas colosales;
   - estatuas, columnas y árboles ancestrales;
   - cámara más baja que pueda mirar hacia arriba (hoy el contrapicado apenas baja).
3. **Pendiente de Codex:**
   - subir lo que hizo de Arte 10 en su entorno;
   - si sus armaduras usan el mismo esqueleto UE/Quaternius y la convención `hueso__material`, entran sin código nuevo: basta añadir el GLB y una entrada en `PIEZAS` de `estilo/elite.js`.
4. Medición en un teléfono real.

## 4. Publicaciones

| Lote | Commit | Despliegue | Caché |
|---|---|---|---|
| Lote 1 · Estuario, Velaria, Égida | `30f2844` | `dpl_kYTumv87fpJ8GgUyCV99ps4Kmc5F` (producción, verificado por etag) | `f7c6-arte10-1` |

Vuelta atrás: `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` (`cf8f41a`, M09).

## 5. Punto exacto de reanudación

- **Generar una pieza:** escribir `tools/elite/<pieza>.py` en el DSL (como `shield.py`) y ejecutar `python run.py tools/elite/art.py <pieza>` desde una carpeta con `elite/`.
- **Revisar:** con un visor de tres vistas (cara, ¾ y reverso) sobre `elite/actors.js#surface`.
- **Integrar:**
  - un arma o escudo: registro en `registrarElite()` y montaje en `item()` de `estilo/actores.js` (ya resuelto para Velaria y la Égida);
  - una armadura por huesos: una entrada en `PIEZAS`.
- **Probar:** `node tools/test-estilo.mjs` y `node tools/estilo/juego.mjs salida.png guion.js` (variables `PRE`, `Q`, `MOBILE`, `W` y `H`).
