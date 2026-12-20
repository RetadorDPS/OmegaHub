# EXP-01 · Fase crítica · Informe: estructura, volumen y cámara

> Encargo literal: `docs/continuidad/misiones/EXP01_fase_critica_estructura_camara.md`.
> Auditoría y reproducción (§1): [AUDITORIA_ESTRUCTURA_CAMARA.md](AUDITORIA_ESTRUCTURA_CAMARA.md).
> **Todo lo medido aquí es prueba automática** (Chrome sin GPU, SwiftShader) o cálculo en Node sobre la rejilla. **Nada se ha probado en un móvil físico.**

## Resumen

| § | Qué pedía el encargo | Estado |
|---|---|---|
| 1 | Auditar y reproducir los errores | **Hecho.** Ocho defectos de raíz en la cámara (C1–C8). Reproducidos en 185 de 5532 fotogramas (3,34 %), con capturas. |
| 2 | Laberinto físicamente sólido | **Hecho.** La rejilla ya clasifica cada casilla. La masa interior no tiene caras, ni luces, ni objetos. Cámara, criaturas y proyectiles la tratan como sólida. Las rendijas de techo y las fugas al vacío son 0. |
| 3 | Aprovechar los espacios residuales (70/8/6/5/5/3/3) | **Hecho en la expansión.** Entre 21 y 23 espacios por semilla, más entre 32 y 37 casillas elegidas que se quedan macizas. En la Región 1: **pendiente de decisión del propietario** (ver más abajo). |
| 4 | Cámara nueva, volumétrica | **Hecho.** Antes: 185 fotogramas atravesando. Después: 0 (detalle más abajo). |
| 5 | Pasos especiales | **Preparado.** Catálogo con holguras, cámara y animación de cada tipo. Agacharse es jugable. El resto espera las animaciones del otro Claude ([PASOS_ESPECIALES.md](PASOS_ESPECIALES.md)). |
| 6 | Secretos sin fugas | **Hecho.** Ni mapa, ni minimapa, ni cámara, ni pistas de tesoro, ni entrante visible. El descubrimiento se guarda. El refugio lleva su marca ⌂ en el mapa. |
| 7 | Datos acústicos por muro | **Hecho.** `src/acoustics.js`, listo para la EXP-03. |
| 8 | Optimizar y no mostrar nunca el vacío | **Hecho.** Lo que está a menos de 12 u se construye en el mismo fotograma. Los espacios no cuestan nada mientras están cerrados. |
| 9 | Pruebas para intentar romperlo, con evidencia visual | **Hecho.** `test-camwall` (21 escenarios, 4 relaciones de aspecto) y `test-hollows`. Capturas antes y después. |

## §4 · La cámara

### Cómo funciona ahora

1. **Volumen exacto contra la rejilla** (`src/camvol.js`).
   - La cámara es una esfera que envuelve su plano cercano. El radio es la distancia a la esquina más lejana del plano cercano, más 3 cm.
   - Se barre contra todo lo sólido de la rejilla: muro por debajo de su altura, suelo, techo del subsuelo casilla a casilla, hojas de puerta, portón enrasado cerrado, parkour, obstáculos de bioma y fuera del mundo.
   - No recorre triángulos. Es barato y no falla en los bordes, como fallaban los rayos de una sola cara.
2. **Brazos.**
   - Primero el normal. Si choca, se prueban por encima del hombro y, como último recurso, el vertical (con la espalda contra el muro).
   - Sin mínimos que ignoren el choque. Se quitaron C1 y C2.
3. **El hueco libre se mide en la dirección que de verdad se usa**, la suavizada.
   - Si la distancia actual ya no está libre, la cámara se acerca deprisa: manda la seguridad.
   - Si solo cambia el encuadre, se acerca despacio. Así no da saltos al dejar un obstáculo.
4. **Última barrera `_camSafe`.**
   - La pose final, después del suavizado, el hombro, la esquiva, el arco y el examen, se barre otra vez desde el punto de seguimiento.
   - También se barre el tramo desde la posición anterior hasta la nueva.
   - Si choca, la cámara se queda en lo libre. Si la esfera no cabe, se encoge el plano cercano (hasta 2 cm) o se vuelve a la última posición segura.
   - Nunca se hace transparente un muro entero. El cuerpo solo se oculta si la cámara acaba dentro de él.

### Antes y después (`node tools/test-camwall.mjs`)

| | Antes (`3443cd8`, guion rápido) | Después (guion completo) |
|---|---|---|
| Fotogramas | 5532 | **14 592** (23 escenarios) |
| Plano cercano dentro de un sólido | **185 (3,34 %)** | **0 (0,00 %)** |
| Cámara detrás de un sólido | 0 | **0** |
| Cámara dentro del cuerpo visible | 3 | **0** |
| Bloques sin construir junto a la cámara | 0 | **0** (antes del arreglo de §8: 2) |

- **Escenarios.** Los del guion rápido más los del completo:
  - pegado al muro;
  - esquinas exteriores e interiores;
  - saltar girando;
  - caída a 5 fps;
  - órbita;
  - retroceder y correr contra el muro;
  - combate en un pasillo estrecho;
  - arco tensado;
  - agachado junto a una puerta;
  - expansión;
  - subsuelo;
  - **carga lenta**: se suelta todo y se cruzan bloques a 8 m/s con el presupuesto al mínimo;
  - **continuar una partida guardada pegado al muro**, midiendo desde el primer fotograma;
  - cuatro relaciones de aspecto: 19,5:9, iPhone horizontal, 4:3 y vertical.
- **Capturas.**
  - Antes: `camwall/antes/` (28 fallos con su pose exacta).
  - Después: `camwall/despues/`, solo si quedara algún fallo.

## §2–§3 · Masa sólida y espacios interiores (`src/hollows.js`)

- **Lo que hay en la rejilla.** Los muros lógicos del laberinto tienen una casilla lógica de grosor (6 u).
  - La masa interior medida (32 % en la superficie) es el núcleo de cada muro: 4 × 4 u que no dan a ningún pasillo.
  - No hay bloques 3 × 3 de muro lógico (0 en la semilla 20261105). Por eso un espacio es **una casilla lógica de muro cuyas 4 vecinas también son muro**.
  - Se talla con 1 u de roca de margen. Las esquinas en diagonal con un pasillo conservan al menos 1 u.
- **Selección.** En cada sector de la expansión se buscan casillas que cumplan:
  - muro de 8 u o más. Esos muros no llevan tapa en ningún sitio, así que nada delata la sala desde arriba;
  - sin parkour, sin la cámara del Custodio y sin máscara de la 4B;
  - una boca a un pasillo llano, flanqueada por muro y sin puntos de interés, peligros, puertas ni escotillas a menos de 7 u.

  Luego se reparten con separación y con el azar propio del sector.
- **Reparto (orientativo, del encargo).** 70 % maciza · 8 % sala oculta · 6 % pasadizo (atajo de dos bocas que acorta al menos 8 casillas; si no, se convierte en sala) · 5 % refugio · 5 % cámara · 3 % trampa · 3 % especial.

| Semilla | Elegidas | Macizas | Salas | Pasadizos | Refugios | Cámaras | Trampas | Especiales |
|---|---|---|---|---|---|---|---|---|
| 20261105 | 54 | 33 | 10* | 1 | 4 | 5 | 0 | 1 |
| 777777 | 59 | 36 | 11* | 2 | 4 | 1 | 2 | 3 |
| 1234 | 60 | 37 | 9* | 1 | 4 | 0 | 7 | 2 |

\* Incluye los pasadizos que no encontraron dos bocas opuestas.

- **El mismo motor que la 4B.** Portón oculto (`w.gates`, `kind 'hidden'`), registro en `w.ex.secrets`, descubrimiento guardado (`wx.state.ex.done`), cooperativo y minimapa que no ve a través. No hay un segundo motor.
- **Contenido.**
  - sala: alijo;
  - cámara: alijo mejor;
  - refugio: alijo básico y marca ⌂ en el mapa una vez descubierto (distinta del ⛺ de los campamentos destruidos);
  - trampa: un peligro del bioma (losas, derrumbe, gas o zarzas) entre la boca y el alijo del fondo;
  - especial: cámara del tesoro.
- **Portón enrasado.**
  - Cerrado, **toda la casilla es sólida**: colisión, cámara (`camvol`) y sonido (`acoustics`, como un muro y no como una puerta: 35 dB como mínimo).
  - Una cara de muro idéntica a la de al lado tapa la boca (`buildFlushPatch`). Desde el pasillo, el rayo choca exactamente a ras del muro: no hay entrante que delate la sala.
  - Al abrirse, la cara desaparece y las hojas se deslizan.
  - Capturas: `espacios/boca_cerrada.jpg` y `espacios/boca_abierta.jpg`.
- **Partidas guardadas.**
  - Se talla al **final** de la generación y con azar propio. Solo cambian las casillas de los espacios: comprobado en tres semillas, con 0 casillas fuera de ellos.
  - Los portones nuevos van al final de `w.gates`, así que los índices guardados no cambian.
  - `test-oldsave` está en verde. Una partida vieja encuentra los espacios cerrados y sin descubrir.
- **Biomas.** La capa de biomas sigue viendo muro en los espacios (ADR-015). `biomeworld.reserve()` quita los obstáculos de delante de cada boca.

### Pendiente de decisión del propietario: ¿espacios también en la Región 1?

El encargo pide aplicarlo «también al laberinto existente». La norma vigente del proyecto (`CLAUDE.md`, `test-sectors`) dice que **la Región 1 no cambia**: misma estructura, misma huella y mismo consumo de azar.

- **Opción recomendada:** espacios en la Región 1 como capa aparte. Se tallan al final y con su propio azar, igual que en la expansión. La huella de la R1 se comprobaría **sin** esa capa.
  - Pasillos, puertas, criaturas y partidas de la R1 quedarían idénticos.
  - Solo cambiarían casillas de muro macizo.
- **Mientras tanto:** solo en la expansión, que ya incluye los sectores nuevos.

## §6 · Ocultación

Probado en `tools/test-hollows.mjs` (34/34):

- empieza oculto, cerrado y enrasado;
- el minimapa no ve la sala;
- el mapa pinta el portón como muro;
- el tesoro de dentro no se ofrece a través de la pared: la pista es la del muro («examinar la grieta que silba»);
- al descubrirlo, se abre y queda registrado;
- se puede entrar y el alijo se coge;
- el refugio lleva su marca solo después;
- el pasadizo tiene dos bocas;
- **al guardar y continuar, sigue descubierto y abierto**.

Las luces y las partículas no atraviesan: dentro no hay ninguna luz propia, y el material de los peligros tiene la prueba de profundidad activada.

## §7 · Acústica (`src/acoustics.js`, para la EXP-03)

- `WALL_MAT`: material de muro por bioma, con atenuación por unidad de grosor y pérdida por superficie.
- `wallInfo(w, f, x, y)`: material, altura y grosor.
- `pathBetween(w, f, a, b)`: recorrido DDA entre dos puntos. Devuelve:
  - sólido atravesado;
  - superficies, puertas y materiales;
  - muros bajos;
  - atenuación en dB (tope de 60);
  - si hay línea de vista.

Ejemplos:
- muro de barro de 6 u: 33,5 dB;
- puerta cerrada: 14 dB;
- portón enrasado cerrado: como un muro;
- puerta abierta: 0.

## §8 · Optimización y carga

- Lo que está a menos de 12 u del jugador o de la cámara se construye en el mismo fotograma, sea cual sea el presupuesto.
- Al vaciar la carga (`clear()`), se vuelve a pedir lo cercano en ese mismo fotograma, sin esperar 0,25 s al vacío.
- Los espacios cerrados no tienen proceso: solo una cara de muro por boca.
- Los portones sellados del borde hacia las regiones futuras siguen cerrados. Cuando se abran, harán falta geometría de respaldo o la región siguiente cargada.

## Regresión

Prueba automática en SwiftShader (no en un móvil). Tanda completa de 52 pruebas sobre el código de la fase, comparada con la base `3443cd8`.

**En verde sin cambios:** test-world, test-sectors (Región 1 idéntica), test-nav, test-explore 45/45, test-oldsave, test-biomes, test-hollows 34/34, test-camwall (0/14 592), test-loco, test-stream, test-stream-gate, test-expansion, test-parkour 47/47, test-gameplay, test-xnav, test-combate, test-criaturas, test-species, test-slots, test-difficulty, test-expedition, test-loot, test-lootdrop, test-craft, test-mobile, test-m42-ui, test-controls6b, test-walk6b2, test-pisada, test-audio, test-escape, test-v19, test-boss, test-squad, test-clases, test-grips, test-bowpad, test-cine, test-dev, test-devtools, test-adapt-memoria, test-c0, test-portada-ciclo, test-title-after-run, test-coop-slots, test-estilo, test-arte05-gate, test-ecolargo.

**Causados por esta fase y arreglados:**

| Prueba | Causa | Arreglo |
|---|---|---|
| test-camara | El hueco libre se medía en la dirección del brazo nuevo y la cámara se colocaba en la suavizada: saltos de 0,8 u al dejar un obstáculo. | Se mide en la dirección suavizada (`render3d._updateCamera`). |
| test-occlusion (1 de 60) | El sorteo metía al jugador dentro de un tronco de bioma; la cámara volumétrica, con razón, no sale de un sólido (la anterior lo ignoraba). | El sorteo usa la colisión real (`circleBlocked`). 60/60, peor 0,002 %. |
| test-experiencia (hueco de 157 s) | Los espacios nuevos atraen al explorador automático a zonas con rodeos largos. Allí chocaba con puntos de paso que caen dentro de troncos, y salía de un muro abierto sin entrar en lo que guarda. | El explorador rodea esos puntos y entra al abrir. Hueco máximo: 126 s solo y 80 s en escuadra (límite: 150 s; la base daba 74 s). |
| test-biomes | Los espacios evitan el parkour, que depende de los biomas. | Se comparan los dos mundos sin espacios (documentado en la prueba). |

**Ya fallaban en la base `3443cd8` y se han arreglado («los errores son errores»):**

| Prueba | Qué era | Arreglo |
|---|---|---|
| test-eco | **Fallo real:** `ecology.js` leía la dirección de la guarida con `q.ox \|\| 1`. Las 11 de 21 guaridas abiertas al norte o al sur apuntaban en diagonal al muro y no tenían arañazos ni excrementos. | `hasDir ? q.ox \|\| 0 : 1`. 32/32 y 3 señales. |
| (sin prueba) | **Fallo real:** el mismo `ox \|\| 1` en `fauna3d.js` giraba 45° el modelo de esas guaridas. | `q.ox ?? 1`. |
| test-journal | **Fallo real:** la Égida de Pleamar (M11) no tenía agarre y se sujetaba como una espada (`gripFor` → `blade1h`). El tope de armas de la prueba no contaba las 7 élite. | Agarre de escudo (`arsenal11.js`); el catálogo cuenta los escudos élite; tope 76. |
| test-ai | El pasillo de patrulla elegido tenía una plataforma de parkour. | El pasillo exige que no haya obstáculos (`circleBlocked`). |
| test-crew | Medía la línea recta de un equipo que explora: 18 m. | Mide lo recorrido: 184 m en 60 s. |
| test-arsenal | Condición de carrera: miraba el escudo antes de que se montase el personaje con esqueleto. | Espera a que esté montado. |
| test-estilo-oldsave | Con una versión «old» que ya trae el arsenal élite, el aviso de regalo no se repite, que es lo correcto. | La prueba distingue los dos casos. |

**Siguen fallando (no se han tocado):**

| Prueba | Por qué |
|---|---|
| test-equilibrio (1 de 30) | El mago de nivel 14 muere contra el Custodio en 41–42 s, incluso manteniendo siempre la distancia y con 3 botiquines. El guerrero gana en 19 s y el arquero en 29 s. Falla desde antes de la M11. Arreglarlo es **equilibrar clases** (daño o maná del mago, o resistencias del jefe): es una decisión de diseño. |
| test-irion | Necesita un servidor propio en :8013. Es del entorno, no del juego. |
| test-visual-lab | Importa `playwright-core`, que no está instalado. Es del entorno, no del juego. |

Pruebas de cierre (test-oldsave, test-slots, test-coop-slots, test-coop, test-perf, test-hollows, test-sectors, test-world, test-singlefile): ver `docs/continuidad/checkpoints/EXP01.md`.

## Límites (dicho claramente)

- **Sin móvil físico.** Todo se ha medido en SwiftShader.
- Los pasos especiales distintos de agacharse no se pueden jugar: faltan las animaciones.
- No hay espacios en la Región 1: falta la decisión del propietario.
- El reparto real se aparta del 70/8/6/5/5/3/3 por el azar. Son unas 55–60 casillas elegidas por semilla.
- Las demás fases de la EXP-01 y la EXP-03 no están en el repositorio. No se han inventado.
