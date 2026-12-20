"""M13-B.6 · Copia tolerante de tools/tripo01/py/fit.py para criaturas (umbrales relativos al tamaño, respaldo por
proporciones si un corte sale vacío y articulaciones fijadas a mano con «fijos» en los ajustes).
Ajusta el esqueleto del protagonista (huesos del actor, en pose T) a un cuerpo de Tripo en pose A.
Salida (unidades del modelo de Tripo, +Z frente, +X izquierda del personaje): posiciones de las
articulaciones principales en pose A. Los dedos y hojas se derivan en build.py."""
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', '..', 'tripo01', 'py'))
from glb import mesh
from rutas import MODELOS as D, TRABAJO, DATOS
rng = np.random.default_rng(7)

def sample(P, I, n=400000):
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = rng.choice(len(I), n, p=ar / ar.sum())
    u, v = rng.random(n), rng.random(n)
    f = u + v > 1; u[f] = 1 - u[f]; v[f] = 1 - v[f]
    return a[k] + (b[k] - a[k]) * u[:, None] + (c[k] - a[k]) * v[:, None]

def clusters(vals, gap):
    o = np.argsort(vals); s = vals[o]; br = np.where(np.diff(s) > gap)[0]
    st = np.r_[0, br + 1]; en = np.r_[br + 1, len(s)]
    return [o[a:b] for a, b in zip(st, en)]

def slice_c(S, y, h=0.004, sel=None):
    m = np.abs(S[:, 1] - y) < h
    if sel is not None: m &= sel
    return S[m]

def section(S, p, d, r, h=0.004):
    """centroide de la sección del miembro: puntos a distancia < h del plano (p, d) y a < r del eje"""
    d = d / np.linalg.norm(d); q = S - p; t = q @ d
    rad = np.linalg.norm(q - t[:, None] * d, axis=1)
    m = (np.abs(t) < h) & (rad < r)
    if m.sum() < 20: return p, 0
    C = S[m]
    # centro del contorno (punto medio de la caja en el plano), menos sensible a densidades
    e1 = np.cross(d, [0, 0, 1.0]);
    if np.linalg.norm(e1) < 1e-3: e1 = np.cross(d, [1.0, 0, 0])
    e1 /= np.linalg.norm(e1); e2 = np.cross(d, e1)
    a, b = (C - p) @ e1, (C - p) @ e2
    return p + e1 * (a.min() + a.max()) / 2 + e2 * (b.min() + b.max()) / 2, m.sum()

def fit(name, G):
    j, b, P, I = mesh(D + name + '.glb')
    S = sample(P, I)
    J = {}
    side = lambda s: S[:, 0] * s > 0
    # --- columna: centro en z de la sección del tronco a cada altura (sin brazos: |x| < ancho dado)
    for bn in ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']:
        y = G[bn]; w = G.get('torso_w', 0.09) if bn not in ('neck_01', 'Head') else 0.05
        w = max(w, 0.03); C = slice_c(S, y, sel=np.abs(S[:, 0]) < w)
        if len(C) < 5: C = slice_c(S, y, 0.02, sel=np.abs(S[:, 0]) < 2 * w)
        zc = (C[:, 2].min() + C[:, 2].max()) / 2 if len(C) >= 5 else 0.0
        J[bn] = np.array([0.0, y, zc + G.get('dz_' + bn, 0)])
    for s, sfx in [(1, '_l'), (-1, '_r')]:
        # --- pierna: centro del corte de la pierna
        LX = G.get('leg_x', max(0.16, 1.4 * G.get('torso_w', 0.09)))
        def leg(y):
            for h in (0.004, 0.01, 0.02):
                C = slice_c(S, y, h, sel=side(s) & (np.abs(S[:, 0]) > 0.006) & (np.abs(S[:, 0]) < LX))
                if len(C) > 8: return np.array([(C[:, 0].min() + C[:, 0].max()) / 2, y, (C[:, 2].min() + C[:, 2].max()) / 2])
            return np.array([s * 0.5 * G.get('torso_w', 0.09), y, 0.0])
        th = leg(G['thigh_c']); th[1] = G['thigh']
        J['thigh' + sfx] = th
        J['calf' + sfx] = leg(G['knee']) + [0, 0, G.get('dz_knee', 0)]
        an = leg(G['ankle']); J['foot' + sfx] = an + [0, 0, G.get('dz_ankle', -0.01)]
        FW = G.get('foot_w', max(0.05, 0.6 * G.get('torso_w', 0.09)))
        F = S[side(s) & (S[:, 1] < 0.03) & (np.abs(S[:, 0] - an[0]) < FW)]
        if len(F) < 5: F = np.array([an + [0, 0, 0.06], an - [0, 0, 0.03]])
        toe = F[:, 2].max(); heel = F[:, 2].min()
        J['ball' + sfx] = np.array([an[0], G.get('ball_y', 0.012), heel + 0.72 * (toe - heel)])
        J['ball_leaf' + sfx] = np.array([an[0], G.get('ball_y', 0.012), toe - 0.004])
        # --- brazo: racimo exterior en cortes horizontales bajo la axila
        pts = []
        for y in np.arange(G['armpit'], G['tip'] - 0.002, -0.004):
            C = slice_c(S, y, sel=side(s))
            if len(C) < 10: continue
            cl = clusters(np.abs(C[:, 0]), 0.012)
            out = C[cl[-1]]
            if np.abs(out[:, 0]).min() < G.get('arm_min', 0.11): continue
            pts.append([y, *out.mean(0)])
        if len(pts) < 3: pts = [[G['tip'], s * G['sh_x'] * 1.3, G['tip'], 0.0], [G['armpit'], s * G['sh_x'] * 1.2, G['armpit'], 0.0]] + pts
        pts = np.array(pts)
        tip_y = pts[:, 0].min()
        sh = np.array([s * G['sh_x'], G['sh_y'], G.get('sh_z', 0.0)])
        tipP = pts[pts[:, 0] < tip_y + 0.006, 1:].mean(0); tipP[1] = tip_y
        L = np.linalg.norm(tipP - sh)
        fu, ff = G.get('fr', (0.36, 0.71))   # fracciones hombro→codo, hombro→muñeca sobre hombro→punta de dedos
        el = sh + (tipP - sh) * fu; wr = sh + (tipP - sh) * ff
        # recentrar codo y muñeca en la sección del brazo
        dirA = (tipP - sh) / L
        for _ in range(3):
            el, n1 = section(S[side(s)], el, el - sh, 0.05)
            wr, n2 = section(S[side(s)], wr, wr - el, 0.04)
        J['clavicle' + sfx] = np.array([s * G['cl_x'], G['cl_y'], G.get('cl_z', 0.012)])
        J['upperarm' + sfx] = sh
        J['lowerarm' + sfx] = el
        J['hand' + sfx] = wr
        J['tip' + sfx] = tipP
        # mano: plano por PCA de los puntos entre muñeca y punta
        H = S[side(s) & (np.linalg.norm(S - (wr + tipP) / 2, axis=1) < np.linalg.norm(tipP - wr) * 0.6)]
        if len(H) < 8: H = np.array([wr, tipP, wr + [0, 0, 0.01], tipP + [0.01, 0, 0]])
        c = H.mean(0); U, sv, Vt = np.linalg.svd(H - c, full_matrices=False)
        J['palm_n' + sfx] = Vt[2]; J['hand_c' + sfx] = c
    # --- articulaciones fijadas a mano (unidades del modelo); un «_l» sin «_r» se refleja en X
    for k, v in G.get('fijos', {}).items():
        J[k] = np.array(v, float)
        if k.endswith('_l') and k[:-2] + '_r' not in G.get('fijos', {}): J[k[:-2] + '_r'] = np.array([-v[0], v[1], v[2]], float)
    return {k: v.tolist() for k, v in J.items()}, S

if __name__ == '__main__':
    G = json.load(open(sys.argv[2]))
    J, S = fit(sys.argv[1], G)
    json.dump(J, open(sys.argv[3], 'w'), indent=1)
    np.save(sys.argv[3] + '.npy', S[::4])
    for k, v in J.items(): print(k, np.round(v, 3))
