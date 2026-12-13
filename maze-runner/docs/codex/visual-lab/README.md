# Maze Runner — Visual Lab

[Revisión para otro chat](PARA_CHATGPT.md) · [PDF con las capturas comentadas](REVISION.pdf)

**Experimento 02 · El taller del estuario** · `codex/visual-lab-02` desde [0803c3a](https://github.com/RetadorDPS/OmegaHub/commit/0803c3a). Conserva [el Santuario de Irión](../santuario-01/README.md). Este prototipo independiente no inicia una partida ni escribe en el inventario, las dificultades o el cooperativo.

![La calzada de los sellos en tercera persona](juego.jpg)

[Descargar el laboratorio portátil](https://github.com/RetadorDPS/OmegaHub/raw/refs/heads/codex/visual-lab-02/maze-runner/docs/codex/visual-lab/Visual-Lab.html) · [Galería](#galería) · [Comparaciones](#comparaciones) · [Pruebas, licencias y coste de integración](INFORME.md) · [Vídeo del recorrido](recorrido.mp4) · [Vídeo del arco](arco.mp4)

El HTML incluye modelos, materiales y módulos. Descárgalo y ábrelo en un navegador con WebGL 2 e import maps. Si el teléfono sólo ofrece el visor de archivos, usa la versión servida por HTTP. Dentro de `maze-runner/` se puede iniciar con `python3 -m http.server 8010`. La entrada del visor es `/visual-lab.html` y la del recorrido es `/visual-lab.html?play=1`. Para distribuir la demo basta con alojar una copia de [Visual-Lab.html](Visual-Lab.html) como `index.html` en un sitio estático independiente y añadir `?play=1` para el recorrido.

Arrastra para girar, usa dos dedos o la rueda para acercar la cámara y pulsa el nombre para elegir otra muestra. **Aislar piezas**, **Empuñar** y **Ver original** cambian la presentación. Elige un personaje, luz y calidad antes de pulsar **Recorrer**. Avanza por la calzada y recoge tres sellos. Usa la palanca, Correr y Saltar o WASD, Mayús y espacio. El escenario de juego es un tramo acotado sin combate ni guardado.

## Tres direcciones

| A · Naturalista | B · Fantasía oscura | C · Realismo estilizado |
|---|---|---|
| [![Brigantina](estilo0.jpg)](estilo0.jpg) | [![Elmo](estilo1.jpg)](estilo1.jpg) | [![Portuario](estilo2.jpg)](estilo2.jpg) |
| Cuero, remaches, tonos terrosos y rostro sin pigmentos de clan | Máscara, cuernos, metal oscuro y contraluz cálido | Índigo, latón, paños rojos y rayas de pigmento |

Recomiendo **C**. Las bandas de metal y el color del manto mantienen legible el oficio desde la espalda. Reservaría la silueta de B para guardianes y la sencillez de A para el campamento. Las tres propuestas comparten la anatomía estilizada de Quaternius. A explora proporciones y materiales naturales dentro de ese límite.

![Mirna, detalle facial en WebGL](rostro1.jpg)

## Comparaciones

Cada par usa la misma cámara, iluminación y unidad de escena. Se puede abrir cada imagen original por separado. Los encuadres se han reconstruido en el visor con los constructores originales. El campamento compara una selección de los accesorios del Área sobre el mismo suelo. El lobo y el zorro son dos especies distintas. Los jefes se muestran junto a la misma persona.

| Muestra | Actual | Propuesta |
|---|---|---|
|Personaje| [![Original](par0-a.jpg)](par0-a.jpg) | [![Propuesta](par0-b.jpg)](par0-b.jpg) |
|Coraza| [![Original](par1-a.jpg)](par1-a.jpg) | [![Propuesta](par1-b.jpg)](par1-b.jpg) |
|Espada| [![Original](par2-a.jpg)](par2-a.jpg) | [![Propuesta](par2-b.jpg)](par2-b.jpg) |
|Depredador| [![Original](par3-a.jpg)](par3-a.jpg) | [![Propuesta](par3-b.jpg)](par3-b.jpg) |
|Irión y Aster| [![Original](par4-a.jpg)](par4-a.jpg) | [![Propuesta](par4-b.jpg)](par4-b.jpg) |
|Área inicial| [![Original](par5-a.jpg)](par5-a.jpg) | [![Propuesta](par5-b.jpg)](par5-b.jpg) |

## Galería

Fotogramas individuales del lienzo WebGL en Chromium. La mayoría miden 1360 × 880. Baja usa el tamaño real reducido. Los vídeos proceden de secuencias de fotogramas a paso fijo de 1/12 s. Su velocidad de reproducción es independiente del rendimiento medido.

### Personajes

- **Arel, guerrero** · [Rostro](rostro0.jpg) · [Frente](cuerpo0.jpg) · [Perfil](perfil0.jpg) · [Espalda](dorso0.jpg) · [Recorrido](ruta0.jpg)
- **Mirna, arquera** · [Rostro](rostro1.jpg) · [Frente](cuerpo1.jpg) · [Perfil](perfil1.jpg) · [Espalda](dorso1.jpg) · [Recorrido](ruta1.jpg)
- **Oren, mago** · [Rostro](rostro2.jpg) · [Frente](cuerpo2.jpg) · [Perfil](perfil2.jpg) · [Espalda](dorso2.jpg) · [Recorrido](ruta2.jpg)
- **Enna, exploradora** · [Rostro](rostro3.jpg) · [Frente](cuerpo3.jpg) · [Perfil](perfil3.jpg) · [Espalda](dorso3.jpg) · [Recorrido](ruta3.jpg)
- **Kai, superviviente sin armadura** · [Rostro](rostro4.jpg) · [Frente](cuerpo4.jpg) · [Perfil](perfil4.jpg) · [Espalda](dorso4.jpg) · [Recorrido](ruta4.jpg)
- **Einar, veterano** · [Rostro](rostro5.jpg) · [Frente](cuerpo5.jpg) · [Perfil](perfil5.jpg) · [Espalda](dorso5.jpg) · [Recorrido](ruta5.jpg)

### Armaduras

- **Cuero del rastreador** · [Aislada](piezas0.jpg) · [Frente](atuendo0-0.jpg) · [Perfil](atuendo0-1.jpg) · [Espalda](atuendo0-2.jpg)
- **Guardabosques** · [Aislada](piezas1.jpg) · [Frente](atuendo1-0.jpg) · [Perfil](atuendo1-1.jpg) · [Espalda](atuendo1-2.jpg)
- **Coraza del puerto** · [Aislada](piezas2.jpg) · [Frente](atuendo2-0.jpg) · [Perfil](atuendo2-1.jpg) · [Espalda](atuendo2-2.jpg)
- **Hábitos del oráculo** · [Aislada](piezas3.jpg) · [Frente](atuendo3-0.jpg) · [Perfil](atuendo3-1.jpg) · [Espalda](atuendo3-2.jpg)
- **Orden del ocaso** · [Aislada](piezas4.jpg) · [Frente](atuendo4-0.jpg) · [Perfil](atuendo4-1.jpg) · [Espalda](atuendo4-2.jpg)

![Orden del ocaso](atuendo4-0.jpg)

### Armas

- **Espada del estuario** · [Detalle](arma0.jpg) · [En mano](mano0.jpg)
- **Mandoble de Soria** · [Detalle](arma1.jpg) · [En mano](mano1.jpg)
- **Daga de médula** · [Detalle](arma2.jpg) · [En mano](mano2.jpg)
- **Hacha de brecha** · [Detalle](arma3.jpg) · [En mano](mano3.jpg)
- **Lanza de marea** · [Detalle](arma4.jpg) · [En mano](mano4.jpg)
- **Martillo del diezmo** · [Detalle](arma5.jpg) · [En mano](mano5.jpg)
- **Arco de zarza** · [Detalle](arma6.jpg) · [En mano](mano6.jpg)
- **Escudo del vigía** · [Detalle](arma7.jpg) · [En mano](mano7.jpg)
- **Báculo de los ecos** · [Detalle](arma8.jpg) · [En mano](mano8.jpg)
- **La boca del sol** · [Detalle](arma9.jpg) · [En mano](mano9.jpg)

![La boca del sol](arma9.jpg)

### Bestiario

[Zorro de los juncos](fauna0.jpg) · [Caimán de sal](fauna1.jpg) · [Desollado](fauna2.jpg) · [Tejedora de ámbar](fauna3.jpg) · [Manto nocturno](fauna4.jpg) · [Escarabajo torre](fauna5.jpg) · [Gusano de cal](fauna6.jpg) · [Oráculo de esporas](fauna7.jpg)

![Caimán de sal](fauna1.jpg)

### Jefes y escala humana

[Aster, Rey sin alba](jefe0.jpg) · [Uro, El monte errante](jefe1.jpg) · [Nadir, Ojo de la sima](jefe2.jpg)

![Uro, El monte errante](jefe1.jpg)

### Biomas

[Campamento del lindero](mundo0.jpg) · [Los muros vivos](mundo1.jpg) · [La calzada de los sellos](mundo2.jpg) · [Marjal de las linternas](mundo3.jpg) · [Gruta de los dientes](mundo4.jpg) · [Bastión del ocaso](mundo5.jpg) · [Observatorio sumergido](mundo6.jpg)

![Los muros vivos](mundo1.jpg)

### Un lugar bajo seis luces

[Día](luz0.jpg) · [Atardecer](luz1.jpg) · [Noche](luz2.jpg) · [Antorchas](luz3.jpg) · [Subterráneo](luz4.jpg) · [Niebla](luz5.jpg)

### Niveles de calidad

[Baja](calidad0.jpg) · [Media](calidad1.jpg) · [Alta](calidad2.jpg)

### Animación

[Respirar](gesto0.jpg) · [Caminar](gesto1.jpg) · [Correr](gesto2.jpg) · [Saltar](gesto3.jpg) · [Agacharse](gesto4.jpg) · [Escalar](gesto5.jpg) · [En guardia](gesto6.jpg) · [Tensar arco](gesto7.jpg) · [Atacar](gesto8.jpg) · [Bloquear](gesto9.jpg) · [Esquivar](gesto10.jpg) · [Recibir daño](gesto11.jpg)
