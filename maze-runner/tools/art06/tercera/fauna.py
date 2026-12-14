"""Reducir sin fundir entre sí los párpados, dientes ni mechones de otro color."""

import bpy, sys
from pathlib import Path

src = Path(sys.argv[-1])
for key in ["oso", "jabali", "lince", "zorro", "caiman", "lobo"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src / (key + ".glb")))
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        bpy.context.view_layer.objects.active = obj
        assert obj.data.color_attributes.active_color
        target = {"Cuerpo": 11760, "Distancia": 2840}[obj.name]
        if len(obj.data.polygons) <= target:
            continue
        g = obj.vertex_groups.new(name="Perfil")
        height = max(v.co.z for v in obj.data.vertices)
        extent = max(-v.co.y for v in obj.data.vertices)
        for v in obj.data.vertices:
            x, y, z = v.co
            face = -y > extent * (0.5 if key == "caiman" else 0.635) and z > height * 0.41
            g.add([v.index], 0.155 if face else 0.31 if z < height * 0.095 else 1, "REPLACE")
        mod = obj.modifiers.new("Anatomia", "DECIMATE")
        mod.ratio = target / len(obj.data.polygons)
        mod.vertex_group = g.name
        mod.vertex_group_factor = 1.6
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.data.validate()
        obj.data.update()
        print(key, obj.name, len(obj.data.polygons))
    bpy.ops.export_scene.gltf(
        filepath=str(src / (key + "05.glb")), export_materials="NONE", export_vertex_color="ACTIVE"
    )
