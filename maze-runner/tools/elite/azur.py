# Hoja de Azur · espada larga de cristal azul (Misión 11, arma 2). Diseño original de Claude
# inspirado en la referencia del propietario: hoja larga y angular de cristal azul facetado con
# relieves longitudinales, guarda de acero azulado, gema roja central con bisel de oro,
# empuñadura roja y pomo dorado. Profundidad cristalina sin resplandor: el color sale de las
# facetas (sección en diamante) y no de la emisión.
# Hoja +Y, filo +Z, empuñadura en el origen, grosor en X.
exec((root / "forja.py").read_text(), globals())

ice = color("86bde6")
azure = color("2f6db0")
deep = color("0d2a5a")
bsteel = color("8fa6c0")
bsteel_dark = color("4a5d78")
gold = color("e6b146")
gold_dark = color("9a6a20")
ruby = color("c4141c")
ruby_dark = color("5a0408")
red = color("7a1a1a")
red_hi = color("a83228")

random.seed(22)
N = 6 if low else 3

# ── hoja: sección en diamante (arista central → filos) ──
half = [(0.125, 0.0), (0.125, 0.036), (0.156, 0.0375), (0.162, 0.031), (0.176, 0.031), (0.183, 0.039),
        (0.330, 0.0385), (0.336, 0.0335), (0.346, 0.0335), (0.352, 0.0383),
        (0.520, 0.0372), (0.526, 0.0322), (0.536, 0.0322), (0.542, 0.037),
        (0.706, 0.0355), (0.724, 0.0300), (0.736, 0.0335), (0.832, 0.0)]
ridge = [(0.128, 0.0), (0.128, 0.0068), (0.72, 0.0052), (0.80, 0.0024), (0.822, 0.0)]
blade, crest = pair(half, ridge, N / 1000 * 2.2)
T_R, T_E = 0.0078, 0.0011  # grosor medio en la arista y en el filo


def crystal_col(x, y, z):
    # arista azul medio, faceta interior profunda, faceta del filo clara (luz que atraviesa el canto);
    # vetas internas suaves a lo largo de la hoja
    a = clamp(abs(z) / 0.036)
    k = noise3(x * 0.2, y, z * 0.3, 1.3)
    if a < 0.5:
        c = mix(azure, deep, clamp(a * 2.2) * 0.85)
    else:
        c = mix(mix(azure, deep, 0.6), ice, clamp((a - 0.5) * 2.4))
    return mix(c, deep, 0.15 * k)


mid = [((b[0] + c[0]) / 2, b[1] * 0.52 + c[1] * 0.48) for b, c in zip(blade, crest)]
T_M = (T_R + T_E) / 2 + 0.0012
prism("f-hoja__crystal", [(crest, -T_R), (mid, -T_M), (blade, -T_E), (blade, T_E), (mid, T_M), (crest, T_R)], crystal_col)
# arista en relieve (cara y envés) y dos nervios longitudinales sobre los biseles


def bevel_x(z, y):
    # altura de la superficie del bisel a distancia |z| del eje (lineal entre arista y filo)
    zr = 0.0062 if y < 0.70 else 0.004
    ze = 0.037
    zm = (zr + ze) / 2
    if abs(z) < zm:
        return T_R - (T_R - T_M) * clamp((abs(z) - zr) / (zm - zr))
    return T_M - (T_M - T_E) * clamp((abs(z) - zm) / (ze - zm))


for s in (1, -1):
    spine("arista__crystal", [(s * (T_R + 0.0004), y, 0.0) for y in (0.19, 0.45, 0.70, 0.79)], [0.0011, 0.001, 0.0008, 0.0003], ice, 5)
    for zs in (1, -1):
        z = zs * 0.0128
        path = [(s * (bevel_x(z, y) + 0.0005), y, z * (1 - max(0, y - 0.62) * 1.6)) for y in (0.20, 0.38, 0.56, 0.70)]
        spine("nervio__crystal", path, [0.0012, 0.0011, 0.001, 0.0004], mix(azure, ice, 0.55), 5)

# ── guarda de acero azulado ────────────────────────────
gh = [(0.098, 0.0), (0.098, 0.030), (0.106, 0.040), (0.106, 0.078), (0.098, 0.090), (0.110, 0.112), (0.138, 0.104),
      (0.132, 0.090), (0.140, 0.074), (0.140, 0.040), (0.150, 0.030), (0.150, 0.0)]
guard = resample(mirror(gh), 0.006)


def bsteel_col(x, y, z):
    return mix(bsteel_dark, bsteel, 0.5 + 0.5 * noise3(x, y, z, 2.1))


plate("f-guarda__steel", guard, 0.0145, 0.006, 0.0055, bsteel_col)
# engaste en rombo: marco de oro y gema roja facetada (cara y envés)
dia = [(0.082, 0.0), (0.124, 0.034), (0.166, 0.0), (0.124, -0.034)]
dia_in = [(0.093, 0.0), (0.124, 0.0245), (0.155, 0.0), (0.124, -0.0245)]
plate("f-engaste__gold", dia, 0.0175, 0.012, 0.003, lambda x, y, z: mix(gold_dark, gold, 0.7 + 0.3 * noise3(x, y, z, 3)))


def ruby_col(x, y, z):
    return mix(ruby_dark, ruby, clamp(0.35 + (y - 0.10) * 12) * (0.7 + 0.3 * noise3(x, y, z, 4)))


plate("f-gema__gem", dia_in, 0.0225, 0.0175, [(0.112, 0.0), (0.124, 0.007), (0.136, 0.0), (0.124, -0.007)], ruby_col)
# remaches de la guarda
for s in (1, -1):
    for zs in (1, -1):
        oval("remache__gold", (s * 0.0148, 0.122, zs * 0.096), (0.0025, 0.004, 0.004), gold, 8, 5)

# ── empuñadura de cuero rojo ──────────────────────────
loft("puno__leather", [(0, y, 0, r, r * 0.82) for y, r in [(-0.086, 0.0148), (-0.04, 0.0158), (0.05, 0.0156), (0.092, 0.015)]], red, 12)
for k in range(8):
    yc = -0.074 + k * 0.0215
    tilt = 0.005 if k % 2 == 0 else -0.005
    col = red_hi if k % 2 == 0 else mix(red, red_hi, 0.55)
    loft("tira__leather", [(0, yc + dy, 0, r, r * 0.84) for dy, r in ((-0.0105, 0.0160), (-0.0072, 0.0173), (0.0072, 0.0173), (0.0105, 0.0160))],
         shade(col, 1 + 0.07 * sin(k * 1.7)), 14, twist=lambda a, t, j, q, tilt=tilt: (q[0], q[1] + sin(a) * tilt, q[2]))
for y in (0.088, -0.092):
    loft("virola__gold", [(0, y, 0, 0.0185, 0.016), (0, y + 0.011, 0, 0.018, 0.0155)], gold, 12)

# ── pomo dorado facetado con punta de rubí ─────────────
pomo = [(0, y, 0, r, r) for y, r in [(-0.094, 0.012), (-0.104, 0.021), (-0.122, 0.025), (-0.140, 0.019), (-0.150, 0.009)]]
loft("f-pomo__gold", pomo, mix(gold, gold_dark, 0.15), 8)
oval("gema__gem", (0, -0.152, 0), (0.008, 0.008, 0.008), ruby, 8, 5)
