"""Blender 4.3.2 • Interiores de Los Primeros. Eje vertical Y antes de exportar.
Solo el zócalo de World es sólido. Las variaciones E/O se construyen a medida.
"""

from pathlib import Path
import sys, json, bpy
from math import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
import taller as t
from taller import skin, turn, coin, plank, line, rand, rng, oak, cedar, ink, linen, brass, brick, iron

catalog = json.loads((t.out / "silas.json").read_text())
slate, ash, limestone, steel, bronze, glow, coal, red, pine, chart = (
    0x817871,
    0x423E3E,
    0x89857E,
    0x888E94,
    0xAE7850,
    0xFFD18C,
    0xFE4710,
    0x6A2A27,
    0x394E47,
    0xFFDDA1,
)


def face(pts, c):
    i = len(t.v)
    t.v.extend((x, -z, y) for x, y, z in pts)
    t.faces.append(tuple(range(i, len(t.v))))
    t.col.append(c)


def panel(x, y, z, w, h, c):
    face(
        [
            (x - w / 2, y - h / 2, z),
            (x + w / 2, y - h / 2, z),
            (x + w / 2, y + h / 2, z),
            (x - w / 2, y + h / 2, z),
        ],
        c,
    )


def bar(x, y, z, w, h, d, c, rot=0):
    plank(x, y, z, w, h, d, c, rot, 0)


def light(x, y, z, e, hue=(1, 0.56, 0.27)):
    lights.append((Vector((x, -z, y)), e, hue))


def lantern(x, y):
    t.lantern(x, y)
    light(x, y + 0.22, 0.95, 0.66)


def arch(x, y, z, r, w, c, n=13):
    for i in range(n):
        a = i * pi / n + 0.005
        b = (i + 1) * pi / n - 0.005
        skin(
            [
                [(x + k * cos(j), y + k * sin(j), Z) for j, k in [(a, r), (a, r + w), (b, r + w), (b, r)]]
                for Z in [z - 0.09, z + rand(-0.015, 0.01)]
            ],
            c,
        )


def cable(x, y, z, r, w, c, span=1):
    skin(
        [
            [
                (x + (r + w * cos(b)) * cos(a), y + span * (r + w * cos(b)) * sin(a), z + w * sin(b))
                for j in range(5)
                for b in [j * tau / 5]
            ]
            for i in range(17)
            for a in [tau * i / 16]
        ],
        c,
        False,
    )


def prop(key, x, y, z, h, angle=0):
    rows = catalog[key]
    pts = [a[i : i + 3] for _, a in rows for i in range(0, len(a), 3)]
    bounds = [(min(q), max(q)) for q in zip(*pts)]
    s = h / (bounds[1][1] - bounds[1][0])
    for c, a in rows:
        for i in range(0, len(a), 9):
            out = []
            for j in range(i, i + 9, 3):
                u, v, d = [(a[j + k] - sum(b) * 0.5) * s for k, b in enumerate(bounds)]
                if key.startswith(("espada", "martillo")):
                    u, d = d, -u
                out.append((x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle), z + d))
            face(out, c)


def laterals(sign, Z, fn):
    # Lado derecho mira a -X.
    start = len(t.v)
    fn()
    for i in range(start, len(t.v)):
        x, z, y = t.v[i]
        t.v[i] = (sign * (half + z), -Z - sign * x, y)


def shell(name):
    H = 3.55 if name == "lonja" else 2.85
    # Retícula únicamente para muestreo de sombras y radiancia. UV continuas entre parches.
    for i in range(12):
        for j in range(12):
            face(
                [
                    ((half - 0.415) * (a / 6 - 1), 0.053, 0.415 + (length - 0.83) * b / 12)
                    for a, b in [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]
                ],
                ground,
            )

    def wall(w):
        for i in range(ceil(w / 1.2)):
            n = ceil(w / 1.2)
            for j in range(3):
                panel((i + 0.5 - n / 2) * w / n, (j + 0.5) * H / 3, 0.423, w / n, H / 3, wallcolor)
        bar(0, 0.154, 0.47, w, 0.21, 0.095, ash if name == "brann" else cedar)
        bar(0, H - 0.18, 0.49, w, 0.19, 0.135, cedar)

    wall(half * 2 - 0.82)
    for sign in (-1, 1):
        laterals(sign, length / 2, lambda: wall(length - 0.87))
        for z in [1.32, length - 0.98]:
            x = sign * (half - 0.61)
            bar(x, H / 2, z, 0.24, H, 0.24, cedar)
            for h in [0.22, H - 0.51]:
                plank(x, h, z, 0.29, 0.145, 0.29, iron)
                bar(x, h + 0.056, z, 0.31, 0.017, 0.31, bronze)
            bar(x - sign * 0.124, H - 0.45, z, 0.17, 0.77, 0.18, oak, sign * 0.55)
    for z in [1.32, length * 0.56, length - 0.98]:
        bar(0, H - 0.15, z, 2 * half - 0.97, 0.235, 0.21, cedar)


def smith():
    x = 0.43
    # Garganta campaniforme, sillares refractarios y cenicero
    skin(
        [
            [(x + u * w, y, z0) for u, z0 in [(-1, z), (1, z), (1, 0.44), (-1, 0.44)]]
            for y, w, z in [
                (1.74, 1.1, 0.88),
                (2, 1.13, 0.97),
                (2.14, 1.05, 0.94),
                (2.59, 0.48, 0.72),
                (2.89, 0.43, 0.69),
            ]
        ],
        ash,
    )
    panel(x, 1.29, 0.58, 1.95, 1.49, 0x191418)
    for s in [-1, 1]:
        for j in range(4):
            plank(x + s * 0.887, 0.86 + j * 0.18, 0.706, 0.32, 0.178, 0.47, slate)
    arch(x, 1.5, 0.963, 0.735, 0.32, limestone, 15)
    for i in range(3):
        for j in range(5):
            plank(x + (j - 2) * 0.451, 0.16 + i * 0.209, 0.704, 0.448, 0.205, 0.48, slate if i == 2 else ash)
    plank(x, 0.775, 0.717, 2.38, 0.134, 0.55, iron)
    for i in range(12):
        bar(x + (i - 5.5) * 0.123, 0.98, 0.69, 0.038, 0.46, 0.05, iron)
    for i in range(48):
        u = rand(-0.69, 0.69)
        h = 0.85 + 0.105 * (1 - abs(u)) + rand(-0.04, 0.025)
        plank(
            x + u,
            h,
            rand(0.73, 0.907),
            rand(0.069, 0.17),
            rand(0.06, 0.13),
            0.125,
            rng.choice([coal, ash, ink, glow]),
            rand(-0.5, 0.5),
            0,
        )
    for i in range(17):
        u = rand(-0.58, 0.58)
        h = rand(0.14, 0.55) * (1 - abs(u))
        Z = rand(0.72, 0.855)
        skin(
            [
                [(x + u + r * cos(a) + off, 0.95 + j * h, Z - r * sin(a)) for a in [0, 1.57, 3.14, 4.71]]
                for j, r, off in [
                    (0, 0.077, 0),
                    (0.46, 0.036, -0.02),
                    (0.88, 0.009, 0.025),
                    (1, 0.001, 0.012),
                ]
            ],
            rng.choice([coal, 0xFF8421]),
        )
    light(x, 1.15, 0.84, 2.8, (1, 0.24, 0.048))
    light(x, 1.1, 1.58, 1.3, (1, 0.37, 0.09))
    # Bigornia con cuerno cónico, talón, cintura forjada y cepo
    a = -1.52
    turn(a, 0.053, 0.73, [(0, 0.247), (0.063, 0.26), (0.55, 0.21), (0.6, 0.223)], cedar, 11)
    for h in [0.18, 0.55]:
        turn(a, h, 0.73, [(0, 0.237), (0.054, 0.235)], iron)
    skin(
        [
            [(a + u * w, y, 0.73 + v * d) for u, v in [(-1, 1), (1, 1), (1, -1), (-1, -1)]]
            for y, w, d in [
                (0.65, 0.265, 0.166),
                (0.718, 0.236, 0.153),
                (0.763, 0.156, 0.118),
                (0.905, 0.125, 0.095),
                (0.97, 0.2, 0.102),
                (1.04, 0.318, 0.118),
            ]
        ],
        iron,
    )
    plank(a - 0.04, 1.074, 0.73, 0.697, 0.103, 0.257, steel)
    skin(
        [
            [(a + j, 1.12 - r + r * cos(b), 0.73 + r * sin(b)) for i in range(9) for b in [tau * i / 9]]
            for j, r in [(0.23, 0.115), (0.39, 0.091), (0.48, 0.045), (0.673, 0.006)]
        ],
        steel,
    )
    bar(-1.99, 1.83, 0.545, 1.85, 0.106, 0.12, oak)
    for i in range(3):
        prop("martillo_forja", -2.67 + i * 0.5, 1.71, 0.692, 0.68 + i * 0.105, rand(-0.21, 0.21))
    for i in range(3):
        a = 1.98 + i * 0.276
        for s in [-1, 1]:
            bar(a, 1.57, 0.685 + s * 0.021, 0.028, 1, 0.034, steel, s * 0.14)
            bar(a + s * 0.05, 1.065, 0.685, 0.04, 0.109, 0.04, iron, s * 0.46)
        coin(a, 1.24, 0.72, 0.034, bronze, 7)
    plank(2.4, 0.74, 0.72, 1.15, 0.118, 0.52, oak)
    for i in range(6):
        plank(2.16 + i % 2 * 0.34, 0.86 + i // 2 * 0.093, 0.79, 0.32, 0.09, 0.19, steel)
    lantern(-2.87, 0.81)
    bar(-2.8, 0.76, 0.72, 0.62, 0.1, 0.51, cedar)

    def bellows():
        for j in range(5):
            bar(0, 1.1 + 0.125 * j, 0.71, 1.52 - j * 0.09, 0.109, 0.485 - j * 0.042, cedar if j % 2 else ink)
        for s in [-1, 1]:
            bar(s * 0.55, 0.57, 0.67, 0.11, 1, 0.12, oak)
        bar(0, 1.83, 0.65, 2.48, 0.094, 0.1, oak, -0.19)

    laterals(-1, 3.07, bellows)

    def stock():
        for j in range(9):
            h = rand(1.43, 2.03)
            bar(-1 + j * 0.235, 0.064 + h * 0.5, 0.76, 0.076, h, 0.09, steel, rand(-0.09, 0.09))
        for h in [0.42, 1.52]:
            bar(0, h, 0.866, 2.5, 0.09, 0.093, iron)

    laterals(1, 3.4, stock)


def herbs(x, y, z, size, hanging=False):
    for i in range(9):
        k = rand(0.3, 1) * size * (-1 if hanging else 1)
        a = i * 2.399
        dx = cos(a) * size * rand(0.12, 0.52)
        dz = sin(a) * 0.14
        w = size * rand(0.04, 0.096)
        tip = (x + dx, y + k, z + dz)
        foot = (x, y, z)
        l = (x + dx * 0.7 - w, y + k * 0.63, z + dz * 0.82)
        r = (l[0] + 2 * w, l[1], l[2])
        mid = (l[0] + w, l[1] + 0.022, l[2] + 0.051)
        c = rng.choice([0x839554, 0x88AF78, 0x557851, 0x314231, 0xB0A565])
        for b, d in [(foot, l), (l, tip), (tip, r), (r, foot)]:
            face([b, d, mid], c)


def bottle(x, y, r, c):
    turn(
        x,
        y,
        0.707,
        [
            (0, r * 0.8),
            (0.023, r),
            (1.6 * r, r),
            (1.95 * r, 0.4 * r),
            (2.41 * r, 0.4 * r),
            (2.46 * r, 0.54 * r),
            (2.62 * r, 0.48 * r),
        ],
        c,
        8,
    )
    turn(x, y + r * 2.6, 0.707, [(0, 0.36 * r), (0.052, 0.4 * r)], oak, 6)
    panel(x, y + r * 0.857, 0.707 + r * 1.01, 1.05 * r, 0.74 * r, linen)
    panel(x - 0.52 * r, y + 1.55 * r, 0.707 + r * 0.82, 0.16 * r, 0.6 * r, 0xAEDFD8)


def apothecary():
    x = -1.24
    # Retablo de vidrio lechoso y parteluz
    coin(x, 1.59, 0.465, 0.81, 0x91B6B3, 32)
    panel(x, 1.03, 0.493, 1.6, 1.12, 0x91B6B3)
    arch(x, 1.59, 0.612, 0.8, 0.148, bronze)
    for s in [-1, 1]:
        bar(x + s * 0.88, 1.12, 0.566, 0.163, 1.02, 0.16, cedar)
    for i in range(-4, 5):
        h = 1.14 + sqrt(0.81**2 - (i * 0.18) ** 2)
        bar(x + i * 0.18, 0.47 + h / 2, 0.545, 0.064 if i == 0 else 0.024, h, 0.044, iron)
    for i in range(6):
        bar(x, 1.05 + i * 0.212, 0.573, 1.58 if i < 4 else 1.33 - i % 4 * 0.19, 0.027, 0.035, bronze)
    cable(x, 1.89, 0.607, 0.296, 0.022, brass)
    light(x, 1.7, 0.799, 1.16, (0.43, 0.93, 1))
    light(x, 1.53, 2, 1.12, (0.53, 0.81, 0.94))
    for s in [-1, 1]:
        bar(x + 1.03 * s, 0.47, 0.69, 0.14, 0.87, 0.34, cedar)
    plank(x, 0.92, 0.717, 2.52, 0.118, 0.55, oak)
    for a in [-2.2, -1.82, -0.36]:
        t.urn(a, 0.98, 0.727, 0.149, 0x8C4C39)
        herbs(a, 1.297, 0.73, rand(0.48, 0.97))
    turn(
        -1.07,
        0.98,
        0.797,
        [(0, 0.085), (0.03, 0.125), (0.085, 0.156), (0.18, 0.176), (0.193, 0.133), (0.139, 0.063)],
        limestone,
    )
    bar(-1.01, 1.231, 0.82, 0.057, 0.27, 0.055, ash, -0.613)

    def cupboard():
        panel(0, 1.301, 0.45, 2.65, 2.42, ink)
        for a in [-1.32, -0.491, 0.41, 1.32]:
            plank(a, 1.28, 0.678, 0.075, 2.46, 0.413, pine)
        for j in range(5):
            plank(0, 0.797 + j * 0.426, 0.69, 2.853, 0.071, 0.486, pine)
        for j in range(3):
            for i in range(6):
                a = (i - 2.5) * 0.436
                plank(a, 0.217 + j * 0.217, 0.693, 0.423, 0.204, 0.502, oak)
                bar(a, 0.216 + j * 0.217, 0.954, 0.105, 0.041, 0.045, brass)
        for j in range(4):
            for k in range(3):
                for i in range(3):
                    if rng.random() < 0.14:
                        continue
                    a = (k - 1) * 0.875 - 0.044 + (i - 1) * 0.22
                    bottle(
                        a,
                        0.835 + 0.426 * j,
                        rand(0.062, 0.103),
                        rng.choice([0x308077, 0x934135, 0x8CAABB, 0xC1894E, 0x41918D]),
                    )

    start = len(t.v)
    cupboard()
    for i in range(start, len(t.v)):
        a, b, c = t.v[i]
        t.v[i] = (a + 1.611, b, c)
    for j in range(7):
        a = -2.85 + j * 0.475
        bar(a, 2.557, 0.808, 0.013, 0.556, 0.014, linen)
        herbs(a, 2.42, 0.823, rand(0.328, 0.716), True)
    lantern(0.74, 0.837)
    light(2.26, 1.66, 1.37, 0.84)
    for sign in [-1, 1]:

        def row():
            plank(0, 0.61, 0.725, 2.42, 0.072, 0.495, pine)
            for a in [-1, 1]:
                bar(a, 0.317, 0.72, 0.127, 0.586, 0.32, cedar)
            for a in [-0.84, -0.28, 0.364, 0.948]:
                t.urn(a, 0.647, 0.713, 0.184, bronze)
                herbs(a, 1.011, 0.718, rand(0.49, 1.18))

        laterals(sign, 3.2, row)


def scroll(x, y, z, r, h):
    turn(x, y, z, [(0, r), (h, r)], linen, 8)
    turn(x, y + h * 0.38, z, [(0, r + 0.007), (0.072, r + 0.007)], red, 8)
    coin(x, y + h * 0.38, z + r, 0.032, brass, 7)


def expedition():
    panel(0.44, 1.603, 0.594, 2.356, 1.861, chart)
    for s in [-1, 1]:
        bar(0.44, 1.603 + s * 0.91, 0.62, 2.59, 0.057, 0.063, bronze)
        for b in [-1, 1]:
            coin(0.44 + 1.09 * b, 1.604 + s * 0.806, 0.609, 0.043, brass, 7)
    for i in range(3):
        a = -2.513 + i * 0.561
        cable(a, 1.761, 0.68, 0.226, 0.03, linen, 1.793)
        cable(a + 0.017, 1.744, 0.731, 0.193, 0.029, bronze, 2.34)
        bar(a, 2.186, 0.719, 0.084, 0.162, 0.254, cedar)
    bar(-1.924, 2.272, 0.53, 1.993, 0.09, 0.164, oak)
    # Mesa de campaña de tijera
    for a in [-2.538, 0.992]:
        for s in [-1, 1]:
            bar(a, 0.469, 0.702 + s * 0.087, 0.104, 1.017, 0.107, oak, s * 0.571)
        coin(a, 0.469, 0.794, 0.061, bronze)
    plank(-0.713, 0.95, 0.723, 4.411, 0.143, 0.545, oak)
    for j in range(6):
        scroll(-0.79 + j * 0.156, 1.024, 0.735, 0.071, rand(0.266, 0.571))
    lantern(1.186, 1.024)
    # Astrolabio
    x = -1.875
    turn(x, 1.023, 0.759, [(0, 0.19), (0.06, 0.172), (0.09, 0.058), (0.22, 0.045)], bronze)
    for k in [1, 0.887, 0.651]:
        cable(x, 1.535, 0.736, 0.314 * k, 0.016, brass)
    for i in range(16):
        a = i * pi / 8
        bar(x + 0.3 * cos(a), 1.535 + 0.3 * sin(a), 0.751, 0.071, 0.013, 0.027, brass, a)
    coin(x, 1.535, 0.742, 0.068, bronze)
    bar(x, 1.535, 0.779, 0.84, 0.026, 0.03, brass, 0.7)
    light(x, 1.5, 1.38, 1.39)

    def luggage():
        for a in [-0.57, 0.57]:
            skin(
                [
                    [(a + w * s, y, 0.72 + d * u) for s, u in [(-1, 1), (1, 1), (1, -1), (-1, -1)]]
                    for w, y, d in [
                        (0.229, 0.056, 0.154),
                        (0.342, 0.194, 0.232),
                        (0.305, 0.618, 0.205),
                        (0.209, 0.82, 0.135),
                    ]
                ],
                pine,
            )
            plank(a, 0.64, 0.929, 0.549, 0.284, 0.066, oak)
            for s in [-1, 1]:
                bar(a + s * 0.169, 0.436, 0.972, 0.052, 0.569, 0.024, cedar)
                bar(a + s * 0.169, 0.486, 0.988, 0.077, 0.061, 0.018, brass)
            scroll(a + 0.43, 0.061, 0.748, 0.073, 0.88)

    start = len(t.v)
    luggage()
    for i in range(start, len(t.v)):
        a, b, c = t.v[i]
        t.v[i] = (a + 2.057, b, c)
    laterals(-1, 2.84, luggage)
    for j in range(3):
        scroll(2.981 + j * 0.148, 0.055, 0.764, 0.072, rand(0.79, 1.45))

    def path():
        panel(0, 1.412, 0.52, 1.63, 1.536, chart)
        for i in [-1, 1]:
            bar(0, 1.412 + i * 0.769, 0.55, 1.83, 0.061, 0.082, oak)

    laterals(1, 3.67, path)


def armory():
    for a in [-1.789, 0, 1.789]:
        for i in range(10):
            u = (i - 4.5) * 0.126
            h = 1.81 - abs(u) * 0.693
            panel(a + u, 2.631 - h / 2, 0.511 + 0.047 * cos(i * 2.433), 0.128, h, red if a else pine)
        bar(a, 2.655, 0.584, 1.512, 0.078, 0.073, bronze)
        plank(a, 0.708, 0.723, 1.376, 0.134, 0.529, oak)
        for s in [-1, 1]:
            bar(a + s * 0.474, 0.374, 0.702, 0.146, 0.681, 0.348, cedar)
        bar(a, 1.354, 0.631, 0.095, 1.301, 0.131, oak)
        light(a, 1.948, 1.363, 0.61, (0.88, 0.925, 1))
    prop("alpha", 0, 1.371, 0.75, 0.765)
    prop("casco_brann", 0, 2.022, 0.757, 0.394)
    prop("escudo_cometa", -1.789, 1.693, 0.821, 1.119)
    prop("escudo_tablas", 1.789, 1.689, 0.816, 0.954)
    for x in [-2.482, 2.482]:
        prop("espada_peregrino", x, 1.514, 0.796, 1.347, pi)
    for sign in [-1, 1]:

        def rack():
            for i in [-1, 0, 1]:
                panel(i * 0.832, 1.163, 0.459, 0.823, 2.15, cedar)
                bar(i * 0.832, 2.26, 0.526, 0.813, 0.119, 0.132, bronze)
            for h in [0.369, 1.423]:
                bar(0, h, 0.579, 2.51, 0.114, 0.211, oak)
            for sign in [-1, 1]:
                panel(sign * 0.828, 1.223, 0.694, 0.468, 1.712, red)
                face(
                    [
                        (sign * 0.828 - 0.234, 0.367, 0.694),
                        (sign * 0.828 + 0.234, 0.367, 0.694),
                        (sign * 0.828, 0.18, 0.694),
                    ],
                    red,
                )
                coin(sign * 0.828, 1.311, 0.728, 0.15, bronze, 8)
            for i in range(1):
                prop("espada_peregrino", 0, 1.052, 0.724, 1.547, pi + 0.154)

        laterals(sign, 2.63, rack)
        lantern(sign * 0.549, 0.778)


def market():
    for j in range(3):
        plank(0, 0.477 + j * 0.564, 0.731, 3.8, 0.12, 0.476, cedar)
        for i in range(-4, 5):
            a = i * 0.391
            if i == 0 or rng.random() < 0.21:
                continue
            if j == 0:
                turn(
                    a,
                    0.537,
                    0.73,
                    [(0, 0.11), (0.17, 0.151), (0.27, 0.088), (0.31, 0.098)],
                    bronze if i % 2 else pine,
                    7,
                )
            if j == 1:
                bottle(a, 1.1, 0.138, 0x437954 if i < 0 else 0x952F24)
            if j == 2:
                scroll(a, 1.663, 0.759, 0.104, rand(0.31, 0.56))
    light(-0.732, 1.4, 1.45, 0.58)
    light(0.732, 1.4, 1.45, 0.58)
    for a in [-1.77, 1.77]:
        bar(a, 1.345, 0.67, 0.133, 2.61, 0.376, oak)
        lantern(a * 0.738, 2.315)
    plank(0, 2.241, 0.713, 4.4, 0.142, 0.494, oak)
    # Balanza del cambista
    bar(0, 2.795, 0.694, 2.019, 0.063, 0.071, brass, 0.085)
    coin(0, 2.795, 0.776, 0.16, brass)
    for s in [-1, 1]:
        for j in [-1, 1]:
            line(
                (0.919 * s, 2.795 + 0.085 * s, 0.772),
                (0.919 * s + 0.212 * j, 2.453 + 0.085 * s, 0.772),
                0.019,
                brass,
            )
        turn(0.919 * s, 2.396 + 0.085 * s, 0.746, [(0, 0.079), (0.068, 0.224), (0.103, 0.222)], brass)

        def freight():
            for i in range(3):
                for j in range(4 - i):
                    if s < 0 and i == 2:
                        continue
                    a = (j - 1.5 + i * 0.5) * 0.732
                    y = 0.36 + i * 0.619
                    bar(a, y, 0.686, 0.701, 0.597, 0.423, oak)
                    bar(a, y, 0.92, 0.778, 0.08, 0.04, cedar, 0.641)
                    for b in [-1, 1]:
                        bar(a + 0.284 * b, y, 0.935, 0.052, 0.59, 0.056, bronze)

        p = len(t.v)
        freight()
        for i in range(p, len(t.v)):
            a, b, c = t.v[i]
            t.v[i] = (a + 3.474 * s, b, c)
        laterals(s, 4.75, freight)
        for j in range(3):
            X = s * (half - 0.729)
            Z = 1.848 + j * 0.571
            turn(X, 0.053, Z, [(0, 0.2), (0.371, 0.256), (0.68, 0.21)], oak, 8)
            for h in [0.139, 0.607]:
                turn(X, h, Z, [(0, 0.238), (0.048, 0.238)], iron, 8)
        light(s * 3, 1.3, 1.357, 1.1)


def bake(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(t.v, [], t.faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    atlas = mesh.color_attributes.new(name="COLOR_0", type="BYTE_COLOR", domain="CORNER")
    uv = mesh.uv_layers.new()
    tree = BVHTree.FromPolygons(t.v, t.faces)
    dirs = [
        Vector((cos(i * 2.4) * sqrt(1 - j * j), sin(i * 2.4) * sqrt(1 - j * j), j))
        for i in range(24)
        for j in [(i - 11.5) / 12]
    ]
    for f, c in zip(mesh.polygons, t.col):
        n = f.normal
        rays = [d for d in dirs if n.dot(d) > 0.035]
        pig = t.tone(c, rand(0.951, 1.013))
        tile = 0 if c in [ash, limestone, slate] else 1 if c in [oak, cedar] else 3 if c == chart else 2
        axes = sorted(range(3), key=lambda j: abs(n[j]))[:2]
        axes.sort()
        pts = [mesh.vertices[i].co for i in f.vertices]
        lo = [min(p[j] for p in pts) for j in axes]
        delta = [max(0.001, max(p[j] for p in pts) - l) for j, l in zip(axes, lo)]
        for li, pt in zip(f.loop_indices, pts):
            p = pt.lerp(f.center, 0.06) + n * 0.003
            occ = sum(tree.ray_cast(p, d, 0.365)[0] is not None for d in rays) / max(1, len(rays))
            irradiance = [
                (0.366 - 0.124 * n.y + 0.159 * n.z) * (1 - 0.86 * occ) * min(1, 0.49 + p.z) for j in range(3)
            ]
            for pos, w, hue in lights:
                offset = pos - p
                shadow = 0.31 if tree.ray_cast(p, offset, max(0.01, offset.length - 0.09))[0] else 1
                k = (
                    shadow
                    * w
                    * (0.34 + 0.66 * max(0, n.dot(offset.normalized())))
                    * (1 - 0.67 * occ)
                    / (0.304 + offset.length_squared)
                )
                for j in range(3):
                    irradiance[j] += hue[j] * k
            mask = 1
            if f.index < 144:
                edge = min(half - abs(pt.x), -pt.y, length + pt.y)
                mask = min(1, max(0.12, (edge - 0.54) * 0.98))
            if name.startswith("brann") and pt.y > -0.99 and abs(pt.x - 0.43) < 1.17:
                mask *= min(1, 0.23 + 1.23 * abs(pt.x - 0.43) + abs(pt.z - 1.6) * 0.67)
            color = [a * b * mask for a, b in zip(pig, irradiance)]
            if c == linen and name.startswith("teo"):
                color = [max(a, b * 0.47) for a, b in zip(color, pig)]
            if c in [coal, glow, 0xFF8421, 0xFFE399, 0x91B6B3]:
                color = t.tone(c, 1.49)
                if name == "brann" and c in [coal, 0xFF8421]:
                    hot = max(0, min(1, (pt.z - 0.993) * 3.54))
                    color = (1 - 0.81 * hot, 0.48 * (1 - hot) ** 3, 0.036 * (1 - hot))
            atlas.data[li].color = (*color, 1)
            a, b = [(pt[j] - l) / d for j, l, d in zip(axes, lo, delta)]
            if f.index < 144:
                # Celdas enteras, sin discontinuidad dentro de un polígono.
                a = (pt.x + half - 0.415) / (half * 2 - 0.83) * 3 - floor(
                    (f.center.x + half - 0.415) / (half * 2 - 0.83) * 3
                )
                b = (pt.y + length - 0.415) / (length - 0.83) * 3 - floor(
                    (f.center.y + length - 0.415) / (length - 0.83) * 3
                )
            elif tile != 3:
                a *= min(1, delta[0] * 0.631)
                b *= min(1, delta[1] * 0.631)
                if tile == 1 and delta[0] > delta[1]:
                    a, b = b, a
                if max(delta) < 0.235:
                    a, b = 0.32, 0.6
            uv.data[li].uv = ((tile % 2 + 0.019 + 0.962 * a) * 0.5, 1 - (tile // 2 + 0.981 - 0.962 * b) * 0.5)
    mesh.calc_loop_triangles()
    print("Presupuesto", name, len(mesh.loop_triangles))
    bpy.ops.export_scene.gltf(
        filepath=str(t.out / (name + ".glb")),
        export_materials="NONE",
        export_normals=False,
        export_vertex_color="ACTIVE",
    )


for name, fn, W, L, wallcolor, floor_tone in [
    ("brann", smith, 8, 8, ash, slate),
    ("mara", apothecary, 8, 8, pine, oak),
    ("teo", expedition, 9, 7, cedar, oak),
    ("silas", armory, 7, 8, slate, ash),
    ("lonja", market, 13, 10, cedar, oak),
]:
    for width, length, ext in [(W, L, "")] + ([(L, W, "-ew")] if W != L else []):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        half = width / 2
        ground = floor_tone
        rng.seed(123)
        t.v, t.faces, t.col, t.lamps, lights = [], [], [], [], []
        light(0, 2, length - 1, 3.71, (0.68, 0.78, 1))
        shell(name)
        fn()
        bake(name + ext)
