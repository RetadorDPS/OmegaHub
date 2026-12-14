"""Blender 4.3. Cara, sobrecuello de viaje y peinado proyectado sobre la piel en reposo."""

import os, random
import bpy
from math import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path

out = Path(os.environ.get("A07", "/tmp/a07"))
src = Path(os.environ.get("MH_DIR", "/tmp/m3"))
base = []
polys = []
body = False
for row in open(src / "base.obj"):
    a = row.split()
    if not a:
        continue
    if a[0] == "v":
        base.append(Vector(tuple(map(float, a[1:4]))))
    if a[0] == "g":
        body = a[1] == "body"
    if a[0] == "f" and body:
        polys.append([int(q.split("/")[0]) - 1 for q in a[1:]])


def load(name, dy=0, dz=0):
    p = [v.copy() for v in base]
    f = src / (name + ".target")
    assert "CC0" in f.read_text()[:512]
    for row in open(f):
        if not row.strip() or row.startswith("#"):
            continue
        i, *delta = row.split()
        p[int(i)] += Vector(tuple(map(float, delta)))
    for v in p:
        v.y += dy
        v.z += dz
    return p


ref = load("caucasian-male-young")
old = load("caucasian-male-old", 0.376, 0.084)
east = load("asian-male-young", 1.186, 0.113)
rng = random.Random(703)
rand = rng.uniform


def clamp(x):
    return min(1, max(0, x))


def gauss(x, y):
    return exp(-x * x - y * y)


def create(name, vs, fs, cs, uv=None):
    m = bpy.data.meshes.new(name)
    m.from_pydata(vs, [], fs)
    m.update()
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    colors = m.color_attributes.new(name="albedo", type="FLOAT_COLOR", domain="POINT")
    for a, c in zip(colors.data, cs):
        a.color = (*c, 1)
    if uv:
        t = m.uv_layers.new()
        for l in m.loops:
            t.data[l.index].uv = uv[l.vertex_index]
    for f in m.polygons:
        f.use_smooth = True
    return o


def head():
    vs = []
    cs = []
    ids = {}
    surface = set(i for p in polys for i in p)
    for i, a in enumerate(ref):
        if i not in surface or a.y <= 6.33:
            continue
        x, y, z = a
        u = abs(x)
        keep = clamp(2 * gauss((u - 0.31) / 0.3, (y - 8.22) / 0.15))
        v = a.lerp(old[i].lerp(east[i], 0.42), 0.59 * (1 - keep) * clamp((y - 6.75) * 3))
        v.x *= 1 + 0.066 * gauss((u - 0.45) / 0.35, (y - 7.5) / 0.35)
        if z > 1:
            v.z += 0.082 * gauss(x / 0.117, (y - 7.95) / 0.24) - 0.035 * gauss(
                (u - 0.36) / 0.33, (y - 8.071) / 0.053
            )
            v.y -= 0.036 * gauss((u - 0.161) / 0.097, (y - 7.54) / 0.073)
        x, y, z = 0.108 * v.x, 0.106 * (v.y - 7.83), 0.105 * (v.z - 0.47) - 0.008
        ids[i] = len(vs)
        vs.append((x, -z, y))
        a = abs(x)
        c = Vector((0.435, 0.207, 0.122))
        if z > 0.038:
            c = c.lerp(Vector((0.376, 0.12, 0.07)), 0.74 * gauss((a - 0.045) / 0.027, (y - 0.011) / 0.021))
            c = c.lerp(Vector((0.30, 0.068, 0.05)), gauss(a / 0.023, (y + 0.032) / 0.007))
            c *= (
                1
                - 0.65 * gauss((a - 0.032) / 0.024, (y - 0.041) / 0.013)
                - 0.49 * gauss(a / 0.017, (y + 0.012) / 0.005)
            )
            c = c.lerp(
                Vector((0.066, 0.034, 0.023)), clamp((-0.047 + 1.12 * max(0, a - 0.022) - y) * 94) * 0.85
            )
        edge = 0.095 - 0.01 * sin(x * 75) - 0.115 * clamp((0.078 - z) / 0.078) - 0.098 * clamp(-z / 0.059)
        c = c.lerp(Vector((0.038, 0.017, 0.011)), clamp((y - edge) * 95))
        if z < 0.03 and y > -0.063:
            c = Vector((0.041, 0.023, 0.013))
        cs.append(c * rand(0.92, 1.05) * (0.45 + 0.55 * clamp((y + 0.12) * 15)))
    o = create("skin", vs, [tuple(ids[i] for i in p) for p in polys if all(i in ids for i in p)], cs)
    bpy.context.view_layer.objects.active = o
    g = o.vertex_groups.new(name="orbita")
    for v in o.data.vertices:
        x, z, y = v.co
        if z < -0.079 and (abs(y - 0.041) < 0.014 or abs(y + 0.033) < 0.008):
            g.add([v.index], 1, "REPLACE")
    m = o.modifiers.new("movil", "DECIMATE")
    m.vertex_group = g.name
    m.vertex_group_factor = 2.8
    m.ratio = 0.32
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    low = o.copy()
    low.data = o.data.copy()
    low.name = "Nuca"
    bpy.context.collection.objects.link(low)
    bpy.context.view_layer.objects.active = low
    dec = low.modifiers.new("escorzo", "DECIMATE")
    dec.ratio = 840 / len(low.data.polygons)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    return o


def groom(role, o):
    m = o.data
    bvh = BVHTree.FromPolygons([v.co for v in m.vertices], [p.vertices[:] for p in m.polygons])
    vs = []
    fs = []
    uv = []
    cs = []

    def card(path, n, col):
        j = len(vs)
        for k in range(n + 1):
            t = k / n
            for sign in (-1, 1):
                a, light = path(t, sign)
                vs.append(a)
                uv.append(((sign + 1) * 0.5, 1 - t))
                cs.append(col * light)
            if k:
                p = j + 2 * k
                fs.append((p - 2, p - 1, p + 1, p))

    if role == "viajero":
        # Curvas desde la raya a la nuca: proyectar las raíces y elevar sólo las puntas.
        for layer, num in enumerate([32, 22, 17]):
            for i in range(num):
                angle = (i + rand(-0.14, 0.14) + layer * 0.36) * tau / num
                end = (
                    1.21
                    + 1.61 * (1 - cos(angle)) * 0.5
                    + 0.32 * sin(angle) ** 2
                    + rand(-0.1, 0.17)
                    - 0.18 * layer
                )
                spread = rand(0.9, 1.31) * tau / num

                def wave(t, s):
                    b = (
                        angle
                        + 1.08 * (1 - t) ** 2
                        - 0.46 * sin(pi * t)
                        + 0.18 * t
                        + spread * s * (0.84 - 0.32 * t)
                    )
                    h = 0.08 + t * (end - 0.08)
                    d = Vector((sin(h) * sin(b), -sin(h) * cos(b), cos(h))).normalized()
                    p = Vector((0.005 * (1 - t), 0.014, 0.042))
                    v = bvh.ray_cast(p + d * 0.28, -d)[0]
                    if v is None:
                        v = p + d * 0.095
                    return (
                        v
                        + d
                        * (0.004 + layer * 0.006 + sin(pi * t) * (0.013 + 0.012 * cos(angle)) + 0.007 * t**5),
                        0.66 + sin(t * pi) * 0.43,
                    )

                card(wave, 8, Vector((0.065, 0.039, 0.025)) * rand(0.53, 1.45))
    # Implantación en abanico desde la patilla y el mentón siguiendo la mandíbula.
    age = role == "silas"
    col = Vector((0.34, 0.265, 0.181) if age else (0.064, 0.031, 0.016))
    for side in (-1, 1):
        for i in range(24):
            b = (i + 0.13) * 1.44 / 24
            y0 = -0.044 + 0.066 * clamp((b - 0.31) / 1.07) + rand(-0.004, 0.003)
            # Una masa continua más larga en el centro y recortada hacia las sienes.
            line = -0.074 + 0.059 * (b / 1.44) ** 2
            fringe = (0.033 if age else 0.016 if role == "brann" else 0.003) * exp(-2 * b * b)
            length = max(0.018, y0 - line + fringe + rand(-0.003, 0.003))

            def lock(t, s):
                a = side * (b + s * (0.167 - 0.028 * t)) * (1 - 0.105 * t * t) + 0.021 * sin(5 * t + i * 0.35)
                d = Vector((sin(a), -cos(a), 0))
                y = y0 - length * t
                v = bvh.ray_cast(Vector((0, 0, max(y, -0.065))) + d * 0.23, -d)[0]
                if v is None:
                    v = d * 0.064
                v.z = y
                v.x *= 1 - 0.18 * clamp((-y - 0.065) / 0.036)
                return v + d * (0.0018 + 0.006 * sin(t * 2) + 0.001 * cos(i)), 0.62 + 0.48 * t

            card(lock, 4, col * rand(0.79, 1.26))
        for i in range(8):
            x = 0.002 + i * 0.003

            def lip(t, s):
                a = side * (x + 0.009 * t + 0.006 * s)
                y = -0.014 - 0.007 * i / 7 - (0.018 if role != "viajero" else 0.013) * t
                v = bvh.ray_cast(Vector((a, -0.25, y)), Vector((0, 1, 0)))[0]
                return v + Vector((0, -0.002 - 0.006 * sin(2 * t), 0)), 0.73 + 0.3 * t

            card(lip, 3, col * rand(0.68, 1.32))
    create("locks", vs, fs, cs, uv)


def mantle():
    vs = []
    cs = []
    fs = []
    uv = []
    n = 32
    teal = Vector((0.84, 0.9, 0.82))
    brass = Vector((0.92, 0.9, 0.86))
    for j, (rx, rz, y, c) in enumerate(
        [
            (0.066, 0.078, 0.075, 0.45),
            (0.089, 0.092, 0.084, 0.89),
            (0.094, 0.095, 0.073, 0.81),
            (0.103, 0.111, 0.048, 0.5),
            (0.125, 0.122, 0.046, 1),
            (0.141, 0.137, 0.025, 0.59),
            (0.146, 0.139, 0.016, 0.32),
            (0.16, 0.149, 0.019, 0.92),
            (0.192, 0.156, 0.002, 0.65),
            (0.232, 0.164, -0.021, 0.98),
            (0.246, 0.166, -0.045, 0.64),
            (0.247, 0.166, -0.05, 2),
            (0.248, 0.166, -0.057, 0.51),
            (0.247, 0.167, -0.067, 2),
            (0.244, 0.167, -0.072, 0.45),
        ]
    ):
        for i in range(n):
            a = tau * i / n
            dr = 0.006 * sin(7 * a + j * 0.24) + 0.003 * sin(13 * a)
            depth = (0.044 * cos(a) ** 6 + 0.065 * max(0, -cos(a + 0.32)) ** 5 + 0.012 * sin(3 * a + 0.9)) * (
                j / 14
            ) ** 1.37
            vs.append(
                (
                    (rx + dr) * sin(a),
                    0.018 - (rz + dr + 0.006) * cos(a),
                    y
                    - depth
                    + dr
                    + 0.042 * clamp((j - 1) / 0.9 / 7)
                    + 0.052 * sin(a) ** 2 * clamp(j / 6)
                    - 0.012,
                )
            )
            uv.append((abs(i - n / 2) / n * 2, 1 - j / 14))
            cs.append((brass if c == 2 else teal * c) * (0.91 + 0.14 * sin(7 * a + j * 0.24)))
            if j:
                p = (j - 1) * n + i
                q = (j - 1) * n + (i + 1) % n
                fs.append((p, p + n, q + n, q))
    create("Manto", vs, fs, cs, uv)


for role in ["viajero", "brann", "silas"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if role == "viajero":
        obj = head()
        mantle()
    else:
        bpy.ops.import_scene.gltf(filepath=str(out / (role + ".glb")))
        bpy.data.objects.remove(bpy.data.objects["locks"], do_unlink=True)
        obj = bpy.data.objects["skin"]
    groom(role, obj)
    bpy.ops.export_scene.gltf(
        filepath=str(out / (role + "07.glb")), export_materials="NONE", export_vertex_color="ACTIVE"
    )
