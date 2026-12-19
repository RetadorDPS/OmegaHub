# Laberinto · Prueba 01 de Tripo

Para Claude Code en OmegaHub. Los cuatro GLB están aquí, con texturas incorporadas. No hace falta entrar en Tripo, usar créditos ni volver a generar los modelos. Laberinto_vistas.jpg muestra frente y espalda.

Desde la raíz del repositorio ejecuta `cd maze-runner && python3 -m http.server 8080`. Abre `http://localhost:8080/models/tripo01/ensayo.html`. Comprueba los archivos con `sha256sum -c SHA256SUMS` dentro de esta carpeta.

| Archivo | Triángulos | Mapas | Uso |
|---|---:|---|---|
| Mateo.glb | 35 990 | 2K | Jugador local |
| Iria.glb | 35 998 | 2K | Jugadora local |
| Marea.glb | 42 000 | 2K | Cuerpo completo con casco |
| Fragua.glb | 6 500 | 1K | Espada |

## Continuación en el juego original

- Lee CLAUDE.md, docs/codex/COORDINACION.md y src/arsenal11.js. Trabaja sobre la partida de ensayo de Misión 11, manteniendo el mapa original y el aspecto actual como alternativa. Conserva las partidas guardadas, la cámara, la lógica de impactos y los controles. No publicar en producción hasta que Daniel lo pruebe.
- Los GLB son estáticos. rig.js monta un esqueleto provisional en Three r169 con pesos estimados y animación procedural. ensayo.js enseña cómo cargar y usar articular(malla, nombre, espada). Añade body bajo un grupo de escala y orientación. Altura de origen aproximada 0,98, frente +Z. Vincula pose(segundos, ritmo, faseAtaque) al movimiento real, con ritmo de 0 a 1 y fase de ataque de 0 a 1. Usa la fase de daño del juego. Comprueba giros y pies. La prueba mueve al personaje en el sitio.
- Para producción adapta el esqueleto al actor existente. Corrige a mano pesos en hombros, cadera y faldones y cierra los dedos sobre el mango. Fragua se invierte y centra en FraguaGrip en la mano derecha. Si se registra en el arsenal, aplicar una sola vez esa transformación. Marea sustituye el cuerpo. No superponer ni conceder piezas independientes hasta separar las mallas. Al quitarla, restaurar la identidad elegida.
- Cargar bajo demanda y excluir de la precarga del servicio. El visor conserva los modelos visitados en memoria para comparar. Liberar los recursos no compartidos en partida. Son versiones de prueba de alta calidad, superan presupuestos de equipo del proyecto. Preparar LOD, comprimir mapas y reducir Fragua a 4000 triángulos o menos antes de distribución móvil.
- Comparar en el mismo Android, misma partida y mismo recorrido, el personaje actual y los nuevos con y sin equipo. Medir carga, memoria, FPS, tiempo de fotograma p95, triángulos y llamadas de dibujo. Repetir con combate, puertas, cámara cercana y cambios de equipo. El contador del visor solo mide esta escena.
