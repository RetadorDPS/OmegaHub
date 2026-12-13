# Oruvia, nautilo de estuario. Concha de crecimiento logarítmico, sifones y ocho brazos.
N = 14 if low else 24
ivory = color("e6cca2")
iron = color("2c4441")
brass = color("ba8951")
sea = color("226164")
wine = color("864236")


def coil(t):
    a = 4.18 + 10.9 * t
    r = 0.23 * exp(2.013 * t)
    return (0.0, 3.51 + r * cos(a), -0.84 + r * sin(a)), (r * 1.04, r * 0.734)


path = []
rad = []
for j in range(92 if low else 188):
    t = j / (91 if low else 187)
    o, r = coil(t)
    path.append(o)
    rad.append(r)


def patina(u, t, i):
    a = sin(t * 154 - 3 * cos(u * tau * 2) + sin(t * 41))
    return mix(shade(ivory, 0.65 + 0.29 * t), shade(wine, 0.75 + 0.23 * cos(23 * t)), clamp((a - 0.25) * 1.8))


spine("shell__scales", path, rad, patina, N + 4)
for s in [-1, 1]:
    points = []
    for j, p in enumerate(path):
        a, d = rad[j]
        points.append((s * a, p[1], p[2]))
    spine("shell__gold", points, 0.035, brass, 5, (0, 1, 0))
for i in range(17):
    t = 0.531 + i * 0.0284
    o, (a, d) = coil(t)
    a0 = 4.18 + t * 10.9
    pts = []
    for j in range(N + 1):
        u = tau * j / N
        pts.append((a * cos(u), o[1] + d * sin(u) * cos(a0), o[2] + d * sin(u) * sin(a0)))
    spine("shell__bone", pts, 0.031 + i * 0.0013, shade(ivory, 0.68 + i * 0.014), 5, (0, 1, 0))
    if i >= 6:
        for s in [-1, 1]:
            spine(
                "shell__bone",
                [
                    (s * a * 0.42, o[1] + k * d * cos(a0) + u, o[2] + k * d * sin(a0) - u)
                    for k, u in [(0.74, 0), (1.05, 0), (1.42, 0.16), (1.52, 0.46)]
                ],
                [0.193, 0.175, 0.094, 0.001],
                ivory,
                8,
            )
# El manto cefálico cae en pliegues, con un borde calcificado
loft(
    "mask__scales",
    [
        (0, y, z, w, d)
        for y, z, w, d in [
            (0.61, 0.12, 0.65, 0.47),
            (1.15, 0.42, 1.076, 0.814),
            (1.68, 0.56, 1.43, 0.928),
            (2.3, 0.51, 1.61, 1.088),
            (2.91, 0.427, 1.52, 1.2),
            (3.43, 0.307, 1.178, 0.97),
            (3.96, -0.24, 0.61, 0.746),
            (4.07, -0.38, 0.22, 0.33),
        ]
    ],
    lambda u, t, j: shade(sea, 0.84 + 0.33 * sin(15 * u * tau)),
    N * 2,
    lambda a, t, j, p: (p[0], p[1] - 0.19 * cos(a * 3), p[2] + 0.066 * sin(a * 22)),
    (6, 4),
)
for s in [-1, 1]:
    for j in range(4):
        spine(
            "mask__bone",
            [
                (0.12 * s, 2.362 + j * 0.136, 1.552),
                (0.47 * s, 2.665 + j * 0.153, 1.612),
                (0.91 * s, 2.948 + j * 0.151, 1.33),
                (1.443 * s, 3.294 + j * 0.129, 0.73),
                (1.72 * s, 3.94 + j * 0.18, 0.23 - j * 0.281),
            ],
            [0.062, 0.137, 0.188, 0.128, 0.004],
            ivory if j % 2 else brass,
            10,
            flat=0.61,
        )
    for j in range(6):
        spine(
            "mask__scales",
            [
                (1.161 * s, 2.72 - j * 0.214, 0.577),
                (1.724 * s, 2.926 - j * 0.217, 0.35),
                (2.425 * s, 3.35 - j * 0.28, -0.35),
                (2.762 * s, 3.67 - j * 0.26, -1.23),
            ],
            [0.262, 0.193, 0.111, 0.002],
            wine if j % 2 else iron,
            8,
            flat=0.43,
        )
    oval("mask__bone", (0.797 * s, 2.51, 1.316), (0.594, 0.526, 0.412), color("132326"), N, 12)
    oval("mask__light", (0.797 * s, 2.51, 1.427), (0.448, 0.193, 0.386), color("a9d8b7"), N, 10)
    oval("mask__bone", (0.797 * s, 2.51, 1.783), (0.162, 0.091, 0.051), color("071722"), 14, 7)
    for j in range(7):
        a = j * 0.451 + 0.247
        oval(
            "mask__gold",
            (0.793 * s + 0.533 * cos(a), 2.51 - 0.502 * sin(a), 1.643),
            (0.056, 0.067, 0.067),
            brass,
            7,
            5,
        )
    spine(
        "mask__bone",
        [
            (s * 0.246, 2.167, 1.45),
            (s * 0.394, 1.867, 1.705),
            (s * 0.286, 1.414, 1.764),
            (0.038 * s, 1.087, 1.64),
        ],
        [0.25, 0.25, 0.147, 0.002],
        ivory,
        10,
    )
    for j in range(4):
        path = []
        rr = []
        for k in range(24):
            t = k / 23
            a = pi * 0.48 * t
            x = s * ((0.53 + j * 0.256) * cos(t) + (0.7 + j * 0.52) * sin(a) + 0.458 * sin(t * 7 + j))
            y = (
                (1.61 + j * 0.074) * (1 - t) ** 3
                + 0.134
                + 0.28 * t
                + (0.53 + 0.33 * j) * t**3 * (1 + 0.73 * sin(t * 7 - j))
            )
            z = 1.124 - j * 0.332 + (1.556 - j * 0.53) * sin(a) + 0.52 * sin(t * 5.6 + j) + t * t * 0.56
            path.append((x, y, z))
            rr.append(0.038 + 0.333 * (1 - t))
            if k % 2 == 0 and k > 2:
                r = rr[-1] * 0.365
                oval(
                    "arms__bone",
                    (x, y + 0.016, z + rr[-1] * 0.85),
                    (r, r, r * 0.75),
                    shade(ivory, 0.74),
                    7,
                    4,
                )
        spine("arms__scales", path, rr, lambda u, t, i: mix(sea, wine, t**1.8), N - 3, (0, 0, 1))
    for j in range(3):
        spine(
            "arms__bone",
            [
                (0.92 * s, 1.82 - j * 0.17, 0.945),
                (1.46 * s, 1.92 - j * 0.21, 1.51),
                (1.99 * s, 1.736 - j * 0.27, 1.943),
                (2.36 * s, 1.75 - j * 0.33, 2.09),
                (2.666 * s, 1.99 - j * 0.31, 2.173),
            ],
            [0.082, 0.064, 0.043, 0.028, 0.002],
            ivory,
            7,
        )
