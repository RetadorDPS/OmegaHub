# Hacha de Hierro Negro · hacha de guerra a dos manos (Misión 11, arma 3). Diseño original de Claude
# inspirado en la referencia del propietario: cabeza pesada y asimétrica de aristas angulares, acero
# oscuro azulado, estructura reforzada con pletinas y remaches, asta larga, empuñadura de cuero y
# regatón metálico con anilla.
# Convención del catálogo (src/designs/arsenal.js · hacha): asta en +Y, mano principal en el origen
# junto al extremo, cabeza arriba con el filo hacia +Z; grosor en X.
exec((root / "forja.py").read_text(), globals())

iron = color("4a566a")
iron_hi = color("8291a6")
iron_dark = color("232a36")
edge = color("a9b4c2")
wood = color("3b2a1e")
leather = color("6b4a2c")
leather_hi = color("7e5a36")

random.seed(33)
L = 1.0  # extremo superior del asta
HY = 0.84  # centro de la cabeza
S = 1.35  # escala de la cabeza (pesada: casi media asta)
N = 6 if low else 3


# ── hoja (lado +Z): media luna con el filo festoneado en cuatro lóbulos angulares ──
blade = [
    (-0.07, 0.030), (-0.115, 0.075), (-0.175, 0.13), (-0.225, 0.205),
    (-0.19, 0.212), (-0.165, 0.238), (-0.12, 0.222), (-0.085, 0.250),
    (-0.035, 0.232), (0.005, 0.256), (0.05, 0.236), (0.09, 0.252),
    (0.135, 0.226), (0.175, 0.212), (0.165, 0.175), (0.125, 0.115),
    (0.085, 0.07), (0.06, 0.030),
    # hueco en C junto al ojo (lo cierran el ojo y las pletinas)
    (0.034, 0.030), (0.034, 0.060), (0.020, 0.092), (-0.020, 0.092), (-0.034, 0.060), (-0.034, 0.030),
]
H = lambda pts: [(HY + dy * S, z * S) for dy, z in pts]
blade = resample(H(blade), N / 1000 * 3)
# mellas de combate en el filo
blade = [(y, z - R(0.001, 0.005)) if z > 0.27 and rng() < 0.25 else (y, z) for y, z in blade]


def iron_col(x, y, z):
    # acero pavonado, más claro hacia el filo (afilado reciente) y con manchas de forja
    k = noise3(x, y, z, 2.4)
    c = mix(iron_dark, iron, 0.5 + 0.5 * k)
    return mix(c, edge, clamp((z - 0.26) / 0.07) * 0.75)


plate("f-hoja__steel", blade, 0.0125, 0.0018, 0.03, iron_col)

# ── pico trasero (lado −Z), algo vuelto hacia arriba ──
beak = H([(0.075, -0.025), (0.09, -0.07), (0.112, -0.13), (0.135, -0.185), (0.112, -0.17),
          (0.065, -0.11), (0.02, -0.062), (-0.005, -0.025)])
plate("f-pico__steel", resample(beak, N / 1000 * 3), 0.0135, 0.002, 0.014, iron_col)

# ── ojo y pletinas remachadas ──
loft("f-ojo__steel", [(0, y, 0, r, r) for y, r in [(HY - 0.13, 0.031), (HY - 0.115, 0.036), (HY + 0.13, 0.036), (HY + 0.145, 0.031)]], iron, 4)
for yc in (HY - 0.068, HY + 0.068):
    strap = [(yc - 0.02, -0.05), (yc - 0.02, 0.175), (yc - 0.011, 0.187), (yc + 0.011, 0.187), (yc + 0.02, 0.175), (yc + 0.02, -0.05)]
    plate("f-pletina__steel", strap, 0.019, 0.0145, 0.0035, lambda x, y, z: mix(iron_dark, iron_hi, 0.35 + 0.4 * noise3(x, y, z, 3)))
    for s in (1, -1):
        for z in (-0.033, 0.07, 0.155):
            oval("remache__steel", (s * 0.0192, yc, z), (0.0035, 0.0065, 0.0065), iron_hi, 8, 5)

# ── asta, remate y regatón con anilla ──
loft("asta__leather", [(0, y, 0, r, r * 0.92) for y, r in [(-0.035, 0.0185), (0.4, 0.0195), (0.8, 0.019), (L + 0.03, 0.0175)]], wood, 10)
loft("f-remate__steel", [(0, y, 0, r, r) for y, r in [(L + 0.02, 0.022), (L + 0.035, 0.024), (L + 0.06, 0.02), (L + 0.075, 0.008)]], iron, 6)
loft("f-regaton__steel", [(0, y, 0, r, r) for y, r in [(-0.025, 0.021), (-0.035, 0.024), (-0.06, 0.034), (-0.085, 0.022), (-0.095, 0.012)]], iron, 6)
ring = [(0, -0.118 + 0.021 * cos(a), 0.021 * sin(a)) for a in [i / 18 * tau for i in range(19)]]
spine("anilla__steel", ring, [0.0048] * len(ring), iron_hi, 6, axis=(1, 0, 0))
# empuñadura: cordón de cuero cruzado abajo (mano principal) y en el tercio medio (segunda mano)
for y0, n in ((-0.012, 10), (0.30, 6)):
    for k in range(n):
        yc = y0 + k * 0.021
        tilt = 0.006 if k % 2 == 0 else -0.006
        col = shade(leather_hi if k % 2 == 0 else leather, 1 + 0.08 * sin(k * 2.3))
        loft("tira__leather", [(0, yc + dy, 0, r, r * 0.92) for dy, r in ((-0.0105, 0.0198), (-0.007, 0.0212), (0.007, 0.0212), (0.0105, 0.0198))],
             col, 12, twist=lambda a, t, j, q, tilt=tilt: (q[0], q[1] + sin(a) * tilt, q[2]))
for y in (0.205, 0.29, 0.43):
    loft("f-virola__steel", [(0, y, 0, 0.0215, 0.0215), (0, y + 0.012, 0, 0.0215, 0.0215)], iron_hi, 6)
