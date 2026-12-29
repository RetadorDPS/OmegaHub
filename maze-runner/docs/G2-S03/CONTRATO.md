# Acuerdo de integración y pruebas

## División del trabajo

| Responsable | Propiedad |
|---|---|
| 1 | src/g2/s03/world/, entradas compartidas game.js, render3d.js, input.js, world.js, worldx.js, save.js, visibilidad, navegación, IA, reglas, daño, recompensas, integración y sw.js |
| 2 | src/g2/s03/view/, recursos originales de S03, presentación de controles, animación, iluminación, materiales, efectos y sonido en módulos propios. Evitar estilos o eventos globales. |
| Ambos | Leer todos los sistemas. Si hace falta cambiar un archivo del otro, escribir el adaptador en la carpeta propia y detallar la llamada en el registro propio para integración. No duplicar el motor. |

El 1 escribe docs/G2-S03/AVANCE-1.md y el 2 AVANCE-2.md. Al acabar cada hito registrar commit, qué funciona, pruebas con resultado, defectos medidos, siguiente paso exacto y ruta de las evidencias. Commit y push por hito. Continuar con el siguiente de inmediato mientras sea posible. Al reanudar, leer ambos registros y contrastar Git. Si se agota la sesión, dejar el último estado reproducible. No se presupone ejecución autónoma fuera de la sesión.

## Interfaz v1

Claude 2 exporta createS03View(ctx) desde src/g2/s03/view/index.js. Claude 1 registra la llamada cuando el jugador entra en r01.s03 y la libera al salir. Hasta integrar, 1 usa un adaptador local mínimo y 2 usa datos de prueba deterministas sin añadir rutas públicas. Los dos prueban esta misma interfaz. No importar en producción archivos que todavía no existan.

- ctx contiene scene, camera, renderer, game, hudRoot, emitAction y quality. Reutilizar Three del juego y el WebGL existente. emitAction({id,phase,x,y}) usa id move, dodge, attack, interact, skill1, skill2, skill3 o bag. phase start, move, end o cancel. Vector normalizado de pantalla con derecha +x y arriba +y. El 1 transforma una vez a ejes de mundo. Evitar entrada doble. El 2 no altera daño, colisiones ni el reloj.
- La vista devuelve build(layout), update(frame,dt), dispose(). dt en segundos. build es repetible al cambiar la semilla. Cargas tardías se descartan tras dispose. El 1 conserva cámara y colisión, el 2 registra sus objetos recortables por id en el Map que devuelve build. El 1 entrega cutIds para tapar sólo piezas altas y visibleIds para no mostrar objetos secretos. Por defecto un secreto permanece oculto.
- layout contiene seed, version, zones, pieces y anchors. Zonas avenue, garden, galleries, shelter, crossing y arena. Piezas con id, zone, kind, x, y, h, width, depth, height, yaw, surfaceId. Anclas con id, zone, kind, x, y, h, yaw, surfaceId. Distancias en unidades de juego, ángulos en radianes. Lógica (x,y,h) pasa a Three (x,h,y). Usar el mismo origen que el mundo y confirmar orientación con una prueba de cuatro direcciones. Acordar tipos adicionales en AVANCE antes de usarlos.
- frame contiene zone, time, night, player, actors, cutIds, visibleIds, events, quality. Eventos efímeros por actualización, con id estable, tipo, actorId, x,y,h, surfaceId, yaw, radius, arc, delay y duration cuando corresponda. Tipos windup, strike, impact, dodge, step, splash, gate, discover, death. Los datos de aviso y daño proceden del mismo ataque y reloj. Actualizar con tiempo de simulación. Ni daño ni consumo por dibujar fotogramas.

## Prueba de aceptación conjunta

1. Registrar versión previa y perfil de referencia. Recorrer desde el Área al sector y de vuelta, atravesar la Brecha con sus requisitos, cargar dentro y fuera, cambiar día y noche, morir y reaparecer. Semillas 1234, 44, 227, 778 más pruebas generativas. Ejecutar node --no-warnings tools/test-expedition.mjs desde maze-runner y los tests existentes aplicables. Anotar comandos exactos.
2. Probar ambas rutas, puente arriba y abajo, grieta antes y después, persecución al refugio, ascenso escalón a escalón, salto, descenso y giro pegado a cada muro. Cero vacío visible, secretos filtrados, actores suspendidos, disparos entre alturas equivocadas o bloqueos de ruta. Revisar mapa y sonido.
3. Probar espada, lanza, hacha, arco, escudo y mochila con protagonistas de ambos sexos. Mover, apuntar, cancelar y esquivar simultáneamente. Verificar miniaturas, agarres, fatiga, daño y persistencia del premio. Ganar, guardar y volver. Sin duplicados.
4. Capturar seis vistas auténticas reproducibles con HUD, semilla, posición, hora, dispositivo y ajustes. Vídeo continuo de exploración, combate y regreso. Comparar lado a lado con los conceptos. Anotar desviaciones y corregir primero legibilidad y silueta. No usar renders externos como evidencia.
5. Medir en horizontal 16:9 y 20:9. Tres recorridos de 90 s tras calentamiento, y uno con caché fría. Incluir persecución, agua y jefe. Registrar mediana y p95 del tiempo por cuadro, pausas, llamadas de dibujo, triángulos, texturas, transferencia y crecimiento de memoria tras cinco viajes. Metas de p95 de 33,3 ms en perfil ligero y 16,7 ms en alto. Reducir primero partículas, sombras, reflejos y resolución dinámica. Conservar avisos, siluetas y reglas. Si falta un Android real, marcarlo pendiente, distinguir emulación y no certificar FPS.
6. Si falla, reproducir, corregir y repetir. No declarar completo por compilar. Dejar evidencia de errores pendientes y reversión. No contratar servicios ni importar contenido de pago o sin licencia.
