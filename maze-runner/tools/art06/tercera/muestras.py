"""Fotografiar en Cycles las mallas del torno. Solo para los sprites de recogida."""

from mathutils import Vector
from pathlib import Path
import bpy, sys

D = Path(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(D / "torno.glb"))
s = bpy.context.scene
objects = list(s.objects)
s.render.engine = "CYCLES"
s.cycles.samples = 6
s.cycles.max_bounces = 2
s.cycles.use_denoising = False
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = 480
s.render.resolution_percentage = 100
s.world = bpy.data.worlds.new("Cielo")
s.world.color = (0.476, 0.509, 0.585)
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
bpy.ops.object.camera_add()
cam = s.camera = bpy.context.object
cam.data.type = "ORTHO"
for pos, power, tint, r in [
    ((-1, -2, 2), 84, (1, 0.84, 0.59), 1.6),
    ((1, 0.74, 1), 66, (0.69, 0.815, 1), 0.76),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.color = tint
    lamp.data.shape = "DISK"
    lamp.data.size = r
    lamp.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
for name, scale, h in [("food", 1.14, 0.36), ("medkit", 1.43, 0.443), ("battery", 0.924, 0.385)]:
    for obj in objects:
        obj.hide_render = obj.name != name
    o = s.objects[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n, L = mat.node_tree.nodes, mat.node_tree.links
    bs = n.get("Principled BSDF")
    pigment = n.new("ShaderNodeVertexColor")
    pigment.layer_name = o.data.color_attributes.active_color.name
    mix = n.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 0.65
    image = n.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(Path.cwd() / "textures/curtido06.webp"))
    L.new(pigment.outputs[0], mix.inputs[1])
    L.new(image.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], bs.inputs["Base Color"])
    bs.inputs["Metallic"].default_value = 0.67 if name == "battery" else 0.04
    bs.inputs["Roughness"].default_value = 0.36 if name == "battery" else 0.56
    o.data.materials.clear()
    o.data.materials.append(mat)
    target = Vector((-0.093 if name == "medkit" else 0, 0, h))
    cam.location = target + Vector((0.79, -2.16, 0.838))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = scale
    s.render.filepath = str(D / (name + ".png"))
    bpy.ops.render.render(write_still=True)
