"""Escenografía de Los Primeros. Coordenadas en metros, Z hacia el cliente."""

import bpy, sys, random
from math import sin, cos, pi, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path

out = Path(sys.argv[sys.argv.index("--") + 1])
rng = random.Random(741)
rand = rng.uniform
oak, cedar, iron, brass, linen, brick, ink, teal = (
    0x875332,
    0x513022,
    0x434044,
    0xE6A24A,
    0xE5CC8D,
    0x984737,
    0x221B1D,
    0x3C8783,
)


def tone(c, k=1):
    return tuple(((c >> s & 255) / 255) ** 2.2 * k for s in (16, 8, 0))


def skin(rows, c, closed=True):
    base = len(v)
    n = len(rows[0])
    for ring in rows:
        v.extend((x, -z, y) for x, y, z in ring)
    if closed:
        faces.append(tuple(range(base + n - 1, base - 1, -1)))
        col.append(c)
        end = base + n * (len(rows) - 1)
        faces.append(tuple(range(end, end + n)))
        col.append(c)
    for j in range(len(rows) - 1):
        for i in range(n):
            a = base + j * n + i
            b = base + j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            col.append(c)


def plank(x, y, z, w, h, d, c, rot=0, b=0.014):
    b = min(b, h * 0.33, w * 0.16, d * 0.16)
    rows = []
    for t, pad in (
        [(-h / 2, b), (-h / 2 + b, 0), (h / 2 - b, 0), (h / 2, b)] if b else [(-h / 2, 0), (h / 2, 0)]
    ):
        rows.append(
            [
                (x + a * cos(rot) - t * sin(rot), y + a * sin(rot) + t * cos(rot), z + k)
                for i, j in [(-1, 1), (1, 1), (1, -1), (-1, -1)]
                for a, k in [(i * (w / 2 - pad), j * (d / 2 - pad))]
            ]
        )
    skin(rows, c)


def line(a, b, r, c, depth=0.03):
    x, y, z = a
    X, Y, Z = b
    from math import atan2, hypot

    plank((x + X) / 2, (y + Y) / 2, (z + Z) / 2, hypot(X - x, Y - y), r, depth, c, atan2(Y - y, X - x), 0)


def turn(x, y, z, profile, c, n=10):
    skin(
        [
            [(x + r * cos(a * 2 * pi / n), y + h, z - r * sin(a * 2 * pi / n)) for a in range(n)]
            for h, r in profile
        ],
        c,
    )


def coin(x, y, z, r, c, n=16, d=0.025):
    skin(
        [
            [(x + r * cos(a * 2 * pi / n), y + r * sin(a * 2 * pi / n), z + t) for a in range(n)]
            for t in (0, d)
        ],
        c,
    )


def urn(x, y, z, r, c):
    turn(
        x,
        y,
        z,
        [
            (t * r, w * r)
            for t, w in [
                (0, 0.64),
                (0.24, 0.91),
                (1.2, 1),
                (1.65, 0.42),
                (2, 0.4),
                (2.08, 0.51),
                (2.25, 0.51),
            ]
        ],
        c,
    )
    turn(x, y, z, [(0.77 * r, 1.005 * r), (0.91 * r, 1.01 * r)], brass)
    turn(x, y, z, [(2.24 * r, 0.33 * r), (2.47 * r, 0.39 * r)], oak, 7)


def lantern(x, y):
    z = 0.78
    turn(x, y, z, [(0, 0.15), (0.07, 0.14), (0.09, 0.10), (0.32, 0.10), (0.34, 0.14), (0.46, 0.036)], iron, 8)
    turn(x, y, z, [(0.09, 0.116), (0.31, 0.116)], 0xFFE399, 8)
    for i in [-1, 1]:
        plank(x + i * 0.078, y + 0.2, z + 0.085, 0.015, 0.25, 0.02, cedar, b=0)
    lamps.append((Vector((x, -z - 0.06, y + 0.22)), 0.65))


def cask(x, z, s=1):
    def r(t):
        return (0.19 + 0.047 * sin(pi * t / 0.64)) * s

    turn(x, 0.04, z, [(h * s, r(h)) for h in [0, 0.16, 0.32, 0.48, 0.64]], oak, 12)
    for y in (0.075, 0.45, 0.56):
        turn(x, 0.04, z, [(t * s, r(t) + 0.008) for t in [y, y + 0.042]], iron, 12)


def hall():
    for side in (-1, 1):
        x = side * 2.24
        plank(x, 1.36, 0.588, 0.21, 2.7, 0.32, cedar)
        for y in [0.21, 2.32, 2.42]:
            plank(x, y, 0.59, 0.24, 0.055, 0.34, brass)
        line((x, 1.89, 0.59), (x - side * 0.66, 2.56, 0.59), 0.155, oak, 0.195)
    plank(0, 2.57, 0.57, 4.76, 0.18, 0.27, cedar)
    for i in range(-10, 11):
        plank(
            i * 0.205, 1.29, 0.447, 0.201, 2.49, 0.064, rng.choice([0x643A28, 0x573827, 0x452A24, 0x553027])
        )


def counter():
    plank(0, 0.88, 0.71, 4.23, 0.113, 0.56, oak)
    plank(0, 0.789, 0.932, 4.05, 0.05, 0.058, brass)
    for i in range(-2, 3):
        plank(i * 0.95, 0.45, 0.85, 0.132, 0.81, 0.18, cedar)
        if i != 2:
            x = i * 0.95 + 0.475
            for j in range(3):
                y = 0.19 + j * 0.23
                plank(x, y, 0.728, 0.8, 0.216, 0.32, oak if j != 1 else cedar)
                plank(x, y, 0.905, 0.14, 0.075, 0.025, iron, b=0)
                coin(x, y, 0.922, 0.027, brass, 7)
    for side in (-1, 1):
        lantern(side * 1.773, 0.94)
        for y in [1.46, 1.94]:
            plank(side * 1.53, y, 0.651, 1.124, 0.069, 0.336, oak)
            for k in (-1, 1):
                plank(side * 1.53 + 0.404 * k, y - 0.10, 0.57, 0.047, 0.142, 0.16, iron)


def chart(x, y, w, h):
    plank(x, y, 0.56, w, h, 0.04, linen, 0.016)
    for j in (-1, 1):
        plank(x, y + j * h / 2, 0.586, w + 0.09, 0.052, 0.054, oak, 0.016)
    for j in range(3):
        pts = [
            (
                x + w * (i * 0.054 - 0.44),
                y + h * (0.12 * sin(0.56 * i + j) + 0.21 * (j - 1) + 0.031 * sin(i * 1.48)),
                0.593,
            )
            for i in range(17)
        ]
        for a, b in zip(pts, pts[1:]):
            line(a, b, 0.017, brick if j == 1 else 0xA68258, 0.01)
        for a in pts[2::6]:
            coin(*a, 0.028, brick, 7)
    coin(x + 0.25 * w, y + 0.22 * h, 0.608, 0.14, cedar)
    coin(x + 0.25 * w, y + 0.22 * h, 0.629, 0.114, linen)
    for i in range(4):
        plank(x + 0.25 * w, y + 0.22 * h, 0.659, 0.32, 0.014, 0.015, ink, i * pi / 4, 0)


def shield(x, y, r, c):
    skin(
        [
            [(x + r * k * sin(i * pi / 12), y + r * k * cos(i * pi / 12), z) for i in range(24)]
            for k, z in [(1, 0.58), (1, 0.64), (0.87, 0.675), (0.27, 0.766)]
        ],
        c,
    )
    for k, z, t in [(1, 0.65, 0.031), (0.87, 0.687, 0.021), (0.285, 0.775, 0.021)]:
        pts = [(x + r * k * sin(i * pi / 12), y + r * k * cos(i * pi / 12), z) for i in range(25)]
        for a, b in zip(pts, pts[1:]):
            line(a, b, t, brass)
    coin(x, y, 0.78, r * 0.219, brass, 10, 0.045)
    for j in range(12):
        coin(x + 0.929 * r * sin(j * pi / 6), y + 0.929 * r * cos(j * pi / 6), 0.674, 0.015, linen, 6, 0.01)


def forge():
    for s in [-1, 1]:
        plank(1.48 * s, 0.79, 0.702, 1.252, 0.145, 0.55, cedar)
        cask(1.74 * s, 0.71)
        lantern(1.8 * s, 0.865)
        for j in range(4):
            x = s * (0.99 + 0.19 * j)
            plank(x, 1.65, 0.57, 0.048, 0.73, 0.067, oak, 0.07 * s)
            plank(x, 2, 0.61, 0.143, 0.117 + 0.025 * j, 0.145, iron)
        plank(1.35 * s, 1.75, 0.641, 0.887, 0.075, 0.043, brass)
    plank(0, 1.34, 0.545, 1.66, 2.39, 0.12, ink)
    for j in range(7):
        for s in (-1, 1):
            plank(
                s * 0.777,
                0.155 + 0.216 * j,
                0.74,
                0.34,
                0.207,
                0.45,
                rng.choice([0x684338, 0x924637, 0x69322B]),
                rand(-0.03, 0.03),
            )
    for j in range(11):
        a = (j - 5) * pi / 11
        plank(
            0.76 * sin(a), 1.506 + 0.746 * cos(a), 0.74, 0.202, 0.317, 0.45, brick if j % 2 else 0x7D4636, -a
        )
    plank(0, 0.58, 0.72, 1.31, 0.48, 0.517, cedar)
    for j in range(44):
        x = rand(-0.545, 0.545)
        plank(
            x,
            rand(0.82, 0.92),
            rand(0.685, 0.92),
            0.119,
            0.09,
            0.099,
            rng.choice([0xFF6723, 0xFCAC36, 0x942912, ink]),
            rand(-0.55, 0.55),
            0.024,
        )
    # Dos bandas de convección sobre el lecho de brasas. Los radios siguen
    # la misma corriente, pero los extremos se separan por la turbulencia.
    for j in range(9):
        x = rand(-0.51, 0.51)
        height = rand(0.28, 0.565)
        pigment = rng.choice([0xFFC256, 0xFF8421])
        skins = []
        for t, r in [(0, 0.084), (0.23, 0.071), (0.5, 0.046), (0.73, 0.022), (1, 0.002)]:
            dx = 0.034 * sin(t * 7 + j) * t + 0.057 * t * t
            skins.append(
                [
                    (
                        x + dx + r * cos(i * pi / 3),
                        0.86 + t * height,
                        0.78 + 0.026 * cos(j) - 0.64 * r * sin(i * pi / 3),
                    )
                    for i in range(6)
                ]
            )
        skin(skins, pigment)
    lamps.append((Vector((0, -0.8, 1.04)), 2.3))
    for j in range(5):
        plank(0, 1.3 + j * 0.149, 0.658, 1.13, 0.027, 0.039, iron)
    for i in range(4):
        plank(1.23, 0.9 + 0.069 * i, 0.77, 0.39, 0.066, 0.132, 0x897878, 0.019 * i)


def hearth_detail():
    # Frente de piedra refractaria con cenicero remachado y parrilla negra.
    for k in range(2):
        for j in range(5):
            plank(
                (j - 2) * 0.24,
                0.453 + 0.146 * k,
                0.975,
                0.234,
                0.144,
                0.04,
                0x58372D if (j + k) % 2 else 0x6C4230,
                b=0.008,
            )
    plank(0, 0.728, 0.956, 1.21, 0.112, 0.077, 0x31272A)
    for i in range(-5, 6):
        coin(0.108 * i, 0.728, 0.993, 0.014, 0x91694C, 6, 0.006)
        plank(0.107 * i, 0.94, 0.956, 0.022, 0.256 + 0.045 * cos(i), 0.03, 0x26171B, 0.025 * i, b=0)
    plank(0, 0.931, 0.958, 1.2, 0.032, 0.038, 0x23151A, b=0)


def stock():
    for s in (-1, 1):
        cask(s * 1.71, 0.73)
        for i in range(3):
            y = 1 + i * 0.509
            plank(s * 1.43, y, 0.677, 1.329, 0.087, 0.48, cedar)
            for j in range(3):
                x = s * (0.964 + 0.458 * j)
                if i == 2 and j == 2:
                    lantern(x, y + 0.045)
                    continue
                plank(x, y + 0.248, 0.678, 0.416, 0.397, 0.38, oak)
                for k in (-1, 1):
                    plank(x + 0.113 * k, y + 0.245, 0.87, 0.036, 0.406, 0.022, iron, b=0)
                plank(x, y + 0.249, 0.887, 0.147, 0.089, 0.02, linen, b=0)
    for i in range(-1, 2):
        cask(i * 0.476, 0.72)
    shield(0, 1.622, 0.584, teal)


def room(role):
    hall()
    if role == "brann":
        forge()
        return
    if role == "lonja":
        stock()
        return
    counter()
    if role == "mara":
        for j in range(3):
            y = 1.147 + 0.44 * j
            plank(0, y, 0.628, 1.736, 0.07, 0.29, cedar)
            for k in range(-4, 5):
                urn(
                    k * 0.19,
                    y + 0.038,
                    0.65,
                    rand(0.047, 0.088),
                    rng.choice([teal, 0xAA5432, 0x849351, linen]),
                )
        for s in (-1, 1):
            for j in range(2):
                for k in range(4):
                    x = (1.143 + k * 0.256) * s
                    if s == 1:
                        urn(
                            x,
                            1.498 + 0.48 * j,
                            0.67,
                            rand(0.077, 0.117),
                            rng.choice([0x518589, 0x9D8B6A, 0x768C62]),
                        )
                    else:
                        for i in range(3):
                            plank(
                                x,
                                1.556 + 0.48 * j + i * 0.105,
                                0.643,
                                0.228,
                                0.103,
                                0.293,
                                linen if i % 2 else teal,
                                0.037,
                                0.036,
                            )
        for i in range(3):
            urn(0.475 + i * 0.254, 0.94, 0.785, 0.118, teal if i == 1 else brick)
        turn(
            -0.44,
            0.94,
            0.75,
            [(0, 0.11), (0.044, 0.094), (0.18, 0.193), (0.194, 0.155), (0.102, 0.102)],
            0xB6AEA1,
            16,
        )
        plank(-0.54, 1.165, 0.754, 0.067, 0.31, 0.071, oak, 0.67)
    elif role == "teo":
        chart(0, 1.732, 1.799, 1.19)
        for i in range(6):
            plank(-0.71, 0.96 + 0.038 * i, 0.767, 0.753, 0.032, 0.37, linen if i % 2 else oak, 0.008 * i)
        urn(0.482, 0.94, 0.708, 0.07, ink)
        for i in range(3):
            plank(0.5 + i * 0.055, 1.284, 0.7, 0.021, 0.365, 0.023, linen, -i * 0.25)
    else:
        shield(0, 1.734, 0.647, 0x24656A)
        for s in (-1, 1):
            shield(s * 1.455, 1.712, 0.197, brick)
            for j in range(4):
                plank(
                    0.984 * s,
                    1.0 + 0.087 * j,
                    0.749,
                    0.438,
                    0.08,
                    0.32,
                    cedar if j % 2 else 0xB29264,
                    0.04 * j,
                )
    for s in (-1, 1):
        for j in range(2):
            for i in range(6):
                if role == "silas" and not j:
                    continue
                x = s * (1.118 + i * 0.156)
                c = rng.choice([brick, teal, cedar, 0xAB7247])
                h = rand(0.236, 0.398)
                y = 1.497 + j * 0.48
                plank(x, y + h / 2, 0.656, 0.137, h, 0.238, c)
                plank(x, y + 0.07, 0.781, 0.124, 0.021, 0.018, brass, b=0)


def sidewall():
    hall()
    for s in (-1, 1):
        x = 1.36 * s
        for i in range(5):
            plank(x + i * 0.052 * s, 1.56, 0.538, 0.034, 1.567 - i * 0.08, 0.043, brass if i % 2 else ink)
        plank(x + 0.1 * s, 1.108, 0.571, 0.467, 0.116, 0.122, oak)
        cask(x, 0.717)
    plank(0, 1.61, 0.55, 1.67, 1.104, 0.086, 0x538083)
    for j in range(7):
        for k in range(4):
            plank(
                (j - 3) * 0.204,
                1.61 + (k - 1.5) * 0.229,
                0.601,
                0.195,
                0.213,
                0.014,
                rng.choice([0xD6AC6C, 0x758986, 0xBA9E74, 0xC0AD83]),
                b=0,
            )
    for s in [-1, 1]:
        plank(0.81 * s, 1.61, 0.632, 0.104, 1.2, 0.155, cedar)
        plank(0, 1.61 + 0.56 * s, 0.632, 1.78, 0.086, 0.173, oak)
    plank(0, 0.69, 0.678, 1.832, 0.128, 0.51, oak)
    for s in [-1, 1]:
        plank(s * 0.676, 0.337, 0.742, 0.126, 0.591, 0.207, cedar)
    for i in range(3):
        plank(-0.388, 0.807 + 0.126 * i, 0.698, 0.642, 0.127, 0.401, linen if i == 1 else teal, 0.036, 0.05)
    lantern(0.483, 0.76)


def export(name, batch=False):
    # Preservar el grano original de las demás casas. Las nueve llamas
    # incorporan dos anillos de seis caras que no consumen números aleatorios.
    pigment_limit = len(faces) - (9 * 2 * 6 if name == "brann" else 0)
    if name == "brann":
        hearth_detail()
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    atlas = mesh.color_attributes.new(name="COLOR_0", type="BYTE_COLOR", domain="CORNER")
    tree = BVHTree.FromPolygons(v, faces)
    # AO y luz cálida en espacio lineal. Cubre también las juntas de los tablones.
    dirs = [
        Vector((cos(i * 2.4) * sqrt(1 - t * t), sin(i * 2.4) * sqrt(1 - t * t), t))
        for i in range(18)
        for t in [(i - 8.5) / 9]
    ]
    for f, c in zip(mesh.polygons, col):
        n = f.normal
        rays = [d for d in dirs if n.dot(d) > 0.018]
        pigment = tone(c, rand(0.91, 1.09) if f.index < pigment_limit else 1)
        for li in f.loop_indices:
            p = mesh.vertices[mesh.loops[li].vertex_index].co.lerp(f.center, 0.065) + n * 0.003
            occ = sum(tree.ray_cast(p, d, 0.27)[0] is not None for d in rays) / max(1, len(rays))
            light = sum(w / (0.175 + (pos - p).length_squared) for pos, w in lamps)
            diffuse = (0.69 - 0.237 * n.y + 0.24 * n.z) * (1 - 0.73 * occ) * min(1, 0.64 + max(p.z, 0))
            rgb = [a * (diffuse + light * b * (1 - 0.63 * occ)) for a, b in zip(pigment, (0.91, 0.54, 0.24))]
            if c in [0xFFE399, 0xFF8421, 0xFFC256]:
                rgb = tone(c, 1.25)
                if c != 0xFFE399:
                    hot = max(0, min(1, (p.z - 0.907) * 2.71))
                    rgb = (1 - 0.22 * hot, 0.82 - 0.74 * hot, 0.29 - 0.28 * hot)
            atlas.data[li].color = (*rgb, 1)
    if batch:
        return
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        export_materials="NONE",
        export_normals=False,
        export_vertex_color="ACTIVE",
    )
    print(name, len(v), len(faces))


if __name__ == "__main__":
    for name in ["lonja", "brann", "mara", "teo", "silas", "lateral"]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        v, faces, col, lamps = [], [], [], []
        if name == "lateral":
            sidewall()
        else:
            room(name)
        assert max(-y for x, y, z in v) < 1.001, name
        export(name)
