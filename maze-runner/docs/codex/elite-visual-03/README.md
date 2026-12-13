# La esclusa de nácar

**Maze Runner · Proyecto Élite 03** — Una calzada en la que la orden de los juncos contenía la marea. El dibujo de la concha de Oruvia se repite en los grabados de Ilan y en el aro que cierra el acueducto.

![El Yelmo de Pleamar, vista de día en WebGL](yelmo.jpg)

**Actualización del equipo**. Ilan lleva ahora el Yelmo de Pleamar. Abre Examinar y pulsa Quitar casco o Poner casco. La elección se conserva al volver a la calzada hasta que recargues la página.

[Perfil](yelmo-perfil.jpg) · [Arnés completo](yelmo-arnes.jpg) · [Cuerpo entero](yelmo-cuerpo.jpg) · [Detalle móvil](yelmo-movil.jpg) · [En la calzada](yelmo-juego.jpg) · [Ataque en vertical](yelmo-duelo.jpg) · [Mediciones](yelmo.json)

[Descargar el HTML portátil](https://raw.githubusercontent.com/RetadorDPS/OmegaHub/codex/elite-visual-03/maze-runner/docs/codex/elite-visual-03/Elite-03.html) · [Álbum original de 29 páginas](REVISION.pdf) · [Vídeo sin yelmo](duelo.mp4) · [Informe técnico](INFORME.md) · [Revisión en otro chat](PARA_CHATGPT.md) · [Datos completos](medidas.json)

## Cómo jugar

La versión portátil ocupa unos 29 MB. Guarda el archivo y ábrelo con un navegador moderno que permita ejecutar HTML local, WebGL 2 e import maps. La previsualización de archivos del teléfono puede bloquear los scripts. Para servir la versión modular desde la carpeta `maze-runner`, ejecuta `python3 -m http.server 8010 --bind 127.0.0.1` y visita [elite.html](http://127.0.0.1:8010/elite.html). El empaquetado y el despliegue aislado están en [el informe](INFORME.md#despliegue-independiente).

- **Recorrido**. Arrastra la palanca izquierda para caminar y el fondo para girar. Pellizca con dos dedos para acercarte. Correr y Agachar son interruptores. Mantén Cubrir para defenderte. En teclado usa WASD, Mayús, C, Q, espacio, E para esquivar y F para atacar.
- **Sierpe de ribera**. Avanza hasta la primera marca de oro. La criatura pasa de carrera a paso corto y baja la cabeza. Sal del círculo naranja o bloquea. Pulsa Atacar varias veces para encadenar golpes.
- **Oruvia**. Tras la primera victoria, mira hacia el aro del fondo y acércate. Salta cuando vaya a cerrarse el aviso azul. Los ataques se suceden más deprisa al perder media vida. Puedes seguir explorando después del duelo. Reiniciar restaura el encuentro.
- **Examinar**. Gira y amplía cada detalle de los mismos modelos. Elige una animación cuando aparezca el selector. Alterna Ver Lab 02 y Ver Élite 03. Volver conserva la partida de esta sesión. El selector de luz muestra la acción que producirá el siguiente toque.
- **FPS**. Abre el panel, empieza una medición y copia el resultado tras varios recorridos. Al cambiar de calidad, de iluminación o de vista se inicia otra serie. Para una prueba térmica deja la misma calidad durante diez minutos y copia los resultados cada dos minutos, junto con el modelo del dispositivo y el navegador. El botón Reiniciar también reinicia la muestra.

[HUD vertical](vertical.png) · [HUD horizontal](horizontal.png) · [Móvil](movil.jpg) · [Equilibrada](equilibrada.jpg) · [Élite](elite.jpg) · [Día](dia.jpg)

## Comparaciones WebGL de la primera entrega sin casco

Cada enlace abre una captura individual de 1440 × 940. Cada par comparte cámara, unidad de escena, iluminación diurna y el ajuste máximo en el mismo visor Three.js r169. Se cargan los constructores originales de Visual Lab 02 desde ae4b82d. Se conservan las dimensiones propias, las poses de reposo y las diferencias entre especies. El par Juego usa la cámara de seguimiento sin enemigos para comparar el entorno y al personaje. Las fotos del combate se tomaron durante la simulación.

| Detalle | Visual Lab 02 | Élite 03 |
| --- | --- | --- |
| Rostro | [Arel](rostro-02.jpg) | [Ilan](rostro-03.jpg) |
| Cuerpo completo | [Guerrero](guerrero-02.jpg) | [Custodio](guerrero-03.jpg) |
| Cabello | [Perfil anterior](cabello-02.jpg) | [Mechones y barba](cabello-03.jpg) |
| Armadura | [Equipo de Arel](armadura-02.jpg) | [Arnés del estuario](armadura-03.jpg) |
| Espada | [Espada del laboratorio](espada-02.jpg) | [Velaria](espada-03.jpg) |
| Criatura | [Zorro](criatura-02.jpg) | [Sierpe](criatura-03.jpg) |
| Jefe y testigo humano | [Aster](jefe-02.jpg) | [Oruvia](jefe-03.jpg) |
| Vegetación | [Orilla anterior](vegetacion-02.jpg) | [Ribera](vegetacion-03.jpg) |
| Arquitectura | [Ruinas](arquitectura-02.jpg) | [Acueducto](arquitectura-03.jpg) |
| Juego | [Calzada de los sellos](juego-02.jpg) | [Esclusa](juego-03.jpg) |

![Rostro de Ilan a luz de día](rostro-03.jpg)

![Arnés grabado y paño teñido](armadura-03.jpg)

![Sierpe de ribera](criatura-03.jpg)

![Oruvia e Ilan a escala](jefe-03.jpg)

## El enfrentamiento

[Primer intercambio](combate-1.jpg) · [Despertar](combate-2.jpg) · [Aviso de área](combate-3.jpg)

![La madre de la esclusa prepara el golpe](combate-3.jpg)

El vídeo intercala fragmentos del duelo a diez imágenes simuladas por segundo y omite los intervalos entre ellos. Los fotogramas salen del canvas en modo Móvil. La fluidez del archivo de vídeo no mide la del dispositivo. Todas las imágenes de esta carpeta proceden del navegador.
