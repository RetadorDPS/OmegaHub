<!-- Texto ÍNTEGRO enviado por el propietario el 2026-12-08T20:44:15.871Z (UTC). No editar: es la fuente original. -->

PROYECTO: EVOLUCIÓN INTEGRAL DEL VIDEOJUEGO — FASE 1

ENTREGA 1: AUDITORÍA TÉCNICA, ARQUITECTURA Y PLAN DE CONSTRUCCIÓN

Quiero que actúes como un equipo profesional de desarrollo de videojuegos formado por arquitectos de software, diseñadores de RPG, especialistas en videojuegos 3D, inteligencia artificial, animación, rendimiento móvil y diseño de sistemas de progresión.

Vamos a iniciar una nueva etapa de desarrollo de nuestro videojuego de supervivencia y exploración en un enorme laberinto.

Esta será una evolución progresiva del videojuego existente. No quiero una reconstrucción ni una demostración independiente.

Tu responsabilidad es trabajar directamente sobre el proyecto real, conservar lo que funciona y construir las nuevas funcionalidades sobre su arquitectura actual.

1. VISIÓN GENERAL DEL PROYECTO

El objetivo es evolucionar el videojuego hacia una experiencia de RPG de supervivencia, exploración, mazmorras, fabricación, equipamiento, clases, criaturas y jefes.

El mundo debe crecer progresivamente hasta poder soportar aproximadamente 100 sectores o zonas conectadas.

Cada sector podrá tener:

- Bioma propio.
- Geometría y distribución.
- Vegetación.
- Iluminación.
- Ambiente sonoro.
- Criaturas.
- Recursos.
- Objetos.
- Trampas.
- Habitaciones secretas.
- Dificultad.
- Recompensas.
- Conexiones con otros sectores.
- Jefes y acontecimientos especiales.

El jugador debe tener motivos constantes para explorar, descubrir, mejorar su personaje y regresar al videojuego.

2. ESTADO ACTUAL: NO SUPONGAS NADA SIN COMPROBARLO

Antes de realizar cambios, inspecciona el proyecto completo.

Identifica el motor gráfico, lenguaje, framework, arquitectura, sistema de renderizado, física, animaciones, almacenamiento, base de datos, alojamiento y dependencias.

No presupongas que se utiliza Three.js, Babylon.js u otro motor. Comprueba cuál utiliza realmente el proyecto.

Audita especialmente:

A. Mundo y escenarios:

- Generación del laberinto.
- Distribución de sectores.
- Dimensiones.
- Geometría.
- Colisiones.
- Vegetación.
- Texturas.
- Iluminación.
- Sistema de carga de escenarios.

B. Personajes:

- Controlador del jugador.
- Movimiento.
- Animaciones.
- Clases actuales.
- Equipamiento.
- Agarre de armas.
- Vida.
- Resistencia.
- Experiencia.
- Nivel.
- Estadísticas.

C. Criaturas:

- Modelos.
- Animaciones.
- Inteligencia artificial.
- Navegación.
- Ataques.
- Daño.
- Vida.
- Aparición.
- Recompensas.
- Comportamiento nocturno.

D. Sistemas de juego:

- Inventario.
- Objetos.
- Armas.
- Armaduras.
- Cofres.
- Trampas.
- Fogatas.
- Interacciones.
- Fabricación, si existe.
- Progresión.
- Muerte.
- Resurrección.
- Guardado.

E. Interfaz:

- Menú principal.
- HUD.
- Mapa.
- Ajustes.
- Inventario.
- Indicadores.
- Controles.
- Selección de personaje.
- Ventanas y paneles.

F. Infraestructura:

- Persistencia.
- Base de datos.
- Supabase, si está integrado.
- Multijugador existente.
- Autenticación.
- Seguridad.
- Rendimiento.
- Dependencias externas.

3. CONSERVACIÓN DEL PROYECTO

Estas condiciones son obligatorias:

- No reconstruir el videojuego.
- No sustituir el motor gráfico.
- No eliminar funcionalidades existentes.
- No duplicar sistemas que ya funcionan.
- No crear una segunda versión independiente.
- No cambiar identificadores de partidas sin migración.
- No destruir datos guardados.
- No eliminar dependencias sin comprobar sus consecuencias.
- No introducir servicios de pago.
- No introducir recursos cuya licencia impida su utilización.

Antes de cualquier modificación importante, establece un punto de recuperación mediante Git.

Si el repositorio ya tiene cambios pendientes, respétalos. No sobrescribas trabajo que no te pertenece.

4. ARQUITECTURA OBJETIVO

Prepara el proyecto para soportar progresivamente los siguientes sistemas:

1. Sistema de sectores configurables.
2. Sistema de biomas.
3. Sistema de exploración y descubrimiento.
4. Sistema de dificultad.
5. Sistema de muerte y penalizaciones.
6. Sistema de progresión y estadísticas.
7. Sistema de inventario avanzado.
8. Sistema de armas y armaduras.
9. Sistema de fabricación y fusión.
10. Sistema de clases.
11. Sistema de habilidades.
12. Sistema de enemigos y jefes.
13. Sistema de refugios e interacciones.
14. Sistema de mapa ampliado.
15. Sistema de optimización para móviles.
16. Compatibilidad con el multijugador cooperativo existente o futuro.

No implementes todos estos sistemas todavía.

Identifica qué existe, qué puede ampliarse y qué necesita construirse.

5. DISEÑO PARA 100 SECTORES

Prepara una arquitectura escalable.

No queremos cien mapas cargados simultáneamente.

Cada sector debe poder definirse mediante una configuración independiente.

Estudia cómo implementar:

- Identificador único.
- Coordenadas o conexiones.
- Bioma.
- Tamaño.
- Nivel recomendado.
- Dificultad.
- Enemigos permitidos.
- Recursos.
- Puntos de interés.
- Entradas y salidas.
- Eventos.
- Recompensas.
- Estado de exploración.

Los sectores deben poder añadirse sin modificar manualmente multitud de archivos.

Estudia carga y descarga progresiva de sectores, gestión de memoria, niveles de detalle y generación procedural cuando resulte apropiado.

No cambies la estructura actual del laberinto hasta comprender cómo funciona.

6. SISTEMA DE DIFICULTAD

Este sistema será una de las primeras implementaciones de la siguiente entrega.

Prepara una arquitectura capaz de soportar cuatro dificultades independientes:

FÁCIL:

- Sin muerte permanente.
- Regreso a la base.
- Pérdidas mínimas.
- Sin pérdida de niveles.

NORMAL:

- Resurrección.
- Pérdida de objetos más significativa.
- Conservación del progreso permanente.

DIFÍCIL:

- Penalizaciones importantes.
- Posibilidad de pérdida de niveles.
- Pérdida de equipamiento y estadísticas configuradas.
- Restricciones de acceso según progresión.

PESADILLA:

- Una sola vida.
- Sin resurrección.
- Muerte permanente de la partida del personaje.
- Equipamiento y estadísticas especiales.
- Recompensas exclusivas.

No implementes todavía las penalizaciones definitivas. Primero identifica todos los sistemas que deberán conectarse a ellas.

La dificultad debe quedar asociada de manera segura a cada partida.

7. SISTEMA DE RECURSOS GRATUITOS

Investiga recursos que puedan mejorar el videojuego:

- Modelos 3D.
- Criaturas.
- Animaciones.
- Armas.
- Armaduras.
- Vegetación.
- Texturas.
- Sonidos.
- Música.
- Efectos.
- Sistemas de inteligencia artificial.
- Código abierto.

Fuentes de investigación:

https://github.com/

https://kenney.nl/assets

https://opengameart.org/

https://sketchfab.com/

https://www.blenderkit.com/

https://www.mixamo.com/

https://freesound.org/

Comprueba cada recurso individualmente.

Clasifica los resultados en:

A. Gratuito y descargable sin pagar.

B. Gratuito con registro.

C. Gratuito con restricciones o atribución.

D. De pago o no disponible.

No propongas recursos de pago como si fueran gratuitos.

No descargues ni incorpores recursos sin verificar sus licencias y compatibilidad.

8. RENDIMIENTO MÓVIL

El videojuego debe poder crecer sin exigir teléfonos de gama alta.

Inspecciona el consumo actual de:

- CPU.
- GPU.
- Memoria.
- Texturas.
- Geometría.
- Animaciones.
- Sombras.
- Iluminación.
- Vegetación.
- IA.
- Física.
- Carga de escenarios.

Prepara una arquitectura que permita reducir costes gráficos sin destruir la calidad visual.

La configuración mínima debe mantener:

- Siluetas reconocibles.
- Colores diferenciados.
- Texturas legibles.
- Armas claramente visibles.
- Animaciones correctas.
- Contraste suficiente.
- Interfaz nítida.

No queremos que la calidad baja signifique simplemente desenfocar todo.

9. DOCUMENTACIÓN OBLIGATORIA

Crea o actualiza una documentación central de continuidad del proyecto.

Debe incluir:

- Arquitectura actual.
- Motor y tecnologías.
- Estructura de carpetas.
- Sistemas existentes.
- Sistemas incompletos.
- Dependencias.
- Archivos importantes.
- Datos persistentes.
- Riesgos.
- Compatibilidades.
- Puntos de recuperación.
- Plan de implementación.
- Orden de las siguientes misiones.

Incluye un documento específico de decisiones arquitectónicas para evitar que las siguientes entregas contradigan las anteriores.

10. RESULTADO DE ESTA ENTREGA

Quiero una auditoría real y detallada del videojuego.

No quiero que inventes resultados ni que afirmes que has probado algo que no has ejecutado.

Entrega:

1. Informe técnico.
2. Arquitectura actual.
3. Inventario de sistemas existentes.
4. Problemas encontrados.
5. Riesgos de modificación.
6. Arquitectura recomendada.
7. Plan de ampliación.
8. Recursos gratuitos investigados.
9. Estado del rendimiento.
10. Documentación de continuidad.

Puedes crear documentación y archivos auxiliares dentro del repositorio, pero no realices cambios destructivos ni implementes todavía los sistemas de las siguientes misiones.

Cuando termines, conserva el proyecto funcional y prepara una lista exacta de los archivos y sistemas que deberán modificarse en la siguiente entrega.

INSTRUCCIÓN FINAL

Trabaja como arquitecto de un videojuego que va a crecer durante mucho tiempo.

Cada decisión debe facilitar la incorporación de nuevos sectores, biomas, criaturas, armas, armaduras, clases, habilidades y multijugador.

No busques únicamente que funcione hoy. Construye una base que permita seguir desarrollándolo sin tener que reconstruirlo dentro de unos meses.

Completa esta auditoría antes de pasar a la siguiente entrega.
