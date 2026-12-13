# Equipo de la Orden del Junco. Los nombres indican hueso y acabado.
bones = json.loads((root / "bind.json").read_text())
slate = color("455664")
black = color("19252d")
silver = color("b1bdbe")
edge = color("eab976")
old = color("986535")
cord = color("633727")
ink = color("302023")
sash = color("164953")
red = color("893429")
N = 16 if low else 32


def band(b, m, c, x, y, z, w, d, h, taper=0):
    loft(b + "__" + m, [(x, y, z, w, d), (x, y + h, z, w + taper, d + taper)], c, N)


def cordon(b, points, width, c=edge, m="gold"):
    spine(
        b + "__" + m,
        points,
        width,
        c,
        4 if low else 7,
        (0, 1, 0) if abs(points[-1][1] - points[0][1]) < 0.045 else (1, 0, 0),
    )


def stud(b, x, y, z, r=0.007):
    oval(b + "__gold", (x, y, z), (r, r, r), edge, 6, 4)


def trim(b, y, w, d, z, r, sag=0, c=edge):
    cordon(
        b,
        [
            (w * sin(a), y - sag * abs(cos(a)) ** 4, z + d * cos(a))
            for a in [tau * i / N for i in range(N + 1)]
        ],
        r,
        c,
    )


def brooch(b, x, y, z, r):
    for k in range(2):
        cordon(
            b,
            [
                (x + sin(a) * r * (0.8 - k * 0.19), y + cos(a) * r, z - k * 0.002)
                for a in [tau * i / 20 for i in range(21)]
            ],
            r * 0.085,
            edge,
        )
    oval(b + "__light", (x, y, z), (0.32 * r, 0.62 * r, 0.26 * r), color("43877c"), 8, 5)


# Silueta de peto, bajo de malla y gorjal.
b = "spine_03"
band("spine_01", "cloth", black, 0, 0.934, -0.028, 0.168, 0.126, 0.315, 0.016)
band("spine_02", "leather", cord, 0, 1.14, -0.024, 0.148, 0.112, 0.195, 0.018)
band("neck_01", "cloth", sash, 0, 1.41, -0.020, 0.072, 0.064, 0.202, -0.012)
loft(
    b + "__steel",
    [
        (0, 1.19, -0.02, 0.164, 0.143),
        (0, 1.24, -0.016, 0.185, 0.158),
        (0, 1.34, -0.012, 0.21, 0.168),
        (0, 1.409, -0.017, 0.214, 0.155),
        (0, 1.46, -0.036, 0.203, 0.137),
        (0, 1.505, -0.033, 0.133, 0.112),
    ],
    lambda u, t, j: shade(slate, 0.78 + 0.33 * t),
    N,
    lambda a, t, j, p: (
        p[0],
        p[1] - 0.061 * (1 - t) * abs(cos(a)) ** 5,
        p[2] + 0.032 * max(0, cos(a)) ** 15 * sin(t * pi),
    ),
    (3, 1),
)
for side in [-1, 1]:
    for k in range(5 if not low else 3):
        z = 0.18 - 0.005 * k
        curve = [
            (0.004 * side, 1.214 + k * 0.035, z - 0.018 + 0.019 * sin(k * 0.65)),
            (0.063 * side, 1.28 + k * 0.029, 0.152),
            (0.112 * side, 1.32 + k * 0.026, 0.126),
            (0.161 * side, 1.331 + k * 0.026, 0.094),
            (0.193 * side, 1.397 + k * 0.016, 0.049),
        ]
        cordon(b, curve, 0.004 if not k else 0.0027, old if k % 2 else edge)
        for t in (1, 3):
            stud(b, *curve[t], 0.004)
    # Remaches en el borde y cordones por la espalda
    cordon(
        b,
        [(side * 0.025, 1.197, -0.167), (side * 0.139, 1.346, -0.146), (side * 0.163, 1.474, -0.14)],
        0.015,
        cord,
        "leather",
    )
for i in range(4):
    y = 1.073 + 0.045 * i
    w = 0.16 + i * 0.009
    d = 0.132 + 0.011 * i
    f = "spine_01" if i < 2 else "spine_02"
    loft(
        f + "__steel",
        [
            (0, y, -0.021, w, d),
            (0, y + 0.014, -0.021, w + 0.003, d + 0.003),
            (0, y + 0.079, -0.021, w + 0.003, d + 0.002),
        ],
        slate,
        N,
        lambda a, t, j, p: (p[0], p[1] - 0.043 * abs(cos(a)) ** 4, p[2]),
    )
    trim(f, y + 0.008, w + 0.004, d + 0.005, -0.021, 0.0035, 0.043)
brooch(b, 0, 1.377, 0.19, 0.051)
for k in range(5):
    y = 1.463 + k * 0.022
    w = 0.194 - k * 0.026
    d = 0.144 - k * 0.0155
    loft(
        b + "__cloth",
        [
            (0, y, -0.024, w, d),
            (0, y + 0.016, -0.024, w + 0.002, d + 0.003),
            (0, y + 0.047, -0.024, w - 0.035, d - 0.016),
        ],
        shade(sash, 0.8 + 0.11 * k),
        N,
        lambda a, t, j, p: (p[0], p[1] - 0.037 * cos(a - 0.29 * k) ** 4, p[2]),
    )
trim(b, 1.47, 0.2, 0.148, -0.024, 0.005, 0.041)


# Manto plisado en la espalda y faja.
def cloak(a, t, j):
    a = (a / tau - 0.5) * 2
    x = a * (0.174 + 0.115 * t)
    return (
        x,
        1.48 - t * (0.76 - 0.103 * a * a + 0.023 * cos(a * 8)),
        -0.167 - 0.102 * t + 0.047 * a * a + 0.014 * sin(a * 22 + 2 * t),
    )


grid(
    b + "__cloth",
    7,
    N + 1,
    cloak,
    lambda u, t, j: shade(sash, 0.6 + 0.41 * abs(sin(u * 23))),
    False,
    tile=(4, 4),
)
for t in [0.954, 0.985]:
    cordon(b, [cloak(i * tau / N, t, 0) for i in range(N + 1)], 0.004)
for s in [-1, 1]:
    for k in range(3):
        cordon(
            b,
            [
                (0, 1.01 + k * 0.058, -0.251),
                (0.043 * s, 1.07 + k * 0.058, -0.253),
                (0.097 * s, 1.166 + k * 0.043, -0.232),
            ],
            0.0038,
        )
brooch(b, 0, 1.282, -0.212, 0.055)
band("pelvis", "leather", cord, 0, 0.975, -0.028, 0.19, 0.151, 0.092)
for y in [0.981, 1.054]:
    trim("pelvis", y, 0.192, 0.153, -0.028, 0.004)
brooch("pelvis", 0, 1.014, 0.134, 0.046)
for i in range(18):
    a = i * tau / 18
    stud("pelvis", 0.19 * sin(a), 1.019, -0.028 + 0.154 * cos(a))
for sign, s in [(1, "l"), (-1, "r")]:
    u = "upperarm_" + s
    e = "lowerarm_" + s
    hand = "hand_" + s

    def arm(b, m, rows, c, n=14):
        spine(
            b + "__" + m, [(sign * x, 1.456, -0.066) for x, r in rows], [r for x, r in rows], c, n, (0, 1, 0)
        )

    arm(u, "cloth", [(0.128, 0.074), (0.213, 0.087), (0.324, 0.075), (0.438, 0.054), (0.471, 0.043)], black)
    arm(e, "leather", [(0.403, 0.054), (0.479, 0.064), (0.55, 0.059), (0.69, 0.04)], ink)
    for j in range(4):
        x = 0.11 + j * 0.049
        r = 0.132 - j * 0.009
        arm(u, "steel", [(x, r * 0.85), (x + 0.019, r), (x + 0.048, r), (x + 0.066, r * 0.91)], slate)
        arm(u, "gold", [(x + 0.043, r + 0.002), (x + 0.05, r + 0.002)], edge)
        stud(u, (x + 0.031) * sign, 1.454, r - 0.065)
    for j in range(2):
        x = 0.344 + j * 0.032
        arm(u, "leather", [(x, 0.082 - j * 0.008), (x + 0.024, 0.081 - j * 0.01)], cord)
        stud(u, sign * (x + 0.01), 1.456, 0.013 - j * 0.01)
    arm(e, "steel", [(0.408, 0.049), (0.439, 0.078), (0.486, 0.076), (0.507, 0.061)], slate)
    arm(e, "steel", [(0.505, 0.071), (0.521, 0.073), (0.63, 0.057), (0.68, 0.052)], slate)
    for x, r in [(0.451, 0.08), (0.505, 0.075), (0.621, 0.062), (0.663, 0.058)]:
        arm(e, "gold", [(x, r), (x + 0.009, r)], edge)
    cordon(
        e, [(sign * 0.504, 1.456, 0.007), (sign * 0.577, 1.456, 0.0001), (sign * 0.669, 1.456, -0.014)], 0.003
    )
    spine(
        hand + "__leather",
        [(sign * x, 1.45, -0.065) for x in [0.645, 0.7, 0.76, 0.799]],
        [(0.039, 0.044), (0.035, 0.047), (0.031, 0.055), (0.018, 0.051)],
        ink,
        12,
        (0, 1, 0),
    )
    for digit in ["thumb", "index", "middle", "ring", "pinky"]:
        chain = [digit + "_0" + k + "_" + s for k in ["1", "2", "3", "4_leaf"]]
        for j, bn in enumerate(chain[:-1]):
            x, y = V(bones[bn]), V(bones[chain[j + 1]])
            delta = (y - x).normalized()
            r = (0.018 if digit == "thumb" else 0.0145) - 0.0018 * j
            spine(
                bn + "__leather",
                [x - delta * 0.009, x, y, y + delta * 0.007],
                [r * 0.67, r, r * 0.94, r * 0.38],
                cord if j == 0 else ink,
                6,
                (0, 1, 0),
            )
            if not j:
                oval(bn + "__steel", x + V((0, 0.011, 0)), (0.014, 0.007, 0.012), silver, 6, 4)
    thigh = "thigh_" + s
    leg = "calf_" + s
    foot = "foot_" + s
    x = sign * 0.092
    loft(
        thigh + "__cloth",
        [
            (x, 0.473, -0.038, 0.07, 0.07),
            (x, 0.612, -0.036, 0.079, 0.095),
            (x, 0.84, -0.034, 0.096, 0.116),
            (x, 1.022, -0.032, 0.098, 0.127),
        ],
        black,
        14,
    )
    for j in range(4):
        y = 0.728 + j * 0.056
        w = 0.097 + j * 0.004
        d = 0.125 + j * 0.009
        loft(
            thigh + "__steel",
            [(x, y, -0.028, w, d), (x, y + 0.075, -0.028, w - 0.008, d - 0.006)],
            slate,
            16,
            lambda a, t, k, p: (p[0], p[1] - 0.049 * cos(a) ** 6, p[2]),
            caps=True,
        )
        cordon(
            thigh,
            [
                (x + w * sin(a), y - 0.049 * cos(a) ** 6, -0.028 + d * cos(a))
                for a in [tau * i / 16 for i in range(17)]
            ],
            0.004,
        )
        stud(thigh, x, y - 0.018, d - 0.028)
    loft(
        leg + "__leather",
        [
            (x, 0.059, -0.074, 0.054, 0.072),
            (x, 0.228, -0.066, 0.054, 0.061),
            (x, 0.371, -0.062, 0.087, 0.097),
            (x, 0.53, -0.043, 0.061, 0.084),
        ],
        cord,
        14,
    )
    loft(
        leg + "__steel",
        [
            (x, 0.151, -0.072, 0.061, 0.076),
            (x, 0.266, -0.054, 0.058, 0.081),
            (x, 0.42, -0.053, 0.085, 0.101),
            (x, 0.481, -0.041, 0.081, 0.099),
        ],
        slate,
        14,
        lambda a, t, k, p: (p[0], p[1] + 0.045 * max(0, cos(a)) ** 6 * t, p[2] + 0.017 * max(0, cos(a)) ** 7),
    )
    for y, w, d, z in [
        (0.168, 0.065, 0.085, -0.071),
        (0.401, 0.087, 0.111, -0.051),
        (0.461, 0.086, 0.102, -0.043),
    ]:
        band(leg, "gold", old, x, y, z, w, d, 0.012)
    oval(leg + "__steel", (x, 0.548, 0.011), (0.087, 0.097, 0.083), slate, 14)
    brooch(leg, x, 0.552, 0.093, 0.037)
    loft(
        foot + "__leather",
        [
            (x, 0.009, 0.006, 0.062, 0.157),
            (x, 0.04, 0.004, 0.067, 0.16),
            (x, 0.084, -0.014, 0.062, 0.14),
            (x, 0.139, -0.078, 0.056, 0.076),
            (x, 0.197, -0.077, 0.057, 0.071),
        ],
        ink,
        16,
    )
    band(foot, "leather", black, x, 0.003, 0.004, 0.068, 0.163, 0.025)
    for j in range(3):
        z = 0.053 + 0.034 * j
        oval(foot + "__steel", (x, 0.057, z), (0.067 - 0.003 * j, 0.052 - 0.009 * j, 0.055), slate, 12, 6)
