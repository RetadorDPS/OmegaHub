# Claude 2 · Dirección artística, animación y combate visible

Ejecuta en g2/s03-arte. Lee README.md y CONTRATO.md completos y abre las seis láminas. Tu meta es que se reconozca cada vista en movimiento y en pantalla móvil. Avanza con módulos propios y datos de prueba hasta disponer de geometría real. No esperes al 1 para empezar. El 1 coordina publicación. No crear otro modo ni reemplazar la partida con un visor.

## B1 · Establecer el aspecto y el coste

- Audita render actual, src/actor3d.js, gear3d, expedition3d, faunaOrganica, nature3d, wallflora3d, combatfx3d, audio, interfaz e inventario. Verifica GLB reales y animaciones en la revisión vigente y apunta carencias. Prioriza recursos propios ya disponibles y documenta procedencia de cualquier recurso libre adicional. No gastar créditos. No integrar las imágenes como escenario ni cargar docs en el cliente.
- Crea la vista descrita en CONTRATO y una prueba local reproducible con cámara diagonal, centro despejado y medidas reales del héroe. Entrega un primer módulo importable al 1. El personaje de las láminas representa escala y contraste. Mantener ambos protagonistas, cara, equipo elegido y progresión sin forzar otra apariencia.
- Toma 01 como patrón de luz diurna, 03 de arquitectura, 05 nocturno y 06 combate. Estilo 3D de realismo estilizado, caliza gastada, latón envejecido, telas verde petróleo y granate. El motivo de tres anillos identifica mecanismos y puntos de orientación. Evita repetir el mismo círculo en toda sala. Sugerir profundidad por valores, color y sombra. No quemar el suelo claro ni ocultar al enemigo oscuro.

## B2 · Dar carácter a cada ruta

1. Avenida. Elaborar módulos de losa, borde, zócalo, remate, arco, contrafuerte, cadena y torno. Añadir estatuas y banderolas como referencias lejanas. Variar orientación, juntas, desgaste y musgo. Contraste sobrio bajo los pies. Cubrir el corte de muro con piedra mate. Coordinación exacta con las colisiones del 1.
2. Jardín. Agua poco profunda con color por profundidad, fondo visible, normales animadas, espuma en saltos y ondas locales. Reflejo económico y alternativa ligera. Piedra mojada en orilla, árboles enraizados, lianas colgando sólo de apoyos y plantas agrupadas según humedad. Comprobar normales y anclaje por superficie. Mantener las rutas y la silueta del héroe despejadas. Sin planos de hojas vistos de canto.
3. Galerías. Mezcla de luz de patio y sombra de bóveda, pilares que sostienen el puente y peldaños legibles. Recortar el tablero al entrar debajo sin desaparecer el apoyo de un enemigo visible arriba. Ocultar por visión cuando proceda.
4. Refugio. Brasas, humo fino, faroles de hierro, mapas, telas y objetos útiles. La mesa y la cama coinciden con la interacción. Sin fugas luminosas a la calle. Sombras de contacto para muebles y pies.
5. Cruce. Azul profundo con zonas cálidas, siluetas a contraluz y niebla local. Iluminar primero al personaje y la amenaza. Farol en mano compatible con arma, mochila y escudo. Evitar antorchas triangulares o luz sin fuente.
6. Plaza. Contrapesos, herrajes, braseros con llama irregular y espacio libre para leer trayectorias. La animación de cadenas confirma el atajo. El jefe debe reconocerse por postura y arma desde lejos. Conservar su modelo base si hace falta y diferenciar casco, tela, material y ritmo de movimiento del Verdugo.

## B3 · Cuerpo, efectos y sonido

- Comprobar caminar, correr, frenar, retroceder, girar y esquivar en ocho direcciones. Ajustar velocidad del paso al desplazamiento. Escalera con apoyo alternado, salto corto con palma sobre el borde, trepa con anticipación, agarre, tracción y recepción. Anclar manos y pies a geometría real. Evitar brazos partidos, rodillas invertidas, pies deslizantes o personajes flotando. Probar transiciones lentas y rápidas con y sin equipo.
- Validar empuñadura, mano de apoyo, cuerda y flecha, tamaño de lanza, hacha, espada y funda en ambos cuerpos. Resolver solapes con mochila, farol y escudo. Reflejar lo realmente equipado en el mundo y conservar las miniaturas existentes.
- Crear señales distintas para lobo, leopardo, lancero, minotauro y jefe. Pisadas sobre piedra, agua o madera con variación. Separar cadenas, aliento, garra y arrastre por timbre. Atenuar con distancia y obstáculos sin revelar posición exacta por iconos. Limitar voces y partículas. Evitar música ajena.
- Conectar cada aviso al ataque real. Barrido en sector, línea de impacto, trayectoria de cadena. Color más contorno, dirección y sonido. El indicador se detiene en paredes y no se dibuja en plantas vecinas. Cancelar en interrupción, muerte o cambio de zona. Impacto sólo al confirmar contacto, metal contra escudo, polvo contra piedra, onda contra agua. Destellos breves, ajuste de movimiento reducido y sin sacudida obligatoria.

## B4 · Controles horizontales

Una misma interfaz original para las seis vistas. Joystick a izquierda, ataque dominante, esquiva y habilidades disponibles a derecha, interacción contextual y acceso compacto a mochila. Minimapa con área descubierta. Mantener vida y resistencia legibles sin copiar literalmente las barras ilustrativas. Respetar zonas seguras, dedos simultáneos y blancos táctiles de al menos 44 px CSS cuando sea viable. Arrastrar arco o habilidad muestra trayectoria, soltar ejecuta, cancelar no consume. No mostrar botones ficticios. El 1 aplica reglas y entrada. Comprobar que al salir no quedan capas invisibles interceptando gestos.

## B5 · Rendimiento y entrega

Reutilizar geometrías, materiales, atlas e instancias por tramo. Sombras precalculadas en lo estático cuando sea viable. Pocas luces dinámicas, límites de distancia, carga anticipada del tramo vecino y descarte seguro de recursos al salir. No descargar todos los modelos al inicio. Probar calidad alta y ligera. Registrar métricas y capturas reales desde cada punto, revisar lado a lado, corregir y repetir. Probar también en el mundo del 1 con una rama local de integración, dejando sus archivos intactos en tu rama. Subir avances y resultados a g2/s03-arte, documentar importación y SHA en AVANCE-2.md, coordinar correcciones hasta la aceptación conjunta. No desplegar por separado.
