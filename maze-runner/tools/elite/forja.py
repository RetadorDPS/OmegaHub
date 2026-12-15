# Forja · utilidades para armas de hoja y cabeza planas (Misión 11, Claude).
# Se ejecuta dentro de art.py (exec en sus globales), después de sus primitivas grid/loft/spine/oval.
#
# Convención de las armas del catálogo: hoja o cabeza hacia +Y, filo hacia +Z, empuñadura en el
# origen; el grosor va en X. Los contornos se dan en el plano (y, z).
#
# · prism(nombre, anillos, color): sólido cerrado a partir de anillos [(contorno, x)], todos con el
#   mismo número de puntos; tapas triangulizadas en el primero y el último.
# · plate(nombre, contorno, t, e, w, color): placa con meseta de grosor 2t y bisel de anchura w hasta
#   un filo de grosor 2e (la meseta y el bisel reciben luz distinta: el contorno metálico se lee solo).
# · inlay(nombre, contorno, t, color): lámina que asoma un poco sobre una meseta (núcleos, gemas planas).
# · Las mallas cuyo nombre empieza por «f-» se sombrean planas (facetas nítidas, estilo forjado a mano).

from mathutils.geometry import tessellate_polygon
from math import copysign

FLAT = "f-"


def offset(pts, w):
    """Contorno desplazado hacia dentro (w escalar o lista por vértice), con inglete limitado."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    out = []
    for i in range(n):
        a, b, c = V((*pts[i - 1], 0)), V((*pts[i], 0)), V((*pts[(i + 1) % n], 0))
        e1, e2 = (b - a), (c - b)
        if e1.length < 1e-9:
            e1 = e2
        if e2.length < 1e-9:
            e2 = e1
        e1.normalize()
        e2.normalize()
        n1, n2 = V((-e1.y, e1.x, 0)) * s, V((-e2.y, e2.x, 0)) * s
        m = n1 + n2
        if m.length < 1e-6:
            m = n1
        m.normalize()
        d = max(m.dot(n1), 0.42)
        ww = w[i] if isinstance(w, (list, tuple)) else w
        p = b + m * (ww / d)
        out.append((p.x, p.y))
    return out


def prism(name, rings, col):
    """rings: [(contorno [(y, z)…], x)]. col: color fijo o función (x, y, z) → color."""
    n = len(rings[0][0])
    p, f, cs = [], [], []
    for pts, x in rings:
        for y, z in pts:
            p.append((x, y, z))
            cs.append(col(x, y, z) if callable(col) else col)
    for r in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    for r in (0, len(rings) - 1):
        tri = tessellate_polygon([[V((y, z, 0)) for y, z in rings[r][0]]])
        for t in tri:
            f.append(tuple(r * n + k for k in (t if r else reversed(t))))
    emit(name, p, f, cs)


def plate(name, pts, t, e, w, col, x0=0.0):
    """w: anchura del bisel (escalar o lista) o el contorno interior ya hecho (lista de puntos)."""
    q = w if isinstance(w, list) and w and isinstance(w[0], tuple) else offset(pts, w)
    prism(name, [(q, x0 - t), (pts, x0 - e), (pts, x0 + e), (q, x0 + t)], col)
    return q


def pair(outer_half, inner_half, step):
    """Contornos exterior e interior con el mismo número de puntos (mitades simétricas de abajo arriba)."""
    o = resample_open(outer_half, step)
    i = resample_open(inner_half, None, len(o))
    return mirror(o), mirror(i)


def resample_open(pts, step=None, count=None):
    """Polilínea abierta remuestreada por longitud (paso fijo o número de puntos)."""
    L = [0.0]
    for a, b in zip(pts, pts[1:]):
        L.append(L[-1] + (V((*b, 0)) - V((*a, 0))).length)
    n = count or max(2, int(L[-1] / step) + 1)
    out = []
    for k in range(n):
        d = L[-1] * k / (n - 1)
        j = max(i for i in range(len(L)) if L[i] <= d + 1e-12)
        j = min(j, len(pts) - 2)
        t = 0 if L[j + 1] == L[j] else (d - L[j]) / (L[j + 1] - L[j])
        a, b = V((*pts[j], 0)), V((*pts[j + 1], 0))
        c = a.lerp(b, min(1, t))
        out.append((c.x, c.y))
    return out


def inlay(name, pts, t, col, x0=0.0):
    prism(name, [(pts, x0 - t), (pts, x0 + t)], col)


def resample(pts, step):
    """Contorno con puntos cada `step` como mucho (para biseles y teñidos más suaves)."""
    out = []
    n = len(pts)
    for i in range(n):
        a, b = V((*pts[i], 0)), V((*pts[(i + 1) % n], 0))
        k = max(1, int((b - a).length / step))
        for s in range(k):
            c = a.lerp(b, s / k)
            out.append((c.x, c.y))
    return out


def mirror(half):
    """Contorno simétrico respecto a z = 0 a partir de la mitad derecha (de abajo arriba, z ≥ 0)."""
    return half + [(y, -z) for y, z in reversed(half) if abs(z) > 1e-9]


def noise3(x, y, z, k=1.0):
    return 0.5 + 0.5 * sin(x * 91 * k + sin(y * 57 * k) * 2.1 + z * 73 * k) * cos(y * 39 * k + z * 23 * k)


# Sombreado plano para las piezas «f-…» (después del horneado de Codex)
if "_bake_codex" not in globals():
    _bake_codex = bake


def bake():
    _bake_codex()
    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.name.startswith(FLAT):
            for face in ob.data.polygons:
                face.use_smooth = False
