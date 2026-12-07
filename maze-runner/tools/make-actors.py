"""Personajes esqueléticos del juego (v18) a partir de los packs CC0 de
Quaternius (Universal Base Characters + Modular Character Outfits Fantasy).

    /tmp/bpyenv/bin/python maze-runner/tools/make-actors.py

Genera models/actor_m.glb y models/actor_f.glb: UN esqueleto (65 huesos,
el mismo de la Universal Animation Library) con todas las piezas como
mallas separadas que el juego enciende/apaga (ropa de explorador "Ranger",
ropa de aldeano "Peasant", capucha, hombrera, peinados, barba…).
- La cabeza sale del cuerpo base (la ropa ya trae brazos, manos y piernas):
  se recorta por debajo del cuello para no dibujar lo que tapa la ropa.
- Se simplifican las mallas más pesadas (botas, brazales) para móviles.
- Texturas a 1024 px (la ropa venía a 4096) en JPEG; pelo en PNG (alfa).
Los originales se guardan en assets-originales/terceros/ (ver CREDITOS.md).
"""
import os
import sys

import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EXT = os.environ.get('ASSETS_EXT', '/home/user/ext')
UBC = os.path.join(EXT, 'rel/ubc/Universal Base Characters[Standard]')
OUTF = os.path.join(EXT, 'FreeModels/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)')
OUT = os.path.join(ROOT, 'maze-runner', 'models')
TEX = 1024

SETS = {
    'm': {
        'base': 'Superhero_Male_FullBody.gltf',
        'outfits': ['Outfits/Male_Ranger.gltf', 'Outfits/Male_Peasant.gltf'],
        'hair': ['Hair_SimpleParted', 'Hair_Long', 'Hair_Buzzed', 'Hair_Beard', 'Eyebrows_Regular'],
    },
    'f': {
        'base': 'Superhero_Female_FullBody.gltf',
        'outfits': ['Outfits/Female_Peasant.gltf', 'Outfits/Female_Ranger.gltf'],
        'hair': ['Hair_Buns', 'Hair_Long', 'Eyebrows_Female'],
    },
}
# simplificación (proporción de caras que se conserva) por nombre de malla
# (los brazos traen manos con dedos muy densos; la cabeza y las cejas, más
# de lo que se aprecia a la distancia de la cámara del juego)
DECIMATE = {'Feet_Boots': 0.35, 'Arms_Bracer': 0.45, 'Feet': 0.5, 'Hair_Long': 0.6, 'Hair_Beard': 0.7,
            'Arms': 0.6, 'Head_Skin': 0.72, 'Eyebrows': 0.5, 'Hair_Buns': 0.6, 'Peasant_Body': 0.75, 'Head_Hood': 0.6}


def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def main_armature(objs):
    return next(o for o in objs if o.type == 'ARMATURE')


def rebind(o, arm):
    """Pasa una malla al esqueleto principal (mismos nombres de hueso)."""
    mw = o.matrix_world.copy()
    o.parent = arm
    o.matrix_world = mw
    for m in o.modifiers:
        if m.type == 'ARMATURE':
            m.object = arm
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arm


def cut_head(o, zmin):
    """Deja sólo cabeza y cuello (lo demás lo cubre la ropa)."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    mw = o.matrix_world
    dead = [v for v in bm.verts if (mw @ v.co).z < zmin or abs((mw @ v.co).x) > 0.16]
    bmesh.ops.delete(bm, geom=dead, context='VERTS')
    bm.to_mesh(o.data); bm.free()


def decimate(o, ratio):
    before = len(o.data.polygons)
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    # el decimado tiene que ir antes del esqueleto
    o.modifiers.move(len(o.modifiers) - 1, 0)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dec')
    print('    simplificado', o.name, before, '->', len(o.data.polygons))


def survival_palette(im):
    """La tela verde del Ranger (muy de fantasía) pasa a caqui gastado y los
    pantalones verde oscuro a marrón tierra: ropa de superviviente."""
    import tempfile
    import numpy as np
    from PIL import Image
    src = bpy.path.abspath(im.filepath)
    pim = Image.open(src).convert('RGB').resize((TEX, TEX), Image.LANCZOS)
    hsv = np.asarray(pim.convert('HSV')).astype(np.float32)
    h, s, v = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    green = (h > 65) & (h < 175) & (s > 0.12)
    dark = green & (v < 0.32)
    nh = np.where(dark, 28, 42); ns = np.where(dark, s * 0.5, s * 0.55); nv = np.where(dark, v * 1.25, v * 1.0)
    out = np.dstack([np.where(green, nh, h) / 360 * 255, np.where(green, ns, s) * 255,
                     np.clip(np.where(green, nv, v), 0, 1) * 255]).astype(np.uint8)
    rgb = np.asarray(Image.fromarray(out, 'HSV').convert('RGB')).astype(np.float32) / 255
    rgba = np.dstack([rgb, np.ones(rgb.shape[:2], np.float32)])[::-1]   # Blender: origen abajo
    if im.size[0] != TEX:
        im.scale(TEX, TEX)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    print('    paleta de superviviente:', im.name)


def shrink_images(keep_png):
    for im in bpy.data.images:
        if im.name.startswith('T_Ranger_BaseColor'):
            survival_palette(im)
        if not im.has_data and im.filepath:
            try: im.reload()
            except Exception: pass
        if im.size[0] == 0:
            continue
        n = TEX if 'Eye' not in im.name else 256
        if 'Hair' in im.name: n = 512
        if im.size[0] > n:
            im.scale(n, n)
        im.file_format = 'PNG' if any(k in im.name for k in keep_png) else 'JPEG'


def compress(path):
    """Texturas a WebP (con alfa para el pelo) y geometría con meshopt."""
    import subprocess
    tmp = path + '.tmp.glb'
    for cmd in (['webp', path, tmp, '--quality', '82'], ['meshopt', tmp, tmp]):
        r = subprocess.run(['npx', '--yes', '@gltf-transform/cli@4', *cmd], capture_output=True, text=True)
        if r.returncode != 0:
            print('  ! gltf-transform', cmd[0], r.stderr[-400:]); return
    os.replace(tmp, path)


def build(key, cfg):
    print('== actor', key)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = []
    arm = None
    for i, of in enumerate(cfg['outfits']):
        new = imp(os.path.join(OUTF, of))
        a = main_armature(new)
        if arm is None:
            arm = a; arm.name = 'Actor'
        objs += [o for o in new if o.type == 'MESH']
    base = imp(os.path.join(UBC, 'Base Characters', 'Godot - UE', cfg['base']))
    objs += [o for o in base if o.type == 'MESH']
    for h in cfg['hair']:
        new = imp(os.path.join(UBC, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)', h + '.gltf'))
        for o in new:
            if o.type == 'MESH':
                o.name = h; objs.append(o)
    # todo al esqueleto principal; fuera armaduras y objetos sobrantes
    for o in objs:
        rebind(o, arm)
    # fuera armaduras sobrantes y las esferas de ayuda (mallas sin material)
    for o in [o for o in objs if not any(o.data.materials)]:
        objs.remove(o)
    for o in list(bpy.data.objects):
        if o is not arm and o not in objs:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in objs:
        if o.name.startswith('SuperHero') or o.name.startswith('Superhero'):
            o.name = 'Head_Skin'
            cut_head(o, 1.47 if key == 'm' else 1.39)
        for k, r in DECIMATE.items():
            if k in o.name:
                decimate(o, r); break
        # materiales duplicados (MI_Ranger.001 …) → uno solo
        for i, m in enumerate(o.data.materials):
            if m and '.' in m.name:
                base_m = bpy.data.materials.get(m.name.split('.')[0])
                if base_m: o.data.materials[i] = base_m
    # nombres de malla estables (el juego los busca por nombre)
    for o in objs:
        o.data.name = o.name
    shrink_images(keep_png=['Hair', 'Eye'])
    for o in bpy.data.objects:
        o.select_set(True)
    path = os.path.join(OUT, f'actor_{key}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_skins=True, export_animations=False, export_morph=False,
                              export_image_format='AUTO', export_jpeg_quality=86, export_apply=False)
    compress(path)
    tris = sum(len(o.data.polygons) for o in objs)
    print('  ', os.path.basename(path), os.path.getsize(path) // 1024, 'KB,', len(objs), 'mallas,', tris, 'polígonos')
    for o in objs:
        print('    ', o.name, len(o.data.polygons), [m.name for m in o.data.materials])


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k in (sys.argv[1:] or SETS.keys()):
        build(k, SETS[k])
