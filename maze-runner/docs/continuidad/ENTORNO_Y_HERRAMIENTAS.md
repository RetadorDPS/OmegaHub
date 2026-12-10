# Entorno, herramientas y comandos

> No hay valores secretos aquí. Las claves de Supabase que usa el cliente son las **publicables** (`anon`/`publishable`), que están en `src/config.js`. **`service_role` no está en el repositorio y nunca debe estarlo.**

## 1. Tecnología y versiones

| Pieza | Versión | Notas |
|---|---|---|
| three.js | r169 | Vendorizado en `vendor/` (más `GLTFLoader`, `SkeletonUtils`, `BufferGeometryUtils` y `meshopt_decoder`). No se edita. |
| Navegador objetivo | WebGL 2 y módulos ES | Chrome Android: Poco F7 Pro y Redmi Note 11 Pro, los del propietario. |
| Node (herramientas y pruebas) | v22 en el entorno de los agentes | No se usa en tiempo de ejecución del juego. |
| Python | 3.13 | Servidor estático y generadores (`tools/make-*.py`). |
| npm (solo herramientas) | `puppeteer-core`, `sharp`, `@gltf-transform/*`, `meshoptimizer` | `cd maze-runner && npm ci`. Ya está instalado en `node_modules/`. |
| Chrome para pruebas | `/usr/bin/google-chrome` | Lo usan las pruebas con `puppeteer-core`, sin cabeza y con GL por software (SwiftShader). |
| APK | Capacitor 6.2, `com.retador.mazerunner` | `.github/workflows/maze-apk.yml`. Se lanza al empujar cambios en `maze-runner/**`. |

## 2. Servicios externos

| Servicio | Para qué | Identificador | Acceso de los agentes |
|---|---|---|---|
| GitHub `RetadorDPS/OmegaHub` | Código. Rama `claude/funny-edison-k3a4i4`. | — | `git push`. Desde las sesiones de Claude Code, solo funciona `gh api` (REST). |
| Vercel | Web estática del juego | Proyecto `maze-runner-laberinto` (`prj_w7kQAxMjScFA8B5HJA9yrAKBueob`), equipo `retadordps-projects` | Herramienta MCP de Vercel `create_deployment` (ver §4). |
| Supabase RETADOR-STAGING | Cooperativo (esquema `coop`) y registro de corredores (`mr.runs`) | `lrgggrcxviseapzxydha` | Herramienta MCP de Supabase. SQL en `Backend/Supabase/`. |
| Supabase del ranking antiguo | Ranking (obsoleto) | `ccapdpiqawpnqlyumgqh` | **Inaccesible** (P-03). |
| GitHub Actions | APK | Release `maze-runner-apk` | `gh api "repos/RetadorDPS/OmegaHub/actions/runs?branch=claude/funny-edison-k3a4i4&per_page=3"` |

**Variables de entorno:** el juego no necesita ninguna. Las pruebas de red (`test-coop`, `test-runs-server`, `test-difficulty`) usan la configuración pública de `src/config.js`. **En los contenedores de Claude Code, Node solo sale a internet a través del proxy si se lanza con `NODE_USE_ENV_PROXY=1`** (por ejemplo, `NODE_USE_ENV_PROXY=1 node tools/test-runs-server.mjs`). Sin esa variable, `test-runs-server` no llega a Supabase y falla sin decir por qué.

## 3. Comandos

```bash
# Servidor de desarrollo
cd maze-runner && python3 -m http.server 8010 --bind 127.0.0.1
# Abre http://127.0.0.1:8010/          (?dev=1 → panel de herramientas de desarrollo)

# Pruebas rápidas (Node, sin navegador)
node tools/test-world.mjs
node tools/test-sectors.mjs            # Región 1 IDÉNTICA y catálogo
node tools/test-nav.mjs
node tools/test-slots.mjs
node tools/audit-world.mjs

# Pruebas con navegador (necesitan el servidor en :8010)
node tools/test-gameplay.mjs           # y el resto de test-*.mjs: lista completa en docs/CONTINUIDAD.md §7
node tools/test-oldsave.mjs            # necesita la versión ANTERIOR servida en :8020 (git worktree)
node tools/bench-scenes.mjs bajo       # medida por escena (NOADAPT=1 para comparar versiones)
BD=1 NOADAPT=1 node tools/bench-scenes.mjs bajo   # y además, qué mallas dibujan más triángulos en cada escena

# M5A: agarre de armas
node tools/test-grips.mjs              # 19 comprobaciones, 300 posturas + 71 de la Corredora (≈ 15 min con SwiftShader)
# Banco de calibración interno: http://127.0.0.1:8010/tools/armas.html?w=machete&blade=hacha_doble&kind=player_f
#   (no se publica: .vercelignore excluye tools/; parámetros en la cabecera de tools/armas.html)
OUT=carpeta W=spear ST=atk ATK=0,1,2 PH=0.15,0.5 CAMS=left node tools/shots-armas.mjs   # capturas del banco con informe.json
node tools/shots-juego-armas.mjs       # capturas en partida (3.ª persona; la 1.ª se retiró en la M6A)
# Sin el pack de naturaleza (P-M4-6): http://127.0.0.1:8010/?natura=0

# Después de test-coop: restaurar las capturas que reescribe
git checkout -- docs/m43/*.png
```

La versión anterior para `test-oldsave` se prepara así:

```bash
git worktree add /tmp/oldwt <commit> && cd /tmp/oldwt/maze-runner && python3 -m http.server 8020 --bind 127.0.0.1
# La forma que usa la prueba (mismo origen para la versión vieja y la nueva):
#   mkdir /tmp/srvX && ln -s /tmp/oldwt/maze-runner /tmp/srvX/old && ln -s <repo>/maze-runner /tmp/srvX/new
#   (cd /tmp/srvX && python3 -m http.server 8020 --bind 127.0.0.1); node tools/test-oldsave.mjs http://localhost:8020
# M5A probó contra tres: E2 2920694 (:8020), M3 a1e56f0 (:8021) y M4 95cfc79 (:8022).
# al terminar:
git worktree remove /tmp/oldwt
```

**No hay paso de compilación.** El sitio se sirve tal cual. `MazeRunner.html` se genera con `node tools/build-single.mjs` (≈ 30 MB, todo embebido) y se prueba con `node tools/test-singlefile.mjs`. Solo se regenera al cerrar una misión o parte.

## 4. Despliegue (Vercel)

Herramienta MCP `mcp__Vercel__create_deployment`:

```json
{
  "forceNew": "1",
  "requestBody": {
    "name": "maze-runner-laberinto",
    "project": "prj_w7kQAxMjScFA8B5HJA9yrAKBueob",
    "target": "production",
    "gitSource": {
      "type": "github",
      "org": "RetadorDPS",
      "repo": "OmegaHub",
      "ref": "claude/funny-edison-k3a4i4",
      "sha": "<sha completo>"
    }
  }
}
```

Después:
1. Comprueba con `get_deployment` que el estado es `READY`.
2. Comprueba con `web_fetch_vercel_url` que `https://maze-runner-laberinto-retadordps-projects.vercel.app/sw.js` sirve el `VERSION` nuevo.

Cada cierre de misión sube `VERSION` en `sw.js`.

## 5. Restricciones conocidas del entorno de los agentes

- **El contenedor es efímero.** Lo que no esté empujado a GitHub se pierde.
- **No hay GPU.** Las pruebas usan SwiftShader, así que los FPS no representan un móvil. Las llamadas de dibujo, los triángulos y la memoria sí son exactos.
- **Árboles de trabajo antiguos.** Hay varios (`git worktree list`), fuera de `maze-runner/_tmp` y del área temporal. **No se tocan.**
- **Navegación limitada.** No hay navegador con sesión iniciada: los recursos externos se descargan por HTTPS público (y el proxy puede bloquear algunos dominios).
