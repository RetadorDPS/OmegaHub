"""Blender 4.3.2. Dos distancias de lectura, conservando el color de vértice."""

import bpy, sys, pathlib

base = pathlib.Path.cwd()
out = pathlib.Path(sys.argv[-1]).resolve()
out.mkdir(parents=True, exist_ok=True)
for species, filename, budget in [
    ("lince", "lince-h", 24100),
    ("oso", "oso05", 21200),
    ("zorro", "zorro05", 17900),
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(base / "art05" / (filename + ".glb")))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for ob in meshes:
        ob.select_set(True)
        assert ob.data.color_attributes.active_color
        ob.data.color_attributes.active_color.name = "Pigmento"
    obj = bpy.context.view_layer.objects.active = max(meshes, key=lambda o: len(o.data.vertices))
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj.name = "Cuerpo"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.00001)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth()
    # Prioridad al plano de los ojos, orejas y punta de las patas.
    protect = obj.vertex_groups.new(name="Detalle")
    for v in obj.data.vertices:
        x, y, z = v.co
        if (-y > (0.4 if species == "lince" else 0.74) and z > 0.43) or z < 0.075:
            protect.add([v.index], 0.18, "REPLACE")
        else: protect.add([v.index], 1, "REPLACE")
    for ob, target in [(obj.copy(), 3200), (obj, budget)]:
        if ob != obj:
            ob.data = ob.data.copy()
            bpy.context.collection.objects.link(ob)
            ob.name = "Distancia"
        bpy.context.view_layer.objects.active = ob
        mod = ob.modifiers.new("Silueta", "DECIMATE")
        mod.ratio = target / len(ob.data.polygons)
        mod.vertex_group = protect.name
        mod.vertex_group_factor = 1.6
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        ob.data.validate(verbose=True)
        ob.data.update()
        print(species, ob.name, len(ob.data.polygons))
    bpy.ops.export_scene.gltf(
        filepath=str(out / (species + "05.glb")), export_materials="NONE", export_vertex_color="ACTIVE"
    )
