"""Pose A del esqueleto del protagonista ajustada a un cuerpo de Tripo, en el espacio del grupo del actor.
Entrada: actor_rest.json (huesos del juego en reposo, pose T) y <Modelo>.fit.json (articulaciones medidas).
Salida: <Modelo>.skel.json con, por hueso: padre, posición local (proporciones del modelo, marcos del actor),
cuaternión local en pose A y matriz de mundo en pose A."""
import sys, json, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from rutas import TRABAJO, DATOS
A = json.load(open(DATOS + 'actor_rest.json'))
name, K = sys.argv[1], float(sys.argv[2])
twist_on = len(sys.argv) < 4 or sys.argv[3] != 'notwist'
J = {k: np.array(v) for k, v in json.load(open(TRABAJO + f'{name}.fit.json')).items()}
B = A['bones']; byn = {b['name']: b for b in B}
def M(a): return np.array(a).reshape(4, 4).T          # three toArray = columna mayor
Rr = {b['name']: M(b['world'])[:3, :3] for b in B}; Pr = {b['name']: M(b['world'])[:3, 3] for b in B}
for n in Rr:   # quitar escala residual
    U, s, Vt = np.linalg.svd(Rr[n]); Rr[n] = U @ Vt
def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -0.9999: raise ValueError
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx / (1 + c)
def axis_angle(ax, t):
    ax = ax / np.linalg.norm(ax); x, y, z = ax; c, s = np.cos(t), np.sin(t); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
CHILD = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'Head'}
for s in 'lr':
    CHILD.update({f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}',
                  f'thigh_{s}': f'calf_{s}', f'calf_{s}': f'foot_{s}', f'foot_{s}': f'ball_{s}', f'ball_{s}': f'ball_leaf_{s}'})
P, R = {}, {}
fs = {}
info = {}
for b in B:   # en orden jerárquico (el volcado recorre de padres a hijos)
    n = b['name']; par = b['parent']
    if n == 'root': P[n], R[n] = Pr[n], Rr[n]; continue
    if n in J:
        P[n] = J[n] * K
    if n in CHILD and n in J:
        c = CHILD[n]
        R[n] = rot_between(Pr[c] - Pr[n], J[c] * K - P[n]) @ Rr[n]
    elif n.startswith('hand_'):
        s = n[-1]; tip = J['tip_' + s] * K
        dr = Pr['middle_04_leaf_' + s] - Pr[n]; da = tip - P[n]
        R[n] = rot_between(dr, da) @ Rr[n]
        fs[s] = np.linalg.norm(da) / np.linalg.norm(dr)
        if twist_on:
            # giro sobre el eje: el lado del pulgar (índice − meñique) hacia donde está en el modelo
            ax = da / np.linalg.norm(da)
            across_r = (Pr['index_01_' + s] - Pr['pinky_01_' + s]); across = R[n] @ Rr[n].T @ across_r
            across -= ax * (across @ ax); across /= np.linalg.norm(across)
            pn = J['palm_n_' + s]; want = np.cross(ax, pn); want -= ax * (want @ ax); want /= np.linalg.norm(want)
            sx = 1 if s == 'l' else -1
            if want[0] * sx > 0: want = -want           # pulgar hacia dentro (hacia el muslo)
            t = np.arctan2(np.cross(across, want) @ ax, across @ want)
            info['twist_' + s] = float(np.degrees(t))
            R[n] = axis_angle(ax, t) @ R[n]
            # la mitad del giro la lleva el antebrazo (pronación), para no retorcer la muñeca
            la = 'lowerarm_' + s; axl = P[n] - P[la]
            R[la] = axis_angle(axl, t / 2) @ R[la]
    elif par is not None and par in R and (n.startswith(('index', 'middle', 'ring', 'pinky', 'thumb'))):
        hand = 'hand_' + n[-1]
        if par == hand or not n.startswith(('index', 'middle', 'ring', 'pinky', 'thumb')): pass
        # rígido con la mano, escalado por el tamaño de la mano
        Rh = R[hand] @ Rr[hand].T
        R[n] = Rh @ Rr[n]
        P[n] = P[hand] + Rh @ (Pr[n] - Pr[hand]) * fs[n[-1]]
    else:
        # sin medida propia: rígido con el padre (Head, hojas)
        Rp = R[par] @ Rr[par].T
        R[n] = Rp @ Rr[n]
        if n not in P: P[n] = P[par] + Rp @ (Pr[n] - Pr[par]) * (K / 1.88 if n.startswith('ball_leaf') else 1.0)
out = {}
for b in B:
    n = b['name']; par = b['parent']
    if par is None: Rp, Pp = np.eye(3), np.zeros(3)   # 'root' cuelga del grupo (sin transformación)
    else: Rp, Pp = R[par], P[par]
    lp = Rp.T @ (P[n] - Pp); lr = Rp.T @ R[n]
    W = np.eye(4); W[:3, :3] = R[n]; W[:3, 3] = P[n]
    out[n] = {'parent': par, 'pos': lp.tolist(), 'rot': lr.tolist(), 'world': W.tolist(), 'rest_world': M(b['world']).tolist()}
json.dump({'K': K, 'bones': out, 'order': [b['name'] for b in B], 'info': info, 'fs': fs}, open(TRABAJO + f'{name}.skel.json', 'w'))
print(name, 'K', K, info, {k: round(v, 3) for k, v in fs.items()}, 'pelvis', np.round(P['pelvis'], 3), 'head', np.round(P['Head'], 3), 'hand_l', np.round(P['hand_l'], 3))
