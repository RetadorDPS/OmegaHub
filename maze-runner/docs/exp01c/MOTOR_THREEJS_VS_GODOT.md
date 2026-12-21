# EXP-01C §17 · Three.js frente a Godot 4

**Conclusión:** seguir con three.js. No hay ninguna limitación del motor que impida la calidad pedida. Lo que faltaba (materiales físicos por sector, relieve, rugosidad, antirrepetición, cielo con nubes y luna, lluvia que respeta los techos, superficies mojadas, ajustes por opción) se ha hecho en esta misión sin cambiar de motor. **No se ha construido la prueba de Godot:** el encargo la pide sólo «si existen limitaciones importantes», y no las hay. Además, en este entorno no se podría medir de forma útil (ver §4).

## 1. Qué tenemos y qué da de sí

| Tema | three.js r169 + WebGL2 (hoy) | ¿Limita la calidad pedida? |
|---|---|---|
| Materiales | PBR metal/rugosidad (`MeshStandardMaterial`/`Physical`), normal, AO, emisivo, sombreadores propios (`onBeforeCompile`) | No. Ya en uso (Alto/Ultra). |
| Antirrepetición, triplanar, mezcla por altura | sombreadores propios; `textureGrad` en WebGL2 | No. Antirrepetición en uso. |
| Sombras | mapas de sombra direccional/puntual; PCF suave | Sombras en cascada: no vienen de serie (se pueden escribir). Godot las trae hechas. |
| Iluminación global | sin GI en tiempo real; luz de entorno (IBL/PMREM) y mapas de luz horneados | Igual que Godot en la web (allí SDFGI/VoxelGI no existen en Compatibility). |
| Postproceso (SSAO, bloom, niebla volumétrica) | `EffectComposer` y pases (SSAO/GTAO, bloom) | En móvil el coste de relleno es el límite en cualquier motor. |
| Instanciado, niveles de detalle | `InstancedMesh`, `BatchedMesh`, `LOD` | No. |
| Texturas comprimidas | KTX2 + Basis Universal (`KTX2Loader`, transcodificador WASM) | No. **Recomendado** como siguiente paso (§5). |
| WebGPU | `WebGPURenderer` con TSL en r169 (experimental); en Android Chrome existe WebGPU desde la versión 121 en muchos equipos | Vía de futuro sin cambiar de motor. |
| Distribución | web + APK (Capacitor), un solo código | — |

## 2. Godot 4 en web y en Android

| Tema | Godot 4 · exportación web | Godot 4 · Android nativo |
|---|---|---|
| Renderizador | **sólo Compatibility** (OpenGL ES 3 / WebGL2): sin Forward+, sin SDFGI/VoxelGI, sin niebla volumétrica | Mobile (Vulkan) o Compatibility |
| Calidad frente a three.js | del mismo orden (también WebGL2) | mejor techo (Vulkan, sombras en cascada, más postproceso) |
| Tamaño | motor WASM de unos 30–40 MB sin comprimir, más los recursos | APK de unos 25–30 MB más los recursos |
| Hilos | requieren SharedArrayBuffer (cabeceras COOP/COEP) o la opción sin hilos | nativo |
| C# | no se exporta a la web en Godot 4 | sí |
| Carga | descarga y compilación del WASM en cada arranque en frío | instalación |

En la web, que es donde se juega hoy, Godot 4 no da más calidad que three.js: los dos terminan en WebGL2. Sólo el Android nativo (Vulkan) subiría el techo, y a cambio habría dos productos distintos que mantener.

## 3. Coste de migrar

- Código del juego: **218 módulos, unas 74 600 líneas de JavaScript** (`src/`), con generación del mundo, IA, combate, guardado, cooperativo (Supabase), audio y UI. Todo tendría que reescribirse en GDScript o C#.
- Partidas: el formato de guardado (`localStorage`/IndexedDB, 3 ranuras, migraciones) tendría que leerse desde Godot para no perder partidas.
- Recursos: los GLB, texturas y sonidos sirven tal cual (Godot importa glTF, WebP/PNG/JPG y MP3/OGG).
- Pruebas: unas 60 pruebas automáticas de navegador habría que rehacerlas.
- La M14 del otro Claude (personajes, animación, cámara, combate) trabaja sobre three.js: una migración la invalidaría.

Una migración parcial y progresiva no es posible dentro del mismo ejecutable. Sólo cabría un producto nuevo en paralelo.

## 4. Por qué no se ha hecho la prueba de Godot aquí

- El encargo la condiciona a que haya «limitaciones importantes», y no se han encontrado.
- El contenedor de los agentes no tiene GPU. Godot sólo correría sobre Mesa llvmpipe, por software, y three.js sobre SwiftShader. Comparar dos rasterizadores por software no dice nada del rendimiento en un teléfono, que es lo que hay que decidir.
- Para la exportación web harían falta las plantillas de exportación (cientos de MB) y medir en el teléfono del propietario.

Si el propietario quiere la comparación igualmente, el procedimiento sería:

1. Exportar la sección de referencia (Galerías → Colosos) a glTF con los mismos materiales PBR de `textures/pbr/`.
2. Montarla en Godot 4 (Compatibility para web, Mobile para Android), con la misma luz y distancia visible.
3. Medir en el mismo teléfono: FPS, tiempo de carga, memoria y tamaño de la distribución, frente a la misma escena del juego con el panel 📊 → Grabar sesión.

## 5. Qué se puede conseguir mejorando three.js (plan)

1. **KTX2/Basis** para las texturas PBR: un 75–85 % menos de memoria de vídeo que el RGBA sin comprimir, y la subida a la GPU es casi instantánea, lo que quita tirones al entrar en sectores. Necesita la herramienta `basisu` para convertir (gratis) y el transcodificador WASM (`vendor/`, MIT).
2. Sombras en cascada propias (2 cascadas) en Ultra.
3. Niveles de detalle e instanciado en el Bosque Hundido: es la escena más cara del juego (415k triángulos, `AUDITORIA.md`).
4. Luz de entorno (PMREM) a partir del cielo, para que el material físico tome el color del cielo.
5. WebGPU (`WebGPURenderer`) cuando salga de la fase experimental: el mismo motor, sin migrar.
