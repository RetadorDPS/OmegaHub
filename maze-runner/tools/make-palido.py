"""El Pálido (v19): criatura del Laberinto a partir de «Forest Monster» de
Čestmír Dammer (CDmir), CC0 (www.kelgar.org; texturas derivadas de las de
Rick Hoppmann, también incluidas en el paquete CC0).

    /tmp/bpyenv/bin/python maze-runner/tools/make-palido.py [carpeta-original]

La carpeta es la del 7z original descomprimido (forest-monster-final.blend +
texture/). Genera models/palido.glb:
- Se quita la copa de árbol que lleva en la espalda (malla «Tree») y sus
  huesos, las formas de control del rig, cámara y luces.
- Piel nueva, gris pálida y húmeda (como un ser que no ve el sol): se parte
  de la luminancia de la textura original multiplicada por su oclusión
  ambiental, sin el musgo; los pliegues tiran a rosado y las garras a hueso
  oscuro. El mapa normal original se suaviza (1024 px). La joroba
  de rocas se alisa (suavizado de vértices) y las garras se alargan.
- 5 animaciones del autor: Idle, Walk, Attack, Melee_Hold, Dying.
- Sólo los huesos que deforman (los de IK se hornean en el muestreo).
"""
import os
import sys

import bpy
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = sys.argv[-1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[-1]) else '/home/user/ext/fm/x'
OUT = os.path.join(ROOT, 'maze-runner', 'models', 'palido.glb')
TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'palido-tex')
os.makedirs(TMP, exist_ok=True)
TEX = 1024
KEEP_ACTIONS = ['Idle', 'Walk', 'Attack', 'Melee_Hold', 'Dying']


def make_skin():
    T = os.path.join(SRC, 'texture')
    skin = np.asarray(Image.open(os.path.join(T, 'forest-monster-skin1.png')).convert('RGB').resize((TEX, TEX), Image.LANCZOS), np.float32) / 255
    ao = np.asarray(Image.open(os.path.join(T, 'forest-monster-AO.png')).convert('L').resize((TEX, TEX), Image.LANCZOS), np.float32) / 255
    r, g, b = skin[..., 0], skin[..., 1], skin[..., 2]
    lum = 0.3 * r + 0.55 * g + 0.15 * b
    # el musgo (verde) y la corteza (marrón oscuro) pasan a piel: se aplana
    # el contraste de la textura y manda la forma (AO)
    moss = np.clip((g - np.maximum(r, b)) * 6, 0, 1)
    lum = lum * (1 - moss) + 0.5 * moss
    lum = 0.5 + (lum - lum.mean()) * 0.55
    # moteado fino (venas/manchas) a partir de la propia textura
    blur = np.asarray(Image.fromarray((lum * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255
    detail = np.clip((lum - blur) * 1.6, -0.25, 0.25)
    # las juntas de las «rocas» del original se difuminan: piel, no piedra
    aos = np.asarray(Image.fromarray((ao * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    ao = ao * 0.35 + aos * 0.65
    rng = np.random.default_rng(7)
    mott = np.asarray(Image.fromarray((rng.random((TEX // 16, TEX // 16)) * 255).astype(np.uint8)).resize((TEX, TEX), Image.BICUBIC), np.float32) / 255 - 0.5
    shade = np.clip(lum * 0.4 + ao * 0.7 - 0.05 + mott * 0.12, 0, 1)
    light = np.array([0.70, 0.655, 0.615]); dark = np.array([0.30, 0.265, 0.25])
    col = dark + (light - dark) * shade[..., None]
    # pliegues y huecos: rosado apagado (carne bajo la piel)
    crease = np.clip((0.62 - ao) * 2.2, 0, 1)[..., None]
    col = col * (1 - 0.45 * crease) + np.array([0.42, 0.27, 0.26]) * 0.45 * crease
    col += detail[..., None] * 0.35
    # garras (abajo a la derecha del atlas): hueso oscuro
    yy, xx = np.mgrid[0:TEX, 0:TEX] / TEX
    claw = ((xx > 0.72) & (yy > 0.86)).astype(np.float32)[..., None]
    nail = np.clip((0.55 - lum) * 3, 0, 1)[..., None] * claw
    col = col * (1 - nail) + np.array([0.26, 0.22, 0.18]) * nail
    img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
    p = os.path.join(TMP, 'palido_skin.jpg'); img.save(p, quality=88)
    n = np.asarray(Image.open(os.path.join(T, 'forest-monster-norm.png')).convert('RGB').resize((TEX, TEX), Image.LANCZOS), np.float32) / 255
    # relieve más suave (menos «piedra»): 45 % hacia la normal plana
    n = n * 0.55 + np.array([0.5, 0.5, 1.0]) * 0.45
    n = Image.fromarray((np.clip(n, 0, 1) * 255).astype(np.uint8))
    pn = os.path.join(TMP, 'palido_norm.jpg'); n.save(pn, quality=90)
    return p, pn


SMOOTH_IT = int(os.environ.get('PALIDO_SMOOTH', '8'))


def smooth_hump(mon):
    """La joroba de rocas del original pasa a ser carne lisa y abultada:
    suavizado laplaciano sólo en los vértices de espalda y cabeza (no en la
    boca, manos ni pies)."""
    import bmesh
    names = {i: g.name for i, g in enumerate(mon.vertex_groups)}
    me = mon.data
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    sel = []
    for v in me.vertices:
        if not v.groups:
            continue
        g = max(v.groups, key=lambda g: g.weight)
        if names.get(g.group) in ('Head', 'Spine3', 'Spine2', 'Neck'):
            sel.append(bm.verts[v.index])
    for _ in range(SMOOTH_IT):
        bmesh.ops.smooth_vert(bm, verts=sel, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(me); bm.free(); me.update()


def longer_claws(arm):
    """Manos y dedos más largos y finos (garras), como en la referencia."""
    for side in ('L', 'R'):
        pb = arm.pose.bones.get('Hand_' + side)
        if pb:
            pb.scale = (0.9, 1.25, 0.9)
        for f in ('11', '12', '13', '21', '22', '23'):
            pf = arm.pose.bones.get('Finger%s_%s' % (f, side))
            if pf:
                pf.scale = (0.85, 1.18, 0.85)


def main():
    skin_p, norm_p = make_skin()
    bpy.ops.wm.open_mainfile(filepath=os.path.join(SRC, 'forest-monster-final.blend'))
    arm = bpy.data.objects['Armature']
    mon = bpy.data.objects['Monster']
    for o in list(bpy.data.objects):
        if o not in (arm, mon):
            bpy.data.objects.remove(o, do_unlink=True)
    # la copa del árbol: fuera también su cadena de huesos
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for name in ['IK-Target-Tree', 'Tree', 'Tree-Root']:
        if name in eb:
            eb.remove(eb[name])
    bpy.ops.object.mode_set(mode='OBJECT')
    for vg in list(mon.vertex_groups):
        if vg.name.startswith('Tree'):
            mon.vertex_groups.remove(vg)
    # material nuevo
    mat = bpy.data.materials.new('Palido')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(skin_p)
    nt.links.new(ti.outputs['Color'], bsdf.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(norm_p); tn.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = 0.5
    bsdf.inputs['Metallic'].default_value = 0.0
    mon.data.materials.clear(); mon.data.materials.append(mat)
    smooth_hump(mon)
    uvs = mon.data.uv_layers
    while len(uvs) > 1:   # sólo hace falta el primer UV
        uvs.remove(uvs[-1])
    longer_claws(arm)
    # sólo las acciones que se usan, como pistas NLA para exportarlas todas
    ad = arm.animation_data
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    ad.action = None
    for a in list(bpy.data.actions):
        if a.name not in KEEP_ACTIONS:
            bpy.data.actions.remove(a)
        else:
            a.use_fake_user = True
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', use_selection=False,
        export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
        export_def_bones=True, export_image_format='JPEG', export_jpeg_quality=88,
        export_apply=False, export_cameras=False, export_lights=False,
        export_yup=True, export_skins=True, export_morph=False)
    compress(OUT)
    print('OK', OUT, os.path.getsize(OUT))


def compress(path):
    """Texturas a WebP y geometría/animación con meshopt (como los actores)."""
    import subprocess
    tmp = path + '.tmp.glb'
    for cmd in (['webp', path, tmp, '--quality', '84'], ['meshopt', tmp, tmp]):
        r = subprocess.run(['npx', '--yes', '@gltf-transform/cli@4', *cmd], capture_output=True, text=True)
        if r.returncode != 0:
            print('  ! gltf-transform', cmd[0], r.stderr[-400:]); return
    os.replace(tmp, path)


main()
