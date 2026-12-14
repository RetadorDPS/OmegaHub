# Arte 06 · entrega 3 · Los oficios de los Primeros

[Ejecutable 80c6503](https://github.com/RetadorDPS/OmegaHub/commit/80c6503c41b28823079d07d5de8220c75c97f284) · [Informe visual](tercera/README.md) · [Presupuestos](tercera/presupuesto.json) · [Guía de Claude](../../../DESPLEGAR_CON_CLAUDE.md)

Rama `codex/arte-06` sobre la base funcional f7c5. Candidato a Preview. Los interiores están conectados a las cabañas de partida normal. Cada planta aporta una malla y un material compartido. Los retratos, sprites de suministro, plataforma y seis especies usan los sistemas de producción. Las cuatro mercancías profesionales están preparadas para las rutinas de reparto. Los guardianes sólo se probaron en sus contratos de animación.

| Comparación | Anterior | Entrega 3 |
|---|---|---|
| Herrería | [Antes](tercera/antes-brann-interior.jpg) | [Ahora](tercera/brann-interior.jpg) |
| Botica | [Antes](tercera/antes-mara-interior.jpg) | [Ahora](tercera/mara-interior.jpg) |
| Armería | [Antes](tercera/antes-silas-interior.jpg) | [Ahora](tercera/silas-interior.jpg) |
| Exploración | [Antes](tercera/antes-teo-interior.jpg) | [Ahora](tercera/teo-interior.jpg) |
| Lonja | [Antes](tercera/antes-lonja-interior.jpg) | [Ahora](tercera/lonja-interior.jpg) |
| Caja | [Antes](tercera/antes-carga.jpg) | [Ahora](tercera/carga.jpg) |
| Lobo | [Antes](tercera/antes-lobo.jpg) | [Ahora](tercera/lobo.jpg) |
| Brann | [Antes](tercera/antes-brann.jpg) | [Ahora](tercera/brann.jpg) |
| Mara | [Antes](tercera/antes-mara.jpg) | [Ahora](tercera/mara.jpg) |

**Importante para la revisión.** Los retratos y el lobo están tomados con cámara de detalle en el mundo. Las casas y la Caja usan tercera persona. Ver [limitaciones y resultados negativos](tercera/README.md#comprobaciones-y-alcance). Faltan teléfono físico y validación de mapa y adaptación con render activo. Las secciones siguientes son históricas.

---

# Arte 06 · entrega 2 · la Caja del Área

[Ejecutable 4f28433](https://github.com/RetadorDPS/OmegaHub/commit/4f284338022cd0000847538c2ba09385f9040523) · [Informe de la Caja](caja/README.md) · [Estándar permanente](ESTANDAR.md) · [Instrucciones para Claude](../../../DESPLEGAR_CON_CLAUDE.md)

En partida individual, la Caja entrega una unidad antes del anochecer. La recogida guarda el objeto y la marca de entrega juntos. Se verificaron cinco reanudaciones. En la plaza se midieron 177 llamadas y 89.190 triángulos frente a 179 y 87.310. Falta validación física y económica.

[Plaza anterior](caja/antes-plaza.jpg) · [Plaza actual](caja/plaza.jpg) · [Muelle anterior](caja/antes-muelle.jpg) · [Muelle actual](caja/muelle.jpg) · [Ración disponible](caja/carga.jpg) · [Después de recoger](caja/retirada.jpg) · [Ciclo en Bajo](caja/ciclo.mp4) · [Mediciones](caja/coste.json) · [Control del autónomo](caja/control-autonomo.json)

---

# Maze Runner · Arte 06 · entrega 1

[Ejecutable a3318a224238dc9617e8a3a9cb55c43751636e97](https://github.com/RetadorDPS/OmegaHub/commit/a3318a224238dc9617e8a3a9cb55c43751636e97) · [Informe técnico](INFORME.md) · [Comparativa y coste](comparacion.md) · [Pruebas](pruebas.txt) · [Guía para Claude](../../../DESPLEGAR_CON_CLAUDE.md)

Rama `codex/arte-06`. Base v25.1 de Claude. Esta entrega espera validación en Preview. El vídeo se usa sólo como fondo del título. Las casas son 3D en partida y mantienen las tiendas exteriores. No hay un despliegue nuevo anunciado.

## Evidencias de la partida

Capturas individuales de Chromium y SwiftShader. Juego normal, modo individual, semilla manual 4242, guerrero, calidad 1, cámara del jugador. La herramienta fija la hora, pausa el juego, reposiciona al jugador y extrae el lienzo sin HUD. Las vistas de umbral emplean la misma posición y orientación antes y después. Las interiores acercan la cámara a 0,75 y no tienen pareja histórica. El estado de carga y el ajuste automático pueden variar entre ejecuciones.

| Lugar | v25.1 | Arte 06 | Interior |
|---|---|---|---|
| Menú | [Rodaje anterior](antes-menu.jpg) | [Vídeo en marcha](cine.jpg) | [Fondo preparado](../../../textures/umbral06.jpg) |
| Área | [Fogata](antes-area.jpg) | [Fogata](area.jpg) | [Anclajes de la semilla](anclajes.json) |
| Hacienda | [Entrada](antes-lonja.jpg) | [Entrada](lonja.jpg) | [Depósito de suministros](lonja-interior.jpg) |
| Brann | [Entrada](antes-brann.jpg) | [Entrada](brann.jpg) | [Fragua y parrilla](brann-interior.jpg) |
| Mara | [Entrada](antes-mara.jpg) | [Entrada](mara.jpg) | [Botica y costura](mara-interior.jpg) |
| Teo | [Entrada](antes-teo.jpg) | [Entrada](teo.jpg) | [Mesa de cartografía](teo-interior.jpg) |
| Silas | [Entrada](antes-silas.jpg) | [Entrada](silas.jpg) | [Armería](silas-interior.jpg) |

[Ver o descargar la secuencia completa de 9 s](https://raw.githubusercontent.com/RetadorDPS/OmegaHub/a3318a224238dc9617e8a3a9cb55c43751636e97/maze-runner/video/umbral06.mp4). Los planos se generaron con Three.js y los recintos de Arte 05 con iluminación y fondo específicos. No son fotogramas de una partida ordinaria.

## Elementos que aún requieren integración

[Contrato de los encuentros](../../../art05/encuentros.js) · [Esqueletos y desplazamientos medidos](deformacion.json) · [Prueba de anclajes](../../../tools/art06/oficios.mjs) · [Registro de coordinación](../arte-05/INTEGRACION_CLAUDE.md)

Las referencias de aviso de [Nhal](../../../art05/sonidos/nhal.ogg), [Ossia](../../../art05/sonidos/ossia.ogg), [Urd](../../../art05/sonidos/urd.ogg) y [Veyra](../../../art05/sonidos/veyra.ogg) son prototipos de sonido independientes. Los gestos aceptan el reloj de ataque de Claude. Los cuatro guardianes siguen fuera de la generación normal. El santuario de Irión conserva la implementación ya integrada por Claude.

Al revisar, valorar por separado la lectura de las profesiones desde la puerta, el contraste de los objetos de botín, la repetición de los laterales, la escala frente al protagonista y el coste de los espacios amueblados. La fluidez del teléfono sigue sin medir.
