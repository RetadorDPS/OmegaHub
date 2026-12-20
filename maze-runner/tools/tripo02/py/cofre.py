"""M13 · Cofre interactivo: separa la tapa del cofre de Tripo 02 (una sola malla) con un corte limpio.
   <python con bpy> tools/tripo02/py/cofre.py <entrada cofre.glb> <salida .glb> <altura de la junta>
Resultado: dos nodos, «Caja» y «Tapa». La tapa tiene su origen en la bisagra (borde trasero de la
junta); frente hacia +Z de glTF, como los cofres del juego. Las caras del corte llevan un material
oscuro («Interior»): al abrir se ve un hueco en sombra, no el relleno de la tapa."""
import sys, bpy, bmesh
from mathutils import Vector, Matrix
import math
SRC, OUT, H = sys.argv[-3], sys.argv[-2], float(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# frente de Tripo (+X) → frente del juego (+Z de glTF = −Y de Blender)
obj.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
# las costuras de UV duplican vértices: se cosen para que el corte cierre un contorno
bm = bmesh.new(); bm.from_mesh(obj.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(obj.data); bm.free()
inner = bpy.data.materials.new('Interior')
inner.use_nodes = True
bsdf = inner.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (0.035, 0.024, 0.016, 1)
bsdf.inputs['Roughness'].default_value = 1.0
obj.data.materials.append(inner)
IDX = len(obj.data.materials) - 1


def cortar(o, keep_below):
    bm = bmesh.new(); bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, H), plane_no=(0, 0, 1),
                                 clear_outer=keep_below, clear_inner=not keep_below)
    cut = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    filled = bmesh.ops.holes_fill(bm, edges=cut, sides=0)['faces']
    for f in filled:
        f.material_index = IDX
        f.normal_update()
        # el relleno mira hacia el hueco: arriba en la caja, abajo en la tapa
        if (f.normal.z < 0) == keep_below: f.normal_flip()
    bm.to_mesh(o.data); bm.free()
    return len(filled)


tapa = obj.copy(); tapa.data = obj.data.copy(); bpy.context.collection.objects.link(tapa)
obj.name = obj.data.name = 'Caja'
tapa.name = tapa.data.name = 'Tapa'
nc, nt = cortar(obj, True), cortar(tapa, False)
# bisagra: borde trasero (+Y de Blender = −Z de glTF) a la altura de la junta
ys = [v.co.y for v in tapa.data.vertices if abs(v.co.z - H) < 0.012]
hinge = Vector((0, max(ys), H))
for v in tapa.data.vertices: v.co -= hinge
tapa.location = hinge
print('BISAGRA', tuple(round(c, 4) for c in hinge), 'rellenos', nc, nt, 'caras', len(obj.data.polygons), len(tapa.data.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
