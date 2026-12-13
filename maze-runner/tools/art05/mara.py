"""Blender 4.3.2. Adaptación local sobre el retrato MakeHuman CC0 del taller 04."""

import bpy
from math import exp
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
for mobile in (True, False):
    src = Path("art04") / ("dama-m.glb" if mobile else "dama.glb")
    bpy.ops.import_scene.gltf(filepath=str(src.resolve()))
    mesh = bpy.data.objects["skin"].data
    for v in mesh.vertices:
        x, z, y = v.co
        a = abs(x)

        def local(cx, cy, w, h):
            return exp(-(((a - cx) / w) ** 2) - ((y - cy) / h) ** 2) * min(1, max(0, (-z - 0.021) * 28))

        # Pómulo, punta nasal, arco de cupido, barbilla y asimetría de comisura.
        v.co.x *= 1 + 0.063 * local(0.052, 0.015, 0.022, 0.016) - 0.092 * local(0.042, -0.045, 0.031, 0.023)
        v.co.y -= (
            0.004 * local(0.049, 0.016, 0.028, 0.017)
            + 0.0045 * local(0, 0.01, 0.011, 0.016)
            + 0.002 * local(0.006, -0.03, 0.01, 0.007)
        )
        v.co.z += 0.0023 * local(0.02, -0.033, 0.01, 0.009) * (1 if x > 0 else 0.7) + 0.004 * local(
            0.006, -0.073, 0.04, 0.019
        )
    mesh.update()
    dest = Path("models/mara05.glb" if mobile else "art05/mara.glb")
    bpy.ops.export_scene.gltf(
        filepath=str(dest.resolve()), export_materials="NONE", export_vertex_color="ACTIVE"
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
