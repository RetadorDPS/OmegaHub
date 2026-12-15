# Hoja del Abismo · espada ancha de doble filo (Misión 11, arma 1). Diseño original de Claude
# inspirado en la referencia del propietario: contorno de acero gris martillado, núcleo de esmalte
# azul abisal y violeta, punta angular, guarda dorada en cheurón hacia la hoja, empuñadura azul
# oscuro y pomo dorado. Hoja +Y, filo +Z, empuñadura en el origen, grosor en X.
exec((root / "forja.py").read_text(), globals())

steel = color("b9c0c8")
steel_dark = color("727b86")
abyss = color("1b1a5c")
violet = color("3a1c74")
glow = color("4f6be0")
gold = color("e2a93b")
gold_dark = color("9a6420")
navy = color("1a2347")
navy_hi = color("33427a")

random.seed(11)
N = 6 if low else 3  # paso del contorno en mm (menos puntos en la versión ligera)

# ── hoja ──────────────────────────────────────────────
half = [(0.150, 0.0), (0.150, 0.066), (0.19, 0.075), (0.615, 0.073), (0.64, 0.071), (0.676, 0.050), (0.772, 0.0)]
inner = [(0.172, 0.0), (0.172, 0.044), (0.205, 0.0505), (0.606, 0.049), (0.626, 0.047), (0.650, 0.031), (0.716, 0.0)]
blade, core = pair(half, inner, N / 1000 * 2.4)
# mellas del uso en los filos (sólo en los lados largos del contorno exterior)
blade = [(y, z - copysign(R(0.0006, 0.0026), z)) if 0.22 < y < 0.6 and abs(z) > 0.06 and rng() < 0.22 else (y, z) for y, z in blade]


def steel_col(x, y, z):
    k = noise3(x, y, z, 1.7)
    return mix(steel_dark, steel, 0.55 + 0.45 * k)


# dos mellas hondas, como de un golpe parado con el filo
for yc, sgn in ((0.33, 1), (0.52, -1)):
    blade = [(y, z - sgn * 0.0065 * max(0, 1 - abs(y - yc) / 0.009)) if sgn * z > 0.06 else (y, z) for y, z in blade]
plate("f-hoja__steel", blade, 0.0092, 0.0012, core, steel_col)
core = [(y, z * 0.94) for y, z in core]


def abyss_col(x, y, z):
    # violeta en los bordes del núcleo, azul profundo en el centro, más claro hacia la guarda
    a = clamp(abs(z) / 0.04)
    b = clamp((0.36 - y) / 0.2)
    return mix(mix(abyss, violet, a * 0.85), glow, 0.18 * b * (1 - a))


inlay("f-nucleo__enamel", core, 0.0098, abyss_col)
# runa y vena del núcleo (esmalte claro, apenas en relieve)
rune = [(0.215, 0.0), (0.245, 0.013), (0.275, 0.0), (0.245, -0.013)]
inlay("f-runa__enamel", rune, 0.0104, glow)
inlay("f-runa__enamel", [(0.228, 0.0), (0.245, 0.0058), (0.262, 0.0), (0.245, -0.0058)], 0.0108, abyss)
vein = [(0.29, 0.0), (0.30, 0.0026), (0.56, 0.0018), (0.60, 0.0), (0.56, -0.0018), (0.30, -0.0026)]
inlay("f-runa__enamel", vein, 0.0103, mix(glow, violet, 0.35))
for s in (1, -1):
    for y0 in (0.35, 0.44, 0.52):
        inlay("f-runa__enamel", [(y0, 0.0), (y0 + 0.024, s * 0.0135), (y0 + 0.028, s * 0.0118), (y0 + 0.006, 0.0)], 0.0102, mix(glow, abyss, 0.4))

# ── guarda en cheurón ─────────────────────────────────
gh = [(0.110, 0.0), (0.110, 0.030), (0.116, 0.104), (0.131, 0.136), (0.160, 0.143), (0.202, 0.126), (0.176, 0.110),
      (0.163, 0.080), (0.168, 0.046), (0.214, 0.0)]
guard = resample(mirror(gh), 0.006)


def gold_col(x, y, z):
    return mix(gold_dark, gold, 0.62 + 0.38 * noise3(x, y, z, 2.3))


gq = plate("f-guarda__gold", guard, 0.021, 0.009, 0.0085, gold_col)
# piedra de abismo en el centro de la guarda (cara y envés)
for s in (1, -1):
    oval("gema__gem", (s * 0.021, 0.142, 0.0), (0.0045, 0.012, 0.0095), mix(abyss, glow, 0.35), 10, 6)
# acanaladura de la guarda (línea oscura que sigue el cheurón)
for s in (1, -1):
    spine("filete__gold", [(0.0215, 0.126, s * 0.016), (0.0215, 0.14, s * 0.07), (0.0215, 0.166, s * 0.115)], [0.0016, 0.0014, 0.0006], gold_dark, 5)

# ── empuñadura ────────────────────────────────────────
loft("puno__leather", [(0, y, 0, r, r * 0.8) for y, r in [(-0.094, 0.0165), (-0.05, 0.0178), (0.06, 0.0175), (0.104, 0.0168)]], navy, 12)
# vendas de cuero planas, superpuestas y algo inclinadas (alternan)
nb = 8
for k in range(nb):
    yc = -0.078 + k * 0.0235
    tilt = 0.0055 if k % 2 == 0 else -0.0055
    col = navy_hi if k % 2 == 0 else mix(navy, navy_hi, 0.6)
    loft("tira__leather", [(0, yc + dy, 0, r, r * 0.82) for dy, r in ((-0.0115, 0.0180), (-0.008, 0.0193), (0.008, 0.0193), (0.0115, 0.0180))],
         shade(col, 1 + 0.06 * sin(k * 2.1)), 14, twist=lambda a, t, j, q, tilt=tilt: (q[0], q[1] + sin(a) * tilt, q[2]))
for y in (0.098, -0.094):
    loft("virola__gold", [(0, y, 0, 0.021, 0.018), (0, y + 0.012, 0, 0.0205, 0.0175)], gold, 14)

# ── pomo en corona ────────────────────────────────────
ph = [(-0.090, 0.0), (-0.090, 0.017), (-0.108, 0.024), (-0.126, 0.064), (-0.150, 0.070), (-0.163, 0.052), (-0.168, 0.024), (-0.152, 0.0)]
pq = plate("f-pomo__gold", resample(mirror(ph), 0.006), 0.021, 0.009, 0.0075, gold_col)
for s in (1, -1):
    oval("gema__gem", (s * 0.021, -0.136, 0.0), (0.0045, 0.011, 0.011), mix(abyss, glow, 0.35), 10, 6)
