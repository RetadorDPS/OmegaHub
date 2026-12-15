# Hacha de los Antiguos · hacha ancestral turquesa (Misión 11, arma 4, categoría excepcional).
# Diseño original de Claude inspirado en la referencia del propietario: cabeza curva y ornamentada
# de filos curvos y angulares en metal turquesa con glifos arcanos grabados, núcleo circular verde
# azulado engastado en plata y cobre con volutas, asta trabajada con relieves y remate ornamental.
# Convención del catálogo (hacha de una mano): asta en +Y, mano en el origen, cabeza arriba con el
# filo hacia +Z; grosor en X.
exec((root / "forja.py").read_text(), globals())

teal = color("2f9a94")
teal_hi = color("a6eadf")
teal_dark = color("0f4a4c")
lacq = color("1d5a5c")
lacq_dark = color("0b2e32")
silver = color("d6d9da")
silver_dark = color("80878a")
copper = color("c98256")
orb_c = color("3fd2c0")
glyph = color("2fb8a6")

random.seed(44)
L = 0.60  # extremo superior del asta
HY = 0.50  # centro de la cabeza
N = 6 if low else 3
T_H = 0.0095
RS = 4 if low else 6  # lados de los tubos de filigrana
RP = 12 if low else 20  # puntos de los aros


def smooth(pts, k=2):
    # Chaikin: curvas suaves a partir de pocos puntos de control (extremos fijos)
    for _ in range(k):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            out.append(tuple(0.75 * p + 0.25 * q for p, q in zip(a, b)))
            out.append(tuple(0.25 * p + 0.75 * q for p, q in zip(a, b)))
        out.append(pts[-1])
        pts = out
    return pts


def teal_col(x, y, z):
    # metal turquesa: oscuro junto al ojo, claro y gastado hacia el filo
    k = noise3(x, y, z, 2.0)
    r = ((y - HY) ** 2 + (z - 0.02) ** 2) ** 0.5
    c = mix(teal_dark, teal, clamp(r / 0.11) * (0.75 + 0.25 * k))
    return mix(c, teal_hi, clamp((r - 0.19) / 0.05) * 0.85)


# ── cabeza curva: arco del filo y cuernos vueltos hacia el asta ──
# El filo es una media luna ancha cortada por dos muescas hondas a cincel (no un serrucho):
# cada muesca entra en ángulo desde arriba y sale en rampa, como un tajo en el metal.
R0, CZ = 0.22, 0.02
NOTCH = [(0.47, 0.24, 0.095), (-0.36, 0.22, 0.085)]  # (ángulo, anchura angular, hondura)
arc = []
na = 40
for i in range(na + 1):
    a = -0.95 + 1.9 * i / na
    if any(an - w / 2 < a < an + w / 2 for an, w, d in NOTCH):
        continue
    arc.append((a, R0))
# inserta cada muesca en su sitio (orden por ángulo creciente = de abajo arriba)
pts = []
for a, r in arc:
    for an, w, d in NOTCH:
        if pts and pts[-1][0] < an - w / 2 <= a:
            pts += [(an - w / 2, R0), (an + w * 0.18, R0 - d), (an + w * 0.30, R0 - d * 0.82), (an + w / 2, R0)]
    pts.append((a, r))
# mellas pequeñas de uso, irregulares
rough = [(a, r - (0.004 if random.random() < 0.25 else 0.0)) for a, r in pts]
arc = [(r * sin(a), CZ + r * cos(a)) for a, r in rough]
cut = [(-0.05, 0.026), (-0.10, 0.055), (-0.165, 0.072), (-0.236, 0.056), (-0.214, 0.112)] + arc + \
      [(0.212, 0.112), (0.268, 0.074), (0.284, 0.02), (0.252, 0.042), (0.205, 0.072), (0.14, 0.064), (0.06, 0.026)]
head = resample([(HY + y, z) for y, z in cut], N / 1000 * 3)
plate("f-cabeza__steel", head, T_H, 0.0016, 0.022, teal_col)


# ── garras traseras (lado −Z): tres ganchos curvos que crecen hacia arriba ──
def hook(y0, ln, bend, w0):
    top, bot = [], []
    for i in range(9):
        t = i / 8
        cy, cz = y0 + bend * t * t, -0.018 - ln * t
        w = w0 * (1 - t) + 0.002
        top.append((cy + w / 2, cz))
        bot.append((cy - w / 2, cz))
    return bot + list(reversed(top))


for y0, ln, bend, w0 in ((HY + 0.035, 0.075, 0.035, 0.03), (HY + 0.09, 0.105, 0.06, 0.034), (HY + 0.15, 0.085, 0.055, 0.028)):
    plate("f-garra__steel", resample(hook(y0, ln, bend, w0), N / 1000 * 3), T_H * 0.9, 0.0016, 0.007, teal_col)

# banda grabada: un arco oscuro bajo los glifos (lectura de relieve rebajado)
band = [(HY + r * sin(a), 0.02 + r * cos(a)) for a in [-0.86 + 1.72 * i / 16 for i in range(17)] for r in (0.165,)] + \
       [(HY + r * sin(a), 0.02 + r * cos(a)) for a in [0.86 - 1.72 * i / 16 for i in range(17)] for r in (0.095,)]
inlay("f-grabado__steel", band, T_H + 0.0003, lambda x, y, z: mix(teal_dark, teal, 0.55))
# ── glifos arcanos en relieve (cara y envés): alfabeto inventado, en arco junto al filo ──
GLIFOS = [
    [[(0, 0), (0.024, 0)], [(0.012, 0), (0.012, 0.03)], [(0, 0.03), (0.02, 0.04)]],
    [[(0, 0), (0, 0.034), (0.02, 0.04)], [(0.01, 0.012), (0.022, 0.0)]],
    [[(0, 0.004), (0.024, 0.034)], [(0.024, 0.004), (0.008, 0.024)], [(0, 0.04), (0.024, 0.04)]],
    [[(0.002, 0), (0.002, 0.04)], [(0.002, 0.02), (0.022, 0.01), (0.022, 0.036)]],
    [[(0, 0.0), (0.022, 0.014), (0.0, 0.028), (0.022, 0.042)]],
]
for s in (1, -1):
    for n, g in enumerate(GLIFOS):
        a = -0.72 + 1.44 * n / (len(GLIFOS) - 1)
        cy, cz = HY + 0.13 * sin(a), 0.02 + 0.13 * cos(a)
        ry, rz = sin(a), cos(a)  # hacia el filo
        ty, tz = cos(a), -sin(a)  # a lo largo del arco
        for stroke in g:
            pts = [(s * (T_H + 0.0008), cy + (u - 0.012) * ty + (v - 0.02) * ry, cz + (u - 0.012) * tz + (v - 0.02) * rz) for u, v in stroke]
            spine("glifo__rune", pts, [0.0024] * len(pts), glyph, RS, axis=(1, 0, 0))

# ── ojo turquesa con anillas de plata ──
loft("f-ojo__steel", [(0, y, 0, r, r) for y, r in [(HY - 0.07, 0.023), (HY - 0.06, 0.027), (HY + 0.085, 0.027), (HY + 0.095, 0.023)]], teal_dark, 8)
for y in (HY - 0.065, HY + 0.08):
    loft("f-anilla__gold", [(0, y, 0, 0.0285, 0.0285), (0, y + 0.006, 0, 0.0295, 0.0295), (0, y + 0.012, 0, 0.0285, 0.0285)], silver, 8)

# ── orbe en engaste doble (plata y cobre) ──
OY, OZ = HY + 0.01, 0.05
for s in (1, -1):
    oval("orbe__gem", (s * 0.011, OY, OZ), (0.011, 0.023, 0.023), orb_c, 14, 9)
    ring = [(s * 0.0118, OY + 0.028 * cos(a), OZ + 0.028 * sin(a)) for a in [i / RP * tau for i in range(RP + 1)]]
    spine("engaste__gold", ring, [0.0045] * len(ring), silver, RS, axis=(1, 0, 0))
    ring2 = [(s * 0.0145, OY + 0.035 * cos(a), OZ + 0.035 * sin(a)) for a in [i / RP * tau for i in range(RP + 1)]]
    spine("engaste__gold", ring2, [0.0022] * len(ring2), copper, RS, axis=(1, 0, 0))

# ── voluta en S: del engaste pasa por encima del ojo y baja por detrás del asta hasta un rizo ──
# (rama alta: sube del engaste y se cierra en gancho sobre las garras; rama baja: baja por delante del
#  asta y acaba en rizo; rama de cobre: cuelga hacia el filo)
S1 = [(0.028, 0.0), (0.05, -0.006), (0.072, -0.03), (0.068, -0.058), (0.05, -0.064), (0.044, -0.048), (0.054, -0.04)]
S3 = [(-0.028, -0.006), (-0.055, -0.03), (-0.085, -0.05), (-0.125, -0.052), (-0.16, -0.045), (-0.185, -0.03),
      (-0.192, -0.008), (-0.18, 0.004), (-0.168, -0.004)]
S2 = [(-0.035, 0.0), (-0.06, 0.016), (-0.095, 0.03), (-0.12, 0.052), (-0.11, 0.066), (-0.096, 0.058)]
for s in (1, -1):
    for path, col, r0, xx in ((S1, silver, 0.0052, 0.019), (S3, silver, 0.0056, 0.021), (S2, copper, 0.0036, 0.0135)):
        pts = [(s * xx, OY + y, OZ + z) for y, z in smooth(path, 2 if low else 3)]
        n = len(pts)
        spine("voluta__gold", pts, [r0 * (1 - 0.55 * i / (n - 1)) for i in range(n)], col, RS, axis=(1, 0, 0))
# abrazadera de plata donde la rama baja toca el asta
loft("f-anilla__gold", [(0, y, 0, r, r) for y, r in [(OY - 0.115, 0.0198), (OY - 0.108, 0.0215), (OY - 0.1, 0.0198)]], silver, 8)

# ── asta lacada: relieves grabados, rizos de plata y anillas ──
loft("asta__lacquer", [(0, y, 0, r, r) for y, r in [(-0.13, 0.0165), (0.2, 0.0175), (0.45, 0.0172), (L + 0.02, 0.016)]], lacq, 10)
for y0 in () if low else (0.07, 0.19, 0.31):
    for s in (1, -1):
        pts = [(s * 0.0177, y0 + 0.05 * t, 0.008 * sin(t * 2.4 * tau)) for t in [i / 14 for i in range(15)]]
        spine("relieve__lacquer", pts, [0.0012] * len(pts), lacq_dark, 4, axis=(1, 0, 0))
# rizos de plata en C sobre la cara del asta
for y0, sg in ((0.115, 1), (0.235, -1), (0.355, 1)):
    for s in (1, -1):
        c = [(s * 0.0172, y0 + 0.013 * sin(a), sg * 0.009 * (cos(a) - 0.3)) for a in [0.6 + i / (RP // 2) * 4.6 for i in range(RP // 2 + 1)]]
        spine("rizo__gold", c, [0.0022 - 0.0012 * i / (RP // 2) for i in range(RP // 2 + 1)], silver, RS, axis=(1, 0, 0))
for y in (-0.06, 0.04, 0.155, 0.275, 0.40, L - 0.01):
    loft("f-anilla__gold", [(0, y, 0, 0.0195, 0.0195), (0, y + 0.006, 0, 0.0203, 0.0203), (0, y + 0.012, 0, 0.0195, 0.0195)], silver, 8)
# empuñadura: tiras de cuero teñido
for k in range(3):
    yc = -0.035 + k * 0.026
    loft("tira__leather", [(0, yc + dy, 0, r, r) for dy, r in ((-0.0115, 0.0172), (-0.0085, 0.0186), (0.0085, 0.0186), (0.0115, 0.0172))],
         shade(lacq_dark, 1.25 + 0.15 * (k % 2)), 12, twist=lambda a, t, j, q, k=k: (q[0], q[1] + sin(a) * (0.005 if k % 2 else -0.005), q[2]))

# ── remate ornamental: collarín y punta de plata en cruz de aletas ──
loft("f-collar__gold", [(0, y, 0, r, r) for y, r in [(-0.125, 0.0185), (-0.135, 0.025), (-0.15, 0.022), (-0.158, 0.015)]], silver, 8)
fin = mirror([(-0.156, 0.0), (-0.156, 0.016), (-0.178, 0.044), (-0.184, 0.038), (-0.198, 0.024), (-0.204, 0.03), (-0.232, 0.0)])
fin = resample(fin, 0.004)


def fin_col(x, y, z):
    return mix(silver_dark, silver, 0.55 + 0.45 * noise3(x, y, z, 4))


plate("f-punta__gold", fin, 0.008, 0.0025, 0.004, fin_col)
# la misma aleta girada 90° (cruz de cuatro aletas que se lee desde cualquier lado)
q = offset(fin, 0.004)
rings = [(q, -0.008), (fin, -0.0025), (fin, 0.0025), (q, 0.008)]
P, F, C = [], [], []
n = len(fin)
for cont, x in rings:
    for y, z in cont:
        P.append((z, y, -x))
        C.append(mix(silver_dark, copper, 0.4))
for r in range(3):
    for i in range(n):
        j = (i + 1) % n
        F.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
for r in (0, 3):
    for t in tessellate_polygon([[V((y, z, 0)) for y, z in rings[r][0]]]):
        F.append(tuple(r * n + k for k in (t if r else reversed(t))))
emit("f-punta2__gold", P, F, C)
