"""Esculturas de los umbrales. Ejecutar en Blender desde maze-runner."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from escultura import *
from mathutils.noise import seed_set

from mathutils.bvhtree import BVHTree

seed_set(137)


def occlude(o):
    """Integración hemisférica de corto alcance en la malla definitiva, antes del LOD."""
    mesh = o.data
    mesh.update()
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    attr = mesh.color_attributes.active_color.data
    disc = []
    for j in range(18):
        t = (j + 0.5) / 18
        disc.append((cos(j * 2.39996) * t**0.5, sin(j * 2.39996) * t**0.5, (1 - t) ** 0.5))
    for v in mesh.vertices:
        n = v.normal
        if n.length_squared < 0.1:
            continue
        origin = v.co + n * 0.005
        tangent = n.orthogonal().normalized()
        cross = n.cross(tangent)
        amount = 0
        for u, w, h in disc:
            d = tree.ray_cast(origin, tangent * u + cross * w + n * h, 0.82)[3]
            if d is not None:
                amount += 1 - d / 0.82
        c = attr[v.index].color
        k = 1 - 0.81 * amount / len(disc)
        attr[v.index].color = (c[0] * k, c[1] * k, c[2] * (k * 0.93 + 0.07), 1)


name = sys.argv[-1]
index = ["nhal", "ossia", "urd", "veyra"].index(name)
sides = (-1, 1)
bone = (0.54, 0.38, 0.215)
peat = (0.079, 0.042, 0.024)
void = (0.009, 0.006, 0.008)
copper = (0.32, 0.132, 0.037)
amber = (1, 0.404, 0.031)
aqua = (0.038, 0.78, 0.705)
jade = (0.029, 0.174, 0.151)
slate = (0.062, 0.056, 0.075)
rust = (0.198, 0.061, 0.041)


def tube(rows, c=None, n=9):
    # Transporte paralelo de la normal incluso al cerrar las espiras.
    k = len(points)
    u = Vector((0.21, 1, 0.05))
    for i, (*p, r) in enumerate(rows):
        v = (Vector(rows[min(i + 1, len(rows) - 1)][:3]) - Vector(rows[max(0, i - 1)][:3])).normalized()
        u = (u - v * u.dot(v)).normalized()
        w = v.cross(u)
        for j in range(n):
            t = 2 * pi * j / n
            x, y, z = Vector(p) + r * (u * sin(t) + w * cos(t))
            points.append((x, -z, y))
            pig.append(c)
            if i:
                a = k + n * i + j
                b = k + n * i + (j + 1) % n
                faces.append((a - n, b - n, b, a))
    faces.extend((tuple(range(k + n - 1, k - 1, -1)), tuple(range(len(points) - n, len(points)))))


def axial(rows, c=None, n=32):
    loft([(0, y, z, w, h) for z, y, w, h in rows], c, "z", n)


def fuse(voxel, low, high, texture):
    o = build("Cauce")
    o.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    mod(o, "SMOOTH", factor=0.79, iterations=6)
    normals = [v.normal.copy() for v in o.data.vertices]
    for normal, v in zip(normals, o.data.vertices):
        v.co += normal * voxel * 0.48 * noise(v.co * 4.4)
    mod(o, "DECIMATE", ratio=min(1, 9300 / len(o.data.vertices)))

    def coat(i, x, y, z):
        p = Vector((x, y, z))
        a = noise(p * 1.86)
        b = noise(p * 6.4)
        w = max(0, min(1, 0.31 + a * 0.57 + b * 0.31 + texture(x, y, z)))
        k = (0.9 + 0.27 * b + 0.24 * noise(p * 15)) * (0.79 + 0.21 * o.data.vertices[i].normal.z)
        return [(l + (h - l) * w) * k for l, h in zip(low, high)]

    paint(o, coat)
    pig.clear()
    return o


def nhal():
    # Un animal de nudillos, con quilla de madera viva que comprime la cabeza.
    axial(
        [
            (-1.61, 1.9, 0.26, 0.28),
            (-1.23, 1.86, 0.94, 0.89),
            (-0.69, 2.38, 1.02, 1.03),
            (-0.09, 2.81, 1.47, 1.41),
            (0.49, 2.97, 1.56, 1.34),
            (0.94, 2.95, 1.12, 1),
            (1.42, 2.89, 0.71, 0.76),
            (1.87, 2.78, 0.53, 0.58),
            (2.21, 2.63, 0.37, 0.31),
        ]
    )
    for s in sides:
        loft(
            [
                (s * x, y, z, a, b)
                for y, x, z, a, b in [
                    (0, 1.84, 1.21, 0.48, 0.51),
                    (0.43, 1.89, 1.03, 0.54, 0.56),
                    (1.38, 2.11, 0.61, 0.57, 0.65),
                    (1.93, 2.03, 0.25, 0.45, 0.47),
                    (2.56, 1.78, 0.29, 0.67, 0.67),
                    (3.36, 1.37, 0.38, 0.78, 0.81),
                    (3.82, 1.21, 0.31, 0.32, 0.45),
                ]
            ]
        )
        loft(
            [
                (s * x, y, z, a, b)
                for y, x, z, a, b in [
                    (0, 0.88, -1.03, 0.43, 0.57),
                    (0.49, 0.92, -1.28, 0.27, 0.25),
                    (1.31, 1.07, -0.76, 0.46, 0.54),
                    (1.86, 0.88, -0.99, 0.61, 0.64),
                    (2.48, 0.67, -1.12, 0.33, 0.32),
                ]
            ]
        )
        for j in range(4):
            x = s * (1.51 + j * 0.226)
            tube([(x, 0.55, 1.21, 0.17), (x, 0.37, 1.61, 0.153), (x, 0.1, 1.73, 0.12)])
        mass(s * 0.49, 3.2, 1.72, 0.33, 0.27, 0.48)
        tube(
            [
                (s * 0.55, 3.14, 1.42, 0.34),
                (s * 0.9, 3.94, 0.45, 0.49),
                (s * 0.35, 4.87, -0.09, 0.29),
                (-s * 0.41, 5.29, -0.39, 0.118),
                (-s * 0.62, 5.72, -0.57, 0.013),
            ]
        )
        # Deltoides, extensores y almohadillas en continuidad con el antebrazo.
        mass(s * 1.63, 3.04, 0.36, 0.78, 0.85, 0.96)
        tube(
            [
                (s * 1.78, 2.1, 0.38, 0.34),
                (s * 2.41, 1.56, 0.75, 0.32),
                (s * 2.31, 0.63, 1.24, 0.16),
                (s * 2.15, 0.42, 1.34, 0.1),
            ]
        )
        for k in range(4):
            mass(s * (1.51 + 0.226 * k), 0.257, 1.49, 0.164, 0.232 + 0.046 * sin(k), 0.291)
        tube([(s * 0.16, 3.08, 1.96, 0.14), (s * 0.48, 3.23, 1.82, 0.24), (s * 0.72, 3.49, 1.12, 0.31)])
    o = fuse(
        0.052,
        peat,
        (0.36, 0.27, 0.14),
        lambda x, y, z: 0.23 * sin(19 * x + 3 * sin(y * 5 + z)) + 0.1 * y - 0.27,
    )
    for s in sides:
        for j in range(4):
            x = s * (1.51 + j * 0.226)
            tube([(x, 0.23, 1.67, 0.097), (x, 0.136, 1.87, 0.083), (x, 0.048, 1.95, 0.009)], bone)
        mass(s * 0.409, 2.998, 2.011, 0.174, 0.128, 0.081, void)
        mass(s * 0.412, 3.021, 2.066, 0.066, 0.031, 0.034, amber)
        mass(s * 0.155, 2.71, 2.182, 0.082, 0.108, 0.056, void)
        tube(
            [
                (s * 0.1, 3.08, 2.081, 0.04),
                (s * 0.58, 3.235, 2.122, 0.132),
                (s * 0.95, 3.69, 1.27, 0.13),
                (s * 1.01, 4.15, 0.42, 0.017),
            ],
            bone,
        )
        for j in range(6):
            a = 0.136 * j
            tube(
                [
                    (s * (0.12 + a * 0.38), 2.71 - a * 0.53, 1.98 - a * 0.43, 0.01),
                    (s * (0.63 + a * 0.21), 2.78 - a * 0.42, 1.73 - a * 0.6, 0.083),
                    (s * (0.96 + a * 0.91), 3.49 - a * 0.39, 1.03, 0.13),
                    (s * (1.65 + a), 3.85 - a * 0.91, 0.42, 0.118),
                    (s * (1.82 + a * 0.84), 4.09 - a, -0.31, 0.014),
                ],
                bone if j in [0, 4] else peat,
            )
        for j in range(13):
            r = rng.uniform(-0.45, 0.45)
            tube(
                [
                    (s * (1.68 + r), 3.43, 0.88, 0.09),
                    (s * (1.86 + r), 2.83, 1.01, 0.087),
                    (s * (2.03 + r), 2.21, 0.83, 0.052),
                    (s * (2 + r), 1.3 + r, 1.28, 0.005),
                ],
                (0.104, 0.119, 0.043),
            )
        for j in range(6):
            a = j * 0.14
            tube(
                [
                    (s * (0.49 + a), 3.71, 1.19 - a, 0.12),
                    (s * (0.8 + a * 0.44), 4.14, 0.46 - a, 0.15),
                    (s * (0.31 + a * 0.81), 4.95 - a, -0.15 - a, 0.079),
                    (-s * 0.18, 5.46 - a, -0.42 - a, 0.014),
                ],
                peat if j % 3 else copper,
            )
    for j in range(18):
        x = rng.uniform(-0.35, 0.35)
        tube(
            [
                (x, 2.51, 2.062, 0.06),
                (x * 1.13, 2.23, 1.962, 0.055),
                (x * 0.83, 1.62 + rng.random() * 0.54, 1.71, 0.002),
            ],
            peat,
        )
    return o


def ossia():
    # Nautilo que transporta los sedimentos del estuario sobre sus cámaras.
    def spiral(t):
        r = 0.17 * exp(t * 0.205)
        return 2.92 + r * sin(t + 0.81), -0.46 + r * cos(t + 0.81), 0.13 + r * 0.515

    tube([(0, *spiral(i * 0.098)) for i in range(127)], n=34)
    axial(
        [
            (-1.32, 1.19, 0.47, 0.74),
            (-0.69, 1.48, 1.13, 1.22),
            (0.47, 1.53, 1.54, 1.38),
            (1.32, 1.39, 1.24, 1.11),
            (2.16, 1.26, 0.65, 0.66),
            (2.52, 1.03, 0.26, 0.38),
        ]
    )
    for s in sides:
        mass(s * 0.932, 1.73, 1.84, 0.435, 0.444, 0.453)
        for j in range(6):
            a = -0.59 + j * 0.59
            tube(
                [
                    (s * 0.68, 1.01, 0.71, 0.47),
                    (s * 1.42 * cos(a), 0.63, 0.68 + 1.49 * sin(a), 0.378),
                    (s * 2.18 * cos(a), 0.35, 0.63 + 2.36 * sin(a), 0.258),
                    (s * 2.85 * cos(a + 0.18), 0.17, 0.49 + 2.89 * sin(a + 0.18), 0.159),
                    (s * 3.23 * cos(a + 0.29), 0.14, 0.66 + 3.09 * sin(a + 0.29), 0.089),
                    (s * 3.37 * cos(a + 0.38), 0.33, 0.79 + 3.11 * sin(a + 0.38), 0.018),
                ]
            )
        # Manto envolvente, con dos brazos sensoriales dirigidos hacia la corriente.
        tube(
            [
                (s * 0.44, 2.35, 0.9, 0.42),
                (s * 1.14, 2.14, 1.3, 0.46),
                (s * 1.35, 1.73, 1.57, 0.235),
                (s * 1.15, 1.32, 1.89, 0.17),
            ]
        )
        tube(
            [
                (s * 0.41, 1.14, 1.9, 0.26),
                (s * 0.85, 0.62, 2.31, 0.2),
                (s * 1.82, 0.44, 2.79, 0.154),
                (s * 2.39, 0.68, 3.5, 0.099),
                (s * 2.45, 1.2, 3.81, 0.061),
                (s * 2.19, 1.63, 3.93, 0.014),
            ],
            n=15,
        )
    o = fuse(
        0.049,
        (0.044, 0.013, 0.028),
        (0.39, 0.162, 0.095),
        lambda x, y, z: 0.5 * max(0, 1.1 - y) + 0.26 * sin(11 * y + 3 * z),
    )
    # Costillas del último giro. Su separación crece con el radio.
    for j in range(40):
        t = 6.01 + 0.157 * j
        y, z, r = spiral(t)
        a = t + 0.81
        tube(
            [
                (
                    r * 0.989 * sin(b),
                    y + r * cos(b) * sin(a),
                    z + r * cos(b) * cos(a),
                    (0.055 + 0.022 * cos(b)) * r,
                )
                for b in [k * 0.145 for k in range(-13, 14)]
            ],
            bone if j % 5 == 1 else copper,
            7,
        )
        if j % 3 == 1:
            tube(
                [
                    (0, y + r * 0.81 * sin(a), z + r * 0.81 * cos(a), 0.15 * r),
                    (0, y + r * 1.21 * sin(a - 0.09), z + r * 1.21 * cos(a - 0.09), 0.107 * r),
                    (0, y + r * 1.38 * sin(a - 0.34), z + r * 1.38 * cos(a - 0.34), 0.006),
                ],
                bone,
            )
    for s in sides:
        mass(s * 1.02, 1.72, 2.171, 0.242, 0.226, 0.155, void)
        mass(s * 1.04, 1.714, 2.283, 0.129, 0.087, 0.051, aqua)
        mass(s * 1.041, 1.716, 2.319, 0.113, 0.026, 0.032, void)
        for j in range(7):
            a = j * 0.166
            tube(
                [
                    (s * (0.144 + a), 1.14, 1.943 - a * 0.38, 0.126),
                    (s * (0.202 + a), 0.745, 2.61 - a * 0.51, 0.116),
                    (s * (0.45 + a * 1.24), 0.32, 3.02 - a * 0.32, 0.085),
                    (s * (0.81 + a), 0.46, 3.18 + a * 0.18, 0.041),
                    (s * (0.92 + a * 0.76), 0.665 + a * 0.447, 3.1, 0.005),
                ],
                rust if j % 3 else bone,
            )
        for j in range(7):
            a = 0.123 * j
            tube(
                [
                    (s * 0.81, 1.66, 1.3 - a, 0.06),
                    (s * 1.41, 1.75, 1.24 - a, 0.072),
                    (s * 1.52, 1.48, 1.14 - a, 0.051),
                    (s * 1.26, 1.11, 1.03 - a, 0.024),
                ],
                jade if j % 3 else aqua,
            )
    return o


def urd():
    # Crustáceo de fundición alojado bajo la campana rota de la ciudad.
    loft(
        [
            (0, y, 0, w, d)
            for y, w, d in [
                (1.26, 0.91, 0.94),
                (1.6, 1.53, 1.34),
                (2.31, 1.81, 1.7),
                (2.99, 1.63, 1.46),
                (3.86, 1.26, 1.16),
                (4.65, 0.97, 0.94),
                (4.98, 0.61, 0.55),
            ]
        ],
        n=46,
    )
    for s in sides:
        for j in range(3):
            z = 1.61 - j * 1.64
            tube(
                [
                    (s * 0.81, 2.4, z * 0.48, 0.6),
                    (s * 1.68, 2.65, z * 0.78, 0.64),
                    (s * (2.08 + 0.31 * (j % 2)), 2.42, z, 0.58),
                    (s * (2.72 + j * 0.07), 1.04, z * 1.29, 0.35),
                    (s * (2.56 + j * 0.19), 0.04, z * 1.48, 0.21),
                ]
            )
        tube(
            [
                (s * 0.8, 1.71, 0.59, 0.53),
                (s * 1.12, 1.83, 1.97, 0.44),
                (s * 1.02, 1.46, 2.57, 0.41),
                (s * 0.57, 0.93, 2.79, 0.179),
                (s * 0.21, 0.98, 2.58, 0.04),
            ]
        )
    tube(
        [(0, 4.7, 0, 0.36)]
        + [(0.55 * cos(t * 0.27), 5.18 + 0.58 * sin(t * 0.27), 0, 0.193) for t in range(13)]
        + [(0, 4.7, 0, 0.32)]
    )
    for s in sides:
        for j in range(3):
            z = 1.61 - j * 1.64
            x = 2.08 + 0.31 * (j % 2)
            mass(s * x, 2.45, z, 0.73, 0.641, 0.62)
            tube(
                [
                    (s * x, 2.34, z, 0.46),
                    (s * (x + 0.48), 2.02, z * 1.19, 0.47),
                    (s * (2.72 + j * 0.07), 1.04, z * 1.29, 0.34),
                ]
            )
            for k in range(4):
                t = k * 0.31
                tube(
                    [
                        (s * (x + 0.15), 2.72, z + t - 0.46, 0.18),
                        (s * (x + 0.56), 3.17 - 0.33 * t, z + t - 0.43, 0.016),
                    ]
                )
        tube(
            [
                (s * 1.12, 1.75, 2, 0.42),
                (s * 1.36, 1.41, 2.48, 0.33),
                (s * 1.18, 1, 2.47, 0.175),
                (s * 0.84, 0.98, 2.32, 0.014),
            ]
        )
    o = fuse(0.059, (0.032, 0.034, 0.042), (0.179, 0.177, 0.16), lambda x, y, z: 0.24 * sin(y * 17 + 2 * x))
    # Faldón de bronce con lengüetas perdidas y bordes torneados.
    for j in range(28):
        t = 2 * pi * j / 28
        if j in [1, 6, 16, 19, 23]:
            continue
        dr = rng.uniform(-0.13, 0.14)
        loft(
            [
                (r * sin(t), y, r * cos(t), w, w)
                for y, r, w in [
                    (2.41 + dr, 2.09, 0.059),
                    (2.66 + dr, 1.81, 0.218),
                    (3.18, 1.571, 0.187),
                    (4.49, 1.016, 0.139),
                    (4.8, 0.872, 0.049),
                ]
            ],
            copper if j % 5 else jade,
            n=9,
        )
    for y, r, w in [
        (2.76, 1.924, 0.094),
        (2.99, 1.83, 0.061),
        (3.21, 1.725, 0.044),
        (4.51, 1.125, 0.05),
        (4.68, 1.05, 0.069),
    ]:
        tube(
            [(r * sin(0.1 * t), y + 0.025 * cos(t * 0.37), r * cos(t * 0.1), w) for t in range(64)],
            bone if y == 3.21 else copper,
            7,
        )
    for s in sides:
        for j in range(3):
            z = 1.61 - j * 1.64
            x = 2.08 + 0.31 * (j % 2)
            tube(
                [
                    (s * 1.51, 2.84, z * 0.71, 0.23),
                    (s * x, 2.83, z, 0.39),
                    (s * (x + 0.429), 2.59, z * 1.12, 0.21),
                    (s * (x + 0.92), 3.12, z * 1.27, 0.019),
                ],
                copper,
            )
            tube(
                [
                    (s * x, 2.64, z, 0.18),
                    (s * (2.83 + j * 0.07), 1.11, z * 1.29, 0.23),
                    (s * (2.71 + j * 0.19), 0.31, z * 1.48, 0.033),
                ],
                jade,
            )
            tube(
                [
                    (s * (2.56 + j * 0.19), 0.29, z * 1.48, 0.234),
                    (s * (2.45 + j * 0.19), 0.127, z * 1.53, 0.168),
                    (s * (2.22 + j * 0.19), 0.014, z * 1.63, 0.011),
                ],
                bone,
            )
        for j in range(4):
            x = s * (0.11 + 0.211 * j)
            mass(x, 2.108 + 0.046 * j, 1.694 - 0.047 * j, 0.079, 0.048, 0.052, amber, 9, 6)
        for j in range(6):
            z = 2.39 + j * 0.048
            tube(
                [
                    (s * 0.873, 1.73 - j * 0.084, z, 0.081),
                    (s * 0.61, 1.49 - j * 0.07, z + 0.13, 0.064),
                    (s * 0.41, 1.61 - j * 0.08, z + 0.157, 0.008),
                ],
                bone,
            )
    # Nodo móvil independiente.
    loft(
        [
            (0, y, 1.84, r, r)
            for y, r in [
                (0.41, 0.084),
                (0.62, 0.27),
                (0.84, 0.183),
                (1.03, 0.095),
                (1.71, 0.08),
                (1.88, 0.18),
            ]
        ],
        copper,
    )
    return o


def veyra():
    # Pez de las bóvedas, alas membranosas con bordes festoneados y tres látigos.
    axial(
        [
            (-4.81, 2.71, 0.041, 0.046),
            (-3.29, 2.58, 0.167, 0.172),
            (-1.51, 2.39, 0.548, 0.423),
            (-0.28, 2.54, 1.127, 0.661),
            (0.75, 2.64, 1.236, 0.827),
            (1.88, 2.37, 0.91, 0.47),
            (2.62, 2.29, 0.53, 0.289),
            (3.41, 2.46, 0.013, 0.04),
        ]
    )
    for s in sides:
        # Membrana cerrada. Remapear las secciones a lo largo de X.
        start = len(points)
        sections = []
        for i in range(49):
            u = i / 48
            x = s * (0.47 + u * 4.68)
            z = 1.17 - u * 1.89 - u * u * 1.02
            d = (1 - u) * 1.44 + 0.24
            y = 2.51 + 0.77 * sin(1.84 * pi * u) + u * u * 1.805
            sections.append((y, x, z - d, d * 0.136 + 0.083, d * (1 + 0.085 * cos(u * 55))))
        loft(sections, n=24)
        for k in range(start, len(points)):
            y, z, x = points[k]
            points[k] = (x, z, y)
        tube(
            [
                (s * 0.63, 2.22, 1.74, 0.35),
                (s * 1.147, 2.16, 2.29, 0.269),
                (s * 1.22, 2.61, 2.96, 0.14),
                (s * 0.952, 3.15, 3.32, 0.014),
            ]
        )
        # Aletas cefálicas plegadas y carrillos cartilaginosos.
        tube(
            [
                (s * 0.48, 2.45, 0.95, 0.5),
                (s * 1.06, 2.36, 1.69, 0.418),
                (s * 1.26, 2.11, 2.07, 0.277),
                (s * 1.61, 2.26, 2.81, 0.164),
                (s * 1.46, 2.59, 3.19, 0.019),
            ]
        )
    o = fuse(
        0.048,
        (0.017, 0.026, 0.067),
        (0.382, 0.216, 0.202),
        lambda x, y, z: 0.416 * cos(x * 8 - 2.7 * z + 1.6 * sin(z + 2 * x)) + 0.31 * (2.63 - y),
    )
    for s in sides:
        for j in range(8):
            a = 0.21 * j
            tube(
                [
                    (s * (0.47 + 0.405 * sin(a)), 2.12, 1.94 - a, 0.051),
                    (s * (0.907 + 0.229 * sin(a)), 2.391, 1.778 - a, 0.067),
                    (s * (0.845 + 0.14 * sin(a)), 2.61, 1.586 - a, 0.012),
                ],
                aqua if j % 3 else bone,
            )
        mass(s * 0.714, 2.622, 1.956, 0.161, 0.122, 0.166, void)
        mass(s * 0.746, 2.65, 2.07, 0.062, 0.047, 0.061, amber)
        for j in range(13):
            u = j / 14
            x = s * (0.47 + u * 4.68)
            z = 1.17 - u * 1.89 - u * u * 1.02
            y = 2.51 + 0.77 * sin(1.84 * pi * u) + u * u * 1.805
            d = (1 - u) * 1.44 + 0.24
            tube(
                [
                    (x, y, z - 0.29, 0.136 - 0.051 * u),
                    (x, y + 0.18 - 0.11 * u, z - 0.37, 0.094),
                    (x, y - 0.068, z - d * 1.11, 0.064),
                    (x, y - 0.046, z - d * 1.48, 0.034),
                    (x + s * 0.131, y - 0.05, z - 2.1 * d, 0.005),
                ],
                slate if j % 4 else bone,
            )
        for j in range(5):
            tube(
                [
                    (s * 0.68, 2.21, 1.88 - j * 0.23, 0.092),
                    (s * (1.34 + 0.23 * j), 1.61, 1.01 - j * 0.37, 0.064),
                    (s * (1.61 + 0.28 * j), 1.37, -0.92, 0.048),
                    (s * (1.37 + 0.24 * j), 1.82, -2.14, 0.036),
                    (s * (0.68 + 0.46 * j), 1.38, -3.81 - j * 0.25, 0.005),
                ],
                jade,
            )
        tube(
            [
                (s * 0.44, 2.51, -1.16, 0.124),
                (s * 0.43, 2.17, -2.73, 0.064),
                (s * 0.87, 2.02, -4.24, 0.037),
                (s * 1.11, 2.39, -5.7, 0.003),
            ],
            slate,
        )
    for j in range(12):
        z = 1.27 - j * 0.29
        y = 2.478 + 0.83 * exp(-((z - 0.53) ** 2) * 0.49)
        tube(
            [
                (0, y - 0.27, z, 0.175),
                (0, y + 0.147, z - 0.12, 0.114),
                (0, y + 0.671 - 0.021 * j, z - 0.54, 0.009),
            ],
            bone,
        )
    return o


o = [nhal, ossia, urd, veyra][index]()
detail = build("Reliquia")


def inlay(i, x, y, z):
    p = Vector((x, y, z))
    pitted = noise(p * 8.34)
    c = pig[i]
    if c == copper and noise(p * 1.8) + pitted * 0.47 > 0.32:
        c = jade
    return [v * (0.83 + 0.47 * pitted) for v in c] if c not in (aqua, amber) else c


paint(detail, inlay)
for a in [o, detail]:
    a.select_set(True)
bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
occlude(o)
for mode in ["h", "m"]:
    if mode == "m":
        mod(o, "DECIMATE", ratio=0.37)
        o.data.validate()
        o.data.update()
    bpy.ops.export_scene.gltf(
        filepath=str((out / (name + "-" + mode + ".glb")).resolve()),
        use_selection=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
    )
