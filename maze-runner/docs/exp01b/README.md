# EXP-01B · Gran expansión territorial · informe de entrega

Encargo literal: `docs/continuidad/misiones/EXP01B_gran_expansion_territorial.md`. Puntos de control: `docs/continuidad/checkpoints/EXP01B.md`. Rama `claude/funny-edison-k3a4i4`.

> **Cómo leer las cifras.** Todo lo medido aquí son **pruebas automáticas** en Node o en Chrome sin GPU (SwiftShader) dentro del entorno de los agentes. **Nada se ha medido en un móvil físico.** Los fps de SwiftShader sirven para comparar versiones y zonas entre sí, no para saber cómo irá en un teléfono.

---

## 1–2 y 13. Versión en producción y enlace

- **Dominio:** https://maze-runner-laberinto.vercel.app
- **En producción** (21-dic-2026):
  - commit `d043f19` (incluye escaleras, plantas altas y balcones);
  - despliegue `dpl_FXQvkm9ktMeokukeLykQALdtkogf`;
  - service worker `f7c7-exp01b-8`.
  
  Verificado en el dominio (`/sw.js` sirve esa versión), y la APK se construye (`apk completed success`).
- **Vuelta atrás:** `dpl_2BKLip8KWProaYuQFRyYRuJXHi9v` (`331180b`, `f7c7-exp01b-7`, sin escaleras). La anterior es `dpl_8bnMAj4wMcZNGQGZSJDyfjYJfxBH` (`f7c7-exp01b-4`).

## 3. Capturas reales de cada sector

Carpeta `docs/exp01b/sectores/`. Por cada sector de la R3 y el piso 2 hay dos capturas, sacadas del juego en marcha (`tools/shots-exp01b.mjs`, semilla del día, SwiftShader):
- `<sector>-juego.jpg`: la cámara del juego, a la altura del jugador, mirando a su hito. En la del Distrito (`r03-s05-juego.jpg`) se ve una de las escaleras con planta alta;
- `<sector>-alto.jpg`: cámara libre en oblicuo, a unos 46 u y **sin niebla** para que se lea la estructura. No es una vista del juego. Enseña el borde de lo que el juego tiene construido alrededor del jugador: más allá aparecen remates de muro sueltos y planos oscuros del subsuelo, que en la partida no se ven porque la niebla y la distancia los tapan.

Más capturas de detalle:

| Tema | Archivos |
|---|---|
| Vestido de las Galerías y del Paso | `vestido-*.jpg` (14) |
| Refugios | `refugio-*.jpg` (7) |
| Bosque Hundido | `hundido-*.jpg` (5) |
| El Verdugo | `verdugo*.jpg` |
| Escaleras, plantas altas y balcones | `vertical-*.jpg` (4) |
| Ecosistema por sector | `eco-*.png` (7 mapas) |

## 4. Mapa general actualizado

- `docs/exp01b/sectores/mapa-general-superficie.jpg` y `mapa-general-bajo-tierra.jpg`: el mapa del juego (pergamino) con todo revelado, en sus dos pisos.
- En el juego:
  - el mapa tiene **selector de piso** (botón «capas») y muestra los hitos monumentales vistos (♙ ∩ ♜ ❦ ♣ ⛺) y los refugios (⌂);
  - las salas secretas no se ven hasta descubrirlas (`tools/test-mapa-pisos.mjs` 8/8).

## 5. Superficie explorable

Superficie de suelo transitable en u² (1 u ≈ 1 m), con la semilla 42. Las semillas 7 y 1234 dan lo mismo con diferencias de ±2 %.

| Zona | Antes de la EXP-01B | Ahora |
|---|---:|---:|
| Región 1 (superficie) | 78 436 | 78 436 (idéntica) |
| Subsuelo de la R1 y otros | 77 176 | 77 176 |
| Región 2 | 204 731 | 204 731 (idéntica salvo la Puerta de Hierro y el camino seco del pantano) |
| **Región 3 · El Laberinto Antiguo** | — | **115 488** |
| **Piso 2 · El Bosque Hundido** | — | **43 708** |
| **Total** | **≈ 360 343** | **≈ 519 539** |

**+159 196 u², un 44 % más.** La R1 y la R2 no se han tocado (lo comprueban `test-sectors` y la huella de la R2, `tools/r2-fingerprint.mjs`).

## 6. Sectores

| | Antes | Ahora |
|---|---:|---:|
| Región 1 | 1 (El Área y su laberinto) | 1 (sin cambios) |
| Región 2 | 12 | 12 |
| Región 3 | — | **6** |
| Piso 2 | — | **1** (primera zona) |
| **Total** | **13** | **20** |

## 7. Habitaciones ocultas y refugios

Por partida, contadas en las semillas 42, 7 y 1234:

| | R1 | R2 | R3 | Piso 2 |
|---|---:|---:|---:|---:|
| Espacios interiores (salas, pasadizos, cámaras, trampas) | 4–8 | 17–24 | 18–21 | 3–4 |
| Entradas secretas (grietas, muros huecos, portones enrasados) | — | 34–39 | 28–32 | 3–4 |
| Refugios (7 clases) | — | — | 26–29 | 5–7 |
| Plantas altas con escalera (Distrito) | — | — | 6–11 | — |
| Balcones y adarves con escalinata | — | — | 3–4 | — |

Ningún punto de la R3 ni del piso 2 queda a más de 180 m andando de un refugio (48 semillas, `test-refugios`).

## 8. Dimensiones de los espacios nuevos

| Sector | Nombre | Planta (u) | Muro máx. (u) | Peligro | Lo que lo define |
|---|---|---|---:|---:|---|
| r03.s01 | Galerías de los Exploradores | 216 × 126 | 17 | 2 | Cámaras con su papel, caídos en 8 poses, el Último Campamento, balconada |
| r03.s02 | Avenida de los Colosos | 216 × 180 | 29,4 | 4 | Colosos, avenida de 18 u, abismo con el Puente de los Colosos y la Pasarela, 2 escalinatas con balcón |
| r03.s03 | Paso del Verdugo | 216 × 168 | 25,2 | 4 | La Encrucijada y la ronda del Verdugo, 4 bocas de retirada |
| r03.s04 | Murallas Huecas | 216 × 138 | 20 | 3 | Murallas con espacios dentro, poterna, 2 adarves |
| r03.s05 | Distrito Sepultado | 216 × 354 | 14 | 3 | Calles, casas, talleres, posadas y almacenes; casas de dos plantas con escalera; el Pozo del Distrito |
| r03.s06 | Umbral de las Raíces | 216 × 270 | 18 | 5 | La Raíz Madre, hundimientos, la Bajada de las Raíces |
| r04.s01 | Bosque Hundido (piso 2) | 432 × 354 | techo 19 | 5 | El Árbol Bajo la Piedra, claros, pozo de luz, niebla verde y hongos |

Medidas verticales:
- escaleras de las casas: 7 peldaños de 0,4 u (huella 0,7 u) hasta una planta a 3,2 u;
- escalinatas: 8 peldaños hasta un balcón a 3,6 u, de 2,4 a 4 u de ancho.

## 9. Rendimiento

`tools/bench-exp01b.mjs` usa el bucle real del juego en Chrome sin GPU (SwiftShader) a 900 × 420. Para cada parada mide:
- el fotograma peor de los 3 s de llegada (el tirón al entrar en la zona);
- la mediana, el p95 y los fps de los 3 s siguientes;
- llamadas de dibujo, triángulos, geometrías, texturas, bloques cargados y memoria JS.

Hace dos vueltas completas para buscar fugas. Datos en `docs/exp01b/bench-antes.json` (`69fddce`, sin la EXP-01B) y `bench-despues.json` (`331180b`).

| Parada | Antes: mediana / fps | Ahora: mediana / fps | Ahora: llamadas · triángulos | Ahora: peor fotograma al llegar |
|---|---|---|---|---|
| R1 · centro (al empezar) | 267 ms / 3,7 | 267 ms / 3,8 | 262 · 87 k | 1800 ms * |
| R2 · La Gran Plaza | 133 ms / 7,5 | 117 ms / 8,6 | 180 · 95 k | 700 ms |
| R3 · Galerías | — | 83 ms / 12 | 145 · 72 k | 383 ms |
| R3 · Avenida de los Colosos | — | 67 ms / 15 | 170 · 77 k | 517 ms |
| R3 · Paso del Verdugo | — | 83 ms / 12 | 355 · 95 k | 350 ms |
| R3 · Murallas Huecas | — | 67 ms / 15 | 151 · 54 k | 100 ms |
| R3 · Distrito Sepultado | — | 67 ms / 15 | 248 · 72 k | 83 ms |
| R3 · Umbral de las Raíces | — | 67 ms / 15 | 264 · 114 k | 183 ms |
| Piso 2 · Bosque Hundido | — | 150 ms / 6,7 | 232 · 168 k | 283 ms |
| R1 · vuelta al inicio | 117 ms / 8,6 | 83 ms / 12 | 191 · 96 k | 500 ms |

\* El primer punto de la medida coincide con el arranque de la partida (compilación de sombreadores). Al volver al mismo sitio, el peor fotograma es de 500 ms. En la versión anterior, el arranque cayó en la segunda parada (1967 ms en la Gran Plaza).

Qué dicen estas cifras y qué no:
- **La R3 no es más cara de dibujar que la R2:** entre 145 y 355 llamadas y entre 54 k y 114 k triángulos. La carga por bloques (`stream3d`) la trocea igual.
- **Lo más caro es el piso 2:** 168 k triángulos, por la vegetación del bosque bajo techo. Es el primer candidato a optimizar si en un teléfono modesto no llega a 30 fps.
- **Memoria:**
  - al volver al inicio tras recorrer todo, la memoria JS pasa de 174 a 175 MB entre la vuelta 1 y la 2, y las geometrías de 1133 a 1145. No hay una fuga clara en dos vueltas, pero el crecimiento pequeño (unas 12 geometrías y 6 texturas por vuelta) merece una medición larga en un dispositivo;
  - antes eran 131–134 MB y 811–827 geometrías: **la expansión cuesta unos 40 MB de memoria JS** con todo visitado.
- **Objetivo del §13** (60 fps en equipos capaces y 30 estables en modestos): **no se puede afirmar** sin medir en teléfonos reales.

**Cámara (repetición de la fase crítica sobre las estructuras nuevas):**
- `test-camwall` recorre los 19 sectores de la expansión: superficie, subsuelo y el piso 2;
- ahora también sube por las escaleras de las casas y las escalinatas girando la cámara y, arriba, da una vuelta completa con cabeceo;
- antes de añadir las escaleras: **0 de 18 288 fotogramas** con fallo;
- con las escaleras (`d043f19`): **0 de 19 975 fotogramas** con el plano cercano dentro de un sólido, 0 con la cámara detrás de un muro, 0 dentro del cuerpo y 0 bloques sin construir. Las subidas suman 1446 fotogramas en escaleras de casa y 241 en escalinatas.

## 10. Arquitectura preparada para la EXP-02 y la EXP-03

| Para | Qué hay | Dónde |
|---|---|---|
| EXP-02 · ecosistema vivo | Red de navegación con holguras, territorios, rondas día/noche, caza, agua, huidas, emboscadas, enfrentamientos previos con heridos rescatables, refugios de animales y minotauros (talla, rutas y estrechos) | `src/ecoprep.js`, `world.ecoPrep()`, [ECOSISTEMA.md](ECOSISTEMA.md) |
| EXP-02 · habitantes | Anclas para herrero, curandero, comerciantes y explorador con su puesto (`w.vestido.habitantes`); plantas altas donde las criaturas no suben (`w.vertical.houses`) | `src/vestido.js`, `src/vertical.js` |
| EXP-02 · refugios | Enganches para dormir, comer, beber, fracturas, reparar, guardar y animales | `src/data/refugios.js` |
| EXP-03 · sonido | Materiales, espacios con reverberación, propagación por corredores, `hear()` y `roomGraph()` | `src/acoustics.js`, [ACUSTICA.md](ACUSTICA.md) |
| Pisos 3–6 | Catálogo con estado y qué guarda la partida de cada uno (sólo arquitectura: no se generan) | `src/data/floors.js` |

## 11. Documentación técnica

- [ECOSISTEMA.md](ECOSISTEMA.md), [ACUSTICA.md](ACUSTICA.md) y [VERTICAL.md](VERTICAL.md).
- Lo que dejan los generadores:
  - comentarios de cabecera de `src/worldx3.js` (R3 y piso 2), `src/landmarks3d.js`, `src/verdugo.js`, `src/refugios.js`, `src/vestido.js` y `src/hollows.js`;
  - `summarize()` en `src/worldx.js`, que da el resumen de cada sector (`s.r3`).
- Mapa técnico del juego: `docs/CONTINUIDAD.md`. Decisiones vinculantes: `docs/fase1/DECISIONES.md`.

## 12. Posibles conflictos con la M13-B (el otro Claude: personajes, armas, criaturas, animaciones y efectos)

- **Su rama** `ccr-7cc92560-h40v46` no tiene nada nuevo después de `b80a310`, que ya está fusionado en `d919f3a`. Hoy no hay conflicto abierto.
- **Archivos que tocamos los dos desde entonces** y que pueden chocar al fusionar:
  - `src/game.js` (+5/−1), `src/render3d.js` (+31/−4) y `src/stream3d.js` (+5/−1);
  - `sw.js`: hay que subir la versión siempre;
  - `CLAUDE.md` y `PUNTO_DE_REANUDACION.md`: son los bloques de arriba; conviene fusionar a mano.
- **Puntos de enganche pensados para sus modelos:**
  - `verdugo.setModel()` para el cuerpo del Verdugo;
  - `setDressModel(tipo, fn)` en `src/vestido3d.js` para caídos, mochilas y puestos;
  - las criaturas de la R3 y del piso 2 usan las especies existentes;
  - las animaciones de pasos especiales en `src/data/passages.js`;
  - subir escaleras: `standingOn()` devuelve el peldaño, marcado con `vert`.
- **Riesgo a vigilar:** si la M13-B cambia el radio o la altura del jugador, hay que repetir `test-vertical` (peldaño de 0,4 u contra un paso de 0,42 u) y `test-camwall`.

## 14. Pendiente, exactamente

1. **Medir en teléfonos reales:** fps, temperatura, memoria en exploraciones largas y el tirón al entrar en el piso 2. No se ha hecho nunca desde el entorno de los agentes.
2. **Piso 2:** es una primera zona jugable, no terminado. Faltan el río y el agua profunda, más claros y la vuelta por otras bajadas.
3. **Pisos 3–6:** sólo arquitectura (§6). No se generan.
4. **El Verdugo:** cuerpo provisional; espera el modelo de la M13-B.
5. **Habitantes del Distrito:** sólo anclas y puestos vacíos (EXP-02).
6. **El ecosistema y la acústica nueva** están preparados, pero ningún sistema del juego los usa todavía (EXP-02 y EXP-03).
7. **Plantas altas:** 87 de 140 casas de dos plantas tienen escalera (10 semillas). En las demás no cabe o hay algo dentro. No son refugios de la Vigilia.
8. **Optimizar el piso 2** si en un teléfono modesto no llega a 30 fps: 168 k triángulos en SwiftShader.
9. **Pendientes anteriores:**
   - `test-equilibrio`: equilibrio de clases, retirada en la M12;
   - `test-irion` y `test-visual-lab`: dependen del entorno;
   - `test-gameplay` «Renderiza sin congelarse»: fps por software por debajo del umbral, también en producción anterior.
10. **`MazeRunner.html`:** se regenera al cerrar la misión.

## 15. Cómo encontrar y probar las zonas nuevas

**Jugando, desde la Región 2:**
- **Galerías de los Exploradores:** por **La Boca de las Galerías**, desde el sector 6 de la R2.
- **Distrito Sepultado:** por **El Desagüe del Jardín**, desde el sector 8 de la R2 (el jardín pantanoso).
- **Murallas Huecas:** por **La Puerta de Hierro**, desde el sector 7 de la R2. Ahora tiene una palanca en el lado de la R2.
- **Dentro de la R3:**
  - Galerías ↔ Murallas (abierto);
  - Murallas ↔ Distrito por **La Poterna** (palanca del lado de las Murallas);
  - Murallas ↔ Paso del Verdugo por **La Gran Arcada**;
  - Paso ↔ Avenida por **La Escalinata de los Colosos**;
  - Paso ↔ Umbral por **El Arco de las Raíces**;
  - Paso → Distrito por **La Rampa del Verdugo** (sólo de bajada);
  - Galerías ↔ Avenida por **El Paso de los Que Huyeron** (secreto, con trampas);
  - Distrito ↔ Umbral por **El Colector** (atajo que se abre desde el Umbral).
- **Bajar al Bosque Hundido:**
  - **La Bajada de las Raíces**, en el Umbral, junto a la Raíz Madre;
  - **El Pozo del Distrito**.
  
  Al pie de cada bajada hay una sala segura.

**Con las herramientas de desarrollo** (abrir el juego con `?dev=1`, en una ranura de pruebas, porque guardan la posición):
- el panel verde permite teletransportarse a cualquier sector;
- desde la consola: `__maze.dev.goSector('r03.s05')`, y `__maze.dev.goHome()` para volver al Área.

**Qué mirar en cada sector:**
- **Galerías:** las cámaras vestidas, los caídos, las mochilas que se registran y los mapas incompletos.
- **Avenida:** los colosos, el abismo con sus dos puentes, y subir a un balcón por la escalinata para mirar la avenida desde arriba.
- **Paso:** la ronda del Verdugo; se le oye arrastrar la espada antes de verlo.
- **Murallas:** las grietas y los muros huecos que esconden salas, y los adarves.
- **Distrito:** entrar en las posadas y almacenes y subir a la planta alta (hay un cofre o unos restos), y los carteles (algunos mienten).
- **Umbral:** la humedad que crece, la Raíz Madre y la bajada.
- **Piso 2:** la niebla verde, los hongos, la luz que cae del techo y el Árbol Bajo la Piedra.

**Pruebas automáticas** (servidor en :8010):
- en Node: `test-r3`, `test-vertical`, `test-vestido`, `test-refugios`, `test-hundido`, `test-ecoprep` y `test-acustica`;
- cámara: `test-camwall`;
- partidas: `test-oldsave` (necesita :8020 con `old/` y `new/`).
