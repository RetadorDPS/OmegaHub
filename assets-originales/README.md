# Recursos originales (no se publican)

Material de partida que nos pasó el dueño del proyecto, guardado tal cual para
poder regenerar lo que usa el juego. Ni Vercel (`rootDirectory: maze-runner`)
ni el APK incluyen esta carpeta.

| Carpeta | Qué es | Estado |
|---|---|---|
| `texturas-pbr/` | Fotos de piedra PBR 4K (ver su README) | En uso desde v17.1 (muros y suelos) |
| `modelos-armas/` | 20 armas y escudos low-poly (FBX, OBJ+MTL, .blend), colores planos sin texturas | En integración (v17.2) |
| `naturaleza/AllModels.blend.zip` | Pack de naturaleza estilizada: 64 modelos (abedules, arces, árboles, pinos, palmeras, árboles secos, arbustos, flores, hierba, rocas) | En integración (v17.2). Sólo trae dentro las imágenes de abedul (hojas), arbustos, flores, hierba y corteza de arce; el resto apunta a archivos que faltan |

Para leer los `.blend` sin Blender instalado: `pip install bpy` (Python 3.13).
