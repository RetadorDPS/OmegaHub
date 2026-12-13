"""Transferir oclusión de la escultura al color antes del colapso de aristas."""

from pathlib import Path
import bpy, sys
from math import sin, cos, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree

d = Path(sys.argv[-1])
dirs = [
    Vector((cos(i * 2.4) * sqrt(1 - j * j), sin(i * 2.4) * sqrt(1 - j * j), j))
    for i in range(24)
    for j in [(i - 11.5) / 12]
]
for name, r, wear in [
    ("nhal", 0.34, (0.91, 1, 0.96)),
    ("ossia", 0.26, (1, 0.89, 0.86)),
    ("urd", 0.32, (1, 0.9, 0.72)),
    ("veyra", 0.45, (0.83, 0.98, 1)),
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(d / (name + ".glb")))
    ob = bpy.context.scene.objects["Cauce"]
    bpy.context.view_layer.objects.active = ob
    me = ob.data
    tree = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
    pigment = me.color_attributes.active_color
    gains = []
    for v in me.vertices:
        p, n = v.co, v.normal
        rays = [q for q in dirs if q.dot(n) > 0.04]
        o = p + n * 0.004
        ao = sum(tree.ray_cast(o, q, r)[0] is not None for q in rays) / max(1, len(rays))

        k = 1.09 - 0.659 * ao + 0.074 * n.z
        gains.append([k * (1 + (b - 1) * min(1, 0.285 + ao)) for b in wear])
    for j, q in enumerate(pigment.data):
        k = gains[j if pigment.domain == "POINT" else me.loops[j].vertex_index]
        q.color = (*[a * b for a, b in zip(q.color, k)], 1)
    for variant, target in [("h", 29100), ("m", 7570)]:
        if len(me.polygons) > target:
            mod = ob.modifiers.new("Contorno", "DECIMATE")
            mod.ratio = target / len(me.polygons)
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
        print(name, variant, len(me.polygons))
        bpy.ops.export_scene.gltf(
            filepath=str(d / (name + "-" + variant + ".glb")),
            export_materials="NONE",
            export_vertex_color="ACTIVE",
        )
