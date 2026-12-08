# Recursos gratuitos investigados (Fase 1 · Entrega 1)

**Método.**
- Cada página se descargó desde este entorno el 8-12-2026 y se leyó el texto de licencia que publica.
- Para poder hacerlo se añadieron al entorno, con aprobación del propietario, los dominios `kenney.nl`, `quaternius.com`, `opengameart.org`, `polyhaven.com`, `freesound.org`, `sketchfab.com`, `www.blenderkit.com`, `www.mixamo.com`, `helpx.adobe.com` y `docs.ambientcg.com`.
- Las bibliotecas de GitHub se comprobaron en la página de cada repositorio.
- **No se ha descargado ni incorporado ningún recurso en esta entrega.** Esto es un catálogo verificado, no una integración.
- Lo que no se pudo verificar está marcado como **NO VERIFICADO**. No se rellena de memoria.

**Clasificación pedida:**
- **A.** Gratuito y descargable sin pagar ni registrarse.
- **B.** Gratuito con registro.
- **C.** Gratuito con restricciones o atribución.
- **D.** De pago o no disponible.

## 1. Plataformas (condiciones generales)

| Fuente | Clase | Qué dice la página (verificado) | Uso en este proyecto |
|---|---|---|---|
| **Kenney** (kenney.nl) | **A** | Soporte: «Yes, all game assets on the asset pages are public domain licensed (CC0). You're free to use them, even in commercial projects.» · «Attribution is not required.» La descarga ofrece donar pero permite «Continue without donating». | ✅ Preferente. Ya se usan sus sonidos (RPG Audio, Impact Sounds). |
| **Quaternius** (quaternius.com) | **A** (kits CC0) / **C** (kits QAL) | FAQ: «each kit uses either CC0 or the QAL License … without the need for attribution». La licencia QAL v1.0 permite el uso comercial, pero «You may not … redistribute the Assets themselves … as a standalone asset». | ✅ Kits CC0. ⚠ Kits QAL: no por ahora (ADR-009; el repositorio es público y guarda originales). Ya se usan Universal Base Characters, Modular Outfits y UAL 1/2 (CC0). |
| **Poly Haven** (polyhaven.com) | **A** | «Our assets are all licensed as CC0» · «You do not need to give credit». | ✅ Texturas, HDRI y modelos. Ya se usan sus texturas PBR. |
| **ambientCG** | **A** | «All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License … even for commercial purposes». | ✅ Texturas PBR. |
| **OpenGameArt** (opengameart.org) | **A/C según el recurso** | La FAQ explica varias licencias (CC0, CC-BY, CC-BY-SA, GPL…). La licencia es **de cada recurso**. | ✅ Solo recursos marcados CC0 o CC-BY (con atribución). Ya se usan muchos sonidos y músicas CC0. Hay que verificar cada uno. |
| **Freesound** (freesound.org) | **B + C** | FAQ: «To download a sound, first make sure you are logged into your registered account». Cada sonido es «Creative Commons 0», «Attribution» o «Attribution Noncommercial». | ✅ Solo CC0 y Attribution, con registro del propietario. ❌ «Attribution Noncommercial» excluido. |
| **Sketchfab** | **B + C/D** | La página de licencias describe compras «Standard/Editorial». Prohíbe usar el recurso «in a way that allows others to use or access the 3D asset as a stand-alone file». Las descargas gratuitas (CC) requieren cuenta. | ⚠ Solo modelos gratuitos con CC0 o CC-BY, verificados uno a uno. ❌ Standard/Editorial: en un juego web el GLB es accesible por separado. |
| **Mixamo** (Adobe) | **NO VERIFICADO** | `www.mixamo.com` carga una aplicación sin texto legal. La FAQ de Adobe (`helpx.adobe.com`) responde **«Access Denied»** desde este entorno. | ⏸ No se usa hasta leer sus condiciones. Se sabe que exige cuenta de Adobe (clase B como mínimo). Además, el proyecto ya tiene UAL 1/2 (CC0), compatible con el esqueleto actual. |
| **BlenderKit** | **NO VERIFICADO** | `www.blenderkit.com` redirige a otro dominio (`www.blendkit.com`), que no está permitido en este entorno. | ⏸ Sin verificar. Además, su flujo exige el complemento de Blender y una cuenta. |
| **GitHub** | Según el repositorio | Ver §3. | ✅ Solo licencias permisivas (MIT, Apache-2.0, Zlib, BSD). |

## 2. Paquetes concretos verificados (candidatos, por sistema futuro)

| Paquete | Fuente | Licencia en su página | Contenido / formatos | Clase | Para qué sistema |
|---|---|---|---|---|---|
| Nature Kit | Kenney | CC0 | 330 recursos | A | Biomas: vegetación, rocas |
| Graveyard Kit | Kenney | CC0 | 90 recursos | A | Biomas oscuros, cementerios, eventos |
| Castle Kit | Kenney | CC0 | 75 recursos | A | Refugios, fortalezas, puertas de región |
| Survival Kit | Kenney | CC0 | 80 recursos | A | Refugios, fabricación (mesas, fogatas, herramientas) |
| Mini Dungeon | Kenney | CC0 | 30 recursos | A | Mazmorras, cofres, trampas |
| Ultimate Monsters | Quaternius | CC0 | 50 monstruos animados · FBX, OBJ, Blend, glTF | A | Enemigos y jefes nuevos |
| Ultimate Modular Ruins | Quaternius | CC0 | FBX, OBJ, Blend | A | Bioma «Ruinas», habitaciones secretas |
| Modular Dungeon / Medieval Dungeon | Quaternius | CC0 | FBX, OBJ, Blend | A | Mazmorras |
| Medieval Weapons | Quaternius | CC0 | FBX, OBJ, Blend | A | Armas nuevas |
| Fantasy Props MegaKit | Quaternius | CC0 | ~200 modelos · FBX, OBJ, Blend, glTF | A | Cofres, mobiliario de refugio, objetos |
| Stylized Nature MegaKit | Quaternius | CC0 | FBX, OBJ, Blend, glTF | A | Vegetación de biomas |
| RPG Characters | Quaternius | CC0 | FBX, OBJ, Blend, glTF | A | Clases (aspectos) |
| Survival | Quaternius | CC0 | FBX, OBJ, Blend | A | Fabricación |
| Ultimate RPG | Quaternius | CC0 | FBX, OBJ, Blend | A | Objetos y equipo |
| Bestiary – Dungeon Monsters Kit | Quaternius | **QAL** | 7 monstruos × 3 colores, esqueleto humanoide compatible con UAL | **C** | ⚠ Atractivo (encaja con el esqueleto actual), pero QAL. Bloqueado por ADR-009. |

**Pendiente al integrar cada paquete** (no hecho en esta entrega):
1. Descargarlo.
2. Leer el `License.txt` que incluye.
3. Comprobar que su esqueleto o escala es compatible (los de Quaternius usan esqueleto humanoide; los Ultimate Monsters tienen el suyo propio).
4. Optimizar con `gltf-transform` y `meshopt`, ya presentes en las herramientas.
5. Registrar cada archivo en `docs/LICENCIAS.md`.

## 3. Código abierto (GitHub, página de cada repositorio)

| Biblioteca | Licencia | Qué aporta | Recomendación |
|---|---|---|---|
| three.js (mrdoob) | MIT | Motor actual (r169 vendorizado) | Mantener (ADR-001). Su `KTX2Loader` se puede vendorizar. |
| basis_universal (BinomialLLC) | Apache-2.0 | Compresión de texturas KTX2/Basis: menos memoria de GPU | ✅ **Recomendada** para la entrega de rendimiento (ADR-010). Solo el transcodificador en ejecución; el codificador, como herramienta. |
| glTF-Transform (donmccurdy) | MIT | Optimizar GLB (ya en `devDependencies`) | ✅ Ya en uso. |
| meshoptimizer (zeux) | MIT | Compresión y simplificación de mallas, LOD (ya en uso) | ✅ Ya en uso. Úsese también para generar LOD. |
| three-mesh-bvh (gkjohnson) | MIT | Raycast rápido sobre mallas | ⏸ No hace falta: las colisiones y la visión van sobre la rejilla. Solo si se añaden mallas de colisión libres. |
| recast-navigation-js (isaac-mason) | MIT | Navmesh y multitudes (WASM) | ⏸ No ahora: el A* sobre la rejilla lógica cuesta décimas de ms. Sería para salas no rectangulares (jefes en arenas abiertas). |
| Yuka (Mugen87) | MIT | IA de juegos (dirección, FSM, lógica difusa) | ⏸ No: el juego ya tiene percepción, memoria y navegación propias (M2). Duplicaría sistemas. |
| postprocessing (pmndrs) | Zlib | Posproceso | ❌ No para móvil de gama media: coste de GPU. |

## 4. Recursos que el proyecto ya usa

Todos están registrados en `docs/LICENCIAS.md` (341 archivos publicados, comprobado al escribir esto):

- **324 CC0 1.0** (+1 CC0): audios de OpenGameArt y Kenney, texturas de Poly Haven y ambientCG,
  personajes y animaciones de Quaternius y UAL;
- **5 MIT**: three.js y meshoptimizer (`vendor/`);
- **1 SIL OFL 1.1**: fuentes de Google (remotas);
- **3 propios**;
- **8 «Sin documentar»**: las 20 armas y escudos low-poly y el pack de naturaleza «AllModels.blend»
  que aportó el dueño del proyecto. El repositorio no guarda su autor ni su licencia.

**Riesgo abierto (P-14):** antes de vender el juego hay que confirmar la licencia de esos 8 archivos
o sustituirlos por equivalentes CC0. Candidatos verificados en la sección 2: armas de Quaternius o
Kenney y naturaleza de Quaternius o Kenney.
