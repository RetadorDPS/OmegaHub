"""blender -b -t 3 -P tools/art04/art.py -- face | helm | harness | sword | beast | tide"""

import bpy, bmesh, sys, math, random, os, json
from math import pi, cos, sin, exp, sqrt, atan2
from mathutils import Vector as V, Matrix
from collections import defaultdict
from pathlib import Path

root = Path(__file__).parent
kind = sys.argv[sys.argv.index("--") + 1]
R = random.uniform
rng = random.random
tau = pi * 2


def clamp(v):
    return max(0, min(1, v))


def shade(c, k):
    return [min(1, max(0, a * k)) for a in c]


def mix(a, b, t):
    return [x * (1 - t) + y * t for x, y in zip(a, b)]


def color(hex):
    return tuple(((int(hex[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in [0, 2, 4])


def emit(name, p, f, col, uv=None):
    d = bins[name]
    n = len(d[0])
    d[0].extend(p)
    d[1].extend([tuple(n + i for i in face) for face in f])
    d[2].extend(col if isinstance(col[0], (list, tuple)) else [col] * len(p))
    d[3].extend(uv if uv else [(a * 3 + b * 2, c * 4 + b * 2) for a, b, c in p])


def grid(name, rows, cols, fn, c, loop=True, caps=False, tile=(1, 1)):
    p = []
    f = []
    colors = []
    uv = []
    for j in range(rows):
        t = j / (rows - 1)
        for i in range(cols):
            u = i / (cols if loop else cols - 1)
            p.append(fn(tau * u, t, j))
            colors.append(c(u, t, j) if callable(c) else c)
            uv.append((u * tile[0], t * tile[1]))
            if j and (i or loop):
                k = i + j * cols
                h = k - 1 if i else k + cols - 1
                f.append((h - cols, k - cols, k, h))
    if caps:
        f.extend([tuple(reversed(range(cols))), tuple(range((rows - 1) * cols, rows * cols))])
    emit(name, p, f, colors, uv)


def loft(name, sections, c, n=20, twist=None, tiles=(1, 1), caps=True):
    # centro, radio lateral y profundidad de cada corte horizontal
    def ring(a, t, j):
        x, y, z, w, d = sections[j]
        p = (x + sin(a) * w, y, z + cos(a) * d)
        return twist(a, t, j, p) if twist else p

    grid(name, len(sections), n, ring, c, True, caps, tiles)


def spine(name, path, radii, c, n=9, axis=(1, 0, 0), flat=1, caps=True):
    ps = [V(q) for q in path]
    axes = []
    for j, q in enumerate(ps):
        t = (ps[min(j + 1, len(ps) - 1)] - ps[max(0, j - 1)]).normalized()
        v = t.cross(V(axis))
        if v.length < 0.0001:
            v = t.orthogonal()
        v.normalize()
        u = v.cross(t).normalized()
        if axes and u.dot(axes[-1][0]) < 0:
            u = -u
            v = -v
        axes.append((u, v))

    def sample(a, t, j):
        r = radii[j] if type(radii) == list else radii
        u, v = axes[j]
        x, y = r if isinstance(r, tuple) else (r, r * flat)
        return tuple(ps[j] + u * (x * cos(a)) + v * (y * sin(a)))

    grid(name, len(ps), n, sample, c, True, caps)


def oval(name, p, r, c, n=12, h=8):
    x, y, z = p
    a, b, d = r
    loft(
        name,
        [
            (x, y + b * sin(t), z, a * cos(t), d * cos(t))
            for t in [(i / (h - 1) - 0.5) * 3.11 for i in range(h)]
        ],
        c,
        n,
    )


def bake():
    for name, (p, f, col, uv) in bins.items():
        m = bpy.data.meshes.new(name)
        m.from_pydata([(x, -z, y) for x, y, z in p], [], f)
        m.update()
        layer = m.color_attributes.new(name="COLOR_0", type="BYTE_COLOR", domain="POINT")
        for a, b in zip(layer.data, col):
            a.color = (*b, 1)
        uvmap = m.uv_layers.new()
        for a, l in zip(uvmap.data, m.loops):
            a.uv = uv[l.vertex_index]
        ob = bpy.data.objects.new(name, m)
        bpy.context.collection.objects.link(ob)
        bm = bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(m)
        bm.free()
        if name == "body__scales":
            bpy.context.view_layer.objects.active = ob
            ob.data.remesh_voxel_size = 0.021
            bpy.ops.object.voxel_remesh()
            smooth = ob.modifiers.new("Tensión", "SMOOTH")
            smooth.factor = 0.81
            smooth.iterations = 6
            bpy.ops.object.modifier_apply(modifier=smooth.name)
            dec = ob.modifiers.new("Retícula", "DECIMATE")
            dec.ratio = 0.137 if low else 0.342
            bpy.ops.object.modifier_apply(modifier=dec.name)
            m = ob.data
            col = m.color_attributes.get("COLOR_0") or m.color_attributes.new(
                name="COLOR_0", type="BYTE_COLOR", domain="POINT"
            )
            for i, vertex in enumerate(m.vertices):
                x, z, y = vertex.co
                z = -z
                # Jaspeado dorsal e iluminación ocluida entre las extremidades
                pores = 0.85 + 0.14 * sin(y * 76 + sin(37 * z) * 3 + sin(x * 42)) + 0.07 * sin(55 * z)
                stripes = 0.5 + 0.5 * sin(z * 22 + 5 * sin(6 * y) + x * 13)
                h = clamp((y - 0.62) * 2.5)
                tint = mix(color("bb9466"), color("195554"), clamp(0.27 + h * 0.5 + stripes * 0.47))
                if z > 0.75:
                    tint = mix(tint, color("39706a"), 0.38)
                col.data[i].color = (*shade(tint, pores * (0.54 + 0.46 * clamp(abs(x) * 4 + 0.46 * h))), 1)
            uv = m.uv_layers.new()
            for l in m.loops:
                x, z, y = m.vertices[l.vertex_index].co
                uv.data[l.index].uv = (z * 0.74 + x * 0.44, y * 0.74 - x * 0.54)
        for face in m.polygons:
            face.use_smooth = True
        if name == "skin" and not low:
            mod = ob.modifiers.new("Poros", "SUBSURF")
            mod.levels = 1
        if not low and (name.endswith("__steel") or name.endswith("__gold")):
            mod = ob.modifiers.new("Bisel", "BEVEL")
            mod.width = 0.0018
            mod.segments = 1 if low else 2
            mod.angle_limit = 0.78
            w = ob.modifiers.new("Normal", "WEIGHTED_NORMAL")
            w.keep_sharp = True


def run():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(3024)
    bins.clear()
    exec((root / (("face" if kind=="dama" else kind) + ".py")).read_text(), globals())
    bake()
    path = Path.cwd() / "art04" / (kind + ("-m" if low else "") + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_materials="NONE",
        export_format="GLB",
        export_apply=True,
        export_vertex_color="ACTIVE",
    )


bins = defaultdict(lambda: [[], [], [], []])
for low in (False, True):
    run()
