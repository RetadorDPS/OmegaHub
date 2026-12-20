"""M13-B.2 · Perfil geométrico de un arma de Tripo 02 (GLB original de Codex, sin tocarlo).
Uso: python3 perfil.py <archivo.glb> [bins]
Imprime: caja, eje largo, y por tramos del eje largo la anchura en los otros dos ejes (para localizar
guarda, puño, cabeza y punta)."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tripo01', 'py'))
from glb import mesh
f = sys.argv[1]; nb = int(sys.argv[2]) if len(sys.argv) > 2 else 40
j, b, P, I = mesh(f)
lo, hi = P.min(0), P.max(0); ext = hi - lo
L = int(np.argmax(ext)); o = [k for k in range(3) if k != L]
print(os.path.basename(f), 'caja', np.round(lo, 3).tolist(), np.round(hi, 3).tolist(), 'eje largo', 'XYZ'[L])
edges = np.linspace(lo[L], hi[L], nb + 1)
for i in range(nb):
    m = (P[:, L] >= edges[i]) & (P[:, L] < edges[i + 1])
    if m.sum() < 3: print(f'{i:2d} {edges[i]:+.3f}  vacío'); continue
    Q = P[m]; w = [Q[:, k].max() - Q[:, k].min() for k in o]; c = [Q[:, k].mean() for k in o]
    print(f"{i:2d} {edges[i]:+.3f}  {'XYZ'[o[0]]}{w[0]:.3f} {'XYZ'[o[1]]}{w[1]:.3f}  c {c[0]:+.3f} {c[1]:+.3f}  {'#' * int(min(60, max(w) / ext[L] * 200))}")
