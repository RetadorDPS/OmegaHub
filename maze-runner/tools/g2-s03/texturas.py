#!/usr/bin/env python3
"""G2 · Sector 3 — texturas ORIGINALES del proyecto, generadas por este programa (sin fuentes externas):
  metal_{d,n}  latón y bronce: bandas grabadas con roleos (v 0–0,375) y chapa batida lisa (v 0,5–1)
  telas        atlas de estandartes verde y granate, alfombra, mapa y paños lisos
  hojas        atlas 4×4 de follaje en luminancia neutra (el color lo pone el vértice), nenúfar, loto y glicina
  detalle      R grietas · G musgo · B variación grande · (repetible)
  agua         RG normales de olas · B espuma (repetible)
Uso: python3 tools/g2-s03/texturas.py            (numpy + Pillow; escribe textures/g2s03/*.webp)"""
import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFilter
OUT = 'textures/g2s03/'
R = np.random.default_rng(3)
random.seed(3)

def ruido(n, beta, seed):
    """ruido repetible con espectro 1/f^beta, normalizado 0..1"""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.normal(size=(n, n)))
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); k[0, 0] = 1
    x = np.real(np.fft.ifft2(f / k ** beta)); x -= x.mean(); x /= x.std()
    return np.clip(x * 0.2 + 0.5, 0, 1)

def normales(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l, dy / l, 1 / l], -1) * 0.5 + 0.5
def guarda(a, nombre, q=88):
    im = a if isinstance(a, Image.Image) else Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'))
    im.save(OUT + nombre + '.webp', quality=q, method=6); print(nombre, im.size)

# ---------------------------------------------------------------- latón grabado
N = 1024; S = 2
h = Image.new('L', (N * S, N * S), 128); d = ImageDraw.Draw(h)
def banda(y0, y1, motivo):
    y0 *= N * S; y1 *= N * S; H = y1 - y0
    d.rectangle([0, y0, N * S, y1], fill=70)                       # fondo rehundido
    for a, b in ((0, .13), (.87, 1)): d.rectangle([0, y0 + H * a, N * S, y0 + H * b], fill=205)
    for a in (.055, .945): d.line([0, y0 + H * a, N * S, y0 + H * a], fill=120, width=6)
    motivo(y0 + H / 2, H * .34)
def roleo(cy, A):
    P = N * S / 4
    pts = [(x, cy + A * .62 * math.sin(2 * math.pi * x / P)) for x in range(-20, N * S + 21, 6)]
    d.line(pts, fill=230, width=17, joint='curve')
    for i in range(-1, 9):                                         # espirales y hojas alternas
        cx = P * (i / 2 + .25); s = 1 if i % 2 == 0 else -1; ox, oy = cx, cy - s * A * .12
        esp = []
        for t in np.linspace(0, 1, 60):
            r = A * .72 * (1 - t) ** .8; a = s * (math.pi * .5 + t * 9.4)
            esp.append((ox + r * math.cos(a), oy + r * math.sin(a)))
        d.line(esp, fill=236, width=13, joint='curve'); d.ellipse([ox - 15, oy - 15, ox + 15, oy + 15], fill=245)
        for k in range(4):
            a = s * (.3 + k * .75) + (0 if s > 0 else math.pi); bx, by = ox + A * .72 * math.cos(a), oy + A * .72 * math.sin(a)
            tx, ty = bx + 58 * math.cos(a + .5 * s), by + 44 * math.sin(a + .5 * s); nx, ny = -(ty - by) * .22, (tx - bx) * .22
            d.polygon([(bx, by), ((bx + tx) / 2 + nx, (by + ty) / 2 + ny), (tx, ty), ((bx + tx) / 2 - nx, (by + ty) / 2 - ny)], fill=222)
def trenza(cy, A):
    P = N * S / 12
    for f in (0, math.pi):
        d.line([(x, cy + A * .7 * math.sin(2 * math.pi * x / P + f)) for x in range(-20, N * S + 21, 5)], fill=225, width=15)
    for i in range(25): x = P * (i / 2 + .25); d.ellipse([x - 13, cy - 13, x + 13, cy + 13], fill=245)
banda(0, .25, roleo); banda(.25, .375, trenza)
h = np.asarray(h.filter(ImageFilter.GaussianBlur(3)).resize((N, N), Image.LANCZOS)) / 255.
bat = ruido(N, 1.5, 5); fino = ruido(N, .7, 6)
liso = np.zeros_like(h); liso[N // 2:] = 1
h = h + (bat - .5) * (.10 + .30 * liso) + (fino - .5) * .05
hueco = np.asarray(Image.fromarray((np.clip(h, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(7))) / 255.
cav = np.clip(.5 + (h - hueco) * 1.8, 0, 1)                        # aristas claras, rincones con pátina
base = np.array([.70, .50, .24]); osc = np.array([.17, .115, .06]); luz = np.array([1., .82, .47]); verd = np.array([.20, .31, .26])
t = cav[..., None]; col = np.where(t < .5, osc + (base - osc) * t * 2, base + (luz - base) * (t - .5) * 2)
rel = np.clip((h - .25) / .5, 0, 1)[..., None]; rel[N // 2:] = 1; col = col * (.34 + .66 * rel)
v = np.clip((ruido(N, 1.7, 8) - .68) * 5, 0, 1)[..., None]; col = col * (1 - .45 * v) + verd * .45 * v
col *= (.82 + .36 * ruido(N, 1.2, 9))[..., None]
guarda(col, 'metal_d'); guarda(normales(h, 5.5), 'metal_n', 90)

# ---------------------------------------------------------------- telas
T = 1024; at = Image.new('RGBA', (T, T), (0, 0, 0, 0))
def tejido(w, hh, rgb, seed):
    n = np.resize(ruido(512, 1.6, seed), (hh, w)); y, x = np.mgrid[0:hh, 0:w]
    trama = 1 + .05 * np.sin(x * 2.1) * np.sin(y * 2.1)
    pliegue = .90 + .13 * np.sin(x / w * 17 + n * 4)
    a = np.array(rgb)[None, None] * (.72 + .56 * n)[..., None] * trama[..., None] * pliegue[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).convert('RGBA')
ORO = (214, 164, 78, 255); ORO2 = (150, 104, 42, 255)
def anillos(dr, cx, cy, r, w, c, roto=True):
    for i, k in enumerate((1, .7, .42)):
        for j in range(4):
            a = j * 90 + 12 + i * 23; e = a + (70 if roto else 90); q = r * k
            dr.arc([cx - q, cy - q, cx + q, cy + q], a, e, fill=c, width=w)
def emblema(dr, cx, cy, s, c):
    """espada entre dos ramas que se abren, sobre los tres anillos"""
    dr.polygon([(cx, cy - 1.75 * s), (cx + .11 * s, cy - 1.45 * s), (cx + .09 * s, cy + .55 * s), (cx - .09 * s, cy + .55 * s), (cx - .11 * s, cy - 1.45 * s)], fill=c)
    dr.polygon([(cx - .5 * s, cy + .5 * s), (cx, cy + .62 * s), (cx + .5 * s, cy + .5 * s), (cx, cy + .82 * s)], fill=c)
    dr.line([(cx, cy + .7 * s), (cx, cy + 1.6 * s)], fill=c, width=int(.1 * s)); dr.ellipse([cx - .13 * s, cy + 1.5 * s, cx + .13 * s, cy + 1.76 * s], fill=c)
    for q in (-1, 1):
        for k, (L, ab) in enumerate(((1.35, .62), (1.0, .85), (.62, .95))):
            p = [(cx + q * (ab * s * math.sin(u * 1.7)) * (.35 + u * .65), cy + (.35 + k * .34) * s - L * s * u * 1.05) for u in np.linspace(0, 1, 18)]
            dr.line(p, fill=c, width=max(3, int(.085 * s)), joint='curve')
            x, y = p[-1]; dr.polygon([(x - q * .05 * s, y + .12 * s), (x + q * .20 * s, y - .10 * s), (x - q * .02 * s, y - .30 * s)], fill=c)
def estandarte(x0, rgb, roto, seed):
    w, hh = 256, 768; im = tejido(w, hh, rgb, seed); dr = ImageDraw.Draw(im)
    for m, ww, c in ((9, 9, ORO), (24, 3, ORO2)):
        dr.line([(m, 0), (m, 640), (w / 2, 756 - m), (w - m, 640), (w - m, 0)], fill=c, width=ww, joint='curve'); dr.line([(0, m), (w, m)], fill=c, width=ww)
    emblema(dr, w / 2, 330, 104, ORO2); emblema(dr, w / 2 - 2, 327, 101, ORO)
    m = Image.new('L', (w, hh), 0); dm = ImageDraw.Draw(m); r = random.Random(seed)
    if roto:                                                       # bajos deshilachados y rasgones
        p = [(0, 0), (w, 0)]; x = w
        while x > 0: p.append((x, 768 - abs(x - w / 2) * .55 - r.random() * 90 - (120 if r.random() < .22 else 0))); x -= r.randint(7, 20)
        dm.polygon(p + [(0, 640)], fill=255)
        for _ in range(7):
            x, y, L = r.randint(20, 236), r.randint(120, 560), r.randint(30, 90); dm.polygon([(x, y), (x + r.randint(4, 13), y + L * .5), (x + r.randint(-8, 8), y + L), (x - r.randint(3, 9), y + L * .4)], fill=0)
    else: dm.polygon([(0, 0), (w, 0), (w, 644), (w / 2, 766), (0, 644)], fill=255)
    im.putalpha(m); at.paste(im, (x0, 0))
estandarte(0, (.055, .235, .235), False, 21); estandarte(256, (.37, .055, .065), True, 22)
al = tejido(512, 512, (.30, .10, .08), 23); dr = ImageDraw.Draw(al)   # alfombra
for m, w, c in ((14, 10, ORO), (34, 26, (22, 58, 60, 255)), (66, 5, ORO), (78, 2, ORO2)): dr.rectangle([m, m, 512 - m, 512 - m], outline=c, width=w)
for i in range(12):
    for s in ((44 + i * 38.5, 47), (44 + i * 38.5, 465), (47, 44 + i * 38.5), (465, 44 + i * 38.5)): dr.polygon([(s[0], s[1] - 9), (s[0] + 9, s[1]), (s[0], s[1] + 9), (s[0] - 9, s[1])], fill=ORO)
for i in range(4): dr.regular_polygon((256, 256, 150 - i * 32), 4, 45 if i % 2 else 0, fill=[(22, 58, 60, 255), (120, 34, 28, 255), (196, 148, 70, 255), (54, 22, 18, 255)][i])
at.paste(al, (512, 0))
mp = tejido(256, 256, (.74, .62, .42), 24); dr = ImageDraw.Draw(mp); r = random.Random(4)   # mapa
for i in range(3): dr.arc([128 - 34 - 22 * i, 128 - 34 - 22 * i, 128 + 34 + 22 * i, 128 + 34 + 22 * i], 20 + 40 * i, 300 + 40 * i, fill=(84, 52, 28, 255), width=4)
for i in range(22):
    x, y = r.randint(2, 30) * 8, r.randint(2, 30) * 8
    if math.hypot(x - 128, y - 128) > 88: dr.line([(x, y), (x + r.choice((-32, 32)), y), (x + 32, y + r.choice((-24, 24)))], fill=(96, 62, 34, 255), width=3)
dr.line([(16, 230), (70, 190), (110, 200), (128, 128)], fill=(150, 30, 22, 255), width=4)
at.paste(mp, (512, 512))
for i, c in enumerate(((.07, .25, .25), (.36, .06, .07), (.46, .40, .30))): at.paste(tejido(128, 256, c, 30 + i), (0 + 128 * i, 768))
at.paste(tejido(256, 256, (.42, .30, .20), 34), (768, 512)); at.paste(tejido(512, 256, (.50, .45, .36), 35), (512, 768))
guarda(at, 'telas', 86)

# ---------------------------------------------------------------- hojas
C = 256; K = 3; hj = Image.new('RGBA', (C * 4, C * 4), (0, 0, 0, 0))
def hoja(dr, x, y, L, a, lob, lum, r):
    """una hoja con nervio: lob 0 = lanceolada, 1 = lobulada (hiedra), 2 = redondeada"""
    n = 26; pts = []
    for i in range(n):
        t = i / (n - 1) * 2 - 1; s = 1 if t >= 0 else -1; u = 1 - abs(t)          # de la punta al peciolo por los dos lados
        if lob == 1: w = (.44 * math.sin(math.pi * min(1, u * .95 + .02)) ** .8) * (1 + .38 * math.cos(u * 13))
        elif lob == 2: w = .40 * math.sin(math.pi * u ** .8) ** .75
        else: w = .20 * math.sin(math.pi * u ** .85)
        px, py = (1 - u) * L, s * w * L
        pts.append((x + px * math.cos(a) - py * math.sin(a), y + px * math.sin(a) + py * math.cos(a)))
    m = n // 2; c = lambda k: tuple(int(255 * min(1, max(0, lum * k * z))) for z in (1.0, 1.0, .92)) + (255,)
    dr.polygon(pts[:m + 1] + [(x, y)], fill=c(.86)); dr.polygon(pts[m:] + [(x, y)], fill=c(1.10))
    dr.line([(x, y), (x + L * .92 * math.cos(a), y + L * .92 * math.sin(a))], fill=c(1.35), width=max(2, int(L * .03)))
def celda(i, fn):
    im = Image.new('RGBA', (C * K, C * K), (0, 0, 0, 0)); fn(ImageDraw.Draw(im), random.Random(100 + i), C * K)
    im = im.resize((C, C), Image.LANCZOS)
    a = np.asarray(im).astype(float); al = a[..., 3:] / 255; b = a[..., :3] * al                         # sangrado de color bajo el borde
    for _ in range(3):
        bl = np.asarray(Image.fromarray(np.clip(b, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float); wa = np.asarray(Image.fromarray((np.clip(al[..., 0], 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float)[..., None] / 255
        f = np.where(wa > .02, bl / np.maximum(wa, .02), 110); b = a[..., :3] * al + f * (1 - al); al = np.maximum(al, (wa > .02) * 1.)
    im = Image.fromarray(np.dstack([np.clip(b, 0, 255), a[..., 3]]).astype('uint8'), 'RGBA'); hj.paste(im, ((i % 4) * C, (i // 4) * C))
def racimo(lob, n, lmin, lmax):
    def f(dr, r, Z):
        for k in range(n):
            q = k / n; a = r.random() * 6.283; rr = Z * .30 * (1 - q) ** .6 * r.random() ** .55
            hoja(dr, Z / 2 + rr * math.cos(a), Z / 2 + rr * math.sin(a), Z * (lmin + (lmax - lmin) * r.random()), a + r.uniform(-.9, .9), lob, .42 + .42 * q + r.uniform(-.07, .07), r)
    return f
celda(0, racimo(1, 30, .16, .24)); celda(1, racimo(1, 22, .18, .27)); celda(2, racimo(2, 40, .12, .18)); celda(3, racimo(0, 44, .16, .24))
def mata(n, ancho, lob, L):
    def f(dr, r, Z):
        for k in range(n):
            a = -math.pi / 2 + r.uniform(-ancho, ancho); l = Z * L * r.uniform(.55, 1); x, y = Z / 2 + r.uniform(-.13, .13) * Z, Z * .985
            if lob is None:                                          # brizna curvada
                p = [(x + l * u * math.cos(a + u * .5 * (1 if math.cos(a) > 0 else -1)), y + l * u * math.sin(a)) for u in np.linspace(0, 1, 9)]; w = Z * .013
                lum = int(255 * r.uniform(.45, .95)); dr.polygon([(px - w * (1 - i / 8), py) for i, (px, py) in enumerate(p)] + [(px + w * (1 - i / 8), py) for i, (px, py) in reversed(list(enumerate(p)))], fill=(lum, lum, int(lum * .85), 255))
            else: hoja(dr, x, y, l, a, lob, r.uniform(.45, .9), r)
    return f
celda(4, mata(46, .75, None, .92)); celda(5, mata(17, .85, 0, .72)); celda(6, mata(24, .28, None, .97))
def glicina(dr, r, Z):
    for k in range(170):
        v = k / 170; w = .30 * (1 - v) ** .7 + .02; x = Z / 2 + r.uniform(-w, w) * Z; y = Z * (.03 + .93 * v); s = Z * r.uniform(.022, .04) * (1.15 - .5 * v); l = r.uniform(.7, 1.1)
        dr.ellipse([x - s, y - s * .8, x + s, y + s * .8], fill=(int(172 * l), int(134 * l), int(214 * l), 255)); dr.ellipse([x - s * .4, y - s * .5, x + s * .3, y], fill=(int(214 * l), int(190 * l), 235, 255))
celda(7, glicina)
def nenufar(dr, r, Z):
    p = [(Z / 2, Z / 2)] + [(Z / 2 + Z * .47 * math.cos(a) * (1 + .02 * math.sin(9 * a)), Z / 2 + Z * .47 * math.sin(a) * (1 + .02 * math.sin(9 * a))) for a in np.linspace(.22, 6.06, 60)]
    dr.polygon(p, fill=(70, 122, 58, 255), outline=(126, 160, 78, 255)); dr.line(p[1:], fill=(140, 150, 78, 255), width=10)
    for a in np.linspace(.4, 5.9, 15): dr.line([(Z / 2, Z / 2), (Z / 2 + Z * .43 * math.cos(a), Z / 2 + Z * .43 * math.sin(a))], fill=(112, 160, 84, 255), width=5)
celda(8, nenufar)
def petalo(dr, r, Z):
    for i, w in enumerate((.30, .24, .17, .09)):
        c = [(196, 78, 128, 255), (226, 116, 160, 255), (246, 168, 196, 255), (255, 214, 226, 255)][i]
        dr.polygon([(Z / 2 + s * w * Z * math.sin(math.pi * u ** .72), Z * (.98 - .95 * u)) for s in (-1, 1) for u in (np.linspace(0, 1, 24) if s < 0 else np.linspace(1, 0, 24))], fill=c)
celda(9, petalo)
def caidas(dr, r, Z):
    for _ in range(26): hoja(dr, r.uniform(.06, .94) * Z, r.uniform(.06, .94) * Z, Z * r.uniform(.05, .10), r.random() * 6.28, r.choice((0, 2, 2)), r.uniform(.55, 1), r)
celda(10, caidas)
def florecillas(dr, r, Z):
    mata(20, .8, None, .7)(dr, r, Z)
    for _ in range(16):
        x, y, s = r.uniform(.15, .85) * Z, r.uniform(.1, .6) * Z, Z * .028
        for k in range(5): dr.ellipse([x + s * math.cos(k * 1.257) - s * .75, y + s * math.sin(k * 1.257) - s * .75, x + s * math.cos(k * 1.257) + s * .75, y + s * math.sin(k * 1.257) + s * .75], fill=(255, 246, 214, 255))
        dr.ellipse([x - s * .5, y - s * .5, x + s * .5, y + s * .5], fill=(232, 170, 60, 255))
celda(11, florecillas)
def cojin(dr, r, Z):
    for _ in range(900):
        a, q = r.random() * 6.28, r.random() ** .6 * .46 * Z; x, y, s = Z / 2 + q * math.cos(a), Z / 2 + q * math.sin(a), Z * r.uniform(.008, .022); l = int(255 * r.uniform(.35, .85)); dr.ellipse([x - s, y - s, x + s, y + s], fill=(l, l, int(l * .7), 255))
celda(12, cojin); celda(13, racimo(0, 26, .20, .30)); celda(14, mata(13, .9, 2, .55)); celda(15, racimo(2, 60, .07, .11))
guarda(hj, 'hojas', 88)

# ---------------------------------------------------------------- detalle repetible
D = 512
yy, xx = np.mgrid[0:D, 0:D].astype(float); w1, w2 = ruido(D, 1.8, 40), ruido(D, 1.8, 41)
xx = xx + (w1 - .5) * 70; yy = yy + (w2 - .5) * 70
p = R.random((34, 2)) * D; ds = np.full((D, D, 2), 1e9)
for q in p:
    for ox in (-D, 0, D):
        for oy in (-D, 0, D):
            dd = np.hypot(xx - q[0] - ox, yy - q[1] - oy); m = dd < ds[..., 0]; ds[..., 1] = np.where(m, ds[..., 0], np.minimum(ds[..., 1], dd)); ds[..., 0] = np.where(m, dd, ds[..., 0])
borde = ds[..., 1] - ds[..., 0]; grosor = .5 + 4.2 * np.clip(ruido(D, 1.6, 42) - .42, 0, 1)
gr = np.clip(1 - borde / np.maximum(grosor, .01) / 1.7, 0, 1) * np.clip((ruido(D, 1.9, 43) - .46) * 9, 0, 1)
mu = np.clip(ruido(D, 1.25, 44) * .7 + ruido(D, .7, 45) * .3, 0, 1); gd = ruido(D, 2.0, 46)
guarda(np.dstack([gr, mu, gd]), 'detalle', 90)

# ---------------------------------------------------------------- agua
def olas(seed, k0, n=34):
    r = np.random.default_rng(seed); y, x = np.mgrid[0:D, 0:D] / D * 2 * np.pi; h = np.zeros((D, D))
    for _ in range(n):
        a, k = r.random() * 6.283, k0 * r.uniform(.6, 1.7); kx, ky = round(k * math.cos(a)), round(k * math.sin(a)); h += np.sin(kx * x + ky * y + r.random() * 6.283) / max(1, math.hypot(kx, ky)) ** .8
    return h / h.std()
h = olas(50, 5) * .6 + olas(51, 12) * .35; h = np.exp(h * .55); n = normales(h, 5)
pts = R.random((70, 2)) * D; d0 = np.full((D, D), 1e9); d1 = d0.copy(); y, x = np.mgrid[0:D, 0:D] + (np.dstack([w1, w2]).transpose(2, 0, 1) - .5) * 60
for q in pts:
    for ox in (-D, 0, D):
        for oy in (-D, 0, D):
            dd = np.hypot(x - q[0] - ox, y - q[1] - oy); m = dd < d0; d1 = np.where(m, d0, np.minimum(d1, dd)); d0 = np.where(m, dd, d0)
esp = np.clip(1 - (d1 - d0) / 9, 0, 1) ** 1.4
guarda(np.dstack([n[..., 0], n[..., 1], esp]), 'agua', 92)
