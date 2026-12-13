# La ruta del agua · Arte 05, lote 4

Candidato de validación `c36dd4f2e23b6fc94db25d5cf92776dd2860b928` en [codex/arte-05-lote-4](https://github.com/RetadorDPS/OmegaHub/tree/codex/arte-05-lote-4/maze-runner). [Galería](PARA_CHATGPT.md) · [Guía para Claude](../../../../DESPLEGAR_CON_CLAUDE.md) · [Lote anterior](../lote3/INFORME.md)

## Cambio jugable

El territorio conserva sus ocho sectores. En una partida individual nueva con semilla manual 4242, cada sector excava una plaza o nave propia en el laberinto. Un canal de captación se convirtió en lugar de peregrinaje y terminó seco. De las pasarelas quedan los hornos del elevador y un observatorio sin agua. La historia se lee en las ruedas, la cerámica, los cimientos y los exvotos. Se deja a Claude decidir si hay pistas en el diario o recompensas.

| Sector · centro X,Y | Espacio para recorrer | Interacción comprobable |
|---|---|---|
| 1 · 201,87 | El puente de los exvotos. Al norte del Área, cerca de la puerta de 204,108 | Subir por los costados o cruzar por debajo del tablero en Y 84 |
| 2 · 327,87 | La casa de guardia. Torres al este y adarve en el eje perpendicular al anterior | Escalinata en X 324 y baluarte escalable |
| 3 · 327,201 | Las dos madres. Claro entre dos árboles, raíces y un tocón | Franquear la madera caída |
| 4 · 279,315 | El archivo de sal. Columnas funerarias, lámparas y una segunda estancia | Avanzar al este por la línea Y 315, agacharse junto al círculo de bronce en X 288 y volver por el mismo vano |
| 5 · 225,351 | La lonja anegada. Dos tarimas de mercado sobre los bajos del estero | Rodear los pilotes, cruzar el bajío y subir a cualquiera de las plataformas |
| 6 · 27,351 | El ascensor roto. Hornos, polea y torno sobre el patio | Trepar por el arranque de la maquinaria |
| 7 · 27,213 | La garganta azul. Agujas formando una bóveda sobre la cornisa | Colgarse y subir entre las rocas |
| 8 · 51,39 | El eclipse de bronce. Instrumento suspendido sobre el patio de los obeliscos | Plaza despejada con cuatro accesos y sepultura baja |

Los centros cambian con la semilla. Los sectores siguen conservando los recorridos y buena parte de sus muros exteriores. La lonja representa agua superficial, sin simulación de nado. Las partes altas de las torres y la rueda son referencias visuales. Los biomas extremos de futuros territorios siguen pendientes de sectorización.

## Geometría y contrato de guardado

- [Planos y volúmenes](../../../../src/recintos.js). Cada signo + abre una celda lógica de 6 × 6 m si hay roca. Los puntos conservan lo que hubiera. Los patios comparten una zona central despejada y ramificaciones distintas. Selección determinista sin consumir la secuencia de generación. La excavación se aplica después de la población inicial y se vuelve a aplicar tras reorganizar de noche. Sólo se transforma WALL en FLOOR. No se asignan cofres ni nuevos puntos de aparición.
- `wx.courts=1` requiere `wx.art053=true`. La decisión se toma antes de construir World. Sin ambas marcas se conserva la geometría anterior en una partida guardada. El cooperativo y las pruebas excluidas por art053 conservan el trazado anterior. No editar las marcas de ranuras existentes. Para otra revisión de los planos hay que conservar la implementación v1 o migrar posiciones con prueba de retorno.
- `world.courts[]` aporta id, sid, kind, name, x, z, cells y parts. Cada sólido tiene su referencia en ParkourLayer. Los huecos bajo tablero usan `under`. Las gradas miden 0,36 m y el dintel de la cripta deja 1,07 m. La IA de suelo evita las dos entradas de las escaleras y tres lados de la sala oculta. La navegación reconstruye sus conexiones al cambiar courtRevision. No hay navegación vertical de enemigos ni una IA nueva para atacar desde arriba.
- [Topología](topologia.json). Ocho semillas, 64 posiciones antes y después de reordenar. Ganancia bruta de 2.772 a 2.880 m² de cuadrícula en origen. Para 4242 son 2.844 m² y 2.592 tras la prueba nocturna. No se descuenta la base de las columnas. La búsqueda omite un recinto si falta un emplazamiento seguro. No se garantiza presencia universal.
- [Movimiento](marcha.json). 12 recorridos con el controlador real a 30 pasos de simulación por segundo, ocho cruces superiores a 15 m, dos pasos por elevación hasta 3,24 m, entrada y regreso agachado. Tres ascensos y un franqueo adicional. El ensayo parte de poses prefijadas y restaura una instantánea del mismo mundo. También se ensayó la reapertura entre versiones en un único origen. Se conserva el mapa de 8.837 celdas, 263 criaturas y 110 objetos. [Resultados](pruebas.txt).

## Medición y límites

[Antes](antes-vistas.json) y [después](vistas.json) en Chromium Linux y SwiftShader. Captura WebGL directa, 1280 × 768, perfil 1, guerrero normal, semilla 4242, hora fijada. Se coloca al jugador en suelo válido para los dos ejecutables. Misma orientación e inclinación. La cámara resuelve los choques en cada planta. Los contadores son de vistas individuales. Los nueve pares mantienen 1280 × 768. La resolución adaptativa bajó nueve tomas adicionales a 1126 × 675 y el detalle del jabalí a 1056 × 633. Se conservan sin reescalar. La distancia visible, la carga asíncrona de personajes y el encuadre final pueden variar.

| Vista | Llamadas L3 → L4 | Triángulos L3 → L4 | Sólo recinto L4 |
|---|---:|---:|---:|
| Área | 268 → 262 | 150387 → 149731 | 0 |
| S1 | 138 → 130 | 103659 → 126391 | 30764 |
| S2 | 119 → 199 | 91461 → 121401 | 13648 |
| S3 | 149 → 183 | 114430 → 138407 | 28080 |
| S4 | 131 → 182 | 82529 → 165993 | 29156 |
| S5 | 208 → 304 | 119877 → 189656 | 22728 |
| S6 | 118 → 113 | 55913 → 69360 | 6824 |
| S7 | 83 → 121 | 91561 → 115970 | 12120 |
| S8 | 89 → 91 | 108393 → 142637 | 18588 |

El mayor pico observado en vistas adicionales fue [la nave](nave.jpg), 247 llamadas y 224167 triángulos. La cripta pasó de 40724 triángulos propios en el primer ensayo a 29156 al suprimir caras tapadas y reducir segmentos de filetes y adornos. Abrir espacio expone también elementos del mundo anterior. Falta agrupar y limitar esa geometría exterior sin ocultar enemigos.

[Barrido L3](antes-tiempos.json) · [Barrido L4](tiempos.json). Dos giros parciales por posición, cuatro cuadros previos y 24 medidos por posición y versión, a 640 × 384. Se lee un píxel por cuadro para sincronizar. Simulación pausada y CPU compartida con otras pruebas. Los tiempos incluyen la espera de WebGL en software. No extrapolar a un teléfono ni atribuir las diferencias de tiempo sólo a la geometría.

| Vista | Llamadas medianas | Triángulos medianos | Mediana ms | P95 ms |
|---|---:|---:|---:|---:|
| Fogata | 288 → 275 | 160641 → 159205 | 4387 → 3742 | 5420 → 7174 |
| Puente | 157 → 175 | 101326 → 174910 | 2070 → 4295 | 2892 → 6137 |

[Residencia](residencia.json). Dos ciclos por recinto, sin rasterizar. Se reúnen superficies por material, se comparte el mapa de piedra, se crean localmente corteza y follaje con recorte alfa, y se liberan mallas, mapas propios y referencias de cámara al salir. Histéresis a 29/34 y 56/69 m. El lote prepara la geometría por piezas al acercarse. En los ocho recintos la activación final con preparación midió entre 7,2 y 31,7 ms, con pasos intermedios de hasta 81 ms. La llegada directa al bosque costó 406,2 ms en el primer ciclo. Hay efecto de calentamiento. Hasta 2274656 bytes en atributos e índices de un recinto cercano, sin incluir texturas ni copias de GPU. Los picos en vegetación justifican preparar mallas horneadas si el perfil físico lo confirma.

Las vistas y barridos se tomaron durante el lote, antes de escalonar la preparación y de los últimos ajustes de ropa. El control de residencia se hizo después, incluida la prueba de salto por encima y por debajo de los dos tableros. La navegación y los controles sintéticos no certifican el tacto, la cámara en todas las esquinas ni las partidas de red.

## Recursos y aprobación

**Partida individual.** El protagonista acompaña el cambio de dirección con el cuello. Los cuatro retratos del Área recogen el blanco del ojo al parpadear, varían la tensión de las cejas y reducen la teselación ocular. No son caras nuevas. Persisten pelo rígido en algunas vistas de Mara, barba en mechones en Brann y transiciones del cuello. Los tres petos de explorador, hueso y guerrero usan los diseños y ranuras de siempre. Se cambiaron bandolera y fuelles, costillas, tabardo y ajuste de hombro. Las capturas equipan instancias de prueba con equipNew. Pendientes las combinaciones con capas, movimientos extremos y el ajuste de las prendas de base.

**Fauna funcional.** [Seis perfiles de apoyo](../../../../src/faunaOrganica.js) diferencian desfase, duración de contacto, elevación del carpo y balanceo, en función de la distancia de IA. El caimán añade dibujo de escamas en posición de reposo y filtrado por derivadas. La araña cambia el apoyo de las cuatro parejas. Las capturas acercan la cámara a animales de la población del juego. No se crearon especies ni huesos nuevos en estas seis mallas. [Guardado](guardado.json) conserva las tres incorporaciones del lote 3. La prueba de pesos y extremos [deformacion.json](deformacion.json) recorre 64 muestras por malla en 20 mallas, incluidas las ocho de guardianes. Hay penetraciones residuales, por ejemplo el oso llega unos 3 cm bajo cero. Falta resolver pies en pendientes, probar mordidas y registrar una secuencia larga de cada marcha.

**Taller, únicamente.** La ficha del alacrán recibe una anticipación del metasoma y un ciclo de tarsos revisado. [Inventario](inventario.json) cruza 190 IDs con los dictámenes de [Arte 04](../AUDITORIA.md). Se inspeccionan vértices, matrices, coste y compatibilidad en dos perfiles, con seis estados de prueba. Sólo los actores cambian de pose y los arcos cambian de tensión. Los demás objetos rígidos conservan su modelo. La cifra de mallas visibles de un traje incluye su maniquí. La validación técnica no otorga aprobación artística. Se retocaron tres focos arcanos y Martín pescador. El inventario nativo conserva su propia selección de diseños. Quedan la segunda revisión visual completa y los ensayos de intersecciones. No se han creado 190 modelos nuevos.

**Guardianes en ensayo.** [Fuentes Blender](../../../../tools/art05/colosos.py) · [cuatro cubiertas](../../../../art05/camaras.js) · [conector](../../../../art05/encuentros.js) · [reservas](reservas.json). Nhal recibe hombros, extensores y nudillos integrados bajo las raíces de la captación. Ossia desarrolla un manto y dos brazos sensoriales bajo la bóveda de la cisterna. Urd tiene articulaciones reforzadas y pinzas opuestas bajo los contrapesos. Veyra incorpora carrillos y aletas cefálicas en una bóveda suspendida. El horneado de oclusión usa 18 rayos por vértice sobre BVH antes de simplificar. Se mantienen los esqueletos y clips procedurales. Las cámaras modifican las cubiertas y la composición del escenario de ensayo de Arte 04. La planta general, las puertas y parte de las paredes siguen compartidas. Falta aprobarlas como arenas en el territorio.

Todos los 12 minijefes y cuatro guardianes conservan approved=false. Claude decide asignación, IA, condiciones, recompensas y activación. Los identificadores se contrastaron con el registro y las acciones con ATTACKS. Los campos sector nulos no autorizan un spawn. Para ensayar un guardián usar rehearse con el id, chamber exacta, altura libre ≥ height y radio libre ≥ radius + 3. La envolvente de Ossia llegó a 4,954 m y se reservan 5,18 m, además del margen. Es una envolvente de giro visual, independiente del alcance de daño. Validar sala y obstáculos antes de aceptar cualquier combate. Las pruebas verifican la posición mundial del anclaje en cada guardián. Los minijefes sin nodo propio todavía requieren adaptación.

## Autoría y reproducción

Recursos propios derivados de OmegaHub. [Aviso de procedencia](../../../../art05/NOTICE.txt). Se conservan las licencias originales del juego y del motor. Sin servicios de pago, mallas de terceros nuevas ni fotografías redistribuidas. Referencias de observación de [ImageNet samples](https://github.com/EliSchwartz/imagenet-sample-images/tree/bc69043e2862758a1906c6a24a792bb28c6bb2ff), muestras de gorila n02480855, nautilo n01968897, cangrejo real n01981276, raya n01498041, aligátor n01698640 y lince n02127052. Las fotografías originales no forman parte del juego.

Para editar los GLB desde maze-runner/ con Blender 4.3.2, en una copia de autoría, usar el siguiente comando. Se reemplazan los ocho archivos locales. El despliegue usa directamente los GLB ya versionados.

```bash
for id in nhal ossia urd veyra; do
  blender -b -t 2 --python-exit-code 1 -P tools/art05/colosos.py -- "$id" || exit 1
done
node tools/art05/deformacion.mjs
node tools/art05/reservas.mjs
```

**Siguiente control.** Probar los tres perfiles físicos durante diez minutos cada uno. Revisar los costes de las vistas largas, recuperación al retomar en altura, poses de escalada, cámara en el vano y golpes en el borde de los tableros. La fase corta pendiente de arquitectura debe sustituir los encuentros entre suelo y pared del sistema anterior, profundizar la silueta de las bóvedas y diferenciar los interiores de cada torre.
