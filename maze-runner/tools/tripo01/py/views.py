import sys, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glb import mesh
from rutas import MODELOS as D, TRABAJO, DATOS
imgs = []
for n in ['Mateo', 'Iria', 'Marea']:
    j, b, P, I = mesh(D + n + '.glb')
    S = 600
    for ax, lab in [((0, 1), 'front'), ((2, 1), 'side')]:
        im = Image.new('L', (S, S), 255); d = ImageDraw.Draw(im)
        u = P[:, ax[0]]; v = P[:, ax[1]]
        px = ((u + 0.5) * S).astype(int); py = ((1 - v / 1.0) * S).astype(int)
        im2 = np.full((S, S), 255, np.uint8); m = (px >= 0) & (px < S) & (py >= 0) & (py < S); im2[py[m], px[m]] = 0
        im = Image.fromarray(im2).convert('RGB'); d = ImageDraw.Draw(im)
        for k in range(0, 11): y = int((1 - k / 10) * S); d.line([(0, y), (S, y)], fill=(255, 0, 0)); d.text((2, y - 10), f'{k/10:.1f}', fill=(255, 0, 0))
        for k in range(-5, 6): x = int((k / 10 + 0.5) * S); d.line([(x, 0), (x, S)], fill=(0, 0, 255))
        d.text((10, 10), n + ' ' + lab, fill=(0, 128, 0))
        imgs.append(im)
W = Image.new('RGB', (600 * 6, 600), 'white')
for i, im in enumerate(imgs): W.paste(im, (600 * i, 0))
W.save(TRABAJO + 'sil.png')
