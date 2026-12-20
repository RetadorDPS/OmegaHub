"""Hoja de revisión: silueta de frente y de lado de cada cuerpo con las alturas estimadas (y el esqueleto medido si
existe <modelo>.fit.json). python3 vistas.py <carpeta> <salida.png> [modelos...]"""
import sys, os, json, glob, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from adivinar import sample
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tripo01', 'py'))
from glb import mesh
D, out = sys.argv[1], sys.argv[2]
names = sys.argv[3:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(D + '/*.glb'))
EDGES = [('pelvis','spine_01'),('spine_01','spine_02'),('spine_02','spine_03'),('spine_03','neck_01'),('neck_01','Head')]
for s in ['_l','_r']:
    EDGES += [('spine_03','clavicle'+s),('clavicle'+s,'upperarm'+s),('upperarm'+s,'lowerarm'+s),('lowerarm'+s,'hand'+s),('hand'+s,'tip'+s),
              ('pelvis','thigh'+s),('thigh'+s,'calf'+s),('calf'+s,'foot'+s),('foot'+s,'ball'+s),('ball'+s,'ball_leaf'+s)]
W = int(os.environ.get('LADO', 220)); tiles = []
for n in names:
    j, b, P, I = mesh(f'{D}/{n}.glb'); S = sample(P, I, 120000)
    G = json.load(open(f'{D}/{n}.guess.json')) if os.path.exists(f'{D}/{n}.guess.json') else {}
    J = json.load(open(f'{D}/{n}.fit.json')) if os.path.exists(f'{D}/{n}.fit.json') else {}
    tile = Image.new('RGB', (2 * W, W + 16), 'white'); d = ImageDraw.Draw(tile)
    for k, ax in enumerate((0, 2)):
        sc = W / 1.02; ox = k * W + W / 2
        u = (ox + S[:, ax] * sc).astype(int); v = ((1.0 - S[:, 1]) * sc + 4).astype(int)
        im = np.array(tile)
        for g in np.arange(-0.5, 0.51, 0.1):
            gx = int(ox + g * sc)
            if k * W <= gx < (k + 1) * W: im[:W, gx] = (230, 236, 255) if abs(g) > 1e-6 else (255, 200, 200)
        for g in np.arange(0, 1.01, 0.1):
            gy = int((1.0 - g) * sc + 4)
            if 0 <= gy < W: im[gy, k * W:(k + 1) * W] = (230, 236, 255)
        m = (u >= k * W) & (u < (k + 1) * W) & (v >= 0) & (v < W)
        dep = S[:, 2 - ax] if ax == 0 else -S[:, 0]
        c = (120 + 100 * (dep - dep.min()) / max(1e-6, np.ptp(dep))).astype(np.uint8)
        im[v[m], u[m]] = np.stack([c[m]] * 3, 1); tile = Image.fromarray(im); d = ImageDraw.Draw(tile)
        for key, col in [('thigh', (0, 120, 255)), ('armpit', (0, 170, 0)), ('neck_01', (200, 0, 200)), ('tip', (255, 140, 0)), ('knee', (0, 200, 200))]:
            if key in G: yy = (1.0 - G[key]) * sc + 4; d.line([(k * W, yy), (k * W + 30, yy)], fill=col, width=2)
        P2 = lambda p: (ox + p[ax] * sc, (1.0 - p[1]) * sc + 4)
        for a, bb in EDGES:
            if a in J and bb in J: d.line([P2(J[a]), P2(J[bb])], fill=(220, 0, 0), width=2)
    md = G.get('_medido', {})
    d.text((4, W + 2), f"{n}  {'falda' if md.get('falda') else ''}", fill=(0, 0, 0))
    tiles.append(tile)
cols = 4; rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (cols * 2 * W, rows * (W + 16)), 'white')
for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * 2 * W, (i // cols) * (W + 16)))
sheet.save(out); print(out, sheet.size)
