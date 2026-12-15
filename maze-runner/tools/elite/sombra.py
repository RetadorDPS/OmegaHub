# Colmillo de Umbra · espada curva de las sombras (Misión 11, arma 5). Diseño original de Claude
# inspirado en la referencia del propietario: hoja oscura, curva e irregular con púas angulares en
# el lomo y la punta, abertura circular ornamentada, detalles de metal azulado, vendas turquesa
# sobre la hoja, guarda dorada asimétrica, empuñadura turquesa y pomo dorado angular.
# Hoja +Y, filo +Z (liso y convexo), lomo −Z (púas), empuñadura en el origen, grosor en X.
exec((root / "forja.py").read_text(), globals())

dark = color("323c4b")
blue = color("5a6a82")
edge_c = color("8d9bb0")
teal = color("1f6f6c")
teal_hi = color("3aa597")
gold = color("e0a43a")
gold_dark = color("8e5a18")
copper = color("c27a46")

random.seed(55)
N = 6 if low else 3
Y0, Y1 = 0.105, 0.72


def bend(y):
    # la hoja se curva hacia el lomo según sube
    t = clamp((y - Y0) / (Y1 - Y0))
    return -0.05 * t * t


# ── hoja: filo liso, lomo y punta con púas en llama ──
edge_side = [(Y0, 0.050), (0.18, 0.064), (0.30, 0.072), (0.42, 0.072), (0.52, 0.064), (0.59, 0.050), (0.645, 0.032), (0.675, 0.016)]
# punta en llama: tres lenguas angulares
tip = [(0.735, 0.006), (0.676, -0.012), (0.712, -0.036), (0.66, -0.036), (0.676, -0.064), (0.625, -0.056)]
# lomo: lóbulos angulares que suben como llamas (base ancha, punta vuelta hacia arriba)
back = []
for k, y in enumerate((0.585, 0.50, 0.415, 0.33)):
    w = 0.058 + 0.004 * sin(k * 1.9)
    back += [(y + 0.006, -w), (y + 0.045, -w - 0.028 - 0.006 * (k % 2)), (y + 0.012, -w - 0.022), (y - 0.03, -w - 0.004)]
back += [(0.26, -0.062), (0.2, -0.066), (0.16, -0.075), (0.13, -0.064), (Y0, -0.056)]
outline = [(y, z + bend(y)) for y, z in edge_side + tip + back]
blade = resample(outline, N / 1000 * 3)


def blade_col(x, y, z):
    k = noise3(x, y, z, 2.2)
    c = mix(dark, blue, 0.35 + 0.4 * k)
    return mix(c, edge_c, clamp((z - bend(y) - 0.052) / 0.02) * 0.7)


plate("f-hoja__steel", blade, 0.0092, 0.0015, 0.016, blade_col)
# vena de acero azulado a lo largo de la hoja
vena = [(y, z + bend(y)) for y, z in [(0.36, 0.004), (0.50, 0.002), (0.545, -0.006), (0.50, -0.008), (0.36, -0.004)]]
inlay("f-vena__steel", vena, 0.0096, blue)

# ── abertura circular con engaste de cobre (el fondo oscuro hace de vano) ──
CY = 0.565
CZ = -0.008 + bend(CY)
hole = [(CY + 0.014 * cos(a), CZ + 0.014 * sin(a)) for a in [i / 20 * tau for i in range(20)]]
inlay("f-vano__steel", hole, 0.0097, color("06080c"))
for s in (1, -1):
    ring = [(s * 0.0097, CY + 0.0175 * cos(a), CZ + 0.0175 * sin(a)) for a in [i / 20 * tau for i in range(21)]]
    spine("aro__gold", ring, [0.0042] * len(ring), copper, 6, axis=(1, 0, 0))

# ── vendas turquesa cruzadas sobre el tercio bajo de la hoja ──
for k in range(6):
    yc = 0.135 + k * 0.03
    zc = 0.0 + bend(yc)
    tilt = 0.32 if k % 2 == 0 else -0.26
    col = teal_hi if k % 2 == 0 else teal
    loft("venda__cloth", [(0, yc + dy, zc, w, d) for dy, w, d in ((-0.017, 0.0108, 0.068), (-0.013, 0.0124, 0.074), (0.013, 0.0124, 0.074), (0.017, 0.0108, 0.068))],
         shade(col, 1 + 0.06 * sin(k * 2.2)), 18, twist=lambda a, t, j, q, tilt=tilt, zc=zc: (q[0], q[1] + (q[2] - zc) * tilt, q[2]))

# ── guarda dorada asimétrica: gancho alto en el filo, espolón bajo en el lomo ──
guard = [(0.075, 0.0), (0.078, 0.05), (0.092, 0.08), (0.13, 0.102), (0.19, 0.11), (0.245, 0.096), (0.225, 0.088), (0.185, 0.09),
         (0.135, 0.082), (0.11, 0.06), (0.112, 0.0), (0.108, -0.04), (0.096, -0.066), (0.06, -0.086), (0.012, -0.094), (-0.02, -0.084),
         (0.008, -0.076), (0.05, -0.064), (0.07, -0.042), (0.074, -0.02)]
plate("f-guarda__gold", resample(guard, N / 1000 * 2.5), 0.0155, 0.004, 0.006, lambda x, y, z: mix(gold_dark, gold, 0.6 + 0.4 * noise3(x, y, z, 3)))
for s in (1, -1):
    oval("gema__gem", (s * 0.0145, 0.094, 0.0), (0.0035, 0.008, 0.008), teal_hi, 8, 5)

# ── empuñadura turquesa con tiras ──
loft("puno__leather", [(0, y, 0, r, r * 0.84) for y, r in [(-0.08, 0.0148), (-0.03, 0.0158), (0.04, 0.0156), (0.078, 0.015)]], teal, 12)
for k in range(7):
    yc = -0.066 + k * 0.0215
    tilt = 0.005 if k % 2 == 0 else -0.005
    loft("tira__leather", [(0, yc + dy, 0, r, r * 0.86) for dy, r in ((-0.0105, 0.016), (-0.0072, 0.0173), (0.0072, 0.0173), (0.0105, 0.016))],
         shade(teal_hi if k % 2 == 0 else teal, 0.92 + 0.06 * sin(k * 2.0)), 14, twist=lambda a, t, j, q, tilt=tilt: (q[0], q[1] + sin(a) * tilt, q[2]))
loft("virola__gold", [(0, -0.083, 0, 0.0185, 0.016), (0, -0.074, 0, 0.018, 0.0155)], gold, 12)

# ── pomo dorado angular (rombo con espolón) ──
pomo = mirror([(-0.082, 0.0), (-0.082, 0.014), (-0.098, 0.024), (-0.112, 0.02), (-0.128, 0.009), (-0.142, 0.0)])
plate("f-pomo__gold", resample(pomo, 0.004), 0.0135, 0.004, 0.0055, lambda x, y, z: mix(gold_dark, gold, 0.6 + 0.4 * noise3(x, y, z, 3)))
for s in (1, -1):
    oval("gema__gem", (s * 0.0136, -0.106, 0.0), (0.003, 0.009, 0.007), teal_hi, 8, 5)
