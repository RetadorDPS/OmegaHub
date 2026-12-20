import sys, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glb import mesh
from rutas import MODELOS as D, TRABAJO, DATOS
def clusters(xs, gap=0.008):
    xs = np.sort(xs); out = []; s = xs[0]; p = xs[0]
    for x in xs[1:]:
        if x - p > gap: out.append((s, p)); s = x
        p = x
    out.append((s, p)); return out
for n in sys.argv[1:]:
    j, b, P, I = mesh(D + n + '.glb')
    print('=====', n)
    for y in np.arange(0.95, 0.0, -0.02):
        m = np.abs(P[:, 1] - y) < 0.004
        xs = P[m, 0]
        if len(xs) < 3: continue
        cl = clusters(xs)
        print(f'{y:.2f}', ' '.join(f'[{a:+.3f},{b:+.3f}]' for a, b in cl))
