# Arte 05 · Lote 3 · El rastro del agua

**Candidato de validación en partida.** [Evidencias](PARA_CHATGPT.md) · [Guía para Claude](../../../../DESPLEGAR_CON_CLAUDE.md) · [Lote anterior](../lote2/INFORME.md)

El agua llegaba al primer territorio desde una captación custodiada. El jugador encuentra el paso de los peregrinos, la rueda que movía el agua, raíces que reventaron la galería y un osario donde antes había un patio. Quedan un campanario abandonado, el contrapeso de una esclusa, huesos de algo que habitaba el depósito y el instrumento que medía las estaciones. Se puede explorar sin aceptar misiones ni añadir texto al mapa.

## Hasta dónde llega la intervención

| Sector | Foco en un frente real de muro | Paso alternativo en otras celdas |
|---|---|---|
| 1 · Clásico | Atrio, pendones y arquería votiva | Dintel derrumbado, gálibo de 1,05 m |
| 2 · Industrial | Cámara del rotor y conducciones | Caja de cabrestante, 2,32 m |
| 3 · Clásico | Higuera estranguladora sobre la ruina | Raíz y tronco, gálibo de 1,04 m |
| 4 · Ruinas | Columbarios con nichos vacíos y urnas | Gradas de la tribuna hasta 2,40 m |
| 5 · Clásico | Campanas de cobre | Muro de campanario de 2,98 m |
| 6 · Industrial | Contrapesos, poleas y cadenas rotas | Rastrillo, gálibo de 1,09 m |
| 7 · Clásico | Costillar sobre los restos de la expedición | Banco de caliza de 1,97 m |
| 8 · Ruinas | Instrumento de la bóveda y disco oscuro | Basamento de la meridiana de 3,16 m |

En las ocho semillas de prueba se obtuvieron 48 frentes y 48 pasos por mundo. Son ocho familias de cada tipo, con repeticiones. [Hitos](../../../../src/hitos.js) puntúa vistas, fondos de saco y distancia entre hallazgos. [Vestigios](../../../../src/vestigios3d.js) construye las piezas y [galerías](../../../../src/galerias3d.js) las agrupa, carga cerca y libera lejos, con umbrales de 51 y 72 m. La arquitectura respeta el tipo funcional de cada sector. Hay color de vértice, relieve geométrico y pátina tomada del muro. Los frentes son escenografía en bordes existentes. Sólo las superficies de parkour registradas tienen interacción nueva.

[Soportes](../../../../src/galerias.js) conserva los índices de parkour anteriores, restringe la huella a centros abiertos estables y deja paso alrededor. En [el dibujo](../../../../src/parkour3d.js) se corrigieron los asideros blancos y repetitivos, una barandilla a través del desembarco y el ancho del rastrillo al girar. En S1 una raíz interceptaba la cámara del jugador. Se retiró del eje de lectura. Comparar las imágenes del mismo sitio.

**Límite espacial.** No se redibujó el grafo ni se abrieron habitaciones secretas funcionales. Se conservan bifurcaciones, plazas y puertas previas. Ampliar caminos y geometría transitable más allá de las celdas seguras requiere una revisión versionada de navegación, semillas y sincronización. El hielo, las dunas, la marisma y la fundición no se trasplantaron a la Región 1. Los ocho estudios de bioma de 05 siguen en el taller. Faltan relieve propio de gran escala, desgaste menos regular y mayor variedad de espacios secundarios. Los apoyos laterales de atrio, raíz y rastrillo usan una huella común para el dibujo y la colisión, sin añadir identificadores. Falta valorar el roce de manos y prendas en diagonal.

## Qué se carga y en qué partidas

- En juego normal se reducen las copas distantes, se agrupan piezas opacas de mercado y se filtran instancias de follaje por la visibilidad de su apoyo. Las geometrías originales de selección del mercado siguen disponibles. Revisar cambios de densidad al caminar, especialmente en el bosque.
- Mara, Teo, Silas y Brann recuperan su representación anterior al alejarse a 7 m. El retrato vuelve al entrar en 5,75 m. Se trabajaron mirada, cejas, cabello de Mara, piel y trama de prendas. La reducción de detalle libera trabajo de dibujo. Los recursos de cara no se descargan en cada cruce de distancia. Quedan mechones rígidos y expresiones limitadas. El protagonista conserva cuerpo y animación de base.
- En partidas individuales nuevas se persiste `wx.art053`. Esta marca activa las terrazas y añade las tres apariciones tras generar la población y los alfas originales. La ausencia de marca conserva los datos anteriores. Cooperativo y expedición excluyen estos añadidos. No se han migrado inventarios ni cambiado umbrales de puertas.
- En la ampliación actual de Ruinas Exteriores, [hábitats](../../../../src/habitats.js) busca posiciones libres separadas de puertas, rutas de parkour y otra fauna. El zorro de los Contrafuertes, `r02.s02.wild.zorro`, deriva de la presa liebre. El Lincespino del Foso Seco, `r02.s03.wild.lince`, usa la base de lobo con conducta solitaria. El oso de los Arcos Enramados, `r02.s11.wild.oso`, emplea la base del jabalí territorial y el ataque swipe. La ampliación existente r02 y un futuro nivel de progresión territorial son conceptos distintos. No se conceden accesos por aparecer en una foto. Claude debe validar balance, bestiario, botín heredado y reaparición de cada especie antes de promoverlas.
- [Controlador de fauna](../../../../src/beast3d.js) solicita la malla a menos de 36 m. Durante la carga queda la representación de reserva. [Deformación](../../../../src/faunaOrganica.js) usa doce huesos y avance por desplazamiento, con sombra local bajo la criatura. Cambia al LOD lejano a más de 15 m y retorna al cercano por debajo de 12 m. Permanecen en caché recursos ya solicitados. Falta simular contacto por pata en pendiente y asegurar el cambio de silueta al entrar desde una red lenta.

## Verificación

Las 41 imágenes y la tabla corresponden al ejecutable `0bba1cbb`. La revisión `47fbfe11` contiene además la corrección de los pilares de los pasos bajos, con su malla alineada a la caja física. No se repitió la comparativa completa tras el ajuste. En la semilla 4242, [36 empujes laterales](apoyos.json) de 45 actualizaciones por lado conservaron entre 28,01 y 30,33 cm desde el centro del personaje a la cara del apoyo con un radio corporal de 28 cm. Se verificaron también los dos apoyos de cada uno de los 144 pasos de ocho semillas con consultas para jugador, criatura y NPC. Se repitieron los 30 ascensos, el paso central agachado en 18 sitios, el encuentro con el oso, la restauración, mundo, navegación, sectores y el archivo único. Las capturas previas quedan separadas de esta repetición.

| Vista | Llamadas L2 | Llamadas L3 | Triángulos L2 | Triángulos L3 |
|---|---:|---:|---:|---:|
| fogata | 358 | 257 | 229.845 | 141.524 |
| camino | 403 | 302 | 252.524 | 164.651 |
| bosque | 225 | 229 | 130.352 | 118.258 |
| casa | 153 | 152 | 127.451 | 77.397 |
| s1 | 99 | 90 | 79.167 | 79.705 |
| s2 | 228 | 109 | 70.314 | 53.961 |
| s3 | 143 | 139 | 98.380 | 94.662 |
| s4 | 99 | 100 | 110.337 | 98.469 |
| s5 | 173 | 173 | 160.863 | 125.449 |
| s6 | 69 | 69 | 45.610 | 49.625 |
| s7 | 129 | 130 | 131.999 | 107.560 |
| s8 | 60 | 65 | 107.063 | 105.353 |
| **Suma** | 2.139 | 1.815 | 1.543.905 | 1.216.614 |

[Antes](antes.json) y [después](ahora.json) de doce vistas con [posiciones fijas](ruta.json) sobre `a2a5ac7d` y este lote. Chromium 156.0.8078.79, SwiftShader, Three.js r169, 1200 × 720, semilla manual 4242, calidad 1, guerrero normal, ciclo 250, sin linterna ni HUD. Lectura de frameInfo en el dibujo de la escena. La suma de vistas da el peso de esta muestra, sin ponderarlo por tiempo en pantalla. El muestreo es puntual, sensible a carga asíncrona y vegetación. La fogata es una cámara de control. Camino, bosque, casa y sectores usan la cámara nativa en puntos colocados por el ensayo. Los retratos y detalles de animales son acercamientos dirigidos en esa partida. Los cuatro guardianes están en arte.html.

En la fogata bajan las llamadas un 28,2 % y los triángulos un 38,4 %. En el conjunto bajan un 15,1 % y un 21,2 %. Hay más llamadas en bosque, s4, s7, s8 y más triángulos en s1, s6. Revisar en particular S6. El incremento local puede ser aceptable si se confirma el margen de fotograma en dispositivo.

El HTML autónomo pasa de 39.871.663 a 34.158.073 bytes, de 38,02 a 32,58 MiB, un 14,3 % menos. Empaqueta 176 módulos y 359 recursos, con gzip para el código y los GLB cuando compensa. La web sólo solicita lo necesario. El archivo único sigue transportando todo su contenido. Queda por medir el pico de memoria de descompresión. Las llamadas, triángulos y bytes no demuestran FPS. Falta ejecutar el protocolo de 600 segundos activos por perfil en teléfonos, sin certificar todavía fluidez ni consumo térmico.

- [Registro de pruebas](pruebas.txt). Regresión de mundo, navegación, combate, cámara, mapa, especies, agarres, aislamiento de ranura y aplicación autocontenida. Algunos bancos sustituyen Chrome por Chromium, amplían tiempos y omiten rasterizar durante el calentamiento o los gestos. Las imágenes finales salen de WebGL. La comparación de oclusión activada y desactivada mide el sistema completo, no el ahorro incremental del lote.
- [Ocho semillas](pasos.json). 64 pares sector-semilla, 384 frentes antes y 384 después de la reorganización, 384 pasos. Comparación de cuadrícula, rasgos previos y orden de apariciones con la marca desactivada. [Ascensos](ascensos.json) y [pasos bajos](pasos-bajos.json) con entrada sintética sobre el controlador de jugador. Se exige llegar arriba por al menos una cara y atravesar agachado en el eje. [Guardado](guardado.json) verifica los tres ID y su salud después de restaurar. La prueba separada entre versiones del lote 2 y 3 conservó 260 criaturas, 110 objetos y las 8.837 celdas vistas.
- [Duelo](duelo.json). Se colocó al personaje cerca del oso tras restaurar y equipar una instancia común. La primera prueba a 1,86 m arrastraba la dirección de marcha de la prueba de agachado. El oso acertó y el jugador falló. Se reinició la dirección y se ensayó a 1,55 m, sin ajustar daño, cajas ni alcance. La prueba exige pérdida de salud de ambos y las tres fases del ataque rival. No aísla el efecto de distancia del de orientación. El daño exacto puede variar.
- [Mallas](deformacion.json). Veinte combinaciones de malla y LOD por 64 poses. Se comprobaron índices, suma de pesos, vértices finitos y extensión. El mínimo vertical agregado de la fauna queda a menos de 8 mm del plano en la muestra. Es una cota global, insuficiente para acreditar ausencia de deslizamiento en cada pie. Los guardianes terrestres se asientan sobre el plano y Veyra queda suspendida.

| Especie | Triángulos cerca | Triángulos lejos | GLB en bytes |
|---|---:|---:|---:|
| lobo | 23.148 | 2.976 | 344.080 |
| jabali | 22.644 | 3.098 | 327.704 |
| caiman | 21.072 | 3.098 | 291.832 |
| oso | 21.200 | 2.409 | 347.448 |
| lince | 24.100 | 3.094 | 345.192 |
| zorro | 17.900 | 2.951 | 279.352 |


## Pendientes de aprobación

[Contrato de encuentros](../../../../art05/encuentros.js) y [16 fichas](reservas.json). Cada registro incluye espacio, ataque existente, foco, notas de arte y dependencia de recompensa. Los cuatro guardianes se ensayan con el nodo animado, una reserva de giro más 3 m y gálibo mínimo. Los doce alfas conservan sus identificadores. Todos permanecen con `approved: false`. Nhal, Ossia, Urd y Veyra reciben pátina, correcciones de movimiento y apoyo, con la estructura del lote anterior. Requieren una nueva pasada de anatomía y presentación. Claude debe asociar el estado de IA, ventanas vulnerables, daño, aparición, guardado de derrota, elegibilidad y recompensa única. No se enlazan aún con la economía ni con la puerta territorial.

La [auditoría anterior](../AUDITORIA.md) sigue abierta. Se verifican 271 identificadores. Las pruebas de agarre cubren el equipo del controlador. Faltan la revisión artística pieza a pieza de 120 armas, 20 escudos, 20 trajes y 30 tocados, revisión de manos, barba y recortes de prendas en movimiento, y la revisión anatómica de araña y alacrán. No se contabilizan nuevas especies artísticas por reducir triángulos o introducir el mismo animal en partida.

## Procedencia y reproducción

Los originales de Blender del proyecto se conservaron. [Script 4.3.2](../../../../tools/art05/lod053.py) une costuras, trata normales, protege detalles en la reducción y exporta GLB desde los másteres de lince, oso y zorro. Para reproducir los diez GLB usar en una copia limpia los siete modelos sin empaquetar de `a2a5ac7d` en models/, mantener los tres másteres de art05/ y ejecutar `GLTFPACK=/ruta/a/gltfpack sh tools/art05/compactar.sh` con gltfpack 0.22.0. No volver a comprimir modelos ya empaquetados. La web y la Preview utilizan los archivos confirmados. No precisan Blender. [Créditos](../../../../art05/NOTICE.txt) · [Licencias](../../../licencias.csv) · [fflate MIT](../../../../tools/art05/fflate/LICENSE).

Referencias de observación sin redistribución, [muestras fotográficas](https://github.com/EliSchwartz/imagenet-sample-images/tree/bc69043e2862758a1906c6a24a792bb28c6bb2ff) de lince, zorro, oso, lobo, jabalí, aligátor, araña y escorpión. No constituyen una serie anatómica multivista de cada especie. Se revisó [Fox de Khronos](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Fox/README.md), CC BY 4.0, sin incorporarlo. Quaternius rechazó el acceso a la página consultada. Se mantuvieron mallas propias y las bases humanas autorizadas. Coste adicional de recursos cero.
