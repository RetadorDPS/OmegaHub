# M13 · Versión ligera con textura horneada (Blender + Cycles, en local y sin coste).
# El atlas de Tripo está partido en cientos de islas: diezmar sobre esas UV las revuelve. Aquí:
#   alta = original · baja = copia con vértices unidos, diezmada y con UV nuevas (proyección inteligente)
#   el color de la alta se hornea sobre la baja (selected_to_active) en una imagen cuadrada.
# Uso: python hornear.py <entrada.glb> <salida.glb> <proporción> <lado de la imagen>
import sys, bpy, bmesh, os, tempfile
src, dst, ratio, side = sys.argv[-4], sys.argv[-3], float(sys.argv[-2]), int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
high = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.ops.object.select_all(action='DESELECT')
low = high.copy(); low.data = high.data.copy(); low.name = 'baja'; bpy.context.collection.objects.link(low)
bm = bmesh.new(); bm.from_mesh(low.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(low.data); bm.free()
bpy.context.view_layer.objects.active = low
m = low.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = ratio; m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=m.name)
# UV nuevas
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.uv_layers.new(name='UVMap')
low.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
# material de la baja con la imagen destino
img = bpy.data.images.new('horneado', side, side, alpha=False)
mat = bpy.data.materials.new('horneado'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes.get('Principled BSDF')
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Metallic'].default_value = 0.0; bsdf.inputs['Roughness'].default_value = 0.85
low.data.materials.clear(); low.data.materials.append(mat)
nt.nodes.active = tex
# hornear color difuso de la alta a la baja
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 8
bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_selected_to_active=True, cage_extrusion=0.02, max_ray_distance=0.06, margin=8)
png = os.path.join(tempfile.gettempdir(), 'horneado.png'); img.filepath_raw = png; img.file_format = 'PNG'; img.save()
img.reload()
bpy.data.objects.remove(high)
print('tris', sum(len(p.vertices) - 2 for p in low.data.polygons))
bpy.ops.object.select_all(action='DESELECT'); low.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_yup=True, use_selection=True, export_image_format='JPEG')
