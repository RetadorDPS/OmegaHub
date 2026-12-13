"""Escultura del Lincespino. Blender 4.3.2, metros y +Z frontal en Three."""

import bpy, math, random
from math import sin, cos, pi, exp
from mathutils import Vector
from mathutils.noise import noise
from pathlib import Path

out = Path("art05")
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(137)
points = []
faces = []
pig = []


def loft(rings, c=None, axis="y", n=20):
    k = len(points)
    for i, (x, y, z, a, b) in enumerate(rings):
        for j in range(n):
            t = 2 * pi * j / n
            u = a * cos(t)
            v = b * sin(t)
            p = (x + u, y, z + v) if axis == "y" else (x + u, y + v, z)
            points.append((p[0], -p[2], p[1]))
            pig.append(c)
            if i:
                m = k + n * i + j
                r = k + n * i + (j + 1) % n
                faces.append((m - n, r - n, r, m))
    faces.extend((tuple(range(k + n - 1, k - 1, -1)), tuple(range(len(points) - n, len(points)))))


def mass(x, y, z, a, b, d, c=None, n=18, m=12):
    loft(
        [(x, y - b * cos(i * pi / m), z, a * sin(i * pi / m), d * sin(i * pi / m)) for i in range(1, m)],
        c,
        n=n,
    )


def build(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    points.clear()
    faces.clear()
    return obj


def mod(o, kind, **props):
    m = o.modifiers.new(kind, kind)
    for key, v in props.items():
        setattr(m, key, v)
    bpy.ops.object.modifier_apply(modifier=m.name)


def paint(o, fn):
    mesh = o.data
    col = mesh.color_attributes.new(name="Capa", type="FLOAT_COLOR", domain="POINT")
    for i, v in enumerate(mesh.vertices):
        x, z, y = v.co
        col.data[i].color = (*[min(1, max(0, t)) for t in fn(i, x, y, -z)], 1)
    mesh.color_attributes.active_color = col
    for p in mesh.polygons:
        p.use_smooth = True
    o.select_set(False)


# Grupa alta, vientre recogido, cruz y cuello inclinado.
loft(
    [
        (0, y, z, w, h)
        for z, y, w, h in [
            (-0.475, 0.54, 0.025, 0.048),
            (-0.425, 0.556, 0.124, 0.151),
            (-0.31, 0.57, 0.157, 0.186),
            (-0.18, 0.556, 0.129, 0.15),
            (-0.055, 0.518, 0.143, 0.174),
            (0.115, 0.499, 0.152, 0.196),
            (0.24, 0.506, 0.139, 0.211),
            (0.319, 0.529, 0.127, 0.175),
            (0.405, 0.585, 0.093, 0.132),
            (0.478, 0.638, 0.055, 0.092),
        ]
    ],
    axis="z",
    n=32,
)
loft(
    [
        (0.018, 0.561, -0.38, 0.054, 0.047),
        (0.028, 0.516, -0.463, 0.051, 0.056),
        (0.045, 0.425, -0.527, 0.053, 0.064),
        (0.05, 0.347, -0.556, 0.046, 0.057),
        (0.063, 0.316, -0.576, 0.03, 0.046),
        (0.066, 0.303, -0.594, 0.009, 0.018),
    ]
)
mass(0, 0.68, 0.432, 0.129, 0.136, 0.152)
mass(0, 0.619, 0.534, 0.081, 0.073, 0.076)
mass(0, 0.59, 0.56, 0.056, 0.038, 0.057)
loft([(0, 0.707, 0.507, 0.064, 0.043), (0, 0.676, 0.548, 0.046, 0.043), (0, 0.633, 0.598, 0.034, 0.023)])
for s in [-1, 1]:

    def leg(rows):
        loft([(s * x, y, z, w, d) for x, y, z, w, d in rows])

    leg(
        [
            (0.087, 0.659, 0.197, 0.022, 0.054),
            (0.1, 0.543, 0.231, 0.074, 0.105),
            (0.109, 0.427, 0.233, 0.061, 0.089),
            (0.117, 0.324, 0.202, 0.051, 0.059),
            (0.115, 0.279, 0.221, 0.044, 0.058),
            (0.115, 0.133, 0.252, 0.034, 0.041),
            (0.116, 0.083, 0.237, 0.036, 0.053),
            (0.117, 0.042, 0.257, 0.038, 0.054),
        ]
    )
    leg(
        [
            (0.076, 0.711, -0.285, 0.033, 0.052),
            (0.095, 0.609, -0.321, 0.082, 0.116),
            (0.114, 0.466, -0.304, 0.083, 0.139),
            (0.117, 0.344, -0.231, 0.068, 0.088),
            (0.126, 0.27, -0.319, 0.046, 0.073),
            (0.129, 0.191, -0.398, 0.039, 0.049),
            (0.125, 0.14, -0.38, 0.033, 0.047),
            (0.122, 0.047, -0.337, 0.039, 0.052),
        ]
    )
    for x, z in [(0.116, 0.273), (0.122, -0.319)]:
        mass(x * s, 0.051, z, 0.055, 0.048, 0.077)
        for j in range(4):
            mass(s * (x + (j - 1.5) * 0.026), 0.029, z + 0.052 - 0.011 * abs(j - 1.5), 0.019, 0.03, 0.047)
    # Patillas en abanico y almohadillas del bigote
    leg(
        [
            (0.132, 0.53, 0.415, 0.009, 0.014),
            (0.12, 0.582, 0.438, 0.037, 0.058),
            (0.091, 0.653, 0.475, 0.052, 0.085),
            (0.074, 0.704, 0.484, 0.038, 0.068),
        ]
    )
    mass(0.034 * s, 0.608, 0.586, 0.041, 0.039, 0.045)
    mass(0.065 * s, 0.707, 0.535, 0.044, 0.021, 0.036)
    leg(
        [
            (0.067, 0.732, 0.417, 0.068, 0.064),
            (0.094, 0.805, 0.413, 0.055, 0.041),
            (0.116, 0.867, 0.419, 0.03, 0.025),
            (0.124, 0.895, 0.431, 0.009, 0.01),
        ]
    )
o = build("Manto")
o.data.remesh_voxel_size = 0.006
bpy.ops.object.voxel_remesh()
mod(o, "SMOOTH", factor=0.83, iterations=9)


def mix(a, b, r):
    r = min(1, max(0, r))
    return a.lerp(b, r)


def fur(i, x, y, z):
    a = abs(x)
    v = Vector((x, y, z))
    n = noise(v * 43) + noise(v * 113) * 0.61
    p = Vector((0.38, 0.182, 0.067))
    p = mix(p, Vector((0.084, 0.055, 0.038)), (y - 0.51) * 2.65 + n * 0.33)
    p = mix(p, Vector((0.67, 0.497, 0.287)), (0.44 - y) * 3.1 + n * 0.39)
    dark = Vector((0.017, 0.012, 0.01))
    milk = Vector((0.89, 0.768, 0.565))
    if z < 0.355:
        bands = noise(Vector((a * 19, y * 29, z * 25)))
        p = mix(p, dark, (bands - 0.25) * 3.4)
        if z < -0.468:
            p = mix(p, dark, (0.419 - y) * 29)
        if y < 0.057:
            p *= 0.76 + 0.15 * n
    else:

        def stain(cx, cy, w, h, s=0):
            return exp(-(((a - cx) / w) ** 2) - ((y - cy - s * (a - cx)) / h) ** 2)

        p = mix(p, milk, (0.662 - y) * 17 + n * 0.46)
        if z > 0.526:
            p = mix(p, Vector((0.371, 0.17, 0.061)), stain(0, 0.659, 0.033, 0.053) * 1.46)
            p = mix(p, milk, stain(0.053, 0.696, 0.042, 0.011, 0.4) * 1.38)
            p = mix(
                p,
                dark,
                stain(0.054, 0.679, 0.035, 0.016, 0.32) * 1.84 + stain(0.034, 0.65, 0.008, 0.032, -0.6),
            )
            p = mix(p, dark, stain(0.045, 0.757, 0.007, 0.052, 0.55) + stain(0.013, 0.757, 0.005, 0.05))
        if a > 0.08 and z > 0.465:
            p = mix(
                p, dark, stain(0.131, 0.645, 0.05, 0.01, -0.61) + stain(0.126, 0.618, 0.035, 0.008, -0.87)
            )
        if y > 0.784:
            p = mix(p, dark, (y - 0.781) * 36)
            if z > 0.43:
                p = mix(p, Vector((0.39, 0.202, 0.144)), stain(0.104, 0.824, 0.027, 0.025) * 1.46)
            if z < 0.412:
                p = mix(p, milk, stain(0.1, 0.824, 0.026, 0.023) * 2)
    return p * (0.94 + 0.28 * n)


pig.clear()
for quality, goal in [("m", 12500), ("h", 33500)]:
    obj = o.copy()
    obj.data = o.data.copy()
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    mod(obj, "DECIMATE", ratio=goal / sum(len(p.vertices) - 2 for p in obj.data.polygons))
    paint(obj, fur)
    obj.name = quality
    obj.hide_set(True)
bpy.data.objects.remove(o, do_unlink=True)
black = (0.008, 0.005, 0.004)
cream = (0.75, 0.584, 0.397)
for s in [-1, 1]:
    # Fisura palpebral. Párpado exterior oblicuo y córnea retrasada.
    for i in range(4):
        k = len(points)
        for j in range(23):
            u = (j - 11) / 11
            x = 0.053 + u * 0.021
            y = 0.678 + 0.006 * u
            z = 0.57 - 0.01 * u - 0.007 * u * u
            for l in range(2):
                v = (i + l) / 2 - 1
                points.append((s * x, -z + 0.002 * v * v, y + 0.008 * v * (1 - u * u)))
                pig.append(black if abs(u) > 0.51 or abs(u) < 0.15 else (0.317, 0.175, 0.057))
            if j:
                a = k + j * 2
                faces.append((a - 2, a, a + 1, a - 1) if s == 1 else (a - 1, a + 1, a, a - 2))
    mass(s * 0.053 - 0.003, 0.681, 0.5725, 0.00135, 0.00125, 0.00095, (1, 0.97, 0.95), 8, 5)
    for sign in [-1, 1]:
        for j in range(19):
            u = (j - 9) / 9
            y = 0.678 + 0.006 * u + sign * (0.003 + 0.0084 * (1 - u * u))
            z = 0.563 - 0.01 * u - 0.003 * u * u
            mass(s * (0.053 + u * 0.021), y, z, 0.0037, 0.0024, 0.006, (0.041, 0.019, 0.012), 7, 5)
    for j in range(11):
        x = s * (0.124 + rng.uniform(-0.011, 0.011))
        loft(
            [
                (x, 0.878, 0.432, 0.004, 0.006),
                (x + s * 0.004, 0.9, 0.432, 0.002, 0.004),
                (x + s * rng.uniform(0, 0.02), 0.926 + rng.random() * 0.046, 0.415, 0.0003, 0.0003),
            ],
            black,
            n=5,
        )
    for j in range(13):
        x = rng.uniform(0.016, 0.052)
        y = 0.59 + rng.random() * 0.031
        mass(s * x, y, 0.624, 0.00095, 0.00095, 0.002, black, 6, 5)
        loft(
            [
                (s * x, y, 0.62, 0.00058, 0.00067),
                (s * 0.107, y + 0.012, 0.655, 0.00051, 0.00051),
                (s * (0.147 + rng.random() * 0.075), y + rng.uniform(-0.038, 0.017), 0.631, 0.00016, 0.00018),
            ],
            cream,
            n=4,
        )
    for j in range(118):
        x = rng.uniform(0.083, 0.136)
        y = rng.uniform(0.572, 0.654)
        loft(
            [
                (s * x, y, 0.491, 0.003, 0.008),
                (s * (x + 0.019), y - 0.034, 0.488, 0.003, 0.005),
                (
                    s * (x + 0.019 + rng.random() * 0.026),
                    y - 0.05 - rng.random() * 0.054,
                    0.452,
                    0.0001,
                    0.0002,
                ),
            ],
            rng.choice([cream, (0.49, 0.354, 0.218), (0.652, 0.487, 0.303)]),
            n=3,
        )
    mass(0.014 * s, 0.629, 0.63, 0.009, 0.004, 0.005, black)
loft(
    [
        (0, 0.609, 0.628, 0.004, 0.003),
        (0, 0.625, 0.628, 0.021, 0.009),
        (0, 0.639, 0.621, 0.029, 0.012),
        (0, 0.645, 0.615, 0.023, 0.009),
    ],
    (0.071, 0.023, 0.018),
)
loft([(0, 0.572, 0.592, 0.023, 0.011), (0, 0.574, 0.6, 0.046, 0.009), (0, 0.577, 0.595, 0.055, 0.006)], black)
detail = build("Mirada")
paint(detail, lambda i, *_: pig[i])
detail.select_set(True)
for name in ["m", "h"]:
    a = bpy.data.objects[name]
    a.hide_set(False)
    a.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / ("lince-" + name + ".glb")),
        use_selection=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
    )
    a.select_set(False)
    a.hide_set(True)
