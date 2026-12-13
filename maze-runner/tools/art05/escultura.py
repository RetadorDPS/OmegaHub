"""Taller de mallas por secciones. Blender 4.3.2, metros y +Z frontal en Three."""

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
