# Arte 07 · Primer lote para el juego

[Capturas individuales](PARA_CHATGPT.md) · [Plan de integración de Claude](../../../DESPLEGAR_CON_CLAUDE.md) · [Cambios de ejecución](archivos.txt) · [Procedencia](NOTICE.txt)

**Candidato afcc4c553f21e2c319c5ad6dd4ba06d53f7f38de.** Rama `codex/arte-07`. Parte del ejecutable 80c6503 con documentación 6e31d99. Incluye la ingeniería de 9b60b5b. La revisión de la rama de Claude volvió a dar 9b60b5b el 14 de diciembre. Sin despliegue. Three.js r169 y coste adicional de cero euros.

## Qué cambia en la partida

- **Viajero.** Adaptación de otra base anatómica MakeHuman sobre el esqueleto jugable. La cabeza mezcla tres objetivos preservando las órbitas. La proyección de tarjetas sigue el cuero cabelludo y la mandíbula. El tejido de sarga se retira con pechera, protección de brazos o mochila. Se conservan las manos, el cuerpo de Quaternius, los clips y los anclajes. Sólo el jugador local solicita el rostro. Se conserva el modelo previo si falla la carga. El yelmo Cruel oculta la cara cuando su pieza está lista. El yelmo abierto conserva la barba. No se han certificado todas las combinaciones.
- **Rostros y coste.** Nuca simplificada de 840 triángulos con histéresis según la mirada de la cámara. Detrás del personaje se ocultan los ojos y se omiten las expresiones. El último corte integra iris y esclerótica en una superficie, conserva desplazamiento de mirada y parpadeo, y comparte una máscara capilar por orientación UV. Brann y Silas tienen nuevas tarjetas de barba. Mara y Teo usan los nuevos ojos sobre sus caras previas. En inspección frontal la cabeza detallada eleva el personaje de 19 305 a 23 550 triángulos. Aún hay bordes duros en algunos mechones y en la transición del cuello.
- **Equipo.** El conjunto de Brann, las piezas Cruel, cinco arcos y el trabajo de metal pasan por las rutas existentes de inventario. Se agrupan piezas rígidas por anclaje, con pigmento, rugosidad y metalicidad por vértice, un mapa RGB de acabados y materiales de desgaste compartidos. Las hombreras siguen al brazo. Los arcos usan objetivos de deformación y actualizan los extremos de la cuerda. Hay cambios de silueta en guardas, remates, bastones, un hacha y bordes de escudo. Los motivos de Cometa y Égida son propios. Los identificadores y las estadísticas se conservan. Se mejoraron recursos existentes, no se añadieron 65 diseños. Faltan más familias y revisión artística individual, especialmente en lanzas, ropa de clase y combinaciones mixtas.
- **Fauna.** Escultura por especie sobre las dos mallas de cada animal. Se trabajaron el perfil y las órbitas del lobo, las mejillas y el hocico del zorro, los hombros del oso, el carpo y moteado del lince, la cabeza del jabalí y la superficie del caimán. Oclusión calculada en Blender con 16 rayos por vértice, almacenada en el albedo. Conserva los 12 huesos y las curvas de locomoción. Los datos de deformación no certifican ausencia de deslizamiento en pendientes. Continúan pendientes las familias de arácnidos y otros monstruos. Ver [antes](antes-fauna.json), [después](partida.json) y [deformaciones](deformacion.json).
- **Ocho recintos.** `src/bovedas07.js` incorpora elementos estructurales a las mallas de `Courts054` y corrige la proyección UV de cantos y sombras de unión. Se reutilizan mapas de piedra, generadores y materiales. Se reducen subdivisiones y tapas ocultas en otras piezas. No se añadieron luces ni recorridos obligatorios. El plano, las colisiones y los apoyos transitables siguen en [recintos.js](../../../src/recintos.js). En partida individual nueva se activan los patios. Al continuar se requieren `wx.art053 === true` y `wx.courts === 1`. Cooperativo conserva su geometría anterior. Las nuevas cubiertas no son plataformas de parkour. Todavía queda trabajo de suelo, vegetación y rutas fuera de estos ocho lugares.

## Mediciones

Chromium y SwiftShader en la nube, sin GPU de teléfono. La captura normal usa 1280 × 768, perfil alto, guerrero, semilla 4242, sin linterna, día, simulación pausada. Los números corresponden a la escena completa en la posición indicada. Las mallas visibles del personaje se cuentan por recorrido de la jerarquía, por separado de las llamadas del renderer. Mallas visibles y llamadas totales no son equivalentes. Comparar [antes](antes-campo.json) y [después](campo.json), [equipo anterior](antes-equipo.json) y [equipo actual](equipo.json).

| Escena | Llamadas antes → ahora | Triángulos antes → ahora | Intervención |
|---|---:|---:|---|
| Área | 278 → 277 | 100 024 → 99 357 | Viajero de espaldas, 29 → 26 mallas y 19 305 → 17 876 triángulos |
| Área equipada | 368 → 291 | 106 373 → 105 169 | Brann, Peregrino y Cometa, 119 → 37 mallas y 25 654 → 24 114 triángulos |
| 1 · Claustro | 204 → 201 | 207 133 → 204 360 | Girola partida, nervaduras y luz cenital |
| 2 · Bastión | 245 → 242 | 165 410 → 162 701 | Rastras suspendidas y apoyos de torre |
| 3 · Soto | 232 → 229 | 166 251 → 163 318 | Dos árboles entrelazados sobre el vado |
| 4 · Cripta | 218 → 215 | 239 440 → 236 755 | Bóvedas de abanico y costras de sal |
| 5 · Estero | 360 → 359 | 187 318 → 185 851 | Redes colgantes y toldos de vela |
| 6 · Fragua | 123 → 120 | 90 458 → 88 821 | Tambores y cremalleras del ascensor |
| 7 · Sima | 164 → 161 | 181 367 → 179 438 | Cortinas de roca sobre la grieta |
| 8 · Cenit | 107 → 104 | 178 179 → 173 870 | Óculo y cúpula abierta de bronce |

### Tiempo por fotograma y concurrencia

`tools/art05/tramo054.mjs --fijo` pide perfil medio sin adaptación. Lienzo de 640 × 384, búfer efectivo de 544 × 326. Cuatro muestras de calentamiento y 24 por escena y ejecución, barrido de cámara con lectura bloqueante de un píxel. La manada añade cinco modelos animados al campamento sólo en el guion para medir carga simultánea. No representa una aparición del juego. No se evalúan IA, red o FPS sostenidos. Se hicieron dos pares con el orden invertido. Cada celda contiene mediana y p95 en ms de una ejecución.

| Escena | [06 primero](antes-fijo.json) | [07 después](fijo.json) | [07 primero](inverso.json) | [06 después](antes-inverso.json) |
|---|---:|---:|---:|---:|
| Fogata | 432,2 / 596,8 | 465,6 / 699,6 | 448,5 / 791,3 | 480,6 / 907,5 |
| Puente | 442,2 / 508,8 | 435,6 / 482,4 | 442,1 / 497,6 | 386,3 / 495,6 |
| Manada | 474,1 / 552,6 | 487,0 / 593,8 | 499,4 / 642,7 | 485,7 / 556,7 |

Los tiempos de la fogata y el puente cambian de signo al invertir el orden. Con cinco animales la mediana empeora un 2,7 % y un 2,8 %, y el p95 empeora un 7,5 % y un 15,4 %. Los dos pares suman 288 fotogramas medidos y cero pérdidas de contexto. La carga de la manada baja de 187 877 a 187 210 triángulos, pero el número de llamadas oscila entre 338 y 341. En la primera pareja el máximo registrado de texturas de la manada baja de 188 a 185 y las geometrías suben de 453 a 455. La reducción geométrica no garantiza menores tiempos. Validar picos, consumo y calentamiento durante al menos diez minutos en el POCO F7 Pro y en un móvil modesto antes de promover. Si la regresión se reproduce, aislar primero el recorte de pelo y el coste de sombreado y animación de varios animales.

Las series de diagnóstico originales con resolución adaptable se mantienen [antes](antes-tiempos.json), [primer corte](tiempos.json), [repetición anterior](antes-repeticion.json) y [repetición 07](repeticion.json). El motor pasó por anchos de 640, 486 y 320 píxeles. No mezclar esas cifras con perfil fijo. También se conserva el [primer corte fijo](primer-corte.json) y su [control](antes-primer-corte.json). En [otra ejecución](fijo-concurrente.json) coincidieron operaciones de empaquetado y Git con la última parte de la medida. Se observaron 658,2 ms en la manada. Se separó de las series pareadas.

### Presupuestos y pruebas

- [Inventario anterior](antes-inventario.json) y [actual](inventario.json). 65 entradas, incluidos 5 arcos, 7 escudos y 7 piezas de vestuario. Todas las medidas aisladas respetan 4 000 triángulos y tres materiales para armas y 6 000 y dos para armadura. La suma diagnóstica, sin equiparlas todas, pasa de 534 a 173 mallas y de 250 a 144 recuentos de material por artículo. Hay un coste de detalle. Los índices y atributos sumados pasan de 2 918 496 a 3 691 022 B y los triángulos de 48 144 a 54 684. No es memoria residente. [34 comprobaciones de agarre](agarres.txt), 795 posturas en la serie principal, tolerancia del banco de 1,5 cm y peor contacto de 1,1 cm. Se verificaron los extremos y el retorno de los cinco arcos en 21 pasos por arco. No se han probado todas las poses con cada objeto.
- [Presupuesto y carga de fauna](presupuesto.json). Los seis GLB suman 1 292 472 B frente a 1 248 728 B. 11 697–11 760 triángulos cerca, 2 409–2 840 lejos, histéresis entre 6,5 y 8 m. Cinco lobos comparten geometría, con 58 800 triángulos cerca o 14 180 lejos antes de sombras y manchas de apoyo. Actualizar cinco esqueletos cuesta entre 4,27 y 6,01 μs de mediana local en Node, sin dibujo. El coste real del sombreado se mide en la escena. La sección de vistas históricas del control de Arte 06 es una prueba de referencia, no una captura nueva.
- Brann y Silas pasan juntos de 474 540 a 234 772 B. Viajero añade 149 680 B. Sarga 512 × 256 y buril 256 × 256 suman 99 750 B en WebP, aproximadamente 1 MiB descomprimidos en RGBA8 incluyendo mipmaps. El [archivo autónomo](archivo.json) pasa de 34 786 336 a 34 966 254 B. Se probó servido por HTTP. Queda validar el modo totalmente desconectado en teléfono.
- [Residencia](residencia.json). Dos ciclos por recinto, cinco distancias, descarte de colisionadores y liberación de recursos propios. Máximo observado de 2 145 760 B en atributos e índices por recinto. Construcción síncrona más lenta de 110,1 ms al entrar sin preparación y paso máximo de 17,6 ms en la ruta anticipada. Evitar saltos de región que eliminen la anticipación en producción. No se midió memoria total de GPU.
- [Mundo](mundo.txt) y [47 comprobaciones de movimiento, mapa y entrada](movimiento.txt) con dibujo aislado. [30 ascensos](ascensos.json), [18 pasos bajos](pasos-bajos.json), [daño bidireccional del oso](duelo.json) y [persistencia de fauna](guardado.json) en sesiones de prueba. Los ensayos de lógica y de arma preceden al último ajuste de retrato. Las tomas de cámara normal y la serie fija final sí usan afcc4c5. La compatibilidad multijugador y la estabilidad térmica siguen pendientes de validación en dispositivo.

## Guardianes

[Adaptador](../../../art05/guardia07.js) · [Planes e identificadores](../../../art05/encuentros.js) · [Mediciones de ambos LOD](guardia07.json). Los cuatro se prepararon fuera del generador. Se reutilizan clips procedimentales, Ogg de aviso y mallas de Arte 05 con nueva escultura y oclusión. Los 12 minijefes siguen en reserva. No hay nuevas recompensas ni desbloqueos.

| ID, cámara del mismo sufijo | Refuerzo visual | Ataque / anclaje | Radio de reserva / altura, m | Triángulos móvil / alto |
|---|---|---|---|---:|
| a04.guardian.01 · Nhal | Implantación escapular y apoyo | charge / semilla | 3,42 / 6,10 | 7 570 / 26 004 |
| a04.guardian.02 · Ossia | Pliegues y volumen del manto | spore / manto | 5,18 / 5,10 | 7 570 / 29 100 |
| a04.guardian.03 · Urd | Masa lateral y pátina del bronce | slam / badajo | 4,44 / 6,40 | 7 568 / 27 570 |
| a04.guardian.04 · Veyra | Ondulación distal de las aletas | lunge / branquias | 6,21 / 6,10 | 7 570 / 24 798 |

```js
import { bindGuardian } from './art05/guardia07.js'
const view = await bindGuardian('a04.guardian.01',
  { chamber: 'a04.camara.01', radius: 7, height: 7 }, { quality: 0, signal })
scene.add(view.root)
// En cada actualización del actor autorizado por el motor
view.sync(actor, seconds, headingY, speed, elevation)
view.anchorWorld(targetVector)
// Al retirar el encuentro
view.release()
```

El punto de entrada es relativo a la raíz web. Usar `quality: 0` en móvil y `1` en alta. El radio libre mínimo de la cámara es el de reserva más 3 m. `headingY` está en radianes y `elevation` incluye suelo y salto en metros. Sustituir el aviso del evento `windup` mediante `view.cue(event)` si devuelve una URL. No reproducir dos avisos. `sync` sólo lee `actor.atk`. La prueba llama a `Griever.startAttack` y recorre 17 posiciones por fase, mide la envolvente y anclaje, comprueba los Ogg, rechaza una cámara demasiado baja y prueba cancelación y liberación. La selección de LOD se hace al vincular. Quedan validar colisiones reales, IA, audio en móvil y autorización de la progresión. Veyra sólo deja unos 5 cm entre el máximo radial muestreado y su reserva. No usar la caja visual como alcance automático de daño.

## Reproducción del arte

[Procedencia y licencias](NOTICE.txt) · [Herramientas](../../../tools/art07) · [Pruebas, integración y reversión](../../../DESPLEGAR_CON_CLAUDE.md). Usar una copia de autoría con historial de 6e31d99, Node 24, sharp 0.35.6, Blender 4.3.2 y gltfpack 0.22. El ejecutable ya incluye los binarios.

```bash
export MH_DIR="$(mktemp -d)" A07="$(mktemp -d)"
python3 tools/art04/blender/source.py "$MH_DIR"
bash tools/art07/rostros.sh
bash tools/art07/fauna.sh
node tools/build-single.mjs
```

El generador de licencias registra 386 ficheros, una referencia remota y fflate. Se mantienen los siete pendientes de licencia de naturaleza heredados. No usar esa vegetación como fuente autorizada para nuevos activos comerciales.
