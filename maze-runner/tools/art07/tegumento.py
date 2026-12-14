"""Escultura por campos locales y oclusión difusa en el albedo. Escala métrica, dos LOD."""

import bpy, os
from math import *
from mathutils import Vector
from mathutils.noise import noise
from mathutils.bvhtree import BVHTree
from pathlib import Path

src = Path(os.environ.get("A07", "/tmp/a07"))


def sat(x):
    return min(1, max(0, x))


def gauss(x, y):
    return exp(-x * x - y * y)


def sculpt(p, c, kind):
    x, z, y = p.x, -p.y, p.z
    u = abs(x)

    # Las funciones son continuas y comunes a ambas mitades y LOD. También mueven ojos y trufa.
    def patch(h, d, r, l):
        return gauss((y - h) / r, (z - d) / l)

    cloud = noise(Vector((x * 13, y * 11, z * 7))) + 0.37 * noise(Vector((x * 51, y * 48, z * 13)))
    if kind == "lobo":
        muzzle = patch(0.888, 1.103, 0.142, 0.118)
        # Comisura caída, testuz ancha, encuentro profundo de cuello y escápula.
        p.x *= (
            1
            - 0.146 * muzzle
            + 0.132 * patch(0.95, 0.767, 0.134, 0.138)
            + 0.135 * patch(0.623, 0.375, 0.235, 0.141)
            - 0.102 * patch(0.638, -0.15, 0.22, 0.139)
        )
        p.z += (
            0.038 * patch(0.992, 0.426, 0.11, 0.21)
            - 0.041 * patch(0.815, 0.916, 0.064, 0.073)
            - 0.15 * sat((y - 1.024) * 4.5) * (y - 1.024)
        )
        p.z -= 0.061 * sat((z - 0.47) * 2.1)
        p.y -= 0.036 * muzzle
        c *= 1 - 0.46 * patch(0.87, 0.341, 0.29, 0.45) - 0.40 * patch(0.24, 0.0, 0.52, 0.65)
        if z < 0.855:
            collar = sat((y - 0.67 + 0.059 * cloud) * 5) * sat((z + 0.64) * 4) * sat((0.85 - z) * 6)
            c = c.lerp(Vector((0.058, 0.056, 0.051)), collar * (0.57 + 0.27 * cloud))
        if z > 0.845:
            c *= 1 - 0.63 * patch(0.965, 0.997, 0.078, 0.062) - 0.32 * patch(0.908, 0.945, 0.025, 0.077)
        if z > 1.066 and y > 0.851:
            c = c.lerp(Vector((0.025, 0.018, 0.014)), sat((z - 1.066) * 22) * 0.69)
    if kind == "zorro":
        p.x *= (
            1
            + 0.135 * patch(0.836, 0.777, 0.107, 0.116)
            - 0.14 * patch(0.91, 0.935, 0.082, 0.08)
            - 0.098 * patch(0.7, 0.23, 0.22, 0.3)
        )
        p.z += 0.039 * patch(0.937, 0.856, 0.091, 0.069) + 0.019 * patch(0.7, -0.4, 0.167, 0.2)
        p.y -= 0.062 * patch(0.885, 1.067, 0.096, 0.088)
        c *= 1 - 0.57 * patch(0.912, 0.929, 0.021, 0.078) - 0.34 * patch(0.49, -0.13, 0.089, 0.37)
        if z < 0.7:
            c *= 0.93 + 0.18 * cloud
        if y > 1.038:
            c *= 0.49
    if kind == "oso":
        p.x *= 1 + 0.13 * patch(0.776, 0.55, 0.311, 0.46) + 0.091 * patch(0.9, 0.875, 0.161, 0.14)
        p.z += 0.068 * patch(1.13, 0.4, 0.165, 0.22) - 0.048 * patch(0.83, 1.14, 0.28, 0.24)
        c *= 1 - 0.53 * patch(0.95, 1, 0.047, 0.093) - 0.44 * patch(0.662, 0.584, 0.261, 0.23)
        if u > 0.08 and z < 0.73:
            c *= 1 + 0.32 * cloud
    if kind == "lince":
        p.x *= 1 + 0.096 * patch(0.625, 0.49, 0.073, 0.051) + 0.09 * patch(0.331, 0.22, 0.172, 0.165)
        p.y -= 0.018 * patch(0.604, 0.626, 0.063, 0.078)
        p.z += 0.023 * patch(0.73, -0.24, 0.125, 0.23)
        c *= 1 - 0.34 * patch(0.675, 0.53, 0.024, 0.047)
        if abs(z) < 0.375 and u > 0.095:
            # Rosetas abiertas en los flancos, nunca en los bigotes ni en el iris.
            v = noise(Vector((x * 5, y * 31, z * 27)))
            c *= 1 - 0.63 * sat((v - 0.14) * 3) * sat((0.61 - v) * 7)
    if kind == "jabali":
        p.x *= 1 + 0.155 * patch(0.61, 0.36, 0.25, 0.209) - 0.146 * patch(0.5, 1.117, 0.149, 0.181)
        p.z += 0.052 * patch(0.968, 0.282, 0.134, 0.35) - 0.051 * patch(0.56, 1.11, 0.224, 0.16)
        c *= 1 - 0.46 * patch(0.63, 0.67, 0.163, 0.126)
        if z > 0.86 and y < 0.6 and c.x > 0.5:
            c *= 0.56
        if z < 0.6 and y > 0.64:
            c = c.lerp(Vector((0.208, 0.131, 0.071)), 0.21 + 0.13 * cloud)
    if kind == "caiman":
        p.x *= 1 + 0.135 * patch(0.15, 1.34, 0.09, 0.13) - 0.127 * patch(0.17, 1.12, 0.121, 0.092)
        p.z += 0.031 * patch(0.336, 0.93, 0.068, 0.071) * sat(u * 17)
        if y > 0.12:
            c *= 0.93 + 0.34 * cloud + 0.14 * cos(z * 24 + 3 * sin(x * 18) + cloud * 3)
            if z > 0.77 and c.x > 0.39:
                c *= 0.61
        if z < 0.6 and y > 0.18:
            c *= 1 - 0.4 * sat(2 * cos(z * 14 + cloud))
    if kind == "nhal":
        # Inserción de las placas escapulares. Contraluz cálido en las zonas de carga.
        p.x *= 1 + 0.079 * patch(3.1, 1.2, 0.73, 1.11)
        c *= 1 - 0.32 * patch(2.62, 1.83, 0.56, 0.52)
        if y < 1.6:
            c.z *= 0.79
    if kind == "ossia":
        p.x *= 1 + 0.101 * patch(1.34, 1.6, 0.58, 0.77)
        c *= 0.95 + 0.14 * cos(16 * atan2(y - 2.34, z + 0.65) + 0.48 * cloud)
        if y < 1.58:
            c.y *= 0.82
    if kind == "urd":
        if u > 1.36:
            p.x *= 1 + 0.06 * patch(2.26, 0, 1.14, 3.8)
        if y > 2.56 and c.x > c.z * 1.6:
            c = c.lerp(Vector((0.048, 0.183, 0.156)), sat((cloud + 0.3) * 0.65))
    if kind == "veyra":
        p.z += 0.22 * sin(u * 1.8) * sat((u - 1.8) * 0.68)
        c *= 1 - 0.29 * sat((u - 1.67) * 0.52)
        if c.z > c.x:
            c.y *= 1 + 0.13 * cloud
    return c * max(0.63, 1 + 0.21 * cloud)


# Hemisferio coseno, corto alcance. Evitar autooclusión en el origen.
dirs = []
for j in range(16):
    t = j * 2.39996
    r = sqrt((j + 0.5) / 16)
    dirs.append(Vector((r * cos(t), r * sin(t), sqrt(1 - r * r))))
for key in ["lobo", "zorro", "oso", "lince", "jabali", "caiman"] + [
    id + "-" + q for id in ["nhal", "ossia", "urd", "veyra"] for q in ["h", "m"]
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src / (key + ".glb")))
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        m = o.data
        col = m.color_attributes.active_color
        if col.domain == "CORNER":
            flat = m.color_attributes.new(name="albedo", type="FLOAT_COLOR", domain="POINT")
            for k in m.loops:
                flat.data[k.vertex_index].color = col.data[k.index].color
            m.color_attributes.remove(col)
            col = m.color_attributes["albedo"]
            m.color_attributes.active_color = col
        assert col.domain == "POINT"
        for v, a in zip(m.vertices, col.data):
            c = sculpt(v.co, Vector(a.color[:3]), key.split("-")[0])
            a.color = (*c, 1)
        m.update()
        tree = BVHTree.FromPolygons(
            [v.co for v in m.vertices], [p.vertices[:] for p in m.polygons], all_triangles=True
        )
        reach = 0.48 if "-" in key else 0.082
        for v, a in zip(m.vertices, col.data):
            n = v.normal
            q = n.to_track_quat("Z", "Y")
            start = v.co + n * (0.016 * reach)
            occ = 0
            for d in dirs:
                dist = tree.ray_cast(start, q @ d, reach)[3]
                if dist is not None:
                    occ += 1 - dist / reach
            a.color = (*(Vector(a.color[:3]) * (1 - 0.5 * occ / len(dirs))), 1)
    bpy.ops.export_scene.gltf(
        filepath=str(src / (key + "-b.glb")), export_materials="NONE", export_vertex_color="ACTIVE"
    )
