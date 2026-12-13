"""Blender 4.3, cuerpo en metros, frente +Z en Three. Pasar una especie después de --."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from escultura import *

kind = sys.argv[-1]
dog = kind in ["lobo", "zorro"]
fox = kind == "zorro"
bear = kind == "oso"
boar = kind == "jabali"
reptile = kind == "caiman"
assert dog or boar or bear or reptile
black = (0.009, 0.006, 0.005)
cream = (0.68, 0.548, 0.393)


def side(rows, c=None, n=24):
    loft([(0, y, z, w, h) for z, y, w, h in rows], c, "z", n)


def limb(s, rows, c=None, n=16):
    loft([(s * x, y, z, w, h) for y, z, x, w, h in rows], c, n=n)


def curve(rows, c, n=8):
    # Sección perpendicular a la tangente para mantener volumen en los codos.
    k = len(points)
    for i, (*p, r) in enumerate(rows):
        v = Vector(rows[min(i + 1, len(rows) - 1)][:3]) - Vector(rows[max(0, i - 1)][:3])
        u = v.cross(Vector((1, 0, 0))).normalized()
        w = v.cross(u).normalized()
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


# Las secciones del zorro dejan el pecho más estrecho, la cintura retraída
# y el puente nasal más corto que en el lobo. Distinta talla al instanciar.
if dog:
    side(
        [
            (-0.62, 0.68, 0.054, 0.091),
            (-0.54, 0.695, 0.157, 0.171),
            (-0.39, 0.68, 0.196, 0.219),
            (-0.23, 0.691, 0.154, 0.181),
            (-0.11, 0.677, 0.135, 0.158),
            (0.05, 0.64, 0.164, 0.206),
            (0.22, 0.625, 0.18, 0.244),
            (0.37, 0.648, 0.187, 0.241),
            (0.48, 0.665, 0.162, 0.213),
            (0.59, 0.744, 0.108, 0.142),
        ]
    )
    side(
        [
            (0.25, 0.762, 0.165, 0.153),
            (0.37, 0.803, 0.184, 0.198),
            (0.494, 0.82, 0.198, 0.204),
            (0.61, 0.86, 0.166, 0.188),
            (0.73, 0.876, 0.141, 0.155),
            (0.812, 0.88, 0.089, 0.092),
        ]
    )
    side(
        [
            (0.608, 0.901, 0.078, 0.115),
            (0.704, 0.918, 0.148, 0.156),
            (0.808, 0.917, 0.154, 0.158),
            (0.881, 0.911, 0.125, 0.129),
            (0.946, 0.883, 0.089, 0.098),
            (0.98, 0.867, 0.079, 0.077),
            (1.041, 0.861, 0.069, 0.069),
            (1.108, 0.868, 0.055, 0.05),
            (1.122, 0.87, 0.032, 0.029),
        ]
        if not fox
        else [
            (0.596, 0.9, 0.09, 0.1),
            (0.72, 0.93, 0.165, 0.17),
            (0.811, 0.92, 0.15, 0.152),
            (0.907, 0.892, 0.112, 0.129),
            (0.97, 0.87, 0.069, 0.074),
            (1.058, 0.871, 0.033, 0.039),
        ]
    )
    # Gola y rabo, sin uniones esféricas.
    side(
        [
            (0.35, 0.746, 0.127, 0.148),
            (0.52, 0.701, 0.164, 0.24),
            (0.64, 0.74, 0.088, 0.131),
            (0.744, 0.81, 0.065, 0.09),
        ]
    )
    side(
        [
            (-1.39, 0.35, 0.01, 0.018),
            (-1.28, 0.327, 0.088, 0.112),
            (-1.16, 0.325, 0.123, 0.14),
            (-1, 0.376, 0.14, 0.181),
            (-0.86, 0.46, 0.119, 0.167),
            (-0.72, 0.59, 0.103, 0.15),
            (-0.602, 0.696, 0.077, 0.089),
            (-0.509, 0.729, 0.064, 0.076),
        ]
        if fox
        else [
            (-0.968, 0.077, 0.015, 0.022),
            (-0.941, 0.16, 0.058, 0.103),
            (-0.901, 0.229, 0.08, 0.134),
            (-0.847, 0.296, 0.092, 0.183),
            (-0.764, 0.428, 0.089, 0.201),
            (-0.69, 0.559, 0.086, 0.173),
            (-0.597, 0.688, 0.073, 0.117),
            (-0.486, 0.73, 0.081, 0.099),
        ]
    )
    for s in [-1, 1]:
        k = 1.36 if fox else 1
        limb(
            s,
            [
                (0.969, 0.735, 0.098, 0.081, 0.08),
                (1.043, 0.741, 0.108, 0.078, 0.054),
                (1 + 0.112 * k, 0.730, 0.118, 0.049, 0.036),
                (1 + 0.176 * k, 0.710, 0.131, 0.021, 0.018),
                (1 + 0.2 * k, 0.708, 0.128, 0.004, 0.006),
            ],
        )
        limb(
            s,
            [
                (0.843, 0.314, 0.11, 0.082, 0.14),
                (0.669, 0.349, 0.144, 0.103, 0.149),
                (0.537, 0.32, 0.151, 0.091, 0.114),
                (0.412, 0.273, 0.151, 0.061, 0.071),
                (0.352, 0.302, 0.154, 0.047, 0.058),
                (0.22, 0.336, 0.15, 0.037, 0.04),
                (0.114, 0.351, 0.149, 0.04, 0.05),
                (0.051, 0.372, 0.149, 0.042, 0.042),
            ],
        )
        limb(
            s,
            [
                (0.848, -0.401, 0.092, 0.08, 0.097),
                (0.72, -0.409, 0.119, 0.113, 0.155),
                (0.566, -0.375, 0.142, 0.112, 0.168),
                (0.427, -0.292, 0.15, 0.094, 0.106),
                (0.321, -0.387, 0.153, 0.065, 0.109),
                (0.243, -0.479, 0.159, 0.05, 0.058),
                (0.198, -0.486, 0.158, 0.037, 0.042),
                (0.085, -0.448, 0.153, 0.031, 0.042),
                (0.044, -0.439, 0.15, 0.044, 0.045),
            ],
        )
        for z in [0.396, -0.405]:
            mass(s * 0.15, 0.051, z, 0.06, 0.05, 0.085)
            for i in range(-1, 2):
                mass(s * 0.15 + i * 0.035, 0.032, z + 0.052 - 0.011 * abs(i), 0.023, 0.032, 0.046)
elif bear:
    side(
        [
            (-0.86, 0.766, 0.114, 0.135),
            (-0.79, 0.727, 0.275, 0.294),
            (-0.539, 0.729, 0.343, 0.371),
            (-0.32, 0.704, 0.351, 0.36),
            (-0.037, 0.704, 0.34, 0.373),
            (0.213, 0.742, 0.33, 0.417),
            (0.411, 0.837, 0.335, 0.457),
            (0.578, 0.841, 0.282, 0.364),
            (0.72, 0.811, 0.247, 0.233),
            (0.87, 0.864, 0.177, 0.167),
        ]
    )
    side(
        [
            (0.602, 0.89, 0.158, 0.163),
            (0.793, 0.896, 0.239, 0.244),
            (0.93, 0.88, 0.221, 0.214),
            (1.034, 0.837, 0.157, 0.17),
            (1.114, 0.793, 0.124, 0.116),
            (1.246, 0.788, 0.094, 0.078),
        ]
    )
    for s in [-1, 1]:
        mass(0.178 * s, 1.065, 0.759, 0.078, 0.103, 0.062)
        for f in [-1, 1]:
            z = 0.43 if f == 1 else -0.534
            limb(
                s,
                [
                    (1.099, z - 0.07, 0.122, 0.132, 0.179),
                    (0.82, z, 0.193, 0.196, 0.284),
                    (0.596, z - 0.068 * f, 0.219, 0.163, 0.247),
                    (0.373, z - 0.099 * f, 0.234, 0.135, 0.162),
                    (0.21, z + 0.008, 0.239, 0.099, 0.134),
                    (0.071, z + 0.068, 0.235, 0.093, 0.122),
                ],
            )
            mass(0.236 * s, 0.084, z + 0.105, 0.107, 0.079, 0.162)
            for i in range(5):
                mass(0.23 * s + i * 0.039 - 0.077, 0.049, z + 0.221 - 0.014 * abs(2 - i), 0.03, 0.047, 0.057)
elif boar:
    side(
        [
            (-0.79, 0.673, 0.091, 0.123),
            (-0.685, 0.641, 0.233, 0.267),
            (-0.54, 0.636, 0.293, 0.331),
            (-0.34, 0.631, 0.291, 0.338),
            (-0.08, 0.64, 0.296, 0.365),
            (0.138, 0.659, 0.31, 0.407),
            (0.285, 0.682, 0.29, 0.427),
            (0.429, 0.678, 0.27, 0.39),
            (0.612, 0.654, 0.222, 0.294),
            (0.767, 0.608, 0.174, 0.198),
        ]
    )
    side(
        [
            (0.477, 0.684, 0.159, 0.235),
            (0.62, 0.648, 0.237, 0.28),
            (0.757, 0.612, 0.202, 0.253),
            (0.888, 0.546, 0.166, 0.194),
            (0.971, 0.512, 0.138, 0.141),
            (1.074, 0.47, 0.105, 0.106),
            (1.187, 0.449, 0.099, 0.09),
        ]
    )
    for s in [-1, 1]:
        limb(
            s,
            [
                (0.725, 0.66, 0.146, 0.069, 0.087),
                (0.831, 0.66, 0.19, 0.082, 0.106),
                (0.929, 0.62, 0.22, 0.059, 0.073),
                (0.994, 0.58, 0.251, 0.021, 0.044),
                (1.021, 0.552, 0.26, 0.009, 0.017),
            ],
        )
        for f in [-1, 1]:
            z = 0.351 if f == 1 else -0.513
            limb(
                s,
                [
                    (0.876, z, 0.153, 0.084, 0.144),
                    (0.651, z, 0.179, 0.146, 0.199),
                    (0.485, z - 0.036 * f, 0.191, 0.122, 0.168),
                    (0.338, z - 0.052 * f, 0.19, 0.084, 0.101),
                    (0.232, z + 0.051 * f, 0.185, 0.054, 0.066),
                    (0.112, z + 0.032 * f, 0.187, 0.042, 0.05),
                    (0.071, z + 0.05 * f, 0.186, 0.061, 0.055),
                ],
            )
    curve(
        [
            (0, 0.737, -0.702, 0.029),
            (0, 0.64, -0.845, 0.021),
            (0.015, 0.485, -0.857, 0.019),
            (0.088, 0.353, -0.87, 0.013),
        ],
        None,
    )
else:
    side(
        [
            (-1.947, 0.053, 0.012, 0.014),
            (-1.769, 0.074, 0.042, 0.052),
            (-1.42, 0.09, 0.074, 0.086),
            (-1.07, 0.119, 0.102, 0.107),
            (-0.808, 0.158, 0.135, 0.134),
            (-0.577, 0.203, 0.18, 0.158),
            (-0.328, 0.227, 0.257, 0.185),
            (0.046, 0.22, 0.283, 0.183),
            (0.316, 0.227, 0.258, 0.176),
            (0.505, 0.231, 0.186, 0.123),
            (0.68, 0.233, 0.174, 0.117),
            (0.824, 0.209, 0.198, 0.128),
            (0.973, 0.187, 0.175, 0.094),
            (1.17, 0.169, 0.137, 0.077),
            (1.371, 0.17, 0.096, 0.071),
            (1.42, 0.164, 0.029, 0.045),
        ]
    )
    for s in [-1, 1]:
        mass(0.114 * s, 0.301, 0.907, 0.078, 0.068, 0.087)
        for f in [-1, 1]:
            z = 0.371 if f == 1 else -0.408
            curve(
                [
                    (0.149 * s, 0.236, z, 0.091),
                    (0.281 * s, 0.183, z - 0.051 * f, 0.092),
                    (0.396 * s, 0.163, z - 0.13 * f, 0.065),
                    (0.431 * s, 0.11, z - 0.038 * f, 0.059),
                    (0.47 * s, 0.043, z + 0.038 * f, 0.039),
                ],
                None,
                15,
            )
            for i in range(-2, 3):
                curve(
                    [
                        (0.466 * s, 0.039, z + 0.032 * f, 0.035),
                        ((0.509 + i * 0.024) * s, 0.022, z + 0.056, 0.024),
                        ((0.588 + i * 0.032) * s, 0.013, z + 0.147 - 0.04 * i, 0.011),
                    ],
                    None,
                )
from mathutils.noise import seed_set

seed_set(391)
o = build("Cuerpo")
if bear:
    mod(o, "SUBSURF", levels=2, render_levels=2)
o.data.remesh_voxel_size = 0.008 if dog or reptile else 0.009
bpy.ops.object.voxel_remesh()
mod(o, "SMOOTH", factor=0.74, iterations=6)


def mix(a, b, r):
    return Vector(a).lerp(Vector(b), min(1, max(0, r)))


def fur(i, x, y, z):
    a = abs(x)
    u = Vector((x, y, z))
    m = noise(u * 5) + 0.46 * noise(u * 14) + 0.184 * noise(u * 35)
    d = noise(Vector((x * 106, y * 85, z * 36)))

    def mask(cx, cy, cz, w, h, l):
        return exp(-(((a - cx) / w) ** 2 + ((y - cy) / h) ** 2 + ((z - cz) / l) ** 2))

    if dog:
        p = mix(
            (0.736, 0.591, 0.402),
            (0.521, 0.127, 0.028) if fox else (0.222, 0.174, 0.123),
            (y - 0.5) * 8 + m * 0.62,
        )
        if z < 0.54:
            p = mix(p, (0.227, 0.061, 0.023) if fox else (0.042, 0.036, 0.032), (y - 0.765) * 7 + 0.62 * m)
        if 0.54 < z < 0.86:
            p = mix(p, cream, mask(0.086, 0.755, 0.758, 0.173, 0.16, 0.22) * 1.58)
        if z > 0.76:
            p = mix(p, cream, (0.895 - y) * 26 + 0.29 * m)
            p = mix(p, black, mask(0.091, 0.935, 0.909, 0.057, 0.024, 0.073) * 2)
            p = mix(p, cream, mask(0.097, 0.968, 0.902, 0.033, 0.014, 0.058) * 1.7)
            p = mix(p, (0.098, 0.063, 0.043), mask(0.026, 0.999, 0.889, 0.049, 0.075, 0.069) * 1.4)
        if y > 1.031:
            p = mix(p, (0.052, 0.032, 0.021), (y - 1.026) * 11)
        if z < -0.61:
            p = mix(
                (0.166, 0.118, 0.073) if not fox else (0.49, 0.15, 0.038),
                cream if fox else (0.028, 0.021, 0.02),
                (-z - (1.14 if fox else 0.883)) * 19 + m,
            )
        if fox and y < 0.38 and z > -0.57:
            p = mix(p, black, (0.38 - y) * 7)
    elif bear:
        p = mix((0.067, 0.036, 0.021), (0.334, 0.187, 0.098), (y - 0.679) * 1.38 + m * 0.25)
        p = mix(p, (0.408, 0.25, 0.141), mask(0.043, 0.805, 1.179, 0.185, 0.12, 0.19) * 1.32)
        p = mix(p, black, mask(0.13, 0.939, 1.044, 0.061, 0.042, 0.063) * 1.26)
    elif boar:
        p = mix((0.061, 0.035, 0.021), (0.234, 0.145, 0.082), (0.89 - y) * 1.2 + m * 0.43)
        p = mix(p, (0.082, 0.107, 0.035), (y - 0.92) * 5.5 + m * 0.72)
        p = mix(p, black, mask(0.142, 0.693, 0.875, 0.062, 0.047, 0.091) * 1.4)
    else:
        p = mix((0.413, 0.35, 0.196), (0.077, 0.095, 0.044), y * 6 - 0.47 + m * 0.4)
        p = mix(p, (0.035, 0.037, 0.021), (0.6 + 0.42 * sin(z * 18 + y * 13) + m * 0.45) * 0.84)
    return p * (0.97 + 0.39 * m + 0.33 * d) * (0.67 + 0.33 * min(y * 5, 1))


mod(o, "DECIMATE", ratio=14000 / sum(len(p.vertices) - 2 for p in o.data.polygons))
paint(o, fur)
pig.clear()


def surface(s, y, z):
    hit, p, _, _ = o.ray_cast((s * 2, -z, y), (-s, 0, 0))
    return p.x if hit else 0


for s in [-1, 1]:
    y, z, r = (
        (0.934, 0.905, 0.017)
        if dog
        else (0.93, 1.019, 0.019) if bear else (0.69, 0.867, 0.018) if boar else (0.332, 0.935, 0.019)
    )
    x = surface(s, y, z)
    mass(x, y, z, r * 0.63, r * 0.99, r * 1.35, black, 14, 9)
    mass(x + 0.005 * s, y, z + 0.004, r * 0.48, r * 0.757, r * 0.791, (0.51, 0.252, 0.047), 13, 8)
    mass(x + 0.01 * s, y, z + 0.005, r * 0.26, r * 0.672, r * (0.29 if reptile else 0.51), black, 10, 7)
    mass(x + 0.013 * s, y + 0.004, z + 0.008, 0.002, 0.002, 0.002, cream, 6, 5)
    if dog or bear:
        n, h = (1.054, 0.873) if fox else (1.108, 0.88) if dog else (1.241, 0.814)
        if s == 1:
            mass(0, h, n, 0.044 if fox else 0.066 if dog else 0.075, 0.038 if dog else 0.056, 0.037, black)
        mass(0.024 * s, h + 0.004, n + 0.031, 0.009, 0.009, 0.008, (0.002, 0.001, 0.001), 9, 7)
        z0 = 0.903 if dog else 1.058
        rows = []
        for i in range(13):
            z = z0 + (n - z0) * i / 13
            y = h - 0.052 - 0.009 * sin(pi * i / 13)
            rows.append((surface(s, y, z), y, z, 0.004 * sin(pi * i / 13) + 0.001))
        curve(rows, black)
        if dog:
            k = 1.36 if fox else 1
            limb(
                s,
                [
                    (1.038, 0.785, 0.107, 0.041, 0.013),
                    (1 + 0.104 * k, 0.767, 0.116, 0.032, 0.011),
                    (1 + 0.175 * k, 0.730, 0.131, 0.003, 0.004),
                ],
                (0.132, 0.066, 0.047),
            )
            for j in range(171):
                z = rng.uniform(0.562, 0.798)
                y = rng.uniform(0.756, 0.922)
                x = surface(s, y, z)
                limb(
                    s,
                    [
                        (y, z, abs(x) - 0.006, 0.011, 0.029),
                        (y - 0.036, z - 0.032, abs(x) + 0.007, 0.003, 0.008),
                        (y - 0.062 * rng.uniform(0.8, 1.6), z - 0.076, abs(x) + 0.016, 0.001, 0.001),
                    ],
                    mix(cream, (0.107, 0.064, 0.043), (y - 0.75) * 5),
                    4,
                )
        else:
            for z in [0.43, -0.534]:
                for j in range(-2, 3):
                    a = 0.229 * s + 0.04 * j
                    curve(
                        [
                            (a, 0.048, z + 0.241, 0.014),
                            (a, 0.041, z + 0.289, 0.011),
                            (a, 0.015, z + 0.315, 0.002),
                        ],
                        black,
                    )
    if boar:
        if s == 1:
            mass(0, 0.448, 1.182, 0.114, 0.098, 0.039, (0.093, 0.049, 0.043))
        mass(0.048 * s, 0.466, 1.216, 0.018, 0.027, 0.008, black, 11, 7)
        curve(
            [
                (0.113 * s, 0.413, 0.959, 0.026),
                (0.167 * s, 0.421, 1.001, 0.028),
                (0.206 * s, 0.47, 1.018, 0.022),
                (0.216 * s, 0.543, 1, 0.012),
                (0.206 * s, 0.59, 0.966, 0.001),
            ],
            cream,
            12,
        )
        for f in [-1, 1]:
            z = 0.4 if f == 1 else -0.56
            for k in [-1, 1]:
                a = 0.19 + k * 0.034
                limb(
                    s,
                    [
                        (0.001, z + 0.041, a, 0.033, 0.066),
                        (0.035, z + 0.042, a, 0.036, 0.073),
                        (0.101, z, a, 0.024, 0.044),
                    ],
                    black,
                    10,
                )
    if reptile:
        mass(0.061 * s, 0.224, 1.341, 0.021, 0.011, 0.026, black)
        rows = []
        for j in range(27):
            z = 0.8 + 0.59 * j / 26
            y = 0.151 + 0.012 * cos(j * 0.51)
            x = surface(s, y, z)
            rows.append((x, y, z, 0.007))
            if j % 2 == 1:
                limb(
                    s,
                    [
                        (y + 0.023, z, abs(x) - 0.005, 0.011, 0.012),
                        (y, z, abs(x) + 0.006, 0.009, 0.009),
                        (y - 0.02 - 0.014 * sin(j * 7), z - 0.008, abs(x), 0.001, 0.001),
                    ],
                    cream,
                    7,
                )
        curve(rows, black)
        for j in range(26):
            z = 0.599 - j * 0.088
            for k in [0, 1]:
                x = (0.048 + 0.092 * k) * min(1, max(0.08, (z + 1.79) * 0.85))
                ok, p, _, _ = o.ray_cast((x, -z, 2), (0, 0, -1))
                if not ok:
                    continue
                h = p.z
                limb(
                    s,
                    [
                        (h - 0.025, z, x, 0.039, 0.056),
                        (h + 0.012, z, x, 0.03, 0.046),
                        (h + 0.037 + 0.014 * sin(j * 0.7), z - 0.031, x, 0.004, 0.015),
                    ],
                    (0.097, 0.107, 0.069),
                    6,
                )
if boar:
    for j in range(310):
        x = rng.uniform(-0.135, 0.135)
        z = rng.uniform(-0.66, 0.512)
        ok, p, _, _ = o.ray_cast((x, -z, 2), (0, 0, -1))
        if not ok:
            continue
        h = p.z
        loft(
            [
                (x, h - 0.015, z, 0.013, 0.024),
                (x, h + 0.009, z - 0.022, 0.009, 0.018),
                (x, h + 0.026 * rng.random() + 0.015, z - 0.057, 0.001, 0.001),
            ],
            rng.choice(
                [
                    (0.064, 0.037, 0.021),
                    (0.127, 0.079, 0.047),
                    (0.118, 0.132, 0.066) if boar else (0.262, 0.156, 0.081),
                ]
            ),
            n=4,
        )
if bear:
    fibres = {}
    # Pelos de guarda anclados al remallado. Prolongar el manto de la cruz sobre el cuello.
    for s in (-1, 1):
        for j in range(490):
            y = rng.uniform(0.36, 1.235)
            z = rng.uniform(-0.806, 0.894)
            ok, p, n, _ = o.ray_cast((s * 2, -z, y), (-s, 0, 0))
            if not ok or n.x * s < 0.18 or (z > 0.73 and y < 0.824):
                continue
            for k in range(12):
                fibres[len(points) + k] = n.copy()
            u = fur(j, p.x, y, z) * rng.uniform(0.72, 1.11)
            f = 1 if z < 0.21 else -1
            L = rng.uniform(0.023, 0.055) + 0.038 * exp(-(((z - 0.53) / 0.21) ** 2))
            curve(
                [
                    (p.x - 0.009 * s, y, z, 0.007),
                    (p.x + 0.008 * s, y - L * 0.34, z - 0.012 * f, 0.005),
                    (p.x + 0.014 * s, y - L, z - L * 0.48 * f, 0.0009),
                ],
                u,
                4,
            )
detail = build("Detalles")
paint(detail, lambda i, *_: pig[i])
if bear:
    detail.data.normals_split_custom_set_from_vertices(
        [
            v.normal.lerp(fibres[v.index], 0.89).normalized() if v.index in fibres else v.normal
            for v in detail.data.vertices
        ]
    )
# Un primitivo GLB, color lineal al vértice. UV implícitas en coordenadas de reposo.
for a in [o, detail]:
    a.select_set(True)
bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
# Segunda malla independiente para evitar pelo subpíxel en el plano lejano.
if kind in ("lobo", "jabali", "caiman"):
    o.select_set(False)
    far = o.copy()
    far.data = o.data.copy()
    far.name = "Distancia"
    bpy.context.collection.objects.link(far)
    bpy.context.view_layer.objects.active = far
    far.select_set(True)
    mod(far, "DECIMATE", ratio=3100 / sum(len(p.vertices) - 2 for p in far.data.polygons))
    far.data.validate(verbose=True)
    far.data.update()
    o.select_set(True)
out = Path("models") if kind in ["lobo", "jabali", "caiman"] else Path("art05")
bpy.ops.export_scene.gltf(
    filepath=str((out / (kind + "05.glb")).resolve()),
    use_selection=True,
    export_materials="NONE",
    export_vertex_color="ACTIVE",
)
