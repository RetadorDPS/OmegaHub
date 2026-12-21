# MISIÓN EXP-01C — RECONSTRUCCIÓN GRÁFICA PROFESIONAL DEL MUNDO, ESCENARIOS, ILUMINACIÓN Y MOTOR GRÁFICO

> Texto literal del encargo del propietario (21-dic-2026). Continúa directamente desde EXP-01B. Prioridad máxima.

Continúa directamente desde EXP-01B.

Esta misión tiene PRIORIDAD MÁXIMA.

El propietario ha revisado las últimas capturas y considera
que la calidad gráfica actual está considerablemente
por debajo del potencial que debería tener el videojuego.

Tenemos suficiente territorio construido.

Queda temporalmente pausada la creación de nuevas regiones
y grandes expansiones territoriales.

Ahora necesitamos transformar profundamente la apariencia
del mundo existente.

Queremos conseguir una calidad visual competitiva con
videojuegos comerciales modernos para teléfonos móviles.

No queremos seguir viendo un escenario que parezca
un prototipo construido mediante bloques, paredes
repetitivas, vegetación artificial y espacios vacíos.

## 1. RESPONSABILIDAD EXCLUSIVA

Otro Claude está trabajando simultáneamente en M14.

El otro Claude es responsable de:

- Personajes.
- Anatomía.
- Animaciones.
- Cámara del jugador.
- Armas.
- Armaduras.
- Inventario.
- Criaturas.
- Combate.
- Efectos asociados a ataques y habilidades.
- Controles.

No interfieras con esos sistemas.

Tu responsabilidad exclusiva será:

- Motor gráfico ambiental.
- Calidad del renderizado.
- Materiales.
- Texturas.
- Arquitectura.
- Terrenos.
- Vegetación.
- Iluminación.
- Sombras.
- Agua.
- Atmósfera.
- Clima.
- Efectos ambientales.
- Horizonte.
- Continuidad visual del mundo.
- Optimización gráfica.
- Configuración de calidad.
- Evaluación de las limitaciones del motor.

Conserva las interfaces necesarias para integrar
el trabajo del primer Claude.

Mantén la compatibilidad con el sistema de cámara
y colisiones existente.

## 2. ASUME LOS SIGUIENTES ROLES

Actúa simultáneamente como:

- Director artístico de videojuegos.
- Director técnico de renderizado.
- Ingeniero gráfico especializado en Three.js.
- Especialista en WebGL y WebGPU.
- Artista ambiental 3D.
- Especialista en materiales PBR.
- Diseñador de iluminación.
- Arquitecto de mundos abiertos.
- Especialista en generación procedural.
- Artista de efectos ambientales.
- Especialista en optimización para Android.
- Responsable de calidad visual.

Si tienes acceso a subagentes, distribuye partes
independientes del trabajo entre especialistas.

Utiliza revisiones cruzadas.

Dedica un agente o una fase independiente a detectar
defectos visuales en los resultados producidos.

No aceptes automáticamente que una implementación
es correcta porque las pruebas de código se superen.

## 3. AUDITORÍA DEL MOTOR ACTUAL

Estudia profundamente el motor gráfico existente.

Revisa especialmente:

- src/render3d.js
- src/stream3d.js
- src/landmarks3d.js
- src/vertical.js
- src/vestido3d.js
- Generación de biomas.
- Sistema de materiales.
- Oclusión.
- Iluminación.
- Sombras.
- Resolución dinámica.
- Generación de terreno.
- Carga y descarga de sectores.

Determina qué está impidiendo alcanzar una calidad
visual considerablemente superior.

Investiga:

- Resolución interna efectiva.
- Pixel ratio.
- Escalado automático.
- Calidad de texturas.
- Filtrado anisotrópico.
- Compresión.
- Materiales utilizados.
- Geometría.
- Iluminación.
- Gestión del color.
- Draw calls.
- Triángulos visibles.
- Memoria gráfica.
- Tiempo de CPU.
- Tiempo de GPU cuando pueda medirse.

Identifica si nuestras limitaciones proceden del motor,
la implementación, los materiales, la configuración
o los recursos artísticos.

Genera una referencia visual y de rendimiento antes
de comenzar las modificaciones.

Continúa inmediatamente con la implementación.

## 4. INVESTIGACIÓN DE RECURSOS PROFESIONALES GRATUITOS

Tienes autorización para investigar en Internet,
descargar, procesar e integrar recursos gratuitos
que permitan utilización comercial y redistribución
compatible con nuestro repositorio público.

Investiga especialmente:

https://polyhaven.com
https://ambientcg.com
https://quaternius.com
https://kenney.nl/assets
https://opengameart.org
https://www.blender.org
https://threejs.org
https://godotengine.org

Busca recursos de calidad profesional para:

- Piedra antigua.
- Piedra erosionada.
- Muros de mampostería.
- Rocas.
- Tierra.
- Barro.
- Hierba.
- Musgo.
- Madera.
- Troncos.
- Raíces.
- Vegetación.
- Hojas.
- Suelos húmedos.
- Ruinas.
- Elementos arquitectónicos.
- Materiales PBR.
- Texturas de iluminación.
- Agua.
- Cielos.
- Shaders.
- Efectos atmosféricos.

Prioriza recursos CC0 y licencias abiertas compatibles.

Verifica individualmente las condiciones de uso.

Documenta nombres, autores, enlaces y licencias.

No incorpores recursos pirateados ni extraídos de
videojuegos comerciales.

No gastes dinero ni créditos de Tripo.

No te limites a recomendar recursos.

Descarga y utiliza aquellos que realmente mejoren
nuestro proyecto.

Si una textura generada anteriormente mediante código
es inferior a una textura profesional disponible,
sustitúyela.

## 5. RECONSTRUCCIÓN DE LA CONTINUIDAD DEL MUNDO

En las capturas entregadas se observan construcciones
que parecen suspendidas en el vacío, zonas blancas,
planos negros y partes del laberinto desconectadas.

Entendemos que algunas capturas proceden de herramientas
de diagnóstico con cámara libre y sin niebla.

Aun así, necesitamos garantizar que el entorno conserve
una representación visual coherente desde cualquier
posición alcanzable por el jugador.

Construye una arquitectura territorial por capas.

CAPA 1 — BASE GEOLÓGICA

Una representación continua y ligera del terreno
natural sobre el que se construye el laberinto.

CAPA 2 — SUBSUELO

Representación coherente de roca, cavidades, túneles,
habitaciones subterráneas y espacios interiores.

CAPA 3 — SUPERFICIE

Terreno detallado, caminos, piedra, tierra, vegetación,
desniveles y materiales naturales.

CAPA 4 — ARQUITECTURA

Muros, columnas, edificios, fortalezas, escaleras,
arcos, puentes y construcciones.

CAPA 5 — REPRESENTACIÓN DISTANTE

Versiones simplificadas de las grandes estructuras
y el terreno lejano.

CAPA 6 — HORIZONTE Y ATMÓSFERA

Siluetas lejanas, estructuras monumentales, cielo,
nubes, profundidad atmosférica e iluminación.

No construyas todos los sectores con máximo detalle
simultáneamente.

Utiliza representaciones simplificadas, LOD, HLOD,
agrupación de geometría y carga progresiva.

Cuando se descargue un sector detallado, conserva
una representación distante cuando pueda ser visible.

No permitas que aparezcan cortes abruptos del terreno.

No utilices una simple plataforma plana que atraviese
las habitaciones subterráneas.

Respeta las cavidades, entradas, pozos y abismos
intencionados.

No ocultes errores aumentando indiscriminadamente
la densidad de la niebla.

## 6. INMENSIDAD Y ESCALA MONUMENTAL

Todo el territorio actual pertenece al primer gran
piso del laberinto.

El Bosque Hundido, los subterráneos, balcones y
edificios de varias plantas forman parte del mismo
primer piso general.

Conserva los niveles internos necesarios para la
generación y navegación.

Queremos sentir que el personaje es diminuto frente
a un mundo gigantesco.

Trabaja especialmente:

- Muros monumentales.
- Contrafuertes.
- Torres.
- Columnas.
- Arcos de piedra.
- Grandes puertas.
- Puentes elevados.
- Pasajes superiores.
- Estructuras en ruinas.
- Relieves antiguos.
- Diferencias de escala.
- Profundidad vertical.

Evita que todos los muros sean perfectamente rectos,
lisos y uniformes.

Añade variaciones estructurales creíbles.

El jugador debe poder subir a una vivienda o balcón
sin descubrir los límites artificiales del escenario
ni poder escapar del laberinto.

Las enormes estructuras lejanas deben conservar
una silueta coherente desde las zonas elevadas.

## 7. RECONSTRUCCIÓN DE LOS MATERIALES

Las paredes actuales presentan una repetición visual
demasiado evidente.

Necesitamos transformar profundamente sus materiales.

Implementa una biblioteca de materiales PBR.

Incluye como mínimo:

- Piedra clara erosionada.
- Piedra oscura.
- Piedra volcánica.
- Mampostería antigua.
- Roca fracturada.
- Piedra húmeda.
- Tierra compactada.
- Tierra húmeda.
- Barro.
- Suelo pedregoso.
- Musgo.
- Madera envejecida.
- Hierro oxidado.
- Raíces.
- Vegetación.

Utiliza cuando corresponda:

- Base color.
- Normal maps.
- Roughness.
- Ambient occlusion.
- Metallic.
- Mapas de detalle.
- Variaciones de superficie.

Trabaja la escala física de las texturas.

Evita que una piedra parezca gigantesca en una pared
y diminuta en otra sin justificación.

Investiga técnicas de:

- Mezcla de materiales.
- Mapeado triplanar.
- Variación mediante ruido.
- Texturas de detalle.
- Mezcla según pendiente.
- Humedad localizada.
- Variación mediante colores de vértices.
- Eliminación de patrones repetitivos.
- Decals de suciedad y grietas.

Aplica estas técnicas selectivamente según su coste.

No utilices texturas de resolución excesiva en objetos
pequeños o distantes.

Prepara versiones de 512, 1024 y 2048 cuando resulte
conveniente.

Investiga compresión KTX2 y Basis Universal.

## 8. RECONSTRUCCIÓN DE SUELOS

Los suelos deben dejar de parecer superficies planas
cubiertas por una textura repetida.

Añade detalles como:

- Pequeñas piedras.
- Gravilla.
- Acumulaciones de tierra.
- Grietas.
- Hojas secas.
- Ramas.
- Musgo.
- Charcos.
- Huellas.
- Restos de madera.
- Desgaste de caminos.
- Bordes irregulares.
- Cambios de humedad.

Introduce variaciones suaves de geometría donde no
interfieran con las colisiones.

Los caminos transitados deben tener una apariencia
diferente a las zonas abandonadas.

Las esquinas y bases de los muros pueden acumular
suciedad, hojas y vegetación.

Utiliza instancias y agrupación de geometría.

No comprometas la navegación ni las animaciones
de los personajes.

## 9. VEGETACIÓN DE CALIDAD PROFESIONAL

La vegetación actual parece demasiado artificial.

Se observan lianas verticales, hierba uniforme,
patrones repetitivos y colores excesivamente vivos.

Reconstruye el sistema ambiental de vegetación.

Incorpora:

- Hierbas de diferentes alturas.
- Helechos.
- Arbustos.
- Musgo.
- Plantas trepadoras.
- Lianas curvadas.
- Raíces.
- Hojas secas.
- Ramas.
- Hongos.
- Pequeñas flores donde corresponda.
- Troncos deteriorados.

Distribuye la vegetación de forma natural.

Utiliza criterios como:

- Humedad.
- Exposición a la luz.
- Proximidad al agua.
- Tipo de terreno.
- Cercanía a muros.
- Frecuencia de tránsito.

Las lianas deben tener puntos de anclaje reales.

No permitas plantas flotantes.

No utilices líneas perfectamente verticales para
representar todas las enredaderas.

Introduce movimiento sutil de hojas y ramas
mediante shaders de viento económicos.

Utiliza instancias y niveles de detalle.

## 10. ILUMINACIÓN Y SOMBRAS

Esta sección requiere una dedicación especialmente alta.

Queremos una iluminación cinematográfica, físicamente
coherente y adecuada para la jugabilidad.

Investiga e implementa:

- Luz ambiental equilibrada.
- Luz solar direccional.
- Variación según la hora.
- Sombras suaves.
- Sombras de contacto.
- Oclusión ambiental.
- Rebote de iluminación aproximado.
- Iluminación indirecta.
- Iluminación de interiores.
- Adaptación progresiva de exposición.
- Iluminación de antorchas y hogueras.
- Reflejos ambientales.

Investiga lightmaps precalculados donde sean compatibles
con la generación procedural.

Utiliza oclusión ambiental precalculada en elementos
arquitectónicos estáticos cuando sea conveniente.

Evalúa SSAO en configuraciones gráficas altas.

Evita:

- Personajes aparentemente suspendidos.
- Piedras sin sombra de contacto.
- Interiores completamente negros.
- Paredes blancas por sobreexposición.
- Iluminación completamente plana.
- Sombras que parpadean.
- Sombras separadas de los objetos.
- Cambios bruscos de exposición.

Revisa la configuración actual de ACES,
tone mapping y gestión del color.

La iluminación debe contribuir a diferenciar los biomas.

## 11. CIELO, HORIZONTE Y ATMÓSFERA

Necesitamos que el cielo deje de parecer un espacio
vacío de color uniforme.

Implementa una representación atmosférica convincente.

Incluye:

- Gradiente atmosférico natural.
- Nubes.
- Movimiento lento.
- Variación del color solar.
- Amanecer.
- Mediodía.
- Atardecer.
- Noche.
- Luna.
- Estrellas.
- Profundidad atmosférica.

Introduce niebla localizada cuando corresponda.

Queremos que las estructuras monumentales pierdan
contraste progresivamente con la distancia.

Añade efectos de:

- Polvo suspendido.
- Rayos de luz.
- Pequeñas partículas ambientales.
- Hojas transportadas por el viento.
- Vapor.
- Humedad.
- Humo.

Conserva una visibilidad suficiente durante la noche.

El farol del jugador debe tener importancia real.

Prepara puntos de integración para sus luces sin
modificar el equipamiento del primer Claude.

## 12. AGUA Y EFECTOS CLIMÁTICOS

Mejora las superficies de agua existentes e incorpora
elementos ambientales compatibles con el escenario.

Investiga:

- Ondas mediante mapas normales.
- Reflejos aproximados.
- Variación de profundidad.
- Transparencia controlada.
- Espuma localizada.
- Pequeñas cascadas.
- Goteos.
- Charcos.
- Escorrentías junto a las paredes.
- Vegetación húmeda.

Prepara un sistema climático escalable.

- Cielo despejado.
- Cielo cubierto.
- Lluvia ligera.
- Lluvia intensa.
- Niebla.
- Tormentas ambientales.

Comienza con las condiciones que puedan integrarse
correctamente en el mundo existente.

La lluvia no deberá atravesar indiscriminadamente
los techos y habitaciones.

Las superficies mojadas deberán cambiar su apariencia.

No comprometas el rendimiento mediante reflejos
completos en todas las superficies.

## 13. ARQUITECTURA CREÍBLE

Revisa todas las edificaciones actuales.

Corrige:

- Escaleras suspendidas.
- Columnas sin base.
- Plataformas sin soporte.
- Balcones flotantes.
- Puentes sin estructura.
- Techos desconectados.
- Objetos atravesando paredes.
- Mobiliario sobre el vacío.
- Elementos sin cimentación.

Añade donde corresponda:

- Vigas.
- Soportes.
- Contrafuertes.
- Cornisas.
- Bases.
- Barandillas.
- Marcos.
- Dinteles.
- Escombros.
- Desgaste.
- Restos de construcciones anteriores.

Coordina cualquier cambio dimensional de escaleras
con el responsable de M14.

No modifiques unilateralmente las dimensiones
que utilizan sus animaciones.

Las construcciones deben transmitir que podrían
mantenerse físicamente en pie.

## 14. DECORACIÓN E HISTORIA AMBIENTAL

No quiero grandes habitaciones vacías con una mesa
y dos objetos colocados al azar.

Cada espacio deberá tener una función reconocible.

Desarrolla composiciones ambientales para:

- Campamentos.
- Talleres.
- Cabañas.
- Almacenes.
- Dormitorios.
- Refugios.
- Puestos comerciales.
- Ruinas.
- Lugares de batalla.
- Altares.
- Entradas.
- Salas secretas.
- Pasillos abandonados.

Utiliza objetos como:

- Barriles.
- Cajas.
- Cuerdas.
- Sacos.
- Herramientas.
- Bancos.
- Estanterías.
- Antorchas.
- Libros.
- Recipientes.
- Camas.
- Telas.
- Restos de expediciones.

Evita repetir exactamente la misma decoración
en todas las habitaciones.

Utiliza variaciones deterministas según la semilla
y el contexto del sector.

No obstruyas innecesariamente las rutas de navegación.

## 15. CONFIGURACIÓN GRÁFICA PROFESIONAL

Implementa un menú real de configuración gráfica.

PERFIL RENDIMIENTO

Para dispositivos con recursos limitados.

PERFIL EQUILIBRADO

Buena calidad y estabilidad.

PERFIL ALTO

Materiales detallados, mejores sombras, mayor distancia
y efectos ambientales.

PERFIL ULTRA

La máxima calidad que pueda ofrecer el motor
y el dispositivo.

PERFIL PERSONALIZADO

Permite configurar individualmente:

- Resolución interna.
- Escalado dinámico.
- Antialiasing.
- Calidad de texturas.
- Sombras.
- Distancia de dibujado.
- Vegetación.
- Oclusión ambiental.
- Iluminación.
- Agua.
- Reflejos.
- Efectos ambientales.
- Partículas.
- Bloom.
- Límite de FPS.

Guarda las preferencias.

Permite desactivar la reducción automática de resolución
para evaluar visualmente el máximo potencial del juego.

Conserva mecanismos de recuperación ante incompatibilidad,
consumo excesivo de memoria o pérdida del contexto gráfico.

Necesito poder probar personalmente el modo Ultra
desde mi teléfono.

## 16. SECTOR DE REFERENCIA ARTÍSTICA

Selecciona las Galerías de los Exploradores y su conexión
con la Avenida de los Colosos.

Trabaja esta zona con especial profundidad.

Quiero que sea nuestra demostración del máximo nivel
gráfico que podemos alcanzar.

Debe contener:

- Arquitectura monumental.
- Suelos detallados.
- Muros con materiales variados.
- Vegetación convincente.
- Iluminación natural.
- Sombras de contacto.
- Un campamento abandonado.
- Una habitación oculta.
- Un refugio.
- Una zona de agua o humedad.
- Escaleras correctamente cimentadas.
- Un horizonte coherente.
- Restos de expediciones.
- Efectos ambientales.
- Una escena nocturna especialmente inmersiva.

Mantén la zona dentro de la partida original.

No crees una demostración separada.

No crees otro modo de juego.

Una vez conseguido un nivel visual satisfactorio,
extiende los sistemas reutilizables al resto del mundo.

## 17. EVALUACIÓN DE THREE.JS Y GODOT

El propietario está dispuesto a cambiar de motor
si existe una limitación real que impida conseguir
la calidad gráfica deseada.

Investiga profundamente esta posibilidad.

Evalúa:

- Three.js actual.
- WebGL2.
- Capacidades WebGPU disponibles.
- Godot 4.
- Exportación nativa Android.
- Exportación web.

Determina qué podemos conseguir mejorando nuestra
implementación actual.

Si existen limitaciones importantes, construye una
prueba comparativa independiente utilizando Godot 4.

Utiliza una sección representativa de nuestro escenario.

Compara utilizando recursos equivalentes:

- Mismos materiales.
- Misma geometría.
- Misma iluminación de referencia.
- Misma resolución.
- Misma distancia visible.
- Cantidad de objetos equivalente.

Mide:

- Calidad visual.
- Rendimiento.
- Tiempo de carga.
- Consumo de memoria.
- Tamaño de distribución.
- Compatibilidad móvil.
- Facilidad de mantenimiento.
- Coste de migración.

Distingue claramente entre ejecución web y nativa.

No migres destructivamente el videojuego completo.

No abandones Three.js sin evidencias técnicas.

Si Godot resulta claramente superior para nuestro
proyecto, presenta un plan de migración progresiva
que conserve los recursos, el mundo y las partidas.

## 18. RENDIMIENTO Y HERRAMIENTAS DE DIAGNÓSTICO

Añade un panel de rendimiento accesible desde
las opciones de desarrollador.

Debe mostrar cuando sea posible:

- FPS actuales.
- FPS medios.
- Tiempo de fotograma.
- Resolución efectiva.
- Escalado dinámico.
- Triángulos visibles.
- Draw calls.
- Texturas cargadas.
- Geometrías activas.
- Memoria estimada.
- Sectores cargados.
- Perfil gráfico activo.

Permite registrar una sesión y exportar el informe.

Necesito poder realizar pruebas desde mi teléfono
para determinar el rendimiento real.

Objetivos orientativos:

- 60 FPS en equipos capaces.
- 30 FPS estables en equipos modestos.

No confundas resultados obtenidos mediante SwiftShader
con el rendimiento de teléfonos físicos.

Optimiza especialmente los tirones al entrar en sectores.

Conserva la máxima calidad posible en primer plano.

## 19. CONTROL DE CALIDAD VISUAL

Necesito comparaciones visuales reales antes y después.

Utiliza:

- La misma posición.
- La misma semilla.
- La misma hora.
- El mismo personaje.
- La misma resolución.
- El mismo encuadre.

Entrega capturas de:

- El Área.
- Corredores normales.
- Galerías de los Exploradores.
- Avenida de los Colosos.
- Paso del Verdugo.
- Murallas Huecas.
- Distrito Sepultado.
- Umbral de las Raíces.
- Bosque Hundido.
- Habitaciones ocultas.
- Refugios.
- Escaleras.
- Balcones.
- Escenarios nocturnos.

Captura también vídeos de desplazamiento entre sectores.

Las pruebas principales deberán utilizar la perspectiva
normal del jugador.

Las cámaras aéreas serán exclusivamente herramientas
de diagnóstico adicionales.

Analiza personalmente las imágenes.

Si encuentras objetos flotantes, zonas blancas,
texturas deformadas, espacios vacíos artificiales,
sombras incorrectas o cambios bruscos de detalle,
corrígelos antes de cerrar la misión.

## 20. ORGANIZACIÓN DEL TRABAJO

- EXP-01C.1 Auditoría gráfica y comparaciones iniciales.
- EXP-01C.2 Investigación e incorporación de recursos profesionales.
- EXP-01C.3 Continuidad territorial y eliminación de vacíos.
- EXP-01C.4 Materiales PBR y reconstrucción de suelos.
- EXP-01C.5 Iluminación y sombras.
- EXP-01C.6 Vegetación y naturaleza.
- EXP-01C.7 Arquitectura y cimentación.
- EXP-01C.8 Cielo, atmósfera, agua y clima.
- EXP-01C.9 Decoración ambiental.
- EXP-01C.10 Sector de referencia artística.
- EXP-01C.11 Configuración gráfica y optimización.
- EXP-01C.12 Evaluación del motor.
- EXP-01C.13 Extensión de mejoras, pruebas y publicación.

Trabaja progresivamente y realiza commits recuperables.

No te detengas después de una auditoría o de una
primera mejora superficial.

Continúa autónomamente entre las fases.

Mantén documentación de continuidad para poder
reanudar el trabajo si se agotan tus límites.

## 21. PUBLICACIÓN Y ENTREGA

La publicación directa en producción está autorizada.

Dominio:

https://maze-runner-laberinto.vercel.app

Antes de publicar:

- Revisa la versión activa.
- Incorpora las mejoras compatibles de M14.
- Conserva las partidas existentes.
- No sobrescribas el trabajo del primer Claude.
- Actualiza el Service Worker.
- Ejecuta las pruebas de regresión.
- Conserva una versión recuperable.

Después de publicar, verifica directamente el dominio.

Entrega:

1. Versión de producción actualizada.
2. Commit activo.
3. Comparaciones visuales antes y después.
4. Capturas y vídeos reales.
5. Resultados de rendimiento.
6. Recursos incorporados y licencias.
7. Configuraciones gráficas disponibles.
8. Comparativa técnica del motor.
9. Recomendación sobre Godot.
10. Defectos corregidos.
11. Problemas pendientes.
12. Instrucciones para probar la calidad Ultra.

## DIRECTIVA FINAL

Esta misión exige el máximo esfuerzo gráfico y artístico.

No queremos conformarnos con una calidad mediocre
simplemente porque estamos desarrollando un juego web.

Existen técnicas, herramientas y recursos gratuitos
que podemos aprovechar.

Investiga.

Experimenta.

Compara.

Implementa.

Observa personalmente los resultados.

Corrige los defectos.

Queremos entrar al juego y sentir que estamos dentro
de un mundo gigantesco, antiguo, peligroso, misterioso
y visualmente impresionante.

Queremos que una simple caminata por un corredor
resulte atractiva.

Que observar una estructura monumental produzca
sensación de inmensidad.

Que encontrar un bosque subterráneo resulte sorprendente.

Que la iluminación nocturna genere tensión.

Que cada espacio tenga identidad y personalidad.

No quiero que la próxima entrega sea simplemente
un informe indicando que todas las pruebas funcionan.

Quiero abrir el juego y apreciar inmediatamente
una transformación gráfica considerable.

Trabaja con la ambición y el rigor de un estudio
profesional de videojuegos.
