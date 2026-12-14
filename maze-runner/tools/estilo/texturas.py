"""Texturas de la experiencia estilizada: hierba, tierra, tablas y tejas.

Horneado reproducible y periódico (se repiten sin costura), pintado a mano por
código: capas de ruido, trazos y piezas. Albedo en WebP. Sin recursos externos.
Uso: python3 tools/estilo/texturas.py  (desde maze-runner/)
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

out = Path('estilo/tex')
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(90914)


def noise(N, n, seed=None):
    r = rng if seed is None else np.random.default_rng(seed)
    v = r.standard_normal((n, n)).astype('f')
    y, x = np.indices((N, N), dtype='f')
    return map_coordinates(v, [y * (n / N), x * (n / N)], order=3, mode='grid-wrap')


def sat(a):
    return np.clip(a, 0, 1)


def save(name, rgb, q=82):
    Image.fromarray((sat(rgb) * 255).astype('u1')).save(out / (name + '.webp'), quality=q, method=6)


def wrapblur(a, s):
    return gaussian_filter(a, s, mode='wrap')


def hierba(N=1024):
    """Césped pintado: masas de color, briznas en abanico, tréboles y flores menudas."""
    big, mid, fine = noise(N, 6), noise(N, 22), noise(N, 90)
    base = np.stack([0.27 + 0.025 * big + 0.02 * mid, 0.4 + 0.03 * big + 0.025 * mid, 0.13 + 0.015 * mid], -1)
    warm = sat(0.5 + 0.6 * noise(N, 9))[..., None]
    base = base * (1 - 0.35 * warm) + np.array([0.36, 0.38, 0.14]) * 0.35 * warm
    img = base.copy()
    acc = np.zeros((N, N), 'f')
    shade = np.zeros((N, N), 'f')
    # Briznas: trazos cortos inclinados, más claros en la punta.
    n = 26000
    xs, ys = rng.uniform(0, N, n), rng.uniform(0, N, n)
    ang = rng.normal(-np.pi / 2, 0.45, n)
    ln = rng.uniform(5, 15, n)
    for k in range(n):
        L = int(ln[k])
        t = np.arange(L)
        px = (xs[k] + np.cos(ang[k]) * t + 0.04 * t * t * np.sign(np.sin(k))).astype(int) % N
        py = (ys[k] + np.sin(ang[k]) * t).astype(int) % N
        acc[py, px] += (t / L) * 0.9
        shade[(py + 2) % N, (px + 1) % N] += 0.25
    acc = wrapblur(acc, 0.6)
    shade = wrapblur(shade, 1.6)
    img *= (1 - 0.35 * sat(shade))[..., None]
    img += acc[..., None] * np.array([0.16, 0.2, 0.05])
    # Tréboles y flores menudas en manchas.
    patch = sat((noise(N, 12) - 0.6) * 3)
    fl = rng.uniform(0, 1, (N, N)) < 0.0016 * patch
    fy, fx = np.nonzero(fl)
    cols = [np.array([0.95, 0.9, 0.7]), np.array([0.85, 0.7, 0.95]), np.array([1, 0.85, 0.35])]
    for i, (y0, x0) in enumerate(zip(fy, fx)):
        c = cols[i % 3]
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                if dx * dx + dy * dy <= 4:
                    img[(y0 + dy) % N, (x0 + dx) % N] = c * (0.8 + 0.2 * (dx == 0 and dy == 0))
    img *= (0.9 + 0.1 * fine)[..., None]
    save('hierba', img)


def tierra(N=512):
    """Tierra batida: grano, guijarros redondeados y grietas finas."""
    big, mid, fine = noise(N, 5), noise(N, 20), noise(N, 120)
    img = np.stack([0.43 + 0.05 * big + 0.03 * mid, 0.33 + 0.04 * big + 0.025 * mid, 0.22 + 0.03 * big], -1)
    img *= (0.88 + 0.12 * fine)[..., None]
    y, x = np.indices((N, N), dtype='f')
    peb = np.zeros((N, N), 'f')
    for k in range(420):
        cx, cy, r = rng.uniform(0, N), rng.uniform(0, N), rng.uniform(1.6, 6.5)
        dx = (x - cx + N / 2) % N - N / 2
        dy = (y - cy + N / 2) % N - N / 2
        d = np.sqrt((dx / r) ** 2 + (dy / (r * rng.uniform(0.6, 1))) ** 2)
        m = sat(1 - d) ** 0.6
        peb = np.maximum(peb, m * rng.uniform(0.6, 1))
    light = sat(wrapblur(peb, 1.2) - np.roll(np.roll(wrapblur(peb, 1.2), 2, 0), 2, 1))
    stone = np.stack([0.7 + 0 * peb, 0.64 + 0 * peb, 0.56 + 0 * peb], -1) * (0.8 + 0.2 * noise(N, 60))[..., None]
    img = img * (1 - peb[..., None]) + stone * peb[..., None]
    img *= (1 - 0.55 * sat(np.roll(np.roll(peb, -3, 0), -2, 1) - peb))[..., None]
    img += 0.08 * light[..., None]
    cr = sat(1 - np.abs(noise(N, 14)) * 14) * sat(noise(N, 7) * 2)
    img *= (1 - 0.28 * cr)[..., None]
    save('tierra', img)


def tablas(N=512):
    """Tablas de madera: ocho por textura, veta ondulada, juntas oscuras y clavos."""
    y, x = np.indices((N, N), dtype='f')
    rows = 8
    w = N / rows
    k = np.floor(x / w)
    u = (x % w) / w
    off = rng.uniform(0, N, rows)
    tone = rng.uniform(0.82, 1.12, rows)
    grain = np.sin(u * 38 + 1.6 * noise(N, 6) + 0.8 * np.sin((y + off[k.astype(int)]) * 0.02)) * 0.5 + 0.5
    grain = 0.75 + 0.25 * grain ** 3
    knots = sat(1 - np.abs(noise(N, 30)) * 6) * sat(noise(N, 9) - 0.4)
    base = np.stack([0.52 * np.ones_like(x), 0.35 * np.ones_like(x), 0.21 * np.ones_like(x)], -1)
    img = base * (grain * tone[k.astype(int)])[..., None] * (1 - 0.35 * knots)[..., None]
    edge = sat(1 - np.minimum(u, 1 - u) * w / 2.4)
    img *= (1 - 0.6 * edge)[..., None]
    # Cortes transversales y clavos.
    for r in range(rows):
        for cut in rng.uniform(0, N, 2):
            band = sat(1 - np.abs(((y - cut + N / 2) % N) - N / 2) / 1.6) * (k == r)
            img *= (1 - 0.55 * band)[..., None]
            for s in (0.22, 0.78):
                cx = (r + s) * w
                for cy in (cut + 7, cut - 7):
                    d = np.hypot(((x - cx + N / 2) % N) - N / 2, ((y - cy + N / 2) % N) - N / 2)
                    m = sat(1 - d / 2.2)
                    img = img * (1 - m[..., None]) + np.array([0.18, 0.16, 0.15]) * m[..., None]
    img *= (0.92 + 0.08 * noise(N, 80))[..., None]
    save('tablas', img)


def tejas(N=512):
    """Tejas de pizarra y madera: hileras escalonadas de piezas redondeadas."""
    y, x = np.indices((N, N), dtype='f')
    rows, cols = 10, 8
    h, w = N / rows, N / cols
    r = np.floor(y / h)
    xo = (x + (r % 2) * w / 2) % N
    c = np.floor(xo / w)
    u = (xo % w) / w
    v = (y % h) / h
    idx = (r * cols + c).astype(int)
    tone = rng.uniform(0.75, 1.15, rows * cols)[idx]
    hue = rng.uniform(0, 1, rows * cols)[idx]
    lip = 1 - 0.28 * (2 * np.abs(u - 0.5)) ** 2
    round_ = sat((lip - v) * 3)
    base = np.stack([0.42 + 0.1 * hue, 0.3 + 0.05 * hue, 0.24 + 0 * hue], -1)
    img = base * tone[..., None] * (0.7 + 0.3 * round_)[..., None]
    gap = sat(1 - np.minimum(u, 1 - u) * w / 1.8) + sat(1 - np.abs(v - lip) * h / 2.2) + (v > lip) * 0.5
    img *= (1 - 0.6 * sat(gap))[..., None]
    moss = sat((noise(N, 10) - 0.45) * 2.2) * sat(v * 1.4)
    img = img * (1 - 0.5 * moss[..., None]) + np.array([0.3, 0.38, 0.16]) * 0.5 * moss[..., None]
    img *= (0.9 + 0.1 * noise(N, 70))[..., None]
    save('tejas', img)


hierba()
tierra()
tablas()
tejas()
for f in sorted(out.glob('*.webp')):
    print(f.name, f.stat().st_size)
