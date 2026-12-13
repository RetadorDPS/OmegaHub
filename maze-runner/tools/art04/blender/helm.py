"""Yelmo de la Pleamar. Coordenadas en mm, relativas al hueso de la cabeza.
Un solo grupo de vértices para acero pavonado, latón, esmalte y ranuras."""

name = "Pleamar"
panels = 24 if low else 48
blue = color("435768")
night = color("172530")
black = color("05090c")
gold = color("edbf77")
bronze = color("ae7845")
teal = color("147774")
pearl = color("78e6d9")
unit = 0.001


def line(path, r, c=gold, axis=(0, 1, 0)):
    pts = [V(p) * unit for p in path]
    if isinstance(r, list):
        w = [unit * k for k in r]
    else:
        w = unit * r
    spine(name, pts, w, c, 4 if low else 7, axis)


def gem(p, r, c):
    oval(name, V(p) * unit, V(r) * unit, c, 8 if low else 14, 5 if low else 8)


def sheet(parts, paint):
    def shape(a, t, j):
        return V(parts[j](a)) * unit

    grid(name, len(parts), panels, shape, lambda u, t, j: paint(u * tau, j), tile=(2, 1))


def border(fn, r, c=gold):
    line([fn(i * tau / panels) for i in range(panels + 1)], r, c)


def ridge(a):
    return max(0, cos(a)) ** 16


# La línea de visión cae hacia el centro y se estrecha en las sienes.
def orbit(a):
    return 40 + 23 * abs(sin(a)) - 4 * ridge(a) - 34 * max(0, -cos(a))


def brow(a):
    return (105 * sin(a), orbit(a) + 5, 121 * cos(a) + 17 * ridge(a))


def lip(a):
    return (104 * sin(a), orbit(a) - 5 - 7 * max(0, cos(a)) ** 2, 116 * cos(a) + 19 * ridge(a))


# Calota de ocho nervios. El borde superior sobresale para dar sombra al visor.
def dome(j):
    def point(a):
        u = (0, 0.06, 0.24, 0.46, 0.65, 0.81, 0.94, 1)[j]
        w = (105, 107, 103, 95, 82, 60, 28, 0.15)[j]
        fluting = 1 + 0.024 * cos(8 * a) * sin(pi * u)
        x = w * fluting * sin(a)
        y = (orbit(a) + 5) * (1 - u) ** 2 + 187 * (1 - (1 - u) ** 2) - 18 * u * (1 - u)
        z = -18 * u + 1.134 * w * fluting * cos(a) + (16 - 24 * u) * ridge(a) * (1 - u)
        return x, y, z

    return point


sheet(
    [brow] + [dome(j) for j in range(1, 8)],
    lambda a, j: shade(blue, 0.61 + 0.43 * sin(j * 0.47) + 0.10 * cos(a * 8)),
)
border(brow, 3.8)
border(dome(1), 1.25, bronze)
# Banda interior opaca que sustituye por completo al rostro.
sheet(
    [
        brow,
        lambda a: (95 * sin(a), orbit(a) + 14, 99 * cos(a) + 7 * ridge(a)),
        lambda a: (96 * sin(a), orbit(a), 107 * cos(a) + 6 * ridge(a)),
        lambda a: (95 * sin(a), orbit(a) - 28, 96 * cos(a) + 8 * ridge(a)),
        lip,
    ],
    lambda a, j: black,
)


# Babera afilada y refuerzo del mentón.
def jaw(j):
    def point(a):
        u = (0, 0.12, 0.43, 0.70, 0.90, 1)[j]
        w = (104, 106, 100, 92, 81, 77)[j]
        depth = (116, 120, 119, 111, 102, 91)[j]
        front = max(0, cos(a))
        y = (orbit(a) - 5 - 7 * front**2) * (1 - u) + (-58 - 34 * front**4) * u
        z = depth * cos(a) + ridge(a) * (19 + 10 * sin(pi * u)) - 4 * u
        return w * sin(a), y, z

    return point


sheet(
    [jaw(i) for i in range(6)],
    lambda a, j: shade(blue, (0.44, 0.95, 1, 0.82, 0.59, 0.22)[j] * (1 - 0.29 * abs(sin(4 * a)))),
)
border(lip, 2.1, bronze)
border(jaw(4), 2.6)
# Cerrar los cortes de la calota y de la barbilla para las vistas desde abajo.
sheet(
    [
        jaw(5),
        lambda a: (62 * sin(a), -63, 67 * cos(a)),
        lambda a: (58 * sin(a), -105, 57 * cos(a)),
        lambda a: (0, -106, 0),
    ],
    lambda a, j: night,
)
sheet([dome(7), lambda a: (0, 187, -18)], lambda a, j: blue)
line([jaw(i)(0) for i in range(6)], [2.5, 3.6, 4.2, 3.1, 2.2, 1.3], gold, (1, 0, 0))
# Tramos superpuestos en la nuca.
for j in range(3):

    def skirt(a, t, i):
        a = (a - pi) * 0.32
        x = (104 + 5 * t) * sin(a)
        return V((x, 39 - j * 24 - 34 * t + abs(x) * 0.25, -(119 + 9 * t - 4 * j) * cos(a) - 8)) * unit

    grid(name, 3, panels // 2 + 1, skirt, lambda u, t, i: shade(blue, 0.52 + 0.56 * t), False)
    line(
        [V(skirt(i * tau / (panels // 2), 1, 0)) / unit for i in range(panels // 2 + 1)],
        2,
        bronze if j == 1 else gold,
    )

for s in (-1, 1):
    # Dos reflejos breves dentro de las ranuras, sin ojos ni luces puntuales.
    eye = []
    for j in range(7):
        a = s * (0.15 + 0.62 * j / 6)
        eye.append((97 * sin(a), orbit(a) - 2.5, 108 * cos(a) + 6 * ridge(a)))
    line(eye, [0.2, 1.2, 2, 2.2, 1.7, 0.9, 0.15], pearl)
    # Respiraderos incrustados en las mejillas, siguiendo el perfil real de la placa.
    for i in range(4):
        pts = []
        for j in range(4):
            a = s * (0.23 + 0.137 * i + 0.034 * j)
            z = V(jaw(2)(a)).lerp(V(jaw(3)(a)), j / 3)
            z += V((s * 0.7, 0, 0.4))
            pts.append(z)
        line(pts, [0.7, 3.3, 2.6, 0.4], black, (1, 0, 0))
    # Refuerzo curvo de la ceja y pliegues de la corona.
    for i in range(1 if low else 3):
        curve = []
        for j in range(11):
            a = s * (0.04 + 1.32 * j / 10)
            pt = V(dome(1)(a)).lerp(V(dome(2)(a)), (0.84 - 0.73 * j / 10) * (i + 1) / 3)
            curve.append(pt + V((sin(a) * 2, 0, cos(a) * 2)))
        line(curve, [0.4] + [1.9 if i == 0 else 1.15] * 9 + [0.3], gold)
    # Aletas de bronce con plumas de esmalte en relieve, rematadas en punta.
    for j in range(3):
        n = 6 if low else 10

        def foil(t, v):
            x = s * (103 + 15 * t + 16 * t * t + 4 * j + 4 * sin(pi * v))
            z = 19 - 152 * t + 14 * j * t
            y = 41 - j * 19 + 49 * t + (83 - 22 * j) * t * t + (v - 0.5) * 35 * (1 - t * t)
            return V((x, y, z))

        grid(
            name,
            3,
            n + 1,
            lambda a, v, i: foil(a / tau, v) * unit,
            lambda u, v, i: shade(teal if j == 0 else blue, (0.36, 1.43, 0.67)[i]),
            False,
        )
        line([foil(k / n, 1) for k in range(n + 1)], [2.6 * (1 - k / n) + 0.25 for k in range(n + 1)], gold)
        if not low:
            line([foil(k / n, 0.48) for k in range(n + 1)], 1.2, bronze)
    gem((s * 106, 35, 6), (10, 32, 28), night)
    gem((s * 113, 35, 6), (8, 25, 22), gold)
    gem((s * 118, 35, 6), (6, 20, 17), teal)
    gem((s * 122, 35, 6), (5, 11, 8), pearl)

# Cresta de quilla en forma de ola, continuada hasta la nuca.
keel = [
    (0, 40, 140),
    (0, 66, 144),
    (0, 111, 135),
    (0, 159, 111),
    (0, 201, 57),
    (0, 222, -20),
    (0, 211, -91),
    (0, 174, -153),
]
lower = [
    (0, 48, 124),
    (0, 65, 117),
    (0, 101, 103),
    (0, 142, 85),
    (0, 170, 32),
    (0, 179, -21),
    (0, 163, -67),
    (0, 174, -153),
]
for s in (-1, 1):

    def lateral(a, v, i):
        j = round(a / tau * (len(keel) - 1))
        p = V(lower[j]).lerp(V(keel[j]), v)
        p.x = s * (1 - v) * (19 if j < 4 else 11)
        return p * unit

    grid(name, 3, len(keel), lateral, lambda u, v, i: [bronze, teal, gold][i], False)
    line([V(lateral(j * tau / 7, 0.46, 0)) / unit for j in range(8)], [2, 3, 3, 3, 3, 2, 2, 0.1], gold)
line(keel, [0.6, 4, 5, 4, 4, 3.6, 2, 0.3], gold, (1, 0, 0))
gem((0, 91, 140), (15, 25, 7), gold)
gem((0, 91, 145), (10, 20, 5), teal)
gem((0, 92, 149), (5, 13, 3), pearl)

# Espina de la nuca: prolonga la cresta hasta la última lama.
line(
    [
        (0, 166, -88),
        (0, 134, -115),
        (0, 72, -130),
        (0, 39, -131),
        (0, 11, -139),
        (0, -18, -137),
        (0, -40, -133),
    ],
    [1, 3, 4, 6, 9, 7, 1],
    bronze,
    (1, 0, 0),
)
gem((0, 10, -139), (7, 13, 4), pearl)
