"""Pesos de piel por difusión de calor (Blender, 'Con pesos automáticos') de un cuerpo de Tripo sobre la
pose A del esqueleto del protagonista. Escribe <Modelo>.j.bin (uint8) y <Modelo>.w.bin (float32), 4 por vértice, en el orden
de vértices del GLB de Codex."""
import sys, json, numpy as np, bpy
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glb import mesh
from rutas import MODELOS, TRABAJO as T01
name = sys.argv[-1]
SK = json.load(open(T01 + name + '.skel.json')); K = SK['K']; bones = SK['bones']; order = SK['order']
j, b, P, I = mesh(MODELOS + name + '.glb')
X = 10.0                       # el calor falla en mallas pequeñas: se trabaja a escala ×10
V = P * K * X
key = np.round(V / 1e-4).astype(np.int64)
uniq, inv = np.unique(key, axis=0, return_inverse=True)
inv = inv.ravel()
U = np.zeros((len(uniq), 3)); np.add.at(U, inv, V); U /= np.bincount(inv)[:, None]
F = inv[I]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
print(name, 'vértices', len(P), '→ soldados', len(U), 'caras', len(F))
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in U], [], F.tolist()); me.update()
ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
W = {n: np.array(bones[n]['world']) for n in order}
pos = lambda n: W[n][:3, 3] * X
CH = {}
for n in order:
    p = bones[n]['parent']
    if p: CH.setdefault(p, []).append(n)
MAIN = {'pelvis': 'spine_01', 'spine_03': 'neck_01', 'neck_01': 'Head', 'hand_l': 'middle_01_l', 'hand_r': 'middle_01_r'}
top = P[:, 1].max() * K * X
arm = bpy.data.armatures.new('esq'); ao = bpy.data.objects.new('esq', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
DEF = []
for n in order:
    if n == 'root' or 'leaf' in n: continue
    h = pos(n)
    c = MAIN.get(n) or (CH.get(n, [None])[0])
    if n == 'Head': t = np.array([h[0], top * 0.985, h[2]])
    elif c: t = pos(c)
    else: t = h + (h - pos(bones[n]['parent'])) * 0.5
    if np.linalg.norm(t - h) < 1e-3: t = h + np.array([0, 0.01, 0])
    eb = arm.edit_bones.new(n); eb.head = (h[0], -h[2], h[1]); eb.tail = (t[0], -t[2], t[1])
    DEF.append(n)
for n in DEF:
    p = bones[n]['parent']
    if p in arm.edit_bones: arm.edit_bones[n].parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.context.selected_objects: o.select_set(False)
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
gi = {g.index: g.name for g in ob.vertex_groups}
NW = np.zeros((len(U), len(DEF))); col = {n: i for i, n in enumerate(DEF)}
for v in me.vertices:
    for g in v.groups:
        if g.weight > 1e-4: NW[v.index, col[gi[g.group]]] = g.weight
empty = (NW.sum(1) < 1e-6)
print('vértices sin peso', int(empty.sum()))
if empty.mean() > 0.3:
    # M13-B.6: el calor no encuentra solución en mallas abiertas o con muchas piezas sueltas (Tripo 02). Se calcula sobre
    # una copia cerrada (remallado por vóxeles) y cada vértice toma los pesos del punto más cercano de la copia.
    from scipy.spatial import cKDTree
    ob.parent = None; ob.modifiers.clear(); ob.vertex_groups.clear()
    px = ob.copy(); px.data = me.copy(); bpy.context.scene.collection.objects.link(px)
    m = px.modifiers.new('vox', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = float(top) / 140
    for o in bpy.context.selected_objects: o.select_set(False)
    bpy.context.view_layer.objects.active = px; px.select_set(True); bpy.ops.object.modifier_apply(modifier='vox')
    for o in bpy.context.selected_objects: o.select_set(False)
    px.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    gx = {g.index: g.name for g in px.vertex_groups}
    PW = np.zeros((len(px.data.vertices), len(DEF)))
    for v in px.data.vertices:
        for g in v.groups:
            if g.weight > 1e-4: PW[v.index, col[gx[g.group]]] = g.weight
    PV = np.array([(v.co.x, v.co.z, -v.co.y) for v in px.data.vertices])
    ok = PW.sum(1) > 1e-6
    print('copia cerrada', len(PV), 'vértices, con peso', int(ok.sum()))
    if ok.mean() > 0.5:
        _, k = cKDTree(PV[ok]).query(U); NW = PW[ok][k]
    else:
        # último recurso: por distancia a cada hueso (segmento cabeza-cola), 1/d⁴, sólo los que están cerca
        print('sin solución de calor: pesos por distancia a los huesos')
        segs = []
        for n in DEF:
            b = arm.bones[n]; segs.append(((b.head_local.x, b.head_local.z, -b.head_local.y), (b.tail_local.x, b.tail_local.z, -b.tail_local.y)))
        A = np.array([a for a, _ in segs]); B = np.array([b for _, b in segs])
        D = np.empty((len(U), len(DEF)))
        for c in range(len(DEF)):
            ab = B[c] - A[c]; t = np.clip(((U - A[c]) @ ab) / max(1e-9, ab @ ab), 0, 1)
            D[:, c] = np.linalg.norm(U - (A[c] + t[:, None] * ab), axis=1)
        dmin = D.min(1, keepdims=True)
        NW = np.where(D < dmin * 1.6 + 0.05, 1.0 / (D + 0.02) ** 4, 0.0)
    empty = (NW.sum(1) < 1e-6)
if empty.any():   # sin solución de calor: el hueso más cercano
    from scipy.spatial import cKDTree
    have = np.where(~empty)[0]; t = cKDTree(U[have]); _, k = t.query(U[empty]); NW[empty] = NW[have[k]]
top4 = np.argsort(-NW, axis=1)[:, :4]
w4 = np.take_along_axis(NW, top4, 1); w4 /= w4.sum(1, keepdims=True)
jidx = np.array([order.index(DEF[c]) for c in range(len(DEF))])[top4]
jidx[inv].astype(np.uint8).tofile(T01 + name + '.j.bin'); w4[inv].astype(np.float32).tofile(T01 + name + '.w.bin')
usage = {DEF[c]: int((top4[:, 0] == c).sum()) for c in range(len(DEF))}
print('hueso dominante (vértices soldados):', {k: v for k, v in sorted(usage.items(), key=lambda x: -x[1]) if v})
