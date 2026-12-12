# Recursos gratuitos · Misión 7C, parte 1

Regla: solo se usan recursos gratuitos con licencia verificada y publicada (CC0, CC-BY o MIT). No se usa nada de pago, extraído de juegos comerciales ni con licencia desconocida. El registro completo y automático está en `docs/LICENCIAS.md` y en `docs/licencias.csv`, que genera `node tools/build-licenses.mjs`.

## 1. Qué se investigó

| Fuente | Licencia | Contenido útil | Decisión |
|---|---|---|---|
| Quaternius: Universal Base Characters, Modular Outfits y Universal Animation Library | CC0 | Humanos con rig y animaciones, ya integrados desde la M5/C0 | **Se mantiene.** Sigue siendo la mejor opción gratuita y coherente para humanos estilizados-realistas en móvil. |
| Quaternius: Ultimate Animated Animals y Ultimate Monsters | CC0 | Vaca, burro, ciervo, lobo, zorro y monstruos *low-poly* | Ya se usan la vaca, el burro y el Forest Monster (Pálido). El lobo, el zorro y el ciervo tienen un estilo *low-poly* facetado que choca con la dirección «realismo estilizado» y con la fauna del laberinto (hienas, carroñeros, caimanes, arañas…), que **no tiene equivalente gratuito**. Mezclar packs daría una fauna incoherente. |
| Espejos «zuujis-cc0» y otros packs CC0 en GitHub | CC0 | Modelos sueltos | Calidad y estilo dispares. Varios espejos no indican el autor original de forma verificable, así que se descartan. |
| OpenGameArt: murciélago «vampire bat» | Variable según la subida | Murciélago animado | Su licencia exige revisar cada subida, y el rig no encaja con el resto. Se rehízo procedural. |
| ambientCG y Poly Haven (texturas PBR) | CC0 | Piedra, metal y cuero | Poly Haven ya se usa en los Grievers (v18). Descargar más mapas de 1–2K haría más pesado el APK y el archivo único sin ganancia visible a la distancia de juego. Se optó por **texturas generadas en lienzo, con sus mapas normales derivados** (0 bytes en el repositorio). |

## 2. Decisión: reconstrucción procedural con un sistema común

No hay un pack gratuito y verificable que cubra las 18 especies del laberinto con un estilo común. Por eso la fauna y el Custodio se rehicieron con un **sistema anatómico propio** (`src/anatomy3d.js`):
- tubos de sección elíptica a lo largo de una curva, con remates en cúpula;
- patas con almohadilla y dedos, pezuñas hendidas, orejas, garras y colmillos;
- rocas facetadas;
- contrasombreado por vértice (vientre claro y lomo oscuro);
- mapas normales sacados de las texturas de pelo, escama, quitina, piedra y lana.

Para los metales hay un **entorno de reflexión común** (`src/matlib.js`): un PMREM generado a partir de una escena procedural, sin archivos HDR. Así el acero se ve acero y el oro, oro.

Todo es código. No añade ningún archivo binario ni ninguna dependencia.

## 3. Limpieza de licencias

- **`models/weapons.glb` retirado** de lo que se publica. Su licencia estaba sin documentar y no lo cargaba nada desde la M6A, cuando el arsenal pasó a ser procedural (`src/designs/arsenal.js`). El original queda en `assets-originales/` como archivo del dueño.
- **Pendiente:** `models/nature.glb` y `textures/nat_*` (7 archivos), del pack de naturaleza aportado por el dueño. Son entorno, así que se resuelven en la **parte 2** (reconstrucción ambiental): se sustituyen por recursos CC0 o se documenta su licencia.
- Tras la regeneración: 352 archivos registrados, 0 sin registrar y 7 pendientes (los de naturaleza).
