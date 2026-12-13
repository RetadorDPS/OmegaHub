# Hoja de canales gemelos. +Y longitudinal en el GLB, convertida al espacio de la mano al montar.
steel = color("c7d7df")
blue = color("304253")
brass = color("dfa65b")
grip = color("442520")


def ribbon(a, t, j):
    u = [-1, -0.77, -0.44, -0.38, -0.16, -0.09, 0, 0.09, 0.16, 0.38, 0.44, 0.77, 1][round(a / tau * 12)]
    y, w = [(0.105, 0.046), (0.151, 0.05), (0.269, 0.046), (0.847, 0.035), (0.987, 0.026), (1.136, 0.0006)][j]
    z = 0.001 if abs(u) == 1 else 0.006 if 0.1 < abs(u) < 0.44 else 0.012
    return (u * w, y, z * side * (0.04 if j == 5 else 1))


for side in [-1, 1]:
    grid("sword__steel", 6, 13, ribbon, lambda u, t, j: blue if 0.22 < abs(u - 0.5) < 0.29 else steel, False)
    for s in [-1, 1]:
        spine(
            "sword__gold",
            [
                (s * 0.014, 0.158, side * 0.008),
                (s * 0.013, 0.284, side * 0.008),
                (s * 0.009, 0.81, side * 0.008),
                (0, 1.055, side * 0.005),
            ],
            [0.002, 0.0021, 0.001, 0.00025],
            brass,
            5,
        )
        for j in range(7):
            y = 0.19 + j * 0.059
            spine(
                "sword__gold",
                [
                    (s * 0.017, y, side * 0.013),
                    (0, y + 0.022, side * 0.013),
                    (-s * 0.003, y + 0.03, side * 0.013),
                ],
                [0.0005, 0.0017, 0.0004],
                brass,
                4,
            )
        spine(
            "sword__gold",
            [
                (0, 0.084, 0),
                (0.071 * s, 0.116, 0),
                (0.137 * s, 0.099, 0),
                (0.198 * s, 0.053, 0),
                (0.232 * s, 0.073, 0),
                (0.243 * s, 0.111, 0),
            ],
            [0.039, 0.023, 0.02, 0.018, 0.009, 0.0004],
            brass,
            10,
            (0, 1, 0),
        )
        spine(
            "sword__steel",
            [(0.018 * s, 0.112, 0.018 * side), (0.064 * s, 0.121, 0.016 * side), (0.116 * s, 0.194, 0)],
            [0.024, 0.012, 0.0006],
            blue,
            7,
        )
    oval("sword__light", (0, 0.108, side * 0.041), (0.018, 0.042, 0.013), color("319e9a"))
loft(
    "sword__leather",
    [(0, y, 0, r, r * 0.82) for y, r in [(-0.224, 0.022), (-0.17, 0.019), (0.04, 0.023), (0.087, 0.024)]],
    grip,
)
for j in range(16):
    y = -0.209 + j * 0.018
    loft(
        "sword__leather",
        [(0, y, 0, 0.023, 0.02), (0, y + 0.006, 0, 0.024, 0.021), (0, y + 0.015, 0, 0.022, 0.019)],
        shade(grip, 0.72 if j % 2 else 1.24),
        12,
        lambda a, t, j, p: (p[0], p[1] + 0.013 * sin(a), p[2]),
    )
for y in [-0.224, -0.192, 0.042, 0.067]:
    loft("sword__gold", [(0, y, 0, 0.027, 0.023), (0, y + 0.011, 0, 0.026, 0.023)], brass, 14)
loft(
    "sword__gold",
    [(0, y, 0, w, w * 0.67) for y, w in [(-0.32, 0.004), (-0.274, 0.039), (-0.245, 0.04), (-0.222, 0.022)]],
    brass,
    10,
)
