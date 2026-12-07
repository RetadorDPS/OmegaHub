# Texturas PBR originales (4K)

Fotos de piedra escaneadas, en formato PBR, que nos pasó el dueño del proyecto.
Se guardan aquí **sin tocar** para poder regenerar o mejorar las texturas del
juego cuando haga falta. Esta carpeta **no** se publica: ni Vercel
(`rootDirectory: maze-runner`) ni el APK (copia sólo carpetas concretas de
`maze-runner/`) la incluyen.

Las versiones ligeras que usa el juego (1024 px, sin costuras) están en
`maze-runner/textures/` y se generan con:

```bash
pip install OpenEXR pillow numpy
python3 maze-runner/tools/make-textures.py
```

## Qué hay y para qué se usa

| Material | Archivos | Uso en el juego (v17.1) |
|---|---|---|
| `old_stone_wall` | diff (color) · disp (16 bits) · rough (EXR) · nor_gl (EXR) · .blend | Muros del sector **Clásico** (con musgo) y de **Ruinas** (seca) |
| `rock_surface` | diff · disp · rough · .blend | Muros colosales de **El Área** (con musgo) y suelo de **Ruinas** |
| `monastery_stone_floor` | diff · disp · rough · .blend | Suelo de losas del sector **Clásico** |
| `mossy_sandstone` | rough · .blend | Sin usar: **falta la imagen de color** (`_diff`) |
| `stone_block_wall` | rough · .blend | Sin usar: falta `_diff` (y `_nor_gl` o `_disp`) |
| `stone_wall_04` | rough · .blend | Sin usar: falta `_diff` (y `_nor_gl` o `_disp`) |
| `rock_wall_16` | .blend | Sin usar: faltan todas las imágenes |

Los `.blend` sólo contienen el material de Blender (los nodos), **no** las
imágenes: apuntan a archivos externos que hay que tener al lado.

### Convenciones

- `diff` = color (sRGB) · `disp` = altura (PNG 16 bits) · `rough` = rugosidad
  (EXR, lineal) · `nor_gl` = normales en convención OpenGL (la de three.js).
- Cuando falta `nor_gl`, el script calcula las normales a partir de `disp`.
- Para añadir un material nuevo basta con su `_diff_4k.jpg` y su
  `_nor_gl_4k.exr` o `_disp_4k.png`; luego se añade una línea en
  `make-textures.py` y otra en `_loadRealTextures()` de `src/render3d.js`.
