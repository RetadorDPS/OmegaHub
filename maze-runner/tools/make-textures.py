"""Genera las texturas web del juego (maze-runner/textures/) a partir de los
originales PBR 4K guardados en assets-originales/texturas-pbr/.

Uso (desde la raíz del repositorio):
    pip install OpenEXR pillow numpy
    python3 maze-runner/tools/make-textures.py

Salida: JPG de 1024 px, tileables (sin costuras):
  *_diff.jpg  color (sRGB)
  *_nor.jpg   mapa de normales (convención OpenGL, la que usa three.js)
Las normales salen del EXR original cuando existe; si no, se calculan del
mapa de desplazamiento de 16 bits (Sobel con bordes envolventes = tileable).
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets-originales', 'texturas-pbr')
OUT = os.path.join(ROOT, 'maze-runner', 'textures')
N = 1024
Q_DIFF, Q_NOR = 84, 90


def load_rgb(path, n=N):
    im = Image.open(path).convert('RGB')
    return np.asarray(im.resize((n, n), Image.LANCZOS), dtype=np.float32) / 255.0


def load_disp(path, n=N):
    im = Image.open(path)
    a = np.asarray(im, dtype=np.float32)
    a = a / (65535.0 if a.max() > 255 else 255.0)
    im = Image.fromarray(a.astype(np.float32), mode='F').resize((n, n), Image.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def load_exr_normal(path, n=N):
    import OpenEXR
    with OpenEXR.File(path) as e:
        px = e.channels()['RGB'].pixels.astype(np.float32)
    rgb = np.clip(px, 0, 1)
    out = np.zeros((n, n, 3), np.float32)
    for c in range(3):
        out[..., c] = np.asarray(Image.fromarray(rgb[..., c], mode='F').resize((n, n), Image.LANCZOS))
    # renormaliza tras el reescalado
    v = out * 2 - 1
    v /= np.linalg.norm(v, axis=2, keepdims=True) + 1e-6
    return v


def normal_from_disp(h, strength):
    # Sobel envolvente: el mapa sigue siendo tileable
    r = lambda a, dy, dx: np.roll(np.roll(a, dy, 0), dx, 1)
    gx = (r(h, 1, -1) + 2 * r(h, 0, -1) + r(h, -1, -1)) - (r(h, 1, 1) + 2 * r(h, 0, 1) + r(h, -1, 1))
    gy = (r(h, -1, 1) + 2 * r(h, -1, 0) + r(h, -1, -1)) - (r(h, 1, 1) + 2 * r(h, 1, 0) + r(h, 1, -1))
    # OpenGL: +Y hacia arriba en la imagen (fila 0 = arriba)
    v = np.dstack([gx * strength, -gy * strength, np.ones_like(h)])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    return v


def tile_noise(n, seed, power):
    """Ruido fractal periódico (FFT): tileable por construcción."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((n, n)))
    k = np.fft.fftfreq(n)
    kk = np.sqrt(k[None, :] ** 2 + k[:, None] ** 2)
    kk[0, 0] = 1
    a = np.real(np.fft.ifft2(f / kk ** power))
    a = (a - a.mean()) / (a.std() + 1e-6)
    return a


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mossify(rgb, disp, amount, seed, wet=0.0):
    """Musgo verde en grietas y llagas (zonas bajas del desplazamiento) y en
    manchas grandes de ruido fractal — los muros cubiertos de la película."""
    n = rgb.shape[0]
    big = tile_noise(n, seed, 1.6)
    fine = tile_noise(n, seed + 1, 0.9)
    low = 1 - smooth(disp, np.percentile(disp, 15), np.percentile(disp, 55))
    m = smooth(big * 0.55 + low * 1.5 + fine * 0.35, 1.35 - amount * 1.6, 2.2 - amount * 1.6) * 0.88
    moss_dark = np.array([0.09, 0.12, 0.05], np.float32)
    moss_lite = np.array([0.21, 0.25, 0.10], np.float32)
    t = smooth(fine, -1, 1.5)[..., None]
    moss = moss_dark * (1 - t) + moss_lite * t
    # el musgo sigue algo la luz de la piedra que tapa
    lum = rgb.mean(axis=2, keepdims=True)
    moss = moss * (0.65 + lum * 0.9)
    out = rgb * (1 - m[..., None]) + moss * m[..., None]
    if wet > 0:  # manchas de humedad: oscurece un poco
        damp = smooth(tile_noise(n, seed + 7, 1.8), 0.3, 1.6)[..., None]
        out *= 1 - damp * wet
    return out


def grade(rgb, sat=1.0, gain=(1, 1, 1), gamma=1.0):
    lum = rgb.mean(axis=2, keepdims=True)
    out = lum + (rgb - lum) * sat
    out = out * np.array(gain, np.float32)
    return np.clip(out, 0, 1) ** gamma


def save_rgb(a, name, q):
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(
        os.path.join(OUT, name), quality=q, optimize=True, progressive=True)
    print('  ', name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')


def save_nor(v, name):
    save_rgb(v * 0.5 + 0.5, name, Q_NOR)


def main():
    p = lambda m, f: os.path.join(SRC, m, f)

    print('monastery_stone_floor -> suelo de losas')
    d = load_rgb(p('monastery_stone_floor', 'monastery_stone_floor_diff_4k.jpg'))
    h = load_disp(p('monastery_stone_floor', 'monastery_stone_floor_disp_4k.png'))
    save_rgb(grade(d, 0.8, (1.0, 0.98, 0.95), 0.95), 'floor_stone_diff.jpg', Q_DIFF)
    save_nor(normal_from_disp(h, 6.0), 'floor_stone_nor.jpg')

    print('old_stone_wall -> muros de mampostería')
    d = load_rgb(p('old_stone_wall', 'old_stone_wall_diff_4k.jpg'))
    h = load_disp(p('old_stone_wall', 'old_stone_wall_disp_4k.png'))
    save_rgb(grade(mossify(d, h, 0.55, 11, wet=0.25), 0.9, (0.96, 1.0, 0.96), 1.05), 'wall_stone_moss_diff.jpg', Q_DIFF)
    save_rgb(grade(d, 0.95, (1.03, 1.0, 0.93), 0.95), 'wall_stone_diff.jpg', Q_DIFF)
    save_nor(load_exr_normal(p('old_stone_wall', 'old_stone_wall_nor_gl_4k.exr')), 'wall_stone_nor.jpg')

    print('rock_surface -> muros colosales del Área y suelo de roca')
    d = load_rgb(p('rock_surface', 'rock_surface_diff_4k.jpg'))
    h = load_disp(p('rock_surface', 'rock_surface_disp_4k.png'))
    # el Área: roca gris verdosa, cubierta de musgo como en la película
    save_rgb(grade(mossify(grade(d, 0.45, (0.92, 0.95, 0.95), 1.0), h, 0.7, 23, wet=0.35), 0.95, (1, 1, 1), 1.0), 'rock_moss_diff.jpg', Q_DIFF)
    save_rgb(grade(d, 0.9, (1.04, 1.0, 0.92), 0.92), 'rock_diff.jpg', Q_DIFF)
    save_nor(normal_from_disp(h, 9.0), 'rock_nor.jpg')


if __name__ == '__main__':
    sys.exit(main())
