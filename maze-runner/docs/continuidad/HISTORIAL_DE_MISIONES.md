# Historial de misiones (resumen)

Cada misión se resume en pocas líneas. El detalle está en su informe.

## Anteriores a la Fase 1 (diciembre de 2026)

| Versión | Qué se hizo | Informe |
|---|---|---|
| V10–V19 | Laberinto en three.js, combate y arco, vista de brazos con IK, pantalla de inicio, Los Primeros, armaduras visibles, subsuelo, APK, exploración (restos, forja), la película completa (puertas, asedio, compañeros, el Acantilado). | `DISENO_EMOCIONAL.md`, historial de Git |
| Recursos 3D | Texturas PBR CC0, personaje Quaternius más UAL, armas low-poly. Los originales están en `assets-originales/` (raíz). | `docs/LICENCIAS.md` |
| M1 (audio) | Motor Web Audio, 309 sonidos CC0, música adaptativa, ambientes. | `docs/audio/` |
| M2 (jugabilidad) | IA (percepción, memoria, navegación), cámara, NPC, control táctil. | `docs/gameplay/` |
| M3 (experiencia) | Director de experiencia, perfiles gráficos, oclusión por bloques, accesibilidad. | `docs/experiencia/` |
| V21 y V22 | Pálido; La Huida y epílogo. | `docs/INFORME_V21.md`, `docs/INFORME_V22.md` |
| M4.1, M4.2 y M4.3 | Locomoción y resistencia; HUD, editor de controles y 3 ranuras; cooperativo privado de hasta 3 jugadores con Supabase. | `docs/INFORME_M41.md`, `M42`, `M43` |

## Fase 1 en adelante (las 10 misiones)

### Misión 1: auditoría y arquitectura (commit de la Entrega 1)
- Auditoría completa, con los problemas P-01 a P-NN, y las ADR de la 001 a la 012.
- Recursos gratuitos investigados y plan de entregas.
- Se corrigieron tres fallos: cooperativo y ranuras, audio del APK y WebSocket.

### Misión 2: dificultad, muerte y progresión (`2920694`)
- Tabla única de dificultad (`src/data/difficulty.js`) y muerte transaccional (`src/death.js`).
- Integridad: `runId`, cementerio y registro en Supabase (`mr.runs`).
- Variantes de objetos por dificultad.
- Pesadilla con muerte permanente.

### Misión 3: expansión del mundo (`a1e56f0`)
- **Mundo:** Región 1 idéntica (comprobado con su huella) más Las Ruinas Exteriores (`r02`): 12 sectores, 20 enlaces de 9 tipos y superficie ×3,33.
- **Render:** carga dinámica por bloques de 48 u (`stream3d.js`), sin fugas de geometría.
- **Criaturas:** navegación A* en todo el mundo.
- **Jugabilidad en la expansión:** portones, palancas, cofres, restos, vetas, refugios y guardián de plaza.
- **Guardado:** estado por id estable (`wx`).
- **Pruebas:** `test-sectors`, `test-stream`, `test-xnav`, `test-oldsave`…
- **Informe:** `docs/fase3/INFORME_M3.md`.

### Misión 4A: biomas (cerrada en el relevo 2)
- **Arquitectura en tres capas (ADR-014):** catálogo de datos (`src/data/biomes.js`), capa lógica (`src/biomeworld.js`: agua, barro, caminos secos, accesorios, obstáculos e influencia) y render por bloques (`src/biome3d.js`).
- **Cinco biomas jugables** en las Ruinas Exteriores (bosque, pantano, ruinas, fortaleza y cavernas), con material, vestido, partículas, luz, niebla y audio propios de día y de noche, y transiciones entre ellos.
- **Sonido diurno:** entre 5 y 9 dB más bajo según el bioma, y ya no es la misma cama en todas partes.
- **Región 1 idéntica; partidas antiguas compatibles.**
- **Errores corregidos en el cierre:** P-M4-7 (prueba de expedición), P-M4-1 (cámara tras un salto), P-16 (archivo único con `file://`) y tres pruebas que medían con el reloj de pared (bowpad, biomes, perf).
- **Rendimiento:** optimizado en el cierre (`floraLite`, `floraNear`, `bioTreeNear`). El bosque sigue por debajo de antes en «bajo» (9,2 frente a 12,2 fps con SwiftShader).
- **Pruebas:** `test-biomes` (120 controles) y regresión completa en verde.
- **Informe:** `docs/fase4/INFORME_M4A.md`.

### Misión 4B: exploración, secretos, recursos y peligros (en ejecución)
- Ver `PUNTO_DE_REANUDACION.md`.
