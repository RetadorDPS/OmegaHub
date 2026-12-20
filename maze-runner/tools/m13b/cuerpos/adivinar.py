"""M13-B.6 · Estimación automática de alturas para tools/tripo01/py/fit.py (el «guess.json» que en Tripo 01 se
escribió a mano) a partir de la malla de un bípedo en pose A, en el convenio de prep.mjs (+Z delante, +X izquierda,
pies en y = 0). Mide entrepierna, axilas, punta de los dedos, hombros y cuello con cortes horizontales.
   python3 adivinar.py <modelo.glb> <salida.guess.json> [ajustes.json]
Los ajustes (opcionales) sustituyen cualquier clave al final: así se corrige un modelo sin tocar el resto."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tripo01', 'py'))
from glb import mesh
rng = np.random.default_rng(7)

def sample(P, I, n=300000):
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = rng.choice(len(I), n, p=ar / ar.sum())
    u, v = rng.random(n), rng.random(n); f = u + v > 1; u[f] = 1 - u[f]; v[f] = 1 - v[f]
    return a[k] + (b[k] - a[k]) * u[:, None] + (c[k] - a[k]) * v[:, None]

def clusters(vals, gap):
    if len(vals) == 0: return []
    o = np.argsort(vals); s = vals[o]; br = np.where(np.diff(s) > gap)[0]
    st = np.r_[0, br + 1]; en = np.r_[br + 1, len(s)]
    return [o[a:b] for a, b in zip(st, en)]

def adivinar(path, extra=None):
    j, b, P, I = mesh(path)
    S = sample(P, I); H = S[:, 1].max()
    sl = lambda y, h=0.005: S[np.abs(S[:, 1] - y) < h]
    # ---- entrepierna: el corte más alto (bajo el 65 %) sin nada en el eje. Más abajo los muslos pueden tocarse.
    ys = np.arange(0.08 * H, 0.65 * H, 0.004)
    vacio = [y for y in ys if np.sum(np.abs(sl(y)[:, 0]) < 0.01) <= 2]
    crotch = (max(vacio) + 0.004) if vacio else None
    falda = crotch is None or crotch < 0.25 * H   # túnicas: no hay hueco entre las piernas
    if falda: crotch = 0.38 * H
    # ---- brazos: por cada lado, cortes desde arriba; el racimo exterior separado del tronco es el brazo
    def brazo(s):
        armpit = tip = None; rows = []
        for y in np.arange(0.85 * H, 0.2 * H, -0.004):
            C = sl(y); C = C[C[:, 0] * s > 0]
            if len(C) < 20: continue
            cl = clusters(np.abs(C[:, 0]), 0.014)
            if len(cl) >= 2:
                out = C[cl[-1]]; inner = C[np.concatenate(cl[:-1])]
                rows.append((y, np.abs(out[:, 0]).min(), np.abs(inner[:, 0]).max(), len(out)))
        if not rows: return None
        R = np.array(rows)
        # axila: la fila más alta de un tramo continuo de filas separadas (≥ 6 cortes)
        y = R[:, 0]; seg = np.split(np.arange(len(R)), np.where(np.diff(y) < -0.009)[0] + 1)
        seg = [g for g in seg if len(g) >= 6]
        if not seg: return None
        g = seg[0]
        return dict(armpit=float(y[g[0]]), tip=float(y[g[-1]]), inner=float(np.median(R[g[:8], 2])), outer=float(np.median(R[g[:8], 1])))
    BL, BR = brazo(1), brazo(-1)
    A = [x for x in (BL, BR) if x]
    armpit = np.mean([a['armpit'] for a in A]) if A else 0.66 * H
    tip = np.mean([a['tip'] for a in A]) if A else 0.37 * H
    inner = np.mean([a['inner'] for a in A]) if A else 0.1
    outer = np.mean([a['outer'] for a in A]) if A else 0.12
    # ---- cuello: el corte más estrecho entre axila + 8 % y la coronilla
    yy = np.arange(armpit + 0.06 * H, H - 0.04 * H, 0.004)
    wid = np.array([np.ptp(sl(y)[:, 0]) if len(sl(y)) > 10 else 9 for y in yy])
    neck = float(yy[np.argmin(wid)]) if len(yy) else 0.83 * H
    sh_y = armpit + 0.62 * (neck - 0.025 * H - armpit)
    torso_half = inner
    nb = neck - 0.025 * H                    # base del cuello (el corte más estrecho es la garganta)
    G = {
        'Head': neck + 0.015 * H, 'neck_01': nb, 'spine_03': armpit + 0.4 * (nb - armpit),
        # el hueco medido acaba bajo la entrepierna real (Tripo suelda la tela entre los muslos): cadera 12 % más arriba,
        # calibrado con las medidas a mano de Mateo e Iria (tools/tripo01/datos/*.guess.json)
        'pelvis': crotch + 0.13 * H,
        'thigh': crotch + 0.12 * H, 'thigh_c': crotch + 0.035 * H,
        'knee': 0.55 * (crotch + 0.12 * H), 'ankle': 0.055 * H,
        'armpit': armpit + 0.02 * H, 'tip': tip + 0.006, 'arm_min': max(0.6 * outer + 0.4 * inner, inner + 0.008),
        'sh_x': 1.15 * torso_half, 'sh_y': sh_y, 'sh_z': 0.0,
        'cl_x': 0.18 * torso_half, 'cl_y': sh_y + 0.3 * (nb - sh_y), 'cl_z': 0.012,
        'torso_w': 1.0 * torso_half,
    }
    p, s3 = G['pelvis'], G['spine_03']
    G['spine_01'] = p + 0.28 * (s3 - p); G['spine_02'] = p + 0.6 * (s3 - p)
    G = {k: round(float(v), 4) for k, v in G.items()}
    G['_medido'] = {'H': round(float(H), 4), 'falda': bool(falda), 'brazos': len(A), 'entrepierna': round(float(crotch), 4)}
    if extra: G.update(extra)
    return G

if __name__ == '__main__':
    extra = json.load(open(sys.argv[3])) if len(sys.argv) > 3 and os.path.exists(sys.argv[3]) else None
    G = adivinar(sys.argv[1], extra)
    json.dump(G, open(sys.argv[2], 'w'))
    print(os.path.basename(sys.argv[1]), json.dumps(G))
