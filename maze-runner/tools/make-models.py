"""Convierte los modelos originales (assets-originales/) en GLB ligeros para
el juego (maze-runner/models/) y sus texturas (maze-runner/textures/).

Necesita Blender como módulo de Python (no hace falta instalar Blender):
    python3.13 -m venv /tmp/bpyenv && /tmp/bpyenv/bin/pip install bpy pillow numpy
    /tmp/bpyenv/bin/python maze-runner/tools/make-models.py

- models/nature.glb: árboles, arbustos, flores y hierba del pack de
  naturaleza (sólo geometría + nombres de material; las texturas van
  aparte para poder sustituir las que faltan en el .blend).
- models/weapons.glb: las armas y escudos low-poly (colores planos).
Cada objeto se exporta con su origen en (0,0,0), Y hacia arriba.
Al final se comprimen con meshopt (unas 3 veces menos peso; el juego usa
vendor/meshopt_decoder.module.js) si hay Node: npx @gltf-transform/cli.
"""
import os
import sys
import tempfile
import zipfile

import bpy
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets-originales')
OUT_M = os.path.join(ROOT, 'maze-runner', 'models')
OUT_T = os.path.join(ROOT, 'maze-runner', 'textures')

NATURE = [
    # BirchTree_1 trae las hojas en otro objeto y 2/3 pesan demasiado
    'BirchTree_4', 'BirchTree_5',
    'MapleTree_1', 'MapleTree_2', 'MapleTree_4', 'MapleTree_5',
    'Bush', 'Bush_Large', 'Bush_Small', 'Bush_Flowers', 'Bush_Large_Flowers',
    'Flower_2_Clump', 'Flower_4_Clump',
    'Grass_Large', 'Grass_Small',
    'DeadTree_1', 'DeadTree_2', 'DeadTree_3', 'DeadTree_5',
]
WEAPONS = [
    'Axe_Small', 'Axe', 'Axe_Double', 'Hammer_Small', 'Hammer_Double', 'Dagger', 'Dagger_2',
    'Spear', 'Claymore', 'Scythe', 'Arrow', 'Bow_Wooden', 'Bow_Wooden2',
    'Shield_Round', 'Shield_Round_2', 'Shield_Heater', 'Shield_Heater_2',
]


def decimate_bark(o, ratio):
    """Reduce sólo la corteza (las hojas son tarjetas: no se tocan)."""
    me = o.data
    bark = {i for i, m in enumerate(me.materials) if m and ('Bark' in m.name or 'Trunk' in m.name)}
    if not bark:
        return
    vg = o.vertex_groups.new(name='bark')
    idx = sorted({v for p in me.polygons if p.material_index in bark for v in p.vertices})
    vg.add(idx, 1.0, 'REPLACE')
    before = len(me.polygons)
    mod = o.modifiers.new('dec', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = ratio
    mod.vertex_group = 'bark'
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='dec')
    print('   ', o.name, before, '->', len(o.data.polygons), 'polígonos')


def thin_leaves(o, keep=0.5, grow=1.3, seed=7):
    """Quita parte de las tarjetas de hojas (islas sueltas) y agranda las que
    quedan: la copa se ve igual de llena con la mitad de superposición
    (las hojas con transparencia son lo que más cuesta dibujar en móvil)."""
    import bmesh
    import random
    me = o.data
    leaf = {i for i, m in enumerate(me.materials) if m and 'Leaves' in m.name}
    if not leaf:
        return
    bm = bmesh.new(); bm.from_mesh(me)
    faces = [f for f in bm.faces if f.material_index in leaf]
    seen, islands = set(), []
    for f in faces:
        if f.index in seen:
            continue
        isl, stack = [], [f]
        seen.add(f.index)
        while stack:
            c = stack.pop(); isl.append(c)
            for e in c.edges:
                for n in e.link_faces:
                    if n.index not in seen and n.material_index in leaf:
                        seen.add(n.index); stack.append(n)
        islands.append(isl)
    rnd = random.Random(seed + len(islands))
    rnd.shuffle(islands)
    cut = islands[int(len(islands) * keep):]
    kept = islands[:int(len(islands) * keep)]
    dead = [f for isl in cut for f in isl]
    for isl in kept:
        vs = list({v for f in isl for v in f.verts})
        c = vs[0].co.copy() * 0
        for v in vs:
            c += v.co
        c /= len(vs)
        for v in vs:
            v.co = c + (v.co - c) * grow
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(me); bm.free()
    print('    hojas', o.name, len(islands), 'tarjetas ->', len(kept))


def isolate_and_export(names, path, rename_birch_bark=False):
    keep = [o for o in bpy.data.objects if o.type == 'MESH' and o.name in names]
    missing = set(names) - {o.name for o in keep}
    if missing:
        print('  ! no encontrados:', sorted(missing))
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in keep:
        if o.parent:
            o.parent = None
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        o.location = (0, 0, 0)
        if rename_birch_bark and o.name.startswith('BirchTree'):
            for i, m in enumerate(o.data.materials):
                if m and m.name == 'PineTree_Bark':
                    bm = bpy.data.materials.get('BirchTree_Bark') or m.copy()
                    bm.name = 'BirchTree_Bark'
                    o.data.materials[i] = bm
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for o in keep:
        if 'Tree' in o.name:
            decimate_bark(o, 0.25)
            thin_leaves(o, keep=0.35 if 'Birch' in o.name else 0.5, grow=1.4 if 'Birch' in o.name else 1.3)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True,
        export_image_format='NONE', export_texcoords=True, export_normals=True,
        export_materials='EXPORT', export_apply=True, export_animations=False,
    )
    print('  ', os.path.basename(path), os.path.getsize(path) // 1024, 'KB,', len(keep), 'objetos')


def nature():
    print('naturaleza')
    tmp = tempfile.mkdtemp()
    with zipfile.ZipFile(os.path.join(SRC, 'naturaleza', 'AllModels.blend.zip')) as z:
        z.extractall(tmp)
    blend = os.path.join(tmp, 'AllModels.blend')
    bpy.ops.wm.open_mainfile(filepath=blend)
    # texturas que sí vienen dentro del .blend
    imgs = {i.name: i for i in bpy.data.images if i.packed_file}
    raw = {}
    for name, im in imgs.items():
        p = os.path.join(tmp, name)
        with open(p, 'wb') as f:
            f.write(im.packed_file.data)
        raw[name] = p
    isolate_and_export(NATURE, os.path.join(OUT_M, 'nature.glb'), rename_birch_bark=True)
    os.makedirs(OUT_T, exist_ok=True)

    def leaves(src, out, hue_to_green=False, n=512):
        im = Image.open(raw[src]).convert('RGBA').resize((n, n), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32) / 255
        rgb, al = a[..., :3], a[..., 3:]
        if hue_to_green:  # las hojas de abedul vienen amarillas (otoño): verde de verano
            lum = rgb.mean(axis=2, keepdims=True)
            green = np.array([0.30, 0.52, 0.14], np.float32)
            rgb = green * (0.55 + lum * 0.9)
        # el magenta del fondo sangra en los bordes al filtrar: se rellena con verde
        rgb = np.where(al > 0.02, rgb, np.array([0.2, 0.35, 0.1], np.float32))
        Image.fromarray((np.dstack([rgb, al]) * 255).astype(np.uint8)).save(os.path.join(OUT_T, out), optimize=True)
        print('  ', out, os.path.getsize(os.path.join(OUT_T, out)) // 1024, 'KB')

    def jpg(src, out, n=512):
        Image.open(raw[src]).convert('RGB').resize((n, n), Image.LANCZOS).save(os.path.join(OUT_T, out), quality=84, optimize=True)
        print('  ', out, os.path.getsize(os.path.join(OUT_T, out)) // 1024, 'KB')

    leaves('BirchTree_Leaves.png', 'nat_leaves.png', hue_to_green=True)
    leaves('Bush_Leaves.png', 'nat_bush.png')
    leaves('Flowers.png', 'nat_flowers.png')
    jpg('Grass.png', 'nat_grass.jpg', 256)
    jpg('BirchTree_Bark.jpg', 'nat_birch_bark.jpg')
    jpg('MapleTree_Bark.jpg', 'nat_bark.jpg')


def weapons():
    print('armas')
    bdir = os.path.join(SRC, 'modelos-armas', 'blend')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in WEAPONS:
        with bpy.data.libraries.load(os.path.join(bdir, n + '.blend')) as (src, dst):
            dst.objects = [o for o in src.objects]
        for o in dst.objects:
            if o and o.type == 'MESH':
                bpy.context.scene.collection.objects.link(o)
                o.name = n
    isolate_and_export(WEAPONS, os.path.join(OUT_M, 'weapons.glb'))


def compress():
    import subprocess
    for f in ('nature.glb', 'weapons.glb'):
        p = os.path.join(OUT_M, f)
        tmp = p + '.tmp.glb'
        r = subprocess.run(['npx', '--yes', '@gltf-transform/cli@4', 'meshopt', p, tmp], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(tmp):
            os.replace(tmp, p)
            print('  meshopt', f, os.path.getsize(p) // 1024, 'KB')
        else:
            print('  ! sin comprimir', f, '(hace falta Node + npx)')


if __name__ == '__main__':
    nature()
    weapons()
    compress()
