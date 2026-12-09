# Protocolo de trabajo autónomo por misión

> Cómo se ejecuta cada misión de la Fase 3 (de la 3 a la 10) sin supervisión continua y sin perder la trazabilidad. Es **vinculante** junto con `docs/fase1/DECISIONES.md`. Si una misión necesita saltarse un paso, lo dice en su informe y explica por qué.

Introducido en la Misión 3 (diciembre de 2026).

---

## 0. Reglas que no se negocian

Valen en todos los pasos. Vienen de las restricciones permanentes del propietario (ver `docs/CONTINUIDAD.md` §8):

- **0 €.** Sin servicios ni APIs de pago. Sin dependencias nuevas salvo que no haya otra forma, y entonces con su licencia registrada en `docs/LICENCIAS.md`.
- **No reconstruir.** Se cambia lo necesario y se conserva el resto: motor, dimensiones, estructura, personajes, clases, criaturas, sonidos y funciones.
- **La Región 1 no cambia.** Cualquier contenido nuevo usa su propio flujo de azar (ADR-004) y se comprueba con la huella (`tools/test-sectors.mjs` frente a `tools/r1-golden.json`).
- **Las partidas existentes se protegen.** Toda versión nueva carga las partidas guardadas por la anterior, y se prueba con una partida real de la versión anterior (`tools/test-oldsave.mjs`).
- **No se inventan resultados.** Lo que no se ejecutó se escribe como «no ejecutado». Cada cifra dice de dónde sale.
- **Tres tipos de prueba, siempre separados en el informe:**
  1. prueba automática (Node o Chrome sin cabeza con GL por software);
  2. clientes independientes (varios navegadores, o un cliente contra el servidor real);
  3. dispositivo físico real.

  Hasta hoy, **ninguna misión se ha probado en un móvil físico** desde este entorno; si el propietario lo hace, su resultado se anota como tal.
- **Nada irreversible sin permiso:**
  - nada de borrar datos del servidor ni de migraciones destructivas;
  - nada de reescribir el historial ni de forzar el empuje (`force-push`);
  - nada de despliegues que quiten algo que ya funciona.

  Cualquier credencial administrativa (`service_role`) se queda fuera del repositorio y del cliente.
- **Una misión cada vez.** Al terminar se informa y se espera. **La siguiente no empieza sola.**

## 1. Antes de tocar código: auditoría previa

1. Leer:
   - `docs/CONTINUIDAD.md`;
   - `docs/fase1/DECISIONES.md`;
   - este protocolo;
   - el informe de la misión anterior.
2. Estado de Git:
   - `git status` limpio;
   - rama `claude/funny-edison-k3a4i4`;
   - último commit publicado.

   Ese commit es el **punto de recuperación** de la misión.
3. Ejecutar la batería de regresión (§4) **antes** de cambiar nada. Si algo ya falla, se anota como fallo previo y no se atribuye a la misión.
4. Medidas base, guardadas para comparar después:

   | Medida | Herramienta | Dónde se guarda |
   |---|---|---|
   | Llamadas, triángulos, geometrías, memoria y fps por escena | `node tools/bench-scenes.mjs medio antes_<misión>` | `_tmp/bench/antes_<misión>.json` |
   | Carga, memoria, pausa, pestaña, reinicio y persistencia | `node tools/test-perf.mjs` | salida en el informe |
   | Huella de la Región 1 | `node tools/r1-fingerprint.mjs --json` | `tools/r1-golden.json` (solo se regenera si el propietario autoriza un cambio de la Región 1) |
   | Tiempo de generación del mundo y memoria de la rejilla | script en Node con `new World(seed)` sobre 8 semillas | el informe |

5. Escribir el plan:
   - sistemas que se tocan;
   - archivos;
   - riesgos;
   - qué se **no** hará.

   Si la misión contradice una ADR, se escribe una ADR nueva que la sustituye **antes** de implementar.

## 2. Implementación

- **Datos antes que código:**
  - el contenido nuevo (regiones, sectores, biomas, criaturas, objetos…) se declara en `src/data/`, con un id estable (`r02.s04`, `r02-r02.s04-s06`…);
  - ese id no se reutiliza nunca;
  - el cooperativo y el guardado se refieren a todo por id.
- **Puntos de control (misión transversal, obligatorio).** Tras cada unidad de trabajo: actualizar `docs/continuidad/PUNTO_DE_REANUDACION.md` (próxima acción exacta), añadir una línea en `docs/continuidad/checkpoints/<misión>.md`, commit (con `[WIP]` si está a medias) y **empuje**. La sesión puede cortarse sin aviso; solo lo empujado se puede recuperar.
- **Cambios pequeños y recuperables.** Un commit por sistema, con un mensaje que explica el porqué. Se empuja con frecuencia: el contenedor de trabajo es efímero.
- **Compatibilidad del guardado.** Los campos nuevos de la partida son opcionales. Al cargar una partida sin ellos, se crean con su valor por defecto. Nunca se cambia el significado de un campo existente.
- **Cooperativo (ADR-008).**
  - Todo estado compartido nuevo tiene su mensaje y su lugar en `init`.
  - El anfitrión manda.
  - Los datos del cooperativo nunca tocan las 3 ranuras individuales.
- **Rendimiento (ADR-010).** Cada sistema nuevo declara su coste (llamadas, memoria y CPU por fotograma) y se mide.
- **Herramientas de desarrollo.** Lo que ayude a probar va al panel `?dev=1` (`src/devtools.js`), que no se carga en una partida normal.

## 3. Pruebas propias de la misión

Cada sistema nuevo trae:

- una prueba de lógica en Node (sin navegador), si se puede separar del render;
- una prueba de integración en Chrome sin cabeza (`puppeteer-core` con `/usr/bin/google-chrome`), si toca el render, la interfaz o la partida.

Las pruebas viven en `tools/test-*.mjs`. Terminan con código 0 si todo pasa y 1 si algo falla, y escriben `OK` / `FALLA` por comprobación.

## 4. Batería de regresión

Servidor estático: `python3 -m http.server 8010 --bind 127.0.0.1` en `maze-runner/`.

| Grupo | Pruebas |
|---|---|
| Mundo y datos (Node) | `test-world`, `test-sectors`, `test-slots`, `test-nav`, `audit-world` |
| Partida | `test-gameplay`, `test-expedition`, `test-v19`, `test-escape`, `test-difficulty`, `test-ai`, `test-loco`, `test-xnav` |
| Render | `test-occlusion`, `test-stream`, `test-cine` |
| Interfaz y móvil | `test-m42-ui`, `test-mobile`, `test-bowpad`, `test-audio` |
| Guardado | `test-slots`, `test-coop-slots`, `test-oldsave` (necesita la versión anterior servida en `:8020`), `test-expansion` |
| Red | `test-coop` (4 navegadores contra Supabase real), `test-runs-server` |
| Medida | `test-perf`, `bench-scenes` |
| Herramientas | `test-devtools` |

Después de `test-coop` se restauran las capturas que reescribe: `git checkout -- docs/m43/*.png`.

`MazeRunner.html` (build de un solo archivo): se regenera con `node tools/build-single.mjs` y se comprueba con `node tools/test-singlefile.mjs`, **solo al cerrar una misión o parte** (pesa unos 30 MB: regenerarlo en cada commit llenaría el historial). P-16 quedó arreglado en el relevo 2 de la M4.

## 5. Cierre

1. **Medidas después**, con las mismas herramientas y en el mismo equipo que las de antes. Se comparan en el informe y se explica cada empeoramiento.
2. **Documentación**, en el mismo commit que la cierra:
   - `docs/fase3/INFORME_M<n>.md`: qué se hizo; criterios de aceptación uno a uno, con su prueba; medidas antes y después; limitaciones; qué no se probó;
   - `docs/CONTINUIDAD.md` actualizado;
   - las ADR nuevas en `docs/fase1/DECISIONES.md`.
3. Subir la versión de `sw.js` (`VERSION`) y añadir a su lista de precarga los archivos nuevos que el juego necesita sin conexión.
4. Commits organizados y empuje con reintentos (4 veces, con espera creciente).
5. **Despliegue.**
   - Vercel, proyecto `maze-runner-laberinto`, desde el commit exacto.
   - Verificar el estado `READY` y que `sw.js` publicado lleva la versión nueva.
6. Comprobar que el flujo de la APK de GitHub Actions se lanzó para ese commit, y cuál fue su resultado.
7. **Limpieza:**
   - servidores de prueba parados;
   - árboles de trabajo temporales (`git worktree`) eliminados;
   - sin archivos de depuración en el commit.
8. **Informe al propietario, en español:**
   - qué se hizo;
   - qué se probó y de qué tipo;
   - qué no;
   - los enlaces.

   Después, **esperar** la siguiente misión.

## 6. Si algo sale mal

| Situación | Qué hacer |
|---|---|
| Una prueba falla por la misión | Se corrige antes de publicar. Si no se puede, no se publica la parte que falla; se informa. |
| Una prueba falla por algo previo o ajeno (red del entorno, Supabase caído) | Se anota como tal, con la salida real. |
| El despliegue falla | Se lee el registro de construcción. El despliegue anterior sigue sirviendo; no se fuerza nada. |
| Hay que deshacer | `git revert <commit>` (nunca `reset` sobre la rama publicada) y nuevo despliegue. |
| Una decisión es del propietario (gasto, borrar datos, cambiar la Región 1, retirar una función) | Se para esa parte, se pregunta y se sigue con el resto. |

## 7. Cuándo se consulta y cuándo no

**Sin pedir permiso** (autorizado por el propietario desde la Misión 3):

- correcciones ordinarias;
- optimizaciones justificadas con medidas;
- decisiones técnicas reversibles;
- repetir el ciclo investigar → implementar → probar → corregir hasta que el resultado sea bueno.

**Se consulta al propietario solo si hay:**

- una decisión importante de producto que no esté definida;
- un bloqueo técnico que no se pueda resolver;
- una modificación destructiva o irreversible;
- un riesgo importante para los datos existentes;
- una dependencia con dinero, credenciales o permisos adicionales;
- una contradicción entre requisitos que no se pueda resolver razonablemente.

Si hace falta consultar al responsable de planificación (ChatGPT), se prepara un **mensaje independiente, listo para copiar**, con:

- el problema;
- las alternativas;
- la recomendación.

Si no hay bloqueos, el informe técnico se queda en el repositorio y al propietario solo se le comunica el resultado resumido y que puede pedir la siguiente misión.
